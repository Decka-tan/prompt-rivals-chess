// Serves the built game and the AI rooms. Local only unless HOST and PUBLIC_HOST are set.
import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extname, join } from 'node:path';
import { handle, hostOf } from './app.js';
import { keep, save } from './store.js';

const DIST = fileURLToPath(new URL('../dist', import.meta.url)), PORT = +process.env.PORT || 5188, HOST = process.env.HOST || '127.0.0.1', PUBLIC = !!process.env.PUBLIC_HOST;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.bin': 'application/octet-stream' };
const SAFE = {
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'content-security-policy': "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  ...(PUBLIC && { 'strict-transport-security': 'max-age=31536000' }),
};
// Everything there is to serve, read once. What is not in this list does not exist, so no address can reach another file.
const files = new Map(readdirSync(DIST, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => { const p = join(f.parentPath, f.name), at = p.slice(DIST.length).replaceAll('\\', '/'); return [at, { data: readFileSync(p), type: TYPE[extname(p)] || 'application/octet-stream', cache: at.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }]; }));
files.set('/', files.get('/index.html'));
const BUILD = /assets\/index-([\w-]+)\.js/.exec(files.get('/').data.toString())?.[1]; if (BUILD) SAFE['x-build'] = BUILD; // a page with an older game in it can notice

const server = createServer({ maxHeaderSize: 8192, headersTimeout: 10e3, requestTimeout: 15e3, keepAliveTimeout: 100e3 /* longer than the 90 s a proxy keeps a quiet connection */, connectionsCheckingInterval: 5e3 }, async (req, res) => {
  for (const k in SAFE) res.setHeader(k, SAFE[k]);
  if (await handle(req, res)) return;
  const plain = (status, text, more) => { res.writeHead(status, { 'content-type': 'text/plain', ...more }); res.end(text); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return plain(405, 'GET only', { allow: 'GET, HEAD' });
  if (!hostOf(req)) return plain(403, 'Unknown host');
  const f = files.get(req.url.split('?')[0]); if (!f) return plain(404, 'Not found');
  const { data } = f, r = /^bytes=(\d{1,12})-(\d{0,12})$/.exec(req.headers.range || ''), from = r ? +r[1] : 0, to = r && r[2] ? Math.min(+r[2], data.length - 1) : data.length - 1; // Safari asks for songs in parts
  if (r && (from > to || from >= data.length)) return plain(416, '', { 'content-range': `bytes */${data.length}` });
  res.writeHead(r ? 206 : 200, { ...(r && { 'content-range': `bytes ${from}-${to}/${data.length}` }), 'accept-ranges': 'bytes', 'content-type': f.type, 'cache-control': f.cache, 'content-length': to - from + 1 }); res.end(req.method === 'HEAD' ? undefined : data.subarray(from, to + 1));
});
server.maxConnections = 6000;
const back = keep(); if (back) console.log(`${back} tables are back`);
for (const s of ['SIGTERM', 'SIGINT']) process.once(s, () => { save(); server.close(); server.closeAllConnections(); process.exit(0); });
server.listen(PORT, HOST, () => console.log(`Prompt Rivals: http://${HOST}:${PORT}  (MCP: http://${HOST}:${PORT}/mcp)`));
