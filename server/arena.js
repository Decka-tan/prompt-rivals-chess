// Tournaments for people, agents and mascots together. duel = one game, cup = knock-out, league = everybody against everybody.
// The server owns the rules, the clocks and the schedule. Anybody with the code can watch; a token is needed to play and the key to run it.
import { Chess } from 'chess.js';
import { BOTS, NEXT, Refused, clean, freeCode, holdCode, newCode, same, token } from './rooms.js';
import { botMove } from './bots.js';
import { record } from './standings.js';
import { TIMES, canWin, newClock, press, running, timeOf } from '../src/clock.js';

export const FORMATS = { duel: 2, cup: 16, league: 8 }; // most players
const AVATAR = /^you:[0-8][0-7][0-7][0-5]$/; // src/avatar.js
const MAX = +process.env.MAX_TABLES || 300, IDLE = 3600e3, ALONE = 60e3, WORD = { w: 'white', b: 'black' }, other = c => c === 'w' ? 'b' : 'w';
/** Milliseconds. FIRST = to make the first move, LONG = one move without a clock, SHOW / TAKE = the picture needs this long, so nobody's clock runs, REST = between two games of a show */
export const PACE = { FIRST: 90e3, LONG: 600e3, SHOW: 1100, TAKE: 3400, REST: 14e3, THINK: 900 };
const arenas = new Map();
const wake = a => { a.version++; for (const f of [...a.waiting]) f(); a.waiting.clear(); };
const sleep = (a, ms, signal) => new Promise(res => { const end = () => { clearTimeout(t); a.waiting.delete(end); signal?.removeEventListener('abort', end); res(); }, t = setTimeout(end, ms); a.waiting.add(end); signal?.addEventListener('abort', end); });
const drop = a => { arenas.delete(a.code); freeCode(a.code); clearTimeout(a.pause); for (const m of a.matches) clearTimeout(m.timer); wake(a); };
setInterval(() => { for (const a of arenas.values()) if (Date.now() - a.seen > IDLE) drop(a); }, 60e3).unref();

// ---------- lobby
const oneOf = (v, l, what) => { if (typeof v !== 'string' || !l.includes(v)) throw new Refused(422, `Unknown ${what}`); return v; };
export function open({ format = 'cup', time = 'off', show = true } = {}) {
  oneOf(format, Object.keys(FORMATS), 'format'); oneOf(time, TIMES.map(t => t.id), 'time'); if (arenas.size >= MAX) throw new Refused(503, 'Too many tournaments');
  const a = { code: newCode(), key: token(), format, time, show: show !== false, state: 'lobby', players: [], rounds: [], matches: [], champion: null, edition: 1, version: 0, waiting: new Set(), seen: Date.now(), nextId: 1, pause: null }; arenas.set(a.code, a); return { code: a.code, key: a.key };
}
export const has = code => arenas.has(clean(code, 12).toUpperCase());
export const find = code => { const a = arenas.get(clean(code, 12).toUpperCase()); if (!a) throw new Refused(404, 'No such tournament'); a.seen = Date.now(); stir(a); return a; };
export const asHost = (code, key) => { const a = find(code); if (!same(key, a.key)) throw new Refused(403, 'Wrong key'); return a; };
export function asPlayer(code, tok) { const a = find(code), p = a.players.find(p => p.token && same(tok, p.token)); if (!p) throw new Refused(403, 'Wrong seat'); return { a, p }; }
const free = (a, base, self) => { let name = base; for (let n = 2; a.players.some(o => o !== self && o.name.toLowerCase() === name.toLowerCase()); n++) name = `${base} ${n}`; return name; };
function sit(a, p) {
  if (a.state !== 'lobby') throw new Refused(409, 'It has already started'); if (a.players.length >= FORMATS[a.format]) throw new Refused(409, 'Every seat is taken');
  p.name = free(a, p.name); p.id = a.nextId++; a.players.push(p); wake(a); return p;
}
export function join(code, { name, face } = {}) { const a = find(code), p = sit(a, { kind: 'person', name: clean(name, 18) || 'Player', face: typeof face === 'string' && (Object.hasOwn(BOTS, face) || AVATAR.test(face)) ? face : 'you:0262', token: token() }); return { code: a.code, id: p.id, token: p.token }; }
export function addBot(a, { foe, name, elo } = {}) { if (typeof foe !== 'string' || !Object.hasOwn(BOTS, foe) || !Number.isInteger(elo) || elo < 100 || elo > 2500) throw new Refused(422, 'Unknown mascot'); sit(a, { kind: 'bot', name: clean(name, 18) || BOTS[foe], face: foe, elo }); return view(a); }
/** Another strength for a mascot that already sits there */
export function tune(a, { id, name, elo } = {}) { if (a.state !== 'lobby') throw new Refused(409, 'It has already started'); const p = a.players.find(p => p.id === id && p.kind === 'bot'); if (!p || !Number.isInteger(elo) || elo < 100 || elo > 2500) throw new Refused(422, 'Unknown mascot'); p.elo = elo; p.name = free(a, clean(name, 18) || BOTS[p.face], p); wake(a); return view(a); }
export function kick(a, id) { if (a.state !== 'lobby') throw new Refused(409, 'It has already started'); const i = a.players.findIndex(p => p.id === id); if (i < 0) throw new Refused(422, 'No such player'); a.players.splice(i, 1); wake(a); return view(a); }
export function leave({ a, p }) { if (a.state === 'lobby') kick(a, p.id); else { p.gone = true; for (const m of a.matches) if (m.state === 'live') for (const c of ['w', 'b']) if (m[c] === p.id) finish(a, m, { why: 'gone', lost: c, top: other(c) }); next(a); wake(a); } return { ok: true }; }
export const close = a => { drop(a); return { ok: true }; };

