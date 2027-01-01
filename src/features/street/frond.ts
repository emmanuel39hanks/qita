import { CanvasTexture, SRGBColorSpace } from "three";
import { dice } from "@/shared/lib/shapes";

/** One leaf of a date palm: a stem with rows of narrow blades, on nothing. */
export function frond() {
  const [w, h] = [256, 1024];
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d")!;
  const roll = dice(9);
  const blades = 78;
  // The backdrop has the colour of the blades, so their edges do not turn white when seen from far.
  ctx.fillStyle = "rgb(74 84 52 / .004)";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < blades; i++) {
    const t = i / blades;
    const reach = Math.min(1, 0.3 + t * 2.6) * Math.min(1, (1.06 - t) * 1.7) * 0.48 * w;
    for (const side of [-1, 1]) {
      const long = reach * (0.86 + roll() * 0.14);
      const [x, y] = [w / 2, h * (0.97 - t * 0.93)];
      const [tx, ty] = [x + side * long, y - long * (0.5 + t * 0.9) - roll() * 14];
      const thick = 3.1 - t;
      ctx.fillStyle = `hsl(${68 + roll() * 18} ${22 + roll() * 15}% ${25 + roll() * 20}%)`;
      ctx.beginPath();
      ctx.moveTo(x, y + thick);
      ctx.quadraticCurveTo(x + side * long * 0.5, y - long * 0.14, tx, ty);
      ctx.quadraticCurveTo(x + side * long * 0.45, y - long * 0.2 - thick, x, y - thick);
      ctx.fill();
    }
  }
  ctx.fillStyle = "#8b8459";
  ctx.beginPath();
  ctx.moveTo(w / 2 - 4, h);
  ctx.lineTo(w / 2, 20);
  ctx.lineTo(w / 2 + 4, h);
  ctx.fill();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
