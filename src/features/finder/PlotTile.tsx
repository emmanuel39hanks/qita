import type { Feature } from "geojson";
import { memo } from "react";
import { currencyOf } from "@/domain/planning/cities";
import type { PlotPoint } from "@/domain/plots";
import { BuildingDrawing } from "@/features/overview/BuildingDrawing";
import { distance, m2, money, NO_USE_COLOR, USE_COLOR, USE_LABEL } from "@/shared/lib/format";
import { plotTitle } from "@/shared/lib/plot-title";

type Props = {
  id: string;
  plot: PlotPoint;
  building?: Feature;
  active: boolean;
};

/** One plot as a card, with the building it would get. Memoised, because moving the highlight changes two of them. */
export const PlotTile = memo(function PlotTile({ id, plot: p, building, active }: Props) {
  const color = p.use ? USE_COLOR[p.use] : NO_USE_COLOR;
  const title = plotTitle(p);
  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      className="group @container relative h-[190px] cursor-pointer scroll-my-3 overflow-hidden rounded-[18px] bg-white transition-shadow duration-100 hover:shadow-[0_0_0_1.5px_rgb(28_29_27/0.16)] aria-selected:shadow-[0_0_0_2px_var(--color-brand)]"
      style={{ backgroundImage: `linear-gradient(transparent 30%, color-mix(in oklab, ${color} 15%, transparent))` }}
    >
      <span className="absolute inset-x-3.5 top-3 flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate text-[14.5px] leading-tight font-medium">{title}</span>
          <span className="block truncate text-[12.5px] text-muted">{p.district}</span>
        </span>
        {p.use && (
          <span
            className="shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-medium text-white"
            style={{ background: `color-mix(in srgb, ${color} 82%, black)` }}
          >
            {USE_LABEL[p.use]}
          </span>
        )}
      </span>
      <BuildingDrawing
        building={building}
        className="absolute inset-x-0 top-[52px] mx-auto h-[72px] w-[176px] transition-transform duration-200 group-hover:-translate-y-0.5"
      />
      <span className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-2">
        <span className="text-[17px] font-semibold tracking-tight whitespace-nowrap tabular-nums">
          {p.landValue ? money(p.landValue, currencyOf(p)) : "No value"}
        </span>
        <span className="truncate pb-0.5 text-[12px] text-ink/75 tabular-nums">
          {m2(p.areaM2)}
          {p.metroM !== null && <span className="@max-[245px]:hidden">, metro {distance(p.metroM)}</span>}
        </span>
      </span>
    </li>
  );
});
