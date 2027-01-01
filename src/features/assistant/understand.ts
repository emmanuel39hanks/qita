import type { Show } from "@/contracts/assistant";
import { ASSUMPTIONS, type Use } from "@/domain/feasibility";
import type { CityId } from "@/domain/planning/cities";
import { DISTRICTS } from "@/domain/planning/districts";
import { LARGE_M2, SMALL_M2, type PlotFilter } from "@/domain/plots";

export type WordKind = Use | "place" | "size" | "value" | "metro" | "scene";
/** A stretch of the text that means something. */
export type Word = { from: number; to: number; kind: WordKind };
export type Understood = Show & {
  words: Word[];
  /** Every word was understood, so there is nothing left for a language model to work out. */ complete: boolean;
  /** "Only", "also" and so on: it builds on what is already shown. */ follows: boolean;
};

const MORE = "over|above|at least|more than|bigger than|larger than|minimum|min|>=?";
const LESS = "under|below|at most|less than|smaller than|cheaper than|up to|within|maximum|max|<=?";
const NUMBER = String.raw`(\d[\d,]*(?:\.\d+)?)`;
const M2 = String.raw`(?:m2|m²|sqm|sq\.? ?m|square met(?:er|re)s?)(?!\w)`;
const MONEY = "aed|sar|dhs?|dirhams?|riyals?";
const METRO = String.raw`(?:metro|subway|station)(?: stations?)?s?\b`;
const SCALE: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9 };
/** "50", "5k", "1.2 billion". Only the first letter of the unit matters. */
const amount = (digits: string, unit = "") => Number(digits.replaceAll(",", "")) * (SCALE[unit[0]] ?? 1);
const re = (source: string) => new RegExp(source, "g");

const USE_WORDS: [Use, string][] = [
  ["hotel", "hotels?|resorts?"],
  ["offices", "offices?|workspaces?"],
  ["apartments", "apartments?|flats?|homes?|housing|residential"],
  ["retail", "shops?|stores?|retail|malls?"],
];
const CITY_WORDS: [CityId, string][] = [
  ["dubai", "dubai|uae|emirates"],
  ["riyadh", "riyadh|saudi(?: arabia)?|ksa"],
  ["jeddah", "jeddah|jiddah"],
];
/** What people call a district, longest first, so "Jumeirah Village" is not read as "Jumeirah". */
const NICKNAMES: [string, string][] = [
  ["the palm", "palm"],
  ["jvc", "jvc"],
];
export const DISTRICT_NAMES: { said: string; name: string }[] = [
  ...DISTRICTS.flatMap(({ name }) => {
    const parts = name.split(" and ");
    return [name, ...parts, ...parts.map((p) => p.replace(/^(Al|As|Ar|An) /, ""))].map((said) => ({ said, name }));
  }),
  ...NICKNAMES.map(([said, id]) => ({ said, name: DISTRICTS.find((d) => d.id === id)!.name })),
].sort((a, b) => b.said.length - a.said.length);

