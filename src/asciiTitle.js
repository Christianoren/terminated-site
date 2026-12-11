import { WORD, buildBanner, SCRAMBLE_GLYPHS } from "./font.js";

// The in-game ASCII banner as DOM text: same block font, white "#" cells that
// decode left-to-right out of purple scramble glyphs, then hold with the
// occasional cell flickering back into AI-purple noise.

const RESOLVE_DELAY_MS = 900;
const RESOLVE_SPAN_MS = 1500;
const AMBIENT_MIN_MS = 140;
const AMBIENT_MAX_MS = 520;
const FLASH_MS = 120;

const glyph = () => SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];

export function createAsciiTitle(el) {
  const { rows, colCount } = buildBanner(WORD);
  const cells = [];
  el.textContent = "";
  for (const row of rows) {
    const line = document.createElement("span");
    line.className = "ascii-row";
    for (let c = 0; c < row.length; c++) {
      const span = document.createElement("span");
      if (row[c] === "#") {
        span.className = "ascii-cell glitch";
        span.textContent = glyph();
        cells.push({ span, col: c });
      } else {
        span.textContent = " ";
      }
      line.appendChild(span);
    }
    el.appendChild(line);
  }

  function scramble(cell) {
    cell.span.textContent = glyph();
    cell.span.classList.add("glitch");
  }
  function settle(cell) {
    cell.span.textContent = "#";
    cell.span.classList.remove("glitch");
  }

  // intro: churn, then resolve by column
  const start = performance.now();
  let resolved = false;
  function intro(now) {
    const t = now - start - RESOLVE_DELAY_MS;
    let pending = 0;
    for (const cell of cells) {
      if (t > (cell.col / colCount) * RESOLVE_SPAN_MS) settle(cell);
      else {
        scramble(cell);
        pending++;
      }
    }
    if (pending) setTimeout(() => requestAnimationFrame(intro), 50);
    else {
      resolved = true;
      ambient();
    }
  }
  requestAnimationFrame(intro);

  function flash(count) {
    for (let i = 0; i < count; i++) {
      const cell = cells[Math.floor(Math.random() * cells.length)];
      scramble(cell);
      setTimeout(() => settle(cell), FLASH_MS + Math.random() * 80);
    }
  }

  function ambient() {
    flash(1 + Math.floor(Math.random() * 2));
    setTimeout(ambient, AMBIENT_MIN_MS + Math.random() * (AMBIENT_MAX_MS - AMBIENT_MIN_MS));
  }

  return {
    burst() {
      if (resolved) flash(14);
    },
  };
}
