import { describe, expect, it } from "vitest";
import { USES } from "@/domain/feasibility";
import { FLOOR_M } from "@/shared/lib/building-shape";
import type { Point } from "@/shared/lib/shapes";
import { KIND, NUMBERS, Solids, TAGS, type Plan } from "./solid";

const square = (size: number): Point[] => [
  [0, 0],
  [size, 0],
  [size, size],
  [0, size],
  [0, 0],
];
const plan = (id: number, size: number, more: Partial<Plan> = {}): Plan => ({
  id,
  use: "offices",
  floors: 10,
  rings: [square(size)],
  ...more,
});
const all = () => true;

/** Every corner that the triangles use, with its place, direction and kind. */
function drawn(solids: Solids, wanted = all as (id: number) => boolean) {
  const { numbers, tags } = solids.corners();
  const { list } = solids.triangles(wanted);
  return [...list].map((i) => ({
    at: [...numbers.slice(i * NUMBERS, i * NUMBERS + 3)],
    out: [...tags.slice(i * TAGS, i * TAGS + 3)].map((n) => n / 127),
    kind: tags[i * TAGS + 3],
  }));
}

describe("a simulated building", () => {
  it("is as tall as its floors, with a low wall around the roof", () => {
    const corners = drawn(new Solids([plan(1, 40)], USES));
    const highest = (kind: number) => Math.max(...corners.filter((c) => c.kind === kind).map((c) => c.at[2]));
    expect(highest(KIND.roof)).toBeCloseTo(10 * FLOOR_M);
    expect(highest(KIND.wall)).toBeGreaterThan(10 * FLOOR_M);
    expect(highest(KIND.wall)).toBeLessThan(11 * FLOOR_M);
  });

  it("has walls that face away from it, whichever way its outline was drawn", () => {
    for (const ring of [square(40), square(40).reverse()]) {
      const walls = drawn(new Solids([plan(1, 40, { rings: [ring] })], USES)).filter((c) => c.kind === KIND.wall);
      for (const { at, out } of walls) expect((at[0] - 20) * out[0] + (at[1] - 20) * out[1]).toBeGreaterThan(0);
    }
  });

  it("keeps its courtyard open", () => {
    const yard: Point[] = [
      [15, 15],
      [25, 15],
      [25, 25],
      [15, 25],
      [15, 15],
    ];
    const roof = drawn(new Solids([plan(1, 40, { rings: [square(40), yard] })], USES)).filter((c) => c.kind === 1);
    for (let i = 0; i < roof.length; i += 3) {
      const [x, y] = [0, 1].map((n) => (roof[i].at[n] + roof[i + 1].at[n] + roof[i + 2].at[n]) / 3);
      expect(x > 15 && x < 25 && y > 15 && y < 25).toBe(false);
    }
  });

  it("can be left out without touching the others", () => {
    const solids = new Solids([plan(1, 40), plan(2, 30)], USES);
    const one = drawn(solids, (id) => id === 1).length;
    const two = drawn(solids, (id) => id === 2).length;
    expect(one).toBeGreaterThan(0);
    expect(one + two).toBe(drawn(solids).length);
  });

  it("is not drawn when nothing can be built", () => {
    expect(drawn(new Solids([plan(1, 40, { floors: 0 })], USES))).toHaveLength(0);
  });
});
