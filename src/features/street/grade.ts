/** The last step of every picture, like developing a photo: a warmer white, more contrast and slightly dark corners. */
export const GRADE = {
  name: "Grade",
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb * vec3(1.025, 1.0, 0.965);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.62);
      c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.16);
      vec2 out2 = vUv - 0.5;
      c *= 1.0 - dot(out2, out2) * 0.22;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};
