import type { Use } from "@/domain/feasibility";

/** What the new building can be made of. Every finish uses the same frame, with other sizes and other materials. */
export const FINISHES = {
  glass: { label: "Glass", swatch: "linear-gradient(135deg,#9cc3d2,#47707f 55%,#b7d5de)" },
  stone: { label: "Limestone", swatch: "linear-gradient(135deg,#e6d8ba,#cdb88f)" },
  concrete: { label: "Concrete", swatch: "linear-gradient(135deg,#c4c1ba,#9a968e)" },
  bronze: { label: "Bronze", swatch: "linear-gradient(135deg,#b98a5c,#6d4a2c)" },
} as const;
export type Finish = keyof typeof FINISHES;

/** The finish a use is usually seen in. */
export const USUAL: Record<Use, Finish> = {
  offices: "glass",
  apartments: "concrete",
  hotel: "stone",
  retail: "bronze",
};

/**
 * Sizes in metres. Posts are the upright parts. Light ones hang in front of the floors and stop above the entrance;
 * heavy ones carry the building, and stand on the street.
 */
export type Frame = {
  slab: number;
  postEvery: number;
  postWidth: number;
  postDepth: number;
  heavy: boolean;
  /** How far the glass stands back from the edge of each floor. */
  back: number;
  /** How much of a mirror the glass is. */
  mirror: number;
};
export const FRAME: Record<Finish, Frame> = {
  glass: { slab: 0.3, postEvery: 1.5, postWidth: 0.06, postDepth: 0.3, heavy: false, back: 0.12, mirror: 0.2 },
  stone: { slab: 0.75, postEvery: 3.3, postWidth: 0.95, postDepth: 0.7, heavy: true, back: 0.55, mirror: 0.13 },
  concrete: { slab: 0.42, postEvery: 7.2, postWidth: 0.55, postDepth: 0.9, heavy: true, back: 1, mirror: 0.12 },
  bronze: { slab: 0.36, postEvery: 1.2, postWidth: 0.09, postDepth: 0.46, heavy: false, back: 0.4, mirror: 0.15 },
};
/** Homes and hotels have balconies, so their glass stands back at least this far. */
export const BALCONY_M: Partial<Record<Use, number>> = { apartments: 1.7, hotel: 1.3 };
