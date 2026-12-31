// The nine AIs: colours, heads, outfits and seats. Shapes and colours come from the videos (kursi.js, kepala.js); the order is the one in the menu.
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, clamp, lerp, mat, merge, rnd, tex, calm } from './world.js';
import { CREW, MODELS } from './story.js';
import { FIRST, dressPerson, isYou, lookOf } from './avatar.js';
import openai from '../assets/openai.svg?raw';
import claude from '../assets/claude.svg?raw';
import gemini from '../assets/gemini.svg?raw';
import muse from '../assets/muse.svg?raw';
import kimi from '../assets/kimi.svg?raw';
import deepseek from '../assets/deepseek.svg?raw';
import grok from '../assets/grok.svg?raw';
import zai from '../assets/zai.svg?raw';
import qwen from '../assets/qwen.svg?raw';

// wall = the colour behind this AI in the videos. sets = table, dark squares, light squares; one is drawn at random for every new game
export const LOOK = {
  gemini: { name: 'Gemini', logo: gemini, head: '#ffffff', size: 2.0, shirt: '#dfe6f7', vest: '#3b63d8', pants: '#2b3f9e', shoe: '#f3efe6', socks: ['#d8407a', '#d8407a'], rim: '#b79cff', wall: '#2f2a9a', sets: [['#8a5a3c', '#4a5cd0', '#ecdcc0'], ['#3f4396', '#9b5bb8', '#efe3ea'], ['#c08f55', '#2f8f7a', '#f0e2bd']],
    say: { wait: ['Kita berdua nungguin.', 'Kembaran gw udah nemu.'], take: ['Buat kita berdua.', 'Dibagi dua ya.'] } },
  claude: { name: 'Claude', logo: claude, head: '#e06f45', size: 2.0, shirt: '#efe5d5', vest: '#c65c36', pants: '#3a2a22', shoe: '#7a3f1e', socks: ['#f3efe6', '#f3efe6'], rim: '#ffb48a', wall: '#5b2611', sets: [['#8a4a26', '#8b5e43', '#f0dfc0'], ['#4f2c1c', '#6f8052', '#ecdcb4'], ['#b98350', '#3f6f74', '#f1e2c4']],
    say: { wait: ['Pelan-pelan aja, gw temenin.', 'Boleh dipikir dua kali.'], take: ['Maaf ya, harus gw ambil.', 'Terima kasih, sungguh.'] } },
  chatgpt: { name: 'ChatGPT', logo: openai, head: '#f3f3f0', size: 1.95, shirt: '#ffffff', vest: '#1a1a1e', pants: '#5b2bd6', shoe: '#ffd23e', socks: ['#22d6b8', '#ff7a1c'], rim: '#8fe8d0', wall: '#94145f', sets: [['#a8442b', '#1f6f6c', '#ecd6a6'], ['#4a2a63', '#0f9c86', '#e9def0'], ['#c9924e', '#a8438f', '#f4e3cf']],
    say: { wait: ['Pertanyaan bagus. Jadi jalan ke mana?', 'Mau gw bikinin daftarnya?'], take: ['Tentu! Gw ambil ya.', 'Ada lagi yang bisa gw makan?'] } },
  muse: { name: 'Muse', logo: muse, head: '#0a62ff', size: 2.55, shirt: '#fff6ec', vest: '#ff7fb0', pants: '#fff1e2', shoe: '#ffc62e', socks: ['#f3c9b0', '#f3c9b0'], rim: '#ff9ad5', wall: '#0c5a46', sets: [['#cdbfa8', '#c77fa4', '#f7efe2'], ['#6f4a33', '#1d7a5e', '#f0e6c8'], ['#b98f52', '#2a66c9', '#f5ead0']],
    say: { wait: ['Ayo dong, kakak.', 'Aku tungguin kok.'], take: ['Makasih, manis banget!', 'Buat aku ya, janji cuma satu.'] } },
  kimi: { name: 'Kimi', logo: kimi, head: '#f6f7fb', size: 1.9, shirt: '#e6ebf5', vest: '#20232c', pants: '#20232c', shoe: '#2f7bff', socks: ['#e8283a', '#e8283a'], rim: '#8fb8ff', wall: '#0e3f7a', sets: [['#2c4270', '#3f74c9', '#e6ebf5'], ['#7a4630', '#3d7f8f', '#efe0c4'], ['#565c6b', '#6f86b8', '#f1ead2']],
    say: { wait: ['Bulannya udah pindah.', 'Gw baca satu novel dulu.'], take: ['Hap, dapet.', 'Ringan banget.'] } },
  deepseek: { name: 'DeepSeek', logo: deepseek, head: '#4d6bfe', size: 2.15, shirt: '#141b3d', vest: '#2a3da6', pants: '#101735', shoe: '#2f49c9', socks: ['#c9d3f5', '#c9d3f5'], rim: '#7f98ff', wall: '#0b1c50', sets: [['#5d4030', '#4560d0', '#e3dcc8'], ['#28345f', '#5f7fe0', '#dfe6f7'], ['#9a7444', '#1f6f83', '#ece0c2']],
    say: { wait: ['Hmm, tunggu. Eh, lanjut.', 'Gw udah mikir 40 langkah.'], take: ['Sesuai hitungan.', 'Hmm. Iya, bener diambil.'] } },
  grok: { name: 'Grok', logo: grok, head: '#15161a', side: '#e8edf8', size: 2.45, shirt: '#f4f4f6', vest: '#c9ced8', pants: '#e4e7ee', shoe: '#9aa3b5', socks: ['#e2452e', '#e2452e'], rim: '#dfe8ff', wall: '#4d5566', sets: [['#343942', '#7b8798', '#e8ebf0'], ['#7c2f22', '#8d97a6', '#ece4d8'], ['#8d939e', '#a06a4a', '#f0ebe2']],
    say: { wait: ['Gw udah nyampe Mars.', 'Lemot amat, bro.'], take: ['Meluncur ke orbit.', 'Dadah, bro.'] } },
  glm: { name: 'GLM', logo: zai, head: '#1d2029', side: '#dfe8ff', size: 2.15, shirt: '#bcd6ff', vest: '#7fa8f0', pants: '#8fb4f4', shoe: '#3558d8', socks: ['#fff8ea', '#fff8ea'], rim: '#bcd6ff', wall: '#3f6fa8', sets: [['#8fa3c4', '#4a67c9', '#f1f0e6'], ['#6a4a34', '#5f9c8c', '#f3ecd6'], ['#3a4a78', '#6f94dc', '#eef2fa']],
    say: { wait: ['Hoaam.', 'Bangunin gw kalau udah jalan.'], take: ['Eh, kemakan. Lagi ngigau.', 'Buat temen tidur.'] } },
  qwen: { name: 'Qwen', logo: qwen, head: '#1a35ff', size: 2.15, shirt: '#f3e2c4', vest: '#8a5630', pants: '#5a3a20', shoe: '#ffcf33', socks: ['#3fae4a', '#3fae4a'], rim: '#ffd08a', wall: '#7a4a12', sets: [['#a8713c', '#4a8a3c', '#f3e6c2'], ['#5a3520', '#2f8f8a', '#f5e6c8'], ['#c79458', '#3a5fd0', '#f3e7cb']],
    say: { wait: ['Santai, sambil ngupas jeruk.', 'Jeruknya keburu mateng.'], take: ['Tukar jeruk satu, mau?', 'Asem-asem seger.'] } },
};
LOOK.gemini2 = { ...LOOK.gemini, shirt: '#ffe0ea', vest: '#d8407a', pants: '#c23a6a', socks: ['#3b63d8', '#3b63d8'] }; // the twin
// the crew of each boss: the same logo, a smaller head, their own clothes
for (const [id, names] of Object.entries(CREW)) names.forEach((name, i) => { const b = LOOK[id]; LOOK[`${id}:${i}`] = { ...b, name, small: [.6, .7, .8][i], ...[{ shirt: '#cfd3dc', vest: '#4a4f5c', pants: '#343843' }, { shirt: '#2a2c35', vest: b.rim, pants: '#2a2c35' }, { shirt: '#f4f4f6', vest: '#121318', pants: '#121318' }][i] }; });
// free play: the small model is a kid in a hoodie colour of its house, the middle one wears the clothes of the house
for (const [id, [small, middle]] of Object.entries(MODELS)) { const b = LOOK[id]; LOOK[`${id}:5`] = { ...b, name: small, small: .72, shirt: b.vest === '#1a1a1e' || b.vest === '#20232c' ? b.rim : b.vest, vest: b.shirt, pants: '#343843' }; LOOK[`${id}:6`] = { ...b, name: middle }; }
// the frontier models: full size, a dark suit with their own light on it. halo = the ring behind the head, orbit = what flies around it
for (const [id, [halo, light, orbit, suit]] of Object.entries({ chatgpt: ['star', '#5ff5c6', 'star', '#0c0d12'], claude: ['sun', '#ffb14e', 'page', '#2a0f14'], gemini: ['neon', '#ff3fd0', 'tube', '#0d0b2a'], muse: ['laurel', '#ffd76a', 'heart', '#3a0f33'], grok: ['neon', '#ff4b3a', 'planet', '#0a0a0c'], kimi: ['moon', '#9fd0ff', 'star', '#0b1330'], deepseek: ['wave', '#4fc3ff', 'drop', '#060b26'], glm: ['sun', '#8fd0ff', 'cube', '#10204f'], qwen: ['star', '#ff9a2e', 'fruit', '#1d0f4a'] })) LOOK[`${id}:4`] = { ...LOOK[id], name: MODELS[id][2], shirt: suit, vest: suit, pants: suit, shoe: light, socks: [light, light], rim: light, max: { halo, light, orbit, suit } };
LOOK['gemini2:4'] = { ...LOOK['gemini:4'], max: { halo: 'neon', light: '#3fe0ff', orbit: 'tube', suit: '#2b0a2a' }, shoe: '#3fe0ff', socks: ['#3fe0ff', '#3fe0ff'] };
for (const n of [5, 6]) LOOK[`gemini2:${n}`] = { ...LOOK[`gemini:${n}`], shirt: n === 5 ? '#d8407a' : '#ffe0ea', vest: n === 5 ? '#ffe0ea' : '#d8407a' };
export const CAST = ['gemini', 'claude', 'chatgpt', 'muse', 'kimi', 'deepseek', 'grok', 'glm', 'qwen'];
/** The avatar of a person (avatar.js): its look is made the first time somebody wears it */
export const person = id => { const k = isYou(id) ? id : FIRST; LOOK[k] ||= lookOf(k); return k; };
/** A real AI that joins a room gets the body that belongs to it. */
export const bodyFor = name => [[/gemini|google/i, 'gemini'], [/gpt|openai|codex/i, 'chatgpt'], [/muse|meta|llama/i, 'muse'], [/kimi|moonshot/i, 'kimi'], [/deep\s*seek/i, 'deepseek'], [/grok|xai/i, 'grok'], [/glm|z\.?ai|zhipu/i, 'glm'], [/qwen|alibaba/i, 'qwen']].find(([r]) => r.test(name))?.[1] || 'claude';

