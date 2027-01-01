import { connection } from "next/server";
import { cacheFor, route } from "@/server/http/route";
import { plotService } from "@/server/plots/plot.service";

export const GET = route(async () => {
  await connection();
  return Response.json(await plotService.stations(), { headers: cacheFor(3600) });
});
