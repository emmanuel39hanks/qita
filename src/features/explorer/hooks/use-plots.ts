import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { CITIES, type CityId } from "@/domain/planning/cities";
import { matchesFilter, type PlotFilter, type PlotPoint } from "@/domain/plots";
import { api } from "@/shared/lib/api";

const NONE: PlotPoint[] = [];

/** All plots, and the ones to show. Every filter has a city, and a new filter stays in it unless it names another. */
export function usePlots(onError: (message: string) => void) {
  const [plots, setPlots] = useState<PlotPoint[] | null>(null);
  const [filter, change] = useState<PlotFilter & { city: CityId }>({ city: "dubai" });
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

  const setFilter = (next: PlotFilter) => change({ ...next, city: next.city ?? filter.city });

  const all = plots ?? NONE;
  const city = CITIES[filter.city];
  const here = useMemo(() => all.filter((p) => p.city === filter.city), [all, filter.city]);
  const visible = useMemo(() => all.filter((p) => matchesFilter(p, filter)), [all, filter]);
  return { all, here, city, visible, loaded: plots !== null, filter, setFilter };
}
