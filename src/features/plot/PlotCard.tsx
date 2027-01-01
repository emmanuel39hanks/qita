import { Binoculars, Bookmark, ChevronUp, FileText, PersonStanding, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { works as worksFor } from "@/domain/feasibility";
import type { PlotDetail, PlotStatus } from "@/domain/plots";
import { BuildingDrawing } from "@/features/overview/BuildingDrawing";
import { buildingFeature } from "@/shared/lib/building-shape";
import { distance, m2, money, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";
import { Button } from "@/shared/ui/Button";
import { Tabs } from "@/shared/ui/Tabs";
import { MoneyTab } from "./MoneyTab";
import type { Scenario } from "./use-scenario";
import { UseComparison } from "./UseComparison";
import { WhatIf } from "./WhatIf";

/** Reads on from the size of the plot, as in "4,200 m² of cleared land in Business Bay". */
const LAND: Record<PlotStatus, string> = {
  construction: "building site",
  brownfield: "of cleared land",
  greenfield: "of undeveloped land",
  drawn: "drawn by you",
};
const TABS = [
  { id: "uses", label: "Uses" },
  { id: "money", label: "Money" },
  { id: "what-if", label: "What if?" },
] as const;
const ink = (color: string) => `color-mix(in srgb, ${color} 80%, black)`;

type Props = {
  plot: PlotDetail;
  scenario: Scenario;
  saved: boolean;
  onSave: () => void;
  onReport: () => void;
  /** Stands at a window of the building. */ onLook: () => void;
  /** Stands in the street in front of it. */ onDropIn: () => void;
  /** Says how tall the card is about to be, so the map can keep the building in view. */
  onResize: (px: number) => void;
  onClose: () => void;
};

/**
 * The open plot, as one card that never leaves. "See why" unfolds the reasons inside it, and the line with the name
 * and the land value rides up on top of them.
 */
export function PlotCard({ plot, scenario, onClose, onResize, ...act }: Props) {
  const [open, setOpen] = useState(false);
  const line = useRef<HTMLDivElement>(null);
  const why = useRef<HTMLDivElement>(null);
  const { shown, best, building } = scenario;
  const { site } = plot;
  const drawing = useMemo(
    () =>
      plot.buildable && building
        ? buildingFeature(plot.buildable, plot.site.buildableM2, building.footprintM2, building)
        : undefined,
    [plot, building],
  );
  const toggle = () => {
    onResize(line.current!.offsetHeight + (open ? 0 : why.current!.scrollHeight));
    setOpen(!open);
  };
  const size = `${m2(site.areaM2)} ${LAND[plot.status]} in ${plot.district}`;

  return (
    <section
      aria-label="Plot details"
      className="rise w-[min(780px,95vw)] overflow-hidden rounded-[24px] bg-white shadow-sheet"
    >
      <div ref={line} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3 pl-4 md:flex-nowrap">
        <BuildingDrawing building={drawing} className="h-[76px] w-[104px] shrink-0 max-md:hidden" />
        <div className="min-w-0 flex-1 basis-full md:basis-0">
          <h2 className="truncate text-[17px] leading-tight font-semibold tracking-tight">{plotTitle(plot)}</h2>
          <p className="truncate text-[13px] text-muted" title={size}>
            {size}
          </p>
          <p className="mt-1 truncate text-[13.5px]">
            {best?.use === shown.use ? "Best as " : "Shown as "}
            <b className="font-semibold" style={{ color: ink(USE_COLOR[shown.use]) }}>
              {USE_LABEL[shown.use].toLowerCase()}
            </b>
            , {shown.floors} floors
            {site.metroM !== null && `, ${distance(site.metroM)} to ${plot.station ?? "the"} metro`}
          </p>
        </div>
        <p className="md:text-right">
          <span className="block text-[12.5px] text-muted">Land value</span>
          <span className="text-[21px] leading-tight font-semibold tracking-tight whitespace-nowrap tabular-nums">
            {worksFor(shown) ? money(shown.landValue, shown.currency) : "None"}
          </span>
        </p>
        <span className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="why"
            onClick={toggle}
            className={`flex h-10 w-[106px] items-center justify-center gap-1.5 rounded-[13px] pr-1 text-sm font-medium transition-[background-color,color,scale] duration-200 active:scale-95 ${open ? "bg-ink/6 hover:bg-ink/10" : "bg-brand text-white hover:bg-[#184a3c]"}`}
          >
            <ChevronUp size={17} className={`transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
            {open ? "Less" : "See why"}
          </button>
          <button
            type="button"
            aria-label="Close plot"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-[13px] hover:bg-ink/6"
          >
            <X size={18} />
          </button>
        </span>
      </div>
      <div id="why" className="unfold" data-open={open || undefined} inert={!open}>
        <div ref={why} className="min-h-0 overflow-hidden">
          <Why plot={plot} scenario={scenario} {...act} />
        </div>
      </div>
    </section>
  );
}

/** Every tab has the same height, so the card stays still while someone moves between them. */
function Why({ plot, scenario, saved, onSave, onReport, onLook, onDropIn }: Omit<Props, "onClose" | "onResize">) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("uses");
  const { shown, best, results } = scenario;
  return (
    <div className="border-t border-ink/8 px-5 pt-4 pb-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="w-[290px] max-md:w-full">
          <Tabs label="Plot details" tabs={[...TABS]} value={tab} onChange={setTab} />
        </div>
        <div className="flex gap-2 max-md:w-full max-md:gap-1.5 max-md:*:flex-1 max-md:*:px-1 max-md:[&_svg]:hidden">
          <Button tone="quiet" className="h-10 px-3.5" onClick={onSave}>
            <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : "Save"}
          </Button>
          {scenario.building && (
            <Button tone="quiet" className="h-10 px-3.5" onClick={onLook}>
              <Binoculars size={16} />
              See view
            </Button>
          )}
          {scenario.building && (
            <Button tone="quiet" className="h-10 px-3.5" onClick={onDropIn}>
              <PersonStanding size={17} />
              Drop in
            </Button>
          )}
          <Button tone="solid" className="h-10 px-3.5" onClick={onReport}>
            <FileText size={16} />
            Report
          </Button>
        </div>
      </div>
      <div className="mt-4 h-[212px] overflow-y-auto overscroll-contain max-md:h-[36dvh]">
        {tab === "uses" && (
          <UseComparison results={results} best={best?.use ?? null} shown={shown.use} onPick={scenario.setUse} />
        )}
        {tab === "money" && <MoneyTab result={shown} />}
        {tab === "what-if" && <WhatIf plot={plot} scenario={scenario} />}
      </div>
      <p className="mt-3 text-xs text-muted">
        Sample prices, costs and rules. Shapes are not official land registry plots.
      </p>
    </div>
  );
}
