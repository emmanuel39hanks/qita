import type { Use } from "@/domain/feasibility";
import { USES } from "@/domain/feasibility";
import { USE_COLOR } from "@/shared/lib/format";

/** How the walls of each use look: the same finishes as on the street, in the colour the key gives that use. */
type Look = {
  wall: string;
  /** How much of the colour of the use goes into the wall, and into the glass. */
  dye: [wall: number, glass: number];
  glass: string;
  mirror: number;
  /** One window, in metres: how wide its bay is, the share of it that is open, and how deep it sits. */
  bay: number;
  open: [across: number, up: number];
  deep: number;
};
const LOOKS: Record<Use, Look> = {
  // Concrete floors with a balcony in front of every room.
  apartments: { wall: "#f8eddd", dye: [0.2, 0.1], glass: "#66757c", mirror: 0.3, bay: 6, open: [0.9, 0.7], deep: 1.5 },
  // A curtain wall: almost all glass, with thin floors and posts.
  offices: { wall: "#eaf2f0", dye: [0.3, 0.42], glass: "#4d747d", mirror: 0.36, bay: 3, open: [0.94, 0.78], deep: 0.2 },
  // Limestone with tall windows cut into it.
  hotel: { wall: "#f3e2c8", dye: [0.36, 0.1], glass: "#56646d", mirror: 0.28, bay: 3.6, open: [0.5, 0.68], deep: 0.6 },
  // Bronze fins over wide shop windows.
  retail: {
    wall: "#cdb08a",
    dye: [0.42, 0.2],
    glass: "#5b6c62",
    mirror: 0.28,
    bay: 4.5,
    open: [0.84, 0.72],
    deep: 0.45,
  },
};

type Rgb = [red: number, green: number, blue: number];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const mix = (a: string, b: string, share: number) => rgb(a).map((c, i) => c + (rgb(b)[i] - c) * share);

/** The looks as lists of four numbers for each use, in the order of USES. */
export const LOOK_LISTS = {
  walls: USES.flatMap((u) => [...mix(LOOKS[u].wall, USE_COLOR[u], LOOKS[u].dye[0]), LOOKS[u].bay]),
  panes: USES.flatMap((u) => [...mix(LOOKS[u].glass, USE_COLOR[u], LOOKS[u].dye[1]), LOOKS[u].mirror]),
  holes: USES.flatMap((u) => [...LOOKS[u].open, LOOKS[u].deep, 0]),
  roofs: USES.flatMap((u) => [...rgb(USE_COLOR[u]), 0]),
};

export const VERTEX = /* glsl */ `#version 300 es
  layout(location = 0) in vec3 at;
  layout(location = 1) in vec2 spot;
  layout(location = 2) in vec3 body;
  layout(location = 3) in vec3 facing;
  layout(location = 4) in vec2 tags;
  uniform mat4 matrix;
  out vec3 vHere;
  out vec2 vSpot;
  flat out vec3 vBody;
  flat out vec3 vOut;
  flat out ivec2 vTags;
  void main() {
    vHere = at;
    vSpot = spot;
    vBody = body;
    vOut = facing;
    vTags = ivec2(tags + 0.5);
    gl_Position = matrix * vec4(at, 1.0);
  }`;

/**
 * Finishes each pixel of a building. A window is a real opening: the sides, the floor of a balcony and the shadow the
 * sun throws into it are worked out from where you look. Far away it all melts into one tone, rather than flicker.
 */
