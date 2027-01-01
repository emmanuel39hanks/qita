import type { StyleSpecification } from "maplibre-gl";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const PAINT: Record<string, Record<string, unknown>> = {
  background: { "background-color": "#f3f4f0" },
  water: { "fill-color": "#dde8ea" },
  park: { "fill-color": "#dbe6c8" },
  landcover_wood: { "fill-color": "#d3e0bd" },
  landuse_residential: { "fill-color": "#eceee7" },
  building: { "fill-color": "#e3e5de", "fill-outline-color": "#d6d9d0" },
};
export const TERRAIN_LAYERS = ["relief", "shade"] as const;
/** Road shields need icons this style does not use, and only add noise here. */
const HIDDEN = /shield/;
const HEIGHT_COLORS = [0, "#f3f4f0", 60, "#e9edda", 200, "#d3ddb4", 500, "#abc183", 1000, "#7f9f5b", 1900, "#587a3e"];

/** The free OpenFreeMap style, recoloured: light land, pale water and soft green relief. */
export async function loadBaseStyle(): Promise<StyleSpecification> {
  const res = await fetch(STYLE_URL);
  if (!res.ok) throw new Error(`Map style: ${res.status}`);
  const style = (await res.json()) as StyleSpecification;
  style.layers = style.layers.filter((l) => !HIDDEN.test(l.id));
  for (const layer of style.layers) if (PAINT[layer.id]) layer.paint = { ...layer.paint, ...PAINT[layer.id] } as never;
  style.sources.dem = {
    type: "raster-dem",
    encoding: "terrarium",
    tileSize: 256,
    maxzoom: 12,
    attribution: "Terrain: Mapzen, AWS Open Data",
    tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
  };
  style.layers.splice(
    1,
    0,
    {
      id: "relief",
      type: "color-relief",
      source: "dem",
      paint: {
        "color-relief-opacity": ["interpolate", ["linear"], ["zoom"], 11, 0.8, 14, 0.25],
        "color-relief-color": ["interpolate", ["linear"], ["elevation"], ...HEIGHT_COLORS],
      },
    } as never,
    {
      id: "shade",
      type: "hillshade",
      source: "dem",
      paint: {
        "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 11, 0.5, 14, 0.1],
        "hillshade-shadow-color": "#6f6b4c",
        "hillshade-highlight-color": "#fffdf2",
      },
    },
  );
  return style;
}
