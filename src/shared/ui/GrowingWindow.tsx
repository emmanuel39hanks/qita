import { useEffect, useRef, useState } from "react";
import { fitHeight, morph, settle, shapeOf } from "@/shared/lib/morph";

/**
 * A button that grows into a window and shrinks back into it. The window stays in the page while it is closed, so
 * opening it has nothing left to build. Put `data-part` on what is in both, and `data-enter` on what should fade in.
 */
export function useGrowing() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  const show = (focus?: HTMLElement | null) => {
    if (dialog.current!.open) return;
    const from = shapeOf(trigger.current!);
    setOpen(true);
    dialog.current!.showModal();
    focus?.focus();
    void morph(panel.current!, from);
  };
  /** What was picked should not wait for the window to leave, so `then` runs first. True once it is gone. */
  const hide = async (then?: () => void) => {
    if (leaving.current) return false;
    leaving.current = true;
    then?.();
    const box = panel.current!;
    dialog.current!.dataset.leaving = "";
    await morph(box, shapeOf(box), { to: shapeOf(trigger.current!), ms: 240 });
    delete dialog.current?.dataset.leaving;
    dialog.current?.close();
    settle(box);
    leaving.current = false;
    setOpen(false);
    return true;
  };
  return { open, show, hide, trigger, dialog, panel };
}

/** Makes a window as tall as its contents, and lets it glide to a new height when they change. */
export function useSmoothHeight(panel: React.RefObject<HTMLDivElement | null>, open: boolean) {
  useEffect(() => (open ? fitHeight(panel.current!) : undefined), [open, panel]);
}

type Props = {
  label: string;
  dialog: React.RefObject<HTMLDialogElement | null>;
  panel: React.RefObject<HTMLDivElement | null>;
  onHide: () => void;
  /** Leaves the page behind it as it is, for a window that changes what is there. */ clear?: boolean;
  /** Where the window is, and how big. */ className: string;
  children: React.ReactNode;
};

export function GrowingWindow({ label, dialog, panel, onHide, clear = false, className, children }: Props) {
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onHide();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onHide();
      }}
      data-clear={clear || undefined}
      className="growing m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent text-ink"
    >
      <div
        ref={panel}
        className={`absolute inset-x-0 mx-auto overflow-hidden rounded-[22px] ${clear ? "" : "bg-paper shadow-[0_0_0_1px_rgb(30_34_28/0.1),0_24px_60px_-12px_rgb(30_34_28/0.28)]"} ${className}`}
      >
        {children}
      </div>
    </dialog>
  );
}

export const EscButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="h-8 rounded-lg bg-ink/6 px-2.5 text-[12.5px] text-muted hover:bg-ink/10 hover:text-ink"
  >
    Esc
    <span className="sr-only"> to close</span>
  </button>
);
