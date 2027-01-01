import { aside, along, inside, middle, nearest, type Point } from "@/shared/lib/shapes";
import type { Block, Road } from "./surroundings";

const CLOSEST_M = 24;
const FURTHEST_M = 95;
/** Nobody wants to start with their nose against a wall. */
const ROOM_M = 16;

export type Stand = { at: Point; towards: Point };

/** A pavement across the street from the plot, with a clear view of the building and room to see its top. */
export function whereToStand(edge: Point[], tall: number, roads: Road[], blocks: Block[]): Stand {
  const centre = middle(edge);
  const ideal = Math.max(CLOSEST_M, Math.min(FURTHEST_M, tall * 1.15));
  const close = blocks.filter((b) => nearest(centre, b.rings[0], true).far < 400);
  let best: { at: Point; cost: number } | null = null;
  for (const { line, width, main } of roads)
    for (const spot of along(line, 12))
      for (const side of [-1, 1]) {
        const at = aside(spot, side * (width / 2 + 1.7));
        if (inside(at, edge)) continue;
        const { far, at: front } = nearest(at, edge, true);
        if (far > 190) continue;
        const cost = Math.abs(far - ideal) + (main ? 0 : 12);
        if (best && cost >= best.cost) continue;
        if (
          close.some((b) => inside(at, b.rings[0]) || nearest(at, b.rings[0], true).far < ROOM_M) ||
          roads.some((r) => nearest(at, r.line).far < r.width / 2 + 0.8)
        )
          continue;
        if (!clear(at, front, close)) continue;
        best = { at, cost };
      }
  // Somewhere without streets, stand back from the corner that is furthest out.
  const corner = edge.reduce((a, b) => (Math.hypot(...b) > Math.hypot(...a) ? b : a));
  const back = 1 + ideal / Math.max(1, Math.hypot(corner[0] - centre[0], corner[1] - centre[1]));
  const at = best?.at ?? [centre[0] + (corner[0] - centre[0]) * back, centre[1] + (corner[1] - centre[1]) * back];
  const front = nearest(at, edge, true).at;
  return { at, towards: [(front[0] + centre[0] * 2) / 3, (front[1] + centre[1] * 2) / 3] };
}

/** Whether no building stands between two points. */
function clear(from: Point, to: Point, blocks: Block[]) {
  const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 3);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const p: Point = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    if (blocks.some((b) => inside(p, b.rings[0]))) return false;
  }
  return true;
}
