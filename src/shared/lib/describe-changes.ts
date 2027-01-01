import { tallestUseful, type Changes, type Site } from "@/domain/feasibility";
import { signed } from "./format";

/** What differs from the base case, in words. Empty when nothing was changed. */
export function describeChanges(site: Site, { price, cost, maxFloors }: Required<Changes>): string[] {
  return [
    price !== 1 && `Prices and rents ${signed(price - 1)}`,
    cost !== 1 && `Build cost ${signed(cost - 1)}`,
    maxFloors < tallestUseful(site) && `Height limited to ${maxFloors} ${maxFloors === 1 ? "floor" : "floors"}`,
  ].filter((x): x is string => Boolean(x));
}
