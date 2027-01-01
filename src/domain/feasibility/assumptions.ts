/** SAMPLE assumptions, in square metres. Build costs are in AED, and each city has an index that turns them into its own. After a change, run `pnpm db:seed`, because each plot is stored with its best use. */
export const ASSUMPTIONS = {
  efficiency: { apartments: 0.82, offices: 0.8, hotel: 0.66, retail: 0.7 },
  buildCost: { apartments: 5200, offices: 5000, hotel: 8200, retail: 4600 },
  useMaxFloors: { apartments: 60, offices: 50, hotel: 40, retail: 3 },
  /** Building higher costs more: added for each floor above this one. */
  highRiseFrom: 20,
  highRisePerFloor: 0.008,
  sellingCost: 0.05,
  /** Design, permits and contingency, as a share of build cost. */
  softCost: 0.16,
  /** Interest on build and soft cost, drawn evenly over the build. */
  interest: 0.07,
  developerMargin: 0.15,
  officeVacancy: 0.1,
  officeRunning: 0.18,
  officeYield: 0.08,
  shopVacancy: 0.08,
  shopRunning: 0.15,
  shopYield: 0.0775,
  roomM2: 38, // net area per room
  occupancy: 0.74,
  hotelProfitShare: 0.38,
  hotelYield: 0.08,
  /** Kept clear inside the plot edge, in metres. */
  setbackM: 5,
  metroWalkM: 800,
  metroUplift: { apartments: 0.06, offices: 0.1, hotel: 0.08, retail: 0.12 },
} as const;
