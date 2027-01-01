import { Image as Picture, Page, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { Brand } from "@/contracts/reports";
import { textOn } from "@/shared/lib/color";
import { LINE, MUTED, s, SOFT } from "../theme";

export type Meta = { brand: Brand; report: string; subject: string; reference: string; date: string };
export const company = (b: Brand) => b.company || "Qita";

export function Mark({ brand, size = 18, color = brand.color }: { brand: Brand; size?: number; color?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      {brand.logo ? (
        <Picture cache={false} src={brand.logo} style={{ height: size, maxWidth: size * 5, objectFit: "contain" }} />
      ) : (
        <View style={{ width: size * 0.55, height: size * 0.55, borderRadius: 2.5, backgroundColor: color }} />
      )}
      <Text style={{ fontSize: size * 0.58, fontWeight: 600 }}>{company(brand)}</Text>
    </View>
  );
}

/** A normal page: brand on top, title, then the notice that must be on every page. */
export function Sheet({
  meta,
  title,
  lead,
  children,
}: {
  meta: Meta;
  title: string;
  lead?: string;
  children: ReactNode;
}) {
  return (
    <Page size="A4" style={s.page}>
      <View fixed style={s.header}>
        <Mark brand={meta.brand} />
        <Text>
          {meta.report} · {meta.subject}
        </Text>
      </View>
      <Text style={s.h1}>{title}</Text>
      {lead && <Text style={s.lead}>{lead}</Text>}
      <View style={{ marginTop: 14 }}>{children}</View>
      <View fixed style={s.footer}>
        <Text>Sample prices, costs and planning rules. Not a valuation.</Text>
        <Text render={({ pageNumber, totalPages }) => `${meta.reference}   ${pageNumber} / ${totalPages}`} />
      </View>
    </Page>
  );
}

export function Cover({
  meta,
  title,
  lines,
  picture,
  highlight,
}: {
  meta: Meta;
  title: string;
  lines: string[];
  picture?: string | null;
  highlight?: [string, string];
}) {
  const { brand } = meta;
  const on = textOn(brand.color);
  return (
    <Page size="A4" style={{ ...s.cover, color: on, backgroundColor: brand.color }}>
      <View style={{ paddingHorizontal: 44, paddingTop: 40 }}>
        <View style={{ ...s.between, alignItems: "center" }}>
          <Mark brand={brand} size={24} color={on} />
          <Text style={{ fontSize: 9 }}>{meta.reference}</Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 44, marginTop: picture ? 44 : 190 }}>
        <Text style={{ fontSize: 38, fontWeight: 600, letterSpacing: -1.4, lineHeight: 1.08 }}>{title}</Text>
        {lines.map((l) => (
          <Text key={l} style={{ fontSize: 13, marginTop: 9, opacity: 0.88 }}>
            {l}
          </Text>
        ))}
      </View>
      {picture && (
        <View style={{ marginHorizontal: 44, marginTop: 30, height: 340, borderRadius: 14, overflow: "hidden" }}>
          <Picture cache={false} src={picture} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </View>
      )}
      <View style={{ position: "absolute", left: 44, right: 44, bottom: 40 }}>
        <View style={{ ...s.between, alignItems: "flex-end" }}>
          <View style={{ flexDirection: "row", gap: 30, fontSize: 9.5 }}>
            {brand.preparedFor ? <Label on={on} k="Prepared for" v={brand.preparedFor} /> : null}
            <Label on={on} k="Prepared by" v={company(brand)} />
            <Label on={on} k="Date" v={meta.date} />
          </View>
          {highlight && (
            <View style={{ alignItems: "flex-end" }}>
              <Text style={{ fontSize: 9, opacity: 0.8 }}>{highlight[0]}</Text>
              <Text style={{ fontSize: 25, fontWeight: 600, letterSpacing: -0.7, lineHeight: 1.2 }}>
                {highlight[1]}
              </Text>
            </View>
          )}
        </View>
        <Text style={{ fontSize: 8, opacity: 0.8, marginTop: 20 }}>
          Demonstration report. Prices, costs and planning rules are samples.{" "}
          {picture
            ? "Map © OpenStreetMap contributors, OpenMapTiles, OpenFreeMap. Terrain: Mapzen."
            : "Shapes © OpenStreetMap contributors."}
        </Text>
      </View>
    </Page>
  );
}
const Label = ({ k, v, on }: { k: string; v: string; on: string }) => (
  <View style={{ maxWidth: 150 }}>
    <Text style={{ fontSize: 8.5, opacity: 0.8, color: on }}>{k}</Text>
    <Text style={{ fontWeight: 500, marginTop: 2 }}>{v}</Text>
  </View>
);

export const H2 = ({ children }: { children: ReactNode }) => (
  <Text style={s.h2} minPresenceAhead={40}>
    {children}
  </Text>
);

export function Facts({ items }: { items: [string, string][] }) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {items.map(([k, v]) => (
        <View key={k} style={{ ...s.card, flex: 1, paddingVertical: 11 }}>
          <Text style={s.small}>{k}</Text>
          <Text style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.4, marginTop: 2 }}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

type Col = { label: string; width: number; right?: boolean };
export function Table({ cols, rows, strongLast = false }: { cols: Col[]; rows: ReactNode[][]; strongLast?: boolean }) {
  const cell = (c: Col) => ({
    width: `${c.width}%` as const,
    textAlign: c.right ? ("right" as const) : ("left" as const),
    paddingRight: c.right ? 0 : 8,
  });
  return (
    <View>
      <View style={{ flexDirection: "row", paddingBottom: 5, borderBottomWidth: 1, borderColor: "#c9cec9" }} fixed>
        {cols.map((c) => (
          <Text key={c.label} style={{ ...cell(c), fontSize: 8.8, color: MUTED }}>
            {c.label}
          </Text>
        ))}
      </View>
      {rows.map((r, i) => {
        const last = strongLast && i === rows.length - 1;
        return (
          <View
            key={i}
            wrap={false}
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: 5.5,
              borderBottomWidth: 0.6,
              borderColor: LINE,
              ...(last ? { backgroundColor: SOFT } : {}),
            }}
          >
            {r.map((v, j) => (
              <View key={j} style={cell(cols[j])}>
                {typeof v === "string" ? (
                  <Text style={{ textAlign: cols[j].right ? "right" : "left", fontWeight: last ? 600 : 400 }}>{v}</Text>
                ) : (
                  v
                )}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

export function List({ items, color }: { items: string[]; color: string }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((t) => (
        <View key={t} wrap={false} style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: color, marginTop: 4.5 }} />
          <Text style={{ flex: 1 }}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

export const Note = ({ children }: { children: ReactNode }) => (
  <View wrap={false} style={{ backgroundColor: "#fbf4e2", borderRadius: 8, padding: 11, marginTop: 14 }}>
    <Text style={{ fontSize: 9.5 }}>{children}</Text>
  </View>
);
