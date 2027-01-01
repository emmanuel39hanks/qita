import "server-only";
import type { Feature, Polygon } from "geojson";
import { compare, type Use } from "@/domain/feasibility";
import { cityAt } from "@/domain/planning/cities";
import { getDistrict } from "@/domain/planning/districts";
import { DRAW_LIMITS, type PlotDetail, type PlotPoint } from "@/domain/plots";
import { buildingFeature } from "@/shared/lib/building-shape";
import { collection } from "@/shared/lib/geojson";
import { AppError } from "../http/errors";
import { cached } from "../lib/cached";
import { plotRepository, type BuildableRow, type PlotPointRow, type PlotRow } from "./plot.repository";

/** Five decimals is about a metre, and nobody needs fractions of a dirham or a riyal. Rounding halves the download. */
const degrees = (n: number) => Math.round(n * 1e5) / 1e5;
const whole = (n: number | null) => (n === null ? null : Math.round(n));

/** The names a visitor sees, from the id that is stored. */
const placeOf = (districtId: string) => {
  const { name, city } = getDistrict(districtId);
  return { district: name, city };
};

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
  ...placeOf(r.district_id),
});

function toDetail(r: PlotRow): PlotDetail {
  return {
    id: r.id === null ? null : Number(r.id),
    name: r.name,
    status: r.status,
    ...placeOf(r.district_id),
    station: r.station,
    geometry: r.geometry,
    buildable: r.buildable,
    site: {
      areaM2: r.area_m2,
      buildableM2: r.buildable_m2,
      metroM: r.metro_m,
      rules: getDistrict(r.district_id).rules,
    },
  };
}

/** The building that earns the most on a plot, as one block. */
function toBuilding(r: BuildableRow): Feature[] {
  const { rules } = getDistrict(r.district_id);
  const { best } = compare({ areaM2: r.area_m2, buildableM2: r.buildable_m2, metroM: r.metro_m, rules });
  if (!best || best.floors < 1) return [];
  return [{ id: Number(r.id), ...buildingFeature(r.buildable, r.buildable_m2, best.footprintM2, best) }];
}

const metres = (n: number) => `${n.toLocaleString("en-US")} m²`;

export const plotService = {
  list: cached(async (): Promise<PlotPoint[]> => (await plotRepository.listPoints()).map(toPoint)),

  buildings: cached(async () => collection((await plotRepository.listBuildable()).flatMap(toBuilding))),

  async get(id: number): Promise<PlotDetail> {
    const row = await plotRepository.findById(id);
    if (!row) throw AppError.notFound("We could not find that plot.");
    return toDetail(row);
  },

  /** Measures a polygon someone drew or uploaded. */
  async measure(shape: Polygon): Promise<PlotDetail> {
    const city = cityAt(shape.coordinates[0][0]);
    if (!city || shape.coordinates.flat().some((c) => cityAt(c) !== city))
      throw AppError.unusable("That shape is outside the cities we cover: Dubai, Riyadh and Jeddah.");
    const check = await plotRepository.checkShape(shape);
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
