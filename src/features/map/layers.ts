import type { ExpressionSpecification, GeoJSONSource, Map as MapLibre } from "maplibre-gl";
import type { Feature } from "geojson";
import { collection } from "@/shared/lib/geojson";
import { INK } from "@/shared/lib/color";
import { METRO_COLOR, NO_USE_COLOR, USE_COLOR } from "@/shared/lib/format";
import { addCity } from "./city";
import { METRO_STEPS, VALUE_STEPS, type ColorBy, type Step } from "./view-options";

const byUse = [
  "match",
  ["get", "use"],
  ...Object.entries(USE_COLOR).flat(),
  NO_USE_COLOR,
] as unknown as ExpressionSpecification;
const part = (name: string) => ["==", ["get", "part"], name] as unknown as ExpressionSpecification;
const shape = (name: string) => ["==", ["geometry-type"], name] as unknown as ExpressionSpecification;

const bySteps = (field: string, steps: Step[]) =>
  [
    "case",
    ["!", ["has", field]],
    NO_USE_COLOR,
    ["step", ["get", field], steps[0].color, ...steps.slice(1).flatMap((s) => [s.from, s.color])],
  ] as unknown as ExpressionSpecification;
const PLOT_COLOR: Record<ColorBy, ExpressionSpecification> = {
  use: byUse,
  value: bySteps("value", VALUE_STEPS),
  metro: bySteps("metro", METRO_STEPS),
};

type OverlaySource = "points" | "site" | "building" | "draft" | "stations" | "walk";

export function addOverlays(map: MapLibre, tilesUrl: string) {
  const firstLabel = map.getStyle().layers.find((l) => l.type === "symbol")?.id;
  map.addSource("plots", { type: "vector", tiles: [tilesUrl], minzoom: 9, maxzoom: 16 });
  map.addSource("points", {
    type: "geojson",
    data: collection([]),
    cluster: true,
    clusterRadius: 62,
    clusterMaxZoom: 15,
  });
  for (const id of ["site", "building", "draft", "stations", "walk"] as const)
    map.addSource(id, { type: "geojson", data: collection([]) });

  const plots = { source: "plots", "source-layer": "plots", minzoom: 11 } as const;
  map.addLayer(
    { id: "plots-fill", type: "fill", ...plots, paint: { "fill-color": byUse, "fill-opacity": 0.42 } },
    firstLabel,
  );
  map.addLayer(
    { id: "plots-line", type: "line", ...plots, paint: { "line-color": byUse, "line-width": 1.4 } },
    firstLabel,
  );
  // The outline of the open plot lies on the ground, so it goes in before anything that stands up.
  map.addLayer(
    {
      id: "site-fill",
      type: "fill",
      source: "site",
      filter: part("plot"),
      paint: { "fill-color": INK, "fill-opacity": 0.1 },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: "site-line",
      type: "line",
      source: "site",
      filter: part("plot"),
      paint: { "line-color": INK, "line-width": 2.2 },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: "site-setback",
      type: "line",
      source: "site",
      filter: part("buildable"),
      paint: { "line-color": INK, "line-width": 1, "line-dasharray": [3, 2] },
    },
    firstLabel,
  );
  const hidden = { visibility: "none" } as const;
  map.addLayer(
    {
      id: "walk-fill",
      type: "fill",
      source: "walk",
      layout: hidden,
      paint: { "fill-color": METRO_COLOR, "fill-opacity": 0.07 },
    },
    firstLabel,
  );
  map.addLayer(
    {
      id: "walk-line",
      type: "line",
      source: "walk",
      layout: hidden,
      paint: { "line-color": METRO_COLOR, "line-width": 1.2, "line-dasharray": [3, 2] },
    },
    firstLabel,
  );
  // Street names lie on the ground, so buildings stand in front of them. Names of places stay on top.
  const { layers } = map.getStyle();
  const lastStreet = layers.findLastIndex((l) => l.type === "symbol" && l.layout?.["symbol-placement"] === "line");
  addCity(map, layers[lastStreet + 1]?.id);
  map.addLayer({
    id: "stations",
    type: "circle",
    source: "stations",
    layout: hidden,
    paint: {
      "circle-color": "#fff",
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 2.5, 14, 6],
      "circle-stroke-width": 2.5,
      "circle-stroke-color": METRO_COLOR,
    },
  });
  map.addLayer({
    id: "stations-name",
    type: "symbol",
    source: "stations",
    minzoom: 12,
    layout: {
      ...hidden,
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Regular"],
      "text-size": 11.5,
      "text-offset": [0, 1.1],
      "text-anchor": "top",
    },
    paint: { "text-color": METRO_COLOR, "text-halo-color": "#fff", "text-halo-width": 1.4 },
  });
  // Invisible, but a source only loads when a layer uses it. The pills read from it.
  map.addLayer({
    id: "points-load",
    type: "circle",
    source: "points",
    paint: { "circle-opacity": 0, "circle-radius": 1 },
  });

  map.addLayer({
    id: "site-building",
    type: "fill-extrusion",
    source: "building",
    paint: {
      "fill-extrusion-color": byUse,
      "fill-extrusion-base": ["get", "base"],
      "fill-extrusion-height": ["get", "top"],
      "fill-extrusion-opacity": 0.92,
    },
  });

  map.addLayer({
    id: "draft-fill",
    type: "fill",
    source: "draft",
    filter: shape("Polygon"),
    paint: { "fill-color": INK, "fill-opacity": 0.12 },
  });
  map.addLayer({
    id: "draft-line",
    type: "line",
    source: "draft",
    filter: shape("LineString"),
    paint: { "line-color": INK, "line-width": 2 },
  });
  map.addLayer({
    id: "draft-dot",
    type: "circle",
    source: "draft",
    filter: shape("Point"),
    paint: { "circle-color": "#fff", "circle-radius": 5, "circle-stroke-width": 2, "circle-stroke-color": INK },
  });
}

export function setPlotColor(map: MapLibre, by: ColorBy) {
  map.setPaintProperty("plots-fill", "fill-color", PLOT_COLOR[by]);
  map.setPaintProperty("plots-fill", "fill-opacity", by === "use" ? 0.42 : 0.72);
  map.setPaintProperty("plots-line", "line-color", by === "use" ? PLOT_COLOR.use : INK);
  map.setPaintProperty("plots-line", "line-width", by === "use" ? 1.4 : 0.5);
}

export function setVisible(map: MapLibre, layers: readonly string[], visible: boolean) {
  for (const id of layers) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
}

export function setOverlay(map: MapLibre, id: OverlaySource, features: Feature[]) {
  map.getSource<GeoJSONSource>(id)?.setData(collection(features));
}
