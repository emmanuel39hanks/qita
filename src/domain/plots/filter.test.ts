import { describe, expect, it } from "vitest";
import { isEmptyFilter, matchesFilter, type PlotPoint } from "./index";

const plot: PlotPoint = {
  id: 1,
  name: null,
  lng: 55,
  lat: 25,
  use: "hotel",
  landValue: 10e6,
  valueM2: 5000,
  areaM2: 2000,
  metroM: 800,
  district: "Palm Jumeirah",
  city: "dubai",
};

describe("matchesFilter", () => {
  it("keeps to one city, which is not a filter to clear", () => {
    expect(matchesFilter(plot, { city: "dubai" })).toBe(true);
    expect(matchesFilter(plot, { city: "riyadh" })).toBe(false);
    expect(isEmptyFilter({ city: "riyadh" })).toBe(true);
  });
  it("matches everything when empty", () => {
    expect(matchesFilter(plot, {})).toBe(true);
    expect(isEmptyFilter({ uses: [], district: null })).toBe(true);
  });
  it("includes the exact limit", () =>
    expect(matchesFilter(plot, { minAreaM2: 2000, maxAreaM2: 2000, maxMetroM: 800 })).toBe(true));
  it("leaves out plots past a limit", () => {
    expect(matchesFilter(plot, { maxMetroM: 799 })).toBe(false);
    expect(matchesFilter(plot, { uses: ["offices"] })).toBe(false);
    expect(matchesFilter(plot, { district: "Deira and Bur Dubai" })).toBe(false);
  });
  it("leaves out plots with no value when a value limit is set", () => {
    const none = { ...plot, landValue: null, use: null, metroM: null };
    expect([
      matchesFilter(none, { minLandValue: 0 }),
      matchesFilter(none, { maxLandValue: 1e9 }),
      matchesFilter(none, { maxMetroM: 5000 }),
    ]).toEqual([false, false, false]);
  });
});
