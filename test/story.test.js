import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { ORDER, RANK, turnedStory, QUESTS, TIERS, check, bookMove, chances, loot, progress, priceOf, demoOf, likes, reason, words } from '../src/story.js';
import { BOTS } from '../server/rooms.js';

const play = s => { const c = new Chess(); for (const m of s.split(' ').filter(Boolean)) c.move(m); return c; }, hist = s => play(s).history({ verbose: true });
test('nine bosses, three quests each, ratings only go up', () => {
  assert.equal(ORDER.length, 9); assert.deepEqual(Object.keys(QUESTS).sort(), [...ORDER].sort()); assert.deepEqual(Object.keys(BOTS).sort(), [...ORDER].sort());
  const all = TIERS.flat(); for (let i = 1; i < 27; i++) assert.ok(all[i] > all[i - 1]); assert.deepEqual([all[0], ...TIERS.map(l => l.at(-1))], [100, 500, 1500, 2500]);
});
for (const id of ORDER) for (const q of QUESTS[id].filter(q => q.kind === 'line')) test(`${id}: ${q.name} is legal, is led move by move and ends as done`, () => {
  const c = new Chess(); for (const m of q.line) { const h = c.history({ verbose: true }); assert.equal(bookMove(q, h), m); assert.equal(check(q, h).done, false); assert.equal(c.move(m).san, m); }
  const h = c.history({ verbose: true }); assert.equal(check(q, h).done, true); assert.equal(bookMove(q, h), null);
  c.move(c.moves()[0]); assert.equal(check(q, c.history({ verbose: true })).done, true, 'stays done afterwards');
});
test('ChatGPT is the strongest and the last boss; old saves keep their step', () => {
  assert.equal(RANK[0], 'chatgpt'); assert.equal(ORDER.at(-1), 'chatgpt'); assert.equal(ORDER[0], 'qwen');
  const p = progress(turnedStory({ beaten: ['chatgpt', 'claude'], done: { chatgpt: [0, 1], gemini: [2] }, bounty: 900 })); assert.deepEqual(p.beaten, ['qwen', 'glm']); assert.deepEqual([p.done.qwen, p.done.deepseek, p.bounty], [[0, 1], [2], 900]);
});
test('leaving the line is off, taking it back is on again', () => { const q = QUESTS.qwen[0]; assert.equal(check(q, hist('e4 e5 Nc3')).off, true); assert.equal(bookMove(q, hist('e4 e5 Nc3')), null); assert.equal(bookMove(q, hist('e4 e5')), 'Nf3'); });
test('challenges are counted from the moves', () => {
  const castle = QUESTS.qwen[2], long = QUESTS.claude[2], checks = QUESTS.glm[2], queen = { kind: 'queen', n: 3 }, promo = QUESTS.muse[2];
  assert.equal(check(castle, hist('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O')).done, true); assert.equal(check(long, hist('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O')).done, false);
  assert.equal(check(castle, hist('a3 a6 b3 b6 c3 c6 d3 d6 e3 e6 f3 f6 g3 g6 h3 h6 a4')).off, true); // nine moves without castling
  assert.equal(check(long, hist('d4 d5 Nc3 Nf6 Bf4 Bf5 Qd2 e6 O-O-O')).done, true);
  assert.equal(check(checks, hist('e4 d6 Bb5+ c6 Qh5 Nf6 Qxf7+')).have, 2);
  assert.equal(check(queen, hist('e4 e5 Qh5 Nf6 Qxe5+')).done, true); assert.equal(check(queen, hist('d4 e5 Qd3 e4 Qxe4+ Qe7')).done, true); assert.equal(check({ kind: 'queen', n: 9 }, hist('e4 Nf6 Qh5 Nxh5')).off, true);
  assert.equal(check(promo, hist('a4 b5 axb5 a6 bxa6 Bb7 axb7 h6 bxa8=Q')).done, true); assert.equal(loot(hist('a4 b5 axb5 a6 bxa6 Bb7 axb7 h6 bxa8=Q')), 100 + 100 + 300 + 500);
});
test('progress: the quests open one by one, then the boss, once', () => {
  const p = progress(null); assert.equal(p.boss, 'qwen'); assert.equal(p.ready('qwen'), false); assert.equal(p.open('glm'), false);
  assert.equal(p.quest('qwen', 1), 0); assert.equal(p.quest('qwen', 2), 0); assert.deepEqual([0, 1, 2].map(i => p.free('qwen', i)), [true, false, false]); assert.equal(p.quest('qwen', 0), 500); assert.equal(p.quest('qwen', 0), 0); assert.deepEqual([0, 1, 2].map(i => p.free('qwen', i)), [true, true, false]); p.quest('qwen', 1); assert.equal(p.ready('qwen'), false); assert.equal(p.next('qwen'), 2); p.quest('qwen', 2); assert.equal(p.next('qwen'), null); assert.equal(p.bounty, priceOf('qwen')); assert.equal(p.ready('qwen'), true);
  assert.equal(p.beat('glm'), 0); assert.equal(p.beat('qwen'), 3000); assert.equal(p.beat('qwen'), 0); assert.equal(p.boss, 'glm');
  assert.deepEqual(progress(JSON.parse(JSON.stringify(p.plain()))).plain(), p.plain());
  for (const bad of ['x', 5, [], { beaten: 'a', done: { qwen: 9 }, bounty: 'NaN' }, { beaten: ['glm'], bounty: -4 }]) { const q = progress(bad); assert.equal(q.boss, 'qwen'); assert.equal(q.bounty, 0); }
});

