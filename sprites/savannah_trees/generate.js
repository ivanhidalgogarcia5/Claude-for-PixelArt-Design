// Savannah trees, 48x48 (flat crowns need the extra width), roots on row 47 and centred like the game's trees. One frame per tag.
// Foliage is the game's scalloped tiers (see sprites/taiga_trees), squashed into flat pads for the acacia umbrella.
// acacia_wide: big umbrella on a forked trunk. acacia_tiered: two staggered pads. acacia_leaning: wind-bent trunk.
// acacia_dry: rust-gold crown with bare twigs through it. acacia_young: thin sapling. baobab: bottle trunk, stubby
// limbs and small leaf tufts. baobab_leafy: squat trunk with a flat green crown.
// Run: node sprites/savannah_trees/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 48, H = 48;

writePalette(DIR, {
  // acacia leaves, warm olive shifting to blue-green in the shade: highlight / light / mid / dark / outline
  h: 'b4c458', l: '86a646', m: '5e8638', d: '3f6432', O: '1c3422',
  // dry crown, gold to rust
  Y: 'f2cc5c', y: 'd89e38', v: 'ae6e2a', V: '824c26', Z: '3e2214',
  // acacia bark: lit / mid / shade / outline
  b: 'a58260', B: '704f3a', n: '4a3428', K: '26160f',
  // baobab bark, the mauve grey of the biome's rocks: glint / lit / mid / shade / outline
  A: 'cbb4a8', a: 'a88e88', c: '86696e', C: '5f4b56', X: '2e2430',
  // straw tufts at the foot: light / mid / outline
  T: 'ecd88c', t: 'bc9c4a', g: '5e4618',
});

const LEAF = ['h', 'l', 'm', 'd', 'O'], DRY = ['Y', 'y', 'v', 'V', 'Z'];
const BARK = ['b', 'B', 'n'], BAO = ['a', 'c', 'C'];

// one flat pad of foliage: flat top, lower edge a row of round scallops rimmed in the outline colour, a second row of
// rims inside tall pads. ramp = [hi, light, mid, dark, outline]. Draw the lowest pad first.
function tierBottom({ cx, yB, w, p = 5 }, x) {
  const nd = (x + 0.5 - cx) / w, ph = (((x - cx + 100 * p + p / 2) % p) + 0.5) / p;
  return Math.round(yB + 1.6 * Math.sin(Math.PI * ph) - 3.5 * nd ** 4);
}
function pad(c, t) {
  const { cx, yT, yB, w, ramp, p = 5 } = t;
  const [kH, kL, kM, kD, kO] = ramp, ks = [kH, kL, kM, kD], Hh = yB - yT;
  for (let x = Math.floor(cx - w); x <= cx + w; x++) {
    const nd = (x + 0.5 - cx) / w; if (Math.abs(nd) > 1) continue;
    const top = Math.round(yT + Hh * (1 - Math.sqrt(1 - nd ** 4)) * 0.8), bot = tierBottom(t, x);
    for (let y = top; y <= bot; y++) {
      const fromTop = y - top, db = bot - y;
      const tone = (nd < -0.3 ? 1 : nd < 0.35 ? 2 : 3) - (fromTop < 2 ? 1 : 0) + (db <= 1 && nd > -0.5 ? 1 : 0);
      let k = db === 0 ? kO : ks[Math.max(0, Math.min(3, tone))];
      if (Hh >= 8 && db !== 0 && Math.abs(nd) < 0.82) { // inner row of scallop rims
        const ph = (((x - cx + 100 * p) % p) + 0.5) / p, inner = Math.round(yB - 4 + 1.4 * Math.sin(Math.PI * ph));
        if (y === inner) k = kO; else if (y === inner - 1 && tone <= 2) k = ks[Math.max(0, tone - 1)];
      }
      c.set(x, y, k);
    }
  }
}

// thick limb along a polyline; w(s) = width along it; keys = [lit, mid, shade]
function limb(c, pts, w, [kL, kM, kS]) {
  for (let s = 0; s < pts.length - 1; s++) {
    const [x0, y0] = pts[s], [x1, y1] = pts[s + 1], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, ww = Math.max(1, Math.round(w(s + i / n)));
      for (let k = 0; k < ww; k++) c.set(x + k - (ww >> 1), y, k === 0 ? kL : k === ww - 1 && ww > 2 ? kS : kM);
    }
  }
}

function over(c, layer) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, layer.get(x, y)); }

// splayed roots like the game's trees, behind what is already there; spread scales how far they reach
function roots(c, cx, keys, outline, spread = 1, w = 3.5) {
  const r = new Canvas(W, H), a = n => Math.round(n * spread);
  limb(r, [[cx, 38], [cx - a(3), 43], [cx - a(8), 46], [cx - a(10), 47]], s => w - s, keys);
  limb(r, [[cx + 1, 38], [cx + a(4), 43], [cx + a(8), 45], [cx + a(10), 46]], s => w - s, keys);
  limb(r, [[cx, 40], [cx - a(2), 44], [cx - a(3), 47]], s => w - 0.5 - s, keys);
  limb(r, [[cx + 1, 41], [cx + a(3), 47]], s => 2 - s, keys);
  r.outline(outline);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.under(x, y, r.get(x, y));
}

