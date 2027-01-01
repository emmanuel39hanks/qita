import { X } from "lucide-react";
import type { Answer } from "./use-assistant";

export function AnswerCard({ answer, onClose }: { answer: Answer; onClose: () => void }) {
  return (
    <section
      role="status"
      className="glass rise pointer-events-auto relative mt-2 max-h-[30dvh] w-fit max-w-[440px] overflow-y-auto p-4 pr-11 text-sm leading-relaxed shadow-card"
    >
      <p>{answer.text}</p>
      {answer.sources.length > 0 && (
        <p className="mt-2 text-xs text-muted">From the sample notes: {answer.sources.join(", ")}</p>
      )}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close answer"
        className="absolute top-3 right-3 p-1 text-muted"
      >
        <X size={16} />
      </button>
    </section>
  );
}
