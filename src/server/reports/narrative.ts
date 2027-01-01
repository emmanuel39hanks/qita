import { breakEven, cashFlow, returns, scenarios, sensitivity } from "@/domain/appraisal";
import { ASSUMPTIONS, compare, isNearMetro, tallestUseful, works, type Changes, type Use } from "@/domain/feasibility";
import type { PlotDetail } from "@/domain/plots";
import { describeChanges } from "@/shared/lib/describe-changes";
import { distance, m2, money, percent, signed, USE_LABEL } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";

/** Every figure and sentence a plot report needs, worked out once. Written by rules, not by AI, so the same plot always reads the same. */
export function studyOf(plot: PlotDetail, use: Use, changes: Required<Changes>) {
  const { site } = plot;
  const { currency } = site.rules;
  const cash = (n: number) => money(n, currency);
  const { all, best } = compare(site, changes);
  const shown = all.find((r) => r.use === use)!;
  const grid = sensitivity(use, site, changes);
  const cells = grid.flat();
  const name = USE_LABEL[use];
  const second = all.find((r) => works(r) && r.use !== use);
  const isBest = best?.use === use;
  const feasible = works(shown);
  const flow = cashFlow(shown);
  const limit = breakEven(shown);
  const stays = cells.filter((c) => c.bestUse === use).length;

  const conclusion = !best
    ? "No allowed use leaves any value for the land with these numbers."
    : isBest
      ? `${name} is the highest and best use. It leaves ${cash(shown.landValue)} for the land, or ${cash(shown.landValuePerM2)} per m².`
      : !shown.allowed
        ? `${shown.why} The highest and best use is ${USE_LABEL[best.use].toLowerCase()}, at ${cash(best.landValue)}.`
        : `${name} would leave ${cash(shown.landValue)} for the land. The highest and best use is ${USE_LABEL[best.use].toLowerCase()}, at ${cash(best.landValue)}.`;

  const findings = [
    feasible &&
      isBest &&
      second &&
      `It beats ${USE_LABEL[second.use].toLowerCase()}, the next best use, by ${cash(shown.landValue - second.landValue)}.`,
    feasible && isBest && !second && "No other allowed use leaves value for the land.",
    isBest && `It stays the best use in ${stays} of the ${cells.length} price and cost mixes we tested.`,
    feasible &&
      limit &&
      `Land value reaches zero if prices fall ${percent(-limit.price)}, or if build cost rises ${percent(limit.cost)}.`,
    shown.floorAreaM2 > 0 &&
      shown.floorAreaM2 < site.areaM2 * site.rules.far * 0.995 &&
      `The building uses ${percent(shown.floorAreaM2 / (site.areaM2 * site.rules.far))} of the floor area the rules allow.`,
    site.metroM !== null &&
      (isNearMetro(site.metroM)
        ? `The metro is ${distance(site.metroM)} away, close enough to walk, which raises value in this model.`
        : `The nearest metro is ${distance(site.metroM)} away, too far to add value in this model.`),
  ].filter((x): x is string => Boolean(x));

  return {
    plot,
    site,
    currency,
    cash,
    use,
    name,
    title: plotTitle(plot),
    changes,
    all,
    best,
    shown,
    feasible,
    /** What to print as the answer. A use that is banned or loses money has no land value to offer. */
    landValue: feasible ? cash(shown.landValue) : "None",
    yearly: feasible && flow.irr !== null ? percent(flow.irr, 1) : "None",
    conclusion,
    findings,
    edits: describeChanges(site, changes),
    limit,
    grid,
    scenarios: scenarios(use, site, changes),
    flow,
    returns: returns(shown),
  };
}
export type Study = ReturnType<typeof studyOf>;

type Assumption = [label: string, value: string];
/** All inputs behind the chosen use. Standards ask for every assumption to be stated. */
export function assumptionsFor({ use, site, changes }: Study): Assumption[] {
  const A = ASSUMPTIONS;
  const { rules } = site;
  const price = (n: number) => `${rules.currency} ${Math.round(n).toLocaleString("en-US")}`;
  const income: Record<Use, Assumption[]> = {
    apartments: [["Sale price", `${price(rules.homePrice)} per m²`]],
    offices: [
      ["Rent", `${price(rules.officeRent)} per m² a year`],
      ["Empty space", percent(A.officeVacancy)],
      ["Running costs", `${percent(A.officeRunning)} of rent`],
      ["Yield", percent(A.officeYield, 1)],
    ],
    hotel: [
      ["Room rate", `${price(rules.roomRate)} a night`],
      ["Occupancy", percent(A.occupancy)],
      ["Profit share of room income", percent(A.hotelProfitShare)],
      ["Area per room", m2(A.roomM2)],
      ["Yield", percent(A.hotelYield, 1)],
    ],
    retail: [
      ["Rent", `${price(rules.shopRent)} per m² a year`],
      ["Empty space", percent(A.shopVacancy)],
      ["Running costs", `${percent(A.shopRunning)} of rent`],
      ["Yield", percent(A.shopYield, 2)],
    ],
  };
  return [
    ...income[use],
    ["Price change applied", signed(changes.price - 1)],
    ["Build cost", `${price(A.buildCost[use] * rules.costIndex)} per m²`],
    ["Cost change applied", signed(changes.cost - 1)],
    [
      "Height limit applied",
      changes.maxFloors < tallestUseful(site)
        ? `${changes.maxFloors} floors, set by hand`
        : `${rules.maxFloors} floors, from the rules`,
    ],
    ["Extra cost of height", `${percent(A.highRisePerFloor, 1)} per floor above ${A.highRiseFrom}`],
    ["Usable share of floor area", percent(A.efficiency[use])],
    ["Design, permits and contingency", `${percent(A.softCost)} of build cost`],
    ["Interest on build and design", `${percent(A.interest)} a year, half drawn on average`],
    ["Selling cost", `${percent(A.sellingCost)} of value`],
    [
      "Developer margin",
      `${percent(A.developerMargin)} of value, which is ${percent(A.developerMargin / (1 - A.developerMargin), 1)} on cost`,
    ],
    ["Added value near a metro", `${percent(A.metroUplift[use])} within ${m(A.metroWalkM)}`],
  ];
}
const m = (n: number) => `${n.toLocaleString("en-US")} m`;
