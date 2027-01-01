import { assess } from "./assess";
import { works } from "./result";
import { USES, type Changes, type Result, type Site } from "./types";

/** Every use, best first. Uses that are not allowed always come last. */
export function compare(site: Site, changes: Changes = {}): { best: Result | null; all: Result[] } {
  const all = USES.map((u) => assess(u, site, changes)).sort(
    (a, b) => Number(b.allowed) - Number(a.allowed) || b.landValue - a.landValue,
  );
  return { best: all.find(works) ?? null, all };
}

/** The tallest building any allowed use would need on this site. */
export function tallestUseful(site: Site): number {
  return Math.max(
    1,
    ...compare(site)
      .all.filter((r) => r.allowed)
      .map((r) => r.floors),
  );
}
