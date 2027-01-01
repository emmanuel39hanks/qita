"use client";

import { centroid } from "@turf/turf";
import dynamic from "next/dynamic";
import { useMemo, useRef } from "react";
import { CITY_IDS } from "@/domain/planning/cities";
import type { AskHandle } from "@/features/assistant/Ask";
import { Finder } from "@/features/finder/Finder";
import { MapButtons } from "@/features/map/MapButtons";
import type { Skyline } from "@/features/map/city";
import { PlacePicker } from "@/features/places/PlacePicker";
import { SkylineNote } from "@/features/places/SkylineNote";
import { LookBar } from "@/features/scene/LookBar";
import { Toast } from "@/shared/ui/Toast";
import { Dialogs } from "./Dialogs";
import { Dock } from "./Dock";
import { useScreen } from "./use-screen";

/** Brings its own 3D library, so it is only fetched when someone drops in. */
const StreetView = dynamic(() => import("@/features/street/StreetView"), { ssr: false });
const MapView = dynamic(() => import("@/features/map/MapView"), { ssr: false });

/** The one screen. The map fills it, finding is at the top, and doing is at the bottom. */
export function Explorer() {
  const s = useScreen();
  const ask = useRef<AskHandle>(null);
  const { dialog, leaving } = s.dialog;
  const { all } = s.plots;
  const counts = useMemo(
    () => Object.fromEntries(CITY_IDS.map((id) => [id, all.filter((p) => p.city === id).length])),
    [all],
  );
  const showSkyline = (skyline: Skyline) => s.setScene({ ...s.scene, skyline });
  const toast = s.notice && <Toast message={s.notice} onClose={() => s.setNotice(null)} />;
  return (
    <main className="fixed inset-0 overflow-hidden">
      <h1 className="sr-only">Qita, what is the best thing to build here?</h1>
      <MapView
        city={s.city}
        plots={s.preview ?? s.plots.visible}
        selected={s.selected}
        building={s.scenario?.building ?? null}
        goal={s.goal}
        drawing={s.drawing}
        view={s.view}
        stations={s.stations}
        scene={s.scene}
        future={s.future}
        on={{
          draft: s.setDraft,
          select: s.openPlot,
          drawn: s.openShape,
          look: s.setLook,
          ready: s.setMap,
          failed: () => s.setNotice("The map background did not load. Check your connection and refresh."),
        }}
      />
      {s.look && s.selected && s.scenario?.building ? (
        <LookBar
          plot={s.selected}
          floors={s.scenario.building.floors}
          look={s.look}
          from={centroid(s.selected.geometry).geometry.coordinates}
          onTurn={(change) => s.map?.lookTo(change)}
          onLeave={s.stopLooking}
        />
      ) : (
        <>
          <div className="absolute inset-x-0 top-4 z-10 mx-auto w-[min(580px,94vw)]">
            <div className="flex gap-2">
              <Finder
                plots={s.plots.visible}
                total={s.plots.here.length}
                buildings={s.future}
                blocked={dialog !== null}
                onOpen={s.openPlot}
                onAsk={(question) => ask.current?.open(question)}
                onReport={s.openReport}
                onShowAll={() => s.changeFilter({})}
              />
              <PlacePicker
                city={s.city}
                counts={counts}
                skyline={s.scene.skyline}
                onCity={s.changeCity}
                onSkyline={showSkyline}
              />
            </div>
            {s.scene.skyline !== "today" && (
              <SkylineNote skyline={s.scene.skyline} currency={s.city.currency} onBack={() => showSkyline("today")} />
            )}
          </div>
          <Dock s={s} ask={ask} />
          {s.map && (
            <MapButtons
              map={s.map}
              onDropIn={s.dropIn}
              className={`absolute right-4 bottom-9 max-md:bottom-[104px] ${s.selected ? "max-md:hidden" : ""}`}
            />
          )}
        </>
      )}

      {s.street && s.selected && s.scenario?.building && (
        <StreetView
          plot={s.selected}
          building={s.scenario.building}
          city={s.city}
          onLeave={s.leaveStreet}
          onFailed={() => {
            s.leaveStreet();
            s.setNotice("The street did not load. Check your connection and try again.");
          }}
        />
      )}

      {dialog ? (
        <Dialogs
          dialog={dialog}
          leaving={leaving}
          notice={toast}
          plots={s.plots}
          found={s.reportOn}
          selected={s.selected}
          scenario={s.scenario}
          saved={s.saved}
          folder={s.folder}
          takePicture={async () => (await s.map?.picture()) ?? null}
          onClose={s.dialog.close}
          onReportSaved={() => s.dialog.open("saved-report")}
          onBackToSaved={() => s.openSaved("plots")}
          onOpenPlot={s.openPlot}
          onOpenDrawing={(d) => s.openShape(d.shape)}
          onOpenMap={s.openMap}
          onDraw={() => s.changeMode("draw")}
        />
      ) : (
        toast
      )}
    </main>
  );
}
