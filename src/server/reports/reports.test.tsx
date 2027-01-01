import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it, vi } from "vitest";
import { brandSchema } from "@/contracts/reports";
import { compare, USES, type Use } from "@/domain/feasibility";
import { DISTRICTS } from "@/domain/planning/districts";
import type { PlotDetail, PlotPoint } from "@/domain/plots";
import { plotService } from "../plots/plot.service";
import { BankReport, ShortlistReport, StudyReport, SummaryReport } from "./documents";
import { assumptionsFor, studyOf } from "./narrative";
import { reportService } from "./report.service";

vi.mock("../plots/plot.service", () => ({ plotService: { list: vi.fn(), get: vi.fn(), measure: vi.fn() } }));

const plot = (
  areaM2: number,
  buildableM2: number,
  { name, rules, city } = DISTRICTS[0],
  metroM: number | null = null,
): PlotDetail => ({
  id: null,
  name: null,
  status: "drawn",
  district: name,
  city,
  station: metroM ? "Business Bay" : null,
  buildable: null,
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [55.1, 25.1],
        [55.101, 25.1],
        [55.101, 25.101],
        [55.1, 25.101],
        [55.1, 25.1],
      ],
    ],
  },
  site: { areaM2, buildableM2, metroM, rules },
});
const meta = {
  brand: brandSchema.parse({ company: "شركة الأرض" }),
  report: "Test",
  subject: "Test",
  reference: "T-1",
  date: "1 January 2027",
};
const same = { price: 1, cost: 1, maxFloors: 200 };

const pagesOf = async (doc: Parameters<typeof renderToBuffer>[0]) =>
  (await renderToBuffer(doc)).toString("latin1").match(/\/Type \/Page\b/g)?.length;
const point = (id: number): PlotPoint => ({
  id,
  city: "dubai",
  name: id % 2 ? null : `Plot ${id}`,
  lng: 55.1,
  lat: 25.1,
  use: id % 3 ? "hotel" : null,
  landValue: id % 3 ? id * 1e6 : null,
  valueM2: id % 3 ? 900 : null,
  areaM2: 5000,
  metroM: id % 4 ? 700 : null,
  district: DISTRICTS[id % DISTRICTS.length].name,
});

describe("reports", () => {
  it("draws the number of pages the form promises", async () => {
    const good = studyOf(plot(8000, 6000), "apartments", same);
    expect(await pagesOf(<StudyReport meta={meta} study={good} />)).toBe(9);
    expect(await pagesOf(<BankReport meta={meta} study={good} />)).toBe(8);
    expect(await pagesOf(<SummaryReport meta={meta} study={good} />)).toBe(1);
  });
  it("keeps to it for a use that fails and for the longest summary", async () => {
    const narrow = studyOf(plot(480, 0), "apartments", same);
    expect(await pagesOf(<StudyReport meta={meta} study={narrow} />)).toBe(9);
    const downtown = DISTRICTS.find((d) => d.name.startsWith("Downtown"))!;
    const shops = studyOf(plot(8000, 6000, downtown, 300), "retail", same);
    expect(await pagesOf(<SummaryReport meta={meta} study={shops} />)).toBe(1);
  });
  it("lists plots that have no name, no metro and no use that works", async () => {
    const plots = Array.from({ length: 40 }, (_, i) => point(i + 1));
    expect(await pagesOf(<ShortlistReport meta={meta} plots={plots} filter="All plots" />)).toBeGreaterThan(2);
  });
  it("says so when a height limit was applied", () => {
    const study = studyOf(plot(8000, 6000), "apartments", { ...same, maxFloors: 2 });
    expect(study.edits).toEqual(["Height limited to 2 floors"]);
    expect(assumptionsFor(study)).toContainEqual(["Height limit applied", "2 floors, set by hand"]);
    expect(studyOf(plot(8000, 6000), "apartments", same).edits).toEqual([]);
  });
  it("offers no land value for a use that is banned", () => {
    const banned = USES.find((u) => !DISTRICTS[0].rules.allowed.includes(u));
    const p = plot(8000, 6000);
    if (!banned) p.site = { ...p.site, rules: { ...p.site.rules, allowed: ["apartments"] } };
    const study = studyOf(p, banned ?? "offices", same);
    expect([study.feasible, study.landValue, study.yearly]).toEqual([false, "None", "None"]);
  });
  it("names the same best use as the calculator", () => {
    const p = plot(8000, 6000),
      best = compare(p.site).best!;
    for (const use of ["hotel", "retail"] as Use[])
      expect(studyOf(p, use, same).best).toMatchObject({ use: best.use, landValue: best.landValue });
  });
});

describe("riyals", () => {
  const olaya = DISTRICTS.find((d) => d.id === "olaya")!;
  it("never prints a dirham in a report on Saudi land", () => {
    const study = studyOf(plot(6000, 5000, olaya), "offices", same);
    const words = [study.conclusion, study.landValue, ...study.findings, ...assumptionsFor(study).flat()].join(" ");
    expect(words).toContain("SAR");
    expect(words).not.toContain("AED");
  });
  it("lists dirhams and riyals apart", async () => {
    const plots = [point(1), { ...point(2), city: "riyadh" as const }, { ...point(4), city: "jeddah" as const }];
    expect(await pagesOf(ShortlistReport({ meta, plots, filter: "Saved" }))).toBeGreaterThanOrEqual(3);
  });
});

describe("report service", () => {
  const brand = meta.brand;
  it("refuses a bank pack for a use that does not work", async () => {
    vi.mocked(plotService.get).mockResolvedValue(plot(480, 0));
    const request = { kind: "bank", brand, plot: { id: 1 }, use: "apartments", changes: same } as const;
    await expect(reportService.create(request)).rejects.toThrow(/bank pack needs a use that works/);
  });
  it("puts only the saved plots in a shortlist, and dates it in Dubai", async () => {
    vi.mocked(plotService.list).mockResolvedValue([1, 2, 3].map(point));
    const late = new Date("2026-12-31T21:00:00Z");
    const request = { kind: "shortlist", brand, filter: {}, ids: [2, 99] } as const;
    const { file, pdf } = await reportService.create({ ...request, ids: [...request.ids] }, late);
    expect([file, pdf.subarray(0, 5).toString()]).toEqual(["land-shortlist-20270101.pdf", "%PDF-"]);
    await expect(reportService.create({ ...request, ids: [99] }, late)).rejects.toThrow(/No plots match/);
  });
});
