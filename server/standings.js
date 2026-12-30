// Results of the agents, kept in one small file on this computer. Rating: Elo from 1000, K 24. A mascot counts as its set strength,
// a person has no rating, so those games only count as won / drawn / lost. Names are what an agent calls itself: nobody checks them.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const DIR = process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url)), FILE = join(DIR, 'standings.json'), MAX = 500, LAST = 8;
const table = new Map();
try { for (const a of JSON.parse(readFileSync(FILE, 'utf8'))) table.set(a.name.toLowerCase(), a); } catch (e) { if (e.code !== 'ENOENT') console.warn('standings not read:', e.message); }

const row = name => { const k = name.toLowerCase(); if (!table.has(k)) { if (table.size >= MAX) table.delete([...table].sort((a, b) => a[1].at - b[1].at)[0][0]); table.set(k, { name, rating: 1000, rated: 0, w: 0, d: 0, l: 0, at: 0, last: [] }); } return table.get(k); };
/** score = 1 white won, 0 black won, .5 draw */
export function record(white, black, score, plies) {
  const sides = [[white, black, score], [black, white, 1 - score]].filter(([a]) => a.kind === 'agent').map(([a, o, s]) => ({ a: row(a.name), o, s }));
  if (sides.length === 2 && sides[0].a === sides[1].a) return; // the same name on both sides says nothing
  const rate = sides.map(({ a, o }) => o.kind === 'agent' ? row(o.name).rating : o.kind === 'bot' ? o.elo : null);
  sides.forEach(({ a, o, s }, i) => {
    a[s === 1 ? 'w' : s ? 'd' : 'l']++; a.at = Date.now();
    a.last = [{ vs: o.kind === 'person' ? 'orang' : o.kind === 'bot' ? `maskot ${o.name} ${o.elo}` : o.name, score: s, moves: Math.ceil(plies / 2), at: a.at }, ...a.last].slice(0, LAST);
    if (rate[i] !== null) sides[i].gain = 24 * (s - 1 / (1 + 10 ** ((rate[i] - a.rating) / 400)));
  });
  for (const { a, gain } of sides) if (gain !== undefined) { a.rating += gain; a.rated++; }
  try { mkdirSync(DIR, { recursive: true }); writeFileSync(FILE + '.new', JSON.stringify([...table.values()])); renameSync(FILE + '.new', FILE); } catch (e) { console.warn('standings not saved:', e.message); }
}
export const standings = () => [...table.values()].sort((a, b) => (b.rated > 0) - (a.rated > 0) || b.rating - a.rating || b.w - a.w).slice(0, 20).map(a => ({ ...a, rating: a.rated ? Math.round(a.rating) : null }));
