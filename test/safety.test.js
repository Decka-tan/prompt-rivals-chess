// The doors to the outside: who is who behind a proxy, how much one address may ask, hostile input, and tables that survive a restart.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const DATA = process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'rivals-')); Object.assign(process.env, { CLIENT_IP_HEADER: 'cf-connecting-ip', PROXY_IP: '127.0.0.1', PUBLIC_HOST: 'chess.test', FRONT_KEY: '', OPEN_TO_ALL: '1' });
const { handle } = await import('../server/app.js'), { LIMITS, ipOf, keyOf } = await import('../server/limits.js'), rooms = await import('../server/rooms.js'), arena = await import('../server/arena.js'), store = await import('../server/store.js'), { rest } = await import('../server/bots.js');
let srv, port;
before(async () => { srv = createServer(async (q, s) => { if (!(await handle(q, s))) { s.writeHead(404); s.end(); } }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); port = srv.address().port; });
after(() => { rest(); srv.closeAllConnections(); srv.close(); rmSync(DATA, { recursive: true }); });
let home = 1; const fresh = () => `10.0.${home >> 8}.${home++ & 255}`;
const send = (path, body, { ip = fresh(), ...headers } = {}) => new Promise((ok, no) => { const d = typeof body === 'string' ? body : JSON.stringify(body), q = request({ port, host: '127.0.0.1', path, method: 'POST', headers: { host: 'chess.test', 'content-type': 'application/json', 'cf-connecting-ip': ip, 'content-length': Buffer.byteLength(d), ...headers } }, s => { let x = ''; s.on('data', c => x += c); s.on('end', () => ok({ s: s.statusCode, j: JSON.parse(x || '{}') })); }); q.on('error', no); q.end(d); });

