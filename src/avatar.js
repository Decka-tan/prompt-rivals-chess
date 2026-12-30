// The player's own avatar. A look is one short word: you:<head><head colour><shirt><extra>, for example you:1402. It travels to the others as the face of a person.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, mat, merge } from './world.js';

export const HEADS = [['Pion', 'Pawn'], ['Kuda', 'Knight'], ['Gajah', 'Bishop'], ['Benteng', 'Rook'], ['Menteri', 'Queen'], ['Raja', 'King'], ['Senyum', 'Smile'], ['Robot', 'Robot'], ['Kucing', 'Cat']];
export const COLOURS = [['Krem', 'Cream', '#ecd3a0'], ['Item', 'Black', '#2b2530'], ['Kuning', 'Yellow', '#ffbf24'], ['Merah', 'Red', '#e0392f'], ['Pink', 'Pink', '#ff6fae'], ['Ungu', 'Purple', '#7a4ff0'], ['Biru', 'Blue', '#2f78ff'], ['Ijo', 'Green', '#1fae7a']];
export const EXTRAS = [['Polos', 'Plain'], ['Mahkota', 'Crown'], ['Topi', 'Cap'], ['Headphone', 'Headphones'], ['Kacamata', 'Shades'], ['Syal', 'Scarf']];
export const FIRST = 'you:0262', isYou = id => typeof id === 'string' && /^you:[0-8][0-7][0-7][0-5]$/.test(id);
export const parts = id => [...(isYou(id) ? id : FIRST).slice(4)].map(Number), build = p => `you:${p.join('')}`;

/** What cast.js keeps for everybody, made from the word */
export function lookOf(id) {
  const [head, hc, sc, extra] = parts(id), c = COLOURS[sc][2], dark = '#' + new THREE.Color(c).multiplyScalar(.42).getHexString();
  return { name: 'Player', person: { head, extra }, head: COLOURS[hc][2], ebony: hc === 1, size: 2.1, shirt: '#f4eee2', vest: c, pants: '#2b2a36', shoe: sc === 1 ? '#ffbf24' : c, socks: ['#f4eee2', '#f4eee2'], rim: c, wall: dark, sets: [['#8a5638', '#8b5e43', '#f0dfc0'], ['#4a3a4f', '#5f6f9c', '#ece4ee'], ['#a8713c', '#3f6f74', '#f1e2c4']], say: {} };
}

const RB = (w, h, d, r = .08) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), SP = (r, a = 32, b = 22) => new THREE.SphereGeometry(r, a, b), CY = (a, b, h, n = 32) => new THREE.CylinderGeometry(a, b, h, n), TO = (r, t, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, 14, 44, a);
// per head: the piece, how big, where a hat sits (height, width), where the eyes are (height, how far in front), how wide the head is there
const SHAPE = [['p', 2.25, .955, .20, .79, .25, .25], ['n', 1.62, 1.26, .20, 1.045, .27, .22], ['b', 1.72, 1.16, .19, 1.0, .24, .235], ['r', 2.05, 1.03, .33, .585, .22, .30], ['q', 1.58, 1.38, .30, 1.19, .27, .30], ['k', 1.4, 1.47, .29, 1.235, .28, .30]];

