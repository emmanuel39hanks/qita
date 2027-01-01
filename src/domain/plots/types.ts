import type { Geometry, Polygon } from "geojson";
import type { Site, Use } from "../feasibility";

/** A plot as shown on the map: one point and its headline numbers. */
export type PlotPoint = {
  id: number;
  name: string | null;
  lng: number;
  lat: number;
  use: Use | null;
  landValue: number | null;
  valueM2: number | null;
  areaM2: number;
  metroM: number | null;
  district: string;
};

export type Station = { name: string; lng: number; lat: number };

export type PlotStatus = "construction" | "brownfield" | "greenfield" | "drawn";

/** Everything the plot card needs. A drawn plot has no id. */
export type PlotDetail = {
  id: number | null;
  name: string | null;
  status: PlotStatus;
  district: string;
  station: string | null;
  geometry: Polygon;
  buildable: Geometry | null;
  site: Site;
};

export const DRAW_LIMITS = { minM2: 300, maxM2: 250_000 } as const;
