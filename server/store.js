// Keeps rooms and tournaments on disk, so that a restart of the server does not end anybody's game. Only `npm start` uses it.
// The file holds the secret keys of the seats: readable by this user only.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import * as rooms from './rooms.js';
import * as arena from './arena.js';
const DIR = process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)), FILE = join(DIR, 'tables.json'), PARTS = { rooms, arenas: arena };
let last = '';
export function save() {
  const text = JSON.stringify({ v: 1, ...Object.fromEntries(Object.entries(PARTS).map(([k, p]) => [k, p.dump()])) }); if (text === last) return;
  try { mkdirSync(DIR, { recursive: true }); writeFileSync(FILE + '.new', text, { mode: 0o600 }); renameSync(FILE + '.new', FILE); last = text; } catch (e) { console.warn('tables not saved:', e.message); }
}
export function load() {
  let all; try { all = JSON.parse(readFileSync(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.warn('tables not read:', e.message); return 0; }
  let n = 0; for (const [k, p] of Object.entries(PARTS)) for (const x of Array.isArray(all?.[k]) ? all[k] : []) try { p.revive(x); n++; } catch (e) { console.warn('one table skipped:', e.message); } return n;
}
export function keep(ms = 3000) { const n = load(); setInterval(save, ms).unref(); return n; }
