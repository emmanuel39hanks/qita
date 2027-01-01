import { Pause, Play, Sun } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import type { City } from "@/domain/planning/cities";
import type { SunTime } from "@/features/map/city";
import { daylight, sunAt, timeOn, type Season } from "@/features/map/sun";
import { clock } from "@/shared/lib/format";
import { Tabs } from "@/shared/ui/Tabs";

const SEASONS: { id: Season; label: string }[] = [
  { id: "june", label: "June" },
  { id: "december", label: "December" },
];
const AFTERNOON: SunTime = { season: "december", hour: 15.5 };
const STEP_H = 1 / 12;
const FRAME_MS = 80;

const placeOf = ({ home: [w, s, e, n], utc }: City) => ({ lng: (w + e) / 2, lat: (s + n) / 2, utc });

/** How long the shade of a 100 metre building is, in words. */
function shadeOf({ season, hour }: SunTime, city: City) {
  const { lng, lat, utc } = placeOf(city);
  const { altitude } = sunAt(timeOn(season, hour, utc), lng, lat);
  if (altitude <= 0) return "The sun is down";
  const length = Math.round(100 / Math.tan((altitude * Math.PI) / 180) / 10) * 10;
  return length > 900 ? "The sun is on the horizon" : `A 100 m tower shades ${length} m`;
}

type Props = { sun: SunTime | null; city: City; onChange: (sun: SunTime | null) => void };

/** Turns the sun on, and then moves it through the day. */
export function SunChoice({ sun, city, onChange }: Props) {
  return (
    <div className="flex items-start gap-x-5 gap-y-3 max-sm:flex-col">
      <button
        type="button"
        aria-pressed={sun !== null}
        onClick={() => onChange(sun ? null : AFTERNOON)}
        className={`flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium transition-colors ${sun ? "bg-[#f6c445] text-ink" : "bg-ink/6 hover:bg-ink/10"}`}
      >
        <Sun size={16} />
        Sun and shade
      </button>
      {sun ? (
        <SunSlider sun={sun} city={city} onChange={onChange} />
      ) : (
        <p className="py-2 text-[13px] text-muted">See where shadows fall, from sunrise to sunset.</p>
      )}
    </div>
  );
}

function SunSlider({ sun, city, onChange }: Omit<Props, "sun"> & { sun: SunTime }) {
  const [playing, setPlaying] = useState(false);
  const day = daylight(sun.season, placeOf(city));
  const step = useEffectEvent(() => {
    if (sun.hour >= day.to) setPlaying(false);
    else onChange({ ...sun, hour: Math.min(day.to, sun.hour + STEP_H) });
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => step(), FRAME_MS);
    return () => clearInterval(timer);
  }, [playing]);
  const play = () => {
    // The first time, show the whole day.
    if (!playing && (sun === AFTERNOON || sun.hour >= day.to)) onChange({ ...sun, hour: day.from });
    setPlaying(!playing);
  };
  const changeSeason = (season: Season) => {
    const { from, to } = daylight(season, placeOf(city));
    onChange({ season, hour: Math.min(to, Math.max(from, sun.hour)) });
  };
  return (
    <div className="w-full min-w-0 flex-1">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={play}
          aria-label={playing ? "Pause the day" : "Play the day"}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-white"
        >
          {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
        </button>
        <input
          type="range"
          aria-label="Time of day"
          aria-valuetext={clock(sun.hour)}
          min={day.from}
          max={day.to}
          step={STEP_H}
          value={sun.hour}
          onChange={(e) => {
            setPlaying(false);
            onChange({ ...sun, hour: Number(e.target.value) });
          }}
        />
        <span className="w-[64px] shrink-0 text-right text-[13px] font-semibold whitespace-nowrap tabular-nums">
          {clock(sun.hour)}
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-4 pl-1">
        <p className="text-xs text-muted tabular-nums">{shadeOf(sun, city)}</p>
        <div className="w-[170px]">
          <Tabs label="Month" tabs={SEASONS} value={sun.season} onChange={changeSeason} />
        </div>
      </div>
    </div>
  );
}
