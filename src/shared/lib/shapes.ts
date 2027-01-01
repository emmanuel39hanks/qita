/** East and north, in metres. */
export type Point = [number, number];

/** Counter-clockwise shapes have a positive area. */
export const signedArea = (ring: Point[]) =>
  ring.reduce((sum, [x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    return sum + (x * ny - nx * y) / 2;
  }, 0);
export const area = (ring: Point[]) => Math.abs(signedArea(ring));

/** Open (the first point is not repeated) and counter-clockwise, so the outside is always on the right. */
export function tidy(ring: Point[], apart = 0.2): Point[] {
  const open = ring.filter((p, i) => {
    const q = ring[(i || ring.length) - 1];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > apart;
  });
  return signedArea(open) < 0 ? open.reverse() : open;
}

export const middle = (ring: Point[]): Point => [
  ring.reduce((s, p) => s + p[0], 0) / ring.length,
  ring.reduce((s, p) => s + p[1], 0) / ring.length,
];

export function inside([x, y]: Point, ring: Point[]) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[j]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

/** The closest point of a line or a closed shape, and how far it is. */
export function nearest([x, y]: Point, line: Point[], closed = false): { at: Point; far: number } {
  let best = { at: line[0], far: Infinity };
  for (let i = closed ? 0 : 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[(i || line.length) - 1], line[i]];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const at: Point = [ax + dx * t, ay + dy * t];
    const far = Math.hypot(x - at[0], y - at[1]);
    if (far < best.far) best = { at, far };
  }
  return best;
}

/** Moves every edge of a tidy ring towards the inside. */
export function inset(ring: Point[], m: number): Point[] {
  return ring.map((p, i) => {
    const before = way(ring[(i || ring.length) - 1], p);
    const after = way(p, ring[(i + 1) % ring.length]);
    const [nx, ny] = [-(before[1] + after[1]), before[0] + after[0]];
    const length = Math.hypot(nx, ny) || 1;
    // At a sharp corner the point has to move further than the edges do, but never by much.
    const turn = Math.max(0.5, length / 2);
    return [p[0] + ((nx / length) * m) / turn, p[1] + ((ny / length) * m) / turn];
  });
}

export const way = (a: Point, b: Point): Point => {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / far, (b[1] - a[1]) / far];
};

/** A spot on a line, and the direction the line runs there. */
export type Spot = { at: Point; way: Point };

/** Spots at equal steps along a line. */
export function along(line: Point[], every: number, start = every / 2): Spot[] {
  const spots: Spot[] = [];
  let left = start;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = way(a, b);
    for (; left < far; left += every) spots.push({ at: [a[0] + d[0] * left, a[1] + d[1] * left], way: d });
    left -= far;
  }
  return spots;
}

/** To the right of someone who walks along the line. */
export const aside = ({ at, way: [dx, dy] }: Spot, m: number): Point => [at[0] + dy * m, at[1] - dx * m];

/** The same "random" numbers every time, so a street looks the same on every visit. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
