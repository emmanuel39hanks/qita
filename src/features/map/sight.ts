import type { Position } from "geojson";

const M_PER_DEGREE = 110_950;
const RAD = Math.PI / 180;
/** Parts of the landmark itself do not hide it. */
const AROUND_TARGET_M = 250;

export type Block = { rings: Position[][]; top: number };
type Flat = [number, number];

/** East and north of a point, in metres. Good enough across one city. */
export const flatten =
  ([lng, lat]: Position) =>
  ([x, y]: Position): Flat => [(x - lng) * Math.cos(lat * RAD) * M_PER_DEGREE, (y - lat) * M_PER_DEGREE];

/** How far along a direction a line from the origin crosses each edge of a ring. */
export function crossings(ring: Flat[], [dx, dy]: Flat): number[] {
  const found: number[] = [];
  for (let i = 1; i < ring.length; i++) {
    const [[ax, ay], [bx, by]] = [ring[i - 1], ring[i]];
    const [ex, ey] = [bx - ax, by - ay];
    const cross = dx * ey - dy * ex;
    if (Math.abs(cross) < 1e-9) continue;
    const along = (ax * ey - ay * ex) / cross;
    const on = (ax * dy - ay * dx) / cross;
    if (along > 0 && on >= 0 && on <= 1) found.push(along);
  }
  return found;
}

/**
 * The lowest height from which the top of a landmark clears every building on the way, in metres.
 * For each building: draw a line from the landmark's top over the building's edge, and see how high it is at the window.
 */
export function clearsAt(eye: Position, target: Position, targetTop: number, blocks: Block[]): number {
  const flat = flatten(eye);
  const [x, y] = flat(target);
  const far = Math.hypot(x, y);
  const way: Flat = [x / far, y / far];
  let needed = 0;
  for (const { rings, top } of blocks)
    for (const ring of rings) {
      const last = Math.max(0, ...crossings(ring.map(flat), way));
      if (last < 5 || last > far - AROUND_TARGET_M) continue;
      if (top >= targetTop) return Infinity;
      // The far edge asks for the most height when the landmark is taller than the building.
      needed = Math.max(needed, targetTop - ((targetTop - top) * far) / (far - last));
    }
  return needed;
}
