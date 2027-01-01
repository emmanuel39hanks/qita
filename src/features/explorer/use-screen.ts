import type { Polygon } from "geojson";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { CITIES, isCity, type CityId } from "@/domain/planning/cities";
import { matchesFilter, type PlotFilter, type PlotPoint } from "@/domain/plots";
import type { Setting } from "@/features/assistant/suggest";
import { useAssistant } from "@/features/assistant/use-assistant";
import { DEFAULT_SCENE } from "@/features/map/city";
import { EMPTY_DRAFT, type DrawKind } from "@/features/map/draw-tool";
import type { Look } from "@/features/map/look-out";
import type { Goal, MapController } from "@/features/map/map-controller";
import { DEFAULT_VIEW } from "@/features/map/view-options";
import { useScenario } from "@/features/plot/use-scenario";
import type { FolderName, SavedMap } from "@/features/saved/use-saved";
import { useSaving } from "@/features/saved/use-saving";
import { useDialog } from "@/shared/hooks/use-dialog";
import { useEscape } from "@/shared/hooks/use-escape";
import { getParam, setParam } from "@/shared/lib/address";
import { plotTitle } from "@/shared/lib/plot-title";
import type { Dialog } from "./Dialogs";
import { useFuture } from "./hooks/use-future";
import { usePlots } from "./hooks/use-plots";
import { useSelectedPlot } from "./hooks/use-selected-plot";
import { useStations } from "./hooks/use-stations";
import { readPlotFile } from "./read-plot-file";

export type Mode = "explore" | "draw" | "measure" | "layers" | "about";
const DRAW_KIND: Partial<Record<Mode, DrawKind>> = { draw: "plot", measure: "measure" };

const homeOf = (id: CityId): Goal => {
  const [west, south, east, north] = CITIES[id].home;
  return {
    points: [
      { lng: west, lat: south },
      { lng: east, lat: north },
    ],
  };
};

