// The light way to draw, for old phones and weak computers. The scene stays exactly the same; this file only draws it differently:
// - every shape gets a simpler copy (meshopt), about as fine as the screen can show
// - all plain things lie in one big buffer and are drawn in one go; where each of them is and its colour is read from a small table
// - light is worked out per corner, not per pixel, and there are no shadow maps, mirrors or effects. Soft spots stand in for the shadows
// Transparent things, sprites and glowing squares are few and cheap: three.js draws those as always.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

const FINE = Math.min(screen.width, screen.height) < 700 ? .02 : .009; // how far a simpler shape may be from the real one, in squares of the board
const STRIDE = 24, MAX = 1024;
const DIFFERENT = new THREE.MeshBasicMaterial({ visible: false }); // what the originals wear while the copies are drawn

// ---------- one shader for everything
const LIGHT = `
uniform vec3 keyC,rimC,skyC,dirtC,wallC;uniform float env;uniform vec4 spotP[3];uniform vec3 spotD[3];
const vec3 KEY=vec3(-.4545,.795,.3937),RIM=vec3(.4527,.3621,-.8148),BOX=vec3(-.3992,.8782,.3193);
vec3 shade(vec3 c,vec4 look,vec3 glow,vec3 n,vec3 p){ // look: gloss, metal, 1 = without light, darker towards the foot
  vec3 x;if(look.z>.5)x=c;else{
    vec3 v=normalize(cameraPosition-p),r=reflect(-v,n);float up=n.y*.5+.5,box=max(dot(r,BOX),0.),f=1.-max(dot(n,v),0.);f*=f*f;box*=box;box*=box;box*=box;
    vec3 room=mix(wallC*.45,wallC+.22,up)*env;
    vec3 soft=keyC*max(dot(n,KEY),0.)+rimC*max(dot(n,RIM),0.)+mix(dirtC,skyC,up)+room*.9;
    if(spotP[0].w+spotP[1].w+spotP[2].w>0.)for(int i=0;i<3;i++){vec3 d=normalize(spotP[i].xyz-p);soft+=vec3(1.,.88,.72)*spotP[i].w*max(dot(n,d),0.)*smoothstep(.971,.9954,dot(d,spotD[i]));} // the lamps over the podium
    vec3 shine=(vec3(1.,.93,.84)*box*2.6+mix(wallC*.5,wallC+.35,r.y*.5+.5)*(.35+f*1.6)+rimC*max(dot(r,RIM),0.)*.5)*env;
    x=mix(c*soft+shine*look.x*(.10+.5*f),c*(shine*1.5+soft*.25),look.y);
    x*=mix(1.,.45+.55*smoothstep(-.1,.75,p.y),look.w);
  }
  x=(x+glow)*.92;x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);x=clamp(mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.12),0.,1.);
  return mix(x*12.92,1.055*pow(max(x,vec3(.0001)),vec3(.41667))-.055,step(.0031308,x));}
`;
const VERTEX = `
#include <common>
#include <skinning_pars_vertex>
${LIGHT}
#ifdef HEAP
uniform highp sampler2D rows;attribute float slot;
#elif defined(ALONE)
uniform vec3 tint,glow;uniform vec4 look;uniform mat3 uvT;
#else
attribute vec4 i0,i1,i2;attribute vec4 iTint,iLook;attribute vec3 iGlow;
#endif
varying vec3 c;
#ifdef PIC
varying vec2 w;
#endif
#ifdef VEIL
varying vec2 w2;
#endif
void main(){
  #ifdef VEIL
  w2=uv;
  #endif
  #include <beginnormal_vertex>
  #include <begin_vertex>
  #ifdef ALONE
  #ifdef USE_SKINNING
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  #endif
  mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
  m=m*instanceMatrix;
  #endif
  vec3 p=(m*vec4(transformed,1.)).xyz,n=mat3(m)*objectNormal,t=tint;vec4 l=look;vec3 g=glow;
  #ifdef USE_INSTANCING_COLOR
  t*=instanceColor.rgb;
  #endif
  #else
  #ifdef HEAP
  int s=int(slot);vec4 i0=texelFetch(rows,ivec2(0,s),0),i1=texelFetch(rows,ivec2(1,s),0),i2=texelFetch(rows,ivec2(2,s),0),iTint=texelFetch(rows,ivec2(3,s),0),iLook=texelFetch(rows,ivec2(4,s),0);vec3 iGlow=texelFetch(rows,ivec2(5,s),0).rgb;
  #endif
  vec4 q=vec4(transformed,1.);vec3 p=vec3(dot(i0,q),dot(i1,q),dot(i2,q)),n=vec3(dot(i0.xyz,objectNormal),dot(i1.xyz,objectNormal),dot(i2.xyz,objectNormal)),t=iTint.rgb,g=iGlow;vec4 l=iLook;
  #endif
  #ifdef PAINTED
  t*=color.rgb;
  #endif
  #ifdef TWO
  if(dot(n,cameraPosition-p)<0.)n=-n;
  #endif
  c=shade(t,l,g,normalize(n+vec3(0.,1e-5,0.)),p);
  #ifdef PIC
  #ifdef ALONE
  w=(uvT*vec3(uv,1.)).xy;
  #else
  w=uv*vec2(iTint.a);
  #endif
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const PIXEL = `
varying vec3 c;uniform float opacity;
#ifdef PIC
varying vec2 w;uniform sampler2D pic;
#endif
#ifdef VEIL
uniform sampler2D veil;varying vec2 w2;
#endif
void main(){vec4 x=vec4(c,opacity);
  #ifdef VEIL
  x.a*=texture2D(veil,w2).g;
  #endif
  #ifdef PIC
  vec4 t=texture2D(pic,w);x*=vec4(PICTURE,t.a);
  #endif
  gl_FragColor=x;}`;

export function createLite(R, scene, cam, lights, smooth) { // smooth = there is a graphics card: edges are smoothed
  const U = { keyC: { value: new THREE.Color() }, rimC: { value: new THREE.Color() }, skyC: { value: new THREE.Color() }, dirtC: { value: new THREE.Color() }, wallC: { value: new THREE.Color('#5b1a10') }, env: { value: 1 }, spotP: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, spotD: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 1, 0)) } }; let spotsOn = null;
  const make = (alone, { heap, pic, veil, side = THREE.FrontSide, painted, clear, skin }) => new THREE.ShaderMaterial({ uniforms: { ...U, opacity: { value: 1 }, ...(pic && { pic: { value: pic } }), ...(veil && { veil: { value: veil } }), ...(heap && { rows: { value: heap } }), ...(alone && { tint: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, look: { value: new THREE.Vector4() }, uvT: { value: new THREE.Matrix3() } }) },
    defines: { ...(alone && { ALONE: 1 }), ...(heap && { HEAP: 1 }), ...(pic && { PIC: 1, PICTURE: pic.colorSpace === THREE.SRGBColorSpace ? 'pow(t.rgb,vec3(.4545))' : 't.rgb' }), ...(veil && { VEIL: 1 }), ...(painted && { PAINTED: 1 }), ...(side === THREE.DoubleSide && { TWO: 1 }) }, vertexShader: VERTEX, fragmentShader: PIXEL, side, vertexColors: !!painted, transparent: !!clear, depthWrite: !clear, toneMapped: false });

  // ---------- simpler shapes, made the first time a shape is seen
  let ready = false; MeshoptSimplifier.ready.then(() => { ready = true; }); const simple = new WeakMap();
  const plainOf = new WeakMap();
  const index = g => { if (g.index) return g.index.array; const a = new Uint32Array(g.attributes.position.count); for (let i = 0; i < a.length; i++) a[i] = i; return a; };
  /** Which corners are the same? list = the numbers that must agree, per corner. Gives every corner the number of its place, and one corner for each place */
  function weld(n, list) {
    const K = list.length, Q = new Int32Array(n * K); list.forEach(([a, k], c) => { const d = a.array, s = a.itemSize, m = a.normalized ? 40 : 4000; for (let i = 0; i < n; i++) Q[i * K + c] = Math.round(d[i * s + k] * m); });
    let size = 64; while (size < n * 2) size *= 2; const slots = new Int32Array(size).fill(-1), to = new Uint32Array(n), first = [];
    for (let i = 0; i < n; i++) { let h = 7; for (let c = 0; c < K; c++) h = Math.imul(h ^ Q[i * K + c], 0x5bd1e995) ^ (h >>> 13); h = (h ^ (h >>> 15)) & (size - 1);
      for (;;) { const v = slots[h]; if (v < 0) { slots[h] = to[i] = first.length; first.push(i); break; } const o = first[v] * K; let c = 0; while (c < K && Q[o + c] === Q[i * K + c]) c++; if (c === K) { to[i] = v; break; } h = (h + 1) & (size - 1); } }
    return { to, first };
  }
  function simpler(g, scale, full, m) {
    const P = g.attributes.position, O = g.attributes.normal, T = full && g.attributes.uv, C = full && g.attributes.color, n = P.count, xyz = [[P, 0], [P, 1], [P, 2]], places = weld(n, xyz), { to, first } = T || C ? weld(n, [...xyz, ...(T ? [[T, 0], [T, 1]] : []), ...(C ? [[C, 0], [C, 1], [C, 2]] : [])]) : places;
    const src = index(g), ix = new Uint32Array(src.length); for (let i = 0; i < ix.length; i++) ix[i] = to[src[i]]; const pos = new Float32Array(first.length * 3), at = P.array, ps = P.itemSize; for (let i = 0; i < first.length; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = at[first[i] * ps + k];
    const groups = g.groups.length ? g.groups : [{ start: 0, count: ix.length, materialIndex: 0 }], parts = [], tri = [], far = FINE / scale * (m.vertexColors ? .1 : g.userData.fine || 1); // painted corners must stay where the paint changes
    for (const p of groups) { const [less] = MeshoptSimplifier.simplify(ix.slice(p.start, Math.min(ix.length, p.start + p.count)), pos, 3, 0, far, ['ErrorAbsolute']); parts.push({ start: tri.length, count: less.length, materialIndex: p.materialIndex }); for (const v of less) tri.push(v); }
    // every corner takes the old normal of its place that fits the new face best: round things stay round, edges stay sharp
    const head = new Int32Array(places.first.length).fill(-1), next = new Int32Array(n), N = O?.array, ns = O?.itemSize, one = O?.normalized ? 1 / 127 : 1; for (let i = 0; i < n; i++) { next[i] = head[places.to[i]]; head[places.to[i]] = i; }
    const known = new Map(), from = [], normals = [], out = new Uint32Array(tri.length);
    for (let f = 0; f < tri.length; f += 3) {
      const a = tri[f] * 3, b = tri[f + 1] * 3, c = tri[f + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]; let fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
      for (let k = 0; k < 3; k++) {
        const v = tri[f + k]; let x = fx, y = fy, z = fz, best = -2; if (N && !m.flatShading) for (let o = head[places.to[first[v]]]; o >= 0; o = next[o]) { const p = N[o * ns] * one, q = N[o * ns + 1] * one, r = N[o * ns + 2] * one, d = p * fx + q * fy + r * fz; if (d > best) { best = d; x = p; y = q; z = r; } }
        const id = ((v * 41 + Math.round(x * 20) + 20) * 41 + Math.round(y * 20) + 20) * 41 + Math.round(z * 20) + 20; let w = known.get(id); if (w === undefined) { w = from.length; known.set(id, w); from.push(first[v]); normals.push(Math.round(x * 127), Math.round(y * 127), Math.round(z * 127)); } out[f + k] = w;
      }
    }
    const s = new THREE.BufferGeometry(); for (const [name, t] of Object.entries(g.attributes)) { if (name === 'normal' || (!full && (name === 'uv' || name === 'color'))) continue; const k = t.itemSize, d = new t.array.constructor(from.length * k); for (let i = 0; i < from.length; i++) for (let j = 0; j < k; j++) d[i * k + j] = t.array[from[i] * k + j]; s.setAttribute(name, new THREE.BufferAttribute(d, k, t.normalized)); }
    s.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(normals), 3, true)); s.setIndex(new THREE.BufferAttribute(from.length < 65536 ? new Uint16Array(out) : out, 1)); if (g.groups.length) s.groups = parts; return s;
  }
  let until = 0, waiting = false; const ahead = []; // a new mascot has a hundred shapes: a few in every frame, or the game would stop for a moment
  function shape(g, scale, m) { // null = not yet, there was no time left in this frame
    const full = !!(m.map || m.alphaMap || m.vertexColors), known = full ? simple : plainOf, had = known.get(g); if (had) return had; if (g.userData.lite) { known.set(g, g.userData.lite); return g.userData.lite; }
    if (!ready) return g; const tris = (g.index ? g.index.count : g.attributes.position.count) / 3; if (tris < 40 || g.attributes.position.isInterleavedBufferAttribute) { known.set(g, g); return g; }
    if (performance.now() > until) { waiting = true; return null; }
    const s = simpler(g, scale, full, m); known.set(g, s); g.addEventListener('dispose', () => s.dispose()); return s;
  }

  // ---------- the heap: every plain thing has its corners here, with the number of its row in the table
  const ROWS = 1024, table = new Float32Array(ROWS * STRIDE), rows = new THREE.DataTexture(table, STRIDE / 4, ROWS, THREE.RGBAFormat, THREE.FloatType), free = Array.from({ length: ROWS }, (_, i) => ROWS - 1 - i); let used = 0, turnNo = 0;
  const group = new THREE.Group(); group.matrixAutoUpdate = false; group.layers.enable(1);
  function createHeap(side) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), make(false, { heap: rows, side, painted: true })), all = new Set(), of = new WeakMap(); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.layers.enable(1); mesh.userData.copy = true; group.add(mesh);
    let V = 0, I = 0, v = 0, dirty = true, shown = 0; const A = {};
    const drop = e => { all.delete(e); free.push(e.row); const l = of.get(e.o); if (l && l[e.part] === e) delete l[e.part]; };
    function write(e) { // copies the corners of one thing to its place
      const g = e.g.attributes, P = g.position.array, ps = g.position.itemSize, N = g.normal?.array, ns = g.normal?.itemSize, one = g.normal?.normalized ? 1 : 127, C = g.color?.array, cs = g.color?.itemSize, paint = e.m.userData.paint, n = g.position.count, p = A.position.array, q = A.normal.array, r = A.color.array, t = A.slot.array; e.at = v; e.n = n;
      for (let i = 0; i < n; i++) { const j = v + i, x = i * ps, w = j * 4; p[j * 3] = P[x]; p[j * 3 + 1] = P[x + 1]; p[j * 3 + 2] = P[x + 2]; if (N) { q[w] = N[i * ns] * one; q[w + 1] = N[i * ns + 1] * one; q[w + 2] = N[i * ns + 2] * one; }
        if (paint) { const c = paint(P[x], P[x + 1], P[x + 2], e.m.color); r[w] = c[0] * 255; r[w + 1] = c[1] * 255; r[w + 2] = c[2] * 255; } else if (C) { r[w] = C[i * cs] * 255; r[w + 1] = C[i * cs + 1] * 255; r[w + 2] = C[i * cs + 2] * 255; } else r[w] = r[w + 1] = r[w + 2] = 255; t[j] = e.row; }
      for (const [k, a] of Object.entries(A)) { a.addUpdateRange(v * a.itemSize, n * a.itemSize); a.needsUpdate = true; } v += n;
    }
    function grow(need) { // everything anew: without what was not seen for a while, and with more room when it is still too small
      for (const e of [...all]) if (turnNo - e.seen > 240) drop(e); let sum = need; for (const e of all) sum += e.n; V = Math.max(4096, Math.ceil(sum * 1.6)); const g = new THREE.BufferGeometry(); mesh.geometry.dispose(); mesh.geometry = g;
      A.position = new THREE.BufferAttribute(new Float32Array(V * 3), 3); A.normal = new THREE.BufferAttribute(new Int8Array(V * 4), 4, true); A.color = new THREE.BufferAttribute(new Uint8Array(V * 4), 4, true); A.slot = new THREE.BufferAttribute(new Uint16Array(V), 1); for (const k in A) g.setAttribute(k, A[k]); I = 0; v = 0; for (const e of all) write(e); for (const k in A) A[k].clearUpdateRanges(); dirty = true;
    }
    return {
      mesh, start() { shown = 0; },
      /** the row of the table for this thing, or -1 when there is no room */
      row(o, part, g, m) {
        let l = of.get(o); if (!l) of.set(o, l = []); let e = l[part]; if (e && e.g !== g) { drop(e); e = null; dirty = true; }
        if (!e) { if (!free.length) return -1; e = l[part] = { o, part, g, m, row: free.pop(), at: 0, n: g.attributes.position.count, seen: -9, on: false }; if (v + e.n > V) { grow(e.n); } all.add(e); write(e); used = Math.max(used, e.row + 1); }
        if (e.seen !== turnNo) { e.seen = turnNo; shown++; if (!e.on) { e.on = true; dirty = true; } } return e.row;
      },
      /** which corners are drawn changes only when something comes or goes */
      finish() {
        let on = 0; if (!dirty) { for (const e of all) if (e.on) on++; if (on === shown) { mesh.visible = shown > 0; return; } } dirty = false;
        let n = 0; for (const e of all) { e.on = e.seen === turnNo; if (e.on) { const p = e.part >= 0 && e.g.groups[e.part]; e.from = p ? p.start : 0; e.count = p ? p.count : e.g.index ? e.g.index.count : e.n; n += e.count; } }
        if (n > I) { I = Math.ceil(n * 1.5); mesh.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); } const ix = mesh.geometry.index, d = ix?.array; let j = 0;
        for (const e of all) if (e.on) { const s = e.g.index?.array; for (let i = e.from, m = e.from + e.count; i < m; i++) d[j++] = e.at + (s ? s[i] : i); }
        if (ix) { ix.clearUpdateRanges(); ix.addUpdateRange(0, n); ix.needsUpdate = true; } mesh.geometry.setDrawRange(0, n); mesh.visible = n > 0;
      },
    };
  }
  const solid = createHeap(THREE.FrontSide), thin = createHeap(THREE.DoubleSide);

  // ---------- things with a picture on them, one batch per shape: all of them read their places from one buffer
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(MAX * STRIDE), STRIDE), data = buffer.array, batches = new Map(), kinds = new Map(); buffer.setUsage(THREE.DynamicDrawUsage); let top = 0, full = false;
  const kindOf = m => { const k = `${m.map ? m.map.uuid : ''}${m.side}${m.vertexColors}`; let v = kinds.get(k); if (!v) kinds.set(k, v = make(false, { pic: m.map, side: m.side, painted: m.vertexColors })); return v; };
  function batch(g, part, m, room) {
    const kind = kindOf(m), key = g.id + '/' + part + '/' + kind.id; let b = batches.get(key); if (b && b.n < b.room) return b;
    if (b) { room = b.room * 2; b.mesh.removeFromParent(); b.mesh.geometry.dispose(); } if (top + room > MAX) { full = true; return null; }
    const i = new THREE.InstancedBufferGeometry(); i.index = g.index; for (const n in g.attributes) i.setAttribute(n, g.attributes[n]); if (part >= 0) { const p = g.groups[part]; i.setDrawRange(p.start, p.count); }
    const start = top * STRIDE; [['i0', 4, 0], ['i1', 4, 4], ['i2', 4, 8], ['iTint', 4, 12], ['iLook', 4, 16], ['iGlow', 3, 20]].forEach(([n, s, o]) => i.setAttribute(n, new THREE.InterleavedBufferAttribute(buffer, s, start + o)));
    const mesh = new THREE.Mesh(i, kind); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.layers.enable(1); mesh.userData.copy = true; group.add(mesh); const old = b; b = { mesh, geo: i, start: top, room, n: 0, idle: 0 }; top += room; batches.set(key, b);
    if (old) { data.copyWithin(b.start * STRIDE, old.start * STRIDE, (old.start + old.n) * STRIDE); b.n = old.n; } return b;
  }
  function clear() { for (const b of batches.values()) { b.mesh.removeFromParent(); b.geo.dispose(); } batches.clear(); top = 0; full = false; }
  const WHITE = new THREE.Color(1, 1, 1), BLACK = new THREE.Color(0, 0, 0);
  const lookOf = m => { const flat = m.isMeshBasicMaterial; return [flat ? 0 : Math.min(1, (1 - (m.roughness ?? 1)) * .8 + (m.clearcoat || 0) * .5) * (m.map ? .22 : 1), m.metalness || 0, flat ? 1 : 0]; }; // big flat wooden things get little shine: it would be smeared from corner to corner

  // ---------- things that are drawn on their own: bodies with bones, see-through things with light on them, confetti
  const alone = new WeakMap(), swapped = [];
  function substitute(o, m) {
    let s = alone.get(m); if (!s) { alone.set(m, s = make(true, { pic: m.map, veil: m.alphaMap, side: m.side, painted: m.vertexColors, clear: m.transparent })); s.polygonOffset = m.polygonOffset; s.polygonOffsetFactor = m.polygonOffsetFactor; s.depthTest = m.depthTest; s.depthWrite = m.depthWrite; }
    const u = s.uniforms, [a, b, c] = lookOf(m); u.tint.value.copy(m.color || WHITE); u.glow.value.copy(m.emissive || BLACK).multiplyScalar(m.emissiveIntensity ?? 1); u.look.value.set(a, b, c, 0); u.opacity.value = m.opacity; const p = m.map; if (p) { if (p.matrixAutoUpdate) p.updateMatrix(); u.uvT.value.copy(p.matrix); u.pic.value = p; } if (m.alphaMap) u.veil.value = m.alphaMap; return s;
  }

  // ---------- soft spots under the pieces
  const spotT = (() => { const n = 32, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot((x + .5) / n * 2 - 1, (y + .5) / n * 2 - 1), a = Math.max(0, 1 - r); d.set([0, 0, 0, 255 * a * a * (3 - 2 * a)], (y * n + x) * 4); } const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const spots = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spotT, transparent: true, depthWrite: false, opacity: .62, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1 }), 96); spots.frustumCulled = false; spots.renderOrder = .4; group.add(spots);

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), at = new THREE.Vector3(), s3 = new THREE.Vector3(); let on = false, casters = () => [];
  const info = [0, 0];
  function put(data, i, e, m, foot) {
    const c = m.userData.paint ? WHITE : m.color || WHITE, g = m.emissive, k = g ? m.emissiveIntensity ?? 1 : 0;
    data[i] = e[0]; data[i + 1] = e[4]; data[i + 2] = e[8]; data[i + 3] = e[12]; data[i + 4] = e[1]; data[i + 5] = e[5]; data[i + 6] = e[9]; data[i + 7] = e[13]; data[i + 8] = e[2]; data[i + 9] = e[6]; data[i + 10] = e[10]; data[i + 11] = e[14];
    data[i + 12] = c.r; data[i + 13] = c.g; data[i + 14] = c.b; data[i + 15] = m.map ? m.map.repeat.x : 1; const flat = m.isMeshBasicMaterial; data[i + 16] = flat ? 0 : Math.min(1, (1 - (m.roughness ?? 1)) * .8 + (m.clearcoat || 0) * .5) * (m.map ? .22 : 1); data[i + 17] = m.metalness || 0; data[i + 18] = flat ? 1 : 0; data[i + 19] = foot;
    data[i + 20] = g ? g.r * k : 0; data[i + 21] = g ? g.g * k : 0; data[i + 22] = g ? g.b * k : 0;
  }
  function lay(o, g, part, m, e, foot) {
    if (m.map) { const b = batch(g, part, m, 4); if (b) put(data, (b.start + b.n++) * STRIDE, e, m, foot); return !!b; }
    const turned = e[0] * (e[5] * e[10] - e[6] * e[9]) - e[4] * (e[1] * e[10] - e[2] * e[9]) + e[8] * (e[1] * e[6] - e[2] * e[5]) < 0, r = (m.side === THREE.DoubleSide || turned ? thin : solid).row(o, part, g, m); if (r >= 0) put(table, r * STRIDE, e, m, foot); return r >= 0; // a mirrored thing has its corners the other way round
  }
  function gather(o, foot) {
    if (!o.visible || o === group) return; if (o.userData.foot) foot = 1;
    if (o.isMesh && o.layers.test(cam.layers) && !o.userData.copy) {
      const m = o.material, one = Array.isArray(m) ? m[0] : m;
      if (o.userData.skip) { swapped.push(o, m, null); o.material = DIFFERENT; }
      else if (!one.isShaderMaterial) {
        const lit = !one.isMeshBasicMaterial;
        if (o.isSkinnedMesh || o.isInstancedMesh || one.transparent || one.alphaMap) { if (lit) { if (o.isSkinnedMesh || o.isInstancedMesh) { const g = shape(o.geometry, o.isSkinnedMesh ? 2.1 : 1, one); if (!g) { swapped.push(o, m, null); o.material = DIFFERENT; return kids(o, foot); } if (g !== o.geometry) { swapped.push(o, m, o.geometry); o.geometry = g; o.material = substitute(o, one); return kids(o, foot); } } swapped.push(o, m, null); o.material = substitute(o, one); } }
        else {
          const e = o.matrixWorld.elements, g = shape(o.geometry, Math.hypot(e[0], e[1], e[2]) || 1, one); let ok = true;
          if (!g) ok = true; else if (Array.isArray(m) && g.groups.length) { for (let i = 0; i < g.groups.length; i++) { const x = m[g.groups[i].materialIndex || 0], b = x && lay(o, g, i, x, e, foot); } } else ok = lay(o, g, -1, one, e, foot);
          if (ok) { swapped.push(o, m, null); o.material = DIFFERENT; }
        }
      }
    }
    kids(o, foot);
  }
  function kids(o, foot) { const c = o.children; for (let i = 0; i < c.length; i++) gather(c[i], foot); }

  // ---------- the room (table, board, floor, sky) is drawn once and kept. While the camera rests only what lives is drawn again
  const room = new Set(), film = smooth ? new THREE.WebGLRenderTarget(4, 4, { samples: 4 }) : null, kept = new THREE.WebGLRenderTarget(4, 4, { samples: smooth ? 4 : 0 }), hidden = [], seen = new Float64Array(32), had = new Float64Array(32), size = new THREE.Vector2(); for (const t of [film, kept]) if (t) { t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; t.isXRRenderTarget = true; } // = "goes to the screen as it is": same colours as drawn straight to the screen
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: kept.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){gl_FragColor=vec4(texture2D(t,u).rgb,1.);}' })); back.frustumCulled = false; back.renderOrder = -100; back.visible = false; back.userData.copy = true; group.add(back);
  const block = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false })); block.frustumCulled = false; block.renderOrder = -99; block.visible = false; block.userData.copy = true; group.add(block); // the table without colour: hides what is behind and under it
  let fresh = false, rests = 0;
  /** Compares the camera and the light with what they were: 0 = the same */
  const same = a => { const p = cam.matrixWorld.elements, q = cam.projectionMatrix.elements; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - p[i]) > .0012 || Math.abs(a[i + 16] - q[i]) > .0004) return false; return true; }, note = a => { a.set(cam.matrixWorld.elements); a.set(cam.projectionMatrix.elements, 16); };
  const hide = inside => { for (const o of scene.children) if (o.visible && o !== group && room.has(o) === inside) { hidden.push(o); o.visible = false; } }, unhide = () => { for (const o of hidden) o.visible = true; hidden.length = 0; };

  const G = R.getContext(), S = R.state;
  function sendRows() { // straight to the graphics card: three.js would send the whole table, or one call for every row
    if (!R.properties.get(rows).__webglTexture) { rows.needsUpdate = true; R.initTexture(rows); return; } if (!used) return;
    S.activeTexture(G.TEXTURE0); S.bindTexture(G.TEXTURE_2D, R.properties.get(rows).__webglTexture); S.pixelStorei(G.UNPACK_FLIP_Y_WEBGL, false); S.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); S.pixelStorei(G.UNPACK_ALIGNMENT, 4); G.texSubImage2D(G.TEXTURE_2D, 0, 0, 0, STRIDE / 4, used, G.RGBA, G.FLOAT, table);
  }
  function show() { const { x, y } = size; S.bindFramebuffer(G.READ_FRAMEBUFFER, R.properties.get(film).__webglFramebuffer); S.bindFramebuffer(G.DRAW_FRAMEBUFFER, null); G.blitFramebuffer(0, 0, x, y, 0, 0, x, y, G.COLOR_BUFFER_BIT, G.NEAREST); R.setRenderTarget(null); }
  /** Shapes of somebody who will come soon */
  const prepare = all => all.traverse(o => { if (o.isMesh && !Array.isArray(o.material) || o.isMesh && o.material[0]) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m.isShaderMaterial && !m.transparent) ahead.push([o, m]); } });
  function pass(target, live) {
    for (const b of batches.values()) b.n = 0; swapped.length = 0; turnNo++; solid.start(); thin.start(); kids(scene, 0); solid.finish(); thin.finish(); sendRows();
    for (const b of batches.values()) { b.mesh.visible = b.n > 0; b.geo.instanceCount = b.n; } buffer.clearUpdateRanges(); buffer.addUpdateRange(0, top * STRIDE); buffer.needsUpdate = true;
    let n = 0; if (live) for (const p of casters()) { if (n >= 96 || p.size < .05) continue; const w = p.root.position, h = Math.max(0, p.hop + p.liftNow), f = Math.max(0, 1 - h * .4) * Math.min(1.2, p.size) * p.fat; if (f < .05) continue; at.set(w.x + .13 + h * .4, .003, w.z - .09 - h * .3); m4.compose(at, q4, s3.set(1.25 * f, 1, 1.12 * f)); spots.setMatrixAt(n++, m4); } spots.count = n; spots.visible = n > 0; spots.instanceMatrix.needsUpdate = true;
    R.setRenderTarget(target); try { R.render(scene, cam); } finally { for (let i = 0; i < swapped.length;) { const o = swapped[i++]; o.material = swapped[i++]; const g = swapped[i++]; if (g) o.geometry = g; } }
  }
  /** Works out where everything is, without what is hidden: that is most of the props */
  function settle(o) {
    if (!o.visible) return; if (o.isSkinnedMesh || o.isBone) { o.updateMatrixWorld(true); return; }
    if (o.matrixAutoUpdate) o.updateMatrix(); if (o.parent === scene) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); const c = o.children; for (let i = 0; i < c.length; i++) settle(c[i]);
  }
  function draw() {
    if (!on) { scene.add(group); on = true; fresh = false; } if (full) { clear(); fresh = false; }
    const { key, rim, sun } = lights, k = 1 / Math.PI; U.keyC.value.copy(key.color).multiplyScalar(key.intensity * k); U.rimC.value.copy(rim.color).multiplyScalar(rim.intensity * k); U.skyC.value.copy(sun.color).multiplyScalar(sun.intensity * k); U.dirtC.value.copy(sun.groundColor).multiplyScalar(sun.intensity * k); U.env.value = scene.environmentIntensity / .62;
    for (const o of scene.children) if (!(fresh && room.has(o))) settle(o); const auto = scene.matrixWorldAutoUpdate, table = cam.layers.isEnabled(0); scene.matrixWorldAutoUpdate = false;
    if (spotsOn) spotsOn.forEach((l, i) => { l.updateWorldMatrix(true, false); l.target.updateWorldMatrix(true, false); at.setFromMatrixPosition(l.matrixWorld); U.spotP.value[i].set(at.x, at.y, at.z, l.intensity * k); U.spotD.value[i].copy(at).sub(s3.setFromMatrixPosition(l.target.matrixWorld)).normalize(); });
    R.getDrawingBufferSize(size); if (film && (film.width !== size.x || film.height !== size.y)) film.setSize(size.x, size.y);
    until = performance.now() + 7; if (waiting) rests = 0; waiting = false;
    if (fresh && !(table && same(had))) fresh = false; rests = ready && table && same(seen) ? rests + 1 : 0; note(seen);
    try {
      if (!fresh && rests > 2) { if (kept.width !== size.x || kept.height !== size.y) kept.setSize(size.x, size.y); hide(false); back.visible = block.visible = false; pass(kept, false); unhide(); note(had); fresh = true; }
      back.visible = block.visible = fresh; if (fresh) hide(true); pass(film, table);
    } finally { unhide(); scene.matrixWorldAutoUpdate = auto; } info[0] = R.info.render.calls; info[1] = R.info.render.triangles; if (film) show();
    while (ahead.length && performance.now() < until) { const [o, m] = ahead.pop(), s = o.getWorldScale(s3).x; shape(o.geometry, o.isSkinnedMesh ? 2.1 : s || 1, m); }
  }
  return { draw, info, room, prepare, set blocks(g) { block.geometry = g; }, set spots(l) { spotsOn = l; if (!l) for (const p of U.spotP.value) p.w = 0; }, stale: () => { fresh = false; rests = 0; }, get keeps() { return fresh; }, get pending() { return waiting; }, list: () => [...batches].map(([k, b]) => [b.n * (b.geo.drawRange.count === Infinity ? b.geo.index?.count || b.geo.attributes.position.count : b.geo.drawRange.count) / 3, b.n, b.geo.index?.count / 3]).sort((a, b) => b[0] - a[0]), wall: U.wallC.value, set casters(f) { casters = f; }, off() { if (on) { scene.remove(group); on = false; kept.dispose(); film?.dispose(); } }, get ready() { return ready; }, count: () => ({ batches: batches.size, slots: top }) };
}
