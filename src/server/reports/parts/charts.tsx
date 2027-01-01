import { G, Line, Path, Rect, Svg, Text, View } from "@react-pdf/renderer";
import { STEPS, type CashFlow, type Cell } from "@/domain/appraisal";
import type { Currency } from "@/domain/planning/cities";
import { costLines, works, type Result, type Use } from "@/domain/feasibility";
import { money, short, signed, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { COST, INK, LINE, MUTED, s } from "../theme";

export function UseBars({ results, shown }: { results: Result[]; shown: Use }) {
  const top = Math.max(1, ...results.filter(works).map((r) => r.landValue));
  return (
    <View style={{ gap: 9 }}>
      {results.map((r) => (
        <View key={r.use} wrap={false}>
          <View style={s.between}>
            <Text style={{ fontWeight: r.use === shown ? 600 : 400 }}>{USE_LABEL[r.use]}</Text>
            <Text style={{ fontWeight: r.use === shown ? 600 : 400, color: works(r) ? INK : MUTED }}>
              {!r.allowed
                ? "Not allowed"
                : r.viable
                  ? money(r.landValue, r.currency)
                  : `${money(r.landValue, r.currency)}, loses money`}
            </Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: LINE, marginTop: 3 }}>
            {works(r) && (
              <View
                style={{
                  height: 6,
                  borderRadius: 3,
                  width: `${Math.max(2, (r.landValue / top) * 100)}%`,
                  backgroundColor: USE_COLOR[r.use],
                }}
              />
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const W = 507;

/** From finished value down to what is left for the land. */
export function Waterfall({ r, color }: { r: Result; color: string }) {
  if (r.value <= 0) return <Text style={s.muted}>{r.why}</Text>;
  const steps: [string, number, number, string][] = [];
  let level = r.value;
  steps.push(["Finished value", 0, r.value, INK]);
  for (const { label, amount } of costLines(r)) {
    level -= amount;
    steps.push([label, level, amount, COST]);
  }
  steps.push(["Left for the land", Math.min(0, r.landValue), Math.abs(r.landValue), color]);
  const low = Math.min(0, r.landValue),
    H = 150,
    k = H / (r.value - low),
    gap = W / steps.length,
    w = gap - 16;
  const y = (v: number) => 14 + (r.value - v) * k;
  return (
    <View wrap={false}>
      <Svg width={W} height={H + 20} viewBox={`0 0 ${W} ${H + 20}`}>
        {steps.map(([label, base, size, fill], i) => (
          <G key={label}>
            <Rect x={i * gap + 8} y={y(base + size)} width={w} height={Math.max(1.5, size * k)} rx={3} fill={fill} />
            {i < steps.length - 1 && (
              <Line
                x1={i * gap + 8 + w}
                x2={(i + 1) * gap + 8}
                y1={y(i === 0 ? size : base)}
                y2={y(i === 0 ? size : base)}
                stroke="#a9b0aa"
                strokeWidth={0.7}
                strokeDasharray="2 2"
              />
            )}
          </G>
        ))}
        <Line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="#c9cec9" strokeWidth={0.8} />
      </Svg>
      <View style={{ flexDirection: "row" }}>
        {steps.map(([label, , size], i) => (
          <View key={label} style={{ width: gap, paddingHorizontal: 3 }}>
            <Text style={{ textAlign: "center", fontSize: 8.5, fontWeight: 600 }}>
              {i === 0
                ? money(size, r.currency)
                : i === steps.length - 1
                  ? money(r.landValue, r.currency)
                  : short(-size)}
            </Text>
            <Text style={{ ...s.small, textAlign: "center", fontSize: 7.5, lineHeight: 1.3 }}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Bars for each quarter, and a line for the running total. */
export function CashChart({ flow, color }: { flow: CashFlow; color: string }) {
  const q = flow.quarters,
    H = 156,
    left = 52;
  const high = Math.max(...q.flatMap((x) => [x.net, x.running, 0])),
    low = Math.min(...q.flatMap((x) => [x.net, x.running, 0]));
  const y = (v: number) => 8 + ((high - v) / (high - low || 1)) * (H - 16);
  const gap = (W - left) / q.length,
    x = (i: number) => left + i * gap + gap / 2;
  return (
    <View wrap={false}>
      <View style={{ position: "relative" }}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {[high, 0, low].map((v) => (
            <Line key={v} x1={left} x2={W} y1={y(v)} y2={y(v)} stroke={v === 0 ? "#a9b0aa" : LINE} strokeWidth={0.8} />
          ))}
          {q.map((c, i) => (
            <Rect
              key={c.quarter}
              x={x(i) - Math.min(11, gap * 0.32)}
              width={Math.min(22, gap * 0.64)}
              y={y(Math.max(0, c.net))}
              height={Math.max(1, Math.abs(y(c.net) - y(0)))}
              rx={2}
              fill={c.net < 0 ? COST : color}
            />
          ))}
          <Path
            d={q.map((c, i) => `${i ? "L" : "M"}${x(i)} ${y(c.running)}`).join(" ")}
            stroke={INK}
            strokeWidth={1.6}
            fill="none"
          />
        </Svg>
        {[high, 0, low].map((v) => (
          <Text key={v} style={{ ...s.small, position: "absolute", left: 0, top: y(v) - 6, fontSize: 7.5 }}>
            {v === 0 ? "0" : short(v)}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: "row", marginLeft: left }}>
        {q.map((c) => (
          <Text key={c.quarter} style={{ ...s.small, width: gap, textAlign: "center", fontSize: 7 }}>
            {c.quarter === 0 ? "Start" : `Q${c.quarter}`}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 14, marginTop: 8 }}>
        {(
          [
            ["Money out", COST],
            ["Money in", color],
            ["Running total", INK],
          ] as const
        ).map(([t, c]) => (
          <View key={t} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View style={{ width: 8, height: t === "Running total" ? 2 : 8, backgroundColor: c, borderRadius: 1.5 }} />
            <Text style={s.small}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const mix = (hex: string, share: number) =>
  `#${[1, 3, 5]
    .map((i) =>
      Math.round(255 + (parseInt(hex.slice(i, i + 2), 16) - 255) * share)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** Land value for 25 mixes of price and cost. Stronger colour means more value, red means the land is worth nothing. */
export function SensitivityGrid({
  currency,
  grid,
  color,
  use,
  compact = false,
}: {
  currency: Currency;
  grid: Cell[][];
  color: string;
  use: Use;
  compact?: boolean;
}) {
  const top = Math.max(1, ...grid.flat().map((c) => c.landValue));
  return (
    <View wrap={false}>
      <Text style={{ ...s.small, textAlign: "center", marginLeft: 76, marginBottom: 4 }}>
        Change in prices and rents
      </Text>
      <View style={{ flexDirection: "row", marginLeft: 76, marginBottom: 3 }}>
        {STEPS.map((p) => (
          <Text key={p} style={{ flex: 1, textAlign: "center", fontSize: 8.5, fontWeight: 500 }}>
            {signed(p)}
          </Text>
        ))}
      </View>
      {grid.map((row) => (
        <View key={row[0].cost} style={{ flexDirection: "row", alignItems: "center", gap: 3, marginBottom: 3 }}>
          <Text style={{ width: 73, fontSize: 8.5, fontWeight: 500 }}>Cost {signed(row[0].cost)}</Text>
          {row.map((c) => {
            const base = c.price === 0 && c.cost === 0;
            return (
              <View
                key={c.price}
                style={{
                  flex: 1,
                  paddingVertical: compact ? 2 : 8,
                  borderRadius: 5,
                  backgroundColor: c.landValue <= 0 ? "#f6d9d5" : mix(color, 0.08 + 0.34 * (c.landValue / top)),
                  borderWidth: 1.4,
                  borderColor: base ? INK : "#ffffff",
                }}
              >
                <Text style={{ textAlign: "center", fontWeight: base ? 600 : 500, fontSize: 9 }}>
                  {short(c.landValue)}
                  {c.bestUse !== use ? " *" : ""}
                </Text>
              </View>
            );
          })}
        </View>
      ))}
      <Text style={{ ...s.small, marginTop: 4 }}>
        Land value in {currency}. The outlined box is the base case.{" "}
        {grid.flat().some((c) => c.bestUse !== use)
          ? "* Another use, or none, would be best at these numbers."
          : "The best use is the same in every box."}
      </Text>
    </View>
  );
}
