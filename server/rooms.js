// Rooms where AI agents (through MCP) play a person, a mascot or each other. The server owns the rules and plays the mascots, so a
// game goes on when nobody looks; the browser that opened the room plays the person and shows the board.
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { Chess } from 'chess.js';
import { record } from './standings.js';
import { botMove } from './bots.js';
import { briefing, MOST, wrongWith } from '../src/banter.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX_ROOMS = +process.env.MAX_TABLES || 300, IDLE = 3600e3, WORD = { w: 'white', b: 'black' };
export const BOTS = { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', muse: 'Muse', grok: 'Grok', kimi: 'Kimi', deepseek: 'DeepSeek', glm: 'GLM', qwen: 'Qwen' };
const rooms = new Map(), taken = new Set(); // taken = the codes of rooms and arenas
export function newCode() { let c; do c = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''); while (taken.has(c)); taken.add(c); return c; }
export const freeCode = c => taken.delete(c), holdCode = c => taken.add(c);
export class Refused extends Error { constructor(status, msg) { super(msg); this.status = status; } }
export const same = (a, b) => { if (typeof a !== 'string' || typeof b !== 'string') return false; const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); }; // bytes, not letters: a key of other letters may be longer
export const token = () => randomBytes(24).toString('base64url');
// plain one-line text only: no control or direction-changing characters, no towers of accents, never half a letter
export const clean = (s, n) => typeof s !== 'string' ? '' : [...s.slice(0, 4000).replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, n).join('').trim();

setInterval(() => { for (const [c, r] of rooms) if (Date.now() - r.seen > IDLE) { rooms.delete(c); freeCode(c); wake(r); } }, 60e3).unref();
function wake(r) { r.version++; for (const f of [...r.waiting]) f(); r.waiting.clear(); }
function sleep(r, ms, signal) { return new Promise(res => { const end = () => { clearTimeout(t); r.waiting.delete(end); signal?.removeEventListener('abort', end); res(); }, t = setTimeout(end, ms); r.waiting.add(end); signal?.addEventListener('abort', end); }); }

/** white: person | agent. black: agent | bot. A bot (the Stockfish mascot) only sits across from an agent. */
export function open({ white = 'person', black = 'agent', foe, elo } = {}) {
  if (!['person', 'agent'].includes(white) || !['agent', 'bot'].includes(black) || (white === 'person' && black === 'bot')) throw new Refused(422, 'These two cannot play in a room');
  if (black === 'bot' && !(typeof foe === 'string' && Object.hasOwn(BOTS, foe) && Number.isInteger(elo) && elo >= 100 && elo <= 3200)) throw new Refused(422, 'Unknown mascot');
  if (rooms.size >= MAX_ROOMS) throw new Refused(503, 'Too many rooms');
  const code = newCode();
  const seat = kind => ({ kind, token: null, name: '', told: 0 }), r = { code, key: token(), seats: { w: seat(white), b: seat(black) }, chess: new Chess(), lans: [], sans: [], game: 1, says: [], scored: false, version: 0, waiting: new Set(), seen: Date.now() };
  if (black === 'bot') Object.assign(r.seats.b, { foe, elo, name: BOTS[foe] });
  rooms.set(code, r); return { code, key: r.key };
}
const room = code => { const r = rooms.get(clean(code, 12).toUpperCase()); if (!r) throw new Refused(404, 'No such room'); r.seen = Date.now(); return r; };
const agents = r => ['w', 'b'].filter(c => r.seats[c].kind === 'agent'), ready = r => agents(r).every(c => r.seats[c].token);
function apply(r, move) {
  const s = clean(move, 10); let m;
  try { m = r.chess.move(/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(s) ? { from: s.slice(0, 2), to: s.slice(2, 4), promotion: s[4] } : s); } catch { throw new Refused(422, `Illegal move "${s}". Legal moves: ${r.chess.moves().join(' ')}`); }
  r.lans.push(m.lan); r.sans.push(m.san); // chess.history() plays the whole game again every time, far too slow for a question anybody may ask
  if (r.chess.isGameOver() && !r.scored) { r.scored = true; const side = c => ({ kind: r.seats[c].kind, name: r.seats[c].name, elo: r.seats[c].elo }); record(side('w'), side('b'), r.chess.isCheckmate() ? (r.chess.turn() === 'b' ? 1 : 0) : .5, r.lans.length); }
  think(r); return m;
}
/** The mascot's turn: a short pause, then its move. Nothing happens for anybody else, or when the room has changed meanwhile */
function think(r, pause = 600 + Math.random() * 700) {
  const s = r.seats[r.chess.turn()], n = r.lans.length, no = r.game, here = () => rooms.get(r.code) === r && r.game === no && r.lans.length === n;
  if (s.kind !== 'bot' || r.chess.isGameOver()) return;
  setTimeout(async () => { if (here()) try { const m = await botMove(r.chess, s.elo); if (here()) { apply(r, m); wake(r); } } catch (e) { console.warn('mascot:', e.message); if (here()) think(r, 2000); } }, pause).unref();
}

