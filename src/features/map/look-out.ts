import type { Position } from "geojson";
import { LngLat, type Map as MapLibre } from "maplibre-gl";
import { FLOOR_M } from "@/shared/lib/building-shape";
import { clearsAt, crossings, flatten, type Block } from "./sight";

const EYE_M = 1.6;
const AHEAD_M = 450;
const M_PER_DEGREE = 110_950;
const RAD = Math.PI / 180;
const VIEW_DEG = 52;
/** Further than this, the map does not load the buildings on the way, so we cannot say what hides what. */
const KNOWN_M = 5000;
/** A landmark right next door is usually hidden by its neighbours, so start with one further off. */
const NEXT_DOOR_M = 700;

/** Where someone stands, and which way they look. Tilt is in degrees above the horizon. */
export type Look = {
  floor: number;
  bearing: number;
  tilt: number;
  /** The lowest floor that sees each landmark. Infinity when none does, and missing until it is worked out. */
  seenFrom: Record<string, number>;
};
export type Landmark = { name: string; at: Position; top: number; bearing: number; distanceM: number };
const LANDMARKS: [string, number, number, number][] = [
  ["Burj Khalifa", 55.2744, 25.1972, 828],
  ["Burj Al Arab", 55.1853, 25.1412, 321],
  ["Museum of the Future", 55.2819, 25.2192, 77],
  ["Dubai Frame", 55.3003, 25.2355, 150],
  ["Ain Dubai", 55.1238, 25.08, 250],
  ["Kingdom Centre", 46.6744, 24.7114, 302],
  ["Al Faisaliyah Tower", 46.685, 24.6902, 267],
  ["PIF Tower", 46.6415, 24.7637, 385],
  ["Burj Rafal", 46.6323, 24.7924, 308],
  ["Al Masmak Palace", 46.7133, 24.6312, 18],
  ["King Fahd's Fountain", 39.145, 21.5157, 312],
  ["Jeddah Tower", 39.0829, 21.7341, 376],
];
/** Landmarks of another city are no use from here. */
const SAME_CITY_M = 100_000;

export function landmarksFrom(from: Position): Landmark[] {
  return LANDMARKS.map(([name, lng, lat, top]) => {
    const [east, north] = flatten(from)([lng, lat]);
    return {
      name,
      at: [lng, lat],
      top,
      bearing: (Math.atan2(east, north) / RAD + 360) % 360,
      distanceM: Math.hypot(east, north),
    };
  })
    .filter((l) => l.distanceM < SAME_CITY_M)
    .sort((a, b) => a.distanceM - b.distanceM);
}

/** Where a direction sits on the screen, at the height of the horizon. Null when it is out of view. */
export function screenSpot(bearing: number, look: Look, width: number, height: number) {
  const turn = ((bearing - look.bearing + 540) % 360) - 180;
  const half = Math.tan((VIEW_DEG / 2) * RAD);
  const x = width / 2 + (Math.tan(turn * RAD) / half) * (height / 2);
  if (Math.abs(turn) > 80 || x < 60 || x > width - 60) return null;
  return { x, y: height / 2 + (Math.tan(look.tilt * RAD) / half) * (height / 2) };
}

/** Stands at a window of a building that does not exist yet. Dragging turns the head, not the map. */
export class LookOut {
  private at: { centre: Position; wall: Position[]; floors: number } | null = null;
  private look: Look = { floor: 1, bearing: 0, tilt: 0, seenFrom: {} };
  private maxPitch: number;
  private stop: (() => void) | null = null;

  constructor(
    private map: MapLibre,
    private blocks: () => Block[],
    private changed: (look: Look | null) => void,
  ) {
    this.maxPitch = map.getMaxPitch();
  }

  get active() {
    return this.at !== null;
  }

  /** `wall` is the outline of the building, and `centre` a point inside it. */
  enter(centre: Position, wall: Position[], floors: number) {
    const landmarks = landmarksFrom(centre);
    const first = landmarks.find((l) => l.distanceM > NEXT_DOOR_M) ?? landmarks[0];
    this.at = { centre, wall, floors };
    this.look = { floor: floors, bearing: first.bearing, tilt: -4, seenFrom: {} };
    this.map.stop();
    this.map.setMaxPitch(95);
    this.map.setCenterClampedToGround(false);
    this.map.setVerticalFieldOfView(VIEW_DEG);
    this.hands(false);
    this.listen();
    this.apply();
  }

