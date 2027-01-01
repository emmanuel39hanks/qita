import { ArrowLeft, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef } from "react";

type Props = {
  title: string;
  intro?: string;
  wide?: boolean;
  /** True while it fades away, just before it is removed. */ leaving: boolean;
  /** A message shown over the modal. The page behind it is covered. */ notice?: React.ReactNode;
  onBack?: () => void;
  onClose: () => void;
  children: React.ReactNode;
};

/**
 * Turns the page to frost and puts `children` on it. The browser's own dialog keeps
 * the keyboard inside and closes on Escape. Keep one modal open and change what is in
 * it to move from one step to the next.
 */
export function Modal({ title, intro, wide = false, leaving, notice, onBack, onClose, children }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const exit = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // A layout effect closes the dialog before React removes it, so the browser can give the focus back.
  useLayoutEffect(() => {
    const d = box.current!;
    const opener = document.activeElement;
    const from = opener && opener !== document.body ? opener.getBoundingClientRect() : null;
    d.showModal();
    const to = exit.current!.getBoundingClientRect();
    if (from?.width) {
      d.style.setProperty("--dx", `${from.x + from.width / 2 - to.x - to.width / 2}px`);
      d.style.setProperty("--dy", `${from.y + from.height / 2 - to.y - to.height / 2}px`);
    }
    return () => d.close();
  }, []);

  // A new step removes the button that led to it, so the keyboard moves to the new title.
  const shown = useRef(title);
  useEffect(() => {
    if (shown.current === title) return;
    shown.current = title;
    heading.current?.focus();
  }, [title]);

  // Selecting text in a field can end outside it, and that must not close the window.
  const pressedPage = useRef(false);
  const isPage = (e: React.MouseEvent) => e.target instanceof HTMLElement && "page" in e.target.dataset;
  return (
    <dialog
      ref={box}
      aria-label={title}
      onCancel={(e) => {
        // Closing a file picker sends the same event up from inside.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
      onPointerDown={(e) => {
        pressedPage.current = isPage(e);
      }}
      onClick={(e) => {
        if (pressedPage.current && isPage(e)) onClose();
      }}
      className={`modal m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto overscroll-contain bg-transparent text-ink ${leaving ? "leaving pointer-events-none" : ""}`}
    >
      <div data-page className="flex min-h-full flex-col items-center px-4 pt-[max(7dvh,24px)] pb-10">
        <div className="relative">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="rise absolute top-0 right-[calc(100%+8px)] grid size-12 place-items-center rounded-full bg-ink/7 transition-colors hover:bg-white"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <button
            ref={exit}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="from-trigger grid size-12 place-items-center rounded-full bg-ink text-white transition-transform hover:scale-105 active:scale-95"
          >
            <X size={19} />
          </button>
        </div>
        <div key={title} data-page className={`mt-5 w-full ${wide ? "max-w-[920px]" : "max-w-[640px]"}`}>
          <header className="drop mb-6 text-center">
            <h2 ref={heading} tabIndex={-1} className="text-[26px] font-semibold tracking-[-0.025em] outline-none!">
              {title}
            </h2>
            {intro && <p className="mt-0.5 text-sm text-muted">{intro}</p>}
          </header>
          {children}
        </div>
      </div>
      {notice}
    </dialog>
  );
}
