import { BoxGeometry, Group, Mesh, Object3D, ShapeGeometry, type Matrix4 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Facade } from "./facade";
import type { Materials } from "./materials";
import { brick, copies, flat, placed, shaded, shapeOf, strips, Walls, type Tint } from "./meshes";
import { along, area, dice, inside, middle, tidy, type Point } from "@/shared/lib/shapes";
import type { Block, Road, Surroundings } from "./surroundings";

/** Painted in this order, from the bottom up. */
const ORDER = {
  ground: -20,
  green: -18,
  water: -17,
  paving: -16,
  kerb: -15,
  gutter: -14.5,
  road: -14,
  line: -13,
  depth: -9,
};
const WALK_M = 3.4;
const TOWER_M = 55;
const DASH_M = 3;
/** Closer than this, buildings get more detail, and paving around them. */
const NEAR_M = 420;
const APRON_M = 9;

/** The city as it is: real outlines, heights and streets, with materials that suit each kind of building. */
export function surroundingCity({ blocks, roads, water, green }: Surroundings, m: Materials): Group {
  const group = new Group();
  const far = 3200;
  const everywhere: Point[] = [
    [-far, -far],
    [far, -far],
    [far, far],
    [-far, far],
  ];
  const wider = (by: number) => roads.map((r) => ({ line: r.line, width: r.width + by }));
  group.add(
    flat([[everywhere]], m.ground, ORDER.ground),
    flat(
      green.map((g) => [g]),
      m.grass,
      ORDER.green,
    ),
    flat(
      water.map((w) => [w]),
      m.water,
      ORDER.water,
    ),
    strips([...wider(WALK_M * 2), ...aprons(blocks)], m.paving, ORDER.paving),
    strips([...wider(0.44), ...green.map((ring) => ({ line: [...ring, ring[0]], width: 0.3 }))], m.kerb, ORDER.kerb),
    strips(wider(0.14), m.gutter, ORDER.gutter),
    strips(roads, m.asphalt, ORDER.road),
    strips(dashes(roads), m.line, ORDER.line),
    solidGround(everywhere, m),
    ...buildings(blocks, m),
  );
  return group;
}

/** Paving around the buildings nearby, as there would be between a wall and the street. */
const aprons = (blocks: Block[]) =>
  blocks
    .filter(({ rings, base }) => base < 3 && Math.hypot(...middle(rings[0])) < NEAR_M)
    .map(({ rings: [ring] }) => ({ line: [...ring, ring[0]], width: APRON_M }));

function solidGround(everywhere: Point[], m: Materials) {
  const ground = flat([[everywhere]], m.depth, ORDER.depth);
  m.depth.depthWrite = true;
  return ground;
}

type Wall = "plaster" | "limestone" | "concrete" | "panel";
/** Colours that walls in these cities have. They are multiplied with the photo of the wall. */
const TINTS: Record<Wall, Tint[]> = {
  plaster: [
    [0.96, 0.94, 0.9],
    [0.9, 0.84, 0.74],
    [0.8, 0.71, 0.58],
    [0.99, 0.98, 0.97],
    [0.7, 0.66, 0.6],
    [0.74, 0.6, 0.48],
  ],
  limestone: [
    [1, 0.97, 0.9],
    [1, 0.92, 0.8],
    [0.86, 0.82, 0.76],
  ],
  concrete: [
    [1, 0.98, 0.95],
    [0.82, 0.81, 0.79],
  ],
  panel: [
    [0.1, 0.12, 0.14],
    [0.16, 0.19, 0.21],
    [0.34, 0.36, 0.37],
    [0.08, 0.09, 0.09],
  ],
};

