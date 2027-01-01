import { X } from "lucide-react";
import { ASSUMPTIONS, USES } from "@/domain/feasibility";
import { DISTRICTS } from "@/domain/planning/districts";
import { isEmptyFilter, type PlotFilter } from "@/domain/plots";
import { describeFilter } from "@/shared/lib/describe-filter";
import { m2, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { Dropdown, type Option } from "@/shared/ui/Dropdown";

const USE_OPTIONS = USES.map((u) => ({ value: u, label: USE_LABEL[u], dot: USE_COLOR[u] }));
const DISTRICT_OPTIONS = DISTRICTS.map((d) => ({ value: d.name, label: d.name })).sort((a, b) =>
  a.label.localeCompare(b.label),
);
const SIZE_OPTIONS = [1000, 2500, 5000, 10_000, 25_000].map((n) => ({ value: n, label: `Over ${m2(n)}` }));
const METRO_OPTIONS = [400, ASSUMPTIONS.metroWalkM, 2000, 5000].map((value) => ({
  value,
  label: `Within ${value < 1000 ? `${value} m` : `${value / 1000} km`}`,
}));

/** The assistant can set a value that is not in the list, so show it as an extra choice. */
const withCurrent = (options: Option<number>[], value: number | null | undefined, label: (n: number) => string) =>
  value == null || options.some((o) => o.value === value) ? options : [...options, { value, label: label(value) }];

export function FilterBar({ filter, onChange }: { filter: PlotFilter; onChange: (f: PlotFilter) => void }) {
  const set = (change: PlotFilter) => onChange({ ...filter, ...change });
  // These have no menu of their own. Only the assistant sets them, so show them as a button that removes them.
  const { maxAreaM2, minLandValue, maxLandValue } = filter;
  const extra = describeFilter({ maxAreaM2, minLandValue, maxLandValue });
  const one = <T,>(v: T | null | undefined) => (v == null ? [] : [v]);
  return (
    <div className="flex flex-wrap gap-1.5 md:gap-2" role="group" aria-label="Filters">
      <Dropdown
        label="Best use"
        empty="All uses"
        multiple
        options={USE_OPTIONS}
        picked={filter.uses ?? []}
        onPick={(uses) => set({ uses })}
      />
      <Dropdown
        label="District"
        empty="All districts"
        options={DISTRICT_OPTIONS}
        picked={one(filter.district)}
        onPick={([district = null]) => set({ district })}
      />
      <Dropdown
        label="Plot size"
        empty="Any size"
        options={withCurrent(SIZE_OPTIONS, filter.minAreaM2, (n) => `Over ${m2(n)}`)}
        picked={one(filter.minAreaM2)}
        onPick={([minAreaM2 = null]) => set({ minAreaM2 })}
      />
      <Dropdown
        label="Metro distance"
        empty="Any metro distance"
        options={withCurrent(METRO_OPTIONS, filter.maxMetroM, (n) => `Within ${n.toLocaleString("en-US")} m`)}
        picked={one(filter.maxMetroM)}
        onPick={([maxMetroM = null]) => set({ maxMetroM })}
      />
      {extra && (
        <button
          type="button"
          onClick={() => set({ maxAreaM2: null, minLandValue: null, maxLandValue: null })}
          aria-label={`Remove filter: ${extra}`}
          className="card pointer-events-auto flex h-10 items-center gap-1.5 px-3.5 text-[13.5px] font-medium first-letter:uppercase md:h-12"
        >
          {extra}
          <X size={15} />
        </button>
      )}
      {!isEmptyFilter(filter) && (
        <button
          type="button"
          onClick={() => onChange({})}
          className="pointer-events-auto flex h-10 items-center gap-1.5 px-2 text-[13.5px] text-muted hover:text-ink md:h-12"
        >
          <X size={15} />
          Clear
        </button>
      )}
    </div>
  );
}
