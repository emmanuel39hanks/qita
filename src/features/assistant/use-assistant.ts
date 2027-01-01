import { useEffect, useRef, useState } from "react";
import type { Show } from "@/contracts/assistant";
import type { Changes } from "@/domain/feasibility";
import { isEmptyFilter, matchesFilter, type PlotFilter, type PlotPoint } from "@/domain/plots";
import { api, messageOf } from "@/shared/lib/api";
import { filterAfter, type Setting } from "./suggest";
import { understand } from "./understand";

/** As tall as the window gets with three plots in it, and the space below it. */
const REPLY_PX = 470;

export type Reply =
  { kind: "found"; filter: PlotFilter; plots: PlotPoint[] } | { kind: "text"; text: string; sources: string[] };
export type Turn = { id: number; question: string; reply: Reply | null };
type Options = {
  setting: Setting;
  /** The open plot and the changes made to it, so an answer matches the card. */
  plotId: number | null;
  changes: Required<Changes> | null;
  /**
   * Does it on the map. `found` is highest land value first, or null when the plots stay as they are. `covered` is how
   * much of the bottom of the map the reply is about to cover.
   */
  onShow: (show: Show, found: PlotPoint[] | null, covered: number) => void;
};
export type Assistant = ReturnType<typeof useAssistant>;

export function useAssistant(options: Options) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const last = useRef(0);
  // The reply comes seconds later, so read the plots as they are then.
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  /** Also drops a reply that is still on its way, so it cannot interrupt what the person did next. */
  function clear() {
    last.current++;
    setTurns([]);
  }

  /** True when it is done on the map, so whatever covers the map should go away. What it can read, it does at once. */
  function ask(question: string): true | Promise<boolean> {
    const id = ++last.current;
    const { setting } = latest.current;
    const read = understand(question);
    const reply = read.complete ? show({ ...read, filter: filterAfter(read, setting) }) : null;
    if (read.complete && !reply) return true;
    setTurns((t) => [...t.filter((x) => x.reply), { id, question, reply }]);
    return reply ? Promise.resolve(false) : wait(id, question);
  }

  async function wait(id: number, question: string) {
    const reply = await askServer(question, id);
    if (id !== last.current) return false;
    setTurns((t) => t.map((x) => (x.id === id ? { ...x, reply } : x)));
    return reply === null;
  }

  async function askServer(question: string, id: number): Promise<Reply | null> {
    try {
      const { setting, plotId, changes } = latest.current;
      const r = await api.ask({ question, plotId, changes, showing: setting.showing });
      // Someone who moved on must not have the map change under them.
      if (id !== last.current) return null;
      if (r.kind === "show") return show(r);
      return { kind: "text", text: r.text, sources: r.kind === "answer" ? r.sources.map((s) => s.title) : [] };
    } catch (e) {
      return { kind: "text", text: messageOf(e), sources: [] };
    }
  }

  function show({ filter, skyline, sun, best }: Show): Reply | null {
    const { setting, onShow } = latest.current;
    const where = { ...filter, city: filter.city ?? setting.city };
    const filters = !isEmptyFilter(where);
    const found = filters || best ? setting.plots.filter((p) => matchesFilter(p, where)) : null;
    if (found && !found.length)
      return { kind: "text", text: "No plot has all of that. Leave something out and try again.", sources: [] };
    const reply = filters && found && !best && !skyline && !sun;
    onShow({ filter: where, skyline, sun, best }, found, reply ? REPLY_PX : 0);
    return reply ? { kind: "found", filter: where, plots: found } : null;
  }

  return { ask, turns, asking: turns.some((t) => !t.reply), clear };
}
