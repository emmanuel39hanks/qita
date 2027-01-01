import type { Position } from "geojson";
import type { Sun } from "./sun";

type Ring = Position[];
const M_PER_DEGREE = 110_950;
/** Below this the shadows run for kilometres and say nothing useful. */
export const LOWEST_SUN = 4;
const LONGEST_M = 900;

/** How far the top of a building's shadow lands from its walls, in degrees. */
function reach(heightM: number, sun: Sun, lat: number): [number, number] {
  const length = Math.min(LONGEST_M, heightM / Math.tan((sun.altitude * Math.PI) / 180));
  const away = ((sun.azimuth + 180) * Math.PI) / 180;
  return [
    (Math.sin(away) * length) / (M_PER_DEGREE * Math.cos((lat * Math.PI) / 180)),
    (Math.cos(away) * length) / M_PER_DEGREE,
  ];
}

/**
 * The ground a building shades: its roof, moved away from the sun, and one strip per wall joining the two.
 * The parts overlap. That is fine, because the layer that draws them has one opacity for everything.
 */
export function shadowOf(rings: Ring[], heightM: number, sun: Sun): Ring[][] {
  const [dx, dy] = reach(heightM, sun, rings[0][0][1]);
  const parts: Ring[][] = [[rings[0].map(([x, y]) => [x + dx, y + dy])]];
  for (let i = 1; i < rings[0].length; i++) {
    const [a, b] = [rings[0][i - 1], rings[0][i]];
    parts.push([[a, b, [b[0] + dx, b[1] + dy], [a[0] + dx, a[1] + dy], a]]);
  }
  return parts;
}
