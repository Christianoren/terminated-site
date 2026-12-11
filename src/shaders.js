// Window: night city out of focus behind rain. Lightning comes in via uFlash.
export const windowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const windowFragment = /* glsl */ `
  uniform float uTime;
  uniform float uFlash;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  void main() {
    vec2 uv = vUv;
    vec3 col = mix(vec3(0.006, 0.007, 0.012), vec3(0.02, 0.022, 0.04), uv.y);

    // out-of-focus city lights, three depth layers
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      float s = 7.0 + fi * 5.0;
      vec2 g = uv * vec2(s * 7.2, s);
      g.x += fi * 3.7;
      vec2 id = floor(g);
      vec2 f = fract(g) - 0.5;
      float h = hash(id + fi * 17.0);
      if (h > 0.62 && (id.y + 0.5) / s < 0.62 - fi * 0.08) {
        vec2 o = vec2(hash(id + 3.1), hash(id + 5.7)) - 0.5;
        float d = length(f - o * 0.25);
        float r = 0.16 + 0.1 * hash(id + 9.0);
        float b = smoothstep(r, r - 0.1, d) * (0.6 + 0.4 * smoothstep(0.0, r, d));
        float twinkle = 0.7 + 0.3 * sin(uTime * (0.4 + h) + h * 60.0);
        vec3 tint = mix(vec3(1.0, 0.62, 0.3), vec3(0.55, 0.65, 1.0), step(0.83, h));
        tint = mix(tint, vec3(0.9, 0.3, 0.35), step(0.97, h));
        col += tint * b * twinkle * (0.075 - fi * 0.02);
      }
    }

    // rain streaks running down the glass
    float x = uv.x * 260.0;
    float id = floor(x);
    float rh = hash(vec2(id, 1.0));
    float fx = abs(fract(x) - 0.5);
    float y = fract(uv.y * (0.6 + rh) + uTime * (0.25 + rh * 0.5) + rh * 10.0);
    float streak = (1.0 - smoothstep(0.0, 0.12, fx)) * smoothstep(0.75, 1.0, y) * step(0.55, rh);
    col += vec3(0.35, 0.4, 0.5) * streak * 0.1;

    // static droplets catching light
    vec2 dg = uv * vec2(180.0, 25.0);
    vec2 did = floor(dg);
    float dh = hash(did);
    float drop = step(0.93, dh) * smoothstep(0.25, 0.0, length(fract(dg) - 0.5));
    col += vec3(0.25, 0.28, 0.35) * drop * 0.2;

    col += uFlash * vec3(0.55, 0.6, 0.8) * (0.35 + 0.65 * uv.y);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// Final pass, after tone mapping: chromatic aberration, row-tear glitch
// (same idea as the game's PlayScreenTear), scanlines, vignette, grain.
export const finalPass = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uGlitch: { value: 0 },
    uAberr: { value: 0.0025 },
    uRes: { value: null },
    uFade: { value: 0 },
  },
  vertexShader: windowVertex,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGlitch;
    uniform float uAberr;
    uniform vec2 uRes;
    uniform float uFade;
    varying vec2 vUv;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

    void main() {
      vec2 uv = vUv;

      float frame = floor(uTime * 24.0);
      float band = floor(uv.y * 28.0);
      float h = hash(vec2(band, frame));
      float tear = step(1.0 - uGlitch * 0.55, h) * (hash(vec2(frame, band + 7.0)) - 0.5);
      uv.x += tear * 0.12 * uGlitch;

      vec2 dir = uv - 0.5;
      float ca = uAberr + uGlitch * 0.018;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + dir * ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - dir * ca).b;

      col *= 0.95 + 0.05 * sin(vUv.y * uRes.y * 1.4);

      float v = smoothstep(1.0, 0.25, length(dir * vec2(1.15, 1.0)));
      col *= mix(0.18, 1.0, v);

      col += (hash(vUv * uRes + fract(uTime * 7.3) * 100.0) - 0.5) * 0.065;

      col *= 1.0 - uFade;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
