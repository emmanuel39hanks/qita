import { describe, expect, it } from "vitest";
import { assess, ASSUMPTIONS, USES, type Site } from "../feasibility";
import { DISTRICTS } from "../planning/districts";
import { breakEven, cashFlow, irr, npv, returns, scenarios, sensitivity } from "./index";

const sites = DISTRICTS.flatMap((d) =>
  [800, 8000].map((areaM2): Site => ({ areaM2, buildableM2: areaM2 * 0.8, metroM: 500, rules: d.rules })),
);
const viable = sites.flatMap((s) => USES.map((u) => assess(u, s))).filter((r) => r.viable);

describe("rates", () => {
  it("finds a rate we can check by hand", () => {
    // 100 today returns 121 after eight quarters: 10% a year.
    expect(irr([-100, 0, 0, 0, 0, 0, 0, 0, 121])).toBeCloseTo(0.1, 6);
    expect(npv([-100, 0, 0, 0, 110], 0.1)).toBeCloseTo(0, 6);
  });
  it("gives none when money only goes out", () => expect(irr([-5, -5, -5])).toBeNull());
});

describe("cash flow", () => {
  it("adds up to the same totals as the appraisal", () => {
    for (const r of viable) {
      const { quarters, peakFunding } = cashFlow(r);
      const sum = (k: "land" | "design" | "build" | "income") => quarters.reduce((t, q) => t + q[k], 0);
      expect(sum("land") / -r.landValue).toBeCloseTo(1, 6);
      expect(sum("design") / -r.design).toBeCloseTo(1, 6);
      expect(sum("build") / -r.buildCost).toBeCloseTo(1, 6);
      // No loan here, so what is left is the margin plus the interest the appraisal allowed for.
      expect(quarters.at(-1)!.running / (r.developerMargin + r.interest)).toBeCloseTo(1, 6);
      expect(Math.min(...quarters.map((q) => q.running))).toBeGreaterThanOrEqual(-peakFunding * 1.000001);
    }
  });
  it("is worth nothing today at its own rate of return", () => {
    for (const r of viable) {
      const flow = cashFlow(r);
      expect(
        npv(
          flow.quarters.map((q) => q.net),
          flow.irr!,
        ) / r.value,
      ).toBeCloseTo(0, 6);
    }
  });
});

describe("returns and risk", () => {
  it("charges the loan on the land for the whole build", () => {
    for (const r of viable) {
      const { loan, lenderCushion } = returns(r);
      const owed = (1 - lenderCushion) * (r.value - r.selling);
      expect(owed).toBeGreaterThan(loan * (1 + ASSUMPTIONS.interest * r.buildYears * 0.5));
      expect(owed).toBeLessThan(loan * (1 + ASSUMPTIONS.interest * r.buildYears));
    }
  });
  it("profit equals the developer margin when the land is bought at its residual value", () => {
    for (const r of viable) expect(returns(r).profit / r.developerMargin).toBeCloseTo(1, 6);
  });
  it("the break-even change really leaves nothing for the land", () => {
    for (const s of sites)
      for (const u of USES) {
        const r = assess(u, s),
          b = breakEven(r)!;
        expect(assess(u, s, { price: 1 + b.price }).landValue / r.value).toBeCloseTo(0, 6);
        expect(assess(u, s, { cost: 1 + b.cost }).landValue / r.value).toBeCloseTo(0, 6);
      }
  });
  it("the middle of the grid and the base case are the appraisal itself", () => {
    const s = sites[0],
      r = assess("apartments", s, { price: 1.1 });
    expect(sensitivity("apartments", s, { price: 1.1 })[2][2].landValue).toBeCloseTo(r.landValue);
    expect(scenarios("apartments", s, { price: 1.1 })[1].result.landValue).toBeCloseTo(r.landValue);
  });
});
