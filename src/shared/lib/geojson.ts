import type { Feature, FeatureCollection, Polygon } from "geojson";

export const collection = (features: Feature[]): FeatureCollection => ({ type: "FeatureCollection", features });

/** The first polygon in any GeoJSON value, or null. */
export function firstPolygon(value: unknown): Polygon | null {
  const g = value as { type?: string; features?: unknown[]; geometry?: unknown; coordinates?: unknown[] } | null;
  switch (g?.type) {
    case "Polygon":
      return g as unknown as Polygon;
    case "MultiPolygon":
      return g.coordinates?.length === 1 ? ({ type: "Polygon", coordinates: g.coordinates[0] } as Polygon) : null;
    case "Feature":
      return firstPolygon(g.geometry);
    case "FeatureCollection":
      for (const f of g.features ?? []) {
        const found = firstPolygon(f);
        if (found) return found;
      }
  }
  return null;
}