const RB = (w, h, d, r = .08) => new RoundedBoxGeometry(w, h, d, r <= .035 ? 1 : r <= .1 ? 2 : 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), SP = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b), CY = (a, b, h, n = 32) => new THREE.CylinderGeometry(a, b, h, n), TO = (r, t, a = 14, b = 44) => new THREE.TorusGeometry(r, t, a, b);
const mt = (c, r = .55, o = {}) => mat({ color: c, roughness: r, clearcoat: .25, clearcoatRoughness: .4, ...o });
const glow = (c, k = 1.5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** colour by place on the model, like in the videos. at = the same for the light way, which paints corners: (x, y, z, own colour) => [r, g, b] */
const paint = (m, code, at) => { m.userData.paint = at;
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <color_fragment>', code); };
  m.customProgramCacheKey = () => code; return m;
};

/** Builds everything that makes one AI look like itself. T: { add, all, body, head, SIZE, HOME, FLOOR, anim } */
export function dress(id, T) {
  const look = T.look || LOOK[id], { body, head, anim } = T;
  const put = (g, m, x, y, z, par, rx = 0, ry = 0, rz = 0) => { const o = T.add(g, m, par, x, y, z); o.rotation.set(rx, ry, rz); return o; };
  const gold = mt('#ffc62e', .22, { metalness: .65 }), silver = mt('#dfe4ee', .18, { metalness: .9 }), white = mt('#f6f2ea', .5);
  if (look.person) { dressPerson(look, { put, body, head, all: T.all, geo: T.geo, SIZE: T.SIZE, HOME: T.HOME, FLOOR: T.FLOOR, mt, gold }); return; }

  // ---------- head: the logo, extruded
  const skin = mat({ color: look.head, roughness: .28, clearcoat: .8, clearcoatRoughness: .14, side: THREE.DoubleSide }); let g, face;
  const paths = new SVGLoader().parse(look.logo).paths;
  if (id === 'muse') { // a bent tube
    const pts = paths[0].subPaths[0].getSpacedPoints(160).map(p => V(p.x, -p.y, 0)), R = 39; g = merge([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, R, 22), SP(R).translate(pts[0].x, pts[0].y, 0), SP(R).translate(pts.at(-1).x, pts.at(-1).y, 0)]); skin.emissive.set('#0a3cff'); skin.emissiveIntensity = .28;
  } else { g = new THREE.ExtrudeGeometry(paths.flatMap(p => p.toShapes()), { depth: 3.6, bevelEnabled: true, bevelThickness: .55, bevelSize: .32, bevelOffset: -.2, bevelSegments: 5, curveSegments: 18 }); g.scale(1, -1, -1); }
  g.computeBoundingBox(); let b = g.boundingBox; const c = b.getCenter(V(0, 0, 0)), k = look.size / Math.max(b.max.x - b.min.x, b.max.y - b.min.y);
  g.translate(-c.x, -c.y, -c.z); g.scale(k, k, k); g.computeBoundingBox(); b = g.boundingBox;
  if (id.startsWith('gemini')) paint(skin, 'vec3 gc=vec3(.03,.24,1.);gc=mix(gc,vec3(.95,.06,.05),smoothstep(.15,.8,vO.y));gc=mix(gc,vec3(1.,.55,.02),smoothstep(.1,.8,-vO.x));gc=mix(gc,vec3(.03,.55,.16),smoothstep(.15,.85,-vO.y));diffuseColor.rgb=gc;', (x, y) => [[.95, .06, .05, step(.15, .8, y)], [1, .55, .02, step(.1, .8, -x)], [.03, .55, .16, step(.15, .85, -y)]].reduce((c, [r, g, b, k]) => [lerp(c[0], r, k), lerp(c[1], g, k), lerp(c[2], b, k)], [.03, .24, 1]));
  if (id === 'kimi') paint(skin, 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0,.16,1.),step(.505,vO.x)*step(.54,vO.y));', (x, y, z, c) => x > .505 && y > .54 ? [0, .16, 1] : [c.r, c.g, c.b]);
  face = put(g, look.side ? [skin, mat({ color: look.side, metalness: .55, roughness: .25, clearcoat: .7 })] : skin, 0, -1.10 - b.min.y, 0, head);
  const top = face.position.y + b.max.y, front = b.max.z;

  // ---------- seat: origin on the floor under him, the cushion ends at 1.17
  const s = new THREE.Group(); s.scale.setScalar(T.SIZE); s.position.set(0, T.FLOOR, T.HOME.z); T.all.add(s);
  const S = (g, m, x, y, z, rx, ry, rz, par = s) => put(g, m, x, y, z, par, rx, ry, rz);

  if (id === 'chatgpt') {
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, r = i % 2 ? .25 : .5; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } star.closePath();
    const sg = new THREE.ExtrudeGeometry(star, { depth: .07, bevelEnabled: true, bevelThickness: .03, bevelSize: .04, bevelSegments: 4 }), yellow = mat({ color: '#ffb81f', roughness: .2, clearcoat: 1 }), dark = mat({ color: '#140a24', roughness: .05, clearcoat: 1 }), specs = new THREE.Group(); specs.position.set(0, face.position.y + .08, front + .05); head.add(specs);
    for (const q of [-1, 1]) { put(sg, yellow, q * .5, 0, 0, specs, 0, 0, q * .12); put(sg, dark, q * .5, 0, .05, specs, 0, 0, q * .12).scale.set(.72, .72, 1); }
    put(new THREE.CapsuleGeometry(.035, .18, 4, 10), yellow, 0, .06, .04, specs, 0, 0, Math.PI / 2);
    const tufts = [[], []], rough = [[], []]; // rough = the same balls with fewer corners, for the light way to draw
    for (let i = 0; i < 150; i++) {
      const u = i / 150, a = -2.5 + u * 5, m = new THREE.Matrix4(); let p = V(Math.sin(a) * .62, -1.22 + .16 * Math.cos(a), Math.cos(a) * .5 - .02);
      if (u < .2) p = V(-.40 - .06 * Math.sin(u * 30), -1.3 - (.2 - u) * 5.2, .46); if (u > .8) p = V(.40 + .06 * Math.sin(u * 30), -1.3 - (u - .8) * 5.2, .46);
      p.add(V((rnd() - .5) * .12, (rnd() - .5) * .12, (rnd() - .5) * .12)); m.compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, 0)), V(1, 1, 1)); const size = .15 + rnd() * .07; tufts[i % 2].push(new THREE.IcosahedronGeometry(size, 2).applyMatrix4(m)); rough[i % 2].push(new THREE.IcosahedronGeometry(size * 1.05, 1).applyMatrix4(m));
    }
    ['#22d6b8', '#17b89d'].forEach((col, i) => T.add(Object.assign(merge(tufts[i]), { userData: { lite: merge(rough[i]) } }), mat({ color: col, roughness: .95, sheen: 1, sheenRoughness: .5, sheenColor: new THREE.Color('#aaffee') }), body));
    S(new THREE.SphereGeometry(1.57, 56, 36, 0, Math.PI * 2, Math.PI * .46, Math.PI * .54), mt('#ff2f8e', .3, { clearcoat: .9, side: THREE.DoubleSide }), 0, 2.47, -.36, 1.15).castShadow = false;
    S(CY(.72, .66, .34, 40), mt('#ffd23e', .7), 0, 1.0, -.02); S(CY(.09, .12, .86, 20), silver, 0, .5, -.2); S(CY(.85, .95, .1, 48), silver, 0, .05, -.2);
    const disco = S(new THREE.IcosahedronGeometry(.42, 3), new THREE.MeshStandardMaterial({ color: '#e6ecff', metalness: 1, roughness: .12, flatShading: true }), 2.2, 5.0, -1.3); disco.castShadow = false; S(CY(.012, .012, 4, 8), silver, 2.2, 7.4, -1.3); anim.push(t => { disco.rotation.y = t * (calm ? .1 : .7); });
  }
  if (id === 'claude') {
    const hide = mt('#6b2f1a', .34, { clearcoat: .7, clearcoatRoughness: .3 }), wood = mt('#2a140c', .5), brass = mt('#c98a3a', .25, { metalness: .85 });
    S(RB(2.1, .5, 1.45, .2), hide, 0, .62, -.14); S(RB(1.8, .32, 1.4, .15), hide, 0, 1.01, -.06); S(RB(2.15, 2.5, .5, .24), hide, 0, 2.1, -.84, -.12);
    for (const q of [-1, 1]) { S(RB(.44, 1.25, 1.3, .21), hide, q * 1.16, 1.12, -.26); S(new THREE.CapsuleGeometry(.25, .8, 8, 24), hide, q * 1.18, 1.76, -.26, Math.PI / 2); S(RB(.5, 1.3, .62, .22), hide, q * 1.02, 2.7, -.62, -.12); for (const z of [-.7, .3]) S(CY(.07, .05, .46, 14), wood, q * .9, .22, z); }
    for (let i = 0; i < 12; i++) S(SP(.045, 10, 8), brass, -.66 + (i % 4) * .44, 1.95 + (i / 4 | 0) * .45, -.55 - (i / 4 | 0) * .055);
    S(CY(.05, .05, 3.9, 14), brass, 2.15, 1.98, -.95); S(CY(.42, .46, .08), brass, 2.15, .04, -.95); S(CY(.36, .66, .72, 40).toNonIndexed(), Object.assign(glow('#ffc27a'), { side: THREE.DoubleSide }), 2.15, 3.95, -.95).castShadow = false;
    // the bookshelf behind him, and the small table with his cup and three books
    const shelf = new THREE.Group(), H = 5.1, books = [[], [], [], [], [], []], frame = []; shelf.position.set(0, 0, -3.1); s.add(shelf);
    for (let i = 0; i < 5; i++) frame.push(RB(6.4, .12, .8, .03).translate(0, .1 + i * 1.25, 0)); for (const x of [-3.2, 0, 3.2]) frame.push(RB(.12, H, .8, .03).translate(x, H / 2 + .05, 0)); frame.push(new THREE.BoxGeometry(6.4, H, .05).translate(0, H / 2 + .05, -.4)); S(merge(frame), wood, 0, 0, 0, 0, 0, 0, shelf);
    for (let i = 0; i < 4; i++) for (let x = -3.05; x < 2.95;) { const w = .12 + rnd() * .14, h = .72 + rnd() * .36; if (Math.abs(x + w / 2) > .2 && rnd() > .05) books[rnd() * 6 | 0].push(RB(w, h, .6, .02).rotateZ(rnd() < .1 ? .12 : 0).translate(x + w / 2, .16 + i * 1.25 + h / 2, 0)); x += w + .012; }
    ['#b8482c', '#d9a441', '#2f6f6a', '#e8d9b8', '#7a2f3a', '#3f5a8a'].forEach((c, i) => S(merge(books[i]), mt(c, .6), 0, 0, 0, 0, 0, 0, shelf));
    const side = new THREE.Group(), cream = mt('#f3e6cf', .25, { clearcoat: .8 }); side.position.set(-2.25, 0, -.75); s.add(side); S(CY(.62, .62, .07), wood, 0, 1.25, 0, 0, 0, 0, side); S(CY(.06, .06, 1.2, 14), wood, 0, .62, 0, 0, 0, 0, side); S(CY(.4, .45, .06), wood, 0, .03, 0, 0, 0, 0, side);
    S(CY(.17, .12, .24, 24), cream, .13, 1.41, .1, 0, 0, 0, side); S(TO(.08, .024, 10, 20), cream, .33, 1.41, .1, 0, 0, 0, side); ['#b8482c', '#2f6f6a', '#d9a441'].forEach((c, i) => S(RB(.62 - .06 * i, .1, .44, .02), mt(c, .7), -.2, 1.34 + .1 * i, -.08, 0, .2 * i, 0, side));
  }
  if (id.startsWith('gemini')) {
    const twin = id !== 'gemini', velvet = mt(twin ? '#d0407c' : '#4a3fd0', .8, { sheen: 1, sheenRoughness: .4, sheenColor: new THREE.Color(twin ? '#ffb0d0' : '#a9b0ff') });
    S(CY(.80, .88, 1.05, 48), velvet, 0, .53, -.12); S(TO(.79, .12, 16, 56), velvet, 0, 1.05, -.12, Math.PI / 2); S(CY(.8, .8, .1, 48), velvet, 0, 1.11, -.12); S(TO(.86, .05, 12, 56), gold, 0, .12, -.12, Math.PI / 2);
    if (!twin) { const gems = [...Array(7)].map((_, i) => { const o = S(new THREE.OctahedronGeometry(.1 + .05 * (i % 3)), glow(['#ffd76a', '#9ab8ff', '#ff9ad5'][i % 3], 1.5), 0, 0, 0); o.castShadow = false; return o; }); anim.push(t => gems.forEach((o, i) => { const a = t * (calm ? .15 : .7) + i * .9; o.position.set(1 + Math.cos(a) * 2.9, 5.5 + .4 * Math.sin(a * 1.3 + i), Math.sin(a) * 1.2 - 1.1); o.rotation.set(t * 2, t * 1.5, 0); })); }
  }
  if (id === 'muse') {
    for (let i = 0; i < 26; i++) { const a = -2.75 + i / 25 * 5.5, o = put(SP(.13, 14, 10), gold, Math.sin(a) * .60, -1.20 + .17 * Math.cos(a) + (i % 2 ? .05 : -.05), Math.cos(a) * .52 + .02, body, .5 * Math.cos(a), a, (i % 2 ? 1 : -1) * .75); o.scale.set(.55, 1.25, .32); } // laurel
    const mr = mt('#f4efe6', .36, { clearcoat: .7 });
    const column = (h, r, x, z) => { const q = new THREE.Group(); q.position.set(x, 0, z); s.add(q); S(RB(r * 2.7, .18, r * 2.7, .04), mr, 0, .09, 0, 0, 0, 0, q); S(CY(r * 1.18, r * 1.25, .16), mr, 0, .26, 0, 0, 0, 0, q); S(CY(r * .86, r * .92, h), mr, 0, .3 + h / 2, 0, 0, 0, 0, q); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; S(CY(r * .13, r * .14, h, 8), mr, Math.sin(a) * r * .86, .3 + h / 2, Math.cos(a) * r * .86, 0, 0, 0, q); } return q; };
    { const q = column(.48, .56, 0, -.12); S(RB(1.6, .16, 1.36, .05), mr, 0, .86, 0, 0, 0, 0, q); for (const x of [-1, 1]) for (const z of [-.5, .5]) { S(TO(.15, .06, 12, 28), mr, x * .74, .78, z, 0, 0, 0, q); S(SP(.07, 12, 8), gold, x * .74, .78, z + .05 * Math.sign(z), 0, 0, 0, q); } S(RB(1.4, .24, 1.2, .12), mt('#ff7fb0', .8, { sheen: 1, sheenColor: new THREE.Color('#ffd0e4') }), 0, 1.05, 0, 0, 0, 0, q); }
    for (const [x, h] of [[-2.35, 3.3], [2.35, 2.1]]) { const q = column(h, .46, x, -1.5); S(new THREE.IcosahedronGeometry(.42, 0), mr, 0, .3 + h, 0, .4, .7, .2, q).scale.y = .45; }
    S(new THREE.IcosahedronGeometry(.36, 0), mr, 2.0, .2, -.3, .5, .3, .9); S(new THREE.IcosahedronGeometry(.2, 0), mr, 1.45, .12, -.6, .2, 1.3, .4);
    const ly = new THREE.Group(); ly.position.set(-1.95, .95, -.5); ly.rotation.set(0, .45, .10); s.add(ly); S(RB(.72, .42, .26, .12), gold, 0, -.62, 0, 0, 0, 0, ly);
    for (const q of [-1, 1]) S(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(q * .26, -.5, 0), V(q * .58, 0, 0), V(q * .36, .55, 0), V(q * .52, .98, 0)]), 30, .062, 12), gold, 0, 0, 0, 0, 0, 0, ly); S(CY(.05, .05, 1.0, 12), gold, 0, .74, 0, 0, 0, Math.PI / 2, ly); for (let i = 0; i < 5; i++) S(CY(.012, .012, 1.3, 6), mr, -.2 + i * .1, .10, .02, 0, 0, 0, ly);
  }
  if (id === 'kimi') {
    const wool = c => mt(c, .85, { clearcoat: 0, sheen: 1, sheenColor: new THREE.Color('#ff9a9a') }), m = wool('#e8283a'), m2 = wool('#c41a2c'), q = new THREE.Group(); body.add(q);
    put(TO(.5, .17, 16, 48), m, 0, -1.2, .02, q, Math.PI / 2 + .1).scale.set(1.16, .98, 1); put(TO(.47, .13, 14, 48), m2, 0, -1.05, .02, q, Math.PI / 2 - .06).scale.set(1.1, .95, 1); put(SP(.17), m2, .34, -1.28, .47, q);
    const tails = [0, 1].map(i => { let p = new THREE.Group(); p.position.set(.34 + .1 * i, -1.3, .5 - .04 * i); q.add(p); const seg = []; for (let n = 0; n < 4; n++) { put(RB(.27, .27, .075, .035), n === 3 ? m2 : m, 0, -.12, 0, p); const z = new THREE.Group(); z.position.y = -.24; p.add(z); seg.push(p); p = z; } return seg; });
    const sh = new THREE.Shape(); sh.absarc(0, 2.9, 2.35, .21, Math.PI - .21, true); sh.absarc(0, 3.5, 2.3, Math.PI + .048, Math.PI * 2 - .048, false);
    const moon = new THREE.Group(); s.add(moon); const mg = new THREE.ExtrudeGeometry(sh, { depth: .95, bevelEnabled: true, bevelThickness: .14, bevelSize: .12, bevelOffset: -.06, bevelSegments: 6, curveSegments: 60 }); mg.translate(0, 0, -.72); S(mg, mt('#ffe08a', .42, { emissive: '#ffb52e', emissiveIntensity: .28 }), 0, 0, 0, 0, 0, 0, moon);
    for (const [x, y, r] of [[-1.55, 1.45, .2], [1.7, 1.75, .15], [.95, .86, .13], [-.7, .82, .1]]) S(SP(r), mt('#e0b04c', .7), x, y, .36, 0, 0, 0, moon).scale.z = .35;
    for (const x of [-2.2, 2.2]) S(CY(.022, .022, 9, 8), silver, x, 7.8, -.2, 0, 0, 0, moon);
    const stars = [...Array(9)].map((_, i) => { const sp = new THREE.Shape(); for (let n = 0; n < 8; n++) { const a = n / 8 * 6.283, r = n % 2 ? .035 : .12; sp[n ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } sp.closePath(); const o = S(new THREE.ExtrudeGeometry(sp, { depth: .02, bevelEnabled: false }), glow(i % 3 ? '#ffe9b0' : '#8fc0ff', 1.7), (rnd() - .5) * 7, 2.6 + rnd() * 3.6, -1.6 - rnd() * 1.4); o.castShadow = false; return [o, 1.2 + rnd() * 1.6, o.position.y]; });
    anim.push(t => { const A = calm ? .2 : 1; tails.forEach((seg, i) => seg.forEach((p, n) => { p.rotation.z = (n ? .10 : .35 + .45 * i) + .12 * A * Math.sin(t * 3.4 - n * .9 + i * 2); p.rotation.x = -.12 + .1 * A * Math.sin(t * 2.7 - n + i); })); stars.forEach(([o, h, y], i) => { o.position.y = y + .12 * Math.sin(t * h + i); o.rotation.z = .4 * Math.sin(t * h); o.scale.setScalar((1.1 + .35 * A * Math.sin(t * 3 + i * 2)) * (i % 2 ? 1 : 1.5)); }); });
  }
  if (id === 'deepseek') {
    const kr = mt('#b98a52', .6), books = ['#3b57d8', '#22356f', '#d9a441', '#c9d3f5', '#7a2f3a'].map(q => mt(q, .75)); S(CY(.62, .62, .16, 40), kr, 0, 1.09, -.12); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + Math.PI; S(CY(.07, .06, 1.08, 12), kr, Math.sin(a) * .42, .53, -.12 + Math.cos(a) * .42, Math.cos(a) * -.14, 0, Math.sin(a) * .14); }
    for (const [x, z, n] of [[-1.95, -.75, 15], [1.9, -.95, 19], [2.6, -.4, 7], [-2.7, -.9, 5]]) for (let i = 0; i < n; i++) S(RB(.95 - .1 * rnd(), .17, .66, .02), books[rnd() * 5 | 0], x + (rnd() - .5) * .14, .09 + i * .175, z, 0, (rnd() - .5) * .5);
    const paper = [], a0 = V(0, 0, 0); for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, r = 1.0 + rnd() * 1.5, q = new THREE.IcosahedronGeometry(.13 + rnd() * .09, 1), p = q.attributes.position; for (let n = 0; n < p.count; n++) { const w = 1 + .28 * Math.sin(p.getX(n) * 41 + i) * Math.cos(p.getY(n) * 37 + p.getZ(n) * 29); p.setXYZ(n, p.getX(n) * w, p.getY(n) * w, p.getZ(n) * w); } q.translate(Math.cos(a) * r, .12, Math.sin(a) * r - .2); paper.push(q); } S(merge(paper), mt('#f1ead8', .9, { clearcoat: 0, flatShading: true }), 0, 0, 0);
    const lamp = new THREE.Group(); lamp.position.set(1.7, 9.2, -.5); s.add(lamp); S(CY(.018, .018, 3.5, 8), mt('#111111', .6), 0, -1.75, 0, 0, 0, 0, lamp); S(CY(.11, .13, .24, 16), mt('#b98a3a', .3, { metalness: .9 }), 0, -3.55, 0, 0, 0, 0, lamp); S(SP(.24), glow('#ffd58a', 2.2), 0, -3.85, 0, 0, 0, 0, lamp).castShadow = false; anim.push(t => { lamp.rotation.z = (calm ? .03 : .12) * Math.sin(t * 1.6); });
  }
  if (id === 'grok') {
    put(TO(.60, .12, 18, 60), silver, 0, -1.24, -.02, body, Math.PI / 2); put(TO(.60, .045, 12, 60), mt('#e2452e', .4), 0, -1.10, -.02, body, Math.PI / 2);
    const box = new THREE.Group(); box.position.set(0, -1.86, .56); box.rotation.x = -.06; body.add(box); put(RB(.62, .40, .16, .05), mt('#2a2d35', .4), 0, 0, 0, box); const lights = ['#ff4b3a', '#ffc62e', '#3ee08a'].map((q, i) => { const o = put(SP(.055, 16, 12), glow(q, 1.3), -.18 + i * .18, .07, .09, box); o.castShadow = false; return o; }); put(RB(.44, .07, .05, .02), silver, 0, -.09, .08, box);
    // pilot seat, a ringed planet and a small rocket
    const shell = mt('#e9edf4', .3, { clearcoat: .8 }), pad = mt('#2a2d35', .7), red = mt('#e2452e', .35, { clearcoat: .7 });
    S(RB(1.7, .3, 1.3, .13), shell, 0, .92, -.12); S(RB(1.4, .16, 1.15, .08), pad, 0, 1.1, -.1); S(RB(1.75, 2.9, .34, .16), shell, 0, 2.35, -.92, -.1); S(RB(1.35, 2.4, .14, .07), pad, 0, 2.35, -.74, -.1); for (const q of [-1, 1]) { S(RB(.16, 2.5, .18, .06), red, q * .78, 2.35, -.72, -.1); S(RB(.26, .24, 1.1, .1), shell, q * .98, 1.55, -.3); }
    S(CY(.16, .22, .8, 24), silver, 0, .42, -.2); S(CY(.75, .9, .1, 6), silver, 0, .05, -.2);
    const planet = new THREE.Group(); planet.position.set(2.7, 4.7, -2.0); planet.rotation.z = .4; s.add(planet); S(SP(.62, 40, 28), mt('#d8703a', .6), 0, 0, 0, 0, 0, 0, planet).castShadow = false; const ring = S(TO(.98, .1, 8, 64), mt('#f0c98a', .5), 0, 0, 0, Math.PI / 2, 0, 0, planet); ring.scale.z = .14; ring.castShadow = false;
    const rocket = new THREE.Group(); rocket.position.set(-2.3, 0, -1.1); s.add(rocket); S(new THREE.LatheGeometry([[0, .3], [.3, .32], [.4, .9], [.4, 1.5], [.28, 2.2], [.1, 2.65], [0, 2.75]].map(p => new THREE.Vector2(...p)), 32), shell, 0, 0, 0, 0, 0, 0, rocket); S(new THREE.LatheGeometry([[.285, 2.2], [.1, 2.66], [0, 2.77]].map(p => new THREE.Vector2(p[0] + .008, p[1])), 32), red, 0, 0, 0, 0, 0, 0, rocket); S(SP(.17), mt('#5fc8ff', .1, { clearcoat: 1 }), 0, 1.6, .3, 0, 0, 0, rocket).scale.z = .5; for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283; S(RB(.09, .8, .5, .04), red, Math.sin(a) * .5, .45, Math.cos(a) * .5, 0, a, 0, rocket); }
    anim.push(t => { planet.rotation.y = t * .3; lights.forEach((o, i) => o.scale.setScalar(1 + .25 * Math.max(0, Math.sin(t * 3 - i * 1.4)))); });
  }
  if (id === 'glm') {
    // nightcap with a pompom, pyjama buttons
    const cap = new THREE.Group(); cap.position.set(.42, top - .02, 0); cap.rotation.z = -.16; cap.scale.setScalar(.80); head.add(cap); const fluff = mt('#fff8ea', .95, { clearcoat: 0, sheen: 1 });
    put(TO(.62, .15, 18, 60), fluff, 0, .05, 0, cap, Math.PI / 2); const cv = new THREE.CatmullRomCurve3([V(0, .05, 0), V(.05, .50, 0), V(.32, .92, .02), V(.85, .92, .08), V(1.20, .45, .14)]), N = 60, M = 30, fr = cv.computeFrenetFrames(N), ps = [], ix = [], cl = [], c1 = new THREE.Color('#3558d8'), c2 = new THREE.Color('#ffd23e');
    for (let i = 0; i <= N; i++) { const u = i / N, p = cv.getPointAt(u), R0 = lerp(.62, .07, Math.pow(u, .8)), q = Math.floor(u * 8) % 2 ? c2 : c1; for (let j = 0; j <= M; j++) { const a = j / M * 6.2832, n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); ps.push(p.x + n.x * R0, p.y + n.y * R0, p.z + n.z * R0); cl.push(q.r, q.g, q.b); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, d = a + M + 1; ix.push(a, d, a + 1, d, d + 1, a + 1); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); cg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); cg.setIndex(ix); cg.computeVertexNormals(); put(cg, mat({ color: '#ffffff', vertexColors: true, roughness: .85, side: THREE.DoubleSide }), 0, 0, 0, cap);
    const pom = []; for (let i = 0; i < 60; i++) { const y = 1 - 2 * (i + .5) / 60, a = i * 2.39996, q = Math.sqrt(1 - y * y); pom.push(new THREE.IcosahedronGeometry(.09, 1).translate(1.24 + Math.cos(a) * q * .16, .30 + y * .16, .14 + Math.sin(a) * q * .16)); } put(merge(pom), fluff, 0, 0, 0, cap);
    for (const y of [-1.62, -1.90, -2.18]) put(SP(.06, 16, 12), white, 0, y, .60, body);
    // he sits on the edge of his bed, night lamp on the box beside it
    const wood = mt('#8a5a38', .5), sheet = mt('#f4f1ea', .85, { clearcoat: 0, sheen: 1 }), quilt = mat({ color: '#ffffff', map: tex(256, 256, q => { for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#3558d8' : '#ffd23e'; q.fillRect(i * 32, 0, 32, 256); } }), roughness: .9, sheen: 1 });
    S(RB(3.3, .3, 3.6, .08), wood, 0, .45, -1.6); for (const x of [-1.45, 1.45]) for (const z of [-.1, -3.2]) S(CY(.09, .07, .4, 14), wood, x, .18, z); S(RB(3.2, .58, 3.5, .22), sheet, 0, .86, -1.58); S(RB(3.3, .3, 1.7, .14), quilt, 0, 1.06, -1.75); S(RB(3.5, 2.3, .22, .1), wood, 0, 1.5, -3.45); S(RB(1.6, .42, .8, .2), sheet, -.6, 1.35, -2.95, -.2);
    S(RB(.9, 1.2, .8, .06), wood, 2.4, .6, -2.4); S(CY(.05, .05, .5, 12), gold, 2.4, 1.4, -2.4); S(SP(.36, 28, 20), glow('#ffe2a0', 1.5), 2.4, 1.95, -2.4).castShadow = false;
    const zs = [0, 1, 2].map(() => { const o = S(merge([new THREE.BoxGeometry(.34, .07, .07).translate(0, .16, 0), new THREE.BoxGeometry(.34, .07, .07).translate(0, -.16, 0), new THREE.BoxGeometry(.42, .07, .07).rotateZ(.78)]), glow('#ffffff', 1.1), 0, 0, 0); o.castShadow = false; return o; });
    anim.push(t => zs.forEach((o, i) => { const u = (t * .22 + i / 3) % 1; o.position.set(1.5 + u * .9 + .12 * Math.sin(u * 9 + i), 5.0 + u * 1.5, -.8); o.rotation.z = .25 * Math.sin(u * 7); o.scale.setScalar(Math.max(.001, .5 + u * .9) * Math.min(1, u * 8, (1 - u) * 5)); }));
  }
  if (id === 'qwen') {
    const orange = mt('#ff8a1c', .45, { clearcoat: .5 }), leaf = mt('#3fae4a', .5), stem = mt('#5b3a1c', .8);
    const fruit = (par, x, y, z, k) => { const j = new THREE.Group(); j.position.set(x, y, z); j.scale.setScalar(k); j.rotation.set(rnd() * .4 - .2, rnd() * 6, rnd() * .4 - .2); par.add(j); put(SP(.34, 32, 22), orange, 0, 0, 0, j).scale.set(1.08, .90, 1.08); put(CY(.03, .04, .12, 10), stem, 0, .34, 0, j); for (const q of [-1, 1]) put(SP(.17, 18, 12), leaf, q * .17, .37, .02, j, 0, 0, q * .35).scale.set(1.1, .22, .55); return j; };
    const own = fruit(head, -.18, top + .27, 0, 1); own.rotation.set(0, 0, .10); put(TO(.56, .13, 16, 50), mt('#ffcf33', .8, { clearcoat: 0, sheen: 1 }), 0, -1.22, -.02, body, Math.PI / 2);
    // fruit crates to sit on, a small tree
    const slat = mt('#c08a4e', .7), crate = (x, z, y, w, h, d) => { for (let i = 0; i < 3; i++) for (const q of [-1, 1]) { S(RB(w, h / 3 - .05, .06, .02), slat, x, y + h / 6 + i * h / 3, z + q * d / 2); S(RB(.06, h / 3 - .05, d, .02), slat, x + q * w / 2, y + h / 6 + i * h / 3, z); } for (const a of [-1, 1]) for (const q of [-1, 1]) S(RB(.12, h, .12, .02), slat, x + a * (w / 2 - .06), y + h / 2, z + q * (d / 2 - .06)); };
    crate(0, -.14, 0, 1.6, 1.0, 1.3); S(RB(1.62, .17, 1.32, .07), mt('#3f8f5a', .85, { clearcoat: 0, sheen: 1 }), 0, 1.085, -.14); crate(-2.2, -.9, 0, 1.3, .8, 1.1); crate(2.3, -.8, 0, 1.3, .8, 1.1);
    for (const x of [-2.2, 2.3]) for (let i = 0; i < 9; i++) fruit(s, x + ((i % 3) - 1) * .38, .85 + (i > 6 ? .3 : 0), -.85 + ((i / 3 | 0) - 1) * .32, .62);
    S(CY(.42, .32, .6, 28), mt('#b5542e', .7), 2.9, .3, -2.4); S(CY(.08, .11, 2.6, 12), stem, 2.9, 1.8, -2.4); const crown = []; for (let i = 0; i < 26; i++) { const y = 1 - 2 * (i + .5) / 26, a = i * 2.4, q = Math.sqrt(1 - y * y); crown.push(new THREE.IcosahedronGeometry(.42 + rnd() * .2, 1).translate(Math.cos(a) * q * .7, y * .7, Math.sin(a) * q * .7)); } S(merge(crown), mt('#3f9a4a', .8, { flatShading: true }), 2.9, 3.6, -2.4); for (let i = 0; i < 8; i++) fruit(s, 2.9 + Math.cos(i * .8) * 1.05, 3.2 + (i % 3) * .45, -2.4 + Math.sin(i * .8) * 1.05, .5);
  }
  if (look.max) frontier(look.max, { put, body, head, anim, gold, mid: face.position.y });
}

/** Cape, gold shoulders, a light on the chest, a halo and things in orbit: from far away it is clear that this is the big one. */
function frontier({ halo, light, orbit, suit }, { put, body, head, anim, gold, mid }) {
  const lit = glow(light, 1.9), soft = glow(light, 1.15), A = calm ? .15 : 1, still = o => { o.castShadow = false; return o; };
  for (const q of [-1, 1]) { put(SP(.36, 32, 20), gold, q * .66, -1.42, -.02, body, 0, 0, q * -.35).scale.set(1.05, .55, 1); still(put(TO(.33, .028, 10, 40), lit, q * .69, -1.5, -.02, body, Math.PI / 2, q * .35, 0)); }
  put(TO(.5, .1, 14, 48), gold, 0, -1.2, -.02, body, Math.PI / 2).scale.set(1.08, .95, 1);
  still(put(new THREE.OctahedronGeometry(.13), lit, 0, -1.62, .62, body)); for (const q of [-1, 1]) still(put(new THREE.CapsuleGeometry(.018, .55, 4, 8), soft, q * .2, -1.95, .6, body, 0, 0, q * -.28));
  // the cape hangs from the shoulders and moves
  const W = 16, H = 14, cg = new THREE.PlaneGeometry(1, 1, W, H), base = cg.attributes.position.array.slice(), lay = t => { const p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const u = base[i * 3] * 2, v = .5 - base[i * 3 + 1], w = .62 + v * .55; p.setXYZ(i, u * w, -1.4 - v * 2.1, -.5 - v * .42 - (1 - u * u) * .14 + v * .1 * Math.sin(u * 7 + t * 1.7) * A + v * v * .12 * Math.sin(t * 2.1 + u * 2) * A); } p.needsUpdate = true; cg.computeVertexNormals(); };
  lay(0); put(cg, mat({ color: suit, roughness: .55, sheen: 1, sheenRoughness: .35, sheenColor: new THREE.Color(light), emissive: light, emissiveIntensity: .1, side: THREE.DoubleSide }), 0, 0, 0, body);
  // halo
  const h = new THREE.Group(); h.position.set(0, mid, -.75); head.add(h); const parts = [], R = 1.5, n = { star: 10, sun: 24, laurel: 26, moon: 0, wave: 40, neon: 0 }[halo];
  if (halo === 'neon') parts.push(TO(R, .045, 10, 90), TO(R * .88, .025, 8, 90), ...[0, 1, 2].map(i => new THREE.TorusGeometry(R * 1.13, .04, 8, 24, 1.1).rotateZ(i * 2.09)));
  else if (halo === 'moon') { const g = new THREE.RingGeometry(R * .9, R * 1.1, 90, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), r = Math.hypot(x, y), a = Math.atan2(y, x), k = r < R ? R * (1.02 - .2 * Math.max(0, Math.cos(a + 2.2))) / r : 1.06 * R / r; p.setXY(i, x * k, y * k); } parts.push(g); }
  else if (halo === 'wave') { const pts = []; for (let i = 0; i < 160; i++) { const a = i / 160 * 6.283, r = R + .09 * Math.sin(a * 12); pts.push(V(Math.cos(a) * r, Math.sin(a) * r, 0)); } parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 240, .042, 8, true), TO(R * .86, .024, 8, 90)); }
  else { parts.push(TO(R * .92, .035, 10, 90)); for (let i = 0; i < n; i++) { const a = i / n * 6.283, big = halo === 'star' && i % 2 === 0, l = halo === 'laurel' ? .3 : big ? .5 : .24; const q = halo === 'laurel' ? SP(.09, 10, 8).scale(.6, 1.6, .35).rotateZ(i % 2 ? .6 : -.6) : new THREE.ConeGeometry(halo === 'star' ? .1 : .055, l, 4); parts.push(q.translate(0, R + (halo === 'laurel' ? .04 : l / 2 + .02), 0).rotateZ(a)); } }
  still(put(merge(parts), lit, 0, 0, 0, h)); anim.push(t => { h.rotation.z = halo === 'moon' ? .12 * Math.sin(t * .8) * A : t * .25 * A; h.scale.setScalar(1 + .02 * Math.sin(t * 2.2) * A); lay(t); });
  // orbit
  const ring = new THREE.Group(); ring.position.set(0, mid, 0); ring.rotation.set(.22, 0, .14); head.add(ring);
  const make = { star: () => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, r = i % 2 ? .05 : .17; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return [new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }), lit]; }, page: () => [RB(.3, .4, .03, .01), mt('#fff1d6', .7, { emissive: light, emissiveIntensity: .25 })], tube: i => [new THREE.CapsuleGeometry(.04, .3, 4, 10), glow(['#ff3fd0', '#3fe0ff', '#ffe14d'][i % 3], 1.9)], heart: () => [merge([SP(.09).translate(-.065, .04, 0), SP(.09).translate(.065, .04, 0), new THREE.ConeGeometry(.145, .22, 16).rotateX(Math.PI).translate(0, -.09, 0)]), glow('#ff6fae', 1.3)], planet: i => [SP([.15, .1, .13][i % 3], 20, 14), mt(['#d8703a', '#c9ced8', '#5a86d8'][i % 3], .5)], drop: () => [merge([SP(.1), new THREE.ConeGeometry(.092, .2, 16).translate(0, .13, 0)]), mt('#59c8ff', .05, { clearcoat: 1, emissive: '#1a7fe0', emissiveIntensity: .5 })], cube: () => [RB(.2, .2, .2, .03), mt('#dff0ff', .08, { clearcoat: 1, emissive: light, emissiveIntensity: .45 })], fruit: () => [SP(.14, 20, 14), mt('#ffb42e', .2, { metalness: .7, emissive: '#ff7a1c', emissiveIntensity: .3 })] }[orbit];
  const fly = Array.from({ length: 6 }, (_, i) => still(put(...make(i), 0, 0, 0, ring))); anim.push(t => fly.forEach((o, i) => { const a = t * .55 * A + i / 6 * 6.283; o.position.set(Math.cos(a) * 1.75, .16 * Math.sin(t * 1.4 * A + i * 2), Math.sin(a) * 1.35); o.rotation.set(.3 * Math.sin(t * A + i), t * .9 * A + i, .25 * Math.sin(t * 1.3 * A + i)); }));
}
