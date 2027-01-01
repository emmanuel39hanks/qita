import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, type Texture } from "three";
import type { Finish } from "./finishes";
import * as draw from "./textures";

type Options = { rough: number; metal?: number; bump?: number; tint?: string };

/** The picture doubles as its own relief: its dark joints and specks are treated as a little lower. */
const solid = (map: Texture, { rough, metal = 0, bump = 0, tint = "#ffffff" }: Options) =>
  new MeshStandardMaterial({
    map,
    color: tint,
    roughness: rough,
    metalness: metal,
    ...(bump && { bumpMap: map, bumpScale: bump }),
  });
const plain = (color: string, rough = 0.8, metal = 0) =>
  new MeshStandardMaterial({ color, roughness: rough, metalness: metal });

const windows = (look: Parameters<typeof draw.facade>[0]) => {
  const { map, shine, lights } = draw.facade(look);
  return new MeshStandardMaterial({
    map,
    roughnessMap: shine,
    metalnessMap: shine,
    roughness: 1,
    metalness: 1,
    emissiveMap: lights,
    emissive: new Color("#ffffff"),
    emissiveIntensity: 0,
    vertexColors: true,
  });
};

/** Everything the street is made of. Made once for each visit, and thrown away after it. */
export function makeMaterials() {
  const metal = draw.brushed("#8f6a46");
  const stone = draw.limestone();
  const concrete = draw.concrete();
  const facades = {
    /** Offices and towers. */
    glass: windows({ wall: "#7d858a", glass: [202, 26, 47], open: [0.97, 0.86], panes: 3, rough: 0.5 }),
    dark: windows({ wall: "#4d4f52", glass: [206, 14, 34], open: [0.95, 0.8], panes: 2, rough: 0.5 }),
    /** Homes. */
    white: windows({ wall: "#dcd8cf", glass: [204, 18, 38], open: [0.62, 0.62], panes: 2, rough: 0.85 }),
    cream: windows({ wall: "#d3bf9d", glass: [200, 16, 34], open: [0.42, 0.5], panes: 2, rough: 0.9 }),
    /** The windows of the new building. */
    own: windows({ wall: "#5b6468", glass: [196, 24, 48], open: [0.985, 0.94], panes: 2, rough: 0.4 }),
  };
  return {
    facades,
    roof: plain("#b9b4a9"),
    ground: solid(draw.sand(), { rough: 1, bump: 1.2 }),
    asphalt: solid(draw.asphalt(), { rough: 0.95, bump: 0.8 }),
    paving: solid(draw.paving(), { rough: 0.9, bump: 1 }),
    plaza: solid(draw.plaza(), { rough: 0.72, bump: 0.8 }),
    kerb: plain("#d5d1c7", 0.9),
    line: plain("#eeeeea", 0.7),
    grass: solid(draw.grass(), { rough: 1, bump: 1 }),
    water: plain("#3d6f7d", 0.06, 0.25),
    edge: plain("#2f8a63", 0.6),
    frames: {
      glass: plain("#d3d7d8", 0.32, 0.85),
      stone: solid(stone, { rough: 0.85, bump: 1.4 }),
      concrete: solid(concrete, { rough: 0.9, bump: 1.2 }),
      bronze: solid(metal, { rough: 0.34, metal: 0.9 }),
    } satisfies Record<Finish, MeshStandardMaterial>,
    rail: new MeshPhysicalMaterial({
      color: "#cfe2e4",
      roughness: 0.05,
      transparent: true,
      opacity: 0.28,
      side: DoubleSide,
      depthWrite: false,
    }),
    lobby: new MeshStandardMaterial({
      color: "#8d999b",
      roughness: 0.06,
      metalness: 0.55,
      emissive: new Color("#ffd9a0"),
      emissiveIntensity: 0.22,
    }),
    trunk: plain("#8a7257", 1),
    leaf: new MeshStandardMaterial({
      map: draw.leaf(),
      alphaTest: 0.35,
      alphaToCoverage: true,
      side: DoubleSide,
      roughness: 0.8,
    }),
    pole: plain("#6f7476", 0.45, 0.7),
    car: new MeshStandardMaterial({ color: "#ffffff", roughness: 0.25, metalness: 0.35 }),
    carGlass: plain("#1c2226", 0.08, 0.6),
    tyre: plain("#1b1b1b", 0.9),
    cloth: plain("#ffffff", 0.95),
    skin: plain("#8d6a4f", 0.8),
  };
}
export type Materials = ReturnType<typeof makeMaterials>;
