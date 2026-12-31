// Living chess pieces: same shapes, eyes and colours as the videos, one mesh per piece plus its eyes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, clamp, lerp, mat, merge, squarePos, isFlipped, calm, phone, tex } from './world.js';

const base = [[0, 0], [.36, 0], [.39, .05], [.38, .11], [.31, .16], [.3, .2], [.25, .25]];
const lathe = pts => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(phone ? 32 : 44), phone ? 24 : 32);
const at = (g, x, y, z, ry = 0) => g.rotateY(ry).translate(x, y, z);
const ring = (n, fn) => [...Array(n)].map((_, i) => fn(i / n * Math.PI * 2));
export const HEIGHT = { p: 1, r: 1.12, b: 1.45, q: 1.6, k: 1.85, n: 1.5 };
// eye height, radius there, angle from the middle, pitch
const EYE = { p: [.79, .245, .40, 0], r: [.585, .219, .42, -.03], b: [1.0, .231, .41, 0], q: [1.19, .258, .40, .33], k: [1.235, .264, .42, .27] };

export function createPieces(world, model) {
  const sphere = r => new THREE.SphereGeometry(r, 14, 10);
  const horse = ['head', 'ear', 'mane'].map(k => model.geo(k));
  const ears = [-1, 1].map(s => { const g = horse[1].clone(); g.scale(s, 1, 1); if (s < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i + 1], x[i + 2]] = [x[i + 2], x[i + 1]]; } return g.translate(s * .088, 1.155, -.015); });
  const bare = g => { g.deleteAttribute('uv'); return g; };
  const all = l => merge(l.map(g => bare(g.index ? g.toNonIndexed() : g)));
  const GEO = {
    p: lathe([...base, [.17, .36], [.135, .5], [.2, .55], [.2, .585], [.15, .61], [.235, .72], [.245, .82], [.17, .95], [0, 1.0]]),
    r: all([lathe([...base, [.23, .4], [.215, .65], [.24, .76], [.31, .82], [.32, .9], [.32, 1.0], [.24, 1.01], [.22, .95], [0, .94]]), ...ring(6, a => at(new RoundedBoxGeometry(.17, .15, .1, 2, .02), Math.sin(a) * .27, 1.05, Math.cos(a) * .27, a))]),
    b: lathe([...base, [.18, .42], [.135, .66], [.21, .72], [.21, .76], [.15, .79], [.225, .94], [.23, 1.05], [.13, 1.25], [.055, 1.31], [.08, 1.37], [.05, 1.43], [0, 1.445]]),
    q: all([lathe([...base, [.2, .44], [.145, .78], [.235, .85], [.235, .89], [.17, .92], [.225, 1.1], [.31, 1.33], [.285, 1.36], [.2, 1.33], [.1, 1.42], [0, 1.44]]), ...ring(8, a => sphere(.062).translate(Math.sin(a) * .295, 1.4, Math.cos(a) * .295)), sphere(.085).translate(0, 1.5, 0)]),
    k: all([lathe([...base, [.21, .46], [.16, .82], [.25, .89], [.25, .935], [.185, .965], [.24, 1.15], [.31, 1.4], [.27, 1.46], [.12, 1.53], [0, 1.55]]), at(new RoundedBoxGeometry(.085, .3, .085, 3, .025), 0, 1.68, 0), at(new RoundedBoxGeometry(.24, .085, .085, 3, .025), 0, 1.7, 0)]),
    n: all([lathe([...base, [.24, .29], [0, .3]]), horse[0], ...ears]),
  };
  for (const g of Object.values(GEO)) g.userData.fine = .7; // a coarser head would let the eyes come through at the back
  const eyeShape = new THREE.CapsuleGeometry(.05, .085, 6, 14), EYES = {};
  const eye = (p, yaw, pitch) => eyeShape.clone().applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')), V(1, 1, .55)));
  for (const k of 'prbqk') { const [y, r, a, pi] = EYE[k]; EYES[k] = [y, all([-1, 1].map(s => eye(V(Math.sin(s * a) * (r - .014), 0, Math.cos(a) * (r - .014)), s * a, pi)))]; }
  EYES.n = [1.045, all([-1, 1].map(s => eye(V(s * .126, 0, .193), s * .70, -.12)))];
  const M = {
    w: [mat({ color: '#dcc49a', roughness: .36, clearcoat: .55, clearcoatRoughness: .22 }), new THREE.MeshBasicMaterial({ color: '#2a1206' }), mat({ color: '#b5581f', roughness: .42, clearcoat: .5, clearcoatRoughness: .25 })],
    b: [mat({ color: '#262129', roughness: .3, clearcoat: .8, clearcoatRoughness: .18 }), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5ff5e6').multiplyScalar(1.9) }), mat({ color: '#0d6f6b', roughness: .38, clearcoat: .7, clearcoatRoughness: .2 })],
  };

  const pieces = [], crowd = []; world.lite.casters = () => crowd.length ? [...pieces, ...crowd] : pieces; // crowd = the taken ones beside the board, see life.js
  function make(type, color, sq, taken = false) {
    const root = new THREE.Group(), turn = new THREE.Group(), body = new THREE.Group(), [mb, me, mm] = M[color], mid = HEIGHT[type] / 2; root.userData.foot = true; root.add(turn); turn.add(body); turn.position.y = mid; body.position.y = -mid; turn.rotation.order = 'ZXY';
    world.add(GEO[type], mb, null, true, true, body);
    if (type === 'n') world.add(horse[2], mm, null, true, true, body);
    const eyes = world.add(EYES[type][1], me, V(0, EYES[type][0], 0), false, false, body);
    world.scene.add(root); if (sq) root.position.copy(squarePos(sq));
    // the small state below is what the moving parts of the game write to
    const p = { type, color, sq, root, body, eyes, rn: Math.random(), yaw: 0, get home() { return (color === 'w') !== isFlipped() ? Math.PI : 0; }, hop: 0, squash: 0, lean: V(0, 0, 0), fear: 0, look: null, gone: false, lift: 0, liftNow: 0,
      tum: V(0, 0, 0), spin: 0, size: 1, fat: 1, turn, soft: taken ? { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ox: 0, oy: 0, oz: 0, sx: 0, sz: 0, wx: 0, wz: 0, q: 0, wq: 0, on: false } : null, // tumbling round its middle, turning, size and width: used by the captures
      paint(c, glow = 0) { for (const o of body.children) if (o !== eyes) { o.userData.own ||= o.material; if (c === null) { if (o.material !== o.userData.own) { o.material.dispose(); o.material = o.userData.own; } continue; } if (o.material === o.userData.own) o.material = o.userData.own.clone(); o.material.color.set(c); o.material.emissive?.set(c).multiplyScalar(glow); } } };
    body.rotation.y = p.home; (taken ? crowd : pieces).push(p); return p;
  }
  function prop(type, color) { // a loose copy to hold in a hand, facing the player
    const g = new THREE.Group(), [mb, me, mm] = M[color]; world.add(GEO[type], mb, null, true, true, g); if (type === 'n') world.add(horse[2], mm, null, true, true, g);
    world.add(EYES[type][1], me, V(0, EYES[type][0], 0), false, false, g); g.userData.grip = HEIGHT[type] - .24; return g;
  }
  function drop(p) { p.paint(null); world.scene.remove(p.root); const l = crowd.includes(p) ? crowd : pieces, i = l.indexOf(p); if (i >= 0) l.splice(i, 1); }

  const q = new THREE.Quaternion(), up = V(0, 1, 0), tilt = V(0, 0, 0);
  /** Follow-through: the body lags behind when it starts, swings on when it stops, stretches on the way up and gives in when it lands. */
  function follow(p, pos, dt) {
    const f = p.soft, y = p.hop, dx = pos.x - f.ox, dy = y - f.oy, dz = pos.z - f.oz; f.ox = pos.x; f.oy = y; f.oz = pos.z; if (!f.on || dx * dx + dy * dy + dz * dz > 1.4) { f.on = true; f.vx = f.vy = f.vz = 0; return; }
    const vx = dx / dt, vy = dy / dt, vz = dz / dt, low = Math.abs(p.tum.x) + Math.abs(p.tum.z) > .5 ? .25 : 1, push = (a, k, m) => clamp(a * k, -m, m); // a piece that lies or turns over in the air stays firm
    f.wx -= push(vx - f.vx, .5, 1.6) * low; f.wz -= push(vz - f.vz, .5, 1.6) * low; f.wq += push(vy - f.vy, .16, 1.5) * low; f.vx = vx; f.vy = vy; f.vz = vz;
    for (let left = Math.min(dt, .1); left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); f.wx += (-190 * f.sx - 13 * f.wx) * h; f.wz += (-190 * f.sz - 13 * f.wz) * h; f.wq += (-420 * f.q - 19 * f.wq) * h; f.sx += f.wx * h; f.sz += f.wz * h; f.q += f.wq * h; }
    f.sx = clamp(f.sx, -.3, .3); f.sz = clamp(f.sz, -.3, .3); f.q = clamp(f.q, -.2, .28);
  }
  function update(t, dt, focus) {
    for (const p of crowd.length ? [...pieces, ...crowd] : pieces) {
      const pos = p.root.position, n = t * .5 + p.rn * 9, i = Math.floor(n), h = k => { const v = Math.sin((k + p.rn * 77) * 127.1) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };
      const idle = calm ? 0 : lerp(h(i - 1), h(i), clamp((n - i) / .2)) * .5, f = p.look || focus;
      let want = p.home + idle;
      if (f) { const dx = f.x - pos.x, dz = f.z - pos.z, d = Math.hypot(dx, dz); if (d > .3) { let a = (Math.atan2(dx, dz) - p.home + Math.PI * 5) % (Math.PI * 2) - Math.PI; if (!p.look) a = clamp(a, -1.45, 1.45); want = p.home + a + idle * .4; } }
      p.yaw += (((want - p.body.rotation.y + Math.PI * 5) % (Math.PI * 2)) - Math.PI) * (1 - Math.exp(-dt * 9)); p.body.rotation.y += p.yaw; p.yaw = 0;
      p.liftNow += (p.lift - p.liftNow) * (1 - Math.exp(-dt * 16));
      if (p.soft && dt > 0 && !calm) follow(p, pos, dt);
      const breath = calm ? 0 : .012 * Math.sin(t * 3.1 + p.rn * 20), sy = Math.max(.05, 1 + breath - p.squash - (p.soft?.q || 0));
      pos.y = p.hop + p.liftNow;
      const wide = p.fat / Math.sqrt(Math.max(sy, .4)); p.body.scale.set(wide, sy, wide); p.turn.rotation.set(p.tum.x, p.tum.y + p.spin, p.tum.z); p.root.scale.setScalar(Math.max(.001, p.size));
      const shake = p.fear ? Math.sin(t * 71 + p.rn * 9) * .018 * p.fear : 0; p.body.position.x = shake;
      if (p.soft) tilt.copy(p.lean).add(V(p.soft.sx, 0, p.soft.sz)); else tilt.copy(p.lean); const l = tilt.length(); if (l > .001) p.root.quaternion.copy(q.setFromAxisAngle(up.clone().cross(tilt).normalize(), l)); else p.root.quaternion.identity();
      const b = (t + p.rn * 3) % 3.1, blink = b < .15 && !p.fear ? Math.abs(b / .075 - 1) : 1, big = 1 + .45 * p.fear;
      p.eyes.scale.set(1 + .12 * p.fear, p.shut ? .09 : Math.max(.1, blink) * big, 1 + .02 * p.fear);
    }
  }
  return { pieces, make, prop, drop, update, GEO, EYES, M };
}

