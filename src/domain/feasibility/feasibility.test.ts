import { describe, expect, it } from "vitest";
import { DISTRICTS } from "../planning/districts";
import { assess, compare, USES, valuePerM2, type Site } from "./index";

const site: Site = {
  areaM2: 1000,
  buildableM2: 700,
  metroM: null,
  rules: {
    currency: "AED",
    costIndex: 1,
    far: 3,
    maxFloors: 10,
    coverage: 0.5,
    homePrice: 10000,
    officeRent: 1000,
    roomRate: 500,
    shopRent: 1000,
    allowed: ["apartments", "offices", "hotel", "retail"],
  },
};

describe("a worked example, checked by hand", () => {
  const r = assess("apartments", site);
  it("sizes the building", () => {
    // 1,000 m² x 3 = 3,000 m² allowed. Footprint 500 m², so 6 floors.
    expect([r.floorAreaM2, r.floors, r.footprintM2]).toEqual([3000, 6, 500]);
    expect(r.sellableM2).toBeCloseTo(2460);
  });
  it("works out the money", () => {
    expect(r.value).toBeCloseTo(24_600_000);
    expect(r.buildCost).toBeCloseTo(15_600_000);
    // soft 2,496,000 + finance 18,096,000 x 7% x 1.7 years x half + selling 1,230,000
    expect(r.otherCosts).toBeCloseTo(2_496_000 + 1_076_712 + 1_230_000);
    expect(r.developerMargin).toBeCloseTo(3_690_000);
    expect(r.landValue).toBeCloseTo(507_288);
  });
});

describe("rules that must always hold, on every sample district", () => {
  const sites = DISTRICTS.flatMap((d) =>
    [600, 4000, 50000].flatMap((areaM2) =>
      [300, 5000, null].map((metroM): Site => ({ areaM2, buildableM2: areaM2 * 0.8, metroM, rules: d.rules })),
    ),
  );
  it("never builds more than allowed", () => {
    for (const s of sites)
      for (const u of USES) {
        const r = assess(u, s);
        expect(r.floorAreaM2).toBeLessThanOrEqual(s.areaM2 * s.rules.far + 1e-6);
        expect(r.floors).toBeLessThanOrEqual(s.rules.maxFloors);
        expect(r.footprintM2).toBeLessThanOrEqual(Math.min(s.buildableM2, s.areaM2 * s.rules.coverage) + 1e-6);
      }
  });
  it("every dirham of value is accounted for", () => {
    for (const s of sites)
      for (const u of USES) {
        const r = assess(u, s);
        expect(r.buildCost + r.otherCosts + r.developerMargin + r.landValue).toBeCloseTo(r.value, 2);
      }
  });
  it("higher prices raise land value and higher costs lower it", () => {
    for (const s of sites)
      for (const u of USES) {
        const now = assess(u, s).landValue;
        expect(assess(u, s, { price: 1.1 }).landValue).toBeGreaterThan(now);
        expect(assess(u, s, { cost: 1.1 }).landValue).toBeLessThan(now);
      }
  });
  it("the best use is allowed and beats every other allowed use", () => {
    for (const s of sites) {
      const { best, all } = compare(s);
      if (!best) continue;
      expect(s.rules.allowed).toContain(best.use);
      for (const r of all) if (r.allowed) expect(best.landValue).toBeGreaterThanOrEqual(r.landValue);
    }
  });
});

describe("edges", () => {
  it("does not recommend a use that is not allowed, even if it pays most", () => {
    const s = { ...site, rules: { ...site.rules, roomRate: 9000, allowed: ["apartments" as const] } };
    expect(assess("hotel", s).landValue).toBeGreaterThan(assess("apartments", s).landValue);
    expect(compare(s).best?.use).toBe("apartments");
  });
  it("handles a plot with nothing left after the setback", () => {
    const { best, all } = compare({ ...site, buildableM2: 0 });
    expect(best).toBeNull();
    for (const r of all) expect([r.floors, r.landValue]).toEqual([0, 0]);
  });
  it("counts the metro up to 800 m and not beyond", () => {
    expect(valuePerM2("apartments", site.rules, 800)).toBeCloseTo(10600);
    expect(valuePerM2("apartments", site.rules, 801)).toBe(10000);
  });
  it("a floor slider cannot go past the district limit", () => {
    const tall = { ...site, rules: { ...site.rules, far: 20 } };
    expect(assess("apartments", tall, { maxFloors: 99 }).floors).toBe(10);
    expect(assess("apartments", tall, { maxFloors: 4 }).floors).toBe(4);
  });
});
