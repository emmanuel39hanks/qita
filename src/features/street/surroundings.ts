import { VectorTile, type VectorTileFeature } from "@mapbox/vector-tile";
import type { Position } from "geojson";
import { PbfReader } from "pbf";
import { flatten } from "@/features/map/sight";
import { area, middle, type Point } from "@/shared/lib/shapes";

const TILE_LIST = "https://tiles.openfreemap.org/planet";
/** The closest zoom with its own tiles. They hold every building and street. */
const ZOOM = 14;
const REACH_M = 900;
/** Metres from kerb to kerb, by kind of street. */
const WIDTH: Record<string, number> = {
  motorway: 15,
  trunk: 14,
  primary: 13,
  secondary: 11,
  tertiary: 9,
  minor: 7,
  service: 4.5,
};

export type Block = { rings: Point[][]; base: number; top: number };
export type Road = { line: Point[]; width: number; main: boolean };
export type Surroundings = { blocks: Block[]; roads: Road[]; water: Point[][]; green: Point[][] };

/** Everything real around a point, in metres east and north of it. */
export async function surroundingsOf(from: Position, signal: AbortSignal): Promise<Surroundings> {
  const list: { tiles: string[] } = await (await fetch(TILE_LIST, { signal })).json();
  const flat = flatten(from);
  const found: Surroundings = { blocks: [], roads: [], water: [], green: [] };
  const read = async ([x, y]: Point) => {
    const url = list.tiles[0].replace("{z}", `${ZOOM}`).replace("{x}", `${x}`).replace("{y}", `${y}`);
    const answer = await fetch(url, { signal });
    if (!answer.ok) return;
    const { layers } = new VectorTile(new PbfReader(new Uint8Array(await answer.arrayBuffer())));
    const each = (name: string, take: (f: VectorTileFeature, shapes: Point[][][]) => void) => {
      const layer = layers[name];
      for (let i = 0; layer && i < layer.length; i++) {
        const f = layer.feature(i);
        const { type, coordinates } = f.toGeoJSON(x, y, ZOOM).geometry as { type: string; coordinates: never };
        const parts = (type.startsWith("Multi") ? coordinates : [coordinates]) as never[];
        take(
          f,
          type.endsWith("Polygon")
            ? parts.map((p: Position[][]) => p.map((r) => r.map(flat)))
            : [parts.map((l: Position[]) => l.map(flat))],
        );
      }
    };
    const near = (line: Point[]) => line.some(([e, n]) => Math.hypot(e, n) < REACH_M);
    each("building", ({ properties: p }, shapes) => {
      if (p.hide_3d) return;
      for (const rings of shapes)
        if (near(rings[0]))
          found.blocks.push({ rings, base: Number(p.render_min_height ?? 0), top: Number(p.render_height ?? 6) });
    });
    each("transportation", ({ properties: p, type }, [lines]) => {
      const width = WIDTH[String(p.class)];
      if (!width || type !== 2 || p.brunnel === "tunnel") return;
      const lanes = p.ramp ? 6 : width;
      for (const line of lines) if (near(line)) found.roads.push({ line, width: lanes, main: lanes >= 9 });
    });
    each("water", (_, shapes) => found.water.push(...shapes.map((s) => s[0])));
    each("landcover", ({ properties: p }, shapes) => {
      if (p.class === "grass" || p.class === "wood") found.green.push(...shapes.map((s) => s[0]).filter(near));
    });
  };
  await Promise.all(tilesAround(from).map(read));
  return found;
}

/** The tiles that touch a circle around a point. */
function tilesAround([lng, lat]: Position): Point[] {
  const count = 2 ** ZOOM;
  const turn = Math.sin((lat * Math.PI) / 180);
  const x = ((lng + 180) / 360) * count;
  const y = (0.5 - Math.log((1 + turn) / (1 - turn)) / (4 * Math.PI)) * count;
  const reach = (REACH_M / (40_075_016 * Math.cos((lat * Math.PI) / 180))) * count;
  const tiles: Point[] = [];
  for (let i = Math.floor(x - reach); i <= x + reach; i++)
    for (let j = Math.floor(y - reach); j <= y + reach; j++) tiles.push([i, j]);
  return tiles;
}

/** Old buildings that the new one would replace. */
export const without = (blocks: Block[], inside: (p: Point) => boolean) =>
  blocks.filter(({ rings }) => area(rings[0]) < 1 || !inside(middle(rings[0])));
