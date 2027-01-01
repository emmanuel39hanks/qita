import { Folder, Info, Layers, Map as MapIcon, PenLine, Ruler, Upload } from "lucide-react";
import { useRef } from "react";
import { ToolButton } from "@/shared/ui/Button";

export type Mode = "explore" | "draw" | "measure" | "layers" | "about";

type Props = {
  mode: Mode;
  /** Phones have no room for the tools next to an open plot. */ covered: boolean;
  saved: number;
  onMode: (m: Mode) => void;
  onHome: () => void;
  onFile: (f: File) => void;
  onSaved: () => void;
};

export function ToolRail({ mode, covered, saved, onMode, onHome, onFile, onSaved }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const toggle = (m: Mode) => onMode(mode === m ? "explore" : m);
  return (
    <nav
      aria-label="Tools"
      className={`absolute top-[168px] left-3 z-10 flex-col gap-1.5 md:flex md:top-[88px] md:left-5 md:gap-2 ${covered ? "hidden" : "flex"}`}
    >
      {/* Marked while nothing else is open, but pressing it is an action, so it is not announced as on or off. */}
      <ToolButton label="Show all plots" active={mode === "explore"} aria-pressed={undefined} onClick={onHome}>
        <MapIcon size={19} />
      </ToolButton>
      <ToolButton label="Draw a plot" active={mode === "draw"} onClick={() => toggle("draw")}>
        <PenLine size={19} />
      </ToolButton>
      <ToolButton label="Measure a distance" active={mode === "measure"} onClick={() => toggle("measure")}>
        <Ruler size={19} />
      </ToolButton>
      <ToolButton label="Map layers" active={mode === "layers"} onClick={() => toggle("layers")}>
        <Layers size={19} />
      </ToolButton>
      <ToolButton label="Saved" badge={saved} onClick={onSaved}>
        <Folder size={19} />
      </ToolButton>
      <ToolButton label="Open a GeoJSON file" onClick={() => input.current?.click()}>
        <Upload size={19} />
      </ToolButton>
      <ToolButton label="About the data" active={mode === "about"} onClick={() => toggle("about")}>
        <Info size={19} />
      </ToolButton>
      <input
        ref={input}
        type="file"
        accept=".geojson,.json,application/geo+json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFile(f);
        }}
      />
    </nav>
  );
}
