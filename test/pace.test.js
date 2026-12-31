import test from 'node:test';
import assert from 'node:assert/strict';
import { guess, createPace, LEVELS } from '../src/pace.js';

test('weak devices start with the light way, strong ones with everything', () => {
  const at = (name, more = {}) => LEVELS[guess({ name, ...more })].quality;
  for (const n of ['Mali-T720', 'ANGLE (ARM, Mali-T830, OpenGL ES 3.1)', 'Mali-G52', 'Adreno (TM) 306', 'PowerVR Rogue GE8320', 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'ANGLE (Intel, Intel(R) HD Graphics 4000 Direct3D11)', 'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)']) assert.equal(at(n), 0, n);
  for (const n of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Laptop GPU)', 'ANGLE (AMD, AMD Radeon 780M Graphics)', 'Apple M2']) assert.equal(at(n), 2, n);
  assert.equal(at('NVIDIA GeForce GTX 1650', { cores: 2 }), 0); assert.equal(at('Adreno (TM) 740', { phone: true }), 1); assert.equal(at('Adreno (TM) 740', { phone: true, memory: 2 }), 0); assert.equal(at('Apple M2', { targets: false }), 0);
});

/** A device with a screen of hz that needs cost(level) ms for one picture. Gives the drawn pictures per second at the end */
function play(hz, cost, seconds = 40) {
  let level = 0; const beat = 1000 / hz, p = createPace({ at: 0, name: 'x' }, () => { level = p.at; }); let now = 0, free = 0, drawn = 0, last = 0, count = 0;
  for (; now < seconds * 1000; now += beat) { if (now < free) continue; if (!p.due(now)) continue; const dt = (now - last) / 1000; last = now; free = now + cost(LEVELS[level]) - .001; p.pace(dt, true); if (now > (seconds - 10) * 1000) count++; }
  return { at: p.at, fps: count / 10, every: p.every };
}
const usual = k => l => k * [2.5, 11, 14][l.quality] * (l.quality ? l.sharp ** 2 : .4 + .6 * l.sharp ** 2);

test('a fast screen is not drawn more often than useful, and a good device keeps everything', () => {
  const o = play(60, usual(.5)); assert.equal(o.at, 0); assert.ok(o.fps > 59); const r = play(165, usual(.6)); assert.equal(r.at, 0); assert.ok(r.fps > 80 && r.fps < 85, `${r.fps}`);
  const s = play(165, usual(1.1)); assert.equal(s.at, 0, 'first every third refresh, not a worse picture'); assert.ok(s.fps > 53, `${s.fps}`);
});
test('a slow device ends up steady', () => {
  const r = play(60, usual(3)); assert.equal(LEVELS[r.at].quality, 0); assert.ok(r.fps >= 58, `${r.fps}`);
  const w = play(60, usual(13), 20); assert.equal(LEVELS[w.at].half, true); assert.ok(w.fps >= 29, `${w.fps}`);
});
