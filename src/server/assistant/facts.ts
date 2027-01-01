import { compare, tallestUseful, type Changes } from "@/domain/feasibility";
import { CITIES } from "@/domain/planning/cities";
import type { PlotDetail } from "@/domain/plots";
import { describeChanges } from "@/shared/lib/describe-changes";
import { distance, m2, money, USE_LABEL } from "@/shared/lib/format";

/** The calculator's results for one plot, as text the assistant can quote. */
export function plotFacts(plot: PlotDetail, changes: Changes = {}): string {
  const { best, all } = compare(plot.site, changes);
  const edits = describeChanges(plot.site, { price: 1, cost: 1, maxFloors: tallestUseful(plot.site), ...changes });
  const { site } = plot;
  return [
    `Plot in ${plot.district}, ${CITIES[plot.city].name}. Area ${m2(site.areaM2)}. Nearest metro: ${site.metroM === null ? "none" : distance(site.metroM)}.`,
    `Floor area ratio ${site.rules.far}. Height limit ${site.rules.maxFloors} floors.`,
    edits.length
      ? `The person changed these inputs, and every result below includes them: ${edits.join(", ")}.`
      : "No inputs were changed.",
    `Best use: ${best ? USE_LABEL[best.use] : "none"}.`,
    ...all.map(
      (r) =>
        `${USE_LABEL[r.use]}: ${!r.allowed ? "not allowed in this district" : `land value ${money(r.landValue, r.currency)}, finished value ${money(r.value, r.currency)}, build cost ${money(r.buildCost, r.currency)}, ${r.floors} floors`}. ${r.why}`,
    ),
  ].join("\n");
}
