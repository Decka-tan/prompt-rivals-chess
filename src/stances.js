// How each AI sits when nothing happens: its own hands, head and habits. Hardcore has a second one. Normal poses for shared moods are in mascot.js.
// w wrist, f finger direction, n palm direction, pole elbow side, c finger curl (index, middle, ring, pinky, thumb). x counts outward from the middle, for both hands
const C = {
  flat: [[.12, .16], [.10, .14], [.12, .16], [.16, .2], [.1, .1]], point: [[.02, .04], [1.45, 1.5], [1.5, 1.55], [1.5, 1.55], [.75, .8]], fist: [[1.45, 1.5], [1.5, 1.55], [1.5, 1.55], [1.5, 1.55], [.8, .8]],
  open: [[-.08, .02], [-.06, .02], [-.05, .02], [-.05, .04], [-.25, -.1]], ring: [[.62, .72], [.2, .2], [.12, .14], [.06, .1], [.42, .42]], cup: [[.5, .5], [.5, .5], [.55, .5], [.6, .5], [.35, .3]], claw: [[.3, .55], [.28, .5], [.3, .55], [.36, .6], [.1, .3]],
};
export const TABLE = { rests: true, w: [.70, -2.02, .79], f: [-.70, -.05, .72], n: [0, -1, -.06], pole: [1, .1, -.4], c: C.flat };
const P = {
  tent: { w: [.27, -1.42, .86], f: [-.34, .86, .36], n: [-.94, -.3, -.1], pole: [1, -.6, -.2], c: C.flat },
  gendo: { w: [.24, -1.02, .92], f: [-.45, .84, .16], n: [-.8, -.4, -.4], pole: [1, -.9, 0], c: [[.7, .7], [.75, .75], [.8, .8], [.85, .85], [.3, .3]] },
  chin: { w: [.36, -1.10, .62], f: [-.32, .86, .10], n: [-.15, .12, -1], pole: [.9, -.9, .2], c: C.fist },
  cheek: { w: [.62, -1.02, .56], f: [-.12, 1, -.02], n: [-1, 0, -.25], pole: [1, -.8, .3], c: C.flat },
  offer: { w: [.78, -1.36, 1.0], f: [.16, .16, .96], n: [0, 1, -.16], pole: [1, -.8, -.3], c: C.cup },
  heart: { w: [.02, -1.52, .62], f: [-.9, .32, -.05], n: [0, .05, -1], pole: [1, -.7, .1], c: C.flat },
  heart2: { w: [.10, -1.72, .66], f: [-.92, .26, -.05], n: [0, .05, -1], pole: [1, -.7, .1], c: C.flat },
  wide: { w: [1.32, -1.02, .55], f: [.72, .42, .5], n: [-.1, .55, .8], pole: [.6, -1, -.3], c: C.open },
  strings: { w: [.62, -1.0, 1.06], f: [-.06, -.2, .96], n: [0, -.98, -.2], pole: [1, .1, -.3], c: C.claw },
  zen: { w: [1.12, -1.62, .74], f: [.42, .22, .86], n: [0, .96, -.24], pole: [.9, -.7, -.3], c: C.ring },
  high: { w: [.86, -.78, .5], f: [.06, 1, .08], n: [-.2, -.08, 1], pole: [1, -.8, -.1], c: C.point },
  you: { w: [.74, -1.0, .98], f: [-.22, .30, .92], n: [-.3, -.88, .22], pole: [1, -.5, -.3], c: C.point },
  temple: { w: [.80, -.72, .42], f: [-.34, .92, .02], n: [-.92, -.34, -.1], pole: [1, -.8, .1], c: C.point },
  knuckle: { rests: true, w: [.98, -1.86, .98], f: [-.1, -.92, .36], n: [0, -.36, -.93], pole: [1, .3, -.3], c: C.fist },
  crossTop: { w: [-.22, -1.62, .80], f: [-.86, .2, -.46], n: [-.3, -.1, -.95], pole: [1, -.6, .4], c: C.cup },
  crossLow: { w: [-.16, -1.86, .60], f: [-.96, .1, -.2], n: [0, .1, -1], pole: [1, -.5, .4], c: C.fist },
  punch: { w: [.30, -1.46, .92], f: [-.94, .1, .3], n: [-.1, -.2, -1], pole: [1, -.5, -.2], c: C.fist }, palm: { w: [.36, -1.46, .98], f: [-.4, .9, .1], n: [-.92, -.36, -.1], pole: [1, -.6, -.2], c: C.cup },
  half: { w: [.92, -1.28, .72], f: [.16, .94, .3], n: [-.2, -.2, .96], pole: [1, -.8, -.2], c: C.open },
};
const at = (p, x = 0, y = 0, z = 0, o) => ({ ...p, w: [p.w[0] + x, p.w[1] + y, p.w[2] + z], ...o }), curl = (p, fn) => p.c.map((c, i) => i < 4 ? fn(i) : c), sin = Math.sin;
/** (t = seconds) => { R, L, yaw, pit, rol, lean, y }: right and left hand and what the head and back add */
export const STANCE = {
  chatgpt: t => { const v = .035 * Math.max(0, sin(t * 2.6)); return { R: at(P.tent, v), L: at(P.tent, v), pit: .06, lean: -.03 }; }, // fingertips together, tapping
  claude: t => ({ R: P.chin, L: TABLE, rol: .15 + .02 * sin(t * 1.1), pit: .16, lean: .08 }), // chin on the fist
  gemini: t => ({ R: at(P.half, .02 * sin(t * 2), .05 * sin(t * 2.2), 0, { f: [.16 + .22 * sin(t * 3.4), .94, .3] }), L: TABLE, rol: -.08 }), // a small wave
  gemini2: t => ({ R: TABLE, L: at(P.half, .02 * sin(t * 2), .05 * sin(t * 2.2), 0, { f: [.16 + .22 * sin(t * 3.4), .94, .3] }), rol: .08 }),
  muse: t => ({ R: P.cheek, L: P.cheek, rol: .12 * sin(t * .9), pit: .12, lean: .1 }), // face in both hands
  grok: t => ({ R: P.crossTop, L: P.crossLow, pit: -.12, rol: -.07, lean: -.07, yaw: .05 * sin(t * .7) }), // arms crossed, leaning back
  kimi: t => ({ R: at(P.high, .34, .04 * sin(t * 1.6)), L: TABLE, pit: -.14, rol: .1 }), // points at the moon
  deepseek: t => ({ R: at(P.temple, .02 * Math.max(0, sin(t * 5))), L: TABLE, pit: .2, rol: -.12, lean: .06 }), // taps the side of the head
  glm: t => ({ R: P.cheek, L: at(TABLE, -.25, 0, .12), rol: .34 + .05 * sin(t * .7), pit: .3 + .12 * sin(t * .7), lean: .12, y: -.04 }), // half asleep on one hand
  qwen: t => ({ R: at(P.offer, 0, .05 * Math.abs(sin(t * 2.2))), L: TABLE, rol: .08, pit: .06, hold: 1 }), // an orange on the palm
  you: t => ({ R: at(P.half, .05, .03 * sin(t * 2), 0, { f: [.16 + .16 * sin(t * 3), .94, .3] }), L: TABLE, rol: .06 * sin(t * .9), pit: .03 }), // a person says hello
  // Easy: the small models
  'chatgpt:5': t => ({ R: at(P.high, .05, .05 * Math.abs(sin(t * 3))), L: TABLE, rol: .1, y: .05 * Math.abs(sin(t * 3)) }), // hand up: a question
  'claude:5': t => ({ R: P.heart, L: P.heart2, rol: .1, pit: .12 }), // both hands on the chest
  'gemini:5': t => ({ R: TABLE, L: at(P.half, -.1, .1, 0), rol: .16 }), 'gemini2:5': t => ({ R: at(P.half, -.1, .1, 0), L: TABLE, rol: -.16 }), // the twins lean together
  'muse:5': t => ({ R: at(P.offer, -.1, .05 * sin(t * 2)), L: at(P.offer, -.1, .05 * sin(t * 2)), rol: .1 * sin(t) }),
  'grok:5': t => { const v = .16 * Math.abs(sin(t * 2.6)); return { R: at(P.high, 0, v, 0, { c: C.fist }), L: P.knuckle, pit: -.12, y: v * .3 }; }, // lift-off
  'kimi:5': t => ({ R: at(TABLE, -.2, 0, .1), L: at(TABLE, -.2, 0, .1), pit: -.24, rol: .14 * sin(t * .8) }), // stars gazing
  'deepseek:5': t => ({ R: at(P.strings, 0, -.34, 0, { c: curl(P.strings, i => [sin(t * 1.6) > (i - 1.5) / 2 ? 1.2 : .1, .4]) }), L: TABLE, pit: .3, lean: .06 }), // counts on the fingers
  'glm:5': t => ({ R: at(TABLE, -.34, 0, .16), L: at(TABLE, -.34, 0, .28), pit: .62 + .06 * sin(t * .8), rol: .16, lean: .3 }), // asleep on the arms
  'qwen:5': t => ({ R: at(P.offer, -.42, -.05 + .03 * sin(t * 2), -.05), L: at(P.offer, -.42, -.12 + .03 * sin(t * 2), .1), pit: .22, rol: .1, hold: 1.1 }), // both hands round the orange
  'chatgpt:4': t => ({ R: at(P.wide, 0, .04 * sin(t * 1.3)), L: at(P.wide, 0, .04 * sin(t * 1.3)), pit: -.14, lean: -.05 }), // the ruler: both arms open
  'claude:4': t => ({ R: at(P.you, 0, .02 * sin(t * 2), .03 * sin(t * 2)), L: at(P.knuckle, 0, 0, 0), rol: .06, lean: .1 }), // "you"
  'gemini:4': t => ({ R: at(P.strings, 0, .07 * sin(t * 2.1), 0, { c: curl(P.strings, i => [.2 + .35 * Math.max(0, sin(t * 4 - i)), .5]) }), L: at(P.strings, 0, .07 * sin(t * 2.1 + 2), 0, { c: curl(P.strings, i => [.2 + .35 * Math.max(0, sin(t * 4 - i + 2)), .5]) }), pit: .1, lean: .05 }), // the puppet player
  'gemini2:4': t => STANCE['gemini:4'](t + 1.4),
  'muse:4': t => ({ R: P.heart, L: at(P.offer, .1, .04 * sin(t * 1.4), 0), pit: -.04, rol: -.1 }), // hand on the heart, the other one invites
  'grok:4': t => ({ R: P.knuckle, L: P.knuckle, lean: .26 + .015 * sin(t * 1.2), pit: -.2 }), // both fists on the table, close
  'kimi:4': t => ({ R: at(P.zen, 0, .025 * sin(t)), L: at(P.zen, 0, .025 * sin(t)), pit: .08, y: .05 * sin(t) }), // meditates
  'deepseek:4': t => ({ R: P.gendo, L: at(P.gendo, 0, 0, .05), pit: .22, lean: .12 + .01 * sin(t) }), // hands folded in front of the face
  'glm:4': t => { const v = .16 * Math.max(0, sin(t * 2.4)) ** 3; return { R: at(P.punch, .1 + v), L: at(P.palm, .06), rol: -.06, lean: .06 }; }, // fist into the palm
  'qwen:4': t => { const v = .5 + .5 * sin(t * 2.6); return { R: at(P.offer, -.12, .32 + .02 * v, 0, { f: [-.1, .8, .5], n: [-.2, -.4, .9], c: [[.75 + .2 * v, .7], [.78 + .2 * v, .7], [.8 + .2 * v, .75], [.85 + .2 * v, .8], [.55, .5]] }), L: P.knuckle, rol: -.08, lean: .08, hold: 1 - .1 * v }; }, // squeezes it
};
/** What they do now and then while they wait, each in its own order. */
export const HABITS = { chatgpt: ['clap', 'come'], claude: ['wag', 'watch'], gemini: ['cheer', 'clap'], muse: ['shrug', 'clap'], grok: ['watch', 'come'], kimi: ['drum', 'wag'], deepseek: ['drum', 'watch'], glm: ['drum', 'shrug'], qwen: ['come', 'drum'], you: ['drum', 'clap', 'shrug'] };
export const stanceOf = id => STANCE[id] || STANCE[id.split(':')[0]];
export const habitsOf = id => HABITS[id.split(':')[0].replace('2', '')];
