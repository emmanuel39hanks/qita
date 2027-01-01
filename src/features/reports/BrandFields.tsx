import { ImagePlus } from "lucide-react";
import type { Brand } from "@/contracts/reports";
import { shrinkLogo } from "./shrink-logo";

const COLORS = [
  ["#1f5b4a", "Green"],
  ["#1f3f66", "Blue"],
  ["#1c1d1b", "Black"],
  ["#7a3b2e", "Brick"],
  ["#c9a24b", "Gold"],
] as const;

type Props = {
  brand: Brand;
  onChange: (change: Partial<Brand>) => void;
  onProblem: (message: string | null) => void;
};

/** The name, colour and logo that go on a report. */
export function BrandFields({ brand, onChange: edit, onProblem }: Props) {
  async function pickLogo(file: File | undefined) {
    if (!file) return;
    try {
      edit({ logo: await shrinkLogo(file) });
      onProblem(null);
    } catch {
      onProblem("We could not open that picture. Use a PNG or JPEG.");
    }
  }

  const input =
    "h-11 w-full rounded-xl bg-ink/5 px-3.5 text-sm transition-colors outline-none! placeholder:text-muted hover:bg-ink/7 focus:bg-white focus:ring-2 focus:ring-ink";
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          className={input}
          aria-label="Your company"
          placeholder="Your company"
          maxLength={60}
          value={brand.company}
          onChange={(e) => edit({ company: e.target.value })}
        />
        <input
          className={input}
          aria-label="Prepared for"
          placeholder="Prepared for"
          maxLength={80}
          value={brand.preparedFor}
          onChange={(e) => edit({ preparedFor: e.target.value })}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1">
        <div role="group" aria-label="Colour" className="flex items-center gap-2.5">
          {COLORS.map(([c, name]) => (
            <button
              key={c}
              type="button"
              aria-label={name}
              aria-pressed={brand.color === c}
              onClick={() => edit({ color: c })}
              className={`size-6 rounded-full ring-offset-2 transition-transform hover:scale-110 ${brand.color === c ? "ring-2 ring-ink" : ""}`}
              style={{ background: c }}
            />
          ))}
          <label
            title="Another colour"
            className={`relative size-6 cursor-pointer rounded-full ring-offset-2 transition-transform hover:scale-110 has-focus-visible:ring-2 has-focus-visible:ring-ink ${COLORS.some(([c]) => c === brand.color) ? "" : "ring-2 ring-ink"}`}
            style={{ background: "conic-gradient(#e0564a, #e0b23f, #58a65c, #3f8fd0, #8a63c9, #e0564a)" }}
          >
            <input
              type="color"
              aria-label="Another colour"
              value={brand.color}
              onChange={(e) => edit({ color: e.target.value })}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
        </div>
        <div className="flex items-center gap-3 text-[13.5px]">
          {/* eslint-disable-next-line @next/next/no-img-element -- a small picture the user just picked */}
          {brand.logo && <img src={brand.logo} alt="Your logo" className="h-8 max-w-[120px] object-contain" />}
          <label className="flex cursor-pointer items-center gap-1.5 rounded-full bg-ink/6 px-3.5 py-2 font-medium transition-colors hover:bg-ink/10 has-focus-visible:ring-2">
            <ImagePlus size={15} aria-hidden />
            {brand.logo ? "Change logo" : "Add logo"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="sr-only"
              onChange={(e) => {
                void pickLogo(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {brand.logo && (
            <button type="button" className="text-muted hover:text-ink" onClick={() => edit({ logo: null })}>
              Remove
            </button>
          )}
        </div>
      </div>
    </>
  );
}
