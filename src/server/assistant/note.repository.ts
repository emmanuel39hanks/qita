import "server-only";
import { query } from "../db/client";

export type Note = { id: string; title: string; body: string };
const vector = (v: number[]) => `[${v.join(",")}]`;

export const noteRepository = {
  /** The notes closest in meaning to the question. */
  nearest: (embedding: number[], limit = 6) =>
    query<Note>(
      "select id, title, body from notes where embedding is not null order by embedding <=> $1::vector limit $2",
      [vector(embedding), limit],
    ),

  save: (n: Note, embedding: number[]) =>
    query(
      `insert into notes (id, title, body, embedding) values ($1, $2, $3, $4::vector)
           on conflict (id) do update set title = excluded.title, body = excluded.body, embedding = excluded.embedding`,
      [n.id, n.title, n.body, vector(embedding)],
    ),
};
