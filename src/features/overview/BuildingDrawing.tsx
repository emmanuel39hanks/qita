import type { Feature, Position } from "geojson";
import { useMemo } from "react";
import type { Use } from "@/domain/feasibility";
import { FLOOR_M } from "@/shared/lib/building-shape";
import { USE_COLOR } from "@/shared/lib/format";

const GAP_M = 0.9;
const M_PER_DEGREE = 110_950;
const [COS, SIN] = [Math.cos(Math.PI / 6), 0.5];
type Point = [number, number];

const ringOf = (f: Feature): Position[] =>
  f.geometry.type === "Polygon"
    ? f.geometry.coordinates[0]
    : f.geometry.type === "MultiPolygon"
      ? f.geometry.coordinates[0][0]
      : [];

type Wall = { back: string; slabs: string; lit: boolean; depth: number };

/** The walls that face us, furthest first, then the roof. Each wall is one dark sheet with a slab for every floor. */
function draw(f: Feature) {
  const ring = ringOf(f);
  const floors = Number(f.properties?.floors ?? 1);
  const height = floors * FLOOR_M;
  const [lng, lat] = ring[0];
  const narrow = Math.cos((lat * Math.PI) / 180);
  const ground = ring.map(([x, y]): Point => {
    const [e, s] = [(x - lng) * narrow * M_PER_DEGREE, (lat - y) * M_PER_DEGREE];
    return [(e - s) * COS, (e + s) * SIN];
  });
  const turn = ground.reduce((t, [x, y], i) => t + (i ? ground[i - 1][0] * y - x * ground[i - 1][1] : 0), 0);
  const path = (ps: Point[]) => `M${ps.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
  const walls: Wall[] = [];
  for (let i = 1; i < ground.length; i++) {
    const [a, b] = turn > 0 ? [ground[i - 1], ground[i]] : [ground[i], ground[i - 1]];
    if (b[0] >= a[0]) continue;
    const band = (low: number, high: number) =>
      path([
        [a[0], a[1] - low],
        [b[0], b[1] - low],
        [b[0], b[1] - high],
        [a[0], a[1] - high],
      ]);
    const slabs = Array.from({ length: floors }, (_, n) => band(n * FLOOR_M + GAP_M, (n + 1) * FLOOR_M)).join("");
    walls.push({ back: band(0, height), slabs, lit: b[1] >= a[1], depth: a[1] + b[1] });
  }
  walls.sort((a, b) => a.depth - b.depth);
  const [xs, ys] = [ground.map((p) => p[0]), ground.map((p) => p[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys) - height];
  return {
    walls,
    roof: path(ground.map(([gx, gy]) => [gx, gy - height])),
    box: [x, y, Math.max(...xs) - x, Math.max(...ys) - y],
  };
}

/** The building that fits the plot, drawn from its real footprint and number of floors. */
export function BuildingDrawing({ building, className = "" }: { building: Feature | undefined; className?: string }) {
  const drawing = useMemo(() => (building && ringOf(building).length > 3 ? draw(building) : null), [building]);
  if (!drawing) return <div className={className} />;
  const color = USE_COLOR[building!.properties?.use as Use];
  const tone = (part: string, mix: string) => `color-mix(in oklab, ${color} ${part}, ${mix})`;
  return (
    <svg aria-hidden viewBox={drawing.box.join(" ")} className={className} preserveAspectRatio="xMidYMax meet">
      {drawing.walls.map((w, i) => (
        <g key={i}>
          <path d={w.back} fill={tone("48%", "black")} />
          <path d={w.slabs} fill={w.lit ? color : tone("74%", "black")} />
        </g>
      ))}
      <path d={drawing.roof} fill={tone("45%", "white")} />
    </svg>
  );
}
