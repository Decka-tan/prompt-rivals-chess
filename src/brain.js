// Who thinks for the mascot: Stockfish in a worker on the player's device, or a real AI through the room server.
import { levelFor } from './levels.js';
const FISH = 1320; // below this Stockfish cannot go: our own small engine plays there

function smallEngine() {
  const w = new Worker(new URL('./brain.worker.js', import.meta.url), { type: 'module' }), wait = new Map(); let n = 0;
  w.onmessage = e => { wait.get(e.data.id)?.(e.data.result.move); wait.delete(e.data.id); };
  return (fen, past, opts) => new Promise(r => { wait.set(++n, r); w.postMessage({ id: n, fen, opts: { ...opts, past } }); });
}
function stockfish() {
  const w = new Worker(new URL('stockfish/stockfish-19-lite-single.js', document.baseURI)); let hear = null, dead = null;
  const until = (cmds, re, ms) => new Promise((res, rej) => {
    if (dead) return rej(dead);
    const t = setTimeout(() => { hear = null; rej(Error('Stockfish did not answer')); }, ms);
    hear = l => { if (l instanceof Error) { clearTimeout(t); rej(l); } else if (re.test(l)) { clearTimeout(t); hear = null; res(l); } };
    for (const c of cmds) w.postMessage(c);
  });
  w.onmessage = e => { if (typeof e.data === 'string') hear?.(e.data); }; w.onerror = e => { dead = Error('Stockfish failed: ' + e.message); hear?.(dead); };
  const ready = until(['uci'], /^uciok/, 40000); ready.catch(() => {});
  let line = Promise.resolve(); // one search at a time
  const go = (moves, elo, most) => line = line.catch(() => {}).then(async () => {
    await ready;
    await until(['setoption name UCI_LimitStrength value true', `setoption name UCI_Elo value ${elo}`, 'isready'], /^readyok/, 15000);
    const l = await until([`position startpos${moves.length ? ' moves ' + moves.join(' ') : ''}`, `go movetime ${Math.round(Math.min(most, elo > 2000 ? 1000 : 600))}`], /^bestmove/, 20000);
    return l.split(' ')[1];
  });
  return go;
}
let small, fish;
export const warmUp = elo => { if (elo >= FISH) fish ||= stockfish(); };
/** Best move for the side to move, as from-to (e7e5). Also says which engine really played. */
export async function engineMove(chess, elo, left = Infinity) { // left = seconds on its clock
  const ms = Math.max(60, left * 40), h = chess.history({ verbose: true });
  if (elo >= FISH) try { fish ||= stockfish(); return { move: await fish(h.map(m => m.lan), elo, ms), by: 'stockfish' }; } catch (e) { console.warn(e); fish = null; }
  small ||= smallEngine(); return { move: await small(chess.fen(), h.map(m => m.before), elo >= FISH ? { depth: 4, ms: Math.min(ms, 900), noise: 10 } : { ...levelFor(elo), ms: Math.min(ms, 400) }), by: 'small' };
}
/** The quest guide: the best move when some moves are liked more (see guide() in story.js). */
export const guideMove = (chess, like) => { small ||= smallEngine(); return small(chess.fen(), chess.history({ verbose: true }).map(m => m.before), { depth: 4, ms: 420, like }); };

// ---------- a room for AI agents
let newer = () => {}; export const whenNewer = f => { newer = f; }; // the server has a newer game than this page
async function post(path, body, signal) {
  const r = await fetch('/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal }), j = await r.json().catch(() => ({}));
  const b = r.headers.get('x-build'), mine = /index-([\w-]+)\.js/.exec(document.querySelector('script[src*="/index-"]')?.src)?.[1]; if (b && mine && b !== mine) newer(b);
  if (!r.ok) throw Object.assign(Error(j.error || 'Server ' + r.status), { status: r.status }); return j;
}
// A public server opens tables only for invited people. The code is asked once and stays in this browser.
const PASS = 'prompt-rivals-invite'; let askPass = async () => null; export const whenUninvited = f => { askPass = f; };
const pass = () => { try { return localStorage.getItem(PASS) || ''; } catch { return ''; } }; export const keepPass = c => { try { if (c) localStorage.setItem(PASS, c); else localStorage.removeItem(PASS); } catch { /* private window: asked again next time */ } };
async function opening(path, body) {
  for (let code = pass(); ;) try { const r = await post(path, code ? { ...body, invite: code } : body); if (code) keepPass(code); return r; } catch (e) { if (e.status !== 401) throw e; if (code) keepPass(''); code = await askPass(!!code); if (!code) throw e; }
}
export const fetchReplay = code => post('replay', { code });
export const standings = () => post('standings', {});
/** seats: { white, black, foe, elo } for a new room, or { code, key } of one that is still open */
export async function openRoom(seats) {
  const id = seats.key ? seats : await opening('open', seats), stop = new AbortController(); let v = await post('wait', { ...id, seen: -1 });
  const nap = ms => new Promise(r => setTimeout(r, ms));
  // keeps asking until ok(state) is true; a dropped connection is retried, a closed room is not
  async function until(ok, onTrouble) {
    while (!ok(v)) { try { v = await post('wait', { ...id, seen: v.version }, stop.signal); onTrouble?.(false); } catch (e) { if (stop.signal.aborted) return null; if (e.status && e.status < 500 && e.status !== 429) throw e; onTrouble?.(true); await nap(e.status === 429 ? 15000 : 2000); } }
    return v;
  }
  return {
    id, get state() { return v; }, until,
    async move(lan, count) { for (let i = 0; ; i++) try { return v = await post('move', { ...id, move: lan, count }); } catch (e) { if (e.status || i > 5) throw e; await nap(1500); } },
    async restart() { v = await post('restart', id); return v; },
    leave(close) { stop.abort(); if (close) post('close', id).catch(() => {}); },
  };
}

// ---------- a tournament (server/arena.js)
export const arenaCall = (what, body) => (what === 'open' ? opening : post)('arena/' + what, body);
/** Asks for the state over and over. see(view) on every change, trouble(true) while the server is away, lost() when it is gone. Returns stop(). */
export function followArena(code, see, trouble, lost) {
  const stop = new AbortController(); let seen = -1;
  (async () => { while (!stop.signal.aborted) { try { const v = await post('arena/wait', { code, seen }, stop.signal); trouble(false); if (v.version !== seen) { seen = v.version; see(v); } } catch (e) { if (stop.signal.aborted) return; if (e.status && e.status < 500 && e.status !== 429) { lost(); return; } trouble(true); await new Promise(r => setTimeout(r, e.status === 429 ? 15000 : 2000)); } } })();
  return () => stop.abort();
}
