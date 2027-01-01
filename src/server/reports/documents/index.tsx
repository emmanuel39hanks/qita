import { Document, Text, View } from "@react-pdf/renderer";
import { REPORT_TITLE, type ReportKind } from "@/contracts/report-kinds";
import { USES } from "@/domain/feasibility";
import type { PlotPoint } from "@/domain/plots";
import { CITIES, currencyOf, type Currency } from "@/domain/planning/cities";
import { distance, m2, money, percent, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import type { Study } from "../narrative";
import { company, Cover, Facts, H2, List, Note, Sheet, Table, type Meta } from "../parts/layout";
import { SensitivityGrid, UseBars } from "../parts/charts";
import {
  AppraisalPage,
  BasisPage,
  CashPage,
  LoanPage,
  RiskPage,
  SitePage,
  Summary,
  TestsPage,
} from "../parts/sections";
import { SitePlan } from "../parts/SitePlan";

type Props = { meta: Meta; study: Study; picture?: string | null };
const titleOf = (kind: ReportKind) => REPORT_TITLE[kind].join("\n");
const about = (meta: Meta) => ({
  title: `${meta.report}, ${meta.subject}`,
  author: company(meta.brand),
  creator: "Qita",
  language: "en",
});

/** For owners, investors and partners deciding what to build. */
export const StudyReport = ({ meta, study, picture }: Props) => (
  <Document {...about(meta)}>
    <Cover
      meta={meta}
      title={titleOf("study")}
      lines={[study.title === study.plot.district ? study.title : `${study.title}, ${study.plot.district}`]}
      picture={picture}
      highlight={["Residual land value", study.landValue]}
    />
    <Summary meta={meta} study={study} />
    <SitePage meta={meta} study={study} />
    <TestsPage meta={meta} study={study} />
    <AppraisalPage meta={meta} study={study} />
    <CashPage meta={meta} study={study} />
    <RiskPage meta={meta} study={study} />
    <BasisPage meta={meta} study={study} />
  </Document>
);

/** For a lender's first look. Only makes sense for a use that is allowed and worth building. */
export const BankReport = ({ meta, study, picture }: Props) => (
  <Document {...about(meta)}>
    <Cover
      meta={meta}
      title={titleOf("bank")}
      lines={[`${study.name} in ${study.plot.district}`]}
      picture={picture}
      highlight={["Loan", study.cash(study.returns.loan)]}
    />
    <LoanPage meta={meta} study={study} />
    <AppraisalPage meta={meta} study={study} />
    <CashPage meta={meta} study={study} />
    <RiskPage meta={meta} study={study} />
    <SitePage meta={meta} study={study} />
    <BasisPage meta={meta} study={study} />
  </Document>
);

/** One page to send ahead of a meeting. */
export const SummaryReport = ({ meta, study: d }: Props) => (
  <Document {...about(meta)}>
    <Sheet meta={meta} title={d.title} lead={d.conclusion}>
      <Facts
        items={[
          ["Land value", d.landValue],
          ["Return a year", d.yearly],
          ["Floors", String(d.shown.floors)],
          ["Cash needed", d.cash(d.flow.peakFunding)],
        ]}
      />
      <View style={{ flexDirection: "row", gap: 20, marginTop: 10 }}>
        <SitePlan plot={d.plot} color={meta.brand.color} />
        <View style={{ flex: 1, justifyContent: "center" }}>
          <UseBars results={d.all} shown={d.use} />
          <Text style={{ fontSize: 8, marginTop: 10, color: "#676c68" }}>Value left for the land, by use</Text>
        </View>
      </View>
      <H2>If prices or costs change</H2>
      <SensitivityGrid currency={d.currency} grid={d.grid} color={meta.brand.color} use={d.use} compact />
      <H2>What stands out</H2>
      <List items={d.findings.slice(0, 3)} color={meta.brand.color} />
    </Sheet>
  </Document>
);

const LISTED = 30;
const groupBy = <K extends string>(plots: PlotPoint[], key: (p: PlotPoint) => K | null) => {
  const map = new Map<K, PlotPoint[]>();
  for (const p of plots) {
    const k = key(p);
    if (k) map.set(k, [...(map.get(k) ?? []), p]);
  }
  return [...map].sort((a, b) => b[1].length - a[1].length);
};
const valueOf = (plots: PlotPoint[]) => plots.reduce((t, p) => t + (p.landValue ?? 0), 0);
const areaOf = (plots: PlotPoint[]) => plots.reduce((t, p) => t + p.areaM2, 0);
const perM2 = (plots: PlotPoint[]) => Math.round(valueOf(plots) / areaOf(plots)).toLocaleString("en-US");
const listed = (names: string[]) => new Intl.ListFormat("en-GB").format(names);

/** The same two tables for each currency, because dirhams and riyals cannot be added up. */
const Breakdown = ({ currency, plots }: { currency: Currency; plots: PlotPoint[] }) => (
  <>
    <H2>{`By best use, ${currency}`}</H2>
    <Table
      cols={[
        { label: "Best use", width: 40 },
        { label: "Plots", width: 20, right: true },
        { label: "Share", width: 20, right: true },
        { label: `${currency} per m² of land`, width: 20, right: true },
      ]}
      rows={groupBy(plots, (p) => p.use)
        .sort((a, b) => USES.indexOf(a[0]) - USES.indexOf(b[0]))
        .map(([u, list]) => [
          <View key="u" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: USE_COLOR[u] }} />
            <Text>{USE_LABEL[u]}</Text>
          </View>,
          String(list.length),
          percent(list.length / plots.length),
          perM2(list),
        ])}
    />
    <H2>{`By district, ${currency}`}</H2>
    <Table
      cols={[
        { label: "District", width: 50 },
        { label: "Plots", width: 20, right: true },
        { label: `${currency} per m² of land`, width: 30, right: true },
      ]}
      rows={groupBy(plots, (p) => p.district)
        .slice(0, 10)
        .map(([d, list]) => [d, String(list.length), perM2(list)])}
    />
  </>
);

