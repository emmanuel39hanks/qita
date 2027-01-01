import { connection } from "next/server";
import { cacheFor, route } from "@/server/http/route";
import { plotService } from "@/server/plots/plot.service";

/** The building each plot would get, so the map can show the city as it could be. */
export const GET = route(async () => {
  await connection();
  return Response.json(await plotService.buildings(), { headers: cacheFor(3600) });
});
