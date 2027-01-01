import { ChartNoAxesColumn, FileText, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { isEmptyFilter } from "@/domain/plots";
import { Ask, type AskHandle } from "@/features/assistant/Ask";
import { PlotCard } from "@/features/plot/PlotCard";
import { AboutCard } from "./AboutCard";
import { DrawBar } from "./DrawBar";
import { Filters } from "./Filters";
import { Insights } from "./Insights";
import { LayersPanel } from "./LayersPanel";
import { Tools } from "./Tools";
import type { Screen } from "./use-screen";

type Sheet = "filters" | "insights" | null;
/** From the top of the plot card to the building, with the gap below the card. */
const ABOVE_CARD_PX = 80;
const above = "absolute bottom-[104px] left-1/2 -translate-x-1/2";

/** Everything you can do, in one bar at the bottom. It opens one thing at a time, and an open plot takes its place. */
export function Dock({ s, ask }: { s: Screen; ask: React.Ref<AskHandle> }) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const { plots, selected, scenario, mode } = s;
  const card = selected && scenario;
  const open = mode === "explore" && !card ? sheet : null;
  const show = (next: Sheet) => {
    if (mode !== "explore") s.changeMode("explore");
    setSheet(open === next ? null : next);
  };

  if (s.drawing)
    return (
      <DrawBar
        kind={s.drawing}
        draft={s.draft}
        onCancel={() => s.changeMode("explore")}
        className="inset-x-0 bottom-9 mx-auto"
      />
    );
  return (
    <>
      {!card && mode === "layers" && (
        <LayersPanel
          currency={s.city.currency}
          hasMetro={s.hasMetro}
          view={s.view}
          onChange={s.setView}
          className={above}
        />
      )}
      {!card && mode === "about" && <AboutCard count={plots.all.length} city={s.city} className={above} />}
      {open && (
        <section
          key={open}
          aria-label={open === "filters" ? "Filters" : "Insights"}
          className={`rise absolute inset-x-0 bottom-[104px] z-20 mx-auto flex max-h-[calc(100dvh-190px)] flex-col overflow-y-auto rounded-[22px] bg-white p-5 shadow-sheet ${open === "filters" ? "w-[min(760px,94vw)]" : "w-[min(440px,94vw)]"}`}
        >
          {open === "filters" ? <Filters s={s} /> : <Insights s={s} />}
        </section>
      )}
      <div
        className={`bottom-row pointer-events-none absolute inset-x-0 bottom-9 z-20 flex items-end justify-center gap-2.5 *:pointer-events-auto max-md:bottom-2 ${card ? "max-md:flex-col max-md:items-center" : ""}`}
      >
        <Ask
          ref={ask}
          setting={s.setting}
          assistant={s.assistant}
          buildings={s.future}
          blocked={s.dialog.dialog !== null}
          onPreview={s.setPreview}
          onOpen={s.openPlot}
          onReport={() => s.openReport()}
        />
        {card ? (
          <PlotCard
            key={selected.id ?? "drawn"}
            plot={selected}
            scenario={scenario}
            saved={s.saved.has(selected)}
            onSave={s.saved.toggle}
            onReport={() => s.openReport()}
            onLook={s.lookOut}
            onDropIn={s.dropIn}
            onResize={(px) => s.map?.keepClear(selected, px + ABOVE_CARD_PX)}
            onClose={s.closePlot}
          />
        ) : (
          <nav aria-label="Tools" className="dock flex items-center gap-1 rounded-[20px] bg-brand p-1.5 text-white">
            <Action
              icon={SlidersHorizontal}
              label={isEmptyFilter(plots.filter) ? "Filter" : "Filtered"}
              aria-expanded={open === "filters"}
              onClick={() => show("filters")}
            />
            <Action
              icon={ChartNoAxesColumn}
              label="Insights"
              aria-expanded={open === "insights"}
              onClick={() => show("insights")}
            />
            <Action icon={FileText} label="Report" disabled={!plots.visible.length} onClick={() => s.openReport()} />
            <i className="mx-1 hidden h-6 w-px bg-white/25 md:block" />
            <div className="hidden gap-0.5 md:flex">
              <Tools s={s} />
            </div>
          </nav>
        )}
      </div>
    </>
  );
}

const Action = ({
  icon: Icon,
  label,
  ...rest
}: React.ComponentProps<"button"> & { icon: LucideIcon; label: string }) => (
  <button
    type="button"
    className="tool flex h-10 shrink-0 items-center gap-2 rounded-[10px] px-3 text-[13.5px] font-medium transition-colors disabled:opacity-50"
    {...rest}
  >
    <Icon size={17} />
    <span className="max-lg:sr-only">{label}</span>
  </button>
);
