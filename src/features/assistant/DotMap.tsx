import { memo, useMemo } from "react";
import type { PlotPoint } from "@/domain/plots";
import { USE_COLOR } from "@/shared/lib/format";

const [WIDE, TALL, EDGE] = [52, 38, 3];

/** Every plot in the city as a speck, with the ones a suggestion finds in colour. */
export const DotMap = memo(function DotMap({ all, found }: { all: PlotPoint[]; found: PlotPoint[] }) {
  const place = useMemo(() => placer(all), [all]);
  const rest = useMemo(() => all.map((p) => place(p, 1)).join(""), [all, place]);
  const colors = useMemo(() => {
    const by = new Map<string, string>();
    for (const p of found) {
      const color = p.use ? USE_COLOR[p.use] : "#1f5b4a";
      by.set(color, (by.get(color) ?? "") + place(p, found.length < 12 ? 4.5 : 2));
    }
    return [...by];
  }, [found, place]);
  return (
    <svg viewBox={`0 0 ${WIDE} ${TALL}`} className="h-[38px] w-[52px] shrink-0 rounded-[9px] bg-white/70" aria-hidden>
      <path d={rest} fill="#c3c8c0" />
      {colors.map(([color, d]) => (
        <path key={color} d={d} fill={color} />
      ))}
    </svg>
  );
});

function placer(all: PlotPoint[]) {
  const [x, y] = [all.map((p) => p.lng), all.map((p) => p.lat)];
  const [west, east, south, north] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
  // A degree is shorter from west to east than from south to north.
  const narrow = Math.cos((south * Math.PI) / 180);
  const scale = Math.min((WIDE - 2 * EDGE) / ((east - west) * narrow || 1), (TALL - 2 * EDGE) / (north - south || 1));
  const left = (WIDE - (east - west) * narrow * scale) / 2;
  const top = (TALL - (north - south) * scale) / 2;
  return ({ lng, lat }: PlotPoint, size: number) => {
    const [px, py] = [left + (lng - west) * narrow * scale, top + (north - lat) * scale];
    return `M${(px - size / 2).toFixed(1)} ${(py - size / 2).toFixed(1)}h${size}v${size}h-${size}z`;
  };
}
