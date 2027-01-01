// Room, table, board, lights and camera. Same look as the videos (engine/wip/scene.js), rebuilt for real time.
import * as THREE from 'three';
import { createFrame } from './render.js';
import { createLite } from './lite.js';
import { firstLevel, createPace } from './pace.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
let flipped = false; // true = the player has Black: the board lies the other way round, 8 near him, H on the left
export const isFlipped = () => flipped;
export const squarePos = s => { const k = flipped ? -1 : 1; return V((s.charCodeAt(0) - 100.5) * k, 0, (4.5 - s[1]) * k); };
export const phone = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const FLOOR = -4.435; // the mascot's soles
let seed = 7; export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

// the videos' own colour grade (filmic curve + a little more saturation)
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { vec3 x=color*toneMappingExposure; x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return clamp(mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.12),0.,1.); }');

// clear coat only where the device can afford it
export const mat = o => { if (phone) { for (const k of ['clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness', 'sheenColor']) delete o[k]; return new THREE.MeshStandardMaterial(o); } return new THREE.MeshPhysicalMaterial(o); };
export function tex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// wood grain in grey: the colour comes from the material, so a new theme only changes colours
const grain = (n, dark = '#4a2c1c') => { const t = tex(512, 512, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = dark;
  for (let i = 0; i < n; i++) { const y = rnd() * h, a = 2 + rnd() * 8, p = rnd() * 6; g.globalAlpha = .05 + rnd() * .16; g.lineWidth = .4 + rnd() * 1.8; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * .01227 + p) * a + Math.sin(x * .02454 + p) * a * .3); g.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const mixed = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
export const merge = list => mergeGeometries(list.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));