/** What the screen knows and can do. It holds what the features share, and a layout only decides where things go. */
export function useScreen() {
  const [mode, setMode] = useState<Mode>("explore");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [view, setView] = useState(DEFAULT_VIEW);
  const [scene, setScene] = useState(DEFAULT_SCENE);
  const [look, setLook] = useState<Look | null>(null);
  /** Someone wants to stand in the street. It opens once a plot and its building are there. */
  const [street, setStreet] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const dialog = useDialog<Dialog>();
  /** The folder that is open when the saved items appear. */
  const [folder, setFolder] = useState<FolderName | null>(null);
  /** Plots found by name, when a report is about only those. */
  const [reportOn, setReportOn] = useState<number[] | null>(null);
  const controller = useRef<MapController | null>(null);
  const [map, setMap] = useState<MapController | null>(null);
  const plots = usePlots(setNotice);
  /** What the map shows for a moment, while someone is still typing. */
  const [preview, setPreview] = useState<PlotPoint[] | null>(null);
  const stations = useStations(view.metro, setNotice);
  const future = useFuture(plots.loaded, setNotice);
  const { selected, select, measure, close } = useSelectedPlot(setNotice);
  const saved = useSaving({ map: controller, selected, filter: plots.filter, view }, setNotice);
  const scenario = useScenario(selected);
  const { all, filter } = plots;
  const best = scenario?.best?.use ?? null;
  /** What a question can be about: the plots, what the map shows, and the open plot. */
  const setting = useMemo<Setting>(
    () => ({
      plots: all,
      city: filter.city,
      showing: filter,
      plot: selected && { title: plotTitle(selected), best },
    }),
    [all, filter, selected, best],
  );
  const assistant = useAssistant({
    setting,
    plotId: selected?.id ?? null,
    changes: scenario?.changes ?? null,
    onShow: ({ filter, skyline, sun, best }, found, covered) => {
      setMode("explore");
      setNotice(null);
      const moves = filter.city !== plots.city.id;
      moveTo(filter.city);
      setScene((was) => ({ skyline: skyline ?? was.skyline, sun: sun ?? was.sun }));
      if (moves || found || (!skyline && !sun)) {
        close();
        plots.setFilter(filter);
        if (!best) setGoal(found ? { points: found, covered } : homeOf(filter.city ?? plots.city.id));
      }
      if (best && found) void select(found[0].id);
    },
  });
  const drawing = DRAW_KIND[mode] ?? null;

  /** An answer is about what was on screen when it was asked, so every move to something else clears it. */
  const startOver = () => {
    assistant.clear();
    setMode("explore");
    setNotice(null);
  };

  /** Another city has other buildings, so the map starts with what is there today. */
  function moveTo(next: CityId | null | undefined) {
    if (next && next !== plots.city.id) setScene((was) => ({ ...was, skyline: "today" }));
  }
  const changeCity = (id: CityId) => {
    startOver();
    close();
    moveTo(id);
    plots.setFilter({ city: id });
    setGoal(homeOf(id));
  };
  const start = useEffectEvent(changeCity);
  useEffect(() => {
    const id = getParam("city");
    // Starts after the effect, because an effect that sets state directly makes React draw the page twice.
    if (isCity(id) && !getParam("plot")) queueMicrotask(() => start(id));
  }, []);
  const at = plots.city.id;
  useEffect(() => setParam("city", at === "dubai" ? null : at), [at]);
  // A saved plot, a link or a drawing can be somewhere else. The rest of the screen follows it.
  if (selected && selected.city !== plots.city.id) {
    moveTo(selected.city);
    plots.setFilter({ city: selected.city });
  }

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
  const openReport = (ids?: number[]) => {
    setReportOn(ids ?? null);
    dialog.open(selected && !ids ? "plot-report" : "list-report");
  };
  const openMap = (m: SavedMap) => {
    startOver();
    close();
    // Maps saved before there was a choice of city are all of Dubai.
    const filter = { ...m.filter, city: m.filter.city ?? "dubai" };
    moveTo(filter.city);
    plots.setFilter(filter);
    setView(m.view);
    setGoal({ ...m.spot });
  };
  const openSaved = (at: FolderName | null) => {
    setFolder(at);
    dialog.open("saved");
  };
  const lookOut = () => {
    if (selected && scenario?.building) map?.lookFrom(selected, scenario.building);
  };
  const stopLooking = () => map?.stopLooking(selected);
  /** Without an open plot, drops in at the one nearest to the middle of the map. */
  const dropIn = () => {
    if (!selected && map) {
      const { lng, lat } = map.spot();
      const far = (p: PlotPoint) => Math.hypot((p.lng - lng) * 0.9, p.lat - lat);
      const built = plots.visible.filter((p) => p.use);
      if (!built.length) return;
      openPlot(built.reduce((a, b) => (far(b) < far(a) ? b : a)).id);
    }
    setStreet(true);
  };
  useEscape(() => {
    if (dialog.dialog) return;
    if (street) setStreet(false);
    else if (look) stopLooking();
    else if (mode === "explore") closePlot();
    else setMode("explore");
  });

  async function openFile(file: File) {
    const result = await readPlotFile(file);
    if ("shape" in result) openShape(result.shape);
    else setNotice(result.problem);
  }

  return {
    mode,
    drawing,
    draft,
    setDraft,
    goal,
    view,
    setView,
    scene,
    setScene,
    look,
    setLook,
    lookOut,
    stopLooking,
    street,
    dropIn,
    leaveStreet: () => setStreet(false),
    notice,
    setNotice,
    dialog,
    folder,
    map,
    setMap: (m: MapController | null) => {
      controller.current = m;
      setMap(m);
    },
    plots,
    city: plots.city,
    changeCity,
    /** Jeddah has no metro, so nothing there can ask about it. */
    hasMetro: !plots.loaded || plots.here.some((p) => p.metroM !== null),
    /** The plots that match every filter except one, so a control can show what its other choices would give. */
    without: (key: keyof PlotFilter | (keyof PlotFilter)[]) => {
      const rest = { ...plots.filter };
      for (const k of [key].flat()) delete rest[k];
      return plots.all.filter((p) => matchesFilter(p, rest));
    },
    stations,
    future,
    selected,
    saved,
    scenario,
    assistant,
    closePlot,
    changeMode,
    /** Opens a tool, or puts it away when it is already open. */
    toggleMode: (m: Mode) => changeMode(mode === m ? "explore" : m),
    changeFilter,
    openPlot,
    openShape,
    openMap,
    openSaved,
    openFile,
    setting,
    preview,
    setPreview,
    reportOn,
    openReport,
  };
}

export type Screen = ReturnType<typeof useScreen>;
