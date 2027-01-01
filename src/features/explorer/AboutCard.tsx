export function AboutCard({ count }: { count: number }) {
  return (
    <section
      aria-label="About the data"
      className="glass rise absolute top-[168px] left-[64px] z-20 max-w-[330px] p-5 text-[13.5px] leading-relaxed shadow-card md:top-[152px] md:left-[92px]"
    >
      <h2 className="text-lg font-semibold tracking-tight">About the data</h2>
      <p className="mt-2">
        <b className="font-semibold">Real:</b> the shapes of {count || "the"} plots and the metro stations, from
        OpenStreetMap contributors. Many already have a project under way.
      </p>
      <p className="mt-2">
        <b className="font-semibold">Sample:</b> prices, build costs and planning rules. They are made up to behave like
        a real market.
      </p>
      <p className="mt-2 text-muted">
        These are not official land registry plots, and this is not advice about what to buy or build.
      </p>
    </section>
  );
}
