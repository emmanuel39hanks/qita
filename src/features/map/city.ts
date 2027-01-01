import type { Feature, Geometry, Position } from "geojson";
import type { ExpressionSpecification, FilterSpecification, GeoJSONSource, Map as MapLibre } from "maplibre-gl";
import { CITIES, cityAt } from "@/domain/planning/cities";
import { collection } from "@/shared/lib/geojson";
import { Buildings } from "./buildings";
import { makeRoom, siteOf, type Standing } from "./make-room";
import { LOWEST_SUN, shadowOf } from "./shadows";
import type { Block } from "./sight";
import { sunAt, timeOn, type Season, type Sun } from "./sun";
import { PLOT_LAYERS, VALUE_STEPS } from "./view-options";

/** What stands on the map: the city as it is, with every plot built, or plots raised by what the land is worth. */
export type Skyline = "today" | "future" | "value";
export type SunTime = { season: Season; hour: number };
export type Scene = { skyline: Skyline; sun: SunTime | null };
export const DEFAULT_SCENE: Scene = { skyline: "today", sun: null };

const CITY_FROM = 13;
/** Shadows need enough detail to mean something, and few enough buildings to stay quick. */
const SHADE_FROM = 14;
const MOST_BLOCKS = 2500;

const CLEAR_MS = 150;
const IN_3D: FilterSpecification = ["!=", ["get", "hide_3d"], true];
const grow = (height: unknown) =>
  ["interpolate", ["linear"], ["zoom"], CITY_FROM, 0, CITY_FROM + 0.8, height] as unknown as ExpressionSpecification;

export function addCity(map: MapLibre, before?: string) {
  const none = { visibility: "none" } as const;
  map.addSource("future", { type: "geojson", data: collection([]) });
  map.addSource("city-rest", { type: "geojson", data: collection([]) });
  map.addSource("shade", { type: "geojson", data: collection([]), tolerance: 0.1 });
  // A flat block, not a fill: overlapping fills get darker, and a block layer has one opacity for everything.
  map.addLayer(
    {
      id: "shade-ground",
      type: "fill-extrusion",
      source: "shade",
      paint: { "fill-extrusion-color": "#39473f", "fill-extrusion-height": 0.2, "fill-extrusion-opacity": 0.24 },
    },
    before,
  );
  const standing = {
    type: "fill-extrusion",
    minzoom: CITY_FROM,
    layout: none,
    paint: {
      "fill-extrusion-color": "#fbfbf8",
      "fill-extrusion-height": grow(["get", "render_height"]),
      "fill-extrusion-base": grow(["get", "render_min_height"]),
      "fill-extrusion-opacity": 0.96,
    },
  } as const;
  map.addLayer({ id: "city", source: "openmaptiles", "source-layer": "building", filter: IN_3D, ...standing }, before);
  map.addLayer({ id: "city-rest", source: "city-rest", ...standing }, before);
  map.addLayer(
    {
      // Only here to be clicked. What you see of these buildings is drawn by `Buildings`, which cannot be asked
      // what is under the mouse.
      id: "future",
      type: "fill-extrusion",
      source: "future",
      minzoom: CITY_FROM - 1,
      layout: none,
      paint: {
        "fill-extrusion-height": ["get", "top"],
        "fill-extrusion-opacity": 0,
      },
    },
    before,
  );
  map.addLayer(
    {
      id: "value-bars",
      type: "fill-extrusion",
      source: "plots",
      "source-layer": "plots",
      minzoom: 11,
      layout: none,
      filter: ["has", "value"],
      paint: {
        "fill-extrusion-color": [
          "step",
          ["get", "value"],
          VALUE_STEPS[0].color,
          ...VALUE_STEPS.slice(1).flatMap((s) => [s.from, s.color]),
        ] as unknown as ExpressionSpecification,
        // Taller from far away, where the bars would otherwise be too small to compare.
        "fill-extrusion-height": [
          "interpolate",
          ["linear"],
          ["zoom"],
          11,
          ["/", ["get", "value"], 40],
          15,
          ["/", ["get", "value"], 420],
        ] as unknown as ExpressionSpecification,
        "fill-extrusion-opacity": 0.86,
      },
    },
    before,
  );
}

