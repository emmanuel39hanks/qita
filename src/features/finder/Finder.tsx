import type { Feature } from "geojson";
import { CornerDownLeft, FileText, MessageCircle, X } from "lucide-react";
import {
  useDeferredValue,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { MAX_SHORTLIST } from "@/contracts/report-kinds";
import type { PlotPoint } from "@/domain/plots";
import { EscButton, GrowingWindow, useGrowing } from "@/shared/ui/GrowingWindow";
import { Logo } from "@/shared/ui/Logo";
import { PlotTile } from "./PlotTile";
import { searchPlots } from "./search-plots";

type Props = {
  /** What the map shows, highest land value first. */ plots: PlotPoint[];
  /** How many there are without a filter. */ total: number;
  /** The building each plot would get. */ buildings: Feature[];
  /** Another window is open, so the shortcut must wait. */ blocked: boolean;
  onOpen: (id: number) => void;
  onAsk: (question: string) => void;
  /** Without ids, the report covers everything on the map. */ onReport: (ids?: number[]) => void;
  onShowAll: () => void;
};
const PAGE = 24;
const never = () => () => {};
/** The search row, the last row and the lines between them. */
const FRAME_PX = 114;
const EMPTY_PX = 190;
const heightFor = (list: HTMLElement | null) => {
  const first = list?.firstElementChild as HTMLElement | undefined;
  const last = list?.lastElementChild as HTMLElement | undefined;
  const px = first && last ? last.offsetTop + last.offsetHeight - first.offsetTop + 24 : EMPTY_PX;
  return `min(${px + FRAME_PX}px, 660px, 84dvh)`;
};
const plotsOf = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "plot" : "plots"}`;

/** Finds a plot by name, area, use or number. The card at the top grows into the window. */
export function Finder({ plots, total, buildings, blocked, onOpen, onAsk, onReport, onShowAll }: Props) {
  const { open, show: grow, hide: shrink, trigger, dialog, panel } = useGrowing();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(PAGE);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const shortcut = useSyncExternalStore(
    never,
    () => (/Mac|iP/.test(navigator.platform) ? "⌘K" : "Ctrl K"),
    () => "⌘K",
  );

  const typed = useDeferredValue(query.trim());
  const found = useMemo(() => searchPlots(plots, typed), [plots, typed]);
  const byId = useMemo(() => new Map(buildings.map((b) => [Number(b.id), b])), [buildings]);
  const question = query.trim();

  const show = () => grow(input.current);
  const hide = async (then?: () => void) => {
    input.current!.blur();
    if (await shrink(then)) change("");
  };
  const change = (text: string) => {
    setQuery(text);
    setActive(0);
    setShown(PAGE);
    list.current?.scrollTo(0, 0);
  };
  const pick = (id: number) => void hide(() => onOpen(id));

  // The window is as tall as what it found, up to most of the screen.
  useLayoutEffect(() => {
    const box = body.current!.parentElement!;
    if (!open || "morphing" in box.dataset) return;
    box.style.height = heightFor(list.current);
  }, [open, found]);

  const key = useEffectEvent((e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    if (open) void hide();
    else if (!blocked && !document.querySelector("dialog[open]")) show();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => key(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const move = (by: number) => {
    const next = Math.max(0, Math.min(found.length - 1, active + by));
    if (next >= shown) setShown(next + PAGE);
    setActive(next);
    requestAnimationFrame(() => document.getElementById(`found-${next}`)?.scrollIntoView({ block: "nearest" }));
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const across = list.current ? getComputedStyle(list.current).gridTemplateColumns.split(" ").length : 1;
    const at = input.current!;
    const atEnd = at.selectionStart === at.value.length && at.selectionEnd === at.value.length;
    const steps: Record<string, number | undefined> = {
      ArrowDown: across,
      ArrowUp: -across,
      // Left and right still move through the words until the cursor is at the end.
      ArrowRight: atEnd ? 1 : undefined,
      ArrowLeft: atEnd && active > 0 ? -1 : undefined,
    };
    const by = steps[e.key];
    if (by) {
      e.preventDefault();
      move(by);
    } else if (e.key === "Enter") {
      e.preventDefault();
      // The list can be a moment behind what was typed.
      const now = typed === question ? found : searchPlots(plots, question);
      const plot = now[typed === question ? active : 0];
      if (plot) pick(plot.id);
      else if (question.length >= 3) void hide(() => onAsk(question));
    }
  };

  const some = question !== "" && found.length > 0;
  const onPaper = Math.min(found.length, MAX_SHORTLIST);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-keyshortcuts="Meta+K Control+K"
        className={`card flex h-12 w-full items-center gap-2.5 pr-2.5 pl-2 text-[14.5px] transition-shadow hover:shadow-[0_0_0_1px_rgb(30_34_28/0.18)] ${open ? "invisible" : ""}`}
      >
        <span data-part="logo">
          <Logo />
        </span>
        <span data-part="label" className="text-muted">
          {total ? `Search ${plotsOf(plots.length)}` : "Loading plots"}
        </span>
        <kbd className="ml-auto rounded-md bg-ink/6 px-1.5 py-0.5 font-sans text-[12px] text-muted max-md:hidden">
          {shortcut}
        </kbd>
      </button>

      <GrowingWindow
        label="Search plots"
        dialog={dialog}
        panel={panel}
        onHide={() => void hide()}
        className="top-[max(8dvh,16px)] h-[min(660px,84dvh)] w-[min(880px,94vw)] transition-[height] duration-200 ease-out"
      >
        <div ref={body} className="flex h-full flex-col">
          <div className="flex h-15 shrink-0 items-center gap-2.5 bg-white pr-3 pl-3.5">
            <span data-part="logo">
              <Logo />
            </span>
            <span className="relative flex h-full min-w-0 flex-1 items-center">
              {/* The words in the card, still there when it opens, until something is typed. */}
              <span
                data-part="label"
                aria-hidden
                className={`pointer-events-none absolute text-[17px] whitespace-nowrap text-muted ${query ? "invisible" : ""}`}
              >
                Search {plotsOf(plots.length)}
              </span>
              <input
                ref={input}
                value={query}
                onChange={(e) => change(e.target.value)}
                onKeyDown={keys}
                maxLength={120}
                role="combobox"
                aria-label="Search plots by name, area, use or number"
                aria-expanded
                aria-controls="found"
                aria-activedescendant={found.length ? `found-${active}` : undefined}
                autoComplete="off"
                spellCheck={false}
                className="h-full w-full bg-transparent text-[17px] outline-none!"
              />
            </span>
            <span data-enter className="flex shrink-0 items-center gap-2">
              {plots.length < total && (
                <button
                  type="button"
                  onClick={() => {
                    onShowAll();
                    input.current?.focus();
                  }}
                  className="flex h-8 items-center gap-1.5 rounded-full bg-ink/6 pr-2 pl-3 text-[13px] hover:bg-ink/10"
                >
                  Filter on
                  <X size={14} aria-label="Clear the filter" />
                </button>
              )}
              <EscButton onClick={() => void hide()} />
            </span>
          </div>

          <div data-enter className="flex min-h-0 flex-1 flex-col border-t border-line">
            {found.length ? (
              <ul
                ref={list}
                id="found"
                role="listbox"
                aria-label="Plots"
                onClick={(e) => {
                  const at = [...e.currentTarget.children].findIndex((li) => li.contains(e.target as Node));
                  if (found[at]) pick(found[at].id);
                }}
                onScroll={(e) => {
                  const { scrollTop, clientHeight, scrollHeight } = e.currentTarget;
                  if (shown < found.length && scrollTop + clientHeight > scrollHeight - 400) setShown(shown + PAGE);
                }}
                className="grid flex-1 auto-rows-max grid-cols-1 gap-2.5 overflow-y-auto overscroll-contain p-3 sm:grid-cols-2 lg:grid-cols-3"
              >
                {found.slice(0, shown).map((p, i) => (
                  <PlotTile key={p.id} id={`found-${i}`} plot={p} building={byId.get(p.id)} active={i === active} />
                ))}
              </ul>
            ) : (
              <div className="grid flex-1 place-content-center justify-items-center gap-3 px-6 text-center">
                <p className="text-[15px]">
                  {question ? `No plot is called “${question}”.` : "No plots match the filter."}
                </p>
                {question.length >= 3 && (
                  <button
                    type="button"
                    onClick={() => void hide(() => onAsk(question))}
                    className="flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-[14px] font-medium text-white hover:bg-[#184a3c]"
                  >
                    <MessageCircle size={16} />
                    Ask it as a question
                  </button>
                )}
              </div>
            )}
            <div className="flex h-13 shrink-0 items-center justify-between gap-4 border-t border-line bg-white pr-2 pl-4 text-[13px] text-muted">
              <span role="status" className="truncate tabular-nums max-sm:hidden">
                {some ? `${plotsOf(found.length)} found` : "Name, area, use or plot number"}
              </span>
              <span className="ml-auto flex items-center gap-4">
                <span aria-hidden className="flex items-center gap-1.5 max-md:hidden">
                  <CornerDownLeft size={14} /> to open
                </span>
                <button
                  type="button"
                  disabled={!found.length}
                  onClick={() =>
                    void hide(() => onReport(some ? found.slice(0, MAX_SHORTLIST).map((p) => p.id) : undefined))
                  }
                  className="flex h-9 items-center gap-2 rounded-xl bg-ink/6 px-3.5 font-medium whitespace-nowrap text-ink hover:bg-ink/10 disabled:opacity-40"
                >
                  <FileText size={15} />
                  {some && found.length > onPaper
                    ? `Report on the first ${onPaper}`
                    : `Report on ${some ? "these" : "all"} ${plotsOf(found.length)}`}
                </button>
              </span>
            </div>
          </div>
        </div>
      </GrowingWindow>
    </>
  );
}
