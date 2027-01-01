import { area, length, lineString, polygon } from "@turf/turf";
import type { Feature, Polygon, Position } from "geojson";
import type { LngLat, Map as MapLibre, MapMouseEvent } from "maplibre-gl";
import { setOverlay } from "./layers";

export type Draft = { areaM2: number; lengthM: number; corners: number };
export const EMPTY_DRAFT: Draft = { areaM2: 0, lengthM: 0, corners: 0 };
/** "plot" closes into a shape and is sent for study. "measure" only shows the distance. */
export type DrawKind = "plot" | "measure";
const SNAP_PX = 14;
const close = (p: Position[]): Position[] => [...p, p[0]];
const at = (p: LngLat): Position => [p.lng, p.lat];

/** Click to add corners. For a plot, click the first corner or press Enter to finish. Backspace removes the last corner. */
export class DrawTool {
  private corners: Position[] = [];
  kind: DrawKind | null = null;

  constructor(
    private map: MapLibre,
    private on: { change: (d: Draft) => void; done: (shape: Polygon) => void },
  ) {}

  /** Pass null to stop. */
  start(kind: DrawKind | null) {
    if (this.kind === kind) return;
    const active = kind !== null;
    this.kind = kind;
    this.corners = [];
    this.paint();
    this.map.getCanvas().style.cursor = active ? "crosshair" : "";
    window.removeEventListener("keydown", this.key);
    if (active) {
      this.map.doubleClickZoom.disable();
      window.addEventListener("keydown", this.key);
    } else {
      this.map.doubleClickZoom.enable();
    }
  }

  click(e: MapMouseEvent) {
    const [first] = this.corners;
    if (
      this.kind === "plot" &&
      this.corners.length >= 3 &&
      this.map.project(first as [number, number]).dist(e.point) < SNAP_PX
    )
      return this.finish();
    this.corners.push(at(e.lngLat));
    this.paint();
  }

  move(e: MapMouseEvent) {
    if (this.corners.length) this.paint(at(e.lngLat));
  }

  private key = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === "Enter") this.finish();
    if (e.key === "Backspace") {
      this.corners.pop();
      this.paint();
    }
  };

  private finish() {
    if (this.kind !== "plot" || this.corners.length < 3) return;
    const shape: Polygon = { type: "Polygon", coordinates: [close(this.corners)] };
    this.start(null);
    this.on.done(shape);
  }

  private paint(pointer?: Position) {
    const line = pointer ? [...this.corners, pointer] : this.corners;
    const features: Feature[] = this.corners.map((c) => ({
      type: "Feature",
      properties: {},
      geometry: { type: "Point", coordinates: c },
    }));
    if (line.length > 1)
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: this.kind === "plot" && line.length > 2 ? close(line) : line },
      });
    const filled = line.length > 2 ? polygon([close(line)]) : null;
    if (filled && this.kind === "plot") features.push(filled);
    setOverlay(this.map, "draft", features);
    this.on.change({
      areaM2: filled ? area(filled) : 0,
      lengthM: line.length > 1 ? length(lineString(line), { units: "meters" }) : 0,
      corners: this.corners.length,
    });
  }
}
