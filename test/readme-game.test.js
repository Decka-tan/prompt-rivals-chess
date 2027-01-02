// The game in README.md: strangers write the titles, so most of this is about titles.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { draw, fresh, page, play } from '../tools/readme-game.mjs';
import { rest } from '../server/bots.js';
after(rest);
const say = (s, m) => `My move: ${m} (game ${s.game}, move ${s.moves.length / 2 + 1})`, line = l => { const q = l.split(' '); return async () => q.shift(); };

test('a move is played, the real mascot answers, the page and the board follow', async () => {
  const s = fresh(), r = await play(s, say(s, 'e4'), 'ann-1'); assert.equal(r.ok, true); assert.equal(s.moves.length, 2); assert.equal(s.moves[0], 'e2e4'); const p = page(s, 'x.svg'); assert.match(p, /My\+move%3A\+Nf3\+%28game\+1%2C\+move\+2%29/); assert.ok(p.includes('github.com/ann-1')); assert.match(draw(s), /ELO 400/);
});
test('a player called like something JavaScript has is counted like anybody', async () => { const s = fresh(); await play(s, say(s, 'e4'), 'constructor'); await play(s, say(s, 'Nf3'), 'constructor'); assert.equal(s.people.constructor, 2); });
test('an old link, an impossible move, strange titles and names change nothing', async () => {
  const s = fresh(), was = JSON.stringify(s); for (const t of ['My move: e5 (game 1, move 1)', 'My move: e4 (game 2, move 1)', 'My move: e4 (game 1, move 2)', 'My move: $(id) (game 1, move 1)', 'My move: e4 (game 1, move 1) `id`', 'My move: e4 (game 1, move 1)\nx', 'My move: <img src=x> (game 1, move 1)', 'My move: --e4 (game 1, move 1)', 'x'.repeat(9000), '']) assert.equal((await play(s, t, 'ann')).ok, false, t);
  for (const l of ['', '-a', 'a b', 'a](x)', 'dependabot[bot]', 'x'.repeat(40)]) assert.equal((await play(s, say(s, 'e4'), l)).ok, false, l); assert.equal(JSON.stringify(s), was);
});
test('winning brings the next boss, losing the same one', async () => {
  const s = fresh(); let a = line('e7e5 b8c6 g8f6'); for (const m of ['e4', 'Bc4', 'Qh5']) await play(s, say(s, m), 'ann', a); const w = await play(s, say(s, 'Qxf7#'), 'bob', a); assert.match(w.text, /you beat Qwen/); assert.equal(s.boss, 'glm'); assert.equal(s.game, 2); assert.deepEqual(s.beaten, [{ boss: 'qwen', turns: 4, by: 'bob' }]); assert.deepEqual(s.moves, []); assert.match(page(s, 'x'), /mated Qwen in 4 moves/);
  a = line('e7e5 d8h4'); await play(s, say(s, 'f3'), 'ann', a); const l = await play(s, say(s, 'g4'), 'ann', a); assert.match(l.text, /GLM wins/); assert.equal(s.boss, 'glm'); assert.equal(s.game, 3); assert.deepEqual(s.score, { won: 1, drawn: 0, lost: 1 });
});
