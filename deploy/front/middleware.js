// The front door on Vercel when the server has a quick tunnel: asks the server for the tunnel's name of the moment and passes the
// request on to it, with the key. deploy/front.sh puts it there. ASK = the name of the server (http://ASK/where, server/door.js).
export const config = { matcher: '/:path*' };
const FRESH = 15e3, OLD = 300e3, enc = new TextEncoder(); let known = null, asking = null;

export async function ask(name, key, get = fetch) {
  const r = await get(`http://${name}/where`, { cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(4000) }), { host, at, sign } = await r.json();
  if (typeof host !== 'string' || !/^[a-z0-9-]{1,63}\.trycloudflare\.com$/.test(host) || !Number.isInteger(at) || Math.abs(Date.now() - at) > OLD || !/^[0-9a-f]{64}$/.test(sign)) throw Error('a strange answer');
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']); // the way there is plain http: only the signature counts
  if (!await crypto.subtle.verify('HMAC', k, Uint8Array.from(sign.match(/../g), h => parseInt(h, 16)), enc.encode(`${host} ${at}`))) throw Error('a wrong signature'); return host;
}
async function origin() {
  if (known && Date.now() - known.on < FRESH) return known.host;
  asking ||= ask(process.env.ASK, process.env.FRONT_KEY).then(host => { known = { host, on: Date.now() }; return host; }).finally(() => { asking = null; });
  try { return await asking; } catch (e) { console.warn(e.message); return known?.host; } // the last one may still be right
}
export default async function middleware(request) {
  const host = await origin(); if (!host) return new Response('The game server is not there right now. Try again in a minute.', { status: 503, headers: { 'retry-after': '30' } });
  const u = new URL(request.url), headers = new Headers(request.headers); headers.set('x-front-key', process.env.FRONT_KEY);
  const out = new Headers({ 'x-middleware-rewrite': `https://${host}${u.pathname}${u.search}`, 'x-middleware-override-headers': [...headers.keys()].join(',') }); for (const [k, v] of headers) out.set(`x-middleware-request-${k}`, v);
  return new Response(null, { headers: out });
}
