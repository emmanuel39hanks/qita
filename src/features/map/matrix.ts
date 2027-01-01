/** Sixteen numbers, column by column, as the graphics card wants them. */
export type Matrix = number[];
type Triple = [number, number, number];

/** The same matrix, but for metres east, north and up around a point of the map, instead of shares of the world. */
export function place(world: ArrayLike<number>, [x, y]: [number, number], metre: number): Matrix {
  const column = (i: number) => [0, 1, 2, 3].map((row) => world[i * 4 + row]);
  const [east, south, up, zero] = [0, 1, 2, 3].map(column);
  return [
    ...east.map((n) => n * metre),
    ...south.map((n) => -n * metre),
    ...up.map((n) => n * metre),
    ...zero.map((n, row) => n + east[row] * x + south[row] * y),
  ];
}

/** Where the camera stands: the one point that is at the middle of the picture, at no distance. */
export function eyeOf(m: Matrix): Triple {
  const plane = (row: number) => ({ n: [m[row], m[4 + row], m[8 + row]] as Triple, d: m[12 + row] });
  const [a, b, c] = [plane(0), plane(1), plane(3)];
  const [bc, ca, ab] = [cross(b.n, c.n), cross(c.n, a.n), cross(a.n, b.n)];
  const all = dot(a.n, bc);
  return [0, 1, 2].map((i) => -(a.d * bc[i] + b.d * ca[i] + c.d * ab[i]) / all) as Triple;
}

const cross = ([a, b, c]: Triple, [x, y, z]: Triple): Triple => [b * z - c * y, c * x - a * z, a * y - b * x];
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
