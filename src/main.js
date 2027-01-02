import { timeOf, newClock, oldClock, running, press as pressClock, canWin, show as showTime } from './clock.js';
import { Chess } from 'chess.js';
import { createWorld, V, clamp, smooth, squarePos, calm } from './world.js';
import { loadModel } from './model.js';
import { createPieces, createMarks, HEIGHT } from './pieces.js';
import { createMascot } from './mascot.js';
import { habitsOf } from './stances.js';
import { LOOK, bodyFor, person } from './cast.js';
import { COLOURS, HEADS, EXTRAS, build, createPortraits, isYou, parts } from './avatar.js';
import { createSettings } from './settings.js';
import { warmUp, engineMove, guideMove, openRoom, standings, fetchReplay, whenNewer, whenUninvited, keepPass } from './brain.js';
import { createArena } from './arena.js';
import { createHand } from './hand.js';
import { createDirector } from './director.js';
import { createVersus } from './versus.js';
import { fullName, modelIn, ORDER, RANK, rankOf, turned, turnedStory, QUESTS, eloOf, eloIn, rulesOf, TOP, tierOf, splitName, INTRO, faceOf, modelOf, houseOf, check, bookMove, chances, likes, reason, words, demoOf, loot, priceOf, progress, WIN, BOSS } from './story.js';
import { addGame, oldRecords, long, pace } from './record.js';
import { createPodium } from './podium.js';
import { createCaptures } from './captures.js';
import { createLife } from './life.js';
import { playSoft, noteSounds, playScore, play, unlock, setSound, setMusic, setVolume, musicNow } from './sound.js';
import { t, d, isEn, setLang, page } from './lang.js';

const $ = id => document.getElementById(id), canvas = $('board'), SAVE = 'prompt-rivals-game-4', ROOM = 'prompt-rivals-rooms', STORY = 'prompt-rivals-story-2', RECORDS = 'prompt-rivals-records', PANEL = 'prompt-rivals-panel';
const AVATAR = import.meta.glob('../assets/avatars/*.webp', { eager: true, query: '?url', import: 'default' }), avatar = id => { const i = new Image(); if (isYou(id)) person(id); if (LOOK[id].person) portrait(id).then(u => { i.src = u; }); else i.src = AVATAR[`../assets/avatars/${houseOf(id)}.webp`]; i.className = id === houseOf(id) || LOOK[id].person ? '' : LOOK[id].max ? 'max' : LOOK[id].small ? 'crew' : ''; i.alt = ''; i.width = i.height = 104; i.decoding = 'async'; return i; };
const TINT = { chatgpt: '#c8247f', claude: '#d9663c', gemini: '#4d49e6', muse: '#0f8f6b', grok: '#6f7b94', kimi: '#1d6bd0', deepseek: '#2b4bc4', glm: '#5b96dc', qwen: '#bf761c' }, tint = id => LOOK[id]?.person ? CARD[parts(id)[2]] : TINT[houseOf(id)]; // the colour of each AI on the menus
const CARD = ['#8d7550', '#5b5268', '#a87708', '#9c2620', '#b43f77', '#4c2fb0', '#1d4fb8', '#127350']; // behind an avatar: darker than its outfit
const BRAG = { chatgpt: 'Skakmatnya udah gw temuin. Silakan jalan.', claude: 'Ceritanya pendek. Di akhir lu kalah.', gemini: 'Lu main satu papan, gw seribu.', muse: 'Keajaiban dunia kedelapan: lu menang.', grok: 'Skakmatnya udah meluncur.', kimi: 'Gw hafal sejuta game. Punya lu juga.', deepseek: 'Gw mikir dalem. Banget.', glm: 'Gw udah bangun. Sayangnya buat lu.', qwen: 'Jeruknya mateng. Giliran lu diperes.' }; // the frontier models
const SHY = { chatgpt: 'Boleh nanya balik? Kudanya jalan gimana ya?', claude: 'Gw kalahnya sopan kok.', gemini: 'Kita berdua, jadi otaknya dibagi dua.', muse: 'Jangan galak-galak ya sama aku.', grok: 'Roketnya masih latihan nyala.', kimi: 'Gw masih ngafalin nama bidaknya.', deepseek: 'Gw mikirnya dangkal, tapi niat.', glm: 'Lima menit lagi ya. Hoaam.', qwen: 'Jeruknya masih asem. Gw juga.' }; // the small models
const QUOTE = { chatgpt: 'Pertanyaan bagus. Jawabannya: lu kalah.', claude: 'Gw jelasin dulu ya kenapa lu bakal kalah.', gemini: 'Gw udah liat semua kemungkinan. Lu gak ada di situ.', muse: 'Sini, gw temenin kalah.', grok: 'Ini lebih gampang dari mendarat di Mars.', kimi: 'Gw inget semua blunder lu.', deepseek: 'Modal gw kecil. Lu juga.', glm: 'Ngantuk. Cepet ya.', qwen: 'Pelan-pelan, gw masih belajar.' };
const NAME = { p: 'Pion', n: 'Kuda', b: 'Gajah', r: 'Benteng', q: 'Menteri', k: 'Raja' };

let world;
try { world = await createWorld(canvas); } catch (e) { $('start').firstElementChild.textContent = t('Browser ini gak bisa 3D', 'This browser cannot do 3D'); throw e; }
const model = await loadModel().catch(e => { $('start').firstElementChild.textContent = t('Gagal muat, coba refresh', 'Loading failed, try refresh'); throw e; });
const set = createPieces(world, model), marks = createMarks(world); model.figures = { GEO: set.GEO, EYES: set.EYES, mane: model.geo('mane') };
const portrait = createPortraits(world, (w, id) => createMascot(w, model, person(id)));
const stored = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const keep = (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch { /* private mode */ } };

// ---------- the player: name and avatar, and the settings
const WHO = 'prompt-rivals-name', PREFS = 'prompt-rivals-settings', you = (o => ({ name: typeof o?.name === 'string' ? o.name.slice(0, 18) : '', face: person(isYou(o?.face) ? o.face : build([HEADS, COLOURS, COLOURS, EXTRAS].map(l => Math.random() * l.length | 0))) }))(stored(WHO)); keep(WHO, you);
const prefs = (o => { const n = v => Number.isInteger(v) && v >= 0 && v <= 100 ? v : 100; return { music: n(o?.music), effects: n(o?.effects), tips: o?.tips !== false, gfx: ['auto', 'low', 'high'].includes(o?.gfx) ? o.gfx : 'auto' }; })(stored(PREFS)); setVolume(prefs.music / 100, prefs.effects / 100);
// ---------- who plays. A game: mode story | free | agents, foe, tier (0 easy, 1 normal, 2 hard), elo, quest (0..2, 'boss' or null), dress = which colour set, banked = bounty already paid for pieces, paid = the win was paid
const records = oldRecords(stored(RECORDS), id => Object.hasOwn(LOOK, id)), beat = id => records[id]?.w > 0;
const chess = new Chess(), career = progress(stored(STORY) || turnedStory(stored('prompt-rivals-story')));
let game = { mode: 'free', foe: 'chatgpt', tier: 1, elo: eloOf('chatgpt'), quest: null, dress: 0, banked: 0, time: 'off', clock: null, past: [], undos: Infinity, over: null }, room = null; // room = the running game with agents
let mine = 'w'; // the colour of the player. Only online he can have Black: then the board is turned
const setMine = c => { mine = c; world.setFlip(c === 'b'); }, opp = () => sides[other(mine)], online = () => !!room?.online;
let sides = null; // { w, b }: { kind: you | bot | agent, name, foe }
const face = () => game.mode === 'free' ? modelOf(game.foe, game.tier) : faceOf(game.foe, game.quest); // who really sits there: the boss, one of the crew for a quest, or the model that was picked
const bodyOf = (name = '') => modelIn(name) || bodyFor(name);
const sidesOf = () => { if (online()) return room.sides(); if (game.mode !== 'agents') return { w: { kind: 'you', name: t('Lu', 'You') }, b: { kind: 'bot', name: LOOK[face()].name, foe: face() } };
  const v = room?.state.seats, one = c => { const s = v?.[c]; return !s || s.kind === 'person' ? { kind: 'you', name: t('Lu', 'You') } : { kind: s.kind, name: s.name || 'Agent', foe: s.kind === 'bot' ? modelOf(s.foe, tierOf(s.elo)) : bodyOf(s.name) }; }; return { w: one('w'), b: one('b') }; };
sides = sidesOf();
const duel = () => sides.w.kind !== 'you' && sides.b.kind !== 'you'; function other(c) { return c === 'w' ? 'b' : 'w'; }
const cast = {}, seats = { w: null, b: null }; let mascot; // bodies are built the first time they are needed; mascot = the one across the table
function sit(id, white = null, coat) {
  const kb = id + 'b', kw = white && white + 'w'; cast[kb] ||= createMascot(world, model, id); if (kw) cast[kw] ||= createMascot(world, model, white, true);
  for (const k in cast) cast[k].show(k === kb || k === kw); mascot = seats[other(mine)] = cast[kb]; seats[mine] = kw ? cast[kw] : null; for (const m of [seats.w, seats.b]) m?.set('idle'); world.setDuel(!!white); for (const m of [seats.w, seats.b]) m?.all.traverse(o => { if (o.userData.column) o.visible = !white; }); // the columns stand between the camera and the board of a duel
  const was = hall; hall = !!white; if (dressed !== id || was !== hall || (coat !== undefined && coat !== dress)) paintRoom(id, coat);
}
// choosing another AI: the camera stays, the table with its mascot spins once round, and in the fastest part the next one takes the chair
let wanted = null, coat, turning = false;
async function swap(id, colours, half) { // half = called at the moment nobody can see the table
  wanted = id; coat = colours; if (turning) return; if (calm || !mascot || document.hidden) { sit(id, null, coat); half?.(); return; }
  const n = turnId, now = () => mascot === cast[wanted + 'b'] && dressed === wanted; turning = true;
  while (!now()) {
    const pos = f => rankOf(houseOf(f)) + (+(f.split(':')[1] ?? 3)) / 10, from = mascot === cast[dressed + 'b'] ? pos(dressed) : 0, way = pos(wanted) >= from ? 1 : -1; if (!cast[wanted + 'b']) { cast[wanted + 'b'] = createMascot(world, model, wanted); world.prepare(cast[wanted + 'b'].all); } cast[wanted + 'b'].show(false); play('whoosh'); let done = false;
    await tween(1.05, x => { world.whirl(way * Math.PI * 2 * (x * x * x * (x * (6 * x - 15) + 10))); if (x >= .5 && !done) { done = true; sit(wanted, null, coat); mascot.set('idle'); half?.(); } if (x === 1) world.whirl(0); }); if (n !== turnId) return;
  }
  turning = false;
}
function stopTurning() { turning = false; wanted = null; world.whirl(0); }
let building = 0; function buildAll() { // the others are made one by one while the card is open, so the first spin does not stutter
  if (world.light) return; // on a weak device each is made when it is needed
  clearTimeout(building); building = setTimeout(() => { const id = RANK.map(id => sel.mode === 'story' ? id : modelOf(id, sel.tier)).find(id => !cast[id + 'b']); if (!id || document.body.dataset.screen === 'play') return; if (!turning) { cast[id + 'b'] = createMascot(world, model, id); cast[id + 'b'].show(false); world.prepare(cast[id + 'b'].all); } buildAll(); }, 260);
}
let dressed = null, dress = 0, hall = false; // which AI and which of its colour sets, or the room of a duel
// a duel is played in one room, whoever meets: the brick table, the green board and the wine wall of the first video
const HALL = { table: '#a8442b', dark: '#1f6f6c', light: '#ecd6a6', wall: '#7a1550', rim: '#8fe8d0', accent: '#1a1a1e' };
function paintRoom(id, n = Math.random() * 3 | 0) { world.lights.sky.value = hall ? .72 : 1; if (hall) { world.theme(HALL, dressed === null); dressed = id; dress = n; return; } const l = LOOK[id], [table, dark, light] = l.sets[n]; world.theme({ table, dark, light, wall: l.wall, rim: l.rim, accent: l.vest }, dressed === null); dressed = id; dress = n; }
const newColours = id => paintRoom(id, dressed === id ? (dress + 1 + (Math.random() * 2 | 0)) % 3 : Math.random() * 3 | 0); // never the same set twice in a row
let started = false, busy = false, ended = false, thinking = null, picked = null, targets = [], cursor = null, focus = null, turnId = 0, drag = null;

// ---------- little timeline: everything that moves runs on the render clock
const runs = new Set();
const tween = (dur, fn) => new Promise(res => runs.add({ x: 0, dur, fn, res }));
const wait = s => tween(s, () => {});
const bump = x => 4 * x * (1 - x);
const aside = k => { if (!duel()) playSoft(k); }; // two agents talk: whoever gets taken dies without a sound, only the wood of the move is heard
const gags = createCaptures(world, marks, tween, aside);
// the taken pieces live on beside the board. How each one died, for when somebody asks
const WAY = { uppercut: 'sky', jungkat: 'sky', per: 'sky', balon: 'sky', pancing: 'sky', capit: 'sky', roket: 'rocket', ufo: 'ufo', portal: 'portal', lubang: 'door', jebakan: 'door', bor: 'door', nancep: 'door', hantu: 'ghost', kado: 'gift', sulap: 'hat', magnet: 'shot' }; // how he comes back fits how he left
const CAUSE = { senggol: 'kesenggol', pantul: 'mantul', baling: 'dibaling', injek: 'keinjek', uppercut: 'kena uppercut', tepuk: 'ditepuk', bowling: 'bola bowling', nancep: 'nancep', sabun: 'kepleset sabun', bor: 'dibor', pingsan: 'pingsan', golf: 'dipukul golf', jungkat: 'jungkat-jungkit', domino: 'ketimpa domino', sundul: 'disundul', banting: 'dibanting', tiup: 'ditiup doang', teriak: 'diteriakin', makan: 'dimakan beneran', landasan: 'ketiban besi', palu: 'kena palu', tinju: 'ditinju', bom: 'bom', petir: 'kesamber petir', es: 'beku', ufo: 'diculik UFO', roket: 'naik roket', kembung: 'kembung', balon: 'kebawa balon', gelembung: 'kejebak gelembung', lubang: 'jatoh ke lubang', per: 'kena per', pisang: 'pisang', pancing: 'kepancing', capit: 'mesin capit', magnet: 'ketarik magnet', tornado: 'tornado', portal: 'salah masuk portal', parasut: 'terjun', petasan: 'petasan', pecah: 'pecah', leleh: 'meleleh', hantu: 'ketemu hantu', koin: 'jadi koin', kabur: 'kabur, ketangkep', nyerah: 'nyerah', sapu: 'disapu', jebakan: 'kena jebakan', kado: 'dikadoin', sulap: 'disulap' };
const life = createLife(world, set, gags, aside), taken = () => chess.history({ verbose: true }).filter(m => m.captured).map(m => ({ type: m.captured, color: m.color === 'w' ? 'b' : 'w' }));

