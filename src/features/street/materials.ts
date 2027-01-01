import { Color, DoubleSide, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Vector2 } from "three";
import { facade, makeHour } from "./facade";
import type { Finish } from "./finishes";
import type { Photo, Photos } from "./photos";
import { frond } from "./frond";

type Options = { rough: number; metal?: number; relief?: number; tint?: string };

const solid = (photo: Photo, { rough, metal = 0, relief = 1, tint = "#ffffff" }: Options) => ({
  ...photo,
  color: new Color(tint),
  roughness: rough,
  metalness: metal,
  normalScale: new Vector2(relief, relief),
});
const plain = (color: string, rough = 0.8, metal = 0) =>
  new MeshStandardMaterial({ color, roughness: rough, metalness: metal });

/** Ground that runs on for hundreds of metres. Two sizes of the same photo are mixed, so its repeat does not show. */
function ground(photo: Photo, options: Options) {
  const material = new MeshStandardMaterial(solid(photo, options));
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      /* glsl */ `#include <map_fragment>
      vec3 usual = textureLod(map, vMapUv, 9.0).rgb;
      vec3 broad = texture2D(map, vMapUv * 0.073 + 0.31).rgb / usual;
      diffuseColor.rgb *= mix(vec3(1.0), vec3(broad.g), 0.45);`,
    );
  };
  return material;
}

/** Everything the street is made of. Made once for each visit, and thrown away after it. */
export function makeMaterials(photos: Photos) {
  const hour = makeHour();
  return {
    hour,
    facades: {
      plaster: facade(solid(photos.plaster, { rough: 0.92 }), hour),
      limestone: facade(solid(photos.limestone, { rough: 0.82 }), hour),
      concrete: facade(solid(photos.concrete, { rough: 0.86 }), hour),
      /** Office towers that are glass all over, with coated panels between the floors. */
      panel: facade({ roughness: 0.2, metalness: 0.75 }, hour),
      /** The windows of the new building. */
      own: facade({ color: "#3a3d3f", roughness: 0.35, metalness: 0.7 }, hour),
    },
    roof: plain("#a8a49b", 0.95),
    plant: plain("#8d9091", 0.55, 0.5),
    ground: ground(photos.sand, { rough: 1, tint: "#fff0d2" }),
    asphalt: ground(photos.asphalt, { rough: 0.92, relief: 0.8 }),
    paving: ground(photos.paving, { rough: 0.88 }),
    plaza: ground(photos.plaza, { rough: 0.55, tint: "#f3efe8" }),
    kerb: new MeshStandardMaterial(solid(photos.concrete, { rough: 0.9, tint: "#e6e2da" })),
    /** The side of a kerb, always in its own shade. */
    gutter: plain("#4b4a48", 1),
    line: plain("#d9d9d4", 0.8),
    grass: ground(photos.grass, { rough: 1, tint: "#eee2b4" }),
    water: plain("#2c4f58", 0.05, 0.3),
    /** Marks the edge of an empty plot. */
    edge: new MeshStandardMaterial({ color: "#2f9a6a", roughness: 0.6, side: DoubleSide }),
    bulb: new MeshStandardMaterial({ color: "#c9c6bd", emissive: "#ffc98a", emissiveIntensity: 0 }),
    /** The ground is painted without depth. This gives it back, for the soft shade where things touch it. */
    depth: new MeshBasicMaterial({ colorWrite: false }),
    frames: {
      glass: plain("#83898c", 0.32, 0.9),
      stone: new MeshStandardMaterial(solid(photos.limestone, { rough: 0.78, tint: "#fff6e6" })),
      concrete: new MeshStandardMaterial(solid(photos.concrete, { rough: 0.82, tint: "#f4f2ee" })),
      bronze: new MeshStandardMaterial({
        color: "#66503d",
        roughness: 0.42,
        metalness: 0.92,
        normalMap: photos.plaster.normalMap,
        normalScale: new Vector2(0.25, 0.25),
      }),
    } satisfies Record<Finish, MeshStandardMaterial>,
    rail: new MeshPhysicalMaterial({
      color: "#cfe0e2",
      roughness: 0.04,
      transparent: true,
      opacity: 0.22,
      side: DoubleSide,
      depthWrite: false,
    }),
    trunk: new MeshStandardMaterial(solid(photos.bark, { rough: 1, relief: 1.6, tint: "#93887a" })),
    // Without any shine: the made-up roundness of a crown would mirror the sky in its dark middle.
    leaf: new MeshPhysicalMaterial({
      specularIntensity: 0,
      map: frond(),
      alphaTest: 0.4,
      alphaToCoverage: true,
      side: DoubleSide,
      roughness: 1,
      vertexColors: true,
    }),
    soil: new MeshStandardMaterial(solid(photos.sand, { rough: 1, tint: "#8a7460" })),
    pole: plain("#5d6163", 0.45, 0.7),
  };
}
export type Materials = ReturnType<typeof makeMaterials>;
