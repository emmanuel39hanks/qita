/** Stores the sample planning notes with their embeddings. Run after changing a note. */
import { NOTES } from "../src/domain/planning/notes";
import { gemini } from "../src/server/assistant/gemini";
import { noteRepository } from "../src/server/assistant/note.repository";

async function main() {
  await Promise.all(NOTES.map(async (n) => noteRepository.save(n, await gemini.embed(n))));
  console.log(`${NOTES.length} notes stored`);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