const FILLER = new Set(
  `a all also an and any are as at best by can find for from get give go here i in is it just land lands let list
  located looking map me near need now of on one ones only or parcel parcels please plot plots price priced see show
  site sites some take than that the them then there these to us value valued want where which with worth`.split(/\s+/),
);
const QUESTION =
  /^\s*(why|how|what|what's|whats|is|are|can|could|should|does|do|will|would|explain|tell|who|when)\b|\?/;
const FOLLOWS = /^\s*(only|just|also|and|but|plus|of (?:these|those))\b/;

type Rule = [WordKind, RegExp, (found: Understood, groups: string[]) => void];
const limit = (f: PlotFilter, key: "AreaM2" | "LandValue", less: boolean, n: number) => {
  f[`${less ? "max" : "min"}${key}`] = n;
};
const RULES: Rule[] = [
  [
    "size",
    re(String.raw`\b(?:between |from )?${NUMBER} ?(?:and|to|-|–) ?${NUMBER} ?${M2}`),
    ({ filter }, [low, high]) => Object.assign(filter, { minAreaM2: amount(low), maxAreaM2: amount(high) }),
  ],
  [
    "size",
    re(String.raw`(?:(${MORE}) |(${LESS}) )?${NUMBER} ?(k)? ?${M2}`),
    ({ filter }, [, less, n, unit]) => limit(filter, "AreaM2", !!less, amount(n, unit)),
  ],
  [
    "metro",
    re(
      String.raw`(?:(?:${LESS}) )?${NUMBER} ?(km|m|met(?:er|re)s?)\b(?: walk)? ?(?:of|from|to)? ?(?:the |a |any )?${METRO}`,
    ),
    ({ filter }, [n, unit]) => (filter.maxMetroM = Number(n.replaceAll(",", "")) * (unit === "km" ? 1000 : 1)),
  ],
  [
    "metro",
    re(String.raw`\b(?:near|close to|next to|by|beside|walking distance (?:of|to|from)) (?:the |a |any )?${METRO}`),
    ({ filter }) => (filter.maxMetroM = ASSUMPTIONS.metroWalkM),
  ],
  [
    "value",
    re(
      String.raw`(?:(${MORE}) |(${LESS}) )(?:(?:${MONEY}) ?)?${NUMBER} ?(k|thousand|million|mn|m|billion|bn|b)\b(?: ?(?:${MONEY})\b)?`,
    ),
    ({ filter }, [, less, n, unit]) => limit(filter, "LandValue", !!less, amount(n, unit)),
  ],
  [
    "scene",
    re(
      String.raw`\b(?:as it could be built|as it could be|if (?:it (?:was|were) )?(?:all |fully )?built|fully built)\b`,
    ),
    (found) => (found.skyline = "future"),
  ],
  ["scene", re(String.raw`\bland value in 3d\b|\bvalue towers\b`), (found) => (found.skyline = "value")],
  ["scene", re(String.raw`\bas it is(?: today)?\b|\btoday\b`), (found) => (found.skyline = "today")],
  [
    "scene",
    re(
      String.raw`\b(?:sun(?:light)?|shade|shadows?)(?: and (?:shade|shadows?))?(?: at (?:(noon)|(\d{1,2})(?::(\d\d))?(?: ?(am|pm))?))?(?: in (june|summer|december|winter))?\b`,
    ),
    (found, [noon, hour, minutes, half, month]) => {
      const typed = noon ? 12 : hour ? Number(hour) % (half ? 12 : 24) : 16;
      // Without "am" or "pm", one to six o'clock is the afternoon.
      const later = half === "pm" || (!half && typed >= 1 && typed <= 6) ? 12 : 0;
      const at = typed + (noon ? 0 : later) + Number(minutes ?? 0) / 60;
      found.sun = { season: month === "june" || month === "summer" ? "june" : "december", hour: Math.min(at, 24) };
    },
  ],
  [
    "value",
    re(
      String.raw`\b(?:most valuable|most expensive|highest[- ]value|priciest|best|top)(?! (?:for|as|use))(?: (?:plot|site|land|one))?\b`,
    ),
    (found) => (found.best = true),
  ],
  ...USE_WORDS.map(([use, words]): Rule => [
    use,
    re(String.raw`\b(?:${words})\b`),
    ({ filter }) => (filter.uses = [...new Set([...(filter.uses ?? []), use])]),
  ]),
  ...DISTRICT_NAMES.map(({ said, name }): Rule => [
    "place",
    re(String.raw`\b${said.toLowerCase()}\b`),
    ({ filter }) => {
      filter.district = name;
      filter.city = DISTRICTS.find((d) => d.name === name)!.city;
    },
  ]),
  ...CITY_WORDS.map(([city, words]): Rule => [
    "place",
    re(String.raw`\b(?:${words})\b`),
    ({ filter }) => (filter.city ??= city),
  ]),
  ["size", re(String.raw`\b(?:large|big|huge)\b`), ({ filter }) => (filter.minAreaM2 ??= LARGE_M2)],
  ["size", re(String.raw`\bsmall\b`), ({ filter }) => (filter.maxAreaM2 ??= SMALL_M2)],
];

/** Reads a request as it is typed, without a server. What it cannot read is left for the language model. */
export function understand(text: string): Understood {
  const found: Understood = {
    filter: {},
    skyline: null,
    sun: null,
    best: false,
    words: [],
    complete: false,
    follows: false,
  };
  let rest = text.toLowerCase();
  // Each letter must keep its place, and a few capitals become two letters.
  if (rest.length !== text.length || QUESTION.test(rest)) return found;
  found.follows = FOLLOWS.test(rest);
  for (const [kind, pattern, apply] of RULES)
    rest = rest.replace(pattern, (all: string, ...args: unknown[]) => {
      const at = args.findIndex((a) => typeof a === "number");
      const from = args[at] as number;
      apply(found, args.slice(0, at) as string[]);
      found.words.push({ from, to: from + all.length, kind });
      return "\u0000".repeat(all.length);
    });
  found.words.sort((a, b) => a.from - b.from);
  const unknown = (rest.match(/[^\s\u0000.,!'"()]+/g) ?? []).filter((w) => !FILLER.has(w));
  found.complete = found.words.length > 0 && !unknown.length;
  return found;
}
