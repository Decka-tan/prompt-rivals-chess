// Chess engine for the mascots. Written from scratch (0x88 board, alpha-beta + quiescence),
// so the game carries no GPL engine. Move generation is checked with perft in test/engine.test.js.
// Pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king. White positive, black negative.
const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const CODE = { p: P, n: N, b: B, r: R, q: Q, k: K };
const STEP = {
  [N]: [-33, -31, -18, -14, 14, 18, 31, 33],
  [B]: [-17, -15, 15, 17],
  [R]: [-16, -1, 1, 16],
  [Q]: [-17, -16, -15, -1, 1, 15, 16, 17],
  [K]: [-17, -16, -15, -1, 1, 15, 16, 17],
};
const VAL = [0, 100, 320, 330, 500, 900, 0];
const MATE = 100000;

// index 0 = a8, 0x77 = h1 (rank 8 first, like FEN)
export const toSq = i => 'abcdefgh'[i & 7] + (8 - (i >> 4));
export const fromSq = s => (8 - +s[1]) * 16 + s.charCodeAt(0) - 97;

// piece-square tables from White's view, rank 8 first
const PST = [null,
  [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,22,22,0,0,0, 5,-5,-8,2,2,-8,-5,5, 5,10,10,-22,-22,10,10,5, 0,0,0,0,0,0,0,0],
  [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,12,15,15,12,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-35,-30,-30,-30,-30,-35,-50],
  [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,8,0,0,0,0,8,-10, -20,-10,-12,-10,-10,-12,-10,-20],
  [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,6,6,3,0,0],
  [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 15,15,-5,-10,-10,-5,15,15, 20,30,12,0,0,10,32,20],
];
const KING_END = [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50];

// zobrist, two 32-bit halves joined into one safe integer key
let zs = 20261230;
const zr = () => { zs ^= zs << 13; zs ^= zs >>> 17; zs ^= zs << 5; return zs >>> 0; };
const ZL = new Uint32Array(13 * 128), ZH = new Uint32Array(13 * 128), ZCL = new Uint32Array(16), ZCH = new Uint32Array(16), ZEL = new Uint32Array(128), ZEH = new Uint32Array(128);
for (const a of [ZL, ZH, ZCL, ZCH, ZEL, ZEH]) for (let i = 0; i < a.length; i++) a[i] = zr();
const ZSL = zr(), ZSH = zr();

