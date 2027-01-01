import "server-only";
import { z } from "zod";
import { plotFilterSchema, type AskReply } from "@/contracts/assistant";
import type { Changes } from "@/domain/feasibility";
import { isEmptyFilter, type PlotDetail } from "@/domain/plots";
import { plotService } from "../plots/plot.service";
import { plotFacts } from "./facts";
import { gemini } from "./gemini";
import type { LanguageModel } from "./language-model";
import { noteRepository, type Note } from "./note.repository";
import { unknownNumbers } from "./number-guard";
import { answerPrompt, sortPrompt } from "./prompts";

const sorted = z.object({ kind: z.enum(["filter", "question", "other"]), filter: z.unknown().optional() });
const answered = z.object({ answer: z.string().min(1).max(900), sources: z.array(z.string()) });
const HELP =
  "I can find plots by size, best use, land value, district or distance to a metro, and explain how the numbers work.";

type Deps = {
  model: LanguageModel;
  findNotes: (embedding: number[]) => Promise<Note[]>;
  getPlot: (id: number) => Promise<PlotDetail>;
};

/**
 * The model sorts the request and writes a short answer. It never touches the
 * database and never does maths: filters must match our schema, and any number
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
    async ask(question: string, plotId?: number | null, changes?: Changes | null): Promise<AskReply> {
      const request = sorted.safeParse(await model.json({ ...sortPrompt, user: question }));
      if (!request.success || request.data.kind === "other") return { kind: "other", text: HELP };
      if (request.data.kind === "question") return answer(question, plotId, changes);
      const filter = plotFilterSchema.safeParse(request.data.filter);
      return filter.success && !isEmptyFilter(filter.data)
        ? { kind: "filter", filter: filter.data }
        : { kind: "other", text: HELP };
    },
  };
}

export const assistant = createAssistant({
  model: gemini,
  findNotes: noteRepository.nearest,
  getPlot: plotService.get,
});
