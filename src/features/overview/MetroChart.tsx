import { useMemo } from "react";
import type { Currency } from "@/domain/planning/cities";
import type { PlotPoint } from "@/domain/plots";
import { distance, METRO_COLOR, money } from "@/shared/lib/format";
import { Dot } from "@/shared/ui/Dot";
import { valueByMetro, WALKABLE_M } from "./value-by-metro";

/** Land value against distance to the metro. */
export function MetroChart({ plots, currency }: { plots: PlotPoint[]; currency: Currency }) {
  const { bars, top, near, far } = useMemo(() => valueByMetro(plots), [plots]);
  const marks = bars.length ? [0, 0.33, 0.66, 1].map((at) => bars[Math.round(at * (bars.length - 1))].metroM) : [];
  return (
    <div className="mt-4">
      <p className="text-[13px] text-muted">Middle land value per m², nearest plots first</p>
      <div
        className="relative mt-4 flex h-[130px] items-end justify-between border-b border-line"
        role="img"
        aria-label={`Middle land value is ${currency} ${near.toLocaleString("en-US")} per square metre within ${WALKABLE_M} metres of a metro, and ${currency} ${far.toLocaleString("en-US")} beyond.`}
      >
        {bars.map((b, i) => (
          <i
            key={i}
            className="w-[2px] rounded-full"
            style={{
              height: `${Math.max(3, (b.value / top) * 100)}%`,
              background: b.metroM <= WALKABLE_M ? METRO_COLOR : "#cfd3cb",
            }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted tabular-nums">
        {marks.map((m, i) => (
          <span key={i}>{distance(m)}</span>
        ))}
      </div>
      <div className="mt-2.5 flex gap-5 text-[12.5px]">
        <span className="flex items-center gap-1.5">
          <Dot color={METRO_COLOR} />
          Walkable <b className="font-semibold tabular-nums">{near ? money(near, currency) : "None"}</b>
        </span>
        <span className="flex items-center gap-1.5">
          <Dot color="#cfd3cb" />
          Further <b className="font-semibold tabular-nums">{far ? money(far, currency) : "None"}</b>
        </span>
      </div>
    </div>
  );
}
