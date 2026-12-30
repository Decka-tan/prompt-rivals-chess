// The chess clock, without any screen: used by the page and by the server. Rules as on chess.com: a base time for the whole game plus a
// bonus after every move ("3|2" = 3 minutes and 2 seconds a move), the first move of each side is free, out of time loses, but it is a
// draw when the other side has nothing left to mate with. "m10" = ten seconds for every single move.
export const TIMES = [
  { id: 'off' }, { id: '1|0', base: 60, inc: 0, kind: 'Bullet' }, { id: '3|2', base: 180, inc: 2, kind: 'Blitz' }, { id: '5|0', base: 300, inc: 0, kind: 'Blitz' }, { id: '5|5', base: 300, inc: 5, kind: 'Blitz' },
  { id: '10|0', base: 600, inc: 0, kind: 'Rapid' }, { id: '10|5', base: 600, inc: 5, kind: 'Rapid' }, { id: '15|10', base: 900, inc: 10, kind: 'Rapid' }, { id: 'm10', move: 10 }, { id: 'm30', move: 30 },
];
export const timeOf = id => TIMES.find(t => t.id === id) || TIMES[0];
/** null when the game has no clock */
export const newClock = id => { const t = timeOf(id), s = t.base ?? t.move; return s ? { id: t.id, w: s, b: s } : null; };
/** A clock from a saved game, or null when it makes no sense. */
export const oldClock = c => { const n = c && newClock(c.id); if (!n) return null; for (const s of ['w', 'b']) if (Number.isFinite(c[s]) && c[s] >= 0 && c[s] < 7200) n[s] = c[s]; return n; };
/** Whose time runs: nobody's until both have made their first move. plies = half-moves so far */
export const running = (clock, plies) => clock && plies >= 2 ? (plies % 2 ? 'b' : 'w') : null;
/** color has just moved. */
export function press(clock, color) { const t = timeOf(clock.id); if (t.move) clock[color] = t.move; else clock[color] += t.inc; }
/** Can this side still win on time? Not with a bare king, king and one minor piece, or two knights against a bare king. */
export function canWin(chess, color) {
  const men = chess.board().flat().filter(Boolean), mine = men.filter(p => p.color === color && p.type !== 'k').map(p => p.type).sort().join(''), his = men.some(p => p.color !== color && p.type !== 'k');
  return !(mine === '' || mine === 'b' || mine === 'n' || (mine === 'nn' && !his));
}
/** 4:07, or 8.3 under ten seconds */
export const show = s => s < 10 ? (Math.floor(Math.max(0, s) * 10) / 10).toFixed(1) : `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