// ---------- pieces follow the rules engine
const pieceAt = s => set.pieces.find(p => p.sq === s && !p.gone);
function sync(c = chess) { // make the 3D board equal to a position: the real one (start, undo, reload) or the one of a demo
  const want = c.board().flat().filter(Boolean), free = new Set(set.pieces), left = [];
  for (const w of want) { const p = [...free].find(p => p.sq === w.square && p.type === w.type && p.color === w.color && !p.gone); if (p) { free.delete(p); settle(p, w.square); } else left.push(w); }
  for (const w of left) { const p = [...free].find(p => p.type === w.type && p.color === w.color && !p.gone); if (p) { free.delete(p); slide(p, w.square); } else { const n = set.make(w.type, w.color, w.square); n.squash = .9; tween(.25, x => { n.squash = .9 * (1 - x); }); } }
  for (const p of free) set.drop(p);
  life.sync(c === chess ? taken() : []);
}
function settle(p, sq) { p.sq = sq; p.hop = p.squash = p.fear = p.lift = 0; p.lean.set(0, 0, 0); p.tum.set(0, 0, 0); p.spin = 0; p.size = p.fat = 1; p.paint(null); p.look = null; p.root.position.copy(squarePos(sq)); }
function slide(p, sq, dur = .28) { const a = p.root.position.clone().setY(0), b = squarePos(sq); p.sq = sq; return tween(dur, x => { const y = p.root.position.y; p.root.position.lerpVectors(a, b, smooth(x)).setY(y); if (x === 1) settle(p, sq); }); }

// the mascot takes the piece between thumb and index finger, brings it over and lets go; squares he cannot reach get a throw
async function carry(who, p, plan, from, to, grip, vic, S, high) {
  const id = turnId, gone = () => id !== turnId, over = from.clone().add(grip).add(V(0, .55, 0)), h = who.hand, put = (at, y) => { h.at.copy(at).setY(y + grip.y); p.root.position.x = at.x; p.root.position.z = at.z; p.hop = y; };
  if (who.mood !== 'panic') who.set('idle'); who.reach(plan, over);
  if (vic) { vic.look = from; tween(.3, x => { vic.fear = x; }); }
  await tween(.27, () => {}); if (gone()) return;
  await tween(.13, x => { h.at.copy(from).add(grip).y += .55 * (1 - smooth(x)); h.grip = clamp(x * 2 - 1); }); if (gone()) return;
  play('pick'); p.fear = .5;
  const all = plan.u >= 1, goal = vic ? S : to, end = all ? goal : from.clone().lerp(to, plan.u), dist = from.distanceTo(end), up = high ? 1.05 : .6;
  await tween(clamp(.26 + dist * .05, .3, .5), x => put(from.clone().lerp(end, smooth(x)), up * smooth(x / .45))); if (gone()) return;
  if (all && vic) return { put, up }; // the hand stays for the capture
  if (all) { await tween(.13, x => put(end, up * (1 - smooth(x)))); if (gone()) return; }
  else { // the throw: the hand lets go, the piece flies on
    const dir = goal.clone().sub(end).normalize(); who.free(); await tween(clamp(.16 + end.distanceTo(goal) * .045, .2, .38), x => { p.root.position.lerpVectors(end, goal, x).setY(p.root.position.y); p.hop = up * (1 - x * x) + .5 * bump(x); p.lean.copy(dir).multiplyScalar(-.45 * bump(x)); }); if (gone()) return;
  }
  p.hop = 0; p.lean.set(0, 0, 0); p.fear = 0; who.free(); if (!vic) play('move'); return { free: true };
}

async function animate(m) {
  const p = pieceAt(m.from), to = squarePos(m.to), from = p.root.position.clone().setY(0), dir = to.clone().sub(from), dist = dir.length(); dir.normalize();
  const vicSq = m.isEnPassant() ? m.to[0] + m.from[1] : m.to, vic = m.captured ? pieceAt(vicSq) : null;
  p.lift = 0; p.look = to; focus = to; let rookThere = null;
  if (m.isKingsideCastle() || m.isQueensideCastle()) { const r = m.to[1], k = m.isKingsideCastle(), rook = pieceAt((k ? 'h' : 'a') + r); rookThere = wait(.12).then(() => slide(rook, (k ? 'f' : 'd') + r, .34)); }
  p.sq = m.to; if (vic) vic.gone = true;
  const knight = m.piece === 'n', jump = knight || m.isKingsideCastle() || m.isQueensideCastle() ? .9 : .16, dur = clamp(.2 + dist * .035, .24, .42), id = turnId;
  const grip = V(0, HEIGHT[p.type] - .24, 0), hand = seats[m.color], P = squarePos(vicSq), d = P.clone().sub(from).normalize();
  const plan = hand ? hand.plan(from.clone().add(grip), to.clone().add(grip)) : null;
  const S = knight && !plan ? from.clone() : P.clone().addScaledVector(d, knight ? -.95 : -.85); let held = null; // S = where the attacker stands during the capture
  if (plan) { held = await carry(hand, p, plan, from, to, grip, vic, S, knight || jump > .5); if (!held || id !== turnId) return; if (held.free) held = null; }
  else if (vic) {
    vic.look = from; tween(.16, x => { vic.fear = x; }); await tween(.18, x => { p.squash = .14 * bump(x); p.lean.copy(dir).multiplyScalar(-.16 * bump(x)); });
    if (!knight) await tween(dur * .8, x => { p.root.position.lerpVectors(from, S, smooth(x)); p.hop = jump * bump(x); });
  } else { await tween(dur, x => { p.root.position.lerpVectors(from, to, smooth(x)); p.hop = jump * bump(x) * (dist > 1.2 || knight ? 1 : .8); p.lean.copy(dir).multiplyScalar(.2 * bump(x)); }); play('move'); }
  if (vic) {
    const A = { p: p.root.position.clone().setY(0), y: held ? held.up : 0 }, c = { a: p, v: vic, P, S, d, A, goal: life.goal(vic.color), flung: false, fling(o) { c.flung = true; life.fling(vic, { goal: c.goal, cause: CAUSE[c.id], ...o }); }, rest: A.y, move(at, y) { A.p.copy(at).setY(0); A.y = y; if (held) held.put(A.p, y); else { p.root.position.x = at.x; p.root.position.z = at.z; p.hop = y; } },
      async loose() { if (!held) return; held = null; hand.free(); const y = A.y; c.rest = knight ? y : 0; await tween(.1, x => c.move(A.p, y + (c.rest - y) * x)); } };
    const how = await gags.play(c); set.drop(vic); if (!c.flung) life.arrive(vic.type, vic.color, { cause: CAUSE[how], way: WAY[how] || ['grave', 'angel', 'ghost'][Math.random() * 3 | 0], delay: WAY[how] === 'sky' ? .9 : hand && m.captured !== 'q' ? 1.6 : .35 }); const a = A.p.clone(), y = A.y, far = a.distanceTo(to) > 1.3; if (far) aside('whoosh');
    await tween(far ? .24 : .15, x => c.move(a.clone().lerp(to, smooth(x)), y * (1 - x * x) + (far ? .9 : .12) * bump(x))); play('move'); if (held) hand.free(); p.hop = 0;
  }
  if (m.promotion) { const n = set.make(m.promotion, m.color, m.to); set.drop(p); marks.poof(to); n.squash = .7; await tween(.4, x => { n.squash = .7 * (1 - x) - .18 * bump(x); n.hop = .5 * bump(x); }); settle(n, m.to); }
  else { tween(.22, x => { p.squash = .16 * bump(x) * (1 - x); if (x === 1) settle(p, m.to); }); }
  await rookThere;
}

