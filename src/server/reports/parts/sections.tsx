import { Text, View } from "@react-pdf/renderer";
import { STUDY } from "@/domain/appraisal";
import { ASSUMPTIONS, costLines } from "@/domain/feasibility";
import { CITIES } from "@/domain/planning/cities";
import { distance, m2, percent, signed, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { assumptionsFor, type Study } from "../narrative";
import { s } from "../theme";
import { CashChart, SensitivityGrid, UseBars, Waterfall } from "./charts";
import { Facts, H2, List, Note, Sheet, Table, type Meta } from "./layout";
import { SitePlan } from "./SitePlan";

type P = { meta: Meta; study: Study };
const million = (n: number) =>
  (n / 1e6).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace("-", "−");

export const Summary = ({ meta, study: d }: P) => (
  <Sheet meta={meta} title="Summary" lead={d.conclusion}>
    <Facts
      items={[
        ["Land value", d.landValue],
        ["Finished value", d.cash(d.shown.value)],
        ["Floor area", m2(d.shown.floorAreaM2)],
        ["Floors", String(d.shown.floors)],
      ]}
    />
    <H2>What each use would leave for the land</H2>
    <UseBars results={d.all} shown={d.use} />
    <H2>What stands out</H2>
    <List items={d.findings} color={meta.brand.color} />
    {d.edits.length > 0 && (
      <Note>These results include changes made before the report was created: {d.edits.join(", ").toLowerCase()}.</Note>
    )}
    <H2>Before anyone relies on this</H2>
    <List
      color={meta.brand.color}
      items={[
        "Replace the sample prices, costs and planning rules with sourced ones.",
        "Confirm the plot edges and ownership with the land department.",
        "Ask an accredited valuer to confirm the value.",
      ]}
    />
  </Sheet>
);

export const SitePage = ({ meta, study: { plot, site } }: P) => (
  <Sheet meta={meta} title="The site and its rules" lead={`${m2(site.areaM2)} in ${plot.district}.`}>
    <View style={{ flexDirection: "row", gap: 20 }}>
      <SitePlan plot={plot} color={meta.brand.color} />
      <View style={{ flex: 1 }}>
        <Table
          cols={[
            { label: "Site", width: 52 },
            { label: "", width: 48, right: true },
          ]}
          rows={[
            ["Plot area", m2(site.areaM2)],
            ["Buildable area", m2(site.buildableM2)],
            ["Lost to the setback", percent(1 - site.buildableM2 / site.areaM2)],
            ["Nearest metro", plot.station ?? "None near"],
            ["Distance", site.metroM === null ? "None near" : distance(site.metroM)],
            ["Centre", centre(plot.geometry.coordinates[0])],
          ]}
        />
      </View>
    </View>
    <H2>Planning rules used</H2>
    <Table
      cols={[
        { label: "Rule", width: 34 },
        { label: "Limit", width: 22 },
        { label: "On this plot", width: 44 },
      ]}
      rows={[
        ["Floor area ratio", String(site.rules.far), `Up to ${m2(site.areaM2 * site.rules.far)} of floors`],
        [
          "Ground coverage",
          percent(site.rules.coverage),
          `Up to ${m2(Math.min(site.buildableM2, site.areaM2 * site.rules.coverage))} of ground`,
        ],
        ["Height", `${site.rules.maxFloors} floors`, "The lower of this and the floor area limit decides"],
        ["Setback", `${ASSUMPTIONS.setbackM} m`, "Kept clear on every side"],
        ["Allowed uses", String(site.rules.allowed.length), site.rules.allowed.map((u) => USE_LABEL[u]).join(", ")],
      ]}
    />
    <Note>
      These rules are samples for the district. A real study must name the plan, the clause and the date each rule came
      from.
    </Note>
  </Sheet>
);
const centre = (ring: number[][]) => {
  const p = ring.slice(0, -1);
  const mean = (i: number) => p.reduce((t, c) => t + c[i], 0) / p.length;
  return `${mean(1).toFixed(5)}, ${mean(0).toFixed(5)}`;
};

export const TestsPage = ({ meta, study: d }: P) => {
  const mark = (ok: boolean) => (
    <Text style={{ fontWeight: 600, color: ok ? "#2f7d4f" : "#b3402f" }}>{ok ? "Yes" : "No"}</Text>
  );
  return (
    <Sheet
      meta={meta}
      title="The four tests"
      lead="The highest and best use must pass each test in order: allowed, physically possible, worth more than it costs, and better than the rest."
    >
      <Table
        cols={[
          { label: "Use", width: 20 },
          { label: "Allowed", width: 14 },
          { label: "Fits", width: 12 },
          { label: "Worth it", width: 14 },
          { label: "Best", width: 12 },
          { label: "Land value", width: 28, right: true },
        ]}
        rows={d.all.map((r) => [
          <Text key="u" style={s.strong}>
            {USE_LABEL[r.use]}
          </Text>,
          mark(r.allowed),
          mark(r.floorAreaM2 > 0),
          mark(r.viable),
          mark(d.best?.use === r.use),
          r.allowed ? d.cash(r.landValue) : "Not allowed",
        ])}
      />
      <H2>Why</H2>
      <View style={{ gap: 8 }}>
        {d.all.map((r) => (
          <View key={r.use} wrap={false} style={{ ...s.card, flexDirection: "row", gap: 10, alignItems: "center" }}>
            <View style={{ width: 4, height: 28, borderRadius: 2, backgroundColor: USE_COLOR[r.use] }} />
            <View style={{ flex: 1 }}>
              <Text style={s.strong}>{USE_LABEL[r.use]}</Text>
              <Text style={s.muted}>{r.why}</Text>
            </View>
          </View>
        ))}
      </View>
      <H2>The buildings we compared</H2>
      <Table
        cols={[
          { label: "Use", width: 24 },
          { label: "Floors", width: 12, right: true },
          { label: "Floor area", width: 21, right: true },
          { label: "Space that earns", width: 22, right: true },
          { label: "Finished value", width: 21, right: true },
        ]}
        rows={d.all.map((r) => [
          USE_LABEL[r.use],
          String(r.floors),
          m2(r.floorAreaM2),
          m2(r.sellableM2),
          d.cash(r.value),
        ])}
      />
    </Sheet>
  );
};

export const AppraisalPage = ({ meta, study: { shown: r, name, site, feasible, currency } }: P) => {
  const line = (label: string, v: number) => [
    label,
    million(v),
    r.value ? percent(Math.abs(v) / r.value, 1) : "",
    Math.round(v / site.areaM2)
      .toLocaleString("en-US")
      .replace("-", "−"),
  ];
  return (
    <Sheet
      meta={meta}
      title={`Land value: ${name.toLowerCase()}`}
      lead="Start with the value of the finished building, take away every cost and the developer's margin. What is left is the most a buyer could pay for the land."
    >
      <Waterfall r={r} color={meta.brand.color} />
      <H2>The appraisal</H2>
      <Table
        strongLast
        cols={[
          { label: "", width: 42 },
          { label: `${currency} million`, width: 20, right: true },
          { label: "Share of value", width: 18, right: true },
          { label: `${currency} per m² of land`, width: 20, right: true },
        ]}
        rows={[
          line("Finished value", r.value),
          ...costLines(r).map((c) => line(c.label, -c.amount)),
          line("Residual land value", r.landValue),
        ]}
      />
      {!feasible && <Note>{r.why} This page shows the figures behind that. They are not a price for the land.</Note>}
    </Sheet>
  );
};

export const CashPage = ({ meta, study: d }: P) => (
  <Sheet
    meta={meta}
    title="Cash flow and returns"
    lead={
      d.feasible
        ? `${d.flow.quarters.length - 1} quarters from buying the land to completion, before any loan.`
        : `${d.shown.why} The cash flow is shown only to explain the result.`
    }
  >
    <Facts
      items={[
        ["Return a year (IRR)", d.yearly],
        [`NPV at ${percent(STUDY.discountRate)}`, d.cash(d.flow.npv)],
        ["Target profit on cost", percent(d.returns.profitOnCost, 1)],
        ["Cash needed", d.cash(d.flow.peakFunding)],
      ]}
    />
    <H2>Money in and out</H2>
    <CashChart flow={d.flow} color={meta.brand.color} />
    <H2>By quarter, {d.currency} million</H2>
    <Table
      cols={[
        { label: "Quarter", width: 16 },
        ...["Land", "Design", "Build", "Income", "Net", "Running total"].map((label) => ({
          label,
          width: 14,
          right: true,
        })),
      ]}
      rows={d.flow.quarters.map((q) => [
        q.quarter === 0 ? "Start" : `Q${q.quarter}`,
        ...[q.land, q.design, q.build, q.income, q.net, q.running].map((v) => (Math.abs(v) < 1 ? "–" : million(v))),
      ])}
    />
    <Text style={{ ...s.small, marginTop: 8 }}>
      The land is bought at the residual value. The building is sold at completion, with no earlier sales. Selling cost
      is taken from income.
    </Text>
  </Sheet>
);

export const RiskPage = ({ meta, study: d }: P) => (
  <Sheet
    meta={meta}
    title="What could change the answer"
    lead="Small changes in price or cost make bigger changes in land value, so one number is never enough."
  >
    <SensitivityGrid currency={d.currency} grid={d.grid} color={meta.brand.color} use={d.use} />
    <H2>Three views of the market</H2>
    <Table
      cols={[
        { label: "View", width: 24 },
        { label: "Prices", width: 13, right: true },
        { label: "Build cost", width: 15, right: true },
        { label: "Land value", width: 24, right: true },
        { label: "Best use", width: 24, right: true },
      ]}
      rows={d.scenarios.map((x) => [
        x.name,
        signed(x.price),
        signed(x.cost),
        d.cash(x.result.landValue),
        x.bestUse ? USE_LABEL[x.bestUse] : "None",
      ])}
    />
    {d.limit && d.feasible && (
      <>
        <H2>The breaking point</H2>
        <Facts
          items={[
            ["Prices can fall by", percent(-d.limit.price)],
            ["Build cost can rise by", percent(d.limit.cost)],
          ]}
        />
        <Text style={{ ...s.small, marginTop: 6 }}>
          Past either point, with nothing else changed, this use leaves nothing for the land.
        </Text>
      </>
    )}
    <Note>
      We chose steps of 10% because they are easy to compare, not because they are the likely range. Real changes can be
      larger.
    </Note>
  </Sheet>
);

export const BasisPage = ({ meta, study: d }: P) => (
  <>
    <Sheet meta={meta} title="Basis of this report" lead="What was done, and what it does not cover.">
      <Table
        cols={[
          { label: "Item", width: 30 },
          { label: "", width: 70 },
        ]}
        rows={[
          ["Purpose", "Early check of what to build. Not a valuation for lending, sale, tax or accounts"],
          ["Prepared for", meta.brand.preparedFor || "Not stated"],
          [
            "Prepared by",
            `${meta.brand.company ? `${meta.brand.company}, using Qita` : "Qita"}. No accredited valuer has reviewed or signed it`,
          ],
          ["Land studied", `${d.title}, ${d.plot.district}, ${CITIES[d.plot.city].name}. Ownership was not checked`],
          ["Basis of value", "Residual land value to a typical developer, with no debts or limits on the land"],
          ["Approach", "Residual method, with a quarterly cash flow before loans as a cross-check"],
          ["Special assumption", "The sample planning rules apply and permits are granted without delay"],
          ["Currency and date", `${CITIES[d.plot.city].currencyName}, ${meta.date}`],
          [
            "Plot shape",
            d.plot.id
              ? "OpenStreetMap contributors (ODbL). Not an official land registry shape"
              : "Drawn or uploaded by the user",
          ],
          ["Site visit", "None. Ground, services, heritage and environmental limits were not studied"],
          ["Standards", "Follows the contents list in IVS 106 (2025), but is not an IVS or RICS compliant valuation"],
        ]}
      />
    </Sheet>
    <Sheet meta={meta} title="Assumptions" lead={`Every input behind the ${d.name.toLowerCase()} result.`}>
      <Table
        cols={[
          { label: "Input", width: 40 },
          { label: "Value", width: 42 },
          { label: "Source", width: 18, right: true },
        ]}
        rows={[...assumptionsFor(d), ["Discount rate", percent(STUDY.discountRate)] as [string, string]].map(
          ([k, v]) => [k, v, "Sample"],
        )}
      />
      <Text style={{ ...s.small, marginTop: 8 }}>
        Not included: purchase fees and taxes on the land, interest on the land price, and price growth during the
        build.
      </Text>
    </Sheet>
  </>
);

export const LoanPage = ({ meta, study: d }: P) => (
  <Sheet
    meta={meta}
    title="The loan at a glance"
    lead={`A loan of ${percent(STUDY.loanToCost)} of land, design and build cost, for ${d.use === "hotel" ? "a hotel" : d.name.toLowerCase()} in ${d.plot.district}.`}
  >
    <Facts
      items={[
        ["Loan", d.cash(d.returns.loan)],
        ["Own money", d.cash(d.returns.equity)],
        ["Loan to finished value", percent(d.returns.loanToValue)],
        ["Build time", `${d.shown.buildYears.toFixed(1)} years`],
      ]}
    />
    <H2>How safe is it?</H2>
    <List
      color={meta.brand.color}
      items={[
        `The sale value could fall ${percent(d.returns.lenderCushion)} before it no longer repaid the loan and its interest.`,
        `The land price leaves the developer a target profit of ${percent(d.returns.profitOnCost, 1)} on total cost. The project returns ${d.yearly} a year before the loan.`,
        `In the weak market view, prices ${signed(d.scenarios[0].price)} and cost ${signed(d.scenarios[0].cost)}, the land would be worth ${d.cash(d.scenarios[0].result.landValue)}.`,
        "The loan is repaid from one sale at completion. No earlier sales are counted.",
      ]}
    />
    <H2>Where the money comes from and goes</H2>
    <Table
      strongLast
      cols={[
        { label: "Use of funds", width: 40 },
        { label: `${d.currency} million`, width: 20, right: true },
        { label: "Bank", width: 20, right: true },
        { label: "Developer", width: 20, right: true },
      ]}
      rows={(
        [
          ["Land", Math.max(0, d.shown.landValue)],
          ["Design, permits and contingency", d.shown.design],
          ["Build cost", d.shown.buildCost],
          ["Total", d.flow.peakFunding],
        ] as const
      ).map(([k, v]) => [k, million(v), million(v * STUDY.loanToCost), million(v * (1 - STUDY.loanToCost))])}
    />
    <Text style={{ ...s.small, marginTop: 8 }}>Interest and selling cost are paid from the sale.</Text>
    <H2>What a bank will usually ask for next</H2>
    <List
      color={meta.brand.color}
      items={[
        "Title deed and proof of ownership",
        "Planning approval and the affection plan or site plan",
        "Market study with sourced prices and how fast units sell",
        "Cost plan from a quantity surveyor, and contractor quotes",
        "Company registration, accounts and past projects",
        "A valuation signed by an accredited valuer",
      ]}
    />
  </Sheet>
);
