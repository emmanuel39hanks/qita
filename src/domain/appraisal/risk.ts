import { assess, ASSUMPTIONS, compare, type Changes, type Result, type Site, type Use } from "../feasibility";

export const STEPS = [-0.2, -0.1, 0, 0.1, 0.2] as const;
export type Cell = { price: number; cost: number; landValue: number; bestUse: Use | null };
type ScenarioResult = { name: string; price: number; cost: number; result: Result; bestUse: Use | null };

/** Applies a further change on top of the ones the user already made. */
const shift = (base: Changes, price: number, cost: number): Changes => ({
  ...base,
  price: (base.price ?? 1) * (1 + price),
  cost: (base.cost ?? 1) * (1 + cost),
});

function at(use: Use, site: Site, base: Changes, price: number, cost: number) {
  const changes = shift(base, price, cost);
  return { price, cost, result: assess(use, site, changes), bestUse: compare(site, changes).best?.use ?? null };
}

/** Land value for every mix of price and cost change. One row per cost step. */
export function sensitivity(use: Use, site: Site, base: Changes = {}): Cell[][] {
  return STEPS.map((cost) =>
    STEPS.map((price) => {
      const { result, bestUse } = at(use, site, base, price, cost);
      return { price, cost, landValue: result.landValue, bestUse };
    }),
  );
}

export function scenarios(use: Use, site: Site, base: Changes = {}): ScenarioResult[] {
  return (
    [
      ["Weak market", -0.15, 0.1],
      ["Base case", 0, 0],
      ["Strong market", 0.1, -0.05],
    ] as const
  ).map(([name, price, cost]) => ({ name, ...at(use, site, base, price, cost) }));
}

/** The change in price, or in build cost, that leaves nothing for the land. Land value moves in a straight line with both. */
export function breakEven(r: Result): { price: number; cost: number } | null {
  const spend = r.buildCost + r.design + r.interest;
  const kept = r.value * (1 - ASSUMPTIONS.sellingCost - ASSUMPTIONS.developerMargin);
  return spend > 0 && kept > 0 ? { price: spend / kept - 1, cost: kept / spend - 1 } : null;
}
