import { CITIES } from "@/domain/planning/cities";
import type { PlotFilter } from "@/domain/plots";
import { distance, m2, money, USE_LABEL } from "./format";

export function describeFilter(f: PlotFilter): string {
  const { currency } = CITIES[f.city ?? "dubai"];
  return [
    f.uses?.length && `best for ${f.uses.map((u) => USE_LABEL[u].toLowerCase()).join(" or ")}`,
    f.minAreaM2 != null && `at least ${m2(f.minAreaM2)}`,
    f.maxAreaM2 != null && `up to ${m2(f.maxAreaM2)}`,
    f.maxMetroM != null && `within ${distance(f.maxMetroM)} of a metro`,
    f.minLandValue != null && `land worth ${money(f.minLandValue, currency)} or more`,
    f.maxLandValue != null && `land worth up to ${money(f.maxLandValue, currency)}`,
    f.district && `in ${f.district}`,
  ]
    .filter(Boolean)
    .join(", ");
}
