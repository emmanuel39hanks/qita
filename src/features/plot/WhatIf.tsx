import { useMemo } from "react";
import { sensitivity, STEPS } from "@/domain/appraisal";
import type { PlotDetail } from "@/domain/plots";
import { short, signed, USE_COLOR } from "@/shared/lib/format";
import { Slider } from "@/shared/ui/Slider";
import type { Scenario } from "./use-scenario";

const SHARE = {
  min: 0.7,
  max: 1.3,
  step: 0.01,
  format: (v: number) => (Math.round((v - 1) * 100) === 0 ? "No change" : signed(v - 1)),
};

export function WhatIf({
  plot,
  scenario: { changes, changed, tallest, shown, change, reset },
}: {
  plot: PlotDetail;
  scenario: Scenario;
}) {
  const grid = useMemo(() => sensitivity(shown.use, plot.site, changes), [shown.use, plot, changes]);
  const top = Math.max(1, ...grid.flat().map((c) => c.landValue));
  return (
    <div className="grid gap-x-6 gap-y-3 md:grid-cols-[1fr_1.15fr]">
      <div>
        <Slider label="Prices and rents" value={changes.price} {...SHARE} onChange={(price) => change({ price })} />
        <Slider label="Build cost" value={changes.cost} {...SHARE} onChange={(cost) => change({ cost })} />
        <Slider
          label="Height limit, in floors"
          value={changes.maxFloors}
          min={1}
          max={tallest}
          onChange={(maxFloors) => change({ maxFloors })}
        />
      </div>
      <div className="md:border-l md:border-ink/8 md:pl-6">
        <div className="mb-1 flex h-6 items-center justify-between">
          <h3 className="text-[13px] font-medium">Land value, by price and build cost</h3>
          {changed && (
            <button type="button" onClick={reset} className="text-[13px] text-muted underline underline-offset-2">
              Reset
            </button>
          )}
        </div>
        <table className="w-full table-fixed border-separate border-spacing-[3px] text-center text-[11.5px] tabular-nums">
          <thead>
            <tr className="text-muted">
              <th scope="col" className="text-left font-normal">
                <span className="sr-only">Build cost down, prices across</span>
              </th>
              {STEPS.map((p) => (
                <th key={p} scope="col" className="font-normal">
                  {signed(p)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((row) => (
              <tr key={row[0].cost}>
                <th scope="row" className="text-left font-normal text-muted">
                  {signed(row[0].cost)}
                </th>
                {row.map((c) => (
                  <td
                    key={c.price}
                    className={`rounded-md py-[5px] ${c.price === 0 && c.cost === 0 ? "font-semibold ring-[1.5px] ring-ink" : ""}`}
                    style={{
                      background:
                        c.landValue <= 0
                          ? "#f6d9d5"
                          : `color-mix(in srgb, ${USE_COLOR[shown.use]} ${10 + 38 * (c.landValue / top)}%, white)`,
                    }}
                  >
                    {short(c.landValue)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
