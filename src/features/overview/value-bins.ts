import type { PlotPoint } from "@/domain/plots";

/** Land values run from under a million to several billion, so each bar covers the same multiple, not the same amount. */
const LOW = 1e6;
const HIGH = 1e9;
export const BINS = 24;

/** The land value where a bar starts. The ends are open: the first has no lower limit and the last no upper one. */
export const edge = (i: number) => LOW * (HIGH / LOW) ** (i / BINS);
const binOf = (value: number) =>
  Math.max(0, Math.min(BINS - 1, Math.floor((Math.log(value / LOW) / Math.log(HIGH / LOW)) * BINS)));

export function valueBins(plots: PlotPoint[]): number[] {
  const bins = Array<number>(BINS).fill(0);
  for (const p of plots) if (p.landValue) bins[binOf(p.landValue)]++;
  return bins;
}

/** The bar an amount falls on, for a limit that came from somewhere else. */
export const handleOf = (value: number) =>
  Math.max(0, Math.min(BINS, Math.round((Math.log(value / LOW) / Math.log(HIGH / LOW)) * BINS)));
