import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Materials } from "./materials";
import { copies, placed, turnOf } from "./meshes";
import { along, aside, dice, inside, nearest, way, type Point } from "./shapes";
import type { Stand } from "./standing";
import type { Block, Road } from "./surroundings";

const PALM_M = 7.2;
const NEAR = { palms: 260, cars: 230, people: 110, lamps: 320 };

/** Palms, cars, lamps and people, so the size of the building makes sense. They are made up, and only for scale. */
export function streetLife(roads: Road[], blocks: Block[], plot: Point[], { at, towards }: Stand, m: Materials): Group {
  const group = new Group();
  const roll = dice(11);
  const close = blocks.filter((b) => b.rings[0].some(([x, y]) => Math.hypot(x, y) < 400));
  const free = (p: Point, room: number, onPlot = false) =>
    (onPlot || !inside(p, plot)) &&
    !close.some((b) => b.base < 4 && inside(p, b.rings[0])) &&
    !roads.some((r) => nearest(p, r.line).far < r.width / 2 + room);
  const within = (p: Point, far: number) => Math.hypot(p[0] - at[0], p[1] - at[1]) < far;
  const ahead = way(at, towards);
  /** Nothing large stands right in front of someone who has just arrived. */
  const blocksView = (p: Point) => {
    const [dx, dy] = way(at, p);
    return within(p, 15) || (within(p, 55) && dx * ahead[0] + dy * ahead[1] > 0.985);
  };

  const palms: Point[] = [];
  const lamps: Matrix4[] = [];
  const people: Point[] = [];
  const cars: Matrix4[] = [];
  for (const { line, width, main } of roads) {
    for (const spot of along(line, 13))
      for (const side of [-1, 1]) {
        const p = aside(spot, side * (width / 2 + 2.3));
        if (main && within(p, NEAR.palms) && !blocksView(p) && free(p, 1.2) && palms.length < 260) palms.push(p);
      }
    if (main)
      for (const spot of along(line, 34, 7)) {
        const p = aside(spot, width / 2 + 0.8);
        if (within(p, NEAR.lamps) && free(p, 0.4)) lamps.push(placed(p, turnOf(spot.way)));
      }
    for (const spot of along(line, 9)) {
      const side = roll() > 0.5 ? 1 : -1;
      const p = aside(spot, side * (width / 2 + 1.2 + roll() * 1.6));
      if (roll() > 0.62 && within(p, NEAR.people) && !within(p, 5) && free(p, 0.5)) people.push(p);
    }
    if (width >= 7)
      for (const spot of along(line, 17, 4 + roll() * 12)) {
        if (roll() > 0.5 || !within(spot.at, NEAR.cars)) continue;
        // Traffic keeps right, in both countries.
        const forward = roll() > 0.5;
        const p = aside(spot, (forward ? 1 : -1) * (width / 4));
        if (within(p, 18)) continue;
        cars.push(placed(p, turnOf(spot.way) + (forward ? 0 : Math.PI)));
      }
  }
  const palmSpots = palms.map((p) => placed(p, roll() * 6.3, 0.85 + roll() * 0.4));
  group.add(
    copies(trunk(), m.trunk, palmSpots),
    copies(crown(), m.leaf, palmSpots),
    copies(lamp(), m.pole, lamps),
    ...traffic(cars, m, roll),
    ...walkers(people, m, roll),
  );
  return group;
}

/** Palms inside the edge of the plot, once it is built. */
export function garden(edge: Point[], building: Point[], m: Materials): Group {
  const roll = dice(5);
  const spots = along([...edge, edge[0]], 9)
    .map((s) => s.at)
    .filter((p) => !inside(p, building) && nearest(p, building, true).far > 2.6)
    .map((p) => placed(p, roll() * 6.3, 0.75 + roll() * 0.35));
  const group = new Group();
  const bed = new BoxGeometry(2.2, 0.45, 2.2);
  bed.translate(0, 0.22, 0);
  group.add(copies(trunk(), m.trunk, spots), copies(crown(), m.leaf, spots), copies(bed, m.kerb, spots));
  return group;
}

function trunk() {
  const g = new CylinderGeometry(0.17, 0.27, PALM_M, 9, 8);
  g.translate(0, PALM_M / 2, 0);
  const at = g.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const t = at.getY(i) / PALM_M;
    // It leans a little, and its rings are where old leaves grew.
    at.setX(i, at.getX(i) * (1 + 0.14 * Math.sin(t * 50)) + 0.5 * t * t);
  }
  g.computeVertexNormals();
  return g;
}

