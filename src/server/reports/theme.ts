import "server-only";
import path from "node:path";
import { Font, StyleSheet } from "@react-pdf/renderer";

const FONTS = path.join(process.cwd(), "src/server/reports/fonts");
const register = (family: string, file: string) =>
  Font.register({
    family,
    fonts: [400, 500, 600].map((fontWeight) => ({
      src: path.join(FONTS, `${file}-${fontWeight}-normal.woff`),
      fontWeight,
    })),
  });
register("Inter", "inter-latin");
register("Noto Sans Arabic", "noto-sans-arabic-arabic");
/** Letters missing from the first font come from the second. */
const FAMILY = ["Inter", "Noto Sans Arabic"];
// Keep words whole, unless one is too long to fit on a line.
Font.registerHyphenationCallback((word) => (word.length > 24 ? (word.match(/.{1,12}/gu) ?? [word]) : [word]));

export const INK = "#1c1f1d";
export const MUTED = "#676c68";
export const LINE = "#e3e6e3";
export const SOFT = "#f4f6f4";
export const COST = "#d9a441";

export const s = StyleSheet.create({
  cover: { fontFamily: FAMILY },
  page: {
    fontFamily: FAMILY,
    fontSize: 10.5,
    lineHeight: 1.45,
    color: INK,
    paddingTop: 64,
    paddingBottom: 58,
    paddingHorizontal: 44,
  },
  header: {
    position: "absolute",
    top: 24,
    left: 44,
    right: 44,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 8,
    color: MUTED,
  },
  footer: {
    position: "absolute",
    bottom: 22,
    left: 44,
    right: 44,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: MUTED,
    borderTopWidth: 0.7,
    borderColor: LINE,
    paddingTop: 8,
  },
  h1: { fontSize: 23, fontWeight: 600, letterSpacing: -0.5, lineHeight: 1.2 },
  lead: { fontSize: 11.5, lineHeight: 1.5, color: MUTED, marginTop: 6 },
  h2: { fontSize: 12.5, fontWeight: 600, marginTop: 20, marginBottom: 7 },
  between: { flexDirection: "row", justifyContent: "space-between" },
  card: { backgroundColor: SOFT, borderRadius: 8, padding: 13 },
  strong: { fontWeight: 600 },
  muted: { color: MUTED },
  small: { fontSize: 8.8, color: MUTED },
});
