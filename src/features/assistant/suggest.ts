import type { Use } from "@/domain/feasibility";
import { CITIES, CITY_IDS, type CityId } from "@/domain/planning/cities";
import { isEmptyFilter, matchesFilter, type PlotFilter, type PlotPoint } from "@/domain/plots";
import { DISTRICT_NAMES, understand, type Understood } from "./understand";

export type Suggestion = {
  text: string;
  /** What it would do, or null for a question the language model answers. */ does: Understood | null;
  /** The plots it would show. Empty when it does not filter. */ found: PlotPoint[];
};
export type Setting = {
  plots: PlotPoint[];
  city: CityId;
  /** What the map shows now. */ showing: PlotFilter;
  /** The open plot, if there is one. */ plot: { title: string; best: Use | null } | null;
};
type Part = "uses" | "metro" | "size" | "value" | "place";

const MOST = 5;
const USE_NOUNS = ["hotels", "apartments", "offices", "shops"];
const SIZES = ["over 5,000 m²", "over 10,000 m²", "under 2,000 m²"];
const QUESTIONS = [
  "How is land value worked out?",
  "Does building higher cost more?",
  "What is left out of the numbers?",
];

/** The filter a request would leave on the map. "Only" and "also" keep what is there already. */
export function filterAfter({ filter, follows }: Understood, { city, showing }: Pick<Setting, "city" | "showing">) {
  const moved = filter.city && filter.city !== city;
  return { ...(follows && !moved ? showing : {}), ...filter, city: filter.city ?? city };
}

/** What someone is likely to be typing. Each one finds something, and says how much. */
export function suggest(text: string, setting: Setting): Suggestion[] {
  const { plots, city, plot } = setting;
  const typed = text.replace(/^\s+/, "");
  if (!typed.trim()) return ideas(setting);

  const here = plots.filter((p) => p.city === (understand(typed).filter.city ?? city));
  const phrases = phrasesFor(here, understand(typed).filter.city ?? city);
  const all = Object.values(phrases).flat();
  const whole = [
    ...CITY_IDS.flatMap((id) => [
      `${CITIES[id].name} as it could be built`,
      `The most valuable plot in ${CITIES[id].name}`,
    ]),
    "Land value in 3D",
    "Shadows at 5 pm in December",
    "Sun at noon in June",
    ...(plot ? questionsAbout(plot) : []),
    ...QUESTIONS,
  ];

  const said: string[] = whole.filter((w) => w.toLowerCase().startsWith(typed.toLowerCase()));
  // Finish the words at the end, the longest stretch first, so "hotels near a m" becomes "hotels near a metro".
  const starts = [...typed.matchAll(/(?<=^|\s)\S/g)].map((m) => m.index);
  for (const at of starts) {
    const end = typed.slice(at).toLowerCase();
    const fits = all.filter((p) => p.toLowerCase().startsWith(end) || p.toLowerCase().startsWith(`in ${end}`));
    if (fits.length) {
      said.push(...fits.map((p) => typed.slice(0, at) + p));
      break;
    }
  }
  // Then say more, one thing of each kind that is not in the request yet.
  const first = said.find((s) => understand(s).complete);
  const base = understand(typed).complete ? typed.trimEnd() : (first ?? typed);
  const now = understand(base);
  if (now.complete && !now.sun && !now.skyline && !now.best) {
    const used = partsOf(now.filter);
    const busiest = phrases.place.filter((p, i, list) => list.findIndex((q) => samePlace(p, q)) === i);
    const more = (["metro", "place", "size", "value"] as const).filter((p) => !used.has(p));
    for (const turn of [0, 1])
      for (const part of more) {
        const phrase = part === "place" ? busiest[turn] : phrases[part][turn];
        if (phrase) said.push(`${base} ${phrase}`);
      }
  }

  const before = filtered(now, setting)?.length;
  /** Two wordings of the same request count as one. */
  const seen = new Set<string>();
  const out: Suggestion[] = [];
  for (const s of said) {
    if (out.length === MOST) break;
    const does = understand(s);
    const meaning = does.complete ? JSON.stringify([does.filter, does.skyline, does.sun, does.best]) : s;
    if (seen.has(meaning)) continue;
    seen.add(meaning);
    if (!does.complete) {
      if (QUESTIONS.includes(s) || s.endsWith("?")) out.push({ text: s, does: null, found: [] });
      continue;
    }
    const found = filtered(does, setting);
    // A suggestion must find something, and change something.
    if (found && (!found.length || (found.length === before && s.length > base.length && s.startsWith(base)))) continue;
    out.push({ text: s, does, found: found ?? [] });
  }
  return out;
}

