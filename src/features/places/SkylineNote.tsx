import { USES } from "@/domain/feasibility";
import type { Currency } from "@/domain/planning/cities";
import type { Skyline } from "@/features/map/city";
import { VALUE_STEPS } from "@/features/map/view-options";
import { USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { Dot } from "@/shared/ui/Dot";

type Props = { skyline: Exclude<Skyline, "today">; currency: Currency; onBack: () => void };

/** Says what the map is showing while that is not the city of today, and takes you back. */
export const SkylineNote = ({ skyline, currency, onBack }: Props) => (
  <p className="card rise mx-auto mt-2 flex h-9 w-max max-w-full items-center gap-3 overflow-hidden pr-1.5 pl-3.5 text-[12.5px] whitespace-nowrap">
    {skyline === "future" ? (
      <span className="flex items-center gap-3 truncate">
        Simulated, by best use
        {USES.map((use) => (
          <span key={use} className="flex items-center gap-1.5 text-muted max-md:hidden">
            <Dot color={USE_COLOR[use]} />
            {USE_LABEL[use]}
          </span>
        ))}
      </span>
    ) : (
      <span className="flex items-center gap-3 truncate">
        {currency} per m²
        {VALUE_STEPS.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5 text-muted max-md:hidden">
            <Dot color={s.color} />
            {s.label}
          </span>
        ))}
      </span>
    )}
    <button type="button" onClick={onBack} className="h-6 rounded-lg bg-ink/6 px-2.5 font-medium hover:bg-ink/10">
      Back to today
    </button>
  </p>
);