/** What one building is made of. Nobody recorded it, so it follows from its height and from a dice. */
function guess(high: number, roll: () => number): { wall: Wall; look: Facade; tint: Tint } {
  const between = (a: number, b: number) => a + (b - a) * roll();
  const pick = roll();
  const tower = high > TOWER_M;
  const wall: Wall = tower
    ? pick > 0.5
      ? "panel"
      : pick > 0.24
        ? "limestone"
        : "concrete"
    : pick > 0.42
      ? "plaster"
      : pick > 0.2
        ? "limestone"
        : pick > 0.08
          ? "concrete"
          : "panel";
  const ribbon = roll() > 0.74;
  const open: Facade["open"] =
    wall === "panel"
      ? [0.985, between(0.72, 0.9)]
      : ribbon
        ? [0.96, between(0.45, 0.58)]
        : tower
          ? [between(0.58, 0.76), between(0.62, 0.78)]
          : [between(0.34, 0.62), between(0.46, 0.66)];
  const look: Facade = {
    bay: wall === "panel" ? 3 : between(3, 4.4),
    floor: tower ? between(3.5, 4) : between(3.2, 3.7),
    open,
    deep: wall === "panel" ? 0.05 : between(0.2, tower ? 0.55 : 0.36),
    shop: high > 9 ? between(4, 4.8) : 0,
    tone: roll(),
    mirror: tower ? between(0.14, 0.3) : between(0.07, 0.14),
    room: wall === "panel" ? 3 : 1,
    seed: Math.floor(roll() * 900),
  };
  const shade = between(0.9, 1.04);
  const tints = TINTS[wall];
  const tint = tints[Math.floor(roll() * tints.length)].map((c) => c * shade) as Tint;
  return { wall, look, tint };
}

function buildings(blocks: Block[], m: Materials) {
  const walls: Record<Wall, Walls> = {
    plaster: new Walls(),
    limestone: new Walls(),
    concrete: new Walls(),
    panel: new Walls(),
  };
  const roofs: ShapeGeometry[] = [];
  const plant: Matrix4[] = [];
  const caps: Matrix4[] = [];
  for (const { rings, base, top } of blocks) {
    if (top - base < 2 || area(rings[0]) < 12) continue;
    const centre = middle(rings[0]);
    const roll = dice(Math.round(centre[0] * 31 + centre[1] * 17));
    const { wall, look, tint } = guess(top, roll);
    for (const ring of rings) walls[wall].add(ring, base, top, base > 3 ? { ...look, shop: 0 } : look, tint);
    const roof = new ShapeGeometry(shapeOf(rings));
    roof.rotateX(-Math.PI / 2);
    roof.translate(0, top - 0.6, 0);
    roofs.push(roof);
    if (Math.hypot(...centre) > NEAR_M) continue;
    // The edge of the roof sticks out a little, and machines stand behind it.
    if (wall !== "panel") caps.push(...edges(rings[0], top));
    if (area(rings[0]) > 120 && inside(centre, rings[0]))
      for (const [dx, dy, size] of [
        [0, 0, 1.6],
        [4.5, 1.5, 0.8],
        [-3.5, 3, 0.7],
      ]) {
        const at: Point = [centre[0] + dx, centre[1] + dy];
        if (inside(at, rings[0])) plant.push(placed(at, roll() * 3, size * (0.9 + roll() * 0.3), top - 0.6));
      }
  }
  const box = brick(2.4, 1.9, 1.9);
  box.translate(0, 0.95, 0);
  return [
    ...Object.entries(walls).map(([wall, w]) => w.mesh(m.facades[wall as Wall])),
    ...(roofs.length ? [shaded(new Mesh(mergeGeometries(roofs), m.roof))] : []),
    copies(box, m.plant, plant),
    copies(new BoxGeometry(1, 0.28, 0.5), m.roof, caps),
  ];
}

/** A bar along every edge of a roof. */
function edges(ring: Point[], up: number) {
  const r = tidy(ring);
  return r.map((a, i) => {
    const b = r[(i + 1) % r.length];
    hand.position.set((a[0] + b[0]) / 2, up, -(a[1] + b[1]) / 2);
    hand.rotation.set(0, Math.atan2(b[1] - a[1], b[0] - a[0]), 0);
    hand.scale.set(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.3, 1, 1);
    hand.updateMatrix();
    return hand.matrix.clone();
  });
}
const hand = new Object3D();

/** Short white lines down the middle of the bigger streets. */
function dashes(roads: Road[]) {
  return roads
    .filter((r) => r.main)
    .flatMap(({ line }) =>
      along(line, DASH_M * 3, DASH_M * 2).map(({ at: [x, y], way: [dx, dy] }) => ({
        line: [
          [x, y],
          [x + dx * DASH_M, y + dy * DASH_M],
        ] as Point[],
        width: 0.14,
      })),
    );
}
