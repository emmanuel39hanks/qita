import { Eye, EyeOff } from "lucide-react";
import type { Position } from "geojson";
import type { PlotDetail } from "@/domain/plots";
import { landmarksFrom, screenSpot, type Landmark, type Look } from "@/features/map/look-out";
import { distance } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";
import { Button } from "@/shared/ui/Button";

const WINDS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
const facing = (bearing: number) => WINDS[Math.round(bearing / 45) % 8];

type Props = {
  plot: PlotDetail;
  floors: number;
  look: Look;
  from: Position;
  onTurn: (change: Partial<Look>) => void;
  onLeave: () => void;
};

/** What someone at the window can change: the floor, and which way they look. */
export function LookBar({ plot, floors, look, from, onTurn, onLeave }: Props) {
  const landmarks = landmarksFrom(from);
  return (
    <>
      {signsIn(look, landmarks).map((sign) => (
        <Sign key={sign.landmark.name} {...sign} floor={look.floor} />
      ))}
      <section
        aria-label="View from the building"
        className="rise absolute inset-x-0 bottom-6 z-30 mx-auto w-[min(660px,94vw)] rounded-[22px] bg-white p-4 shadow-card"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-[17px] font-semibold tracking-tight">
              Floor {look.floor} of {plotTitle(plot)}
            </h2>
            <p className="text-[13px] text-muted">Facing {facing(look.bearing)}. Drag the picture to look around.</p>
          </div>
          <Button tone="solid" onClick={onLeave}>
            Back to the map
          </Button>
        </div>
        <label className="mt-2 flex items-center gap-3 text-[13px] text-muted">
          Ground
          <input
            type="range"
            aria-label="Floor"
            aria-valuetext={`Floor ${look.floor}`}
            min={1}
            max={Math.max(2, floors)}
            value={look.floor}
            onChange={(e) => onTurn({ floor: Number(e.target.value) })}
          />
          Top
        </label>
        <div className="mt-2 flex gap-1.5 overflow-x-auto" role="group" aria-label="Look towards">
          {landmarks.map((l) => (
            <button
              key={l.name}
              type="button"
              onClick={() => onTurn({ bearing: l.bearing })}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink/6 px-3 py-1.5 text-[13px] hover:bg-ink/12"
            >
              <Seen from={look.seenFrom[l.name]} floor={look.floor} />
              {l.name} <span className="text-muted tabular-nums">{distance(l.distanceM)}</span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}

/** Undefined means we have not checked, because nobody has looked that way yet or it is too far off. */
function sightOf(from: number | undefined, floor: number) {
  if (from === undefined) return null;
  if (from === Infinity) return "Hidden by buildings";
  return floor >= from ? "In view" : `In view from floor ${from}`;
}

function Seen({ from, floor }: { from: number | undefined; floor: number }) {
  if (from === undefined) return null;
  return floor >= from ? (
    <Eye size={14} className="text-good" aria-label="In view" />
  ) : (
    <EyeOff size={14} className="text-muted" aria-label="Not in view from here" />
  );
}

type Placed = { landmark: Landmark; x: number; y: number; row: number; seenFrom: number | undefined };
const SIGN_W = 200;
const ROW_H = 56;

/** The landmarks in front of the window. Names that would cover each other go on taller poles. */
function signsIn(look: Look, landmarks: Landmark[]): Placed[] {
  const placed: Placed[] = [];
  for (const landmark of landmarks) {
    const spot = screenSpot(landmark.bearing, look, window.innerWidth, window.innerHeight);
    if (!spot) continue;
    const near = placed.filter((p) => Math.abs(p.x - spot.x) < SIGN_W).map((p) => p.row);
    let row = 0;
    while (near.includes(row)) row++;
    placed.push({ landmark, ...spot, row, seenFrom: look.seenFrom[landmark.name] });
  }
  return placed;
}

/** A name above the horizon, in the direction of the landmark. */
function Sign({ landmark, x, y, row, seenFrom, floor }: Placed & { floor: number }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 z-20 flex flex-col items-center"
      style={{ transform: `translate(${x}px, ${y}px) translate(-50%, -100%)` }}
    >
      <span className="rounded-2xl bg-white px-3 py-1.5 text-[13px] font-medium whitespace-nowrap shadow-card">
        {landmark.name} <span className="text-muted">{distance(landmark.distanceM)}</span>
        <span className="block text-center text-xs font-normal text-muted empty:hidden">
          {sightOf(seenFrom, floor)}
        </span>
      </span>
      <i className="w-px bg-ink/50" style={{ height: 64 + row * ROW_H }} />
    </div>
  );
}
