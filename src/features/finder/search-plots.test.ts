import { describe, expect, it } from "vitest";
import type { PlotPoint } from "@/domain/plots";
import { searchPlots } from "./search-plots";

const plot = (id: number, name: string | null, district: string, use: PlotPoint["use"]): PlotPoint => ({
  id,
  name,
  district,
  city: "dubai",
  use,
  lng: 0,
  lat: 0,
  landValue: 1,
  valueM2: 1,
  areaM2: 1,
  metroM: null,
});
const plots = [
  plot(1444971236, null, "DIFC and Trade Centre", "offices"),
  plot(2, "The Marina Gate", "Dubai Marina", "apartments"),
  plot(3, "Marina Star", "Dubai Marina", "hotel"),
  plot(4, "Café Résidence", "Jumeirah and Al Wasl", "hotel"),
];
const ids = (query: string) => searchPlots(plots, query).map((p) => p.id);

describe("searchPlots", () => {
  it("keeps the order when nothing is typed", () => expect(ids("  ")).toEqual([1444971236, 2, 3, 4]));
  it("puts names that start with the words first", () => expect(ids("marina")).toEqual([3, 2]));
  it("needs every word, from any field", () => expect(ids("marina hotel")).toEqual([3]));
  it("finds a plot by the number in its title", () => expect(ids("plot 71236")).toEqual([1444971236]));
  it("does not mind accents or plurals", () => {
    expect(ids("cafe residence")).toEqual([4]);
    expect(ids("hotels")).toEqual([3, 4]);
  });
  it("finds nothing when nothing fits", () => expect(ids("abu dhabi")).toEqual([]));
});
