import { LoaderCircle } from "lucide-react";
import { useState } from "react";
import type { ReportKind } from "@/contracts/report-kinds";
import type { Brand, ReportRequest } from "@/contracts/reports";
import { api, messageOf } from "@/shared/lib/api";
import { downloadFile } from "@/shared/lib/download";
import { Button } from "@/shared/ui/Button";
import { BrandFields } from "./BrandFields";
import { ReportCover } from "./ReportCover";
import { useBrand } from "./use-brand";

const KINDS: Record<ReportKind, { name: string; note: string; holds: string }> = {
  study: {
    name: "Best use study",
    note: "For owners, 9 pages",
    holds: "Site, rules, four tests, appraisal, cash flow, risks and every assumption.",
  },
  bank: {
    name: "Bank pack",
    note: "For lenders, 8 pages",
    holds: "Loan size and safety, cash flow by quarter, returns and stress tests.",
  },
  summary: {
    name: "Summary",
    note: "For a first meeting, 1 page",
    holds: "The answer, the site plan and what could change it.",
  },
  shortlist: {
    name: "Land shortlist",
    note: "For buyers",
    holds: "Totals by use and district, then the plots in order of land value.",
  },
};
type Props<K extends ReportKind> = {
  kinds: readonly K[];
  /** Everything the server needs for the chosen report. */
  build: (kind: K, brand: Brand) => ReportRequest | Promise<ReportRequest>;
  /** The map, shown on the small covers. */
  picture?: string | null;
  /** A data file for other map tools, when there is one. */
  onData?: () => void;
};

/** Choosing a report and its brand. Goes inside a modal. What goes in the report is up to `build`. */
export function ReportForm<K extends ReportKind>({ kinds, build, picture, onData }: Props<K>) {
  const [brand, setBrand] = useBrand();
  const [kind, setKind] = useState(kinds[0]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const edit = (change: Partial<Brand>) => setBrand((was) => ({ ...was, ...change }));

  async function create() {
    setBusy(true);
    setMessage(null);
    try {
      const { name, file } = await api.report(await build(kind, brand));
      downloadFile(name, file);
      setMessage(`${name} is in your downloads.`);
    } catch (e) {
      setMessage(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  const fields = <BrandFields brand={brand} onChange={edit} onProblem={setMessage} />;
  return (
    <>
      <div className="tray drop" style={{ "--i": 1 } as React.CSSProperties}>
        {kinds.length === 1 ? (
          <div className="grid items-center gap-x-8 gap-y-5 rounded-[20px] bg-white p-6 sm:grid-cols-[168px_1fr]">
            <div className="group mx-auto w-[132px] sm:w-full">
              <ReportCover kind={kind} brand={brand} picture={picture} />
            </div>
            <div>
              <p className="text-[17px] font-semibold tracking-tight">{KINDS[kind].name}</p>
              <p className="mt-0.5 mb-5 text-[13px] text-muted">{KINDS[kind].holds}</p>
              {fields}
            </div>
          </div>
        ) : (
          <>
            <fieldset className="grid grid-cols-3 gap-2">
              <legend className="sr-only">Report</legend>
              {kinds.map((k, i) => (
                <label
                  key={k}
                  style={{ "--i": i + 2 } as React.CSSProperties}
                  className={`drop group relative flex h-[190px] overflow-hidden rounded-[20px] p-3 transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ink sm:h-[250px] sm:p-4 ${k === kind ? "bg-white" : "cursor-pointer hover:bg-white/60"}`}
                >
                  <input
                    type="radio"
                    name="report"
                    className="sr-only"
                    checked={k === kind}
                    onChange={() => setKind(k)}
                  />
                  <span>
                    <span className="block text-[14px] font-semibold tracking-tight sm:text-[15px]">
                      {KINDS[k].name}
                    </span>
                    <span className="text-[12.5px] text-muted max-sm:sr-only">{KINDS[k].note}</span>
                  </span>
                  <span
                    className={`absolute left-1/2 w-[62%] max-w-[136px] -translate-x-1/2 transition-[top,opacity] duration-250 ease-[cubic-bezier(.2,1.1,.3,1)] ${k === kind ? "top-[66px] sm:top-[84px]" : "top-[78px] opacity-80 group-hover:opacity-100 sm:top-[98px] sm:group-hover:top-[90px]"}`}
                  >
                    <ReportCover kind={k} brand={brand} picture={picture} />
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-2 rounded-[20px] bg-white p-4">
              <p className="mb-3.5 px-1 text-[13px] text-muted">{KINDS[kind].holds}</p>
              {fields}
            </div>
          </>
        )}
      </div>
      <div
        className="drop mt-5 flex flex-wrap items-center justify-center gap-2"
        style={{ "--i": kinds.length + 3 } as React.CSSProperties}
      >
        <Button tone="solid" className="px-6" disabled={busy} onClick={create}>
          {busy && <LoaderCircle size={16} className="animate-spin" />}
          {busy ? "Creating" : "Create PDF"}
        </Button>
        {onData && (
          <Button tone="quiet" onClick={onData}>
            Download GeoJSON
          </Button>
        )}
      </div>
      <p role="status" className="mt-4 text-center text-[13px] text-muted">
        {message ?? "Every page says the prices, costs and rules are samples. It is not a valuation."}
      </p>
    </>
  );
}
