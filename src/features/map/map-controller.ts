import { circle } from "@turf/turf";
import type { Feature, Polygon } from "geojson";
import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibre,
  Marker,
  ScaleControl,
  setWorkerUrl,
  type FilterSpecification,
  type PaddingOptions,
} from "maplibre-gl";
import { ASSUMPTIONS, type Building } from "@/domain/feasibility";
import type { PlotDetail, PlotPoint, Station } from "@/domain/plots";
import { loadBaseStyle, TERRAIN_LAYERS } from "./base-style";
import { buildingSlabs } from "./building";
import { DrawTool, type Draft, type DrawKind } from "./draw-tool";
import { addOverlays, METRO_LAYERS, PLOT_LAYERS, setOverlay, setPlotColor, setVisible } from "./layers";
import { PricePills } from "./price-pills";
import { DEFAULT_VIEW, plotColor, type ViewOptions } from "./view-options";

/** What the map buttons need to know about the view. */
export type Camera = { bearing: number; pitch: number; atMin: boolean; atMax: boolean };

/** Where the map is looking, so a saved map can be opened again. */
export type Spot = { lng: number; lat: number; zoom: number; bearing: number; pitch: number };

export type MapEvents = { select: (id: number) => void; draft: (d: Draft) => void; drawn: (shape: Polygon) => void };

/** Where the plots are, for the first view before they load. */
const HOME: [number, number, number, number] = [55.11, 24.97, 55.44, 25.27];
/** Space kept clear of the header, tools and bottom cards. */
const viewPadding = (width: number): PaddingOptions =>
  width >= WIDE ? { top: 150, bottom: 300, left: 130, right: 90 } : { top: 190, bottom: 60, left: 50, right: 50 };
const OTHER_EMIRATES: [string, number, number][] = [
  ["Abu Dhabi", 54.4, 24.43],
  ["Sharjah", 55.62, 25.3],
  ["Ras Al Khaimah", 55.95, 25.75],
  ["Fujairah", 56.33, 25.13],
  ["Al Ain", 55.74, 24.22],
];
/** The UAE with some room around it, so nobody gets lost in an empty map. */
const LIMITS: [number, number, number, number] = [50.5, 21.8, 57.8, 27.2];
type Area = { x: number; y: number; width: number; height: number };
/** A 4 by 3 area around a point. */
const around = (x: number, y: number, height: number): Area => ({
  x: x - (height * 2) / 3,
  y: y - height / 2,
  width: (height * 4) / 3,
  height,
});
const WIDE = 768;
const CAPTURE_MS = 2500;
/** Room taken by the plot card on a wide screen. */
const CARD_PX = 450;

/**
 * Owns the MapLibre map. React tells it what to show and never touches MapLibre
 * itself, so the map can be changed or replaced without touching the screens.
 */
export class MapController {
  private plots: PlotPoint[] = [];
  private colorBy = DEFAULT_VIEW.colorBy;

  private constructor(
    private map: MapLibre,
    private pills: PricePills,
    private draw: DrawTool,
  ) {}

  /** Returns null if `signal` was aborted while the map was loading. */
  static async create(
    container: HTMLElement,
    tilesUrl: string,
    on: MapEvents,
    signal: AbortSignal,
  ): Promise<MapController | null> {
    const style = await loadBaseStyle();
    if (signal.aborted) return null;
    setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
    const map = new MapLibre({
      container,
      style,
      bounds: HOME,
      fitBoundsOptions: { padding: viewPadding(container.clientWidth) },
      maxBounds: LIMITS,
      minZoom: 6,
      maxZoom: 19,
      maxPitch: 70,
      attributionControl: false,
    });
    signal.addEventListener("abort", () => map.remove(), { once: true });
    map.addControl(new AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new ScaleControl({ maxWidth: 90 }), "bottom-left");
    await new Promise<void>((done) => {
      // "load" would also wait for every background tile, and the plots can be shown well before that.
      map.once("style.load", () => done());
      signal.addEventListener("abort", () => done(), { once: true });
    });
    if (signal.aborted) return null;

    addOverlays(map, tilesUrl);
    addEmirateLabels(map);
    const draw = new DrawTool(map, { change: on.draft, done: on.drawn });
    const pills = new PricePills(map, (id) => {
      if (!draw.kind) on.select(id);
    });
    signal.addEventListener("abort", () => draw.start(null), { once: true });

    const plotAt = (e: { point: { x: number; y: number } }) =>
      map.queryRenderedFeatures([e.point.x, e.point.y], { layers: ["plots-fill"] })[0];
    map.on("click", (e) => {
      if (draw.kind) return draw.click(e);
      const id = plotAt(e)?.id;
      if (id) on.select(Number(id));
    });
    map.on("mousemove", (e) => {
      if (draw.kind) return draw.move(e);
      map.getCanvas().style.cursor = plotAt(e) ? "pointer" : "";
    });
    return new MapController(map, pills, draw);
  }

