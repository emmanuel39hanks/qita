/**
 * The money maths. Plain functions, no network, no AI, same input same answer.
 * It runs on the server when plots are loaded and in the browser when a slider
 * moves, so both always agree. Money is in the currency of the rules, areas in square metres.
 *
 * Method: residual land value. Work out what the finished building is worth,
 * take away every cost and the developer's margin, and what is left is the most
 * you could pay for the land. The best use is the allowed use that leaves most.
 */
import { ASSUMPTIONS } from "./assumptions";
import { USE_LABEL, type Changes, type Result, type Rules, type Site, type Use } from "./types";

const A = ASSUMPTIONS;
/** As the first words of a sentence. */
const LABEL: Record<Use, string> = { ...USE_LABEL, hotel: "A hotel" };

export function isNearMetro(metroM: number | null) {
  return metroM !== null && metroM <= A.metroWalkM;
}

/** Finished value of one sellable m². */
export function valuePerM2(use: Use, rules: Rules, metroM: number | null, price = 1): number {
  const base = {
    apartments: rules.homePrice,
    offices: (rules.officeRent * (1 - A.officeVacancy) * (1 - A.officeRunning)) / A.officeYield,
    hotel: (rules.roomRate * A.occupancy * 365 * A.hotelProfitShare) / A.hotelYield / A.roomM2,
    retail: (rules.shopRent * (1 - A.shopVacancy) * (1 - A.shopRunning)) / A.shopYield,
  }[use];
  return base * price * (isNearMetro(metroM) ? 1 + A.metroUplift[use] : 1);
}

export function assess(use: Use, site: Site, changes: Changes = {}): Result {
  const { rules } = site;
  const allowed = rules.allowed.includes(use);
  const footprintMax = Math.max(0, Math.min(site.buildableM2, site.areaM2 * rules.coverage));
  const floorCap = Math.max(1, Math.min(changes.maxFloors ?? rules.maxFloors, rules.maxFloors, A.useMaxFloors[use]));
  const areaCap = site.areaM2 * rules.far;

  const floorAreaM2 = Math.min(areaCap, footprintMax * floorCap);
  const floors = footprintMax > 0 ? Math.max(1, Math.ceil(floorAreaM2 / footprintMax - 1e-9)) : 0;
  const footprintM2 = floors > 0 ? floorAreaM2 / floors : 0;
  const sellableM2 = floorAreaM2 * A.efficiency[use];

  const value = sellableM2 * valuePerM2(use, rules, site.metroM, changes.price ?? 1);
  const highRise = 1 + Math.max(0, floors - A.highRiseFrom) * A.highRisePerFloor;
  const buildCost = floorAreaM2 * A.buildCost[use] * rules.costIndex * (changes.cost ?? 1) * highRise;
  const soft = buildCost * A.softCost;
  // A taller building takes longer. Half the debt is outstanding on average.
  const years = 1.5 + floors / 30;
  const finance = (buildCost + soft) * A.interest * years * 0.5;
  const selling = value * A.sellingCost;
  const otherCosts = soft + finance + selling;
  const developerMargin = value * A.developerMargin;
  const landValue = value - buildCost - otherCosts - developerMargin;
  const viable = floorAreaM2 > 0 && landValue > 0;

  return {
    use,
    currency: rules.currency,
    allowed,
    viable,
    floors,
    footprintM2,
    floorAreaM2,
    sellableM2,
    value,
    buildCost,
    otherCosts,
    design: soft,
    interest: finance,
    selling,
    buildYears: years,
    developerMargin,
    landValue,
    landValuePerM2: site.areaM2 > 0 ? landValue / site.areaM2 : 0,
    why: explain(use, { allowed, viable, floorAreaM2, areaCap }),
  };
}

function explain(use: Use, r: { allowed: boolean; viable: boolean; floorAreaM2: number; areaCap: number }) {
  const name = LABEL[use];
  const are = use === "hotel" ? "is" : "are";
  if (r.floorAreaM2 <= 0) return "The plot is too small or narrow to build on after the setback.";
  if (!r.allowed) return `${name} ${are} not allowed in this district's sample rules.`;
  if (!r.viable) return `${name} would cost more than the finished building is worth.`;
  const used = r.floorAreaM2 / r.areaCap;
  return used < 0.995
    ? `Fits, but uses only ${Math.round(used * 100)}% of the allowed floor area.`
    : "Uses all of the allowed floor area.";
}
