import { USES, type Use } from "@/domain/feasibility";
import type { PlotPoint } from "@/domain/plots";
import { USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { Dot } from "@/shared/ui/Dot";

type Props = {
  /** Every plot the other filters allow, so the counts stay when one use is picked. */ plots: PlotPoint[];
  picked: Use[];
  onPick: (uses: Use[]) => void;
};

export const countUses = (plots: PlotPoint[]) =>
  USES.map((use) => ({ use, count: plots.filter((p) => p.use === use).length }));

/** One bar for all plots, split by best use. Each part is also a filter. */
export function UseShare({ plots, picked, onPick }: Props) {
  const parts = countUses(plots).sort((a, b) => b.count - a.count);
  const toggle = (u: Use) => onPick(picked.includes(u) ? picked.filter((v) => v !== u) : [...picked, u]);
  const faded = (u: Use) => picked.length > 0 && !picked.includes(u);
  return (
    <div role="group" aria-label="Filter by best use">
      <div aria-hidden className="flex h-3 gap-[2px]">
        {parts
          .filter((p) => p.count)
          .map(({ use, count }) => (
            <button
              key={use}
              type="button"
              tabIndex={-1}
              title={`${USE_LABEL[use]}: ${count} plots`}
              onClick={() => toggle(use)}
              className="min-w-[6px] rounded-[3px] transition-opacity"
              style={{ flex: count, background: USE_COLOR[use], opacity: faded(use) ? 0.25 : 1 }}
            />
          ))}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {parts.map(({ use, count }) => (
          <button
            key={use}
            type="button"
            aria-pressed={picked.includes(use)}
            onClick={() => toggle(use)}
            className={`-mx-1 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-ink/5 aria-pressed:bg-ink/8 ${faded(use) ? "text-muted" : ""}`}
          >
            <span className="block text-[15px] font-semibold tabular-nums">{count}</span>
            <span className="flex items-center gap-1 text-xs text-muted">
              <Dot color={USE_COLOR[use]} />
              {USE_LABEL[use]}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
