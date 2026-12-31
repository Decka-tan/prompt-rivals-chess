// How much one address may ask for, so that one person cannot use up the server. A whole mobile network can share one address, so
// the numbers are generous. Nothing here is written to disk.
import { BlockList, isIP } from 'node:net';
import { Refused } from './rooms.js';

export const LIMITS = { REQUESTS: 1800, WRONG: 20, OPENS: 40, TABLES: 30, WAITS: 150, ALL_WAITS: 4000 }; // per minute, per minute, per ten minutes, open at once, open at once, everybody together

// Behind a proxy every request comes from the proxy. Its header is believed only when the connection really comes from it.
const HEADER = (process.env.CLIENT_IP_HEADER || '').toLowerCase(), PROXY = (process.env.PROXY_IP || '').split(',').map(s => s.trim()).filter(Boolean), trusted = new BlockList();
if (!!HEADER !== !!PROXY.length) throw Error('CLIENT_IP_HEADER and PROXY_IP (exact addresses, separated by commas) belong together');
for (const p of PROXY) { if (!isIP(p)) throw Error('PROXY_IP is not an address: ' + p); trusted.addAddress(p, isIP(p) === 6 ? 'ipv6' : 'ipv4'); }

/** One key per address. A home gets a whole IPv6 /64, so that counts as one. */
export function keyOf(ip) {
  if (typeof ip !== 'string') return '?'; const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i.exec(ip); if (v4) return isIP(v4[1]) ? v4[1] : '?'; if (isIP(ip) !== 6) return '?';
  const [a, b] = ip.toLowerCase().split('%')[0].split('::'), l = a ? a.split(':') : [], r = b ? b.split(':') : []; if (b !== undefined) while (l.length + r.length < 8) l.push('0');
  return [...l, ...r].slice(0, 4).map(x => parseInt(x, 16).toString(16)).join(':') + '::/64';
}
export function ipOf(req) {
  const peer = keyOf(req.socket.remoteAddress); if (!HEADER) return peer;
  const raw = (req.socket.remoteAddress || '').replace(/^::ffff:/i, ''); if (!isIP(raw) || !trusted.check(raw, isIP(raw) === 6 ? 'ipv6' : 'ipv4')) return peer;
  const h = req.headers[HEADER], k = typeof h === 'string' ? keyOf(h.trim()) : '?'; return k === '?' ? peer : k; // a list of addresses is not an address
}

const seen = new Map(); // "what address" -> { n, until }
setInterval(() => { const now = Date.now(); for (const [k, v] of seen) if (v.until < now) seen.delete(k); }, 30e3).unref();
const slot = (what, ip, ms) => { const k = what + ' ' + ip, now = Date.now(); let v = seen.get(k); if (!v || v.until < now) { if (seen.size > 200000) throw new Refused(503, 'Busy, try again in a minute'); seen.set(k, v = { n: 0, until: now + ms }); } return v; };
const slow = () => new Refused(429, 'Too much at once, wait a minute');
export function count(what, ip, most, ms = 60e3) { if (++slot(what, ip, ms).n > most) throw slow(); }

/** Runs a check of a code or key. After too many wrong ones the address has to wait. */
export function guard(req, fn) {
  const v = slot('wrong', ipOf(req), 60e3); if (v.n >= LIMITS.WRONG) throw new Refused(429, 'Too many wrong tries, wait a minute');
  try { return fn(); } catch (e) { if (e.status === 404 || e.status === 403) v.n++; throw e; }
}

// Requests that stay open until something happens
const open = new Map(); let all = 0;
export async function held(req, fn) {
  const ip = ipOf(req), n = open.get(ip) || 0; if (n >= LIMITS.WAITS || all >= LIMITS.ALL_WAITS) throw slow(); open.set(ip, n + 1); all++;
  try { return await fn(); } finally { all--; const m = open.get(ip) - 1; if (m) open.set(ip, m); else open.delete(ip); }
}

// Tables (rooms and tournaments) an address has opened and that still exist
const tables = new Map();
/** make() returns { code, ... }; exists(code) tells whether a table is still there */
export function table(req, make, exists) {
  const ip = ipOf(req), mine = (tables.get(ip) || []).filter(exists); if (mine.length >= LIMITS.TABLES) throw new Refused(429, 'Too many open tables, close one first');
  count('open', ip, LIMITS.OPENS, 600e3); const t = make(); mine.push(t.code); tables.set(ip, mine); return t;
}
setInterval(() => { for (const [ip, l] of tables) if (!l.some(c => alive(c))) tables.delete(ip); }, 60e3).unref();
let alive = () => true; export const aliveIs = f => { alive = f; };
