import { cashFlow, returns } from "@/domain/appraisal";
import { costLines, type Result } from "@/domain/feasibility";
import { money, percent, USE_COLOR } from "@/shared/lib/format";

/** From the finished building's value down to what is left for the land, then the returns. */
export function MoneyTab({ result: r }: { result: Result }) {
  if (r.value <= 0) return <p className="text-[13.5px] text-muted">{r.why}</p>;
  const costs = costLines(r);
  const bars = costs.map(({ label, amount }, i) => ({
    label,
    v: amount,
    left: 1 - costs.slice(0, i + 1).reduce((t, c) => t + c.amount, 0) / r.value,
  }));
  const yearly = cashFlow(r).irr;
  const { profitOnCost } = returns(r);
  return (
    <div className="grid gap-x-6 gap-y-3 md:grid-cols-[1.9fr_1fr]">
      <dl className="space-y-0.5 text-[13px] tabular-nums">
        <Line label="Finished value" value={money(r.value, r.currency)} left={0} width={1} color="var(--color-ink)" />
        {bars.map((b) => (
          <Line
            key={b.label}
            label={b.label}
            value={money(-b.v, r.currency)}
            left={Math.max(0, b.left)}
            width={b.v / r.value}
            color="#d9a441"
          />
        ))}
        <Line
          label="Left for the land"
          strong
          value={money(r.landValue, r.currency)}
          left={0}
          width={Math.max(0, r.landValue) / r.value}
          color={USE_COLOR[r.use]}
        />
      </dl>
      <dl className="grid content-start gap-5 max-md:grid-cols-2 md:border-l md:border-ink/8 md:py-2 md:pl-6">
        <Stat label="Return a year, before loans" value={yearly === null ? "None" : percent(yearly, 1)} />
        <Stat label="Target profit on cost" value={percent(profitOnCost, 1)} />
      </dl>
    </div>
  );
}

function Line({
  label,
  value,
  left,
  width,
  color,
  strong = false,
}: {
  label: string;
  value: string;
  left: number;
  width: number;
  color: string;
  strong?: boolean;
}) {
  return (
    <div className={`grid grid-cols-[118px_1fr_84px] items-center gap-2 py-0.5 ${strong ? "font-semibold" : ""}`}>
      <dt className={strong ? "" : "text-muted"}>{label}</dt>
      <dd aria-hidden className="h-2.5">
        <i
          className="block h-full min-w-[2px] rounded-[3px]"
          style={{ marginLeft: `${left * 100}%`, width: `${Math.min(1, width) * 100}%`, background: color }}
        />
      </dd>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
const Stat = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-[13px] text-muted">{label}</dt>
    <dd className="mt-0.5 text-[22px] font-semibold tracking-tight tabular-nums">{value}</dd>
  </div>
);
