import { Plus, X } from "lucide-react";

const PEEK = 3;
/** How each picture sits in the folder, and where it goes when the folder is pointed at. The last one is in front. */
const TILT = [
  "-rotate-3 group-hover:-translate-x-2.5 group-hover:-translate-y-6 group-hover:-rotate-8",
  "rotate-2 group-hover:-translate-y-8",
  "-rotate-1 group-hover:translate-x-2.5 group-hover:-translate-y-5 group-hover:rotate-5",
];
const SPRING = "duration-250 ease-[cubic-bezier(.2,1.25,.3,1)]";

/** The back has its tab on the right, the front on the left. Both are drawn 230 wide. */
const BACK =
  "M18 16H112C126 16 126 4 140 4H212A18 18 0 0 1 230 22V154A18 18 0 0 1 212 172H18A18 18 0 0 1 0 154V34A18 18 0 0 1 18 16Z";
const FRONT =
  "M18 0H86C102 0 102 16 118 16H212A18 18 0 0 1 230 34V110A18 18 0 0 1 212 128H18A18 18 0 0 1 0 110V18A18 18 0 0 1 18 0Z";
const FRONT_MASK = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 230 128' preserveAspectRatio='none'><path d='${FRONT}'/></svg>`)}") 0 0 / 100% 100%`;

type Props = {
  name: string;
  count: string;
  /** Tints the glass. */ color: string;
  /** What looks out above the front. The newest goes last. */ items: React.ReactNode[];
  open: boolean;
  onToggle: () => void;
  /** A way to add to the folder without opening it. */ add?: { label: string; onClick: () => void };
  style?: React.CSSProperties;
};

/** A folder of tinted glass. Its pictures lift when it is pointed at, and leave when it opens. */
export function Folder({ name, count, color, items, open, onToggle, add, style }: Props) {
  // An empty folder holds a blank sheet.
  const peek = items.length ? items.slice(-PEEK) : [<span key="blank" className="block size-full bg-white" />];
  const round = "grid size-9 place-items-center rounded-full";
  const glass = (amount: number) => `color-mix(in srgb, ${color} ${amount}%, white)`;
  return (
    <div className="drop group relative aspect-[230/172] w-full" style={style}>
      <svg viewBox="0 0 230 172" aria-hidden className="absolute inset-0 size-full overflow-visible">
        <path
          d={BACK}
          fill={glass(38)}
          className="stroke-ink group-has-[[aria-expanded]:focus-visible]:stroke-[2.5]"
          strokeWidth={0}
        />
      </svg>
      {peek.map((item, i) => (
        <div
          key={i}
          aria-hidden
          className={`absolute inset-x-[7%] top-[13%] h-[66%] overflow-hidden rounded-xl border-2 border-white transition-[rotate,translate,opacity] ${SPRING} ${TILT[i + PEEK - peek.length]} ${open ? "opacity-0" : ""}`}
        >
          {item}
        </div>
      ))}
      <div
        className={`absolute inset-x-0 bottom-0 h-[74.4%] origin-bottom transition-transform ${SPRING} ${open ? "[transform:perspective(520px)_rotateX(-16deg)]" : "group-hover:[transform:perspective(520px)_rotateX(-11deg)]"}`}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${name}, ${count}`}
          onClick={onToggle}
          className="absolute inset-0 text-left outline-none! backdrop-blur-[9px] backdrop-saturate-150"
          style={{ mask: FRONT_MASK }}
        >
          <svg viewBox="0 0 230 128" aria-hidden className="absolute inset-0 size-full">
            <defs>
              <linearGradient id={`front-${name}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
                <stop offset="0.55" stopColor={glass(14)} stopOpacity="0.72" />
                <stop offset="1" stopColor={glass(30)} stopOpacity="0.9" />
              </linearGradient>
            </defs>
            <path d={FRONT} fill={`url(#front-${name})`} stroke="#fff" strokeOpacity="0.9" strokeWidth="2.4" />
          </svg>
          <span className="absolute bottom-[11%] left-[7%]">
            <span className="block text-[15px] font-semibold tracking-tight">{name}</span>
            <span className="block text-[12.5px] text-ink/70">{count}</span>
          </span>
        </button>
        <span className="absolute right-[5.5%] bottom-[10%]">
          {open ? (
            <span aria-hidden className={`${round} pointer-events-none bg-white/80`}>
              <X size={16} />
            </span>
          ) : (
            add && (
              <button
                type="button"
                aria-label={add.label}
                title={add.label}
                onClick={add.onClick}
                className={`${round} bg-ink text-white transition-transform hover:scale-110 active:scale-95`}
              >
                <Plus size={17} />
              </button>
            )
          )}
        </span>
      </div>
    </div>
  );
}
