import type { Feature, Geometry, Position } from "geojson";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibre } from "maplibre-gl";
import { CITIES, cityAt } from "@/domain/planning/cities";
import { collection } from "@/shared/lib/geojson";
import { NO_USE_COLOR, USE_COLOR } from "@/shared/lib/format";
import { LOWEST_SUN, shadowOf } from "./shadows";
import type { Block } from "./sight";
import { sunAt, timeOn, type Season, type Sun } from "./sun";
import { VALUE_STEPS } from "./view-options";

/** What stands on the map: the city as it is, with every plot built, or plots raised by what the land is worth. */
export type Skyline = "today" | "future" | "value";
export type SunTime = { season: Season; hour: number };
export type Scene = { skyline: Skyline; sun: SunTime | null };
export const DEFAULT_SCENE: Scene = { skyline: "today", sun: null };

const CITY_FROM = 13;
/** Shadows need enough detail to mean something, and few enough buildings to stay quick. */
const SHADE_FROM = 14;
const MOST_BLOCKS = 2500;

const byUse = [
  "match",
  ["get", "use"],
  ...Object.entries(USE_COLOR).flat(),
  NO_USE_COLOR,
] as unknown as ExpressionSpecification;
const grow = (height: unknown) =>
  ["interpolate", ["linear"], ["zoom"], CITY_FROM, 0, CITY_FROM + 0.8, height] as unknown as ExpressionSpecification;

export function addCity(map: MapLibre, before: string) {
  const none = { visibility: "none" } as const;
  map.addSource("future", { type: "geojson", data: collection([]) });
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
  map.addLayer(
    {
      id: "city",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: CITY_FROM,
      layout: none,
      filter: ["!=", ["get", "hide_3d"], true],
      paint: {
        "fill-extrusion-color": "#fbfbf8",
        "fill-extrusion-height": grow(["get", "render_height"]),
        "fill-extrusion-base": grow(["get", "render_min_height"]),
        "fill-extrusion-opacity": 0.96,
      },
    },
    before,
  );
  map.addLayer(
    {
      id: "future",
      type: "fill-extrusion",
      source: "future",
      minzoom: CITY_FROM - 1,
      layout: none,
      paint: {
        "fill-extrusion-color": byUse,
        "fill-extrusion-height": ["get", "top"],
        "fill-extrusion-opacity": 0.78,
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

  constructor(private map: MapLibre) {
    map.on("pitchend", () => this.refresh());
    map.on("moveend", () => this.shade());
    map.on("idle", () => this.shade());
    map.on("sourcedata", (e) => {
      if (e.sourceId === "openmaptiles") this.newTiles = true;
    });
  }

  setFuture(features: Feature[]) {
    this.map.getSource<GeoJSONSource>("future")?.setData(collection(features));
  }

  /** Filters apply to the buildings as well as to the plots. */
  showOnly(ids: number[]) {
    this.only = ids;
    this.refilter();
  }

  /** The open plot has its own building, drawn floor by floor, so the plain block steps aside. */
  setOpen(id: number | null, geometry: Geometry | null, top: number) {
    this.openId = id;
    this.open = geometry ? { rings: outline(geometry), top } : null;
    this.refilter();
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
    this.visible("city", raised && skyline !== "value");
    this.visible("future", skyline === "future" && !this.flat);
    this.visible("value-bars", skyline === "value" && !this.flat);
    const sun = this.sun();
    this.map.setLight(
      sun && sun.altitude > 0
        ? { anchor: "map", position: [1.3, sun.azimuth, 90 - sun.altitude], intensity: 0.3, color: "#ffffff" }
        : { anchor: "viewport", position: [1.15, 210, 32], intensity: 0.28, color: "#ffffff" },
    );
    this.shade(true);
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
    const layers = ["city", "future"].filter((id) => this.map.getLayoutProperty(id, "visibility") !== "none");
    const blocks = layers.length
      ? this.map
          .queryRenderedFeatures({ layers })
          .slice(0, MOST_BLOCKS)
          .map((f) => ({
            rings: outline(f.geometry),
            top: Number(f.properties.render_height ?? f.properties.top ?? 0),
          }))
      : [];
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
