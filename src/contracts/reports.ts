import { z } from "zod";
import { USES } from "@/domain/feasibility";
import { plotFilterSchema } from "./assistant";
import { changesSchema } from "./changes";
import { polygonSchema } from "./geo";
import { MAX_SHORTLIST, PLOT_REPORTS } from "./report-kinds";

const PNG_OR_JPEG = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/;
/** The app only sends JPEG map pictures. A PNG of the same size would need far more memory to open. */
const JPEG = /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/;
export const MAX_LOGO_CHARS = 400_000;

/** Names are not trimmed here: this also reads what the user is still typing. */
export const brandSchema = z.object({
  company: z.string().max(60).default(""),
  preparedFor: z.string().max(80).default(""),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .default("#1f5b4a"),
  logo: z.string().max(MAX_LOGO_CHARS).regex(PNG_OR_JPEG).nullish(),
});
export type Brand = z.infer<typeof brandSchema>;

/** The browser sends choices, never results. The server works out every number again. */
export const reportSchema = z.union([
  z.object({
    kind: z.enum(PLOT_REPORTS),
    brand: brandSchema,
    plot: z.union([z.object({ id: z.number().int().positive() }), z.object({ shape: polygonSchema })]),
    use: z.enum(USES),
    changes: changesSchema,
    /** A picture of the map for the cover. */
    picture: z.string().max(2_500_000).regex(JPEG).nullish(),
  }),
  z.object({
    kind: z.literal("shortlist"),
    brand: brandSchema,
    filter: plotFilterSchema,
    /** Only these plots, when the user saved some. */ ids: z
      .array(z.number().int().positive())
      .min(1)
      .max(MAX_SHORTLIST)
      .nullish(),
  }),
]);
export type ReportRequest = z.infer<typeof reportSchema>;
export const MAX_REPORT_BYTES = 3_200_000;
