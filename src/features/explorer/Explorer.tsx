"use client";

import type { Polygon } from "geojson";
import { Download, Share2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { PlotFilter, PlotPoint } from "@/domain/plots";
import { AnswerCard } from "@/features/assistant/AnswerCard";
import { AskBar } from "@/features/assistant/AskBar";
import { useAssistant } from "@/features/assistant/use-assistant";
import { EMPTY_DRAFT, type DrawKind } from "@/features/map/draw-tool";
import type { MapController, Spot } from "@/features/map/map-controller";
import { DEFAULT_VIEW } from "@/features/map/view-options";
import { Overview } from "@/features/overview/Overview";
import { PlotCard } from "@/features/plot/PlotCard";
import { useScenario } from "@/features/plot/use-scenario";
import type { FolderName, SavedMap } from "@/features/saved/use-saved";
import { useSaving } from "@/features/saved/use-saving";
import { useDialog } from "@/shared/hooks/use-dialog";
import { useEscape } from "@/shared/hooks/use-escape";
import { Button } from "@/shared/ui/Button";
import { Toast } from "@/shared/ui/Toast";
import { AboutCard } from "./AboutCard";
import { Dialogs, type Dialog } from "./Dialogs";
import { DrawBar } from "./DrawBar";
import { FilterBar } from "./FilterBar";
import { usePlots } from "./hooks/use-plots";
import { useSelectedPlot } from "./hooks/use-selected-plot";
import { useStations } from "./hooks/use-stations";
import { LayersPanel } from "./LayersPanel";
import { Logo } from "./Logo";
import { readPlotFile } from "./read-plot-file";
import { ToolRail, type Mode } from "./ToolRail";

const MapView = dynamic(() => import("@/features/map/MapView"), { ssr: false });
const DRAW_KIND: Partial<Record<Mode, DrawKind>> = { draw: "plot", measure: "measure" };

/** The one screen. It holds what the features share and decides what follows from each action. */
export function Explorer() {
  const [mode, setMode] = useState<Mode>("explore");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [goal, setGoal] = useState<PlotPoint[] | Spot | null>(null);
  const [view, setView] = useState(DEFAULT_VIEW);
  const [notice, setNotice] = useState<string | null>(null);
  const { dialog, leaving, open: openDialog, close: closeDialog } = useDialog<Dialog>();
  /** The folder that is open when the saved items appear. */
  const [folder, setFolder] = useState<FolderName | null>(null);
  const map = useRef<MapController | null>(null);
  const plots = usePlots(setNotice);
  const stations = useStations(view.metro, setNotice);
  const { selected, select, measure, close } = useSelectedPlot(setNotice);
  const saved = useSaving({ map, selected, filter: plots.filter, view }, setNotice);
  const scenario = useScenario(selected);
  const assistant = useAssistant({
    plots: plots.all,
    plotId: selected?.id ?? null,
    changes: scenario?.changes ?? null,
    onFilter: (f, found) => {
      close();
      setMode("explore");
      plots.setFilter(f);
      setGoal(found);
    },
  });
  const drawing = DRAW_KIND[mode] ?? null;

  /** An answer is about what was on screen when it was asked, so every move to something else clears it. */
  const startOver = () => {
    assistant.clear();
    setMode("explore");
    setNotice(null);
  };
  const closePlot = () => {
    assistant.clear();
    close();
  };
  const changeMode = (next: Mode) => {
    if (DRAW_KIND[next]) assistant.clear();
    if (next === "draw") close();
    setMode(next);
  };
  const changeFilter = (next: PlotFilter) => {
    assistant.clear();
    plots.setFilter(next);
  };
  const openPlot = (id: number) => {
    startOver();
    void select(id);
  };
  const openShape = (shape: Polygon) => {
    startOver();
    void measure(shape);
  };
  const showAll = () => {
    startOver();
    close();
    setGoal([...plots.visible]);
  };
  const openMap = (m: SavedMap) => {
    startOver();
    close();
    plots.setFilter(m.filter);
    setView(m.view);
    setGoal({ ...m.spot });
  };
  const openSaved = (at: FolderName | null) => {
    setFolder(at);
    openDialog("saved");
  };
  useEscape(() => {
    if (!dialog) {
      if (mode === "explore") closePlot();
      else setMode("explore");
    }
  });

  async function openFile(file: File) {
    const result = await readPlotFile(file);
    if ("shape" in result) openShape(result.shape);
    else setNotice(result.problem);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setNotice("Link copied.");
    } catch {
      setNotice("Copy the link from the address bar.");
    }
  }

  const toast = notice && <Toast message={notice} onClose={() => setNotice(null)} />;
  return (
    <main className="fixed inset-0 overflow-hidden">
      <MapView
        plots={plots.visible}
        selected={selected}
        building={scenario?.building ?? null}
        goal={goal}
        drawing={drawing}
        view={view}
        stations={stations}
        on={{
          draft: setDraft,
          select: openPlot,
          drawn: openShape,
          ready: (m) => {
            map.current = m;
          },
          failed: () => setNotice("The map background did not load. Check your connection and refresh."),
        }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-paper via-paper/75 to-transparent" />
      <div className="absolute top-5 left-5 z-10 hidden size-12 place-items-center md:grid">
        <Logo />
      </div>
      <ToolRail
        mode={mode}
        covered={selected !== null}
        saved={saved.count}
        onMode={changeMode}
        onHome={showAll}
        onFile={openFile}
        onSaved={() => openSaved(null)}
      />

      <header className="pointer-events-none absolute inset-x-3 top-3 z-20 md:top-5 md:right-5 md:left-[92px]">
        <div className="flex flex-col gap-2 lg:flex-row">
          <AskBar
            asking={assistant.asking || !plots.loaded}
            onAsk={assistant.ask}
            placeholder={selected?.id ? "Ask about this plot" : "Search or ask about plots"}
          />
          <FilterBar filter={plots.filter} onChange={changeFilter} />
        </div>
        <div className="mt-4 hidden items-start justify-between gap-4 md:flex">
          <div>
            <h1 className="text-[28px] leading-8 font-semibold tracking-[-0.025em]">What should be built here?</h1>
            <p className="mt-0.5 text-sm text-muted">Find the use that leaves the most value for the land.</p>
          </div>
          <div className="pointer-events-auto flex gap-2">
            {selected?.id && (
              <Button onClick={copyLink}>
                Share
                <Share2 size={16} />
              </Button>
            )}
            <Button
              tone="solid"
              disabled={!selected && !plots.visible.length}
              onClick={() => openDialog(selected ? "plot-report" : "list-report")}
            >
              Export
              <Download size={16} />
            </Button>
          </div>
        </div>
        {assistant.answer && <AnswerCard answer={assistant.answer} onClose={assistant.clear} />}
      </header>

      {mode === "about" && <AboutCard count={plots.all.length} />}
      {mode === "layers" && <LayersPanel view={view} onChange={setView} />}
      {drawing && <DrawBar kind={drawing} draft={draft} onCancel={() => setMode("explore")} />}
      {selected && scenario ? (
        <PlotCard
          key={selected.id ?? "drawn"}
          plot={selected}
          scenario={scenario}
          saved={saved.has(selected)}
          onSave={saved.toggle}
          onReport={() => openDialog("plot-report")}
          onClose={closePlot}
        />
      ) : (
        plots.loaded &&
        !drawing && <Overview plots={plots.visible} onSelect={openPlot} onReport={() => openDialog("list-report")} />
      )}

      {dialog ? (
        <Dialogs
          dialog={dialog}
          leaving={leaving}
          notice={toast}
          plots={plots}
          selected={selected}
          scenario={scenario}
          saved={saved}
          folder={folder}
          takePicture={async () => (await map.current?.picture()) ?? null}
          onClose={closeDialog}
          onReportSaved={() => openDialog("saved-report")}
          onBackToSaved={() => openSaved("plots")}
          onOpenPlot={openPlot}
          onOpenDrawing={(d) => openShape(d.shape)}
          onOpenMap={openMap}
          onDraw={() => changeMode("draw")}
        />
      ) : (
        toast
      )}
    </main>
  );
}