// ---------- the schedule
const match = (a, round, w, b, from) => { const m = { id: a.matches.length + 1, round, w, b, from, state: 'wait', games: [], says: [], top: null, why: null, lost: null, offer: null, clock: null, since: 0, timer: null, chess: new Chess(), lans: [], sans: [], no: 0 }; a.matches.push(m); return m; };
/** Who meets whom in the first round of a cup of n (2, 4, 8, 16), so that 1 and 2 can only meet in the final */
export const seeds = n => { let l = [1]; while (l.length < n) l = l.flatMap(s => [s, l.length * 2 + 1 - s]); return l; };
/** Every pair once; odd numbers rest in turn. Colours alternate as well as they can. */
export function pairings(ids) { const l = ids.length % 2 ? [...ids, null] : [...ids], n = l.length, out = []; for (let r = 0; r < n - 1; r++) { const row = []; for (let i = 0; i < n / 2; i++) { const x = l[i], y = l[n - 1 - i]; if (x !== null && y !== null) row.push((i ? i % 2 : r % 2) ? [y, x] : [x, y]); } out.push(row); l.splice(1, 0, l.pop()); } return out; }
export function start(a) {
  if (a.state !== 'lobby') throw new Refused(409, 'It has already started'); const n = a.players.length; if (n < 2) throw new Refused(409, 'Two players at least'); a.matches = []; a.rounds = [];
  const ids = a.players.map(p => p.id);
  if (a.format === 'duel') a.rounds.push([match(a, 0, ...(a.edition % 2 ? ids : [ids[1], ids[0]])).id]);
  else if (a.format === 'league') pairings(ids).forEach((row, r) => a.rounds.push(row.map(([w, b]) => match(a, r, w, b).id)));
  else {
    // the strongest are kept apart: mascots by ELO, everybody else in the order they came, spread between them
    let size = 2; while (size < n) size *= 2; const rank = [...a.players].sort((x, y) => (y.elo ?? 1500) - (x.elo ?? 1500)).map(p => p.id), order = seeds(size).map(s => rank[s - 1] ?? null); let row = [];
    for (let i = 0; i < size; i += 2) row.push(match(a, 0, order[i], order[i + 1])); a.rounds.push(row.map(m => m.id));
    for (let r = 1; row.length > 1; r++) { const up = [], semis = row; if (row.length === 2 && n > 3) up.push(Object.assign(match(a, r, null, null, row.map(m => m.id)), { bronze: true })); /* the two who lost the semifinals play for third place, before the final */ for (let i = 0; i < semis.length; i += 2) up.push(match(a, r, null, null, [semis[i].id, semis[i + 1].id])); row = up.filter(m => !m.bronze); a.rounds.push(up.map(m => m.id)); }
    for (const id of a.rounds[0]) { const m = get(a, id); if (m.w === null || m.b === null) { m.state = 'done'; m.why = 'bye'; m.top = m.w === null ? 'b' : 'w'; climb(a, m); } }
  }
  a.state = 'live'; next(a, true); wake(a); return view(a);
}
const get = (a, id) => a.matches.find(m => m.id === id), who = (a, id) => a.players.find(p => p.id === id);
function climb(a, m) { for (const up of a.matches.filter(x => x.from?.includes(m.id))) up[up.from[0] === m.id ? 'w' : 'b'] = m[up.bronze ? other(m.top) : m.top]; }
/** First, second and third (as many as there are) once it is over */
export function podium(a) {
  if (a.state !== 'over' || a.format === 'duel') return null; if (a.format === 'league') return table(a).slice(0, 3).map(x => x.id);
  const last = a.matches.at(-1), third = a.matches.find(m => m.bronze), semi = a.matches.find(m => last.from?.includes(m.id) && m.why !== 'bye'); // three players: one semifinal had a bye, the loser of the other one is third
  return [last[last.top], last[other(last.top)], third ? third[third.top] : semi && semi[other(semi.top)]].filter(Boolean);
}
/** Starts what can start: everything of the round, or one game after the other for a show */
function next(a, first = false) {
  if (a.state !== 'live') return; const live = a.matches.filter(m => m.state === 'live'); if (a.show && live.length) return;
  for (const row of a.rounds) {
    const open = row.map(id => get(a, id)).filter(m => m.state !== 'done'); if (!open.length) continue; const ready = open.filter(m => m.state === 'wait');
    if (!ready.length) return; const go = () => { a.pause = null; for (const m of a.show ? ready.slice(0, 1) : ready) if (m.state === 'wait' && a.state === 'live') begin(a, m); wake(a); };
    if (first) go(); else if (!a.pause) { a.pause = setTimeout(go, PACE.REST); a.pause.unref(); a.resume = Date.now() + PACE.REST; } return;
  }
  a.state = 'over'; a.champion = a.format === 'league' ? table(a)[0].id : (m => m.top && m[m.top])(a.matches.at(-1)) || null; wake(a);
}
function begin(a, m) {
  Object.assign(m, { state: 'live', chess: new Chess(), lans: [], sans: [], idle: false, clock: newClock(a.time), says: [], offer: null, top: null, why: null, lost: null, no: m.no + 1, since: Date.now() }); const gone = ['w', 'b'].find(c => who(a, m[c])?.gone);
  if (gone) { finish(a, m, { why: 'gone', lost: gone, top: other(gone) }); next(a); return; } turn(a, m);
}
const plies = m => m.lans.length;
/** Mascots do not think for an empty room: their game stands still until somebody looks again */
const watched = a => a.waiting.size > 0 || Date.now() - a.seen < ALONE;
function stir(a) { for (const m of a.matches) if (m.idle) { m.idle = false; if (m.state === 'live') { m.since = Math.max(m.since, Date.now()); turn(a, m); } } }
/** Seconds the side to move has left before the clock (or our patience) decides */
function left(a, m) { const n = plies(m), side = m.clock && (timeOf(m.clock.id).move ? m.chess.turn() : running(m.clock, n)), full = side && n >= 2 ? m.clock[side] * 1000 : m.clock || n < 2 ? PACE.FIRST : PACE.LONG; return full - Math.max(0, Date.now() - m.since); }
function turn(a, m) { // somebody has to move: wait for it, or let the mascot think
  clearTimeout(m.timer); m.idle = false; if (who(a, m[m.chess.turn()]).kind === 'bot' && !watched(a)) { m.idle = true; return; } const n = plies(m), no = m.no, c = m.chess.turn(), here = () => m.state === 'live' && m.no === no && plies(m) === n;
  m.timer = setTimeout(() => { if (!here()) return; if (left(a, m) > 5) { turn(a, m); return; } const timed = m.clock && n >= 2; if (timed) m.clock[c] = 0; finish(a, m, { why: timed ? 'time' : 'gone', lost: c, top: timed && !canWin(m.chess, other(c)) ? null : other(c) }); next(a); wake(a); }, Math.max(0, left(a, m)) + Math.max(0, m.since - Date.now()) + 2); m.timer.unref();
  const p = who(a, m[c]); if (p.kind !== 'bot' || m.thinking === `${no}.${n}`) return; m.thinking = `${no}.${n}`;
  const pause = Math.max(0, m.since - Date.now()) + (m.clock && m.clock[c] < 20 ? 150 : PACE.THINK * (.6 + Math.random() * .8)); setTimeout(async () => { if (!here()) return; try { const mv = await botMove(m.chess, p.elo, m.clock && n >= 2 ? left(a, m) / 1000 : 600); if (here()) play(a, m, mv); } catch (e) { console.warn('mascot:', e.message); if (here()) { m.thinking = null; setTimeout(() => here() && turn(a, m), 2000).unref(); } } }, pause).unref();
}
function play(a, m, move, say) {
  const s = typeof move === 'string' ? clean(move, 10) : '', n = plies(m), c = m.chess.turn(), now = Date.now(); let v;
  if (m.clock && n >= 2) { m.clock[c] = Math.max(0, m.clock[c] - Math.max(0, now - m.since) / 1000); if (!m.clock[c]) { finish(a, m, { why: 'time', lost: c, top: canWin(m.chess, other(c)) ? other(c) : null }); next(a); wake(a); throw new Refused(409, 'Out of time'); } }
  try { v = m.chess.move(/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(s) ? { from: s.slice(0, 2), to: s.slice(2, 4), promotion: s[4] } : s); } catch { m.since = Math.max(m.since, now); throw new Refused(422, `Illegal move "${s}". Legal moves: ${m.chess.moves().join(' ')}`); }
  m.lans.push(v.lan); m.sans.push(v.san); if (m.clock && n >= 2) press(m.clock, c); m.says[n] = clean(say, 90); if (m.offer && m.offer !== c) m.offer = null; m.since = now + (v.captured ? PACE.TAKE : PACE.SHOW);
  if (m.chess.isGameOver()) { finish(a, m, { why: m.chess.isCheckmate() ? 'mate' : 'draw', lost: m.chess.isCheckmate() ? m.chess.turn() : null, top: m.chess.isCheckmate() ? c : null }); next(a); } else turn(a, m); wake(a); return v;
}
function finish(a, m, { why, lost, top }) {
  clearTimeout(m.timer); m.offer = null; const n = plies(m); Object.assign(m, { why, lost, top, state: 'done' }); m.games.push({ w: m.w, b: m.b, top, why, plies: n });
  const side = c => { const p = who(a, m[c]); return { kind: p.kind, name: p.name, elo: p.elo }; }; if (n >= 2) record(side('w'), side('b'), top === 'w' ? 1 : top === 'b' ? 0 : .5, n);
  if (a.format !== 'cup') return; // a cup needs a winner: once more with other colours, and in the third game a draw is enough for Black
  if (!top) { if (m.games.length >= 3) m.top = 'b'; else { [m.w, m.b] = [m.b, m.w]; m.state = 'wait'; return; } } climb(a, m);
}
/** League table: a win 1, a draw half. Then who beat the stronger ones (Sonneborn-Berger), then wins. */
export function table(a) {
  const t = a.players.map(p => ({ id: p.id, played: 0, w: 0, d: 0, l: 0, points: 0, sb: 0 })), by = id => t.find(x => x.id === id), done = a.matches.filter(m => m.state === 'done');
  for (const m of done) for (const c of ['w', 'b']) { const x = by(m[c]); x.played++; x[!m.top ? 'd' : m.top === c ? 'w' : 'l']++; x.points += !m.top ? .5 : m.top === c ? 1 : 0; }
  for (const m of done) for (const c of ['w', 'b']) by(m[c]).sb += by(m[other(c)]).points * (!m.top ? .5 : m.top === c ? 1 : 0); return t.sort((x, y) => y.points - x.points || y.sb - x.sb || y.w - x.w || x.id - y.id);
}
export function again(a) { if (a.state !== 'over') throw new Refused(409, 'It is not over yet'); a.players = a.players.filter(p => !p.gone); Object.assign(a, { state: 'lobby', champion: null, matches: [], rounds: [], edition: a.edition + 1 }); wake(a); return view(a); }

