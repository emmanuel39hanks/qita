import { ASSUMPTIONS } from "@/domain/feasibility";
import { districtsOf } from "@/domain/planning/districts";
import { isEmptyFilter, type PlotFilter } from "@/domain/plots";
import { SunChoice } from "@/features/scene/SunChoice";
import { UseShare } from "@/features/overview/UseShare";
import { ValueRange } from "@/features/overview/ValueRange";
import { Dropdown } from "@/shared/ui/Dropdown";
import { Tabs } from "@/shared/ui/Tabs";
import type { Screen } from "./use-screen";

const ANY = "any";
const SIZES = [1000, 5000, 10_000];
const WALKS = [400, ASSUMPTIONS.metroWalkM, 2000];
const short = (n: number) => (n >= 1000 ? `${n / 1000}K` : String(n));

const change = (s: Screen, next: PlotFilter) => s.changeFilter({ ...s.plots.filter, ...next });

function DistrictPicker({ s }: { s: Screen }) {
  const { district } = s.plots.filter;
  return (
    <Dropdown
      label="District"
      empty="All districts"
      options={districtsOf(s.city.id).map((d) => ({ value: d.name, label: d.name }))}
      picked={district ? [district] : []}
      onPick={([d = null]) => change(s, { district: d })}
    />
  );
}

/** One row of choices for the smallest plot size. A size only the assistant can set shows as none picked. */
function SizePicker({ s }: { s: Screen }) {
  const { minAreaM2 } = s.plots.filter;
  return (
    <Tabs
      label="Plot size"
      tabs={[{ id: ANY, label: "Any" }, ...SIZES.map((n) => ({ id: String(n), label: `${short(n)}+` }))]}
      value={minAreaM2 == null ? ANY : String(minAreaM2)}
      onChange={(v) => change(s, { minAreaM2: v === ANY ? null : Number(v) })}
    />
  );
}

function MetroPicker({ s }: { s: Screen }) {
  const { maxMetroM } = s.plots.filter;
  return (
    <Tabs
      label="Distance to a metro"
      tabs={[
        { id: ANY, label: "Any" },
        ...WALKS.map((n) => ({ id: String(n), label: n < 1000 ? `${n} m` : `${n / 1000} km` })),
      ]}
      value={maxMetroM == null ? ANY : String(maxMetroM)}
      onChange={(v) => change(s, { maxMetroM: v === ANY ? null : Number(v) })}
    />
  );
}

const countOf = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "plot" : "plots"}`;

/** Wide and low, so the map stays in view while it changes. */
export function Filters({ s }: { s: Screen }) {
  const { filter } = s.plots;
  const set = (next: PlotFilter) => s.changeFilter({ ...filter, ...next });
  return (
    <>
      <div className="grid gap-x-7 gap-y-4 md:grid-cols-2">
        <div className="space-y-4">
          <div className="flex h-9 items-center justify-between">
            <h2 className="text-[17px] font-semibold tracking-tight">{countOf(s.plots.visible.length)}</h2>
            {!isEmptyFilter(filter) && (
              <button
                type="button"
                onClick={() => s.changeFilter({})}
                className="text-[13px] text-muted hover:text-ink"
              >
                Clear all
              </button>
            )}
          </div>
          <UseShare plots={s.without("uses")} picked={filter.uses ?? []} onPick={(uses) => set({ uses })} />
          <DistrictPicker s={s} />
        </div>
        <div className="space-y-3.5">
          <Field label="Land value">
            <ValueRange
              currency={s.city.currency}
              plots={s.without(["minLandValue", "maxLandValue"])}
              min={filter.minLandValue}
              max={filter.maxLandValue}
              onChange={(minLandValue, maxLandValue) => set({ minLandValue, maxLandValue })}
            />
          </Field>
          <div className={`grid gap-3.5 ${s.hasMetro ? "sm:grid-cols-[1fr_1.25fr]" : ""}`}>
            <Field label="Plot size, m²">
              <SizePicker s={s} />
            </Field>
            {s.hasMetro && (
              <Field label="Distance to a metro">
                <MetroPicker s={s} />
              </Field>
            )}
          </div>
        </div>
      </div>
      <div className="mt-4 border-t border-ink/10 pt-3.5">
        <SunChoice sun={s.scene.sun} city={s.city} onChange={(sun) => s.setScene({ ...s.scene, sun })} />
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[13px] font-medium">{label}</p>
      {children}
    </div>
  );
}
