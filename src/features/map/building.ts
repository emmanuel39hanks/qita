import type { Feature } from "geojson";
import type { Building } from "@/domain/feasibility";
import type { PlotDetail } from "@/domain/plots";
import { buildingFeature } from "@/shared/lib/building-shape";

/** The building on the open plot. Null when nothing can stand there. */
export function buildingOn(plot: PlotDetail, b: Building): Feature | null {
  if (!plot.buildable || plot.site.buildableM2 <= 0 || b.floors < 1) return null;
  return { id: plot.id ?? undefined, ...buildingFeature(plot.buildable, plot.site.buildableM2, b.footprintM2, b) };
}
