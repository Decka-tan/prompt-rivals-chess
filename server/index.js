// Serves the built game and the AI rooms. Local only unless HOST and PUBLIC_HOST are set.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize, sep } from 'node:path';
import { handle } from './app.js';

const DIST = fileURLToPath(new URL('../dist', import.meta.url)), PORT = +process.env.PORT || 5188, HOST = process.env.HOST || '127.0.0.1';
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.bin': 'application/octet-stream' };
createServer(async (req, res) => {
  if (await handle(req, res)) return;
  try {
    const p = decodeURIComponent(req.url.split('?')[0]), file = normalize(join(DIST, p === '/' ? 'index.html' : p));
    if (!file.startsWith(DIST + sep) || p.includes('\0')) throw 0;
    const data = await readFile(file), r = /^bytes=(\d{1,12})-(\d{0,12})$/.exec(req.headers.range || ''), from = r ? +r[1] : 0, to = r && r[2] ? Math.min(+r[2], data.length - 1) : data.length - 1; // Safari asks for songs in parts
    if (r && (from > to || from >= data.length)) { res.writeHead(416, { 'content-range': `bytes */${data.length}` }); res.end(); return; }
    res.writeHead(r ? 206 : 200, { ...(r && { 'content-range': `bytes ${from}-${to}/${data.length}` }), 'accept-ranges': 'bytes', 'content-type': TYPE[extname(file)] || 'application/octet-stream', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self'; frame-ancestors 'none'" }); res.end(r ? data.subarray(from, to + 1) : data);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); }
}).listen(PORT, HOST, () => console.log(`Prompt Rivals: http://${HOST}:${PORT}  (MCP: http://${HOST}:${PORT}/mcp)`));