/** Head, extra and chair. put(geometry, material, x, y, z, parent, rx, ry, rz) */
export function dressPerson(look, { put, body, head, all, geo, SIZE, HOME, FLOOR, mt, gold }) {
  const { head: h, extra } = look.person, skin = mat({ color: look.head, roughness: .3, clearcoat: .75, clearcoatRoughness: .16 }), ink = new THREE.MeshBasicMaterial({ color: look.ebony ? new THREE.Color('#5ff5e6').multiplyScalar(1.7) : '#1c0f0a' }), cloth = mt(look.vest, .55), black = mat({ color: '#100e14', roughness: .42, clearcoat: .2, clearcoatRoughness: .4 }), low = -1.12;
  const base = head; head = new THREE.Group(); base.add(head); const g = new THREE.Group(); head.add(g); let top, wide, eye, front, side; // where hats, shades and headphones go
  if (h < 6) {
    const [type, k, hy, hr, ey, ez, er] = SHAPE[h]; g.position.y = low - .06; g.scale.setScalar(k); put(geo.GEO[type], skin, 0, 0, 0, g); put(geo.EYES[type][1], ink, 0, geo.EYES[type][0], 0, g); if (type === 'n') put(geo.mane, mt('#b5581f', .42), 0, 0, 0, g);
    top = low - .06 + hy * k; wide = hr * k; eye = low - .06 + ey * k; front = ez * k; side = er * k;
  } else {
    const dot = (x, y, z, s = 1) => put(new THREE.CapsuleGeometry(.11 * s, .17 * s, 6, 16), ink, x, y, z, g).scale.set(1, 1, .5); g.position.y = low + .95;
    if (h === 6) { put(SP(1), skin, 0, 0, 0, g); for (const q of [-1, 1]) dot(q * .32, .2, .92); put(TO(.44, .055, Math.PI * .8), ink, 0, -.06, .86, g, .12, 0, Math.PI * 1.1); top = low + 1.78; wide = .56; eye = low + 1.15; front = .97; side = 1; }
    if (h === 7) { put(RB(1.9, 1.55, 1.4, .34), skin, 0, 0, 0, g); put(RB(1.5, 1.02, .14, .2), black, 0, .02, .66, g); const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color('#5ff5e6').multiplyScalar(1.7) }); for (const q of [-1, 1]) { put(RB(.24, .3, .06, .08), lamp, q * .34, .12, .74, g); put(CY(.2, .2, .18, 28), mt('#8b90a0', .3, { metalness: .7 }), q * 1, 0, 0, g, 0, 0, Math.PI / 2); } put(RB(.5, .07, .06, .03), lamp, 0, -.26, .74, g); if (extra !== 1 && extra !== 2) { put(CY(.035, .035, .4, 10), mt('#8b90a0', .3, { metalness: .7 }), 0, .94, 0, g); put(SP(.12), lamp, 0, 1.2, 0, g); } top = low + 1.7; wide = .72; eye = low + 1.07; front = .76; side = 1.02; }
    if (h === 8) { put(SP(1), skin, 0, 0, 0, g).scale.set(1.12, .92, .96); for (const q of [-1, 1]) { put(new THREE.ConeGeometry(.4, .72, 28), skin, q * .62, .84, 0, g, 0, 0, q * -.42); put(new THREE.ConeGeometry(.24, .46, 24), mt('#ff9db4', .6), q * .6, .82, .19, g, .1, 0, q * -.42); dot(q * .38, .14, .88, 1.05); for (const w of [-1, 0, 1]) put(CY(.014, .014, .62, 6), ink, q * .92, -.2 + w * .1, .72, g, 0, q * .5, Math.PI / 2 + w * q * .16); put(TO(.13, .028, Math.PI), ink, q * .13, -.24, .92, g, .2, 0, Math.PI); } put(SP(.085), mt('#ff7f9c', .3), 0, -.13, .95, g).scale.set(1.3, .8, .7); top = low + 1.72; wide = .5; eye = low + 1.09; front = .95; side = 1.1; }
  }
  if (extra === 1) { const n = 5, r = Math.max(.34, wide * 1.04), c = new THREE.Group(); c.position.set(0, top + .02, 0); c.rotation.z = -.09; head.add(c); const l = [new THREE.CylinderGeometry(r * 1.06, r, .24, 40, 1, true), TO(r, .045).rotateX(Math.PI / 2).translate(0, -.12, 0)]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .3; l.push(new THREE.ConeGeometry(.15 * r / .4, .34, 4).translate(0, .28, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(Math.sin(a) * r * 1.03, 0, Math.cos(a) * r * 1.03))); put(SP(.055, 16, 12), mt(['#e0392f', '#2f78ff', '#1fae7a'][i % 3], .15, { clearcoat: 1 }), Math.sin(a) * r * 1.03, .48, Math.cos(a) * r * 1.03, c); } const m = mat({ color: '#ffc62e', roughness: .22, metalness: .65, side: THREE.DoubleSide }); put(merge(l), m, 0, 0, 0, c); }
  if (extra === 2) { const r = Math.max(.42, wide * 1.16), c = new THREE.Group(); c.position.set(0, top - .13, 0); c.rotation.set(-.08, .35, .04); head.add(c); put(new THREE.SphereGeometry(r, 36, 18, 0, 6.2832, 0, Math.PI / 2), cloth, 0, 0, 0, c).scale.set(1, .86, 1.04); put(CY(r * .82, r * .86, .055, 40), cloth, 0, .03, r * .72, c, .12).scale.set(1, 1, 1.05); put(SP(.06, 14, 10), mt('#f4eee2', .5), 0, r * .86, 0, c); }
  if (extra === 3) { const c = new THREE.Group(), r = side + .1; c.position.set(0, eye, 0); head.add(c); const up = Math.max(.5, top - eye + .16); put(TO(r, .07, Math.PI), black, 0, 0, 0, c).scale.y = up / r; for (const q of [-1, 1]) { put(CY(.3, .3, .2, 32), cloth, q * r, 0, 0, c, 0, 0, Math.PI / 2); put(CY(.24, .24, .26, 32), black, q * (r - .04), 0, 0, c, 0, 0, Math.PI / 2); } }
  if (extra === 4) { const c = new THREE.Group(), w = h === 1 ? .2 : Math.max(.27, side * .42); c.position.set(0, eye, front + .06); head.add(c); for (const q of [-1, 1]) { put(RB(w * 1.7, w * 1.2, .09, .12), black, q * w * .98, 0, 0, c, 0, q * .1, 0); put(RB(.05, .06, front + .1, .02), black, q * w * 1.84, w * .3, -front * .5, c, 0, q * -.08, 0); } put(RB(w * .5, .07, .08, .03), black, 0, w * .3, .01, c); }
  if (extra === 5) { const wool = mt(look.vest === '#e0392f' ? '#2f78ff' : '#e0392f', .85, { clearcoat: 0, sheen: 1 }); put(TO(.5, .17), wool, 0, -1.2, .02, body, Math.PI / 2 + .1).scale.set(1.16, .98, 1); put(TO(.47, .13), wool, 0, -1.05, .02, body, Math.PI / 2 - .06).scale.set(1.1, .95, 1); for (const q of [0, 1]) put(RB(.27, .95 - q * .2, .08, .035), wool, .3 + q * .14, -1.75 + q * .08, .54 - q * .05, body, -.06, 0, .1 + q * .16); }
  { const all = top + [0, .52, .3, .2, 0, 0][extra] + (h === 7 && extra !== 1 && extra !== 2 ? .3 : 0) + (h === 8 ? .5 : 0), k = Math.min(1, 2.02 / (all - low)); head.scale.setScalar(k); head.position.y = low * (1 - k); } // nobody is taller than a mascot
  // his own chair
  const s = new THREE.Group(), S = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => put(g, m, x, y, z, s, rx, ry, rz); s.scale.setScalar(SIZE); s.position.set(0, FLOOR, HOME.z); all.add(s); const pad = mt('#1d1b24', .6);
  S(RB(1.75, .3, 1.35, .14), pad, 0, 1.02, -.1); S(RB(1.5, 3.1, .36, .2), pad, 0, 2.55, -.86, -.1); for (const q of [-1, 1]) { S(RB(.26, 2.9, .44, .12), cloth, q * .78, 2.5, -.82, -.1); S(RB(.3, .22, 1.3, .1), cloth, q * .86, 1.1, -.1); S(RB(.22, .12, .8, .05), pad, q * 1.02, 1.72, -.2); S(CY(.05, .05, .6, 12), gold, q * 1.02, 1.42, -.3); } S(RB(1, .34, .16, .12), cloth, 0, 3.72, -.76, -.1);
  S(CY(.1, .12, .75, 20), gold, 0, .5, -.2); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; S(RB(.14, .1, .85, .04), pad, Math.sin(a) * .4, .14, -.2 + Math.cos(a) * .4, 0, a, 0); }
}

