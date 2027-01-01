import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Dot } from "./Dot";

export type Option<T> = { value: T; label: string; dot?: string };
type Props<T> = {
  label: string;
  /** What the button says when nothing is picked. */ empty: string;
  options: Option<T>[];
  picked: T[];
  multiple?: boolean;
  onPick: (next: T[]) => void;
};

/** A filter dropdown. Arrow keys move, Enter picks, Escape closes. */
export function Dropdown<T extends string | number>({
  label,
  empty,
  options,
  picked,
  multiple = false,
  onPick,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useId();

  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus();
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);

  const shut = () => {
    setOpen(false);
    button.current?.focus();
  };
  const pick = (value: T) => {
    if (multiple) return onPick(picked.includes(value) ? picked.filter((v) => v !== value) : [...picked, value]);
    onPick([value]);
    shut();
  };
  const keys = (e: React.KeyboardEvent) => {
    if (!open) return;
    // The screen also listens for Escape, to close the open plot. This one is only for the menu.
    if (e.key === "Escape") {
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      return shut();
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(box.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
    items
      .at((items.indexOf(document.activeElement as HTMLElement) + (e.key === "ArrowDown" ? 1 : -1)) % items.length)
      ?.focus();
  };

  const names = options.filter((o) => picked.includes(o.value)).map((o) => o.label);
  const text = names.length > 1 ? `${names[0]} +${names.length - 1}` : (names[0] ?? empty);
  const row =
    "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13.5px] hover:bg-ink/6 focus-visible:bg-ink/6 outline-none!";
  return (
    <div
      ref={box}
      className="pointer-events-auto relative"
      onKeyDown={keys}
      onBlur={(e) => {
        if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menu : undefined}
        aria-label={`${label}: ${text}`}
        onClick={() => setOpen(!open)}
        className={`card flex h-10 items-center gap-2 px-3.5 text-[13.5px] whitespace-nowrap md:h-12 ${names.length ? "font-medium" : "text-muted"}`}
      >
        {text}
        <ChevronDown size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          id={menu}
          role="menu"
          aria-label={label}
          className="rise absolute rounded-[18px] bg-white top-[calc(100%+6px)] left-0 z-40 max-h-[320px] min-w-[210px] overflow-y-auto p-1.5 shadow-card"
        >
          <button
            type="button"
            role="menuitemradio"
            aria-checked={!names.length}
            className={row}
            onClick={() => {
              onPick([]);
              shut();
            }}
          >
            <span className="flex-1">{empty}</span>
            {!names.length && <Check size={15} />}
          </button>
          {options.map((o) => {
            const on = picked.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                role={multiple ? "menuitemcheckbox" : "menuitemradio"}
                aria-checked={on}
                className={row}
                onClick={() => pick(o.value)}
              >
                {o.dot && <Dot color={o.dot} />}
                <span className="flex-1 whitespace-nowrap">{o.label}</span>
                {on && <Check size={15} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
