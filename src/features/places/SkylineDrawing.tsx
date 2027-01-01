import type { Skyline } from "@/features/map/city";
import { VALUE_STEPS } from "@/features/map/view-options";
import { USE_COLOR } from "@/shared/lib/format";

type Box = { x: number; h: number; color: string };
const GREY = "#c9ccc5";
const BOXES: Record<Skyline, Box[]> = {
  today: [
    { x: 4, h: 9, color: GREY },
    { x: 34, h: 13, color: GREY },
  ],
  future: [
    { x: 4, h: 9, color: GREY },
    { x: 19, h: 24, color: USE_COLOR.apartments },
    { x: 34, h: 13, color: GREY },
  ],
  value: [
    { x: 4, h: 7, color: VALUE_STEPS[1].color },
    { x: 19, h: 25, color: VALUE_STEPS[3].color },
    { x: 34, h: 15, color: VALUE_STEPS[2].color },
  ],
};
const WIDE = 11;
const DEEP = 4;

/** Three plots in a row: two with a building, and one that is still empty. */
export const SkylineDrawing = ({ kind }: { kind: Skyline }) => (
  <svg viewBox="0 0 52 38" className="h-[38px] w-[52px] shrink-0" aria-hidden>
    <path d="M0 34 h52" stroke="#dfe1dc" strokeWidth={1.5} strokeLinecap="round" />
    {kind === "today" && (
      <rect x={19.75} y={27.5} width={WIDE} height={6} rx={1} fill="none" stroke="#b4b8b0" strokeDasharray="2 2" />
    )}
    {BOXES[kind].map(({ x, h, color }) => (
      <g key={x}>
        <rect x={x} y={34 - h} width={WIDE} height={h} fill={color} />
        <path
          d={`M${x} ${34 - h} l${DEEP / 2} -${DEEP / 2} h${WIDE} l-${DEEP / 2} ${DEEP / 2} z`}
          fill={`color-mix(in srgb, ${color} 55%, white)`}
        />
        <path
          d={`M${x + WIDE} ${34 - h} l${DEEP / 2} -${DEEP / 2} v${h} l-${DEEP / 2} ${DEEP / 2} z`}
          fill={`color-mix(in srgb, ${color} 78%, black)`}
        />
      </g>
    ))}
  </svg>
);