/** The 3D city, the buildings that could be there, and the shade they throw. */
export class City {
  private scene = DEFAULT_SCENE;
  private only: number[] | null = null;
  private openId: number | null = null;
  private open: Block | null = null;
  private busy = false;
  private flat = false;
  private built = new Buildings("future-walls", CITY_FROM - 1);
  private openBuilding = new Buildings("site-building");

  constructor(private map: MapLibre) {
    this.addBuildings();
    // MapLibre brings its own layers back after the graphics card was reset, but not these.
    map.on("webglcontextrestored", () => map.once("style.load", () => this.addBuildings()));
    map.on("pitchend", () => this.refresh());
    map.on("moveend", () => this.shade());
    map.on("idle", () => {
      this.clearSites();
      this.shade();
    });
    map.on("sourcedata", (e) => {
      if (e.sourceId !== "openmaptiles") return;
      this.newTiles = true;
      if (e.tile) this.clearSoon();
    });
  }

  private future: Feature[] = [];
  setFuture(features: Feature[]) {
    this.future = features;
    this.map.getSource<GeoJSONSource>("future")?.setData(collection(features));
    this.built.set(features);
  }

  private addBuildings() {
    this.map.addLayer(this.built, "value-bars");
    this.map.addLayer(this.openBuilding, "draft-fill");
  }

  /** Filters apply to the buildings as well as to the plots. */
  showOnly(ids: number[]) {
    this.only = ids;
    this.refilter();
  }

  /** The open plot has its own building, which changes with every choice on the card, so the first one steps aside. */
  setOpen(id: number | null, building: Feature | null) {
    this.openId = id;
    this.open = building && { rings: outline(building.geometry), top: Number(building.properties?.top) };
    this.openBuilding.set(building ? [building] : []);
    this.refilter();
    this.clearSites();
    this.shade(true);
  }

  setScene(scene: Scene) {
    const moved = scene.skyline !== this.scene.skyline;
    this.scene = scene;
    this.refresh();
    return moved;
  }

  sun(): Sun | null {
    const { sun } = this.scene;
    if (!sun) return null;
    const { lng, lat } = this.map.getCenter();
    const { utc } = cityAt([lng, lat]) ?? CITIES.dubai;
    return sunAt(timeOn(sun.season, sun.hour, utc), lng, lat);
  }

  /** Drawing needs the bare ground, so everything that stands up goes away. */
  setFlat(flat: boolean) {
    if (flat === this.flat) return;
    this.flat = flat;
    this.refresh();
  }

  refresh() {
    if (!this.map.style) return;
    const { skyline } = this.scene;
    const raised = !this.flat && (this.map.getPitch() > 5 || skyline !== "today" || this.scene.sun !== null);
    for (const id of ["city", "city-rest"]) this.visible(id, raised && skyline !== "value");
    for (const id of ["future", "future-walls"]) this.visible(id, skyline === "future" && !this.flat);
    // The simulated building says what the plot could hold, so the coloured plot under it would say it twice.
    for (const id of PLOT_LAYERS) this.visible(id, skyline !== "future" || this.flat);
    this.visible("value-bars", skyline === "value" && !this.flat);
    const sun = this.sun();
    for (const buildings of [this.built, this.openBuilding]) buildings.setSun(sun);
    this.map.setLight(
      sun && sun.altitude > 0
        ? { anchor: "map", position: [1.3, sun.azimuth, 90 - sun.altitude], intensity: 0.3, color: "#ffffff" }
        : { anchor: "viewport", position: [1.15, 210, 32], intensity: 0.28, color: "#ffffff" },
    );
    this.clearSites();
    this.shade(true);
  }

  private inView() {
    const { _sw: sw, _ne: ne } = this.map.getBounds();
    return ([lng, lat]: Position) => lng > sw.lng && lng < ne.lng && lat > sw.lat && lat < ne.lat;
  }

  private cleared = "";
  private clearing = false;
  /** Tiles arrive in bursts while the map flies, and one look at all of them is enough. */
  private clearSoon() {
    if (this.clearing || (this.scene.skyline !== "future" && !this.open)) return;
    this.clearing = true;
    setTimeout(() => {
      this.clearing = false;
      if (this.map.style) this.clearSites();
    }, CLEAR_MS);
  }

  /** The simulated buildings on the map now. The open plot draws its own. */
  private simulated(): Feature[] {
    if (this.scene.skyline !== "future" || this.flat) return [];
    return this.future.filter((f) => f.id !== this.openId && (!this.only || this.only.includes(Number(f.id))));
  }

