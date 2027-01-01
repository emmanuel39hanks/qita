import "server-only";
import type { Geometry, Polygon } from "geojson";
import { ASSUMPTIONS } from "@/domain/feasibility";
import type { PlotStatus, Station } from "@/domain/plots";
import { query } from "../db/client";

/** All plot SQL lives here. Nothing above this file knows the table layout. */
export type PlotRow = {
  id: string | null;
  name: string | null;
  status: PlotStatus;
  geometry: Polygon;
  buildable: Geometry | null;
  area_m2: number;
  buildable_m2: number;
  metro_m: number | null;
  district_id: string;
  station: string | null;
};
export type PlotPointRow = {
  id: string;
  name: string | null;
  lng: number;
  lat: number;
  best_use: string | null;
  land_value: number | null;
  land_value_m2: number | null;
  area_m2: number;
  metro_m: number | null;
  district_id: string;
};
export type BuildableRow = Pick<PlotRow, "id" | "area_m2" | "buildable_m2" | "metro_m" | "district_id"> & {
  buildable: Geometry;
};
type ShapeCheck = { valid: boolean; area_m2: number };

const SHAPE = "select st_setsrid(st_geomfromgeojson($1), 4326) as geom";

export const plotRepository = {
  async findById(id: number): Promise<PlotRow | null> {
    const [row] = await query<PlotRow>(
      `select p.id, p.name, p.status, st_asgeojson(p.geom)::json as geometry, st_asgeojson(p.buildable)::json as buildable,
              p.area_m2, p.buildable_m2, p.metro_m, p.district_id, s.name as station
       from plots p left join stations s on s.id = p.station_id where p.id = $1`,
      [id],
    );
    return row ?? null;
  },

  listPoints: () =>
    query<PlotPointRow>(
      `select id, name, st_x(c) as lng, st_y(c) as lat, best_use, land_value, land_value_m2, area_m2, metro_m, district_id
       from plots, lateral st_pointonsurface(geom) c order by land_value desc nulls last`,
    ),

  listBuildable: () =>
    query<BuildableRow>(
      `select id, area_m2, buildable_m2, metro_m, district_id, st_asgeojson(buildable, 6)::json as buildable
       from plots where best_use is not null and buildable_m2 > 0`,
    ),

  async checkShape(shape: Polygon): Promise<ShapeCheck> {
    const [row] = await query<ShapeCheck>(
      `with g as (${SHAPE})
       select st_isvalid(geom) as valid,
              case when st_isvalid(geom) then st_area(st_transform(geom, utm_zone(geom))) else 0 end as area_m2 from g`,
      [JSON.stringify(shape)],
    );
    return row;
  },

  /** Measures a shape that is not stored, with the same function that measured the stored plots. */
  async measureShape(shape: Polygon): Promise<PlotRow> {
    const [row] = await query<PlotRow>(
      `with g as (${SHAPE})
       select null as id, null as name, 'drawn' as status, st_asgeojson(g.geom)::json as geometry,
              st_asgeojson(f.buildable)::json as buildable, f.area_m2, f.buildable_m2, f.metro_m, f.district_id, s.name as station
       from g, lateral site_facts(g.geom, $2) f left join stations s on s.id = f.station_id`,
      [JSON.stringify(shape), ASSUMPTIONS.setbackM],
    );
    return row;
  },

  /** Plot shapes as a Mapbox Vector Tile. */
  async tile(z: number, x: number, y: number): Promise<Buffer> {
    const [row] = await query<{ tile: Buffer }>(
      `with b as (select st_tileenvelope($1, $2, $3) as env),
       f as (
         select p.id, p.best_use as use, round(p.land_value_m2)::int as value, round(p.metro_m)::int as metro, st_asmvtgeom(st_transform(p.geom, 3857), b.env, 4096, 64, true) as geom
         from plots p, b where p.geom && st_transform(b.env, 4326)
       )
       select st_asmvt(f, 'plots', 4096, 'geom', 'id') as tile from f where geom is not null`,
      [z, x, y],
    );
    return row.tile;
  },

  listStations: () => query<Station>("select name, st_x(geom) as lng, st_y(geom) as lat from stations order by name"),
};
