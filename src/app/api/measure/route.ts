import { MAX_CORNERS, polygonSchema } from "@/contracts/geo";
import { callerOf, RateLimit } from "@/server/http/rate-limit";
import { readBody, route } from "@/server/http/route";
import { plotService } from "@/server/plots/plot.service";

const perVisitor = new RateLimit(60, 10 * 60_000);

export const POST = route(async (req) => {
  perVisitor.check(callerOf(req));
  const shape = await readBody(req, polygonSchema, `We need one closed polygon with up to ${MAX_CORNERS} corners.`);
  return Response.json(await plotService.measure(shape));
});