export class Position {
  constructor(fen) {
    this.b = new Int8Array(128); this.king = [0, 0]; // [white, black]
    const [rows, side, cast, ep, half] = fen.split(' ');
    rows.split('/').forEach((r, y) => {
      let x = 0;
      for (const c of r) {
        if (c >= '1' && c <= '8') { x += +c; continue; }
        const v = CODE[c.toLowerCase()] * (c < 'a' ? 1 : -1);
        this.b[y * 16 + x] = v;
        if (Math.abs(v) === K) this.king[v > 0 ? 0 : 1] = y * 16 + x;
        x++;
      }
    });
    this.side = side === 'w' ? 1 : -1;
    this.cast = (cast.includes('K') ? 1 : 0) | (cast.includes('Q') ? 2 : 0) | (cast.includes('k') ? 4 : 0) | (cast.includes('q') ? 8 : 0);
    this.ep = ep && ep !== '-' ? fromSq(ep) : -1;
    this.half = +half || 0;
    this.st = [];
  }
  key() {
    let l = ZCL[this.cast], h = ZCH[this.cast];
    for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = this.b[s]; if (p) { const i = (p + 6) * 128 + s; l ^= ZL[i]; h ^= ZH[i]; } }
    if (this.side < 0) { l ^= ZSL; h ^= ZSH; }
    if (this.ep >= 0) { l ^= ZEL[this.ep]; h ^= ZEH[this.ep]; }
    return (h & 0x1fffff) * 4294967296 + (l >>> 0);
  }
  attacked(s, by) {
    const b = this.b;
    // a white pawn on t attacks t-17 and t-15
    for (const d of by > 0 ? [17, 15] : [-17, -15]) { const t = s + d; if (!(t & 0x88) && b[t] === by * P) return true; }
    for (const d of STEP[N]) { const t = s + d; if (!(t & 0x88) && b[t] === by * N) return true; }
    for (const d of STEP[K]) {
      let t = s + d;
      if (!(t & 0x88) && b[t] === by * K) return true;
      const diag = d === 17 || d === 15 || d === -17 || d === -15;
      while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === by * Q || p === by * (diag ? B : R)) return true; break; } t += d; }
    }
    return false;
  }
  inCheck(side = this.side) { return this.attacked(this.king[side > 0 ? 0 : 1], -side); }
  // move = from | to<<7 | promo<<14 | flag<<17 (1 = en passant, 2 = castle)
  moves(capsOnly = false) {
    const out = [], b = this.b, c = this.side;
    const pawn = (f, t, fl = 0) => { const y = t >> 4; if (y === 0 || y === 7) { out.push(f | t << 7 | Q << 14); if (!capsOnly) out.push(f | t << 7 | N << 14, f | t << 7 | R << 14, f | t << 7 | B << 14); } else out.push(f | t << 7 | fl << 17); };
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s] * c; if (p <= 0) continue;
      if (p === P) {
        const d = c > 0 ? -16 : 16, t = s + d;
        if (!(t & 0x88) && !b[t]) {
          const last = (t >> 4) === (c > 0 ? 0 : 7);
          if (!capsOnly || last) pawn(s, t);
          if (!capsOnly && (s >> 4) === (c > 0 ? 6 : 1) && !b[t + d]) out.push(s | (t + d) << 7);
        }
        for (const e of [d - 1, d + 1]) { const u = s + e; if (u & 0x88) continue; if (b[u] * c < 0) pawn(s, u); else if (u === this.ep) pawn(s, u, 1); }
        continue;
      }
      for (const d of STEP[p]) {
        let t = s + d;
        while (!(t & 0x88)) {
          const q = b[t] * c;
          if (q > 0) break;
          if (q < 0 || !capsOnly) out.push(s | t << 7);
          if (q < 0 || p === N || p === K) break;
          t += d;
        }
      }
      if (p === K && !capsOnly) {
        const kr = c > 0 ? 1 : 4, qr = kr << 1;
        if (this.cast & (kr | qr) && !this.attacked(s, -c)) {
          if (this.cast & kr && !b[s + 1] && !b[s + 2] && !this.attacked(s + 1, -c)) out.push(s | (s + 2) << 7 | 2 << 17);
          if (this.cast & qr && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.attacked(s - 1, -c)) out.push(s | (s - 2) << 7 | 2 << 17);
        }
      }
    }
    return out;
  }
  // returns false (and leaves the position unchanged) when the move leaves the own king in check
  make(m) {
    const f = m & 127, t = m >> 7 & 127, pr = m >> 14 & 7, fl = m >> 17, b = this.b, c = this.side, p = b[f], cap = fl === 1 ? -c * P : b[t];
    this.st.push([m, cap, this.cast, this.ep, this.half]);
    b[f] = 0; b[t] = pr ? c * pr : p;
    if (fl === 1) b[t + (c > 0 ? 16 : -16)] = 0;
    if (fl === 2) { if (t > f) { b[t - 1] = b[t + 1]; b[t + 1] = 0; } else { b[t + 1] = b[t - 2]; b[t - 2] = 0; } }
    if (p === c * K) { this.king[c > 0 ? 0 : 1] = t; this.cast &= c > 0 ? 12 : 3; }
    for (const s of [f, t]) { if (s === 0x77) this.cast &= ~1; else if (s === 0x70) this.cast &= ~2; else if (s === 0x07) this.cast &= ~4; else if (s === 0) this.cast &= ~8; }
    this.ep = p === c * P && Math.abs(t - f) === 32 ? (f + t) / 2 : -1;
    this.half = p === c * P || cap ? 0 : this.half + 1;
    this.side = -c;
    if (this.attacked(this.king[c > 0 ? 0 : 1], -c)) { this.undo(); return false; }
    return true;
  }
  undo() {
    const [m, cap, cast, ep, half] = this.st.pop(), f = m & 127, t = m >> 7 & 127, pr = m >> 14 & 7, fl = m >> 17, b = this.b;
    this.side = -this.side; const c = this.side;
    b[f] = pr ? c * P : b[t]; b[t] = fl === 1 ? 0 : cap;
    if (fl === 1) b[t + (c > 0 ? 16 : -16)] = cap;
    if (fl === 2) { if (t > f) { b[t + 1] = b[t - 1]; b[t - 1] = 0; } else { b[t - 2] = b[t + 1]; b[t + 1] = 0; } }
    if (b[f] === c * K) this.king[c > 0 ? 0 : 1] = f;
    this.cast = cast; this.ep = ep; this.half = half;
  }
  // score from the side to move
  evaluate() {
    const b = this.b; let s = 0, heavy = 0, wb = 0, bb = 0;
    const pf = [new Int8Array(8), new Int8Array(8)];
    for (let i = 0; i < 120; i++) {
      if (i & 0x88) { i += 7; continue; }
      const p = b[i]; if (!p) continue;
      const a = p > 0 ? p : -p, n = (i >> 4) * 8 + (i & 7), k = p > 0 ? n : n ^ 56;
      if (a !== P && a !== K) heavy += VAL[a];
      if (a === P) pf[p > 0 ? 0 : 1][i & 7]++;
      if (a === B) p > 0 ? wb++ : bb++;
      if (a !== K) s += (p > 0 ? 1 : -1) * (VAL[a] + PST[a][k]);
    }
    const e = Math.min(1, heavy / 6200);
    const kv = (sq, w) => { const n = (sq >> 4) * 8 + (sq & 7), k = w ? n : n ^ 56; return PST[K][k] * e + KING_END[k] * (1 - e); };
    s += kv(this.king[0], true) - kv(this.king[1], false);
    s += (wb > 1 ? 30 : 0) - (bb > 1 ? 30 : 0);
    for (let x = 0; x < 8; x++) for (const w of [0, 1]) {
      const g = pf[w], n = g[x]; if (!n) continue;
      let v = n > 1 ? -12 * (n - 1) : 0;
      if (!(g[x - 1] || 0) && !(g[x + 1] || 0)) v -= 12;
      s += w ? -v : v;
    }
    // winning side drives the bare king to the edge, so a won endgame really ends in mate
    if (heavy < 2600 && Math.abs(s) > 300) {
      const [win, lose] = s > 0 ? this.king : [this.king[1], this.king[0]];
      const lx = lose & 7, ly = lose >> 4, edge = Math.max(3 - Math.min(lx, 7 - lx), 3 - Math.min(ly, 7 - ly));
      const near = 14 - Math.abs((win & 7) - lx) - Math.abs((win >> 4) - ly);
      s += Math.sign(s) * (edge * 14 + near * 5);
    }
    return Math.round(s) * this.side;
  }
}