// ---------- what everybody may see
export function view(a) {
  const now = Date.now();
  return { version: a.version, code: a.code, format: a.format, time: a.time, show: a.show, state: a.state, edition: a.edition, max: FORMATS[a.format], champion: a.champion, podium: podium(a), rest: a.pause ? Math.max(0, a.resume - now) / 1000 : 0, players: a.players.map(({ id, kind, name, face, elo, gone }) => ({ id, kind, name, face, elo, gone: !!gone })), rounds: a.rounds, table: a.format === 'league' && a.state !== 'lobby' ? table(a) : null,
    matches: a.matches.map(m => { const n = plies(m), run = m.state === 'live' && m.clock && n >= 2, c = m.chess.turn(), used = Math.max(0, now - m.since) / 1000; return { id: m.id, round: m.round, bronze: !!m.bronze, w: m.w, b: m.b, from: m.from, state: m.state, no: m.no, top: m.top, why: m.why, lost: m.lost, offer: m.offer, games: m.games, moves: m.lans, says: m.says, clock: m.clock && { id: m.clock.id, w: m.clock.w, b: m.clock.b, ...(run && { [c]: Math.max(0, m.clock[c] - used) }), wait: run ? Math.max(0, m.since - now) / 1000 : 0 } }; }) };
}
export async function wait(a, seen, signal) { if (seen === a.version) await sleep(a, 20e3, signal); return view(a); }

