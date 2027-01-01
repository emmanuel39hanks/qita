import { ArrowUp, LoaderCircle, Search } from "lucide-react";
import { useState } from "react";

export function AskBar({
  placeholder,
  asking,
  onAsk,
}: {
  placeholder: string;
  asking: boolean;
  onAsk: (q: string) => void;
}) {
  const [text, setText] = useState("");
  const question = text.trim();
  const ready = question.length >= 3 && !asking;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onAsk(question);
      }}
      className="card pointer-events-auto flex h-12 w-full min-w-0 items-center gap-3 pr-2 pl-4 focus-within:ring-2 focus-within:ring-ink lg:w-[380px]"
    >
      <Search size={18} className="shrink-0" aria-hidden />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={300}
        aria-label="Ask about plots"
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-base outline-none! placeholder:text-muted md:text-sm"
      />
      {(question || asking) && (
        <button
          aria-label="Ask"
          disabled={!ready}
          className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-ink text-white disabled:bg-line disabled:text-muted"
        >
          {asking ? <LoaderCircle size={16} className="animate-spin" /> : <ArrowUp size={16} />}
        </button>
      )}
    </form>
  );
}
