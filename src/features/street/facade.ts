import { MeshStandardMaterial, Vector3, type MeshStandardMaterialParameters } from "three";

/** What a wall of windows looks like. Sizes are in metres, and shares go from 0 to 1. */
export type Facade = {
  bay: number;
  floor: number;
  /** The share of each bay, and of each floor, that is glass. */
  open: [across: number, up: number];
  /** How far the glass stands back in the wall. */
  deep: number;
  /** Height of a ground floor with shop windows, or 0 when there is none. */
  shop: number;
  /** From grey (0) through blue to green glass (1), and how much of a mirror it is. */
  tone: number;
  mirror: number;
  /** Rooms behind the glass: how many bays one is wide. */
  room: number;
  seed: number;
};

/** What the hour does to every window at once. */
export const makeHour = () => ({
  sunWay: { value: new Vector3(0, 1, 0) },
  /** Daylight that reaches into a room. */
  daylight: { value: 0.3 },
  /** 0 by day, 1 when the lamps are on. */
  dusk: { value: 0 },
});
export type Hour = ReturnType<typeof makeHour>;

/** The solid edge of the roof, above the last row of windows. */
export const PARAPET_M = 1;

const SHARED = /* glsl */ `
  flat varying vec4 vCell;
  flat varying vec4 vLook;
  flat varying vec4 vGlass;
  varying vec2 vWall;
  varying vec3 vHere;
  varying vec3 vOut;
`;

/**
 * Windows with depth, worked out for each pixel: the wall around the opening, the frame, the glass that mirrors the
 * street, and a room behind it. No window repeats, and far away they melt into one tone rather than flicker.
 */