// Glowing squares, move dots, smoke and stars
export function createMarks(world) {
  const sdf = (fn, s = 64) => { const d = new Uint8Array(s * s * 4); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const a = clamp(fn((x + .5) / s * 2 - 1, (y + .5) / s * 2 - 1)); d.set([255, 255, 255, a * 255], (y * s + x) * 4); } const t = new THREE.DataTexture(d, s, s); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const tile = sdf((x, y) => { const q = [Math.abs(x) - .76, Math.abs(y) - .76]; return .5 - (Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(...q), 0) - .1) * 9; });
  const dot = sdf((x, y) => (.62 - Math.hypot(x, y)) * 12), halo = sdf((x, y) => (.92 - Math.hypot(x, y)) * 12);
  const plane = new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), items = new Map();
  const mk = (map, color, size, y, order) => { const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map, color: new THREE.Color(color).multiplyScalar(1.15), transparent: true, depthWrite: false, opacity: 0 })); m.position.y = y; m.scale.setScalar(size); m.renderOrder = order; world.scene.add(m); return m; };
  const kinds = { last: [[tile, '#ffc23a', 1, .004, 1]], pick: [[tile, '#ffb81f', 1, .006, 2]], hit: [[tile, '#ff3b1f', 1, .008, 3]], go: [[halo, '#3a1608', .30, .008, 3], [dot, '#ffc23a', .32, .010, 4]], check: [[tile, '#ff2a2a', 1, .007, 2]], cursor: [[tile, '#ffffff', 1, .005, 2]], book: [[tile, '#14080c', 1, .0065, 2], [tile, '#b4ff2e', .84, .0075, 3]] }; // the dark edge keeps it readable on every board colour
  // seen from a low angle flat marks shrink and hide behind the pieces, so a square you can go to also gets a filled tile, glowing walls and, when there is somebody to take, an arrow over the head
  const fade = tex(4, 64, g => { const G = g.createLinearGradient(0, 0, 0, 64); G.addColorStop(0, 'rgba(255,255,255,0)'); G.addColorStop(.55, 'rgba(255,255,255,.32)'); G.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = G; g.fillRect(0, 0, 4, 64); }), arrowT = tex(96, 96, g => { g.beginPath(); g.moveTo(14, 26); g.lineTo(82, 26); g.lineTo(48, 82); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#2a0508'; g.stroke(); g.lineWidth = 7; g.strokeStyle = g.fillStyle = '#ff3b1f'; g.fill(); g.stroke(); });
  const wallG = (() => { const l = []; for (let i = 0; i < 4; i++) l.push(new THREE.PlaneGeometry(.94, 1).translate(0, .5, .47).rotateY(i * Math.PI / 2)); return merge(l); })(), LOW = { go: ['#25e4ff', .5], hit: ['#ff3b1f', .62], pick: ['#ffd23e', .34] };
  function lowSet(k) { const L = LOW[k]; if (!L) return null; const [c, h] = L, g = new THREE.Group(), col = new THREE.Color(c).multiplyScalar(1.25), flat = (color, size, y) => { const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: tile, color, transparent: true, depthWrite: false, opacity: 0 })); m.position.y = y; m.scale.setScalar(size); m.renderOrder = 3; g.add(m); return m; };
    const o = { g, h, edge: k === 'go' ? flat(new THREE.Color('#06222b'), 1, .0072) : null, fill: k === 'go' ? flat(col, .86, .0078) : null, wall: new THREE.Mesh(wallG, new THREE.MeshBasicMaterial({ map: fade, color: col, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 })), arrow: null }; o.wall.position.y = .01; o.wall.renderOrder = 5; g.add(o.wall);
    if (k === 'hit') { o.arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowT, transparent: true, depthTest: false, depthWrite: false, opacity: 0 })); o.arrow.renderOrder = 8; g.add(o.arrow); } g.visible = false; world.scene.add(g); return o; }
  const power = { last: .75, pick: .95, hit: .92, go: 1, check: .95, cursor: .5, book: .9 };
  const pool = {};
  function set(list) { // [[kind, square]]
    const keep = new Set(list.map(([k, s]) => k + s));
    for (const [id, o] of items) if (!keep.has(id)) o.on = 0;
    for (const [k, s] of list) {
      const id = k + s; let o = items.get(id);
      if (!o) { const ms = (pool[k] ||= []).pop() || Object.assign(kinds[k].map(a => mk(...a)), { low: lowSet(k) }), p = squarePos(s); for (const m of ms) m.position.set(p.x, m.position.y, p.z); if (ms.low) ms.low.g.position.set(p.x, 0, p.z); o = { k, s, ms, v: 0 }; items.set(id, o); }
      o.on = 1;
    }
  }
  const smokeT = tex(128, 128, g => { for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283, d = Math.random() ** .7 * 36, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * .8, r = 8 + Math.random() * 15, G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, 'rgba(240,236,228,.3)'); G.addColorStop(1, 'rgba(240,236,228,0)'); g.fillStyle = G; g.fillRect(0, 0, 128, 128); } });
  const puffs = [...Array(12)].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.renderOrder = 6; world.scene.add(s); return s; });
  let smoke = null;
  const poof = p => { smoke = { x: 0, p: p.clone(), d: puffs.map((_, i) => [i / 12 * 6.283 + Math.random() * .5, .35 + Math.random() * .6, .7 + Math.random() * .6, Math.random() * 6]) }; };
  const eye = V(0, 0, 0);
  function update(t, dt, heads) {
    world.cam.getWorldDirection(eye); const low = clamp((1.32 - Math.asin(clamp(-eye.y, -1, 1))) / .22);
    for (const [id, o] of items) {
      o.v += (o.on - o.v) * (1 - Math.exp(-dt * 18));
      const pulse = o.k === 'check' ? .85 + .15 * Math.sin(t * 8) : 1; for (const m of o.ms) { m.material.opacity = o.v * power[o.k] * pulse; m.visible = o.v > .01; }
      const L = o.ms.low; if (L) { const v = o.v * low, beat = calm ? 1 : .86 + .14 * Math.sin(t * 4.5); L.g.visible = v > .01; if (L.edge) { L.edge.material.opacity = .8 * v; L.fill.material.opacity = .72 * v * beat; for (const m of o.ms) m.material.opacity *= 1 - low; } L.wall.material.opacity = (o.k === 'pick' ? .7 : .95) * v * beat; L.wall.scale.y = L.h * (.4 + .6 * o.v) * (.94 + .06 * beat);
        if (L.arrow) { L.arrow.material.opacity = v; L.arrow.scale.setScalar(.42 * (.6 + .4 * o.v)); L.arrow.position.y = (heads?.(o.s) || 1) + .42 + (calm ? 0 : .09 * Math.sin(t * 6)); } }
      if (o.k === 'book') o.ms[1].material.opacity *= .8 + .2 * Math.sin(t * 5);
      if (!o.on && o.v < .01) { items.delete(id); pool[o.k].push(o.ms); }
    }
    if (smoke) {
      smoke.x += dt; const x = smoke.x, e = 1 - Math.exp(-x * 4);
      puffs.forEach((s, i) => { const [a, l, k, r] = smoke.d[i]; s.visible = x < 1.1; s.position.set(smoke.p.x + Math.cos(a) * l * e, .3 + .25 * x, smoke.p.z + Math.sin(a) * l * e); s.material.rotation = r + x * .4; s.scale.setScalar(k * (.5 + .9 * e)); s.material.opacity = .85 * clamp(x / .05) * Math.pow(1 - Math.min(1, x / 1.1), 1.2); });
      if (x >= 1.1) smoke = null;
    }
  }
  return { set, update, poof };
}
