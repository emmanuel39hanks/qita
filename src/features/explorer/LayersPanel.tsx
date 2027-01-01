import type { Currency } from "@/domain/planning/cities";
import { ASSUMPTIONS } from "@/domain/feasibility";
import { legendFor, type ColorBy, type ViewOptions } from "@/features/map/view-options";
import { Dot } from "@/shared/ui/Dot";
import { Tabs } from "@/shared/ui/Tabs";

const COLOR_TABS: { id: ColorBy; label: string }[] = [
  { id: "use", label: "Best use" },
  { id: "value", label: "Value" },
  { id: "metro", label: "Metro" },
];
const SWITCHES = [
  ["metro", `Metro stations and ${ASSUMPTIONS.metroWalkM} m walk`],
  ["prices", "Price labels"],
  ["terrain", "Hills and terrain"],
] as const;

export function LayersPanel({
  view,
  currency,
  hasMetro,
  onChange,
  className,
}: {
  currency: Currency;
  hasMetro: boolean;
  view: ViewOptions;
  onChange: (v: ViewOptions) => void;
  className: string;
}) {
  const legend = legendFor(view.colorBy, currency);
  return (
    <section
      aria-label="Map layers"
      className={`rise z-20 w-[300px] rounded-[22px] bg-white p-4 shadow-sheet ${className}`}
    >
      <h2 className="mb-2 text-sm font-semibold">Colour plots by</h2>
      <Tabs
        label="Colour plots by"
        tabs={COLOR_TABS.filter((t) => hasMetro || t.id !== "metro")}
        value={view.colorBy}
        onChange={(colorBy) => onChange({ ...view, colorBy })}
      />
      <p className="mt-3 text-xs text-muted">{legend.title}</p>
      <ul className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
        {legend.items.map((i) => (
          <li key={i.label} className="flex items-center gap-2">
            <Dot color={i.color} />
            {i.label}
          </li>
        ))}
      </ul>
      <div className="mt-3 border-t border-line pt-2">
        {SWITCHES.filter(([key]) => hasMetro || key !== "metro").map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center justify-between py-1.5 text-[13.5px]">
            {label}
            <input
              type="checkbox"
              role="switch"
              checked={view[key]}
              onChange={(e) => onChange({ ...view, [key]: e.target.checked })}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className="h-[22px] w-9 rounded-full bg-ink/15 p-[3px] transition-colors peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink peer-focus-visible:ring-offset-2 after:block after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-[14px]"
            />
          </label>
        ))}
      </div>
    </section>
  );
}
