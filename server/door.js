// The door between a web proxy that already runs on the server (Traefik, Coolify) and the game, see deploy/door.yml. The game's own
// container stays in a network without internet; this one stands in both networks and only passes bytes on, to one fixed address.
import { createServer, connect } from 'node:net';
const [, host, port] = /^([\d.]+):(\d+)$/.exec(process.env.TO || '') || []; if (!host) throw Error('TO is the address of the game, for example 172.30.77.2:8080');

const door = createServer(a => {
  const b = connect(+port, host), end = () => { a.destroy(); b.destroy(); };
  for (const s of [a, b]) { s.on('error', end); s.on('close', end); s.setTimeout(180e3, end); s.setNoDelay(true); }
  a.pipe(b); b.pipe(a);
});
door.maxConnections = 3000;
door.listen(+process.env.PORT || 8080, process.env.HOST || '127.0.0.1');
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, () => process.exit(0));