// ---------- screen words
const say = s => { $('status').textContent = s; };
function shout(s, hot) { const e = $('shout'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = hot ? 'on hot' : 'on'; }
function paint() {
  const l = [], h = chess.history({ verbose: true }).at(-1);
  if (!started && !ended) { marks.set([]); return; }
  if (h) l.push(['last', h.from], ['last', h.to]);
  if (chess.inCheck()) l.push(['check', chess.findPiece({ type: 'k', color: chess.turn() })[0]]);
  if (picked) { l.push(['pick', picked]); for (const m of targets) l.push([m.captured ? 'hit' : 'go', m.to]); }
  tips(); const next = tip?.lit && tip.move; if (next && !picked) l.push(['book', next.from], ['book', next.to]); else if (next && next.from === picked) l.push(['book', next.to]);
  if (cursor && document.activeElement === canvas) l.push(['cursor', cursor]);
  marks.set(l);
  $('undo').hidden = !mayUndo(); $('undo').disabled = busy || chess.history().length < 2; $('undo').lastElementChild.textContent = t('Balikin', 'Undo') + (Number.isFinite(game.undos) && game.mode === 'story' ? ` ${game.undos}` : ''); $('resign').hidden = !mayResign(); $('resign').disabled = chess.history().length < 2; $('again').hidden = online(); $('draw').hidden = !mayDraw(); drawOffer(); notes(); goal();
}
// the side panel on wide screens: moves so far and what was taken
const WORTH = { q: 9, r: 5, b: 3, n: 3, p: 1 }; let noted = null;
function notes() {
  const h = chess.history({ verbose: true }), key = sides.w.name + sides.b.name + h.map(m => m.san).join(); if (key === noted) return; noted = key;
  const cell = (m, i) => { const e = document.createElement('span'); e.textContent = m?.san || ''; if (i === h.length - 1) e.className = 'now'; return e; };
  $('log').replaceChildren(...Array.from({ length: Math.ceil(h.length / 2) }, (_, i) => { const li = document.createElement('li'); li.append(cell(h[i * 2], i * 2), cell(h[i * 2 + 1], i * 2 + 1)); return li; }));
  const MAN = { q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' }, round = $('clock').querySelector('strong small'); round.textContent = t(`GERAKAN ${Math.max(1, Math.ceil(h.length / 2))}`, `MOVE ${Math.max(1, Math.ceil(h.length / 2))}`);
  const got = c => h.reduce((s, m) => s + (m.color === c ? WORTH[m.captured] || 0 : 0) + (m.color === c && m.promotion ? WORTH[m.promotion] - 1 : 0), 0), lead = got('w') - got('b'); // the board of a duel: what each side took and what it is worth
  for (const c of ['w', 'b']) { const e = $('clock').querySelector(`.${c}`), took = h.filter(m => m.color === c && m.captured).map(m => m.captured).sort((a, b) => WORTH[b] - WORTH[a]); e.querySelector('small').textContent = took.map(p => MAN[p] + '\uFE0E').join(''); const more = c === 'w' ? lead : -lead; if (more > 0) { const n = el('u', `+${more}`); if (c === 'w') e.querySelector('small').prepend(n); else e.querySelector('small').append(n); } }
  $('taken').textContent = lead ? t(`${sides[lead > 0 ? 'w' : 'b'].name} unggul ${Math.abs(lead)}`, `${sides[lead > 0 ? 'w' : 'b'].name} +${Math.abs(lead)}`) : t('Bidak imbang', 'Even'); $('notes').hidden = !h.length;
  $('log').scrollTop = 1e6; // last: the rows above take room from the list
}
const save = () => { if (online()) return; if (room) keepRooms(); else keep(SAVE, { ...game, moves: chess.history() }); }; // the server keeps a game with agents

// ---------- story: quests and bounty, counted from the moves
const history = () => chess.history({ verbose: true }), quest = () => game.mode === 'story' && game.quest !== 'boss' ? QUESTS[game.foe][game.quest] : null;
const mayUndo = () => !room && !game.over && (game.mode === 'story' ? game.undos > 0 : !game.clock), isOver = () => !!game.over || chess.isGameOver();
const mayResign = () => started && !ended && (!room || online()) && !duel() && !mayUndo();
const mayDraw = () => online() && started && !ended && !duel() && opp().person;
function drawOffer() { const o = online() && room.match?.offer, b = $('draw'); b.classList.toggle('ask', !!o && o !== mine); b.disabled = chess.history().length < 2 || o === mine; b.lastElementChild.textContent = o === mine ? t('Ditawarin', 'Offered') : o ? t('Terima seri', 'Accept draw') : t('Seri', 'Draw'); }
const nextInBook = () => { const san = bookMove(quest(), history()); return san ? chess.moves({ verbose: true }).find(m => m.san === san) : null; };
const dot = n => isEn() ? String(n) : String(n).replace('.', ',');
const rp = n => n.toLocaleString(isEn() ? 'en-US' : 'id-ID');
let gainTimer = 0; function gain(s) { const e = $('gain'); clearTimeout(gainTimer); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on'; gainTimer = setTimeout(() => { e.textContent = ''; e.className = ''; }, 2600); }
function bank() { // after every move of the player
  if (game.mode !== 'story') return; const h = history(), was = career.ready(game.foe), more = Math.max(0, loot(h) - game.banked); game.banked += more; career.bounty += more;
  const won = QUESTS[game.foe].filter((q, i) => i === game.quest && check(q, h).done && career.quest(game.foe, i));
  if (more || won.length) { gain([...won.map(q => `${d(q.name)}${t(', beres!', ', done!')} +500`), more ? `+${rp(more)} bounty` : ''].filter(Boolean).join('\n')); if (won.length) { play('magic'); shout('QUEST!'); } else play('coin'); }
  if (!was && career.ready(game.foe) && !career.beaten.includes(game.foe)) wait(1.6).then(() => gain(t(`${LOOK[game.foe].name} turun tangan!`, `${LOOK[game.foe].name} wants you now!`)));
  keep(STORY, career.plain()); save();
}
function goal() {
  const e = $('goal'), q = quest(), hid = e.hidden; e.hidden = game.mode !== 'story'; if (!e.hidden) {
    if (!q) e.textContent = t(`Duel lawan bos. Bounty ${rp(career.bounty)}`, `Boss duel. Bounty ${rp(career.bounty)}`);
    else {
      const c = check(q, history()), done = career.done[game.foe].includes(game.quest), over = c.done || (done && q.kind !== 'line'), lit = tip?.quest && tip.lit && started && !busy, n = q.kind === 'line' ? ` ${(c.have >> 1) + 1}/${(c.need + 1) >> 1}` : c.need > 1 ? ` ${c.have}/${c.need}` : '';
      e.replaceChildren(el('b', d(q.name) + (over || c.off ? '' : n)), el('span', over ? t('Beres. Sisanya cari bounty', 'Done. Now collect bounty') : c.off ? (q.kind === 'line' ? t('Keluar jalur. Pencet Balikin buat nyoba lagi', 'Off the line. Press Undo to try again') : t('Udah gak kekejar di game ini. Pencet Ulang', 'Not possible in this game any more. Press Restart')) : lit ? words(tip.move) : busy || chess.turn() === 'b' ? t('Liat jawaban dia', 'Watch the answer') : tip ? t('Pencet Quest buat liat langkahnya', 'Press Quest to see the move') : t('Nyari langkah yang pas…', 'Looking for a good move…')));
    }
  }
  if (hid !== e.hidden && document.body.dataset.screen === 'play') measure();
}

// hints: every gambit, opening or quest that can be played right now, in every game the player plays himself
let tip = null, tipKey = '', tipList = [];
let coach = { fen: '', tip: null }; // the guide's move for the quest that is not an opening, from the small engine
function askCoach(q) {
  const fen = chess.fen(), id = turnId, h = history(), like = likes(q, fen, h); coach = { fen, tip: null };
  guideMove(chess, like).then(lan => { const move = chess.fen() === fen && id === turnId && !ended && chess.moves({ verbose: true }).find(m => m.lan === lan); if (!move) return; coach = { fen, tip: { name: q.name, move, why: reason(q, move, like[lan]), pay: 500, quest: true } }; tipKey = ''; paint(); }).catch(console.warn);
}
function tips() {
  const box = $('tips'), on = prefs.tips && started && !ended && !busy && !duel() && !online() && chess.turn() === 'w', key = on ? game.mode + game.quest + sides.b.name + chess.fen() : ''; if (key === tipKey) return; tipKey = key;
  const q = quest(), c = q && on && check(q, history()), led = c && q.kind !== 'line' && !c.done && !c.off && !career.done[game.foe].includes(game.quest); if (led && coach.fen !== chess.fen()) askCoach(q);
  const mine = game.mode === 'story' ? QUESTS[game.foe].filter((x, i) => i === game.quest && !career.done[game.foe].includes(i) && !led) : [], own = led && coach.tip, l = on && !chess.inCheck() ? chances(history(), chess.moves({ verbose: true }), mine, q).filter(t => t.move.lan !== own?.move?.lan) : [];
  for (const t of l) t.quest = t.name === q?.name; if (own) l.unshift(own); if (l.length > 4) l.length = 4; tipList = l; if (led && !own) l.length = 0; const same = l.find(t => t.name === tip?.name && (!l[0].quest || tip.chosen || t === l[0]));
  tip = same ? { ...same, lit: tip.lit, chosen: tip.chosen } : l[0] ? { ...l[0], lit: !!l[0].pay || !/^(Rokade|Promosi)/.test(l[0].name) } : null; box.hidden = !l.length; box.classList.remove('open'); $('bar').classList.toggle('tipped', !!l.length); drawTips(l);
}
function drawTips(l) { $('tips').firstElementChild.replaceChildren(...l.map(t => { const b = el('button', t.quest ? 'Quest' : d(t.name)); b.type = 'button'; b.value = t.name; b.setAttribute('aria-pressed', !!(tip.name === t.name && tip.lit)); if (t.pay) b.append(el('small', `+${t.pay}`)); return b; })); $('tips').lastElementChild.replaceChildren(...(tip ? [el('b', words(tip.move)), ` ${d(tip.why)}`] : [])); }
$('tips').onclick = e => { const b = e.target.closest('button'), t = b && tipList.find(t => t.name === b.value); if (!t) return; const off = tip.name === t.name && tip.lit && $('tips').classList.contains('open'); tip = { ...t, lit: !off, chosen: !t.quest }; $('tips').classList.toggle('open', !off); drawTips(tipList); paint(); };

// ---------- one move, by either side
async function commit(move) {
  const m = chess.move(move), id = turnId, n = chess.history().length - 1; // chess.js throws on an illegal move
  if (game.clock && !online()) { game.past[n] = [game.clock.w, game.clock.b]; game.past.length = n + 1; if (n >= 2 || timeOf(game.time).move) pressClock(game.clock, m.color); }
  unpick(); busy = true; save(); paint(); director.move(m.color, squarePos(m.from), squarePos(m.to), !!m.captured); await animate(m); if (id !== turnId) return null;
  busy = false; if (m.color === 'w') bank(); paint(); life.event(isOver() ? '' : m.captured ? 'took' : chess.inCheck() ? 'check' : '', m.color);
  if (isOver()) finish(); else if (chess.inCheck()) { shout(t('SKAK!', 'CHECK!'), true); play('check'); }
  return m;
}
async function humanMove(from, to) {
  const list = targets.filter(m => m.to === to); if (!list.length) return;
  let promotion; const id = turnId;
  if (list[0].promotion) { promotion = await askPromotion(); if (!promotion || id !== turnId) { unpick(); return; } }
  const count = chess.history().length, moving = commit({ from, to, promotion }), sent = room?.move(chess.history({ verbose: true }).at(-1).lan, count); sent?.catch(() => { if (online()) room.redo(); });
  talk(''); const m = await moving; if (m && !ended) next(m, sent);
}
// ---------- taunts. Lines only for the Stockfish mascots: an agent speaks for itself
const LINES = {
  wait: ['Lama amat.', 'Gw nungguin nih.', 'Ayo, jalan.', 'Udah nemu belum?', 'Santai, gw gak ke mana-mana.'], take: ['Makasih ya.', 'Buat gw ya?', 'Gratis nih?', 'Yah, ilang satu.'],
  check: ['Awas rajanya.', 'Kabur ke mana?'], undo: ['Eh, balikin lagi?', 'Gw liat ya barusan.'], lost: ['Itu gak keitung.', 'Oke, itu sakit.'],
};
let idleFor = 0, nextAct = 5, acts = 0, spoke = '';
function quip(kind) { if (room || game.mode === 'agents') return; const l = [...LINES[kind], ...(LOOK[dressed].say[kind] || []).flatMap(s => [s, s])].filter(s => s !== spoke); spoke = l[Math.random() * l.length | 0]; talk(d(spoke)); }
function tease(dt) { // the one who waits: while the player thinks, on the menus, and across from a thinking agent
  const who = thinking ? seats[other(thinking)] : mascot;
  if ($('end').hidden === false || picked || drag || !who || who.mood !== 'idle' || (started && !myTurn() && !(thinking && duel()))) { idleFor = 0; return; }
  idleFor += dt; if (idleFor < nextAct) return; idleFor = 0; nextAct = (started ? 6 : 3.5) + Math.random() * 5;
  const l = habitsOf(who.id), a = l[acts++ % l.length]; who.set(a); if (a === 'cheer') wait(1.3).then(() => { if (who.mood === 'cheer' && !ended) who.set('idle'); }); if (started && !thinking && acts % 3 === 0) life.event('slow', 'w'); if (started && !thinking && (a === 'come' || a === 'watch')) quip('wait');
}
let talkTimer = 0;
function talk(s, c = 'b') { // c = whose words
  const n = ++talkTimer, e = $('talk'); e.textContent = s; e.hidden = !s; e.className = s && duel() ? c : ''; if (s) wait(duel() ? 20 : room ? 7 : 3.2).then(() => { if (n === talkTimer) talk(''); }); /* the clock of the game: a film is made slower than it plays */
}
const versus = createVersus(world, set.M, { thud: n => { play('knock'); if (n) play('boom'); world.kick(.5); }, whoosh: () => play('whoosh'), part: (p, moving) => { const e = $('faceoff'); e.dataset.part = p || ''; document.body.classList.toggle('versus', !!p && p !== 'both' || !!moving); } });
const director = createDirector(world, seats, () => started && duel() && !toured && document.body.dataset.screen === 'play' && $('view').getAttribute('aria-pressed') !== 'true', versus);
const hand = createHand({ box: $('hand'), el, t, stored, keep });
whenNewer(b => { if (room && hand.at(room.id.code) && going() && sessionStorage.build !== b) { sessionStorage.build = b; location.reload(); } }); // the page an agent plays in keeps itself up to date: its game goes on after the refresh
async function askRoom(c, sent) { // the agent's next move, or null when this game was left
  const r = room; try { await sent; } catch (e) { if (r.online) return null; throw e; } const n = chess.history().length, no = r.state.game; if (!r.online && r.state.moves.length === n) hand.turn(r.id.code, c, chess.moves({ verbose: true }), r.state.says[n - 1], sides[other(c)].name, n); const v = await r.until(v => v.game !== no || v.moves.length > n, bad => { if (r === room) say(bad ? t('Koneksi putus, nyambung lagi…', 'Connection lost, trying again…') : t(`${sides[c].name} lagi mikir…`, `${sides[c].name} is thinking…`)); }); if (r === room) hand.turn();
  return v && v.game === no ? { move: v.moves[n], line: v.says[n] } : null;
}
/** After every move and at the start: the player's turn, or somebody else's. */
function next(prev, sent) {
  if (online()) { serverSays(); if (ended) return; }
  const c = chess.turn(); thinking = null; if (sides[c].kind !== 'you') { think(c, prev, sent); paint(); return; }
  say(chess.inCheck() ? t('Raja lu kena skak!', 'Your king is in check!') : prev ? `${d(NAME[prev.piece])} ${t('ke', 'to')} ${prev.to.toUpperCase()}. ${t('Giliran lu', 'Your turn')}` : chess.history().length ? t('Giliran lu', 'Your turn') : t('Giliran lu, putih jalan duluan', 'Your turn, white moves first')); paint();
}
const mind = name => { const on = !!name && duel(); $('mind').classList.toggle('on', on); if (on) talk(''); if (on) $('mind').firstElementChild.textContent = t(`${name} lagi mikir`, `${name} is thinking`); }; // the dark edge at the bottom while an agent thinks
let rush = false; // on the page an agent plays in nobody waits for a show: moves go by three times as fast and nobody talks first
let hush = 0; // until when somebody is still talking
async function think(c, prev, sent) {
  if (online() && room.state.moves.length > chess.history().length + 3) { replay(); chess.undo(); sync(); next(null); return; } // far behind the real game: jump
  const id = turnId, me = seats[c], { name, kind } = sides[c]; busy = true; thinking = c; director.turn(c, !online() && !room?.replay); /* the camera only looks for new angles in a replay: a live game can take minutes a move */ $('undo').disabled = true;
  wait(Math.max(0, hush - clock)).then(() => { if (id === turnId && !r && !ended) mind(name); }); me.set(chess.inCheck() ? 'panic' : 'think'); say(chess.inCheck() ? t(`${name} kena skak, lagi panik…`, `${name} is in check, panicking…`) : t(`${name} lagi mikir…`, `${name} is thinking…`));
  const quick = kind === 'agent' && !!room && !room.replay && !online() && hand.at(room.id.code);
  const left = game.clock?.[c] ?? Infinity, book = game.mode === 'story' && nextInBook(); // on a quest the boss follows the book as long as the player does
  let r; try { [r] = await Promise.all([kind === 'agent' ? askRoom(c, sent) : book ? { move: book.lan } : engineMove(chess, game.elo, left), wait(quick ? 0 : online() && room.state.moves.length > chess.history().length ? .12 : room?.replay ? Math.max(0, hush - clock) + 1.1 : Math.min(prev?.captured ? 1.1 : .85, left / 25))]); } catch (e) { console.warn(e); if (id === turnId) say(room ? t('Room-nya ketutup. Pencet Menu', 'The room is closed. Press Menu') : t('Mesin caturnya macet, coba refresh', 'The chess engine is stuck, try refresh')); return; }
  if (id === turnId && !r && kind === 'agent' && room && !room.replay && !online()) { newGame(); return; } // somebody started this room over: follow
  if (id !== turnId || !r) return;
  const from = r.move.slice(0, 2), to = r.move.slice(2, 4), told = room && kind === 'bot' ? room.move(r.move, chess.history().length) : null; told?.catch(() => {});
  mind(null); const show = r.line && duel() && !online(); if (show && !quick && clock < hush) { await wait(hush - clock); if (id !== turnId) return; } // the other one finishes first
  if (r.line) talk(r.line, c); if (show) { const n = chess.history().length, secs = room.replay?.secs?.[n] ?? clamp(.8 + r.line.length * .055, 1.6, 12); hush = quick ? 0 : clock + secs + .25; wait(secs + .8).then(() => { if (id === turnId && $('talk').textContent.endsWith(r.line)) talk(''); }); if (!quick) { me.set('say'); director.speak(c); room.replay?.onSay?.(n, clock); await wait(secs + .1); } if (id !== turnId) return; } // he talks with his hands until the last word, then he moves
  if (!me.plan(squarePos(from).setY(1), squarePos(to).setY(1))) { me.set('point', squarePos(to)); await wait(.3); if (id !== turnId) return; } // too far to grab: he points and it walks
  rush = quick; const m = await commit({ from, to, promotion: r.move[4] }); rush = false; if (!m || ended) return;
  if (m.captured) me.won(set.prop(m.captured, other(c))); me.set(m.captured === 'q' ? 'cheer' : m.captured ? 'show' : 'idle'); if (m.captured) quip('take'); else if (chess.inCheck()) quip('check');
  if (m.captured === 'q') wait(1.2).then(() => { if (id === turnId && !ended && me.mood === 'cheer') me.set('idle'); });
  next(m, told);
}
let showEnd = null;
function finish() {
  ended = true; thinking = null; picked = null; mind(null); paint(); director.end();
  const out = game.over, mate = chess.isCheckmate() || !!out?.top, top = out ? out.top : mate ? other(chess.turn()) : null, won = top === mine && !duel(), net = online(), moves = Math.ceil(chess.history().length / 2), foe = LOOK[game.foe].name, boss = game.mode === 'story' && game.quest === 'boss';
  const me = !duel() && out?.lost === mine, loser = out?.lost && sides[out.lost].name, how = !out ? '' : out.why === 'agreed' ? t('Dua-duanya setuju.', 'Both agreed.') : out.why === 'draw' ? '' : out.why === 'gone' ? me ? t('Lu gak jalan', 'You did not move') : t(`${loser} pergi`, `${loser} left`) : out.why === 'time' ? me ? t('Waktu lu abis', 'You ran out of time') : t(`${loser} kehabisan waktu`, `${loser} ran out of time`) : me ? t('Lu nyerah', 'You resigned') : t(`${loser} nyerah`, `${loser} resigned`);
  const why = out ? out.why !== 'time' ? how : `${how}${t(', tapi bidak lawannya gak cukup buat skakmat.', ', but the other side cannot mate.')}` : chess.isStalemate() ? t('Rajanya gak kena skak, tapi gak bisa jalan.', 'No check, but no legal move either.') : chess.isInsufficientMaterial() ? t('Bidaknya udah gak cukup buat skakmat.', 'Not enough pieces left for mate.') : chess.isThreefoldRepetition() ? t('Posisi yang sama udah tiga kali.', 'The same position three times.') : t('50 langkah tanpa makan dan tanpa gerak pion.', '50 moves without a capture or a pawn move.');
  for (const c of ['w', 'b']) seats[c]?.set(!mate ? 'idle' : c === top ? 'cheer' : 'lose'); shout(out ? out.why === 'time' ? t('WAKTU ABIS', 'TIME IS UP') : out.why === 'resign' ? t('NYERAH', 'RESIGNED') : out.top ? t('MENANG WO', 'WALKOVER') : t('SERI', 'DRAW') : mate ? t('SKAKMAT', 'CHECKMATE') : t('SERI', 'DRAW'), mate); play(won || (mate && duel()) ? 'win' : 'lose'); if (won) wait(1.7).then(() => { if (ended) quip('lost'); });
  const prize = game.mode === 'story' && won && !game.paid ? (game.paid = true, career.bounty += WIN) && WIN : 0; if (prize) { keep(STORY, career.plain()); save(); wait(.9).then(() => { gain(`${t('Menang!', 'You win!')} +${rp(prize)} bounty`); play('coin'); }); }
  let fell = [], spent = null; if (!net && !duel() && game.mode !== 'agents') { spent = game.spent; if (!game.logged) { game.logged = true; const turns = Math.ceil(chess.history().length / 2); fell = addGame(records, face(), { won: won ? 1 : top ? 0 : .5, moves: turns, turns, secs: spent && Math.max(1, spent.all), think: spent?.me, clean: !game.undone }); keep(RECORDS, records); save(); } }
  let h = mate ? (duel() ? t(`${sides[top].name} menang`, `${sides[top].name} wins`) : won ? t('Menang', 'You win') : t('Kalah', 'You lose')) : t('Seri', 'Draw'), p = mate && out ? how : mate ? (duel() ? t(`${sides[other(top)].name} kena skakmat`, `${sides[other(top)].name} is checkmated`) : won ? t(`${opp().name} kena skakmat`, `${opp().name} is checkmated`) : t(`Kena skakmat ${opp().name}`, `Checkmated by ${opp().name}`)) : why, go = t('Main lagi', 'Play again'), act = fresh;
  if (boss && won && career.beat(game.foe)) { keep(STORY, career.plain()); h = career.boss ? t(`${foe} tumbang`, `${foe} is down`) : t('Nomor satu', 'Number one'); p = career.boss ? t(`Berikutnya #${rankOf(career.boss)} ${LOOK[career.boss].name}`, `Next up: #${rankOf(career.boss)} ${LOOK[career.boss].name}`) : t('Sembilan AI udah lu kalahin semua', 'You beat all nine'); go = t('Lanjut', 'Next'); act = () => menu('story'); }
  else if (boss && !won) { go = t('Coba lagi', 'Try again'); }
  else if (game.mode === 'story' && career.done[game.foe].includes(game.quest) && !career.beaten.includes(game.foe)) { go = t('Lanjut', 'Next'); act = () => menu('story'); } // solved: the next opponent
  if (net) { go = arena.nextLabel(); act = () => arena.open(); }
  say(mate ? (duel() ? t(`${sides[top].name} menang`, `${sides[top].name} wins`) : won ? t('Lu menang', 'You win') : t(`${opp().name} menang`, `${opp().name} wins`)) : t('Seri', 'Draw'));
  if (mate) { const k = c => pieceAt(chess.findPiece({ type: 'k', color: c })[0]); life.finale(top, { w: k('w'), b: k('b') }); } else life.event('draw', 'w');
  const id = turnId; showEnd = () => {
    showEnd = null; if (id !== turnId) return; const e = $('end'); e.querySelector('h2').textContent = h; e.querySelector('h2').className = h.length > 7 ? 'long' : ''; e.querySelector('p').textContent = p; $('rematch').textContent = net ? arena.nextLabel() : go; $('rematch').onclick = act; const ate = chess.history({ verbose: true }).filter(m => m.captured && (duel() || m.color === mine)).length, sum = [[moves, t('langkah', 'moves')], [ate, t('dimakan', 'taken')], ...(spent ? [[long(spent.all), t('lama', 'time')], [`${dot(pace(spent.me, moves))}${t(' dtk', ' s')}`, t('per jalan', 'a move')]] : []), ...(game.mode === 'story' ? [[rp(career.bounty), 'bounty']] : [])];
    const news = fell.map(f => ({ first: t('Pertama kali ngalahin dia', 'First win against this one'), moves: t('Rekor baru, langkah paling dikit', 'New record, fewest moves'), secs: t('Rekor baru, paling cepet', 'New record, fastest win') })[f]); $('newRecord').textContent = news.join('. ') || (won && game.undone && !net && !duel() ? t('Pakai Balikin, jadi gak masuk rekor', 'Undo was used, so no record') : ''); $('newRecord').className = news.length ? 'hot' : '';
    e.className = won ? 'won' : duel() || !mate ? '' : 'lost'; e.querySelector('dl').replaceChildren(...sum.map(([n, w]) => { const d = el('div'); d.append(el('dd', n), el('dt', w)); return d; })); $('change').hidden = net; $('film').hidden = !(duel() && !net && room); $('change').textContent = game.mode === 'story' ? t('Daftar bos', 'Bosses') : t('Ganti lawan', 'Opponents');
    for (const k of ['shout', 'gain']) $(k).className = ''; talk(''); e.style.setProperty('--c', tint(opp().foe)); e.querySelector('i').replaceChildren(avatar(duel() && top ? sides[top].foe : opp().foe)); e.hidden = false; e.classList.add('in'); $('bar').hidden = true; document.body.dataset.end = ''; measure(); $('rematch').focus({ preventScroll: true }); if (net) wait(4).then(() => { if (id === turnId && ended && document.body.dataset.screen === 'play') arena.open(); });
  };
  wait(mate && !calm ? 5.6 : 1.5).then(() => showEnd?.()); // a tap shows the card at once
}
whenUninvited(wrong => { const d = $('pass'), i = $('passCode'); i.value = ''; $('passNote').textContent = wrong ? t('Kodenya salah atau udah gak berlaku.', 'That code is wrong or has ended.') : ''; d.returnValue = ''; d.showModal(); i.focus(); return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'ok' ? i.value.trim() || null : null), { once: true })); });
$('passNo').onclick = () => $('pass').close('');
{ const m = /^#invite=([\w-]{16,24})$/.exec(location.hash); if (m) { keepPass(m[1]); window.history.replaceState(null, '', location.pathname + location.search); } } // an invitation as a link: the part after # never reaches a server
function askPromotion() { const d = $('promo'); d.returnValue = ''; d.showModal(); return new Promise(r => d.addEventListener('close', () => r(d.returnValue || null), { once: true })); }
$('promo').addEventListener('click', e => { const b = e.target.closest('button'); if (b) $('promo').close(b.value); });

// ---------- choosing pieces: forgiving on small screens, judged in screen pixels
const myTurn = () => started && !busy && !ended && !duel() && chess.turn() === mine && !$('promo').open;
function pick(s) {
  unpick(); const p = pieceAt(s); if (!p) return; picked = s; targets = chess.moves({ square: s, verbose: true });
  p.lift = .16; p.look = world.cam.position.clone(); focus = p.root.position.clone(); play('pick');
  if (!targets.length) say(chess.inCheck() ? t('Raja lu lagi kena skak, bidak itu gak bisa nolong', 'You are in check, that piece cannot help') : t(`${NAME[p.type]} itu lagi gak bisa jalan`, `That ${d(NAME[p.type]).toLowerCase()} cannot move now`)); else if (!chess.inCheck()) say(t('Giliran lu', 'Your turn'));
  paint();
}
function unpick() { if (picked) { const p = pieceAt(picked); if (p) { p.lift = 0; p.look = null; } } picked = null; targets = []; paint(); }
async function handMove(to) { // the agent of this page clicked its move on the board; the piece itself walks when the server says so
  const id = turnId, l = targets.filter(m => m.to === to); let m = l[0]; if (l[1]) { const p = await askPromotion(); m = l.find(m => m.promotion === p); } const p = picked && pieceAt(picked); if (p) slide(p, picked, .1); unpick(); if (m && id === turnId) hand.play(m);
}
function toSeg(x, y, a, b) { const dx = b.x - a.x, dy = b.y - a.y, k = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)); return Math.hypot(x - a.x - dx * k, y - a.y - dy * k); }
function hitTest(x, y) {
  const best = { own: null, od: 1e9, to: null, td: 1e9 };
  const unit = s => { const c = squarePos(s), a = world.toScreen(c.clone().add(V(-.5, 0, 0))), b = world.toScreen(c.clone().add(V(.5, 0, 0))); return Math.hypot(a.x - b.x, a.y - b.y); };
  const reach = s => { const c = squarePos(s), p = pieceAt(s), u = unit(s); return (p ? toSeg(x, y, world.toScreen(c), world.toScreen(c.clone().setY(HEIGHT[p.type] * .85))) : Math.hypot(...(q => [x - q.x, y - q.y])(world.toScreen(c)))) / u; };
  for (const p of set.pieces) if (p.color === (hand.on ? chess.turn() : mine) && !p.gone) { const d = reach(p.sq); if (d < best.od) { best.od = d; best.own = p.sq; } }
  for (const m of targets) { const d = reach(m.to); if (d < best.td) { best.td = d; best.to = m.to; } }
  if (best.to && best.td < .62 && (best.td < .3 || best.td <= best.od)) return { to: best.to };
  return best.od < .55 ? { own: best.own } : {};
}
const xy = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
// free camera: drag anywhere that is not your piece, or with the right button; wheel or two fingers to zoom
const fingers = new Map(); let spin = null, pinch = 0, toured = false; // toured: the player took the camera. It stays where he put it until the button brings it back
const tour = on => { toured = on; document.body.classList.toggle('toured', on); if (!on) world.home(); };
const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
const middle = () => { const [a, b] = [...fingers.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
function letGo() { spin = null; pinch = 0; world.orbit.held = false; }
canvas.addEventListener('pointerdown', e => {
  const [x, y] = xy(e); unlock(); fingers.set(e.pointerId, [x, y]); canvas.setPointerCapture(e.pointerId);
  if (fingers.size === 2) { dropPiece(e, true); pinch = spread(); const [mx, my] = middle(); spin = { x: mx, y: my, live: true }; world.orbit.held = true; tour(true); return; }
  if (fingers.size > 2) return;
  spin = { x, y, live: false, tap: !e.button }; if (e.button) return;
  cursor = null; if (!myTurn() && !hand.on) return;
  const h = hitTest(x, y); if (h.to || h.own) spin = null;
  if (h.to) { if (hand.on) handMove(h.to); else humanMove(picked, h.to); return; }
  if (h.own) { const same = picked === h.own; if (!same) pick(h.own); drag = { x, y, sq: h.own, same, live: false }; }
});
canvas.addEventListener('pointermove', e => {
  const [x, y] = xy(e); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
  if (spin && fingers.size) {
    const two = fingers.size === 2, [cx, cy] = two ? middle() : [x, y]; if (!spin.live && Math.hypot(cx - spin.x, cy - spin.y) < 7) return;
    if (!spin.live) { spin.live = world.orbit.held = true; tour(true); spin.x = cx; spin.y = cy; }
    world.turn(cx - spin.x, cy - spin.y); spin.x = cx; spin.y = cy; if (two && pinch) { const d = spread(); world.zoom(pinch / d); pinch = d; } return;
  }
  if (!drag) return; if (!drag.live && Math.hypot(x - drag.x, y - drag.y) < 9) return;
  drag.live = true; const p = pieceAt(drag.sq), q = world.toBoard(x, y); if (!p || !q || picked !== drag.sq) return;
  p.lift = .45; p.root.position.x = clamp(q.x, -4.4, 4.4); p.root.position.z = clamp(q.z, -4.4, 4.4);
});
function dropPiece(e, cancel) {
  if (!drag) return; const d = drag; drag = null; const p = pieceAt(d.sq); if (!p || picked !== d.sq) return;
  if (!d.live) { if (d.same) unpick(); return; }
  const q = p.root.position, to = targets.map(m => m.to).filter(s => squarePos(s).setY(q.y).distanceTo(q) < .72).sort((a, b) => squarePos(a).distanceTo(q) - squarePos(b).distanceTo(q))[0];
  if (to && !cancel && myTurn()) humanMove(d.sq, to); else if (to && !cancel && hand.on) handMove(to); else { slide(p, d.sq, .16); unpick(); }
}
function lift(e, cancel) {
  fingers.delete(e.pointerId); dropPiece(e, cancel); if (!spin) return;
  if (fingers.size === 1) { const [x, y] = [...fingers.values()][0]; spin = { x, y, live: true }; pinch = 0; return; } // one finger left keeps turning
  if (!fingers.size) { if (!spin.live && spin.tap && !cancel && showEnd) showEnd(); else if (!spin.live && spin.tap && !cancel && !life.poke(...xy(e)) && (myTurn() || hand.on)) unpick(); letGo(); }
}
canvas.addEventListener('pointerup', e => lift(e, false)); canvas.addEventListener('pointercancel', e => lift(e, true));
canvas.addEventListener('wheel', e => { e.preventDefault(); tour(true); world.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * .0016)); }, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('keydown', e => {
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (way) { e.preventDefault(); const c = cursor || (mine === 'b' ? 'e7' : 'e2'), k = mine === 'b' ? -1 : 1; cursor = cursor ? 'abcdefgh'[clamp(c.charCodeAt(0) - 97 + way[0] * k, 0, 7)] + clamp(+c[1] + way[1] * k, 1, 8) : c; const p = pieceAt(cursor); say(`${cursor.toUpperCase()}${p ? ', ' + (isEn() ? `${p.color === 'w' ? 'white' : 'black'} ${d(NAME[p.type]).toLowerCase()}` : NAME[p.type] + (p.color === 'w' ? ' putih' : ' hitam')) : ''}`); paint(); }
  else if ((e.key === 'Enter' || e.key === ' ') && cursor && myTurn()) { e.preventDefault(); if (picked && targets.some(m => m.to === cursor)) humanMove(picked, cursor); else if (pieceAt(cursor)?.color === mine) pick(cursor); }
  else if (e.key === 'Escape') unpick();
});
canvas.addEventListener('blur', () => paint());

// ---------- buttons
function cardAway() { $('end').hidden = true; $('end').classList.remove('in'); delete document.body.dataset.end; $('bar').hidden = false; measure(); }
let sleepy; addEventListener('pointermove', e => { if (!e.movementX && !e.movementY) return; document.body.classList.add('awake'); clearTimeout(sleepy); sleepy = setTimeout(() => document.body.classList.remove('awake'), 2500); }); // a duel hides its buttons until somebody moves the mouse
new ResizeObserver(() => { if (duel() && document.body.dataset.screen === 'play') measure(); }).observe($('hand')); // the board never hides behind the panel of the agent who has to click on it
function reset() { turnId++; hush = 0; rush = false; mind(null); hand.turn(); director.off(); acting++; runs.clear(); life.endFinale(); showEnd = null; stopTurning(); letGo(); if (!toured) world.home(); for (const k in cast) cast[k].free(); gags.clear(); talk(''); for (const k of ['shout', 'gain']) { $(k).textContent = ''; $(k).className = ''; } $('promo').close(); drag = null; picked = null; targets = []; busy = ended = false; thinking = focus = null; for (const p of set.pieces) if (!p.gone) settle(p, p.sq); }
async function fresh() { // the same game again, with other colours
  if (online()) return; if (room && !room.replay && going() && hand.at(room.id.code)) { say(t('Partainya masih jalan', 'The game is still going')); return; } /* an agent that clicks around must not wipe its own game */ if (room) { const id = ++turnId; try { await room.restart(); } catch { say(t('Room-nya ketutup. Pencet Menu', 'The room is closed. Press Menu')); return; } if (id !== turnId) return; }
  newGame();
}
function newGame() { reset(); Object.assign(game, { spent: { all: 0, me: 0 }, undone: false, logged: false, clock: newClock(game.time), past: [], over: null, undos: game.mode === 'story' ? rulesOf(game.foe, game.quest).undos : Infinity }); for (const m of [seats.w, seats.b]) { m?.won(null); m?.set('idle'); } chess.reset(); game.banked = 0; game.paid = false; newColours(opp().foe); game.dress = dress; save(); sync(); cardAway(); noted = null; if (duel()) faceOff(); next(null); }
/** Two agents meet: one camera move past both of them (versus.js), then the game starts */
function faceOff() { if (calm) return; for (const c of ['w', 'b']) $('faceoff').querySelector(`.${c}`).textContent = sides[c].name; hush = clock + Math.max(0, director.open() - .2); }
$('undo').onclick = () => { if (!mayUndo() || busy || chess.history().length < 2) return; reset(); chess.undo(); if (chess.turn() === 'b') chess.undo(); game.undos--; game.undone = true; if (game.clock) { const n = chess.history().length; if (game.past[n]) [game.clock.w, game.clock.b] = game.past[n]; game.past.length = n; } save(); sync(); cardAway(); mascot.set('wag'); say(t('Udah dibalikin. Giliran lu', 'Taken back. Your turn')); quip('undo'); paint(); };
// ---------- the clock. It only runs while somebody thinks: the walking and the gags are free
let beep = 0, shownClock = '';
function runClock(dt) {
  if (online()) { const c = room.clock(); game.clock = c && { id: c.id, w: c.w, b: c.b }; drawClock(started ? game.clock : null, c?.side); const low = c && (timeOf(c.id).move ? 5 : 10); if (c && !ended && !duel() && c.side === mine && c[mine] < low && Math.ceil(c[mine]) !== beep) { beep = Math.ceil(c[mine]); play('tick'); } return; } // the server runs it
  const c = game.clock, on = c && started && !ended && document.body.dataset.screen === 'play', side = on && running(c, chess.history().length); drawClock(c, side);
  if (!side || (side === 'w' && !duel() ? busy : thinking !== side)) return;
  const was = c[side], low = timeOf(c.id).move ? 5 : 10; c[side] = Math.max(0, was - dt); if (!duel() && side === 'w' && c.w < low && Math.ceil(c.w) !== beep) { beep = Math.ceil(c.w); play('tick'); } if (was >= 20 && c[side] < 20 && !timeOf(c.id).move) life.event('slow', side);
  if (c[side] === 0) stop({ why: 'time', lost: side, top: canWin(chess, other(side)) ? other(side) : null });
}
function drawClock(c, side) {
  const e = $('clock'), two = duel() && document.body.dataset.screen === 'play', on = !!c || two; if (two && !ended) side = chess.turn(); // two others play: the names stand here as well, also without a clock
  const key = on ? `${c && showTime(c.b)} ${c && showTime(c.w)} ${side} ${two && sides.w.name + sides.w.foe + sides.b.name + sides.b.foe}` : ''; if (key === shownClock) return; shownClock = key; if (e.hidden === on) { e.hidden = !on; document.body.classList.toggle('timed', on); } if (!on) return; const low = !c ? -1 : timeOf(c.id).move ? 5 : 10; c ||= { w: null, b: null };
  for (const s of ['b', 'w']) { const d = e.querySelector(`.${s}`), n = d.children[1], who = two ? sides[s].name + sides[s].foe : ''; if (n.dataset.who !== who) { n.dataset.who = who; n.replaceChildren(...(two ? [avatar(sides[s].foe), sides[s].name] : [])); d.style.setProperty('--c', tint(sides[s].foe || 'claude')); } d.lastElementChild.textContent = c[s] === null ? '' : showTime(c[s]); d.classList.toggle('on', side === s); d.classList.toggle('low', c[s] !== null && c[s] < low); }
}
function stop(over) { // the game ends without a last move
  const d = drag; turnId++; drag = null; if (d) { const p = pieceAt(d.sq); if (p) slide(p, d.sq, .16); } $('promo').close(); picked && unpick(); for (const m of [seats.w, seats.b]) m?.free(); busy = false; game.over = over; save(); finish();
}
let yes = 0; $('resign').onclick = e => { const b = e.currentTarget.lastElementChild; if (!mayResign()) return; if (yes) { clearTimeout(yes); yes = 0; b.textContent = t('Nyerah', 'Resign'); if (busy && !thinking) return; if (online()) room.resign(); else stop({ why: 'resign', lost: 'w', top: 'b' }); return; } b.textContent = t('Yakin?', 'Sure?'); yes = setTimeout(() => { yes = 0; b.textContent = t('Nyerah', 'Resign'); }, 2500); };
$('draw').onclick = () => { if (mayDraw()) room.draw(); };
addEventListener('pagehide', () => { if (started && !ended && !room) save(); });
$('view').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); world.setTop(on); tour(false); };
$('camback').onclick = () => { play('tick'); tour(false); canvas.focus({ preventScroll: true }); };
// one button, three states: all, only the effects, nothing. The same one stands beside ID / EN on the menus.
const HEAR = ['all', 'fx', 'off'], SOUND = 'prompt-rivals-sound'; let hear = 'all'; try { hear = HEAR.find(h => h === JSON.parse(localStorage.getItem(SOUND))) || 'all'; } catch { /* private mode */ }
function hearing() { const text = { all: t('Suara', 'Sound'), fx: t('Efek', 'Effects'), off: t('Senyap', 'Muted') }[hear]; for (const k of ['sound', 'tune']) { $(k).dataset.hear = hear; $(k).setAttribute('aria-label', text); $(k).title = text; } $('sound').lastElementChild.textContent = text; setSound(hear !== 'off', hear === 'all'); }
for (const k of ['sound', 'tune']) $(k).onclick = () => { hear = HEAR[(HEAR.indexOf(hear) + 1) % 3]; keep(SOUND, hear); hearing(); if (hear === 'fx') play('move'); };
for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock, { capture: true }); // browsers only allow sound after the first touch
let sure = 0; $('again').onclick = e => { const b = e.currentTarget; if (ended || chess.history().length < 2 || sure) { clearTimeout(sure); sure = 0; b.lastElementChild.textContent = t('Ulang', 'Restart'); fresh(); return; } b.lastElementChild.textContent = t('Yakin?', 'Sure?'); sure = setTimeout(() => { sure = 0; b.lastElementChild.textContent = t('Ulang', 'Restart'); }, 2500); };
$('look').onclick = () => { cardAway(); life.endFinale(); if (!toured) world.home(); }; $('film').onclick = () => { const s = room.state; watch(room.replay || { white: s.seats.w, black: s.seats.b, moves: [...s.moves], says: s.says.map(x => x || '') }); }; $('change').onclick = () => menu(game.mode); $('home').onclick = () => online() ? arena.open() : title();

