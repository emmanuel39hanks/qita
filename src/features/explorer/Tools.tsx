import { Folder, Info, Layers, PenLine, Ruler, Upload, type LucideIcon } from "lucide-react";
import type { Mode, Screen } from "./use-screen";

const TOOLS: { mode: Mode; label: string; icon: LucideIcon }[] = [
  { mode: "draw", label: "Draw a plot", icon: PenLine },
  { mode: "measure", label: "Measure", icon: Ruler },
  { mode: "layers", label: "Map layers", icon: Layers },
  { mode: "about", label: "About the data", icon: Info },
];

/** Drawing, measuring, layers, saved plots and files, in one strip. */
export function Tools({ s }: { s: Screen }) {
  const item = (t: (typeof TOOLS)[number]) => (
    <Tool
      key={t.mode}
      label={t.label}
      icon={t.icon}
      aria-pressed={s.mode === t.mode}
      onClick={() => s.toggleMode(t.mode)}
    />
  );
  return (
    <>
      {TOOLS.slice(0, 3).map(item)}
      <OpenFile onFile={s.openFile} />
      <Tool label="Saved" icon={Folder} badge={s.saved.count} onClick={() => s.openSaved(null)} />
      {item(TOOLS[3])}
    </>
  );
}

function Tool({
  label,
  icon: Icon,
  badge,
  ...rest
}: React.ComponentProps<"button"> & { label: string; icon: LucideIcon; badge?: number }) {
  return (
    <button
      type="button"
      aria-label={badge ? `${label}, ${badge}` : label}
      className="tool group relative grid size-10 shrink-0 place-items-center rounded-[10px] transition-colors"
      {...rest}
    >
      <Icon size={18} />
      <Tip>{label}</Tip>
      {badge ? (
        <span className="absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-semibold text-brand">
          {badge}
        </span>
      ) : null}
    </button>
  );
}

const Tip = ({ children }: { children: string }) => (
  <span
    aria-hidden
    className="pointer-events-none absolute bottom-[calc(100%+12px)] z-30 hidden rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white group-hover:md:block group-aria-pressed:hidden!"
  >
    {children}
  </span>
);

/** A file button. The real input covers it, so the keyboard and screen readers get the browser's own one. */
function OpenFile({ onFile }: { onFile: (f: File) => void }) {
  return (
    <label className="tool group relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] transition-colors focus-within:outline-2">
      <Upload size={18} />
      <Tip>Open a GeoJSON file</Tip>
      <input
        type="file"
        aria-label="Open a GeoJSON file"
        accept=".geojson,.json,application/geo+json"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </label>
  );
}
