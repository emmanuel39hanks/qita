import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { PlotDetail, PlotFilter, PlotPoint } from "@/domain/plots";
import { exportPlot } from "@/features/plot/export-plot";
import type { Scenario } from "@/features/plot/use-scenario";
import type { FolderName, SavedDrawing, SavedMap } from "@/features/saved/use-saved";
import type { useSaving } from "@/features/saved/use-saving";
import { plotTitle } from "@/shared/lib/plot-title";
import { Modal } from "@/shared/ui/Modal";

// Opened on demand, so they do not slow down the first screen.
const PlotReport = dynamic(() => import("@/features/reports/PlotReport").then((m) => m.PlotReport));
const ShortlistReport = dynamic(() => import("@/features/reports/ShortlistReport").then((m) => m.ShortlistReport));
const SavedFolders = dynamic(() => import("@/features/saved/SavedFolders").then((m) => m.SavedFolders));

export type Dialog = "plot-report" | "list-report" | "saved-report" | "saved";

type Props = {
  dialog: Dialog;
  leaving: boolean;
  notice: ReactNode;
  plots: { all: PlotPoint[]; visible: PlotPoint[]; filter: PlotFilter };
  /** Only these plots go in the list report, when they were found by name. */ found: number[] | null;
  selected: PlotDetail | null;
  scenario: Scenario | null;
  saved: ReturnType<typeof useSaving>;
  /** The folder that is open when the saved items appear. */
  folder: FolderName | null;
  takePicture: () => Promise<string | null>;
  onClose: () => void;
  onReportSaved: () => void;
  onBackToSaved: () => void;
  onOpenPlot: (id: number) => void;
  onOpenDrawing: (d: SavedDrawing) => void;
  onOpenMap: (m: SavedMap) => void;
  onDraw: () => void;
};

const countOf = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;

/** What is on the frost. One modal stays open while its contents change from one step to the next. */
export function Dialogs({ dialog, leaving, notice, plots, found, selected, scenario, saved, onClose, ...rest }: Props) {
  /** Going somewhere on the map closes the modal first. */
  const leave =
    <T extends unknown[]>(go: (...to: T) => void) =>
    (...to: T) => {
      onClose();
      go(...to);
    };
  const intro = {
    saved: "Kept in this browser only",
    "plot-report": selected ? `${plotTitle(selected)}, ${selected.district}` : "",
    "list-report": found
      ? `The ${countOf(found.length, "plot")} you found`
      : `The ${countOf(plots.visible.length, "plot")} on the map`,
    "saved-report": `Your ${countOf(saved.plots.length, "saved plot")}`,
  }[dialog];
  return (
    <Modal
      title={dialog === "saved" ? "Saved" : "Create a report"}
      intro={intro}
      wide={dialog === "saved"}
      leaving={leaving}
      notice={notice}
      onBack={dialog === "saved-report" ? rest.onBackToSaved : undefined}
      onClose={onClose}
    >
      {dialog === "saved" && (
        <SavedFolders
          saved={saved}
          points={plots.all}
          startAt={rest.folder}
          onOpenPlot={leave(rest.onOpenPlot)}
          onOpenDrawing={leave(rest.onOpenDrawing)}
          onOpenMap={leave(rest.onOpenMap)}
          onRemove={saved.remove}
          onDraw={leave(rest.onDraw)}
          onSaveMap={saved.saveMap}
          onReport={rest.onReportSaved}
        />
      )}
      {dialog === "plot-report" && selected && scenario && (
        <PlotReport
          plot={selected}
          use={scenario.shown.use}
          changes={scenario.changes}
          takePicture={rest.takePicture}
          onData={() => exportPlot(selected, scenario)}
        />
      )}
      {dialog === "list-report" && <ShortlistReport filter={plots.filter} ids={found ?? undefined} />}
      {dialog === "saved-report" && <ShortlistReport ids={saved.plots.map((p) => p.id)} />}
    </Modal>
  );
}