function crown() {
  const leaves: BufferGeometry[] = [];
  const roll = dice(3);
  for (let i = 0; i < 26; i++) {
    const g = new PlaneGeometry(1.15, 3.3, 2, 7);
    g.translate(0, 1.65, 0);
    const droop = 0.2 + (i / 26) * 1.15;
    const at = g.getAttribute("position");
    for (let k = 0; k < at.count; k++) {
      const [x, along] = [at.getX(k), at.getY(k)];
      const bend = 0.9 - droop * 0.75 - along * (0.16 + droop * 0.2);
      at.setXYZ(k, x, Math.sin(bend) * along - Math.abs(x) * 0.32, Math.cos(bend) * along);
    }
    g.rotateY(i * 2.4 + roll() * 0.3);
    leaves.push(g);
  }
  const g = mergeGeometries(leaves);
  g.translate(0.5, PALM_M, 0);
  g.computeVertexNormals();
  return g;
}

function lamp() {
  const pole = new CylinderGeometry(0.05, 0.09, 8, 8);
  pole.translate(0, 4, 0);
  const arm = new BoxGeometry(2, 0.07, 0.09);
  arm.translate(-1, 8, 0);
  const head = new BoxGeometry(0.7, 0.09, 0.26);
  head.translate(-2, 7.97, 0);
  return mergeGeometries([pole, arm, head]);
}

const COLORS = ["#f2f2ef", "#f2f2ef", "#dadcdc", "#2b2d30", "#8f9497", "#7c2f2a", "#31485e"];

/** A plain saloon, drawn from the side and given a width. */
function traffic(places: Matrix4[], m: Materials, roll: () => number) {
  const side = (points: [number, number][], width: number) => {
    const s = new Shape();
    points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const g = new ExtrudeGeometry(s, { depth: width - 0.24, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 3 });
    g.translate(0, 0, -(width - 0.24) / 2);
    // The front is towards north, the way a turn of zero looks.
    return g.rotateY(Math.PI / 2);
  };
  const body = mergeGeometries([
    side(
      [
        [-2.2, 0.36],
        [2.2, 0.36],
        [2.28, 0.7],
        [1.25, 0.95],
        [-1.9, 1.0],
        [-2.28, 0.86],
      ],
      1.84,
    ),
    side(
      [
        [-1.2, 1.44],
        [0.1, 1.45],
        [-0.15, 1.5],
        [-1.0, 1.5],
      ],
      1.4,
    ),
  ]);
  const cabin = side(
    [
      [-1.9, 0.95],
      [1.15, 0.93],
      [0.25, 1.44],
      [-1.25, 1.44],
    ],
    1.54,
  );
  const wheels = mergeGeometries(
    [-1.38, 1.38].flatMap((z) =>
      [-0.82, 0.82].map((x) => {
        const g = new CylinderGeometry(0.34, 0.34, 0.24, 18);
        g.rotateZ(Math.PI / 2);
        return g.translate(x, 0.34, z);
      }),
    ),
  );
  const paint = copies(body, m.car, places);
  places.forEach((_, i) => paint.setColorAt(i, new Color(COLORS[Math.floor(roll() * COLORS.length)])));
  return [paint, copies(cabin, m.carGlass, places), copies(wheels, m.tyre, places)];
}

/** People as in an architect's model: a robe, and a head. */
function walkers(places: Point[], m: Materials, roll: () => number) {
  const outline = [
    [0.26, 0.03],
    [0.235, 0.5],
    [0.2, 1],
    [0.235, 1.3],
    [0.21, 1.42],
    [0.08, 1.49],
    [0.0, 1.5],
  ].map(([x, y]) => new Vector2(x, y));
  const robe = new LatheGeometry(outline, 14);
  robe.scale(1, 1, 0.72);
  const scarf = new SphereGeometry(0.135, 14, 10);
  scarf.scale(1, 1.2, 1.05);
  scarf.translate(0, 1.64, 0.03);
  const head = new SphereGeometry(0.112, 14, 10);
  head.scale(0.92, 1.22, 1);
  head.translate(0, 1.62, -0.05);
  const at = places.map((p) => placed(p, roll() * 6.3, 0.94 + roll() * 0.12));
  const cloth = copies(mergeGeometries([robe, scarf]), m.cloth, at);
  const colors = ["#f4f2ec", "#f4f2ec", "#20201f", "#20201f", "#5d6670", "#8c7a5c"];
  at.forEach((_, i) => cloth.setColorAt(i, new Color(colors[Math.floor(roll() * colors.length)])));
  return [cloth, copies(head, m.skin, at)];
}
