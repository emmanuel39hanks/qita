import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from "three";
import { FLOOR_M } from "@/shared/lib/building-shape";
import { dice } from "./shapes";

type Paint = (ctx: CanvasRenderingContext2D, size: number, roll: () => number) => void;

/** Paints a square that repeats. `metres` is how much of the real world it covers. */
function paint(size: number, metres: number, draw: Paint, color = true): Texture {
  const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
  draw(canvas.getContext("2d", { willReadFrequently: true })!, size, dice(size + metres * 97));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.setScalar(1 / metres);
  texture.anisotropy = 12;
  return texture;
}

/** Fine speckle, as in stone, sand and asphalt. */
function grain(ctx: CanvasRenderingContext2D, size: number, roll: () => number, strength: number) {
  const image = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const shift = (roll() - 0.5) * strength;
    for (let c = 0; c < 3; c++) image.data[i + c] += shift;
  }
  ctx.putImageData(image, 0, 0);
}

/** Large soft patches that run over the edges, so the repeat does not show. */
function patches(ctx: CanvasRenderingContext2D, size: number, roll: () => number, colors: string[], count: number) {
  for (let i = 0; i < count; i++) {
    const [x, y, r] = [roll() * size, roll() * size, size * (0.06 + roll() * 0.2)];
    for (const dx of [-size, 0, size])
      for (const dy of [-size, 0, size]) {
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, colors[i % colors.length]);
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
  }
}

const fill = (ctx: CanvasRenderingContext2D, size: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
};
const grey = (v: number, a = 1) => `rgb(${v} ${v} ${v} / ${a})`;

export const asphalt = () =>
  paint(1024, 9, (ctx, s, roll) => {
    fill(ctx, s, "#57585a");
    patches(ctx, s, roll, ["rgb(40 41 43 / .28)", "rgb(120 118 112 / .2)"], 46);
    grain(ctx, s, roll, 42);
  });

export const sand = () =>
  paint(1024, 14, (ctx, s, roll) => {
    fill(ctx, s, "#cdb58d");
    patches(ctx, s, roll, ["rgb(160 130 90 / .3)", "rgb(232 212 176 / .34)", "rgb(140 116 84 / .16)"], 80);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = roll() > 0.5 ? "rgb(110 92 68 / .5)" : "rgb(240 226 198 / .5)";
      ctx.beginPath();
      ctx.arc(roll() * s, roll() * s, 0.6 + roll() * 2.2, 0, 7);
      ctx.fill();
    }
    grain(ctx, s, roll, 30);
  });

export const grass = () =>
  paint(512, 5, (ctx, s, roll) => {
    fill(ctx, s, "#7d9450");
    patches(ctx, s, roll, ["rgb(70 96 44 / .5)", "rgb(142 150 84 / .3)"], 40);
    for (let i = 0; i < 5000; i++) {
      ctx.strokeStyle = `hsl(${76 + roll() * 24} ${30 + roll() * 20}% ${34 + roll() * 24}% / .7)`;
      const [x, y] = [roll() * s, roll() * s];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (roll() - 0.5) * 6, y - 3 - roll() * 7);
      ctx.stroke();
    }
  });

/** Blocks in rows, each a little different, with a dark joint. */
const blocks = (w: number, h: number, base: [number, number, number], vary: number, joint: string, shift = 0): Paint =>
  function draw(ctx, s, roll) {
    for (let row = 0; row * h < 1 - 1e-6; row++)
      for (let col = -1; col * w < 1; col++) {
        const v = (roll() - 0.5) * vary;
        ctx.fillStyle = `rgb(${base.map((c) => Math.round(c + v)).join(" ")})`;
        ctx.fillRect((col + (row % 2) * shift) * w * s, row * h * s, w * s + 1, h * s + 1);
      }
    patches(ctx, s, roll, ["rgb(90 76 56 / .1)", "rgb(255 250 240 / .16)"], 36);
    grain(ctx, s, roll, 16);
    ctx.strokeStyle = joint;
    ctx.lineWidth = s / 340;
    for (let row = 0; row * h < 1 - 1e-6; row++) {
      ctx.strokeRect(-5, row * h * s, s + 10, h * s);
      for (let col = -1; col * w < 1; col++) {
        const x = (col + (row % 2) * shift) * w * s;
        ctx.beginPath();
        ctx.moveTo(x, row * h * s);
        ctx.lineTo(x, (row + 1) * h * s);
        ctx.stroke();
      }
    }
  };

export const paving = () => paint(1024, 4.8, blocks(1 / 8, 1 / 8, [188, 181, 169], 24, "rgb(96 88 76 / .55)"));
export const plaza = () => paint(1024, 7.2, blocks(1 / 6, 1 / 12, [206, 197, 181], 20, "rgb(110 100 84 / .5)", 0.5));
export const limestone = () => paint(1024, 4.8, blocks(1 / 4, 1 / 8, [216, 201, 172], 20, "rgb(122 104 76 / .5)", 0.5));

