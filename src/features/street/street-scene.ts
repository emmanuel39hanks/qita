import {
  AgXToneMapping,
  BoxGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  MathUtils,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  Plane,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Texture,
  type WebGLRenderTarget,
} from "three";
import { N8AOPass } from "n8ao";
import { Sky } from "three/addons/objects/Sky.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import type { Building } from "@/domain/feasibility";
import type { Sun } from "@/features/map/sun";
import { FLOOR_M } from "@/shared/lib/building-shape";
import type { Finish } from "./finishes";
import { GRADE } from "./grade";
import { makeMaterials, type Materials } from "./materials";
import { copies, flat, placed, shaded } from "./meshes";
import { newBuilding } from "./new-building";
import { closePhotos, type Photos } from "./photos";
import { inside, type Point } from "@/shared/lib/shapes";
import { whereToStand } from "./standing";
import { garden, markers, streetLife } from "./street-life";
import { surroundingCity } from "./surrounding-city";
import { without, type Block, type Surroundings } from "./surroundings";

const EYE_M = 1.68;
const WALK_MS = 3.2;
const SHADE_M = 260;
const RISE_MS = 1100;
const TURN = 0.0032;
const MOST_PIXELS = 3_700_000;
const KEYS: Record<string, [ahead: number, right: number]> = {
  KeyW: [1, 0],
  ArrowUp: [1, 0],
  KeyS: [-1, 0],
  ArrowDown: [-1, 0],
  KeyA: [0, -1],
  ArrowLeft: [0, -1],
  KeyD: [0, 1],
  ArrowRight: [0, 1],
};

export type Site = {
  /** The plot, and where the building stands on it, in metres around the middle of the plot. */
  edge: Point[];
  outline: Point[];
  building: Building;
};

