import type { PlotPoint } from "@/domain/plots";
import { USE_LABEL } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Plots whose name, area, use or number has every word. A name that starts with the words comes first. */
export function searchPlots(plots: PlotPoint[], query: string): PlotPoint[] {
  const words = plain(query)
    .split(/[\s,]+/)
    .filter(Boolean);
  if (!words.length) return plots;
  const whole = words.join(" ");
  const found = plots.flatMap((plot) => {
    const title = plain(plotTitle(plot));
    const text = `${title} ${plain(plot.district)} ${plot.use ? plain(USE_LABEL[plot.use]) : ""} ${plot.id}`;
    // "hotels" should find "Hotel".
    if (!words.every((w) => text.includes(w) || (w.length > 3 && w.endsWith("s") && text.includes(w.slice(0, -1)))))
      return [];
    return [{ plot, rank: title.startsWith(whole) ? 0 : title.includes(whole) ? 1 : 2 }];
  });
  return found.sort((a, b) => a.rank - b.rank).map((f) => f.plot);
}
