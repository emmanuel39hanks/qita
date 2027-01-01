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

/** Sizes in metres. Fins are the upright parts that run from the street to the roof. */
export type Frame = {
  slab: number;
  finEvery: number;
  finWidth: number;
  finDepth: number;
};
export const FRAME: Record<Finish, Frame> = {
  glass: { slab: 0.36, finEvery: 2, finWidth: 0.09, finDepth: 0.42 },
  stone: { slab: 0.95, finEvery: 4, finWidth: 1.05, finDepth: 0.75 },
  concrete: { slab: 0.5, finEvery: 8, finWidth: 0.6, finDepth: 0.9 },
  bronze: { slab: 0.42, finEvery: 1.1, finWidth: 0.16, finDepth: 0.6 },
};
/** How far the glass stands back from the edge of each floor. Homes and hotels have balconies there. */
export const BACK_M: Record<Use, number> = { offices: 0.55, apartments: 1.7, hotel: 1.3, retail: 0.9 };
