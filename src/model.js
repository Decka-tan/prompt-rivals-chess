// Reads the small model file made by tools/pack.mjs.
import * as THREE from 'three';
import binUrl from '../assets/model.bin?url';
import meta from '../assets/model.json';

export async function loadModel() {
  const res = await fetch(binUrl); if (!res.ok) throw Error('model ' + res.status);
  const buf = await res.arrayBuffer();
  const geo = (name, mirror = false) => {
    const { n, i, lo, hi, p, m, x, j, w } = meta.parts[name], g = new THREE.BufferGeometry();
    const ip = new Uint16Array(buf, p, n * 3), im = new Int8Array(buf, m, n * 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3), ix = new Uint16Array(buf.slice(x, x + i * 2));
    for (let k = 0; k < n * 3; k++) { const d = k % 3, s = mirror && !d ? -1 : 1; P[k] = s * (lo[d] + ip[k] / 65535 * (hi[d] - lo[d])); N[k] = s * im[k] / 127; }
    if (mirror) for (let k = 0; k < i; k += 3) { const q = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = q; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    if (j) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf.slice(j, j + n * 4)), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf.slice(w, w + n * 4)), 4, true)); }
    return g;
  };
  return { geo, U: meta.U, F: meta.F, fingers: meta.jari };
}
