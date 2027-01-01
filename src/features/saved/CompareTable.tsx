import { useEffect, useRef, useState } from "react";
import { breakEven, cashFlow } from "@/domain/appraisal";
import { compare, type Result } from "@/domain/feasibility";
import type { PlotDetail } from "@/domain/plots";
import { api } from "@/shared/lib/api";
import { distance, m2, money, percent, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";
import { Dot } from "@/shared/ui/Dot";

export const SIDE_BY_SIDE = 4;
type Column = { plot: PlotDetail; best: Result | null };
/** `score` marks the best plot in a row. Higher is better. */
type Row = { label: string; show: (c: Column) => React.ReactNode; score?: (c: Column) => number | null };

const ROWS: Row[] = [
  {
    label: "Best use",
    show: ({ best }) =>
      best ? (
        <span className="inline-flex items-center gap-1.5">
          <Dot color={USE_COLOR[best.use]} />
          {USE_LABEL[best.use]}
        </span>
      ) : (
        "None"
      ),
  },
  {
    label: "Land value",
    show: ({ best }) => (best ? money(best.landValue, best.currency) : "None"),
    score: ({ best }) => best?.landValue ?? null,
  },
  {
    label: "Land value per m²",
    show: ({ best }) => (best ? money(best.landValuePerM2, best.currency) : "None"),
    score: ({ best }) => best?.landValuePerM2 ?? null,
  },
  { label: "Plot area", show: ({ plot }) => m2(plot.site.areaM2), score: ({ plot }) => plot.site.areaM2 },
  { label: "Floors", show: ({ best }) => best?.floors ?? "None" },
  { label: "Floor area", show: ({ best }) => (best ? m2(best.floorAreaM2) : "None") },
  {
    label: "Metro",
    show: ({ plot }) => (plot.site.metroM === null ? "None near" : distance(plot.site.metroM)),
    score: ({ plot }) => (plot.site.metroM === null ? null : -plot.site.metroM),
  },
  { label: "Cash needed", show: ({ best }) => (best ? money(cashFlow(best).peakFunding, best.currency) : "None") },
  {
    label: "Prices can fall by",
    show: ({ best }) => {
      const b = best && breakEven(best);
      return b ? percent(-b.price) : "None";
    },
    score: ({ best }) => {
      const b = best && breakEven(best);
      return b ? -b.price : null;
    },
  },
];

/** Plots that show the same rounded figure share first place. */
const isTop = (score: number | null, top: number) => score !== null && Math.abs(score - top) <= Math.abs(top) * 0.005;

/** The last few saved plots side by side. */
export function CompareTable({ ids, onOpen }: { ids: number[]; onOpen: (id: number) => void }) {
  const [found, setFound] = useState<Map<number, PlotDetail | null>>(new Map());
  const asked = useRef(new Set<number>());
  const shown = ids.slice(-SIDE_BY_SIDE);

  useEffect(() => {
    // Each plot is asked for once, even when the list changes while others are still loading.
    for (const id of ids.slice(-SIDE_BY_SIDE)) {
      if (asked.current.has(id)) continue;
      asked.current.add(id);
      void api
        .plot(id)
        .catch(() => null)
        .then((plot) => setFound((was) => new Map(was).set(id, plot)));
    }
  }, [ids]);

  const columns = shown.flatMap((id): Column[] => {
    const plot = found.get(id);
    return plot ? [{ plot, best: compare(plot.site).best }] : [];
  });
  const failed = shown.filter((id) => found.get(id) === null).length;
  return (
    <section aria-label="Comparison" className="card drop p-5">
      {columns.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13.5px] tabular-nums">
            <thead>
              <tr>
                <td className="w-[150px]" />
                {columns.map(({ plot }) => (
                  <th key={plot.id} scope="col" className="pb-3 pr-3 align-bottom font-normal">
                    <button
                      type="button"
                      onClick={() => onOpen(plot.id!)}
                      className="text-left font-semibold underline-offset-2 hover:underline"
                    >
                      {plotTitle(plot)}
                    </button>
                    <span className="block text-xs text-muted">{plot.district}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => {
                const scores = columns.map((c) => row.score?.(c) ?? null);
                const top = columns.length > 1 ? Math.max(...scores.map((s) => s ?? -Infinity)) : NaN;
                return (
                  <tr key={row.label} className="border-t border-line">
                    <th scope="row" className="py-2.5 pr-3 font-normal text-muted">
                      {row.label}
                    </th>
                    {columns.map((c, i) => (
                      <td
                        key={c.plot.id}
                        className={`py-2.5 pr-3 ${isTop(scores[i], top) ? "font-semibold text-good" : ""}`}
                      >
                        {row.show(c)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {columns.length > 1 && (
            <p className="mt-2 text-xs text-muted">
              Green marks the strongest plot in each row. Sample prices and rules.
            </p>
          )}
        </div>
      ) : (
        !failed && <p className="py-6 text-center text-sm text-muted">Loading the plots.</p>
      )}
      {failed > 0 && (
        <p role="alert" className="mt-3 text-sm text-muted">
          {failed === 1 ? "One plot" : `${failed} plots`} did not load. Close this and try again.
        </p>
      )}
    </section>
  );
}
