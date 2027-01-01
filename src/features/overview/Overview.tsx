import { ArrowUpRight } from "lucide-react";
import { useMemo } from "react";
import type { PlotPoint } from "@/domain/plots";
import { aed, distance, m2, METRO_COLOR, percent, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { Card } from "@/shared/ui/Card";
import { Dot } from "@/shared/ui/Dot";
import { groupPlots } from "./group-plots";
import { valueByMetro, WALKABLE_M } from "./value-by-metro";

type Props = { plots: PlotPoint[]; onSelect: (id: number) => void; onReport: () => void };

export function Overview({ plots, onSelect, onReport }: Props) {
  return (
    <div className="pointer-events-none absolute right-5 bottom-10 left-[92px] z-10 hidden h-[236px] grid-cols-[1.35fr_1fr] gap-3 md:grid xl:grid-cols-[1.35fr_1fr_1fr] [@media(max-height:620px)]:hidden">
      <UseChart plots={plots} onReport={onReport} />
      <TopPlots plots={plots} onSelect={onSelect} onReport={onReport} />
      <MetroChart plots={plots} />
    </div>
  );
}

const PANEL = "pointer-events-auto flex min-w-0 flex-col p-4";

function UseChart({ plots, onReport }: { plots: PlotPoint[]; onReport: () => void }) {
  const { groups, tallest } = useMemo(() => groupPlots(plots), [plots]);
  return (
    <Card className={PANEL}>
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold tracking-tight">Best use of each plot</h2>
        <button
          type="button"
          disabled={!plots.length}
          onClick={onReport}
          aria-label="Create a report for these plots"
          className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full border border-line hover:bg-paper disabled:opacity-40"
        >
          <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="mt-1 flex items-end justify-between gap-4">
        <p className="text-[30px] leading-9 font-medium tracking-tight tabular-nums">
          {plots.length}
          <span className="ml-1.5 text-[13px] font-normal tracking-normal text-muted">plots</span>
        </p>
        <ul className="flex gap-4 xl:gap-6">
          {groups.map(({ use, count }) => (
            <li key={use}>
              <span className="flex items-center gap-1.5 text-sm font-medium tabular-nums">
                <Dot color={USE_COLOR[use]} />
                {percent(plots.length ? count / plots.length : 0)}
              </span>
              <span className="text-xs text-muted">{USE_LABEL[use]}</span>
            </li>
          ))}
        </ul>
      </div>
      <div
        className="mt-auto flex h-[78px] items-end gap-3"
        role="img"
        aria-label="Land value per square metre for each best use. In each colour, plots nearest the metro come first."
      >
        {/* Square root keeps the low bars readable next to the offices. */}
        {groups
          .filter((g) => g.bars.length)
          .map((g) => (
            <div key={g.use} className="flex h-full items-end justify-between" style={{ flex: g.bars.length }}>
              {g.bars.map((v, i) => (
                <i
                  key={i}
                  className="w-[1.5px] rounded-full"
                  style={{ height: `${Math.max(6, Math.sqrt(v / tallest) * 100)}%`, background: USE_COLOR[g.use] }}
                />
              ))}
            </div>
          ))}
      </div>
      <p className="mt-1.5 text-[11.5px] text-muted">Taller means more value per m². Nearest the metro first.</p>
    </Card>
  );
}

function TopPlots({ plots, onSelect, onReport }: Props) {
  return (
    <Card className={PANEL}>
      <div className="flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold tracking-tight">Highest land value</h2>
        <button
          type="button"
          disabled={!plots.length}
          onClick={onReport}
          className="text-[13px] font-medium text-good hover:underline disabled:opacity-40"
        >
          Report
        </button>
      </div>
      <div className="mt-1.5 flex justify-between border-b border-line pb-1 text-xs text-muted">
        <span>Plot</span>
        <span>Land value</span>
      </div>
      <ul className="divide-y divide-line">
        {plots.slice(0, 4).map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onSelect(p.id)}
              className="grid w-full grid-cols-[1fr_auto_70px] items-center gap-2 py-[7px] text-left text-[13px] hover:opacity-60"
            >
              <span className="truncate">
                {p.name ?? p.district} <span className="text-muted">{m2(p.areaM2)}</span>
              </span>
              {p.use ? (
                <span
                  className="rounded-full px-2 py-0.5 text-[11.5px] font-medium"
                  style={{
                    background: `${USE_COLOR[p.use]}1f`,
                    color: `color-mix(in srgb, ${USE_COLOR[p.use]} 75%, black)`,
                  }}
                >
                  {USE_LABEL[p.use]}
                </span>
              ) : (
                <span />
              )}
              <span className="text-right font-medium tabular-nums">{p.landValue ? aed(p.landValue) : "None"}</span>
            </button>
          </li>
        ))}
        {!plots.length && (
          <li className="py-3 text-[13px] text-muted">No plots match. Clear the filters to see them all.</li>
        )}
      </ul>
    </Card>
  );
}

function MetroChart({ plots }: { plots: PlotPoint[] }) {
  const { bars, top, near, far } = useMemo(() => valueByMetro(plots), [plots]);
  const marks = bars.length ? [0, 0.33, 0.66, 1].map((at) => bars[Math.round(at * (bars.length - 1))].metroM) : [];
  return (
    <Card className={`${PANEL} hidden! xl:flex!`}>
      <h2 className="text-[15px] font-semibold tracking-tight">Value and the metro</h2>
      <p className="text-xs text-muted">Middle land value per m², nearest plots first</p>
      <div
        className="relative mt-auto flex h-[92px] items-end justify-between border-b border-line"
        role="img"
        aria-label={`Middle land value is AED ${near.toLocaleString("en-US")} per square metre within ${WALKABLE_M} metres of a metro, and AED ${far.toLocaleString("en-US")} beyond.`}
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
          Walkable <b className="font-semibold tabular-nums">{near ? aed(near) : "None"}</b>
        </span>
        <span className="flex items-center gap-1.5">
          <Dot color="#cfd3cb" />
          Further <b className="font-semibold tabular-nums">{far ? aed(far) : "None"}</b>
        </span>
      </div>
    </Card>
  );
}