function tufts(c, spots) {
  for (const [x, y] of spots) c.stamp(x, y, ['g..g..', 'Tg.Tg.', 'gTgtTg', '.gtTtg', '..gtg.']);
}

// trunk + branches on their own canvas, outlined as one piece. branches = [polyline, width at the start]
function wood(branches, keys, outline) {
  const t = new Canvas(W, H);
  for (const [pts, w] of branches) limb(t, pts, s => Math.max(1, w * (1 - s / (pts.length - 1) * 0.7)), keys);
  t.outline(outline);
  return t;
}

function crown(pads, ramp = LEAF) {
  const cr = new Canvas(W, H);
  for (const [cx, yT, yB, w] of pads) {
    const one = new Canvas(W, H);
    pad(one, { cx, yT, yB, w, ramp });
    one.outline(ramp[4]);
    over(cr, one);
  }
  return cr;
}

// a few leaves' worth of bright flecks along the lit tops, so big pads do not read as flat bands
function flecks(c, ramp, seed) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (c.get(x, y) === ramp[2] && hash(x, y, seed) < 0.1) c.set(x, y, ramp[1]);
    else if (c.get(x, y) === ramp[1] && hash(x, y, seed) < 0.08) c.set(x, y, ramp[0]);
}

function tree(name, { branches, pads, ramp = LEAF, cx = 24, keys = BARK, outline = 'K', spread = 1, foot = [[12, 42], [31, 42]], after, seed = 1 }) {
  const c = new Canvas(W, H);
  over(c, wood(branches, keys, outline));
  const cr = crown(pads, ramp);
  flecks(cr, ramp, seed);
  over(c, cr);
  if (after) after(c);
  roots(c, cx, keys, outline, spread);
  tufts(c, foot);
  writeAnim(DIR, name, [{ ms: 1000, canvas: c }]);
}

// acacia_wide: the classic umbrella, a forked trunk fanning out under one broad flat crown
tree('acacia_wide', {
  branches: [
    [[[24, 40], [24, 30]], 4.4],
    [[[24, 31], [18, 25], [11, 18]], 3],
    [[[24, 31], [30, 25], [37, 18]], 3],
    [[[24, 30], [23, 24], [21, 16]], 2.6],
    [[[25, 28], [28, 22], [29, 15]], 2.4],
    [[[17, 24], [15, 20], [16, 16]], 1.6],
    [[[31, 24], [34, 21], [33, 16]], 1.6],
  ],
  pads: [[24, 8, 18, 23], [19, 4, 12, 13], [31, 6, 13, 12]],
  seed: 2,
});

// acacia_tiered: staggered pads, a high broad one and a low one off to the left on its own limb
tree('acacia_tiered', {
  branches: [
    [[[25, 40], [25, 28]], 4.4],
    [[[25, 30], [28, 22], [33, 14]], 3],
    [[[25, 29], [22, 21], [17, 13]], 3],
    [[[25, 34], [18, 30], [11, 27]], 2.8],
    [[[29, 21], [29, 13]], 1.8],
  ],
  pads: [[11, 21, 28, 10], [28, 5, 15, 19], [23, 2, 9, 11]],
  seed: 3,
});

// acacia_leaning: trunk bent by the prevailing wind, crown swept over to the left, a small pad trailing right
tree('acacia_leaning', {
  branches: [
    [[[27, 40], [26, 33], [22, 26], [20, 22]], 4.6],
    [[[21, 24], [15, 19], [9, 15]], 2.8],
    [[[21, 23], [22, 18], [24, 13]], 2.6],
    [[[23, 27], [30, 22], [36, 19]], 2.4],
  ],
  pads: [[18, 6, 16, 17], [11, 3, 10, 9], [38, 13, 19, 8]],
  cx: 26,
  foot: [[14, 42], [33, 42]],
  seed: 4,
});

// acacia_dry: end of the dry season, rust-gold leaves and bare twigs poking through the crown
tree('acacia_dry', {
  branches: [
    [[[24, 40], [24, 29]], 4.4],
    [[[24, 30], [17, 24], [10, 19]], 3],
    [[[24, 30], [31, 24], [38, 20]], 3],
    [[[24, 29], [24, 22]], 2.6],
  ],
  pads: [[24, 11, 20, 22], [17, 8, 15, 11], [32, 9, 15, 10]],
  ramp: DRY,
  seed: 5,
  after: c => {
    const t = new Canvas(W, H);
    for (const pts of [[[12, 12], [10, 8], [8, 6]], [[23, 12], [24, 7], [23, 5]], [[35, 12], [37, 8], [39, 6]], [[29, 12], [30, 9]], [[17, 12], [16, 9]]])
      limb(t, pts, () => 1, ['n', 'n', 'n']);
    t.outline('K');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.under(x, y, t.get(x, y));
  },
});

