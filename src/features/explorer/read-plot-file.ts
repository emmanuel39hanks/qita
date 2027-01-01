import type { Polygon } from "geojson";
import { firstPolygon } from "@/shared/lib/geojson";

const MAX_BYTES = 2_000_000;

/** The first plot shape in a GeoJSON file, or what to tell the person. */
export async function readPlotFile(file: File): Promise<{ shape: Polygon } | { problem: string }> {
  if (file.size > MAX_BYTES) return { problem: "That file is over 2 MB. Use a file with one plot." };
  try {
    const shape = firstPolygon(JSON.parse(await file.text()));
    return shape ? { shape } : { problem: "We did not find a plot shape in that file." };
  } catch {
    return { problem: "That file is not valid GeoJSON." };
  }
}
