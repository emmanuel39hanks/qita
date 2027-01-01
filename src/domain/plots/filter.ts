import type { Use } from "../feasibility";
import type { PlotPoint } from "./types";

export type PlotFilter = {
  uses?: Use[] | null;
  minAreaM2?: number | null;
  maxAreaM2?: number | null;
  maxMetroM?: number | null;
  minLandValue?: number | null;
  maxLandValue?: number | null;
  district?: string | null;
};

const atLeast = (value: number | null, min?: number | null) => min == null || (value ?? -Infinity) >= min;
const atMost = (value: number | null, max?: number | null) => max == null || (value ?? Infinity) <= max;

export function matchesFilter(plot: PlotPoint, f: PlotFilter): boolean {
  return (
    (!f.uses?.length || (plot.use !== null && f.uses.includes(plot.use))) &&
    atLeast(plot.areaM2, f.minAreaM2) &&
    atMost(plot.areaM2, f.maxAreaM2) &&
    atMost(plot.metroM, f.maxMetroM) &&
    atLeast(plot.landValue, f.minLandValue) &&
    atMost(plot.landValue, f.maxLandValue) &&
    (!f.district || plot.district === f.district)
  );
}

export const isEmptyFilter = (f: PlotFilter) =>
  Object.values(f).every((v) => v == null || (Array.isArray(v) && !v.length));
