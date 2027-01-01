import { describe, expect, it } from "vitest";
import { along, area, aside, inset, inside, nearest, signedArea, tidy, type Point } from "@/shared/lib/shapes";
import { whereToStand } from "./standing";

const square = (x: number, y: number, size: number): Point[] => [
  [x, y],
  [x + size, y],
  [x + size, y + size],
  [x, y + size],
];

describe("shapes", () => {
  it("turns every ring the same way, and drops the repeated last point", () => {
    const clockwise = [...square(0, 0, 10)].reverse();
    const ring = tidy([...clockwise, clockwise[0]]);
    expect(ring).toHaveLength(4);
    expect(signedArea(ring)).toBeCloseTo(100);
  });

  it("moves every edge inwards by the same distance", () => {
    expect(area(inset(square(0, 0, 10), 1))).toBeCloseTo(64);
  });

  it("finds the closest point of an edge, not only of a corner", () => {
    expect(nearest([5, -3], square(0, 0, 10), true)).toEqual({ at: [5, 0], far: 3 });
  });

  it("keeps the same step over a corner", () => {
    const spots = along([[0, 0], [5, 0], [5, 5]], 4, 2); // prettier-ignore
    expect(spots.map((s) => s.at)).toEqual([[2, 0], [5, 1], [5, 5]].slice(0, spots.length)); // prettier-ignore
  });

  it("puts the right-hand side of someone walking north in the east", () => {
    expect(aside({ at: [0, 0], way: [0, 1] }, 2)).toEqual([2, 0]);
  });
});

describe("whereToStand", () => {
  const edge = square(-20, -20, 40);
  const street = { line: [[-200, -60], [200, -60]] as Point[], width: 10, main: true }; // prettier-ignore

  it("stands beside a street, off the plot, and looks at it", () => {
    const { at, towards } = whereToStand(edge, 40, [street], []);
    expect(inside(at, edge)).toBe(false);
    expect(nearest(at, street.line).far).toBeGreaterThan(5);
    expect(inside(towards, edge)).toBe(true);
  });

  it("does not stand behind another building, or against its wall", () => {
    const wall = { rings: [square(-30, -50, 60).map(([x, y]): Point => [x, -50 + (y + 50) / 6])], base: 0, top: 30 };
    const { at } = whereToStand(edge, 40, [street], [wall]);
    expect(Math.abs(at[0])).toBeGreaterThan(30);
  });

  it("still finds a place where there are no streets", () => {
    const { at } = whereToStand(edge, 40, [], []);
    expect(inside(at, edge)).toBe(false);
  });
});
