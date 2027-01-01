import type { City } from "@/domain/planning/cities";

export function AboutCard({ count, city, className }: { count: number; city: City; className: string }) {
  return (
    <section
      aria-label="About the data"
      className={`rise z-20 w-[330px] rounded-[22px] bg-white p-5 text-[13.5px] leading-relaxed shadow-sheet ${className}`}
    >
      <h2 className="text-lg font-semibold tracking-tight">About the data</h2>
      <p className="mt-2">
        <b className="font-semibold">Real:</b> the shapes of {count ? count.toLocaleString("en-US") : "the"} plots and
        the metro stations, from OpenStreetMap contributors. Many already have a project under way.
      </p>
      <p className="mt-2">
        <b className="font-semibold">Sample:</b> prices, build costs and planning rules. They are made up to behave like
        a real market. Here they are in {city.currencyName}s.
      </p>
      <p className="mt-2 text-muted">
        These are not official land registry plots, and this is not advice about what to buy or build.
      </p>
    </section>
  );
}
