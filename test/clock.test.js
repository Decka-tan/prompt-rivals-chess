import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { TIMES, newClock, oldClock, running, press, canWin, show } from '../src/clock.js';
test('base, bonus and seconds per move', () => {
  assert.equal(newClock('off'), null); assert.equal(newClock('constructor'), null); const c = newClock('3|2'); assert.deepEqual(c, { id: '3|2', w: 180, b: 180 });
  c.w -= 5; press(c, 'w'); assert.equal(c.w, 177); const m = newClock('m10'); m.b = 1.2; press(m, 'b'); assert.equal(m.b, 10); assert.equal(new Set(TIMES.map(t => t.id)).size, TIMES.length);
});
test('the first move of each side is free', () => { const c = newClock('1|0'); assert.deepEqual([0, 1, 2, 3].map(n => running(c, n)), [null, null, 'w', 'b']); assert.equal(running(null, 8), null); });
test('nothing left to mate with is a draw on time', () => {
  const w = fen => canWin(new Chess(fen), 'w');
  assert.equal(w('4k3/8/8/8/8/8/4q3/K7 w - - 0 1'), false); assert.equal(w('4k3/8/8/8/8/8/4q3/KB6 w - - 0 1'), false); assert.equal(w('4k3/8/8/8/8/8/8/KNN5 w - - 0 1'), false); assert.equal(w('4k3/7p/8/8/8/8/8/KNN5 w - - 0 1'), true); assert.equal(w('4k3/8/8/8/8/7P/4q3/K7 w - - 0 1'), true); assert.equal(w('4k3/8/8/8/8/8/8/KBN5 w - - 0 1'), true);
});
test('a broken saved clock is not trusted', () => { assert.equal(oldClock({ id: 'x' }), null); assert.deepEqual(oldClock({ id: '1|0', w: -4, b: 12 }), { id: '1|0', w: 60, b: 12 }); assert.deepEqual(oldClock({ id: '1|0', w: 1e9, b: 'a' }), { id: '1|0', w: 60, b: 60 }); });
test('how it reads', () => assert.deepEqual([600, 61, 59.2, 10, 9.97, 0.04, -1].map(show), ['10:00', '1:01', '1:00', '0:10', '9.9', '0.0', '0.0']));