/** Screens many plots at once, for someone buying land. */
export function ShortlistReport({ meta, plots, filter }: { meta: Meta; plots: PlotPoint[]; filter: string }) {
  const currencies = groupBy(plots, currencyOf);
  const total = currencies.map(([currency, list]) => money(valueOf(list), currency)).join(" + ");
  const cities = listed(groupBy(plots, (p) => p.city).map(([id]) => CITIES[id].name));
  const sorted = currencies.flatMap(([, list]) => [...list].sort((a, b) => (b.landValue ?? 0) - (a.landValue ?? 0)));
  return (
    <Document {...about(meta)}>
      <Cover
        meta={meta}
        title={titleOf("shortlist")}
        lines={[`${plots.length} ${plots.length === 1 ? "plot" : "plots"} in ${cities}`, filter]}
        highlight={["Total land value", total]}
      />
      <Sheet meta={meta} title="The shortlist at a glance" lead={filter}>
        <Facts
          items={[
            ["Plots", String(plots.length)],
            ["Land area", m2(areaOf(plots))],
            ...currencies.flatMap(([currency, list]): [string, string][] => [
              [currencies.length > 1 ? `Land value, ${currency}` : "Total land value", money(valueOf(list), currency)],
              ...(currencies.length > 1
                ? []
                : ([["Average per m²", `${currency} ${perM2(list)}`]] as [string, string][])),
            ]),
          ]}
        />
        {currencies.map(([currency, list]) => (
          <Breakdown key={currency} currency={currency} plots={list} />
        ))}
      </Sheet>
      <Sheet
        meta={meta}
        title={plots.length > LISTED ? `The top ${LISTED} by land value` : "Every plot, by land value"}
      >
        <Table
          cols={[
            { label: "", width: 5 },
            { label: "Plot", width: 35 },
            { label: "Best use", width: 15 },
            { label: "Area", width: 15, right: true },
            { label: "Metro", width: 12, right: true },
            { label: "Land value", width: 18, right: true },
          ]}
          rows={sorted
            .slice(0, LISTED)
            .map((p, i) => [
              String(i + 1),
              p.name ? `${p.name}, ${p.district}` : p.district,
              p.use ? USE_LABEL[p.use] : "None",
              m2(p.areaM2),
              p.metroM === null ? "–" : distance(p.metroM),
              p.landValue ? money(p.landValue, currencyOf(p)) : "None",
            ])}
        />
        <Note>
          Shapes come from OpenStreetMap contributors (ODbL), not the land registry. Many of these plots already have a
          project under way. Being on this list does not mean a plot is for sale.
        </Note>
      </Sheet>
    </Document>
  );
}
