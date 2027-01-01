// The afterlife: a taken piece comes back beside the board and lives there. White on the left, black on the right.
// They walk, chat, play and cheer for their own side, and they react to who arrives and to what happens on the board.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, calm } from './world.js';
import { HEIGHT } from './pieces.js';
import { d as word } from './lang.js';
import { ACTS, createActs } from './acts.js';
import { createProps } from './props.js';

const TAU = Math.PI * 2, TOP = -.45, rand = (a, b) => a + Math.random() * (b - a), one = l => l[Math.random() * l.length | 0], bump = x => 4 * x * (1 - x), out = x => 1 - (1 - x) ** 3, inn = x => x * x, UP = V(0, 1, 0);
export const SAY = {
  alone: ['sepi amat', 'halo? ada orang?', 'sendirian nih', 'gw doang nih?'], friend: ['akhirnya ada temen!', 'sini sini!', 'lu juga??', 'asik, rame!'], hello: ['eh, halo', 'oh pada di sini', 'lumayan, ada temen'],
  scared: ['gede banget', 'siapa tuh?!', 'kabur!', 'mundur, mundur'], shame: ['gw gagal...', 'malu gw', 'harusnya gw menang'], cheerUp: ['semangat bang!', 'gapapa bang!', 'lu udah keren!', 'sini gabung!'], thanks: ['makasih ya', 'oke, gw bangkit', 'kalian baik banget'],
  go: ['ayo!', 'gas!', 'bisa bisa!', 'maju terus!', 'jangan malu-maluin'], took: ['GOL!', 'MANTAP!', 'balesin!', 'rasain!'], lost: ['jangan dia!', 'yah...', 'nambah satu lagi', 'siapin tempat'], check: ['SKAK!', 'dikit lagi!'], danger: ['awas raja!', 'tolongin woi!', 'aduh aduh'],
  toss: ['lempar lagi!', 'rajaaa!', '1... 2... 3!', 'lebih tinggi!'], carry: ['berat juga bang', 'pelan-pelan', 'gotong yang bener', 'goyang dikit'], win: ['MENANG!', 'gampang banget', 'gak sia-sia gw mati'], lose: ['mati sia-sia gw', 'yah, kalah', 'pulang yuk'], leave: ['gw balik dulu ya!', 'hidup lagi gw!'], bye: ['dadah!', 'enak ya dia', 'gw kapan?'], poke: ['woi!', 'jangan colek', 'geli!', 'apa?', 'liat papan sana'], ride: ['naik!', 'tinggi juga', 'jalan bang!'], sleep: ['zzz'], slow: ['mikir apa tidur?', 'lama ya bun', 'udah belum?'],
};
export const CHAT = [['kapan balik?', 'gak balik'], ['enak ya di sini', 'gak ada bos'], ['menurut lu menang?', 'doain aja'], ['lu yang makan siapa?', 'gak keliatan'], ['tadi sakit gak?', 'banget'], ['main lagi gak?', 'ogah'], ['laper', 'sama']];

