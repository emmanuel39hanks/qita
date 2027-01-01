"use client";

import { centroid } from "@turf/turf";
import type { Position } from "geojson";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Building } from "@/domain/feasibility";
import type { City } from "@/domain/planning/cities";
import type { PlotDetail } from "@/domain/plots";
import { outline } from "@/features/map/city";
import { flatten } from "@/features/map/sight";
import { daylight, sunAt, timeOn } from "@/features/map/sun";
import { footprint } from "@/shared/lib/building-shape";
import { clock, USE_LABEL } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";
import { Button } from "@/shared/ui/Button";
import { Tabs } from "@/shared/ui/Tabs";
import { FINISHES, USUAL, type Finish } from "./finishes";
import { closePhotos, loadPhotos } from "./photos";
import { tidy } from "@/shared/lib/shapes";
import { StreetScene } from "./street-scene";
import { surroundingsOf } from "./surroundings";

const LAND = [
  { id: "today", label: "Today" },
  { id: "built", label: "If built" },
] as const;

type Props = { plot: PlotDetail; building: Building; city: City; onLeave: () => void; onFailed: () => void };

/** The street in front of a plot, at eye height, with the building standing there or not yet. */
export default function StreetView({ plot, building, city, onLeave, onFailed }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<StreetScene | null>(null);
  const [finish, setFinish] = useState<Finish>(USUAL[building.use]);
  const [land, setLand] = useState<(typeof LAND)[number]["id"]>("built");
  const [hour, setHour] = useState(15.5);
  const [lng, lat] = useMemo(() => centroid(plot.geometry).geometry.coordinates, [plot]);
  const day = daylight("december", { lng, lat, utc: city.utc });

  useEffect(() => {
    const visit = new AbortController();
    const from: Position = [lng, lat];
    const flat = flatten(from);
    const shape = plot.buildable && footprint(plot.buildable, plot.site.buildableM2, building.footprintM2);
    const edge = tidy(outline(plot.geometry)[0].map(flat));
    const base = tidy((shape ? outline(shape)[0] : []).map(flat));
    let open: StreetScene | null = null;
    Promise.all([surroundingsOf(from, visit.signal), loadPhotos()])
      .then(([around, photos]) => {
        if (visit.signal.aborted) return closePhotos(photos);
        open = new StreetScene(canvas.current!, { edge, outline: base, building }, around, photos);
        setScene(open);
      })
      .catch(() => visit.signal.aborted || onFailed());
    return () => {
      visit.abort();
      open?.close();
      setScene(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one visit is about one plot, as it was on arrival
  }, [plot]);
  useEffect(() => scene?.setSun(sunAt(timeOn("december", hour, city.utc), lng, lat)), [scene, hour, city, lng, lat]);
  useEffect(() => scene?.show(finish, land === "built"), [scene, finish, land]);

  return (
    <div
      className="absolute inset-0 z-30 bg-[#dfe5e6]/0 transition-colors duration-700 data-[open]:bg-[#dfe5e6]"
      data-open={scene ? "" : undefined}
    >
      <canvas
        ref={canvas}
        aria-label={`The street in front of ${plotTitle(plot)}`}
        className={`size-full cursor-grab touch-none transition-[opacity,scale] duration-700 ease-out active:cursor-grabbing ${scene ? "" : "scale-110 opacity-0"}`}
      />
      <section
        aria-label="Street view"
        className="rise absolute inset-x-0 bottom-6 mx-auto w-[min(820px,94vw)] rounded-[24px] bg-white p-4 shadow-sheet"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-semibold tracking-tight">In front of {plotTitle(plot)}</h2>
            <p className="truncate text-[13px] text-muted">
              {scene
                ? `${USE_LABEL[building.use]}, ${building.floors} floors. Drag to look, click the ground to walk.`
                : "Building the street"}
            </p>
          </div>
          <Button tone="solid" className="shrink-0 whitespace-nowrap" onClick={onLeave}>
            Back to the map
          </Button>
        </div>
        <div className="mt-3.5 flex items-end gap-x-6 gap-y-3 max-md:flex-wrap">
          <div className="w-[170px] shrink-0">
            <Tabs label="What stands here" tabs={[...LAND]} value={land} onChange={setLand} />
          </div>
          <div role="group" aria-label="Material" className="flex gap-1">
            {(Object.keys(FINISHES) as Finish[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={finish === id}
                onClick={() => {
                  setFinish(id);
                  setLand("built");
                }}
                className="flex items-center gap-2 rounded-xl py-1.5 pr-2.5 pl-1.5 text-[13px] transition-colors hover:bg-ink/4 aria-pressed:bg-ink/6 aria-pressed:font-medium"
              >
                <i
                  aria-hidden
                  className="size-6 rounded-[7px] ring-1 ring-ink/10 ring-inset"
                  style={{ background: FINISHES[id].swatch }}
                />
                <span className="max-lg:sr-only">{FINISHES[id].label}</span>
              </button>
            ))}
          </div>
          <label className="flex min-w-[150px] flex-1 items-center gap-3 py-1.5 text-[13px]">
            <input
              type="range"
              aria-label="Time of day"
              aria-valuetext={clock(hour)}
              min={day.from}
              max={day.to}
              step={0.25}
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
            />
            <span className="w-[66px] shrink-0 text-right font-semibold whitespace-nowrap tabular-nums">
              {clock(hour)}
            </span>
          </label>
        </div>
        <p className="mt-2.5 text-xs text-muted">
          Streets, outlines and heights are from OpenStreetMap. Materials, windows and trees are made up.
        </p>
      </section>
    </div>
  );
}