export async function createWorld(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.info.autoReset = true; R.debug.checkShaderErrors = import.meta.env?.DEV && location.search === '?check'; // asking for errors makes the browser wait for every shader
  R.toneMapping = THREE.CustomToneMapping; R.toneMappingExposure = .92;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(R);
  // photo studio for the reflections: a big soft box above, two strips at the sides, the room colour around it
  const studio = new THREE.Scene(), glow = (w, h, k, c, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); return m; };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { c: { value: new THREE.Color('#5b1a10') } }, vertexShader: 'varying float y;void main(){y=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;uniform vec3 c;void main(){gl_FragColor=vec4(mix(c*.35,c*1.1+vec3(.16),smoothstep(-.4,.9,y)),1.);}' })); studio.add(dome);
  glow(9, 6, 7, '#fff1dc', -5, 11, 4); glow(2.2, 11, 5, '#ffd9ab', -12, 3, 2); const strip = glow(2.4, 11, 5, '#8fe8d0', 12, 3, -3); glow(7, 1.6, 4, '#ffffff', 2, 6, 12);
  scene.environmentIntensity = .62; let env = null;
  const add = (g, m, p, cast = false, recv = true, par = scene) => { const o = new THREE.Mesh(g, m); if (p) o.position.copy(p); o.castShadow = cast; o.receiveShadow = recv; par.add(o); return o; };

  // board: 64 tiles in two meshes
  const tiles = [[], []];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    const g = new RoundedBoxGeometry(.985, .16, .985, 2, .022), uv = g.attributes.uv, ox = rnd() * .8, oy = rnd() * .8;
    const across = (i + j) % 2; for (let k = 0; k < uv.count; k++) { const u = uv.getX(k) * .2, v = uv.getY(k) * .2; uv.setXY(k, ox + (across ? v : u), oy + (across ? u : v)); }
    tiles[(i + j) % 2].push(g.translate(i - 3.5, -.08, j - 3.5));
  }
  const gloss = { roughness: .2, clearcoat: .7, clearcoatRoughness: .1 }, fine = grain(150), M = {};
  const board = o => mat({ map: fine, bumpMap: fine, bumpScale: .35, ...gloss, ...o });
  const tops = l => { const out = merge(l), flat = []; l.forEach(g => { const p = g.attributes.position, uv = g.attributes.uv; let a = 0, b = 0; for (let k = 0; k < p.count; k++) if (p.getY(k) > -.001) { if (p.getX(k) + p.getZ(k) < p.getX(a) + p.getZ(a) || p.getY(a) < -.001) a = k; if (p.getX(k) + p.getZ(k) > p.getX(b) + p.getZ(b) || p.getY(b) < -.001) b = k; } // two opposite corners give the grain of the whole tile
    const q = new THREE.PlaneGeometry(.985, .985).rotateX(-Math.PI / 2).translate((p.getX(a) + p.getX(b)) / 2, 0, (p.getZ(a) + p.getZ(b)) / 2), t = q.attributes.uv, turn = l === tiles[1]; for (let k = 0; k < 4; k++) { const u = t.getX(k), v = t.getY(k); t.setXY(k, lerp(uv.getX(a), uv.getX(b), turn ? v : u), lerp(uv.getY(a), uv.getY(b), turn ? u : v)); } flat.push(q); }); out.userData.lite = merge(flat); return out; }; // the light way draws only the tops
  add(tops(tiles[0]), M.light = board({ color: '#ecd6a6' })); add(tops(tiles[1]), M.dark = board({ color: '#1f6f6c' }));
  add(new RoundedBoxGeometry(9.5, .42, 9.5, 5, .1), M.frame = board({ color: '#3a2026', roughness: .26 }), V(0, -.235, 0), true);
  const rough = grain(260); rough.repeat.set(1, 1); const oak = M.table = mat({ color: '#a8442b', map: rough, bumpMap: rough, bumpScale: .8, roughness: .42, clearcoat: .35, clearcoatRoughness: .28 });
  const plank = add(new RoundedBoxGeometry(17, .46, 13.2, 4, .12), oak, V(0, -.68, .4), true), front = []; // the table reaches further toward the person who plays; in a duel both sides are the same
  // what the free camera can see: table legs, floor and a round rug
  M.leg = mat({ color: '#a8442b', roughness: .4, clearcoat: .4 });
  for (const x of [-7.5, 7.5]) for (const z of [-5.2, 6]) { const l = [add(new THREE.CylinderGeometry(.36, .2, FLOOR * -1 - .9, 20), M.leg, V(x, (FLOOR - .9) / 2, z), true), add(new THREE.CylinderGeometry(.46, .46, .14, 20), M.leg, V(x, -.97, z), true)]; if (z > 0) front.push(...l); }
  const fade = tex(256, 256, g => { const G = g.createRadialGradient(128, 128, 0, 128, 128, 128); G.addColorStop(0, '#fff'); G.addColorStop(.5, '#fff'); G.addColorStop(1, '#000'); g.fillStyle = G; g.fillRect(0, 0, 256, 256); }), planks = grain(220, '#120606'); planks.repeat.set(5, 5);
  const floor = add(new THREE.CircleGeometry(34, 64), M.floor = new THREE.MeshStandardMaterial({ color: '#5a1f18', map: planks, alphaMap: fade, transparent: true, depthWrite: false, roughness: .55 }), V(0, FLOOR, 0)); floor.rotation.x = -Math.PI / 2; floor.renderOrder = -2;
  const ring = (a, b, m) => { const o = add(new THREE.RingGeometry(a, b, 96), m, V(0, FLOOR + .02, -1.5)); o.rotation.x = -Math.PI / 2; o.renderOrder = -1; }, cloth = () => new THREE.MeshStandardMaterial({ roughness: 1 });
  M.rug = cloth(); M.band = cloth(); M.core = cloth(); ring(0, 7.9, M.core); ring(7.9, 8.2, M.band); ring(8.2, 11.2, M.rug); ring(11.2, 11.6, M.band); ring(11.6, 12.5, M.rug);

  // letters: A-H left to right near the player, numbers on the left, 1 near the player
  await Promise.all([document.fonts.load('78px "Archivo Black"'), document.fonts.load('78px Anton')]);
  const names = [new THREE.Group(), new THREE.Group()]; scene.add(...names); names[1].visible = false; // the letters for White's side and for Black's
  { // all letters in one picture, one mesh for each side of the board
    const at = new Map(), pic = tex(1024, 512, g => { g.fillStyle = '#ffc56b'; g.textAlign = 'center'; g.textBaseline = 'middle'; const write = (txt, x, y, w, h, size) => { g.font = `${size}px "Archivo Black"`; g.fillText(txt, x + w / 2, y + h / 2); at.set(txt, [x / 1024, 1 - (y + h) / 512, w / 1024, h / 512]); }; write('PROMPT RIVALS', 0, 0, 1024, 131, 100); [...'ABCDEFGH12345678'].forEach((c, i) => write(c, i % 8 * 128, 140 + (i >> 3) * 136, 128, 128, 95)); });
    const gold = new THREE.MeshStandardMaterial({ map: pic, transparent: true, roughness: .35, metalness: .6, polygonOffset: true, polygonOffsetFactor: -2 }), label = (txt, x, z, ry, w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, [u, v, a, b] = at.get(txt); for (let k = 0; k < 4; k++) uv.setXY(k, u + uv.getX(k) * a, v + uv.getY(k) * b); return g.rotateZ(ry).rotateX(-Math.PI / 2).translate(x, -.018, z); };
    for (const k of [0, 1]) { const l = [label('PROMPT RIVALS', 4.37, 0, Math.PI / 2, 3.6, .46)]; for (let i = 0; i < 8; i++) l.push(label('ABCDEFGH'[k ? 7 - i : i], i - 3.5, 4.36, 0, .42, .42), label('' + (k ? i + 1 : 8 - i), -4.36, i - 3.5, 0, .42, .42)); names[k].add(add(merge(l), gold)); }
  }

  // room: one colour per AI, with out-of-focus lamps
  const still = new THREE.Group(); scene.add(still); still.add(floor); // what stays with the camera when the table turns
  const sky = { lo: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hi: { value: new THREE.Color() }, dim: { value: 1 } };
  const heaven = add(new THREE.SphereGeometry(40, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: sky,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform vec3 lo,mid,hi;uniform float dim;void main(){float h=p.y*.5+.5;vec3 k=mix(lo,mid,smoothstep(.30,.56,h));k=mix(k,hi,smoothstep(.55,.95,h));gl_FragColor=vec4(k*dim,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }), null, false, false);
  const lampT = tex(128, 128, g => { const G = g.createRadialGradient(64, 64, 0, 64, 64, 64); G.addColorStop(0, '#fff'); G.addColorStop(.62, '#ffffffd0'); G.addColorStop(1, '#fff0'); g.fillStyle = G; g.fillRect(0, 0, 128, 128); });
  const lampA = new THREE.Color(), lampB = new THREE.Color(), lamps = [];
  for (let i = 0; i < 34; i++) { const a = rnd() * 6.283, r = 17 + rnd() * 9, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampT, transparent: true, depthWrite: false, opacity: .55 + rnd() * .35, color: '#ff9a3c' })); s.userData.o = s.material.opacity; lamps.push(s); s.position.set(Math.cos(a) * r, -3 + rnd() * 13, Math.sin(a) * r); s.scale.setScalar(.45 + rnd() * .75); if (s.position.z > 0 || Math.abs(s.position.x) > 8) still.add(s); } // none behind the mascot and the name

  const key = new THREE.DirectionalLight('#ffd9ab', 2.75); key.position.set(-6, 10.5, 5.2); key.castShadow = true; key.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 10, bottom: -9, near: 1, far: 34 }); key.shadow.bias = -.0004; key.shadow.normalBias = .025; key.shadow.radius = 2.6; still.add(key, key.target);
  const rim = new THREE.DirectionalLight('#8fe8d0', 1.6), sun = new THREE.HemisphereLight('#ffd9c0', '#5a1d16', .42); rim.position.set(5, 4, -9); still.add(rim, sun);

  // colours of table, board, rug and room. They glide to the new ones
  const aimAt = new Map(); let gliding = 0;
  let stale = true; // the light way needs no reflections: they are only made when somebody asks for them
  function reflections() { if (!stale) return; stale = false; const n = pm.fromScene(studio, .02); scene.environment = n.texture; env?.dispose(); env = n; }
  /** t: { table, dark, light, wall, rim, accent } */
  function theme(t, now = false) {
    const put = (c, v) => aimAt.set(c, v instanceof THREE.Color ? v : new THREE.Color(v)), bright = (c, k) => new THREE.Color(c).multiplyScalar(k);
    const top = new THREE.Color(t.table).multiplyScalar(.72); put(M.table.color, top); put(M.leg.color, top.clone().multiplyScalar(.8)); put(M.dark.color, t.dark); put(M.light.color, t.light); put(M.frame.color, mixed(t.table, '#170c10', .74)); put(M.floor.color, mixed(t.wall, '#2a1410', .55));
    put(M.rug.color, mixed(t.accent, t.wall, .35)); put(M.band.color, mixed('#e0a94a', t.light, .3)); put(M.core.color, mixed(t.dark, '#0a0608', .35));
    const w = new THREE.Color(t.wall), l = Math.max(w.r, w.g, w.b), v = w.clone().multiplyScalar(.24 / l).lerp(new THREE.Color(.075, .06, .06), .16); put(sky.mid.value, v); put(sky.lo.value, v.clone().multiplyScalar(.16)); put(sky.hi.value, mixed(v.clone().multiplyScalar(.4), t.rim, .08));
    lamps.forEach((s, i) => put(s.material.color, bright(i % 5 < 3 ? mixed('#ffa24a', t.rim, .15) : t.rim, 1.35))); put(sun.groundColor, mixed(t.wall, '#000000', .3)); put(rim.color, t.rim);
    dome.material.uniforms.c.value.copy(w).multiplyScalar(.30 / l); strip.material.color.set(t.rim).multiplyScalar(4.5); lite.wall.copy(w).multiplyScalar(.30 / l); stale = true; if (picture.quality) reflections();
    gliding = now ? 0 : 1.2; lite.stale(); if (now) for (const [c, v] of aimAt) c.copy(v);
  }
  const glide = dt => { if (gliding > 0) { lite.stale(); gliding -= dt; const k = 1 - Math.exp(-dt * 6); for (const [c, v] of aimAt) gliding > 0 ? c.lerp(v, k) : c.copy(v); } };

  // camera: two views, both fitted so the whole board (and the mascot) is always inside the free area
  const cam = new THREE.PerspectiveCamera(38, 1, .5, 90), box = [], face = [], pair = [];
  for (const x of [-4.75, 4.75]) for (const z of [-4.75, 4.75]) box.push(V(x, 0, z));
  for (const x of [-1.9, 1.9]) face.push(V(x, 6.1, -6.8));
  for (const x of [-2, 2]) for (const y of [2, 6.5]) for (const z of [-8.7, 8.7]) pair.push(V(x, y, z)); // both mascots, chairs a little cut
  const beside = [-1, 1].map(s => V(s * 6.6, 0, -5.6)); // a tall screen: room left and right of the far half of the board, for the taken pieces
  const hero = []; for (const x of [-3.3, 3.3]) for (const [y, z] of [[7, -6.8], [0, -2.2]]) hero.push(V(x, y, z));
  const start = firstLevel(R, phone), picture = createFrame(R, scene, cam, start.quality), lite = createLite(R, scene, cam, { key, rim, sun }, !start.software);
  const safe = { top: 70, bottom: 110, left: 0, right: 0 }, views = {}, KEYS = ['yaw', 'pitch', 'd', 'ox', 'oy'];
  let near = false, W = 1, H = 1, mix = 0, want = 0, duel = false, dpr = 1, now = null; // now = the view on screen, it glides to the wanted one
  const aim = (yaw, pitch) => V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  function fit(pitch, look, pts, yaw = 0) {
    const c = cam.clone(), free = [Math.max(.2, (W - safe.left - safe.right - 12) / W), Math.max(.2, (H - safe.top - safe.bottom) / H)], dir = aim(yaw, pitch);
    let lo = 6, hi = 60, b; c.clearViewOffset(); c.updateProjectionMatrix();
    const bounds = d => { c.position.copy(look).addScaledVector(dir, d); c.lookAt(look); c.updateMatrixWorld(); const p = pts.map(q => q.clone().project(c)); return [Math.min(...p.map(q => q.x)), Math.max(...p.map(q => q.x)), Math.min(...p.map(q => q.y)), Math.max(...p.map(q => q.y))]; };
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; b = bounds(d); if (b[1] - b[0] > 2 * free[0] || b[3] - b[2] > 2 * free[1]) lo = d; else hi = d; }
    b = bounds(hi);
    // slide the picture so the content sits in the middle of the free area
    return { yaw, pitch, look, d: hi, ox: ((b[0] + b[1]) / 2 - (safe.left - safe.right) / W) * W / 2, oy: ((safe.bottom - safe.top) / H - (b[2] + b[3]) / 2) * H / 2 };
  }
  let gfx = 'auto', again = false, sharp = start.sharp; // sharp = how much of the usual resolution is left
  /** auto = goes down by itself on a slow device, low = no extras, high = everything, always */
  function graphics(m) { gfx = m; picture.quality = m === 'low' ? 0 : m === 'high' ? 2 : speed.level.quality; sharp = m === 'auto' ? speed.level.sharp : 1; again = true; layout(); if (picture.quality) reflections(); }
  /** Where the edge of the free picture meets the table at depth z, on the right side of the normal view */
  function edge(z) { const v = views.seat; if (!v) return 6.5; const c = cam.clone(); c.clearViewOffset(); c.updateProjectionMatrix(); c.position.copy(v.look).addScaledVector(aim(0, v.pitch), v.d); c.lookAt(v.look); c.updateMatrixWorld(); const a = V(5, 0, z).project(c).x / 5; return (1 - (safe.left + safe.right) / W - 12 / W) / a; }
  let spec = null, held = 0; // the shot of the director (director.js) and for how long it is on
  /** Cuts to this shot, or gives the camera back with null */
  function shoot(s) { if (!s && !spec) return; spec = s; picture.pivot = null; picture.spin = 0; held = 0; now = null; lite.stale(); if (s) views.shot = fit(s.pitch, s.look, s.pts, s.yaw); }
  function layout() {
    const resized = W !== innerWidth || H !== innerHeight || again; again = false; W = innerWidth; H = innerHeight;
    if (resized) { dpr = Math.min(devicePixelRatio || 1, gfx === 'high' ? 2 : phone && picture.quality ? 1.75 : 1.5) * sharp; R.setPixelRatio(dpr); R.setSize(W, H, false); picture.size(W * dpr, H * dpr); cam.aspect = W / H; cam.updateProjectionMatrix(); now = null; }
    const tall = clamp((H / (W - safe.left - safe.right) - .8) / .9);
    views.seat = fit(lerp(.66, .92, tall), V(0, .5, -1), [...box, ...face, ...(tall > .5 ? beside : [])]);
    views.side = fit(lerp(.5, .78, tall), V(0, .6, 0), [...box, ...pair], lerp(1.2, .62, tall));
    views.face = fit(lerp(.3, .36, tall), V(0, 2.4, -4), hero); // close to the mascot, for choosing one
    views.top = fit(1.36, V(0, 0, 0), box); if (spec) views.shot = fit(spec.pitch, spec.look, spec.pts, spec.yaw);
  }
  // free camera: turn, tilt and zoom on top of the normal view. home() brings it back
  const orbit = { yaw: 0, pitch: 0, zoom: 1, held: false }, goal = { yaw: 0, pitch: 0, zoom: 1 }, LOW = .06, HIGH = 1.5;
  function turn(dx, dy) { goal.yaw -= dx / Math.min(W, 900) * 3.6; goal.pitch = clamp(goal.pitch + dy / Math.min(H, 900) * 2.6, LOW - now.pitch, HIGH - now.pitch); }
  const zoom = k => { goal.zoom = clamp(goal.zoom * k, .45, 1.3); };
  function home() { orbit.yaw = Math.atan2(Math.sin(orbit.yaw), Math.cos(orbit.yaw)); goal.yaw = goal.pitch = 0; goal.zoom = 1; orbit.held = false; } // the short way round
  // the table and its mascot turn round while the camera stays: the camera goes round together with the lights, the lamps and the floor
  let turned = 0, turnedWas = 0; const UP = V(0, 1, 0);
  let shake = 0; const kick = k => { if (!calm && picture.quality) shake = Math.min(1.6, shake + k); };
  let film = null; // somebody else holds the camera (the podium): only layer 1 is seen, with the same sky, floor and lights
  still.traverse(o => o.layers.enable(1)); heaven.layers.enable(1);
  function place(t, dt) {
    glide(dt); shake *= Math.exp(-dt * 9);
    if (film) { film(cam, W, H, t, shake); still.rotation.y = scene.environmentRotation.y = 0; picture.spin = 0; heaven.position.copy(cam.position).multiplyScalar(Math.max(0, 1 - 30 / Math.max(30, cam.position.length()))); cam.updateMatrixWorld(); return; }
    if (spec?.path) { // the start of a duel: a camera move that ends on the picture of this shot
      held += dt; const v = views.shot, e = { look: v.look, eye: v.look.clone().addScaledVector(aim(v.yaw, v.pitch), v.d) }, was = Math.atan2(cam.matrixWorld.elements[8], cam.matrixWorld.elements[10]), p = spec.path(held, e, W / H);
      cam.position.copy(p.eye); if (shake > .01) cam.position.y += Math.sin(t * 83) * .09 * shake; cam.lookAt(p.look); cam.setViewOffset(W, H, v.ox * p.k, v.oy * p.k, W, H); cam.updateMatrixWorld();
      const d = Math.atan2(cam.matrixWorld.elements[8], cam.matrixWorld.elements[10]) - was; picture.pivot = p.whip ? cam.position : null; picture.spin = p.whip ? clamp(Math.atan2(Math.sin(d), Math.cos(d)) / Math.max(dt, .004) * .012, -.3, .3) : 0; now = null;
      heaven.position.copy(cam.position).multiplyScalar(Math.max(0, 1 - 30 / Math.max(30, cam.position.length()))); return;
    }
    mix += (want - mix) * (1 - Math.exp(-dt * 7)); if (Math.abs(want - mix) < .001) mix = want;
    if (spec) held += dt; const a = spec ? views.shot : duel ? views.side : near ? views.face : views.seat, b = views.top, k = smooth(mix), e = now ? 1 - Math.exp(-dt * 7) : 1, sway = calm || !api.sways || !picture.quality ? 0 : (1 - k) * .012;
    now ||= { look: V(0, 0, 0), yaw: 0, pitch: 0, d: 0, ox: 0, oy: 0 };
    for (const n of KEYS) now[n] += (lerp(a[n], b[n], k) - now[n]) * e; now.look.lerp(a.look.clone().lerp(b.look, k), e);
    const f = 1 - Math.exp(-dt * (orbit.held ? 26 : 7)); for (const n in goal) orbit[n] += (goal[n] - orbit[n]) * f;
    const at = now.look.clone().lerp(V(0, .4, 0), clamp(Math.abs(orbit.yaw) / 1.2)).applyAxisAngle(UP, turned); // turning goes round the middle of the board
    still.rotation.y = scene.environmentRotation.y = turned; picture.spin = clamp((turned - turnedWas) / Math.max(dt, .004) * .03, -.75, .75); turnedWas = turned;
    const go = spec && !calm ? 1 - Math.exp(-held / 6) : 0; cam.position.copy(at).addScaledVector(aim(now.yaw + orbit.yaw + turned + (spec?.drift || 0) * 6 * go, clamp(now.pitch + orbit.pitch, LOW, HIGH)), now.d * orbit.zoom * (1 - (spec?.push || 0) * go)); cam.lookAt(at);
    cam.position.x += Math.sin(t * .45) * sway * 14; cam.rotateY(Math.sin(t * .45) * sway * .8); if (shake > .01) { cam.position.y += Math.sin(t * 83) * .09 * shake; cam.position.x += Math.sin(t * 67 + 1) * .07 * shake; }
    if (turned) lite.stale(); heaven.position.copy(cam.position).multiplyScalar(Math.max(0, 1 - 30 / Math.max(30, cam.position.length()))); // on a tall phone the camera stands far off: the sky comes along
    cam.setViewOffset(W, H, now.ox, now.oy, W, H); cam.updateMatrixWorld();
  }
  // shadows are redrawn every frame only while a piece moves; breathing does not need it
  let quiet = 0; const speed = createPace(start, l => { if (gfx !== 'auto') return; picture.quality = l.quality; sharp = l.sharp; again = true; const keep = now; layout(); now = keep; if (l.quality) reflections(); }), pace = dt => speed.pace(dt, gfx === 'auto');
  const toScreen = p => { const q = p.clone().project(cam); return { x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H }; };
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(V(0, 1, 0), 0);
  const toBoard = (x, y) => { ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); return ray.ray.intersectPlane(plane, V(0, 0, 0)); };
  for (const o of scene.children) if (o !== picture.glass) lite.room.add(o); // so far there is only the room
  { const box = (w, h, d, y, z = 0) => new THREE.BoxGeometry(w, h, d).translate(0, y, z), l = [box(8, .1, 8, -.051), box(9.5, .42, 9.5, -.235), box(17, .46, 13.2, -.68, .4)]; for (const x of [-7.5, 7.5]) for (const z of [-5.2, 6]) l.push(new THREE.CylinderGeometry(.36, .2, FLOOR * -1 - .9, 10).translate(x, (FLOOR - .9) / 2, z)); lite.blocks = merge(l); }
  /** Gets a body ready before it is seen: shapes for the light way, shaders for the full one */
  const prepare = all => { if (picture.quality) R.compileAsync(all, cam, scene).catch(() => {}); else lite.prepare(all); };
  const api = { sways: true, shoot, prepare, edge, get light() { return !picture.quality; }, graphics, lights: { key, sun, rim, sky: sky.dim, lamps: k => { for (const s of lamps) s.material.opacity = s.userData.o * k; } }, film: f => { film = f; now = null; cam.layers.set(f ? 1 : 0); }, setFlip: on => { flipped = on; names[0].visible = !on; names[1].visible = on; lite.stale(); }, whirl: a => { if (!a) turnedWas = 0; turned = a; }, R, scene, cam, add, theme, picture, kick, safe, layout, place, pace, toScreen, toBoard, rim, orbit, goal, turn, zoom, home, setTop: on => { want = on ? 1 : 0; home(); }, setNear: on => { near = on; }, setDuel: on => { duel = on; plank.scale.z = on ? 12.4 / 13.2 : 1; plank.position.z = on ? 0 : .4; for (const l of front) l.position.z = on ? 5.2 : 6; lite.stale(); home(); }, get dpr() { return dpr; }, lite, speed, reflections, draw: (moving = true) => { if (!picture.quality && lite.ready) { R.shadowMap.enabled = false; picture.glass.visible = false; lite.draw(); picture.draw.info = lite.info; return; } R.shadowMap.enabled = true; lite.off(); if (moving || turned || ++quiet % 8 === 0) R.shadowMap.needsUpdate = true; picture.draw(); } };
  return api;
}
