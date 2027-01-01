"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Feature } from "geojson";
import type { PlotDetail, PlotPoint, Station } from "@/domain/plots";
import { api } from "@/shared/lib/api";
import type { Building } from "@/domain/feasibility";
import type { DrawKind } from "./draw-tool";
import type { Scene } from "./city";
import { MapController, type Goal, type MapEvents, type Place } from "./map-controller";
import type { ViewOptions } from "./view-options";

type Props = {
  /** Where the map starts, and how high the land is there. */ city: Place;
  plots: PlotPoint[];
  selected: PlotDetail | null;
  building: Building | null;
  /** Pass a new object to move again. */
  goal: Goal | null;
  drawing: DrawKind | null;
  view: ViewOptions;
  stations: Station[];
  scene: Scene;
  /** The building every plot would get. */ future: Feature[];
  on: Omit<MapEvents, "restored"> & {
    failed: () => void;
    /** Hands over the map once it is ready, and null when it goes away. */ ready: (map: MapController | null) => void;
  };
};

const usable = (current: { map: MapController } | null) => (current?.map.ready ? current.map : null);

/** Connects React state to the map controller. Each effect passes on one thing. */
export default function MapView(props: Props) {
  const { city, plots, selected, building, goal, drawing, view, stations, scene, future, on } = props;
  const box = useRef<HTMLDivElement>(null);
  /** A new object each time the map must be told everything again. */
  const [current, setCurrent] = useState<{ map: MapController } | null>(null);
  const select = useEffectEvent((id: number) => on.select(id));
  const draft = useEffectEvent((d: Parameters<MapEvents["draft"]>[0]) => on.draft(d));
  const drawn = useEffectEvent((s: Parameters<MapEvents["drawn"]>[0]) => on.drawn(s));
  const look = useEffectEvent((l: Parameters<MapEvents["look"]>[0]) => on.look(l));
  const ready = useEffectEvent((m: MapController | null) => on.ready(m));
  const failed = useEffectEvent(() => on.failed());
  const create = useEffectEvent((events: MapEvents, signal: AbortSignal) =>
    MapController.create(box.current!, api.tiles(), city, events, signal),
  );

  useEffect(() => {
    const life = new AbortController();
    let map: MapController | null = null;
    const events: MapEvents = {
      select: (id) => select(id),
      draft: (d) => draft(d),
      drawn: (s) => drawn(s),
      look: (l) => look(l),
      restored: () => map && setCurrent({ map }),
    };
    create(events, life.signal)
      .then((m) => {
        if (!m) return;
        map = m;
        setCurrent({ map: m });
        ready(m);
      })
      .catch((e) => {
        console.error(e);
        if (!life.signal.aborted) failed();
      });
    return () => {
      setCurrent(null);
      ready(null);
      life.abort();
    };
  }, []);

  // React can run these again with a map that has just been closed, so each one asks for a map it can use.
  useEffect(() => {
    usable(current)?.setLand(city);
  }, [current, city]);
  useEffect(() => {
    usable(current)?.showPlots(plots);
  }, [current, plots]);
  useEffect(() => {
    usable(current)?.showSite(selected);
  }, [current, selected]);
  useEffect(() => {
    usable(current)?.showBuilding(selected, building);
  }, [current, selected, building]);
  useEffect(() => {
    usable(current)?.setMode({ drawing, selectedId: selected?.id ?? null, prices: view.prices });
  }, [current, drawing, selected, view.prices]);
  useEffect(() => {
    usable(current)?.setView(view);
  }, [current, view]);
  useEffect(() => {
    usable(current)?.showStations(stations);
  }, [current, stations]);
  useEffect(() => {
    usable(current)?.setFuture(future);
  }, [current, future]);
  useEffect(() => {
    usable(current)?.setScene(scene);
  }, [current, scene]);

  // Runs after showSite, so its camera move wins over the one that resets the tilt. Each goal is followed once.
  const followed = useRef<typeof goal>(null);
  useEffect(() => {
    const map = usable(current);
    if (!map || !goal || goal === followed.current) return;
    followed.current = goal;
    if ("points" in goal) map.frame(goal.points, goal.covered);
    else map.goTo(goal);
  }, [current, goal]);

  // MapLibre sets "position: relative" on its own box, so the outer one does the positioning.
  return (
    <div className="absolute inset-0">
      <div ref={box} className="size-full" role="region" aria-label="Map of plots" />
    </div>
  );
}
