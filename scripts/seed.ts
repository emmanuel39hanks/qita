/** Loads districts, metro stations and plots, then stores the best use of each plot. Safe to run again. */
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { DISTRICTS, getDistrict } from "../src/domain/planning/districts";
import { ASSUMPTIONS, compare } from "../src/domain/feasibility";

type Osm = {
  id: number;
  lat: number;
  lon: number;
  tags: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
};
const readOne = (f: string): Osm[] =>
  JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8")).elements;
const read = (...files: string[]) => files.flatMap(readOne);
const english = (t: Record<string, string>) => t["name:en"] ?? (/^[\x20-\x7e]+$/.test(t.name ?? "") ? t.name : null);

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = await pool.connect();
  await db.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  await db.query("begin");
  await db.query("truncate plots, stations, districts cascade");

  // Each table is sent as one JSON value, so loading a far away database takes a few trips, not thousands.
  await db.query(
    `insert into districts select id, name, st_setsrid(st_point(lng, lat), 4326)
     from jsonb_to_recordset($1) as d(id text, name text, lng float8, lat float8)`,
    [JSON.stringify(DISTRICTS.map((d) => ({ id: d.id, name: d.name, lng: d.centre[0], lat: d.centre[1] })))],
  );
  await db.query(
    `insert into stations select id, name, st_setsrid(st_point(lng, lat), 4326) from jsonb_to_recordset($1) as s(id bigint, name text, lng float8, lat float8)`,
    [
      JSON.stringify(
        read("metro.json", "metro-riyadh.json").map((s) => ({
          id: s.id,
          name: english(s.tags) ?? "Metro station",
          lng: s.lon,
          lat: s.lat,
        })),
      ),
    ],
  );

  const land = read("land.json", "land-riyadh.json", "land-jeddah.json").map((w) => ({
    id: w.id,
    name: english(w.tags),
    status: w.tags.landuse,
    ring: (w.geometry ?? []).map((p) => [p.lon, p.lat]),
  }));
  const closed = land.filter(({ ring }) => ring.length > 3 && String(ring[0]) === String(ring.at(-1)));
  await db.query(
    `with g as materialized (
       select * from (
         select id, name, status, st_setsrid(st_geomfromgeojson(jsonb_build_object('type', 'Polygon', 'coordinates', jsonb_build_array(ring))), 4326) as geom
         from jsonb_to_recordset($1) as w(id bigint, name text, status text, ring jsonb)) x
       where st_isvalid(geom))
     insert into plots (id, name, status, geom, buildable, area_m2, buildable_m2, district_id, station_id, metro_m)
     select g.id, g.name, g.status, g.geom, f.buildable, f.area_m2, f.buildable_m2, f.district_id, f.station_id, f.metro_m
     from g, lateral site_facts(g.geom, $2) f
     where f.area_m2 between 500 and 60000 and f.buildable_m2 > 100`,
    [JSON.stringify(closed), ASSUMPTIONS.setbackM],
  );

  const { rows } = await db.query("select id, area_m2, buildable_m2, metro_m, district_id from plots");
  const values = rows.map((p) => {
    const { best } = compare({
      areaM2: p.area_m2,
      buildableM2: p.buildable_m2,
      metroM: p.metro_m,
      rules: getDistrict(p.district_id).rules,
    });
    return { id: p.id, use: best?.use ?? null, value: best?.landValue ?? null, m2: best?.landValuePerM2 ?? null };
  });
  await db.query(
    `update plots p set best_use = v.use, land_value = v.value, land_value_m2 = v.m2
     from jsonb_to_recordset($1) as v(id bigint, use text, value float8, m2 float8) where v.id = p.id`,
    [JSON.stringify(values)],
  );
  await db.query("commit");
  console.log(`${rows.length} plots loaded, ${land.length - rows.length} shapes skipped`);
  console.table(
    (
      await db.query(
        "select district_id, best_use, count(*)::int, round(avg(land_value_m2)) as value_m2, round(max(land_value)/1e6) as max_m from plots group by 1, 2 order by 1, 3 desc",
      )
    ).rows,
  );
  db.release();
  await pool.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
