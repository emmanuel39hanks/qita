import { askSchema } from "@/contracts/assistant";
import { assistant } from "@/server/assistant/assistant.service";
import { callerOf, RateLimit } from "@/server/http/rate-limit";
import { readBody, route } from "@/server/http/route";

// Each question costs a little money, so cap both one visitor and everyone together.
const DAY = 24 * 60 * 60_000;
const perVisitor = new RateLimit(20, 10 * 60_000);
const perVisitorDaily = new RateLimit(100, DAY);
const everyone = new RateLimit(600, DAY);

export const POST = route(async (req) => {
  const caller = callerOf(req);
  perVisitor.check(caller);
  const { question, plotId, changes } = await readBody(req, askSchema, "Ask a question of 3 to 300 characters.", 4000);
  // Counted after the checks above, so a bad request cannot use up the day for everyone.
  perVisitorDaily.check(caller);
  everyone.check("all");
  return Response.json(await assistant.ask(question, plotId, changes));
});
