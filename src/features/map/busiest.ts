import type { PlotPoint } from "@/domain/plots";

const NEAR_DEG = 0.014;

/** The plot with the most around it, counted by `weight`, so a view can open where there is something to see. */
export function busiest(plots: PlotPoint[], weight: (p: PlotPoint) => number): PlotPoint | null {
  let best: PlotPoint | null = null;
  let most = -1;
  for (const p of plots) {
    let sum = 0;
    for (const q of plots)
      if (Math.abs(q.lng - p.lng) < NEAR_DEG && Math.abs(q.lat - p.lat) < NEAR_DEG) sum += weight(q);
    if (sum > most) [best, most] = [p, sum];
  }
  return best;
}
