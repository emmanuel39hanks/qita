import { useEffect, useEffectEvent, useRef, useState } from "react";
import { PLOT_REPORTS } from "@/contracts/report-kinds";
import type { Changes, Use } from "@/domain/feasibility";
import type { PlotDetail } from "@/domain/plots";
import { ReportForm } from "./ReportForm";

type Props = {
  plot: PlotDetail;
  use: Use;
  changes: Required<Changes>;
  /** A picture of the map for the cover. The report is made without it when this fails. */
  takePicture: () => Promise<string | null>;
  onData: () => void;
};

export function PlotReport({ plot, use, changes, takePicture, onData }: Props) {
  // Taken once, when the window opens. The map does not move behind it.
  const [picture, setPicture] = useState<string | null>(null);
  const taking = useRef<Promise<string | null>>(null);
  const take = useEffectEvent(takePicture);
  useEffect(() => {
    taking.current = take().catch(() => null);
    void taking.current.then(setPicture);
  }, []);
  return (
    <ReportForm
      kinds={PLOT_REPORTS}
      picture={picture}
      onData={onData}
      build={async (kind, brand) => ({
        kind,
        brand,
        use,
        changes,
        plot: plot.id ? { id: plot.id } : { shape: plot.geometry },
        // Someone quick can press the button before the map has finished drawing.
        picture: await taking.current,
      })}
    />
  );
}
