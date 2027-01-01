type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
};

export function Slider({ label, value, format = String, onChange, step = 1, ...range }: Props) {
  return (
    <label className="mt-2.5 block text-[13px]">
      <span className="flex justify-between">
        <span className="text-muted">{label}</span>
        <span className="tabular-nums">{format(value)}</span>
      </span>
      <input
        type="range"
        value={value}
        step={step}
        {...range}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={format(value)}
      />
    </label>
  );
}
