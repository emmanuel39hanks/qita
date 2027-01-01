import { Minus, Navigation, PersonStanding, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import type { Camera, MapController } from "./map-controller";

const START: Camera = { bearing: 0, pitch: 0, atMin: false, atMax: false };

/** Zoom, tilt and north as one quiet strip. North only shows once the map is turned. */
type Props = { map: MapController; /** Goes down to the street. */ onDropIn: () => void; className?: string };

export function MapButtons({ map, onDropIn, className = "" }: Props) {
  const [camera, setCamera] = useState(START);
  useEffect(() => map.watchCamera(setCamera), [map]);
  const tilted = camera.pitch > 5;
  const turned = Math.abs(camera.bearing) > 1;
  return (
    <div role="group" aria-label="Map controls" className={`card z-10 flex flex-col p-1 ${className}`}>
      <Item label="Zoom in" disabled={camera.atMax} onClick={() => map.zoomBy(1)}>
        <Plus size={18} />
      </Item>
      <Item label="Zoom out" disabled={camera.atMin} onClick={() => map.zoomBy(-1)}>
        <Minus size={18} />
      </Item>
      <Item label={tilted ? "Flat view" : "3D view"} onClick={() => map.toggleTilt()}>
        <span aria-hidden className="text-[13px] font-semibold">
          {tilted ? "2D" : "3D"}
        </span>
      </Item>
      <Item label="Drop in to the street" onClick={onDropIn}>
        <PersonStanding size={19} />
      </Item>
      {turned && (
        <Item label="Point north" onClick={() => map.pointNorth()}>
          <Navigation size={16} fill="currentColor" style={{ transform: `rotate(${-45 - camera.bearing}deg)` }} />
        </Item>
      )}
    </div>
  );
}

const Item = ({ label, ...rest }: React.ComponentProps<"button"> & { label: string }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className="grid size-10 place-items-center rounded-[10px] transition-colors hover:bg-ink/6 disabled:text-muted/40"
    {...rest}
  />
);
