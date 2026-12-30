import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addGame, oldRecords, long, pace } from '../src/record.js';
const g = o => ({ won: 1, moves: 20, turns: 20, secs: 100, think: 60, clean: true, ...o });
test('the first win sets the records, a better one breaks them', () => {
  const a = {}; assert.deepEqual(addGame(a, 'x', g()), ['first']); assert.deepEqual(addGame(a, 'x', g({ moves: 15, secs: 200 })), ['moves']); assert.deepEqual(addGame(a, 'x', g({ moves: 30, secs: 50 })), ['secs']);
  assert.deepEqual([a.x.w, a.x.moves, a.x.secs, a.x.think, a.x.turns, a.x.row], [3, 15, 50, 180, 60, 3]);
});
test('a win with undo counts as a win, never as a record; losing ends the row', () => {
  const a = {}; addGame(a, 'x', g()); assert.deepEqual(addGame(a, 'x', g({ moves: 4, secs: 5, clean: false })), []); assert.deepEqual([a.x.w, a.x.moves, a.x.secs], [2, 20, 100]); addGame(a, 'x', g({ won: 0 })); addGame(a, 'x', g({ won: .5 })); assert.deepEqual([a.x.l, a.x.d, a.x.row, a.x.best], [1, 1, 0, 2]);
});
test('a game from before there was a stopwatch has no time', () => { const a = {}; addGame(a, 'x', g({ secs: null, think: null })); assert.deepEqual([a.x.w, a.x.secs, a.x.turns, a.x.moves], [1, 0, 0, 20]); });
test('broken storage is cleaned', () => { assert.deepEqual(oldRecords(null, () => true), {}); const r = oldRecords({ x: { w: 2, l: 'a', secs: -4, row: Infinity }, __proto__x: 1, y: { w: 1 } }, id => id === 'x'); assert.deepEqual(Object.keys(r), ['x']); assert.deepEqual([r.x.w, r.x.l, r.x.secs, r.x.row], [2, 0, 0, 0]); });
test('times are readable', () => assert.deepEqual([long(161), long(9.6), long(3700), pace(42.3, 10), pace(126, 10), pace(5, 0)], ['2:41', '0:10', '1:01:40', 4.2, 13, 0]));
