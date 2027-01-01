import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import { REPORT_TITLE } from "@/contracts/report-kinds";
import type { ReportRequest } from "@/contracts/reports";
import { CITIES, type City } from "@/domain/planning/cities";
import { matchesFilter } from "@/domain/plots";
import { describeFilter } from "@/shared/lib/describe-filter";
import { AppError } from "../http/errors";
import { checkBrand } from "./check-brand";
import { plotService } from "../plots/plot.service";
import { BankReport, ShortlistReport, StudyReport, SummaryReport } from "./documents";
import { studyOf } from "./narrative";
import type { Meta } from "./parts/layout";

const PLOT_DOCUMENT = { study: StudyReport, bank: BankReport, summary: SummaryReport } as const;

/** Today where the land is, for the date and the reference. */
const day = (now: Date, { timeZone }: City = CITIES.dubai) => ({
  date: now.toLocaleDateString("en-GB", { timeZone, day: "numeric", month: "long", year: "numeric" }),
  stamp: now.toLocaleDateString("en-CA", { timeZone }).replaceAll("-", ""),
});

export const reportService = {
  async create(req: ReportRequest, now = new Date()): Promise<{ file: string; pdf: Buffer }> {
    const report = REPORT_TITLE[req.kind].join(" ");
    const brand = checkBrand(req.brand, req.kind === "shortlist" ? null : req.picture);
    if (req.kind === "shortlist") {
      const plots = (await plotService.list()).filter((p) =>
        req.ids ? req.ids.includes(p.id) : matchesFilter(p, req.filter),
      );
      if (!plots.length)
        throw AppError.unusable(
          "No plots match, so there is nothing to put in the report. Clear a filter and try again.",
        );
      const { date, stamp } = day(now, CITIES[plots[0].city]);
      const text = req.ids ? "" : describeFilter(req.filter);
      const meta: Meta = {
        brand,
        report,
        subject: `${plots.length} plots`,
        reference: `QT-${stamp}-LIST`,
        date,
      };
      return {
        file: `land-shortlist-${stamp}.pdf`,
        pdf: await renderToBuffer(
          <ShortlistReport
            meta={meta}
            plots={plots}
            filter={text ? `Filter: ${text}` : req.ids ? "Plots saved by hand" : "All plots on the map"}
          />,
        ),
      };
    }
    const plot = "id" in req.plot ? await plotService.get(req.plot.id) : await plotService.measure(req.plot.shape);
    const { date, stamp } = day(now, CITIES[plot.city]);
    const study = studyOf(plot, req.use, req.changes);
    if (req.kind === "bank" && !study.feasible)
      throw AppError.unusable(
        `${study.shown.why} A bank pack needs a use that works. Pick another use, or create the study.`,
      );
    const Doc = PLOT_DOCUMENT[req.kind];
    const code = plot.id ? String(plot.id).slice(-5) : "DRAWN";
    const meta: Meta = { brand, report, subject: study.title, reference: `QT-${stamp}-${code}`, date };
    return {
      file: `${req.kind}-${code.toLowerCase()}-${stamp}.pdf`,
      pdf: await renderToBuffer(<Doc meta={meta} study={study} picture={req.picture} />),
    };
  },
};
