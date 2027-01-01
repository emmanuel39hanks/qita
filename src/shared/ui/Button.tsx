import type { ComponentProps } from "react";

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