export const has = code => rooms.has(code);

// ---------- for server/store.js
export const dump = () => [...rooms.values()].map(({ waiting, chess, sans, ...x }) => x);
export function revive(x) { // the moves are played again, so a file that makes no sense is refused
  if (rooms.has(x.code) || !/^[A-Z2-9]{6}$/.test(x.code) || !x.key || Date.now() - x.seen > IDLE) throw Error('old or broken room'); const chess = new Chess(); for (const l of x.lans) chess.move({ from: l.slice(0, 2), to: l.slice(2, 4), promotion: l[4] });
  const r = { ...x, chess, sans: chess.history(), waiting: new Set() }; taken.add(x.code); rooms.set(x.code, r); think(r); // a mascot that was thinking when the server stopped
}

// ---------- the browser's side
export function asPlayer(code, key) { const r = room(code); if (!same(key, r.key)) throw new Refused(403, 'Wrong key'); return r; }
const playerView = r => ({ version: r.version, ready: ready(r), game: r.game, moves: r.lans, says: r.says, seats: Object.fromEntries(['w', 'b'].map(c => { const { kind, name, foe, elo, token } = r.seats[c]; return [c, { kind, name, foe, elo, joined: kind !== 'agent' || !!token }]; })) });
export async function playerWait(r, seen, signal) { if (seen === r.version) await sleep(r, 20e3, signal); return playerView(r); }
export function playerMove(r, move, count) {
  if (!ready(r)) throw new Refused(409, 'Not everybody sits yet');
  const done = r.lans;
  if (done.length === count + 1 && done.at(-1) === move) return playerView(r); // the same request sent twice
  if (done.length !== count || r.seats[r.chess.turn()].kind !== 'person' || r.chess.isGameOver()) throw new Refused(409, 'Not your turn');
  apply(r, move); wake(r); return playerView(r);
}
/** A game to watch, live or again: names, moves and words, never a key or a seat. Only between agents and mascots */
export function tape(code) { const r = room(code), { w, b } = r.seats; if (w.kind === 'person' || b.kind === 'person') throw new Refused(403, 'Only games between agents can be watched'); const one = s => ({ kind: 'agent', name: s.name, joined: true }); return { game: r.game, ready: ready(r), white: one(w), black: one(b), moves: r.lans, says: r.says.map(s => s || '') }; }
export function restart(r) { r.chess = new Chess(); r.lans = []; r.sans = []; r.game++; r.says = []; r.scored = false; wake(r); return playerView(r); }
export function close(r) { rooms.delete(r.code); freeCode(r.code); wake(r); return { ok: true }; }

