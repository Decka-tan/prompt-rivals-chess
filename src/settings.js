// The settings screen: the player's avatar (seen live at the table) and sound, language, hints and graphics. Everything is saved at once.
import { HEADS, COLOURS, EXTRAS, parts, build } from './avatar.js';

/** on = { el, t, play, picture(id) -> img, get(), set(change), back(), show(id), backText() }. get() = { name, face, music, effects, tips, gfx, lang } */
export function createSettings(on) {
  const { el, t } = on, root = document.getElementById('set'); let tab = 'me';
  const press = (d, b) => { for (const o of d.children) o.setAttribute('aria-pressed', o === b); };
  const row = (title, list, now, set, cls, fill) => { const s = el('section'), d = el('div', undefined, cls); d.setAttribute('role', 'group'); d.setAttribute('aria-label', title); d.append(...list.map((x, i) => { const b = el('button'); b.type = 'button'; b.value = Array.isArray(x) ? i : x; fill(b, x, i); b.setAttribute('aria-pressed', i === now); b.onclick = () => { on.play('tick'); press(d, b); set(i); }; return b; })); s.append(el('h3', title), d); return s; };
  const words = (b, x) => b.append(t(x[0], x[1]));
  const slide = (title, value, set) => { const s = el('label', undefined, 'slide'), i = el('input'), o = el('output', value ? String(value) : t('Mati', 'Off')); i.type = 'range'; i.min = 0; i.max = 100; i.step = 5; i.value = value; i.style.setProperty('--v', `${value}%`); i.oninput = () => { i.style.setProperty('--v', `${i.value}%`); o.textContent = +i.value ? i.value : t('Mati', 'Off'); set(+i.value); }; s.append(el('b', title), i, o); return s; };
  function me() {
    const g = on.get(), p = parts(g.face), wear = (n, i) => { p[n] = i; on.set({ face: build(p) }); }, name = el('input'); name.type = 'text'; name.value = g.name; name.maxLength = 18; name.placeholder = t('Nama lu', 'Your name'); name.setAttribute('aria-label', name.placeholder); name.autocomplete = 'off'; name.spellcheck = false; name.oninput = () => on.set({ name: name.value });
    const colour = (b, x) => { b.style.setProperty('--c', x[2]); b.setAttribute('aria-label', t(x[0], x[1])); b.title = t(x[0], x[1]); };
    const n = el('section'); n.append(el('h3', t('Nama', 'Name')), name);
    return [n, row(t('Kepala', 'Head'), HEADS, p[0], i => wear(0, i), 'heads', (b, x, i) => { const f = el('i'); f.append(on.picture(`you:${i}${[0, 0, 0, 0, 0, 0, 2, 6, 4][i]}10`)); b.append(f); b.setAttribute('aria-label', t(x[0], x[1])); b.title = t(x[0], x[1]); }), row(t('Warna kepala', 'Head colour'), COLOURS, p[1], i => wear(1, i), 'colours', colour), row(t('Baju', 'Outfit'), COLOURS, p[2], i => wear(2, i), 'colours', colour), row(t('Aksesori', 'Extra'), EXTRAS, p[3], i => wear(3, i), 'pills wrap', words)];
  }
  const source = () => { const a = el('a', t('Kode sumber (GPL-3.0)', 'Source code (GPL-3.0)'), 'source'); a.href = 'https://github.com/Decka-tan/prompt-rivals-chess'; a.target = '_blank'; a.rel = 'noopener'; return a; }; // whoever plays online must be able to get the source
  function game() {
    const g = on.get(), sound = el('section'), G = ['auto', 'low', 'high']; sound.append(el('h3', t('Suara', 'Sound')), slide(t('Musik', 'Music'), g.music, v => on.set({ music: v })), slide(t('Efek', 'Effects'), g.effects, v => on.set({ effects: v })));
    return [sound, row(t('Bahasa', 'Language'), [['Indonesia', 'Indonesia'], ['English', 'English']], g.lang === 'en' ? 1 : 0, i => on.set({ lang: i ? 'en' : 'id' }), 'pills', words), row(t('Petunjuk jurus', 'Move hints'), [['Nyala', 'On'], ['Mati', 'Off']], g.tips ? 0 : 1, i => on.set({ tips: !i }), 'pills', words), row(t('Grafis', 'Graphics'), [['Otomatis', 'Auto'], ['Ringan', 'Light'], ['Paling bagus', 'Best']], G.indexOf(g.gfx), i => on.set({ gfx: G[i] }), 'pills', words), source()];
  }
  function draw() {
    const back = el('button', on.backText(), 'back'), h = el('h2', t('Setting', 'Settings')), tabs = el('div', undefined, 'tabs pills'), main = el('div', undefined, 'main'); back.type = 'button'; back.onclick = on.back; tabs.append(...[['me', 'Avatar'], ['game', t('Umum', 'General')]].map(([id, text]) => { const b = el('button', text); b.type = 'button'; b.value = id; b.setAttribute('aria-pressed', id === tab); b.onclick = () => { tab = id; on.play('tick'); draw(); }; return b; })); main.append(...(tab === 'me' ? me() : game())); root.replaceChildren(back, h, tabs, main);
  }
  return { draw, open(which) { if (which) tab = which; draw(); } };
}
