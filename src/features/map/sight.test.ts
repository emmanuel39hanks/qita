import { describe, expect, it } from "vitest";
import { clearsAt, crossings } from "./sight";

const M = 1 / 110_950;
const EYE = [0, 0];
const TARGET = [0, 1000 * M];
/** A block that starts and ends the given metres north of the eye. */
const block = (from: number, to: number, top: number) => ({
  top,
  rings: [
    [
      [-20 * M, from * M],
      [20 * M, from * M],
      [20 * M, to * M],
      [-20 * M, to * M],
      [-20 * M, from * M],
    ],
  ],
});

describe("crossings", () => {
  it("finds both walls of a box ahead and none behind", () => {
    const box: [number, number][] = [
      [-1, 5],
      [1, 5],
      [1, 9],
      [-1, 9],
      [-1, 5],
    ];
    expect(crossings(box, [0, 1]).sort()).toEqual([5, 9]);
    expect(crossings(box, [0, -1])).toEqual([]);
  });
});

describe("clearsAt", () => {
  it("is clear from the ground when nothing is in the way", () => {
    expect(clearsAt(EYE, TARGET, 800, [])).toBe(0);
  });
  it("is clear from the ground when the landmark shows above a low building", () => {
    expect(clearsAt(EYE, TARGET, 800, [block(450, 500, 100)])).toBe(0);
  });
  it("needs the height where the line from the landmark passes over the building", () => {
    // Halfway, with a 450 m building in front of an 800 m tower: 800 - 350 * 2 = 100.
    expect(clearsAt(EYE, TARGET, 800, [block(450, 500, 450)])).toBeCloseTo(100, 0);
  });
  it("is never clear behind something taller", () => {
    expect(clearsAt(EYE, TARGET, 800, [block(450, 500, 900)])).toBe(Infinity);
  });
  it("ignores buildings at the landmark itself and off to the side", () => {
    expect(clearsAt(EYE, TARGET, 800, [block(900, 950, 900)])).toBe(0);
    expect(clearsAt(EYE, [1000 * M, 0], 800, [block(450, 500, 900)])).toBe(0);
  });
});
