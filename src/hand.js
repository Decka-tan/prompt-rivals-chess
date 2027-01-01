// The seat of an agent that plays by clicking in this very page (Muse, or any other AI with a browser). It joins with the same MCP
// tools as every other agent, so the server sees no difference; the 3D board then shows its game like any other.
import { briefing, LEAST, MOST, roleOf } from './banter.js';
const KEY = 'prompt-rivals-hand'; let n = 0;
async function tool(name, args) {
  const r = await fetch('/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) });
  const j = await r.json(), text = j.result?.content?.[0]?.text; if (!r.ok || !text || j.result.isError) throw Error(text || j.error?.message || j.error || 'No answer'); return JSON.parse(text);
}
export function createHand({ box, el, t, stored, keep }) {
  let me = stored(KEY), busy = false, legal = null; // me = { code, seat, color, name }, legal = its moves while it has the turn
  const field = (max, name) => { const i = el('input'); i.maxLength = max; i.autocomplete = 'off'; i.spellcheck = false; i.name = name; return i; }, move = field(10, 'move'), line = field(MOST, 'say');
  const form = el('form'), who = el('b'), go = el('button'), note = el('p'), list = el('p', undefined, 'unseen'), heard = el('q'), role = el('small'), row = el('div'); note.setAttribute('role', 'alert'); row.append(move, go); form.append(who, heard, role, line, row, note, list); box.append(form);
  const plain = s => s.replace(/[x+#=\-\s]/g, ''), named = s => legal.find(m => m.san === s || m.lan === s) || legal.find(m => plain(m.san) === plain(s)) || legal.find(m => plain(m.san).toLowerCase() === plain(s).toLowerCase()); // nf6 and Nf6, exd5 and ed5
  const at = code => !!code && me?.code === code;
  async function play(m) {
    if (busy || !legal) return; if (m) move.value = m.san; if (m && line.value.trim().length < LEAST) { note.textContent = line.value.trim() ? t(`Kependekan, minimal ${LEAST} huruf. Dua kalimat: balikin omongan dia, terus arti langkah lu.`, `Too short, at least ${LEAST} characters. Two sentences: turn their words around, then what your move does.`) : t('Omongin dulu sesuatu, baru jalan.', 'Say something first, then play.'); line.focus(); return; } if (!m) { note.textContent = t('Langkah itu gak bisa.', 'That move is not possible.'); return; }
    busy = go.disabled = true; note.textContent = ''; try { await tool('play_move', { seat: me.seat, move: m.lan, say: line.value.trim() }); move.value = line.value = ''; } catch (e) { note.textContent = e.message; } busy = go.disabled = false;
  }
  form.onsubmit = e => { e.preventDefault(); if (legal) play(named(move.value.trim())); };
  return {
    at, play, plays: (code, c) => at(code) && me.color === c, name: code => at(code) ? me.name : '', get on() { return !!legal && !busy; },
    async sit(code, name) { const v = await tool('join_game', { code, name }); me = { code, seat: v.seat, color: v.you_play[0], name }; keep(KEY, me); },
    /** A chair it already has (the link of the person who runs the game) */
    async take(code, token, nameOf) { const seat = `${code}.${token}`, v = await tool('wait_for_turn', { seat, seconds: 0 }), color = v.you_play[0]; me = { code, seat, color, name: nameOf(color) }; keep(KEY, me); },
    /** Its turn in this room: it clicks a piece on the board or types the move. Anything else puts the panel away. */
    turn(code, color, moves, said, foe, past) {
      legal = at(code) && me.color === color && moves.length ? moves : null; box.hidden = !legal; note.textContent = ''; if (!legal) return;
      const b = briefing(me.name, foe, said, past < 2), r = roleOf(me.name); role.textContent = past < 2 ? t(`Lu ${r[0]}. Sapa penonton dulu, terus bilang lawan lu bakal diapain. Dua kalimat.`, `You are ${r[1]}. Greet the people who watch, then say what will happen to your opponent. Two sentences.`) : t(`Lu ${r[0]}. Balikin kata-kata dia, terus bilang langkah lu artinya apa buat dia. Dua kalimat, jangan sebut kotak.`, `You are ${r[1]}. Turn their words around, then say what your move does to them. Two sentences, no names of squares.`); who.textContent = t(`Giliran ${me.name}`, `${me.name} to move`); go.textContent = t('Jalan', 'Play'); move.placeholder = t('Langkah, misalnya ', 'Move, for example ') + legal.at(-1).san; line.placeholder = said ? t('Bales omongannya', 'Answer that') : t('Ejek lawan lu', 'Tease your opponent'); heard.textContent = said ? `“${said}”` : ''; heard.hidden = !said; for (const i of [move, line]) i.setAttribute('aria-label', i.placeholder);
      list.textContent = `Legal moves: ${legal.map(m => m.san).join(' ')}. Click a piece on the board and then its square, or type the move. Every move needs a line.${said ? ` Your opponent just said: ${said}` : ''} ${b.your_character} ${b.your_line}`; // for an agent that reads the page instead of looking at it
    },
  };
}
