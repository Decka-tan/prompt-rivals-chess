// The chess game inside README.md. Everybody plays White together by opening an issue with a ready-made title; the mascot of the day
// answers with the same brain and strength as in Story mode. Beat it and the next boss sits down.
//   node tools/readme-game.mjs          the issues that are waiting (in .github/workflows/readme-game.yml)
//   node tools/readme-game.mjs draw     only draw the board and the links again
// Titles and names come from strangers: only the two patterns below are used, nothing of the text ends up in a command or in the page.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import { ORDER, RANK, eloIn } from '../src/story.js';
import { BOTS } from '../server/rooms.js';
import { botMove, rest } from '../server/bots.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), AT = 'docs/board/', REPO = /^[\w.-]+\/[\w.-]+$/.test(process.env.GITHUB_REPOSITORY || '') ? process.env.GITHUB_REPOSITORY : 'Decka-tan/prompt-rivals-chess';
export const TITLE = /^My move: ([KQRBNOa-h1-8x+#=-]{2,8}) \(game (\d{1,5}), move (\d{1,3})\)$/, LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const SAY = {
  chatgpt: ['Certainly! I will take that.', 'Want me to make a list?', 'Great question. So, where to?'], claude: ['Take your time, I am here.', 'Feel free to think twice.', 'Sorry, I have to take this.'], gemini: ['We are both waiting.', 'My twin already found it.', 'For the two of us.'],
  muse: ['Come on, darling.', 'I can wait for you.', 'Aw, so sweet of you!'], grok: ['I already got to Mars.', 'So slow, bro.', 'Off to orbit.'], kimi: ['The moon has moved.', 'I will read a novel meanwhile.', 'Light as a feather.'],
  deepseek: ['Hmm, wait. No, go on.', 'I am 40 moves ahead.', 'As calculated.'], glm: ['Yawn.', 'Wake me when you have moved.', 'Oh, I ate it in my sleep.'], qwen: ['Relax, I am peeling an orange.', 'My oranges are getting ripe.', 'Trade it for an orange?'],
};
export const fresh = () => ({ game: 1, boss: ORDER[0], moves: [], by: [], beaten: [], score: { won: 0, drawn: 0, lost: 0 }, people: {}, last: null });
const board = s => { const c = new Chess(); for (const m of s.moves) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); return c; };
const link = l => `[${l}](https://github.com/${l})`, turnOf = s => s.moves.length / 2 + 1, bossLine = id => `${BOTS[id]}, ELO ${eloIn(id, 'boss')}`;

/** One title of an issue. Changes s and returns what to write under the issue; ok = the move was played */
export async function play(s, title, login, answer = botMove) {
  const m = TITLE.exec(title); if (!m || !LOGIN.test(login)) return { ok: false, text: 'That is not a move I can read. Please use one of the links under the board.' };
  if (+m[2] !== s.game || +m[3] !== turnOf(s)) return { ok: false, text: 'Somebody was faster, the board has changed. Have a look and pick a new move.' };
  const c = board(s), boss = s.boss; let v; try { v = c.move(m[1]); } catch { return { ok: false, text: `${m[1]} is not possible here. Please use one of the links under the board.` }; }
  s.moves.push(v.lan); s.by.push(login); s.people[login] = (Object.hasOwn(s.people, login) ? s.people[login] : 0) + 1; let r = null;
  if (!c.isGameOver()) { r = c.move(await answer(c, eloIn(boss, 'boss'))); s.moves.push(r.lan); }
  const text = `You played **${v.san}**.` + (r ? ` ${BOTS[boss]} answered **${r.san}**. "${SAY[boss][s.moves.length % 3 | 0]}"` : ''); s.last = { say: r ? SAY[boss][s.moves.length % 3 | 0] : null };
  if (!c.isGameOver()) return { ok: true, text };
  const won = c.isCheckmate() && c.turn() === 'b', lost = c.isCheckmate() && !won, n = s.game, turns = Math.ceil(s.moves.length / 2); s.score[won ? 'won' : lost ? 'lost' : 'drawn']++;
  if (won) { s.beaten.push({ boss, turns, by: login }); const i = ORDER.indexOf(boss); s.boss = ORDER[(i + 1) % ORDER.length]; }
  Object.assign(s, { game: n + 1, moves: [], by: [], last: { say: null, over: won ? `${link(login)} mated ${BOTS[boss]} in ${turns} moves.` : lost ? `${BOTS[boss]} won game ${n} in ${turns} moves. It wants to play again.` : `Game ${n} against ${BOTS[boss]} was a draw. Once more.` } });
  return { ok: true, text: `${text}\n\n${won ? `**Checkmate, you beat ${BOTS[boss]}!** Next at the table: ${bossLine(s.boss)}.` : lost ? `**Checkmate, ${BOTS[boss]} wins.** A new game is ready.` : '**A draw.** A new game is ready.'}` };
}

