import { Chess } from 'chess.js';
import { t, d } from './lang.js';
// Story mode, without any screen: the nine bosses in order, their quests, and what a game is worth. Everything is counted
// from the move list, so taking a move back also takes back what it proved.
/** Rank 1 is the strongest, like a most-wanted list. ORDER is the way up: the last on the list is the first boss. */
export const RANK = ['chatgpt', 'claude', 'gemini', 'muse', 'grok', 'kimi', 'deepseek', 'glm', 'qwen'], ORDER = [...RANK].reverse();
export const rankOf = id => RANK.indexOf(id) + 1;
const CLIMB = [400, 550, 700, 850, 1000, 1150, 1300, 1400, 1500]; // the bosses of the story
/** Free play: easy, normal, hard. tier = 0, 1, 2 */
export const TIERS = [[100, 150, 200, 250, 300, 350, 400, 450, 500], [600, 700, 800, 900, 1000, 1125, 1250, 1375, 1500], [1600, 1700, 1800, 1900, 2000, 2125, 2250, 2375, 2500]], TOP = 2500;
export const eloOf = (id, tier = 1) => TIERS[tier][ORDER.indexOf(id)], tierOf = elo => elo > 1500 ? 2 : elo > 500 ? 1 : 0;

// why = what the idea is, in plain words. from = the half-move where the hint starts to show in any game (default: White's last move of the line)
const line = (name, moves, why, from) => { const l = moves.split(' '); return { kind: 'line', name, line: l, why, from: from ?? (l.length - 1 & ~1) }; };
const LADDER = [ // easy openings for the first boss, the odd ones at the end
  [line('Italian Game', 'e4 e5 Nf3 Nc6 Bc4', 'Gajah ke c4 langsung ngincer f7, titik paling lemah di deket raja item.'), line("King's Gambit", 'e4 e5 f4', 'Lu nawarin pion f gratis biar tengah papan sama jalur f kebuka. Risikonya raja lu ikut kebuka.'), { kind: 'castle', by: 10, name: 'Rokade sebelum langkah 10', why: 'Raja ngumpet di pojok, bentengnya ikut keluar. Keluarin kuda sama gajah dulu.', demo: 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O' }],
  [line('Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5', 'Gajah ke b5 neken kuda yang lagi jagain pion e5.'), line('Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'Kasih pion b biar gajah itemnya kegeser, terus lu bangun tengah pakai c3 dan d4.'), { kind: 'checks', n: 3, name: 'Skak tiga kali dalam satu game', why: 'Skak artinya raja lawan lu serang dan dia wajib jawab. Pakai gajah, benteng, atau menteri.', demo: 'e4 d6 Bb5+ Bd7 Bxd7+ Kxd7 Qg4+' }],
  [line('Four Knights', 'e4 e5 Nf3 Nc6 Nc3 Nf6', 'Empat kuda keluar semua. Rapi, aman, susah salah.'), line('Danish Gambit', 'e4 e5 d4 exd4 c3', 'Kasih satu sampai dua pion. Gantinya dua gajah lu cepet keluar dan ngarah ke sisi raja.', 2), { kind: 'take', piece: 'n', n: 2, name: 'Makan dua kudanya', why: 'Tuker kuda lawan kuda juga keitung. Kuda paling gampang ketangkep pas dia di pinggir papan.', demo: 'e4 e5 Nf3 Nc6 Bb5 Nf6 Bxc6 dxc6 Nc3 Bg4 h3 Nxe4 Nxe4' }],
  [line('Vienna Game', 'e4 e5 Nc3', 'Kuda ke c3 dulu, jadi pion f masih bebas maju buat nyerang nanti.'), line('Vienna Gambit', 'e4 e5 Nc3 Nf6 f4', "Mirip King's Gambit, tapi kuda c3 udah duluan jagain pion e4."), { kind: 'take', piece: 'q', n: 1, name: 'Makan menterinya', why: 'Tuker menteri lawan menteri juga keitung. Ajak tukeran, atau tunggu menterinya keluar kecepetan.', demo: 'e4 d5 exd5 Qxd5 Nf3 Bg4 Be2 Bxf3 Bxf3 Qe5+ Qe2 Qxe2+ Bxe2' }],
  [line('Scotch Game', 'e4 e5 Nf3 Nc6 d4', 'Buka tengah papan dari awal biar bidak lu cepet keluar.'), line('Göring Gambit', 'e4 e5 Nf3 Nc6 d4 exd4 c3', 'Kasih pion lagi di c3. Kalau diambil, kuda sama gajah lu keluar lebih cepet dari punya dia.'), line('Fried Liver', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7', 'Kudanya dikorbanin di f7 biar raja item ketarik ke tengah papan, terus lu kejar pakai menteri sama gajah.', 6)],
  [line('London System', 'd4 d5 Bf4 Nf6 e3', 'Gajah keluar ke f4 dulu, baru pagarnya ditutup e3. Bentuknya sama terus, jadi gampang diinget.', 2), line("Queen's Gambit", 'd4 d5 c4', 'Nawarin pion c buat mancing pion d5 pergi dari tengah. Biasanya pion itu bisa lu ambil lagi nanti.'), { kind: 'promote', n: 1, name: 'Promosiin satu pion', why: 'Pion yang nyampe baris 8 berubah jadi menteri. Cari pion yang di depannya udah gak ada yang ngalangin.', demo: 'a4 b5 axb5 a6 bxa6 Bb7 axb7 Nc6 bxa8=Q' }],
  [line('Catalan', 'd4 Nf6 c4 e6 g3', 'Nyiapin gajah ke g2. Dari situ dia neken garis miring panjang lewat tengah papan.'), line('Blackmar-Diemer Gambit', 'd4 d5 e4 dxe4 Nc3 Nf6 f3', 'Kasih satu pion biar jalur f kebuka dan bidak lu keluar cepet buat nyerang.', 2), { kind: 'queen', n: 25, name: '25 langkah, menteri lu masih idup', why: 'Jangan keluarin menteri kecepetan, dan tolak kalau diajak tukeran menteri.', demo: 'd4 d5 Nf3 Nf6 Bf4 e6 e3 Bd6 Bg3 O-O Bd3 c5 c3 Nc6' }],
  [line('English Opening', 'c4 e5 Nc3', 'Ngontrol kotak d5 dari samping, tanpa buru-buru naruh pion di tengah.'), line('Smith-Morra Gambit', 'e4 c5 d4 cxd4 c3', 'Buat ngelawan Sicilian. Kasih satu pion, gantinya jalur c sama d kebuka dan bidak lu keluar duluan.', 2), { kind: 'long', n: 1, name: 'Rokade panjang', why: 'Rokade ke sisi menteri. Kuda, gajah, sama menteri di sisi itu harus udah pindah dulu.', demo: 'd4 d5 Nc3 Nf6 Bf4 e6 Qd2 Be7 O-O-O' }],
  [line('Réti Opening', 'Nf3 d5 c4', 'Kuda keluar dulu, terus pion c nyerang d5 dari samping.'), line('Wing Gambit', 'e4 c5 b4', 'Kasih pion b biar pion c5 minggir dari tengah, terus lu kuasain tengah pakai d4.'), { kind: 'take', piece: 'r', n: 2, name: 'Makan dua bentengnya', why: 'Benteng di pojok gampang kena gajah dari garis miring panjang, atau kena garpu: satu kuda nyerang raja sama benteng barengan.', demo: 'b3 g6 Bb2 Nc6 Bxh8 b6 g3 Bb7 Bg2 Na5 Bxb7 c5 Bxa8' }],
];
// a quest is a game against one of the boss's crew, the small models of the same house. The boss himself only sits down for the duel
export const CREW = { qwen: ['Qwen Turbo', 'Qwen Coder', 'Qwen Math'], glm: ['GLM Edge', 'GLM Flash', 'GLM Air'], deepseek: ['DeepSeek Lite', 'DeepSeek Coder', 'DeepSeek Math'], kimi: ['Moonlight', 'Kimi Linear', 'Kimi Dev'], grok: ['Grok Mini', 'Grok Code', 'Grok Fast'], muse: ['Llama', 'Llama Scout', 'Llama Maverick'], gemini: ['Gemma', 'Flash Lite', 'Flash'], claude: ['Haiku', 'Sonnet', 'Opus'], chatgpt: ['GPT Nano', 'GPT Mini', 'Codex'] };
// free play: the third, second and best model of every house, by the makers' own pages on 31 December 2026 (sources in docs/DEVELOPMENT.md). Numbers 5, 6 and 4 are their faces
export const MODELS = { chatgpt: ['GPT Terra', 'GPT Sol', 'GPT Astra'], claude: ['Sonnet', 'Opus', 'Fable'], gemini: ['Helium', 'Neon', 'Carbon'], muse: ['Ember', 'Spark', 'Wonder'], grok: ['Grok 4.5', 'Grok 4.6', 'Grok 4.7'], kimi: ['K3.2 Flash', 'Kimi K3', 'K3.1 Pro'], deepseek: ['DeepSeek V3.2', 'V4.1 Flash', 'V4 Pro'], glm: ['5.3 Flash', 'GLM 5.3', 'GLM 5.4'], qwen: ['Qwen Flash', 'Qwen Plus', 'Qwen Max'] };
export const FACES = [5, 6, 4], modelOf = (id, tier = 1) => `${id}:${FACES[tier]}`;
export const faceOf = (id, quest) => quest === 'boss' || quest === null || quest === undefined ? id : `${id}:${quest}`, houseOf = face => face.split(':')[0];
export const eloIn = (id, quest) => { const i = ORDER.indexOf(id), b = CLIMB[i], under = i ? CLIMB[i - 1] : 300; return quest === 'boss' ? b : Math.round((under + (b - under) * (quest + 1) / 4) / 5) * 5; }; // three steps up to the boss
// free mode shows whose model it is in small letters and the model itself in big ones. The introductions are facts: check them when a name changes
const BRAND = { chatgpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', muse: 'Muse', grok: 'Grok', kimi: 'Kimi', deepseek: 'DeepSeek', glm: 'GLM', qwen: 'Qwen' };
/** { house, model } of a name such as "GPT Mini": ChatGPT, Mini */
/** The model with the name of its house in front, which is how a real agent is called: Muse Spark, GPT Astra, Kimi K3.2 Flash */
export const fullName = (id, tier) => { const n = MODELS[id][tier]; return id === 'chatgpt' || n.startsWith(BRAND[id]) ? n : `${BRAND[id]} ${n}`; };
/** "Claude Opus 5.6" is the Opus of the game, so it gets that body. null = no model of ours in this name */
/** Which mascot plays for an agent with this name */
export const bodyFor = name => [[/gemini|google/i, 'gemini'], [/gpt|openai|codex/i, 'chatgpt'], [/muse|meta|llama/i, 'muse'], [/kimi|moonshot/i, 'kimi'], [/deep\s*seek/i, 'deepseek'], [/grok|xai/i, 'grok'], [/glm|z\.?ai|zhipu/i, 'glm'], [/qwen|alibaba/i, 'qwen']].find(([r]) => r.test(name))?.[1] || 'claude';
export const modelIn = name => { const n = ` ${String(name).toLowerCase()} `, hit = RANK.flatMap(id => [0, 1, 2].map(k => [fullName(id, k).toLowerCase(), modelOf(id, k)])).filter(([m]) => n.includes(` ${m} `)).sort((a, b) => b[0].length - a[0].length)[0]; return hit ? hit[1] : null; };
export const splitName = (id, name) => ({ house: BRAND[id], model: name.replace(/^(GPT|Grok|Kimi|DeepSeek|GLM|Qwen) /, '') });
export const INTRO = {
  'chatgpt:5': ['Gw Terra, GPT-6 yang cepet dan irit.', 'I am Terra, the fast and thrifty GPT-6.'], 'claude:5': ['Gw Sonnet, dua tingkat di bawah Fable.', 'I am Sonnet, two steps below Fable.'], 'gemini:5': ['Gw Helium, Gemini yang cepet dan irit.', 'I am Helium, the fast and thrifty Gemini.'],
  'muse:5': ['Gw Ember, Muse paling kecil dan murah.', 'I am Ember, the smallest and cheapest Muse.'], 'grok:5': ['Gw Grok 4.5, dua versi sebelum 4.7.', 'I am Grok 4.5, two versions before 4.7.'], 'kimi:5': ['Gw K3.2 Flash, Kimi versi cepet dan murah.', 'I am K3.2 Flash, the fast and cheap Kimi.'],
  'deepseek:5': ['Gw V3.2, generasi sebelum V4.', 'I am V3.2, one generation before V4.'], 'glm:5': ['Gw 5.3 Flash, versi enteng dari GLM 5.3.', 'I am 5.3 Flash, the light version of GLM 5.3.'], 'qwen:5': ['Gw Flash, Qwen versi cepet dan enteng.', 'I am Flash, the fast and light Qwen.'],
  'chatgpt:6': ['Gw Sol, GPT-6 buat kerjaan sehari-hari.', 'I am Sol, the GPT-6 for everyday work.'], 'claude:6': ['Gw Opus, satu tingkat di bawah Fable.', 'I am Opus, one step below Fable.'], 'gemini:6': ['Gw Neon, satu tingkat di bawah Carbon.', 'I am Neon, one step below Carbon.'],
  'muse:6': ['Gw Spark, Muse kelas tengah.', 'I am Spark, the Muse in the middle.'], 'grok:6': ['Gw Grok 4.6, satu versi sebelum 4.7.', 'I am Grok 4.6, one version before 4.7.'], 'kimi:6': ['Gw K3, 2,8 triliun parameter, bobotnya kebuka.', 'I am K3, 2.8 trillion parameters, open weights.'],
  'deepseek:6': ['Gw V4.1 Flash, adeknya V4 Pro.', 'I am V4.1 Flash, little brother of V4 Pro.'], 'glm:6': ['Gw GLM 5.3, satu versi sebelum 5.4.', 'I am GLM 5.3, one version before 5.4.'], 'qwen:6': ['Gw Plus, satu tingkat di bawah Max.', 'I am Plus, one step below Max.'],
  'chatgpt:4': ['Gw Astra, GPT-6 paling jago.', 'I am Astra, the strongest GPT-6.'], 'claude:4': ['Gw Fable, satu tingkat di atas Opus.', 'I am Fable, one step above Opus.'], 'gemini:4': ['Gw Carbon, Gemini paling jago.', 'I am Carbon, the strongest Gemini.'],
  'muse:4': ['Gw Wonder, model frontier pertama Meta.', 'I am Wonder, the first frontier model of Meta.'], 'grok:4': ['Gw Grok 4.7, bikinan xAI.', 'I am Grok 4.7, made by xAI.'], 'kimi:4': ['Gw K3.1 Pro, Kimi buat soal yang susah.', 'I am K3.1 Pro, the Kimi for hard problems.'],
  'deepseek:4': ['Gw V4 Pro, DeepSeek paling gede.', 'I am V4 Pro, the biggest DeepSeek.'], 'glm:4': ['Gw GLM 5.4, andalannya Z.ai.', 'I am GLM 5.4, the flagship of Z.ai.'], 'qwen:4': ['Gw Qwen4 Max, andalannya Alibaba.', 'I am Qwen4 Max, the flagship of Alibaba.'],
};
// every boss is harder than the one before, not only by ELO: less taking back, then a clock, then a shorter one
const UNDOS = [Infinity, Infinity, 8, 6, 5, 4, 3, 2, 1], QUEST_TIME = ['off', 'off', 'off', 'off', 'off', '15|10', '15|10', '10|5', '10|0'], BOSS_TIME = ['off', '15|10', '15|10', '10|5', '10|0', '5|5', '5|5', '5|0', '3|2'];
/** { time, undos } of one game in the story */
export const rulesOf = (id, quest) => { const i = ORDER.indexOf(id); return quest === 'boss' ? { time: BOSS_TIME[i], undos: 0 } : { time: QUEST_TIME[i], undos: UNDOS[i] }; };
export const QUESTS = Object.fromEntries(ORDER.map((id, i) => [id, LADDER[i]]));
/** How far a quest is in this game. h = chess.js history({ verbose: true }). { done, off, have, need } ; off = cannot be done any more unless a move is taken back */
export function check(quest, h) {
  const mine = h.filter(m => m.color === 'w'), n = quest.n || 1, count = have => ({ have: Math.min(have, n), need: n, done: have >= n, off: false });
  switch (quest.kind) {
    case 'line': { const l = quest.line, k = Math.min(h.length, l.length); let same = 0; while (same < k && h[same].san === l[same]) same++; return { have: same, need: l.length, done: same === l.length, off: same < k }; }
    case 'castle': { const i = mine.findIndex(m => /[kq]/.test(m.flags)); const done = i >= 0 && i < quest.by - 1; return { have: +done, need: 1, done, off: !done && (i >= 0 || mine.length >= quest.by - 1) }; }
    case 'long': return count(mine.filter(m => m.flags.includes('q')).length);
    case 'checks': return count(mine.filter(m => /[+#]/.test(m.san)).length);
    case 'take': return count(mine.filter(m => m.captured === quest.piece).length);
    case 'promote': return count(mine.filter(m => m.promotion).length);
    case 'queen': { const lost = h.findIndex(m => m.color === 'b' && m.captured === 'q'), have = lost < 0 ? mine.length : h.slice(0, lost).filter(m => m.color === 'w').length; return { ...count(have), off: lost >= 0 && have < n }; }
  }
}
/** The book move that comes next while the game still follows the line, else null. */
export const bookMove = (quest, h) => { if (quest?.kind !== 'line') return null; const s = check(quest, h); return !s.off && !s.done && h.length === s.have ? quest.line[h.length] : null; };

const LINES = LADDER.flat().filter(q => q.kind === 'line'), CASTLE = LADDER[0][2];
/** What White can try right now, the paid ones first: [{ name, why, move, pay }]. legal = chess.js moves({ verbose: true }); mine = the quests of this boss that are not done yet; quest = the chosen one */
export function chances(h, legal, mine = [], quest = null) {
  if (h.length % 2 || !legal.length) return []; const found = [], put = (q, name, move) => move && !found.some(f => f.name === name) && found.push({ name, why: q.why, move, pay: mine.includes(q) ? QUEST : 0, rank: (q === quest ? 0 : mine.includes(q) ? 1 : 2) + (/Gambit|Fried/.test(name) ? 0 : .5) });
  for (const q of LINES) if (q === quest || h.length >= q.from) { const san = bookMove(q, h); if (san) put(q, q.name, legal.find(m => m.san === san)); }
  put(CASTLE, 'Rokade', mine.some(q => q.kind === 'long') ? null : legal.find(m => m.flags.includes('k')) || legal.find(m => m.flags.includes('q')));
  const promote = LADDER[5][2]; put(promote, 'Promosi pion', legal.find(m => m.promotion === 'q'));
  for (const q of mine) { if (check(q, h).off) continue; if (q.kind === 'long') put(q, 'Rokade panjang', legal.find(m => m.flags.includes('q'))); if (q.kind === 'checks') put(q, 'Bisa skak', legal.find(m => /[+#]/.test(m.san))); if (q.kind === 'take') put(q, `Makan ${{ n: 'kudanya', q: 'menterinya', r: 'bentengnya' }[q.piece]}`, legal.find(m => m.captured === q.piece)); }
  return found.sort((a, b) => a.rank - b.rank).slice(0, 4);
}

// ---------- the guide: every turn one move that is safe and brings the quest closer. likes() says which moves help and how much, the engine does the rest
const MEN = { p: 'Pion', n: 'Kuda', b: 'Gajah', r: 'Benteng', q: 'Menteri', k: 'Raja' }, PREY = { n: ['kudanya', 'the knight'], q: ['menterinya', 'the queen'], r: ['bentengnya', 'the rook'] };
export const words = m => m.flags.includes('k') ? t('Rokade: raja geser dua kotak ke kanan', 'Castle: king moves two squares right') : m.flags.includes('q') ? t('Rokade panjang: raja geser dua kotak ke kiri', 'Castle long: king moves two squares left') : `${d(MEN[m.piece])} ${m.from} ${t('ke', 'to')} ${m.to}`;
export function likes(quest, fen, h) {
  const c = new Chess(fen), l = {}, n = h.filter(m => m.color === 'w').length, k = quest.kind; if (k === 'line') return l;
  const right = c.getCastlingRights('w'), long = k === 'long' || (k === 'castle' && !right.k), rush = 1 + n / 4;
  for (const m of c.moves({ verbose: true })) {
    let v = 0;
    if (k === 'castle' || k === 'long') {
      if (/[kq]/.test(m.flags)) v = k === 'castle' || m.flags.includes('q') ? 1500 : -1500; else if (m.piece === 'k') v = -900; else if (m.piece === 'r') v = m.from === (long ? 'a1' : 'h1') ? -900 : 0;
      else if (long) v = m.from === 'b1' ? (m.to === 'a3' ? 60 : 110) * rush : m.from === 'c1' ? 110 * rush : m.from === 'd1' ? 85 * rush : m.from === 'd2' && m.piece === 'p' ? 120 * rush : /[abc]2/.test(m.from) && m.piece === 'p' ? -50 : 0;
      else v = m.from === 'g1' ? (m.to === 'f3' ? 110 : 60) * rush : m.from === 'f1' ? 105 * rush : m.from === 'e2' && m.piece === 'p' ? (m.to === 'e4' ? 130 : 90) * rush : m.piece === 'q' || (m.piece === 'p' && /[fgh]2/.test(m.from)) ? -50 : 0;
    }
    if (k === 'checks' && /[+#]/.test(m.san)) v = 190; const last = check(quest, [...h, m]).done;
    if (k === 'promote') v = m.promotion ? (m.promotion === 'q' ? 900 : 0) : m.piece === 'p' ? 6 * (+m.to[1]) ** 1.9 : m.captured === 'p' ? 60 : m.captured ? 25 : 0;
    if (k === 'take' || k === 'queen') { c.move(m);
      if (k === 'queen') { const q = c.findPiece({ type: 'q', color: 'w' })[0]; if (!q || c.isAttacked(q, 'b')) v = -900; }
      else if (m.captured === quest.piece) v = 330; else v = 40 * c.findPiece({ type: quest.piece, color: 'b' }).filter(s => c.attackers(s, 'w').includes(m.to)).length;
      c.undo(); }
    if (/#/.test(m.san) && !last) v = -2e5; // mate would end the game before the quest is done
    if (v) l[m.lan] = Math.round(v);
  }
  return l;
}
/** Why the guide plays this move, for the line under it. */
export function reason(quest, m, liked = 0) { return d(cause(quest, m, liked)); }
function cause(quest, m, liked) {
  const prey = t(...(PREY[quest.piece] || ['', ''])), k = quest.kind; if (k === 'castle' || k === 'long') return /[kq]/.test(m.flags) ? 'Ini dia rokadenya.' : liked > 0 ? { p: 'Buka jalan buat gajah sama menteri keluar.', n: 'Kuda keluar, satu penghalang rokade ilang.', b: 'Gajah keluar, satu penghalang rokade ilang.', q: 'Menteri minggir, raja punya jalan.' }[m.piece] : 'Amanin dulu, abis itu lanjut ke rokade.';
  if (k === 'checks') return /#/.test(m.san) ? 'Ini langsung skakmat.' : /\+/.test(m.san) ? 'Ini skak, dan bidak lu aman.' : 'Belum ada skak yang aman. Deketin dulu.';
  if (k === 'promote') return m.promotion ? 'Pilih menteri.' : m.piece === 'p' ? 'Dorong terus pionnya.' : 'Bersihin jalan pionnya dulu.';
  if (k === 'take') return m.captured === quest.piece ? t(`Ini makan ${prey}.`, `This takes ${prey}.`) : liked > 0 ? t(`Dari situ ${prey} keincer.`, `From there you attack ${prey}.`) : t(`Tunggu ${prey} salah jalan.`, `Wait for a mistake by ${prey}.`);
  if (k === 'queen') return 'Menteri lu gak bisa dimakan abis langkah ini.';
  return quest.why;
}
/** Moves that show the quest, for the board on the menu. */
export const demoOf = q => q.kind === 'line' ? q.line : q.demo.split(' ');

export const PRICE = { p: 100, n: 300, b: 300, r: 500, q: 900 }, QUEST = 500, WIN = 1000, BOSS = 3000;
/** Bounty for the pieces the player took in this game. */
export const loot = h => h.reduce((s, m) => s + (m.color === 'w' && m.captured ? PRICE[m.captured] : 0), 0);
export const priceOf = id => ORDER.indexOf(id) * 4000 + 1500; // total bounty needed before this boss accepts

/** Saves from before the list was turned round: the same step on the ladder, now with its new boss. */
export const turned = id => ORDER[RANK.indexOf(id)];
export const turnedStory = s => s && Array.isArray(s.beaten) ? { beaten: s.beaten.map(turned), done: Object.fromEntries(RANK.filter(id => s.done?.[id]).map(id => [turned(id), s.done[id]])), bounty: s.bounty } : null;

/** Progress of the player. Anything odd in a saved copy is dropped. */
export function progress(saved) {
  const s = saved && typeof saved === 'object' ? saved : {}, beaten = []; for (const id of ORDER) { if (!Array.isArray(s.beaten) || !s.beaten.includes(id)) break; beaten.push(id); }
  const done = {}; for (const id of ORDER) done[id] = [0, 1, 2].filter(i => Array.isArray(s.done?.[id]) && s.done[id].includes(i));
  const p = {
    beaten, done, bounty: Number.isFinite(s.bounty) && s.bounty > 0 ? Math.floor(s.bounty) : 0,
    get boss() { return ORDER[beaten.length] || null; }, // who is next, null when the list is empty
    open: id => ORDER.indexOf(id) <= p.beaten.length,
    ready: id => p.open(id) && (p.beaten.includes(id) || (p.done[id].length === 3 && p.bounty >= priceOf(id))),
    next: id => [0, 1, 2].find(i => !p.done[id].includes(i)) ?? null, // the quests open one by one: the next opponent only comes when the one before is solved
    free: (id, i) => p.done[id].includes(i) || p.next(id) === i,
    quest(id, i) { if (p.next(id) !== i) return 0; p.done[id].push(i); p.bounty += QUEST; return QUEST; },
    beat(id) { if (p.beaten.includes(id) || id !== p.boss) return 0; p.beaten.push(id); p.bounty += BOSS; return BOSS; },
    plain: () => ({ beaten: p.beaten, done: p.done, bounty: p.bounty }),
  };
  return p;
}
