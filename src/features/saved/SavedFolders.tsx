import { FileText } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { CITIES, currencyOf } from "@/domain/planning/cities";
import type { PlotPoint } from "@/domain/plots";
import { describeFilter } from "@/shared/lib/describe-filter";
import { m2, money, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";
import { Button } from "@/shared/ui/Button";
import { Folder } from "@/shared/ui/Folder";
import { Tabs } from "@/shared/ui/Tabs";
import { CompareTable, SIDE_BY_SIDE } from "./CompareTable";
import { flyBack, flyOut } from "./fly";
import { Picture } from "./Picture";
import { SavedCard, type CardInfo } from "./SavedCard";
import type { FolderName, Saved, SavedDrawing, SavedMap } from "./use-saved";

const FOLDERS: { id: FolderName; name: string; one: string; color: string; empty: string }[] = [
  { id: "plots", name: "Plots", one: "plot", color: "#2f8a5b", empty: "Open a plot on the map and choose Save." },
  {
    id: "drawings",
    name: "Drawings",
    one: "drawing",
    color: "#3b82c4",
    empty: "Draw a plot on the map and choose Save.",
  },
  { id: "maps", name: "Maps", one: "map", color: "#d09a2c", empty: "Save the map with its filters, colours and view." },
];
const VIEWS = [
  { id: "cards", label: "Cards" },
  { id: "compare", label: "Compare" },
] as const;

const COLORED_BY = { use: "best use", value: "land value", metro: "metro distance" };

type Props = {
  saved: Saved;
  /** All plots, for the names and values on the cards. */ points: PlotPoint[];
  /** The folder to start with. */ startAt: FolderName | null;
  onOpenPlot: (id: number) => void;
  onOpenDrawing: (d: SavedDrawing) => void;
  onOpenMap: (m: SavedMap) => void;
  onRemove: (folder: FolderName, id: number | string) => void;
  onDraw: () => void;
  onSaveMap: () => void;
  onReport: () => void;
};
type Entry = CardInfo & { id: number | string; open: () => void };

/** Three folders. Opening one sends its cards out below it. */
export function SavedFolders(props: Props) {
  const { saved, startAt, onRemove, onReport } = props;
  const [open, setOpen] = useState(startAt);
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("cards");
  const row = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLUListElement>(null);
  const entries = entriesOf(props);
  const folderAt = (id: FolderName) => row.current!.children[FOLDERS.findIndex((f) => f.id === id)] as HTMLElement;

  useLayoutEffect(() => {
    if (open && cards.current) flyOut(cards.current, folderAt(open));
  }, [open]);

  async function toggle(id: FolderName) {
    if (open && cards.current) await flyBack(cards.current, folderAt(open));
    setView("cards");
    setOpen(open === id ? null : id);
  }

  function remove(folder: FolderName, id: number | string) {
    // The pressed button is about to go. The keyboard continues from the next card, or the folder when none is left.
    const all = cards.current!.children;
    const at = entries[folder].findIndex((e) => e.id === id);
    const next = all[at + 1] ?? all[at - 1] ?? folderAt(folder);
    next.querySelector<HTMLElement>("[data-remove], [aria-expanded]")?.focus({ preventScroll: true });
    onRemove(folder, id);
  }

  const add: Partial<Record<FolderName, { label: string; onClick: () => void }>> = {
    drawings: { label: "Draw a plot", onClick: props.onDraw },
    maps: { label: "Save this map", onClick: props.onSaveMap },
  };
  const info = FOLDERS.find((f) => f.id === open);
  const shown = open ? entries[open] : [];
  return (
    <>
      <div ref={row} className="mx-auto grid max-w-[720px] grid-cols-2 gap-4 sm:grid-cols-3">
        {FOLDERS.map(({ id, name, one, color }, i) => (
          <Folder
            key={id}
            name={name}
            color={color}
            count={`${entries[id].length} ${one}${entries[id].length === 1 ? "" : "s"}`}
            items={entries[id].map((e) => (
              <Picture key={e.id} src={e.picture} color={e.color} />
            ))}
            open={open === id}
            onToggle={() => void toggle(id)}
            add={add[id]}
            style={{ "--i": i + 1 } as React.CSSProperties}
          />
        ))}
      </div>
      {info && (
        <section aria-label={info.name} className="mt-7">
          {open === "plots" && shown.length > 0 && (
            <div className="rise mb-4 flex items-center justify-between gap-3">
              <div className="w-[190px]">
                {shown.length > 1 && <Tabs label="Show as" tabs={[...VIEWS]} value={view} onChange={setView} />}
              </div>
              <Button tone="solid" onClick={onReport}>
                <FileText size={16} />
                Create report
              </Button>
            </div>
          )}
          {!shown.length && (
            <div className="rise flex flex-col items-center gap-3 py-5 text-sm text-muted">
              {info.empty}
              {add[info.id] && (
                <Button tone="solid" onClick={add[info.id]!.onClick}>
                  {add[info.id]!.label}
                </Button>
              )}
            </div>
          )}
          {open === "plots" && view === "compare" && shown.length > 1 ? (
            <>
              <CompareTable ids={saved.plots.map((p) => p.id)} onOpen={props.onOpenPlot} />
              {shown.length > SIDE_BY_SIDE && (
                <p className="mt-2 text-center text-xs text-muted">
                  The last {SIDE_BY_SIDE} of {shown.length}. The report covers them all.
                </p>
              )}
            </>
          ) : (
            <ul ref={cards} className="flex flex-wrap justify-center gap-3">
              {shown.map((e) => (
                <SavedCard key={e.id} {...e} onOpen={e.open} onRemove={() => remove(info.id, e.id)} />
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

function entriesOf({ saved, points, onOpenPlot, onOpenDrawing, onOpenMap }: Props): Record<FolderName, Entry[]> {
  const byId = new Map(points.map((p) => [p.id, p]));
  return {
    plots: saved.plots.map(({ id, picture }) => {
      const p = byId.get(id);
      return {
        id,
        picture,
        title: plotTitle(p ?? { id, name: null }),
        note:
          p?.use && p.landValue !== null
            ? `${USE_LABEL[p.use]}, ${money(p.landValue, currencyOf(p))}`
            : (p?.district ?? ""),
        color: p?.use ? USE_COLOR[p.use] : undefined,
        open: () => onOpenPlot(id),
      };
    }),
    drawings: saved.drawings.map((d) => ({
      id: d.id,
      picture: d.picture,
      title: d.district,
      note: m2(d.areaM2),
      open: () => onOpenDrawing(d),
    })),
    maps: saved.maps.map((m) => ({
      id: m.id,
      picture: m.picture,
      title: [CITIES[m.filter.city ?? "dubai"].name, describeFilter(m.filter)].filter(Boolean).join(", "),
      note: `Coloured by ${COLORED_BY[m.view.colorBy]}${m.spot.pitch > 5 ? ", 3D" : ""}`,
      open: () => onOpenMap(m),
    })),
  };
}