  move(change: Partial<Look>) {
    if (!this.at) return;
    this.look = { ...this.look, ...change };
    this.apply();
  }

  leave() {
    if (!this.at) return;
    this.at = null;
    this.stop?.();
    this.map.setVerticalFieldOfView(36.87);
    this.map.setCenterClampedToGround(true);
    this.map.jumpTo({ pitch: 56 });
    this.map.setMaxPitch(this.maxPitch);
    this.hands(true);
    this.changed(null);
  }

  /** The point on the wall that faces a direction, just outside the glass. */
  private window(bearing: number): Position {
    const { centre, wall } = this.at!;
    const flat = flatten(centre);
    const way: [number, number] = [Math.sin(bearing * RAD), Math.cos(bearing * RAD)];
    return step(centre, bearing, Math.max(0, ...crossings(wall.map(flat), way)) + 1);
  }

  private apply() {
    const { floor, bearing, tilt } = this.look;
    const stand = this.window(bearing);
    const ahead = step(stand, bearing, AHEAD_M);
    const height = heightOf(floor);
    this.map.jumpTo(
      this.map.calculateCameraOptionsFromTo(
        new LngLat(stand[0], stand[1]),
        height,
        new LngLat(ahead[0], ahead[1]),
        height + Math.tan(tilt * RAD) * AHEAD_M,
      ),
    );
    this.changed(this.look);
  }

  /** Checks the landmarks in front of the window, once the buildings on the way are loaded. */
  private check() {
    if (!this.at) return;
    const { centre } = this.at;
    const box = this.map.getContainer();
    const ahead = landmarksFrom(centre).filter(
      (l) =>
        l.distanceM < KNOWN_M &&
        !(l.name in this.look.seenFrom) &&
        screenSpot(l.bearing, this.look, box.clientWidth, box.clientHeight),
    );
    if (!ahead.length) return;
    const blocks = this.blocks();
    const seenFrom = { ...this.look.seenFrom };
    for (const l of ahead) {
      const height = clearsAt(this.window(l.bearing), l.at, l.top, blocks);
      const floor = Math.max(1, Math.ceil((height - EYE_M) / FLOOR_M) + 1);
      seenFrom[l.name] = floor > this.at.floors ? Infinity : floor;
    }
    this.look = { ...this.look, seenFrom };
    this.changed(this.look);
  }

  private listen() {
    const box = this.map.getCanvasContainer();
    let from: { x: number; y: number; look: Look } | null = null;
    const down = (e: PointerEvent) => {
      from = { x: e.clientX, y: e.clientY, look: this.look };
      box.setPointerCapture(e.pointerId);
    };
    const drag = (e: PointerEvent) => {
      if (!from) return;
      this.move({
        bearing: (from.look.bearing - (e.clientX - from.x) * 0.12 + 360) % 360,
        tilt: Math.max(-35, Math.min(12, from.look.tilt + (e.clientY - from.y) * 0.08)),
      });
    };
    const up = () => {
      from = null;
    };
    const life = new AbortController();
    const { signal } = life;
    box.addEventListener("pointerdown", down, { signal });
    box.addEventListener("pointermove", drag, { signal });
    box.addEventListener("pointerup", up, { signal });
    box.addEventListener("pointercancel", up, { signal });
    const idle = this.map.on("idle", () => this.check());
    this.stop = () => {
      life.abort();
      idle.unsubscribe();
    };
  }

  /** The map's own gestures move the ground, which makes no sense from a window. */
  private hands(on: boolean) {
    const { dragPan, dragRotate, scrollZoom, doubleClickZoom } = this.map;
    const { touchZoomRotate, touchPitch, keyboard, boxZoom } = this.map;
    for (const h of [dragPan, dragRotate, scrollZoom, doubleClickZoom, touchZoomRotate, touchPitch, keyboard, boxZoom])
      if (on) h.enable();
      else h.disable();
  }
}

const heightOf = (floor: number) => (floor - 1) * FLOOR_M + EYE_M;
const step = ([lng, lat]: Position, bearing: number, m: number): Position => [
  lng + (Math.sin(bearing * RAD) * m) / (M_PER_DEGREE * Math.cos(lat * RAD)),
  lat + (Math.cos(bearing * RAD) * m) / M_PER_DEGREE,
];
