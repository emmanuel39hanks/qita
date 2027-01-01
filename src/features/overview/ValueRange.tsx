import type { Currency } from "@/domain/planning/cities";
import type { PlotPoint } from "@/domain/plots";
import { money } from "@/shared/lib/format";
import { BINS, edge, handleOf, valueBins } from "./value-bins";

type Props = {
  plots: PlotPoint[];
  currency: Currency;
  min: number | null | undefined;
  max: number | null | undefined;
  onChange: (min: number | null, max: number | null) => void;
};

/** How many plots there are at each land value, with two handles to keep only some of them. */
export function ValueRange({ plots, currency, min, max, onChange }: Props) {
  const bins = valueBins(plots);
  const tallest = Math.max(1, ...bins);
  const from = min == null ? 0 : handleOf(min);
  const to = max == null ? BINS : handleOf(max);
  const set = (a: number, b: number) => onChange(a <= 0 ? null : edge(a), b >= BINS ? null : edge(b));
  const at = (i: number) => `${(i / BINS) * 100}%`;
  return (
    <div>
      <div
        className="flex h-14 items-end gap-[2px]"
        role="img"
        aria-label="How many plots there are at each land value, lowest first"
      >
        {bins.map((n, i) => (
          <i
            key={i}
            title={`${n} plots from ${money(edge(i), currency)}`}
            className={`flex-1 rounded-t-[3px] transition-colors ${i >= from && i < to ? "bg-brand" : "bg-ink/15"}`}
            style={{ height: n ? `${Math.max(6, (n / tallest) * 100)}%` : 2 }}
          />
        ))}
      </div>
      <div className="relative mt-1 h-7">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink/12" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand"
          style={{ left: at(from), right: `${100 - (to / BINS) * 100}%` }}
        />
        <input
          type="range"
          className="range-pair"
          aria-label="Lowest land value"
          aria-valuetext={from ? money(edge(from), currency) : "No limit"}
          min={0}
          max={BINS}
          value={from}
          onChange={(e) => set(Math.min(Number(e.target.value), to - 1), to)}
        />
        <input
          type="range"
          className="range-pair"
          aria-label="Highest land value"
          aria-valuetext={to < BINS ? money(edge(to), currency) : "No limit"}
          min={0}
          max={BINS}
          value={to}
          onChange={(e) => set(from, Math.max(Number(e.target.value), from + 1))}
        />
      </div>
      <p className="flex justify-between text-[13px] font-medium tabular-nums">
        <span>{from ? money(edge(from), currency) : "Any"}</span>
        <span>{to < BINS ? money(edge(to), currency) : "Any"}</span>
      </p>
    </div>
  );
}
