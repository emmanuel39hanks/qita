"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { PlotDetail, PlotPoint, Station } from "@/domain/plots";
import { api } from "@/shared/lib/api";
import type { Building } from "@/domain/feasibility";
import type { DrawKind } from "./draw-tool";
import { MapController, type MapEvents, type Spot } from "./map-controller";
import { MapControls } from "./MapControls";
import type { ViewOptions } from "./view-options";

type Props = {
  plots: PlotPoint[];
  selected: PlotDetail | null;
  building: Building | null;
  /** Where to move next: plots to bring into view, or a saved spot. Pass a new object to move again. */
  goal: PlotPoint[] | Spot | null;
  drawing: DrawKind | null;
  view: ViewOptions;
  stations: Station[];
  on: MapEvents & {
    failed: () => void;
    /** Hands over the map once it is ready, and null when it goes away. */ ready: (map: MapController | null) => void;
  };
};

/** Connects React state to the map controller. Each effect passes on one thing. */
export default function MapView({ plots, selected, building, goal, drawing, view, stations, on }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapController | null>(null);
  const select = useEffectEvent((id: number) => on.select(id));
  const draft = useEffectEvent((d: Parameters<MapEvents["draft"]>[0]) => on.draft(d));
  const drawn = useEffectEvent((s: Parameters<MapEvents["drawn"]>[0]) => on.drawn(s));
  const ready = useEffectEvent((m: MapController | null) => on.ready(m));
  const failed = useEffectEvent(() => on.failed());

  useEffect(() => {
    const life = new AbortController();
    const events: MapEvents = { select: (id) => select(id), draft: (d) => draft(d), drawn: (s) => drawn(s) };
    MapController.create(box.current!, api.tiles(), events, life.signal)
      .then((m) => {
        if (m) {
          setMap(m);
          ready(m);
        }
      })
      .catch((e) => {
        console.error(e);
        if (!life.signal.aborted) failed();
      });
    return () => {
      setMap(null);
      ready(null);
      life.abort();
    };
  }, []);

  useEffect(() => {
    map?.showPlots(plots);
  }, [map, plots]);
  useEffect(() => {
    map?.showSite(selected);
  }, [map, selected]);
  useEffect(() => {
    map?.showBuilding(selected, building);
  }, [map, selected, building]);
  useEffect(() => {
    map?.setMode({ drawing, selectedId: selected?.id ?? null, prices: view.prices });
  }, [map, drawing, selected, view.prices]);
  useEffect(() => {
    map?.setView(view);
  }, [map, view]);
  useEffect(() => {
    map?.showStations(stations);
  }, [map, stations]);

  // Runs after showSite, so its camera move wins over the one that resets the tilt.
  useEffect(() => {
    if (Array.isArray(goal)) map?.frame(goal);
    else if (goal) map?.goTo(goal);
  }, [map, goal]);

  // MapLibre sets "position: relative" on its own box, so the outer one does the positioning.
  return (
    <>
      <div className="absolute inset-0">
        <div ref={box} className="size-full" role="region" aria-label="Map of Dubai plots" />
      </div>
      {map && <MapControls map={map} beside={selected !== null} />}
    </>
  );
}
