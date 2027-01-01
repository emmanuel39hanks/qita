/** The same as `--color-ink` in globals.css, for the places CSS cannot reach: the map and the reports. */
export const INK = "#1c1d1b";

/** White or dark text, whichever is easier to read on the brand colour. */
export function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  // At this brightness both have the same contrast.
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.21 ? INK : "#ffffff";
}
