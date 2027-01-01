import type { Polygon } from "geojson";
import { z } from "zod";

const position = z
  .tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])
  .rest(z.number())
  .transform(([lng, lat]) => [lng, lat]);
export const MAX_CORNERS = 300;
const ring = z
  .array(position)
  .min(4)
  .max(MAX_CORNERS)
  .refine((r) => {
    const last = r[r.length - 1];
    return r[0][0] === last[0] && r[0][1] === last[1];
  }, "The shape must close on its first point.");

export const polygonSchema = z
  .object({
    type: z.literal("Polygon"),
    coordinates: z
      .array(ring)
      .min(1)
      .max(5)
      .refine((rings) => rings.flat().length <= MAX_CORNERS, "Too many corners."),
  })
  .transform((p): Polygon => p);

export const tileSchema = z
  .object({
    z: z.coerce.number().int().min(0).max(20),
    x: z.coerce.number().int().min(0),
    y: z.coerce.number().int().min(0),
  })
  .refine((t) => t.x < 2 ** t.z && t.y < 2 ** t.z, "No such tile.");

export const plotIdSchema = z.object({ id: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER) });
