import { Maximize, Minimize, Minus, Navigation, Plus } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Camera, MapController } from "./map-controller";

type Props = { map: MapController; /** Moves the buttons clear of the open plot card. */ beside: boolean };
const START: Camera = { bearing: 0, pitch: 0, atMin: false, atMax: false };

const watchFullscreen = (notify: () => void) => {
  document.addEventListener("fullscreenchange", notify);
  return () => document.removeEventListener("fullscreenchange", notify);
};

export function MapControls({ map, beside }: Props) {
  const [camera, setCamera] = useState(START);
  useEffect(() => map.watchCamera(setCamera), [map]);
  const full = useSyncExternalStore(
    watchFullscreen,
    () => document.fullscreenElement !== null,
    () => false,
  );
  // iPhones have no full screen for web pages.
  const canFill = useSyncExternalStore(
    () => () => {},
    () => document.fullscreenEnabled,
    () => false,
  );
  const tilted = camera.pitch > 5;
  const toggleFull = () =>
    void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  return (
    <div
      role="group"
      aria-label="Map controls"
      className={`absolute top-[168px] right-3 z-10 flex flex-col gap-2 transition-[right] md:top-[148px] ${beside ? "md:right-[436px]" : "md:right-5"}`}
    >
      <div className="card flex flex-col divide-y divide-line overflow-hidden">
        <Control label="Zoom in" disabled={camera.atMax} onClick={() => map.zoomBy(1)}>
          <Plus size={18} />
        </Control>
        <Control label="Zoom out" disabled={camera.atMin} onClick={() => map.zoomBy(-1)}>
          <Minus size={18} />
        </Control>
      </div>
      <div className="card flex flex-col divide-y divide-line overflow-hidden">
        <Control label={tilted ? "Flat view" : "3D view"} onClick={() => map.toggleTilt()}>
          <span aria-hidden className="text-[13px] font-semibold">
            {tilted ? "2D" : "3D"}
          </span>
        </Control>
        <Control label="Point north" onClick={() => map.pointNorth()}>
          <Navigation size={16} fill="currentColor" style={{ transform: `rotate(${-45 - camera.bearing}deg)` }} />
        </Control>
        {canFill && (
          <Control label={full ? "Leave full screen" : "Full screen"} onClick={toggleFull}>
            {full ? <Minimize size={17} /> : <Maximize size={17} />}
          </Control>
        )}
      </div>
    </div>
  );
}

function Control({ label, ...rest }: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="grid size-10 place-items-center transition-colors hover:bg-paper disabled:text-muted/40 md:size-11 focus-visible:-outline-offset-2"
      {...rest}
    />
  );
}
