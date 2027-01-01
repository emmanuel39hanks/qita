import { MapPin } from "lucide-react";

/** The picture taken when the item was saved, or a plain tile when there is none. */
export function Picture({ src, color = "#8fa59a" }: { src: string | null; color?: string }) {
  if (src)
    // eslint-disable-next-line @next/next/no-img-element -- a small picture kept in this browser
    return <img src={src} alt="" className="size-full object-cover" />;
  return (
    <span
      className="grid size-full place-items-center text-white"
      style={{ background: `linear-gradient(150deg, ${color}99, ${color})` }}
    >
      <MapPin size={26} aria-hidden />
    </span>
  );
}
