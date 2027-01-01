import { describe, expect, it } from "vitest";
import { compare } from "../feasibility";
import { CITIES, CITY_IDS, cityAt } from "./cities";
import { DISTRICTS, districtsOf } from "./districts";

describe("cities", () => {
  it("finds the city a point is in", () => {
    expect(cityAt([55.27, 25.2])?.id).toBe("dubai");
    expect(cityAt([46.68, 24.7])?.id).toBe("riyadh");
    expect(cityAt([39.17, 21.54])?.id).toBe("jeddah");
    expect(cityAt([54.37, 24.45])).toBeNull();
  });
  it("has every district inside its own city", () => {
    for (const d of DISTRICTS) expect([d.name, cityAt(d.centre)?.id]).toEqual([d.name, d.city]);
  });
  it("names every district once, because filters use the name", () => {
    expect(new Set(DISTRICTS.map((d) => d.name)).size).toBe(DISTRICTS.length);
    expect(new Set(DISTRICTS.map((d) => d.id)).size).toBe(DISTRICTS.length);
  });
  it("values land in the money of its country", () => {
    for (const d of DISTRICTS) {
      const { all } = compare({ areaM2: 4000, buildableM2: 3200, metroM: null, rules: d.rules });
      for (const r of all) expect(r.currency).toBe(CITIES[d.city].currency);
    }
  });
  it("gives every city more than one best use", () => {
    for (const id of CITY_IDS) {
      const uses = districtsOf(id).map(
        (d) => compare({ areaM2: 4000, buildableM2: 3200, metroM: null, rules: d.rules }).best?.use,
      );
      expect(new Set(uses).size).toBeGreaterThanOrEqual(3);
    }
  });
});
