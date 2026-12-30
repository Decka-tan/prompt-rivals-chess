// Shrinks the video models (mascot body, hands, horse head) into one small file for phones.
// Input: the prompt-rivals skill, read only. Output: assets/model.bin + assets/model.json
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier as S } from 'meshoptimizer';

await S.ready;
const SRC = join(homedir(), '.claude/skills/prompt-rivals/engine/shared'), OUT = join(dirname(fileURLToPath(import.meta.url)), '../assets');
const load = n => [JSON.parse(readFileSync(join(SRC, n + '.json'))), new Uint8Array(readFileSync(join(SRC, n + '.bin'))).buffer];
const [J, JB] = load('jago'), [H, HB] = load('horse');
// [name, meta, buffer, part of the triangles to keep]
const PARTS = [
  ['kemeja', J.kemeja, JB, .10], ['rompi', J.rompi, JB, .12], ['lengan', J.lengan, JB, .12], ['tangan', J.tangan, JB, .22],
  ['head', H.head, HB, .06], ['mane', H.mane, HB, .10], ['ear', H.ear, HB, .10],
];
const meta = {}, chunks = []; let at = 0;
const put = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o = at; chunks.push(u); at += u.length; const pad = (4 - at % 4) % 4; if (pad) { chunks.push(new Uint8Array(pad)); at += pad; } return o; };
let before = 0, after = 0;
for (const [name, { o, v, i, s }, buf, keep] of PARTS) {
  const pos = new Float32Array(buf, o, v * 3), nor = new Float32Array(buf, o + v * 12, v * 3), idx = new Uint32Array(buf, o + v * 24, i);
  const [ix, err] = S.simplifyWithAttributes(idx, pos, 3, nor, 3, [.5, .5, .5], null, Math.floor(i * keep / 3) * 3, .02);
  const map = new Map(), out = new Uint16Array(ix.length);
  ix.forEach((q, k) => { if (!map.has(q)) map.set(q, map.size); out[k] = map.get(q); });
  const n = map.size; if (n > 65535) throw Error(name + ' has too many points');
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of map.keys()) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], pos[q * 3 + d]); hi[d] = Math.max(hi[d], pos[q * 3 + d]); }
  const p = new Uint16Array(n * 3), m = new Int8Array(n * 3);
  for (const [q, k] of map) for (let d = 0; d < 3; d++) { p[k * 3 + d] = Math.round((pos[q * 3 + d] - lo[d]) / (hi[d] - lo[d] || 1) * 65535); m[k * 3 + d] = Math.round(Math.max(-1, Math.min(1, nor[q * 3 + d])) * 127); }
  const e = meta[name] = { n, i: out.length, lo, hi, p: put(p), m: put(m), x: put(out) };
  if (s) {
    const si = new Uint32Array(buf, s, v * 4), sw = new Float32Array(buf, s + v * 16, v * 4), a = new Uint8Array(n * 4), w = new Uint8Array(n * 4);
    for (const [q, k] of map) {
      let sum = 0; for (let d = 0; d < 4; d++) { a[k * 4 + d] = si[q * 4 + d]; w[k * 4 + d] = Math.round(sw[q * 4 + d] * 255); sum += w[k * 4 + d]; }
      let big = 0; for (let d = 1; d < 4; d++) if (w[k * 4 + d] > w[k * 4 + big]) big = d; w[k * 4 + big] += 255 - sum;
    }
    e.j = put(a); e.w = put(w);
  }
  before += i / 3; after += out.length / 3;
  console.log(name.padEnd(7), `${i / 3} -> ${out.length / 3} triangles, ${v} -> ${n} points, error ${err.toFixed(4)}`);
}
const bin = Buffer.concat(chunks);
writeFileSync(join(OUT, 'model.bin'), bin);
writeFileSync(join(OUT, 'model.json'), JSON.stringify({ parts: meta, U: J.U, F: J.F, jari: J.jari }));
console.log(`total ${before} -> ${after} triangles, ${(bin.length / 1024).toFixed(0)} KB (was ${((JB.byteLength + HB.byteLength) / 1048576).toFixed(1)} MB)`);
