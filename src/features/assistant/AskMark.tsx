const TILES = ["M3 3h8v8H3z", "M13 3h8v5h-8z", "M3 13h8v8H3z", "M13 10h8v11h-8z"];

/** The logo in the green of the bar next to it. While it thinks, the tiles take turns. */
export const AskMark = ({ busy = false }: { busy?: boolean }) => (
  <svg viewBox="0 0 24 24" className="ask-mark size-[21px] shrink-0" data-busy={busy || undefined} aria-hidden>
    {TILES.map((d, i) => (
      <path key={d} d={d} className="fill-brand" style={{ "--i": i } as React.CSSProperties} />
    ))}
  </svg>
);
