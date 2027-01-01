import { describe, expect, it } from "vitest";
import { shadowOf } from "./shadows";
import { daylight, sunAt, timeOn } from "./sun";

const at = (season: "june" | "december", hour: number) => sunAt(timeOn(season, hour, 4), 55.27, 25.2);

describe("sunAt", () => {
  it("puts the June sun almost overhead at midday in Dubai", () => {
    expect(at("june", 12.35).altitude).toBeGreaterThan(87);
  });
  it("keeps the December sun low and in the south at midday", () => {
    const sun = at("december", 12.3);
    expect(sun.altitude).toBeCloseTo(41.4, 0);
    expect(Math.abs(sun.azimuth - 180)).toBeLessThan(3);
  });
  it("rises in the east and sets in the west", () => {
    expect(at("june", 7).azimuth).toBeLessThan(90);
    expect(at("june", 18).azimuth).toBeGreaterThan(270);
    expect(at("december", 22).altitude).toBeLessThan(0);
  });
});

describe("daylight", () => {
  it("knows the clock of each country", () => {
    expect(daylight("june", { lng: 55.27, lat: 25.2, utc: 4 })).toEqual({ from: 5.75, to: 19 });
    expect(daylight("december", { lng: 55.27, lat: 25.2, utc: 4 })).toEqual({ from: 7.25, to: 17.25 });
    expect(daylight("june", { lng: 46.7, lat: 24.7, utc: 3 }).from).toBe(5.25);
  });
});

describe("shadowOf", () => {
  const ring: [number, number][] = [
    [55.27, 25.2],
    [55.2701, 25.2],
    [55.2701, 25.2001],
    [55.27, 25.2001],
    [55.27, 25.2],
  ];
  it("falls away from the sun, as long as the building is tall when the sun is at 45 degrees", () => {
    const parts = shadowOf([ring], 50, { azimuth: 180, altitude: 45 });
    const north = Math.max(...parts.flat(2).map((c) => c[1]));
    expect((north - 25.2001) * 110_950).toBeCloseTo(50, 0);
  });
});