// ---------- screens: title, pick (who and how strong), play. Wide screens get their own layout: menu on the left, game panel on the right
const wide = matchMedia('(min-width:900px) and (min-height:560px) and (min-aspect-ratio:11/10)');
function screen(name) { if (name !== 'play' || document.body.dataset.screen !== 'play') tour(false); setMusic(name === 'play' ? game?.quest === 'boss' ? .3 : .2 : .5, .8); document.body.dataset.screen = name; if (name !== 'arena') endCeremony(); $('title').hidden = name !== 'title'; $('intro').hidden = name !== 'pick'; $('arena').hidden = name !== 'arena'; $('set').hidden = name !== 'set'; $('bar').hidden = name !== 'play'; $('end').hidden = true; $('end').classList.remove('in'); delete document.body.dataset.end; measure(); }
function fitName() { // a long name gets smaller letters, never a cut
  const h = $('head'); h.style.fontSize = ''; const room = h.clientWidth - 6, r = document.createRange(); r.selectNodeContents(h); const w = r.getBoundingClientRect().width; if (w > room && room > 0) h.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(h).fontSize) * room / w)}px`;
}
function measure() { // the free area for the board on this screen
  if (document.body.dataset.screen === 'pick') fitName(); const name = document.body.dataset.screen, s = world.safe, low = innerHeight < 520, W = innerWidth, H = innerHeight; s.left = s.right = 0; world.sways = name === 'title';
  if (wide.matches) { s.top = name === 'play' ? 84 : 40; s.bottom = 36; if (name === 'play' && duel()) { s.left = s.right = 30; s.top = 118; s.bottom = $('hand').hidden ? 104 : $('hand').offsetHeight + 36; } /* names above, words below, the table in the middle */ else if (name === 'play') s.left = s.right = Math.max(150, W * .13); // the board stays in the middle of the screen, the cards lie over the edge of the table
     else if (name === 'title') s.left = Math.min(620, W * .42); else if (name === 'arena') { s.left = W * .6; } else if (name === 'set') { s.left = $('set').getBoundingClientRect().right; s.top = 90; } else { s.left = $('side').getBoundingClientRect().right; s.top = 24; s.bottom = $('foes').hidden ? 36 : $('foes').offsetHeight + 40; if (!$('record').hidden && panelOpen()) s.right = $('record').lastElementChild.offsetWidth; } }
  else { s.top = low ? 8 : name === 'title' ? $('title').firstElementChild.getBoundingClientRect().bottom + 6 : name === 'pick' ? 80 : 66; const card = name === 'pick' ? $('intro').offsetHeight - 26 : name === 'title' ? H - ($('title').querySelector('button:not([hidden])').getBoundingClientRect().top) + 14 : 0; if (low && name !== 'play') s.left = W * .5; s.bottom = low ? name === 'play' ? 64 : 14 : name === 'play' ? Math.max(112, $('bar').offsetHeight + 14) : Math.max(112, Math.min(card, H * .68)); }
  if (!wide.matches && name === 'set') { s.top = low ? 14 : 70; s.bottom = low ? 14 : H - $('set').getBoundingClientRect().top + 8; }
  if (!wide.matches && !low && !$('end').hidden) { s.top = $('end').firstElementChild.getBoundingClientRect().height + 34; s.bottom = $('rematch').offsetHeight + 132; }
  document.body.style.setProperty('--low', `${wide.matches ? 26 : s.bottom + 4}px`); world.layout(); life.place();
}
const SOLO = import.meta.env.VITE_SOLO === '1', ONLINE = SOLO && import.meta.env.VITE_ONLINE || ''; // built for a place without our server (GitHub Pages): only Story and Free play. ONLINE = where the server is
const going = () => !isOver() && chess.history().length > 0;
const MODE = { story: ['Story', 'Story'], free: ['Free Play', 'Free Play'], agents: ['Agents', 'Agents'] };
function dressUp() { sides = sidesOf(); sit(opp().foe, duel() ? sides.w.foe : null); plate(); }
function plate() { const e = $('foe'); e.className = duel() ? 'two' : ''; document.body.classList.toggle('duel', duel()); const o = opp(); e.style.setProperty('--c', tint(o.foe)); e.firstElementChild.replaceChildren(avatar(o.foe)); e.querySelector('b').textContent = duel() ? online() ? room.label : t('Nonton', 'Watching') : o.name; e.querySelector('span').textContent = duel() ? '' : online() ? room.label : o.kind === 'bot' ? `ELO ${game.elo}` : ''; }
let standing = 0; // seconds this mascot has been on the title. After five of them the table turns and a random other one sits there
function parade(dt) { if (turning || world.speed.at > 4 || document.body.dataset.screen !== 'title') { standing = 0; return; } standing += dt; if (standing > 5) { const l = RANK.filter(id => id !== dressed); swap(l[Math.random() * l.length | 0]); } }
function endCeremony() { if (!honours) return; honours = null; ceremony(null); }
function title() { // the first screen, and where "Menu" leads; the game underneath stays as it is
  arena?.away(); reset(); leaveOnline(); started = false; trying++; sides = sidesOf(); if (dressed) sit(dressed); else sit(sides.b.foe, null, game.dress); world.setNear(false); sync(new Chess()); standing = 0; buildAll();
  const on = going(), at = career.boss ? ORDER.indexOf(career.boss) + 1 : 0; $('resume').hidden = !on; $('resume').lastElementChild.textContent = `${t(...MODE[game.mode])}, ${duel() ? `${sides.w.name} vs ${sides.b.name}` : `${t('lawan', 'against')} ${sides.b.name}`}, ${t('langkah', 'move')} ${Math.ceil((chess.history().length + 1) / 2)}`;
  $('start').firstElementChild.textContent = 'Story'; for (const b of document.querySelectorAll('#title button')) b.classList.toggle('hot', b.id === (on ? 'resume' : 'start')); $('start').lastElementChild.textContent = !at ? t('Sembilan AI udah tumbang semua', 'All nine are down') : `${t('Lawan', 'Face')} #${rankOf(career.boss)} ${LOOK[career.boss].name}${at > 1 ? '' : t(', naik sampai ChatGPT', ', climb up to ChatGPT')}`;
  for (const k of ['start', 'startFree', 'startNet', 'startAi']) $(k).disabled = SOLO && !ONLINE && (k === 'startNet' || k === 'startAi'); if (ONLINE) for (const k of ['startNet', 'startAi']) $(k).lastElementChild.textContent = t('Di server kita, pakai kode', 'On our server, with a code'); else if (SOLO) for (const k of ['startNet', 'startAi']) { $(k).classList.add('soon'); $(k).lastElementChild.textContent = t('Segera', 'Coming soon'); } else $('startNet').lastElementChild.textContent = arena?.code ? t(`Masuk lagi ke ${arena.code}`, `Back to ${arena.code}`) : t('Duel, cup, liga. Orang, agent, maskot', 'Duel, cup, league. People, agents, mascots'); screen('title'); paint();
}
for (const k of ['start', 'startFree', 'startAi']) $(k).onclick = e => { if (ONLINE && k === 'startAi') { location.href = `${ONLINE}/#agents`; return; } unlock(); menu(e.currentTarget.value); };
$('startNet').onclick = () => { if (ONLINE) { location.href = `${ONLINE}/#online`; return; } unlock(); play('pick'); arena.open(true); };
$('title').addEventListener('pointerover', e => { const b = e.target.closest('button:not(:disabled)'); if (b && !b.classList.contains('hot')) heat(b); });
$('title').addEventListener('focusin', e => { if (e.target.matches('button')) heat(e.target); });
function heat(b) { for (const o of document.querySelectorAll('#title button')) o.classList.toggle('hot', o === b); }
addEventListener('keydown', e => { // menus by keyboard, like a game: up and down on the title, left and right along the mascots, Escape goes back
  const s = document.body.dataset.screen, step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key]; if (e.altKey || e.ctrlKey || e.metaKey || $('promo').open || $('pass').open) return;
  if (s === 'title' && step) { e.preventDefault(); const l = [...document.querySelectorAll('#title button:not([hidden],:disabled)')], i = l.findIndex(b => b.classList.contains('hot')); l[(i + step + l.length) % l.length]?.focus(); play('tick'); }
  if (s !== 'pick') return; if (e.key === 'Escape') { title(); return; }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !$('foes').hidden && !e.target.closest('pre,.pills')) { e.preventDefault(); const l = [...$('foes').children].filter(b => !b.disabled), i = l.findIndex(b => b.value === sel.foe), b = l[clamp(i + step, 0, l.length - 1)]; if (b && b.value !== sel.foe) { b.focus({ preventScroll: true }); b.click(); } }
});
$('resume').onclick = () => resume(); $('back').onclick = title;

