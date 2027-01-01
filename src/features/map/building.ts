import { centroid, transformScale } from "@turf/turf";
import type { Feature, Geometry } from "geojson";
import type { Building } from "@/domain/feasibility";
import type { PlotDetail } from "@/domain/plots";

const FLOOR_M = 3.6;
const GAP_M = 0.7;

/** One slab per floor, so the block reads as a building. The footprint is the buildable shape, shrunk to size. */
export function buildingSlabs(plot: PlotDetail, b: Building): Feature[] {
  if (!plot.buildable || plot.site.buildableM2 <= 0 || b.floors < 1) return [];
  const base: Feature<Geometry> = { type: "Feature", properties: {}, geometry: plot.buildable };
  const scale = Math.sqrt(Math.min(1, b.footprintM2 / plot.site.buildableM2));
  const { geometry } = transformScale(base, scale, { origin: centroid(base) });
  return Array.from({ length: b.floors }, (_, i) => ({
    type: "Feature",
    geometry,
    properties: { use: b.use, base: i * FLOOR_M, top: (i + 1) * FLOOR_M - GAP_M },
  }));
}