const WINDOWS = /* glsl */ `
  float sunIn = 1.0;
  float skyIn = 1.0;
  {
    vec3 N = normalize(vOut);
    vec3 T = vec3(N.z, 0.0, -N.x);
    vec3 go = normalize(vHere - cameraPosition);
    vec3 r = vec3(dot(go, T), go.y, max(0.03, -dot(go, N)));
    vec3 sun = vec3(dot(sunWay, T), sunWay.y, dot(sunWay, N));
    float h = vWall.y - vLook.x;
    bool shop = h < vLook.y;
    vec2 size = shop ? vec2(vCell.x, vLook.y) : vCell.xy;
    vec2 p = vec2(vWall.x, shop ? h : h - vLook.y);
    vec2 id = floor(p / size);
    vec2 open = shop ? size * vec2(0.88, 0.74) : size * vCell.zw;
    float lift = shop ? 0.12 + (open.y - size.y) * 0.5 : 0.0;
    vec2 q = p - (id + 0.5) * size - vec2(0.0, lift);
    float below = step(h, vGlass.x - ${PARAPET_M.toFixed(1)});

    vec2 px = max(fwidth(vWall), vec2(1e-4));
    float far = smoothstep(0.14, 0.5, max(px.x / size.x, px.y / size.y));
    vec2 share = clamp((open * 0.5 - abs(q)) / px + 0.5, 0.0, 1.0);
    float win = mix(share.x * share.y, open.x * open.y / (size.x * size.y), far) * below;

    // Walls are a little darker where they meet the street. Each floor has a joint, and each window a sill with a
    // thin shadow and years of dust under it.
    float near = 1.0 - far;
    diffuseColor.rgb *= mix(0.8, 1.0, smoothstep(0.0, 1.6, h));
    float joint = abs(h - vLook.y - floor((h - vLook.y) / vCell.y + 0.5) * vCell.y);
    diffuseColor.rgb *= 1.0 - 0.3 * near * (1.0 - smoothstep(0.02, 0.02 + px.y, joint));
    if (!shop && vCell.z < 0.9) {
      float under = -open.y * 0.5 - q.y;
      float wide2 = 1.0 - smoothstep(0.06, 0.1 + px.x, abs(q.x) - open.x * 0.5);
      float sill = wide2 * below * near;
      diffuseColor.rgb *= 1.0 + 0.1 * sill * step(0.0, under) * step(under, 0.09);
      diffuseColor.rgb *= 1.0 - 0.42 * sill * smoothstep(0.09, 0.11, under) * (1.0 - smoothstep(0.12, 0.24, under));
      float streak = chance(vec2(floor(vWall.x * 9.0), id.y) + vLook.z);
      diffuseColor.rgb *= 1.0 - 0.1 * sill * streak * step(0.1, under) * (1.0 - smoothstep(0.2, 1.3, under));
    }
    if (win > 0.002) {
      float deep = shop ? 0.35 : vLook.w;
      vec2 run = abs(r.xy) + 1e-4;
      vec2 toSide = (open * 0.5 - q * sign(r.xy)) / run;
      float toGlass = deep / r.z;
      float t = min(toGlass, min(toSide.x, toSide.y));
      bool jamb = t < toGlass && far < 0.5;
      vec2 hit = q + r.xy * t;
      float back = r.z * t;
      if (sun.z > 0.01 && far < 0.9) {
        vec2 e = smoothstep(vec2(-0.03), vec2(0.03), open * 0.5 - abs(hit + sun.xy / sun.z * back));
        sunIn = mix(1.0, mix(e.x * e.y, 1.0, far), win);
      }
      if (jamb) {
        vec3 way = toSide.x < toSide.y ? -sign(r.x) * T : vec3(0.0, -sign(r.y), 0.0);
        normal = normalize(mix(normal, (viewMatrix * vec4(way, 0.0)).xyz, win));
        skyIn = mix(1.0, 0.62, win);
      } else {
        float panes = max(1.0, floor(open.x / 1.5 + 0.5));
        float wide = open.x / panes;
        float inPane = mod(hit.x + open.x * 0.5, wide);
        float edge = min(min(inPane, wide - inPane), open.y * 0.5 - abs(hit.y));
        float bar = (1.0 - smoothstep(0.035, 0.035 + px.x + 0.004, edge)) * min(1.0, 0.07 / px.x) * near;

        // The room behind the glass.
        float roomWide = size.x * (shop ? 2.0 : vGlass.w);
        float along = vWall.x + r.x * t;
        vec2 roomId = vec2(floor(along / roomWide), id.y + (shop ? 90.0 : 0.0)) + vLook.z * 13.0;
        vec3 from = vec3(along - (floor(along / roomWide) + 0.5) * roomWide, hit.y + lift, 0.0);
        vec3 ends = (vec3(roomWide, size.y, 0.0) * 0.5 - vec3(from.xy * sign(r.xy), 0.0)) / vec3(run, 1.0);
        float rest = (shop ? 7.0 : 5.2) / r.z;
        float s = min(rest, min(ends.x, ends.y));
        vec3 at = from + r * s;
        float a = chance(roomId);
        float b = chance(roomId + 31.7);
        float c = chance(vec2(floor(along / size.x), id.y) + vLook.z * 5.0);
        vec3 paint = mix(vec3(0.62, 0.57, 0.5), vec3(0.5, 0.53, 0.55), a);
        bool up = s == ends.y && r.y > 0.0;
        bool down = s == ends.y && r.y < 0.0;
        paint *= up ? 1.25 : down ? 0.42 : s == rest ? 0.85 : 0.68;
        // Desks, shelves and sofas, as dark shapes along the back.
        if (!up && !down && at.y + size.y * 0.5 < 0.7 + 1.1 * chance(vec2(floor(at.x * 1.1 + at.z), a))) paint *= 0.4;
        float lampOn = step(1.0 - (shop ? 0.96 : 0.2 + 0.42 * dusk) * smoothstep(0.0, 0.5, dusk), b);
        vec3 lamp = mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.86, 0.68), a) * (shop ? 1.5 : 0.95);
        vec3 light = vec3(0.9, 0.97, 1.05) * daylight * exp(-at.z * 0.36) + lamp * lampOn * dusk * (0.55 + 0.1 * at.y);
        vec3 room = paint * light;
        // Rows of ceiling lights.
        if (up) room += lamp * (0.18 * step(0.55, a) * (1.0 - dusk) * daylight * 4.0 + 1.6 * lampOn * dusk)
          * step(0.78, fract(at.x * 0.42)) * step(0.3, fract(at.z * 0.6));
        // Curtains and blinds, drawn a different way in each window.
        float cover = c > 0.72 ? step(open.y * (0.5 - fract(c * 17.0) * 0.8), hit.y)
          : c > 0.4 ? step(open.x * (0.5 - fract(c * 13.0) * 0.24), abs(hit.x)) : 0.0;
        float fold = 0.86 + 0.14 * sin((c > 0.72 ? hit.y * 60.0 : hit.x * 46.0)) * near;
        if (!shop) room = mix(room, vec3(0.74, 0.71, 0.66) * fold * (daylight * 1.15 + lamp * lampOn * dusk * 0.55), cover * 0.9);
        room = mix(room, vec3(0.3) * daylight + lamp * dusk * 0.14, far * 0.85);

        vec3 tint = vGlass.y < 0.5
          ? mix(vec3(0.94, 0.96, 0.97), vec3(0.78, 0.9, 1.0), vGlass.y * 2.0)
          : mix(vec3(0.78, 0.9, 1.0), vec3(0.8, 0.96, 0.9), vGlass.y * 2.0 - 1.0);
        float mirror = shop ? 0.09 : vGlass.z;
        float facing = mirror + (1.0 - mirror) * pow(1.0 - r.z, 5.0);
        vec3 metalBar = mix(vec3(0.1, 0.105, 0.11), vec3(0.55, 0.56, 0.56), step(0.66, fract(vLook.z * 0.731)));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(tint * mirror, metalBar, bar), win);
        metalnessFactor = mix(metalnessFactor, 1.0 - bar * 0.6, win);
        roughnessFactor = mix(roughnessFactor, mix(0.035, 0.4, bar), win);
        totalEmissiveRadiance += room * tint * (1.0 - facing) * 0.86 * win * (1.0 - bar);
        // No two panes hang perfectly straight, which bends what they mirror.
        vec2 paneId = vec2(floor(along / wide), id.y) + vLook.z;
        vec2 lean = vec2(chance(paneId), chance(paneId + 9.1)) - 0.5;
        lean += 0.3 * vec2(sin(along * 2.1 + hit.y), cos(hit.y * 1.7 + along));
        vec3 glass = normalize(N + (T * lean.x + vec3(0.0, lean.y, 0.0)) * 0.014 * near);
        normal = normalize(mix(normal, (viewMatrix * vec4(glass, 0.0)).xyz, win * (1.0 - bar)));
      }
    }
  }
`;

/** A wall with windows in it. The wall itself is whatever the options say. */
export function facade(options: MeshStandardMaterialParameters, hour: Hour) {
  const material = new MeshStandardMaterial({ vertexColors: true, ...options });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, hour);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec4 cell, look, glass;${SHARED}`)
      .replace(
        "#include <project_vertex>",
        /* glsl */ `#include <project_vertex>
        vCell = cell;
        vLook = look;
        vGlass = glass;
        vWall = uv;
        vHere = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vOut = mat3(modelMatrix) * objectNormal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        ${SHARED}
        uniform vec3 sunWay;
        uniform float daylight, dusk;
        float chance(vec2 p) {
          vec3 k = fract(vec3(p.xyx) * 0.1031);
          k += dot(k, k.yzx + 33.33);
          return fract((k.x + k.y) * k.z);
        }`,
      )
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${WINDOWS}`)
      .replace(
        "#include <lights_fragment_end>",
        /* glsl */ `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= sunIn;
        reflectedLight.directSpecular *= sunIn;
        reflectedLight.indirectDiffuse *= skyIn;`,
      );
  };
  return material;
}
