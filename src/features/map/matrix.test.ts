import { expect, it } from "vitest";
import { eyeOf, place } from "./matrix";

/** A camera that looks down from a height, in the units of the map. */
const from = ([x, y, z]: number[]) => [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, -1, -x, y, z, z];

it("finds the camera in metres around a point of the map", () => {
  const metre = 0.001;
  const [east, north, up] = eyeOf(place(from([0.53, 0.4, 0.2]), [0.5, 0.45], metre));
  expect(east).toBeCloseTo(30);
  expect(north).toBeCloseTo(50);
  expect(up).toBeCloseTo(200);
});