// ---------- the picture
const b64 = f => readFileSync(ROOT + f).toString('base64'), COLOURS = { chatgpt: ['#0f9c86', '#94145f'], claude: ['#a9582f', '#5b2611'], gemini: ['#a04fc4', '#2f2a9a'], muse: ['#2a66c9', '#0c5a46'], grok: ['#7b8798', '#39404e'], kimi: ['#3f74c9', '#0e3f7a'], deepseek: ['#4560d0', '#0b1c50'], glm: ['#4a67c9', '#2f5a90'], qwen: ['#4a8a3c', '#7a4a12'] };
export function draw(s) {
  const c = board(s), last = s.moves.at(-1), [dark, wall] = COLOURS[s.boss], out = [], L = 60, T = 206, xy = q => [L + (q.charCodeAt(0) - 97) * 100, T + (8 - q[1]) * 100], used = new Set(c.board().flat().filter(Boolean).map(p => p.color + p.type));
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 1070" width="920" height="1070" role="img" aria-label="Chess board, White to move">`, `<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${b64('assets/anton.woff2')})}text{font-family:A,Impact,sans-serif;fill:#fff3d9}use{filter:drop-shadow(0 1px 3px rgba(0,0,0,.55))}</style>`, '<defs>');
  for (const k of [...used].sort()) out.push(`<image id="${k}" width="94" height="188" href="data:image/webp;base64,${b64(`assets/board/${k}.webp`)}"/>`);
  out.push('</defs>', `<rect width="920" height="1070" rx="22" fill="${wall}"/>`, '<rect x="22" y="168" width="876" height="880" rx="10" fill="#1c1017"/>', `<image x="36" y="12" width="130" height="130" href="data:image/webp;base64,${b64(`assets/avatars/${s.boss}.webp`)}"/>`);
  out.push(`<text x="184" y="78" font-size="58">${BOTS[s.boss]}</text>`, `<text x="186" y="114" font-size="24" opacity=".8">ELO ${eloIn(s.boss, 'boss')}</text>`, `<text x="886" y="78" font-size="34" text-anchor="end">Move ${turnOf(s)}</text>`, `<text x="886" y="114" font-size="24" opacity=".8" text-anchor="end">Game ${s.game}</text>`);
  for (let r = 8; r; r--) for (const f of 'abcdefgh') { const [x, y] = xy(f + r), light = (f.charCodeAt(0) + r) % 2 === 0; out.push(`<rect x="${x}" y="${y}" width="100" height="100" fill="${last && [last.slice(0, 2), last.slice(2, 4)].includes(f + r) ? '#e9c832' : light ? dark : '#f1e6cf'}"/>`); }
  for (let i = 0; i < 8; i++) out.push(`<text x="41" y="${T + 58 + i * 100}" font-size="20" text-anchor="middle" opacity=".7">${8 - i}</text>`, `<text x="${L + 50 + i * 100}" y="${T + 830}" font-size="20" text-anchor="middle" opacity=".7">${'ABCDEFGH'[i]}</text>`);
  for (const row of c.board()) for (const p of row) if (p) { const [x, y] = xy(p.square); out.push(`<use href="#${p.color + p.type}" x="${x + 3}" y="${y - 74}"/>`); }
  out.push('</svg>'); return out.join('\n') + '\n';
}

