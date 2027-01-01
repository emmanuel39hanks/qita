import type { Rules } from "../feasibility";

/**
 * SAMPLE planning rules and prices. They are rounded, made-up values chosen to
 * behave like a real market. They are not official zoning or market data.
 * A plot takes the rules of the nearest district centre.
 */
export type District = { id: string; name: string; centre: [number, number]; rules: Rules };

const mixed = ["apartments", "offices", "hotel", "retail"] as const;
const d = (
  id: string,
  name: string,
  centre: [number, number],
  far: number,
  maxFloors: number,
  coverage: number,
  homePrice: number,
  officeRent: number,
  roomRate: number,
  shopRent: number,
  allowed: Rules["allowed"] = [...mixed],
): District => ({
  id,
  name,
  centre,
  rules: { far, maxFloors, coverage, homePrice, officeRent, roomRate, shopRent, allowed },
});

export const DISTRICTS: District[] = [
  d("downtown", "Downtown and Business Bay", [55.2725, 25.1885], 9, 60, 0.6, 24500, 2050, 980, 3300),
  d("difc", "DIFC and Trade Centre", [55.2835, 25.217], 10, 60, 0.6, 24000, 2900, 900, 3200),
  d("port", "Port Rashid and Satwa", [55.262, 25.238], 3, 25, 0.55, 17500, 1200, 620, 2100),
  d("marina", "Dubai Marina and JLT", [55.144, 25.077], 8, 55, 0.55, 21500, 1500, 880, 2800),
  d("palm", "Palm Jumeirah", [55.138, 25.112], 2.5, 15, 0.45, 36000, 1600, 1750, 3000, [
    "apartments",
    "hotel",
    "retail",
  ]),
  d("jumeirah", "Jumeirah and Al Wasl", [55.236, 25.198], 1.8, 8, 0.5, 29000, 1700, 1300, 2900, [
    "apartments",
    "hotel",
    "retail",
  ]),
  d("barsha", "Al Barsha and Al Quoz", [55.208, 25.115], 2.5, 12, 0.6, 13000, 1250, 480, 2100),
  d("jvc", "Jumeirah Village", [55.209, 25.058], 3, 18, 0.55, 14200, 850, 420, 1500, ["apartments", "retail"]),
  d("hills", "Dubai Hills and Al Khail", [55.255, 25.108], 2.5, 18, 0.5, 20500, 1350, 620, 2300),
  d("meydan", "Meydan and Sobha Hartland", [55.308, 25.168], 3, 30, 0.5, 20000, 1150, 640, 1700),
  d("creek", "Creek Harbour and Festival City", [55.349, 25.209], 5, 45, 0.5, 21500, 1300, 690, 2100),
  d("deira", "Deira and Bur Dubai", [55.318, 25.262], 4, 20, 0.65, 11500, 1150, 430, 2400),
  d("airport", "Airport and Al Qusais", [55.385, 25.262], 2.5, 12, 0.6, 9500, 1150, 400, 1600),
  d("silicon", "Silicon Oasis and Academic City", [55.395, 25.12], 2.5, 14, 0.5, 9800, 950, 330, 1300),
  d("sports", "Sports City and Motor City", [55.222, 25.04], 2.5, 20, 0.5, 11500, 800, 360, 1250),
  d("south", "Jebel Ali and Dubai South", [55.13, 24.985], 2, 14, 0.5, 11000, 850, 380, 1200),
  d("dubailand", "Dubailand", [55.31, 25.06], 1.5, 8, 0.45, 12500, 700, 400, 1150, ["apartments", "retail"]),
];

const byId = new Map(DISTRICTS.map((x) => [x.id, x]));

export function getDistrict(id: string): District {
  const district = byId.get(id);
  if (!district) throw new Error(`Unknown district: ${id}`);
  return district;
}
