import type { Polygon } from "geojson";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PlotDetail } from "@/domain/plots";
import { getParam, setParam } from "@/shared/lib/address";
import { api, messageOf } from "@/shared/lib/api";

/** The open plot, kept in step with the address bar so a link opens the same plot. */
export function useSelectedPlot(onError: (message: string) => void) {
  const [selected, setSelected] = useState<PlotDetail | null>(null);
  const turn = useRef(0);
  const report = useRef(onError);
  useEffect(() => {
    report.current = onError;
  });

  /** If another plot is picked before this one arrives, the late answer is dropped. */
  const load = useCallback(async (request: () => Promise<PlotDetail>) => {
    const mine = ++turn.current;
    try {
      const plot = await request();
      if (mine !== turn.current) return;
      setSelected(plot);
      setParam("plot", plot.id ? String(plot.id) : null);
    } catch (e) {
      if (mine === turn.current) report.current(messageOf(e));
    }
  }, []);

  const select = useCallback((id: number) => load(() => api.plot(id)), [load]);
  const measure = useCallback((shape: Polygon) => load(() => api.measure(shape)), [load]);
  const close = useCallback(() => {
    turn.current++;
    setSelected(null);
    setParam("plot", null);
  }, []);

  useEffect(() => {
    const id = Number(getParam("plot"));
    // Starts after the effect, because an effect that sets state directly makes React draw the page twice.
    if (id) queueMicrotask(() => void select(id));
  }, [select]);

  return { selected, select, measure, close };
}
