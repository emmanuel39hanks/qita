import { polygon, tesselate } from "@turf/turf";
import type { Use } from "@/domain/feasibility";
import { FLOOR_M } from "@/shared/lib/building-shape";
import { area, dice, inset, inside, nearest, tidy, way, type Point } from "@/shared/lib/shapes";

/** A building to draw: its outlines, in metres around the same point for all of them, and what it is for. */
export type Plan = { id: number; use: Use; floors: number; rings: Point[][] };

/** What a surface is, so the shader knows how to finish it. */
export const KIND = { wall: 0, roof: 1, trim: 2, plant: 3, shade: 4 } as const;
type Kind = (typeof KIND)[keyof typeof KIND];
type Spot3 = [east: number, north: number, up: number];
type Out = [east: number, north: number, up: number];

const PARAPET_M = 1.1;
const COPING_M = 0.5;
/** A pale path runs along the edge of every roof. */
const PATH_M = 2.6;
/** How far the soft shade around the foot of a building reaches. */
const SHADE_M = 7;
const PLANT_M = 3;
/** Numbers for each corner: where it is, its place on the wall, and the height, width and chance of that wall. */
export const NUMBERS = 8;
/** Small whole numbers for each corner: which way it faces, its kind, and the use. */
export const TAGS = 5;

/** Corners and triangles of many buildings, ready for the graphics card. Each building can be left out by its id. */
export class Solids {
  private numbers: number[] = [];
  private tags: number[] = [];
  private solid = new Map<number, number[]>();
  private shade = new Map<number, number[]>();

  constructor(
    plans: Plan[],
    private uses: readonly Use[],
  ) {
    for (const plan of plans) this.raise(plan);
  }

  corners() {
    return { numbers: new Float32Array(this.numbers), tags: new Int8Array(this.tags) };
  }

  /** The triangles to draw: first all the shade on the ground, then everything that stands. */
  triangles(wanted: (id: number) => boolean) {
    const pick = (of: Map<number, number[]>) => [...of].flatMap(([id, list]) => (wanted(id) ? list : []));
    const shade = pick(this.shade);
    return { list: new Uint32Array(shade.concat(pick(this.solid))), shade: shade.length };
  }

  private raise({ id, use, floors, rings: [outer, ...yards] }: Plan) {
    const ring = tidy(outer);
    if (ring.length < 3 || floors < 1) return;
    const top = floors * FLOOR_M;
    const draw = new Brush(this, this.uses.indexOf(use), top, dice(id)());
    const solid: number[] = [];
    const inner = inset(ring, COPING_M);
    draw.around(solid, ring, 0, top + PARAPET_M, KIND.wall);
    draw.between(solid, ring, inner, top + PARAPET_M);
    draw.around(solid, [...inner].reverse(), top, top + PARAPET_M, KIND.trim);
    const holes = yards.map((y) => tidy(y).reverse()).filter((y) => y.length > 2);
    for (const yard of holes) draw.around(solid, yard, 0, top + PARAPET_M, KIND.wall);
    const longest = way(...longestOf(ring));
    const field = inset(inner, PATH_M);
    // On a narrow roof the two sides of the path would cross.
    const roomy = field.every((p) => inside(p, inner) && nearest(p, inner, true).far > PATH_M * 0.6);
    if (roomy) draw.between(solid, inner, field, top);
    draw.lid(solid, [roomy ? field : inner, ...holes], top, KIND.roof, longest);
    for (const box of plantOn(inner, holes, longest)) {
      draw.around(solid, box, top, top + PLANT_M, KIND.plant);
      draw.lid(solid, [box], top + PLANT_M, KIND.trim);
    }
    const shade: number[] = [];
    draw.between(shade, inset(ring, -SHADE_M), ring, 0.2, KIND.shade);
    this.solid.set(id, solid);
    this.shade.set(id, shade);
  }

  /** @internal */
  corner(numbers: number[], tags: number[]) {
    this.numbers.push(...numbers);
    return this.tags.push(...tags) / TAGS - 1;
  }
}

