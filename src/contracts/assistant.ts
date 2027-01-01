import { z } from "zod";
import { USES } from "@/domain/feasibility";
import { CITY_IDS } from "@/domain/planning/cities";
import { DISTRICTS } from "@/domain/planning/districts";
import { changesSchema } from "./changes";

const amount = (max: number) => z.number().min(0).max(max).nullish();

/** The only filters the assistant can use. Anything else it returns is rejected. */
export const plotFilterSchema = z.strictObject({
  city: z.enum(CITY_IDS).nullish(),
  uses: z.array(z.enum(USES)).max(USES.length).nullish(),
  minAreaM2: amount(1e7),
  maxAreaM2: amount(1e7),
  maxMetroM: amount(50_000),
  minLandValue: amount(1e12),
  maxLandValue: amount(1e12),
  district: z.enum(DISTRICTS.map((d) => d.name) as [string, ...string[]]).nullish(),
});

export const SKYLINES = ["today", "future", "value"] as const;
export const SEASONS = ["june", "december"] as const;

/** Something to do on the map: which plots to show, what stands there, where the sun is, or the best plot to open. */
export type Show = {
  filter: z.infer<typeof plotFilterSchema>;
  skyline: (typeof SKYLINES)[number] | null;
  sun: { season: (typeof SEASONS)[number]; hour: number } | null;
  /** Open the plot worth the most among them. */ best: boolean;
};

export const askSchema = z.object({
  question: z.string().trim().min(3).max(300),
  plotId: z.number().int().positive().nullish(),
  changes: changesSchema.nullish(),
  /** What the map shows now, so a person can say "only the ones near a metro". */
  showing: plotFilterSchema.nullish(),
});

export type AskReply =
  | ({ kind: "show" } & Show)
  | { kind: "answer"; text: string; sources: { id: string; title: string }[] }
  | { kind: "other"; text: string };
