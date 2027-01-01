-- Shapes are stored in WGS84 (EPSG:4326). Anything measured in metres uses
-- UTM zone 40N (EPSG:32640), which covers Dubai.
create extension if not exists postgis;
create extension if not exists vector;

create table if not exists districts (
  id text primary key,
  name text not null,
  centre geometry(Point, 4326) not null
);

create table if not exists stations (
  id bigint primary key,
  name text not null,
  geom geometry(Point, 4326) not null
);
create index if not exists stations_geom on stations using gist (geom);

create table if not exists plots (
  id bigint primary key,            -- OpenStreetMap way id
  name text,
  status text not null check (status in ('construction', 'brownfield', 'greenfield')),
  geom geometry(Polygon, 4326) not null,
  buildable geometry(Geometry, 4326) not null,
  area_m2 double precision not null,
  buildable_m2 double precision not null,
  district_id text not null references districts (id),
  station_id bigint references stations (id),
  metro_m double precision,
  best_use text,
  land_value double precision,
  land_value_m2 double precision
);
create index if not exists plots_geom on plots using gist (geom);

create table if not exists notes (
  id text primary key,
  title text not null,
  body text not null,
  embedding vector(768)
);

-- One place that turns any drawn or stored polygon into the facts the
-- calculator needs: area, what is left after the setback, metro, district.
drop function if exists site_facts(geometry, double precision);
create function site_facts(shape geometry, setback_m double precision)
returns table (
  area_m2 double precision, buildable geometry, buildable_m2 double precision,
  district_id text, station_id bigint, metro_m double precision
) language sql stable as $$
  with s as (select st_transform(shape, 32640) as g),
  inset as (
    -- A setback can split a narrow plot in two. Keep the largest piece.
    select d.geom as g from s, lateral st_dump(st_buffer(s.g, -setback_m, 'join=mitre')) d
    order by st_area(d.geom) desc limit 1
  )
  select st_area(s.g),
         st_transform(inset.g, 4326),
         coalesce(st_area(inset.g), 0),
         (select d.id from districts d order by d.centre <-> st_centroid(shape) limit 1),
         near.id, near.m
  from s
  left join inset on true
  left join lateral (
    -- The index finds the closest few in degrees; metres decide between them.
    select c.id, st_distance(st_transform(c.geom, 32640), s.g) as m
    from (select * from stations order by geom <-> shape limit 5) c
    order by m limit 1
  ) near on true
$$;
