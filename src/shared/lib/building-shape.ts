import { centroid, transformScale } from "@turf/turf";
import type { Feature, Geometry } from "geojson";
import type { Building } from "@/domain/feasibility";

export const FLOOR_M = 3.6;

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
