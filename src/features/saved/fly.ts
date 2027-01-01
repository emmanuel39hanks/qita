const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Moves every `[data-fly]` card between its own place and the folder it belongs to. */
function fly(cards: HTMLElement, folder: HTMLElement, options: KeyframeAnimationOptions, step: number): Animation[] {
  if (calm()) return [];
  const home = folder.getBoundingClientRect();
  return [...cards.querySelectorAll<HTMLElement>("[data-fly]")].map((card, i) => {
    const at = card.getBoundingClientRect();
    const x = home.x + home.width / 2 - at.x - at.width / 2;
    const y = home.y + home.height / 2 - at.y - at.height / 2;
    const inFolder = { transform: `translate(${x}px, ${y}px) rotate(${i % 2 ? 7 : -7}deg) scale(.7)`, opacity: 0 };
    return card.animate([inFolder, { opacity: 1, offset: 0.45 }, { transform: "none", opacity: 1 }], {
      ...options,
      delay: Math.min(i, 8) * step,
    });
  });
}

export const flyOut = (cards: HTMLElement, folder: HTMLElement) =>
  fly(cards, folder, { duration: 300, easing: "cubic-bezier(.2,1.15,.35,1)", fill: "backwards" }, 24);

/** Resolves once the cards are back in the folder. */
export const flyBack = (cards: HTMLElement, folder: HTMLElement) =>
  Promise.allSettled(
    fly(cards, folder, { duration: 150, easing: "ease-out", direction: "reverse", fill: "forwards" }, 0).map(
      (a) => a.finished,
    ),
  );
