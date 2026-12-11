// Ambience. Off until the visitor asks for it (autoplay rules, and it's
// rude). Rain + fluorescent hum are synthesised; the music bed and stingers
// are the game's own files.

const BASE = import.meta.env.BASE_URL + "sounds/";

export function createAmbience() {
  let ctx = null;
  let master = null;
  let enabled = false;
  const buffers = {};

  function noiseBuffer(seconds) {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // slightly pinked noise
      last = 0.97 * last + 0.03 * (Math.random() * 2 - 1);
      d[i] = last * 6 + (Math.random() * 2 - 1) * 0.15;
    }
    return buf;
  }

  async function load(name) {
    try {
      const res = await fetch(BASE + name);
      buffers[name] = await ctx.decodeAudioData(await res.arrayBuffer());
    } catch {
      // missing sound is fine; the page still works silent
    }
  }

  function play(name, gain = 0.5, loop = false) {
    if (!ctx || !buffers[name]) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffers[name];
    src.loop = loop;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(master);
    src.start();
    return g;
  }

  async function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // rain
    const rain = ctx.createBufferSource();
    rain.buffer = noiseBuffer(4);
    rain.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "lowpass";
    rainFilter.frequency.value = 1400;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.02;
    rain.connect(rainFilter).connect(rainGain).connect(master);
    rain.start();

    // fluorescent hum
    for (const [f, v] of [
      [60, 0.012],
      [120, 0.008],
    ]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 300;
      const g = ctx.createGain();
      g.gain.value = v;
      o.connect(lp).connect(g).connect(master);
      o.start();
    }

    await Promise.all(["mainmenu_01.mp3", "glitch_short.mp3", "chat_notification.mp3", "screen_tear.mp3"].map(load));
    play("mainmenu_01.mp3", 0.35, true);
  }

  async function toggle() {
    if (!ctx) await init();
    enabled = !enabled;
    if (enabled && ctx.state === "suspended") await ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.4);
    return enabled;
  }

  function thunder() {
    if (!enabled) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(5);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 180;
    const g = ctx.createGain();
    const t = ctx.currentTime + 0.6;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.25, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 4.5);
    src.connect(lp).connect(g).connect(master);
    src.start();
  }

  return {
    toggle,
    thunder,
    glitch: () => enabled && play("glitch_short.mp3", 0.35),
    tear: () => enabled && play("screen_tear.mp3", 0.4),
    ping: () => enabled && play("chat_notification.mp3", 0.3),
  };
}
