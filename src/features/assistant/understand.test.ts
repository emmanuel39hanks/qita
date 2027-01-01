import { describe, expect, it } from "vitest";
import { DISTRICTS } from "@/domain/planning/districts";
import type { PlotPoint } from "@/domain/plots";
import { suggest, type Setting } from "./suggest";
import { understand } from "./understand";

describe("understand", () => {
  it.each([
    ["large plots near a metro", { minAreaM2: 5000, maxMetroM: 800 }],
    [
      "hotels on the palm worth over AED 300 million",
      { uses: ["hotel"], city: "dubai", district: "Palm Jumeirah", minLandValue: 300e6 },
    ],
    ["small office sites under 2000 sqm", { uses: ["offices"], maxAreaM2: 2000 }],
    [
      "between 1,000 and 3,000 square metres, less than 1 km from the metro",
      { minAreaM2: 1000, maxAreaM2: 3000, maxMetroM: 1000 },
    ],
    ["apartments or shops in Dubailand", { uses: ["apartments", "retail"], city: "dubai", district: "Dubailand" }],
    ["land under 50m near a station", { maxLandValue: 50e6, maxMetroM: 800 }],
    ["within 800 m of a metro", { maxMetroM: 800 }],
    [
      "offices in Olaya over 5k m²",
      { uses: ["offices"], city: "riyadh", minAreaM2: 5000, district: DISTRICTS.find((d) => d.id === "olaya")!.name },
    ],
    ["jumeirah village", { city: "dubai", district: "Jumeirah Village" }],
    ["take me to saudi arabia", { city: "riyadh" }],
  ])("reads %j", (text, filter) => {
    const u = understand(text);
    expect([u.filter, u.complete]).toEqual([filter, true]);
  });
  it.each([
    "plots near good schools",
    "why not a hotel here?",
    "hotels with a sea view",
    "800 m",
    "",
    "how much is land in dubai",
  ])("leaves %j for the language model", (text) => expect(understand(text).complete).toBe(false));
  it("reads what to show on the map", () => {
    expect(understand("Riyadh as it could be built")).toMatchObject({
      skyline: "future",
      filter: { city: "riyadh" },
      complete: true,
    });
    expect(understand("shadows at 5 pm in December").sun).toEqual({ season: "december", hour: 17 });
    expect(understand("sun at 5:30 in june").sun).toEqual({ season: "june", hour: 17.5 });
    expect(understand("sun at noon in summer").sun).toEqual({ season: "june", hour: 12 });
    expect(understand("shade at 12 am").sun?.hour).toBe(0);
    expect(understand("the most valuable hotel in jeddah")).toMatchObject({
      best: true,
      filter: { uses: ["hotel"] },
      complete: true,
    });
  });
  it("does not take the best use for the best plot", () => expect(understand("best for hotels").best).toBe(false));
  it("says where the words it read are", () => {
    const text = "Hotels near a metro";
    expect(understand(text).words.map((w) => [text.slice(w.from, w.to), w.kind])).toEqual([
      ["Hotels", "hotel"],
      ["near a metro", "metro"],
    ]);
  });
});

describe("suggest", () => {
  const point = (id: number, use: PlotPoint["use"], metroM: number | null, district = "Palm Jumeirah"): PlotPoint => ({
    id,
    use,
    metroM,
    district,
    city: "dubai",
    name: null,
    lng: 55.1,
    lat: 25.1,
    landValue: id * 60e6,
    valueM2: 1,
    areaM2: id * 3000,
  });
  const setting: Setting = {
    plots: [
      point(1, "hotel", 300),
      point(2, "hotel", 2000),
      point(3, "offices", 700, "DIFC and Trade Centre"),
      point(4, "offices", 5000, "DIFC and Trade Centre"),
    ],
    city: "dubai",
    showing: {},
    plot: null,
  };
  const texts = (text: string, more: Partial<Setting> = {}) =>
    suggest(text, { ...setting, ...more }).map((s) => s.text);

  it("finishes the word being typed", () => {
    expect(texts("hot")[0]).toBe("hotels");
    expect(texts("hotels near a m")[0]).toBe("hotels near a metro");
    expect(texts("offices dif")[0]).toBe("offices in DIFC");
  });
  it("offers only what finds something", () => {
    const all = suggest("offices ", setting);
    expect(all.length).toBeGreaterThan(0);
    for (const s of all) expect(s.found.length).toBeGreaterThan(0);
    expect(all.some((s) => s.text.includes("Palm"))).toBe(false);
  });
  it("narrows what is on the map after a word like only", () => {
    const only = suggest("only near a metro", { ...setting, showing: { city: "dubai", uses: ["hotel"] } })[0];
    expect(only.found.map((p) => p.id)).toEqual([1]);
  });
  it("starts with questions about the open plot", () => {
    expect(texts("", { plot: { title: "Plot 1", best: "hotel" } })[0]).toBe("Why is a hotel the best use here?");
  });
  it("has nothing to add to words it does not know", () => expect(texts("qwerty zxcv")).toEqual([]));
});