// ---------- the opening card. What is chosen here only becomes the game when Main is pressed
let sel = { mode: 'free', time: 'off', foe: 'chatgpt', tier: 1, quest: 0, duo: 'you', tool: 'claude' }, trying = 0, lobby = null; // lobby = an open room that still waits, or whose game has not started
function el(tag, text, cls) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
function menu(mode) {
  arena?.away(); reset(); leaveOnline(); sync(); play('pick'); world.setNear(mode !== 'story' || !wide.matches); started = false; sel.mode = mode; if (mode === 'story') { sel.foe = career.boss || (career.open(game.foe) ? game.foe : ORDER[0]); sel.quest = firstQuest(sel.foe); } else if (game.mode !== 'agents') { sel.foe = game.foe; if (mode === 'free' && game.mode === 'free') { sel.tier = game.tier; sel.time = game.time; } else sel.tier = 1; }
  world.setDuel(false); screen('pick'); paint(); show();
}
const firstQuest = id => { if (career.ready(id)) return 'boss'; return career.next(id) ?? 2; };
const facing = (id = sel.foe) => sel.mode === 'story' ? faceOf(id, sel.quest) : modelOf(id, sel.tier);
function show() { trying++; if (sel.mode !== 'agents' || sel.duo === 'bot') { seats.w?.show(false); const f = facing(); if (dressed !== f) idleFor = 0, nextAct = 7; if (turning || dressed !== f || mascot !== cast[f + 'b']) swap(f); buildAll(); warmUp(sel.mode === 'story' ? eloIn(sel.foe, sel.quest) : eloOf(sel.foe, sel.tier)); } drawMenu(); act(); if (sel.mode === 'agents') { invite(); drawTable(); } }
const press = (box, v) => { for (const b of $(box).children) b.setAttribute('aria-pressed', b.value === String(v)); };
let shownName = '';
function drawMenu() {
  const { mode, foe, duo } = sel, story = mode === 'story', bots = mode !== 'agents' || duo === 'bot', i = $('intro'), elo = eloOf(foe, sel.tier); i.dataset.mode = mode; i.style.setProperty('--c', TINT[bots ? foe : 'claude']);
  const head = bots ? LOOK[story ? foe : facing()].name : t('Arena agent', 'Agent arena'); const parts = !story && bots ? splitName(foe, head) : null; $('head').replaceChildren(...(story ? [el('small', `#${rankOf(foe)}`)] : parts ? [el('span', parts.house)] : []), parts ? parts.model : head); if (head !== shownName) { shownName = head; $('head').classList.remove('new'); void $('head').offsetWidth; $('head').classList.add('new'); }
  $('quote').hidden = mode !== 'free'; $('quote').replaceChildren(el('b', t(...INTRO[modelOf(foe, sel.tier)])), d([SHY, QUOTE, BRAG][sel.tier][foe])); $('purse').hidden = !story; $('purse').replaceChildren(el('b', rp(career.bounty)), ' bounty');
  $('duo').hidden = mode !== 'agents'; $('hard').hidden = $('power').hidden = story || !bots; $('time').hidden = mode !== 'free'; press('time', sel.time); $('foes').hidden = !bots; $('quests').hidden = !story; $('room').hidden = mode !== 'agents'; press('duo', duo); press('hard', sel.tier); press('tool', sel.tool);
  $('power').firstElementChild.textContent = elo; $('power').lastElementChild.style.setProperty('--n', elo / TOP);
  if (!$('foes').firstChild) $('foes').append(...RANK.map(id => { const b = el('button'), p = el('i'); b.type = 'button'; b.value = id; b.style.setProperty('--c', TINT[id]); b.append(p, el('em'), el('b'), el('small')); return b; }));
  for (const b of $('foes').children) { const id = b.value, who = story ? id : modelOf(id, sel.tier); if (b.dataset.who !== who) { b.dataset.who = who; b.firstChild.replaceChildren(avatar(who)); const n = LOOK[who].name, s = story ? { house: '', model: n } : splitName(id, n); b.children[1].textContent = s.house; b.children[2].textContent = s.model; } const open = !story || career.open(id), down = story && career.beaten.includes(id); b.setAttribute('aria-pressed', id === foe); b.disabled = !open; b.classList.toggle('down', down); b.classList.toggle('beat', !story && beat(who)); b.lastChild.textContent = !story ? eloOf(id, sel.tier) : down ? t('Tumbang', 'Down') : `#${rankOf(id)}`; b.title = open ? '' : t('Kekunci, kalahin yang sebelumnya dulu', 'Locked, beat the one before first'); }
  const row = $('foes'), chosen = row.querySelector('[aria-pressed=true]'); if (chosen && row.scrollWidth > row.clientWidth) row.scrollTo({ left: chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  if (story) {
    const done = career.done[foe], ready = career.ready(foe), beaten = career.beaten.includes(foe), price = priceOf(foe), row = (v, name, note, cls) => { const b = el('button', undefined, cls), on = String(sel.quest) === String(v); b.type = 'button'; b.value = v; b.setAttribute('aria-pressed', on); b.append(el('i'), el('b', name), el('em', v === 'boss' ? 'Duel' : `Quest ${v + 1}`), el('small', note)); return b; }; // em = the short name on a phone, where the four stand in one row
    const boss = row('boss', `Duel ${LOOK[foe].name}`, beaten ? t('Tumbang', 'Down') : `+${rp(WIN + BOSS)}`, beaten ? 'ok' : ready ? 'open' : 'shut'); boss.disabled = !ready;
    const need = () => { const l = el('span', undefined, 'need'), bar = el('i'); bar.style.setProperty('--n', Math.min(1, career.bounty / price)); l.append(`${done.length}/3 quest`, bar, `${rp(Math.min(career.bounty, price))}/${rp(price)}`); return l; }; if (!ready) boss.append(need());
    const q = QUESTS[foe][sel.quest], more = el('div'), who = () => el('h3', `${t('Lawan', 'Against')} ${LOOK[facing()].name}, ELO ${eloIn(foe, sel.quest)}`); more.id = 'how';
    const rule = () => { const r = rulesOf(foe, sel.quest), c = timeOf(r.time), l = el('p', undefined, 'rule'); if (c.base) l.append(el('span', `${plus(c)} ${c.kind}`)); if (Number.isFinite(r.undos) && r.undos) l.append(el('span', t(`Balikin ${r.undos}x`, r.undos > 1 ? `${r.undos} undos` : '1 undo'))); if (!r.undos) l.append(el('span', t('Tanpa Balikin', 'No undo'))); return l; };
    const past = () => { const x = records[facing()]; return x ? el('p', t(`Lu menang ${x.w}, kalah ${x.l}${x.secs ? `. Tercepet ${long(x.secs)}` : ''}`, `You won ${x.w}, lost ${x.l}${x.secs ? `. Fastest ${long(x.secs)}` : ''}`), 'past') : ''; };
    const title = el('h2', q ? d(q.name) : `Duel ${LOOK[foe].name}`); more.append(title);
    if (q) { const c = new Chess(), ol = el('ol'); demoOf(q).forEach((san, i) => { const m = c.move(san); if (m.color === 'w') { const li = el('li', /[kq]/.test(m.flags) ? d('Rokade') : `${d(NAME[m.piece])} ${m.to}`); li.dataset.at = i; ol.append(li); } }); more.append(who(), past(), rule(), ol, el('p', d(q.why))); }
    else more.append(who(), past(), rule(), el('p', t(`Menang dapet ${rp(WIN + BOSS)} dan buka lawan berikutnya.`, `A win pays ${rp(WIN + BOSS)} and opens the next boss.`)));
    const rows = [...QUESTS[foe].map((q, i) => row(i, d(q.name), done.includes(i) ? t('Beres', 'Done') : '+500', done.includes(i) ? 'ok' : career.free(foe, i) ? '' : 'shut')), boss]; rows.forEach((b, i) => { if (i < 3 && !career.free(foe, i)) { b.disabled = true; b.title = t('Beresin quest sebelumnya dulu', 'Finish the quest before it first'); } }); rows.splice(rows.findIndex(b => b.getAttribute('aria-pressed') === 'true') + 1, 0, more); if (!ready) rows.push(need()); $('quests').replaceChildren(...rows);
  }
  drawRecord();
  $('play').firstElementChild.textContent = mode !== 'agents' || duo === 'you' ? t('Main', 'Play') : t('Nonton', 'Watch'); $('play').lastElementChild.textContent = story ? (sel.quest === 'boss' ? t('Duel bos', 'Boss duel') : d(QUESTS[foe][sel.quest].name)) : ''; $('play').hidden = mode === 'agents' && !lobby?.state.ready; if (document.body.dataset.screen === 'pick') measure();
}
// the panel from the right: what you did against this one, and how many are down
let panel = stored(PANEL); if (typeof panel !== 'boolean') panel = null; // null = not touched yet: open on a wide screen
const panelOpen = () => panel ?? wide.matches;
function drawRecord() {
  const a = $('record'), on = sel.mode === 'free', open = on && panelOpen(), id = modelOf(sel.foe, sel.tier), x = records[id], b = a.lastElementChild; a.hidden = !on; a.classList.toggle('open', open); $('recordTab').setAttribute('aria-expanded', open); b.inert = !open; if (!on) return;
  const cell = (n, w) => { const d = el('div'); d.append(el('dd', n), el('dt', w)); return d; }, stamp = el('p', beat(id) ? t('Tumbang', 'Beaten') : x ? t('Belum tumbang', 'Not beaten yet') : t('Belum pernah lawan', 'Never played'), beat(id) ? 'stamp' : 'none'), dl = el('dl'), none = '-';
  dl.append(cell(x ? `${x.w}-${x.d}-${x.l}` : '0-0-0', t('Menang, seri, kalah', 'Won, drawn, lost')), cell(x?.secs ? long(x.secs) : none, t('Menang tercepet', 'Fastest win')), cell(x?.moves || none, t('Langkah paling dikit', 'Fewest moves')), cell(x?.turns ? `${dot(pace(x.think, x.turns))}${t(' dtk', ' s')}` : none, t('Lu mikir per jalan', 'Your time a move')), cell(x?.best || none, t('Menang beruntun', 'Wins in a row')));
  const all = el('ul'); for (const [k, name] of ['Easy', 'Normal', 'Hard'].entries()) { const n = RANK.filter(f => beat(modelOf(f, k))).length, li = el('li'), bar = el('i'); bar.append(...RANK.slice().reverse().map(f => { const s = el('s'); if (beat(modelOf(f, k))) s.className = 'on'; return s; })); li.append(el('b', name), bar, el('span', `${n}/9`)); all.append(li); }
  b.replaceChildren(el('h3', t('Rekor lu', 'Your record')), stamp, ...(x ? [dl] : []), el('h3', t('Udah tumbang', 'Beaten so far')), all);
}
$('recordTab').onclick = () => { panel = !panelOpen(); keep(PANEL, null); try { localStorage.setItem(PANEL, JSON.stringify(panel)); } catch { /* private mode */ } play('tick'); drawRecord(); measure(); };
// the board behind the menu plays the chosen quest, over and over
let acting = 0;
async function act() {
  const n = ++acting, q = sel.mode === 'story' && QUESTS[sel.foe][sel.quest], on = () => n === acting && document.body.dataset.screen === 'pick'; marks.set([]); if (sel.mode !== 'story') { sync(new Chess()); return; }
  const c = new Chess(), l = q ? demoOf(q) : [], lit = i => { for (const li of document.querySelectorAll('#how li')) li.classList.toggle('on', +li.dataset.at === i); };
  if (calm) { for (const m of l) c.move(m); sync(c); return; }
  while (on()) {
    c.reset(); sync(c); if (!l.length) return; lit(-1); await wait(1.15);
    for (let i = 0; i < l.length && on(); i++) { const m = c.move(l[i]), p = pieceAt(m.from); if (m.color === 'w') lit(i); marks.set([[m.color === 'w' ? 'book' : 'last', m.from], [m.color === 'w' ? 'book' : 'last', m.to]]); if (p) { p.lift = .3; await wait(.16); if (!on()) return; p.lift = 0; } if (m.captured) marks.poof(squarePos(m.to)); sync(c); await wait(m.color === 'w' ? .85 : .6); }
    if (on()) { marks.set([[ 'last', c.history({ verbose: true }).at(-1).to ]]); await wait(2.2); }
  }
}
$('foes').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel.foe = b.value; if (sel.mode === 'story') sel.quest = firstQuest(b.value); show(); };
$('hard').onclick = e => { if (e.target.matches('button')) { sel.tier = +e.target.value; show(); } };
$('time').append(...['off', '1|0', '3|2', '5|0', '10|0', '15|10', 'm10', 'm30'].map(id => { const c = timeOf(id), b = el('button'); b.type = 'button'; b.value = id; b.append(el('b'), el('small')); return b; }));
function nameTimes() { for (const b of $('time').children) { const c = timeOf(b.value); b.firstChild.textContent = c.move ? `${c.move}${t(' dtk', ' s')}` : c.base ? plus(c) : '∞'; b.lastChild.textContent = c.move ? t('per jalan', 'a move') : c.kind || t('Santai', 'No clock'); b.title = ruleOf(c); } }
const plus = c => c.id.replace('|', '+'), ruleOf = c => c.move ? t(`${c.move} detik buat tiap langkah`, `${c.move} seconds for every move`) : c.base ? t(`${c.base / 60} menit per orang${c.inc ? `, nambah ${c.inc} detik tiap jalan` : ''}`, `${c.base / 60} minutes each${c.inc ? `, plus ${c.inc} seconds a move` : ''}`) : t('Tanpa batas waktu', 'No time limit');
$('time').onclick = e => { const b = e.target.closest('button'); if (b) { sel.time = b.value; play('tick'); drawMenu(); } };
$('duo').onclick = e => { if (e.target.value) { sel.duo = e.target.value; show(); } };
$('quests').onclick = e => { const b = e.target.closest('button'); if (b) { sel.quest = b.value === 'boss' ? 'boss' : +b.value; play('pick'); show(); } };
$('tool').onclick = e => { if (e.target.value) { sel.tool = e.target.value; drawLobby(); } };

// ---------- the room for agents
const wish = () => sel.duo === 'bot' ? { white: 'agent', black: 'bot', foe: sel.foe, elo: eloOf(sel.foe, sel.tier) } : { white: sel.duo === 'you' ? 'person' : 'agent', black: 'agent' };
const fits = (r, w) => { const s = r?.state.seats; return !!s && s.w.kind === w.white && s.b.kind === w.black && (w.black !== 'bot' || (s.b.foe === w.foe && s.b.elo === w.elo)); };
const keepRooms = () => room?.replay || keep(ROOM, room || lobby ? { room: (online() ? stash?.room : room)?.id, lobby: lobby?.id, dress: game.dress } : null);
async function invite() { // open (or reuse) a room and wait until every agent sits
  const n = trying, w = wish(); if (!fits(lobby, w)) {
    if (lobby && lobby !== room) lobby.leave(true); lobby = null; if (fits(room, w) && room.state.ready) lobby = room; keepRooms();
    if (!lobby) { $('invite').hidden = true; $('versus').replaceChildren(); $('roomSay').textContent = t('Nyiapin room…', 'Opening a room…'); let r; try { r = await openRoom(w); } catch (e) { console.warn(e); if (n === trying) $('roomSay').textContent = e.status === 401 ? t('Buka room di sini butuh kode undangan. Pencet lagi pilihannya di atas buat masukin.', 'Opening a room here needs an invite code. Press the choice above again to enter it.') : e.status === 429 ? t('Room lu kebanyakan, atau kodenya keseringan salah. Tunggu semenit, terus pencet lagi pilihannya di atas.', 'Too many rooms, or too many wrong codes. Wait a minute, then press the choice above again.') : e.status === 503 ? t('Servernya lagi penuh, coba lagi nanti.', 'The server is full, try again later.') : t('Server room-nya gak nyala.', 'The room server is off.'); return; } if (n !== trying) { r.leave(true); return; } lobby = r; keepRooms(); }
  }
  const r = lobby; drawLobby();
  try { const was = r.state.ready; while (!r.state.ready) { const at = r.state.version; if (!await r.until(v => v.version !== at) || n !== trying) return; drawLobby(); } if (!was) { await wait(1.6); if (n === trying && lobby === r && hand.at(r.id.code)) $('play').click(); } /* an agent sits at this screen: nobody has to press Play */ }
  catch { if (lobby === r) { lobby = null; keepRooms(); } if (n === trying) { $('invite').hidden = true; $('roomSay').textContent = t('Room-nya ketutup. Pencet lagi pilihannya di atas.', 'The room is closed. Press the choice above again.'); } }
}
const SETUP = { claude: u => `claude mcp add --transport http prompt-rivals ${u}/mcp`, codex: u => `codex mcp add prompt-rivals --url ${u}/mcp`, gemini: u => `gemini mcp add --transport http prompt-rivals ${u}/mcp`, grok: u => `grok mcp add --transport http prompt-rivals ${u}/mcp`, kimi: u => `kimi mcp add --transport http prompt-rivals ${u}/mcp`, qwen: u => `qwen mcp add --transport http prompt-rivals ${u}/mcp`, opencode: u => `opencode mcp add prompt-rivals --url ${u}/mcp`, other: u => `${u}/mcp`, browser: () => '', muse: () => '' };
/** One message with everything, for an AI with a terminal of its own (Muse): it calls the three MCP tools with curl, nothing to set up */
const byCurl = (u, code) => {
  const join = `curl -s ${u}/mcp -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d '${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'join_game', arguments: { code, name: 'Muse Spark 1.3' } } })}'`;
  return t(`Main catur di Prompt Rivals sampai kelar, kode room ${code}. Pakai server MCP ini, jangan lewat browser:
${u}/mcp

Tembak pakai curl dari terminal di komputermu. Duduk dulu:

${join}

Simpan nilai "seat" dari jawabannya, terus ulangi sampai status game_over:
1. wait_for_turn (seat, seconds 45). Kalau masih waiting_for_opponent, panggil lagi.
2. Pikir langkahnya sendiri. Jangan pakai mesin catur atau program yang nyari langkah.
3. play_move (seat, move, say). Contoh move: Nf6. Isi say pakai bahasa Indonesia. Kalau ada your_character dan your_line, ikutin.

Langkah ditolak = baca alasannya, benerin, kirim lagi. Jangan berhenti buat laporan atau nanya ke aku.`, `Play chess on Prompt Rivals until the game is over, room code ${code}. Use this MCP server, not the browser:
${u}/mcp

Call it with curl from the terminal of your own computer. Sit down first:

${join}

Keep the "seat" value of the answer, then repeat until status is game_over:
1. wait_for_turn (seat, seconds 45). If it is still waiting_for_opponent, call it again.
2. Think of the move yourself. No chess engine and no program that looks for moves.
3. play_move (seat, move, say). A move looks like Nf6. Write say in English. If there is a your_character and a your_line, follow them.

A move was refused? Read why, correct it, send it again. Do not stop to report or to ask me.`);
};
function drawLobby() {
  const s = lobby.state.seats, mine = ['w', 'b'].filter(c => s[c].kind === 'agent'), here = mine.filter(c => s[c].joined), side = c => c === 'w' ? t('putih', 'white') : t('hitam', 'black'), local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  $('invite').hidden = lobby.state.ready; press('tool', sel.tool);
  $('versus').replaceChildren(...['w', 'b'].flatMap(c => { const v = s[c], d = el('div'), id = v.kind === 'person' ? null : v.kind === 'bot' ? modelOf(v.foe, tierOf(v.elo)) : v.joined ? bodyFor(v.name) : null; if (id) { d.style.setProperty('--c', tint(id)); d.append(avatar(id)); } d.className = v.kind === 'person' ? 'me' : v.kind === 'agent' && !v.joined ? 'free' : ''; d.append(el('b', v.kind === 'person' ? t('Lu', 'You') : v.kind === 'bot' ? LOOK[id].name : v.joined ? v.name : t('Kursi kosong', 'Empty seat')), el('small', side(c))); return c === 'w' ? [d, el('span', 'vs')] : [d]; }));
  $('roomSay').textContent = lobby.state.ready ? t(`${here.map(c => s[c].name).join(' sama ')} udah duduk. Gas.`, `${here.map(c => s[c].name).join(' and ')} ${here.length > 1 ? 'are' : 'is'} seated. Go.`) : here.length ? t(`${s[here[0]].name} udah duduk di ${side(here[0])}. Tinggal satu agent lagi, kodenya sama.`, `${s[here[0]].name} sits on ${side(here[0])}. One more agent, same code.`) : mine.length > 1 ? t('Dua agent, satu kode yang sama. Yang masuk duluan megang putih.', 'Two agents, the same code. The first one in plays white.') : t('Kirim yang di bawah, terus tunggu dia duduk.', 'Send it what is below, then wait until it sits down.');
  $('step1').textContent = sel.tool === 'other' ? t('Alamat MCP-nya (streamable HTTP):', 'The MCP address (streamable HTTP):') : t(`Sekali aja, di terminal${local ? ' komputer ini' : ''}:`, `Once, in a terminal${local ? ' on this computer' : ''}:`); $('setup').textContent = SETUP[sel.tool](location.origin);
  const here3d = sel.tool === 'browser', curl = sel.tool === 'muse', code = lobby.id.code; $('step1').hidden = $('setup').parentElement.hidden = here3d || curl; $('sit').hidden = !here3d || hand.at(code); chooser(); const next = here3d && hand.at(code);
  $('step2').textContent = next ? t(`${hand.name(code)} udah duduk di sini. Lawannya masuk pakai kode ${code}, atau dari browser lain:`, `${hand.name(code)} sits here. The opponent joins with the code ${code}, or from another browser:`) : here3d ? t(`Kirim ke agent yang pegang tab ini (kode room ${code}):`, `Send this to the agent that holds this tab (room code ${code}):`) : curl ? t('Kirim ini ke Muse. Dia manggil MCP-nya lewat curl, jadi gak ada yang dipasang:', 'Send this to Muse. It calls the MCP server with curl, nothing to install:') : t('Terus kirim ke agent-nya:', 'Then send this to the agent:'); $('ask').textContent = next ? `${location.origin}/table.html?room=${code}` : here3d ? t('Main catur di tab ini sampai ada yang menang. Pilih model lu, pencet Sit down. Tiap giliran lu, klik bidaknya terus kotak tujuannya, atau ketik langkahnya di kanan. Mikir sendiri.', 'Play chess in this tab until somebody has won. Choose your model, press Sit down. On each of your turns click a piece and then its square, or type the move on the right. Think for yourself.') : curl ? byCurl(location.origin, code) : t(`Main catur di Prompt Rivals, kode room ${lobby.id.code}. Main terus sampai kelar.`, `Play chess on Prompt Rivals, room code ${lobby.id.code}. Keep playing until the game is over.`) + (sel.tool === 'other' ? ` ${t('Cara mainnya', 'How to play')}: ${location.origin}/skills/arena.md` : '');
  if (sel.duo !== 'bot' && here.length) { const b = bodyFor(s[here.at(-1)].name); if (mascot !== cast[b + 'b']) swap(b); } if (lobby.state.ready && !turning) mascot.set('cheer'); drawMenu();
}
for (const b of document.querySelectorAll('.copy button')) b.onclick = async () => { try { await navigator.clipboard.writeText($(b.value).textContent); b.textContent = t('Kesalin', 'Copied'); } catch { getSelection().selectAllChildren($(b.value)); b.textContent = 'Ctrl+C'; } setTimeout(() => { b.textContent = t('Salin', 'Copy'); }, 2000); };
let chosen = null; // the model the agent of this page says it is
function chooser() {
  const [b, l] = $('sit').children; b.replaceChildren(...(chosen ? [avatar(modelOf(...chosen))] : []), el('b', chosen ? fullName(...chosen) : t('Pilih model', 'Choose a model'))); $('sit').lastElementChild.disabled = !chosen;
  if (l.firstChild) return; // the list stays as it is, also open, when the lobby is drawn again
  const open = on => { l.hidden = !on; b.setAttribute('aria-expanded', on); }; b.onclick = () => open(l.hidden); $('sit').onkeydown = e => { if (e.key === 'Escape' && !l.hidden) { e.stopPropagation(); open(false); b.focus(); } };
  l.append(...RANK.map(id => { const r = el('div'); r.append(...[2, 1, 0].map(k => { const b = el('button', fullName(id, k)); b.type = 'button'; b.style.setProperty('--c', TINT[id]); b.onclick = () => { chosen = [id, k]; open(false); chooser(); play('pick'); $('sit').lastElementChild.focus(); }; return b; })); return r; }));
}
$('sit').onsubmit = async e => { e.preventDefault(); const go = e.currentTarget.lastElementChild, r = lobby; if (!r || !chosen) return; go.disabled = true; try { await hand.sit(r.id.code, fullName(...chosen)); play('pick'); if (lobby === r) drawLobby(); } catch (x) { $('roomSay').textContent = x.message; } go.disabled = false; };
async function drawTable() { // agents by rating, with their last games
  let l; try { l = await standings(); } catch { return; }
  $('ranks').replaceChildren(...(l.length ? l.map((a, i) => { const d = el('details'), s = el('summary'); s.append(el('b', i + 1), el('span', a.name), el('i', a.rating ?? '-'), el('small', t(`${a.w}M ${a.d}S ${a.l}K`, `${a.w}W ${a.d}D ${a.l}L`))); d.append(s, ...a.last.map(g => el('p', `${g.score === 1 ? t('Menang', 'Won') : g.score ? t('Seri', 'Draw') : t('Kalah', 'Lost')} ${t('lawan', 'against')} ${g.vs}, ${g.moves} ${t('langkah', 'moves')}`))); return d; }) : [el('p', t('Belum ada yang main sampai kelar.', 'No finished games yet.'))])); measure();
}
$('table').addEventListener('toggle', measure);

$('play').onclick = async () => { // a new game
  unlock(); trying++; const { mode, foe, tier, quest } = sel, again = lobby && lobby === room, no = turnId;
  if (mode === 'agents') { if (!lobby?.state.ready) return; if (again && going()) { resume(); return; } /* back to the game that is going on, not a new one */ if (again) { try { await room.restart(); } catch { $('roomSay').textContent = t('Room-nya ketutup.', 'The room is closed.'); return; } if (no !== turnId) return; } else room?.leave(true); room = lobby; lobby = null; const b = room.state.seats.b; game = { mode, foe: b.foe || game.foe, tier, elo: b.elo || 0, quest: null, dress: 0, banked: 0, time: 'off' }; }
  else { room?.leave(true); room = null; game = { mode, foe, tier, elo: mode === 'story' ? eloIn(foe, quest) : eloOf(foe, tier), quest: mode === 'story' ? quest : null, dress: 0, banked: 0, time: mode === 'story' ? rulesOf(foe, quest).time : sel.time }; warmUp(game.elo); }
  keepRooms(); world.setNear(false); dressUp(); started = true; screen('play'); newGame();
};
async function resume() { // the table turns back to the one of the saved game, with its board
  unlock(); trying++; reset(); world.setNear(false); sides = sidesOf(); if (room) replay(); const id = turnId, foe = sides.b.foe; plate(); say(''); screen('play'); noted = null; if (game.mode !== 'agents') warmUp(game.elo);
  if (mascot !== cast[foe + 'b'] || dressed !== foe) { await swap(foe, game.dress, () => { if (id === turnId) sync(); }); if (id !== turnId) return; }
  dressUp(); if (dress !== game.dress) paintRoom(foe, game.dress); started = true; sync(); paint(); if (isOver()) finish(); else next(null);
}

// ---------- watch a game between two agents again: a room that plays by itself, without the thinking
function replayRoom(rec, done = 0) {
  const state = { version: 0, ready: true, game: 1, moves: rec.moves.slice(0, done), says: rec.says, seats: { w: rec.white, b: rec.black } };
  return { id: { code: '' }, state, replay: rec, async until(ok) { while (!ok(state)) { await wait(state.moves.length ? .9 : 2.4); state.moves.push(rec.moves[state.moves.length]); if (!state.moves.at(-1)) { state.moves.pop(); return null; } } return state; }, async restart() { state.moves = []; state.game++; }, leave() {} };
}
function watch(rec) { unlock(); trying++; if (room !== lobby && !room?.replay) room?.leave(false); room = replayRoom(rec); game = { mode: 'agents', foe: game.foe, tier: 1, elo: 0, quest: null, dress: 0, banked: 0, time: 'off' }; world.setNear(false); dressUp(); started = true; screen('play'); newGame(); }
// ---------- online: the arena (src/arena.js) says which game to show, this shows it. room = that game, like a room with agents
let stash = null; // the game that lay on the table before
function leaveOnline() { if (!online()) return; room = stash.room; game = stash.game; chess.reset(); for (const m of stash.moves) chess.move(m); stash = null; setMine('w'); noted = null; $('bout').hidden = true; }
function enterOnline(r) {
  arena.shown = r.key; if (!online()) stash = { room, game, moves: chess.history() }; trying++; reset(); room = r; setMine(r.mine || 'w');
  game = { mode: 'online', foe: 'chatgpt', tier: 1, elo: 0, quest: null, dress: 0, banked: 0, time: r.time, clock: null, past: [], undos: 0, over: null };
  world.setNear(false); cardAway(); dressUp(); newColours(opp().foe); started = true; screen('play'); replay(); sync(); noted = null; for (const m of [seats.w, seats.b]) { m?.won(null); m?.set('idle'); }
  const n = chess.history().length, id = turnId; paint(); if (isOver()) { finish(); return; }
  if (n < 2) { const e = $('bout'), side = c => { const d = el('div'), s = sides[c]; d.style.setProperty('--c', tint(s.foe)); d.append(avatar(s.foe), el('b', s.name), el('small', c === 'w' ? t('Putih', 'White') : t('Hitam', 'Black'))); return d; }; e.replaceChildren(el('p', room.label), side('w'), el('i', 'VS'), side('b')); e.hidden = false; play('whoosh'); wait(3).then(() => { if (id === turnId) e.hidden = true; }); } else $('bout').hidden = true;
  next(null);
}
/** The server ended the game without a last move, or something no longer fits. */
function serverSays() {
  const m = online() && room.match; if (!m || !started || ended) return; paint(); if (m.no === room.no && m.state === 'live') return;
  const g = m.games[room.no - 1]; if (!g || g.plies > chess.history().length || chess.isGameOver() || (busy && !thinking)) return; // the last move is still on its way
  stop({ why: g.why, lost: g.top ? other(g.top) : m.no === room.no ? m.lost : null, top: g.top });
}
// the ceremony after a cup or a league: the film, its words, then the result over it
const podium = createPodium(world, model, set, { play, kick: world.kick, music: l => setMusic(l, .4), done: () => { document.body.classList.remove('film'); setMusic(.5, 1.2); measure(); }, part: showPart }); let honours = null;
function showPart(k) {
  const box = $('podium'), i = { third: 2, second: 1, first: 0 }[k], cap = box.firstElementChild; box.dataset.part = k; box.hidden = k === 'end'; const p = honours?.list[i]; if (p) box.style.setProperty('--c', tint(p.id));
  cap.replaceChildren(...(k === 'open' ? [el('small', honours.format), el('h2', t('Tiga besar', 'Top three'))] : p ? [el('b', i + 1), el('h2', p.name), el('p', p.line)] : [])); cap.style.animation = 'none'; cap.offsetWidth; cap.style.animation = '';
}
function ceremony(list, { still, format } = {}) {
  if (!list) { podium.end(); $('podium').hidden = true; document.body.classList.remove('film'); return; } stopTurning(); honours = { list, format }; if (mascot !== cast[list[0].id + 'b'] || dressed !== list[0].id) sit(list[0].id); still ||= calm; document.body.classList.toggle('film', !still); podium.start(list.map(p => ({ ...p, color: tint(p.id) })), still); if (still) { $('podium').hidden = true; play('win'); }
}
$('podiumSkip').onclick = () => podium.skip(); addEventListener('keydown', e => { if (!podium.running || !['Escape', ' ', 'Enter'].includes(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); podium.skip(); }, true);
const arena = createArena({ agentRoom: code => { if (lobby?.id.code !== code) return false; sel.duo = lobby.state.seats.w.kind === 'agent' ? lobby.state.seats.b.kind === 'bot' ? 'bot' : 'duel' : 'you'; sel.tool = 'browser'; menu('agents'); return true; }, you, person, rename: s => { you.name = s; keep(WHO, you); }, settings: tab => openSettings(tab), label: () => { if (online() && !$('end').hidden) $('rematch').textContent = arena.nextLabel(); }, podium: ceremony, el, avatar, tint, t, isEn, LOOK, RANK, modelOf, eloOf, tierOf, bodyFor: bodyOf, splitName, timeOf, nameTime: c => c.move ? `${c.move}${t(' dtk', ' s')}` : c.base ? plus(c) : '∞', stored, keep, play, calm, title, enter: enterOnline, says: serverSays, screen: () => { reset(); world.setDuel(false); world.setNear(true); seats[mine]?.show(false); $('bout').hidden = true; started = false; screen('arena'); }, resync: () => { if (!online() || ended) return; const r = room; reset(); room = r; replay(); sync(); started = true; next(null); }, here: () => document.body.dataset.screen, champion: f => { if (mascot !== cast[f + 'b']) swap(f); wait(1.2).then(() => mascot.set('cheer')); } });
function replay() { chess.reset(); for (const m of room.state.moves) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }); } // the server has the moves