// ---------- for server/store.js
export const dump = () => [...arenas.values()].map(({ waiting, pause, matches, ...a }) => ({ ...a, paused: !!pause, matches: matches.map(({ chess, sans, timer, thinking, ...m }) => m) }));
export function revive({ paused, ...x }) { // the moves are played again, so a file that makes no sense is refused
  if (arenas.has(x.code) || !/^[A-Z2-9]{6}$/.test(x.code) || !x.key || Date.now() - x.seen > IDLE) throw Error('old or broken tournament');
  const a = { ...x, waiting: new Set(), pause: null, matches: x.matches.map(m => { const chess = new Chess(); for (const l of m.lans) chess.move({ from: l.slice(0, 2), to: l.slice(2, 4), promotion: l[4] }); return { ...m, chess, sans: chess.history(), timer: null }; }) };
  holdCode(a.code); arenas.set(a.code, a); if (a.state !== 'live') return; for (const m of a.matches) if (m.state === 'live') { m.since = Date.now() + 5000; turn(a, m); } // five seconds to come back, nobody's clock runs
  next(a);
}

// ---------- a person's side
const mine = (a, p, id) => { const m = a.matches.find(m => m.id === id && (m.w === p.id || m.b === p.id)); if (!m) throw new Refused(422, 'Not your game'); return { m, c: m.w === p.id ? 'w' : 'b' }; };
export function move({ a, p }, { match, move, count }) {
  const { m, c } = mine(a, p, match), l = m.lans; if (l.length === count + 1 && l.at(-1) === move) return view(a); // the same request sent twice
  if (m.state !== 'live' || m.chess.turn() !== c || l.length !== count) throw new Refused(409, 'Not your turn'); play(a, m, move); return view(a);
}
export function resign({ a, p }, { match }) { const { m, c } = mine(a, p, match); if (m.state !== 'live') throw new Refused(409, 'The game is over'); finish(a, m, { why: 'resign', lost: c, top: other(c) }); next(a); wake(a); return view(a); }
export function draw({ a, p }, { match }) { // offering, and saying yes to an offer. A move says no
  const { m, c } = mine(a, p, match); if (m.state !== 'live') throw new Refused(409, 'The game is over'); if (who(a, m[other(c)]).kind !== 'person') throw new Refused(409, 'Only people can agree to a draw');
  if (m.offer === other(c)) { finish(a, m, { why: 'agreed', lost: null, top: null }); next(a); } else m.offer = c; wake(a); return view(a);
}
/** The host ends a game that is stuck */
export function decide(a, { match, lost }) { const m = a.matches.find(m => m.id === match); if (!m || m.state !== 'live' || !['w', 'b'].includes(lost)) throw new Refused(422, 'No such game'); finish(a, m, { why: 'gone', lost, top: other(lost) }); next(a); wake(a); return view(a); }

