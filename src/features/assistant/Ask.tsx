import type { Feature } from "geojson";
import { useDeferredValue, useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState } from "react";
import type { PlotPoint } from "@/domain/plots";
import { GrowingWindow, useGrowing, useSmoothHeight } from "@/shared/ui/GrowingWindow";
import { AskField } from "./AskField";
import { AskMark } from "./AskMark";
import { Conversation } from "./Conversation";
import { Options } from "./Options";
import { filtered, suggest, type Setting, type Suggestion } from "./suggest";
import { understand } from "./understand";
import type { Assistant } from "./use-assistant";

export type AskHandle = { open: (question?: string) => void };
type Props = {
  ref: React.Ref<AskHandle>;
  setting: Setting;
  assistant: Assistant;
  /** The building each plot would get. */ buildings: Feature[];
  /** Another window is open, so the shortcut must wait. */ blocked: boolean;
  /** Shows these plots on the map for now, or null to put back what was there. */
  onPreview: (plots: PlotPoint[] | null) => void;
  onOpen: (id: number) => void;
  onReport: () => void;
};
const KEEP_OUT = "input, textarea, select, [contenteditable]";

/**
 * A piece of glass over the map that grows into a window. The map listens while someone types: the plots that fit
 * stay, the others go, and nothing is final until they press Enter.
 */
export function Ask({ ref, setting, assistant, buildings, blocked, onPreview, onOpen, onReport }: Props) {
  const { open, show: grow, hide: shrink, trigger, dialog, panel } = useGrowing();
  const [text, setText] = useState("");
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const { turns, asking } = assistant;
  useSmoothHeight(panel, open);

  const read = useMemo(() => understand(text), [text]);
  const typed = useDeferredValue(text);
  const options = useMemo(() => suggest(typed, setting), [typed, setting]);
  const cities = useMemo(() => Map.groupBy(setting.plots, (p) => p.city), [setting.plots]);
  const byId = useMemo(() => new Map(buildings.map((b) => [Number(b.id), b])), [buildings]);
  const found = useMemo(() => filtered(read, setting), [read, setting]);
  const talking = !text && turns.length > 0;

  const first = options[0]?.text ?? "";
  const ghost = text.trim() && first.toLowerCase().startsWith(text.toLowerCase()) ? first.slice(text.length) : "";

  // The plots for the suggestion under the pointer, or else for the words so far. Another city is out of sight.
  const aim = talking ? null : active >= 0 && options[active]?.does ? options[active].found : found;
  const near = open && aim?.length && aim[0].city === setting.city ? aim : null;
  const preview = useEffectEvent(onPreview);
  useEffect(() => preview(near), [near]);

  const change = (next: string) => {
    setText(next);
    setActive(-1);
  };
  const hide = async (then?: () => void) => {
    input.current!.blur();
    if (!(await shrink(then))) return;
    change("");
    assistant.clear();
  };
  const ask = async (question: string) => {
    if (question.trim().length < 3 || asking) return;
    const done = assistant.ask(question.trim());
    if (done !== true) change("");
    input.current?.focus();
    if (await done) void hide();
  };
  const show = (question?: string) => {
    grow(input.current);
    if (question) void ask(question);
  };
  useImperativeHandle(ref, () => ({ open: show }));

  const key = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "/" || e.metaKey || e.ctrlKey || blocked || open) return;
    if ((e.target as HTMLElement).closest?.(KEEP_OUT)) return;
    e.preventDefault();
    show();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => key(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
  // The newest answer is at the bottom.
  useEffect(() => {
    area.current?.scrollTo(0, area.current.scrollHeight);
  }, [turns]);

  const keys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    const at = e.currentTarget;
    const atEnd = at.selectionStart === at.value.length;
    if (ghost && atEnd && ((e.key === "Tab" && !e.shiftKey) || e.key === "ArrowRight")) {
      e.preventDefault();
      change(text + ghost);
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !talking && options.length) {
      e.preventDefault();
      // One step past either end is the line itself, so the list goes round through it.
      const places = options.length + 1;
      setActive(((active + 1 + (e.key === "ArrowDown" ? 1 : -1) + places) % places) - 1);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      void ask(options[active].text);
    }
  };

  const plotsOf = (s: Suggestion) => cities.get(s.does?.filter.city ?? setting.city) ?? setting.plots;
  return (
    <div className="shrink-0">
      <button
        ref={trigger}
        type="button"
        onClick={() => show()}
        aria-haspopup="dialog"
        aria-keyshortcuts="/"
        className={`glass flex h-[52px] items-center gap-3 rounded-[20px] pr-4 pl-[18px] text-[15px] font-medium ${open ? "invisible" : ""}`}
      >
        <AskMark />
        Ask AI
        <kbd className="rounded-md bg-ink/8 px-1.5 py-0.5 font-sans text-[12px] text-ink/65 max-md:hidden">/</kbd>
      </button>

      <GrowingWindow
        label="Ask about the land"
        dialog={dialog}
        panel={panel}
        clear
        onHide={() => void hide()}
        className="glass bottom-9 flex w-[min(720px,94vw)] flex-col justify-end transition-[height] duration-200 ease-out max-md:bottom-2"
      >
        <div className="flex shrink-0 flex-col" data-busy={asking || undefined}>
          <div ref={area} data-enter className="max-h-[min(60dvh,520px)] overflow-y-auto overscroll-contain">
            {talking ? (
              <Conversation
                turns={turns}
                setting={setting}
                buildings={byId}
                onAsk={(q) => void ask(q)}
                onOpen={(id) => void hide(() => onOpen(id))}
                onReport={() => void hide(onReport)}
              />
            ) : (
              options.length > 0 && (
                <Options
                  options={options}
                  typed={typed}
                  plotsOf={plotsOf}
                  active={active}
                  onActive={setActive}
                  onPick={(q) => void ask(q)}
                />
              )
            )}
          </div>
          <div className="border-t border-ink/8">
            <AskField
              input={input}
              text={text}
              ghost={ghost}
              read={read}
              count={text ? (found?.length ?? null) : null}
              busy={asking}
              placeholder={setting.plot ? `Ask about ${setting.plot.title}` : "Ask about the land"}
              activeId={active >= 0 ? `ask-option-${active}` : undefined}
              onChange={change}
              onKeyDown={keys}
              onSubmit={() => void ask(text)}
            />
          </div>
        </div>
      </GrowingWindow>
    </div>
  );
}
