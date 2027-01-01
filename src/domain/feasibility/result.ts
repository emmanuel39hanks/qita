import type { Result } from "./types";

/** Passes the first three tests: allowed, fits, and worth more than it costs. */
export const works = (r: Result) => r.allowed && r.viable;

/** Everything taken away from the finished value to reach the land value, in order. */
export const costLines = (r: Result): { label: string; amount: number }[] => [
  { label: "Build cost", amount: r.buildCost },
  { label: "Design and permits", amount: r.design },
  { label: "Interest", amount: r.interest },
  { label: "Selling", amount: r.selling },
  { label: "Developer margin", amount: r.developerMargin },
];
