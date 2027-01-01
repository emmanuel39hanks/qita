import "server-only";
import type { z } from "zod";
import { AppError } from "./errors";

type Context = { params: Promise<Record<string, string>> };
type Handler = (req: Request, ctx: Context) => Promise<Response>;

/** Wraps a handler so every route fails the same way: known errors keep their message, the rest are logged and hidden. */
export function route(handler: Handler): Handler {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (e) {
      if (e instanceof AppError) return Response.json({ error: e.message }, { status: e.status });
      // Next.js uses thrown values for its own control flow. Those carry a digest and must pass through.
      if (e && typeof e === "object" && "digest" in e) throw e;
      console.error(`${req.method} failed`, e);
      return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
    }
  };
}

export async function readParams<S extends z.ZodType>(ctx: Context, schema: S, message: string): Promise<z.infer<S>> {
  const parsed = schema.safeParse(await ctx.params);
  if (!parsed.success) throw AppError.badRequest(message);
  return parsed.data;
}

export async function readBody<S extends z.ZodType>(
  req: Request,
  schema: S,
  message: string,
  maxBytes = 100_000,
): Promise<z.infer<S>> {
  // Other websites can post plain text from their visitors' browsers without asking. They cannot post JSON.
  if (!req.headers.get("content-type")?.startsWith("application/json")) throw AppError.badRequest(message);
  const text = await readText(req, maxBytes);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw AppError.badRequest(message);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw AppError.badRequest(message);
  return parsed.data;
}

/** Stops reading as soon as the limit is passed, so a huge upload never fills the memory. */
async function readText(req: Request, maxBytes: number): Promise<string> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  for (let next = await reader?.read(); next && !next.done; next = await reader?.read()) {
    size += next.value.length;
    if (size > maxBytes) {
      await reader?.cancel();
      throw AppError.tooLarge("That is too big. Use one plot at a time.");
    }
    parts.push(next.value);
  }
  return Buffer.concat(parts).toString("utf8");
}

export const cacheFor = (seconds: number) => ({ "Cache-Control": `public, max-age=${seconds}` });
