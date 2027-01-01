import { booleanPointInPolygon } from "@turf/turf";
import type { Feature, Position } from "geojson";

/** One building shape of the base map. Many real buildings can share one shape, and so one id. */
export type Standing = { id: number; top: number; base: number; parts: Position[][][] };
type Box = [west: number, south: number, east: number, north: number];
export type Site = { ring: Position[]; box: Box };

export function siteOf(ring: Position[]): Site {
  const [xs, ys] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  return { ring, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}

const apart = (a: Box, b: Box) => a[0] > b[2] || b[0] > a[2] || a[1] > b[3] || b[1] > a[3];
const reaches = (corners: Position[], into: Position[]) =>
  corners.some((c) => booleanPointInPolygon(c, { type: "Polygon", coordinates: [into] }));

/** Whether a real building is where a simulated one would stand. */
export function isOn(outer: Position[], sites: Site[]): boolean {
  const { box } = siteOf(outer);
  return sites.some((s) => !apart(box, s.box) && (reaches(outer, s.ring) || reaches(s.ring, outer)));
}

/**
 * Clears the land under simulated buildings. The base map stores many buildings as one shape, and a layer can only
 * hide a whole shape. So every shape with a building in the way is hidden, and its other buildings are drawn again.
 */
export function makeRoom(standing: Standing[], sites: Site[]): { hide: number[]; redraw: Feature[] } {
  const hide = new Set<number>();
  if (sites.length)
    for (const { id, parts } of standing)
      if (!hide.has(id) && parts.some(([outer]) => isOn(outer, sites))) hide.add(id);
  const redraw = standing
    .filter(({ id }) => hide.has(id))
    .flatMap(({ top, base, parts }) =>
      parts
        .filter(([outer]) => !isOn(outer, sites))
        .map((coordinates): Feature => ({
          type: "Feature",
          properties: { render_height: top, render_min_height: base },
          geometry: { type: "Polygon", coordinates },
        })),
    );
  return { hide: [...hide].sort((a, b) => a - b), redraw };
}
