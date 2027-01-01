import type { Use } from "@/domain/feasibility";

export { USE_LABEL } from "@/domain/feasibility";
export const USE_COLOR: Record<Use, string> = {
  apartments: "#b08d1e",
  offices: "#2f9e92",
  hotel: "#cf4a41",
  retail: "#5b8c3e",
};
export const NO_USE_COLOR = "#9a9a94";
export const METRO_COLOR = "#1f4f7a";

export function aed(n: number): string {
  const sign = n < 0 ? "−" : "";
  const v = Math.abs(n);
  const short =
    v >= 999.5e6
      ? `${(v / 1e9).toFixed(1)}B`
      : v >= 999.5e3
        ? `${(v / 1e6).toFixed(v < 9.95e6 ? 1 : 0)}M`
        : v >= 1e3
          ? `${Math.round(v / 1e3)}K`
          : `${Math.round(v)}`;
  return `${sign}AED ${short}`;
}
/** The amount without the currency, for tables that name it once. */
export const aedShort = (n: number) => aed(n).replace("AED ", "");
export const percent = (share: number, digits = 0) => `${(share * 100).toFixed(digits)}%`;
/** A change with its sign, like +10% or −5%. */
export const signed = (share: number) => {
  const p = Math.round(share * 100);
  return p === 0 ? "0%" : `${p > 0 ? "+" : "−"}${Math.abs(p)}%`;
};
export const m2 = (n: number) => `${Math.round(n).toLocaleString("en-US")} m²`;
export const distance = (m: number) => (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
