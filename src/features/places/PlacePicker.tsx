import { Check, ChevronDown } from "lucide-react";
import { CITIES, type City, type CityId } from "@/domain/planning/cities";
import type { Skyline } from "@/features/map/city";
import { EscButton, GrowingWindow, useGrowing } from "@/shared/ui/GrowingWindow";
import { SkylineDrawing } from "./SkylineDrawing";

const COUNTRIES: { name: string; cities: City[] }[] = [
  { name: "United Arab Emirates", cities: [CITIES.dubai] },
  { name: "Saudi Arabia", cities: [CITIES.riyadh, CITIES.jeddah] },
];
const SKYLINES: { id: Skyline; label: string; note: string }[] = [
  { id: "today", label: "Today", note: "The city as it is" },
  { id: "future", label: "If built", note: "What could fit each plot" },
  { id: "value", label: "Land value", note: "Taller means worth more" },
];

type Props = {
  city: City;
  /** How many plots each city has. */ counts: Partial<Record<CityId, number>>;
  skyline: Skyline;
  onCity: (id: CityId) => void;
  onSkyline: (s: Skyline) => void;
};

/** Where the map is, as a small photo. It grows into every place there is, and what to show standing there. */
export function PlacePicker({ city, counts, skyline, onCity, onSkyline }: Props) {
  const { open, show, hide, trigger, dialog, panel } = useGrowing();
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-label={`${city.name}. Change the place`}
        onClick={() => show(panel.current!.querySelector<HTMLElement>("[aria-current]"))}
        className={`card flex h-12 shrink-0 items-center gap-2.5 p-1.5 pr-3 text-[14.5px] font-medium transition-shadow hover:shadow-[0_0_0_1px_rgb(30_34_28/0.18)] ${open ? "invisible" : ""}`}
      >
        <Photo city={city} part className="size-9 rounded-[9px] *:object-[50%_30%]" />
        <span className="max-md:sr-only">{city.name}</span>
        <ChevronDown size={16} className="text-muted" />
      </button>

      <GrowingWindow
        label="Place"
        dialog={dialog}
        panel={panel}
        onHide={() => void hide()}
        className="top-4 max-h-[calc(100dvh-32px)] w-[min(740px,94vw)]"
      >
        <div className="max-h-[calc(100dvh-32px)] overflow-y-auto overscroll-contain p-3">
          <div data-enter className="flex items-center justify-between pb-3 pl-2">
            <h2 className="text-[17px] font-semibold tracking-tight">Where do you want to look?</h2>
            <EscButton onClick={() => void hide()} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {COUNTRIES.map((country) => (
              <section key={country.name} aria-label={country.name} className="rounded-[18px] bg-white p-2 shadow-card">
                <h3 data-enter className="px-2 pt-1 pb-2.5 text-[13px] text-muted">
                  {country.name}
                </h3>
                <div className="flex gap-2">
                  {country.cities.map((c) => (
                    <PlaceCard
                      key={c.id}
                      city={c}
                      count={counts[c.id]}
                      current={c.id === city.id}
                      onPick={() => void hide(() => c.id !== city.id && onCity(c.id))}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
          <div data-enter className="mt-3 rounded-[18px] bg-white p-2 shadow-card">
            <h3 className="px-2 pt-1 pb-2 text-[13px] text-muted">What stands there</h3>
            <div className="grid gap-1 sm:grid-cols-3">
              {SKYLINES.map(({ id, label, note }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={skyline === id}
                  onClick={() => void hide(() => id !== skyline && onSkyline(id))}
                  className="group flex items-center gap-3 rounded-[12px] p-2 text-left transition-colors hover:bg-ink/4 aria-pressed:bg-ink/6"
                >
                  <SkylineDrawing kind={id} />
                  <span>
                    <span className="block text-[14px] leading-tight font-medium">{label}</span>
                    <span className="block text-[12px] leading-snug text-muted">{note}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </GrowingWindow>
    </>
  );
}

type PlaceCardProps = { city: City; count: number | undefined; current: boolean; onPick: () => void };
/** The city itself, with its plots on a small map in the corner. */
const PlaceCard = ({ city, count, current, onPick }: PlaceCardProps) => (
  <button
    type="button"
    aria-current={current || undefined}
    onClick={onPick}
    className="group relative min-w-0 flex-1 rounded-[13px] text-left transition-[scale] duration-200 active:scale-[0.98]"
  >
    <Photo city={city} part={current} className="h-[clamp(170px,36dvh,290px)] w-full rounded-[13px]" />
    <span
      data-enter
      className="absolute inset-0 flex items-end justify-between gap-2 rounded-[13px] bg-linear-to-t from-black/70 via-black/20 via-38% to-transparent to-60% p-2.5 pl-3.5 text-white"
    >
      <span className="min-w-0 pb-1">
        <span className="block text-[19px] leading-tight font-semibold tracking-tight">{city.name}</span>
        <span className="block truncate text-[12.5px] text-white/85 tabular-nums">
          {count ? `${count} plots` : " "}
        </span>
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element -- already the right size */}
      <img
        src={`/places/${city.id}-map.webp`}
        alt=""
        draggable={false}
        className="size-12 shrink-0 rounded-[10px] border-[1.5px] border-white/90 object-cover"
      />
    </span>
    <span
      aria-hidden
      className="absolute inset-0 rounded-[13px] transition-shadow ring-inset group-hover:ring-2 group-hover:ring-white/70 group-aria-[current]:ring-[3px] group-aria-[current]:ring-brand"
    />
    {current && (
      <span
        data-enter
        className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-brand text-white"
      >
        <Check size={14} strokeWidth={3} aria-label="You are here" />
      </span>
    )}
  </button>
);

/** The photographers are named in public/places/README.md. */
const Photo = ({ city, part, className }: { city: City; part: boolean; className: string }) => (
  <span data-part={part ? "photo" : undefined} className={`block shrink-0 overflow-hidden bg-[#dfe3de] ${className}`}>
    {/* eslint-disable-next-line @next/next/no-img-element -- already the right size, and the same file in both places */}
    <img
      src={`/places/${city.id}.webp`}
      alt=""
      draggable={false}
      className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
    />
  </span>
);
