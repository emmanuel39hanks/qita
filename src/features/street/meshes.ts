import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  Shape,
  ShapeGeometry,
  type Material,
} from "three";
import { PARAPET_M, type Facade } from "./facade";
import { aside, tidy, way, type Point, type Spot } from "@/shared/lib/shapes";

export type Tint = [red: number, green: number, blue: number];

/** The scene has east on x and north on -z, so a point on the ground is [east, 0, -north]. */
export class Walls {
  private at: number[] = [];
  private out: number[] = [];
  private uv: number[] = [];
  private tint: number[] = [];
  private cell: number[] = [];
  private look: number[] = [];
  private glass: number[] = [];

  /**
   * One wall along every edge. Its picture is measured in metres. With a facade, each edge gets a whole number of
   * bays and floors, so no window is cut by a corner or by the roof.
   */
  add(ring: Point[], from: number, to: number, f?: Facade, tint: Tint = [1, 1, 1]) {
    const r = tidy(ring);
    const high = to - from;
    const above = high - (f?.shop ?? 0) - PARAPET_M;
    const floor = f ? above / Math.max(1, Math.round(above / f.floor)) : 1;
    r.forEach((a, i) => {
      const b = r[(i + 1) % r.length];
      const [dx, dy] = way(a, b);
      const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const corners = [
        [a, from, 0],
        [b, from, far],
        [b, to, far],
        [a, from, 0],
        [b, to, far],
        [a, to, 0],
      ] as const;
      for (const [[x, y], h, u] of corners) {
        this.at.push(x, h, -y);
        this.out.push(dy, 0, dx);
        this.uv.push(u, h);
        if (!f) continue;
        this.tint.push(...tint);
        this.cell.push(far / Math.max(1, Math.round(far / f.bay)), floor, ...f.open);
        this.look.push(from, f.shop, f.seed, f.deep);
        this.glass.push(high, f.tone, f.mirror, f.room);
      }
    });
  }

  mesh(material: Material) {
    const g = new BufferGeometry();
    const parts = { position: [this.at, 3], normal: [this.out, 3], uv: [this.uv, 2] } as const;
    const facade = {
      color: [this.tint, 3],
      cell: [this.cell, 4],
      look: [this.look, 4],
      glass: [this.glass, 4],
    } as const;
    for (const [name, [values, size]] of Object.entries({ ...parts, ...(this.cell.length && facade) }))
      g.setAttribute(name, new Float32BufferAttribute(values, size));
    return shaded(new Mesh(g, material));
  }
}

/** A block whose picture is measured in metres, so stone keeps its real size on a wide slab and on a thin post. */
export function brick(w: number, h: number, d: number) {
  const g = new BoxGeometry(w, h, d);
  const uv = g.getAttribute("uv");
  // Four points for each side: right, left, top, bottom, front, back.
  const sides = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let i = 0; i < uv.count; i++) {
    const [across, up] = sides[Math.floor(i / 4)];
    uv.setXY(i, uv.getX(i) * across, uv.getY(i) * up);
  }
  return g;
}

export function shaded<T extends Mesh>(mesh: T, casts = true): T {
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  return mesh;
}

export function shapeOf([outer, ...holes]: Point[][]) {
  const shape = new Shape();
  tidy(outer).forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  for (const hole of holes) {
    const path = new Shape();
    tidy(hole).forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    shape.holes.push(path);
  }
  return shape;
}

/**
 * Things that lie on the ground. They all have the same height, and are painted in order like paper cut-outs,
 * because real layers a few millimetres apart would flicker.
 */
export function flat(shapes: Point[][][], material: Material, order: number) {
  const geometry = new ShapeGeometry(shapes.filter((s) => s[0].length > 2).map(shapeOf));
  geometry.rotateX(-Math.PI / 2);
  return laid(new Mesh(geometry, material), order);
}

function laid(mesh: Mesh, order: number) {
  (mesh.material as Material).depthWrite = false;
  mesh.renderOrder = order;
  mesh.receiveShadow = true;
  return mesh;
}

/** A strip along each line, as wide as asked, with rounded joints. */
export function strips(lines: { line: Point[]; width: number }[], material: Material, order: number) {
  const at: number[] = [];
  const uv: number[] = [];
  const corner = ([x, y]: Point) => {
    at.push(x, 0, -y);
    uv.push(x, y);
  };
  for (const { line, width } of lines) {
    const half = width / 2;
    line.forEach((p, i) => {
      // A circle at every point fills the gaps where strips meet.
      for (let k = 0; k < 10; k++) {
        const [a, b] = [(k / 10) * 2 * Math.PI, ((k + 1) / 10) * 2 * Math.PI];
        corner(p);
        corner([p[0] + Math.cos(a) * half, p[1] + Math.sin(a) * half]);
        corner([p[0] + Math.cos(b) * half, p[1] + Math.sin(b) * half]);
      }
      if (!i) return;
      const from: Spot = { at: line[i - 1], way: way(line[i - 1], p) };
      const to: Spot = { at: p, way: from.way };
      const [r1, l1, r2, l2] = [aside(from, half), aside(from, -half), aside(to, half), aside(to, -half)];
      for (const c of [r1, r2, l2, r1, l2, l1]) corner(c);
    });
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute(
    "normal",
    new Float32BufferAttribute(
      at.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  return laid(new Mesh(g, material), order);
}

const hand = new Object3D();
/** Where one copy of a thing stands. `turn` is in radians, clockwise from north. */
export function placed([x, y]: Point, turn = 0, size = 1, up = 0): Matrix4 {
  hand.position.set(x, up, -y);
  hand.rotation.set(0, -turn, 0);
  hand.scale.setScalar(size);
  hand.updateMatrix();
  return hand.matrix.clone();
}
export const turnOf = ([dx, dy]: Point) => Math.atan2(dx, dy);

/** The same thing in many places, drawn in one go. */
export function copies(geometry: BufferGeometry, material: Material, places: Matrix4[], casts = true) {
  const mesh = shaded(new InstancedMesh(geometry, material, places.length), casts);
  places.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.frustumCulled = false;
  return mesh;
}
