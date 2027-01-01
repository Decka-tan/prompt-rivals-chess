// The start of a duel, one camera move: the face of White, round to Black, back until both are in the picture, and a V and an S drop on the table between them.
// The V is made of the white pieces' material, the S of the black ones'.
import * as THREE from 'three';
import { V, clamp, lerp } from './world.js';
// the outlines of Anton's V and S, one letter is 1000 high and stands on 0
const V_ = '-136,0 -260,1000 -69,1000 4,320 69,1000 260,1000 136,0', S_ = '12,0 -50,4 -103,17 -147,38 -182,67 -208,105 -226,154 -237,212 -241,280 -241,376 -47,376 -47,253 -46,237 -44,223 -41,211 -37,200 -30,192 -22,186 -12,182 -1,181 12,182 22,185 30,190 37,196 41,205 44,217 46,231 47,248 46,269 45,289 42,307 38,323 33,338 26,353 17,367 7,381 -5,396 -19,411 -36,428 -54,446 -142,530 -186,578 -216,629 -235,684 -241,743 -237,802 -226,853 -208,897 -183,934 -150,963 -111,984 -66,996 -14,1000 49,996 101,982 145,960 178,928 203,887 220,837 231,778 234,709 35,709 35,777 34,786 32,795 28,802 23,808 17,813 10,816 1,818 -8,819 -19,818 -28,816 -36,812 -42,806 -47,799 -50,791 -52,782 -53,772 -52,762 -50,751 -47,739 -42,728 -35,715 -25,702 -13,688 2,672 116,564 132,547 148,530 163,513 178,495 192,477 204,456 214,435 224,412 231,386 237,359 240,328 241,295 238,230 228,172 212,121 190,78 160,44 120,20 71,5';
export const LENGTH = 5.4; const HIGH = 6.2, GROUND = -.45, FAR = -6.3, LAND = [3.62, 3.8], LEAVE = 4.75;
const solid = s => new THREE.ExtrudeGeometry(new THREE.Shape(s.split(' ').map(p => new THREE.Vector2(...p.split(',').map(n => n / 1000 * HIGH)))), { depth: .8, bevelThickness: .07, bevelSize: .07, bevelSegments: 3, curveSegments: 1 }).translate(0, 0, -.4);
const out = x => 1 - (1 - clamp(x)) ** 3, both = x => { x = clamp(x); return x < .5 ? 8 * x ** 4 : 1 - (2 - 2 * x) ** 4 / 2; };

/** M: the materials of the pieces. on: { thud(n), whoosh(), part(name) } */
export function createVersus(world, M, on) {
  let letters = null, t = -1, done = {};
  const build = () => [V_, S_].map((s, i) => { const g = new THREE.Group(), m = world.add(solid(s), (i ? M.b : M.w)[0], null, true, true, g); m.rotation.y = Math.PI / 2; g.position.set(FAR, GROUND, i ? -1.92 : 1.92); return g; });
  const once = (k, at, f) => { if (t >= at && !done[k]) { done[k] = true; f(); } };
  // where the camera is: first in front of White, then the same place seen the other way, then the picture of the table (end)
  function path(time, end, aspect) {
    const far = Math.max(1, .9 / aspect), turn = aspect > 1.2 ? .8 : .65, // a wide picture keeps room for the name beside the face
       swing = both((time - 1.3) / .62), back = both((time - 2.75) / 1.05), slide = clamp(time / 1.5) * (1 - swing) + (1 - clamp((time - 1.5) / 1.6)) * swing; // it never stands still
    const eye = V(4.7 * far, 3.45 + .3 * slide, lerp(5.9 - 6.2 * far, 6.2 * far - 5.9, swing) + (slide - .5) * .7), h = lerp(turn, Math.PI - turn, swing), look = eye.clone().add(V(-Math.sin(h) * 7.8 * far, .2 - Math.sin(Math.PI * swing) * 1.2, Math.cos(h) * 7.8 * far)); // turns on the spot, past the board
    return { eye: eye.lerp(end.eye, back), look: look.lerp(end.look, back), k: back, whip: swing > .01 && swing < .99 ? 1 : 0 };
  }
  return {
    path, get running() { return t >= 0; },
    start() { letters ||= build(); t = 0; done = {}; for (const l of letters) { l.visible = false; world.scene.add(l); } on.part('white'); },
    stop() { if (t < 0) return; t = -1; for (const l of letters) l.removeFromParent(); on.part(null); },
    update(dt) {
      if (t < 0) return; t += dt;
      once('whip', 1.34, () => { on.part(null, true); on.whoosh(); }); once('black', 1.72, () => on.part('black')); once('both', 3.2, () => on.part('both'));
      letters.forEach((l, i) => {
        const a = t - LAND[i], fall = .34, gone = t - LEAVE - i * .07; l.visible = a > -fall && gone < .7; once('thud' + i, LAND[i], () => on.thud(i));
        const wob = a > 0 ? Math.exp(-a * 7) * Math.cos(a * 26) : 1; l.position.y = GROUND + (a < 0 ? 9 * (1 - ((a + fall) / fall) ** 2) : 0);
        l.rotation.x = (i ? -1 : 1) * (a < 0 ? .16 : .1 * wob); l.scale.set(1, a > 0 ? 1 - .1 * Math.exp(-a * 11) * Math.cos(a * 30) : 1.04, 1);
        l.rotation.z = gone > 0 ? 1.75 * (gone / .5) ** 2 : 0; if (gone > .4) l.position.y -= 30 * (gone - .4) ** 2; // tips over the edge behind it
      });
      if (t > LENGTH) this.stop();
    },
  };
}
