import { Bookmark, Building2, FileText, Train, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { works as worksFor } from "@/domain/feasibility";
import type { PlotDetail, PlotStatus } from "@/domain/plots";
import { aed, distance, m2, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";
import { Button } from "@/shared/ui/Button";
import { GlassPanel } from "@/shared/ui/Card";
import { Dot } from "@/shared/ui/Dot";
import { Tabs } from "@/shared/ui/Tabs";
import { MoneyTab } from "./MoneyTab";
import type { Scenario } from "./use-scenario";
import { UseComparison } from "./UseComparison";
import { WhatIf } from "./WhatIf";

const STATUS: Record<PlotStatus, string> = {
  construction: "Building site",
  brownfield: "Cleared land",
  greenfield: "Undeveloped land",
  drawn: "Your drawing",
};
const TABS = [
  { id: "uses", label: "Uses" },
  { id: "money", label: "Money" },
  { id: "what-if", label: "What if?" },
] as const;
type Props = {
  plot: PlotDetail;
  scenario: Scenario;
  saved: boolean;
  onSave: () => void;
  onReport: () => void;
  onClose: () => void;
};

export function PlotCard({ plot, scenario, saved, onSave, onReport, onClose }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("uses");
  const { site } = plot;
  const { shown, best } = scenario;
  const works = worksFor(shown);
  return (
    <GlassPanel
      label="Plot details"
      closeLabel="Close plot"
      onClose={onClose}
      className="absolute inset-x-2 bottom-2 h-[56dvh] md:inset-x-auto md:top-[178px] md:right-5 md:bottom-10 md:h-auto md:w-[400px]"
    >
      <header className="flex items-start justify-between gap-4 px-5 pt-10 pb-3.5">
        <div className="min-w-0">
          <h2 className="truncate text-[21px] font-semibold tracking-tight">{plotTitle(plot)}</h2>
          <p className="text-[13px] text-muted">
            {plot.district} · {STATUS[plot.status]}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[13px] text-muted">Land value</p>
          <p
            className="text-[21px] font-semibold tracking-tight tabular-nums"
            style={{ color: works ? USE_COLOR[shown.use] : undefined }}
          >
            {works ? aed(shown.landValue) : "None"}
          </p>
        </div>
      </header>
      <dl className="mx-5 grid grid-cols-3 divide-x divide-ink/10 border-y border-ink/10 py-3">
        <Fact
          icon={<Dot color={USE_COLOR[shown.use]} />}
          value={USE_LABEL[shown.use]}
          label={best?.use === shown.use ? "Best use" : "Shown use"}
        />
        <Fact icon={<Icon of={Building2} />} value={`${shown.floors} floors`} label={m2(site.areaM2)} />
        <Fact
          icon={<Icon of={Train} />}
          value={site.metroM === null ? "None near" : distance(site.metroM)}
          label={plot.station ?? "Metro"}
        />
      </dl>
      <div className="px-5 pt-3.5">
        <Tabs label="Plot details" tabs={[...TABS]} value={tab} onChange={setTab} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-3 pb-4">
        {tab === "uses" && (
          <UseComparison
            results={scenario.results}
            best={best?.use ?? null}
            shown={shown.use}
            onPick={scenario.setUse}
          />
        )}
        {tab === "money" && <MoneyTab result={shown} />}
        {tab === "what-if" && <WhatIf plot={plot} scenario={scenario} />}
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Sample prices, costs and rules. Shapes are not official land registry plots.
        </p>
      </div>
      <footer className="flex gap-2 border-t border-ink/10 p-3">
        <Button tone="quiet" onClick={onSave}>
          <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
          {saved ? "Saved" : "Save"}
        </Button>
        <Button tone="solid" className="flex-1" onClick={onReport}>
          <FileText size={16} />
          Create report
        </Button>
      </footer>
    </GlassPanel>
  );
}

const Icon = ({ of: Shape }: { of: LucideIcon }) => <Shape size={14} className="shrink-0" aria-hidden />;
function Fact({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col-reverse px-3 first:pl-0 last:pr-0">
      <dt className="mt-0.5 truncate text-[12.5px] text-muted" title={label}>
        {label}
      </dt>
      <dd className="flex items-center gap-1.5 text-[13.5px] font-medium whitespace-nowrap tabular-nums">
        {icon}
        {value}
      </dd>
    </div>
  );
}