export const concrete = () =>
  paint(1024, 4.8, (ctx, s, roll) => {
    fill(ctx, s, "#b3b0a9");
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = grey(roll() > 0.5 ? 255 : 60, 0.03 + roll() * 0.07);
      ctx.fillRect(0, (i * s) / 24, s, s / 24);
    }
    patches(ctx, s, roll, ["rgb(80 78 72 / .2)", "rgb(238 236 230 / .24)"], 40);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = grey(70, 0.1 + roll() * 0.3);
      ctx.fillRect(roll() * s, roll() * s, 1 + roll() * 2, 1 + roll());
    }
    grain(ctx, s, roll, 16);
    ctx.fillStyle = "rgb(60 58 54 / .7)";
    for (const x of [0.25, 0.75])
      for (const y of [0.25, 0.75]) {
        ctx.beginPath();
        ctx.arc(x * s, y * s, s / 130, 0, 7);
        ctx.fill();
      }
    ctx.strokeStyle = "rgb(74 72 66 / .6)";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, s, s / 2);
  });

/** Brushed metal: thin streaks along its length. */
export const brushed = (color: string) =>
  paint(512, 2, (ctx, s, roll) => {
    fill(ctx, s, color);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = grey(roll() > 0.5 ? 255 : 0, roll() * 0.07);
      ctx.fillRect(roll() * s, 0, 1 + roll() * 2, s);
    }
  });

/** A feather of a palm leaf, on nothing. */
export const leaf = () => {
  const texture = paint(256, 1, (ctx, s, roll) => {
    for (let i = 0; i < 74; i++) {
      const t = i / 74;
      const reach = Math.sin(Math.min(1, t * 1.25 + 0.16) * Math.PI) * 0.46 + 0.05;
      for (const side of [-1, 1]) {
        ctx.strokeStyle = `hsl(${80 + roll() * 18} ${26 + roll() * 14}% ${24 + roll() * 15}%)`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(s / 2, (1 - t) * s);
        ctx.lineTo(s / 2 + side * reach * s, (1 - t) * s - s * 0.11);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#8a8a54";
    ctx.fillRect(s / 2 - 2, 0, 4, s);
  });
  return texture;
};

/** A wall of windows: what it looks like, how it shines, and which windows are lit after dark. */
export type Facade = { map: Texture; shine: Texture; lights: Texture };
type Look = {
  wall: string;
  glass: [hue: number, saturation: number, light: number];
  /** How much of each bay and floor is window, from 0 to 1. */ open: [number, number];
  /** Panes across one bay. */ panes: number;
  rough: number;
};
/** One picture holds this many bays, and as many floors. */
const BAYS = 6;
export const BAY_M = 4;

type PaintWindow = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  roll: () => number,
) => void;

export function facade(look: Look): Facade {
  const windows = (wall: string, color: boolean, draw: PaintWindow) => {
    const texture = paint(
      1536,
      1,
      (ctx, s, roll) => {
        fill(ctx, s, wall);
        if (wall === look.wall) {
          patches(ctx, s, roll, ["rgb(90 80 66 / .12)", "rgb(255 252 246 / .16)"], 40);
          grain(ctx, s, roll, 12);
        }
        const choose = dice(7);
        const cell = s / BAYS;
        const [w, h] = [cell * look.open[0], cell * look.open[1]];
        const pane = w / look.panes;
        for (let row = 0; row < BAYS; row++)
          for (let col = 0; col < BAYS; col++)
            for (let p = 0; p < look.panes; p++)
              draw(ctx, (col + 0.5) * cell - w / 2 + p * pane, (row + 0.5) * cell - h / 2, pane - s / 420, h, choose);
      },
      color,
    );
    texture.repeat.set(1 / (BAYS * BAY_M), 1 / (BAYS * FLOOR_M));
    return texture;
  };
  const [hue, saturation, light] = look.glass;
  const map = windows(look.wall, true, (ctx, x, y, w, h, roll) => {
    const l = light + (roll() - 0.5) * 9;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `hsl(${hue} ${saturation}% ${l + 5}%)`);
    g.addColorStop(1, `hsl(${hue} ${saturation}% ${l - 5}%)`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    // Some blinds are down.
    if (roll() > 0.72) {
      ctx.fillStyle = `hsl(40 14% 74% / ${0.25 + roll() * 0.3})`;
      ctx.fillRect(x, y, w, h * (0.15 + roll() * 0.6));
    }
  });
  // Green is how rough it is, and blue how metallic. Glass is smooth, and mirrors what is around it.
  const shine = windows(`rgb(0 ${Math.round(look.rough * 255)} 0)`, false, (ctx, x, y, w, h) => {
    ctx.fillStyle = "rgb(0 18 215)";
    ctx.fillRect(x, y, w, h);
  });
  const lights = windows("#000", true, (ctx, x, y, w, h, roll) => {
    if (roll() < 0.66) return;
    ctx.fillStyle = `hsl(${34 + roll() * 12} 80% ${56 + roll() * 22}%)`;
    ctx.fillRect(x, y, w, h);
  });
  return { map, shine, lights };
}
