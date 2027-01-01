import "server-only";
import { GoogleAuth } from "google-auth-library";
import { env } from "../config/env";
import { AppError } from "../http/errors";
import type { Embeddable, LanguageModel } from "./language-model";

const auth = new GoogleAuth({ scopes: "https://www.googleapis.com/auth/cloud-platform" });
const EMBEDDING_SIZE = 768;

async function post<T>(model: string, method: string, body: object): Promise<T> {
  const { GOOGLE_CLOUD_PROJECT: project, GOOGLE_ACCESS_TOKEN } = env();
  if (!project) throw AppError.unavailable("Questions are switched off right now. The map still works.");
  const token = GOOGLE_ACCESS_TOKEN ?? (await auth.getAccessToken());
  const res = await fetch(
    `https://aiplatform.googleapis.com/v1/projects/${project}/locations/global/publishers/google/models/${model}:${method}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!res.ok) {
    console.error("Gemini", model, res.status, (await res.text()).slice(0, 300));
    throw AppError.unavailable("The assistant is not answering right now. Try again in a minute.");
  }
  return res.json() as Promise<T>;
}

/** This model reads its task from the text itself, so questions and documents are worded differently. */
const embeddingText = (input: Embeddable) =>
  "question" in input
    ? `task: question answering | query: ${input.question}`
    : `title: ${input.title} | text: ${input.body}`;

export const gemini: LanguageModel = {
  async json({ system, user, schema }) {
    type Reply = { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const r = await post<Reply>(env().GEMINI_MODEL, "generateContent", {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 1200,
        responseMimeType: "application/json",
        responseSchema: schema,
      },
    });
    try {
      return JSON.parse(r.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "");
    } catch {
      return null;
    }
  },

  async embed(input) {
    type Reply = { embedding: { values: number[] } };
    const r = await post<Reply>(env().EMBEDDING_MODEL, "embedContent", {
      content: { parts: [{ text: embeddingText(input) }] },
      embedContentConfig: { outputDimensionality: EMBEDDING_SIZE },
    });
    return r.embedding.values;
  },
};