/** gags lends its props and sparks. cause = how somebody died, in one or two words */
export function createLife(world, set, gags, play) {
  const { B, cyl, ball, tor, mt, lit, clear, box, curve } = gags.kit, souls = [], runs = new Set(), CENTRE = V(0, 0, 0); let clock = 0, nextIdle = 1, bag = [], watching = null, slow = 0;

  /** How far (x, z) is outside a stage: a circle plus the strip in front of it, so nobody stands in the picture. */
  const outside = (q, x, z) => q.open ? Math.hypot(x - q.c.x, z - q.c.z) - q.r : Math.hypot(x - q.c.x, z - q.c.z - clamp(z - q.c.z, 0, 4)) - (z > q.c.z ? q.r * .92 : q.r);
  const stages = c => [...new Set(souls.filter(s => s.color === c && s.job?.stage).map(s => s.job.stage))];
  /** Every place that is taken on this side: the stage of a scene, a ball game, a dance, two who talk (area). own = the job that may be there */
  const taken = (c, own) => [...new Set(souls.filter(s => s.color === c && s.job && s.job !== own).map(s => s.job.area || s.job.stage).filter(Boolean))];
  const room = () => .4 * zone.k; // a walker is this wide
  /** Is the straight way from a to b free? Going away from a place he stands in is always allowed. */
  const inWay = (q, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz; if (l < 1e-6) return false; const u = clamp(((q.c.x - a.x) * dx + (q.c.z - a.z) * dz) / l), R = q.r + room(), x = a.x + dx * u - q.c.x, z = a.z + dz * u - q.c.z; return Math.hypot(x, z) < R && !(Math.hypot(a.x - q.c.x, a.z - q.c.z) < R && u === 0); };
  /** Where to go now on the way to g: g itself, a point beside the ones who play, or null when they fill the way. Then nobody passes. */
  function way(s, g, own) {
    const a = at(s), all = taken(s.color, own), inn = all.find(q => q.open || narrow ? Math.hypot(a.x - q.c.x, a.z - q.c.z) < q.r + room() * .9 : outside(q, a.x, a.z) < room() * .7); // he stands in it: out by the nearest side first
    if (inn) { const R = inn.r + room(), n = V(a.x - inn.c.x, 0, a.z - inn.c.z); if (n.lengthSq() < .001) n.z = -1; n.normalize(); return (inn.open || narrow ? [n, V(0, 0, -1), V(0, 0, 1), V(-1, 0, 0), V(1, 0, 0)] : [V(0, 0, -1)]).map(d => keepIn(inn.c.clone().addScaledVector(d, R * 1.06).setY(0), s.color)).filter(p => Math.hypot(p.x - inn.c.x, p.z - inn.c.z) > R * .95).sort((p, o) => p.distanceTo(a) - o.distanceTo(a))[0] || g; }
    const q = all.find(q => inWay(q, a, g)); if (!q) return g; const R = q.r + room(), d = V(g.x - a.x, 0, g.z - a.z).normalize(), l = [];
    for (const e of [-1, 1]) { const w = V(q.c.x - d.z * e * R * 1.12, 0, q.c.z + d.x * e * R * 1.12), k = keepIn(w.clone(), s.color); if (Math.hypot(k.x - q.c.x, k.z - q.c.z) >= R * .98 && !taken(s.color, own).some(o => o !== q && Math.hypot(k.x - o.c.x, k.z - o.c.z) < o.r + room())) l.push(k); }
    return l.sort((p, o) => p.distanceTo(a) + p.distanceTo(g) - o.distanceTo(a) - o.distanceTo(g))[0] || null;
  }
  // ---------- where they live. Both sides of the board; on a tall screen smaller, and only as far to the player as the picture shows the table
  let zone = null, narrow = false;
  function place() {
    if (zone && document.body.dataset.screen !== 'play') return; const s = world.safe, free = (innerWidth - s.left - s.right) / (innerHeight - s.top - s.bottom); narrow = free < 1.12; const X = Math.min(7.7, 5.35 + (free - .82) * 4.6); // from the shape of the free area, never from a camera that still moves
    const old = zone?.narrow; if (narrow) { const far = world.edge(-5.9) - .42, slope = (world.edge(-5.9) - world.edge(1)) / 6.9, last = Math.min(1.5, -5.9 + (far - 5.3) / Math.max(.02, slope)); zone = { narrow, k: .86, act: .68, gap: .7, slope, w: [-far, -5.2, -5.9, last], b: [5.2, far, -5.9, last] }; } // the picture gets narrower towards the player
    else zone = { narrow, k: .98, gap: .8, w: [-X, -5.35, -3.8, 3.7], b: [5.35, innerWidth < 1500 ? Math.min(X, 7.15) : X, -3.8, 2.1] }; // the list of moves stands in front on the right
    if (old !== undefined && old !== narrow) for (const s of souls) { stop(s); if (!s.gone) { s.p.root.position.copy(spot(s.color)); rest(s); } }
  }
  const scale = c => zone.k * clamp(1.14 - souls.filter(s => s.color === c).length * .018, .84, 1), alive = c => souls.filter(s => s.color === c && !s.gone), here = c => alive(c).filter(s => s.in);
  const keepIn = (p, c) => { const [a, b, d, e] = zone[c]; p.z = clamp(p.z, d, e); const m = narrow ? (p.z - d) * zone.slope : Math.max(0, p.z) * .2; p.x = clamp(p.x, a + (c === 'w' ? m : 0), b - (c === 'b' ? m : 0)); return p; }; // near the player the picture is narrower
  function spot(c, near = null, r = 9, who = null) { // the emptiest of some random places. who = the one who walks there: better a place he can reach
    let best, bd = -99; const [a, b, d, e] = zone[c]; for (let i = 0; i < 40; i++) { const p = keepIn(V(rand(a, b), 0, rand(d, e)), c); if (near) p.lerp(near, clamp(1 - r / p.distanceTo(near))); const m = (who && taken(c, who.job).some(q => Math.hypot(at(who).x - q.c.x, at(who).z - q.c.z) > q.r + room() && inWay(q, at(who), p)) ? -9 : 0) + Math.min(3, ...taken(c, who?.job).map(q => outside(q, p.x, p.z) - .3 * zone.k), ...alive(c).filter(s => s.placed).map(s => Math.hypot(p.x - (s.goal || s.p.root.position).x, p.z - (s.goal || s.p.root.position).z))); if (m > bd) { bd = m; best = p; } } return best;
  }

  // ---------- jobs: one script moves one or more pieces. A job that is stopped never comes back
  const each = (j, fn) => new Promise(res => { if (!j.dead) runs.add({ j, fn, t: 0, res }); });
  const tween = (j, dur, fn) => each(j, (dt, t) => { const x = Math.min(1, t / dur); fn(x, dt); return x === 1; }), wait = (j, s) => tween(j, s, () => {});
  function start(list, fn, big = false) { for (const s of list) stop(s); const j = { list, big, dead: false, props: [] }; for (const s of list) s.job = j; fn(j).then(() => { if (!j.dead) end(j); }).catch(e => { end(j); console.warn(e); }); return j; }
  function end(j) { j.dead = true; for (const r of [...runs]) if (r.j === j) runs.delete(r); for (const g of j.props) { g.visible = false; g.userData.busy = false; } for (const s of j.list) if (s.job === j) { s.job = null; s.goal = null; s.loose = s.p.shut = false; s.high = 0; s.p.look = null; s.p.root.visible = true; if (!s.in) { s.in = s.placed = true; } } }
  const stop = s => { if (s.job) end(s.job); };
  const rest = s => { Object.assign(s.p, { hop: TOP, squash: 0, fear: 0, spin: 0, fat: 1, size: scale(s.color) }); s.p.lean.set(0, 0, 0); s.p.tum.set(0, 0, 0); };
  const shed = {}; const take = (j, name) => { const free = (shed[name] ||= []).find(g => !g.userData.busy) || (() => { const g = OWN[name] ? new THREE.Group() : gags.build(name); if (OWN[name]) { OWN[name](g); world.scene.add(g); } shed[name].push(g); return g; })(); free.userData.busy = free.visible = true; free.position.set(0, 0, 0); free.rotation.set(0, 0, 0); free.scale.setScalar(1); j.props.push(free); return free; };
  const OWN = {
    ...createProps(gags.kit),
    wings: g => { const m = mt('#ffffff', .5, { side: THREE.DoubleSide, emissive: '#fff2cc', emissiveIntensity: .25 }); g.userData.w = [-1, 1].map(s => { const h = new THREE.Group(); g.add(h); for (let i = 0; i < 4; i++) { const f = B(h, ball(.2), m, s * (.24 + i * .13), .12 - i * .07, 0, 0, 0, s * (.5 - i * .32)); f.scale.set(1.5 - i * .1, .5, .22); } return h; }); },
    halo: g => { B(g, tor(.2, .032), lit('#ffe27a', 2), 0, 0, 0, Math.PI / 2); },
    ray: g => { B(g, new THREE.ConeGeometry(.95, 9, 40, 1, true).translate(0, 4.5, 0), lit('#fff0bd', 1, { transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide })); },
    grave: g => { const s = mt('#8d93a1', .85), h = new THREE.Group(); g.add(h); g.userData.stone = h; B(h, box(.72, .8, .18, .06), s, 0, .4); B(h, cyl(.36, .36, .18, 32), s, 0, .8, 0, Math.PI / 2); const t = mt('#4a4f5c', .9); B(h, box(.08, .42, .03, .01), t, 0, .72, .1); B(h, box(.28, .08, .03, .01), t, 0, .78, .1); const d = B(g, ball(.62), mt('#5a3a26', .95), 0, 0, .55); d.scale.set(1, .3, .8); g.userData.dirt = d; },
    foot: g => { B(g, ball(.17), mt('#ffffff', .4)); for (const p of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) B(g, ball(.075), mt('#17151f', .5), ...p.map(v => v * .115)); },
    coffin: g => { const m = mt('#6b3f22', .35), t = mt('#ffc62e', .25, { metalness: .5 }); B(g, box(.92, .1, 2.2, .03), m, 0, .05); for (const s of [-1, 1]) { B(g, box(.09, .42, 2.2, .03), m, s * .42, .25); B(g, box(.92, .42, .09, .03), m, 0, .25, s * 1.06); B(g, cyl(.03, .03, 1.7, 12), t, s * .5, .24, 0, Math.PI / 2); } B(g, box(.76, .08, 1.96, .03), mt('#f3efe6', .8), 0, .13); },
  };

  // ---------- words over their heads: drawn once, then reused
  const cards = new Map(), bubbles = []; let unit = 60;
  function card(txt) {
    let c = cards.get(txt); if (c) return c; const cv = document.createElement('canvas'), g = cv.getContext('2d'), F = 'italic 700 40px Archivo,sans-serif'; g.font = F; const w = Math.ceil(g.measureText(txt).width) + 44, h = 88; cv.width = w; cv.height = h; g.font = F;
    g.fillStyle = '#fff6e4'; g.beginPath(); g.roundRect(2, 2, w - 4, 66, 26); g.fill(); g.beginPath(); g.moveTo(w / 2 - 12, 64); g.lineTo(w / 2, 86); g.lineTo(w / 2 + 14, 64); g.fill(); g.fillStyle = '#1b1014'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, 37);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; cards.set(txt, c = { t, a: w / h }); if (cards.size > 90) { const k = cards.keys().next().value; if (!bubbles.some(b => b.txt === k)) { cards.get(k).t.dispose(); cards.delete(k); } } return c;
  }
  function say(s, what, dur = 1.7, most = 3) {
    const txt = word(SAY[what] ? one(SAY[what]) : what), live = bubbles.filter(b => b.s); if (s.gone || document.body.classList.contains('duel') /* the two players talk, the pieces keep quiet */ || live.filter(b => b.s !== s && b.s.color === s.color).length >= most || live.some(b => b.s !== s && b.txt === txt)) return;
    const b = live.find(b => b.s === s) || bubbles.find(b => !b.s) || (() => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false })); o.renderOrder = 9; o.center.set(.5, 0); world.scene.add(o); const b = { o }; bubbles.push(b); return b; })();
    const c = card(txt); Object.assign(b, { s, txt, a: c.a, t: 0, dur }); b.o.material.map = c.t; b.o.material.needsUpdate = true;
  }
  const mute = s => { for (const b of bubbles) if (b.s === s) { b.s = null; b.o.visible = false; } };

  // ---------- small moves
  const at = s => s.p.root.position, flat = s => at(s).clone().setY(0), put = (s, p, y) => { at(s).x = p.x; at(s).z = p.z; s.p.hop = TOP + y; }, face = (s, p) => { s.p.look = p && V(p.x, 0, p.z); }, tall = s => HEIGHT[s.type] * s.p.size;
  function walk(j, s, to, { v = 1.35, h = .15, near = .08 } = {}) { // little hops; steering, so nobody walks through anybody
    const go = typeof to === 'function' ? to : () => to; s.goal = go(); let ph = 0;
    return each(j, (dt, t) => { const g = go(), e = way(s, g, j), d = V((e || g).x - at(s).x, 0, (e || g).z - at(s).z), l = d.length() || .001, q = v * (.75 + .5 * (1 - HEIGHT[s.type] / 2)); s.goal = g; if (!e || (e === g && l < near + .02) || t > 7) { s.p.hop = TOP; s.p.squash = 0; s.p.lean.set(0, 0, 0); return true; } d.divideScalar(l); at(s).addScaledVector(d, Math.min(l, q * dt)); ph += dt * q / (.44 * zone.k); const w = Math.abs(Math.sin(ph * Math.PI)); s.p.hop = TOP + h * w; s.p.squash = .1 * (1 - w); s.p.lean.copy(d).multiplyScalar(.13); s.p.look = V(at(s).x + d.x * 2, 0, at(s).z + d.z * 2); return false; });
  }
  const jump = async (j, s, n = 1, h = .5, dur = .38, spin = 0) => { for (let i = 0; i < n; i++) { const k = h * rand(.8, 1.15); await tween(j, dur, x => { const y = clamp((x - .18) / .72); s.p.squash = x < .18 ? .22 * x / .18 : -.12 * bump(y) + .16 * bump(clamp((x - .85) / .15)); s.p.hop = TOP + k * bump(y); s.p.spin = spin * TAU * smooth(y); }); s.p.squash = 0; s.p.hop = TOP; s.p.spin = 0; } };
  const nod = (j, s, n = 2, d = null) => { const to = d || (s.p.look ? s.p.look.clone().sub(at(s)).setY(0).normalize() : V(0, 0, 1)); return tween(j, n * .3, x => { s.p.lean.copy(to).multiplyScalar(.2 * bump(x * n % 1)); }); };
  const dust = (p, n = 6, colors = ['#cdbba4', '#a89680']) => gags.burst(V(p.x, TOP + .15, p.z), n, { colors, up: 1.8, wide: 1.4, size: .6, life: .6, spread: .2 });
  const land = (j, s, k = 1) => { play('move'); dust(at(s), 5 * k); return tween(j, .24, x => { s.p.squash = .3 * bump(clamp(x * 1.2)) * (1 - x); }); };

  // ---------- twelve ways to arrive
  const COME = {
    async ufo(j, s, P) { const g = take(j, 'ufo'), b = g.userData.beam, up = P.clone().setY(TOP + 3.3), n = P.clone().add(V(Math.sign(P.x) * 9, 6, -5)); g.scale.setScalar(.8); b.visible = false; play('ufo'); await tween(j, .75, x => { g.position.lerpVectors(n, up, out(x)); g.rotation.z = -.5 * Math.sign(P.x) * bump(x); }); b.visible = true; s.show(); play('hum');
      await tween(j, 1.1, x => { put(s, P, 2.5 * (1 - smooth(x))); s.p.spin = (1 - x) * 2 * TAU; s.p.size = s.k * (.25 + .75 * smooth(x * 1.6)); s.p.fear = 1 - x; g.position.y = up.y + .06 * Math.sin(x * 20); g.rotation.y = x * 4; }); await land(j, s); b.visible = false; await tween(j, .5, x => { g.position.lerpVectors(up, n, inn(x)); g.rotation.z = .4 * x; }); },
    async angel(j, s, P) { const r = take(j, 'ray'), w = take(j, 'wings'), h = s.halo = take(j, 'halo'); j.props.pop(); r.position.copy(P).setY(TOP); play('magic'); s.show(); face(s, world.cam.position);
      await tween(j, 2.1, x => { r.scale.set(smooth(x * 4) * (1 - smooth((x - .85) / .15)) + .001, 1, smooth(x * 4) * (1 - smooth((x - .85) / .15)) + .001); put(s, V(P.x + .22 * Math.sin(x * 7) * (1 - x), 0, P.z), 6.5 * (1 - x) ** 1.4); w.position.copy(at(s)).setY(s.p.hop + tall(s) * .55); w.rotation.y = s.p.body.rotation.y; w.scale.setScalar(.95 * (1 - smooth((x - .9) / .1)) + .001); w.userData.w.forEach((q, i) => { q.rotation.z = (i ? 1 : -1) * .55 * Math.sin(x * 26); }); w.translateZ(-.2); }); play('ting'); s.haloFor = 14; await land(j, s, .5); },
    async grave(j, s, P) { const g = take(j, 'grave'), { stone, dirt } = g.userData, soil = ['#5a3a26', '#7a5236', '#3e2718']; g.scale.setScalar(s.k * 1.05); g.position.copy(P).setY(TOP).add(V(0, 0, -.55 * s.k)); play('roll'); await tween(j, .5, x => { stone.position.y = -1.3 * (1 - out(x)); stone.rotation.z = .05 * Math.sin(x * 40); dirt.scale.set(out(x), .3 * out(x) + .001, .8 * out(x)); }); await wait(j, .25); s.show(); face(s, world.cam.position); const deep = -HEIGHT[s.type] * s.k - .1;
      for (const [a, b] of [[0, .34], [.34, .62]]) { play('knock'); dust(P, 7, soil); await tween(j, .26, x => { put(s, V(P.x + .035 * Math.sin(x * 50), 0, P.z), lerp(deep, 0, lerp(a, b, out(x)))); s.p.fear = 1; stone.rotation.z = .07 * Math.sin(x * 30) * (1 - x); }); await wait(j, .22); } play('pop'); dust(P, 14, soil);
      await tween(j, .42, x => { put(s, P, lerp(deep, 0, lerp(.62, 1, clamp(x * 2))) + .8 * bump(x)); s.p.fear = 1 - x; }); await land(j, s); await tween(j, .3, x => { s.p.body.rotation.y += .5 * Math.sin(x * 40); }); dust(P, 5, soil); await tween(j, .4, x => { stone.position.y = -1.3 * inn(x); dirt.scale.set(1 - x + .001, .3 * (1 - x) + .001, .8 * (1 - x) + .001); }); },
    async chute(j, s, P) { const g = take(j, 'chute'); g.scale.setScalar(.95); s.show(); play('blow'); await tween(j, 2, x => { const w = Math.sin(x * 8) * (1 - x); put(s, V(P.x + .5 * w, 0, P.z), 6 * (1 - x)); s.p.lean.set(-.3 * w, 0, 0); g.position.copy(at(s)).setY(s.p.hop + tall(s) * .8); g.rotation.z = .3 * w; }); s.p.lean.set(0, 0, 0); await land(j, s); await tween(j, .35, x => { g.position.y = TOP + tall(s) * .8 * (1 - x) + .2; g.scale.set(1 + .3 * x, .95 * (1 - x) + .001, 1 + .3 * x); }); },
    async portal(j, s, P) { const g = take(j, 'portal'); g.position.copy(P).setY(TOP).add(V(0, 0, -.5)); play('portal'); await tween(j, .35, x => g.scale.setScalar(.9 * out(x) + .001)); s.show(); face(s, P.clone().add(V(0, 0, 4))); await tween(j, .7, x => { put(s, V(P.x, 0, P.z - .5 + .5 * out(x)), .35 * bump(x)); s.p.size = s.k * out(x) + .001; s.p.spin = (1 - x) * TAU; }); await land(j, s); await tween(j, .3, x => g.scale.setScalar(.9 * (1 - x) + .001)); },
    async door(j, s, P) { const g = take(j, 'door'); g.position.copy(P).setY(TOP); g.scale.setScalar(.95); play('click'); await tween(j, .22, x => g.userData.d.forEach((d, i) => { d.rotation.z = (i ? -1 : 1) * 1.9 * out(x); })); s.show(); play('boing'); await tween(j, .62, x => { put(s, P, lerp(-1.6, 0, clamp(x * 2.2)) + 1.7 * bump(clamp((x - .1) / .9))); s.p.spin = x * TAU; s.p.squash = -.15 * bump(x); if (x > .55) g.userData.d.forEach((d, i) => { d.rotation.z = (i ? -1 : 1) * 1.9 * (1 - (x - .55) / .45); }); }); await land(j, s); await tween(j, .15, x => g.scale.setScalar(.95 * (1 - x) + .001)); },
    async ghost(j, s, P) { const g = take(j, 'ghost'), n = V(P.x * .45, 0, P.z * .5 - 1); play('magic'); await tween(j, 1.5, x => { g.position.lerpVectors(n, P, smooth(x)).setY(TOP + 1.1 * (1 - x) + .5 * bump(x) + .12 * Math.sin(x * 14)); g.position.x += .3 * Math.sin(x * 9) * (1 - x); g.scale.setScalar(.8 * smooth(x * 4) + .001); g.rotation.y = .5 * Math.sin(x * 6); }); s.show(); put(s, P, 0); play('pop'); await tween(j, .4, x => { g.scale.setScalar(.8 * (1 - x) + .001); g.position.y = TOP + 1.4 * x; s.p.size = s.k * out(x) + .001; s.p.spin = (1 - x) * TAU; }); await land(j, s, .5); },
    async shot(j, s, P) { const n = P.clone().add(V(Math.sign(P.x) * 8, 0, 2)); await wait(j, .1); play('bang'); s.show(); s.p.fear = 1; await tween(j, .8, x => { put(s, n.clone().lerp(P, x), 4.5 * bump(x) + 1.2 * (1 - x)); s.p.tum.x = Math.PI * 5 * x; }); await stuck(j, s, P); },
    async bubble(j, s, P) { const g = take(j, 'bubble'); s.show(); play('rise'); const r = tall(s) * .62; await tween(j, 2.1, x => { put(s, V(P.x + .35 * Math.sin(x * 6) * (1 - x), 0, P.z), .25 + 4.6 * (1 - x)); g.position.copy(at(s)).setY(s.p.hop + tall(s) / 2); g.scale.setScalar(r * (1 + .05 * Math.sin(x * 30))); s.p.spin = .5 * Math.sin(x * 5); }); play('pop'); gags.wink(g.position.clone(), { to: 1.6, d: .3 }); g.visible = false; await tween(j, .16, x => put(s, P, .25 * (1 - inn(x)))); await land(j, s); },
    async gift(j, s, P) { const g = take(j, 'gift'), k = HEIGHT[s.type] * s.k * 1.05; g.scale.setScalar(k); play('fall'); await tween(j, .42, x => g.position.copy(P).setY(TOP + 6 * (1 - inn(x)))); play('hit'); dust(P); for (let i = 0; i < 2; i++) { await tween(j, .3, x => { g.rotation.z = .16 * Math.sin(x * 25) * (1 - x); g.position.y = TOP + .15 * bump(x); }); await wait(j, .14); } play('pop'); gags.burst(P.clone().setY(TOP + .5), 18, { colors: ['#ff4b6a', '#ffd23e', '#4d8bff', '#5ff5c6'], up: 5, wide: 2, size: .7, flat: 1, life: 1.1 }); g.visible = false; s.show(); await tween(j, .45, x => { put(s, P, .8 * bump(x)); s.p.size = s.k * clamp(x * 3) + .001; s.p.spin = x * TAU; }); await land(j, s); },
    async hat(j, s, P) { const g = take(j, 'hat'), k = HEIGHT[s.type] * s.k * 1.02; g.scale.set(k * .85, k, k * .85); await tween(j, .5, x => { g.position.copy(P).setY(TOP + 5 * (1 - out(x))); g.rotation.z = (1 - x) * TAU; }); play('knock'); await tween(j, .35, x => { g.rotation.y = x * TAU; g.scale.y = k * (1 - .25 * bump(x)); }); play('magic'); s.show(); put(s, P, 0); await tween(j, .55, x => { g.position.y = TOP + 5 * inn(x); g.rotation.z = x * 2; s.p.squash = .4 * (1 - out(x)); }); gags.wink(P.clone().setY(TOP + tall(s)), { to: 1.2 }); await jump(j, s, 1, .3); },
    async rocket(j, s, P) { const g = take(j, 'rocket'), f = g.userData.fire, m = 1.35; g.scale.setScalar(.9); s.show(); play('rocket'); await tween(j, 1.25, x => { const y = 6.5 * (1 - out(x)); g.position.copy(P).setY(TOP + y + .3); put(s, P, y + m); f.scale.y = 1 + .4 * Math.sin(x * 90); s.p.fear = 1 - x; if (Math.random() < .3) dust(V(P.x, 0, P.z), 1, ['#ffb14a', '#ffffff']); }); const Q = keepIn(P.clone().add(V(-.7 * Math.sign(P.x), 0, .4)), s.color); await tween(j, .4, x => put(s, P.clone().lerp(Q, x), m * (1 - x * x) + .4 * bump(x))); await land(j, s); play('rocket'); await tween(j, .7, x => { g.position.y = TOP + .3 + 9 * inn(x); f.scale.y = 1.6; }); },
  };
  COME.sky = async (j, s, P) => { play('fall'); s.show(); s.p.fear = 1; s.p.tum.x = Math.PI; const r = rand(-.25, .25); await tween(j, .6, x => { put(s, V(P.x + r * 4 * (1 - x), 0, P.z), 12 * (1 - inn(x))); s.p.tum.z = r * (1 - x) + .1 * Math.sin(x * 30); }); await stuck(j, s, P); };
  /** Head first in the table: legs wave, then he pulls himself out. */
  async function stuck(j, s, P) {
    play('hit'); world.kick(.35); dust(P, 12); shake(s); const h = -tall(s) * .24; s.p.tum.set(Math.PI, 0, 0); await tween(j, .34, x => { put(s, P, h - .12 * bump(x) * (1 - x)); s.p.tum.z = .3 * Math.sin(x * 22) * (1 - x) ** 2; }); await wait(j, rand(.35, .8));
    for (const n of [0, 1]) { play('knock'); await tween(j, .34, x => { s.p.tum.z = (n ? -.2 : .24) * bump(x); put(s, P, h + .1 * bump(x)); }); await wait(j, .12); }
    play('pop'); dust(P, 8); await tween(j, .5, x => { const y = clamp((x - .1) / .9); put(s, P, h * (1 - Math.min(1, y * 3)) + 1.1 * zone.k * bump(y)); s.p.tum.x = Math.PI * (1 + smooth(clamp(y * 1.15))); s.p.fear = 1 - x; }); s.p.tum.set(0, 0, 0); await land(j, s); await shiver(j, s);
  }
  const shiver = (j, s) => tween(j, .5, x => { s.p.spin = .32 * Math.sin(x * 34) * (1 - x) ** 1.5; }); // shakes the dust off
  /** Whoever stands close to a crash jumps. */
  function shake(s) { let n = 0; for (const o of here(s.color)) { const d = flat(o).distanceTo(flat(s)); if (o !== s && d < 1.7 * zone.k && !o.job?.big) react([o], async (j, o) => { face(o, flat(s)); o.p.fear = 1; if (!n++) say(o, 'scared', 1.4); await wait(j, d * .05); await jump(j, o, 1, .45, .34); await tween(j, .3, x => { o.p.fear = 1 - x; }); }); } }
  /** Thrown off the board: the same piece goes on where the capture left it, flies to `goal`, lands, bounces, rolls and gets up. end: tumble | stuck | chute | run */
  function fling(v, { goal, cause, up = 2, turns = 1, hops = [.65, .22], spin = 0, end: how = 'tumble', g = 21, sound = 'move', flag } = {}) {
    const s = make(v.type, v.color, cause), p = s.p, Q = goal || spot(s.color), A = v.root.position.clone().setY(0), y0 = v.hop - TOP, k0 = v.size, d = Q.clone().sub(A).setY(0), far = d.length() || 1; d.divideScalar(far); s.goal = Q;
    s.show(); at(s).copy(v.root.position); Object.assign(p, { hop: v.hop, spin: v.spin, fear: 1, size: k0 }); p.tum.copy(v.tum); p.body.rotation.y = v.body.rotation.y; v.root.visible = false;
    const ax = Math.abs(d.x) > .45 ? 'z' : 'x', dir = ax === 'z' ? -Math.sign(d.x) : Math.sign(d.z), low = () => -(HEIGHT[s.type] / 2 - .34) * p.size;
    start([s], async j => {
      if (how === 'run') { // away over everybody's heads, in big jumps
        const n = Math.max(2, Math.round(far / 2.4)), f = flag && take(j, 'flag'); p.look = Q.clone().addScaledVector(d, 4); for (let i = 0; i < n; i++) { play(i ? 'move' : 'run'); const y1 = i ? (A.clone().addScaledVector(d, far * i / n).x > -4.7 && Math.abs(A.x + d.x * far * i / n) < 4.7 && Math.abs(A.z + d.z * far * i / n) < 4.7 ? -TOP : 0) : y0, e = (i + 1) / n, B = A.clone().addScaledVector(d, far * e), y2 = Math.abs(B.x) < 4.7 && Math.abs(B.z) < 4.7 ? -TOP : 0; await tween(j, .4, x => { put(s, A.clone().addScaledVector(d, far * (i + x) / n), lerp(y1, y2, x) + (y2 ? 2.1 : 1.6) * bump(x)); p.squash = x < .14 ? .25 * (1 - x / .14) : -.16 * bump(x); p.lean.copy(d).multiplyScalar(.34 - .3 * x); p.size = lerp(k0, s.k, (i + x) / n); if (f) { f.position.copy(at(s)).add(V(.32 * s.k, 0, .1)).setY(p.hop + tall(s) * .3); f.rotation.z = -.5 * d.x + .2 * Math.sin(x * 12); f.scale.setScalar(p.size); } }); }
        p.lean.set(0, 0, 0); await land(j, s); face(s, CENTRE); await tween(j, 1.3, x => { p.squash = .09 + .07 * Math.sin(x * 26); p.fear = 1 - x; if (f) f.scale.setScalar(s.k * (1 - inn(x)) + .001); }); return;
      }
      if (how === 'chute') { // up, the parachute opens with a jerk, then a slow swinging way down
        const H = y0 + up, a0 = p.tum.z; await tween(j, .5, x => { put(s, A.clone().addScaledVector(d, far * .22 * x), lerp(y0, H, out(x))); p.tum.z = lerp(a0, dir * TAU, smooth(x)); }); p.tum.set(0, 0, 0); const c = take(j, 'chute'), B = flat(s); play('blow'); c.scale.setScalar(.001);
        await tween(j, 1.9, x => { const w = Math.sin(x * 11) * (1 - x), q = smooth(x); p.size = lerp(k0, s.k, x); put(s, B.clone().lerp(Q, q).add(V(.35 * w, 0, 0)), H * (1 - x ** 1.25) + .35 * bump(clamp(x * 4))); p.lean.set(-.42 * w, 0, 0); p.fear = 1 - smooth(x * 2); c.position.copy(at(s)).setY(p.hop + tall(s) * .8); c.rotation.z = .42 * w; c.scale.setScalar(.95 * p.size * out(clamp(x * 7)) + .001); }); p.lean.set(0, 0, 0); await land(j, s); await tween(j, .4, x => { c.position.y = TOP + tall(s) * .8 * (1 - x) + .15; c.position.x = at(s).x + d.x * .5 * x; c.scale.set(1 + .3 * x, .95 * (1 - x) + .001, 1 + .3 * x); }); return;
      }
      const roll = how === 'stuck' ? 0 : Math.min(1.5 * zone.k, far * .3), L = keepIn(Q.clone().addScaledVector(d, -roll), s.color), a0 = p.tum[ax], a1 = dir * (TAU * turns + (how === 'stuck' ? Math.PI : Math.PI / 2)), yaw = p.spin, vy = Math.sqrt(2 * g * up), y1 = how === 'stuck' ? 0 : low() * s.k / p.size, T = (vy + Math.sqrt(2 * g * Math.max(.01, up + y0 - y1))) / g;
      await tween(j, T, x => { const t = x * T; put(s, A.clone().lerp(L, x), y0 + vy * t - g * t * t / 2); p.tum[ax] = lerp(a0, a1, x); p.spin = yaw * (1 - x); p.size = lerp(k0, s.k, x); });
      if (how === 'stuck') { await stuck(j, s, L); return; }
      play('hit'); world.kick(.25); dust(L, 9); shake(s); const share = hops.map(h => Math.sqrt(h)), sum = share.reduce((a, b) => a + b, 0) + .35; let from = L.clone(), ang = a1, gone = 0;
      for (const [i, h] of hops.entries()) { const H = h * zone.k, t = 2 * Math.sqrt(2 * H / g), n = from.clone(), a = ang, b = a + (h > .3 ? dir * Math.PI : 0); gone += share[i] / sum; const e = L.clone().lerp(Q, gone); await tween(j, Math.max(.12, t), x => { put(s, n.clone().lerp(e, x), low() + H * bump(x)); p.tum[ax] = lerp(a, b, x); p.fat = 1 - .24 * Math.max(0, 1 - x * 5); }); play(sound); dust(e, 4); from = e; ang = b; }
      await tween(j, .35 + spin * .22, x => { put(s, from.clone().lerp(Q, out(x)), low() + .03 * bump(clamp(x * 4))); p.fat = 1 - .16 * Math.max(0, 1 - x * 6); p.spin = dir * spin * TAU * out(x); }); p.spin %= TAU;
      p.fear = 0; p.shut = true; const y = low(), n = TAU * Math.round(ang / TAU), back0 = ang, s0 = p.spin; for (let i = 0; i < 3; i++) { gags.wink(at(s).clone().add(V(rand(-.4, .4), 0, 0)).setY(TOP + .75 * zone.k), { to: .5 * zone.k, d: .4, color: '#ffd24a' }); await wait(j, rand(.12, .24)); } p.shut = false; await wait(j, .2);
      await tween(j, .5, x => { p.tum[ax] = back0 + (n - back0) * .16 * Math.sin(x * Math.PI * 3) * x; }); play('pop'); await tween(j, .42, x => { const q = smooth(x), o = q + .12 * Math.sin(q * Math.PI) * q; p.tum[ax] = lerp(back0, n, o); p.spin = s0 * (1 - q); put(s, Q, lerp(y, 0, Math.min(1, x * 1.6)) + .4 * zone.k * bump(x)); }); p.tum.set(0, 0, 0); p.spin = 0; await land(j, s); await shiver(j, s);
    }, true); s.fresh = true; return s;
  }
  const nextWay = () => { if (!bag.length) bag = Object.keys(COME).sort(() => Math.random() - .5); return bag.pop(); };

  // ---------- who lives here
  function make(type, color, cause) {
    const p = set.make(type, color, null, true), s = { p, type, color, cause, job: null, in: false, placed: false, gone: false, halo: null, haloFor: 0, calm: clock + rand(2, 5) }; souls.push(s); s.k = scale(color); p.hop = TOP; p.size = .001; p.root.visible = false; s.show = () => { s.placed = true; p.root.visible = true; p.size = s.k; }; return s;
  }
  function remove(s) { stop(s); mute(s); if (s.halo) { s.halo.visible = s.halo.userData.busy = false; s.halo = null; } souls.splice(souls.indexOf(s), 1); set.drop(s.p); }
  /** A piece was just taken. It shows up after `delay` seconds. */
  function arrive(type, color, { delay = .4, cause, way } = {}) {
    if (calm) { settleIn(make(type, color, cause)); return; }
    const s = make(type, color, cause), P = spot(color); s.goal = P; start([s], async j => { await wait(j, delay); await COME[way || nextWay()](j, s, P); s.in = true; j.big = false; }, true).done = true; s.fresh = true;
  }
  function settleIn(s) { const P = spot(s.color); s.show(); s.in = true; rest(s); s.p.root.position.copy(P); at(s).y = TOP; }
  function leave(s, quiet) { // back to the board (take-back, new game)
    if (s.gone) return; s.gone = true; if (!s.in || quiet || calm) { remove(s); return; } const mates = here(s.color).filter(o => o !== s && !o.job?.big); start([s], async j => { const P = flat(s), r = take(j, 'ray'); r.position.copy(P).setY(TOP); play('rise'); await tween(j, .75, x => { r.scale.set(.7 * bump(clamp(x)) + .001, 1, .7 * bump(clamp(x)) + .001); put(s, P, 7 * inn(x)); s.p.spin = x * 2 * TAU; s.p.size = s.k * (1 - .7 * inn(x)); }); }, true); const j = s.job, id = setLeave(j, s); if (mates.length) react([one(mates)], async (j, m) => { face(m, at(s).clone()); say(m, 'bye'); await jump(j, m, 1, .25); }); return id;
  }
  const leaving = new Set(); const setLeave = (j, s) => { leaving.add([j, s]); };
  /** Make the crowd equal to the list of taken pieces: [{ type, color }]. Used after a reload, a take-back and a new game. */
  function sync(list, quiet = false) {
    endFinale();
    const free = souls.filter(s => !s.gone); for (const w of list) { const i = free.findIndex(s => s.type === w.type && s.color === w.color); if (i >= 0) free.splice(i, 1); else settleIn(make(w.type, w.color, w.cause)); } for (const s of free) leave(s, quiet);
  }

  // ---------- reactions
  function react(list, fn) { for (const s of list) if (!s.gone && !s.job?.big) start([s], async j => { await fn(j, s); }, true); }
  function welcome(s) { // somebody new stands here
    s.fresh = false; const old = here(s.color).filter(o => o !== s && !o.job?.big), pawns = old.filter(o => o.type === 'p'), close = (o, r = .95) => keepIn(flat(s).add(V(o.p.root.position.x - at(s).x, 0, o.p.root.position.z - at(s).z).setLength(r * zone.k + .001)), s.color);
    if (!old.length && here(s.color).length > 1) { start([s], async j => { face(s, stages(s.color)[0]?.c || CENTRE); say(s, 'hello', 1.7); await jump(j, s, 2, .35); await wait(j, .8); }); return; } // the others are busy with something
    if (!old.length) { start([s], async j => { for (const x of [-1, 1]) { face(s, V(at(s).x + x * 3, 0, at(s).z + 1)); await wait(j, .5); } say(s, 'alone', 2); await wait(j, 1.2); face(s, CENTRE); await wait(j, .8); }); return; }
    if (s.type !== 'p' && pawns.length) { // someone big: the pawns are scared first, then they cheer him up
      const c = pawns.reduce((v, o) => v.add(flat(o)), V(0, 0, 0)).divideScalar(pawns.length), safe = keepIn(c.add(c.clone().sub(flat(s)).setY(0).setLength(.9)), s.color); let ready = 0; const few = pawns.slice(0, 6), front = few[0];
      start([s], async j => { face(s, V(at(s).x * 1.4, 0, at(s).z + 2)); s.p.lean.set(0, 0, .16); await wait(j, .5); say(s, 'shame', 2.2); await tween(j, 1.5, x => { s.p.squash = .1 + .03 * Math.sin(x * 14); }); for (let i = 0; ready < few.length && i < 30; i++) await wait(j, .1); face(s, flat(front)); await tween(j, .3, x => { s.p.squash = .1 * (1 - x); s.p.lean.set(0, 0, .16 * (1 - x)); }); await wait(j, .5); say(s, 'thanks', 1.8); await jump(j, s, 2, .45); }, true);
      few.forEach((o, i) => start([o], async j => { face(o, flat(s)); play('gasp'); if (!i) say(o, 'scared', 1.6); await tween(j, .2, x => { o.p.fear = x; o.p.hop = TOP + .25 * bump(x); }); await walk(j, o, keepIn(safe.clone().add(V(Math.cos(i * 2.4), 0, Math.sin(i * 2.4)).multiplyScalar(.42 * Math.sqrt(i))), s.color), { v: 2.6 }); face(o, flat(s)); await wait(j, .7 + i * .08); await tween(j, .3, x => { o.p.fear = 1 - x; }); await walk(j, o, close(o), { v: 1.5 }); ready++; face(o, flat(s)); if (i < 2) say(o, i ? 'go' : 'cheerUp', 1.9); await jump(j, o, 4, .38, .34); }, true)); return;
    }
    const pals = old.sort((a, b) => flat(a).distanceTo(flat(s)) - flat(b).distanceTo(flat(s))).slice(0, 4);
    start([s], async j => { face(s, flat(pals[0])); await wait(j, 1.1); say(s, 'hello', 1.7); await jump(j, s, 2, .35); }, true);
    pals.forEach((o, i) => start([o], async j => { face(o, flat(s)); await jump(j, o, 1, .4, .3); if (!i) say(o, old.length === 1 ? 'akhirnya ada temen!' : 'friend', 2); await wait(j, i * .1); await walk(j, o, close(o, 1), { v: 2.7, h: .22 }); face(o, flat(s)); await jump(j, o, old.length === 1 ? 4 : 2, .5, .34, i % 2 ? 1 : 0); if (!i) gags.wink(at(o).clone().setY(TOP + tall(o) + .2), { to: .9, color: '#ff8fb4' }); }, true));
  }
  /** Something happened on the board. what: took | check | mate | draw | slow, by = the colour that did it */
  function event(what, by) {
    if (calm) return; const mine = here(by).filter(s => !s.job?.big), his = here(by === 'w' ? 'b' : 'w').filter(s => !s.job?.big), some = (l, n) => l.slice().sort(() => Math.random() - .5).slice(0, n);
    const cheer = (l, k, n = 2) => l.forEach((s, i) => react([s], async (j, s) => { await wait(j, i * .07); face(s, watching || CENTRE); if (i < 2) say(s, k, 1.8, 2); await jump(j, s, n, .5, .34, i % 3 === 1 ? 1 : 0); })), shock = (l, k) => l.forEach((s, i) => react([s], async (j, s) => { face(s, watching || CENTRE); if (!i) say(s, k, 1.8, 2); await tween(j, 1.1, x => { s.p.fear = bump(x); }); }));
    if (what === 'took') { cheer(some(mine, 5), 'took'); shock(some(his, 3), 'lost'); }
    if (what === 'check') { cheer(some(mine, 4), 'check'); shock(some(his, 6), 'danger'); }
    if (what === 'mate') { cheer(mine, 'win', 9); if (mine.length) gags.burst(flat(mine[0]).setY(TOP + 2), 26, { colors: ['#ff4b6a', '#ffd23e', '#4d8bff', '#5ff5c6'], up: 4, wide: 3, flat: 1, life: 1.6, spread: 1.4 }); his.forEach((s, i) => react([s], async (j, s) => { face(s, V(at(s).x * 1.5, 0, 7)); if (i < 2) say(s, 'lose', 3, 2); s.p.lean.set(0, 0, .2); await tween(j, 4, x => { s.p.squash = .14 + .03 * Math.sin(x * 40 + i); }); })); }
    if (what === 'draw') [...mine, ...his].forEach((s, i) => react([s], async (j, s) => { face(s, CENTRE); if (i % 4 === 0) say(s, i ? 'yah, seri' : 'hah, seri?!', 2.4, 2); await wait(j, .1 * (i % 5)); await jump(j, s, 1, .3); await nod(j, s, 3); }));
    if (what === 'slow') { const s = one(mine); if (s) react([s], async (j, s) => { face(s, world.cam.position); say(s, 'slow', 2.2); await jump(j, s, 2, .3); }); }
  }

  // ---------- the end of a game. The king who won is thrown into the air by his fallen friends, the other one leaves in a dancing coffin
  let party = null;
  function finale(top, kings) {
    endFinale(); if (calm) return; party = { guests: [], kings: Object.values(kings) }; const now = party;
    const guest = (type, color) => { const s = make(type, color); s.guest = s.in = true; s.k = zone.k * .98; now.guests.push(s); return s; }, middle = c => { const [a, b, d, e] = zone[c]; return V((a + b) / 2, 0, narrow ? lerp(d, e, .3) : .4); };
    const crew = (c, n) => { const l = alive(c); for (const s of l) { stop(s); s.fresh = false; s.in = true; s.show(); rest(s); if (at(s).lengthSq() < 9) { const p = spot(c); at(s).x = p.x; at(s).z = p.z; } } while (l.length < n) { const s = guest('p', c), p = spot(c); s.show(); put(s, p, 0); l.push(s); } return l; };
    const real = c => kings[c], take2 = (K, r) => { K.show(); K.p.size = 1; at(K).copy(at({ p: r })); K.p.hop = r.hop; K.p.tum.copy(r.tum); K.p.body.rotation.y = r.body.rotation.y; r.root.visible = false; };
    const lose = top === 'w' ? 'b' : 'w', gay = ['#ff4b6a', '#ffd23e', '#4d8bff', '#5ff5c6', '#ffffff'], big = zone.k / .98;
    { // the winner
      const c = top, l = crew(c, 4), K = guest('k', c), C = middle(c), r = real(c), near = l.slice().sort((a, b) => flat(a).distanceTo(C) - flat(b).distanceTo(C)).slice(0, 7), rest2 = l.filter(s => !near.includes(s)), R = (narrow ? .52 : .62) + near.length * .045;
      start([K, ...l], async j => { for (const s of l) s.loose = near.includes(s); K.loose = true; await wait(j, .25); await tween(j, .8, x => { r.hop = .7 * Math.abs(Math.sin(x * TAU)); r.spin = smooth(x) * TAU; }); r.spin = r.hop = 0; take2(K, r); play('boing'); const n = flat(K), lift = 1.02 * zone.k;
        const ring2 = near.map((s, i) => { const a = i / near.length * TAU; return C.clone().add(V(Math.cos(a) * R, 0, Math.sin(a) * R)); });
        await Promise.all([...near.map((s, i) => walk(j, s, ring2[i], { v: 3.4, h: .24 })), ...rest2.map(s => { face(s, C); return wait(j, .1); }), tween(j, 1.15, x => { put(K, n.clone().lerp(C, smooth(x)), lerp(-TOP, lift, x) + 2.4 * big * bump(x)); K.p.size = lerp(1, zone.k, x); K.p.tum.z = Math.PI / 2 * smooth(x * 1.4 - .4); K.p.spin = x * TAU; })]);
        for (const s of l) face(s, C); say(near[0], 'toss', 2.4); let was = 1, sky = 0; const T = .98, mid = HEIGHT.k / 2;
        await each(j, (dt, t) => { const f = t / T % 1, dip = Math.max(0, 1 - Math.min(f, 1 - f) * 9); put(K, C, lift + 2.1 * big * bump(f) - .16 * dip - (mid - .3) * K.p.size); K.p.tum.z = Math.PI / 2; K.p.spin = smooth(f) * TAU; near.forEach((s, i) => { s.p.squash = .2 * dip; s.p.hop = TOP + .3 * bump(clamp(f * 2.4)); s.p.lean.copy(C).sub(flat(s)).setLength(.16 * dip + .02); }); rest2.forEach((s, i) => { s.p.hop = TOP + .34 * Math.abs(Math.sin(t * 6 + i)); });
          if (f < was) { play('whoosh'); if (Math.random() < .55) { mute(near[0]); say(one(near), one(['win', 'toss']), 1.7, 2); } } was = f; sky -= dt; if (sky < 0) { sky = rand(.45, .9); const p = V(one([-1, 1]) * rand(3.4, 6.8), rand(2.6, 5), rand(-5.5, -1)), tint = one(gay); play('pop'); gags.wave(p, 1.9, tint, .5); gags.burst(p, 20, { colors: [tint, '#ffffff'], up: 3, wide: 4.4, size: .75, life: 1.2, spread: .06 }); } return t > 45; });
        const h = K.p.hop; await tween(j, .4, x => { K.p.hop = lerp(h, TOP, x); K.p.tum.z = Math.PI / 2 * (1 - x); }); }, true);
    }
    { // the loser
      const c = lose, l = crew(c, 4), K = guest('k', c), C = middle(c), r = real(c), four = l.slice().sort((a, b) => HEIGHT[a.type] - HEIGHT[b.type]).slice(0, 4), rest2 = l.filter(s => !four.includes(s)), up = Math.max(...four.map(s => HEIGHT[s.type])) * zone.k, mid = HEIGHT.k / 2;
      start([K, ...l], async j => { for (const s of [K, ...four]) s.loose = true; for (const s of four) s.high = .95 * zone.k; for (const s of rest2) { face(s, C); s.p.lean.set(0, 0, .16); } await tween(j, .55, x => { r.fear = 1; r.tum.z = .16 * Math.sin(x * 22) * x; }); play('sad'); await tween(j, .55, x => { r.tum.z = Math.PI / 2 * inn(x); r.hop = -(mid - .34) * inn(x); }); play('hit'); world.kick(.5); r.fear = 0; r.shut = true; await tween(j, .3, x => { r.hop = -(mid - .34) + .16 * bump(x); }); await wait(j, .25);
        const g = take(j, 'coffin'), turn = 0, k = zone.k, at4 = (o, i, a) => V((i % 2 ? 1 : -1) * .27 * k, 0, (i < 2 ? -1 : 1) * .72 * k).applyAxisAngle(UP, a).add(o); g.scale.setScalar(.001); g.position.copy(C).setY(TOP); g.rotation.y = turn; play('pop'); take2(K, r); K.p.shut = true; const lie = x => { const z = 1 - x; K.p.tum.set(Math.PI / 2 * (1 - z), 0, Math.PI / 2 * z); K.p.spin = (Math.PI - K.p.home) * x; }, n = flat(K), y0 = r.hop - TOP;
        await Promise.all([tween(j, .3, x => g.scale.setScalar(k * out(x) + .001)), ...four.map((s, i) => walk(j, s, at4(C, i, turn).add(V((i % 2 ? .4 : -.4) * k, 0, 0).applyAxisAngle(UP, turn)), { v: 3.2 })), tween(j, 1.05, x => { K.p.size = lerp(1, k, x); put(K, n.clone().lerp(C, smooth(x)), lerp(y0, .17 * k - (mid - .34) * k, x) + 2.2 * big * bump(x)); lie(smooth(x)); })]);
        play('knock'); dust(C, 8); say(four[0], 'carry', 2.4); four.forEach(s => face(s, C)); await tween(j, .3, x => { four.forEach((s, i) => { const p = at4(C, i, turn), q = at(s); q.x = lerp(q.x, p.x, x); q.z = lerp(q.z, p.z, x); }); g.position.y = TOP + up * smooth(x); K.p.hop = g.position.y + .17 * k - (mid - .34) * k; }); let beat = 0;
        await each(j, (dt, t) => { const go = Math.sin(t * .8) * (narrow ? .8 : 1.7), O = C.clone().add(V(.12 * k * Math.sin(t * 3.2), 0, go)), b = Math.abs(Math.sin(t * 5.6)), y = up + .2 * b * k, tilt = .13 * Math.sin(t * 5.6); g.position.copy(O).setY(TOP + y); g.rotation.set(0, turn, tilt); put(K, O, y + .17 * k - (mid - .34) * k);
          four.forEach((s, i) => { put(s, at4(O, i, turn), y - HEIGHT[s.type] * k); const w = V(Math.cos(t * .8) >= 0 ? 1 : -1, 0, 0); s.p.look = flat(s).add(V(0, 0, w.x * 3)); s.p.lean.set(tilt * 1.2, 0, 0); s.p.squash = .12 * (1 - b); }); rest2.forEach((s, i) => { s.p.squash = .13 + .03 * Math.sin(t * 9 + i); s.p.lean.set(0, 0, .18); });
          const n2 = Math.floor(t * 5.6 / Math.PI); if (n2 !== beat) { beat = n2; play('beat'); if (n2 % 6 === 3) say(one(l), one(['lose', 'carry']), 1.8, 1); } return t > 45; });
      }, true);
    }
  }
  function endFinale() { if (!party) return; const p = party; party = null; for (const s of p.guests) if (souls.includes(s)) remove(s); for (const s of souls) { if (s.job?.big && !s.gone) stop(s); if (!s.gone) s.p.shut = false; } for (const k of p.kings) { k.root.visible = true; k.shut = false; k.hop = k.fear = k.spin = 0; k.tum.set(0, 0, 0); } }

  // ---------- what they do when nothing happens
  /** This place now belongs to the job: whoever stands in the way hops aside and watches */
  function claim(j, q, c) { j.stage = q; for (const s of here(c)) if (!s.job?.big && !j.list.includes(s) && outside(q, at(s).x, at(s).z) < .25 * zone.k) start([s], async j => { await wait(j, rand(0, .25)); await walk(j, s, spot(c, null, 9, s), { v: 2.6, h: .2 }); face(s, q.c); }); }
  const rideable = o => o.type !== 'p';
  const IDLE = {
    walk: s => start([s], async j => { await walk(j, s, spot(s.color, null, 9, s)); face(s, CENTRE); await wait(j, rand(.4, 1.4)); }),
    support: s => start([s], async j => { const [a, b] = zone[s.color], e = V(s.color === 'w' ? b : a, 0, clamp(at(s).z, -3.5, 3)); await walk(j, s, e); face(s, watching || CENTRE); say(s, 'go', 1.7, 1); await jump(j, s, 3 + Math.random() * 3 | 0, .42, .34, Math.random() < .3 ? 1 : 0); await wait(j, .6); }),
    peek: s => start([s], async j => { const [a, b] = zone[s.color], e = V(s.color === 'w' ? b : a, 0, clamp(at(s).z, -3.5, 3)); await walk(j, s, e); face(s, CENTRE); const d = CENTRE.clone().sub(flat(s)).normalize(); await tween(j, 2.4, x => { s.p.lean.copy(d).multiplyScalar(.24 * smooth(Math.min(x, 1 - x) * 5)); }); }),
    chat: (s, o) => o && start([s, o], async j => { await walk(j, s, () => keepIn(flat(o).add(V(at(s).x - at(o).x, 0, at(s).z - at(o).z).setLength(.95 * zone.k)), s.color), { near: .15 }); j.area = { c: flat(s).lerp(flat(o), .5), r: .5 * zone.k, open: true }; face(s, flat(o)); face(o, flat(s)); const [q, a] = Math.random() < .45 && o.cause ? ['mati gara-gara apa?', o.cause] : one(CHAT); say(s, q, 1.8, 1); await nod(j, s, 3); await wait(j, .9); mute(s); say(o, a, 1.8, 1); await nod(j, o, 3); await wait(j, .8); if (Math.random() < .5) { await Promise.all([jump(j, s, 2, .2, .26), jump(j, o, 2, .2, .26)]); } }),
    chase: (s, o) => o && start([s, o], async j => { const t0 = clock; let to = spot(s.color, null, 9, s); await Promise.all([each(j, dt => { const d = V(to.x - at(s).x, 0, to.z - at(s).z), l = d.length(); if (l < .25 || taken(s.color, j).some(q => inWay(q, at(s), to))) to = spot(s.color, null, 9, s); else { d.divideScalar(l); at(s).addScaledVector(d, 2.5 * dt); s.p.look = V(at(s).x + d.x * 2, 0, at(s).z + d.z * 2); s.p.lean.copy(d).multiplyScalar(.2); } s.p.hop = TOP + .17 * Math.abs(Math.sin(clock * 15)); return clock - t0 > 3.6; }), each(j, dt => { const d = V(at(s).x - at(o).x, 0, at(s).z - at(o).z), l = d.length() || 1; d.divideScalar(l); if (l > .75) at(o).addScaledVector(d, 2.35 * dt); o.p.look = flat(s); o.p.lean.copy(d).multiplyScalar(.22); o.p.hop = TOP + .17 * Math.abs(Math.sin(clock * 15 + 1)); return clock - t0 > 3.6; })]); for (const q of [s, o]) { q.p.lean.set(0, 0, 0); q.p.hop = TOP; } face(s, flat(o)); await Promise.all([jump(j, s, 1, .3), jump(j, o, 1, .3)]); }),
    ride: (s, o) => { if (!o) return false; const [r, h] = rideable(s) ? [o, s] : [s, o]; if (!r || r.type !== 'p' || !rideable(h) || !['r', 'n'].includes(h.type)) return false; start([r, h], async j => { await walk(j, r, () => keepIn(flat(h).add(V(at(r).x - at(h).x, 0, at(r).z - at(h).z).setLength(.8 * zone.k)), r.color), { v: 2, near: .15 }); r.loose = true; const n = flat(r), top = () => tall(h) * (h.type === 'n' ? .8 : .93); play('pop'); await tween(j, .45, x => put(r, n.clone().lerp(flat(h), x), lerp(0, top(), x) + .5 * bump(x))); say(r, 'ride', 1.7, 1);
      let on = true; const to = [0, 1].map(() => () => spot(h.color, null, 9, h)); const hold = each(j, () => { put(r, flat(h), top() + (h.p.hop - TOP)); r.p.look = h.p.look; r.p.lean.copy(h.p.lean).multiplyScalar(1.4); return !on; }); for (const p of to) await walk(j, h, p(), { v: h.type === 'n' ? 2.4 : 1.1, h: h.type === 'n' ? .26 : .08 }); await wait(j, .5); on = false; await hold; const e = keepIn(flat(h).add(V(rand(-1, 1), 0, rand(-1, 1)).setLength(.9)), r.color), y = top(); await tween(j, .4, x => put(r, flat(h).lerp(e, x), y * (1 - x * x) + .4 * bump(x))); r.loose = false; await land(j, r, .5); }); },
    sleep: s => start([s], async j => { const d = V(rand(-1, 1), 0, .6).normalize(); await tween(j, .8, x => { s.p.lean.copy(d).multiplyScalar(.22 * smooth(x)); s.p.squash = .1 * x; }); say(s, 'zzz', 3.6, 2); await each(j, (dt, t) => { s.p.squash = .1 + .035 * Math.sin(t * 2.2); s.p.shut = true; return t > 5; }); s.p.shut = false; await tween(j, .2, x => { s.p.lean.multiplyScalar(1 - x); s.p.squash = .1 * (1 - x); s.p.hop = TOP + .25 * bump(x); }); }),
    foot: (s, o) => o && !stages(s.color).length && start([s, o], async j => { const g = take(j, 'foot'), c = spot(s.color), w = V(0, 0, narrow ? .66 : 1.05), A = keepIn(c.clone().add(w), s.color), C = keepIn(c.clone().sub(w), s.color), r = .17 * zone.k; g.scale.setScalar(zone.k); g.position.copy(A).lerp(C, .3).setY(TOP + r); claim(j, { c: A.clone().lerp(C, .5), r: A.distanceTo(C) / 2 + .25 * zone.k, open: true }, s.color); await Promise.all([walk(j, s, A, { v: 2 }), walk(j, o, C, { v: 2 })]); face(s, C); face(o, A); const d = C.clone().sub(A).normalize(), ends = [A.clone().addScaledVector(d, .34 * zone.k), C.clone().addScaledVector(d, -.34 * zone.k)]; let from = g.position.clone().setY(0);
      for (let i = 0; i < 7; i++) { const k = i % 2 ? o : s, to = ends[i % 2 ? 0 : 1], n = i ? ends[i % 2 ? 1 : 0] : from; await tween(j, .16, x => { k.p.lean.copy(d).multiplyScalar((i % 2 ? -1 : 1) * .35 * bump(x)); }); play('tick'); const hi = Math.random() < .4 ? .7 : .12; await tween(j, .46, x => { g.position.lerpVectors(n, to, x).setY(TOP + r + hi * bump(x)); g.rotation.x += .3; g.rotation.z += .2; }); } say(one([s, o]), 'GOL!', 1.4, 1); await Promise.all([jump(j, s, 2, .4), jump(j, o, 1, .3)]); }),
    dance: (s, o, all) => { const l = all.slice(0, 5); if (l.length < 3 || stages(s.color).length) return false; start(l, async j => { const c = spot(s.color, flat(s), 1.5), R = clamp(l.length * .24, .7, 1.1) * (narrow ? .55 : 1), P = (i, a) => keepIn(c.clone().add(V(Math.cos(a + i / l.length * TAU) * R, 0, Math.sin(a + i / l.length * TAU) * R)), s.color); claim(j, { c, r: R + .2 * zone.k, open: true }, s.color); await Promise.all(l.map((q, i) => walk(j, q, P(i, 0), { v: 2 }))); say(s, 'joget dulu', 1.7, 1); await tween(j, 4.2, x => l.forEach((q, i) => { const p = P(i, x * TAU); at(q).x = lerp(at(q).x, p.x, .2); at(q).z = lerp(at(q).z, p.z, .2); q.p.look = c.clone().add(V(0, 0, .5)); q.p.hop = TOP + .22 * Math.abs(Math.sin(x * 26 + i * Math.PI / 2)); q.p.lean.set(.12 * Math.sin(x * 26), 0, 0); })); l.forEach(q => { q.p.hop = TOP; q.p.lean.set(0, 0, 0); }); }); },
  };
  const MIX = ['walk', 'walk', 'walk', 'support', 'support', 'peek', 'chat', 'chat', 'chat', 'chase', 'ride', 'ride', 'sleep', 'foot', 'foot', 'dance'];
  function idle(c, what) {
    const free = here(c).filter(s => !s.job && s.calm < clock); if (!free.length) return; const s = one(free), rest = free.filter(o => o !== s), busy = here(c).filter(s => s.job).length; if (!what && busy > 5) return;
    const k = what || one(MIX); if (['chase', 'dance', 'sleep'].includes(k) && lastly[c] === k && !what) return; if (IDLE[k](s, k === 'ride' ? rest.find(o => rideable(o) !== rideable(s) && (o.type === 'p' || 'rn'.includes(o.type))) : one(rest), free) !== false && s.job) lastly[c] = k; else if (!what) IDLE.walk(s);
  }
  const lastly = {}; let still = false; // quiet: nothing starts by itself (tests)
  // the scenes of acts.js: every scene once before any comes back, one at a time on each side. The others make room
  const runAct = createActs({ take, tween, each, wait, walk, jump, face, land, dust, say, put, at, tall, play, gags, world, TOP, zone: () => zone }), deck = [], pause = { w: 0, b: 0 };
  function scene(c, name) {
    const free = here(c).filter(s => !s.job && !s.fresh).sort(() => Math.random() - .5); if (!free.length || stages(c).length) return false;
    if (!name) { if (deck.length < 12) deck.unshift(...Object.keys(ACTS).filter(k => !deck.includes(k)).sort(() => Math.random() - .5)); let i = deck.length - 1; while (i >= 0 && ACTS[deck[i]][0] > free.length) i--; if (i < 0) return false; [name] = deck.splice(i, 1); }
    const [least, most] = ACTS[name]; if (free.length < least) return false; const l = free.slice(0, Math.max(least, Math.min(most, free.length, 1 + (Math.random() * most | 0) + (most > 2)))), [a, b, d, e] = zone[c], r = 1.3 * (zone.act || zone.k);
    let C, best = 1e9; for (let i = 0; i < 7; i++) { const p = narrow ? V((c === 'w' ? -1 : 1) * 5.4, 0, rand(-5.35, -5)) /* the corner behind the board: the widest place */ : keepIn(V((a + b) / 2, 0, rand(Math.max(-2.7, e - 2.4), e - 1.15)), c), w = l.reduce((v, s) => v + flat(s).distanceTo(p), 0); if (w < best) { best = w; C = p; } }
    const j = start(l, async j => { j.stage = { c: C, r, name }; for (const s of l) s.loose = true; await runAct(j, name, l, C, c); pause[c] = clock + rand(1.5, 4); }, true);
    claim(j, { c: C, r, name }, c);
    return true;
  }

  // ---------- every frame
  function update(t, dt, focus) {
    clock = t; watching = focus; for (const r of [...runs]) { if (!runs.has(r)) continue; r.t += dt; if (r.fn(dt, r.t)) { runs.delete(r); r.res(); } }
    for (const l of [...leaving]) if (l[0].dead) { leaving.delete(l); if (souls.includes(l[1])) remove(l[1]); }
    const f = 1 - Math.exp(-dt * 10);
    for (const s of [...souls]) {
      if (s.fresh && s.in && !s.job) welcome(s);
      const p = s.p; if (!s.job && s.in) { p.hop += (TOP - p.hop) * f; for (const k of ['squash', 'fear', 'spin']) p[k] += (0 - p[k]) * f; p.fat += (1 - p.fat) * f; p.lean.multiplyScalar(1 - f); p.tum.multiplyScalar(1 - f); p.size += (scale(s.color) - p.size) * f; p.look = stages(s.color)[0]?.c || CENTRE; }
      if (s.halo) { s.haloFor -= dt; const k = s.in ? clamp(s.haloFor) : 1; s.halo.position.copy(at(s)).setY(p.hop + tall(s) + .2 + .03 * Math.sin(t * 3)); s.halo.scale.setScalar(k * zone.k + .001); if (s.in && s.haloFor < 0) { s.halo.visible = s.halo.userData.busy = false; s.halo = null; } }
    }
    for (const c of ['w', 'b']) { if (!narrow) zone[c][2] = -3.8 - clamp((alive(c).length - 4) * .3, 0, 1.6); /* a big crowd may stand further back on the table */ const l = souls.filter(s => s.color === c && s.in && !s.gone && !s.loose); for (let i = 0; i < l.length; i++) { for (let k = i + 1; k < l.length; k++) { const a = at(l[i]), b = at(l[k]), dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, w = zone.gap * .92 - d; if (w > 0) { const m = Math.min(w * .5, dt * 1.8); a.x -= dx / d * m; a.z -= dz / d * m; b.x += dx / d * m; b.z += dz / d * m; } } for (const q of taken(c, l[i].job)) { const a = at(l[i]), dx = a.x - q.c.x, w = .3 * zone.k - outside(q, a.x, a.z); if (w > 0) { const m = Math.min(w, dt * 1.9); if (q.open) { const dz = a.z - q.c.z, n = Math.hypot(dx, dz) || 1; a.x += dx / n * m; a.z += (dz / n || .01) * m; } else if (narrow && a.z > q.c.z - q.r) a.z += m; else a.z -= m; } } keepIn(at(l[i]), c); } }
    if (!calm && !party && !still && t > nextIdle) { nextIdle = t + rand(.7, 1.9); const c = Math.random() < .5 ? 'w' : 'b'; if (t < pause[c] || Math.random() < .3 || !scene(c)) idle(c); }
    // words: a fixed size on the screen
    if (bubbles.some(b => b.s)) { const h = (narrow ? 30 : 44) / Math.max(12, unit); for (const b of bubbles) if (b.s) { b.t += dt; const x = b.t, e = x < .16 ? out(x / .16) * 1.12 - .12 * x / .16 : clamp((b.dur - x) / .14); if (x > b.dur) { b.s = null; b.o.visible = false; continue; } b.o.visible = true; b.o.scale.set(h * b.a * e + .001, h * e + .001, 1); b.o.position.copy(at(b.s)).setY(b.s.p.hop + tall(b.s) + (b.s.halo ? .42 : .14) + (b.s.high || 0)); const x0 = world.toScreen(b.o.position).x, w = h * b.a * unit, lo = world.safe.left + 8 + w / 2, hi = innerWidth - world.safe.right - 8 - w / 2; b.o.center.x = .5 + clamp((x0 - clamp(x0, lo, hi)) / w, -.42, .42); }
      const live = bubbles.filter(b => b.s).sort((p, q) => p.t - q.t); live.forEach((b, i) => { b.up = 0; for (let n = 0; n < 3; n++) for (const o of live.slice(0, i)) { const p = world.toScreen(b.o.position), q = world.toScreen(o.o.position), H = h * unit * .82; if (Math.abs(p.x - q.x) < (b.a + o.a) * h * unit / 2 && Math.abs(p.y - q.y) < H) b.o.position.y += (H - (q.y - p.y)) / unit / Math.max(.45, Math.cos(.7)); } }); const a = world.toScreen(V(0, 0, 0)), b = world.toScreen(V(1, 0, 0)); unit = Math.hypot(a.x - b.x, a.y - b.y); }
  }
  /** A tap on somebody beside the board. */
  function poke(x, y) { let best = null, bd = 30; for (const s of souls) if (s.in && !s.gone) { const a = world.toScreen(at(s).clone().setY(TOP + tall(s) / 2)), d = Math.hypot(a.x - x, a.y - y); if (d < bd) { bd = d; best = s; } } if (best?.job?.stage) { say(best, 'poke', 1.5); return true; } if (best && !best.job?.big) { start([best], async j => { face(best, world.cam.position); play('pop'); say(best, 'poke', 1.5); await jump(j, best, 1, .6, .42, 1); }, true); return true; } return false; }
  place();
  return { finale, endFinale, get party() { return !!party; }, arrive, sync, event, update, place, poke, idle, scene, fling, goal: c => spot(c), quiet(on = true) { still = on; for (const s of souls) if (s.job && !s.fresh) stop(s); }, scenes: Object.keys(ACTS), casts: ACTS, souls, ways: Object.keys(COME), acts: Object.keys(IDLE), get moving() { return runs.size > 0; } };
}
