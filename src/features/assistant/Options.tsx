import { MessageCircle, Sun } from "lucide-react";
import type { PlotPoint } from "@/domain/plots";
import { SkylineDrawing } from "@/features/places/SkylineDrawing";
import { DotMap } from "./DotMap";
import type { Suggestion } from "./suggest";

type Props = {
  options: Suggestion[];
  /** What is typed, so the words that are added can stand out. */ typed: string;
  /** All plots, for the small maps. */ plotsOf: (s: Suggestion) => PlotPoint[];
  active: number;
  onActive: (i: number) => void;
  onPick: (text: string) => void;
};

/** What someone may be about to ask, with what it would find. */
export const Options = ({ options, typed, plotsOf, active, onActive, onPick }: Props) => (
  <ul id="ask-options" role="listbox" aria-label="Suggestions" className="p-1.5" onPointerLeave={() => onActive(-1)}>
    {options.map((s, i) => {
      const same = s.text.toLowerCase().startsWith(typed.toLowerCase()) ? typed.length : 0;
      return (
        <li
          key={s.text}
          id={`ask-option-${i}`}
          role="option"
          aria-selected={i === active}
          onPointerMove={() => i !== active && onActive(i)}
          onClick={() => onPick(s.text)}
          className="flex cursor-pointer items-center gap-3.5 rounded-[14px] p-1.5 pr-4 aria-selected:bg-white/80 aria-selected:shadow-[0_0_0_1px_rgb(30_34_28/0.06)]"
        >
          <Picture s={s} all={plotsOf(s)} />
          <span className="min-w-0 flex-1 truncate text-[15px]">
            {same > 0 && <span className="text-muted">{s.text.slice(0, same)}</span>}
            {s.text.slice(same)}
          </span>
          {s.found.length > 0 && !s.does?.best && (
            <span className="text-[13px] text-muted tabular-nums">
              {s.found.length.toLocaleString("en-US")} {s.found.length === 1 ? "plot" : "plots"}
            </span>
          )}
        </li>
      );
    })}
  </ul>
);

function Picture({ s, all }: { s: Suggestion; all: PlotPoint[] }) {
  if (s.does?.skyline)
    return (
      <Box>
        <SkylineDrawing kind={s.does.skyline} />
      </Box>
    );
  if (s.does?.sun)
    return (
      <Box>
        <Sun size={19} className="text-[#b8860b]" fill="#f6c445" />
      </Box>
    );
  if (!s.does)
    return (
      <Box>
        <MessageCircle size={17} className="text-muted" />
      </Box>
    );
  return <DotMap all={all} found={s.does.best ? s.found.slice(0, 1) : s.found} />;
}
const Box = ({ children }: { children: React.ReactNode }) => (
  <span className="grid h-[38px] w-[52px] shrink-0 place-items-center overflow-hidden rounded-[9px] bg-white/70 *:max-w-[44px]">
    {children}
  </span>
);
