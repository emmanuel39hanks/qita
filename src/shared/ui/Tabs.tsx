type Props<T extends string> = { label: string; tabs: { id: T; label: string }[]; value: T; onChange: (id: T) => void };

export function Tabs<T extends string>({ label, tabs, value, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-ink/6 p-[3px]">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={t.id === value}
          onClick={() => onChange(t.id)}
          className={`flex-1 rounded-[9px] px-1.5 py-1.5 text-[13px] whitespace-nowrap transition-colors ${t.id === value ? "bg-white font-medium shadow-sm" : "text-muted hover:text-ink"}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
