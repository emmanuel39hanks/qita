import { ASSUMPTIONS } from "@/domain/feasibility";
import type { Currency } from "@/domain/planning/cities";
import type { PlotPoint } from "@/domain/plots";
import { distance, METRO_COLOR, NO_USE_COLOR, USE_COLOR, USE_LABEL } from "@/shared/lib/format";

const WALK = ASSUMPTIONS.metroWalkM;

export type ColorBy = "use" | "value" | "metro";
export type ViewOptions = { colorBy: ColorBy; metro: boolean; prices: boolean; terrain: boolean };
export const METRO_LAYERS = ["walk-fill", "walk-line", "stations", "stations-name"] as const;
export const PLOT_LAYERS = ["plots-fill", "plots-line"] as const;

export const DEFAULT_VIEW: ViewOptions = { colorBy: "use", metro: false, prices: true, terrain: true };

export type Step = { from: number; color: string; label: string };
/** Light to dark, so the order is clear without reading the legend. */
export const VALUE_STEPS: Step[] = [
  { from: -Infinity, color: "#cfe3d6", label: "Under 3K" },
  { from: 3_000, color: "#96c4a8", label: "3K to 15K" },
  { from: 15_000, color: "#569a78", label: "15K to 60K" },
  { from: 60_000, color: "#1f5b4a", label: "60K or more" },
];
export const METRO_STEPS: Step[] = [
  { from: -Infinity, color: METRO_COLOR, label: `Under ${distance(WALK)}` },
  { from: WALK, color: "#5a8fbd", label: `${distance(WALK)} to 2 km` },
  { from: 2_000, color: "#a3c3dd", label: "2 to 5 km" },
  { from: 5_000, color: "#d6e3ee", label: "Over 5 km" },
];

/** The colour the map gives a plot, for pictures drawn outside the map. */
export function plotColor(p: PlotPoint, colorBy: ColorBy): string {
  if (colorBy === "use") return p.use ? USE_COLOR[p.use] : NO_USE_COLOR;
  const [value, steps] = colorBy === "value" ? [p.valueM2, VALUE_STEPS] : [p.metroM, METRO_STEPS];
  return value === null ? NO_USE_COLOR : steps.findLast((s) => value >= s.from)!.color;
}

export function legendFor(
  colorBy: ColorBy,
  currency: Currency,
): { title: string; items: { color: string; label: string }[] } {
  if (colorBy === "value") return { title: `Land value, ${currency} per m²`, items: VALUE_STEPS };
  if (colorBy === "metro") return { title: "Distance to the metro", items: METRO_STEPS };
  return {
    title: "Best use",
    items: [
      ...Object.entries(USE_COLOR).map(([use, color]) => ({ color, label: USE_LABEL[use as keyof typeof USE_LABEL] })),
      { color: NO_USE_COLOR, label: "Nothing works" },
    ],
  };
}
