export type Embeddable = { question: string } | { title: string; body: string };

/** What the assistant needs from any AI provider. Tests use a fake one. */
export interface LanguageModel {
  /** Returns parsed JSON. The caller must still check it. */
  json(prompt: { system: string; user: string; schema: object }): Promise<unknown>;
  embed(input: Embeddable): Promise<number[]>;
}
