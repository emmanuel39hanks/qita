import type { Feature } from "geojson";
import type { Building } from "@/domain/feasibility";
import type { PlotDetail } from "@/domain/plots";
import { FLOOR_M, footprint } from "@/shared/lib/building-shape";

const GAP_M = 0.7;

/** One slab per floor, so the block reads as a building. */
export function buildingSlabs(plot: PlotDetail, b: Building): Feature[] {
  if (!plot.buildable || plot.site.buildableM2 <= 0 || b.floors < 1) return [];
  const geometry = footprint(plot.buildable, plot.site.buildableM2, b.footprintM2);
  return Array.from({ length: b.floors }, (_, i) => ({
    type: "Feature",
    geometry,
    properties: { use: b.use, base: i * FLOOR_M, top: (i + 1) * FLOOR_M - GAP_M },
  }));
}