class Brush {
  constructor(
    private into: Solids,
    private use: number,
    private top: number,
    private chance: number,
  ) {}

  private corner([east, north, up]: Spot3, along: number, high: number, wide: number, out: Out, kind: Kind) {
    const facing = out.map((n) => Math.round(n * 127));
    return this.into.corner([east, north, up, along, high, this.top, wide, this.chance], [...facing, kind, this.use]);
  }

  /** A wall along every edge. */
  around(list: number[], ring: Point[], from: number, to: number, kind: Kind) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const [dx, dy] = way(a, b);
      const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = (p: Point, along: number, h: number) => this.corner([...p, h], along, h, wide, [dy, -dx, 0], kind);
      const [p, q, r, s] = [at(a, 0, from), at(b, wide, from), at(b, wide, to), at(a, 0, to)];
      list.push(p, q, r, p, r, s);
    });
  }

  /** The flat strip between two rings with the same number of corners. Its place on the wall runs from 0 to 1. */
  between(list: number[], outer: Point[], inner: Point[], h: number, kind: Kind = KIND.trim) {
    const at = (p: Point, across: number) => this.corner([...p, h], across, h, 1, [0, 0, 1], kind);
    const pairs = outer.map((p, i) => [at(p, 0), at(inner[i], 1)]);
    pairs.forEach(([a, b], i) => {
      const [c, d] = pairs[(i + 1) % pairs.length];
      list.push(a, c, d, a, d, b);
    });
  }

  /** A flat roof. Its picture runs along `to`, so it lines up with the building and not with the north. */
  lid(list: number[], rings: Point[][], h: number, kind: Kind, [dx, dy]: Point = [1, 0]) {
    const closed = rings.map((r) => [...r, r[0]]);
    for (const { geometry } of tesselate(polygon(closed)).features)
      for (const [x, y] of geometry.coordinates[0].slice(0, 3))
        list.push(this.corner([x, y, h], x * dx + y * dy, y * dx - x * dy, 1, [0, 0, 1], kind));
  }
}

/** One or two boxes for the lifts and the cooling, where the roof is widest. None where they do not fit. */
function plantOn(roof: Point[], yards: Point[][], [dx, dy]: Point): Point[][] {
  const size = Math.sqrt(area(roof));
  if (size < 14) return [];
  const centre = widest(roof);
  const boxes: Point[][] = [];
  for (const [shift, scale] of [
    [-0.13, 0.22],
    [0.14, 0.15],
  ]) {
    const at: Point = [centre[0] + dx * size * shift, centre[1] + dy * size * shift];
    const [w, d] = [Math.min(size * scale, 22) / 2, Math.min(size * scale * 0.5, 9) / 2];
    const box = [
      [-w, -d],
      [w, -d],
      [w, d],
      [-w, d],
    ].map(([x, y]): Point => [at[0] + dx * x - dy * y, at[1] + dy * x + dx * y]);
    const clear = (p: Point) => inside(p, roof) && nearest(p, roof, true).far > 1 && !yards.some((y) => inside(p, y));
    if (box.every(clear)) boxes.push(box);
  }
  return boxes;
}

/** The spot furthest from every edge, give or take. */
function widest(ring: Point[], steps = 9): Point {
  const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const [west, south] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - west, Math.max(...ys) - south];
  let best = { at: ring[0], far: 0 };
  for (let i = 1; i < steps * steps; i++) {
    const at: Point = [west + (wide * (i % steps)) / steps, south + (high * Math.floor(i / steps)) / steps];
    const { far } = nearest(at, ring, true);
    if (far > best.far && inside(at, ring)) best = { at, far };
  }
  return best.at;
}

function longestOf(ring: Point[]): [Point, Point] {
  const far = ([a, b]: [Point, Point]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const edges = ring.map((a, i): [Point, Point] => [a, ring[(i + 1) % ring.length]]);
  return edges.reduce((best, e) => (far(e) > far(best) ? e : best));
}
