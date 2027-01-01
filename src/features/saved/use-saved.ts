import type { Polygon } from "geojson";
import { MAX_SHORTLIST } from "@/contracts/report-kinds";
import { USES } from "@/domain/feasibility";
import { isCity } from "@/domain/planning/cities";
import { DISTRICTS } from "@/domain/planning/districts";
import type { PlotDetail, PlotFilter } from "@/domain/plots";
import type { Spot } from "@/features/map/map-controller";
import { DEFAULT_VIEW, type ViewOptions } from "@/features/map/view-options";
import { useStored } from "@/shared/hooks/use-stored";

/** Pictures are small JPEGs of the map, taken when the item was saved. */
type Pictured = { picture: string | null };
type SavedPlot = Pictured & { id: number };
export type SavedDrawing = Pictured & { id: string; shape: Polygon; district: string; areaM2: number };
export type SavedMap = Pictured & { id: string; filter: PlotFilter; view: ViewOptions; spot: Spot };
export type Saved = { plots: SavedPlot[]; drawings: SavedDrawing[]; maps: SavedMap[] };
export type FolderName = keyof Saved;

/** The browser keeps about 5 MB for a site, and the pictures take most of it. */
const LIMIT: Record<FolderName, number> = { plots: MAX_SHORTLIST, drawings: 20, maps: 20 };

type Loose = Record<string, unknown>;
const isObject = (x: unknown): x is Loose => typeof x === "object" && x !== null;
const isNumber = (x: unknown): x is number => Number.isFinite(x);
const picture = (x: Loose) =>
  typeof x.picture === "string" && x.picture.startsWith("data:image/jpeg;base64,") ? x.picture : null;

function readPlot(x: unknown): SavedPlot | null {
  // The first version stored only the number.
  const plot = isObject(x) ? x : { id: x };
  return Number.isSafeInteger(plot.id) && (plot.id as number) > 0
    ? { id: plot.id as number, picture: picture(plot) }
    : null;
}
function readDrawing(x: unknown): SavedDrawing | null {
  if (!isObject(x) || typeof x.id !== "string" || typeof x.district !== "string" || !isNumber(x.areaM2)) return null;
  const shape = x.shape as Polygon | undefined;
  return shape?.type === "Polygon" && Array.isArray(shape.coordinates)
    ? { id: x.id, shape, district: x.district, areaM2: x.areaM2, picture: picture(x) }
    : null;
}
const LIMITS = ["minAreaM2", "maxAreaM2", "maxMetroM", "minLandValue", "maxLandValue"] as const;
/** Null when a value is one the filters would not understand. Fields they do not know are left out. */
function readFilter(x: Loose): PlotFilter | null {
  const { uses, district, city } = x;
  const fine =
    (uses == null || (Array.isArray(uses) && uses.every((u) => USES.includes(u)))) &&
    (city == null || isCity(city as string)) &&
    (district == null || DISTRICTS.some((d) => d.name === district)) &&
    LIMITS.every((key) => x[key] == null || isNumber(x[key]));
  const known = ["city", "uses", "district", ...LIMITS].filter((key) => x[key] != null);
  return fine ? Object.fromEntries(known.map((key) => [key, x[key]])) : null;
}
function readMap(x: unknown): SavedMap | null {
  if (!isObject(x) || typeof x.id !== "string" || !isObject(x.spot) || !isObject(x.filter)) return null;
  const { lng, lat, zoom, bearing, pitch } = x.spot;
  const filter = readFilter(x.filter);
  // The map throws when it is sent to a place that does not exist.
  if (!filter || ![lng, lat, zoom, bearing, pitch].every(isNumber) || Math.abs(lat as number) > 90) return null;
  return {
    id: x.id,
    filter,
    spot: { lng, lat, zoom, bearing, pitch } as Spot,
    view: readView(isObject(x.view) ? x.view : {}),
    picture: picture(x),
  };
}
const readView = (v: Loose): ViewOptions => ({
  colorBy: v.colorBy === "value" || v.colorBy === "metro" ? v.colorBy : DEFAULT_VIEW.colorBy,
  metro: typeof v.metro === "boolean" ? v.metro : DEFAULT_VIEW.metro,
  prices: typeof v.prices === "boolean" ? v.prices : DEFAULT_VIEW.prices,
  terrain: typeof v.terrain === "boolean" ? v.terrain : DEFAULT_VIEW.terrain,
});
const list = <T>(saved: unknown, read: (x: unknown) => T | null, limit: number) =>
  (Array.isArray(saved) ? saved : [])
    .map(read)
    .filter((x) => x !== null)
    .slice(0, limit);

export function readSaved(saved: unknown): Saved {
  const all = Array.isArray(saved) ? { plots: saved } : isObject(saved) ? saved : {};
  return {
    plots: list(all.plots, readPlot, LIMIT.plots),
    drawings: list(all.drawings, readDrawing, LIMIT.drawings),
    maps: list(all.maps, readMap, LIMIT.maps),
  };
}

/** Drawings and maps have no number of their own, so what is in them names them. Saving the same one twice keeps one. */
export const drawingId = (shape: Polygon) => JSON.stringify(shape.coordinates);
export const mapId = (map: Pick<SavedMap, "filter" | "view" | "spot">) =>
  JSON.stringify([map.filter, map.view, map.spot]);
type Item<K extends FolderName> = Saved[K][number];

/** Adds an item without its picture, or moves it to the end when it was there already. */
export const withItem = <K extends FolderName>(was: Saved, folder: K, item: Omit<Item<K>, "picture">): Saved => ({
  ...was,
  [folder]: [...without(was, folder, item.id), { ...item, picture: null }],
});
/** Changes nothing when the item was removed while the picture was being taken. */
export const withPicture = (was: Saved, folder: FolderName, id: number | string, picture: string | null): Saved => ({
  ...was,
  [folder]: was[folder].map((x) => (x.id === id ? { ...x, picture } : x)),
});
const without = <K extends FolderName>(was: Saved, folder: K, id: Item<K>["id"]) =>
  (was[folder] as Item<K>[]).filter((x) => x.id !== id);

/** Plots, drawings and maps the user saved. Kept in this browser only. */
export function useSaved(onProblem: (message: string) => void) {
  const [saved, change] = useStored("qita.saved", readSaved);
  return {
    ...saved,
    count: saved.plots.length + saved.drawings.length + saved.maps.length,
    isFull: (folder: FolderName) => saved[folder].length >= LIMIT[folder],
    has: (plot: PlotDetail) =>
      plot.id
        ? saved.plots.some((p) => p.id === plot.id)
        : saved.drawings.some((d) => d.id === drawingId(plot.geometry)),
    /** Saves at once. The picture follows when it is ready, unless the item is gone by then. */
    add: async <K extends FolderName>(folder: K, item: Omit<Item<K>, "picture">, taken: Promise<string | null>) => {
      change((was) => withItem(was, folder, item));
      const picture = await taken;
      const kept = change((was) => withPicture(was, folder, item.id, picture));
      if (!kept) onProblem("This browser is out of space. What you saved will be gone when you close the page.");
    },
    remove: <K extends FolderName>(folder: K, id: Item<K>["id"]) =>
      change((was) => ({ ...was, [folder]: without(was, folder, id) })),
  };
}
