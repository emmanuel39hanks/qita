import { BoxGeometry, ExtrudeGeometry, Group, Matrix4, Object3D } from "three";
import type { Use } from "@/domain/feasibility";
import { FLOOR_M } from "@/shared/lib/building-shape";
import { PARAPET_M, type Facade } from "./facade";
import { BALCONY_M, FRAME, type Finish } from "./finishes";
import type { Materials } from "./materials";
import { brick, copies, placed, shapeOf, turnOf, Walls } from "./meshes";
import { area, inset, tidy, way, type Point, type Spot } from "@/shared/lib/shapes";

const RAIL_M = 1.05;
const MANY = 4000;
const ENTRANCE = { wide: 9, deep: 3.4, up: FLOOR_M - 0.55 };

/** The building that the numbers ask for: its real footprint and number of floors, in the chosen finish. */
export function newBuilding(outline: Point[], floors: number, use: Use, finish: Finish, m: Materials): Group {
  const group = new Group();
  const ring = tidy(outline, 1);
  const { slab, postEvery, postWidth, postDepth, heavy, mirror, ...sizes } = FRAME[finish];
  const frame = m.frames[finish];
  const back = Math.max(sizes.back, BALCONY_M[use] ?? 0);
  const top = floors * FLOOR_M;

  const pane: Facade = {
    bay: 1.5,
    floor: FLOOR_M,
    open: [1, 1],
    deep: 0,
    shop: 0,
    tone: finish === "glass" ? 0.55 : 0.2,
    mirror,
    room: use === "offices" || use === "retail" ? 5 : 3,
    seed: 4,
  };
  const glass = new Walls();
  // The glass runs on behind the edge of the roof, where a facade has no windows.
  glass.add(inset(ring, back), FLOOR_M, top + PARAPET_M, pane);
  glass.add(inset(ring, Math.max(back, 0.4) + 1.3), 0, FLOOR_M + PARAPET_M, { ...pane, bay: 3, mirror: 0.08, seed: 1 });
  group.add(glass.mesh(m.facades.own));

  const floor = new ExtrudeGeometry(shapeOf([ring]), { depth: slab, bevelEnabled: false });
  floor.rotateX(-Math.PI / 2);
  group.add(
    copies(
      floor,
      frame,
      Array.from({ length: floors }, (_, i) => new Matrix4().makeTranslation(0, (i + 1) * FLOOR_M - slab, 0)),
    ),
  );

  const stand = ({ at, way: w }: Spot) => placed(at, turnOf(w) + Math.PI / 2);
  // Just proud of the floors, so their edges do not fight.
  const line = inset(ring, postDepth / 2 - 0.08);
  const foot = heavy ? 0 : FLOOR_M - slab;
  const post = brick(postWidth, top + 0.05 - foot, postDepth);
  post.translate(0, (top + 0.05 + foot) / 2, 0);
  group.add(copies(post, frame, posts(line, postEvery).slice(0, MANY).map(stand)));
  if (!heavy) {
    const column = brick(0.5, FLOOR_M - slab, 0.5);
    column.translate(0, (FLOOR_M - slab) / 2, 0);
    group.add(copies(column, frame, posts(inset(ring, 0.5), postEvery * 6).map(stand)));
  }

  // A low wall hides the machines on the roof.
  const parapet = new Walls();
  parapet.add(ring, top, top + 1.2);
  parapet.add([...inset(ring, 0.35)].reverse(), top, top + 1.2);
  group.add(parapet.mesh(frame));
  if (area(ring) > 300) {
    const plant = new Walls();
    plant.add(inset(ring, 6), top, top + 2.8);
    group.add(plant.mesh(m.plant));
  }

  // A canopy over the door, in the middle of the longest side.
  const [a, b] = longest(ring);
  const [dx, dy] = way(a, b);
  const canopy = brick(ENTRANCE.wide, 0.22, ENTRANCE.deep);
  canopy.translate(0, ENTRANCE.up, 0);
  const out = ENTRANCE.deep / 2 - 0.6;
  const door: Point = [(a[0] + b[0]) / 2 + dy * out, (a[1] + b[1]) / 2 - dx * out];
  group.add(copies(canopy, frame, [stand({ at: door, way: [dx, dy] })]));

  if (BALCONY_M[use]) group.add(...rails(ring, floors, m));
  return group;
}

const sides = (ring: Point[]) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]] as const);
const long = ([a, b]: readonly [Point, Point]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const longest = (ring: Point[]) => sides(ring).reduce((best, side) => (long(side) > long(best) ? side : best));

/** One on every corner, and the rest at equal steps in between. */
function posts(ring: Point[], every: number): Spot[] {
  return sides(ring).flatMap(([a, b]) => {
    const count = Math.max(1, Math.round(long([a, b]) / every));
    return Array.from({ length: count }, (_, i) => ({
      at: [a[0] + ((b[0] - a[0]) * i) / count, a[1] + ((b[1] - a[1]) * i) / count] as Point,
      way: way(a, b),
    }));
  });
}

/** Glass rails along the edge of every balcony, with a thin bar on top. */
function rails(ring: Point[], floors: number, m: Materials) {
  const glass = new Walls();
  const line = inset(ring, 0.14);
  for (let i = 1; i < floors; i++) glass.add(line, i * FLOOR_M, i * FLOOR_M + RAIL_M);
  const bars: Matrix4[] = [];
  const hand = new Object3D();
  for (const [a, b] of sides(line))
    for (let f = 1; f < floors && bars.length < MANY * 2; f++) {
      hand.position.set((a[0] + b[0]) / 2, f * FLOOR_M + RAIL_M, -(a[1] + b[1]) / 2);
      hand.rotation.set(0, Math.atan2(b[1] - a[1], b[0] - a[0]), 0);
      hand.scale.set(long([a, b]), 1, 1);
      hand.updateMatrix();
      bars.push(hand.matrix.clone());
    }
  const pane = glass.mesh(m.rail);
  pane.castShadow = false;
  return [pane, copies(new BoxGeometry(1, 0.05, 0.05), m.pole, bars, false)];
}
