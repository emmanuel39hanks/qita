/** Where a box is on the screen, with the parts inside it that carry a `data-part` name. */
export type Shape = { box: DOMRect; round: string; parts: Map<string, DOMRect> };

export function shapeOf(el: HTMLElement): Shape {
  const parts = new Map<string, DOMRect>();
  for (const p of el.querySelectorAll<HTMLElement>("[data-part]"))
    parts.set(p.dataset.part!, p.getBoundingClientRect());
  return { box: el.getBoundingClientRect(), round: getComputedStyle(el).borderRadius, parts };
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const running = new WeakMap<HTMLElement, () => void>();

/**
 * Grows one box out of another, so it reads as the same thing changing shape. Measure `from` first, change the
 * page, then call this. Parts with the same name in both glide to their new place, and `data-enter` parts fade in.
 * With `to`, it goes the other way: the box shrinks into that shape and stays there.
 *
 * The first child of `el` holds the contents. It keeps its full size, so nothing inside is squashed on the way.
 */
export function morph(el: HTMLElement, from: Shape, { to, ms = 340 }: { to?: Shape; ms?: number } = {}): Promise<void> {
  running.get(el)?.();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
  const rest = shapeOf(el);
  const end = to ?? rest;
  const inner = el.firstElementChild as HTMLElement;
  inner.style.width = `${rest.box.width}px`;
  inner.style.height = `${rest.box.height}px`;
  el.dataset.morphing = "";

  const timing: KeyframeAnimationOptions = { duration: ms, easing: EASE, fill: "both" };
  const frame = ({ box, round }: Shape) => ({
    transform: `translate(${box.x}px, ${box.y}px)`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    borderRadius: round,
  });
  const moves = [el.animate([frame(from), frame(end)], timing)];
  for (const part of el.querySelectorAll<HTMLElement>("[data-part]")) {
    const name = part.dataset.part!;
    const [a, b, r] = [from.parts.get(name), end.parts.get(name), rest.parts.get(name)!];
    if (!a || !b || !a.height || !r.height) continue;
    const place = (p: DOMRect, { box }: Shape) => ({
      transformOrigin: "0 0",
      transform: `translate(${p.x - box.x - (r.x - rest.box.x)}px, ${p.y - box.y - (r.y - rest.box.y)}px) scale(${p.height / r.height})`,
    });
    moves.push(part.animate([place(a, from), place(b, end)], timing));
  }
  const fade = to ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }];
  for (const part of el.querySelectorAll<HTMLElement>("[data-enter]"))
    moves.push(part.animate(fade, { duration: ms * (to ? 0.35 : 0.5), delay: to ? 0 : ms * 0.08, fill: "both" }));

  const tidy = () => {
    running.delete(el);
    for (const m of moves) m.cancel();
    delete el.dataset.morphing;
    inner.style.width = inner.style.height = "";
  };
  running.set(el, tidy);
  return moves[0].finished.then(
    // A box that went somewhere else is about to be hidden. Tidying it now would flash it at full size.
    () => {
      if (!to) tidy();
    },
    () => {},
  );
}

/** Puts a box that shrank away back to normal, once it is hidden. */
export const settle = (el: HTMLElement) => running.get(el)?.();

/** Keeps a box as tall as its first child. Give the box a height transition and it glides. Returns how to stop. */
export function fitHeight(el: HTMLElement): () => void {
  const inner = el.firstElementChild as HTMLElement;
  const fit = () => {
    el.style.height = `${inner.offsetHeight}px`;
  };
  fit();
  const watch = new ResizeObserver(() => {
    if (!("morphing" in el.dataset)) fit();
  });
  watch.observe(inner);
  return () => {
    watch.disconnect();
    el.style.height = "";
  };
}
