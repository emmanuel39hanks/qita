import { Trash2 } from "lucide-react";
import { Picture } from "./Picture";

export type CardInfo = { title: string; note: string; picture: string | null; color?: string };

/** One saved item. It opens on the map. */
export function SavedCard({
  title,
  note,
  picture,
  color,
  onOpen,
  onRemove,
}: CardInfo & { onOpen: () => void; onRemove: () => void }) {
  return (
    <li data-fly className="group/card relative w-[calc(50%-6px)] sm:w-[calc(33.3%-8px)] lg:w-[calc(25%-9px)]">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full rounded-2xl bg-white/80 p-1.5 text-left transition-[background-color,translate] duration-150 hover:-translate-y-1 hover:bg-white"
      >
        <span className="block aspect-[4/3] overflow-hidden rounded-[11px]">
          <Picture src={picture} color={color} />
        </span>
        <span className="block px-1.5 pt-2 pb-1">
          <span className="block truncate text-[13.5px] font-semibold first-letter:uppercase">{title}</span>
          <span className="block truncate text-[12.5px] text-muted">{note}</span>
        </span>
      </button>
      <button
        type="button"
        data-remove
        onClick={onRemove}
        aria-label={`Remove ${title}`}
        className="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-white/90 opacity-0 transition-opacity group-hover/card:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
      >
        <Trash2 size={14} />
      </button>
    </li>
  );
}