// acacia_young: a thin sapling, small crown low on the canvas, so it can stand in the gaps between the big ones
tree('acacia_young', {
  branches: [
    [[[24, 41], [24, 28]], 3],
    [[[24, 30], [20, 25], [17, 21]], 1.8],
    [[[24, 30], [28, 25], [31, 22]], 1.8],
  ],
  pads: [[24, 15, 22, 12], [21, 12, 18, 7]],
  spread: 0.6,
  foot: [[15, 42], [28, 42]],
  seed: 6,
});

// bottle trunk: half-width hw(y), folds of bark running down it, lit on the left
function bottle(c, cx, yTop, yBot, hw) {
  for (let y = yTop; y <= yBot; y++) {
    const w = hw(y);
    for (let x = Math.round(cx - w); x <= Math.round(cx + w) - 1; x++) {
      const nd = (x + 0.5 - cx) / w;
      let k = nd < -0.62 ? 'A' : nd < -0.15 ? 'a' : nd < 0.5 ? 'c' : 'C';
      const fold = hash(x, 0, 11) < 0.26; // a fold keeps its column, broken here and there
      if (fold && hash(x, y >> 1, 12) < 0.8) k = { A: 'a', a: 'c', c: 'C', C: 'C' }[k];
      c.set(x, y, k);
    }
  }
}

// baobab: fat bottle, stubby forking limbs at the top, tiny leaf tufts at their ends
{
  const c = new Canvas(W, H);
  const t = new Canvas(W, H);
  for (const [pts, w] of [
    [[[21, 21], [15, 17], [8, 15], [4, 12]], 4.6], [[[15, 17], [13, 12], [11, 9]], 2.4], [[[8, 15], [6, 11]], 1.6],
    [[[28, 21], [34, 17], [40, 15], [44, 12]], 4.6], [[[34, 17], [36, 12], [38, 9]], 2.4], [[[40, 15], [42, 11]], 1.6],
    [[[24, 20], [23, 14], [21, 9]], 4], [[[24, 16], [28, 12], [30, 8]], 2.2],
  ]) limb(t, pts, s => Math.max(1, w * (1 - s / (pts.length - 1) * 0.75)), BAO);
  // narrow neck at the top, belly swelling low, flaring into the ground
  bottle(t, 24.5, 18, 44, y => { const n = (y - 18) / 26; return 4.5 + 6.5 * Math.sin(Math.min(1, n * 1.25) * Math.PI * 0.5) ** 1.6 + (n > 0.9 ? (n - 0.9) * 22 : 0); });
  t.outline('X');
  over(c, t);
  const cr = crown([[4, 9, 12, 4], [11, 6, 10, 4], [6, 8, 11, 3], [21, 5, 9, 4], [30, 4, 9, 4], [38, 6, 10, 4], [43, 9, 12, 4], [42, 8, 11, 3]]);
  over(c, cr);
  // hollow knot on the belly
  c.stamp(25, 31, ['.CC.', 'CXXC', 'CXXa', '.aa.']);
  roots(c, 24, BAO, 'X', 1.15, 3);
  tufts(c, [[4, 42], [38, 42]]);
  writeAnim(DIR, 'baobab', [{ ms: 1000, canvas: c }]);
}

// baobab_leafy: squat wet-season baobab, short thick limbs under a flat crown
{
  const c = new Canvas(W, H);
  const t = new Canvas(W, H);
  for (const [pts, w] of [
    [[[21, 26], [14, 19], [10, 16]], 4.6], [[[28, 26], [34, 20], [38, 16]], 4.6], [[[24, 26], [24, 16]], 4.6],
  ]) limb(t, pts, s => Math.max(1, w * (1 - s / (pts.length - 1) * 0.6)), BAO);
  bottle(t, 24.5, 23, 44, y => { const n = (y - 23) / 21; return 6 + 4.5 * Math.sin(n * Math.PI * 0.6) + (n > 0.88 ? (n - 0.88) * 16 : 0); });
  t.outline('X');
  over(c, t);
  const cr = crown([[24, 9, 19, 21], [17, 5, 13, 12], [31, 6, 14, 12]]);
  flecks(cr, LEAF, 8);
  over(c, cr);
  c.stamp(20, 33, ['.CC.', 'CXXC', '.aa.']);
  roots(c, 24, BAO, 'X', 1, 3);
  tufts(c, [[6, 42], [36, 42]]);
  writeAnim(DIR, 'baobab_leafy', [{ ms: 1000, canvas: c }]);
}
