import type { Rules } from "../feasibility";
import { CITIES, type CityId } from "./cities";

/**
 * SAMPLE planning rules and prices. They are rounded, made-up values chosen to
 * behave like a real market. They are not official zoning or market data.
 * A plot takes the rules of the nearest district centre.
 */
export type District = { id: string; name: string; city: CityId; centre: [number, number]; rules: Rules };

const mixed = ["apartments", "offices", "hotel", "retail"] as const;
const inCity =
  (city: CityId) =>
  (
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
  ): District => {
    const { currency, costIndex } = CITIES[city];
    return {
      id,
      name,
      city,
      centre,
      rules: { far, maxFloors, coverage, homePrice, officeRent, roomRate, shopRent, allowed, currency, costIndex },
    };
  };
const d = inCity("dubai");
const r = inCity("riyadh");
const j = inCity("jeddah");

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

  r("kafd", "King Abdullah Financial District", [46.6405, 24.7645], 8, 60, 0.55, 15500, 2700, 960, 2300),
  r("olaya", "Al Olaya and As Sulaimaniyah", [46.684, 24.697], 6, 40, 0.6, 12800, 2100, 740, 2200),
  r("hittin", "Hittin and Al Malqa", [46.6, 24.785], 3, 15, 0.5, 16000, 1400, 560, 1650),
  r("diriyah", "Diriyah", [46.572, 24.737], 2, 8, 0.45, 15500, 1400, 1500, 2200),
  r("sahafah", "As Sahafah and Al Yasmin", [46.645, 24.82], 3, 15, 0.5, 11800, 1650, 520, 1650),
  r("narjis", "Al Narjis and Al Arid", [46.665, 24.885], 2.5, 12, 0.5, 12200, 950, 400, 1200),
  r("park", "King Salman Park", [46.727, 24.727], 4, 25, 0.5, 17000, 1450, 800, 1700),
  r("qurtubah", "Qurtubah and Ghirnatah", [46.745, 24.8], 3, 16, 0.55, 10200, 1500, 460, 1400),
  r("rawdah", "Ar Rawdah and An Nahdah", [46.78, 24.735], 2.5, 12, 0.55, 10800, 950, 380, 1250),
  r("malaz", "Al Malaz and Al Batha", [46.728, 24.655], 3.5, 16, 0.6, 8600, 1000, 400, 1900),
  r("irqah", "Irqah and the Diplomatic Quarter", [46.605, 24.685], 2.5, 12, 0.5, 14800, 1450, 640, 1500),
  r("laban", "Dhahrat Laban and Tuwaiq", [46.55, 24.625], 2, 10, 0.55, 9800, 700, 320, 950),
  r("shifa", "Ash Shifa and Al Aziziyah", [46.715, 24.56], 2, 10, 0.55, 7900, 700, 300, 1250),
  r("east", "East Riyadh", [46.88, 24.76], 2, 10, 0.55, 9600, 750, 320, 900),

  j("shati", "Ash Shati and the Corniche", [39.112, 21.6], 6, 45, 0.5, 18500, 1400, 880, 1900),
  j("hamra", "Al Hamra and Ar Ruwais", [39.163, 21.528], 4, 30, 0.55, 12500, 1350, 800, 1900),
  j("balad", "Al Balad", [39.187, 21.485], 2.5, 10, 0.65, 8800, 950, 560, 2300),
  j("andalus", "Al Andalus and Ar Rawdah", [39.152, 21.565], 3.5, 20, 0.55, 10500, 1500, 520, 1700),
  j("salamah", "As Salamah and Az Zahra", [39.152, 21.592], 3, 15, 0.55, 11600, 1050, 420, 1300),
  j("obhur", "Obhur and the north coast", [39.1, 21.735], 4, 40, 0.45, 15500, 950, 700, 1300),
  j("hamdaniyah", "Al Hamdaniyah and the airport", [39.19, 21.745], 2, 10, 0.5, 9400, 750, 360, 900),
  j("safa", "As Safa and Al Marwah", [39.208, 21.6], 2.5, 12, 0.6, 8200, 800, 340, 1500),
  j("south-jeddah", "South Jeddah", [39.215, 21.4], 2, 10, 0.55, 8400, 650, 300, 850),
];

/** The districts of one city, by name. */
export const districtsOf = (city: CityId) =>
  DISTRICTS.filter((x) => x.city === city).sort((a, b) => a.name.localeCompare(b.name));

const byId = new Map(DISTRICTS.map((x) => [x.id, x]));

export function getDistrict(id: string): District {
  const district = byId.get(id);
  if (!district) throw new Error(`Unknown district: ${id}`);
  return district;
}