/** The plots a request would show, or null when it does not filter them. */
export function filtered(does: Understood, setting: Setting): PlotPoint[] | null {
  if (isEmptyFilter(does.filter)) return null;
  const after = filterAfter(does, setting);
  return setting.plots.filter((p) => matchesFilter(p, after));
}

/** Ways to cut down what was just found, each of them still finding something. */
export function narrower(filter: PlotFilter, setting: Setting): Suggestion[] {
  const city = filter.city ?? setting.city;
  const after = { ...setting, city, showing: filter };
  const now = setting.plots.filter((p) => matchesFilter(p, filter));
  const phrases = phrasesFor(now, city);
  const used = partsOf(filter);
  return (["metro", "place", "size", "value"] as const)
    .filter((part) => !used.has(part))
    .flatMap((part) => {
      const text = `only ${phrases[part][0]}`;
      const does = understand(text);
      const found = filtered(does, after) ?? [];
      return found.length && found.length < now.length ? [{ text, does, found }] : [];
    })
    .slice(0, 3);
}

const samePlace = (a: string, b: string) => understand(a).filter.district === understand(b).filter.district;

const partsOf = (f: PlotFilter) =>
  new Set<Part>([
    ...(f.uses?.length ? (["uses"] as const) : []),
    ...(f.maxMetroM != null ? (["metro"] as const) : []),
    ...(f.minAreaM2 != null || f.maxAreaM2 != null ? (["size"] as const) : []),
    ...(f.minLandValue != null || f.maxLandValue != null ? (["value"] as const) : []),
    ...(f.district ? (["place"] as const) : []),
  ]);

function phrasesFor(here: PlotPoint[], city: CityId): Record<Part, string[]> {
  const count = new Map<string, number>();
  for (const p of here) count.set(p.district, (count.get(p.district) ?? 0) + 1);
  const long = ({ said }: { said: string }) => Number(said.includes(" and "));
  // The busiest first, and what people say before the official name.
  const places = DISTRICT_NAMES.filter((d) => count.has(d.name)).sort(
    (a, b) => count.get(b.name)! - count.get(a.name)! || long(a) - long(b),
  );
  const { currency } = CITIES[city];
  return {
    uses: USE_NOUNS,
    metro: ["near a metro", "within 400 m of a metro"],
    place: [...places.map((d) => `in ${d.said}`), ...CITY_IDS.map((id) => `in ${CITIES[id].name}`)],
    size: SIZES,
    value: [`over ${currency} 100M`, `under ${currency} 50M`, `over ${currency} 1B`],
  };
}

const IS: Record<Use, string> = {
  apartments: "are apartments",
  offices: "are offices",
  hotel: "is a hotel",
  retail: "are shops",
};
const questionsAbout = ({ best }: NonNullable<Setting["plot"]>) => [
  ...(best ? [`Why ${IS[best]} the best use here?`] : []),
  `Why not ${best === "hotel" ? "offices" : "a hotel"} here?`,
  "What would it cost to build here?",
];

/** Where to start when nothing is typed: about the open plot, or the busiest things this city has. */
function ideas(setting: Setting): Suggestion[] {
  const { plots, city, plot } = setting;
  if (plot) return [...questionsAbout(plot), QUESTIONS[0]].map((text) => ({ text, does: null, found: [] }));
  const here = plots.filter((p) => p.city === city);
  const name = CITIES[city].name;
  const nearMetro = here.some((p) => p.metroM !== null);
  return [
    nearMetro ? "Large plots near a metro" : "Large plots for apartments",
    `Hotels over ${CITIES[city].currency} 100M`,
    `The most valuable plot in ${name}`,
    `${name} as it could be built`,
    "Shadows at 5 pm in December",
  ].map((text) => {
    const does = understand(text);
    return { text, does, found: filtered(does, setting) ?? [] };
  });
}
