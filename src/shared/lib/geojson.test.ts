import { expect, it } from "vitest";
import { firstPolygon } from "./geojson";

const square = {
  type: "Polygon",
  coordinates: [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
    ],
  ],
};
it("finds a polygon at any depth", () => {
  expect(firstPolygon(square)).toEqual(square);
  expect(
    firstPolygon({
      type: "FeatureCollection",
      features: [
        { type: "Feature", geometry: { type: "Point", coordinates: [0, 0] } },
        { type: "Feature", geometry: square },
      ],
    }),
  ).toEqual(square);
  expect(firstPolygon({ type: "MultiPolygon", coordinates: [square.coordinates] })).toEqual(square);
});
it.each([null, 5, "x", {}, { type: "Point" }, { type: "Feature", geometry: null }])("returns null for %j", (v) =>
  expect(firstPolygon(v)).toBeNull(),
);
