// The room server: real MCP clients play whole games against a browser-like player, a mascot and each other, then bad requests are tried.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const DATA = process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'rivals-')); // results of tests stay out of the real standings
const { handle } = await import('../server/app.js');
const { rest } = await import('../server/bots.js');

let srv, base, port, lines = 0;
before(async () => { srv = createServer(async (q, s) => { if (!(await handle(q, s))) { s.writeHead(404); s.end(); } }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); port = srv.address().port; base = `http://127.0.0.1:${port}`; });
after(() => { rest(); srv.closeAllConnections(); srv.close(); rmSync(DATA, { recursive: true }); });
const post = async (path, body, headers = {}) => { const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return { status: r.status, j: await r.json() }; };
const ai = async () => { const c = new Client({ name: 't', version: '1' }); await c.connect(new StreamableHTTPClientTransport(new URL(base + '/mcp'))); return { c, call: async (name, args) => { const r = await c.callTool({ name, arguments: name === 'play_move' ? { seconds: 0, say: `My clock says it is ${++lines} past mating time, and yours has just stopped.`, ...args } : args }); const t = r.content[0].text; return r.isError ? { error: t } : JSON.parse(t); } }; };

test('an AI joins, talks, plays and gets mated', async () => {
  const { j: id } = await post('/api/open', {}), a = await ai();
  assert.deepEqual((await a.c.listTools()).tools.map(t => t.name).sort(), ['join_game', 'play_move', 'wait_for_turn']);
  assert.equal((await post('/api/move', { ...id, move: 'e2e4', count: 0 })).status, 409, 'nobody there yet');
  const s = await a.call('join_game', { code: id.code.toLowerCase(), name: 'Claude\u202e<b>\n' }); assert.equal(s.status, 'waiting_for_opponent'); assert.equal(s.you_play, 'black'); assert.equal(s.opponent, 'a person');
  const v = (await post('/api/wait', { ...id, seen: -1 })).j; assert.equal(v.ready, true); assert.equal(v.seats.b.name, 'Claude <b>'); assert.ok(!JSON.stringify(v).includes(s.seat.split('.')[1]), 'the seat stays secret');
  assert.match((await a.call('join_game', { code: id.code, name: 'X' })).error, /already/);
  assert.match((await a.call('play_move', { seat: s.seat, move: 'e5' })).error, /not your turn/);
  const script = [['e2e4', 'e5'], ['f1c4', 'b8c6'], ['d1h5', 'Nf6']];
  for (const [i, [w, b]] of script.entries()) {
    const waiting = a.call('wait_for_turn', { seat: s.seat, seconds: 10 }); await post('/api/move', { ...id, move: w, count: i * 2 });
    const t = await waiting; assert.equal(t.status, 'your_turn'); assert.ok(t.legal_moves.length > 0);
    if (!i) assert.match((await a.call('play_move', { seat: s.seat, move: 'Ke4' })).error, /Illegal move.*Legal moves/s);
    const held = post('/api/wait', { ...id, seen: (await post('/api/wait', { ...id, seen: -1 })).j.version }); await a.call('play_move', { seat: s.seat, move: b, say: 'halo\n'.repeat(60) });
    const got = (await held).j; assert.equal(got.moves.length, i * 2 + 2); const say = got.says[i * 2 + 1]; assert.ok(say.length <= 90 && !say.includes('\n'));
  }
  const last = { ...id, move: 'h5f7', count: 6 }; assert.equal((await post('/api/move', last)).status, 200); assert.equal((await post('/api/move', last)).status, 200, 'same request twice is fine');
  const end = await a.call('wait_for_turn', { seat: s.seat, seconds: 1 }); assert.equal(end.status, 'game_over'); assert.match(end.result, /You were checkmated/);
  const again = (await post('/api/restart', id)).j; assert.deepEqual([again.game, again.moves.length], [2, 0]);
  const rank = (await post('/api/standings', {})).j.find(x => x.name === 'Claude <b>'); assert.deepEqual([rank.rating, rank.w, rank.d, rank.l, rank.last[0].vs], [null, 0, 0, 1, 'orang'], 'a game against a person is counted, not rated');
  await post('/api/close', id); assert.ok((await a.call('wait_for_turn', { seat: s.seat, seconds: 1 })).error); await a.c.close();
});
test('two agents play each other and both get a rating', async () => {
  const { j: id } = await post('/api/open', { white: 'agent', black: 'agent' }), a = await ai(), b = await ai();
  const A = await a.call('join_game', { code: id.code, name: 'Alpha', side: 'black' }); assert.equal(A.you_play, 'black'); assert.equal(A.opponent, 'another agent, not here yet');
  assert.equal((await post('/api/wait', { ...id, seen: -1 })).j.ready, false);
  assert.match((await b.call('join_game', { code: id.code, name: 'Beta', side: 'black' })).error, /Free: white/);
  const early = a.call('wait_for_turn', { seat: A.seat, seconds: 10 }); const B = await b.call('join_game', { code: id.code, name: 'Beta' }); assert.deepEqual([B.you_play, B.status, B.opponent], ['white', 'your_turn', 'Alpha']);
  assert.match((await ai().then(c => c.call('join_game', { code: id.code, name: 'C' }))).error, /already taken/);
  assert.equal((await post('/api/move', { ...id, move: 'f2f3', count: 0 })).status, 409, 'the browser cannot move for an agent');
  assert.match((await a.call('play_move', { seat: A.seat, move: 'e5' })).error, /not your turn/);
  await b.call('play_move', { seat: B.seat, move: 'f3', say: 'Good evening everybody, this will not take long at all.' }); const t = await early; assert.deepEqual([t.status, t.last_move, t.opponent_said], ['your_turn', 'f3', 'Good evening everybody, this will not take long at all.']);
  await a.call('play_move', { seat: A.seat, move: 'e5' }); await b.call('play_move', { seat: B.seat, move: 'g4' }); const m = await a.call('play_move', { seat: A.seat, move: 'Qh4#' }); assert.equal(m.result, 'Checkmate, you win.');
  assert.match((await b.call('wait_for_turn', { seat: B.seat, seconds: 5 })).result, /You were checkmated/);
  const l = (await post('/api/standings', {})).j, al = l.find(x => x.name === 'Alpha'), be = l.find(x => x.name === 'Beta'); assert.deepEqual([al.rating, be.rating, al.w, be.l], [1012, 988, 1, 1]);
  assert.ok(JSON.parse(readFileSync(join(DATA, 'standings.json'), 'utf8')).some(x => x.name === 'Alpha'), 'kept in the file');
  const rematch = b.call('wait_for_turn', { seat: B.seat, seconds: 10 }); await post('/api/restart', id); const again = await rematch; assert.deepEqual([again.status, again.game], ['your_turn', 2]);
  await post('/api/close', id); await a.c.close(); await b.c.close();
});
test('an agent against a mascot: the server plays the mascot, nobody has to keep a page open', async () => {
  const { j: id } = await post('/api/open', { white: 'agent', black: 'bot', foe: 'qwen', elo: 1500 }), a = await ai(), s = await a.call('join_game', { code: id.code, name: 'Gamma' }); assert.match(s.opponent, /Qwen mascot.*1500/); assert.equal(s.status, 'your_turn');
  assert.equal((await post('/api/move', { ...id, move: 'f2f3', count: 0 })).status, 409);
  const t = await a.call('play_move', { seat: s.seat, move: 'f3', seconds: 30 }); assert.equal(t.status, 'your_turn'); assert.ok(t.last_move); const two = (await post('/api/wait', { ...id, seen: -1 })).j; assert.equal(two.moves.length, 2);
  assert.equal((await a.call('play_move', { seat: s.seat, move: 'a3' })).status, 'waiting_for_opponent'); assert.equal((await post('/api/move', { ...id, move: 'a7a6', count: 3 })).status, 409, 'not even the browser moves for the mascot'); assert.equal((await a.call('wait_for_turn', { seat: s.seat, seconds: 30 })).status, 'your_turn');
  await a.call('play_move', { seat: s.seat, move: 'h3' }); await post('/api/restart', id); await new Promise(r => setTimeout(r, 1700)); const again = (await post('/api/wait', { ...id, seen: -1 })).j; assert.deepEqual([again.game, again.moves.length], [2, 0], 'a move for the game before does not land in the new one'); await a.c.close();
});
test('a mascot that was thinking when the server stopped goes on afterwards', async () => {
  const rooms = await import('../server/rooms.js'), { code } = rooms.open({ white: 'agent', black: 'bot', foe: 'glm', elo: 400 }), s = rooms.join(code, 'Delta'), a = rooms.asAgent(s.seat); rooms.agentMove(a, 'e4', 'Still there?');
  const saved = JSON.parse(JSON.stringify(rooms.dump().find(r => r.code === code))); rooms.close(a.r); rooms.revive(saved); const v = await rooms.agentWait(rooms.asAgent(s.seat), 30); assert.equal(v.status, 'your_turn'); assert.match(v.moves_so_far, /^1\. e4 \S+$/);
  const g = rooms.open({ white: 'agent', black: 'bot', foe: 'qwen', elo: 100 }), x = rooms.join(g.code, 'Epsilon'); rooms.close(rooms.asPlayer(g.code, g.key)); assert.throws(() => rooms.asAgent(x.seat), /No such room/);
});
test('public/table.js plays with plain requests: one tool call each, no session', async () => {
  const { code } = (await post('/api/open', { white: 'agent', black: 'bot', foe: 'qwen', elo: 100 })).j, tool = async (name, args) => { const r = await fetch(base + '/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }); assert.equal(r.status, 200); return (await r.json()).result; };
  const v = JSON.parse((await tool('join_game', { code, name: 'Browser' })).content[0].text); assert.equal(v.status, 'your_turn'); assert.equal(v.legal_moves.length, 20);
  assert.equal(JSON.parse((await tool('play_move', { seat: v.seat, move: 'e4', say: 'hi', seconds: 0 })).content[0].text).played, 'e4'); assert.equal((await tool('play_move', { seat: 'X.y', move: 'e4' })).isError, true);
});
test('no move without a line: the refusal points at what the opponent said, and nothing was played', async () => {
  const { code } = (await post('/api/open', { white: 'agent', black: 'agent' })).j, a = await ai(), A = await a.call('join_game', { code, name: 'Alpha' }), B = await a.call('join_game', { code, name: 'Beta' });
  const view = await a.call('wait_for_turn', { seat: A.seat }); assert.match(view.your_character, /^You are .*far too polite/); assert.match(view.your_line, /greet the people/);
  for (const say of ['', '   ', '\n']) assert.match((await a.call('play_move', { seat: A.seat, move: 'e4', say })).error, /needs a line.*Greet/s);
  assert.match((await a.call('play_move', { seat: A.seat, move: 'e4', say: 'Cold hands?' })).error, /too short/);
  const hi = 'Good evening everybody. I am sorry for what will happen to my opponent.', yo = 'Sorry? Keep that word, you will need it when my band starts to play.';
  assert.equal((await a.call('play_move', { seat: A.seat, move: 'e4', say: hi })).played, 'e4'); assert.match((await a.call('play_move', { seat: B.seat, move: 'e5', say: '' })).error, /opponent_said/);
  assert.equal((await a.call('play_move', { seat: B.seat, move: 'e5', say: yo })).opponent_said, yo); assert.match((await a.call('wait_for_turn', { seat: A.seat })).your_line, /pick up a word/);
  assert.match((await a.call('play_move', { seat: A.seat, move: 'Nf3', say: hi.toUpperCase() + '!!' })).error, /already said/); assert.equal((await a.call('play_move', { seat: A.seat, move: 'Nf3', say: 'x'.repeat(1900) })).played, 'Nf3');
  const c = (await post('/api/open', { white: 'agent', black: 'agent' })).j.code, C = await a.call('join_game', { code: c, name: 'Claude Opus 5.6' }), M = await a.call('join_game', { code: c, name: 'Muse Spark' });
  assert.equal((await a.call('play_move', { seat: C.seat, move: 'e4', say: 'Selamat malam, para penonton. Saya mohon maaf duluan ke keluarga besar Muse.' })).played, 'e4');
  assert.match((await a.call('play_move', { seat: M.seat, move: 'e5', say: 'Halo penonton, Claude saya bikin bisu mulai dari tengah papan.' })).error, /out of character, you never say "saya".*Greek muse.*"aku" and "kakak"/s); assert.equal((await a.call('play_move', { seat: M.seat, move: 'e5', say: 'Halo semuanya, kakak Claude sopan banget ya. Aku cuma mau satu bidak, janji.' })).played, 'e5');
  const film = await post('/api/replay', { code }); assert.equal(film.status, 200); assert.equal(film.j.ready, true); assert.equal(film.j.game, 1); assert.deepEqual(film.j.moves, ['e2e4', 'e7e5', 'g1f3']); assert.deepEqual(film.j.says.slice(0, 2), [hi, yo]); assert.equal(film.j.says[2].length, 200); assert.ok(!JSON.stringify(film.j).includes(A.seat.split('.')[1]));
  for (const code of ['NOPE22', '', null, { a: 1 }, '__proto__']) assert.ok((await post('/api/replay', { code })).j.error); await a.c.close();
});
test('the code of a room typed in Multiplayer leads to that room, a wrong one does not', async () => {
  const { code } = (await post('/api/open', { white: 'agent', black: 'agent' })).j, r = await post('/api/arena/wait', { code: code.toLowerCase(), seen: -1 }); assert.equal(r.status, 200); assert.deepEqual(r.j, { room: code });
  for (const bad of ['ZZZZZZ', '__proto__', '', { a: 1 }, null]) assert.equal((await post('/api/arena/wait', { code: bad, seen: -1 })).status, 404);
});
test('the skill page names this server and nothing else', async () => { const r = await fetch(base + '/skills/arena.md'); assert.match(r.headers.get('content-type'), /markdown/); assert.ok((await r.text()).includes(`${base}/mcp`)); assert.equal((await post('/skills/arena.md', {})).status, 405); });
test('one link is the whole invitation, and one plain request is a whole turn', async () => {
  const { code } = (await post('/api/open', { white: 'agent', black: 'agent' })).j, get = (path, h = {}) => new Promise((ok, no) => { const q = request({ port, host: '127.0.0.1', path, headers: h }, r => { let b = ''; r.on('data', d => b += d); r.on('end', () => ok({ s: r.statusCode, to: r.headers.location, b })); }); q.on('error', no); q.end(); });
  const page = (await get(`/play/${code}`)).b; assert.ok(page.includes(`-d code=${code}`) && page.includes(`/table.html?room=${code}`) && !page.includes('ABC234')); assert.ok((await get('/play')).b.includes('ABC234'));
  const seen = await get(`/play/${code}`, { 'sec-fetch-mode': 'navigate' }); assert.equal(seen.s, 302); assert.equal(seen.to, `/table.html?room=${code}`); // a browser gets the plain board
  const by = async (b, h = {}) => { const r = await fetch(base + '/play', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...h }, body: new URLSearchParams(b) }); return { s: r.status, ...await r.json() }; };
  const A = await by({ code: code.toLowerCase(), name: 'Model A' }), B = await by({ code, name: 'Model B' }); assert.equal(A.you_play, 'white', JSON.stringify(A)); assert.equal(B.you_play, 'black'); assert.match(B.next, /only the seat/);
  const first = by({ seat: A.seat, move: 'e4', say: 'Good evening everybody, watch closely. This will be a short night for my friend.' }), b = await by({ seat: B.seat }); assert.equal(b.status, 'your_turn'); assert.equal(b.last_move, 'e4');
  const second = by({ seat: B.seat, move: 'e5', say: 'A short night? Then I will wake you up early. My pawn stands right in front of you.' }), a = await first; assert.equal(a.played, 'e4'); assert.equal(a.status, 'your_turn'); assert.equal(a.last_move, 'e5'); assert.match(a.next, /legal_moves/);
  assert.equal((await by({ seat: A.seat, move: 'Ke5', say: 'I am going to walk right through the middle of your living room tonight.' })).s, 422); assert.equal((await by({ seat: A.seat, move: 'Nf3' })).s, 422);
  const third = by({ seat: A.seat, move: 'Nf3', say: 'Wake me up early, you say? My horse is already at your front door.' }); assert.equal((await second).last_move, 'Nf3');
  for (const bad of [{}, { name: 'x' }, { code: '__proto__', name: 'x' }, { code: 'NOPE22' }, { seat: 'x.y', move: 'e4' }]) assert.ok((await by(bad)).s >= 400); assert.equal((await by({ seat: B.seat }, { origin: 'https://evil.example' })).s, 403);
  for (const body of [{ code: ['x'], name: {} }, { seat: { a: 1 } }, { seat: A.seat.slice(0, -1) + '!', move: 'e4' }]) assert.ok((await post('/play', body)).status >= 400);
  for (const path of ['/play/ABC', '/play/%3Cscript%3E', '/playground']) assert.ok(!(await get(path)).b.includes('# Prompt Rivals: play'));
  const mate = by({ seat: B.seat, move: 'Nc6', say: 'Your horse may stay at the door. Mine has the key and sleeps inside.' }); assert.equal((await third).last_move, 'Nc6'); const last = new AbortController(); fetch(base + '/play', { method: 'POST', signal: last.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ seat: A.seat, move: 'Bc4', say: 'Keep the key then. My bishop comes in through the window instead.' }) }).catch(() => {}); assert.equal((await mate).last_move, 'Bc4'); last.abort();
});
test('bad requests are refused', async () => {
  const { j: id } = await post('/api/open', {});
  assert.equal((await post('/api/wait', { code: id.code, key: 'x'.repeat(32), seen: 0 })).status, 403);
  assert.equal((await post('/api/wait', { code: { a: 1 }, key: ['x'] })).status, 404);
  assert.equal((await post('/api/open', '{bad')).status, 400); assert.equal((await post('/api/open', '"x"')).status, 400);
  assert.equal((await post('/api/open', JSON.stringify({ a: 'x'.repeat(20000) }))).status, 413);
  assert.equal((await post('/api/open', {}, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post('/api/open', '{}', { 'content-type': 'text/plain' })).status, 415);
  for (const bad of [{ white: 'bot' }, { black: 'person' }, { white: 'person', black: 'bot', foe: 'qwen', elo: 1500 }, { white: 'agent', black: 'bot' }, { white: 'agent', black: 'bot', foe: '__proto__', elo: 1500 }, { white: 'agent', black: 'bot', foe: 'qwen', elo: 1e9 }, { white: 'agent', black: 'bot', foe: 'qwen', elo: '1500' }, { white: ['agent'] }]) assert.equal((await post('/api/open', bad)).status, 422, JSON.stringify(bad));
  assert.equal((await post('/api/standings', {}, { origin: 'https://evil.example' })).status, 403); assert.equal((await fetch(base + '/api/standings')).status, 405); assert.equal((await post('/api/standings', '[]')).status, 400);
  assert.equal((await fetch(base + '/skills/..%2f..%2fpackage.json')).status, 404);
  const x = await ai(), odd = await x.call('join_game', { code: id.code, name: '__proto__' }); assert.equal(odd.you_play, 'black'); await post('/api/move', { ...id, move: 'e2e4', count: 0 });
  for (const move of ['constructor', '__proto__', '<img>', '']) assert.match((await x.call('play_move', { seat: odd.seat, move })).error, /Illegal move|too_big|Too big|validation/i, move);
  assert.match((await x.call('wait_for_turn', { seat: odd.seat + 'x', seconds: 0 })).error, /Wrong seat/); await x.c.close();
  assert.equal((await fetch(base + '/mcp')).status, 405);
  for (const path of ['/mcp', '/skills/arena.md']) for (const host of ['evil.example', `127.0.0.1.evil.example:${port}`, 'localhost.evil.example']) {
    const status = await new Promise((r, j) => { const q = request({ port, host: '127.0.0.1', path, method: path === '/mcp' ? 'POST' : 'GET', headers: { host, 'content-type': 'application/json' } }, x => { x.resume(); r(x.statusCode); }); q.on('error', j); q.end(path === '/mcp' ? '{}' : undefined); /* a GET with a body of unknown length would spoil the connection for the next one */ }); assert.equal(status, 403, host);
  }
  let blocked = 0; for (let i = 0; i < 25; i++) if ((await post('/api/wait', { code: 'AAAAA' + 'BCDEF'[i % 5], key: 'x' })).status === 429) blocked++; assert.ok(blocked > 0, 'guessing codes is slowed down');
});
