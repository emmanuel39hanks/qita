/** Kept apart from the Zod schemas, so the first screen does not have to load Zod. */
export const PLOT_REPORTS = ["study", "bank", "summary"] as const;
export type ReportKind = (typeof PLOT_REPORTS)[number] | "shortlist";

/** In two lines, as on the cover. */
export const REPORT_TITLE: Record<ReportKind, [string, string]> = {
  study: ["Highest and", "best use study"],
  bank: ["Bank", "feasibility pack"],
  summary: ["One-page", "summary"],
  shortlist: ["Land", "shortlist"],
};
/** The most plots a shortlist can name one by one, and so the most the browser saves. */
export const MAX_SHORTLIST = 50;
