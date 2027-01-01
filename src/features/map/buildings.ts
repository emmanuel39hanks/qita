import type { Feature, Position } from "geojson";
import { LngLat, MercatorCoordinate, type CustomLayerInterface, type Map as MapLibre } from "maplibre-gl";
import { USES } from "@/domain/feasibility";
import { FLOOR_M } from "@/shared/lib/building-shape";
import type { Point } from "@/shared/lib/shapes";
import { FRAGMENT, LOOK_LISTS, VERTEX } from "./facades";
import { eyeOf, place, type Matrix } from "./matrix";
import { NUMBERS, Solids, TAGS, type Plan } from "./solid";
import type { Sun } from "./sun";

const RAD = Math.PI / 180;
/** Without a sun, light comes from behind the left shoulder, whichever way the map is turned. */
const LAMP = { azimuth: 228, altitude: 44 };

/** Simulated buildings with real walls: floors, windows and roofs, drawn in the same space as the rest of the city. */
export class Buildings implements CustomLayerInterface {
  readonly type = "custom";
  readonly renderingMode = "3d";
  private solids = new Solids([], USES);
  private origin = MercatorCoordinate.fromLngLat([0, 0]);
  private wanted: (id: number) => boolean = () => true;
  private sun: Sun | null = null;
  private map: MapLibre | null = null;
  private card: Card | null = null;
  /** What has changed since the last frame, so that the graphics card only gets what is new. */
  private stale = { corners: true, triangles: true };

  constructor(
    readonly id: string,
    readonly minzoom = 0,
  ) {}

  /** Each feature needs an id, a use and a number of floors. */
  set(features: Feature[]) {
    const first = features.map((f) => outlines(f)[0]?.[0]?.[0]).find(Boolean);
    if (first) this.origin = MercatorCoordinate.fromLngLat(first as [number, number]);
    this.solids = new Solids(
      features.flatMap((f) => this.plans(f)),
      USES,
    );
    this.stale = { corners: true, triangles: true };
    this.map?.triggerRepaint();
  }

  only(wanted: (id: number) => boolean) {
    this.wanted = wanted;
    this.stale.triangles = true;
    this.map?.triggerRepaint();
  }

  /** The sun of the chosen hour, or null for the plain light of the map. */
  setSun(sun: Sun | null) {
    this.sun = sun && sun.altitude > 0 ? sun : null;
    this.map?.triggerRepaint();
  }

  onAdd(map: MapLibre, gl: WebGL2RenderingContext) {
    this.map = map;
    this.card = new Card(gl);
    this.stale = { corners: true, triangles: true };
  }

  onRemove() {
    this.card?.close();
    this.card = this.map = null;
  }

  render: CustomLayerInterface["render"] = (_gl, { defaultProjectionData }) => {
    if (!this.card || !this.map || this.map.getZoom() < this.minzoom) return;
    if (this.stale.corners) this.card.setCorners(this.solids.corners());
    if (this.stale.triangles) this.card.setTriangles(this.solids.triangles(this.wanted));
    this.stale = { corners: false, triangles: false };
    const { x, y } = this.origin;
    const matrix = place(defaultProjectionData.mainMatrix, [x, y], this.origin.meterInMercatorCoordinateUnits());
    const { azimuth, altitude } = this.sun ?? { ...LAMP, azimuth: LAMP.azimuth + this.map.getBearing() };
    const flat = Math.cos(altitude * RAD);
    const sun = [Math.sin(azimuth * RAD) * flat, Math.cos(azimuth * RAD) * flat, Math.sin(altitude * RAD)];
    this.card.draw(matrix, sun);
  };

  private plans({ id, geometry, properties }: Feature): Plan[] {
    const metre = this.origin.meterInMercatorCoordinateUnits();
    const flatten = ([lng, lat]: Position): Point => {
      const at = MercatorCoordinate.fromLngLat(new LngLat(lng, lat));
      return [(at.x - this.origin.x) / metre, (this.origin.y - at.y) / metre];
    };
    return outlines({ geometry }).map((rings) => ({
      id: Number(id),
      use: properties?.use,
      floors: properties?.floors ?? 0,
      rings: rings.map((r) => r.map(flatten)),
    }));
  }
}

function outlines({ geometry: g }: Pick<Feature, "geometry">): Position[][][] {
  return g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
}

/** The part that talks to the graphics card. */
class Card {
  private program: WebGLProgram;
  private corners: WebGLVertexArrayObject;
  private buffers: WebGLBuffer[];
  private count = { all: 0, shade: 0 };

  constructor(private gl: WebGL2RenderingContext) {
    this.program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`The buildings cannot be drawn: ${gl.getProgramInfoLog(this.program)}`);
    gl.useProgram(this.program);
    for (const [name, list] of Object.entries(LOOK_LISTS)) gl.uniform4fv(this.uniform(name), list);
    gl.uniform1f(this.uniform("floorM"), FLOOR_M);

    this.corners = gl.createVertexArray();
    this.buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
    gl.bindVertexArray(this.corners);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]);
    this.attribute(0, 3, gl.FLOAT, NUMBERS * 4, 0);
    this.attribute(1, 2, gl.FLOAT, NUMBERS * 4, 12);
    this.attribute(2, 3, gl.FLOAT, NUMBERS * 4, 20);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[1]);
    this.attribute(3, 3, gl.BYTE, TAGS, 0, true);
    this.attribute(4, 2, gl.BYTE, TAGS, 3);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers[2]);
    gl.bindVertexArray(null);
  }

  private uniform = (name: string) => this.gl.getUniformLocation(this.program, name);

  private attribute(at: number, size: number, type: number, step: number, from: number, share = false) {
    this.gl.enableVertexAttribArray(at);
    this.gl.vertexAttribPointer(at, size, type, share, step, from);
  }

  setCorners({ numbers, tags }: ReturnType<Solids["corners"]>) {
    const { gl } = this;
    [numbers, tags].forEach((data, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i]);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    });
  }

  setTriangles({ list, shade }: ReturnType<Solids["triangles"]>) {
    const { gl } = this;
    gl.bindVertexArray(this.corners);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.count = { all: list.length, shade };
  }

  draw(matrix: Matrix, sun: number[]) {
    const { gl, count } = this;
    if (!count.all) return;
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uniform("matrix"), false, matrix);
    gl.uniform3fv(this.uniform("eye"), eyeOf(matrix));
    gl.uniform3fv(this.uniform("sun"), sun);
    gl.bindVertexArray(this.corners);
    // Shade lies on the ground and must not hide anything.
    gl.depthMask(false);
    gl.drawElements(gl.TRIANGLES, count.shade, gl.UNSIGNED_INT, 0);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.drawElements(gl.TRIANGLES, count.all - count.shade, gl.UNSIGNED_INT, count.shade * 4);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(null);
  }

  close() {
    for (const b of this.buffers) this.gl.deleteBuffer(b);
    this.gl.deleteVertexArray(this.corners);
    this.gl.deleteProgram(this.program);
  }
}
