// The camera of a game that is only watched (agent against agent): it cuts between shots by itself, like a broadcast.
// White always sits on the left of the picture: the camera never crosses to the other side of the table.
import { V } from './world.js';
import { LENGTH } from './versus.js';
const HALF = Math.PI / 2, box = [], both = [];
for (const x of [-4.75, 4.75]) for (const z of [-4.75, 4.75]) box.push(V(x, 0, z));
for (const x of [-2, 2]) for (const y of [1, 6.3]) for (const z of [-8.3, 8.3]) both.push(V(x, y, z));
const at = (c, v) => c === 'b' ? v : V(v.x, v.y, -v.z), turn = (c, yaw) => c === 'b' ? yaw : Math.PI - yaw; // everything is written for a look at Black
const SHOT = {
  table: () => ({ yaw: HALF, pitch: .4, look: V(0, 1, 0), pts: [...box, ...both], drift: .016, push: .05 }),
  corner: c => ({ yaw: turn(c, 1.08), pitch: .5, look: V(0, .8, 0), pts: [...box, ...both], drift: .014, push: .04 }),
  player: c => ({ yaw: turn(c, .3), pitch: .56, look: at(c, V(0, .8, -1.4)), pts: [...box, ...[-1.9, 1.9].map(x => at(c, V(x, 6.3, -6.8)))], hide: c, drift: .02, push: .04 }),
  face: c => ({ yaw: turn(c, .42), pitch: .16, look: at(c, V(0, 3.2, -5.6)), pts: [-2.9, 2.9].flatMap(x => [[6.9, -6.6], [1, -4.6]].map(([y, z]) => at(c, V(x, y, z)))), hide: c, drift: .03, push: .07 }),
  side: c => ({ yaw: turn(c, .95), pitch: .2, look: at(c, V(0, 2.9, -5.2)), pts: [-3.1, 3.1].flatMap(x => [[7, -6.6], [.8, -3.6]].map(([y, z]) => at(c, V(x, y, z)))), hide: c, drift: -.025, push: .06 }),
  two: c => ({ yaw: turn(c, 1.28), pitch: .24, look: at(c, V(0, 1.6, -1.6)), pts: [...box, ...both.map(p => V(p.x, p.y, p.z * 1.16))], drift: .016, push: .03 }),
  above: () => ({ yaw: HALF, pitch: 1.02, look: V(0, 0, 0), pts: box, drift: .01, push: .03 }),
  piece: (c, a, b) => { const m = a.clone().lerp(b, .6); return { yaw: HALF + (c === 'w' ? .45 : -.45), pitch: .5, look: m.clone().setY(.6), pts: [a, b].flatMap(p => [[-1.3, 0], [1.3, 0], [0, 2.6]].map(([d, y]) => V(p.x + d, y, p.z + d))), drift: .05, push: .06 }; },
};
const THINK = [['table'], ['player', 1], ['face', 1], ['corner', 1], ['above'], ['face', 0], ['corner', 0], ['player', 1]], CALM = [['table'], ['corner', 1], ['corner', 0]]; // 1 = the one who thinks, 0 = the other
const other = c => c === 'w' ? 'b' : 'w';

/** seats: { w, b } of the mascots. live() = nobody else holds the camera */
export function createDirector(world, seats, live, versus) {
  let intro = 0, on = false, side = null, steady = false, left = 0, n = 0, talks = 0, hidden = null;
  const hide = c => { if (hidden === c) return; if (hidden) seats[hidden]?.show(true); hidden = c; if (c) seats[c]?.show(false); };
  const cut = (name, ...a) => { const s = SHOT[name](...a); hide(s.hide ? other(s.hide) : null); world.shoot(steady ? { ...s, drift: 0, push: 0 } : s); };
  const plan = () => { const l = steady ? CALM : THINK, [name, who] = l[n++ % l.length]; cut(name, who ? side : other(side)); left = name === 'face' ? 3.6 : 5.5; };
  const lamp = near => { const p = world.lights.key.position; if (p.x > 0 !== near) { p.x = -p.x; world.edge?.(); } }; // the main light comes from the camera's side: from the other side it blinds the board
  const ok = () => { const y = live(); if (y !== on) { on = y; lamp(y); if (!y) { hide(null); world.shoot(null); } } return y; };
  const close = () => { if (!intro) return; intro = 0; versus.stop(); };
  return {
    /** A new turn. still = somebody has to click on this board now, so the picture holds still until the move */
    turn(c, still) { side = c; steady = still; left = 0; if (ok() && !intro) plan(); },
    /** The start: one camera move past both of them (versus.js). Gives back how long it takes, 0 = not now */
    open() { side = 'w'; if (!ok()) return 0; n = talks = 0; intro = LENGTH; hide(null); versus.start(); world.shoot({ ...SHOT.table(), path: versus.path }); return LENGTH; },
    /** It says something: the picture goes to its face */
    speak(c) { close(); steady = false; side = c; if (!ok()) return; cut(['face', 'side', 'face', 'two', 'side'][talks++ % 5], c); left = 99; },
    /** The move begins. A capture is filmed from close by, a quiet move from the side */
    move(c, from, to, hit) { close(); steady = false; if (!ok()) return; if (hit) cut('piece', c, from, to); else if (hidden || n % 2) cut('corner', c); left = 99; },
    end() { close(); steady = false; side ||= 'w'; if (ok()) cut('table'); left = 99; },
    update(dt) { if (!ok() || !side) { close(); return; } if (intro) { versus.update(dt); intro -= dt; if (intro > 0) return; close(); plan(); return; } if (steady) return; left -= dt; if (left < 0) plan(); },
    off() { close(); side = null; on = false; n = 0; lamp(false); hide(null); world.shoot(null); },
  };
}
