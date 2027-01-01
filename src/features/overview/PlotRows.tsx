import { useState } from "react";
import { currencyOf } from "@/domain/planning/cities";
import type { PlotPoint } from "@/domain/plots";
import { m2, money, USE_COLOR, USE_LABEL } from "@/shared/lib/format";

const PAGE = 40;

/** Plots by land value, highest first. */
export function PlotRows({ plots, onSelect }: { plots: PlotPoint[]; onSelect: (id: number) => void }) {
  const [shown, setShown] = useState(PAGE);
  if (!plots.length)
    return <p className="px-5 py-6 text-sm text-muted">No plots match. Clear the filters to see them all.</p>;
  return (
    <ul className="px-2">
      {plots.slice(0, shown).map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => onSelect(p.id)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-ink/5"
          >
            <i
              aria-hidden
              className="h-8 w-1 shrink-0 rounded-full"
              style={{ background: p.use ? USE_COLOR[p.use] : undefined }}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{p.name ?? p.district}</span>
              <span className="block truncate text-[12.5px] text-muted">
                {p.use ? USE_LABEL[p.use] : "Nothing works"}, {m2(p.areaM2)}
              </span>
            </span>
            <span className="text-sm font-semibold tabular-nums">
              {p.landValue ? money(p.landValue, currencyOf(p)) : "None"}
            </span>
          </button>
        </li>
      ))}
      {plots.length > shown && (
        <li>
          <button
            type="button"
            onClick={() => setShown(shown + PAGE)}
            className="my-1 w-full rounded-xl py-2.5 text-[13px] font-medium text-muted hover:bg-ink/5 hover:text-ink"
          >
            Show more
          </button>
        </li>
      )}
    </ul>
  );
}