export const FRAGMENT = /* glsl */ `#version 300 es
  precision highp float;
  precision highp int;
  in vec3 vHere;
  in vec2 vSpot;
  flat in vec3 vBody;
  flat in vec3 vOut;
  flat in ivec2 vTags;
  uniform vec3 eye, sun;
  uniform vec4 walls[4], panes[4], holes[4], roofs[4];
  uniform float floorM;
  out vec4 color;

  float chance(vec2 p) {
    vec3 k = fract(vec3(p.xyx) * 0.1031);
    k += dot(k, k.yzx + 33.33);
    return fract((k.x + k.y) * k.z);
  }
  /** Daylight from everywhere, a little more from above, and the sun. */
  vec3 light(vec3 n, float sunlit) {
    return vec3(0.675, 0.67, 0.665) + 0.1 * n.z + vec3(0.5, 0.47, 0.41) * max(0.0, dot(n, sun)) * sunlit;
  }

  void main() {
    int kind = vTags.x, use = vTags.y;
    if (kind == 4) {
      color = vec4(vec3(0.1, 0.12, 0.11), 1.0) * 0.34 * vSpot.x * vSpot.x;
      return;
    }
    vec3 N = normalize(vOut);
    vec3 wall = walls[use].rgb;
    vec3 tone = light(N, 1.0);
    color.a = 1.0;
    if (kind == 1) {
      // Sheets of roofing in the colour of the use, so the map can be read from straight above.
      vec2 px = max(fwidth(vSpot), vec2(1e-4));
      vec2 sheet = vec2(3.0, 12.0);
      float near = 1.0 - smoothstep(0.12, 0.5, px.x / sheet.x);
      vec2 rim = (0.5 - abs(fract(vSpot / sheet) - 0.5)) * sheet;
      float seam = (1.0 - smoothstep(0.1, 0.1 + px.x, min(rim.x, rim.y))) * near;
      float worn = chance(floor(vSpot / sheet)) - 0.5;
      vec3 roof = mix(roofs[use].rgb, vec3(0.95, 0.94, 0.91), 0.4) * 0.94 * (1.0 - 0.13 * seam + 0.07 * near * worn);
      // Fields of solar panels, in rows with a gap to walk through.
      vec2 field = vec2(15.0, 24.0);
      vec2 inField = (0.5 - abs(fract(vSpot / field) - 0.5)) * field;
      float row = mod(vSpot.y, 3.0);
      float panel = step(0.62, chance(floor(vSpot / field) + 7.0)) * step(2.2, min(inField.x, inField.y));
      panel *= mix(smoothstep(0.7, 0.7 + px.y, row), 0.77, smoothstep(0.3, 1.2, px.y));
      roof = mix(roof, mix(vec3(0.2, 0.27, 0.34), roofs[use].rgb, 0.3), 0.72 * panel);
      color.rgb = roof * tone;
      return;
    }
    if (kind == 3) {
      float slat = 0.5 + 0.5 * cos(vSpot.y * 21.0);
      float fine = 1.0 - smoothstep(0.1, 0.3, fwidth(vSpot.y));
      color.rgb = vec3(0.74, 0.755, 0.75) * (1.0 - 0.34 * slat * fine - 0.17 * (1.0 - fine)) * tone;
      return;
    }
    if (kind == 2) {
      color.rgb = mix(wall, vec3(0.96), 0.6) * tone;
      return;
    }

    float top = vBody.x, h = vSpot.y;
    bool street = h < floorM;
    vec2 size = vec2(vBody.y / max(1.0, floor(vBody.y / walls[use].w + 0.5)), floorM);
    vec2 open = size * (street ? vec2(0.9, 0.84) : holes[use].xy);
    float deep = street ? 0.9 : holes[use].z;
    vec2 id = floor(vSpot / size);
    vec2 q = vSpot - (id + 0.5) * size;
    vec2 px = max(fwidth(vSpot), vec2(1e-4));
    float far = smoothstep(0.22, 0.62, max(px.x / size.x, px.y / size.y));
    vec2 share = clamp((open * 0.5 - abs(q)) / px + 0.5, 0.0, 1.0);
    float win = mix(share.x * share.y, open.x * open.y / (size.x * size.y), far) * step(h, top);

    // The wall: panels, and a shadow under the edge of the roof.
    vec3 solid = wall * (1.0 + 0.05 * (chance(id + vBody.z * 40.0) - 0.5) * (1.0 - far));
    solid *= tone;

    // Into the opening, along the line of sight.
    vec3 T = vec3(-N.y, N.x, 0.0);
    vec3 look = normalize(vHere - eye);
    vec3 r = vec3(dot(look, T), look.z, max(0.05, -dot(look, N)));
    vec3 s = vec3(dot(sun, T), sun.z, dot(sun, N));
    vec2 side = (open * 0.5 - q * sign(r.xy)) / (abs(r.xy) + 1e-4);
    float t = min(deep / r.z, min(side.x, side.y));
    bool jamb = t < deep / r.z && far < 0.6;
    vec2 hit = q + r.xy * t;
    float sunlit = 0.0;
    if (s.z > 0.02) {
      vec2 from = open * 0.5 - abs(hit + s.xy / s.z * r.z * t);
      sunlit = smoothstep(-0.04, 0.04, min(from.x, from.y));
    }
    vec3 inner;
    if (jamb) {
      vec3 way = side.x < side.y ? -sign(r.x) * T : vec3(0.0, 0.0, -sign(r.y));
      inner = mix(wall, vec3(0.9), 0.2) * light(way, sunlit) * 0.88;
    } else {
      // Glass: a room behind it, now and then with the blinds down, and the sky above the roofs across the street.
      vec2 pane = vec2(floor((vSpot.x - q.x + hit.x) / 1.5), id.y);
      float a = mix(chance(pane + vBody.z * 90.0), 0.5, far);
      float b = mix(chance(vec2(floor(id.x / 2.0), id.y) + vBody.z * 70.0), 0.5, far);
      vec3 glass = panes[use].rgb * (0.88 + 0.16 * a + 0.12 * b);
      glass = mix(glass, vec3(0.86, 0.85, 0.81), street ? 0.0 : 0.36 * step(0.86, b) * step(hit.y, open.y * (a - 0.2)));
      if (street) glass = mix(glass, vec3(0.95, 0.85, 0.66), 0.3 + 0.2 * b);
      float across = vSpot.x / 13.0 + vBody.z * 17.0;
      float skyline = top * (0.16 + 0.34 * mix(chance(vec2(floor(across), 3.0)), 0.5, far));
      vec3 sky = mix(vec3(0.69, 0.77, 0.79), mix(vec3(0.78, 0.87, 0.92), vec3(0.93, 0.97, 0.99), h / top),
        smoothstep(-0.8, 0.8, h - skyline + 2.0 * (a - 0.5)));
      float mirror = panes[use].w * (0.86 + 0.28 * a);
      float facing = mirror + (1.0 - mirror) * pow(1.0 - r.z, 5.0);
      inner = mix(glass * (0.72 + 0.34 * sunlit), sky * mix(vec3(1.0), roofs[use].rgb * 1.3, 0.25), facing);
      // The frame between two panes.
      float bar = abs(fract(hit.x / 1.5 + open.x / 3.0) - 0.5) * 1.5;
      inner = mix(inner, wall * tone * 0.8, smoothstep(0.69 - px.x, 0.71, bar) * (1.0 - smoothstep(0.1, 0.4, px.x)));
    }
    color.rgb = mix(solid, inner, win);
    // Less daylight reaches the foot of a wall.
    color.rgb *= mix(0.84, 1.0, smoothstep(0.0, min(14.0, top * 0.5), h));
  }`;
