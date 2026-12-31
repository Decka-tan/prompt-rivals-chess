// The ceremony after a cup or a league: third, second, first. A small film with its own stage, lights and camera; afterwards the stage stays behind the result.
// Everything of it lives on layer 1, so the chess table (layer 0) needs no hiding.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, clamp, lerp, smooth, mat, merge, tex, phone, FLOOR } from './world.js';
import { createMascot } from './mascot.js';

const K = .5, STEP = [{ x: 0, h: 5.2 }, { x: -6.6, h: 3.4 }, { x: 6.6, h: 2 }], LOW = .3; // K = the stage is built twice as big as it is shown, like the mascots; STEP = first, second, third
// seconds at which each part starts
export const CUE = { open: 0, third: 2.6, second: 6.8, hush: 11, first: 14, all: 18.6, end: 22.4 };
const out = x => 1 - (1 - clamp(x)) ** 3, part = (t, a, b) => clamp((t - a) / (b - a));

export function createPodium(world, model, pieces, on) {
  const stage = new THREE.Group(), cast = new Map(), gold = mat({ color: '#ffc62e', roughness: .2, metalness: .85, clearcoat: .5 }), silver = mat({ color: '#dfe4ee', roughness: .2, metalness: .9 }), bronze = mat({ color: '#c97a3c', roughness: .28, metalness: .85 }), METAL = [gold, silver, bronze];
  stage.scale.setScalar(K); stage.position.y = FLOOR; let blocks = null, crowd = null, beams, ring, bits, trophy, live = null, saved = null, W = 1, H = 1; // live = { list, t, still, said }
  const put = (g, m, x, y, z, par = stage) => world.add(g, m, V(x, y, z), true, true, par);

  function build() {
    const wood = mat({ color: '#2a1218', roughness: .34, clearcoat: .6 }); put(new THREE.CylinderGeometry(12, 12.3, .5, 96), wood, 0, .02, 0); const edge = put(new THREE.TorusGeometry(12.1, .09, 10, 120), gold, 0, .27, 0); edge.rotation.x = Math.PI / 2;
    blocks = STEP.map(({ x, h }, i) => { const g = new THREE.Group(), m = mat({ color: '#ffffff', roughness: .32, clearcoat: .6, clearcoatRoughness: .2 }); g.position.x = x; stage.add(g); put(new RoundedBoxGeometry(6.4, h, 5.6, 4, .14), m, 0, -h / 2, 0, g); put(new RoundedBoxGeometry(6.6, .22, 5.8, 3, .08), METAL[i], 0, -.08, 0, g);
      const size = Math.min(h * .82, 3.6), face = put(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ transparent: true, roughness: .3, metalness: .5, color: ['#ffc62e', '#eef1f8', '#e08a48'][i], emissive: ['#ffc62e', '#eef1f8', '#e08a48'][i], emissiveIntensity: .25, map: tex(256, 256, c => { c.fillStyle = '#fff'; c.font = '236px Anton'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 128, 138); }) }), 0, -h / 2 - .06, 2.83, g); face.castShadow = false; return { g, m, h }; });
    ring = put(new THREE.TorusGeometry(9.6, .2, 14, 120), new THREE.MeshBasicMaterial({ color: '#ffc62e' }), 0, 11.5, -6); ring.castShadow = false;
    // pawns come to watch: light ones and dark ones, on the floor in front
    crowd = ['w', 'b'].map((c, k) => { const n = phone ? 22 : 34, m = new THREE.InstancedMesh(pieces.GEO.p, pieces.M[c][0], n), e = new THREE.InstancedMesh(pieces.EYES.p[1], pieces.M[c][1], n), at = [...Array(n)].map((_, i) => { const row = (i * 7 + k * 3) % 4, a = (i + .5 + (k ? .5 : 0)) / n * 2.5 - 1.25 + Math.sin(i * 5.3 + k) * .03, r = 15.2 + row * 2.1; return { x: Math.sin(a) * r, z: Math.cos(a) * r, s: 1.9 + .35 * Math.sin(i * 9.1 + k * 2), p: i * 2.4 + k }; }); m.castShadow = false; m.frustumCulled = e.frustumCulled = false; stage.add(m, e); return { m, e, at }; });
    // searchlights: a real light plus the beam you see
    const soft = tex(8, 256, g => { const G = g.createLinearGradient(0, 0, 0, 256); G.addColorStop(0, '#fff'); G.addColorStop(.25, '#777'); G.addColorStop(1, '#000'); g.fillStyle = G; g.fillRect(0, 0, 8, 256); }), cone = new THREE.CylinderGeometry(.25, 4.4, 30, 40, 1, true).translate(0, -15, 0);
    beams = STEP.map(({ x }) => { const l = new THREE.SpotLight('#fff1dc', 0, 0, .24, .6, 0), b = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: '#ffe2b0', alphaMap: soft, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); l.position.set(x * .6, 21, 23); b.position.set(x * 1.25, 29, -3); b.renderOrder = 5; stage.add(l, l.target, b); return { l, b, x, k: 0 }; });
    // the cup
    trophy = new THREE.Group(); const lathe = new THREE.LatheGeometry([[0, 0], [.2, 0], [.2, .05], [.07, .1], [.055, .34], [.1, .39], [.24, .48], [.33, .68], [.36, .95], [.33, .95], [.29, .7], [.18, .54], [0, .5]].map(p => new THREE.Vector2(...p)), 40), ears = [-1, 1].map(s => new THREE.TorusGeometry(.17, .032, 10, 28, Math.PI * 1.15).rotateZ(s > 0 ? -Math.PI * .56 : Math.PI * .41).translate(s * .36, .74, 0));
    world.add(merge([lathe, ...ears]), gold, null, true, true, trophy); world.add(new THREE.CylinderGeometry(.25, .28, .16, 32), mat({ color: '#241015', roughness: .4 }), V(0, -.07, 0), true, true, trophy);
    // paper
    const n = phone ? 130 : 300; bits = { n, m: new THREE.InstancedMesh(new THREE.PlaneGeometry(.34, .5), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .6 }), n), l: [] }; bits.m.frustumCulled = false; stage.add(bits.m); const c = new THREE.Color(); for (let i = 0; i < n; i++) bits.m.setColorAt(i, c.set(['#ffb81f', '#fff1dc', '#25c4b8', '#e8443a', '#5a6cf0'][i % 5]));
  }
  const dummy = new THREE.Object3D();
  function shoot(k = 1) { for (let i = 0; i < bits.n * k; i++) { const s = i % 2 ? 1 : -1; bits.l[bits.l.length < bits.n ? bits.l.length : i] = { x: s * 13, y: 2 + Math.random() * 2, z: 3 + Math.random() * 3, vx: -s * (4 + Math.random() * 13), vy: 17 + Math.random() * 17, vz: (Math.random() - .55) * 9, r: Math.random() * 6.3, w: 3 + Math.random() * 7, p: Math.random() * 6.3 }; } }

  /** The body of a player on the stage: standing, without its chair. Two players can wear the same face, so n tells them apart */
  function body(id, n) {
    const key = `${id}#${n}`; if (cast.has(key)) return cast.get(key); const m = createMascot(world, model, id), g = new THREE.Group(), l = m.twin ? [m, m.twin] : [m]; for (const x of l) world.prepare(x.all); g.scale.setScalar(m.twin ? .76 : 1);
    l.forEach((b, i) => { for (const o of b.all.children) if (o !== b.root) o.visible = false; b.all.position.set(l.length > 1 ? (i ? 2.05 : -2.05) : 0, -FLOOR, 7.1); g.add(b.all); b.stand(true); }); const one = { m, g }; cast.set(key, one); return one;
  }
  const medal = i => { const g = new THREE.Group(), cloth = mat({ color: ['#c8102e', '#2f4fc4', '#2f8f5a'][i], roughness: .8 }); for (const s of [-1, 1]) { const r = world.add(new THREE.BoxGeometry(.085, .78, .02), cloth, V(s * .17, .34, -.05), true, true, g); r.rotation.set(-.22, 0, -s * .46); } const d = world.add(new THREE.CylinderGeometry(.19, .19, .05, 36), METAL[i], V(0, -.08, .03), true, true, g); d.rotation.x = Math.PI / 2; g.position.set(0, -1.98, .74); return g; };

  function start(list, still = false) {
    end(); if (!blocks) build(); const seen = {}; const s = world.lights; saved = { key: s.key.intensity, sun: s.sun.intensity, rim: s.rim.intensity, env: world.scene.environmentIntensity, fov: world.cam.fov };
    live = { t: still ? CUE.end : 0, still, over: still, done: 0, who: list.map((p, i) => { seen[p.id] = (seen[p.id] ?? -1) + 1; const b = body(p.id, seen[p.id]); blocks[i].g.add(b.g); b.g.position.set(0, .04, .1); blocks[i].m.color.set(p.color).multiplyScalar(.7); if (i) { b.medal = medal(i); b.m.root.children[0].add(b.medal); } else { trophy.position.set(0, .27, .13); trophy.rotation.set(0, 0, -Math.PI / 2); trophy.position.x = -.12; b.m.palm.add(trophy); } b.m.set('idle'); return b; }) };
    bits.l.length = 0; world.scene.add(stage); stage.traverse(o => o.layers.set(1)); world.film(film); for (const b of beams) b.k = 0; world.lite.spots = beams.map(b => b.l); if (still) shoot(.5); update(0, 0); if (!world.light) try { world.R.compile(world.scene, world.cam); } catch { /* only to be ready earlier */ }
  }
  function end() {
    if (!live) return; for (const b of live.who) { b.medal?.removeFromParent(); b.medal = null; b.g.removeFromParent(); } trophy.removeFromParent(); live = null; stage.removeFromParent(); world.film(null); world.lite.spots = null; const s = world.lights; s.key.intensity = saved.key; s.sun.intensity = saved.sun; s.rim.intensity = saved.rim; s.sky.value = 1; s.lamps(1); world.scene.environmentIntensity = saved.env; world.cam.fov = saved.fov; world.cam.updateProjectionMatrix();
  }
  const skip = () => { if (live && !live.over) { live.t = CUE.end; for (const b of blocks) b.g.visible = true; if (!bits.l.length) shoot(.6); } };

  const BEATS = [ // what happens once
    [CUE.third, 'boom', s => { s.who[2].m.set('clap'); on.kick(.5); }], [CUE.third + 1.1, 'hit', () => on.kick(.5)], [CUE.third + 2.2, null, s => s.who[2].m.set('shrug')],
    [CUE.second, 'boom', s => { s.who[1].m.set('come'); on.kick(.5); }], [CUE.second + 1.3, 'hit', s => { on.kick(.6); s.who[1].m.set('cheer'); }], [CUE.second + 3.1, null, s => s.who[1].m.set('idle')],
    [CUE.hush, 'whoosh', () => on.music(.12)], ...[...Array(7)].map((_, i) => [CUE.hush + .5 + i * .34, 'roll', null]), [CUE.first - .35, 'rise', null],
    [CUE.first, 'bang', s => { on.music(.75); s.who[0].m.set('lift'); on.kick(1.2); shoot(); }], [CUE.first + .12, 'boom', null], [CUE.first + .5, 'win', null], [CUE.first + .9, 'hit', () => on.kick(.8)],
    [CUE.all, 'whoosh', s => { s.who[1].m.set('clap'); s.who[2].m.set('clap'); shoot(.6); }], [CUE.all + 2, null, s => { s.who[1].m.set('cheer'); s.who[2].m.set('cheer'); }],
  ];
  const partOf = t => t >= CUE.all ? 'all' : t >= CUE.first ? 'first' : t >= CUE.hush ? 'hush' : t >= CUE.second ? 'second' : t >= CUE.third ? 'third' : 'open';
  let said = '';
  function update(clock, dt) {
    if (!live) { said = ''; return; } const was = live.t; live.t += dt; const t = live.t, now = live.over ? 'end' : partOf(t), L = live;
    if (!L.over) for (const [at, sound, f] of BEATS) if (was < at && t >= at || (at === 0 && !was)) { if (sound) on.play(sound); f?.(L); }
    if (now !== said) { said = now; on.part(now); } if (!L.over && t >= CUE.end) { L.over = true; L.who[0].m.set('lift'); L.who[1].m.set('cheer'); L.who[2].m.set('cheer'); on.done(); } if (L.still && L.who[0].m.mood !== 'lift') { L.who[0].m.set('lift'); L.who[1].m.set('cheer'); L.who[2].m.set('cheer'); }
    // the blocks come up with somebody on them
    const up = [out(part(t, CUE.first, CUE.first + .9)), out(part(t, CUE.second, CUE.second + 1.3)), out(part(t, CUE.third, CUE.third + 1.1))], seen = [t >= CUE.hush, t >= CUE.second, t >= CUE.third];
    blocks.forEach((b, i) => { b.g.position.y = .28 + lerp(LOW, b.h, up[i]); L.who[i].g.visible = seen[i] && (i === 0 || now !== 'hush') && (i < 2 || now !== 'second') && (!i || now !== 'first'); }); // everybody has the picture to himself until all three stand there
    // light: nearly dark, then one after the other, at last everything
    const full = smooth(part(t, CUE.first, CUE.first + .25)), hush = part(t, CUE.hush, CUE.hush + .5) * (1 - full), s = world.lights, lit = [full, t >= CUE.second ? 1 - .93 * hush : 0, t >= CUE.third ? (now === 'second' ? .35 : 1 - .93 * hush) : 0];
    s.key.intensity = lerp(.06, 1.35, full); s.sun.intensity = lerp(.03, .32, full); s.rim.intensity = lerp(now === 'hush' ? 1.1 : .55, 1.3, full); world.scene.environmentIntensity = lerp(.05, .46, full); s.sky.value = lerp(now === 'hush' || now === 'open' ? .10 : .30, .92, full); s.lamps(lerp(.35, 1, full));
    beams.forEach((b, i) => { const hunt = now === 'open' || now === 'hush' ? 1 : 0; b.k += (Math.max(lit[i], 0) - b.k) * (1 - Math.exp(-dt * 26)); if (live.still) b.k = lit[i]; b.l.intensity = b.k * lerp(4.4, 2.4, full); b.l.target.position.set(b.x, blocks[i].g.position.y + 6, 0); b.b.material.opacity = Math.max(b.k * .2, hunt * .13); const swing = Math.sin(clock * (1.1 + i * .23) + i * 2.1); b.b.rotation.z = lerp(b.x * -.008, swing * .42, hunt); b.b.rotation.x = lerp(-.1, .1 + .2 * Math.cos(clock * .9 + i), hunt); });
    ring.material.color.set('#ffc62e').multiplyScalar(lerp(.05, 1.5 + .15 * Math.sin(clock * 3), full)); ring.scale.setScalar(lerp(.86, 1, out(part(t, CUE.first, CUE.first + .8))));
    // the pawns: still at first, hopping when somebody comes up
    const joy = now === 'open' ? .12 : now === 'hush' ? .03 : now === 'third' || now === 'second' ? .5 : 1;
    for (const { m, e, at } of crowd) { at.forEach((p, i) => { const j = Math.abs(Math.sin(clock * 5.2 + p.p)); dummy.position.set(p.x, .06 + j * joy * 1.3, p.z); dummy.rotation.set(0, Math.atan2(-p.x, -p.z), Math.sin(clock * 3 + p.p) * .09 * joy); dummy.scale.set(p.s, p.s * (1 + (j - .5) * .12 * joy), p.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); dummy.translateY(pieces.EYES.p[0] * p.s); dummy.updateMatrix(); e.setMatrixAt(i, dummy.matrix); }); m.instanceMatrix.needsUpdate = e.instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < bits.n; i++) { const b = bits.l[i]; if (b) { if (b.y > .08) { b.vx *= Math.exp(-dt * 1.1); b.vz *= Math.exp(-dt * 1.1); b.vy = Math.max(-3.4, b.vy - 21 * dt); b.x += (b.vx + Math.sin(clock * 2 + b.p) * 1.2) * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.w * dt; } dummy.position.set(b.x, Math.max(.08, b.y), b.z); dummy.rotation.set(b.y > .08 ? b.r : Math.PI / 2, b.p, b.r * .6); dummy.scale.setScalar(1); } else dummy.scale.setScalar(0); dummy.updateMatrix(); bits.m.setMatrixAt(i, dummy.matrix); } bits.m.instanceMatrix.needsUpdate = true;
    L.who.forEach((b, i) => b.g.visible && b.m.update(clock + i * 1.3, dt, null));
  }

  // ---------- the camera. A shot looks at a point (stage units) and says how much must fit in the picture; ox, oy push the picture aside to leave room for the words
  const at = V(0, 0, 0); function shot(cam, x, y, z, yaw, pitch, h, w, ox = 0, oy = 0, fov = 30) { const k = Math.tan(fov * Math.PI / 360) * 2, d = Math.max(h / k, w / (k * W / H)) * K; cam.fov = fov; at.set(x * K, FLOOR + y * K, z * K); cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(d).add(at); cam.position.y = Math.max(FLOOR + .35, cam.position.y); cam.lookAt(at); cam.setViewOffset(W, H, ox * W, oy * H, W, H); }
  function film(cam, w, h, clock, shake) {
    W = w; H = h; const t = live.t, wide = W / H > 1, e = (a, b) => smooth(part(t, a, b)), top = i => blocks[i].g.position.y, l = (a, b, k) => lerp(a, b, k), now = live.over ? 'end' : partOf(t);
    if (now === 'open') { const k = part(t, 0, CUE.third); shot(cam, 0, 4.6, 0, l(-.62, -.3, k), l(.035, .07, k), l(17, 13, k), 15, 0, wide ? -.05 : 0); }
    else if (now === 'third') { const k = part(t, CUE.third, CUE.second); shot(cam, STEP[2].x, top(2) + 6.5, 0, l(.62, .28, k), l(-.09, .02, k), l(19, 17, k), 9.5, wide ? -.17 : 0, wide ? 0 : .12); }
    else if (now === 'second') { const k = e(CUE.second, CUE.hush - .6); shot(cam, STEP[1].x, top(1) + 6.5, 0, l(-.1, -.5, k), l(.62, -.03, k), l(21, 17.5, k), 9.5, wide ? .17 : 0, wide ? 0 : .12); }
    else if (now === 'hush') { const k = e(CUE.hush, CUE.first); shot(cam, 0, l(1.6, 9.4, k), 1, l(-.42, .1, k), l(.05, -.05, k), l(5.2, 7, k), 5.4); }
    else if (now === 'first') { const k = out(part(t, CUE.first, CUE.all)); shot(cam, 0, top(0) + l(9.2, 6.9, k), 0, l(.42, .06, k), l(-.13, -.10, k), l(13, 24, k), l(8.5, 12, k), 0, wide ? .10 : .13); }
    else { const k = live.still ? 1 : e(CUE.all, CUE.end), a = live.over ? Math.sin((t - CUE.end) * .16) * .3 : l(.5, 0, k), side = live.over ? live.slide = Math.min(1, (live.slide ?? (live.still ? 1 : 0)) + .02) : 0; const v = smooth(side); shot(cam, 0, 9.9, 0, a, l(.02, .08, k), wide ? l(26, 23, v) : 21, wide ? l(23, 40, v) : 21, wide ? -.21 * v : 0, wide ? 0 : l(.02, .16, v)); }
    if (shake > .01) { cam.position.y += Math.sin(clock * 83) * .07 * shake; cam.position.x += Math.sin(clock * 67 + 1) * .05 * shake; }
  }
  return { start, end, skip, update, get on() { return !!live; }, get running() { return !!live && !live.over; }, get t() { return live?.t ?? null; }, set t(v) { if (live) live.t = v; }, stage };
}
