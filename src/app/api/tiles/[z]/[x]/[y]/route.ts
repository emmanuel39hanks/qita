import { tileSchema } from "@/contracts/geo";
import { cacheFor, readParams, route } from "@/server/http/route";
import { plotService } from "@/server/plots/plot.service";

export const GET = route(async (_req, ctx) => {
  const { z, x, y } = await readParams(ctx, tileSchema, "No such tile.");
  const tile = await plotService.tile(z, x, y);
  return new Response(new Uint8Array(tile), {
    headers: { "Content-Type": "application/vnd.mapbox-vector-tile", ...cacheFor(3600) },
  });
});
