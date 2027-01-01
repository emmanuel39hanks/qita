import "server-only";
import type { Polygon } from "geojson";
import type { Use } from "@/domain/feasibility";
import { getDistrict } from "@/domain/planning/districts";
import { DRAW_LIMITS, type PlotDetail, type PlotPoint } from "@/domain/plots";
import { AppError } from "../http/errors";
import { cached } from "../lib/cached";
import { plotRepository, type PlotPointRow, type PlotRow } from "./plot.repository";

/** Five decimals is about a metre, and nobody needs fractions of a dirham. Rounding halves the download. */
const degrees = (n: number) => Math.round(n * 1e5) / 1e5;
const whole = (n: number | null) => (n === null ? null : Math.round(n));

const toPoint = (r: PlotPointRow): PlotPoint => ({
  id: Number(r.id),
  name: r.name,
  lng: degrees(r.lng),
  lat: degrees(r.lat),
  use: r.best_use as Use | null,
  landValue: whole(r.land_value),
  valueM2: whole(r.land_value_m2),
  areaM2: Math.round(r.area_m2),
  metroM: whole(r.metro_m),
  district: getDistrict(r.district_id).name,
});

function toDetail(r: PlotRow): PlotDetail {
  const district = getDistrict(r.district_id);
  return {
    id: r.id === null ? null : Number(r.id),
    name: r.name,
    status: r.status,
    district: district.name,
    station: r.station,
    geometry: r.geometry,
    buildable: r.buildable,
    site: { areaM2: r.area_m2, buildableM2: r.buildable_m2, metroM: r.metro_m, rules: district.rules },
  };
}

const metres = (n: number) => `${n.toLocaleString("en-US")} m²`;

export const plotService = {
  list: cached(async (): Promise<PlotPoint[]> => (await plotRepository.listPoints()).map(toPoint)),

  async get(id: number): Promise<PlotDetail> {
    const row = await plotRepository.findById(id);
    if (!row) throw AppError.notFound("We could not find that plot.");
    return toDetail(row);
  },

  /** Measures a polygon someone drew or uploaded. */
  async measure(shape: Polygon): Promise<PlotDetail> {
    const check = await plotRepository.checkShape(shape);
    if (!check.inside) throw AppError.unusable("That shape is outside Dubai. Detailed plots cover Dubai only for now.");
    if (!check.valid) throw AppError.unusable("The edges of that shape cross each other. Try drawing it again.");
    if (check.area_m2 < DRAW_LIMITS.minM2)
      throw AppError.unusable(`That plot is under ${metres(DRAW_LIMITS.minM2)}. Draw a bigger one.`);
    if (check.area_m2 > DRAW_LIMITS.maxM2)
      throw AppError.unusable(`That plot is over ${metres(DRAW_LIMITS.maxM2)}. Draw a smaller one.`);
    return toDetail(await plotRepository.measureShape(shape));
  },

  tile: cached(plotRepository.tile),
  stations: cached(plotRepository.listStations),
};
