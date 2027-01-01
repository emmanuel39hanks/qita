import { centroid, transformScale } from "@turf/turf";
import type { Feature, Geometry } from "geojson";
import type { Building } from "@/domain/feasibility";

export const FLOOR_M = 3.6;

const GAP_M = 0.7;

/** One slab per floor, so a block reads as a building. */
export const floorSlabs = (geometry: Geometry, { use, floors }: Pick<Building, "use" | "floors">, id?: number) =>
  Array.from({ length: floors }, (_, i): Feature => ({
    type: "Feature",
    id,
    geometry,
    properties: { use, base: i * FLOOR_M, top: (i + 1) * FLOOR_M - GAP_M },
  }));

/** A building as one shape on the map, with what is needed to draw it. */
export const buildingFeature = (
  buildable: Geometry,
  buildableM2: number,
  footprintM2: number,
  { use, floors }: Pick<Building, "use" | "floors">,
): Feature => ({
  type: "Feature",
  properties: { use, floors, top: Math.round(floors * FLOOR_M) },
  geometry: footprint(buildable, buildableM2, footprintM2),
});

/** The buildable shape, shrunk to the footprint the building needs. */
export function footprint(buildable: Geometry, buildableM2: number, footprintM2: number): Geometry {
  const base: Feature = { type: "Feature", properties: {}, geometry: buildable };
  const scale = Math.sqrt(Math.min(1, footprintM2 / buildableM2));
  return transformScale(base, scale, { origin: centroid(base) }).geometry;
}
