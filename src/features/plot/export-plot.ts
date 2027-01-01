import type { PlotDetail } from "@/domain/plots";
import { downloadJson } from "@/shared/lib/download";
import type { Scenario } from "./use-scenario";

export function exportPlot(plot: PlotDetail, { best, results, changes }: Scenario) {
  downloadJson(
    `qita-${plot.id ?? "plot"}.geojson`,
    {
      type: "Feature",
      geometry: plot.geometry,
      properties: {
        name: plot.name,
        district: plot.district,
        areaM2: Math.round(plot.site.areaM2),
        metroM: plot.site.metroM,
        bestUse: best?.use ?? null,
        landValueAED: best ? Math.round(best.landValue) : null,
        changes,
        comparison: results,
        note: "Sample prices, costs and planning rules. Shape from OpenStreetMap contributors (ODbL) or drawn by hand.",
      },
    },
    "application/geo+json",
  );
}