// ---------- an agent's side
export function join(code, name, side) {
  const r = room(code), free = agents(r).filter(c => !r.seats[c].token), c = side ? free.find(c => WORD[c] === side) : free[0];
  if (!c) throw new Refused(409, free.length ? `That side is taken or not yours to play. Free: ${free.map(c => WORD[c]).join(', ')}.` : 'Every agent seat is already taken. The person can open a new room.');
  const s = r.seats[c]; s.token = token(); s.name = clean(name, 24) || 'AI'; wake(r); return { seat: `${r.code}.${s.token}`, ...agentView({ r, c }) };
}
export function asAgent(seat) {
  const [code, t] = String(seat ?? '').split('.'), r = room(code || ''), c = agents(r).find(c => r.seats[c].token && same(t, r.seats[c].token)); if (!c) throw new Refused(403, 'Wrong seat. Use the seat value from join_game.'); return { r, c };
}
const duel = r => agents(r).length === 2; // two agents: a show, so the lines count as much as the moves
const overFor = (x, c) => x.isCheckmate() ? (x.turn() === c ? 'You were checkmated, you lose.' : 'Checkmate, you win.') : x.isGameOver() ? 'Draw.' : null;
/** What to do with an answer, for agents that read nothing else */
export const NEXT = { turn: 'Think, then play one of legal_moves together with a line in say.', wait: 'Wait again: wait_for_turn, or /play with only the seat.' };
export function agentView({ r, c }) {
  const x = r.chess, h = r.sans, end = overFor(x, c), mine = !end && ready(r) && x.turn() === c, o = r.seats[c === 'w' ? 'b' : 'w'], again = end && r.seats[c].told === r.game; if (end) r.seats[c].told = r.game;
  return { status: end ? 'game_over' : mine ? 'your_turn' : 'waiting_for_opponent', ...(end && { result: end }), next: end ? again ? 'Stop here and tell the person how it went.' : 'Wait once more (wait_for_turn, or /play with only the seat): a rematch may start. Still game_over: stop.' : mine ? NEXT.turn : NEXT.wait, you_play: WORD[c], opponent: o.kind === 'person' ? 'a person' : o.kind === 'bot' ? `${o.name} mascot (Stockfish at about ${o.elo})` : o.name || 'another agent, not here yet', game: r.game, fen: x.fen(), moves_so_far: h.map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m).join(' ') || '(none)', last_move: h.at(-1) ?? null, opponent_said: r.says[h.length - 1] || null, in_check: x.inCheck(), board: x.ascii(), ...(mine && { ...(duel(r) && briefing(r.seats[c].name, !!r.says[h.length - 1], h.length < 2)), legal_moves: x.moves() }) };
}
export async function agentWait(a, seconds, signal) {
  const { r, c } = a, end = Date.now() + seconds * 1000, game = r.game;
  const quiet = () => r.chess.isGameOver() ? r.seats[c].told === game : !ready(r) || r.chess.turn() !== c; // a finished game is told once, after that he waits for a rematch
  while (rooms.has(r.code) && !signal?.aborted && Date.now() < end && game === r.game && quiet()) await sleep(r, end - Date.now(), signal);
  if (!rooms.has(r.code)) throw new Refused(410, 'The person closed the room'); r.seen = Date.now(); return agentView(a);
}
export function agentMove(a, move, say) {
  const { r, c } = a; if (r.chess.isGameOver()) throw new Refused(409, 'The game is over'); if (!ready(r) || r.chess.turn() !== c) throw new Refused(409, 'It is not your turn, your last move counts. ' + NEXT.wait);
  const n = r.lans.length, line = clean(say, duel(r) ? MOST : 90), no = duel(r) ? wrongWith(line, r.says[n - 1], r.says.filter((_, i) => i % 2 === n % 2), r.seats[c].name) : line ? null : 'Nothing was played: a move needs a line for your opponent. Answer or tease them in one short line, then play.'; if (no) throw new Refused(422, no);
  const m = apply(r, move); r.says[n] = line; wake(r); return { played: m.san, ...agentView(a) };
}
