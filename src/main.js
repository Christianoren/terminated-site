import "./style.css";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { createMonitorScreen, createEyeScreen } from "./screen.js";
import { buildOffice, HERO_SCREEN, EYE_MONITOR } from "./office.js";
import { finalPass } from "./shaders.js";
import { createAmbience } from "./audio.js";
import { createAsciiTitle } from "./asciiTitle.js";
import { createTextGlitch } from "./textGlitch.js";

const lowPower = matchMedia("(max-width: 760px)").matches || navigator.hardwareConcurrency <= 4;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;

// One camera stop per beat: down the aisle; Morgan's session in the
// terminal's face (login -> desktop); up to the eye on top; back down to the
// session for the ending, filling the view.
const MX = HERO_SCREEN.x;
const SY = HERO_SCREEN.y;
const SZ = HERO_SCREEN.z;
const STOPS = [
  { pos: [0, 1.85, 15.5], look: [0, 1.3, -10] },
  { pos: [MX + 0.15, SY + 0.15, SZ + 1.9], look: [MX - 0.48, SY - 0.02, SZ] },
  { pos: [EYE_MONITOR.x - 0.05, EYE_MONITOR.y - 0.05, EYE_MONITOR.z + 1.5], look: [EYE_MONITOR.x + 0.38, EYE_MONITOR.y, EYE_MONITOR.z] },
  { pos: [MX, SY, SZ + (HERO_SCREEN.w / 0.98) * 0.74], look: [MX, SY, SZ] },
];
const LAST = STOPS.length - 1;
const posCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal");
const lookCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => new THREE.Vector3(...s.look)), false, "centripetal");

// --- renderer --------------------------------------------------------------
const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1 : 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020203);
scene.fog = new THREE.FogExp2(0x030305, 0.042);

const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 80);

await document.fonts.load('20px "Share Tech Mono"').catch(() => {});

const monitor = createMonitorScreen();
const eye = createEyeScreen();
const office = buildOffice(scene, {
  heroTexture: monitor.texture,
  heroAspect: monitor.aspect,
  eyeTexture: eye.texture,
  eyeAspect: eye.aspect,
  lowPower,
});

// --- post ------------------------------------------------------------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.55, 0.3);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const fx = new ShaderPass({ ...finalPass, uniforms: THREE.UniformsUtils.clone(finalPass.uniforms) });
fx.uniforms.uRes.value = new THREE.Vector2();
composer.addPass(fx);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;
  camera.aspect = aspect;
  // portrait: widen vertical FOV so the monitor still fits side to side
  const halfV = THREE.MathUtils.degToRad(22.5);
  camera.fov = aspect < 1.3 ? Math.min(80, THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(halfV) * 1.3) / aspect))) : 45;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  const pr = renderer.getPixelRatio();
  bloom.resolution.set((w * pr) / (lowPower ? 3 : 2), (h * pr) / (lowPower ? 3 : 2));
  fx.uniforms.uRes.value.set(w * pr, h * pr);
  office.setPixelScale(h * pr, camera.fov);
}
window.addEventListener("resize", resize);
resize();

// --- input -----------------------------------------------------------------
const pointer = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5, px: innerWidth / 2, py: innerHeight / 2 };
window.addEventListener("pointermove", (e) => {
  pointer.x = e.clientX / innerWidth;
  pointer.y = e.clientY / innerHeight;
  pointer.px = e.clientX;
  pointer.py = e.clientY;
});

let progress = 0;
let progressSmooth = 0;
function readScroll() {
  progress = window.scrollY / window.innerHeight;
}
window.addEventListener("scroll", readScroll, { passive: true });
readScroll();
progressSmooth = Math.min(progress, LAST);

// story beats fade in when centred
const beats = document.querySelectorAll(".beat");
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.target.classList.toggle("in", e.isIntersecting)),
  { threshold: 0.45 },
);
beats.forEach((b) => io.observe(b));

// --- audio + HUD -----------------------------------------------------------
const ambience = createAmbience();
const soundBtn = document.getElementById("sound-toggle");
soundBtn.addEventListener("click", async () => {
  const on = await ambience.toggle();
  soundBtn.setAttribute("aria-pressed", String(on));
  soundBtn.textContent = on ? "[ SOUND: ON ]" : "[ SOUND: OFF ]";
});

