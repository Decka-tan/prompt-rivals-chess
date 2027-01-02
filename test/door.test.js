// server/door.js: passes requests on to one fixed address, and survives a game that restarts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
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
