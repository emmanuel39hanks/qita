import { describe, expect, it } from "vitest";
import { getDistrict } from "@/domain/planning/districts";
import type { PlotDetail } from "@/domain/plots";
import { RateLimit } from "../http/rate-limit";
import { createAssistant } from "./assistant.service";
import { unknownNumbers } from "./number-guard";

const notes = [{ id: "hotel", title: "Hotels", body: "Hotels are not allowed in Jumeirah Village." }];
const plot = {
  id: 1,
  district: "Jumeirah Village",
  site: { areaM2: 2000, buildableM2: 1500, metroM: null, rules: getDistrict("jvc").rules },
  city: "dubai",
} as PlotDetail;
const withReplies = (...replies: unknown[]) =>
  createAssistant({
    model: { json: async () => replies.shift(), embed: async () => [0] },
    findNotes: async () => notes,
    getPlot: async () => plot,
  });

describe("assistant", () => {
  it("passes on a filter that matches the schema", async () => {
    expect(await withReplies({ kind: "show", show: { minAreaM2: 5000 } }).ask("big plots")).toEqual({
      kind: "show",
      filter: { minAreaM2: 5000 },
      skyline: null,
      sun: null,
      best: false,
    });
  });
  it("moves the sun and the skyline, and fills in the hour when there is none", async () => {
    const show = { city: "jeddah", skyline: "future", season: "june" };
    expect(await withReplies({ kind: "show", show }).ask("jeddah in summer")).toMatchObject({
      filter: { city: "jeddah" },
      skyline: "future",
      sun: { season: "june", hour: 16 },
    });
  });
  it("tells the model what is on the map, so a person can narrow it", async () => {
    const heard: string[] = [];
    const model = { json: async ({ user }: { user: string }) => void heard.push(user), embed: async () => [0] };
    const assistant = createAssistant({ model, findNotes: async () => notes, getPlot: async () => plot });
    await assistant.ask("only near a metro", { showing: { city: "dubai", uses: ["hotel"] } });
    await assistant.ask("hotels", { showing: { city: "dubai" } });
    expect(heard).toEqual([expect.stringMatching(/NOW ON THE MAP[^]*hotel[^]*only near a metro/), "hotels"]);
  });
  it.each([
    { sql: "drop table plots" },
    { uses: ["casino"] },
    { minAreaM2: -1 },
    { district: "Mars" },
    { sunHour: 99 },
    {},
    null,
  ])("refuses to show %j", async (show) => {
    expect((await withReplies({ kind: "show", show }).ask("x")).kind).toBe("other");
  });
  it("answers with only the sources it was given", async () => {
    const r = await withReplies(
      { kind: "question" },
      { answer: "Hotels are not allowed here.", sources: ["hotel", "made-up"] },
    ).ask("why no hotel", { plotId: 1 });
    expect(r).toEqual({
      kind: "answer",
      text: "Hotels are not allowed here.",
      sources: [{ id: "hotel", title: "Hotels" }],
    });
  });
  it("replaces an answer that contains an invented number", async () => {
    const r = await withReplies({ kind: "question" }, { answer: "It would lose AED 99M.", sources: [] }).ask(
      "why no hotel",
      { plotId: 1 },
    );
    expect(r.kind === "answer" && r.text).toBe(notes[0].body);
  });
  it("survives a broken model reply", async () => expect((await withReplies(null).ask("hello")).kind).toBe("other"));
});

it("number guard reads commas and decimals", () => {
  expect(unknownNumbers("AED 1.5M on 5,000 m²", "area 5000, value 1.50")).toEqual([]);
  expect(unknownNumbers("about 12%", "nothing")).toEqual(["12"]);
});

it("rate limit blocks, then lets go after the window", () => {
  let t = 0;
  const limit = new RateLimit(2, 1000, () => t);
  limit.check("a");
  limit.check("a");
  expect(() => limit.check("a")).toThrow();
  expect(() => limit.check("b")).not.toThrow();
  t = 1000;
  expect(() => limit.check("a")).not.toThrow();
});
