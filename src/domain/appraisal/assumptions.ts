/** SAMPLE study settings. A real study takes these from the lender and the investor. */
export const STUDY = {
  /** Yearly rate used to bring future money back to today. */
  discountRate: 0.1,
  /** Share of land, design and build cost that a bank lends. */
  loanToCost: 0.6,
  /** Share of the design fees paid in the first two quarters, before most of the building. */
  earlyDesign: 0.5,
} as const;