  /** A simulated building and the real one on the same land cannot both stand there, so the real one steps aside. */
  private clearSites() {
    if (this.map.getLayoutProperty("city", "visibility") === "none") return;
    const seen = this.inView();
    const rings = [...this.simulated().flatMap((f) => outline(f.geometry)), ...(this.open?.rings ?? [])];
    const sites = rings.filter((ring) => ring.some(seen)).map(siteOf);
    const { hide, redraw } = makeRoom(sites.length ? this.standing() : [], sites);
    const key = `${hide}|${redraw.length}`;
    if (key === this.cleared) return;
    this.cleared = key;
    this.map.getSource<GeoJSONSource>("city-rest")?.setData(collection(redraw));
    const others = ["all", IN_3D, ["!", ["in", ["id"], ["literal", hide]]]] as FilterSpecification;
    this.map.setFilter("city", hide.length ? others : IN_3D);
  }

  private standing(): Standing[] {
    return this.map
      .querySourceFeatures("openmaptiles", { sourceLayer: "building", filter: IN_3D })
      .map(({ id, geometry: g, properties: p }) => ({
        id: Number(id),
        top: Number(p.render_height ?? 0),
        base: Number(p.render_min_height ?? 0),
        parts: g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [],
      }));
  }

  private lastKey = "";
  private newTiles = false;
  /** Works out the shade of what is on screen. Skipped when nothing has changed. */
  shade(force = false) {
    const sun = this.sun();
    const { lng, lat } = this.map.getCenter();
    const key = `${lng.toFixed(5)},${lat.toFixed(5)},${this.map.getZoom().toFixed(2)}`;
    if (!force && (!sun || (key === this.lastKey && !this.newTiles))) return;
    this.lastKey = key;
    this.newTiles = false;
    if (this.busy) return;
    this.busy = true;
    requestAnimationFrame(() => {
      this.busy = false;
      this.map.getSource<GeoJSONSource>("shade")?.setData(collection(this.shadows(this.sun())));
    });
  }

  private shadows(sun: Sun | null): Feature[] {
    if (!sun || this.flat || sun.altitude < LOWEST_SUN || this.map.getZoom() < SHADE_FROM) return [];
    const layers = ["city", "city-rest"].filter((id) => this.map.getLayoutProperty(id, "visibility") !== "none");
    const standing = layers.length ? this.map.queryRenderedFeatures({ layers }).slice(0, MOST_BLOCKS) : [];
    const seen = this.inView();
    const blocks = [
      ...standing.map((f) => ({ rings: outline(f.geometry), top: Number(f.properties.render_height ?? 0) })),
      ...this.simulated().map((f) => ({ rings: outline(f.geometry), top: Number(f.properties?.top ?? 0) })),
    ].filter(({ rings }) => rings.some((r) => r.some(seen)));
    if (this.open) blocks.push(this.open);
    return blocks
      .filter((b) => b.top > 2 && b.rings.length)
      .map((b) => ({
        type: "Feature",
        properties: {},
        geometry: { type: "MultiPolygon", coordinates: b.rings.flatMap((r) => shadowOf([r], b.top, sun)) },
      }));
  }

  /** Every building the map has loaded, for working out what hides what. */
  blocks(): Block[] {
    return this.map
      .querySourceFeatures("openmaptiles", { sourceLayer: "building" })
      .filter((f) => !f.properties.hide_3d)
      .map((f) => ({ rings: outline(f.geometry), top: Number(f.properties.render_height ?? 0) }));
  }

  private refilter() {
    const ids = this.only?.filter((id) => id !== this.openId) ?? null;
    this.map.setFilter("future", ids && (["in", ["id"], ["literal", ids]] as never));
    const shown = this.only && new Set(this.only);
    this.built.only((id) => id !== this.openId && (!shown || shown.has(id)));
    this.map.setFilter(
      "value-bars",
      (this.only ? ["all", ["has", "value"], ["in", ["id"], ["literal", this.only]]] : ["has", "value"]) as never,
    );
  }

  private visible(id: string, on: boolean) {
    this.map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  }
}

/** The outer ring of every part of a shape. */
export function outline(g: Geometry): Position[][] {
  if (g.type === "Polygon") return [g.coordinates[0]];
  if (g.type === "MultiPolygon") return g.coordinates.map((c) => c[0]);
  return [];
}
