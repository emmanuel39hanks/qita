import type { Feature } from "geojson";
import { FileText } from "lucide-react";
import { CITIES } from "@/domain/planning/cities";
import { PlotTile } from "@/features/finder/PlotTile";
import { describeFilter } from "@/shared/lib/describe-filter";
import { narrower, type Setting } from "./suggest";
import type { Reply, Turn } from "./use-assistant";

type Props = {
  turns: Turn[];
  setting: Setting;
  buildings: Map<number, Feature>;
  onAsk: (question: string) => void;
  onOpen: (id: number) => void;
  onReport: () => void;
};

/** What was asked and what came back. The newest is at the bottom, next to the line to type in. */
export const Conversation = ({ turns, ...rest }: Props) => (
  <ol aria-live="polite" className="flex flex-col gap-6 px-5 pt-5 pb-3">
    {turns.map(({ id, question, reply }, i) => (
      <li key={id}>
        <p className="mb-1.5 text-[13.5px] text-muted">{question}</p>
        {!reply && <p className="thinking w-fit text-[16px] font-medium">Looking at the land</p>}
        {reply?.kind === "text" && <Answer {...reply} />}
        {reply?.kind === "found" && <Found {...reply} {...rest} last={i === turns.length - 1} />}
      </li>
    ))}
  </ol>
);

/** The words arrive one after another, but take up their space at once, so nothing below them moves. */
const Answer = ({ text, sources }: Extract<Reply, { kind: "text" }>) => (
  <>
    <p className="max-w-[62ch] text-[16px] leading-relaxed">
      {text.split(" ").map((word, i) => (
        <span key={i} className="word" style={{ "--i": Math.min(i, 60) } as React.CSSProperties}>
          {word}{" "}
        </span>
      ))}
    </p>
    {sources.length > 0 && <p className="mt-2 text-[12.5px] text-muted">From the sample notes: {sources.join(", ")}</p>}
  </>
);

type FoundProps = Extract<Reply, { kind: "found" }> & Omit<Props, "turns"> & { last: boolean };
function Found({ filter, plots, setting, buildings, last, onAsk, onOpen, onReport }: FoundProps) {
  const city = CITIES[filter.city ?? setting.city].name;
  const what = describeFilter(filter);
  const count = plots.length.toLocaleString("en-US");
  return (
    <>
      <p className="text-[19px] leading-snug font-semibold tracking-tight">
        {count} {plots.length === 1 ? "plot" : "plots"} in {city}
      </p>
      {what && <p className="text-[14px] text-muted first-letter:uppercase">{what}</p>}
      {last && (
        <>
          <ul
            role="listbox"
            aria-label="Highest land value first"
            onClick={(e) => {
              const at = [...e.currentTarget.children].findIndex((li) => li.contains(e.target as Node));
              if (plots[at]) onOpen(plots[at].id);
            }}
            className="mt-3 grid auto-cols-[minmax(210px,1fr)] grid-flow-col gap-2.5 overflow-x-auto p-0.5"
          >
            {plots.slice(0, 3).map((p, i) => (
              <PlotTile key={p.id} id={`ask-plot-${i}`} plot={p} building={buildings.get(p.id)} active={false} />
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            {narrower(filter, setting).map((s) => (
              <Chip key={s.text} onClick={() => onAsk(s.text)}>
                <span className="first-letter:uppercase">{s.text}</span>
                <span className="text-muted tabular-nums">{s.found.length}</span>
              </Chip>
            ))}
            <Chip onClick={onReport}>
              <FileText size={14} />
              Report on {plots.length === 1 ? "this plot" : `these ${count}`}
            </Chip>
          </div>
        </>
      )}
    </>
  );
}

const Chip = (props: React.ComponentProps<"button">) => (
  <button
    type="button"
    className="flex h-9 items-center gap-2 rounded-full bg-white/75 px-3.5 text-[13.5px] font-medium shadow-[0_0_0_1px_rgb(30_34_28/0.08)] transition-[background-color,scale] hover:bg-white active:scale-97"
    {...props}
  />
);
