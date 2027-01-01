// Small wooden sounds made in code, and the song of the channel: "Managing Mischief", Bryan Teoh, FreePD, CC0 (no credit needed).
import SONG from '../assets/bleu.m4a';
let ac, soft, quiet = false, late = 0, score = null, on = true, noise, song, vol, music = true, level = .5, tune = 1, force = 1, out;
const bus = () => { if (!out) { out = ac.createGain(); out.gain.value = force; out.connect(ac.destination); soft = ac.createGain(); soft.gain.value = .3; soft.connect(out); } return quiet ? soft : out; }; // every effect goes through here
/** How loud, 0 to 1 each */
export const setVolume = (m, e) => { tune = m; force = e; if (out) out.gain.value = e; loud(.05); };
const loud = (t = .6) => vol?.gain.setTargetAtTime(on && music ? level * tune : 0, ac.currentTime, t);
// one song, streamed; it goes down under a game and stops while nobody looks or listens
function sing() { if (!song || !ac) return; if (on && music && !document.hidden) { song.play().catch(() => {}); loud(); } else { loud(.05); song.pause(); } }
document.addEventListener('visibilitychange', sing);
export const setSound = (effects, tune) => { on = effects; music = tune; sing(); };
export const setMusic = (l, t) => { level = l; loud(t); };
export const musicNow = () => song && { playing: !song.paused, at: song.currentTime, gain: vol.gain.value, level };
export function unlock() {
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { return; }
  if (!song) { song = new Audio(SONG); song.loop = true; vol = ac.createGain(); vol.gain.value = 0; ac.createMediaElementSource(song).connect(vol).connect(ac.destination); }
  if (song.paused) sing();
  if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
}
function knock(at, f, vol, len = .09) {
  const t = ac.currentTime + late + at, o = ac.createOscillator(), g = ac.createGain(), n = ac.createBufferSource(), b = ac.createBiquadFilter(), h = ac.createGain();
  o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + .03); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len);
  n.buffer = noise; b.type = 'bandpass'; b.frequency.value = f * 6; b.Q.value = 1.2; h.gain.setValueAtTime(vol * .7, t); h.gain.exponentialRampToValueAtTime(.0008, t + len * .4);
  o.connect(g).connect(bus()); n.connect(b).connect(h).connect(bus()); o.start(t); o.stop(t + len); n.start(t); n.stop(t + len);
}
function tone(at, f, vol, len) { const t = ac.currentTime + late + at, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(bus()); o.start(t); o.stop(t + len); }
// a sweep: start and end frequency, wave shape, optional wobble
function sweep(at, a, b, vol, len, type = 'sine', wob = 0, deep = 0) {
  const t = ac.currentTime + late + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + len);
  if (wob) { const l = ac.createOscillator(), d = ac.createGain(); l.frequency.value = wob; d.gain.value = deep; l.connect(d).connect(o.frequency); l.start(t); l.stop(t + len); }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, len / 4)); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(bus()); o.start(t); o.stop(t + len);
}
function air(at, a, b, vol, len, q = 1, type = 'bandpass') { // filtered noise
  const t = ac.currentTime + late + at, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noise; n.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .25); g.gain.exponentialRampToValueAtTime(.0008, t + len); n.connect(f).connect(g).connect(bus()); n.start(t); n.stop(t + len);
}
const S = {
  pick: () => knock(0, 520, .12, .05), move: () => knock(0, 210, .4), hit: () => { knock(0, 120, .7, .16); knock(.05, 300, .3); },
  whoosh: () => air(0, 500, 2600, .5, .32, 1.4), knock: () => knock(0, 170, .6, .12), tick: () => knock(0, 900, .2, .04), click: () => knock(0, 1300, .25, .035), slap: () => { air(0, 2400, 900, .7, .07, .7); knock(0, 420, .3, .06); }, strike: () => { knock(0, 700, .5, .1); knock(.03, 950, .4, .1); knock(.07, 620, .35, .12); },
  boom: () => { sweep(0, 130, 34, .9, .5); air(0, 900, 90, .9, .45, .5, 'lowpass'); }, bang: () => { air(0, 3000, 500, .7, .08, .5); knock(0, 260, .4, .06); }, pop: () => { sweep(0, 380, 1500, .35, .06); air(0, 2600, 1800, .3, .05); }, boing: () => sweep(0, 170, 420, .4, .34, 'sine', 17, 70), squish: () => { sweep(0, 420, 90, .4, .16, 'triangle'); air(0, 900, 300, .4, .14, 2); },
  rise: () => sweep(0, 420, 2300, .16, .5), fall: () => sweep(0, 1900, 330, .15, .36), ting: () => { tone(0, 2093, .13, .5); tone(0, 3136, .07, .6); }, coin: () => { tone(0, 988, .13, .08); tone(.07, 1319, .13, .3); }, magic: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(i * .05, f, .1, .3)), sad: () => [440, 415, 392].forEach((f, i) => sweep(i * .16, f, f * .94, .15, .2, 'triangle')),
  clang: () => { for (const f of [523, 1187, 1933]) tone(0, f, .16, .55); knock(0, 150, .8, .14); }, glass: () => { for (let i = 0; i < 7; i++) tone(i * .022, 2200 + Math.random() * 3400, .08, .16); air(0, 6000, 3500, .4, .12); }, freeze: () => [2600, 3100, 3700].forEach((f, i) => tone(i * .06, f, .06, .3)), zap: () => { sweep(0, 1900, 110, .25, .13, 'sawtooth', 60, 500); air(0, 5000, 1200, .5, .1); }, crumble: () => { for (let i = 0; i < 6; i++) knock(i * .035, 200 + Math.random() * 300, .2, .05); },
  blow: () => air(0, 700, 1300, .7, .6, .8), gasp: () => air(0, 1200, 3200, .3, .24, 1.5), shout: () => sweep(0, 300, 250, .3, .4, 'sawtooth', 24, 30), burp: () => sweep(0, 130, 74, .4, .3, 'sawtooth', 28, 26), gulp: () => { sweep(0, 260, 620, .35, .1); sweep(.12, 500, 180, .35, .12); }, slip: () => sweep(0, 600, 1700, .22, .18, 'triangle'), melt: () => sweep(0, 420, 70, .25, .8, 'sine', 7, 40), inflate: () => sweep(0, 180, 760, .22, .55, 'triangle', 11, 25), bubble: () => [0, .07, .15].forEach(t => sweep(t, 420 + t * 1800, 900 + t * 2000, .16, .08)),
  drill: () => sweep(0, 130, 260, .22, .6, 'sawtooth', 38, 60), motor: () => sweep(0, 170, 230, .12, .42, 'square', 22, 18), reel: () => { for (let i = 0; i < 6; i++) knock(i * .045, 1100, .1, .025); }, hum: () => sweep(0, 90, 170, .35, .4, 'triangle', 31, 20), portal: () => sweep(0, 160, 520, .25, .4, 'sine', 9, 90), ufo: () => sweep(0, 640, 520, .16, 1.0, 'sine', 8, 130), ghost: () => sweep(0, 420, 900, .16, .95, 'sine', 5, 60),
  fuse: () => air(0, 5200, 7200, .25, .42, 2), rocket: () => air(0, 300, 1800, .9, .6, .6), roll: () => air(0, 150, 260, .9, .34, 2, 'lowpass'), sweep: () => air(0, 1800, 3400, .4, .2, 1), run: () => { for (let i = 0; i < 7; i++) knock(i * .07, 330, .16, .04); },
  beat: () => { knock(0, 92, .3, .14); knock(.14, 420, .05, .04); },
  check: () => { tone(0, 660, .16, .16); tone(.12, 880, .16, .26); }, win: () => [523, 659, 784, 1047].forEach((f, i) => tone(i * .11, f, .16, .34)), lose: () => [392, 330, 262].forEach((f, i) => tone(i * .17, f, .16, .4)),
};
export const play = k => { score?.push({ k, quiet, at: score.now() }); if (on && ac && ac.state === 'running') S[k](); };
/** The little scenes of the taken pieces: they stay under the rest */
export const playSoft = k => { quiet = true; play(k); quiet = false; };
// for tools/film.mjs: writes down which sound plays when, then plays all of them into a file (a wave of 48 kHz as base64)
export const noteSounds = now => { score = Object.assign([], { now }); return score; };
export async function playScore(seconds) {
  const was = [ac, out, soft, noise], l = score; score = null; ac = new OfflineAudioContext(1, Math.ceil(seconds * 48000), 48000); out = null;
  noise = ac.createBuffer(1, ac.sampleRate * .3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  for (const e of l) { late = e.at; quiet = e.quiet; S[e.k](); } late = 0; quiet = false; const x = (await ac.startRendering()).getChannelData(0); [ac, out, soft, noise] = was;
  const w = new Int16Array(x.length); for (let i = 0; i < x.length; i++) w[i] = Math.max(-1, Math.min(1, x[i])) * 32767; const b = new Uint8Array(w.buffer); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(t);
}
