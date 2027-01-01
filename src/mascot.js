// The body every AI shares: how it sits, moves, taunts and carries a piece. What makes each one different is in cast.js.
// Body rig ported from videos/menteri-trap/pemain.js and kursi.js.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, mat, calm, FLOOR } from './world.js';
import { LOOK, dress } from './cast.js';
import { stanceOf, TABLE } from './stances.js';

const HAND = {
  flat: [[.12, .16], [.10, .14], [.12, .16], [.16, .2], [.1, .1]], point: [[.02, .04], [1.45, 1.5], [1.5, 1.55], [1.5, 1.55], [.75, .8]],
  fist: [[1.45, 1.5], [1.5, 1.55], [1.5, 1.55], [1.5, 1.55], [.8, .8]], open: [[-.08, .02], [-.06, .02], [-.05, .02], [-.05, .04], [-.25, -.1]],
};
// w wrist, f finger direction, n palm direction, pole elbow side, c finger curl (index, middle, ring, pinky, thumb)
const POSE = {
  table: TABLE,
  chin: { w: [.36, -1.10, .62], f: [-.32, .86, .10], n: [-.15, .12, -1], pole: [.9, -.9, .2], c: HAND.fist },
  point: { w: [.42, -1.55, 1.28], f: [-.12, -.18, 1], n: [0, -1, -.18], pole: [1, -.3, -.3], c: HAND.point },
  up: { w: [1.05, -.75, .55], f: [.22, 1, .12], n: [0, -.10, 1], pole: [1, -.8, -.2], c: HAND.open },
  cheek: { w: [.66, -.86, .52], f: [-.10, 1, -.02], n: [-1, 0, -.25], pole: [1, -.7, .3], c: HAND.flat },
  come: { w: [.66, -1.02, 1.0], f: [-.10, .42, .90], n: [-.05, .90, -.42], pole: [1, -.8, -.2], c: HAND.flat },
  wag: { w: [.80, -1.02, .86], f: [0, 1, .10], n: [0, -.10, 1], pole: [1, -.8, -.1], c: HAND.point },
  watch: { w: [.16, -1.36, .92], f: [-1, .06, .12], n: [0, -1, .15], pole: [1, -.5, .1], c: HAND.fist },
  show: { w: [.72, -.58, .98], f: [-.22, -.12, .96], n: [0, -.98, -.12], pole: [1, -.2, -.3], c: HAND.flat },
  clap: { w: [.20, -1.32, .98], f: [-.12, .62, .78], n: [-1, 0, -.12], pole: [1, -.7, -.1], c: HAND.flat },
  hang: { w: [.86, -2.42, .30], f: [.10, -1, .22], n: [-1, -.05, 0], pole: [.7, -.2, -1], c: [[.3, .35], [.34, .4], [.38, .44], [.42, .48], [.2, .2]] }, lift: { w: [1.20, -.52, .62], f: [-.12, .06, 1], n: [-1, .08, -.1], pole: [1, -.8, -.2], c: [[1.15, 1.2], [1.15, 1.2], [1.2, 1.25], [1.2, 1.3], [.7, .7]] },
  shrug: { w: [1.06, -1.42, .62], f: [.72, .16, .68], n: [0, 1, -.12], pole: [.8, -1, -.3], c: HAND.flat },
};
const LASTS = { come: 1.9, drum: 2.2, wag: 1.8, watch: 1.9, clap: 1.8, shrug: 1.7, show: 2.4 }; // short acts, then back to idle
const SIZE = 2.1, HOME = V(0, 3.86, -7.5); // so far back that no belly touches the edge of the table (z -6.2)
// standing up and leaning over the table when a square is far: the arm never gets longer
const HIP = V(0, -2.45, -.05), STAND = { bow: 1.0, rise: 3.3, fwd: 3.0 };

