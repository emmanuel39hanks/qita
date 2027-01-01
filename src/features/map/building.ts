import type { Feature } from "geojson";
import type { Building } from "@/domain/feasibility";
import type { PlotDetail } from "@/domain/plots";
import { floorSlabs, footprint } from "@/shared/lib/building-shape";

/** The building on the open plot, floor by floor. */
export function buildingSlabs(plot: PlotDetail, b: Building): Feature[] {
  if (!plot.buildable || plot.site.buildableM2 <= 0 || b.floors < 1) return [];
  return floorSlabs(footprint(plot.buildable, plot.site.buildableM2, b.footprintM2), b);
}
