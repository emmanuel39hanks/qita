import { ASSUMPTIONS, type Result } from "../feasibility";
import { STUDY } from "./assumptions";

export type Returns = {
  totalCost: number;
  profit: number;
  /** Always the target margin while land is bought at its residual value, so show it as an input and not as a result. */
  profitOnCost: number;
  loan: number;
  equity: number;
  loanToValue: number;
  /** How far the sale value can fall before it no longer repays the loan and its interest. */
  lenderCushion: number;
};

/** What the developer earns and how safe a loan would be. */
export function returns(r: Result): Returns {
  const land = Math.max(0, r.landValue);
  const totalCost = land + r.buildCost + r.otherCosts;
  const profit = r.value - totalCost;
  const fundable = land + r.buildCost + r.design;
  const loan = fundable * STUDY.loanToCost;
  // The land is paid for on day one, so its share of the loan runs for the whole build. The rest is half drawn on average.
  const outstanding = STUDY.loanToCost * (land + 0.5 * (r.buildCost + r.design));
  const owed = loan + outstanding * ASSUMPTIONS.interest * r.buildYears;
  const proceeds = r.value - r.selling;
  return {
    totalCost,
    profit,
    profitOnCost: totalCost > 0 ? profit / totalCost : 0,
    loan,
    equity: fundable - loan,
    loanToValue: r.value > 0 ? loan / r.value : 0,
    lenderCushion: proceeds > 0 ? 1 - owed / proceeds : 0,
  };
}
