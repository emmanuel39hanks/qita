import type { PlotFilter } from "@/domain/plots";
import { aed, distance, m2, USE_LABEL } from "./format";

export function describeFilter(f: PlotFilter): string {
  return [
    f.uses?.length && `best for ${f.uses.map((u) => USE_LABEL[u].toLowerCase()).join(" or ")}`,
    f.minAreaM2 != null && `at least ${m2(f.minAreaM2)}`,
    f.maxAreaM2 != null && `up to ${m2(f.maxAreaM2)}`,
    f.maxMetroM != null && `within ${distance(f.maxMetroM)} of a metro`,
    f.minLandValue != null && `land worth ${aed(f.minLandValue)} or more`,
    f.maxLandValue != null && `land worth up to ${aed(f.maxLandValue)}`,
    f.district && `in ${f.district}`,
  ]
    .filter(Boolean)
    .join(", ");
}
