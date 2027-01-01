import { ASSUMPTIONS as A } from "../feasibility";

const share = (n: number) => `${Math.round(n * 1000) / 10} percent`;

/** SAMPLE planning notes, written for this demo. They describe how the calculator works, so answers can be checked. */
export const NOTES = [
  {
    id: "setback",
    title: "Setbacks",
    body: `Every building keeps ${A.setbackM} metres back from the plot edge. Narrow plots can lose most of their usable area this way. If nothing is left after the setback, the plot cannot be built on.`,
  },
  {
    id: "floor-area",
    title: "Floor area ratio",
    body: "The floor area ratio limits total floor area as a multiple of plot area. A ratio of 3 on a 1,000 square metre plot allows 3,000 square metres. Each district has its own ratio, height limit and ground coverage limit.",
  },
  {
    id: "best-use",
    title: "How the best use is chosen",
    body: "A use must pass four tests: it is allowed, it physically fits, it is worth more than it costs, and it leaves the highest land value of all the uses that pass. This is called highest and best use.",
  },
  {
    id: "land-value",
    title: "Land value",
    body: "Land value is the finished value of the building, minus build cost, design and permits, interest, selling costs and the developer's margin. It is the most a developer could pay for the land and still earn the margin.",
  },
  {
    id: "hotel",
    title: "Hotels",
    body: "Hotels cost the most to build and give the least usable space, because of lobbies, kitchens and service areas. They need high room rates to win, so they do best on the Palm, on the beach and in the centre. Hotels are not allowed in Jumeirah Village or Dubailand in these sample rules.",
  },
  {
    id: "offices",
    title: "Offices",
    body: `Office value depends on yearly rent, empty space and running costs. Offices gain the most after shops from a metro station within ${A.metroWalkM} metres. They are not allowed on the Palm, in Jumeirah, in Jumeirah Village or in Dubailand in these sample rules.`,
  },
  {
    id: "shops",
    title: "Shops",
    body: "Shops are limited to three floors, because few people shop above that. On plots that allow tall buildings, shops leave most of the allowed floor area unused, so they win mainly where only low buildings are allowed.",
  },
  {
    id: "apartments",
    title: "Apartments",
    body: `Apartments are valued by sale price per square metre. They are allowed in every district and use space well, with about ${share(A.efficiency.apartments)} of floor area sellable.`,
  },
  {
    id: "metro",
    title: "Metro stations",
    body: `A plot within ${A.metroWalkM} metres of a metro station, about a ten minute walk, gets a higher value: ${share(A.metroUplift.apartments)} for apartments, ${share(A.metroUplift.offices)} for offices, ${share(A.metroUplift.hotel)} for hotels and ${share(A.metroUplift.retail)} for shops. Distance is measured in a straight line from the plot edge.`,
  },
  {
    id: "height",
    title: "Tall buildings",
    body: `Above the ${A.highRiseFrom}th floor, build cost rises by ${share(A.highRisePerFloor)} for each extra floor, and building takes longer, which adds interest. Building the maximum height is not always the best choice.`,
  },
  {
    id: "data",
    title: "Where the data comes from",
    body: "Plot shapes and metro stations come from OpenStreetMap. They are land marked as construction, brownfield or greenfield, and are not official land registry plots. Many already have a project under way. Prices, costs and planning rules are sample values.",
  },
] as const;
