// Who may open a table on a public server. The file holds only fingerprints of the codes, so whoever reads it cannot use them.
//   node server/invites.js add NAME [DAYS]     makes a code (30 days) and shows it once
//   node server/invites.js list | remove NAME
import { createHash, randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const DIR = process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)), FILE = join(DIR, 'invites.json'), LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 16; // 31^16: nobody guesses that
const print = code => createHash('sha256').update('prompt-rivals ' + code).digest('hex');
let at = '', list = [];
function read() { // again only when the file has changed, so a new or a removed code counts at once
  let s; try { s = statSync(FILE); } catch { at = ''; return list = []; } const now = `${s.ino} ${s.mtimeMs} ${s.size}`; if (now === at) return list;
  try { const l = JSON.parse(readFileSync(FILE, 'utf8')); list = Array.isArray(l) ? l.filter(i => i && typeof i.name === 'string' && /^[0-9a-f]{64}$/.test(i.print) && Number.isFinite(i.until)) : []; } catch { list = []; } at = now; return list; // a broken file invites nobody
}
function write(l) { mkdirSync(DIR, { recursive: true }); writeFileSync(FILE + '.new', JSON.stringify(l, null, 1), { mode: 0o600 }); renameSync(FILE + '.new', FILE); at = ''; }

/** The name a code was made for, or null. Looked up by fingerprint, so the time it takes says nothing about the codes */
export function invited(code) {
  if (typeof code !== 'string' || code.length > 60) return null; const c = code.toUpperCase().replace(/[\s-]/g, ''); if (c.length !== LONG) return null;
  const p = print(c); return read().find(i => i.print === p && i.until > Date.now())?.name ?? null;
}
export function add(name, days = 30) {
  if (!/^[\w .-]{1,30}$/.test(name || '') || !(days > 0 && days <= 3650)) throw Error('add NAME [DAYS]'); if (read().some(i => i.name === name)) throw Error(`${name} has a code already. remove it first`);
  const c = Array.from({ length: LONG }, () => LETTERS[randomInt(LETTERS.length)]).join(''); write([...read(), { name, print: print(c), until: Date.now() + days * 864e5 }]); return c.match(/.{4}/g).join('-');
}
export function remove(name) { const l = read(), rest = l.filter(i => i.name !== name); if (rest.length === l.length) throw Error(`no code for ${name}`); write(rest); }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, name, days] = process.argv.slice(2);
  try { if (what === 'add') console.log(add(name, days === undefined ? 30 : +days)); else if (what === 'remove') { remove(name); console.log('removed. Tables that are open already stay until nobody has used them for an hour'); } else if (what === 'list') console.log(read().map(i => `${i.name}  ${i.until > Date.now() ? 'until' : 'ended'} ${new Date(i.until).toISOString().slice(0, 10)}`).join('\n') || 'nobody is invited'); else throw Error('add NAME [DAYS] | list | remove NAME'); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
