import { X } from "lucide-react";
import type { ComponentProps } from "react";

export function Card({ className = "", ...rest }: ComponentProps<"section">) {
  return <section className={`card rise ${className}`} {...rest} />;
}

/** A frosted panel with a round close button sitting in a bite out of its top edge. */
export function GlassPanel({
  label,
  closeLabel,
  onClose,
  className = "",
  children,
}: {
  label: string;
  closeLabel: string;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={label} className={`rise z-20 flex flex-col ${className}`}>
      <div className="glass notched relative flex min-h-0 flex-col overflow-hidden">{children}</div>
      <button
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="absolute -top-[26px] left-1/2 grid size-[52px] -translate-x-1/2 place-items-center rounded-full bg-white shadow-card"
      >
        <X size={21} />
      </button>
    </section>
  );
}
