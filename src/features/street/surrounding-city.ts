import { Group, Mesh, ShapeGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Materials } from "./materials";
import { flat, shaded, shapeOf, strips, Walls } from "./meshes";
import { along, area, dice, middle, type Point } from "./shapes";
import { BAY_M } from "./textures";
import type { Block, Road, Surroundings } from "./surroundings";

/** Painted in this order, from the bottom up. */
const ORDER = { ground: -20, green: -18, water: -17, paving: -16, kerb: -15, road: -14, line: -13 };
const WALK_M = 3.4;
const TOWER_M = 55;
const DASH_M = 3;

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
    strips(wider(WALK_M * 2), m.paving, ORDER.paving),
    strips(wider(0.5), m.kerb, ORDER.kerb),
    strips(roads, m.asphalt, ORDER.road),
    strips(dashes(roads), m.line, ORDER.line),
    ...buildings(blocks, m),
  );
  return group;
}

function buildings(blocks: Block[], m: Materials) {
  const kinds = { glass: new Walls(), dark: new Walls(), white: new Walls(), cream: new Walls() };
  const roofs: ShapeGeometry[] = [];
  for (const { rings, base, top } of blocks) {
    if (top - base < 2 || area(rings[0]) < 12) continue;
    const [x, y] = middle(rings[0]);
    const roll = dice(Math.round(x * 31 + y * 17));
    const pick = roll();
    const kind =
      top > TOWER_M ? (pick > 0.35 ? "glass" : pick > 0.15 ? "dark" : "white") : pick > 0.45 ? "white" : "cream";
    for (const ring of rings) kinds[kind].add(ring, base, top, BAY_M, 0.84 + roll() * 0.2);
    const roof = new ShapeGeometry(shapeOf(rings));
    roof.rotateX(-Math.PI / 2);
    roof.translate(0, top, 0);
    roofs.push(roof);
  }
  const walls = Object.entries(kinds).map(([kind, w]) => w.mesh(m.facades[kind as keyof typeof kinds]));
  return roofs.length ? [...walls, shaded(new Mesh(mergeGeometries(roofs), m.roof))] : walls;
}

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
