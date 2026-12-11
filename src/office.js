import * as THREE from "three";
import { createCoworkerScreen, createSignTexture } from "./screen.js";
import { windowVertex, windowFragment } from "./shaders.js";
import { buildRacks } from "./racks.js";

// Corvale, floor 7, after hours. An aisle of server racks running toward the
// AI's terminal in front of a rain-streaked window. Everything is
// primitive boxes — fog, light and the post pass do the atmosphere.

// The AI's terminal: Morgan's session in the box's face, the eye on top.
export const TERMINAL = { boxW: 1.3, boxH: 1.45, boxD: 0.8, boxZ: -10.6 };
const FACE_Z = TERMINAL.boxZ + TERMINAL.boxD / 2 + 0.006;
export const HERO_SCREEN = { x: 0, y: 0.92, z: FACE_Z, w: 1.1 };
export const EYE_MONITOR = { x: 0, y: 1.78, z: TERMINAL.boxZ + 0.05 };

const rand = mulberry32(7);

export function buildOffice(scene, { heroTexture, heroAspect, eyeTexture, eyeAspect, lowPower }) {
  const mat = {
    floor: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.32, metalness: 0.4 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 1 }),
    wall: new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.95 }),
    desk: new THREE.MeshStandardMaterial({ color: 0x2e2f35, roughness: 0.6, metalness: 0.1 }),
    partition: new THREE.MeshStandardMaterial({ color: 0x2a2b31, roughness: 0.95 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.45, metalness: 0.2 }),
    offScreen: new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.15, metalness: 0.6 }),
    chair: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 }),
  };

  const box = (w, h, d, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    return mesh;
  };

  // --- room ----------------------------------------------------------------
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), mat.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 2;
  scene.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), mat.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 3.3, 2);
  scene.add(ceiling);

  // back wall with a long window cut into it
  const backZ = -13.5;
  const wallBelow = box(18, 0.45, 0.2, mat.wall);
  wallBelow.position.set(0, 0.225, backZ);
  const wallAbove = box(18, 0.35, 0.2, mat.wall);
  wallAbove.position.set(0, 3.125, backZ);
  scene.add(wallBelow, wallAbove);
  for (let i = -4; i <= 4; i++) {
    const mullion = box(0.08, 2.5, 0.12, mat.plastic);
    mullion.position.set(i * 2, 1.7, backZ + 0.05);
    scene.add(mullion);
  }

  const windowMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: windowVertex,
    fragmentShader: windowFragment,
    fog: false,
  });
  const windowMesh = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.5), windowMat);
  windowMesh.position.set(0, 1.7, backZ - 0.02);
  scene.add(windowMesh);

  // EXIT sign, far left
  const exit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.19),
    new THREE.MeshBasicMaterial({ map: createSignTexture("EXIT", "#ff2a2a"), toneMapped: false }),
  );
  exit.position.set(-6.2, 2.85, backZ + 0.12);
  scene.add(exit);
  const exitLight = new THREE.PointLight(0xff2020, 1.2, 4, 2);
  exitLight.position.set(-6.2, 2.7, backZ + 0.5);
  scene.add(exitLight);

  // the AI floor: racks down both sides, Morgan's console at the end
  const racks = buildRacks(scene, { lowPower, rand, mat });

  // The terminal at the end of the aisle: a black box with Morgan's session
  // (as the AI sees it) set into its face and the assistant's eye on top. No chair, no keyboard — nobody sits here.
  const term = new THREE.Group();
  const base = box(TERMINAL.boxW, TERMINAL.boxH, TERMINAL.boxD, mat.plastic);
  base.position.set(0, TERMINAL.boxH / 2, TERMINAL.boxZ);
  const plinth = box(TERMINAL.boxW + 0.08, 0.06, TERMINAL.boxD + 0.08, mat.offScreen);
  plinth.position.set(0, 0.03, TERMINAL.boxZ);
  term.add(base, plinth);

  // Morgan's session, set into the box's face
  const sh = HERO_SCREEN.w / heroAspect;
  const frame = box(HERO_SCREEN.w + 0.06, sh + 0.06, 0.02, mat.offScreen);
  frame.position.set(HERO_SCREEN.x, HERO_SCREEN.y, HERO_SCREEN.z - 0.012);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(HERO_SCREEN.w, sh),
    new THREE.MeshBasicMaterial({ map: heroTexture, toneMapped: false }),
  );
  screen.position.set(HERO_SCREEN.x, HERO_SCREEN.y, HERO_SCREEN.z);
  term.add(frame, screen);

  // the eye on top, looking down the aisle
  const eyeW = 0.7;
  const eyeH = eyeW / eyeAspect;
  const neck = box(0.14, EYE_MONITOR.y - eyeH / 2 - TERMINAL.boxH + 0.02, 0.1, mat.plastic);
  neck.position.set(EYE_MONITOR.x, (EYE_MONITOR.y - eyeH / 2 + TERMINAL.boxH) / 2, EYE_MONITOR.z - 0.08);
  const eyeBezel = box(eyeW + 0.05, eyeH + 0.05, 0.05, mat.plastic);
  eyeBezel.position.set(EYE_MONITOR.x, EYE_MONITOR.y, EYE_MONITOR.z - 0.03);
  const eyeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(eyeW, eyeH),
    new THREE.MeshBasicMaterial({ map: eyeTexture, toneMapped: false }),
  );
  eyeScreen.position.set(EYE_MONITOR.x, EYE_MONITOR.y, EYE_MONITOR.z);
  term.add(neck, eyeBezel, eyeScreen);

  // a thin accent seam where the screen meets the box
  const seam = new THREE.Mesh(
    new THREE.PlaneGeometry(TERMINAL.boxW - 0.1, 0.012),
    new THREE.MeshBasicMaterial({ color: 0xb47fe3, toneMapped: false }),
  );
  seam.position.set(0, TERMINAL.boxH - 0.05, HERO_SCREEN.z + 0.001);
  term.add(seam);
  scene.add(term);

  const eyeLight = new THREE.PointLight(0xb47fe3, 1.4, 2.6, 1.8);
  eyeLight.position.set(EYE_MONITOR.x, EYE_MONITOR.y, EYE_MONITOR.z + 0.5);
  scene.add(eyeLight);

  // Dana, Priya, Alvarez: status panels bolted to rack fronts. Still online.
  const statusPanels = [
    ["portrait_dana.png", -1, -4.6],
    ["portrait_priya.png", 1, -2.2],
    ["portrait_alvarez.png", -1, 3.4],
  ].map(([portrait, side, nearZ]) => {
    const at = racks.rackFront(side, nearZ);
    const g = new THREE.Group();
    g.position.set(at.x - side * 0.03, 1.5, at.z);
    g.rotation.y = at.rotY;
    const frame = box(0.4, 0.27, 0.04, mat.plastic);
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.225),
      new THREE.MeshBasicMaterial({ map: createCoworkerScreen(portrait), toneMapped: false }),
    );
    panel.position.z = 0.021;
    g.add(frame, panel);
    scene.add(g);
    const l = new THREE.PointLight(0x9fc7b0, 0.5, 1.6, 2);
    l.position.set(at.x - side * 0.35, 1.5, at.z);
    scene.add(l);
    return l;
  });

  // --- lights --------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0x27304a, 0x0a0a0e, 0.9);
  scene.add(hemi);

  // ceiling panels: one steady, one dying, rest dead
  const panels = [];
  const panelDefs = [
    { z: 12.5, state: "dead" },
    { z: 8, state: "on" },
    { z: 2, state: "dead" },
    { z: -4, state: "dying" },
  ];
  for (const def of panelDefs) {
    const pm = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.6), pm);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(0, 3.28, def.z);
    scene.add(panel);
    let light = null;
    if (def.state !== "dead") {
      light = new THREE.PointLight(0xc8d8ff, 0, 9, 1.6);
      light.position.set(0, 3.0, def.z);
      scene.add(light);
    }
    panels.push({ ...def, mat: pm, light, level: def.state === "on" ? 1 : 0 });
  }

  const heroLight = new THREE.PointLight(0xb9a6e6, 2.2, 4.5, 1.6);
  heroLight.position.set(0, 1.0, -9.5);
  scene.add(heroLight);


  // --- dust ---------------------------------------------------------------
  const dustCount = lowPower ? 600 : 1600;
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 9;
    dustPos[i * 3 + 1] = rand() * 3.2;
    dustPos[i * 3 + 2] = -12 + rand() * 30;
    dustSeed[i] = rand();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("seed", new THREE.BufferAttribute(dustSeed, 1));
  const dustMat = new THREE.PointsMaterial({
    color: 0xd9d2ff,
    size: 0.011,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // --- per-frame -----------------------------------------------------------
  let flash = 0;
  let nextFlicker = 0;

  function update(time, dt) {
    windowMat.uniforms.uTime.value = time;
    windowMat.uniforms.uFlash.value = flash;
    hemi.intensity = 0.9 + flash * 4;

    for (const p of panels) {
      if (p.state === "dying") {
        if (time > nextFlicker) {
          // stutter: mostly off, sometimes a burst of strikes
          p.level = rand() < 0.35 ? 1 : rand() < 0.5 ? 0.25 : 0;
          nextFlicker = time + (p.level > 0 ? 0.04 + rand() * 0.12 : 0.2 + rand() * 1.8);
        }
      }
      const v = p.level;
      p.mat.color.setScalar(v * 0.45);
      if (p.light) p.light.intensity = v * (p.state === "on" ? 4 : 3.2);
    }

    heroLight.intensity = 2.2 + Math.sin(time * 9.1) * 0.08 + (rand() < 0.01 ? -1.2 : 0);
    eyeLight.intensity = 1.2 + 0.35 * Math.sin(time * (Math.PI / 1.1));
    statusPanels.forEach((l, i) => (l.intensity = 0.45 + 0.1 * Math.sin(time * 1.3 + i * 2)));
    racks.update(time);

    // dust drift
    const pos = dustGeo.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      const s = dustSeed[i];
      pos[i * 3 + 1] -= dt * (0.015 + s * 0.03);
      pos[i * 3] += Math.sin(time * 0.3 + s * 40) * dt * 0.02;
      if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 3.2;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }

  function setFlash(v) {
    flash = v;
  }

  return { update, setFlash, setPixelScale: racks.setPixelScale };
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
