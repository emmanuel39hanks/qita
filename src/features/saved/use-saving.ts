import type { RefObject } from "react";
import type { PlotDetail, PlotFilter } from "@/domain/plots";
import type { MapController } from "@/features/map/map-controller";
import type { ViewOptions } from "@/features/map/view-options";
import { drawingId, mapId, useSaved, type FolderName } from "./use-saved";

type OnScreen = {
  map: RefObject<MapController | null>;
  selected: PlotDetail | null;
  filter: PlotFilter;
  view: ViewOptions;
};

/** Saves what is on the screen, with a picture of it: the open plot, the open drawing, or the map itself. */
export function useSaving({ map, selected, filter, view }: OnScreen, onProblem: (message: string) => void) {
  const saved = useSaved(onProblem);

  /** Saving still works when the picture fails. */
  const pictureOf = async (take: (m: MapController) => Promise<string | null>) =>
    map.current ? take(map.current).catch(() => null) : null;
  const hasRoom = (folder: FolderName) => {
    if (saved.isFull(folder)) onProblem(`You have saved the most ${folder} we keep. Remove one first.`);
    return !saved.isFull(folder);
  };

  function toggle() {
    if (!selected) return;
    const { id, geometry: shape, district, site } = selected;
    const folder = id ? "plots" : "drawings";
    if (saved.has(selected)) return saved.remove(folder, id ?? drawingId(shape));
    if (!hasRoom(folder)) return;
    const picture = pictureOf((m) => m.siteThumbnail(shape));
    if (id) void saved.add("plots", { id }, picture);
    else void saved.add("drawings", { id: drawingId(shape), shape, district, areaM2: site.areaM2 }, picture);
  }

  function saveMap() {
    const spot = map.current?.spot();
    if (!spot || !hasRoom("maps")) return;
    const current = { filter, view, spot };
    void saved.add(
      "maps",
      { id: mapId(current), ...current },
      pictureOf((m) => m.viewThumbnail()),
    );
  }

  return { ...saved, toggle, saveMap };
}
