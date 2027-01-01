import { Circle, G, Line, Path, Svg, Text, View } from "@react-pdf/renderer";
import type { Geometry, Position } from "geojson";
import type { PlotDetail } from "@/domain/plots";
import { INK, MUTED, s, SOFT } from "../theme";

const W = 250,
  H = 220,
  PAD = 26;
const NICE = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

/** The plot and its buildable part, drawn to scale with north up. */
export function SitePlan({ plot, color }: { plot: PlotDetail; color: string }) {
  const outer = plot.geometry.coordinates[0];
  const [lng0, lat0] = outer[0];
  // Flat metres around the first corner. Accurate enough at the size of one plot.
  const metres = ([lng, lat]: Position): [number, number] => [
    (lng - lng0) * 111_320 * Math.cos((lat0 * Math.PI) / 180),
    (lat - lat0) * 110_850,
  ];
  const points = outer.map(metres);
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((W - 2 * PAD) / (maxX - minX), (H - 2 * PAD - 12) / (maxY - minY));
  const dx = (W - (maxX - minX) * k) / 2,
    dy = (H - 12 - (maxY - minY) * k) / 2;
  const ring = (r: Position[]) =>
    `${r
      .map(metres)
      .map(([x, y], i) => `${i ? "L" : "M"}${(dx + (x - minX) * k).toFixed(1)} ${(dy + (maxY - y) * k).toFixed(1)}`)
      .join(" ")}Z`;
  const path = (g: Geometry | null) =>
    g?.type === "Polygon"
      ? g.coordinates.map(ring).join(" ")
      : g?.type === "MultiPolygon"
        ? g.coordinates.flat().map(ring).join(" ")
        : "";
  const bar = NICE.findLast((n) => n * k <= 80) ?? NICE[0];
  return (
    <View style={{ backgroundColor: SOFT, borderRadius: 8, width: W }}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Path d={path(plot.geometry)} fill="#ffffff" stroke={INK} strokeWidth={1.4} fillRule="evenodd" />
        <Path
          d={path(plot.buildable)}
          fill={color}
          fillOpacity={0.22}
          stroke={color}
          strokeWidth={1}
          strokeDasharray="3 2"
          fillRule="evenodd"
        />
        {points.slice(0, -1).length <= 12 &&
          points
            .slice(0, -1)
            .map(([x, y], i) => <Circle key={i} cx={dx + (x - minX) * k} cy={dy + (maxY - y) * k} r={2} fill={INK} />)}
        <G>
          <Path
            d={`M${W - 18} 30L${W - 18} 14M${W - 22} 19L${W - 18} 13L${W - 14} 19`}
            stroke={INK}
            strokeWidth={1.2}
            fill="none"
          />
        </G>
        <Line x1={14} x2={14 + bar * k} y1={H - 10} y2={H - 10} stroke={INK} strokeWidth={1.6} />
      </Svg>
      <Text style={{ position: "absolute", right: 15, top: 30, fontSize: 8, fontWeight: 600 }}>N</Text>
      <Text style={{ position: "absolute", left: 20 + bar * k, top: H - 16, fontSize: 7.5, color: MUTED }}>
        {bar} m
      </Text>
      <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 14, paddingBottom: 9 }}>
        <Text style={s.small}>Solid: plot edge</Text>
        <Text style={s.small}>Shaded: buildable area</Text>
      </View>
    </View>
  );
}
