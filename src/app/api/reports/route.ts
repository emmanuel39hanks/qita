import { MAX_REPORT_BYTES, reportSchema } from "@/contracts/reports";
import { callerOf, RateLimit } from "@/server/http/rate-limit";
import { readBody, route } from "@/server/http/route";
import { Queue } from "@/server/lib/queue";
import { reportService } from "@/server/reports/report.service";

// Drawing a PDF uses a lot of processor time, so cap each visitor and make one at a time.
const perVisitor = new RateLimit(30, 10 * 60_000);
const queue = new Queue(6);

export const POST = route(async (req) => {
  perVisitor.check(callerOf(req));
  const settings = await readBody(req, reportSchema, "We could not read those report settings.", MAX_REPORT_BYTES);
  const { file, pdf } = await queue.run(() => reportService.create(settings));
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "no-store",
    },
  });
});