/** One visit to the street in front of a plot. It only draws when something changes. */
export class StreetScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(64, 1, 0.12, 6000);
  private sky = new Sky();
  private light = new DirectionalLight("#fff", 3);
  private m: Materials;
  private lens: EffectComposer;
  private ao: N8AOPass;
  private air: PMREMGenerator;
  private mirror: WebGLRenderTarget | null = null;
  private solid: Block[];
  private today = new Group();
  private built = new Group();
  private isBuilt = true;
  private sunWay = new Vector3(0, 1, 0);

  private heading = 0;
  private tilt = 0;
  private held = new Set<string>();
  private speed = new Vector2();
  private target: Vector3 | null = null;
  private rise: number | null = null;
  private frame = 0;
  private last = 0;
  private shadeAt = new Vector3(Infinity, 0, 0);
  private life = new AbortController();

  constructor(
    private canvas: HTMLCanvasElement,
    private site: Site,
    around: Surroundings,
    private photos: Photos,
  ) {
    this.m = makeMaterials(photos);
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = AgXToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.air = new PMREMGenerator(this.renderer);
    // Soft shade in corners, under ledges and where walls meet the ground.
    this.ao = new N8AOPass(this.scene, this.camera);
    this.ao.beautyRenderTarget.samples = 4;
    Object.assign(this.ao.configuration, { aoRadius: 2.6, distanceFalloff: 1, intensity: 2.6, halfRes: true });
    Object.assign(this.ao.configuration, { gammaCorrection: false, transparencyAware: false });
    this.ao.setQualityMode("Low");
    this.lens = new EffectComposer(this.renderer);
    this.lens.addPass(this.ao);
    this.lens.addPass(new OutputPass());
    this.lens.addPass(new ShaderPass(GRADE));

    const blocks = without(around.blocks, (p) => inside(p, site.edge));
    this.solid = blocks.filter((b) => b.base < 3);
    const tall = site.building.floors * FLOOR_M;
    const stand = whereToStand(site.edge, tall, around.roads, blocks);
    this.scene.add(
      surroundingCity({ ...around, blocks }, this.m),
      streetLife(around.roads, blocks, site.edge, stand, this.m),
    );

    this.today.add(flat([[site.edge]], this.m.ground, -12), markers(site.edge, this.m));
    this.built.add(flat([[site.edge]], this.m.plaza, -12), garden(site.edge, site.outline, this.m));
    this.scene.add(this.today, this.built);

    this.sky.scale.setScalar(9000);
    // Behind everything, or it would cover the ground, which leaves no depth.
    this.sky.renderOrder = -100;
    // The sky has no colour without a sun, and every reflection would copy that and turn the street black.
    this.sky.material.uniforms.sunPosition.value.copy(this.sunWay);
    // A camera cannot hold the glare around the sun either, so it is pressed together before it turns white. What
    // the sky sheds on the street is greyer than the sky itself, as it is to an eye that is used to the shade.
    this.sky.material.fragmentShader = this.sky.material.fragmentShader.replace(
      "gl_FragColor = vec4( texColor, 1.0 );",
      /* glsl */ `texColor /= 1.0 + 0.55 * max(texColor.r, max(texColor.g, texColor.b));
      if (showSunDisc < 0.5) texColor = mix(vec3(dot(texColor, vec3(0.3, 0.55, 0.15))), texColor, 0.66);
      gl_FragColor = vec4(texColor, 1.0);`,
    );
    this.scene.add(this.sky, this.light, this.light.target);
    this.scene.fog = new FogExp2("#d9dfe0", 0.00042);
    this.light.castShadow = true;
    this.light.shadow.mapSize.setScalar(4096);
    this.light.shadow.radius = 2.2;
    this.light.shadow.bias = -0.0004;
    this.light.shadow.normalBias = 0.25;
    Object.assign(this.light.shadow.camera, { left: -SHADE_M, right: SHADE_M, top: SHADE_M, bottom: -SHADE_M });
    Object.assign(this.light.shadow.camera, { near: 10, far: 3600 });

    const [dx, dy] = [stand.towards[0] - stand.at[0], stand.towards[1] - stand.at[1]];
    this.camera.position.set(stand.at[0], EYE_M, -stand.at[1]);
    this.camera.rotation.order = "YXZ";
    this.heading = Math.atan2(dx, dy);
    // Look up at the building, but keep the street in the picture.
    this.tilt = Math.min(0.3, Math.atan2(tall * 0.42, Math.hypot(dx, dy)));
    this.listen();
  }

  /** Gets the graphics card ready for every finish, so the first change to another one does not stutter. */
  private warmUp() {
    const samples = new Group();
    const box = new BoxGeometry();
    for (const frame of Object.values(this.m.frames))
      samples.add(shaded(new Mesh(box, frame)), copies(box, frame, [placed([0, 0])]));
    // A material is made again for each kind of picture it is drawn into, so get ready for the one that is used.
    this.renderer.setRenderTarget(this.ao.beautyRenderTarget);
    void this.renderer.compileAsync(samples, this.camera, this.scene).then(() => box.dispose());
    this.renderer.setRenderTarget(null);
  }

  /** What stands on the plot. A change of finish swaps the building, and a first look makes it rise. */
  show(finish: Finish, isBuilt: boolean) {
    const rises = isBuilt && !this.isBuilt;
    this.isBuilt = isBuilt;
    const old = this.built.getObjectByName("building");
    if (old) {
      this.built.remove(old);
      free(old as Group);
    }
    const { outline, building } = this.site;
    const next = newBuilding(outline, building.floors, building.use, finish, this.m);
    next.name = "building";
    this.built.add(next);
    this.built.visible = isBuilt;
    this.today.visible = !isBuilt;
    if (rises && !matchMedia("(prefers-reduced-motion: reduce)").matches) this.rise = 0;
    this.reflect();
    this.redraw(true);
  }

  setSun(sun: Sun) {
    const up = MathUtils.degToRad(Math.max(sun.altitude, -3));
    const round = MathUtils.degToRad(sun.azimuth);
    const way = new Vector3(Math.sin(round) * Math.cos(up), Math.sin(up), -Math.cos(round) * Math.cos(up));
    const high = MathUtils.clamp(sun.altitude / 32, 0, 1);
    const { uniforms } = this.sky.material;
    uniforms.sunPosition.value.copy(way);
    uniforms.rayleigh.value = 1.1 + (1 - high) * 1.5;
    uniforms.mieCoefficient.value = 0.0035;
    uniforms.mieDirectionalG.value = 0.8;
    uniforms.cloudCoverage.value = 0.34;
    this.sunWay = way;
    this.light.color.set("#ffb069").lerp(new Color("#fff3df"), Math.sqrt(high));
    this.light.intensity = 9 * MathUtils.clamp((sun.altitude + 1) / 14, 0, 1);
    (this.scene.fog as FogExp2).color.set("#d8b49a").lerp(new Color("#d5dde0"), Math.sqrt(high));
    this.renderer.toneMappingExposure = 0.86 + (1 - high) ** 2 * 1.05;
    const dusk = MathUtils.clamp((9 - sun.altitude) / 9, 0, 1);
    this.m.hour.sunWay.value.copy(way);
    this.m.hour.dusk.value = dusk;
    this.m.bulb.emissiveIntensity = dusk * 9;
    this.m.hour.daylight.value = 0.05 + 0.3 * high;
    this.scene.environmentIntensity = 1.18 + dusk * 0.6;
    this.reflect();
    this.redraw(true);
  }

  /** Glass mirrors the real surroundings: the street is drawn once in every direction, and used as a reflection. */
  private reflect() {
    const { uniforms } = this.sky.material;
    const old = this.mirror;
    this.scene.environment ??= this.skyOnly();
    uniforms.showSunDisc.value = false;
    const shades = this.light.castShadow;
    const at = this.camera.position.clone().setY(14);
    this.light.castShadow = false;
    this.mirror = this.air.fromScene(this.scene, 0, 1, 9000, { position: at });
    this.light.castShadow = shades;
    uniforms.showSunDisc.value = true;
    this.scene.environment = this.mirror.texture;
    if (old) old.dispose();
    else this.warmUp();
  }

  private skyOnly(): Texture {
    const only = new Scene();
    only.add(this.sky);
    const { texture } = this.air.fromScene(only, 0, 1, 9000);
    this.scene.add(this.sky);
    return texture;
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement!;
    // Sharp, but never more than the graphics card of a laptop can walk through smoothly.
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (w * h))));
    this.renderer.setSize(w, h, false);
    this.lens.setPixelRatio(this.renderer.getPixelRatio());
    this.lens.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 78 : 64;
    this.camera.updateProjectionMatrix();
    this.redraw();
  }

  close() {
    this.life.abort();
    cancelAnimationFrame(this.frame);
    free(this.scene);
    for (const m of [...Object.values(this.m), ...Object.values(this.m.facades), ...Object.values(this.m.frames)])
      if ("dispose" in m && typeof m.dispose === "function") m.dispose();
    closePhotos(this.photos);
    this.m.leaf.map?.dispose();
    this.mirror?.dispose();
    this.ao.dispose();
    this.lens.dispose();
    this.air.dispose();
    this.renderer.dispose();
  }

  private redraw(shade = false) {
    if (shade) this.shadeAt.setX(Infinity);
    // Nothing to look at until the sun is set: the first picture should already be the right one.
    if (this.mirror && !this.frame && !this.life.signal.aborted)
      this.frame = requestAnimationFrame((t) => this.draw(t));
  }

  private draw(now: number) {
    this.frame = 0;
    const gap = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
    const moving = this.walk(gap);
    const { position: at, rotation } = this.camera;
    rotation.set(this.tilt, -this.heading, 0);
    if (this.rise !== null) this.grow(gap);
    // Shadows only change when the sun, the building or the neighbourhood does.
    if (this.shadeAt.distanceTo(at) > 45 || this.rise !== null) {
      this.shadeAt.copy(at);
      this.light.target.position.set(at.x, 0, at.z);
      this.light.position.copy(this.light.target.position).addScaledVector(this.sunWay, 1700);
      this.light.target.updateMatrixWorld();
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.lens.render();
    this.last = moving || this.rise !== null ? now : 0;
    if (this.last) this.redraw();
  }

  private grow(gap: number) {
    this.rise = Math.min(1, this.rise! + (gap * 1000) / RISE_MS);
    const building = this.built.getObjectByName("building")!;
    building.scale.y = Math.max(0.001, 1 - (1 - this.rise) ** 4);
    if (this.rise < 1) return;
    this.rise = null;
    this.reflect();
    this.shadeAt.setX(Infinity);
    this.redraw();
  }

  /** Returns whether anything still moves. */
  private walk(gap: number): boolean {
    const wish = new Vector2();
    for (const key of this.held) wish.add(new Vector2(KEYS[key][1], KEYS[key][0]));
    const { position: at } = this.camera;
    if (wish.lengthSq()) this.target = null;
    else if (this.target) {
      const [dx, dz] = [this.target.x - at.x, this.target.z - at.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.4) this.target = null;
      else {
        // Turned from east and south into ahead and right, like the keys.
        const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
        const pace = Math.min(5, Math.max(1, far / 4));
        wish.set((dx * cos + dz * sin) / far, (dx * sin - dz * cos) / far).multiplyScalar(pace);
      }
    }
    const fast = this.held.has("ShiftLeft") ? 3 : 1;
    this.speed.lerp(wish.multiplyScalar(WALK_MS * fast), 1 - Math.exp(-gap * 9));
    if (this.speed.length() < 0.02) {
      this.speed.set(0, 0);
      return this.held.size > 0 || this.target !== null;
    }
    const [sin, cos] = [Math.sin(this.heading), Math.cos(this.heading)];
    const [right, ahead] = [this.speed.x * gap, this.speed.y * gap];
    const [x, z] = [at.x + ahead * sin + right * cos, at.z - ahead * cos + right * sin];
    // Slide along a wall rather than stop dead.
    if (!this.blocked(x, z)) at.set(x, EYE_M, z);
    else if (!this.blocked(x, at.z)) at.setX(x);
    else if (!this.blocked(at.x, z)) at.setZ(z);
    else this.target = null;
    return true;
  }

  private blocked(x: number, z: number) {
    const p: Point = [x, -z];
    if (this.isBuilt && inside(p, this.site.outline)) return true;
    return this.solid.some((b) => inside(p, b.rings[0]));
  }

  private listen() {
    const { signal } = this.life;
    const { canvas } = this;
    let from: { x: number; y: number; heading: number; tilt: number; moved: boolean } | null = null;
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        from = { x: e.clientX, y: e.clientY, heading: this.heading, tilt: this.tilt, moved: false };
        canvas.setPointerCapture(e.pointerId);
      },
      { signal },
    );
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (!from) return;
        const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
        from.moved ||= Math.hypot(dx, dy) > 5;
        this.heading = from.heading - dx * TURN;
        this.tilt = MathUtils.clamp(from.tilt + dy * TURN, -1.1, 1.35);
        this.redraw();
      },
      { signal },
    );
    canvas.addEventListener(
      "pointerup",
      (e) => {
        if (from && !from.moved) this.walkTo(e);
        from = null;
      },
      { signal },
    );
    canvas.addEventListener("pointercancel", () => (from = null), { signal });
    window.addEventListener(
      "keydown",
      (e) => {
        if (!(e.code in KEYS) || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest("input")) return;
        e.preventDefault();
        this.held.add(e.code);
        this.redraw();
      },
      { signal },
    );
    window.addEventListener("keyup", (e) => this.held.delete(e.code), { signal });
    window.addEventListener("blur", () => this.held.clear(), { signal });
    const watch = new ResizeObserver(() => this.resize());
    watch.observe(canvas.parentElement!);
    signal.addEventListener("abort", () => watch.disconnect());
  }

  /** A click on the ground walks there. */
  private walkTo(e: PointerEvent) {
    const box = this.canvas.getBoundingClientRect();
    const spot = new Vector2(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      1 - ((e.clientY - box.top) / box.height) * 2,
    );
    const ray = new Raycaster();
    ray.setFromCamera(spot, this.camera);
    const hit = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    if (!hit || hit.distanceTo(this.camera.position) > 140) return;
    this.target = hit;
    this.redraw();
  }
}

/** Gives back the memory of every shape. Materials are shared, and go when the visit ends. */
function free(part: Scene | Group) {
  part.traverse((o) => {
    if (o instanceof Mesh) o.geometry.dispose();
  });
}
