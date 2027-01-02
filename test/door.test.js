// server/door.js passes requests on to one fixed address, survives a game that restarts, and says the name of the tunnel, signed.
// deploy/front/middleware.js believes only that signature.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createHmac } from 'node:crypto';
const DOOR = fileURLToPath(new URL('../server/door.js', import.meta.url)), sleep = ms => new Promise(r => setTimeout(r, ms));
const listen = (port = 0) => new Promise(r => { const s = createServer((q, a) => { let n = 0; q.on('data', d => { n += d.length; }); q.on('end', () => a.end(`${q.method} ${q.url} ${n}`)); }); s.listen(port, '127.0.0.1', () => r(s)); });

test('the door passes requests on and stays up while the game restarts', async () => {
  const first = await listen(), port = first.address().port, free = await listen(), at = free.address().port; free.close();
  const door = spawn(process.execPath, [DOOR], { env: { TO: `127.0.0.1:${port}`, PORT: at }, stdio: 'ignore' }), ask = (path, body) => fetch(`http://127.0.0.1:${at}${path}`, body ? { method: 'POST', body } : {}).then(r => r.text());
  try {
    let hi; for (let i = 0; i < 50 && !hi; i++) { await sleep(60); hi = await ask('/hello').catch(() => null); } assert.equal(hi, 'GET /hello 0'); assert.equal(await ask('/big', 'x'.repeat(200000)), 'POST /big 200000');
    first.closeAllConnections(); await new Promise(r => first.close(r)); await assert.rejects(ask('/')); assert.equal(door.exitCode, null);
    const second = await listen(port); assert.equal(await ask('/back'), 'GET /back 0'); second.closeAllConnections(); second.close();
  } finally { door.kill(); }
});
test('the door goes nowhere but to a plain address', () => { for (const TO of ['', 'evil.example:80', '127.0.0.1', 'http://127.0.0.1:80']) assert.notEqual(spawnSync(process.execPath, [DOOR], { env: { TO }, timeout: 5000 }).status, 0, TO); });

test('the front door finds a tunnel with a new name, and believes only a signed one', async () => {
  const KEY = 'k'.repeat(32), { ask, default: pass } = await import('../deploy/front/middleware.js'); let name = 'first-name.trycloudflare.com', calls = 0;
  const cloudflared = createServer((q, a) => { calls++; a.end(q.url === '/quicktunnel' ? JSON.stringify({ hostname: name }) : ''); }); await new Promise(r => cloudflared.listen(0, '127.0.0.1', r)); const free = await listen(), at = free.address().port; free.close();
  const door = spawn(process.execPath, [DOOR], { env: { TO: '127.0.0.1:9', PORT: 0, FRONT_KEY: KEY, TUNNEL: `127.0.0.1:${cloudflared.address().port}`, WHERE_PORT: at }, stdio: 'ignore' }), get = (u, o) => fetch(`http://127.0.0.1:${at}${new URL(u).pathname}`, o);
  try {
    let host; for (let i = 0; i < 50 && !host; i++) { await sleep(60); host = await ask('server.example', KEY, get).catch(() => null); } assert.equal(host, name);
    await assert.rejects(ask('server.example', 'x'.repeat(32), get), /wrong signature/); for (const path of ['/', '/where/', '/Where', '/quicktunnel']) assert.equal((await get(`http://x${path}`)).status, 404, path); assert.equal((await get('http://x/where', { method: 'POST' })).status, 404);
    await Promise.all(Array.from({ length: 40 }, () => ask('server.example', KEY, get))); assert.ok(calls <= 3, `asked the tunnel ${calls} times`);
    name = 'evil.example'; await sleep(5100); assert.equal((await get('http://x/where')).status, 503); name = 'second-name.trycloudflare.com'; assert.equal(await ask('server.example', KEY, get), name);
  } finally { door.kill(); cloudflared.closeAllConnections(); cloudflared.close(); }
  const sign = (host, at, key = KEY) => createHmac('sha256', key).update(`${host} ${at}`).digest('hex'), now = Date.now(), says = body => ask('server.example', KEY, async () => new Response(JSON.stringify(body)));
  const ok = { host: 'a-b.trycloudflare.com', at: now, sign: sign('a-b.trycloudflare.com', now) }; assert.equal(await says(ok), ok.host);
  for (const bad of [{ ...ok, host: 'c-d.trycloudflare.com' }, { ...ok, at: now - 1 }, { host: ok.host, at: now - 4e5, sign: sign(ok.host, now - 4e5) }, { host: 'evil.example', at: now, sign: sign('evil.example', now) }, { host: 'a.trycloudflare.com.evil.example', at: now, sign: sign('a.trycloudflare.com.evil.example', now) }, { ...ok, sign: '' }, { ...ok, sign: null }, {}]) await assert.rejects(says(bad), undefined, JSON.stringify(bad));
  const real = globalThis.fetch; Object.assign(process.env, { ASK: 'server.example', FRONT_KEY: KEY }); globalThis.fetch = async () => { throw Error('gone'); };
  try {
    const q = new Request('https://chess.example/play/ABC234?x=1', { headers: { 'x-front-key': 'from a stranger', 'x-hello': 'you' } }); assert.equal((await pass(q)).status, 503); globalThis.fetch = async () => new Response(JSON.stringify(ok));
    const r = await pass(q); assert.equal(r.headers.get('x-middleware-rewrite'), `https://${ok.host}/play/ABC234?x=1`); assert.equal(r.headers.get('x-middleware-request-x-front-key'), KEY); assert.equal(r.headers.get('x-middleware-request-x-hello'), 'you'); assert.ok(r.headers.get('x-middleware-override-headers').split(',').includes('x-front-key'));
  } finally { globalThis.fetch = real; delete process.env.FRONT_KEY; }
});
