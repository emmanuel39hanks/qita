import { Check, Minus } from "lucide-react";
import { works, type Result, type Use } from "@/domain/feasibility";
import { m2, money, USE_COLOR, USE_LABEL } from "@/shared/lib/format";

type Props = { results: Result[]; best: Use | null; shown: Use; onPick: (u: Use) => void };

/** Every use side by side, and for the picked one the four standard tests of highest and best use. */
export function UseComparison({ results, best, shown, onPick }: Props) {
  const top = Math.max(1, ...results.filter(works).map((r) => r.landValue));
  const picked = results.find((r) => r.use === shown);
  return (
    <div className="grid gap-x-6 gap-y-3 md:grid-cols-[1.35fr_1fr]">
      <ul className="space-y-0.5">
        {results.map((r) => (
          <li key={r.use}>
            <button
              type="button"
              onClick={() => onPick(r.use)}
              aria-pressed={shown === r.use}
              className="w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-ink/4 aria-pressed:bg-ink/5"
            >
              <span className="flex justify-between text-[13.5px]">
                <span className={works(r) ? "font-medium" : "text-muted"}>{USE_LABEL[r.use]}</span>
                <span className={`tabular-nums ${works(r) ? "" : "text-muted"}`}>
                  {!r.allowed ? "Not allowed" : r.viable ? money(r.landValue, r.currency) : "Loses money"}
                </span>
              </span>
              <span className="mt-1.5 block h-1.5 rounded-full bg-ink/8">
                <span
                  className="block h-full rounded-full transition-[width] duration-300"
                  style={{ width: works(r) ? `${(r.landValue / top) * 100}%` : 0, background: USE_COLOR[r.use] }}
                />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {picked && <Tests result={picked} isBest={best === picked.use} />}
    </div>
  );
}

function Tests({ result: r, isBest }: { result: Result; isBest: boolean }) {
  const tests: [string, boolean][] = [
    ["Allowed here", r.allowed],
    ["Fits the plot", r.floorAreaM2 > 0],
    ["Worth the cost", r.viable],
    ["Earns the most", isBest],
  ];
  return (
    <div className="text-[13px] max-md:px-3 md:border-l md:border-ink/8 md:py-2 md:pl-6">
      <h3 className="text-[14.5px] font-semibold">
        {isBest ? `Why ${USE_LABEL[r.use].toLowerCase()}?` : `Why not ${USE_LABEL[r.use].toLowerCase()}?`}
      </h3>
      <p className="mt-1 text-muted">
        {r.why} {r.floorAreaM2 > 0 && `${m2(r.floorAreaM2)} on ${r.floors} floors.`}
      </p>
      <ul aria-label="The four tests" className="mt-3 space-y-1.5">
        {tests.map(([label, pass]) => {
          const Mark = pass ? Check : Minus;
          return (
            <li key={label} className={`flex items-center gap-2 ${pass ? "" : "text-muted"}`}>
              <Mark size={15} aria-label={pass ? "Yes" : "No"} className={pass ? "text-good" : ""} />
              {label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
