import * as THREE from "three";
import { buildBanner, SCRAMBLE_GLYPHS } from "./font.js";

// Morgan's main monitor: real captures from the game. Login, then it signs
// itself in to the desktop; the last beat is the in-game ASCII banner.

const W = 1280;
const H = 720;
const IMG = import.meta.env.BASE_URL + "screens/";

const INK = "#eae7de";
const AI = "#b47fe3";
const FONT = '"Share Tech Mono", ui-monospace, Menlo, monospace';

const SHOTS = ["login.jpg", "desktop.jpg"];
const SIGN_IN_MS = 2600;

function loadImage(src) {
  const img = new Image();
  img.decoding = "async";
  img.src = IMG + src;
  return img;
}

export function createMonitorScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const images = SHOTS.map(loadImage);
  const banner = buildBanner("TERMINATED");

  // The monitor belongs to Corvale's AI floor, not to Morgan: Morgan's
  // workstation is just a window on it, a remote session being watched.
  const TITLE_H = 34;
  const MARGIN = 26;
  const VIEW_H = H - 2 * MARGIN - TITLE_H;
  const VIEW = { x: (W - (VIEW_H * 16) / 9) / 2, y: MARGIN + TITLE_H, w: (VIEW_H * 16) / 9, h: VIEW_H };

  function drawHost(now) {
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(0, 0, W, H);
    const wx = VIEW.x - 1;
    const wy = MARGIN;
    const ww = VIEW.w + 2;
    ctx.fillStyle = "#17181c";
    ctx.fillRect(wx, wy, ww, TITLE_H + VIEW.h + 1);
    ctx.strokeStyle = "#2a2c31";
    ctx.lineWidth = 2;
    ctx.strokeRect(wx, wy, ww, TITLE_H + VIEW.h + 1);
    // title bar: window dots, session name, live indicator
    ["#3a3b40", "#3a3b40", "#3a3b40"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(wx + 20 + i * 18, wy + TITLE_H / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.font = `16px ${FONT}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = "#8a877c";
    ctx.fillText("WS-0417  \u00b7  Morgan Reyes", W / 2, wy + TITLE_H / 2 + 1);
    ctx.textAlign = "right";
    ctx.fillStyle = AI;
    ctx.fillText("LIVE", wx + ww - 16, wy + TITLE_H / 2 + 1);
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(now / 420);
    ctx.beginPath();
    ctx.arc(wx + ww - 64, wy + TITLE_H / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // everything below draws in a full W x H "guest" space, scaled into VIEW
  function drawShot(i) {
    const img = images[i];
    ctx.fillStyle = "#151517";
    ctx.fillRect(0, 0, W, H);
    if (!img || !img.complete || !img.naturalWidth) return;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    // dimmed so the white UI doesn't bloom out in the dark room
    ctx.filter = "brightness(0.68)";
    ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.filter = "none";
  }

  function drawBanner(t) {
    ctx.fillStyle = "#050506";
    ctx.fillRect(0, 0, W, H);
    const cell = 17.5;
    const ox = (W - banner.colCount * cell) / 2 + cell / 2;
    const oy = H / 2 - 2 * 30 + 8;
    ctx.font = `24px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // resolve left to right out of purple scramble, then hold with the odd glitch
    const resolveAt = (c) => 250 + (c / banner.colCount) * 1300;
    for (let r = 0; r < banner.rowCount; r++) {
      const row = banner.rows[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] !== "#") continue;
        const scrambling = t < resolveAt(c) || Math.random() < 0.012;
        if (scrambling) {
          ctx.fillStyle = AI;
          ctx.shadowColor = AI;
          ctx.shadowBlur = 10;
          ctx.fillText(SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)], ox + c * cell, oy + r * 30);
        } else {
          ctx.fillStyle = INK;
          ctx.shadowColor = "rgba(234,231,222,0.6)";
          ctx.shadowBlur = 6;
          ctx.fillText("#", ox + c * cell, oy + r * 30);
        }
      }
    }
    ctx.shadowBlur = 0;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // hard-cut row tear inside the session window, like PlayScreenTear
  function tear(t) {
    if (t < 0 || t > 260) return;
    const amp = t < 70 ? 25 : t < 150 ? 45 : 75;
    const bands = 14;
    const bh = VIEW.h / bands;
    for (let b = 0; b < bands; b++) {
      if (Math.random() < 0.45) continue;
      const dx = (Math.random() - 0.5) * 2 * amp;
      const y = VIEW.y + b * bh;
      ctx.drawImage(canvas, VIEW.x, y, VIEW.w, bh, VIEW.x + dx, y, VIEW.w, bh);
    }
  }

  function drawCursor(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.4, 1.4);
    ctx.fillStyle = INK;
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 18);
    ctx.lineTo(4.5, 13.5);
    ctx.lineTo(7.5, 21);
    ctx.lineTo(10, 20);
    ctx.lineTo(7, 12.5);
    ctx.lineTo(13, 12.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * stage 0: login (seen from down the aisle), 1: login -> signs in -> desktop,
   * 2: desktop (camera is on the assistant's screen), 3: TERMINATED.
   */
  function draw(stage, t, now, pointer) {
    drawHost(now);

    ctx.save();
    ctx.beginPath();
    ctx.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
    ctx.clip();
    ctx.translate(VIEW.x, VIEW.y);
    ctx.scale(VIEW.w / W, VIEW.h / H);
    if (stage === 3) drawBanner(t);
    else drawShot(stage === 0 || (stage === 1 && t < SIGN_IN_MS) ? 0 : 1);

    // Morgan's cursor: the visitor's, until the assistant is the one working
    if (stage < 3) {
      let cx = pointer.x * W;
      let cy = pointer.y * H;
      if (stage === 2) {
        const k = Math.min(1, t / 1500);
        cx += (W * (0.5 + 0.3 * Math.sin(now / 900) * Math.cos(now / 2300)) - cx) * k;
        cy += (H * (0.55 + 0.25 * Math.sin(now / 1300 + 1.3)) - cy) * k;
      }
      drawCursor(cx, cy);
    }
    ctx.restore();

    tear(t);
    if (stage === 1) tear(t - SIGN_IN_MS);

    ctx.fillStyle = "rgba(0,0,0,0.16)";
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    texture.needsUpdate = true;
  }

  return { texture, draw, aspect: W / H };
}

// Morgan's second monitor: the assistant's eye, as in the game's docked
// assistant (Assistant.uss): faint outer ring, accent ring, solid dot, and the
// working pulse breathing from the inner ring to the outer one every 1.1s.
export function createEyeScreen() {
  const w = 800;
  const h = 500;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const k = 1.9; // game px -> canvas px
  const cx = w / 2;
  const cy = h / 2 - 34;
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);

  function draw(now, pointer) {
    ctx.fillStyle = "#1e2023";
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260);
    glow.addColorStop(0, "rgba(180,127,227,0.16)");
    glow.addColorStop(1, "rgba(180,127,227,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // outer ring (120px, accent @ 15%)
    ctx.strokeStyle = "rgba(180,127,227,0.15)";
    ctx.lineWidth = 1 * k;
    ctx.beginPath();
    ctx.arc(cx, cy, 60 * k, 0, Math.PI * 2);
    ctx.stroke();

    // working pulse: 88px -> 120px and back, 1.1s each way
    const phase = (now / 1100) % 2;
    const p = ease(phase < 1 ? phase : 2 - phase);
    ctx.strokeStyle = `rgba(180,127,227,${0.8 - 0.35 * p})`;
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.arc(cx, cy, 44 * k * (1 + 0.364 * p), 0, Math.PI * 2);
    ctx.stroke();

    // accent ring (88px)
    ctx.strokeStyle = "#b47fe3";
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.arc(cx, cy, 44 * k, 0, Math.PI * 2);
    ctx.stroke();

    // the dot (32px) drifts a little toward whoever is looking
    const dx = (pointer.x - 0.5) * 14 * k;
    const dy = (pointer.y - 0.5) * 10 * k;
    ctx.fillStyle = "#b47fe3";
    ctx.shadowColor = "#b47fe3";
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(cx + dx, cy + dy, 16 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // status row: dot + "Working"
    ctx.font = `bold ${13 * k * 1.15}px ${FONT}`;
    const label = "Working";
    const lw = ctx.measureText(label).width;
    const sx = cx - (lw + 12 * k) / 2;
    const sy = cy + 60 * k + 52;
    ctx.fillStyle = "#b47fe3";
    ctx.beginPath();
    ctx.arc(sx + 3 * k, sy - 5 * k, 3 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e3d2f7";
    ctx.fillText(label, sx + 12 * k, sy);

    ctx.fillStyle = "rgba(0,0,0,0.18)";
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);
    texture.needsUpdate = true;
  }

  return { texture, draw, aspect: w / h };
}

// Coworker screens: their portrait, a green dot. Nothing else.
export function createCoworkerScreen(portrait) {
  const w = 512;
  const h = 320;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  function paint(img) {
    ctx.fillStyle = "#121214";
    ctx.fillRect(0, 0, w, h);
    if (img) {
      const s = 170;
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 - 6, s / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, w / 2 - s / 2, h / 2 - 6 - s / 2, s, s);
      ctx.restore();
    }
    ctx.fillStyle = "#121214";
    ctx.beginPath();
    ctx.arc(w / 2 + 58, h / 2 + 54, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5fd38a";
    ctx.beginPath();
    ctx.arc(w / 2 + 58, h / 2 + 54, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
    texture.needsUpdate = true;
  }

  paint(null);
  const img = loadImage(portrait);
  img.onload = () => paint(img);
  return texture;
}

export function createSignTexture(text, color) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0a0000";
  ctx.fillRect(0, 0, 256, 96);
  ctx.font = `bold 60px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 70);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
