// How good the picture may be on this device, and how often it is drawn. Better a steady 30 or 60 than a jumpy 90.
const KEEP = 'prompt-rivals-speed';
// from beautiful to cheap. every = draw at each / each second refresh of the screen
export const LEVELS = [
  { quality: 2, sharp: 1, half: false }, { quality: 2, sharp: .8, half: false }, { quality: 1, sharp: .8, half: false },
  { quality: 0, sharp: 1, half: false }, { quality: 0, sharp: .75, half: false }, { quality: 0, sharp: .75, half: true }, { quality: 0, sharp: .55, half: true },
];
const LIGHT = 3, SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;
/** What the graphics card is called tells enough for a first guess; what was learnt in the last day counts more. */
export function guess({ name = '', cores = 8, memory = 8, phone = false, targets = true }) {
  if (!targets || cores <= 4 || memory <= 3) return LIGHT;
  if (SOFTWARE.test(name) || /mali-(4|t|g[35]\d\b)|adreno \(tm\) [2-5]\d\d|powervr|videocore|tegra|intel.*\b(u?hd|gma)\b/i.test(name)) return LIGHT;
  return phone ? 2 : 0;
}
export function firstLevel(R, phone) {
  const g = R.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), name = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); let at = guess({ name, cores: navigator.hardwareConcurrency, memory: navigator.deviceMemory, phone, targets: !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')) });
  try { const o = JSON.parse(localStorage.getItem(KEEP)); if (o?.name === name && LEVELS[o.at] && Date.now() - o.on < 864e5) at = Math.max(at, o.at); } catch { /* private mode */ }
  return { ...LEVELS[at], at, name, software: SOFTWARE.test(name) };
}
export function createPace(start, change) {
  let at = start.at, beat = 1000 / 60, last = 0, drawn = -1e9, seen = [], late = 0, n = 0, sum = 0, rest = 1.5, slower = 0; // rest = seconds without judging: loading, or a new level settling in
  const every = () => (Math.max(1, Math.floor(1000 / beat / 59)) + slower) * (LEVELS[at].half ? 2 : 1); // slower = on a fast screen: every third refresh instead of every second, before the picture gets worse
  return {
    get level() { return LEVELS[at]; }, get at() { return at; }, get hz() { return 1000 / beat; }, get every() { return every(); },
    /** called at every refresh of the screen: is it this one's turn? */
    due(now) {
      const d = now - last; last = now; if (d > 2 && d < 40) { seen.push(d); if (seen.length === 40) { seen.sort((a, b) => a - b); const m = seen[12]; if (m < beat * .97) beat = m; seen = []; } }
      if (now - drawn < beat * (every() - .5)) return false; drawn = now; return true;
    },
    /** dt = seconds since the last drawn frame */
    pace(dt, auto) {
      if (!auto || dt > 2) { rest = Math.max(rest, .5); return; } if (rest > 0) { rest -= Math.min(dt, .3); return; }
      n++; sum += dt; if (dt * 1000 > Math.max(beat * every() * 1.45, 15)) late++;
      if (n < 4 || (n < 60 && sum < 1.5)) return; const bad = late > n * .23, mean = sum / n; n = late = sum = 0; if (!bad) return;
      rest = .6; if (!slower && beat * (every() + 1) < 19) { slower = 1; return; } if (at >= LEVELS.length - 1) return;
      at = mean > .045 && at < LIGHT ? LIGHT : at + 1; slower = 0; change(LEVELS[at]); try { localStorage.setItem(KEEP, JSON.stringify({ name: start.name, at, on: Date.now() })); } catch { /* private mode */ }
    },
  };
}
