import { z } from "zod";

/** What the person changed in "What if?". The same limits apply to questions and reports. */
export const changesSchema = z.object({
  price: z.number().min(0.5).max(1.5),
  cost: z.number().min(0.5).max(1.5),
  maxFloors: z.number().int().min(1).max(200),
});