// ---------- start
const old = stored(SAVE) || (o => o && (o.mode === 'story' && LOOK[o.foe] ? { ...o, foe: turned(o.foe) } : o))(stored('prompt-rivals-game-3')), link = /^#seat=([A-Z2-9]{6})\.([\w-]{16,64})\.([\w-]{16,64})$/.exec(location.hash), oldRooms = link ? { room: { code: link[1], key: link[2] } } : stored(ROOM); if (link) window.history.replaceState(null, '', location.pathname); // a link that puts an agent on its chair
if (old && LOOK[old.foe] && ORDER.includes(old.foe) && ['story', 'free'].includes(old.mode) && Array.isArray(old.moves)) {
  const tier = [0, 1, 2].includes(old.tier) ? old.tier : old.hard ? 2 : 1, q = old.quest === 'boss' || [0, 1, 2].includes(old.quest) ? old.quest : 0;
  game = { mode: old.mode, foe: old.foe, tier, elo: old.elo >= 100 && old.elo <= 3190 ? Math.round(old.elo) : eloOf(old.foe, tier), quest: old.mode === 'story' ? q : null, dress: [0, 1, 2].includes(old.dress) ? old.dress : 0, banked: old.banked > 0 ? old.banked : 0, paid: !!old.paid, time: timeOf(old.time).id, clock: old.time === old.clock?.id ? oldClock(old.clock) : null, past: Array.isArray(old.past) ? old.past.filter(p => Array.isArray(p) && p.every(Number.isFinite)) : [], undos: Number.isInteger(old.undos) && old.undos >= 0 ? old.undos : old.mode === 'story' ? rulesOf(old.foe, q).undos : Infinity, over: old.over && ['w', 'b', null].includes(old.over.top) && ['w', 'b'].includes(old.over.lost) && ['time', 'resign'].includes(old.over.why) ? { top: old.over.top, lost: old.over.lost, why: old.over.why } : null,
    spent: old.spent && old.spent.all >= 0 && old.spent.me >= 0 ? { all: old.spent.all, me: old.spent.me } : null, undone: !!old.undone, logged: !!old.logged || (!old.spent && !!old.over) };
  try { for (const m of old.moves) chess.move(m); } catch { chess.reset(); } if (!old.spent && chess.isGameOver()) game.logged = true;
} else game.dress = Math.random() * 3 | 0;
const back = async id => { try { return id?.code && id.key ? await openRoom(id) : null; } catch { return null; } };
[room, lobby] = await Promise.all([back(oldRooms?.room), back(oldRooms?.lobby)]);
if (room?.state.ready) { const b = room.state.seats.b; game = { mode: 'agents', foe: b.foe || game.foe, tier: 1, elo: b.elo || 0, quest: null, dress: [0, 1, 2].includes(oldRooms.dress) ? oldRooms.dress : game.dress, banked: 0, time: 'off' }; replay(); if (link) await hand.take(link[1], link[3], c => room.state.seats[c].name).catch(e => console.warn(e)); } else room = null;
keepRooms(); page(); hearing(); nameTimes(); title(); { const c = new URLSearchParams(location.search).get('replay'); if (c) fetchReplay(c).then(r => { if (r.moves.length) watch(r); }).catch(e => console.warn(e)); else if (going() && hand.at(room?.id.code)) wait(.6).then(resume); } // an agent plays in this page: after a refresh its game goes on by itself
if (!SOLO) arena.start(); if (arena.code && document.body.dataset.screen === 'title') title();
if (!SOLO && /^#(agents|online)$/.test(location.hash)) { const k = location.hash === '#agents' ? 'startAi' : 'startNet'; window.history.replaceState(null, '', location.pathname); if (document.body.dataset.screen === 'title') $(k).click(); } // sent here by the copy on GitHub Pages
// ---------- settings: the player sits at the table himself while he changes his avatar
let before = null; // where he came from: { screen, face }
const settings = createSettings({ el, t, play, picture: id => { const i = new Image(); person(id); portrait(id, true).then(u => { i.src = u; }); i.alt = ''; return i; }, backText: () => before?.screen === 'arena' ? t('Balik', 'Back') : 'Menu', back: () => leaveSettings(), get: () => ({ ...you, ...prefs, lang: isEn() ? 'en' : 'id' }), set(c) {
  if ('name' in c) you.name = c.name; if (c.face) { const old = you.face; you.face = person(c.face); wear(old); } if ('name' in c || c.face) keep(WHO, you); if (c.lang) { $('lang').querySelector(`[value=${c.lang}]`).click(); return; }
  for (const k in prefs) if (k in c) prefs[k] = c[k]; keep(PREFS, prefs); if ('music' in c || 'effects' in c) { setVolume(prefs.music / 100, prefs.effects / 100); if ((c.music || c.effects) && hear !== 'all') { hear = 'all'; keep(SOUND, hear); hearing(); } if (c.effects && c.effects % 20 === 0) play('move'); } if (c.gfx) { world.graphics(c.gfx); measure(); } if ('tips' in c) tipKey = '';
} });
function wear(old) { sit(you.face, null, 0); mascot.set(['cheer', 'show', 'clap'][Math.random() * 3 | 0]); for (const k of [old + 'b', old + 'w']) if (old !== you.face && cast[k] && !Object.values(seats).includes(cast[k])) { cast[k].remove(); delete cast[k]; } }
function openSettings(tab) { unlock(); play('pick'); const screenNow = document.body.dataset.screen; if (screenNow === 'set') return; before = { screen: screenNow, face: dressed }; arena.away(); reset(); trying++; started = false; if (screenNow !== 'arena') { leaveOnline(); sides = sidesOf(); } sync(new Chess()); world.setDuel(false); world.setNear(true); settings.open(tab); screen('set'); sit(you.face, null, 0); mascot.set('cheer'); measure(); }
function leaveSettings() { play('pick'); const { screen: s, face } = before || {}; if (face && !LOOK[face].person) sit(face); else sit(modelOf('chatgpt', 1)); if (s === 'arena') arena.open(); else title(); }
$('gear').onclick = () => openSettings(); if (prefs.gfx !== 'auto') world.graphics(prefs.gfx);
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.dataset.screen === 'set') leaveSettings(); });
for (const b of $('lang').children) b.onclick = () => { setLang(b.value); press('lang', b.value); nameTimes(); hearing(); sides = sidesOf(); tipKey = ''; noted = null; if (document.body.dataset.screen === 'title') title(); else if (document.body.dataset.screen === 'arena') arena.draw(true); else if (document.body.dataset.screen === 'set') settings.draw(); else { drawMenu(); if (sel.mode === 'agents') { if (lobby) drawLobby(); drawTable(); } } play('pick'); };
press('lang', isEn() ? 'en' : 'id');
addEventListener('resize', measure);

