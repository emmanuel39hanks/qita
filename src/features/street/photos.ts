import { NoColorSpace, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from "three";

/** Photos of real surfaces, and how many metres each one covers. Where they come from is in public/street/README.md. */
const COVERS = {
  asphalt: 5,
  paving: 2.7,
  plaza: 2.4,
  sand: 7,
  grass: 3.2,
  limestone: 3.6,
  concrete: 5.4,
  plaster: 3,
  bark: 1.1,
} as const;
type Surface = keyof typeof COVERS;
/** The colour of a surface, and the small bumps in it. */
export type Photo = { map: Texture; normalMap: Texture };
export type Photos = Record<Surface, Photo>;

const loader = new TextureLoader();
async function load(name: string, metres: number, color: boolean) {
  const texture = await loader.loadAsync(`/street/${name}.webp`);
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.setScalar(1 / metres);
  texture.anisotropy = 12;
  return texture;
}

/** Reads every photo at once, so the street opens with all of them in place. */
export async function loadPhotos(): Promise<Photos> {
  const all = (Object.keys(COVERS) as Surface[]).map(async (name) => {
    const [map, normalMap] = await Promise.all([
      load(name, COVERS[name], true),
      load(`${name}-relief`, COVERS[name], false),
    ]);
    return [name, { map, normalMap }] as const;
  });
  return Object.fromEntries(await Promise.all(all)) as Photos;
}

export const closePhotos = (photos: Photos) =>
  Object.values(photos).forEach(({ map, normalMap }) => [map, normalMap].forEach((t) => t.dispose()));