// ---------- the text around it
const KIND = [['p', 'Pawn'], ['n', 'Knight'], ['b', 'Bishop'], ['r', 'Rook'], ['q', 'Queen'], ['k', 'King']];
export function page(s, img) {
  const c = board(s), all = c.moves({ verbose: true }), h = c.history(), url = m => `https://github.com/${REPO}/issues/new?${new URLSearchParams({ title: `My move: ${m.san} (game ${s.game}, move ${turnOf(s)})`, body: 'Just press the green button. The board changes in about a minute.' }).toString().replaceAll('(', '%28').replaceAll(')', '%29')}`;
  const rows = KIND.map(([k, name]) => [name, all.filter(m => m.piece === k)]).filter(([, l]) => l.length).map(([name, l]) => `| **${name}** | ${l.map(m => `[${m.san}](${url(m)})`).join(' &nbsp; ')} |`);
  const top = Object.entries(s.people).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([l, n]) => `${link(l)} ${n}`).join(', '), said = s.last?.over || (s.last?.say ? `${BOTS[s.boss]} played **${h.at(-1)}**. "${s.last.say}"` : `${BOTS[s.boss]} is waiting for the first move.`), next = ORDER[(ORDER.indexOf(s.boss) + 1) % ORDER.length];
  return [`<p align="center"><img src="${img}" width="560" alt="The board: everybody is White, ${BOTS[s.boss]} is Black"></p>`, '', `<p align="center">${said.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>')}</p>`, '',
    '| Your move | Click one, then press the green button |', '|:--|:--|', ...rows, '', '<details>', `<summary>Game ${s.game} so far: ${h.length ? `${Math.ceil(h.length / 2)} move${h.length > 2 ? 's' : ''}` : 'nothing yet'}. Next after ${BOTS[s.boss]}: ${BOTS[next]}</summary>`, '',
    h.length ? h.map((m, i) => i % 2 ? m : `${i / 2 + 1}. ${m}`).join(' ') : 'Be the first.', '', `Against the mascots: ${s.score.won} won, ${s.score.drawn} drawn, ${s.score.lost} lost.${s.beaten.length ? ` Beaten: ${s.beaten.slice(-9).map(b => `${BOTS[b.boss]} (${b.turns} moves, mate by ${link(b.by)})`).join(', ')}.` : ''}`, ...(top ? ['', `Most moves: ${top}.`] : []), '', '</details>'].join('\n');
}
export function write(s) {
  const name = `game-${s.game}-${s.moves.length}.svg`; for (const f of readdirSync(ROOT + AT)) if (/^game-\d+-\d+\.svg$/.test(f) && f !== name) rmSync(ROOT + AT + f);
  writeFileSync(ROOT + AT + name, draw(s)); writeFileSync(ROOT + AT + 'game.json', JSON.stringify(s, null, 1) + '\n'); const md = readFileSync(ROOT + 'README.md', 'utf8'), a = '<!-- board:start -->', b = '<!-- board:end -->', i = md.indexOf(a), j = md.indexOf(b); if (i < 0 || j < i) throw Error('README.md has no place for the board');
  writeFileSync(ROOT + 'README.md', md.slice(0, i + a.length) + '\n' + page(s, AT + name) + '\n' + md.slice(j));
}
const load = () => existsSync(ROOT + AT + 'game.json') ? JSON.parse(readFileSync(ROOT + AT + 'game.json', 'utf8')) : fresh();

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = load(); if (process.argv[2] === 'draw') { write(s); process.exit(); }
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8' }), api = (path, method, body) => JSON.parse(execFileSync('gh', ['api', `repos/${REPO}/${path}`, '-X', method, ...(body ? ['--input', '-'] : [])], { encoding: 'utf8', input: body && JSON.stringify(body) }) || 'null');
  const open = api('issues?state=open&sort=created&direction=asc&per_page=50', 'GET').filter(i => !i.pull_request && i.title.startsWith('My move:')), done = [];
  for (const i of open) done.push([i.number, await play(s, i.title, i.user.login)]); rest();
  if (done.some(([, r]) => r.ok)) { // the board first, then the answers, so that nobody reads about a move that is not there
    write(s); run('git', 'add', 'README.md', 'docs/board'); run('git', 'commit', '-qm', `README game ${s.game}: move ${turnOf(s)}`); for (let k = 0; ; k++) try { run('git', 'pull', '-q', '--rebase'); run('git', 'push', '-q'); break; } catch (e) { if (k > 3) throw e; }
  }
  for (const [n, r] of done) { api(`issues/${n}/comments`, 'POST', { body: `${r.text}\n\n[Back to the board](https://github.com/${REPO}#your-move)` }); api(`issues/${n}`, 'PATCH', { state: 'closed', state_reason: r.ok ? 'completed' : 'not_planned' }); }
}
