import { useEffect, useRef, useState } from "react";
import type { Changes } from "@/domain/feasibility";
import { matchesFilter, type PlotFilter, type PlotPoint } from "@/domain/plots";
import { api, messageOf } from "@/shared/lib/api";
import { describeFilter } from "@/shared/lib/describe-filter";

export type Answer = { text: string; sources: string[] };
type Options = {
  plots: PlotPoint[];
  /** The open plot and the changes made to it, so an answer matches the card. */
  plotId: number | null;
  changes: Changes | null;
  onFilter: (f: PlotFilter, found: PlotPoint[]) => void;
};

const subjectOf = ({ plotId, changes }: Options) => JSON.stringify([plotId, changes]);

export function useAssistant(options: Options) {
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<(Answer & { about: string | null }) | null>(null);
  const turn = useRef(0);
  // The reply comes seconds later, so read the plots as they are then.
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  /** Also drops a reply that is still on its way, so it cannot interrupt what the person did next. */
  function clear() {
    turn.current++;
    setAsking(false);
    setAnswer(null);
  }

  async function ask(question: string) {
    clear();
    const mine = turn.current;
    const about = subjectOf(latest.current);
    setAsking(true);
    const result = await reply(question);
    if (mine !== turn.current) return;
    if (result.filter) latest.current.onFilter(result.filter, result.found);
    setAnswer({ ...result.answer, about: result.filter ? null : about });
    setAsking(false);
  }

  async function reply(question: string): Promise<{ answer: Answer; filter?: PlotFilter; found: PlotPoint[] }> {
    try {
      const { plotId, changes } = latest.current;
      const r = await api.ask(question, plotId, changes);
      if (r.kind !== "filter")
        return {
          answer: { text: r.text, sources: r.kind === "answer" ? r.sources.map((s) => s.title) : [] },
          found: [],
        };
      const found = latest.current.plots.filter((p) => matchesFilter(p, r.filter));
      return {
        answer: {
          text: `${found.length} ${found.length === 1 ? "plot" : "plots"} ${describeFilter(r.filter)}.`,
          sources: [],
        },
        filter: r.filter,
        found,
      };
    } catch (e) {
      return { answer: { text: messageOf(e), sources: [] }, found: [] };
    }
  }
  // An answer uses the numbers of the open plot, so it goes away when a slider changes them.
  const current = answer?.about == null || answer.about === subjectOf(options);
  return { ask, asking, answer: current ? answer : null, clear };
}