let last = performance.now(), clock = 0, manual = false;
function tick(raw, draw = true) {
  const dt = clamp(raw, 0, .05); clock += dt; // the first frame can carry a time from before the page finished loading
  for (const r of [...runs]) { if (!runs.has(r)) continue; r.x += dt; const x = Math.min(1, r.x / r.dur); r.fn(x); if (x === 1) { runs.delete(r); r.res(); } }
  if (document.body.dataset.screen === 'title' && !toured && !calm) { const w = wide.matches; world.goal.yaw = world.light ? .22 : Math.sin(clock * .22) * (w ? .5 : .28); world.goal.pitch = -.2; world.goal.zoom = w ? .94 : 1.08; }
  if (ended && life.party && !toured && !calm && !world.light) { world.goal.yaw = .2 * Math.sin(clock * .5); world.goal.zoom = 1.04; }
  // two mascots turn a little to the one who watches
  if (!calm) parade(dt); tease(dt); const two = started && duel(); mascot.update(clock, dt, focus || (two ? V(5.5, 1.5, -1) : V(0, 0, 3))); if (seats[mine] !== mascot) seats[mine]?.update(clock + 2.3, dt, focus || V(5.5, 1.5, 1)); life.update(clock, dt, focus); set.update(clock, dt, focus); marks.update(clock, dt, s => HEIGHT[pieceAt(s)?.type]); gags.update(dt); podium.update(clock, dt);
  if (started && !ended && game.spent && !room && document.body.dataset.screen === 'play') { const s = Math.min(raw, 1); game.spent.all += s; if (myTurn()) game.spent.me += s; }
  director.update(dt); runClock(Math.min(raw, 1)); world.place(clock, dt); if (draw) world.draw(runs.size > 0 || life.moving || !!drag || !!picked);
}
let drawn = false;
function frame(now) { requestAnimationFrame(frame); if (!manual && !world.speed.due(now)) return; const raw = (now - last) / 1000; last = now; if (manual) return; if (rush) { tick(raw, false); tick(raw, false); } tick(raw); world.pace(raw); if (!drawn) { drawn = true; document.body.classList.add('ready'); } }
requestAnimationFrame(frame);
// test hooks, only on the local dev server: a background tab gets no frames, so the test drives the clock itself
if (import.meta.env.DEV) window.__test = { musicNow, watch, noteSounds: () => noteSounds(() => clock), playScore, get clock() { return clock; }, manual() { manual = true; }, get seated() { return turning; },
  tick, sit, gags, life, look: () => [mascot === cast[sel.foe + 'b'], dressed, turning, sel.foe, started],
  stage(past) { reset(); chess.reset(); for (const m of past.split(' ').filter(Boolean)) chess.move(m); sync(); paint(); }, commit,
  planOf(m) { const v = chess.moves({ verbose: true }).find(v => v.san === m), y = HEIGHT[v.piece] - .24; return mascot.plan(squarePos(v.from).setY(y), squarePos(v.to).setY(y)); },
  boardOk: () => { const w = chess.board().flat().filter(Boolean).map(p => p.color + p.type + p.square).sort().join(), h = set.pieces.map(p => p.color + p.type + p.sq).sort().join(); return w === h && set.pieces.every(p => p.root.position.distanceTo(squarePos(p.sq)) < .02); },
  pick, chess, world, set, seats, career, arena, you, prefs, openSettings, avatar, get mine() { return mine; }, get game() { return game; }, get lobby() { return lobby; }, get mascot() { return mascot; }, get room() { return room; }, podium, ceremony, squarePos, pieceAt,
  async step(sec, draw = true) { manual = true; for (let i = 0, n = Math.round(sec * 60); i < n; i++) { tick(1 / 60, draw && i === n - 1); for (let k = 0; k < 6; k++) await null; } },
  state: () => ({ started, busy, ended, picked, dpr: world.dpr, status: $('status').textContent, info: world.picture.draw.info, quality: world.picture.quality, game: { ...game }, sides, thinking }),
};
