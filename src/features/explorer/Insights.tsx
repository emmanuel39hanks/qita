import { useState } from "react";
import { MetroChart } from "@/features/overview/MetroChart";
import { PlotRows } from "@/features/overview/PlotRows";
import { Tabs } from "@/shared/ui/Tabs";
import type { Screen } from "./use-screen";

const INSIGHTS = [
  { id: "top", label: "Highest value" },
  { id: "metro", label: "Near the metro" },
] as const;

/** One chart or list at a time. */
export function Insights({ s }: { s: Screen }) {
  const [tab, setTab] = useState<(typeof INSIGHTS)[number]["id"]>("top");
  return (
    <>
      {s.hasMetro ? (
        <Tabs label="Insights" tabs={[...INSIGHTS]} value={tab} onChange={setTab} />
      ) : (
        <h2 className="text-[15px] font-semibold">Highest value</h2>
      )}
      {tab === "top" || !s.hasMetro ? (
        <div className="-mx-4 mt-2 max-h-[340px] overflow-y-auto">
          <PlotRows plots={s.plots.visible} onSelect={s.openPlot} />
        </div>
      ) : (
        <MetroChart plots={s.plots.visible} currency={s.city.currency} />
      )}
    </>
  );
}
