import { Check, Minus } from "lucide-react";
import { works, type Result, type Use } from "@/domain/feasibility";
import { aed, USE_COLOR, USE_LABEL } from "@/shared/lib/format";

type Props = { results: Result[]; best: Use | null; shown: Use; onPick: (u: Use) => void };

/** Every use side by side. The open one also shows the four standard tests of highest and best use. */
export function UseComparison({ results, best, shown, onPick }: Props) {
  const top = Math.max(1, ...results.filter(works).map((r) => r.landValue));
  return (
    <ul className="space-y-1">
      {results.map((r) => (
        <li
          key={r.use}
          className={`rounded-xl transition-colors ${shown === r.use ? "bg-white/80 shadow-sm" : "hover:bg-white/50"}`}
        >
          <button
            type="button"
            onClick={() => onPick(r.use)}
            aria-pressed={shown === r.use}
            className="w-full px-3 py-2.5 text-left"
          >
            <span className="flex justify-between text-[13.5px]">
              <span className={works(r) ? "font-medium" : "text-muted"}>{USE_LABEL[r.use]}</span>
              <span className={`tabular-nums ${works(r) ? "" : "text-muted"}`}>
                {!r.allowed ? "Not allowed" : r.viable ? aed(r.landValue) : "Loses money"}
              </span>
            </span>
            <span className="mt-1.5 block h-1 rounded-full bg-ink/8">
              <span
                className="block h-1 rounded-full transition-[width]"
                style={{ width: works(r) ? `${(r.landValue / top) * 100}%` : 0, background: USE_COLOR[r.use] }}
              />
            </span>
          </button>
          {shown === r.use && <Tests result={r} isBest={best === r.use} />}
        </li>
      ))}
    </ul>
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
    <div className="px-3 pb-3 text-[12.5px]">
      <p className="text-muted">{r.why}</p>
      <ul aria-label="The four tests" className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        {tests.map(([label, pass]) => {
          const Mark = pass ? Check : Minus;
          return (
            <li key={label} className={`flex items-center gap-1.5 ${pass ? "" : "text-muted"}`}>
              <Mark size={14} aria-label={pass ? "Yes" : "No"} className={pass ? "text-good" : ""} />
              {label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
