import { ArrowUp } from "lucide-react";
import { useRef } from "react";
import { METRO_COLOR, USE_COLOR } from "@/shared/lib/format";
import { AskMark } from "./AskMark";
import type { Understood, WordKind } from "./understand";

const COLOR: Record<WordKind, string> = {
  ...USE_COLOR,
  metro: METRO_COLOR,
  place: "#1f5b4a",
  scene: "#1f5b4a",
  size: "#55594f",
  value: "#55594f",
};

type Props = {
  input: React.RefObject<HTMLInputElement | null>;
  text: string;
  /** The rest of the likeliest sentence, in grey after the cursor. */ ghost: string;
  read: Understood;
  /** How many plots the words find so far. */ count: number | null;
  busy: boolean;
  placeholder: string;
  activeId: string | undefined;
  onChange: (text: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onSubmit: () => void;
};

/** The line to type in. The words it understands light up, behind the real input, in the colour they have on the map. */
export function AskField({ input, text, ghost, read, count, busy, placeholder, activeId, ...on }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const ready = text.trim().length >= 3 && !busy;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        on.onSubmit();
      }}
      className="flex h-[52px] shrink-0 items-center gap-3 pr-1.5 pl-[18px]"
    >
      <AskMark busy={busy} />
      <span data-enter className="relative h-full min-w-0 flex-1 overflow-hidden text-[16px]">
        <span
          ref={layer}
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center whitespace-pre"
        >
          <span className="text-transparent">{lit(text, read)}</span>
          <span className="text-muted/70">{ghost}</span>
        </span>
        <input
          ref={input}
          value={text}
          onChange={(e) => on.onChange(e.target.value)}
          onKeyDown={on.onKeyDown}
          onScroll={(e) => {
            layer.current!.style.transform = `translateX(${-e.currentTarget.scrollLeft}px)`;
          }}
          maxLength={300}
          role="combobox"
          aria-label="Ask about plots"
          aria-expanded
          aria-controls="ask-options"
          aria-activedescendant={activeId}
          aria-autocomplete="both"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          className="relative h-full w-full bg-transparent outline-none! placeholder:text-muted"
        />
      </span>
      <span data-enter className="flex shrink-0 items-center gap-2.5">
        {ghost && (
          <kbd className="rounded-md bg-ink/8 px-1.5 py-0.5 font-sans text-[11.5px] text-muted max-sm:hidden">Tab</kbd>
        )}
        {count !== null && (
          <span key={count} role="status" className="pop text-[13.5px] font-medium whitespace-nowrap tabular-nums">
            {count.toLocaleString("en-US")} {count === 1 ? "plot" : "plots"}
          </span>
        )}
        <button
          aria-label="Ask"
          disabled={!ready}
          className="grid size-10 place-items-center rounded-[14px] bg-brand text-white transition-[background-color,color,scale] active:scale-95 disabled:bg-ink/8 disabled:text-muted"
        >
          <ArrowUp size={18} />
        </button>
      </span>
    </form>
  );
}

function lit(text: string, { words }: Understood) {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const w of words) {
    out.push(text.slice(at, w.from));
    out.push(
      <mark key={w.from} className="lit" style={{ "--color": COLOR[w.kind] } as React.CSSProperties}>
        {text.slice(w.from, w.to)}
      </mark>,
    );
    at = w.to;
  }
  return [...out, text.slice(at)];
}
