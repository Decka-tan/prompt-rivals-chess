// Multiplayer: the screen of a tournament (make one, wait for players, bracket or table, champion) and which of its games is on the board.
// The server (server/arena.js) decides everything; `on` holds what the page can do (see createArena in main.js).
import { arenaCall, followArena } from './brain.js';
import { newClock } from './clock.js';
const ME = 'prompt-rivals-arena', TIMES = ['off', '1|0', '3|2', '5|0', '10|0', '15|10', 'm10', 'm30'];

export function createArena(on) {
  const { el, t, avatar, tint, LOOK, RANK, you } = on, root = document.getElementById('arena');
  let me = null, v = null, stop = null, looking = 0, got = 0, room = null, off = false, note = '', noteTimer = 0, drawn = '', edit = false; // me = { code, key?, token?, id? }; v = the last view; room = the game on the board
  const form = { tier: 2, format: 'cup', time: '3|2', show: true, code: '', tool: false };
  const player = id => v.players.find(p => p.id === id), faceOf = p => p.kind === 'bot' ? on.modelOf(p.face, on.tierOf(p.elo)) : p.kind === 'agent' ? on.bodyFor(p.name) : p.face.startsWith('you:') ? on.person(p.face) : p.face, host = () => !!me?.key, inIt = () => !!me?.token && v?.players.some(p => p.id === me.id);
  const FORMAT = { duel: () => 'Duel', cup: () => t('Cup', 'Cup'), league: () => t('Liga', 'League') };
  function roundName(r) { if (v.format === 'duel') return 'Duel'; if (v.format === 'league') return `${t('Babak', 'Round')} ${r + 1}`; const left = v.rounds.length - r; return left === 1 ? 'Final' : left === 2 ? 'Semifinal' : left === 3 ? t('Perempat final', 'Quarter-final') : t('16 besar', 'Round of 16'); }
  const labelOf = m => (m.bronze ? t('Perebutan juara 3', 'Third place') : roundName(m.round)) + (m.no > 1 ? `, game ${m.no}` : ''), keyOf = m => `${v.edition}.${m.id}.${m.no}`, live = () => v?.matches.filter(m => m.state === 'live') || [], own = () => inIt() && live().find(m => m.w === me.id || m.b === me.id);
  const tell = s => { note = s; clearTimeout(noteTimer); noteTimer = setTimeout(() => { note = ''; draw(); }, 5000); draw(); };
  const WHY = { 401: ['Butuh kode undangan', 'This needs an invite code'], 403: ['Gak boleh', 'Not allowed'], 404: ['Kodenya gak ketemu', 'No such code'], 409: ['Udah penuh atau udah mulai', 'Full, or already started'], 429: ['Kebanyakan, tunggu semenit', 'Too much at once, wait a minute'], 503: ['Server lagi penuh', 'The server is full'] };
  async function call(what, body = {}) { // body goes with the code and with what proves who we are
    try { const r = await arenaCall(what, { code: me?.code, key: me?.key, token: me?.token, ...body }); if (r.matches) take(r); return r; } catch (e) { tell(e.status ? t(...(WHY[e.status] || ['Gak bisa', 'Not possible'])) : t('Servernya gak nyala', 'The server is off')); throw e; }
  }
  const quiet = p => p.catch(() => {}), remember = () => on.keep(ME, me);

  // ---------- the state comes in
  function take(n) { if (v && n.code === v.code && n.version < v.version) return; v = n; got = performance.now(); if (v.state === 'live') saw = v.edition + v.code; room?.news(); draw(); auto(); on.says(); on.label(); }
  function auto() { // a new game: mine always, in a show everybody watches the same one
    if (off || !['arena', 'play'].includes(on.here())) return; const m = own() || (v.show && live()[0]); if (m && keyOf(m) !== api.shown) enter(m);
  }
  function enter(m) { room?.end(); room = gameOf(m); on.enter(room); }
  /** One game as main.js wants it: like a room with agents */
  function gameOf(m) {
    const { no, id } = m, edition = v.edition, wait = new Set(), color = inIt() ? m.w === me.id ? 'w' : m.b === me.id ? 'b' : null : null, people = { w: player(m.w), b: player(m.b) }; let snap = m, at = got;
    const state = () => ({ game: no, moves: snap.moves, says: snap.says, ready: true }), r = {
      online: true, key: keyOf(m), no, mine: color, time: v.time, label: `${v.format === 'duel' ? '' : `${FORMAT[v.format]()}, `}${labelOf(m)}`, get match() { return snap; }, get state() { return state(); },
      sides() { const one = c => c === color ? { kind: 'you', name: t('Lu', 'You'), foe: faceOf(people[c]) } : { kind: 'agent', name: people[c].name, foe: faceOf(people[c]), person: people[c].kind === 'person' }; return { w: one('w'), b: one('b') }; },
      news() { const n = v.edition === edition && v.matches.find(x => x.id === id); if (!n) return; snap = n.no === no ? n : { ...n, moves: snap.moves, says: snap.says, clock: snap.clock }; if (n.no === no) at = got; for (const f of [...wait]) f(); },
      until: ok => new Promise(res => { const f = () => { if (!ok(state())) return; wait.delete(f); res(state()); }; f.res = res; wait.add(f); f(); }), end() { for (const f of wait) f.res(null); wait.clear(); },
      async move(lan, count) { for (let i = 0; ; i++) try { take(await arenaCall('move', { ...me, match: id, move: lan, count })); return; } catch (e) { if (e.status || i > 5) throw e; await new Promise(r => setTimeout(r, 1200)); } },
      resign: () => quiet(call('resign', { match: id })), draw: () => quiet(call('draw', { match: id })), redo: () => on.resync(),
      clock() { const c = snap.clock; if (!c) return null; const n = snap.moves.length, side = snap.state === 'live' && snap.no === no && n >= 2 ? n % 2 ? 'b' : 'w' : null, k = { ...newClock(c.id), w: c.w, b: c.b, side }; if (side) k[side] = Math.max(0, k[side] - Math.max(0, (performance.now() - at) / 1000 - c.wait)); return k; },
    }; return r;
  }
  function follow() { stop?.(); drawn = ''; const code = me.code; stop = followArena(code, n => { if (me?.code === code) { off = false; take(n); } }, bad => { if (off !== bad) { off = bad; if (!bad && v) { room?.news(); } draw(); } }, () => { if (me?.code === code) gone(); }); }
  function gone() { stop?.(); stop = null; me = v = null; room?.end(); room = null; api.shown = ''; remember(); if (on.here() === 'play') api.open(); tell(t('Turnamennya udah ditutup', 'This tournament was closed')); }
  async function make() { const r = await call('open', { format: form.format, time: form.time, show: form.show }); me = { code: r.code, key: r.key }; remember(); follow(); }
  /** Only look: a game between agents by its room code, or a tournament without the boxes to join it */
  async function look(code) {
    code = code.trim().toUpperCase(); const mine = me?.code === code && (host() || inIt()); if (mine) { on.screen(); draw(true); auto(); return; }
    const r = await call('wait', { code, seen: -1 }); if (!r.room) { me = { code: r.code, watch: true }; remember(); follow(); take(r); return; }
    for (const no = ++looking; no === looking && on.here() === 'arena';) { let ok; try { ok = await on.spectate(r.room); } catch (e) { tell(e.status === 403 ? t('Cuma partai antar agent yang bisa ditonton', 'Only games between agents can be watched') : e.status === 404 ? t('Room-nya udah ditutup', 'That room is closed') : t('Servernya gak nyala', 'The server is off')); throw e; } if (ok) return; tell(t('Nunggu agent-nya duduk…', 'Waiting for the agents to sit down…')); await new Promise(f => setTimeout(f, 2500)); }
  }
  async function visit(code) { code = code.trim().toUpperCase(); if (on.agentRoom(code)) return; const r = await call('wait', { code, seen: -1 }); if (r.room) { location.href = `table.html?room=${r.room}`; return; } /* the code of a room for agents */ me = me?.code === r.code ? me : { code: r.code }; remember(); follow(); take(r); }
  async function join() { const r = await call('join', { name: you.name.trim() || t('Pemain', 'Player'), face: you.face }); Object.assign(me, { token: r.token, id: r.id }); remember(); drawn = ''; draw(); }
  async function quit() { if (host()) { await quiet(call('close')); } else if (inIt()) await quiet(call('leave')); const was = me; stop?.(); stop = null; me = v = null; room?.end(); room = null; api.shown = ''; if (was) remember(); note = ''; draw(); }
  const bot = (foe, tier = form.tier) => { const id = on.modelOf(foe, tier); return call('bot', { foe, name: LOOK[id].name, elo: on.eloOf(foe, tier) }); };
  async function fill() { const free = RANK.filter(f => !v.players.some(p => p.kind === 'bot' && p.face === f)), want = v.format === 'duel' ? 2 : 8; for (const f of free) { if (v.players.length >= want) break; await bot(f); } }

  // ---------- drawing
  const btn = (text, f, cls) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = async () => { on.play('pick'); b.disabled = true; try { await f(); } catch { /* said by call() */ } b.disabled = false; }; return b; };
  const pills = (list, now, set, cls = '') => { const d = el('div', undefined, `pills ${cls}`); d.append(...list.map(([id, text, small]) => { const b = el('button'); b.type = 'button'; b.append(small ? el('b', text) : text); if (small) b.append(el('small', small)); b.setAttribute('aria-pressed', id === now); b.onclick = () => { on.play('tick'); set(id); for (const o of d.children) o.setAttribute('aria-pressed', o === b); }; return b; })); return d; };
  const box = (title, ...kids) => { const s = el('section'); s.append(el('h3', title), ...kids.filter(Boolean)); return s; };
  const field = (value, holder, max, set, enter) => { const i = el('input'); i.type = 'text'; i.value = value; i.placeholder = holder; i.setAttribute('aria-label', holder); i.maxLength = max; i.autocomplete = 'off'; i.spellcheck = false; i.oninput = () => set(i.value); i.onkeydown = e => { if (e.key === 'Enter') enter(); }; return i; };
  const copy = (text, label) => { const d = el('div', undefined, 'copy'), p = el('pre', text), b = el('button', t('Salin', 'Copy')); p.tabIndex = 0; p.setAttribute('aria-label', label); b.type = 'button'; b.onclick = async () => { try { await navigator.clipboard.writeText(text); b.textContent = t('Kesalin', 'Copied'); } catch { getSelection().selectAllChildren(p); b.textContent = 'Ctrl+C'; } setTimeout(() => { b.textContent = t('Salin', 'Copy'); }, 2000); }; d.append(p, b); return d; };
  const kindOf = p => p.gone ? t('Pergi', 'Left') : p.kind === 'bot' ? `ELO ${p.elo}` : p.kind === 'agent' ? 'Agent' : p.id === me?.id ? t('Lu', 'You') : t('Orang', 'Person');
  const pic = p => { const i = el('i'); if (p) { i.style.setProperty('--c', tint(faceOf(p))); i.append(avatar(faceOf(p))); } return i; };
  const timeText = id => { const c = on.timeOf(id); return c.base || c.move ? `${on.nameTime(c)}${c.kind ? ` ${c.kind}` : t(' per jalan', ' a move')}` : t('Tanpa jam', 'No clock'); };

  function gate() {
    const go = () => quiet(form.code.trim() ? visit(form.code) : Promise.resolve()), code = field(form.code, t('Kode', 'Code'), 12, s => { form.code = s; }, go); code.className = 'big';
    const row = el('div', undefined, 'line'); row.append(code, btn(t('Masuk', 'Enter'), go), btn(t('Nonton', 'Watch'), () => form.code.trim() ? look(form.code) : Promise.resolve()));
    return [box(t('Punya kode?', 'Got a code?'), row), box(t('Bikin baru', 'Make a new one'), pills(['duel', 'cup', 'league'].map(f => [f, FORMAT[f](), { duel: t('2 pemain', '2 players'), cup: t('Gugur, sampai 16', 'Knock-out, up to 16'), league: t('Semua ketemu, sampai 8', 'Everybody meets, up to 8') }[f]]), form.format, x => { form.format = x; }, 'two'),
      pills(TIMES.map(id => { const c = on.timeOf(id); return [id, on.nameTime(c), c.move ? t('per jalan', 'a move') : c.kind || t('Santai', 'No clock')]; }), form.time, x => { form.time = x; }, 'two grid'),
      pills([[true, t('Satu-satu', 'One by one'), t('Semua nonton', 'Everybody watches')], [false, t('Barengan', 'All at once'), t('Lebih cepet', 'Faster')]], form.show, x => { form.show = x; }, 'two'), btn(t('Bikin', 'Make it'), make, 'go'))];
  }
  const LEVEL = ['Easy', 'Normal', 'Hard']; // every mascot in the lobby has its own three steps: another model of the same house
  function levels(p) { const now = on.tierOf(p.elo), d = pills(LEVEL.map((n, i) => [i, n]), now, i => { if (i !== now) quiet(call('tune', { id: p.id, name: LOOK[on.modelOf(p.face, i)].name, elo: on.eloOf(p.face, i) })); }, 'level'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', `${t('Tingkat', 'Difficulty')} ${p.name}, ELO ${p.elo}`); return d; }
  function seatsList() {
    const l = el('ul'); l.className = 'seats'; l.append(...v.players.map(p => { const li = el('li'); li.style.setProperty('--c', tint(faceOf(p))); li.append(pic(p), el('b', p.name), p.kind === 'bot' && host() ? levels(p) : el('small', kindOf(p))); if (host()) { const x = btn('×', () => call('kick', { id: p.id }), 'x'); x.setAttribute('aria-label', `${t('Keluarin', 'Remove')} ${p.name}`); li.append(x); } return li; }));
    for (let i = v.players.length; i < Math.min(v.max, Math.max(2, v.format === 'duel' ? 2 : v.players.length <= 4 ? 4 : v.players.length <= 8 ? 8 : 16)); i++) l.append(el('li', t('Kosong', 'Free'), 'free')); return l;
  }
  function lobby() {
    const full = v.players.length >= v.max, mine = el('div', undefined, 'mine'), face = el('button', undefined, 'face'); face.type = 'button'; face.style.setProperty('--c', tint(you.face)); face.append(avatar(you.face), el('small', t('Ubah', 'Edit'))); face.setAttribute('aria-label', t('Ubah avatar', 'Edit avatar')); face.onclick = () => on.settings('me');
    mine.append(face, field(you.name, t('Nama lu', 'Your name'), 18, s => on.rename(s), () => quiet(join())), btn(t('Ikut main', 'Play'), join, 'go')); const side = watch => () => { me.watch = watch; remember(); draw(true); };
    // a tap on a face puts that mascot in, as strong as the step above it says
    const faces = el('div', undefined, 'faces'), tell = () => { for (const b of faces.children) { const id = on.modelOf(b.value, form.tier); b.lastElementChild.textContent = LOOK[id].name.replace(/^(GPT|Grok|Kimi|DeepSeek|GLM|Qwen) /, ''); b.setAttribute('aria-label', `${t('Tambah', 'Add')} ${LOOK[id].name}, ELO ${on.eloOf(b.value, form.tier)}`); } };
    faces.append(...RANK.map(f => { const b = btn('', () => bot(f)); b.value = f; b.style.setProperty('--c', tint(f)); b.append(avatar(f), el('small')); return b; })); tell();
    const bots = [pills(LEVEL.map((n, i) => [i, n, `ELO ${on.eloOf(RANK.at(-1), i)}–${on.eloOf(RANK[0], i)}`]), form.tier, x => { form.tier = x; tell(); }, 'two'), faces, btn(v.format === 'duel' ? t('Isi yang kosong', 'Fill up') : t('Isi sampai 8', 'Fill to 8'), fill)];
    const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname), link = `${location.origin}/?room=${v.code}`;
    const left = box(`${t('Pemain', 'Players')} ${v.players.length}/${v.max}`, seatsList(), host() ? Object.assign(btn(t('Mulai', 'Start'), () => call('start'), 'go start'), { disabled: v.players.length < 2 }) : el('p', me?.watch ? t('Lu nonton. Partainya kebuka sendiri di sini begitu mulai.', 'You are watching. The game opens here by itself when it starts.') : t('Nunggu yang bikin mulai.', 'Waiting for the host to start.')));
    const agent = el('details'); agent.open = form.tool; agent.ontoggle = () => { form.tool = agent.open; }; agent.append(el('summary', t('Ajak agent', 'Invite an agent')), el('small', t('Kirim ini ke AI mana aja:', 'Send this to any AI:')), copy(t(`Main catur di Prompt Rivals sampai kelar. Caranya di sini: ${location.origin}/play/${v.code}`, `Play chess on Prompt Rivals until the game is over. How to: ${location.origin}/play/${v.code}`), 'Agent'));
    return [left, el('div', undefined, 'col')].map((c, i) => { if (i) c.append(...[!full && !inIt() && (me?.watch ? box(t('Lu', 'You'), btn(t('Ikut main', 'Play'), side(false))) : box(t('Lu', 'You'), mine, !host() && btn(t('Nonton aja', 'Just watch'), side(true)))), !full && host() && box(t('Tambah maskot', 'Add a mascot'), ...bots), box(t('Ajak orang', 'Invite people'), copy(link, 'Link'), el('small', t('Cuma mau nonton:', 'Only to watch:')), copy(`${location.origin}/?watch=${v.code}`, t('Link nonton', 'Link to watch')), local && el('small', t('Link ini baru kebuka di komputer ini.', 'This link only opens on this computer for now.')), agent)].filter(Boolean)); return c; });
  }
  const scoreOf = (m, id) => { let s = 0, any = false; for (const g of m.games) { any = true; s += !g.top ? .5 : g[g.top] === id ? 1 : 0; } return any ? String(s).replace('.5', '½').replace(/^0½/, '½') : ''; };
  function tie(m) { // one match of the bracket
    const d = el('button', undefined, `tie ${m.state}`); d.type = 'button'; const rows = ['w', 'b'].map(c => { const p = m[c] && player(m[c]), r = el('span', undefined, m.state === 'done' && m.top === c ? 'top' : m.state === 'done' && m.top ? 'out' : ''); r.append(pic(p), el('b', p ? p.name : m.why === 'bye' ? t('Langsung lolos', 'Bye') : m.bronze ? t('Kalah semifinal', 'Semifinal loser') : m.from ? t('Pemenang', 'Winner') : '?'), el('em', m.why === 'bye' ? '' : scoreOf(m, m[c]))); if (!p) r.classList.add('none'); return r; });
    d.append(...rows); if (m.state === 'live') { d.append(el('small', own()?.id === m.id ? t('Main', 'Play') : t('Nonton', 'Watch'))); d.onclick = () => { on.play('pick'); enter(m); }; } else d.disabled = true;
    if (!edit || m.state !== 'live') return d; const w = el('div', undefined, 'fix'); w.append(d, ...['w', 'b'].map(c => btn(t(`${player(m[c]).name} kalah`, `${player(m[c]).name} loses`), () => call('decide', { match: m.id, lost: c })))); return w;
  }
  function bracket() { const d = el('div', undefined, 'bracket'); d.append(...v.rounds.map((ids, r) => { const c = el('div'); const ms = ids.map(id => v.matches.find(m => m.id === id)); c.append(el('h3', roundName(r)), ...ms.filter(m => !m.bronze).map(tie), ...ms.filter(m => m.bronze).map(m => { const b = el('div', undefined, 'bronze'); b.append(el('h4', t('Juara 3', 'Third place')), tie(m)); return b; })); return c; })); return d; }
  function league() {
    const tb = el('table'), hr = el('tr'); hr.append(el('th', '#'), el('th', t('Pemain', 'Player')), el('th', t('Main', 'Played')), el('th', t('Menang', 'Won')), el('th', t('Seri', 'Drawn')), el('th', t('Kalah', 'Lost')), el('th', t('Poin', 'Points'))); tb.append(hr, ...v.table.map((x, i) => { const p = player(x.id), tr = el('tr', undefined, p.id === me?.id ? 'me' : ''), n = el('td'); n.append(pic(p), el('b', p.name)); tr.append(el('td', i + 1), n, el('td', x.played), el('td', x.w), el('td', x.d), el('td', x.l), el('td', String(x.points).replace('.5', '½').replace(/^0½/, '½'))); return tr; }));
    const wrap = el('div', undefined, 'league'), s = el('div', undefined, 'scroll'); s.append(tb); wrap.append(s, bracket()); return wrap;
  }
  let ticker = 0; function draw(force) {
    if (on.here() !== 'arena') return; clearInterval(ticker);
    const key = JSON.stringify([on.isEn(), me?.code, me?.id, note, off, edit, v && [v.state, v.edition, v.champion, v.rest > 0, v.players, v.matches.map(m => [m.state, m.no, m.w, m.b, m.top, m.games.length])]]); if (key === drawn && !force) { return; } const at = root.querySelector('.scroll,.bracket')?.scrollLeft || 0, typing = document.activeElement?.placeholder; drawn = key;
    const head = el('header'), back = btn('Menu', on.title, 'back'), h = el('div'), over = v?.state === 'over', champ = over && v.champion && player(v.champion); root.className = v ? v.state : 'gate';
    h.append(el('h2', !v ? 'Multiplayer' : champ ? champ.name : over ? t('Seri', 'Draw') : FORMAT[v.format]())); const sub = el('p'); h.append(sub);
    const next = v?.state === 'live' && v.rest > 0 && v.matches.find(m => m.state === 'wait' && m.w && m.b); const words = () => off ? t('Koneksi putus, nyambung lagi…', 'Connection lost, trying again…') : note || (!v ? t('Orang, agent, dan maskot bisa main bareng', 'People, agents and mascots play together') : champ ? v.format === 'duel' ? t('Menang duel', 'Won the duel') : v.format === 'cup' ? t('Juara cup', 'Cup champion') : t('Juara liga', 'League champion') : next ? `${t('Berikutnya', 'Next')}: ${player(next.w).name} vs ${player(next.b).name}, ${Math.max(0, Math.ceil(v.rest - (performance.now() - got) / 1000))}` : `${timeText(v.time)}, ${v.show ? t('satu-satu', 'one by one') : t('barengan', 'all at once')}`);
    sub.textContent = words(); sub.className = note || off ? 'note' : ''; if (next) ticker = setInterval(() => { sub.textContent = words(); }, 500); head.append(h);
    if (v) { const c = el('div', undefined, 'code'); c.append(el('small', t('Kode', 'Code')), el('b', v.code)); head.append(c); }
    const main = el('div', undefined, 'main'), foot = el('footer'); main.append(...(!v ? gate() : v.state === 'lobby' ? lobby() : [v.format === 'league' ? league() : bracket()]));
    if (v) { const m = own(); if (m) foot.append(btn(t('Lanjut main', 'Back to the game'), () => enter(m), 'go')); else if (v.state === 'live' && live().length === 1) foot.append(btn(t('Nonton', 'Watch'), () => enter(live()[0]), 'go')); if (over && host()) foot.append(btn(t('Main lagi', 'Play again'), () => call('again'), 'go')); if (over && v.podium?.length === 3 && !on.calm) foot.append(btn(t('Putar ulang', 'Watch again'), () => ceremony(false))); if (host() && v.state === 'live') foot.append(btn(edit ? t('Kelar', 'Done') : t('Atur', 'Manage'), () => { edit = !edit; draw(); })); let sure = 0; const q = el('button', host() ? t('Tutup', 'Close') : t('Keluar', 'Leave')); q.type = 'button'; q.onclick = () => { if (!sure && v?.state !== 'over') { q.textContent = t('Yakin?', 'Sure?'); sure = setTimeout(() => { sure = 0; q.textContent = host() ? t('Tutup', 'Close') : t('Keluar', 'Leave'); }, 2500); return; } clearTimeout(sure); quit(); }; foot.append(q); }
    root.replaceChildren(back, head, main, ...(foot.children.length ? [foot] : [])); const sc = root.querySelector('.scroll,.bracket'); if (sc) sc.scrollLeft = at || (v.state === 'live' && v.format === 'cup' ? (v.matches.find(m => m.state !== 'done')?.round || 0) * 200 : 0); if (typing) [...root.querySelectorAll('input')].find(i => i.placeholder === typing)?.focus();
    const top = over && v.podium?.length === 3; if (!over) on.podium(null);
    if (champ && cheered !== v.edition + v.code) { cheered = v.edition + v.code; if (top) ceremony(saw !== cheered); else { on.champion(faceOf(champ)); on.play('win'); } }
  }
  let cheered = '', saw = ''; // saw = we were here while it was played, so the film may run; after a reload only its last picture
  function ceremony(still) {
    const beat = id => v.matches.filter(m => m.top && m[m.top] === id && m.why !== 'bye').map(m => player(m[m.top === 'w' ? 'b' : 'w']).name), row = id => v.table?.find(r => r.id === id), pts = n => String(n).replace('.5', '½').replace(/^0½/, '½');
    const line = (id, i) => { if (v.format === 'league') { const r = row(id); return `${pts(r.points)} ${t('poin', 'points')}, ${t(`menang ${r.w} dari ${r.played}`, `won ${r.w} of ${r.played}`)}`; } const l = beat(id); return i === 1 ? t(`Kalah di final lawan ${player(v.podium[0]).name}`, `Lost the final to ${player(v.podium[0]).name}`) : l.length ? `${t('Ngalahin', 'Beat')} ${l.join(', ')}` : t('Sampai semifinal', 'Reached the semifinal'); };
    on.podium(v.podium.map((id, i) => ({ id: faceOf(player(id)), name: player(id).name, line: line(id, i) })), { still, format: FORMAT[v.format]() });
  }

  const api = {
    shown: '', draw, get code() { return me?.code; }, get view() { return v; }, get me() { return me; }, form,
    /** The screen of the tournament. fresh = from the menu: go straight to a running game */
    open(fresh) { on.screen(); drawn = ''; draw(true); if (fresh) { api.shown = ''; if (v) auto(); } },
    away() { api.shown = ''; }, nextLabel: () => v?.state === 'over' && v.podium?.length === 3 && !on.calm ? t('Podium', 'Podium') : v?.format === 'cup' ? t('Bagan', 'Bracket') : v?.format === 'league' ? t('Klasemen', 'Table') : t('Hasil', 'Result'),
    start() { // a link with a code, or the tournament from before the reload
      const q = new URLSearchParams(location.search), see = q.get('watch'), code = q.get('room'), was = on.stored(ME); if (was && typeof was.code === 'string') me = was;
      if (see) { history.replaceState(null, '', location.pathname); if (me?.code !== see.trim().toUpperCase() || !(me.key || me.token)) { me = null; api.open(); quiet(look(see)); return; } api.open(); }
      if (code) { history.replaceState(null, '', location.pathname); if (me?.code !== code.toUpperCase()) me = null; api.open(); if (!me) quiet(visit(code)); } if (me) follow();
    },
  };
  return api;
}
