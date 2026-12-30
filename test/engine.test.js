import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { Position, perft, think } from '../src/engine.js';

// published perft numbers: https://www.chessprogramming.org/Perft_Results
const PERFT = [
  ['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 4, 197281],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['position 3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
  ['position 4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
  ['position 5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ['position 6', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', 3, 89890],
];
for (const [name, fen, d, n] of PERFT) test(`perft ${name} depth ${d}`, () => assert.equal(perft(new Position(fen), d), n));

test('make/undo gives the position back', () => {
  const p = new Position(PERFT[1][1]), k = p.key();
  for (const m of p.moves()) if (p.make(m)) p.undo();
  assert.equal(p.key(), k);
});
test('finds mate in one', () => assert.equal(think('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', { depth: 3, ms: 2000 }).best, 'd1d8'));
test('mate in one also when sloppy', () => assert.equal(think('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', { depth: 3, ms: 2000, noise: 80 }).move, 'd1d8'));
test('takes a free queen', () => assert.equal(think('rnb1kbnr/pppp1ppp/8/4p1q1/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 1', { depth: 3, ms: 2000 }).best, 'c1g5'));
test('no move when mated', () => assert.equal(think('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3'), null));

for (let g = 0; g < 4; g++) test(`self-play ${g + 1}: chess.js accepts every move until the game ends`, () => {
  let s = 77 + g * 13; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const c = new Chess(), past = [];
  while (!c.isGameOver() && past.length < 300) {
    past.push(c.fen());
    const strong = (c.turn() === 'w') === (g % 2 === 0);
    const r = think(c.fen(), { depth: strong ? 3 : 1, ms: 60, noise: strong ? 10 : 200, past: past.slice(0, -1), rnd });
    c.move({ from: r.move.slice(0, 2), to: r.move.slice(2, 4), promotion: r.move[4] }); // throws when illegal
  }
  console.log(`game ${g + 1}: ${past.length} half-moves, ${c.isCheckmate() ? 'checkmate, ' + (c.turn() === 'w' ? 'black' : 'white') + ' wins' : c.isDraw() ? 'draw' : 'not finished'}`);
  assert.ok(c.isGameOver());
});