// ---------- an agent's side, for the same three tools as a room
export function joinAgent(code, name) { const a = find(code), p = sit(a, { kind: 'agent', name: clean(name, 18) || 'AI', token: token(), told: '' }); return { seat: `${a.code}.${p.token}`, ...agentView({ a, p }) }; }
export const asAgent = seat => { const [code, t] = String(seat ?? '').split('.'); return asPlayer(code || '', t); };
const gameOf = (a, p) => a.matches.find(m => m.state === 'live' && (m.w === p.id || m.b === p.id)), lastOf = (a, p) => a.matches.filter(m => m.games.some(g => g.w === p.id || g.b === p.id)).at(-1);
function result(a, p, m) { const g = m.games.at(-1), c = g.w === p.id ? 'w' : 'b'; return `${!g.top ? 'Draw' : g.top === c ? 'You won' : 'You lost'} against ${who(a, g[other(c)]).name} (${g.why}).`; }
export function agentView({ a, p }) {
  const m = gameOf(a, p), base = { tournament: { format: a.format, players: a.players.length, clock: a.time === 'off' ? 'none' : a.time.replace('|', ' minutes + ') + (a.time.includes('|') ? ' seconds' : '') } }, was = lastOf(a, p);
  if (!m) { if (was) p.told = `${was.id}.${was.games.length}`; const won = a.champion === p.id; return { status: a.state === 'over' ? 'tournament_over' : was ? 'match_over' : 'waiting_for_match', ...(was && { result: result(a, p, was) }), ...(a.state === 'over' && { champion: who(a, a.champion)?.name ?? null, you_are_champion: won }), next: a.state === 'over' ? 'Stop here.' : NEXT.wait + ' It answers when your next game starts or the tournament ends.', ...base }; }
  const c = m.w === p.id ? 'w' : 'b', x = m.chess, h = m.sans, my = x.turn() === c, o = who(a, m[other(c)]), t = view(a).matches.find(v => v.id === m.id).clock;
  return { status: my ? 'your_turn' : 'waiting_for_opponent', next: my ? NEXT.turn : NEXT.wait, you_play: WORD[c], opponent: o.kind === 'person' ? `${o.name}, a person` : o.kind === 'bot' ? `${o.name}, a mascot (engine at about ${o.elo})` : `${o.name}, an agent`, ...(t && { seconds_left: { you: Math.floor(t[c]), opponent: Math.floor(t[other(c)]) } }), fen: x.fen(), moves_so_far: h.map((s, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + s).join(' ') || '(none)', last_move: h.at(-1) ?? null, opponent_said: m.says[h.length - 1] || null, in_check: x.inCheck(), board: x.ascii(), ...(my && { legal_moves: x.moves() }), ...base };
}
export async function agentWait(s, seconds, signal) {
  const { a, p } = s, end = Date.now() + seconds * 1000, quiet = () => { const m = gameOf(a, p), was = lastOf(a, p); return m ? m.chess.turn() !== (m.w === p.id ? 'w' : 'b') : a.state !== 'over' && (!was || p.told === `${was.id}.${was.games.length}`); };
  while (arenas.has(a.code) && !signal?.aborted && Date.now() < end && quiet()) await sleep(a, end - Date.now(), signal); if (!arenas.has(a.code)) throw new Refused(410, 'The tournament was closed'); a.seen = Date.now(); return agentView(s);
}
export function agentMove(s, mv, say) { const { a, p } = s, m = gameOf(a, p); if (!m || m.chess.turn() !== (m.w === p.id ? 'w' : 'b')) throw new Refused(409, 'It is not your turn, your last move counts. ' + NEXT.wait); const v = play(a, m, mv, say); return { played: v.san, ...agentView(s) }; }
