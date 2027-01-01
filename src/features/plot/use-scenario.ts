import { useMemo, useState } from "react";
import { compare, tallestUseful, type Building, type Changes, type Result, type Use } from "@/domain/feasibility";
import type { PlotDetail } from "@/domain/plots";

export type Scenario = {
  results: Result[];
  best: Result | null;
  shown: Result;
  building: Building | null;
  changes: Required<Changes>;
  tallest: number;
  changed: boolean;
  setUse: (u: Use) => void;
  change: (c: Changes) => void;
  reset: () => void;
};

/** The "what if" state of the open plot. Opening another plot starts fresh, because state is kept per plot. */
export function useScenario(plot: PlotDetail | null): Scenario | null {
  const [state, setState] = useState<{ plot: PlotDetail | null; use: Use | null; changes: Changes }>({
    plot: null,
    use: null,
    changes: {},
  });
  const mine = state.plot === plot ? state : null;
  const use = mine?.use ?? null;
  const edits = mine?.changes;

  const scenario = useMemo(() => {
    if (!plot) return null;
    const tallest = tallestUseful(plot.site);
    const changes = { price: 1, cost: 1, maxFloors: tallest, ...edits };
    const { best, all } = compare(plot.site, changes);
    const shown = all.find((r) => r.use === use) ?? best ?? all[0];
    return {
      results: all,
      best,
      shown,
      changes,
      tallest,
      changed: changes.price !== 1 || changes.cost !== 1 || changes.maxFloors !== tallest,
      setUse: (u: Use) => setState({ plot, use: u, changes: edits ?? {} }),
      change: (c: Changes) => setState({ plot, use, changes: { ...edits, ...c } }),
      reset: () => setState({ plot, use, changes: {} }),
    };
  }, [plot, use, edits]);

  // Kept apart, so moving the price slider does not build the same 3D block again.
  const shown = scenario?.shown.allowed ? scenario.shown : null;
  const [floors, footprintM2, drawnUse] = [shown?.floors, shown?.footprintM2, shown?.use];
  const building = useMemo<Building | null>(
    () => (floors && footprintM2 && drawnUse ? { floors, footprintM2, use: drawnUse } : null),
    [floors, footprintM2, drawnUse],
  );
  return useMemo(() => scenario && { ...scenario, building }, [scenario, building]);
}
