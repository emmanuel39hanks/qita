import { expect, it } from "vitest";
import { INK, textOn } from "./color";

const light = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

it.each(["#1f5b4a", "#3f8fd0", "#d9a441", "#7a7a7a", "#ffffff", "#000000"])("picks the easier text for %s", (brand) => {
  const other = textOn(brand) === INK ? "#ffffff" : INK;
  expect(contrast(brand, textOn(brand))).toBeGreaterThanOrEqual(contrast(brand, other));
});