/** flip = he sits on the white side. Everything inside works as on the black side; only what comes in from the world is turned round. */
export function createMascot(world, model, id, flip = false) {
  const look = LOOK[id], stance = stanceOf(id), all = new THREE.Group(); world.scene.add(all); if (flip) all.rotation.y = Math.PI;
  const near = p => flip ? V(-p.x, p.y, -p.z) : p;
  const root = new THREE.Group(), body = new THREE.Group(), neck = new THREE.Group(), head = new THREE.Group();
  root.add(body); body.add(neck); neck.position.set(0, -.95, -.05); head.position.set(0, .95, .05); neck.add(head);
  const add = (g, m, par, x = 0, y = 0, z = 0) => world.add(g, m, V(x, y, z), true, true, par);
  const shirt = mat({ color: look.shirt, roughness: .75 }), glove = mat({ color: '#f3efe6', roughness: .6, clearcoat: .18, clearcoatRoughness: .5 });
  add(model.geo('kemeja'), shirt, body); add(model.geo('rompi'), mat({ color: look.vest, roughness: .5, clearcoat: .3, clearcoatRoughness: .4 }), body);

  // legs: thigh and shin with fixed lengths and a real knee, so he sits, stands and kneels without stretching. Colours from the introduction in the videos
  const THIGH = 1.0, SHIN = .8, cloth = mat({ color: look.pants, roughness: .7 }), leather = mat({ color: look.shoe, roughness: .35, clearcoat: .5 }), sole = mat({ color: '#efe6d6', roughness: .7 });
  const hips = add(new THREE.CapsuleGeometry(.36, .34, 6, 20), cloth, body, 0, -2.54, -.04); hips.rotation.z = Math.PI / 2;
  const legs = [-1, 1].map((s, i) => {
    const thigh = new THREE.Group(), shin = new THREE.Group(), foot = new THREE.Group(); root.add(thigh, shin, foot);
    const up = add(new THREE.CylinderGeometry(.235, .27, THIGH, 20), cloth, thigh, 0, THIGH / 2); up.castShadow = true; add(new THREE.SphereGeometry(.27, 18, 12), cloth, thigh); add(new THREE.SphereGeometry(.235, 18, 12), cloth, thigh, 0, THIGH);
    add(new THREE.CylinderGeometry(.215, .235, SHIN, 20), cloth, shin, 0, SHIN / 2); add(new THREE.CylinderGeometry(.13, .135, .3, 16), mat({ color: look.socks[i], roughness: .9 }), shin, 0, SHIN + .1);
    const top = add(new THREE.CapsuleGeometry(.165, .3, 8, 20), leather, foot, 0, -.27, .14); top.rotation.x = Math.PI / 2; top.scale.set(1.05, 1, .86); add(new THREE.SphereGeometry(.16, 18, 12), leather, foot, 0, -.2, -.02);
    const flat = add(new THREE.CapsuleGeometry(.175, .31, 5, 20), sole, foot, 0, -.37, .14); flat.rotation.x = Math.PI / 2; flat.scale.set(1.04, 1, .32);
    return { s, thigh, shin, foot };
  });

  // trousers and a belt over the lower edge of the shirt: at the table nobody sees that edge, on the podium everybody does
  let waist = null; function belt() {
    const g = model.geo('rompi'); g.computeBoundingBox(); const { min, max } = g.boundingBox, w = (max.x - min.x) / 2 * 1.03, d = (max.z - min.z) / 2 * 1.05, y = min.y, x = (max.x + min.x) / 2, z = (max.z + min.z) / 2; waist = new THREE.Group(); waist.position.set(x, y, z); body.add(waist);
    const round = (h, k) => { const c = new THREE.CylinderGeometry(1, .9, h, 48, 1), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = Math.hypot(p.getX(i), p.getZ(i)), f = q && q / (Math.abs(Math.cos(a)) ** 2.8 + Math.abs(Math.sin(a)) ** 2.8) ** (1 / 2.8); p.setX(i, Math.cos(a) * f * w * k); p.setZ(i, Math.sin(a) * f * d * k); } c.computeVertexNormals(); return c; };
    add(round(.36, 1), cloth, waist, 0, -.15); add(round(.13, 1.035), leather, waist, 0, .03); add(new THREE.BoxGeometry(.2, .15, .04), mat({ color: '#ffc62e', roughness: .25, metalness: .8 }), waist, 0, .03, d * 1.04);
  }

  // head, outfit and seat
  const anim = []; if (look.small) neck.scale.setScalar(look.small); dress(id.split(':')[0], { look, add, all, body, head, SIZE, HOME, FLOOR, anim, geo: model.figures });
  const twin = /^gemini(:[456])?$/.test(id) ? createMascot(world, model, id.replace('gemini', 'gemini2'), flip) : null; // Gemini always comes as twins
  if (id.startsWith('gemini2')) all.position.copy(near(V(4.6, 0, -1.6)));

  // arms
  const { U, F, fingers } = model, WL = U + F, arms = {};
  root.updateMatrixWorld(true);
  for (const side of ['r', 'l']) { // r = the mascot's right hand, on the left of the screen
    const s = side === 'r' ? 1 : -1, bones = [...Array(13)].map(() => new THREE.Bone()), ax = [], grp = new THREE.Group();
    bones[0].add(bones[1]); bones[1].position.y = U; bones[1].add(bones[2]); bones[2].position.y = F;
    fingers.forEach((q, j) => {
      const d = V((q[1][0] - q[0][0]) * s, q[1][1] - q[0][1], q[1][2] - q[0][2]); bones[2].add(bones[3 + 2 * j]); bones[3 + 2 * j].add(bones[4 + 2 * j]);
      bones[3 + 2 * j].position.set(q[0][0] * s, q[0][1] - WL, q[0][2]); bones[4 + 2 * j].position.copy(d); ax.push(d.clone().normalize().cross(j === 4 ? V(-.55 * s, 0, .8).normalize() : V(0, 0, 1)).normalize());
    });
    grp.add(bones[0]); body.add(grp); grp.position.set(-s * .52, -1.42, -.08); root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(bones);
    for (const [name, m] of [['lengan', shirt], ['tangan', glove]]) { const o = new THREE.SkinnedMesh(model.geo(name, s < 0), m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; grp.add(o); o.updateMatrixWorld(true); o.bind(sk, o.matrixWorld); }
    arms[side] = { side, bones, ax, grp, x: -s, now: structuredClone(POSE.table), want: POSE.table };
  }
  let orange = null; if (id.startsWith('qwen')) { orange = new THREE.Group(); orange.k = 0; const o = add(new THREE.SphereGeometry(.2, 24, 18), mat({ color: '#ff8a1c', roughness: .5, clearcoat: .3 }), orange); o.scale.y = .92; const leaf = add(new THREE.SphereGeometry(.09, 12, 8), mat({ color: '#3f9a34', roughness: .6 }), orange, .07, .2, 0); leaf.scale.set(1, .22, .5); orange.position.set(0, .30, .2); arms.r.bones[2].add(orange); } // rides in his right palm
  root.scale.setScalar(SIZE); root.position.copy(HOME); all.add(root);

  const m4 = new THREE.Matrix4(), basis = (y, z) => { y = y.clone().normalize(); const x = y.clone().cross(z).normalize(); return new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, y, x.clone().cross(y))); };
  function bend(A, h) {
    const s = A.x, T = V(h.w[0] * s, h.w[1], h.w[2]).sub(A.grp.position), L = Math.min(T.length(), U + F - .02), d = T.normalize(); const W = d.clone().multiplyScalar(L);
    const a = Math.acos(clamp((U * U + L * L - F * F) / (2 * U * L), -1, 1)), pole = V(h.pole[0] * s, h.pole[1], h.pole[2]), pp = pole.addScaledVector(d, -pole.dot(d)).normalize(), E = d.clone().multiplyScalar(Math.cos(a) * U).addScaledVector(pp, Math.sin(a) * U);
    const q2 = basis(V(h.f[0] * s, h.f[1], h.f[2]), V(h.n[0] * s, h.n[1], h.n[2])), back = pp.clone().negate(), q0 = basis(E, back), q1 = basis(W.sub(E), V(0, 0, 1).applyQuaternion(q2).lerp(back, .35));
    A.bones[0].quaternion.copy(q0); A.bones[1].quaternion.copy(q0.clone().invert().multiply(q1)); A.bones[2].quaternion.copy(q1.invert().multiply(q2));
    // finger bones run pinky..index, poses are written index..pinky
    [3, 2, 1, 0, 4].forEach((i, j) => { A.bones[3 + 2 * j].quaternion.setFromAxisAngle(A.ax[j], h.c[i][0]); A.bones[4 + 2 * j].quaternion.setFromAxisAngle(A.ax[j], h.c[i][1]); });
  }
  // ankles for a height 0..1: sitting with the feet under the table, standing behind it, knees up on the table edge
  const ANKLE = [[0, -3.52, 1.02, .5, 1, 0, 1], [.35, -3.52, -.12, .1, 1, 0, 1], [.75, -1.84, -.17, -1, .5, -.85, -.5], [1, -1.80, -.17, -1, .5, -.85, -.5]]; // k, y, z, pole y z, toe y z
  function walk(k, x) {
    let i = 0; while (i < 2 && k > ANKLE[i + 1][0]) i++; const a = ANKLE[i], b = ANKLE[i + 1], e = clamp((k - a[0]) / (b[0] - a[0])), [, y, z, py, pz, ty, tz] = a.map((v, j) => lerp(v, b[j], e));
    for (const l of legs) {
      const H = V(l.s * .27, -2.56, 0).applyMatrix4(body.matrix), T = V(l.s * (.30 + .1 * Math.min(1, k * 3)) + x * Math.min(1, k * 2), y, z), d = T.sub(H), L = Math.min(d.length(), THIGH + SHIN - .005); d.normalize();
      const c = Math.acos(clamp((THIGH * THIGH + L * L - SHIN * SHIN) / (2 * THIGH * L), -1, 1)), pole = V(l.s * .12, py, pz), pp = pole.addScaledVector(d, -pole.dot(d)).normalize(), knee = H.clone().addScaledVector(d, Math.cos(c) * THIGH).addScaledVector(pp, Math.sin(c) * THIGH), ankle = H.clone().addScaledVector(d, L), down = ankle.clone().sub(knee).normalize(), toe = V(l.s * .12, ty, tz);
      l.thigh.position.copy(H); l.thigh.quaternion.setFromUnitVectors(V(0, 1, 0), knee.clone().sub(H).normalize()); l.shin.position.copy(knee); l.shin.quaternion.setFromUnitVectors(V(0, 1, 0), down);
      const up = k < .4 ? V(0, 1, 0).lerp(down.clone().negate(), k * 2.5).normalize() : down.clone().negate(); l.foot.position.copy(ankle); l.foot.quaternion.copy(basis(up, toe));
    }
  }
  const ease = (a, b, q) => { for (let i = 0; i < b.length; i++) if (Array.isArray(b[i])) ease(a[i], b[i], q); else a[i] = lerp(a[i], b[i], q); };

  // ---------- the hand that really holds a piece
  // pinch point between index and thumb, measured from the fingertips of the model, relative to the wrist
  const tipOf = (j, c) => { const [p0, p1] = fingers[j].map(a => V(...a)), t = j === 4 ? V(.363, 1.662, .075) : V(.2, 1.955, .001), q0 = new THREE.Quaternion().setFromAxisAngle(arms.r.ax[j], c[0]), q1 = new THREE.Quaternion().setFromAxisAngle(arms.r.ax[j], c[1]); return t.sub(p1).applyQuaternion(q1).add(p1).sub(p0).applyQuaternion(q0).add(p0).sub(V(0, WL, 0)); };
  const GRIP = [[.42, .42], [.46, .46], [.62, .6], [.75, .7], [.38, .38]], OPEN = [[.12, .16], [.16, .2], [.4, .4], [.55, .5], [.05, .05]];
  const pinch = tipOf(3, GRIP[0]).add(tipOf(4, GRIP[4])).multiplyScalar(.5);
  const hand = { arm: arms.r, at: V(0, 0, 0), want: 0, k: 0, s: 0, x: 0, grip: 0 };
  const rootOf = p => p.clone().sub(HOME).divideScalar(SIZE);
  function stand(k, x, bow = 0) { // body rotation about the hip, plus where the hip goes
    const a = STAND.bow * k + bow, q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a); return { a, p: HIP.clone().sub(HIP.clone().applyQuaternion(q)).add(V(x, STAND.rise * Math.sin(k * Math.PI / 2), STAND.fwd * k ** 1.5).divideScalar(SIZE)) };
  }
  function wristFor(A, at, x) { // hand comes from above, turned a little toward the square
    const t = rootOf(at), yaw = clamp(Math.atan2(t.x - (A.grp.position.x + x / SIZE), t.z + .4) * .6, -.6, .6), f = V(Math.sin(yaw) * .94, -.34, Math.cos(yaw) * .94), n = V(-Math.sin(yaw) * .34, -.94, -Math.cos(yaw) * .34);
    return { w: t.sub(V(pinch.x * -A.x, pinch.y, pinch.z).applyQuaternion(basis(f, n))), f, n };
  }
  function need(A, at, x) { // how far he must stand up to touch this point, or null
    const { w } = wristFor(A, at, x);
    for (let k = 0; k <= 1.001; k += .05) { const b = stand(k, x), sh = A.grp.position.clone().applyAxisAngle(V(1, 0, 0), b.a).add(b.p); if (sh.distanceTo(w) < (U + F) * .965) return k; }
    return null;
  }
  /** Which hand, how far to stand up, and how much of the way (0..1) the hand can carry the piece. */
  const LIFT = V(0, .6, 0), needBoth = (A, p, x) => { const a = need(A, p, x), b = a === null ? null : need(A, p.clone().add(LIFT), x); return b === null ? null : Math.max(a, b); };
  function plan(from, to) {
    from = near(from); to = near(to);
    const x = clamp((from.x + to.x) * .2, -1.3, 1.3); let best = null;
    for (const A of [arms.r, arms.l]) {
      const a = needBoth(A, from, x); if (a === null) continue; let u = 0, s = a;
      for (let i = 1; i <= 20; i++) { const n = needBoth(A, from.clone().lerp(to, i / 20), x); if (n === null) break; u = i / 20; s = Math.max(s, n); }
      const cost = s + (1 - u) * 3 + ((from.x + to.x) * A.x < 0 ? .3 : 0); if (!best || cost < best.cost) best = { A, x, s, u, cost };
    }
    if (best && best.s > .48) best.s = Math.max(best.s, .95); // half up, the thighs would stay stuck in the edge of the table: then rather all the way onto it
    return best;
  }
  function reach(p, at) { Object.assign(hand, { arm: p.A, x: p.x, s: p.s, want: 1, grip: 0 }); hand.at.copy(at); }
  const free = () => { hand.want = 0; hand.grip = 0; };

  let trophy = null; const won = o => { if (trophy) all.remove(trophy); trophy = o; if (o) { o.visible = false; all.add(o); } };
  let tall = false; // standing on the podium instead of sitting at the table
  let mood = 'idle', since = 0, target = null, gab = 0; const H = { yaw: 0, pit: .1, rol: 0, y: 0, lean: 0 };
  function set(m, at = null) { if (m !== mood) since = 0; if (m === 'say') gab += 2; mood = m; target = at && near(at); if (twin) twin.set(m === 'point' || m === 'show' || m === 'think' ? 'watch' : m); }
  function update(t, dt, focus) {
    since += dt; if (since > LASTS[mood]) set('idle');
    const A = calm ? .25 : 1, f = target || (focus && near(focus)), wave = (hz, ph = 0) => Math.sin(since * hz * 6.283 + ph);
    let yaw = .10 * Math.sin(t * 1.3) * A, pit = -.30 + .05 * Math.sin(t * 1.9) * A, carried = 0, rol = .07 * Math.sin(t * 1.1) * A, y = .03 * Math.sin(t * 2.2) * A, lean = .03 * Math.sin(t * .8) * A, R = POSE.table, L = POSE.table, fast = 10;
    if (f) { yaw += clamp(Math.atan2(f.x, f.z - HOME.z), -.5, .5) * .8; }
    const pose = (p, o) => ({ ...p, ...o }), curl = (p, fn) => p.c.map((c, i) => i < 4 ? fn(i) : c);
    if (mood === 'idle' && !tall && !hand.want) { const s = stance(calm ? 0 : t); R = s.R; L = s.L; yaw += s.yaw || 0; pit += s.pit || 0; rol += s.rol || 0; lean += s.lean || 0; y += s.y || 0; if (s.hold) carried = s.hold; }
    if (tall) { R = L = POSE.hang; pit += .26; }
    if (tall && mood === 'idle') { const v = Math.sin(t * 1.4) * .04; R = pose(POSE.hang, { w: [.86 + v, -2.42, .30] }); L = pose(POSE.hang, { w: [.86 - v, -2.42, .30] }); rol += .05 * Math.sin(t * .9); }
    if (mood === 'lift') { const v = Math.abs(Math.sin(since * 5)) * .10 * A; R = pose(POSE.lift, { w: [1.20, -.52 + v, .62] }); L = POSE.up; y += v * .8; rol += .08 * Math.sin(since * 2.5) * A; pit -= .06; fast = 14; } // the winner with the cup
    if (mood === 'think') { R = POSE.chin; pit += .38; rol += .13 + .05 * Math.sin(t * 2.3) * A; lean = .1; L = pose(POSE.table, { c: curl(POSE.table, i => { const v = .1 + .5 * Math.max(0, Math.sin(t * 9 - i * .9)); return [v, v * .6]; }) }); fast = 22; }
    if (mood === 'point' && target) {
      const p = target.clone().sub(HOME).divideScalar(SIZE), w = [clamp(-p.x * .45, -.15, .95), -1.55, 1.28];
      R = { ...POSE.point, w, f: V(p.x + w[0], p.y - w[1], p.z - w[2]).normalize().multiply(V(-1, 1, 1)).toArray() }; lean = .16; pit += .34;
    }
    if (mood === 'cheer') { R = L = POSE.up; y += .10 * Math.abs(Math.sin(t * 8)) * A; rol += .14 * Math.sin(t * 8) * A; pit -= .1; }
    if (mood === 'panic') { R = L = POSE.cheek; yaw += .16 * Math.sin(t * 17) * A; pit += .05; y += .015 * Math.sin(t * 31) * A; }
    if (mood === 'lose') { pit += .62; rol += .10; y -= .06; lean = .12; }
    // taunts
    if (mood === 'come') { const v = .25 + .85 * Math.max(0, wave(1.9)); R = pose(POSE.come, { c: curl(POSE.come, () => [v, v]) }); pit += .06; rol += .14; lean = .14; fast = 26; } // "sini, maju"
    if (mood === 'drum') { L = pose(POSE.table, { c: curl(POSE.table, i => { const v = .08 + .6 * Math.max(0, wave(2, -i * .8)); return [v, v * .6]; }) }); rol -= .2; pit += .02; fast = 28; } // bored fingers
    if (mood === 'wag') { const v = wave(2.2) * .34; R = pose(POSE.wag, { f: [v, 1, .1], w: [.80 + v * .2, -1.02, .86] }); yaw += wave(2.2) * -.16; fast = 24; } // no no no
    if (mood === 'watch') { L = pose(POSE.watch, { w: [.16, -1.36 + .03 * wave(1.5), .92] }); pit += .46; yaw -= .1; } // looks at his wrist
    if (mood === 'clap') { const v = .10 + .20 * Math.abs(wave(1.6)); R = L = pose(POSE.clap, { w: [v, -1.32, .98] }); rol += .08; pit += .05; fast = 26; } // slow clap
    if (mood === 'show') { const v = wave(1.3) * .16; R = pose(POSE.show, { w: [.72 + v, -.58 + .05 * Math.abs(wave(1.3)), 1.0], c: GRIP }); rol += .16 * wave(.65); pit += .12; fast = 20; } // "ini punya lu ya?"
    if (mood === 'say') { // talks with the hands: every two seconds another gesture, the head goes along with the words
      const k = Math.floor(since / 2.1 + gab) % 5, v = wave(1.15), beat = Math.abs(wave(1.7)) * A;
      if (k === 0) R = pose(POSE.shrug, { w: [.98 + .1 * v, -1.36 + .1 * beat, .74] }); // look at this
      if (k === 1) { R = pose(POSE.wag, { f: [.22 * v, 1, .1], w: [.78 + .08 * v, -1.04 + .06 * beat, .88] }); pit += .05; } // listen
      if (k === 2) { R = pose(POSE.chin, { w: [.3, -1.42 + .03 * v, .8], f: [-.86, .4, -.1], c: HAND.flat }); rol += .1; } // me, of all people
      if (k === 3) R = L = pose(POSE.shrug, { w: [1.02 + .06 * v, -1.4 + .1 * beat, .66] }); // what can I do
      if (k === 4) { L = pose(POSE.come, { w: [.7, -1.06 + .1 * beat, 1.0] }); rol -= .08; } // and you
      pit += .1 + .09 * wave(1.7) * A; yaw += .1 * wave(.45); rol += .05 * wave(.8) * A; y += .03 * beat; lean = .05 + .04 * wave(.4); fast = 9;
    }
    if (mood === 'shrug') { R = L = POSE.shrug; rol += .22; y += .05; pit += .05; }
    // the hand that carries a piece takes over the body
    hand.k = clamp(hand.k + (hand.want ? 1 / .26 : -1 / .42) * dt); const k = smooth(hand.k), st = stand(hand.s * k, hand.x * k, 0);
    if (hand.want) { y = 0; lean = 0; rol *= .4; yaw *= .5; pit = .12; }
    const q = 1 - Math.exp(-dt * 8); H.yaw = lerp(H.yaw, yaw, q); H.pit = lerp(H.pit, pit, q); H.rol = lerp(H.rol, rol, q); H.y = lerp(H.y, y, mood === 'cheer' || mood === 'lift' ? 1 - Math.exp(-dt * 25) : q); H.lean = lerp(H.lean, lean, q);
    neck.rotation.set(H.pit - st.a * .62, H.yaw, H.rol, 'YXZ');
    const b = stand(hand.s * k, hand.x * k, H.lean * (1 - k)); body.rotation.set(b.a, H.yaw * .15 * (1 - k), H.rol * .25 * (1 - k), 'YXZ'); body.position.copy(b.p); body.position.y += H.y * (1 - k); body.position.z -= Math.max(0, H.lean) * .7 * (1 - k); /* who leans forward slides back a little */
    if (tall) body.position.y += .80; body.updateMatrix(); walk(tall ? .35 : hand.s * k, hand.x * k / SIZE); const inv = body.matrix.clone().invert(), h = 1 - Math.exp(-dt * fast);
    // a hand on the table stays on the table while the body leans, bounces or stands up
    const local = (A, w, f, n, rest) => ({ ...rest, w: w.applyMatrix4(inv).multiply(V(A.x, 1, 1)).toArray(), f: f.transformDirection(inv).multiply(V(A.x, 1, 1)).toArray(), n: n.transformDirection(inv).multiply(V(A.x, 1, 1)).toArray() });
    const own = (A, a) => V(a[0] * A.x, a[1], a[2]);
    for (let [arm, p] of [[arms.r, R], [arms.l, L]]) {
      if (p.rests) p = local(arm, own(arm, p.w), own(arm, p.f), own(arm, p.n), p);
      for (const key of ['w', 'f', 'n', 'pole', 'c']) ease(arm.now[key], p[key], h);
      let now = arm.now;
      if (arm === hand.arm && k > 0) {
        const t = wristFor(arm, near(hand.at), hand.x), g = local(arm, t.w, t.f, t.n, { pole: [1, .35, -.3], c: OPEN.map((o, i) => o.map((v, j) => lerp(v, GRIP[i][j], hand.grip))) });
        now = structuredClone(now); for (const key of ['w', 'f', 'n', 'pole', 'c']) ease(now[key], g[key], k);
      }
      bend(arm, now);
    }
    if (orange) { orange.k = lerp(orange.k, carried, 1 - Math.exp(-dt * 12)); orange.visible = orange.k > .03; orange.scale.setScalar(Math.max(.001, orange.k)); }
    if (trophy) { // the captured piece hangs from the same pinch point
      const size = mood === 'show' ? clamp(Math.min((since - .22) / .15, (LASTS.show - since) / .15)) : 0; trophy.visible = size > 0;
      if (size) { trophy.rotation.z = -wave(1.3, -.6) * .22; trophy.scale.setScalar(size); trophy.position.copy(near(held(arms.r))).add(V(0, -trophy.userData.grip * size, 0).applyEuler(trophy.rotation)); }
    }
    for (const f of anim) f(t); twin?.update(t + 1.7, dt, focus);
  }
  const held = (A = hand.arm) => { root.updateMatrixWorld(true); const m = A.bones[2]; return V(pinch.x * -A.x, pinch.y, pinch.z).applyMatrix4(m.matrixWorld); }; // for the test: where the pinch point really is
  const remove = () => { all.removeFromParent(); const shared = new Set([...Object.values(model.figures.GEO), ...Object.values(model.figures.EYES).map(e => e[1]), model.figures.mane]); all.traverse(o => { if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); if (o.material) for (const x of [o.material].flat()) x.dispose(); }); }; // for good: an avatar nobody wears any more
  const busts = () => { for (const a of [arms.r, arms.l]) a.grp.visible = false; }; // only the head and the body, for a small picture
  return { id, set, won, all, remove, busts, palm: arms.r.bones[2], stand: on => { tall = on; if (on && !waist) belt(); if (waist) waist.visible = on; }, get hasTrophy() { return !!trophy; }, update, plan, reach, free, hand, held, root, show: on => { all.visible = on; twin?.show(on); }, name: look.name, twin, get mood() { return mood; } };
}
