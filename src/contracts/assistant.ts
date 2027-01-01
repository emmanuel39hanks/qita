import { z } from "zod";
import { USES } from "@/domain/feasibility";
import { DISTRICTS } from "@/domain/planning/districts";
import { changesSchema } from "./changes";

const amount = (max: number) => z.number().min(0).max(max).nullish();

/** The only filters the assistant can use. Anything else it returns is rejected. */
export const plotFilterSchema = z.strictObject({
  uses: z.array(z.enum(USES)).max(USES.length).nullish(),
  minAreaM2: amount(1e7),
  maxAreaM2: amount(1e7),
  maxMetroM: amount(50_000),
  minLandValue: amount(1e12),
  maxLandValue: amount(1e12),
  district: z.enum(DISTRICTS.map((d) => d.name) as [string, ...string[]]).nullish(),
});

export const askSchema = z.object({
  question: z.string().trim().min(3).max(300),
  plotId: z.number().int().positive().nullish(),
  changes: changesSchema.nullish(),
});

export type AskReply =
  | { kind: "filter"; filter: z.infer<typeof plotFilterSchema> }
  | { kind: "answer"; text: string; sources: { id: string; title: string }[] }
  | { kind: "other"; text: string };
