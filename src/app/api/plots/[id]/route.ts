import { plotIdSchema } from "@/contracts/geo";
import { readParams, route } from "@/server/http/route";
import { plotService } from "@/server/plots/plot.service";

export const GET = route(async (_req, ctx) => {
  const { id } = await readParams(ctx, plotIdSchema, "That plot link is not valid.");
  return Response.json(await plotService.get(id));
});
