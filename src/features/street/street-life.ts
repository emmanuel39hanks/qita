import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  PlaneGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Materials } from "./materials";
import { brick, copies, placed, turnOf, Walls } from "./meshes";
import { along, aside, dice, inside, nearest, way, type Point } from "@/shared/lib/shapes";
import type { Stand } from "./standing";
import type { Block, Road } from "./surroundings";

const PALM_M = 7.6;
const NEAR = { palms: 240, lamps: 320 };
const EVERY = { palms: 21, lamps: 34, garden: 15 };

/** Palms and lamps along the bigger streets. They are made up, and only there for scale. */
export function streetLife(roads: Road[], blocks: Block[], plot: Point[], { at, towards }: Stand, m: Materials): Group {
  const roll = dice(11);
  const close = blocks.filter((b) => b.rings[0].some(([x, y]) => Math.hypot(x, y) < 400));
  const free = (p: Point, room: number) =>
    !inside(p, plot) &&
    !close.some((b) => b.base < 4 && inside(p, b.rings[0])) &&
    !roads.some((r) => nearest(p, r.line).far < r.width / 2 + room);
  const within = (p: Point, far: number) => Math.hypot(p[0] - at[0], p[1] - at[1]) < far;
  const ahead = way(at, towards);
  /** Nothing large stands right in front of someone who has just arrived. */
  const blocksView = (p: Point) => {
    const [dx, dy] = way(at, p);
    return within(p, 22) || (within(p, 70) && dx * ahead[0] + dy * ahead[1] > 0.9);
  };

  const palms: Point[] = [];
  const lamps: Matrix4[] = [];
  for (const { line, width, main } of roads) {
    if (!main) continue;
    for (const spot of along(line, EVERY.palms))
      for (const side of [-1, 1]) {
        const p = aside(spot, side * (width / 2 + 2.3));
        const apart = palms.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 9);
        if (apart && within(p, NEAR.palms) && !blocksView(p) && free(p, 1.2)) palms.push(p);
      }
    for (const spot of along(line, EVERY.lamps, 7)) {
      const p = aside(spot, width / 2 + 0.8);
      if (within(p, NEAR.lamps) && free(p, 0.4)) lamps.push(placed(p, turnOf(spot.way)));
    }
  }
  const spots = palms.map((p) => placed(p, roll() * 6.3, 0.85 + roll() * 0.4));
  return new Group().add(...palmsAt(spots, m), copies(lamp(), m.pole, lamps), copies(bulb(), m.bulb, lamps, false));
}

/** Palms inside the edge of the plot, once it is built. */
export function garden(edge: Point[], building: Point[], m: Materials): Group {
  const roll = dice(5);
  const spots = along([...edge, edge[0]], EVERY.garden)
    .map((s) => s.at)
    .filter((p) => !inside(p, building) && nearest(p, building, true).far > 3.2)
    .map((p) => placed(p, roll() * 6.3, 0.72 + roll() * 0.3));
  const bed = brick(2.4, 0.5, 2.4);
  bed.translate(0, 0.25, 0);
  const soil = brick(2, 0.04, 2);
  soil.translate(0, 0.5, 0);
  return new Group().add(...palmsAt(spots, m), copies(bed, m.kerb, spots), copies(soil, m.soil, spots, false));
}

const palmsAt = (spots: Matrix4[], m: Materials) => [copies(trunk(), m.trunk, spots), copies(crown(), m.leaf, spots)];

function trunk() {
  const g = new CylinderGeometry(0.19, 0.27, PALM_M, 14, 26);
  g.translate(0, PALM_M / 2, 0);
  const at = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < at.count; i++) {
    const t = at.getY(i) / PALM_M;
    // It leans a little, and gets thicker at the top, where old leaves were cut.
    const thick = 1 + 0.06 * Math.sin(t * 90) + 0.5 * Math.max(0, t - 0.84) * 5;
    at.setXYZ(i, at.getX(i) * thick + 0.4 * t * t, at.getY(i), at.getZ(i) * thick);
    uv.setXY(i, uv.getX(i) * 1.1, t * PALM_M * 0.55);
  }
  g.computeVertexNormals();
  return g;
}

/** Long leaves that rise, arch and hang, oldest lowest. */
function crown() {
  const leaves: BufferGeometry[] = [];
  const roll = dice(3);
  const count = 64;
  for (let i = 0; i < count; i++) {
    const age = i / count;
    const long = 3.9 - age * 0.7;
    const g = new PlaneGeometry(0.86, long, 2, 9);
    g.translate(0, long / 2, 0);
    const at = g.getAttribute("position");
    const steps = 9;
    const rise = 1.42 - age * 1.75 + (roll() - 0.5) * 0.2;
    const bend = 0.95 + age * 0.35 + roll() * 0.25;
    // Walk along the stem, so the leaf keeps its length while it bends.
    const stem = [[0, 0]];
    for (let k = 1; k <= 60; k++) {
      const angle = rise - bend * (k / 60) ** 1.4;
      const [out, up] = stem[k - 1];
      stem.push([out + (Math.cos(angle) * long) / 60, up + (Math.sin(angle) * long) / 60]);
    }
    for (let k = 0; k < at.count; k++) {
      const [out, up] = stem[Math.round((at.getY(k) / long) * steps) * Math.floor(60 / steps)];
      at.setXYZ(k, at.getX(k), up - Math.abs(at.getX(k)) * 0.55, out);
    }
    g.rotateY(i * 2.39996 + roll() * 0.3);
    leaves.push(g);
  }
  const g = mergeGeometries(leaves);
  // Light falls on the crown as on one round shape. Flat leaves would flash between black and white.
  const at = g.getAttribute("position");
  const normal = g.getAttribute("normal");
  const tint: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i) + 1.4, at.getZ(i)];
    const far = Math.hypot(x, y, z) || 1;
    normal.setXYZ(i, x / far, y / far, z / far);
    // Little light gets in between the leaves, and the lowest ones are dry.
    const deep = Math.min(1, 0.22 + Math.hypot(x, z) * 0.42) * (y < 0.4 ? 0.7 : 1);
    tint.push(deep * (y < 0.2 ? 1.12 : 1), deep, deep * 0.9);
  }
  g.setAttribute("color", new Float32BufferAttribute(tint, 3));
  g.translate(0.4, PALM_M - 0.1, 0);
  return g;
}

/** The lit underside of a street lamp. */
const bulb = () => new BoxGeometry(0.62, 0.03, 0.2).translate(-1.9, 7.93, 0);

/** Posts and tape, the way a surveyor marks out land. */
export function markers(edge: Point[], m: Materials): Group {
  const ring = [...edge, edge[0]];
  const post = new BoxGeometry(0.09, 1.2, 0.09).translate(0, 0.6, 0);
  const tape = new Walls();
  tape.add(edge, 0.94, 1.06);
  return new Group().add(
    copies(
      post,
      m.edge,
      along(ring, 5).map((s) => placed(s.at)),
    ),
    tape.mesh(m.edge),
  );
}

function lamp() {
  const pole = new CylinderGeometry(0.05, 0.09, 8, 10);
  pole.translate(0, 4, 0);
  const arm = new BoxGeometry(1.8, 0.06, 0.08);
  arm.translate(-0.9, 8, 0);
  const head = new BoxGeometry(0.7, 0.07, 0.24);
  head.translate(-1.9, 7.98, 0);
  return mergeGeometries([pole, arm, head]);
}
