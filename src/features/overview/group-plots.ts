import { USES } from "@/domain/feasibility";
import type { PlotPoint } from "@/domain/plots";

/** Plots per best use, each with thin chart bars that average a few plots, nearest the metro first. */
export function groupPlots(plots: PlotPoint[], maxBars = 96) {
  const groups = USES.map((use) => {
    const list = plots.filter((p) => p.use === use).sort((a, b) => (a.metroM ?? Infinity) - (b.metroM ?? Infinity));
    const size = Math.min(list.length, Math.max(1, Math.round((list.length / plots.length) * maxBars)) || 0);
    const bars = Array.from({ length: size }, (_, i) => {
      const part = list.slice(Math.floor((i * list.length) / size), Math.floor(((i + 1) * list.length) / size));
      return part.reduce((sum, p) => sum + (p.valueM2 ?? 0), 0) / part.length;
    });
    return { use, count: list.length, bars };
  });
  return { groups, tallest: Math.max(1, ...groups.flatMap((g) => g.bars)) };
}
