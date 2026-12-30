// What the player did against each opponent, kept on this device. One entry per face, so Sonnet, Opus and Fable each have their own.
// w d l = games; moves, secs = the shortest win; think, turns = own thinking time and own moves of all games; row, best = wins in a row
const num = n => Number.isFinite(n) && n > 0 ? n : 0;
export function oldRecords(raw, known) {
  const out = {}; if (!raw || typeof raw !== 'object') return out;
  for (const id of Object.keys(raw)) if (known(id) && raw[id] && typeof raw[id] === 'object') { const r = raw[id]; out[id] = Object.fromEntries(['w', 'd', 'l', 'moves', 'secs', 'think', 'turns', 'row', 'best'].map(k => [k, num(r[k])])); } return out;
}
/** g: { won: 1 | .5 | 0, moves, turns, secs, think, clean } (secs null = not known, clean = no undo). Returns which records fell: 'moves', 'secs', 'first' */
export function addGame(all, id, g) {
  const r = all[id] ||= { w: 0, d: 0, l: 0, moves: 0, secs: 0, think: 0, turns: 0, row: 0, best: 0 }, fell = [];
  if (g.won === 1) {
    if (!r.w) fell.push('first'); r.w++; r.row++; r.best = Math.max(r.best, r.row);
    if (g.clean) { if (!r.moves || g.moves < r.moves) { if (r.moves) fell.push('moves'); r.moves = g.moves; } if (g.secs && (!r.secs || g.secs < r.secs)) { if (r.secs) fell.push('secs'); r.secs = g.secs; } }
  } else { r[g.won ? 'd' : 'l']++; r.row = 0; }
  if (g.secs) { r.think += g.think; r.turns += g.turns; } return fell;
}
/** 161 -> 2:41, 3700 -> 1:01:40 */
export const long = s => { s = Math.round(s); const h = s / 3600 | 0, m = (s / 60 | 0) % 60, two = n => String(n).padStart(2, '0'); return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`; };
/** seconds per move: 4.23 -> 4.2, 12.6 -> 13 */
export const pace = (s, n) => { const v = n ? s / n : 0; return v < 10 ? Math.round(v * 10) / 10 : Math.round(v); };