export function perft(pos, d) {
  let n = 0;
  for (const m of pos.moves()) if (pos.make(m)) { n += d > 1 ? perft(pos, d - 1) : 1; pos.undo(); }
  return n;
}

const uci = m => toSq(m & 127) + toSq(m >> 7 & 127) + ['', '', 'n', 'b', 'r', 'q'][m >> 14 & 7];

/**
 * Pick a move. opts: depth (max), ms (time budget), noise (centipawns: how sloppy the mascot is),
 * slip (0..1: how often a beginner just plays anything),
 * like ({ e2e4: 120 }: centipawns on top for moves that serve a goal, used by the quest guide),
 * past (FENs of earlier positions, to see repetitions), rnd (random source, for tests).
 */
export function think(fen, { depth = 4, ms = 800, noise = 0, slip = 0, past = [], like = null, rnd = Math.random } = {}) {
  const pos = new Position(fen), end = Date.now() + ms, tt = new Map(), killers = [], seen = new Map();
  for (const f of past) { const k = new Position(f).key(); seen.set(k, (seen.get(k) || 0) + 1); }
  let nodes = 0, stop = false; const most = like ? Math.max(0, ...Object.values(like)) - Math.min(0, ...Object.values(like)) + 1 : 0, room = Math.max(noise * 2, most);
  const score = (m, hint, ply) => {
    if (m === hint) return 1e6;
    const cap = Math.abs(pos.b[m >> 7 & 127]), pr = m >> 14 & 7;
    if (cap || pr) return 1e4 + VAL[cap] * 10 + VAL[pr] - VAL[Math.abs(pos.b[m & 127])] / 10;
    return killers[ply] === m ? 9e3 : 0;
  };
  const order = (ms_, hint, ply) => ms_.map(m => [score(m, hint, ply), m]).sort((a, b) => b[0] - a[0]);
  const tick = () => { if ((++nodes & 1023) === 0 && Date.now() > end) stop = true; return stop; };
  const quiet = (a, b, ply) => {
    if (tick()) return 0;
    const check = pos.inCheck();
    if (!check) { const e = pos.evaluate(); if (e >= b) return e; if (e > a) a = e; }
    let any = false;
    for (const [, m] of order(pos.moves(!check || ply > 12), 0, ply)) {
      if (!pos.make(m)) continue;
      any = true;
      const v = -quiet(-b, -a, ply + 1); pos.undo();
      if (stop) return 0;
      if (v >= b) return v; if (v > a) a = v;
    }
    return check && !any && ply <= 12 ? -MATE + ply : a;
  };
  const search = (d, a, b, ply) => {
    if (tick()) return 0;
    if (pos.half >= 100) return 0;
    const key = pos.key();
    if (seen.has(key)) return 0;
    const check = pos.inCheck(); if (check && ply < 12) d++;
    if (d <= 0) return quiet(a, b, ply);
    const e = tt.get(key);
    if (e && e.d >= d && Math.abs(e.v) < MATE - 200) { if (e.f === 0 || (e.f > 0 ? e.v >= b : e.v <= a)) return e.v; }
    let best = -Infinity, bm = 0, any = false; const a0 = a;
    seen.set(key, 1);
    for (const [, m] of order(pos.moves(), e?.m, ply)) {
      if (!pos.make(m)) continue;
      any = true;
      const v = -search(d - 1, -b, -a, ply + 1); pos.undo();
      if (stop) break;
      if (v > best) { best = v; bm = m; }
      if (v > a) a = v;
      if (a >= b) { if (!pos.b[m >> 7 & 127]) killers[ply] = m; break; }
    }
    seen.delete(key);
    if (stop) return 0;
    if (!any) return check ? -MATE + ply : 0;
    if (tt.size < 300000) tt.set(key, { d, v: best, m: bm, f: best >= b ? 1 : best <= a0 ? -1 : 0 });
    return best;
  };

  let root = order(pos.moves(), 0, 0).map(x => x[1]).filter(m => pos.make(m) && (pos.undo(), true)).map(m => ({ m, v: 0 }));
  if (!root.length) return null;
  if (slip && rnd() < slip) { const m = root[rnd() * root.length | 0].m; return { move: uci(m), score: 0, best: uci(m), depth: 0, nodes }; }
  let done = 0;
  for (let d = 1; d <= depth && !stop; d++) {
    const cur = []; let a = -Infinity;
    for (const { m } of root) {
      pos.make(m);
      // full window for every move near the best one, so the noise compares real scores
      const v = -search(d - 1, -Infinity, room ? -(a - room) : -a, 1); pos.undo();
      if (stop) break;
      cur.push({ m, v }); if (v > a) a = v;
    }
    if (!stop) { root = cur.sort((x, y) => y.v - x.v); done = d; if (Math.abs(root[0].v) > MATE - 100) break; }
    else if (cur.length && cur[0].m === root[0].m) { const b = cur.reduce((x, y) => y.v > x.v ? y : x); root = [b, ...root.filter(r => r.m !== b.m)]; }
  }
  const top = root[0].v;
  let pick = root[0];
  if (noise && Math.abs(top) < MATE - 200) { const pool = root.filter(r => r.v >= top - noise); let bs = -Infinity; for (const r of pool) { const s = r.v + rnd() * noise; if (s > bs) { bs = s; pick = r; } } }
  if (like) for (const r of root) if (r.v + (like[uci(r.m)] || 0) > pick.v + (like[uci(pick.m)] || 0)) pick = r;
  return { move: uci(pick.m), score: pick.v, best: uci(root[0].m), depth: done, nodes };
}
