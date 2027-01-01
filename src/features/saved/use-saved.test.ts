import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW } from "@/features/map/view-options";
import { readSaved, withItem, withPicture } from "./use-saved";

const spot = { lng: 55.2, lat: 25.1, zoom: 12, bearing: 0, pitch: 0 };
const shape = { type: "Polygon", coordinates: [[[55, 25], [55.1, 25], [55.1, 25.1], [55, 25]]] }; // prettier-ignore

describe("readSaved", () => {
  it("keeps plots from the first version, which stored only their numbers", () =>
    expect(readSaved([7, 9]).plots).toEqual([
      { id: 7, picture: null },
      { id: 9, picture: null },
    ]));

  it("starts empty when nothing useful is stored", () => {
    const empty = { plots: [], drawings: [], maps: [] };
    for (const bad of [null, 4, "x", [], {}, { plots: "no" }]) expect(readSaved(bad)).toEqual(empty);
  });

  it("drops broken items and keeps the good ones", () => {
    const saved = readSaved({
      plots: [{ id: 1 }, { id: -1 }, { id: "2" }, null],
      drawings: [
        { id: "a", shape, district: "Deira", areaM2: 900 },
        { id: "b", district: "Deira", areaM2: 900 },
      ],
      maps: [
        { id: "m", filter: {}, spot },
        { id: "n", filter: {}, spot: { ...spot, zoom: "far" } },
        { id: "q", filter: {}, spot: { ...spot, lat: 900 } },
        { id: "o", filter: { uses: ["castle"] }, spot },
        { id: "p", filter: { maxMetroM: "near" }, spot },
        { id: "r", filter: { district: "Atlantis" }, spot },
      ],
    });
    expect([saved.plots, saved.drawings, saved.maps].map((l) => l.map((x) => x.id))).toEqual([[1], ["a"], ["m"]]);
    expect(saved.maps[0].view).toEqual(DEFAULT_VIEW);
  });

  it("leaves out filters it does not know", () =>
    expect(readSaved({ maps: [{ id: "m", filter: { maxMetroM: 800, color: "red" }, spot }] }).maps[0].filter).toEqual({
      maxMetroM: 800,
    }));

  it("only keeps pictures that are JPEGs made by the app", () => {
    const pictureOf = (picture: string) => readSaved({ plots: [{ id: 1, picture }] }).plots[0].picture;
    expect(pictureOf("data:image/jpeg;base64,abc")).toBe("data:image/jpeg;base64,abc");
    expect(pictureOf("https://example.com/track.png")).toBeNull();
  });
});

describe("saving", () => {
  const empty = readSaved(null);
  it("adds the picture when it arrives, and keeps one of each", () => {
    const twice = withItem(withItem(empty, "plots", { id: 1 }), "plots", { id: 1 });
    expect(withPicture(twice, "plots", 1, "a").plots).toEqual([{ id: 1, picture: "a" }]);
  });
  it("does not bring back an item that was removed before its picture arrived", () =>
    expect(withPicture(empty, "plots", 1, "a")).toEqual(empty));
});
