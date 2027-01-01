import type { Result } from "../feasibility";
import { STUDY } from "./assumptions";

export type Quarter = {
  quarter: number;
  land: number;
  design: number;
  build: number;
  income: number;
  net: number;
  running: number;
};
export type CashFlow = { quarters: Quarter[]; peakFunding: number; irr: number | null; npv: number };

/**
 * Money in and out per quarter, before any loan. Land is paid on day one and
 * the finished building is sold at completion, with no sales before that.
 */
export function cashFlow(r: Result): CashFlow {
  const count = Math.max(4, Math.round(r.buildYears * 4));
  const land = Math.max(0, r.landValue);
  // Building work starts slowly, peaks in the middle and tails off.
  const pace = Array.from({ length: count }, (_, i) => Math.sin(((i + 0.5) / count) * Math.PI));
  const total = pace.reduce((a, b) => a + b, 0);

  let running = 0;
  const quarters = Array.from({ length: count + 1 }, (_, quarter): Quarter => {
    const late = (1 - STUDY.earlyDesign) / (count - 2);
    const line = {
      land: quarter === 0 ? -land : 0,
      design: quarter === 0 ? 0 : -r.design * (quarter <= 2 ? STUDY.earlyDesign / 2 : late),
      build: quarter === 0 ? 0 : -(r.buildCost * pace[quarter - 1]) / total,
      income: quarter === count ? r.value - r.selling : 0,
    };
    const net = line.land + line.design + line.build + line.income;
    running += net;
    return { quarter, ...line, net, running };
  });
  const flows = quarters.map((q) => q.net);
  return { quarters, peakFunding: land + r.design + r.buildCost, irr: irr(flows), npv: npv(flows, STUDY.discountRate) };
}

/** Value today of quarterly flows, at a yearly rate. The first flow is today. */
export function npv(flows: number[], yearlyRate: number): number {
  const quarterly = (1 + yearlyRate) ** 0.25;
  return flows.reduce((sum, f, i) => sum + f / quarterly ** i, 0);
}

/** The yearly rate at which the flows are worth nothing today. Null when there is no such rate. */
export function irr(flows: number[]): number | null {
  let low = -0.99,
    high = 10;
  if (npv(flows, low) * npv(flows, high) >= 0) return null;
  const sign = Math.sign(npv(flows, low));
  for (let i = 0; i < 100; i++) {
    const mid = (low + high) / 2;
    if (Math.sign(npv(flows, mid)) === sign) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}
