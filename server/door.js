// The door between a web proxy that already runs on the server (Traefik, Coolify) and the game, see deploy/door.yml. The game's own
// container stays in a network without internet; this one stands in both networks and only passes bytes on, to one fixed address.
import { createServer, connect } from 'node:net';
import { createServer as web } from 'node:http';
import { createHmac } from 'node:crypto';
const [, host, port] = /^([\d.]+):(\d+)$/.exec(process.env.TO || '') || []; if (!host) throw Error('TO is the address of the game, for example 172.30.77.2:8080');

const door = createServer(a => {
  const b = connect(+port, host), end = () => { a.destroy(); b.destroy(); };
  for (const s of [a, b]) { s.on('error', end); s.on('close', end); s.setTimeout(180e3, end); s.setNoDelay(true); }
  a.pipe(b); b.pipe(a);
});
door.maxConnections = 3000;
door.listen(+process.env.PORT || 8080, process.env.HOST || '127.0.0.1');
// With a quick tunnel (deploy/quick.yml) the name of the game changes at every restart. This tells the front door (deploy/front) which
// one it is now. Anybody may read it, nobody can fake it: it is signed with the key of the front door, and too old after five minutes.
const KEY = process.env.FRONT_KEY || '', TUNNEL = process.env.TUNNEL; let known = { at: 0 };
async function where() {
  if (Date.now() - known.at < 5000) return known; const r = await fetch(`http://${TUNNEL}/quicktunnel`, { signal: AbortSignal.timeout(3000) }), host = (await r.json()).hostname;
  if (!/^[a-z0-9-]{1,63}\.trycloudflare\.com$/.test(host)) throw Error('no tunnel yet'); const at = Date.now(); return known = { host, at, sign: createHmac('sha256', KEY).update(`${host} ${at}`).digest('hex') };
}
if (TUNNEL) {
  if (KEY.length < 32) throw Error('FRONT_KEY: 32 characters or more');
  web({ maxHeaderSize: 8192, requestTimeout: 5e3 }, async (q, s) => {
    const say = (status, body) => { s.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); s.end(JSON.stringify(body)); };
    if (q.method !== 'GET' || q.url !== '/where') return say(404, {}); try { say(200, await where()); } catch { say(503, {}); }
  }).listen(+process.env.WHERE_PORT || 8081, process.env.HOST || '127.0.0.1');
}
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, () => process.exit(0));
