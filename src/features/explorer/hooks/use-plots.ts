import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { matchesFilter, type PlotFilter, type PlotPoint } from "@/domain/plots";
import { api } from "@/shared/lib/api";

const NONE: PlotPoint[] = [];

export function usePlots(onError: (message: string) => void) {
  const [plots, setPlots] = useState<PlotPoint[] | null>(null);
  const [filter, setFilter] = useState<PlotFilter>({});
  const fail = useEffectEvent(onError);

  useEffect(() => {
    let gone = false;
    api
      .plots()
      .then((p) => {
        if (!gone) setPlots(p);
      })
      .catch(() => {
        if (!gone) fail("The plots did not load. Refresh to try again.");
      });
    return () => {
      gone = true;
    };
  }, []);

  const all = plots ?? NONE;
  const visible = useMemo(() => all.filter((p) => matchesFilter(p, filter)), [all, filter]);
  return { all, visible, loaded: plots !== null, filter, setFilter };
}
