import { env } from "../config/env";
import { AppError } from "./errors";

const MAX_KEYS = 20_000;

/** Counts calls per key in a fixed window. Memory only, so each running copy of the app keeps its own count. */
export class RateLimit {
  private hits = new Map<string, { count: number; resetsAt: number }>();
  constructor(
    private max: number,
    private windowMs: number,
    private now: () => number = Date.now,
  ) {}

  check(key: string): void {
    const t = this.now();
    const hit = this.hits.get(key);
    if (!hit || hit.resetsAt <= t) return this.start(key, t);
    if (hit.count >= this.max) throw AppError.tooMany("That is a lot of requests. Wait a few minutes and try again.");
    hit.count++;
  }

  private start(key: string, t: number) {
    this.hits.delete(key);
    this.hits.set(key, { count: 1, resetsAt: t + this.windowMs });
    // A Map keeps its order, so the first entry is always the oldest.
    if (this.hits.size > MAX_KEYS) this.hits.delete(this.hits.keys().next().value!);
  }
}

/** Each proxy we run adds one address to the end. Anything before those can be made up by the caller. */
export function callerOf(req: Request): string {
  const address = req.headers.get("x-forwarded-for")?.split(",").at(-env().TRUSTED_PROXIES)?.trim();
  if (!address) return "local";
  // One home or phone owns a whole block of IPv6 addresses, so count the block.
  return address.includes(":") && !address.includes(".") ? expandV6(address).slice(0, 4).join(":") : address;
}

function expandV6(address: string): string[] {
  const [head, tail] = address.split("::").map((side) => side.split(":").filter(Boolean));
  return tail ? [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
}