/** Pictures for the cards: the real body, drawn once per look on a clear background. of(id) gives an address as soon as it is there */
export function createPortraits(world, create) {
  const done = new Map(), S = 208; let rt, scene, cam, queue = Promise.resolve();
  const curve = x => { x *= 1.02; return Math.min(1, Math.max(0, x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14))); }, gamma = x => x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055;
  function draw(id, small) {
    const R = world.R; if (!rt) { rt = new THREE.WebGLRenderTarget(S, S, { type: THREE.FloatType, samples: 4 }); scene = new THREE.Scene(); scene.environmentIntensity = .75; const key = new THREE.DirectionalLight('#fff1dc', 2.6), rim = new THREE.DirectionalLight('#cfe0ff', 1.6); key.position.set(-5, 14, 12); rim.position.set(8, 9, -16); key.target.position.set(0, 3, -7); scene.add(key, key.target, rim); cam = new THREE.PerspectiveCamera(9.6, 1, 1, 200); cam.position.set(0, 3.6, 38); cam.lookAt(0, 2.72, -7); }
    const m = create({ ...world, scene, add: (g, mt, p, a, b, par = scene) => world.add(g, mt, p, false, false, par) }, id); for (const o of m.all.children) if (o !== m.root) o.visible = false; if (small) m.busts(); for (let i = 0; i < 40; i++) m.update(.6 + i * .05, .05, V(0, 2.5, 30));
    scene.environment = world.scene.environment; const was = R.getRenderTarget(), auto = R.shadowMap.needsUpdate, col = R.getClearColor(new THREE.Color()), a = R.getClearAlpha(); R.setClearColor(0, 0); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); const px = new Float32Array(S * S * 4); R.readRenderTargetPixels(rt, 0, 0, S, S, px); R.setRenderTarget(was); R.setClearColor(col, a); R.shadowMap.needsUpdate = auto; m.remove();
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), im = c.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, o = (y * S + x) * 4, al = Math.min(1, px[i + 3]); if (al <= 0) continue; for (let k = 0; k < 3; k++) im.data[o + k] = 255 * gamma(curve(px[i + k] / al)); im.data[o + 3] = al * 255; } c.putImageData(im, 0, 0); return cv.toDataURL();
  }
  return (id, small) => { const key = id + (small ? '-' : ''); if (!done.has(key)) { if (done.size > 60) done.delete(done.keys().next().value); done.set(key, queue = queue.catch(() => {}).then(() => new Promise(r => setTimeout(r, 16))).then(() => draw(id, small))); } return done.get(key); };
}
