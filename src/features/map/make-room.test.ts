import { describe, expect, it } from "vitest";
import { isOn, makeRoom, siteOf, type Standing } from "./make-room";

/** A square with its lower left corner at x, y. */
const square = (x: number, y: number, size = 1) => [
  [x, y],
  [x + size, y],
  [x + size, y + size],
  [x, y + size],
  [x, y],
];
const building = (id: number, ...at: [number, number][]): Standing => ({
  id,
  top: 10,
  base: 0,
  parts: at.map(([x, y]) => [square(x, y)]),
});

describe("isOn", () => {
  const site = siteOf(square(0, 0, 4));
  it("finds a small building on a big site, and a big one around a small site", () => {
    expect(isOn(square(1, 1), [site])).toBe(true);
    expect(isOn(square(-5, -5, 20), [site])).toBe(true);
  });
  it("leaves the neighbours alone", () => {
    expect(isOn(square(6, 1), [site])).toBe(false);
  });
});

describe("makeRoom", () => {
  const sites = [siteOf(square(0, 0, 4))];
  it("hides a shape with a building in the way, and draws its other buildings again", () => {
    const { hide, redraw } = makeRoom([building(1, [1, 1], [9, 9]), building(2, [20, 20])], sites);
    expect(hide).toEqual([1]);
    expect(redraw.map((f) => f.geometry)).toEqual([{ type: "Polygon", coordinates: [square(9, 9)] }]);
    expect(redraw[0].properties).toEqual({ render_height: 10, render_min_height: 0 });
  });
  it("draws the rest of a shape that continues on the next tile", () => {
    const { redraw } = makeRoom([building(1, [1, 1]), building(1, [30, 30])], sites);
    expect(redraw).toHaveLength(1);
  });
  it("changes nothing when nothing is simulated", () => {
    expect(makeRoom([building(1, [1, 1])], [])).toEqual({ hide: [], redraw: [] });
  });
});
