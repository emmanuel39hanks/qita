import { centroid, circle } from "@turf/turf";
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
import { currencyOf, type City as Town } from "@/domain/planning/cities";
import type { PlotDetail, PlotPoint, Station } from "@/domain/plots";
import { loadBaseStyle, parkColor, reliefColors, TERRAIN_LAYERS, type Land } from "./base-style";
import { FLOOR_M, footprint } from "@/shared/lib/building-shape";
import { buildingSlabs } from "./building";
import { DrawTool, type Draft, type DrawKind } from "./draw-tool";
import { busiest } from "./busiest";
import { City, outline, type Scene } from "./city";
import { LookOut, type Look } from "./look-out";
import { addOverlays, setOverlay, setPlotColor, setVisible } from "./layers";
import { PricePills } from "./price-pills";
import { DEFAULT_VIEW, METRO_LAYERS, PLOT_LAYERS, plotColor, type ViewOptions } from "./view-options";

/** What the map buttons need to know about the view. */
export type Camera = { bearing: number; pitch: number; atMin: boolean; atMax: boolean };

export type Place = Land & Pick<Town, "home">;
/** Where to go next: things to bring into view, above whatever covers the bottom of the map, or a saved spot. */
export type Goal = { points: { lng: number; lat: number }[]; covered?: number } | Spot;

/** Where the map is looking, so a saved map can be opened again. */
export type Spot = { lng: number; lat: number; zoom: number; bearing: number; pitch: number };

export type MapEvents = {
  select: (id: number) => void;
  draft: (d: Draft) => void;
  drawn: (shape: Polygon) => void;
  look: (look: Look | null) => void;
  /** The graphics card was reset and the map is back, without the changes made in between. */ restored: () => void;
};

/** Space kept clear of the buttons and panels: around all plots, and around one open plot. */
const ROOM = {
  all: { top: 110, bottom: 120, left: 80, right: 90 },
  plot: { top: 110, bottom: 210, left: 80, right: 90 },
} satisfies Record<string, PaddingOptions>;
/** Big places nearby, so someone who looks there knows why they are empty. */
const NOT_COVERED: [string, number, number][] = [
  ["Abu Dhabi", 54.4, 24.43],
  ["Sharjah", 55.62, 25.3],
  ["Ras Al Khaimah", 55.95, 25.75],
  ["Fujairah", 56.33, 25.13],
  ["Al Ain", 55.74, 24.22],
  ["Makkah", 39.83, 21.42],
  ["Madinah", 39.61, 24.47],
  ["Dammam", 50.1, 26.42],
];
/** From the Red Sea to the Gulf of Oman, so nobody gets lost in an empty map. */
const LIMITS: [number, number, number, number] = [34, 17, 60, 30];
type Area = { x: number; y: number; width: number; height: number };
/** A 4 by 3 area around a point. */
const around = (x: number, y: number, height: number): Area => ({
  x: x - (height * 2) / 3,
  y: y - height / 2,
  width: (height * 4) / 3,
  height,
});
const WIDE = 768;
/** How tall a plot looks on the tilted map, next to the flat one. Leaves room for the building on it. */
const LOOKS_SHORTER = 0.66;
const CAPTURE_MS = 2500;

/**
 * Owns the MapLibre map. React tells it what to show and never touches MapLibre
 * itself, so the map can be changed or replaced without touching the screens.
 */
export class MapController {
  private plots: PlotPoint[] = [];
  private colorBy = DEFAULT_VIEW.colorBy;
  private usable = true;

  /**
   * False once the map is closed, and while the graphics card is being reset. MapLibre has no layers then, and
   * most of its methods throw. React can still hold a closed map for a moment, so ask before passing anything on.
   */
  get ready() {
    return this.usable;
  }

  private constructor(
    private map: MapLibre,
    private pills: PricePills,
    private draw: DrawTool,
    private city: City,
    private lookOut: LookOut,
  ) {}

