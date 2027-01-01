import { X } from "lucide-react";

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div
      role="alert"
      className="rise fixed bottom-6 left-1/2 z-30 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-2xl bg-ink py-3 pr-3 pl-5 text-sm text-white shadow-card"
    >
      {message}
      <button type="button" onClick={onClose} aria-label="Dismiss" className="p-1">
        <X size={16} />
      </button>
    </div>
  );
}
