// How strong are the settings of our small engine? Plays them against each other and against Stockfish at 1320, 1500 and 1700, then fits one rating scale.
// node tools/calibrate.mjs SECONDS SEED > one line per game ; node tools/calibrate.mjs fit files...
import { spawn } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { Chess } from 'chess.js'; import { think } from '../src/engine.js';
import { LEVELS } from '../src/levels.js';
const SET = { ...Object.fromEntries(Object.entries(LEVELS).map(([elo, o], i) => ['abcdefg'[i], o])), h: { depth: 4, noise: 10, slip: 0 } };
const FIX = { s1320: 1320, s1500: 1500, s1700: 1700 };
if (process.argv[2] === 'fit') {
  const G = process.argv.slice(3).flatMap(f => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => { const [a, b, s] = l.split(' '); return [a, b, +s]; })), R = {}, N = {}; for (const [a, b] of G) for (const x of [a, b]) { R[x] ??= FIX[x] || 900; N[x] = (N[x] || 0) + 1; }
  for (let i = 0; i < 6000; i++) { const d = {}; for (const [a, b, s] of G) { const e = s - 1 / (1 + 10 ** ((R[b] - R[a]) / 400)); d[a] = (d[a] || 0) + e; d[b] = (d[b] || 0) - e; } for (const x in d) if (!FIX[x]) R[x] += 300 * d[x] / N[x]; }
  const P = {}; for (const [a, b, s] of G) { const k = a < b ? a + ' ' + b : b + ' ' + a, v = P[k] ||= [0, 0]; v[0]++; v[1] += a < b ? s : 1 - s; }
  console.log(Object.entries(R).sort((a, b) => a[1] - b[1]).map(([x, r]) => `${x} ${Math.round(r)} (${N[x]} games)`).join('\n')); console.log(Object.entries(P).map(([k, [n, s]]) => `${k}: ${s}/${n}`).join('\n')); process.exit();
}
const sf = spawn('node', ['node_modules/stockfish/bin/stockfish-19-lite-single.js']); let buf = '', hear = null; sf.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (/^(uciok|readyok|bestmove)/.test(l)) { const h = hear; hear = null; h?.(l); } } });
const ask = c => new Promise(r => { hear = r; sf.stdin.write(c + '\n'); }); await ask('uci');
async function move(who, c, past) { if (!FIX[who]) return think(c.fen(), { ...SET[who], ms: 200, past }).move; await ask(`setoption name UCI_LimitStrength value true\nsetoption name UCI_Elo value ${FIX[who]}\nisready`); return (await ask(`position startpos moves ${c.history({ verbose: true }).map(m => m.lan).join(' ')}\ngo movetime 80`)).split(' ')[1]; }
const pairs = [...'abcdefg'].map((x, i) => [x, 'bcdefgh'[i]]).concat([['a', 'c'], ['b', 'd'], ['c', 'e'], ['d', 'f'], ['e', 'g'], ['e', 's1320'], ['f', 's1320'], ['g', 's1320'], ['g', 's1500'], ['h', 's1500'], ['h', 's1700']]), end = Date.now() + process.argv[2] * 1000; let n = +process.argv[3] || 0;
while (Date.now() < end) { const p = pairs[n % pairs.length], [w, b] = (n / pairs.length | 0) % 2 ? [p[1], p[0]] : p; n++; const c = new Chess(), past = []; for (let i = 0; i < 2; i++) { const l = c.moves(); c.move(l[Math.random() * l.length | 0]); } // two random half-moves so games differ
  while (!c.isGameOver() && c.history().length < 170) { past.push(c.fen()); const m = await move(c.turn() === 'w' ? w : b, c, past.slice(0, -1)); c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); }
  let s = c.isCheckmate() ? +(c.turn() === 'b') : .5; if (!c.isGameOver()) { const v = think(c.fen(), { depth: 2, ms: 300 }).score * (c.turn() === 'w' ? 1 : -1); s = v > 300 ? 1 : v < -300 ? 0 : .5; } console.log(w, b, s); }
sf.kill(); process.exit();
