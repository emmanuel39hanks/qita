import type { Currency } from "../planning/cities";

export const USES = ["apartments", "offices", "hotel", "retail"] as const;
export type Use = (typeof USES)[number];
export const USE_LABEL: Record<Use, string> = {
  apartments: "Apartments",
  offices: "Offices",
  hotel: "Hotel",
  retail: "Shops",
};

export type Rules = {
  /** Floor area ratio: total floor area allowed, as a multiple of plot area. */
  far: number;
  maxFloors: number;
  /** Share of the plot the building may cover. */
  coverage: number;
  /** What every amount here is in. */ currency: Currency;
  /** Build cost against the base in `ASSUMPTIONS`. */ costIndex: number;
  homePrice: number; // per m² sold
  officeRent: number; // per m² a year
  roomRate: number; // per night
  shopRent: number; // per m² a year
  allowed: Use[];
};

/** The block to draw for a result. */
export type Building = { floors: number; footprintM2: number; use: Use };

export type Site = { areaM2: number; buildableM2: number; metroM: number | null; rules: Rules };

export type Changes = {
  /** 1 means no change. 1.1 means prices and rents 10% higher. */
  price?: number;
  cost?: number;
  maxFloors?: number;
};

export type Result = {
  use: Use;
  /** What every amount here is in. */ currency: Currency;
  allowed: boolean;
  /** False when the land is worth nothing after costs. */
  viable: boolean;
  floors: number;
  footprintM2: number;
  floorAreaM2: number;
  sellableM2: number;
  value: number;
  buildCost: number;
  otherCosts: number;
  /** What makes up `otherCosts`. */
  design: number;
  interest: number;
  selling: number;
  buildYears: number;
  developerMargin: number;
  landValue: number;
  landValuePerM2: number;
  why: string;
};
