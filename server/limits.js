// How much one address may ask for, so that one person cannot use up the server. A whole mobile network can share one address, so
// the numbers are generous. Nothing here is written to disk.
import { BlockList, isIP } from 'node:net';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Refused } from './rooms.js';

export const LIMITS = { REQUESTS: 1800, WRONG: 20, OPENS: 40, TABLES: 30, INVITE: 10, WAITS: 60, SEAT: 4, ALL_WAITS: 1000 }; // per minute, per minute, per ten minutes, open at once, open at once with one invite, open waits at once, with one seat, everybody together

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
// A front door (the fixed address, deploy/front) proves itself with a key that only it and this server know, and says who knocks there.
// Vercel writes the visitor's address into x-vercel-forwarded-for and throws away what the visitor puts there. Its x-real-ip does not get through the tunnel.
const FRONT = process.env.FRONT_KEY || '', hash = s => createHash('sha256').update(s).digest(), FRONT_HASH = FRONT && hash(FRONT); if (FRONT && FRONT.length < 32) throw Error('FRONT_KEY is too short, take 32 random characters or more');
export const fromFront = req => { const k = req.headers['x-front-key']; return !!FRONT && typeof k === 'string' && timingSafeEqual(hash(k), FRONT_HASH); };
/** From this very machine, for example the health check */
export const home = req => /^(::ffff:)?127\.0\.0\.1$|^::1$/i.test(req.socket.remoteAddress || '') && !req.headers['x-front-key'];

export function ipOf(req) {
  if (fromFront(req)) { const h = req.headers['x-vercel-forwarded-for'], k = typeof h === 'string' ? keyOf(h.trim()) : '?'; return k === '?' ? 'front' : k; }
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
  try { return fn(); } catch (e) { if (e.status === 404 || e.status === 403 || e.status === 401) v.n++; throw e; }
}

// Requests that stay open until something happens
const open = new Map(); let all = 0;
export async function held(req, fn, seat) { // seat = only for an agent, which waits once at a time
  const keys = [[ipOf(req), LIMITS.WAITS], ...(seat ? [['seat ' + seat, LIMITS.SEAT]] : [])]; if (all >= LIMITS.ALL_WAITS || keys.some(([k, most]) => (open.get(k) || 0) >= most)) throw slow(); for (const [k] of keys) open.set(k, (open.get(k) || 0) + 1); all++;
  try { return await fn(); } finally { all--; for (const [k] of keys) { const m = open.get(k) - 1; if (m) open.set(k, m); else open.delete(k); } }
}

// Tables (rooms and tournaments) an address has opened and that still exist
const tables = new Map();
/** make() returns { code, ... }; exists(code) tells whether a table is still there; name = whose invite it is. One code in many hands cannot fill the server */
export function table(req, make, exists, name) {
  const ip = ipOf(req), keys = [[ip, LIMITS.TABLES], ...(name ? [['invite ' + name, LIMITS.INVITE]] : [])].map(([k, most]) => [k, (tables.get(k) || []).filter(exists), most]); if (keys.some(([, l, most]) => l.length >= most)) throw new Refused(429, 'Too many open tables, close one first');
  count('open', ip, LIMITS.OPENS, 600e3); const t = make(); for (const [k, l] of keys) { l.push(t.code); tables.set(k, l); } return t;
}
setInterval(() => { for (const [ip, l] of tables) if (!l.some(c => alive(c))) tables.delete(ip); }, 60e3).unref();
let alive = () => true; export const aliveIs = f => { alive = f; };