test('an address: IPv4 as it is, IPv6 by its /64, nonsense is nobody', () => {
  assert.equal(keyOf('::ffff:1.2.3.4'), '1.2.3.4'); assert.equal(keyOf('2001:db8:0:1::5'), keyOf('2001:0db8:0:1:ffff:1:2:3')); assert.notEqual(keyOf('2001:db8:0:1::5'), keyOf('2001:db8:0:2::5')); for (const x of ['1.2.3.4, 5.6.7.8', '999.1.1.1', '', null, 'x'.repeat(9000)]) assert.equal(keyOf(x), '?');
});
test('the header of the proxy counts only when the proxy sent it', () => {
  const q = (peer, h) => ipOf({ socket: { remoteAddress: peer }, headers: { 'cf-connecting-ip': h } });
  assert.equal(q('127.0.0.1', '9.9.9.9'), '9.9.9.9'); assert.equal(q('::ffff:127.0.0.1', '9.9.9.9'), '9.9.9.9'); assert.equal(q('8.8.8.8', '9.9.9.9'), '8.8.8.8', 'somebody else cannot choose an address'); assert.equal(q('127.0.0.1', 'a, b'), '127.0.0.1');
});
test('one address: wrong codes, open tables and open waits have an end, the neighbour goes on', async () => {
  const old = { ...LIMITS }, ip = fresh(); Object.assign(LIMITS, { TABLES: 3, WAITS: 2 });
  try {
    const l = []; for (let i = 0; i < 3; i++) l.push((await send(i % 2 ? '/api/open' : '/api/arena/open', {}, { ip })).j); assert.equal((await send('/api/arena/open', {}, { ip })).s, 429); assert.equal((await send('/api/arena/open', {})).s, 200);
    assert.equal((await send('/api/arena/close', l[0], { ip })).s, 200); assert.equal((await send('/api/arena/open', {}, { ip })).s, 200, 'closing one makes room');
    const stay = [0, 1].map(() => send('/api/wait', { ...l[1], seen: 0 }, { ip })); await new Promise(r => setTimeout(r, 100)); assert.equal((await send('/api/wait', { ...l[1], seen: 0 }, { ip })).s, 429); assert.equal((await send('/api/wait', { ...l[1], seen: -1 })).s, 200);
    await send('/api/restart', l[1]); for (const r of await Promise.all(stay)) assert.equal(r.s, 200); assert.equal((await send('/api/wait', { ...l[1], seen: -1 }, { ip })).s, 200, 'and is free again');
  } finally { Object.assign(LIMITS, old); }
  const bad = fresh(); for (let i = 0; i < 20; i++) assert.equal((await send('/api/arena/wait', { code: 'AAAAA' + i }, { ip: bad })).s, 404); assert.equal((await send('/api/arena/wait', { code: 'AAAAAA' }, { ip: bad })).s, 429); assert.equal((await send('/api/arena/wait', { code: 'AAAAAA' })).s, 404);
  LIMITS.REQUESTS = 5; try { const many = fresh(); for (let i = 0; i < 5; i++) assert.equal((await send('/api/standings', {}, { ip: many })).s, 200); assert.equal((await send('/api/standings', {}, { ip: many })).s, 429); } finally { LIMITS.REQUESTS = old.REQUESTS; }
});
test('hostile input is refused, never a server error, and nothing leaks', async () => {
  const a = (await send('/api/arena/open', { format: 'cup' })).j, r = (await send('/api/open', {})).j, evil = [null, 0, -1, 1e999, true, '', 'é'.repeat(32), '\u{1F600}'.repeat(8), 'x'.repeat(32), [], {}, { toString: 1 }, { length: 32 }, ['a'], '__proto__', 'constructor', '../../etc/passwd', '\0', '<script>'];
  for (const v of evil) {
    for (const [p, b] of [['open', { format: v, time: v }], ['open', { format: v }], ['join', { code: v, name: v }], ['wait', { code: v, seen: v }], ['bot', { ...a, foe: v, elo: v }], ['tune', { ...a, id: v, elo: v }], ['kick', { ...a, id: v }], ['close', { code: a.code, key: v }], ['move', { code: a.code, token: v, match: v, move: v, count: v }], ['decide', { ...a, match: v, lost: v }]]) { const x = await send('/api/arena/' + p, b); assert.ok(x.s >= 400 && x.s < 500, `${p} ${JSON.stringify(v)} ${x.s}`); assert.ok(!JSON.stringify(x.j).includes(a.key)); }
    for (const [p, b] of [['open', { white: v, black: v }], ['wait', { code: v, key: v }], ['wait', { code: r.code, key: v }], ['move', { ...r, move: v, count: v }]]) { const x = await send('/api/' + p, b); assert.ok(x.s >= 400 && x.s < 500, `${p} ${JSON.stringify(v)} ${x.s}`); }
    const j = await send('/api/arena/join', { code: a.code, name: v, face: v }); if (j.s === 200) { const s = (await send('/api/arena/wait', { code: a.code, seen: -1 })).j, p = s.players.at(-1); assert.ok(p.name && [...p.name].length <= 21 && typeof p.face === 'string' && !JSON.stringify(s).includes(j.j.token)); await send('/api/arena/kick', { ...a, id: j.j.id }); } else assert.ok(j.s < 500);
  }
  const t = (await send('/api/arena/join', { code: a.code, name: 'a' + '\u0301'.repeat(500) + '\u202e\nb' })).j; const n = (await send('/api/arena/wait', { code: a.code, seen: -1 })).j.players.find(p => p.id === t.id).name; assert.equal(n, 'a\u0301\u0301 b');
  assert.equal((await send('/api/open', '[1]')).s, 400); assert.equal((await send('/api/open', '{')).s, 400); assert.equal((await send('/api/open', {}, { host: 'chess.test.evil.com' })).s, 403); assert.equal((await send('/api/open', {}, { origin: 'https://evil.com' })).s, 403); assert.equal((await send('/api/open', {}, { origin: 'null' })).s, 403); assert.equal((await send('/api/open', {}, { 'content-type': 'text/plain' })).s, 415);
  assert.equal((await send('/api/arena/__proto__', a)).s, 404); assert.equal((await send('/api/arena/constructor', a)).s, 404); assert.equal((await send('/api/open', { x: 'y'.repeat(20000) })).s, 413);
});
test('a restart: tables, seats, moves and clocks come back, the file is private, a broken one is skipped', async () => {
  const a = arena.open({ format: 'duel', time: '3|2' }), w = arena.join(a.code, { name: 'W' }), b = arena.join(a.code, { name: 'B' }); arena.start(arena.asHost(a.code, a.key)); const go = (t, move, count) => arena.move(arena.asPlayer(a.code, t.token), { match: 1, move, count }); go(w, 'e2e4', 0); go(b, 'e7e5', 1); go(w, 'g1f3', 2);
  const r = rooms.open({}), s = rooms.join(r.code, 'Claude'); rooms.playerMove(rooms.asPlayer(r.code, r.key), 'd2d4', 0); store.save(); const file = join(DATA, 'tables.json'); assert.equal(statSync(file).mode & 0o777, 0o600);
  const all = JSON.parse(readFileSync(file, 'utf8')); all.arenas.push({ code: 'ZZZZZZ' }, null, { ...all.arenas.at(-1), code: 'ZZZZZ2', matches: [{ lans: ['e2e5'] }] }); writeFileSync(file, JSON.stringify(all));
  arena.close(arena.find(a.code)); rooms.close(rooms.asPlayer(r.code, r.key)); assert.throws(() => arena.find(a.code)); const n = store.load(); assert.ok(n >= 2);
  const v = arena.view(arena.find(a.code)), m = v.matches[0]; assert.deepEqual(m.moves, ['e2e4', 'e7e5', 'g1f3']); assert.ok(m.clock.b > 178 && m.clock.w > 178 && m.clock.wait > 3, 'nobody pays for the restart'); go(b, 'b8c6', 3); go(w, 'f1b5', 4); assert.equal(arena.view(arena.find(a.code)).matches[0].moves.length, 5);
  assert.equal(rooms.agentMove(rooms.asAgent(s.seat), 'd5', 'hi').played, 'd5'); assert.throws(() => arena.find('ZZZZZ2')); arena.close(arena.find(a.code));
});
test('mascots do not think while nobody looks', async () => {
  const c = arena.open({ format: 'duel' }), a = arena.asHost(c.code, c.key); arena.addBot(a, { foe: 'qwen', elo: 100 }); arena.addBot(a, { foe: 'glm', elo: 100 }); a.seen = Date.now() - 120e3; arena.start(a); await new Promise(r => setTimeout(r, 2500)); assert.equal(a.matches[0].lans.length, 0); assert.equal(a.matches[0].idle, true);
  let v = arena.view(arena.find(c.code)); for (const end = Date.now() + 15e3; !v.matches[0].moves.length && Date.now() < end;) { await arena.wait(arena.find(c.code), v.version); v = arena.view(a); } assert.ok(v.matches[0].moves.length > 0, 'somebody came back'); arena.close(a);
});
