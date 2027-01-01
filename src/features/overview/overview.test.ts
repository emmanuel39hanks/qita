import { describe, expect, it } from "vitest";
import type { PlotPoint } from "@/domain/plots";
import { groupPlots } from "./group-plots";
import { valueByMetro } from "./value-by-metro";

const plot = (metroM: number | null, valueM2: number): PlotPoint => ({
  id: 1,
  name: null,
  lng: 0,
  lat: 0,
  use: "hotel",
  landValue: 1,
  valueM2,
  areaM2: 1,
  metroM,
  district: "x",
});

describe("overview charts", () => {
  it("splits the middle value at walking distance", () => {
    const r = valueByMetro([plot(100, 10), plot(800, 30), plot(801, 5), plot(null, 999)]);
    expect([r.near, r.far, r.bars.length]).toEqual([20, 5, 3]);
  });
  it("copes with no plots", () => {
    expect(valueByMetro([])).toEqual({ bars: [], top: 1, near: 0, far: 0 });
    expect(groupPlots([]).groups.every((g) => g.count === 0 && g.bars.length === 0)).toBe(true);
  });
});
