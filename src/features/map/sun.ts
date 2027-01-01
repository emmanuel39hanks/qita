const RAD = Math.PI / 180;
/** Days since the start of the year 2000, at noon. */
const days = (t: Date) => t.valueOf() / 86_400_000 + 2440587.5 - 2451545;

export type Sun = {
  /** Degrees clockwise from north. */ azimuth: number;
  /** Degrees above the horizon. */ altitude: number;
};

/** Where the sun is, to about a tenth of a degree. These are the standard low-precision formulas. */
export function sunAt(time: Date, lng: number, lat: number): Sun {
  const d = days(time);
  const m = RAD * (357.5291 + 0.98560028 * d);
  const l = m + RAD * (1.9148 * Math.sin(m) + 0.02 * Math.sin(2 * m) + 0.0003 * Math.sin(3 * m) + 102.9372) + Math.PI;
  const tilt = RAD * 23.4397;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(l));
  const ascension = Math.atan2(Math.sin(l) * Math.cos(tilt), Math.cos(l));
  const hour = RAD * (280.16 + 360.9856235 * d + lng) - ascension;
  const phi = RAD * lat;
  const altitude = Math.asin(
    Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hour),
  );
  const fromSouth = Math.atan2(Math.sin(hour), Math.cos(hour) * Math.sin(phi) - Math.tan(declination) * Math.cos(phi));
  return { azimuth: (fromSouth / RAD + 540) % 360, altitude: altitude / RAD };
}

export type Season = "june" | "december";
const DAY: Record<Season, [number, number]> = { june: [5, 21], december: [11, 21] };
/** An hour on the clock of a place that is `utc` hours ahead, on the longest or the shortest day. */
export const timeOn = (season: Season, hour: number, utc: number, year = 2027) =>
  new Date(Date.UTC(year, ...DAY[season], 0, Math.round((hour - utc) * 60)));

/** The first and the last quarter of an hour with the sun up. */
export function daylight(season: Season, { lng, lat, utc }: { lng: number; lat: number; utc: number }) {
  const up = (hour: number) => sunAt(timeOn(season, hour, utc), lng, lat).altitude > 0;
  let [from, to] = [12, 12];
  while (up(from - 0.25)) from -= 0.25;
  while (up(to + 0.25)) to += 0.25;
  return { from, to };
}