const at = pgn => { const c = new Chess(); for (const m of pgn.split(' ').filter(Boolean)) c.move(m); return (mine, q) => chances(c.history({ verbose: true }), c.moves({ verbose: true }), mine, q); };
test('every quest says what it is for', () => { for (const id of ORDER) for (const q of QUESTS[id]) assert.ok(q.why.length > 20 && q.why.length < 190, q.name); });
test('hints show in any game as soon as the idea can be played, and go away when it cannot', () => {
  const names = (l => l.map(t => t.name)); assert.deepEqual(names(at('')()), []); assert.ok(names(at('e4 e5')()).includes("King's Gambit")); assert.equal(at('e4 e5')().find(t => t.name === "King's Gambit").move.lan, 'f2f4');
  assert.ok(!names(at('e4 e6')()).includes("King's Gambit")); assert.ok(names(at('d4 d5')()).includes("Queen's Gambit")); assert.ok(names(at('e4 c5')()).includes('Smith-Morra Gambit')); assert.deepEqual(at('e4')(), []);
  const c = at('e4 e5 Nf3 Nc6 Bc4 Bc5')(); assert.ok(c.some(t => t.name === 'Rokade' && t.move.flags.includes('k'))); assert.ok(c.some(t => t.name === 'Evans Gambit')); assert.ok(c.length <= 4);
});
test('quests of this boss come first and carry their bounty', () => {
  const l = at('e4 e5')(QUESTS.qwen, QUESTS.qwen[1]); assert.equal(l[0].name, "King's Gambit"); assert.equal(l[0].pay, 500); assert.equal(at('')(QUESTS.qwen, QUESTS.qwen[0])[0].move.lan, 'e2e4');
  assert.equal(at('e4 e5')()[0].pay, 0); assert.ok(at('e4 d5')([QUESTS.muse, QUESTS.kimi, QUESTS.grok, QUESTS.gemini].flat().filter(q => q.kind === 'take')).every(t => t.move));
});
test('every quest has a demo that is legal and really does the quest', () => { for (const id of ORDER) for (const q of QUESTS[id]) { const c = new Chess(); for (const m of demoOf(q)) assert.ok(c.move(m), `${q.name} ${m}`); const s = check(q, c.history({ verbose: true })); if (q.kind !== 'queen') assert.ok(s.done, `${q.name} ${JSON.stringify(s)}`); else assert.equal(s.off, false); } });
test('every text of the tables has an English side', async () => {
  const { EN } = await import('../src/lang.js'), { readFileSync } = await import('node:fs'), read = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), miss = new Set(), need = s => { if (!(s in EN)) miss.add(s); }, strings = s => [...s.matchAll(/'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)].map(m => m[1] ?? m[2]);
  for (const id of ORDER) for (const q of QUESTS[id]) { need(q.why); if (q.kind !== 'line') need(q.name); }
  const life = read('life.js'), main = read('main.js'), cast = read('cast.js'), cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
  strings(cut(life, 'const SAY = {', '\n};')).forEach(need); strings(cut(life, 'const CHAT = [', ';\n')).forEach(need); for (const m of life.matchAll(/say\([^,()]+(?:\([^()]*\))?, '([^']{5,}[ !?][^']*)'/g)) need(m[1]);
  strings(cut(main, 'const CAUSE = {', '};')).forEach(need); strings(cut(main, 'const LINES = {', '\n};')).forEach(need); for (const k of ['SHY', 'QUOTE', 'BRAG']) strings(cut(main, `const ${k} = {`, '};')).forEach(need); for (const m of cast.matchAll(/say: \{(.*?)\} \}/g)) strings(m[1]).forEach(need);
  assert.deepEqual([...miss], []);
});
test('every quest has its own opponent from the crew, each one stronger than the last, up to the boss', async () => {
  const { CREW, eloIn, faceOf, houseOf } = await import('../src/story.js'), { levelFor } = await import('../src/levels.js'); let was = 300;
  for (const id of ORDER) { assert.equal(new Set(CREW[id]).size, 3); for (const q of [0, 1, 2, 'boss']) { const e = eloIn(id, q); assert.ok(e > was, `${id} ${q} ${e}`); was = e; assert.equal(houseOf(faceOf(id, q)), id); } } assert.equal(eloIn('chatgpt', 'boss'), 1500);
  assert.equal(faceOf('qwen', 1), 'qwen:1'); assert.equal(faceOf('qwen', 'boss'), 'qwen'); assert.equal(faceOf('qwen', null), 'qwen');
  let l = levelFor(100); for (let e = 110; e <= 1000; e += 10) { const n = levelFor(e); assert.ok(n.noise <= l.noise && n.slip <= l.slip, `level ${e}`); l = n; } assert.ok(levelFor(1300).depth === 2 && levelFor(1310).depth === 2);
});
test('every boss is stricter than the one before: fewer undos, less time, never the other way', async () => {
  const { rulesOf } = await import('../src/story.js'), { timeOf } = await import('../src/clock.js'), long = id => { const t = timeOf(id); return t.base ? t.base + 40 * t.inc : Infinity; };
  for (const kind of [0, 'boss']) ORDER.slice(1).forEach((id, i) => { const a = rulesOf(ORDER[i], kind), b = rulesOf(id, kind); assert.ok(b.undos <= a.undos && long(b.time) <= long(a.time), `${id} ${kind}`); });
  assert.deepEqual(rulesOf('qwen', 0), { time: 'off', undos: Infinity }); assert.deepEqual(rulesOf('chatgpt', 'boss'), { time: '3|2', undos: 0 });
});
test('an agent gets the body of its model, and public/table.html offers the same models as the game', async () => {
  const { modelIn, fullName, RANK } = await import('../src/story.js'), { readFileSync } = await import('node:fs');
  for (const [name, id] of [['Claude Opus 5.6', 'claude:6'], ['muse spark 1.3', 'muse:6'], ['Kimi K3.2 Flash', 'kimi:5'], ['GLM 5.3 Flash', 'glm:5'], ['GLM 5.3', 'glm:6'], ['Claude', null], ['', null], ['<b>Opus</b>', null]]) assert.equal(modelIn(name), id, name);
  const page = readFileSync(new URL('../public/table.html', import.meta.url), 'utf8'), list = [...page.matchAll(/<option>([^<]+)</g)].map(m => m[1]); assert.deepEqual(list, RANK.flatMap(id => [2, 1, 0].map(k => fullName(id, k)))); assert.ok(list.every(n => n.length <= 24), 'the server cuts names at 24');
});
