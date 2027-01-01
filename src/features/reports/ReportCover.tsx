import { REPORT_TITLE, type ReportKind } from "@/contracts/report-kinds";
import type { Brand } from "@/contracts/reports";
import { textOn } from "@/shared/lib/color";

type Props = {
  kind: ReportKind;
  brand: Brand;
  /** The map, for reports that have it on the cover. */ picture?: string | null;
};

/** The report as a small stack of paper, in the user's own brand. It changes as they type. */
export function ReportCover({ kind, brand, picture }: Props) {
  const onePage = kind === "summary";
  return (
    <span aria-hidden className="relative block aspect-[1/1.414] w-full">
      {!onePage && (
        <Paper className="rotate-5 group-hover:translate-x-[14%] group-hover:rotate-9">
          <Inside kind={kind} color={brand.color} />
        </Paper>
      )}
      <Paper className="-rotate-2 group-hover:-rotate-4">
        {onePage ? <Inside kind={kind} color={brand.color} /> : <Front kind={kind} brand={brand} picture={picture} />}
      </Paper>
    </span>
  );
}

/** Sizes inside are a share of the page width, so a cover looks the same at any size. */
const Paper = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <span
    className={`@container absolute inset-0 block overflow-hidden rounded-[5px] bg-white shadow-[0_0_0_1px_rgb(30_34_28/0.08),0_6px_14px_-8px_rgb(30_34_28/0.35)] transition-transform duration-250 ease-[cubic-bezier(.2,1.1,.3,1)] ${className}`}
  >
    {children}
  </span>
);

function Front({ kind, brand, picture }: Props) {
  const [first, second] = REPORT_TITLE[kind];
  return (
    <span
      className="flex size-full flex-col p-[8cqw] transition-colors duration-200"
      style={{ background: brand.color, color: textOn(brand.color) }}
    >
      <span className="flex h-[9cqw] items-center gap-[2.5cqw] text-[6cqw] font-semibold">
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- a small picture kept in this browser
          <img src={brand.logo} alt="" className="h-full max-w-[40cqw] object-contain" />
        ) : (
          <span className="size-[5cqw] rounded-[1.2cqw] bg-current" />
        )}
        <span className="truncate">{brand.company || "Your company"}</span>
      </span>
      <span
        className={`text-[11.5cqw] leading-[1.06] font-semibold tracking-[-0.035em] ${kind === "shortlist" ? "mt-[34cqw] flex-1" : "mt-[8cqw]"}`}
      >
        {first}
        <br />
        {second}
      </span>
      {kind !== "shortlist" && (
        <span className="mt-[7cqw] min-h-0 flex-1 overflow-hidden rounded-[3.5cqw] bg-current/12">
          {picture && (
            // eslint-disable-next-line @next/next/no-img-element -- made from the map a moment ago
            <img src={picture} alt="" className="rise size-full object-cover" />
          )}
        </span>
      )}
      <span className="mt-[6cqw] h-[7cqw] truncate text-[5cqw] opacity-85">
        {brand.preparedFor && `For ${brand.preparedFor}`}
      </span>
    </span>
  );
}

/** Not real figures: only the shape of the page, so each report is easy to tell apart. */
function Inside({ kind, color }: { kind: ReportKind; color: string }) {
  const line = (y: number, width: number, x = 9) => (
    <rect x={x} y={y} width={width} height={2.6} rx={1.3} fill="#dfe3de" />
  );
  return (
    <svg viewBox="0 0 100 141" className="size-full">
      <rect x={9} y={10} width={6} height={6} rx={1.5} fill={color} />
      <rect x={9} y={23} width={50} height={5.5} rx={2} fill="#1c1d1b" opacity={0.85} />
      {line(33, 66)}
      {kind === "bank" && (
        <>
          {[10, 18, 27, 36, 30, 22, 44, 52].map((h, i) => (
            <rect
              key={i}
              x={9 + i * 10.4}
              y={102 - h}
              width={7}
              height={h}
              rx={1.5}
              fill={color}
              opacity={i < 6 ? 0.35 : 1}
            />
          ))}
          <path d="M9 102H91" stroke="#dfe3de" />
          {line(113, 82)}
          {line(120, 60)}
        </>
      )}
      {(kind === "study" || kind === "summary") && (
        <>
          <path d="M14 78 26 47 55 53 50 82Z" fill={color} opacity={0.18} stroke={color} />
          <path d="M20 74 29 52 49 56 45 77Z" fill={color} opacity={0.75} />
          {[30, 24, 12].map((w, i) => (
            <g key={w}>
              <rect x={62} y={50 + i * 11} width={w} height={3.6} rx={1.8} fill={color} opacity={1 - i * 0.3} />
            </g>
          ))}
          {[0, 1, 2, 3, 4].flatMap((x) =>
            [0, 1, 2].map((y) => (
              <rect
                key={`${x}${y}`}
                x={9 + x * 16.6}
                y={92 + y * 9}
                width={15}
                height={7.4}
                rx={1.6}
                fill={color}
                opacity={0.1 + (x + y) * 0.09}
              />
            )),
          )}
          {line(126, 70)}
        </>
      )}
      {kind === "shortlist" &&
        [78, 70, 61, 50, 42, 35, 24].map((w, i) => (
          <g key={w}>
            {line(45 + i * 12, 24)}
            <rect x={40} y={44.5 + i * 12} width={w * 0.64} height={3.8} rx={1.9} fill={color} opacity={1 - i * 0.1} />
          </g>
        ))}
    </svg>
  );
}
