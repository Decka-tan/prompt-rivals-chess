// Tournaments: people over HTTP, a real MCP client and mascots in one cup, the clocks, the table, and bad requests.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Chess } from 'chess.js';
const DATA = process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'rivals-'));
const { handle } = await import('../server/app.js'), { PACE, pairings, seeds } = await import('../server/arena.js'), { rest } = await import('../server/bots.js');
Object.assign(PACE, { SHOW: 0, TAKE: 0, REST: 20, THINK: 1 });
(await import('../server/limits.js')).LIMITS.REQUESTS = 1e6; // mascots at this speed can play a very long game; the limit itself is tested in safety.test.js
let srv, base;
before(async () => { srv = createServer(async (q, s) => { if (!(await handle(q, s))) { s.writeHead(404); s.end(); } }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => { rest(); srv.closeAllConnections(); srv.close(); rmSync(DATA, { recursive: true }); });
const raw = async (what, body, headers = {}) => { const r = await fetch(`${base}/api/arena/${what}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { status: r.status, j: await r.json() }; };
const post = async (what, body) => { const r = await raw(what, body); assert.equal(r.status, 200, `${what} ${JSON.stringify(r.j)}`); return r.j; };
const ai = async () => { const c = new Client({ name: 't', version: '1' }); await c.connect(new StreamableHTTPClientTransport(new URL(base + '/mcp'))); return { c, call: async (name, args) => { const r = await c.callTool({ name, arguments: name === 'play_move' ? { seconds: 0, say: 'ha', ...args } : args }); const t = r.content[0].text; return r.isError ? { error: t } : JSON.parse(t); } }; };
const until = async (code, ok, ms = 20000) => { let v = await post('wait', { code, seen: -1 }); const end = Date.now() + ms; while (!ok(v)) { assert.ok(Date.now() < end, 'waited too long: ' + JSON.stringify(v).slice(0, 600)); v = await post('wait', { code, seen: v.version }); } return v; };
const pause = ms => new Promise(r => setTimeout(r, ms));
/** white = who plays white, moves in from-to */
const play = async (code, match, people, line) => { let n = 0; for (const mv of line.split(' ')) { const m = (await post('wait', { code, seen: -1 })).matches.find(m => m.id === match), id = m[n % 2 ? 'b' : 'w']; await post('move', { code, token: people.find(p => p.id === id).token, match, move: mv, count: n++ }); } };
const FOOL = 'f2f3 e7e5 g2g4 d8h4', DRAW = 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8'; // black mates; three times the same position

test('the plan: 1 and 2 meet in the final at the earliest, everybody meets everybody once', () => {
  assert.deepEqual(seeds(8), [1, 8, 4, 5, 2, 7, 3, 6]);
  for (let n = 2; n <= 8; n++) { const ids = Array.from({ length: n }, (_, i) => i + 1), all = pairings(ids).flat(); assert.equal(all.length, n * (n - 1) / 2); assert.equal(new Set(all.map(p => [...p].sort().join())).size, all.length); for (const row of pairings(ids)) assert.equal(new Set(row.flat()).size, row.length * 2); for (const id of ids) { const w = all.filter(p => p[0] === id).length, b = all.filter(p => p[1] === id).length; assert.ok(Math.abs(w - b) <= 2, `${n}: ${id} ${w}/${b}`); } }
});
test('a duel of two people: draw offers, a move says no, resigning, then once more with other colours', async () => {
  const { code, key } = await post('open', { format: 'duel' }), a = await post('join', { code: code.toLowerCase(), name: 'Rani\u202e\n' }), b = await post('join', { code, name: 'rani', face: 'glm' });
  let v = await post('start', { code, key }); assert.deepEqual(v.players.map(p => p.name), ['Rani', 'rani 2']); assert.ok(!JSON.stringify(v).includes(a.token) && !JSON.stringify(v).includes(key), 'secrets stay secret');
  const m = v.matches[0], me = t => ({ code, token: t, match: m.id }); assert.deepEqual([m.w, m.b, m.state], [a.id, b.id, 'live']);
  assert.equal((await raw('move', { ...me(b.token), move: 'e7e5', count: 0 })).status, 409); assert.equal((await raw('move', { ...me(a.token), move: 'e2e5', count: 0 })).status, 422);
  await post('move', { ...me(a.token), move: 'e2e4', count: 0 }); assert.equal((await post('move', { ...me(a.token), move: 'e2e4', count: 0 })).matches[0].moves.length, 1, 'sent twice, played once');
  v = await post('draw', me(a.token)); assert.equal(v.matches[0].offer, 'w'); v = await post('move', { ...me(b.token), move: 'e7e5', count: 1 }); assert.equal(v.matches[0].offer, null);
  await post('draw', me(b.token)); v = await post('resign', me(a.token)); assert.deepEqual([v.state, v.matches[0].why, v.matches[0].top, v.champion], ['over', 'resign', 'b', b.id]);
  v = await post('again', { code, key }); assert.equal(v.state, 'lobby'); v = await post('start', { code, key }); assert.equal(v.matches[0].w, b.id, 'colours changed');
  const m2 = { code, match: v.matches[0].id }; await post('draw', { ...m2, token: a.token }); v = await post('draw', { ...m2, token: b.token }); assert.deepEqual([v.matches[0].why, v.champion], ['agreed', null]); await post('close', { code, key }); assert.equal((await raw('wait', { code, seen: 0 })).status, 404);
});
test('a cup of five: byes, a draw is played again, Black goes through in the third game, and it ends with one champion', async () => {
  const { code, key } = await post('open', { format: 'cup', show: false }), p = []; for (const n of ['A', 'B', 'C', 'D', 'E']) p.push(await post('join', { code, name: n }));
  let v = await post('start', { code, key }); assert.deepEqual(v.rounds.map(r => r.length), [4, 2, 2]); const first = v.matches.filter(m => m.round === 0); assert.equal(first.filter(m => m.why === 'bye').length, 3); const m = first.find(m => m.state === 'live'), b0 = m.b;
  await play(code, m.id, p, DRAW); v = await until(code, v => v.matches.find(x => x.id === m.id).state === 'live'); let x = v.matches.find(x => x.id === m.id); assert.equal(x.w, b0, 'other colours'); assert.equal(x.games[0].why, 'draw');
  await play(code, m.id, p, DRAW); await until(code, v => v.matches.find(x => x.id === m.id).no === 3 && v.matches.find(x => x.id === m.id).state === 'live'); await play(code, m.id, p, DRAW);
  v = await until(code, v => v.matches.filter(m => m.round === 1 && m.state === 'live').length === 2); x = v.matches.find(x => x.id === m.id); assert.deepEqual([x.top, x.games.length, x.b], ['b', 3, b0]); assert.ok(v.matches.some(m => m.round === 1 && [m.w, m.b].includes(b0)), 'the winner climbs');
  for (const m of v.matches.filter(m => m.round === 1)) await play(code, m.id, p, FOOL); v = await until(code, v => v.matches.at(-1).state === 'live'); const last = v.matches.at(-1), third = v.matches.find(m => m.bronze), lost = v.matches.filter(m => m.round === 1).map(m => m.w); assert.deepEqual([third.w, third.b], lost, 'both semifinal losers play for third place'); assert.equal(v.podium, null);
  await play(code, third.id, p, FOOL); await play(code, last.id, p, FOOL); v = await until(code, v => v.state === 'over'); assert.equal(v.champion, last.b); assert.deepEqual(v.podium, [last.b, last.w, third.b]);
});
test('a league: points and order', async () => {
  const { code, key } = await post('open', { format: 'league', show: false }), p = []; for (const n of ['A', 'B', 'C']) p.push(await post('join', { code, name: n })); let v = await post('start', { code, key }); assert.equal(v.matches.length, 3);
  for (let i = 0; i < 3; i++) { v = await until(code, v => v.matches.some(m => m.state === 'live')); const m = v.matches.find(m => m.state === 'live'); await play(code, m.id, p, i ? FOOL : DRAW); }
  v = await until(code, v => v.state === 'over'); assert.equal(v.table.reduce((s, r) => s + r.points, 0), 3); assert.equal(v.champion, v.table[0].id); assert.deepEqual(v.podium, v.table.map(r => r.id)); assert.ok(v.table.every((r, i, l) => !i || r.points <= l[i - 1].points)); assert.ok(v.table.every(r => r.played === 2));
});
test('the clock: the first moves are free, then time runs out and the other one wins', async () => {
  const { code, key } = await post('open', { format: 'duel', time: 'm10' }), p = [await post('join', { code, name: 'A' }), await post('join', { code, name: 'B' })]; await post('start', { code, key }); await play(code, 1, p, 'e2e4 e7e5'); let v = await post('wait', { code, seen: -1 });
  assert.ok(v.matches[0].clock.w <= 10 && v.matches[0].clock.w > 9); await pause(1200); v = await post('wait', { code, seen: -1 }); assert.ok(v.matches[0].clock.w < 9.2); v = await until(code, v => v.state === 'over', 12000); assert.deepEqual([v.matches[0].why, v.matches[0].lost, v.matches[0].top, v.matches[0].clock.w], ['time', 'w', 'b', 0]);
});
test('a person, an agent and two mascots play a whole cup', async () => {
  const { code, key } = await post('open', { format: 'cup', time: '1|0', show: true }), a = await ai(), human = await post('join', { code, name: 'Daf' }), s = await a.call('join_game', { code, name: 'Agen' }); assert.equal(s.status, 'waiting_for_match');
  await post('bot', { code, key, foe: 'qwen', name: 'Flash', elo: 100 }); await post('bot', { code, key, foe: 'glm', name: 'GLM', elo: 400 }); await post('start', { code, key });
  const agent = (async () => { for (;;) { const t = await a.call('wait_for_turn', { seat: s.seat, seconds: 20 }); if (t.error || t.status === 'tournament_over') return t; if (t.status === 'your_turn') await a.call('play_move', { seat: s.seat, move: t.legal_moves.find(m => m.includes('#')) || t.legal_moves.find(m => m.includes('x')) || t.legal_moves[t.moves_so_far.length % t.legal_moves.length], say: 'jalan' }); } })();
  const v = await until(code, v => { for (const m of v.matches) if (m.state === 'live' && (m.w === human.id || m.b === human.id)) { const c = new Chess(); for (const x of m.moves) c.move({ from: x.slice(0, 2), to: x.slice(2, 4), promotion: x[4] }); if (m[c.turn()] === human.id) raw(m.moves.length > 8 ? 'resign' : 'move', { code, token: human.token, match: m.id, move: c.moves({ verbose: true })[0].lan, count: m.moves.length }); } return v.state === 'over'; }, 100000);
  assert.ok(v.champion); assert.equal(v.matches.length, 4); assert.equal(new Set(v.podium).size, 3); assert.equal(v.podium[0], v.champion); assert.ok(v.matches.every(m => m.state === 'done')); const end = await agent; assert.equal(end.status, 'tournament_over'); assert.ok(end.champion); await a.c.close();
});
test('somebody who leaves loses, and the cup goes on', async () => {
  const { code, key } = await post('open', { format: 'cup', show: false }), p = []; for (const n of ['A', 'B', 'C', 'D']) p.push(await post('join', { code, name: n })); let v = await post('start', { code, key }); const m = v.matches[0], out = p.find(x => x.id === m.w); await post('leave', { code, token: out.token });
  v = await post('wait', { code, seen: -1 }); assert.deepEqual([v.matches[0].why, v.matches[0].top], ['gone', 'b']); v = await post('decide', { code, key, match: 2, lost: 'b' }); v = await until(code, v => v.matches[3].state === 'live'); assert.deepEqual([v.matches[3].w, v.matches[3].b], [m.b, v.matches[1].w]);
  assert.deepEqual([v.matches[2].bronze, v.matches[2].state, v.matches[2].why, v.matches[2].top], [true, 'done', 'gone', 'b'], 'who left does not get third place');
});
test('a cup of three: the one who lost the semifinal is third', async () => {
  const { code, key } = await post('open', { format: 'cup', show: false }), p = []; for (const n of ['A', 'B', 'C']) p.push(await post('join', { code, name: n })); let v = await post('start', { code, key }); assert.equal(v.matches.length, 3);
  const semi = v.matches.find(m => m.state === 'live'); await play(code, semi.id, p, FOOL); v = await until(code, v => v.matches[2].state === 'live'); const last = v.matches[2]; await play(code, last.id, p, FOOL); v = await until(code, v => v.state === 'over'); assert.deepEqual(v.podium, [last.b, last.w, semi.w]);
});
test('an avatar travels as one short word, a mascot can get another strength', async () => {
  const { code, key } = await post('open', { format: 'cup' }); for (const [name, face, want] of [['A', 'you:8775', 'you:8775'], ['B', 'you:9000', 'you:0262'], ['C', 'you:0000"><img>', 'you:0262'], ['D', ['you:1111'], 'you:0262']]) { await post('join', { code, name, face }); assert.equal((await post('wait', { code, seen: -1 })).players.at(-1).face, want); }
  await post('bot', { code, key, foe: 'claude', name: 'Fable', elo: 2375 }); let v = await post('bot', { code, key, foe: 'claude', name: 'Opus', elo: 1400 }); const [f, o] = v.players.slice(-2); v = await post('tune', { code, key, id: f.id, name: 'Opus', elo: 1400 }); assert.deepEqual(v.players.find(p => p.id === f.id), { ...f, name: 'Opus 2', elo: 1400 });
  v = await post('tune', { code, key, id: o.id, name: 'Opus', elo: 1400 }); assert.equal(v.players.find(p => p.id === o.id).name, 'Opus', 'its own name is free for itself');
  for (const b of [{ id: 1, elo: 500 }, { id: f.id, elo: 9999 }, { id: f.id, elo: '500' }, { id: '__proto__', elo: 500 }, {}]) assert.equal((await raw('tune', { code, key, ...b })).status, 422, JSON.stringify(b)); assert.equal((await raw('tune', { code, key: 'x', id: f.id, elo: 500 })).status, 403); await post('start', { code, key }); assert.equal((await raw('tune', { code, key, id: f.id, elo: 500 })).status, 409); await post('close', { code, key });
});
test('bad requests are refused', async () => {
  for (const bad of [{ format: 'x' }, { format: ['cup'] }, { format: '__proto__' }, { time: '9|9' }, { time: 5 }]) assert.equal((await raw('open', bad)).status, 422, JSON.stringify(bad));
  const { code, key } = await post('open', { format: 'duel' }), a = await post('join', { code, name: '<img src=x onerror=1>'.repeat(9), face: '__proto__' }); let v = await post('wait', { code, seen: -1 }); assert.ok(v.players[0].name.length <= 18); assert.equal(v.players[0].face, 'you:0262');
  assert.equal((await raw('start', { code, key })).status, 409, 'alone'); for (const k of [undefined, 'x', a.token, [key], { length: key.length }]) assert.equal((await raw('start', { code, key: k })).status, 403);
  for (const b of [{ foe: '__proto__', elo: 400 }, { foe: 'qwen', elo: '400' }, { foe: 'qwen', elo: 1e9 }, { foe: 'qwen', elo: NaN }, {}]) assert.equal((await raw('bot', { code, key, ...b })).status, 422);
  await post('bot', { code, key, foe: 'qwen', elo: 100 }); assert.equal((await raw('join', { code, name: 'C' })).status, 409, 'full'); await post('start', { code, key });
  assert.equal((await raw('move', { code, token: 'x', match: 1, move: 'e2e4', count: 0 })).status, 403); assert.equal((await raw('move', { code, token: key, match: 1, move: 'e2e4', count: 0 })).status, 403, 'the host key is not a seat');
  for (const match of [9, '1', null, { id: 1 }]) assert.equal((await raw('move', { code, token: a.token, match, move: 'e2e4', count: 0 })).status, 422); for (const move of ['__proto__', '', null, { from: 'e2', to: 'e4' }, ['e2e4', 1]]) assert.equal((await raw('move', { code, token: a.token, match: 1, move, count: 0 })).status, 422, String(move));
  assert.equal((await raw('draw', { code, token: a.token, match: 1 })).status, 409, 'a mascot does not agree to draws'); assert.equal((await raw('kick', { code, key, id: a.id })).status, 409); assert.equal((await raw('decide', { code, key, match: 1, lost: 'x' })).status, 422);
  assert.equal((await raw('constructor', { code, key })).status, 404); assert.equal((await raw('open', {}, { origin: 'https://evil.example' })).status, 403); await post('close', { code, key });
  let blocked = 0; for (let i = 0; i < 25; i++) if ((await raw('wait', { code: 'AAAAA' + 'BCDEF'[i % 5], seen: 0 })).status === 429) blocked++; assert.ok(blocked > 0);
});
