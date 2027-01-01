import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  GOOGLE_CLOUD_PROJECT: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  /** Vectors from different models cannot be compared. After changing this, run `pnpm db:notes`. */
  EMBEDDING_MODEL: z.string().min(1).default("gemini-embedding-2"),
  /** Cloud Run on its own counts as one. Add one for a load balancer in front of it. */
  TRUSTED_PROXIES: z.coerce.number().int().min(1).max(5).default(1),
  /** Local use only. On Cloud Run the service account signs in by itself. */
  GOOGLE_ACCESS_TOKEN: z.string().optional(),
});

let cached: z.infer<typeof schema> | undefined;
/** A name with nothing after it, as in .env.example, counts as not set. */
export const readEnv = (from: Record<string, string | undefined>) =>
  schema.parse(Object.fromEntries(Object.entries(from).filter(([, value]) => value !== "")));
/** Read when first needed, so the app can be built without secrets. */
export const env = () => (cached ??= readEnv(process.env));
