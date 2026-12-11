import * as THREE from "three";

// Corvale's AI floor: rows of server racks down both sides of a cold aisle.
// Cabinets and front panels are instanced; status LEDs are one Points cloud
// whose blinking runs entirely in the shader.

const RACK_W = 0.6; // along the aisle (z)
const RACK_H = 2.1;
const RACK_D = 1.0; // away from the aisle (x)
const AISLE_HALF = 1.25; // front faces sit at x = ±AISLE_HALF
const Z_START = 18;
const Z_END = -12.2;

const LED_COLORS = [
  [0x5fd38a, 0.62], // healthy
  [0xb47fe3, 0.2], // assistant traffic
  [0xe3a34a, 0.12], // busy
  [0xdfe8ff, 0.06], // link
];

function pickColor(r) {
  let acc = 0;
  for (const [c, w] of LED_COLORS) {
    acc += w;
    if (r < acc) return new THREE.Color(c);
  }
  return new THREE.Color(LED_COLORS[0][0]);
}

// Front of a 42U cabinet: mixed 1U–4U servers, blanking plates, vents.
function rackFaceTexture(rand) {
  const w = 256;
  const h = 896;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0a0a0c";
  ctx.fillRect(0, 0, w, h);
  // rails
  ctx.fillStyle = "#16171a";
  ctx.fillRect(8, 0, 14, h);
  ctx.fillRect(w - 22, 0, 14, h);
  const u = (h - 40) / 42;
  let y = 20;
  const slots = [];
  while (y < h - 20 - u) {
    const size = Math.min(Math.floor((h - 20 - y) / u), [1, 1, 2, 2, 2, 4][Math.floor(rand() * 6)]);
    const sh = size * u - 2;
    const blank = rand() < 0.18;
    ctx.fillStyle = blank ? "#0e0f11" : "#17181c";
    ctx.fillRect(24, y, w - 48, sh);
    if (!blank) {
      // vent mesh
      ctx.fillStyle = "#0c0d0f";
      for (let vx = 70; vx < w - 40; vx += 6) ctx.fillRect(vx, y + 3, 3, sh - 6);
      // drive bays on the bigger units
      if (size >= 2) {
        ctx.fillStyle = "#202126";
        for (let b = 0; b < 4; b++) ctx.fillRect(34 + b * 9, y + 4, 7, sh - 8);
      }
      // handles
      ctx.fillStyle = "#2a2b30";
      ctx.fillRect(26, y + sh / 2 - 6, 4, 12);
      ctx.fillRect(w - 30, y + sh / 2 - 6, 4, 12);
      slots.push({ y: (y + sh / 2) / h, size });
    }
    y += size * u;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, slots };
}

function floorTexture() {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#121316";
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = "#050506";
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

const ledVertex = /* glsl */ `
  attribute vec3 color;
  attribute float seed;
  attribute float rate;
  uniform float uTime;
  uniform float uScale;
  varying vec3 vColor;
  varying float vOn;
  varying float vFade;
  void main() {
    vColor = color;
    // most blink at their own rate; some burst like traffic
    float t = uTime * rate + seed * 17.0;
    float duty = mix(0.55, 0.92, fract(seed * 7.3));
    float on = step(fract(t), duty);
    float burst = step(0.82, fract(seed * 3.1)) * step(0.5, fract(uTime * rate * 6.0 + seed));
    vOn = max(on * 0.85, burst) * (0.75 + 0.25 * fract(seed * 11.0));
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFade = exp(-0.06 * -mv.z);
    gl_PointSize = min(uScale * 0.014 / -mv.z, uScale * 0.006);
    gl_Position = projectionMatrix * mv;
  }
`;

const ledFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vOn;
  varying float vFade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.1, d);
    gl_FragColor = vec4(vColor * vOn * 2.6 * vFade, a * vOn);
  }
