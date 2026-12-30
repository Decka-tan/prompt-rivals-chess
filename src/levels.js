// Settings of our own small engine for the strengths Stockfish cannot be set to (it starts at 1320). Measured with tools/calibrate.mjs
// against Stockfish at 1320, 1500 and 1700: a scale of its own, close to but not the same as a chess site rating.
export const LEVELS = {
  100: { depth: 1, noise: 448, slip: .53 }, 230: { depth: 1, noise: 400, slip: .46 }, // 71 games each against the 400 level
  400: { depth: 1, noise: 350, slip: .36 }, 550: { depth: 1, noise: 300, slip: .29 }, 700: { depth: 1, noise: 255, slip: .17 }, 850: { depth: 1, noise: 200, slip: .12 },
  1000: { depth: 1, noise: 140, slip: .05 }, 1150: { depth: 2, noise: 190, slip: .08 }, 1300: { depth: 2, noise: 100, slip: .03 },
};
const KEYS = Object.keys(LEVELS).map(Number);
/** The settings for any strength: between two measured ones when they search equally deep, else the nearest one. Under the lowest it slips more often. */
export function levelFor(elo) {
  if (elo <= KEYS[0]) { const l = LEVELS[KEYS[0]], d = KEYS[0] - elo; return { depth: l.depth, noise: l.noise + d * .4, slip: l.slip + d * .001 }; }
  const i = KEYS.findIndex(k => k >= elo); if (i < 0) return { ...LEVELS[KEYS.at(-1)] };
  const a = LEVELS[KEYS[i - 1]], b = LEVELS[KEYS[i]], x = (elo - KEYS[i - 1]) / (KEYS[i] - KEYS[i - 1]); if (a.depth !== b.depth) return { ...(x < .5 ? a : b) };
  return { depth: a.depth, noise: a.noise + (b.noise - a.noise) * x, slip: a.slip + (b.slip - a.slip) * x };
}
