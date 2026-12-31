// The mascots think here when they play in an arena: our small engine in a thread, Stockfish in its own process. THINKERS pairs of them
// (2) work at the same time; when many mascots have to move, everybody thinks shorter instead of making people wait.
import { spawn } from 'node:child_process';
import { Worker } from 'node:worker_threads';
import { createRequire } from 'node:module';
import { levelFor } from '../src/levels.js';
const FISH = 1320, REST = 120e3; // Stockfish cannot be set weaker than this; both stop after two quiet minutes
const SEATS = Array.from({ length: Math.min(8, Math.max(1, +process.env.THINKERS || 2)) }, seat), line = []; let nap = null;

function seat() { // one pair
let busy = false, small = null, asks = 0; const waiting = new Map();
function askSmall(fen, opts) {
  if (!small) { const w = small = new Worker(new URL('./bots.worker.js', import.meta.url)); w.unref(); w.on('message', ({ id, move }) => { waiting.get(id)?.[0](move); waiting.delete(id); }); w.on('error', e => { if (small === w) small = null; for (const [, no] of waiting.values()) no(e); waiting.clear(); }); }
  return new Promise((res, rej) => { waiting.set(++asks, [res, rej]); small.postMessage({ id: asks, fen, opts }); });
}
let fish = null;
function startFish() {
  const p = spawn(process.execPath, [createRequire(import.meta.url).resolve('stockfish/bin/stockfish-19-lite-single.js')], { stdio: ['pipe', 'pipe', 'ignore'], env: { PATH: process.env.PATH } }), f = { p, hear: null };
  let rest = ''; p.stdout.on('data', d => { const l = (rest + d).split(/\r?\n/); rest = l.pop(); for (const s of l) f.hear?.(s); }); p.stdin.on('error', () => {});
  p.on('error', () => { if (fish === f) fish = null; f.fail?.(Error('Stockfish did not start')); }); p.on('exit', () => { if (fish === f) fish = null; f.fail?.(Error('Stockfish stopped')); });
  p.unref(); p.stdout.unref?.(); p.stdin.unref?.();
  f.until = (cmds, re, ms) => new Promise((res, rej) => { const t = setTimeout(() => { p.kill(); done(rej, Error('Stockfish did not answer')); }, ms), done = (how, v) => { clearTimeout(t); f.hear = f.fail = null; how(v); }; f.hear = s => { if (re.test(s)) done(res, s); }; f.fail = e => done(rej, e); p.stdin.write(cmds.join('\n') + '\n'); });
  f.ready = f.until(['uci'], /^uciok/, 30000); f.ready.catch(() => {}); return f;
}
async function askFish(moves, elo, ms) {
  const f = fish ||= startFish(); await f.ready; await f.until(['setoption name UCI_LimitStrength value true', `setoption name UCI_Elo value ${Math.min(3190, elo)}`, 'isready'], /^readyok/, 10000);
  return (await f.until([`position startpos${moves.length ? ' moves ' + moves.join(' ') : ''}`, `go movetime ${ms}`], /^bestmove/, 15000)).split(' ')[1];
}
return {
  get busy() { return busy; },
  rest() { fish?.p.kill(); fish = null; small?.terminate(); small = null; for (const [, no] of waiting.values()) no(Error('Stopped')); waiting.clear(); },
  async work(job) { busy = true; try { return await job(askFish, askSmall); } finally { busy = false; } },
};
}
export function rest() { clearTimeout(nap); for (const s of SEATS) s.rest(); }
function pump() { for (const s of SEATS) if (!s.busy && line.length) { const { job, res, rej } = line.shift(); s.work(job).then(res, rej).finally(pump); } }
/** The move of a mascot as from-to (e7e5). left = seconds on its clock */
export function botMove(chess, elo, left = 600) {
  const h = chess.history({ verbose: true }), fen = chess.fen(), ms = Math.round(Math.max(50, Math.min(left * 40, elo > 2000 ? 900 : 500) / (1 + line.length / SEATS.length)));
  const job = async (askFish, askSmall) => { if (elo >= FISH) try { return await askFish(h.map(m => m.lan), elo, ms); } catch (e) { console.warn(e.message); } return askSmall(fen, { ...(elo >= FISH ? { depth: 4, noise: 10 } : levelFor(elo)), ms: Math.min(ms, 400), past: h.map(m => m.before) }); };
  clearTimeout(nap); nap = setTimeout(rest, REST); nap.unref(); return new Promise((res, rej) => { line.push({ job, res, rej }); pump(); });
}
