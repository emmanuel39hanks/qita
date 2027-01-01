import { ASSUMPTIONS } from "@/domain/feasibility";
import type { PlotPoint } from "@/domain/plots";

export const WALKABLE_M = ASSUMPTIONS.metroWalkM;

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b),
    mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Plots sorted by distance to the metro, in equal groups, with the middle land value of each. */
export function valueByMetro(plots: PlotPoint[], maxBars = 60) {
  const known = plots
    .flatMap((p) => (p.metroM === null ? [] : [{ metroM: p.metroM, value: p.valueM2 ?? 0 }]))
    .sort((a, b) => a.metroM - b.metroM);
  const count = Math.min(maxBars, known.length);
  const bars = Array.from({ length: count }, (_, i) => {
    const part = known.slice(Math.floor((i * known.length) / count), Math.floor(((i + 1) * known.length) / count));
    return { metroM: part[part.length - 1].metroM, value: median(part.map((p) => p.value)) };
  });
  return {
    bars,
    top: Math.max(1, ...bars.map((b) => b.value)),
    near: Math.round(median(known.filter((p) => p.metroM <= WALKABLE_M).map((p) => p.value))),
    far: Math.round(median(known.filter((p) => p.metroM > WALKABLE_M).map((p) => p.value))),
  };
}
