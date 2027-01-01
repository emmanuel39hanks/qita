import "server-only";
import { z } from "zod";
import { plotFilterSchema, SEASONS, SKYLINES, type AskReply } from "@/contracts/assistant";
import type { Changes } from "@/domain/feasibility";
import { DISTRICTS } from "@/domain/planning/districts";
import { isEmptyFilter, type PlotDetail, type PlotFilter } from "@/domain/plots";
import { plotService } from "../plots/plot.service";
import { plotFacts } from "./facts";
import { gemini } from "./gemini";
import type { LanguageModel } from "./language-model";
import { noteRepository, type Note } from "./note.repository";
import { unknownNumbers } from "./number-guard";
import { answerPrompt, sortPrompt } from "./prompts";

const sorted = z.object({ kind: z.enum(["show", "question", "other"]), show: z.unknown().optional() });
/** One flat list, because the model fills that in more reliably than boxes inside boxes. */
const wanted = plotFilterSchema.extend({
  skyline: z.enum(SKYLINES).nullish(),
  sunHour: z.number().min(0).max(24).nullish(),
  season: z.enum(SEASONS).nullish(),
  best: z.boolean().nullish(),
});
const AFTERNOON = 16;
const answered = z.object({ answer: z.string().min(1).max(900), sources: z.array(z.string()) });
const HELP =
  "I can find plots by city, size, best use, land value, district or distance to a metro, show a city as it could be built, move the sun, and explain how the numbers work.";

/** "Now find me small shops" starts a new search. "Show me only the big ones" does not. */
const STARTS_OVER = /\b(?:find|show|get) me\b(?!.*\b(?:only|also|just|these|those|them|ones)\b)/i;

/** What the question is about: the open plot with its changes, and what the map shows. */
type About = { plotId?: number | null; changes?: Changes | null; showing?: PlotFilter | null };
type Deps = {
  model: LanguageModel;
  findNotes: (embedding: number[]) => Promise<Note[]>;
  getPlot: (id: number) => Promise<PlotDetail>;
};

/**
 * The model sorts the request and writes a short answer. It never touches the
 * database and never does maths: what it asks to show must match our schema, and any number
 * in an answer must already be in the facts we gave it.
 */
export function createAssistant({ model, findNotes, getPlot }: Deps) {
  async function answer(question: string, plotId?: number | null, changes?: Changes | null): Promise<AskReply> {
    const [notes, plot] = await Promise.all([
      model.embed({ question }).then(findNotes),
      plotId ? getPlot(plotId) : null,
    ]);
    const facts = [
      plot && `THIS PLOT\n${plotFacts(plot, changes ?? {})}`,
      ...notes.map((n) => `NOTE ${n.id}: ${n.title}\n${n.body}`),
    ]
      .filter(Boolean)
      .join("\n\n");
    const reply = answered.safeParse(
      await model.json({ ...answerPrompt, user: `FACTS\n${facts}\n\nQUESTION\n${question}` }),
    );

    if (!reply.success || unknownNumbers(reply.data.answer, facts).length) {
      // Show our own note instead of an answer we cannot stand behind.
      const [first] = notes;
      return first
        ? { kind: "answer", text: first.body, sources: [{ id: first.id, title: first.title }] }
        : { kind: "other", text: HELP };
    }
    const used = notes.filter((n) => reply.data.sources.includes(n.id));
    return { kind: "answer", text: reply.data.answer, sources: used.map(({ id, title }) => ({ id, title })) };
  }

  return {
    async ask(question: string, { plotId, changes, showing }: About = {}): Promise<AskReply> {
      const builds = showing && !isEmptyFilter(showing) && !STARTS_OVER.test(question);
      const user = builds ? `NOW ON THE MAP\n${JSON.stringify(showing)}\n\n${question}` : question;
      const request = sorted.safeParse(await model.json({ ...sortPrompt, user }));
      if (!request.success || request.data.kind === "other") return { kind: "other", text: HELP };
      if (request.data.kind === "question") return answer(question, plotId, changes);
      const show = wanted.safeParse(request.data.show);
      if (!show.success) return { kind: "other", text: HELP };
      const { skyline = null, sunHour, season, best, ...filter } = show.data;
      // The model often names the district and forgets which city it is in.
      const district = DISTRICTS.find((d) => d.name === filter.district);
      if (district) filter.city = district.city;
      const sun = sunHour != null || season ? { season: season ?? "december", hour: sunHour ?? AFTERNOON } : null;
      const something = filter.city || skyline || sun || best || !isEmptyFilter(filter);
      return something ? { kind: "show", filter, skyline, sun, best: best ?? false } : { kind: "other", text: HELP };
    },
  };
}

export const assistant = createAssistant({
  model: gemini,
  findNotes: noteRepository.nearest,
  getPlot: plotService.get,
});