`;

export function buildRacks(scene, { lowPower, rand, mat }) {
  // --- floor -----------------------------------------------------------------
  const ft = floorTexture();
  ft.repeat.set(40 / 0.6, 60 / 0.6);
  mat.floor.map = ft;
  mat.floor.color.set(0xffffff);
  mat.floor.roughness = 0.38;
  mat.floor.needsUpdate = true;

  // --- rack positions ---------------------------------------------------------
  // Front row on each side faces the aisle; a back row adds depth through the
  // cross-aisle gaps. Every 9 racks there's a gap.
  const racks = [];
  for (const side of [-1, 1]) {
    for (const row of lowPower ? [0] : [0, 1]) {
      let i = 0;
      for (let z = Z_START; z > Z_END; z -= RACK_W) {
        i++;
        if (i % 10 === 0) {
          z -= 0.5;
          continue;
        }
        const x = side * (AISLE_HALF + RACK_D / 2 + row * 2.4);
        racks.push({ x, z, side, row });
      }
    }
  }

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.55, metalness: 0.5 });
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(RACK_D, RACK_H, RACK_W - 0.02), bodyMat, racks.length);

  const faces = [rackFaceTexture(rand), rackFaceTexture(rand), rackFaceTexture(rand)];
  const faceGeo = new THREE.PlaneGeometry(RACK_W - 0.04, RACK_H - 0.04);
  const faceMeshes = faces.map(
    (f) =>
      new THREE.InstancedMesh(
        faceGeo,
        new THREE.MeshStandardMaterial({
          map: f.tex,
          roughness: 0.6,
          metalness: 0.4,
          emissive: 0xffffff,
          emissiveMap: f.tex,
          emissiveIntensity: 0.35,
        }),
        racks.length,
      ),
  );
  const faceCounts = [0, 0, 0];

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  const ledPos = [];
  const ledCol = [];
  const ledSeed = [];
  const ledRate = [];

  racks.forEach((r, i) => {
    m.makeTranslation(r.x, RACK_H / 2, r.z);
    body.setMatrixAt(i, m);

    // front faces the aisle (the back row faces it too, through the gaps)
    const faceX = r.x - r.side * (RACK_D / 2 + 0.005);
    q.setFromAxisAngle(up, -r.side * (Math.PI / 2));
    const v = Math.floor(rand() * faces.length);
    m.compose(new THREE.Vector3(faceX, RACK_H / 2, r.z), q, one);
    faceMeshes[v].setMatrixAt(faceCounts[v]++, m);

    // LEDs on each populated slot, left edge of the unit
    if (r.row === 0 || rand() < 0.5) {
      for (const slot of faces[v].slots) {
        const n = 1 + Math.floor(rand() * (slot.size > 1 ? 3 : 2));
        for (let k = 0; k < n; k++) {
          const y = 0.02 + (1 - slot.y) * (RACK_H - 0.04) + (k - (n - 1) / 2) * 0.012;
          // local horizontal offset across the face; flip with side so it reads left-to-right
          const across = (-0.2 + k * 0.025 + (rand() < 0.3 ? 0.33 : 0)) * -r.side;
          ledPos.push(faceX - r.side * 0.006, y, r.z + across);
          const col = pickColor(rand());
          ledCol.push(col.r, col.g, col.b);
          ledSeed.push(rand());
          ledRate.push(0.4 + rand() * 3.5);
        }
      }
    }
  });
  faceMeshes.forEach((fm, i) => (fm.count = faceCounts[i]));
  scene.add(body, ...faceMeshes);

  const ledGeo = new THREE.BufferGeometry();
  ledGeo.setAttribute("position", new THREE.Float32BufferAttribute(ledPos, 3));
  ledGeo.setAttribute("color", new THREE.Float32BufferAttribute(ledCol, 3));
  ledGeo.setAttribute("seed", new THREE.Float32BufferAttribute(ledSeed, 1));
  ledGeo.setAttribute("rate", new THREE.Float32BufferAttribute(ledRate, 1));
  const ledMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 1000 } },
    vertexShader: ledVertex,
    fragmentShader: ledFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const leds = new THREE.Points(ledGeo, ledMat);
  scene.add(leds);

  // --- cable trays overhead ---------------------------------------------------
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.7, metalness: 0.6 });
  const trayLen = Z_START - Z_END + 2;
  for (const side of [-1, 1]) {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, trayLen), trayMat);
    tray.position.set(side * (AISLE_HALF + 0.45), 2.55, (Z_START + Z_END) / 2);
    scene.add(tray);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, trayLen), trayMat);
    lip.position.set(side * (AISLE_HALF + 0.22), 2.6, (Z_START + Z_END) / 2);
    scene.add(lip);
  }
  // cables dropping into a few racks
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.9 });
  for (let i = 0; i < 18; i++) {
    const r = racks[Math.floor(rand() * racks.length)];
    if (r.row !== 0) continue;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.55 - RACK_H, 5), cableMat);
    cable.position.set(r.x - r.side * 0.3, (2.55 + RACK_H) / 2, r.z + (rand() - 0.5) * 0.4);
    scene.add(cable);
  }

  // faint LED spill on the floor of the aisle
  const spill = [];
  for (let z = 14; z > -12 && !lowPower; z -= 6.5) {
    for (const side of [-1, 1]) {
      const l = new THREE.PointLight(side < 0 ? 0x4fa877 : 0x8a62b3, 0.9, 3.2, 2);
      l.position.set(side * (AISLE_HALF - 0.15), 1.1, z + side * 1.5);
      scene.add(l);
      spill.push(l);
    }
  }

  // a front-row rack near the end of the aisle, for mounting things on
  function rackFront(side, nearZ) {
    let best = null;
    for (const r of racks) {
      if (r.row !== 0 || r.side !== side) continue;
      if (!best || Math.abs(r.z - nearZ) < Math.abs(best.z - nearZ)) best = r;
    }
    return { x: side * (AISLE_HALF + 0.01), z: best.z, rotY: -side * (Math.PI / 2) };
  }

  function update(time) {
    ledMat.uniforms.uTime.value = time;
    spill.forEach((l, i) => (l.intensity = 0.8 + 0.2 * Math.sin(time * (1.7 + i * 0.3) + i)));
  }

  function setPixelScale(heightPx, fovDeg) {
    // point size in px for a world size of uScale * 0.022 / depth
    ledMat.uniforms.uScale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)) * 1.0;
  }

  return { update, rackFront, setPixelScale };
}