// the trailer has its own audio: switch the ambience off when it starts playing
window.onYouTubeIframeAPIReady = () => {
  new window.YT.Player("trailer-player", {
    events: {
      onStateChange: (e) => {
        if (e.data === window.YT.PlayerState.PLAYING && soundBtn.getAttribute("aria-pressed") === "true") soundBtn.click();
      },
    },
  });
};
const ytApi = document.createElement("script");
ytApi.src = "https://www.youtube.com/iframe_api";
document.head.appendChild(ytApi);

// CORVALE // FLOOR 7: a fast rewind to the start, whatever the distance
document.getElementById("to-top").addEventListener("click", (e) => {
  e.preventDefault();
  const from = window.scrollY;
  if (reducedMotion || from === 0) return window.scrollTo(0, 0);
  const start = performance.now();
  const dur = 700;
  (function step(now) {
    const k = Math.min(1, (now - start) / dur);
    window.scrollTo(0, from * (1 - (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  })(start);
});

const railFill = document.getElementById("rail-fill");
const ghost = document.getElementById("ghost-cursor");

let glitch = 0;
function kick(amount) {
  glitch = Math.max(glitch, reducedMotion ? amount * 0.3 : amount);
}

const asciiTitle = createAsciiTitle(document.getElementById("ascii-title"));

const ctaTitle = document.querySelector(".cta-title");
const ctaGlitch = ctaTitle ? createTextGlitch(ctaTitle) : null;
document.querySelectorAll(".btn").forEach((b) =>
  b.addEventListener("pointerenter", () => {
    kick(0.9);
    ctaGlitch?.trigger();
    asciiTitle.burst();
    ambience.tear();
  }),
);

// --- loop ------------------------------------------------------------------
const clock = new THREE.Clock();
let stage = -1;
let stageStart = 0;
let nextAmbientGlitch = 5;
let nextStrike = 6 + Math.random() * 6;
let strikeAt = -10;
let screenAccum = 0;
const ghostOffset = { x: 0, y: 0 };

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();

function lightningEnvelope(e) {
  if (e < 0 || e > 1.2) return 0;
  if (e < 0.07) return 1;
  if (e < 0.16) return 0.15;
  if (e < 0.24) return 0.8;
  return Math.max(0, 1 - (e - 0.24) / 0.9) * 0.45;
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;
  const nowMs = time * 1000;

  const target = Math.min(progress, LAST);
  progressSmooth += (target - progressSmooth) * (1 - Math.exp(-dt * 3.2));
  pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 4));
  pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 4));

  // stage = whichever beat the camera is closest to
  const s = Math.min(LAST, Math.round(progressSmooth));
  if (s !== stage) {
    if (stage !== -1) {
      kick(s === LAST ? 1 : 0.6);
      s === LAST ? ambience.tear() : ambience.glitch();
      if (s === 1) setTimeout(() => ambience.ping(), 2600);
    }
    stage = s;
    stageStart = nowMs;
  }

  // camera along the path, with a little handheld sway and mouse parallax
  const u = progressSmooth / LAST;
  posCurve.getPoint(u, camPos);
  lookCurve.getPoint(u, camLook);
  const near = THREE.MathUtils.smoothstep(progressSmooth, 0.6, 1.2);
  // portrait: text sits under the monitor, so drop the sideways framing
  if (camera.aspect < 1) {
    const eyeBeat = Math.max(0, 1 - Math.abs(progressSmooth - 2));
    camLook.x = THREE.MathUtils.lerp(camLook.x, THREE.MathUtils.lerp(MX, EYE_MONITOR.x - 0.05, eyeBeat), near);
  }
  // hold dead still for the final close-up so the banner sits square on screen
  const settle = 1 - THREE.MathUtils.smoothstep(progressSmooth, LAST - 0.6, LAST);
  const sway = reducedMotion ? 0 : settle;
  const par = (0.6 - near * 0.45) * settle;
  camPos.x += ((pointer.sx - 0.5) * par + Math.sin(time * 0.4) * 0.02 * sway);
  camPos.y += (-(pointer.sy - 0.5) * par * 0.4 + Math.sin(time * 0.63) * 0.015 * sway);
  if (progressSmooth < 1) camPos.z -= Math.sin(time * 0.15) * 0.25 * (1 - progressSmooth) * sway;
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  // bloom eases off up close so the screen stays legible
  bloom.strength = THREE.MathUtils.lerp(0.7, 0.38, near);

  // lightning
  if (time > nextStrike) {
    strikeAt = time;
    nextStrike = time + 9 + Math.random() * 16;
    ambience.thunder();
  }
  const flash = lightningEnvelope(time - strikeAt);
  office.setFlash(flash);
  office.update(time, dt);

  // ambient glitch, stronger the deeper into the week
  if (!reducedMotion && time > nextAmbientGlitch) {
    kick(0.15 + 0.2 * stage);
    nextAmbientGlitch = time + Math.max(2.5, 10 - stage * 2.5) + Math.random() * 6;
  }
  glitch = Math.max(0, glitch - dt * 2.6);

  // monitor at ~30fps
  screenAccum += dt;
  if (screenAccum > 1 / 30) {
    screenAccum = 0;
    monitor.draw(stage, nowMs - stageStart, nowMs, { x: pointer.sx, y: pointer.sy });
    eye.draw(nowMs, { x: pointer.sx, y: pointer.sy });
  }

  // Friday: the visitor's own cursor lets go
  if (finePointer) {
    const hijack = Math.max(0, 1 - Math.abs(progressSmooth - 2) / 0.55);
    document.body.classList.toggle("hijacked", hijack > 0.02);
    if (hijack > 0.02) {
      const tx = Math.sin(time * 0.8) * 160 + Math.sin(time * 2.3) * 30;
      const ty = Math.cos(time * 0.55) * 110 + 60;
      ghostOffset.x += (tx * hijack - ghostOffset.x) * 0.06;
      ghostOffset.y += (ty * hijack - ghostOffset.y) * 0.06;
      ghost.style.transform = `translate(${pointer.px + ghostOffset.x}px, ${pointer.py + ghostOffset.y}px)`;
    } else {
      ghostOffset.x = ghostOffset.y = 0;
    }
  }

  // past the last beat, the CTA takes over; fade the scene down behind it
  const fade = THREE.MathUtils.clamp((progress - LAST - 0.15) / 0.7, 0, 0.85);
  fx.uniforms.uTime.value = time;
  fx.uniforms.uGlitch.value = glitch + flash * 0.05;
  fx.uniforms.uFade.value = fade;
  railFill.style.height = `${Math.min(1, progress / (LAST + 1)) * 100}%`;

  if (progress < LAST + 1.4) composer.render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has("debug")) {
  const out = document.createElement("pre");
  out.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99;margin:0;font:11px monospace;color:#0f0;background:#000c;padding:6px;pointer-events:none;white-space:pre-wrap;max-width:94vw";
  document.body.append(out);
  const errors = [];
  addEventListener("error", (e) => errors.push(e.message));
  addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
  canvas.addEventListener("webglcontextlost", () => errors.push("webgl context lost"));
  let frames = 0;
  let last = performance.now();
  (function count() {
    frames++;
    requestAnimationFrame(count);
  })();
  setInterval(() => {
    const now = performance.now();
    const fps = Math.round((frames * 1000) / (now - last));
    frames = 0;
    last = now;
    out.textContent = [
      `fps ${fps}  lowPower ${lowPower}  dpr ${devicePixelRatio}`,
      `scrollY ${Math.round(scrollY)}  innerH ${innerHeight}  docH ${document.documentElement.scrollHeight}`,
      `progress ${progress.toFixed(2)}  smooth ${progressSmooth.toFixed(2)}  stage ${stage}`,
      navigator.userAgent,
      ...errors.slice(-4),
    ].join("\n");
  }, 500);
}

// boot overlay out once the first frames are in
const bar = document.querySelector(".boot-bar i");
bar.style.width = "100%";
setTimeout(() => {
  document.getElementById("boot").classList.add("done");
  kick(1);
}, 700);