  showPlots(plots: PlotPoint[]) {
    this.plots = plots;
    this.pills.renew();
    setOverlay(
      this.map,
      "points",
      plots.map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
        properties: { id: p.id, value: p.landValue, use: p.use },
      })),
    );
    const only = ["in", ["id"], ["literal", plots.map((p) => p.id)]] as unknown as FilterSpecification;
    for (const layer of PLOT_LAYERS) this.map.setFilter(layer, only);
  }

  /** Reports the view now and whenever it settles or turns. Returns a function that stops. */
  watchCamera(report: (c: Camera) => void): () => void {
    const { map } = this;
    const look = () =>
      report({
        bearing: map.getBearing(),
        pitch: map.getPitch(),
        atMin: map.getZoom() <= map.getMinZoom(),
        atMax: map.getZoom() >= map.getMaxZoom(),
      });
    look();
    const watching = [map.on("moveend", look), map.on("rotate", look)];
    return () => {
      for (const w of watching) w.unsubscribe();
    };
  }

  zoomBy(steps: number) {
    this.map.easeTo({ zoom: this.map.getZoom() + steps, duration: this.time(300) });
  }

  toggleTilt() {
    this.map.easeTo({ pitch: this.map.getPitch() > 5 ? 0 : 55, duration: this.time(600) });
  }

  pointNorth() {
    this.map.easeTo({ bearing: 0, duration: this.time(500) });
  }

  spot(): Spot {
    const { lng, lat } = this.map.getCenter();
    return { lng, lat, zoom: this.map.getZoom(), bearing: this.map.getBearing(), pitch: this.map.getPitch() };
  }

  goTo({ lng, lat, ...rest }: Spot) {
    this.map.flyTo({ center: [lng, lat], ...rest, duration: this.time(1200) });
  }

  /** Zooms out or in so every given plot is on screen. */
  frame(plots: PlotPoint[]) {
    if (!plots.length) return;
    const bounds = new LngLatBounds();
    for (const p of plots) bounds.extend([p.lng, p.lat]);
    this.map.fitBounds(bounds, {
      pitch: 0,
      bearing: 0,
      maxZoom: 15,
      duration: this.time(1200),
      padding: viewPadding(this.map.getContainer().clientWidth),
    });
  }

  showSite(plot: PlotDetail | null) {
    const features: Feature[] = [];
    if (plot) features.push({ type: "Feature", properties: { part: "plot" }, geometry: plot.geometry });
    if (plot?.buildable)
      features.push({ type: "Feature", properties: { part: "buildable" }, geometry: plot.buildable });
    setOverlay(this.map, "site", features);
    if (plot) this.flyTo(plot.geometry);
    else if (this.map.getPitch()) this.map.easeTo({ pitch: 0, bearing: 0, duration: this.time(600) });
  }

  showBuilding(plot: PlotDetail | null, building: Building | null) {
    setOverlay(this.map, "building", plot && building ? buildingSlabs(plot, building) : []);
  }

  showStations(stations: Station[]) {
    setOverlay(
      this.map,
      "stations",
      stations.map((s) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [s.lng, s.lat] },
        properties: { name: s.name },
      })),
    );
    setOverlay(
      this.map,
      "walk",
      stations.map((s) => circle([s.lng, s.lat], ASSUMPTIONS.metroWalkM / 1000, { steps: 48 })),
    );
  }

  setView(view: ViewOptions) {
    this.colorBy = view.colorBy;
    setPlotColor(this.map, view.colorBy);
    setVisible(this.map, METRO_LAYERS, view.metro);
    setVisible(this.map, TERRAIN_LAYERS, view.terrain);
  }

  /** A JPEG of the map without buttons or cards, for a report cover. */
  async picture(): Promise<string> {
    await this.settled();
    const height = this.map.getContainer().clientHeight;
    return this.capture({ x: 0, y: 0, width: this.openWidth(), height }, 1400, 0.86);
  }

  /** A small picture of one plot, with some of the streets around it. Null when the map has moved on to somewhere else. */
  async siteThumbnail(shape: Polygon): Promise<string | null> {
    await this.settled();
    const corners = shape.coordinates[0].map((c) => this.map.project(c as [number, number]));
    const [xs, ys] = [corners.map((c) => c.x), corners.map((c) => c.y)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // A plot that is small on the screen still needs enough pixels for a sharp picture.
    const height = Math.max((bottom - top) * 2, (right - left) * 1.5, 160);
    const [x, y] = [(left + right) / 2, (top + bottom) / 2];
    const { clientWidth, clientHeight } = this.map.getContainer();
    if (x < 0 || y < 0 || x > clientWidth || y > clientHeight) return null;
    return this.capture(around(x, y, height), 420, 0.72);
  }

  /** A small picture of the whole view, with its plots as dots. */
  async viewThumbnail(): Promise<string> {
    await this.settled();
    const { clientWidth: w, clientHeight: h } = this.map.getContainer();
    const pad = viewPadding(w);
    const middle = [(w + pad.left! - pad.right!) / 2, (h + pad.top! - pad.bottom!) / 2] as const;
    return this.capture(around(...middle, Math.min(h * 0.62, (w * 3) / 4)), 420, 0.72, (ctx, scale, area) => {
      for (const p of this.plots) {
        const { x, y } = this.map.project([p.lng, p.lat]);
        ctx.fillStyle = plotColor(p, this.colorBy);
        ctx.beginPath();
        ctx.arc((x - area.x) * scale, (y - area.y) * scale, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  /** The part of the map that the plot card never covers. */
  private openWidth() {
    const w = this.map.getContainer().clientWidth;
    return w - (w >= WIDE ? CARD_PX : 0);
  }

  /** Waits until the camera stops and the tiles are in, but not for long. */
  private settled(): Promise<void> {
    if (!this.map.isMoving() && this.map.areTilesLoaded()) return Promise.resolve();
    return new Promise((done) => {
      const timer = setTimeout(done, CAPTURE_MS);
      this.map.once("idle", () => {
        clearTimeout(timer);
        done();
      });
    });
  }

  /** Copies an area of the map, given in screen pixels, into a JPEG. `add` can draw more on top. */
  private capture(
    area: Area,
    maxWidth: number,
    quality: number,
    add?: (ctx: CanvasRenderingContext2D, scale: number, area: Area) => void,
  ): Promise<string> {
    return new Promise((done, fail) => {
      // A hidden tab paints no frames, and a lost graphics card cannot be read. Do not wait forever.
      const timer = setTimeout(() => fail(new Error("The map did not paint")), CAPTURE_MS);
      // The drawing is only readable while the map is painting a frame.
      this.map.once("render", () => {
        const from = this.map.getCanvas();
        const dense = from.width / this.map.getContainer().clientWidth;
        const scale = Math.min(dense, maxWidth / area.width);
        const to = Object.assign(document.createElement("canvas"), {
          width: Math.round(area.width * scale),
          height: Math.round(area.height * scale),
        });
        const ctx = to.getContext("2d")!;
        // The area can reach past the edge of the map. A JPEG would show that part as black.
        ctx.fillStyle = "#f4f5f2";
        ctx.fillRect(0, 0, to.width, to.height);
        const source = [area.x, area.y, area.width, area.height].map((n) => n * dense);
        ctx.drawImage(from, ...(source as [number, number, number, number]), 0, 0, to.width, to.height);
        add?.(ctx, scale, area);
        done(to.toDataURL("image/jpeg", quality));
        clearTimeout(timer);
      });
      this.map.triggerRepaint();
    });
  }

  setMode({ drawing, selectedId, prices }: { drawing: DrawKind | null; selectedId: number | null; prices: boolean }) {
    if (drawing === "plot" && this.draw.kind !== "plot")
      this.map.easeTo({ pitch: 0, bearing: 0, zoom: Math.max(this.map.getZoom(), 15.5), duration: this.time(700) });
    this.draw.start(drawing);
    this.pills.show({ selectedId, hidden: drawing !== null || !prices });
  }

  private flyTo(shape: Polygon) {
    const bounds = new LngLatBounds();
    for (const c of shape.coordinates[0]) bounds.extend(c as [number, number]);
    const { clientWidth: w, clientHeight: h } = this.map.getContainer();
    // Leave room for the plot card: on the right when wide, below when narrow.
    const padding: PaddingOptions =
      w >= WIDE
        ? { top: 190, bottom: 130, left: 130, right: Math.min(CARD_PX + 20, w * 0.5) }
        : { top: 130, bottom: h * 0.58, left: 40, right: 40 };
    this.map.fitBounds(bounds, { pitch: 56, bearing: -22, maxZoom: 17, duration: this.time(1500), padding });
  }

  private time = (ms: number) => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms);
}

function addEmirateLabels(map: MapLibre) {
  const labels = OTHER_EMIRATES.map(([name, lng, lat]) => {
    const el = document.createElement("div");
    el.className = "emirate";
    el.textContent = `${name} · not covered yet`;
    return new Marker({ element: el }).setLngLat([lng, lat]).addTo(map).getElement();
  });
  const update = () => {
    for (const el of labels) el.style.visibility = map.getZoom() < 10 ? "visible" : "hidden";
  };
  map.on("zoom", update);
  update();
}
