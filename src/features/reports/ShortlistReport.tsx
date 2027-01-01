import type { PlotFilter } from "@/domain/plots";
import { ReportForm } from "./ReportForm";

/** A report on many plots: the ones a filter finds, or only the given `ids`. */
export const ShortlistReport = ({ filter = {}, ids }: { filter?: PlotFilter; ids?: number[] }) => (
  <ReportForm kinds={["shortlist"]} build={(kind, brand) => ({ kind, brand, filter, ids })} />
);
