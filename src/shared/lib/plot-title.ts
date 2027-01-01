import type { PlotDetail } from "@/domain/plots";

export const plotTitle = (plot: Pick<PlotDetail, "id" | "name">) =>
  plot.name ?? (plot.id ? `Plot ${String(plot.id).slice(-5)}` : "Drawn plot");