  /** Returns null if `signal` was aborted while the map was loading. */
  static async create(
    container: HTMLElement,
    tilesUrl: string,
    { home, ...land }: Place,
    on: MapEvents,
    signal: AbortSignal,
  ): Promise<MapController | null> {
    const style = await loadBaseStyle(land);
    if (signal.aborted) return null;
    setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
    const map = new MapLibre({
      container,
      style,
      bounds: home,
      fitBoundsOptions: { padding: roomFor(ROOM.all, container) },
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
    addOtherPlaces(map);
    const draw = new DrawTool(map, { change: on.draft, done: on.drawn });
    const pills = new PricePills(map, (id) => {
      if (!draw.kind) on.select(id);
    });
    signal.addEventListener("abort", () => draw.start(null), { once: true });

    const plotAt = (e: { point: { x: number; y: number } }) =>
      map.queryRenderedFeatures([e.point.x, e.point.y], { layers: ["future", "value-bars", "plots-fill"] })[0];
    const city = new City(map);
    const lookOut = new LookOut(map, () => city.blocks(), on.look);
    map.on("click", (e) => {
      if (lookOut.active) return;
      if (draw.kind) return draw.click(e);
      const id = plotAt(e)?.id;
      if (id) on.select(Number(id));
    });
    map.on("mousemove", (e) => {
      if (lookOut.active) return;
      if (draw.kind) return draw.move(e);
      map.getCanvas().style.cursor = plotAt(e) ? "pointer" : "";
    });
    const controller = new MapController(map, pills, draw, city, lookOut);
    signal.addEventListener("abort", () => (controller.usable = false), { once: true });
    map.on("webglcontextlost", () => (controller.usable = false));
    map.on("webglcontextrestored", () => {
      map.once("style.load", () => {
        if (signal.aborted) return;
        controller.usable = true;
        on.restored();
      });
    });
    return controller;
  }

  setLand(land: Land) {
    this.map.setPaintProperty("relief", "color-relief-color", reliefColors(land) as never);
    this.map.setPaintProperty("park", "fill-color", parkColor(land) as never);
  }

  setScene(scene: Scene) {
    const changed = this.city.setScene(scene);
    if (!changed || this.lookOut.active) return;
    const { skyline } = scene;
    if (skyline === "today") return;
    // These only make sense from the side, and up close. From far away, go where the most is happening.
    const need = skyline === "future" ? 14.6 : 12.8;
    const far = this.map.getZoom() < need - 1;
    const spot = far ? busiest(this.plots, skyline === "future" ? () => 1 : (p) => p.valueM2 ?? 0) : null;
    this.map.flyTo({
      ...(spot ? { center: [spot.lng, spot.lat] as [number, number] } : {}),
      zoom: Math.max(this.map.getZoom(), need),
      pitch: 58,
      padding: { top: 0, bottom: 0, left: 0, right: 0 },
      duration: this.time(1600),
    });
  }

  setFuture(features: Feature[]) {
    this.city.setFuture(features);
  }

  /** The view from a floor of the building on the open plot. */
  lookFrom(plot: PlotDetail, building: Building) {
    if (!plot.buildable) return;
    const shape = footprint(plot.buildable, plot.site.buildableM2, building.footprintM2);
    const wall = outline(shape)[0];
    this.pills.show({ selectedId: plot.id, hidden: true });
    setVisible(this.map, ["site-building"], false);
    this.lookOut.enter(centroid(shape).geometry.coordinates, wall, building.floors);
    this.setLabels(false);
    this.map.setSky({
      "sky-color": "#bcd6e6",
      "horizon-color": "#f2f1ea",
      "fog-color": "#eef0ea",
      "fog-ground-blend": 0.6,
      "horizon-fog-blend": 0.7,
      "sky-horizon-blend": 0.9,
      "atmosphere-blend": 0,
    });
  }

  lookTo(change: Partial<Look>) {
    this.lookOut.move(change);
  }

  stopLooking(plot: PlotDetail | null) {
    if (!this.lookOut.active) return;
    this.lookOut.leave();
    setVisible(this.map, ["site-building"], true);
    this.setLabels(true);
    if (plot) this.flyTo(plot.geometry);
  }

  private setLabels(on: boolean) {
    for (const l of this.map.getStyle().layers)
      if (l.type === "symbol" && l.id !== "stations-name") setVisible(this.map, [l.id], on);
  }

  showPlots(plots: PlotPoint[]) {
    this.plots = plots;
    this.city.showOnly(plots.map((p) => p.id));
    this.pills.renew();
    setOverlay(
      this.map,
      "points",
      plots.map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
        properties: { id: p.id, value: p.landValue, currency: currencyOf(p), use: p.use },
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

  /** Zooms out or in so every given point is on screen. */
  frame(points: { lng: number; lat: number }[], covered = 0) {
    const bounds = new LngLatBounds();
    for (const p of points) bounds.extend([p.lng, p.lat]);
    const box = this.map.getContainer();
    const room = roomFor(ROOM.all, box);
    this.map.fitBounds(bounds, {
      pitch: 0,
      bearing: 0,
      maxZoom: 15,
      duration: this.time(1200),
      padding: { ...room, bottom: Math.max(room.bottom!, Math.min(covered, box.clientHeight * 0.58)) },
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
    const slabs = plot && building ? buildingSlabs(plot, building) : [];
    setOverlay(this.map, "building", slabs);
    this.city.setOpen(plot?.id ?? null, slabs[0]?.geometry ?? null, slabs.length * FLOOR_M);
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
    const { clientWidth: width, clientHeight: height } = this.map.getContainer();
    return this.capture({ x: 0, y: 0, width, height }, 1400, 0.86);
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
    const pad = roomFor(ROOM.all, this.map.getContainer());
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
    this.city.setFlat(drawing !== null);
    this.pills.show({ selectedId, hidden: drawing !== null || !prices });
  }

  /** A card now covers `bottom` pixels. Moves the plot into the open part, unless the user has gone somewhere else. */
  keepClear(plot: PlotDetail, bottom: number) {
    const { clientWidth: w, clientHeight: h } = this.map.getContainer();
    if (!this.usable || w < WIDE) return;
    const { x, y } = this.map.project(centroid(plot.geometry).geometry.coordinates as [number, number]);
    if (x < 0 || y < 0 || x > w || y > h) return;
    this.flyTo(plot.geometry, { bottom: Math.max(ROOM.plot.bottom, bottom) }, 450);
  }

  private flyTo(shape: Polygon, room: Partial<typeof ROOM.plot> = {}, ms = 1500) {
    const bounds = new LngLatBounds();
    for (const c of shape.coordinates[0]) bounds.extend(c as [number, number]);
    const box = this.map.getContainer();
    const narrow = { top: 130, bottom: box.clientHeight * 0.58, left: 40, right: 40 };
    const padding = roomFor({ ...ROOM.plot, ...room }, box, narrow);
    const bearing = -22;
    // The camera is worked out as if the map were flat. Tilted, a plot looks shorter, and sits lower than asked:
    // so it gets more height to fit into, and is then placed by its middle. Otherwise it ends up behind the card.
    const open = (box.clientHeight - padding.top! - padding.bottom!) / LOOKS_SHORTER;
    const spare = Math.max(0, (box.clientHeight - open) / 2);
    const fit = this.map.cameraForBounds(bounds, {
      bearing,
      maxZoom: 17,
      padding: { ...padding, top: spare, bottom: spare },
    });
    if (!fit) return;
    const offset: [number, number] = [(padding.left! - padding.right!) / 2, (padding.top! - padding.bottom!) / 2];
    this.map.flyTo({
      center: bounds.getCenter(),
      zoom: fit.zoom,
      pitch: 56,
      bearing,
      offset,
      duration: this.time(ms),
    });
  }

  private time = (ms: number) => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms);
}

/** The same room on every wide screen, but never more than half of a small one. Phones have their own. */
function roomFor(
  room: PaddingOptions,
  { clientWidth: w }: HTMLElement,
  narrow: PaddingOptions = { top: 190, bottom: 60, left: 50, right: 50 },
): PaddingOptions {
  if (w < WIDE) return narrow;
  return { ...room, left: Math.min(room.left!, w * 0.5), right: Math.min(room.right!, w * 0.5) };
}

function addOtherPlaces(map: MapLibre) {
  const labels = NOT_COVERED.map(([name, lng, lat]) => {
    const el = document.createElement("div");
    el.className = "not-covered";
    el.textContent = `${name}, not covered yet`;
    return new Marker({ element: el }).setLngLat([lng, lat]).addTo(map).getElement();
  });
  const update = () => {
    for (const el of labels) el.style.visibility = map.getZoom() < 10 ? "visible" : "hidden";
  };
  map.on("zoom", update);
  update();
}
