import type { ComponentProps, ReactNode } from "react";

const TONES = {
  solid: "bg-ink text-white hover:bg-black",
  soft: "card hover:bg-paper",
  quiet: "bg-ink/6 hover:bg-ink/10",
} as const;

export function Button({
  tone = "soft",
  className = "",
  ...rest
}: ComponentProps<"button"> & { tone?: keyof typeof TONES }) {
  return (
    <button
      type="button"
      className={`flex h-11 items-center justify-center gap-2 rounded-[14px] px-4 text-sm font-medium transition-colors disabled:opacity-50 ${TONES[tone]} ${className}`}
      {...rest}
    />
  );
}

/** A white square tool button. Give `active` only to a button that stays on or off. The active one gets a bar on its left edge. */
export function ToolButton({
  label,
  active,
  badge,
  children,
  ...rest
}: ComponentProps<"button"> & { label: string; active?: boolean; badge?: number; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={badge ? `${label}, ${badge}` : label}
      aria-pressed={active}
      className={`card group relative grid size-11 place-items-center transition-colors md:size-12 ${active ? "text-ink before:absolute before:-left-2 before:h-7 before:w-[2px] before:rounded-full before:bg-ink" : "text-muted hover:text-ink"}`}
      {...rest}
    >
      {children}
      {badge ? (
        <span className="absolute -top-1 -right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[10.5px] font-semibold text-white">
          {badge}
        </span>
      ) : null}
      <span
        aria-hidden
        className={`pointer-events-none absolute left-[calc(100%+8px)] z-30 hidden rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white ${active ? "" : "group-hover:md:block"}`}
      >
        {label}
      </span>
    </button>
  );
}
