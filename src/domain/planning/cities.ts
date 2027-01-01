export const CITY_IDS = ["dubai", "riyadh", "jeddah"] as const;
export type CityId = (typeof CITY_IDS)[number];
export type Currency = "AED" | "SAR";
/** West, south, east, north, in degrees. */
export type Box = [number, number, number, number];

export type City = {
  id: CityId;
  name: string;
  country: string;
  currency: Currency;
  currencyName: string;
  timeZone: string;
  /** Hours ahead of UTC, all year. */ utc: number;
  /** Sample build cost against the base cost, which is for Dubai. Also turns dirhams into riyals. */ costIndex: number;
  /** Roughly how high the city lies above the sea, in metres. */ ground: number;
  /** Where the plots are, for the first view. */ home: Box;
  /** How far out a drawn plot may be. */ area: Box;
};

const SAUDI = {
  country: "Saudi Arabia",
  currency: "SAR",
  currencyName: "Saudi riyal",
  timeZone: "Asia/Riyadh",
  utc: 3,
} as const;

export const CITIES: Record<CityId, City> = {
  dubai: {
    id: "dubai",
    name: "Dubai",
    country: "United Arab Emirates",
    currency: "AED",
    currencyName: "UAE dirham",
    timeZone: "Asia/Dubai",
    utc: 4,
    costIndex: 1,
    ground: 0,
    home: [55.11, 24.97, 55.44, 25.27],
    area: [54.85, 24.75, 55.65, 25.4],
  },
  riyadh: {
    ...SAUDI,
    id: "riyadh",
    name: "Riyadh",
    costIndex: 0.9,
    ground: 560,
    home: [46.52, 24.54, 46.88, 24.93],
    area: [46.3, 24.35, 47.1, 25.15],
  },
  jeddah: {
    ...SAUDI,
    id: "jeddah",
    name: "Jeddah",
    costIndex: 0.85,
    ground: 0,
    home: [39.08, 21.36, 39.28, 21.81],
    area: [38.95, 21.15, 39.45, 22.0],
  },
};

export const isCity = (id: string | null): id is CityId => CITY_IDS.includes(id as CityId);
export const currencyOf = ({ city }: { city: CityId }) => CITIES[city].currency;

/** The city a point is in, or null when it is outside all of them. */
export const cityAt = ([lng, lat]: number[]): City | null =>
  Object.values(CITIES).find(({ area: [w, s, e, n] }) => lng >= w && lng <= e && lat >= s && lat <= n) ?? null;
