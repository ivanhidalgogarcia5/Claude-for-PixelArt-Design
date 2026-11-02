// Tundra C trees (arctic summer), 32x48, trunk base on row 44, roots/tufts down to row 46-47.
// stunted_conifer: lopsided wind-flagged dark teal spruce, branches streaming to the right, krummholz skirt.
// dwarf_birch: low gnarled dwarf willow/birch, wide crown of small yellow-green leaves.
// dead_tree: silver-grey weathered snag with a broken top and orange crust lichen.
// Run: node sprites/tundra_c_trees/generate.js
const { Canvas, writeAnim, writePalette, bezier } = require('../../tools/pixgen');
const { PAL, blob, hash } = require('../tundra_c_terrain/palette_c');
const DIR = __dirname;
writePalette(DIR, PAL);
const GL = 44;

// thick curve: discs along a quadratic bezier, radius from w0 to w1, painted with key k
function limb(c, x0, y0, cx, cy, x1, y1, w0, w1, k) {
  const pts = bezier(c, x0, y0, cx, cy, x1, y1);
  pts.forEach(([x, y], i) => {
    const r = w0 + (w1 - w0) * i / Math.max(1, pts.length - 1);
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++)
      if (dx * dx + dy * dy <= r * r + 0.3) c.set(x + dx, y + dy, k);
  });
}
// shade a wood mask (key `k`) lit from the left: [light, mid, dark], with grain streaks
function shadeWood(c, k, [L, M, D], seed) {
  const src = c.px.map(r => r.slice());
  const is = (x, y) => x >= 0 && y >= 0 && x < c.w && y < c.h && src[y][x] === k;
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (src[y][x] === k) {
    const l = is(x - 1, y), r = is(x + 1, y);
    let col = !l && r ? L : l && !r ? D : !l && !r ? (is(x, y - 1) || is(x, y + 1) ? M : L) : M;
    if (col === M && l && r && hash(x, y >> 1, seed) < 0.22) col = D; // grain
    c.px[y][x] = col;
  }
}
// small sedge tuft (like the game's grass tufts) at (x, y) = bottom of the tuft
function tuft(c, x, y, flip) {
  const rows = ['.4..', '43.4', '.33.', '..3.'];
  rows.forEach((r, j) => [...r].forEach((k, i) => c.under(flip ? x + 3 - i : x + i, y - 3 + j, k)));
}
// pale lichen clump at the foot of a tree
function lichenFoot(c, cx, cy, rx, seed) {
  blob(c, cx, cy, rx, rx * 0.6, seed, (x, y, dx, dy) => {
    const s = dx * 0.6 + dy * 0.8;
    c.under(x, y, s < -0.4 ? 'h' : s > 0.35 ? 'f' : 'g');
  });
}
function under(c, t) { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) c.under(x, y, t.get(x, y)); }

// splayed roots with outline, behind whatever is on c
function roots(c, cx, spec, ramp = ['W', 'V', 'U'], ol = 'T') {
  const t = new Canvas(32, 48);
  for (const [x1, y1, w] of spec) limb(t, cx, GL - 3, cx + (x1 - cx) * 0.4, GL - 1, x1, y1, w, 0.3, 'r');
  shadeWood(t, 'r', ramp, 3);
  t.outline(ol);
  under(c, t);
}

// ---------- stunted conifer ----------
function spruce() {
  const c = new Canvas(32, 48);
  const R = ['J', 'I', 'H', 'G'];
  // trunk (behind the needles), leaning slightly into the wind
  const tr = new Canvas(32, 48);
  limb(tr, 15, GL, 14, 24, 17, 3, 1.6, 0.5, 'r');
  // dead windward twigs (silver) on the left
  const tw = new Canvas(32, 48);
  for (const [y, len] of [[30, 6], [24, 5], [18, 4], [36, 7]]) {
    const x0 = 15 - Math.round((GL - y) * 0.02);
    tw.line(x0, y, x0 - len, y - 2, 'R'); tw.set(x0 - len + 1, y - 3, 'R'); tw.set(x0 - len + 2, y - 1, 'Q');
  }
  shadeWood(tr, 'r', ['W', 'V', 'U'], 1);
  // tiers: [cx, cy, left reach, right reach, half height]; drawn bottom-up so upper skirts overlap lower ones
  // skirts: [top row, bottom row, left reach, right reach] around the trunk at x=16; narrow at the top,
  // wide and lobed at the bottom, flagged to the right (lee side) by the wind
  const tiers = [
    [28, 41, 13, 15],
    [22, 34, 3, 12],
    [25, 31, 5.5, 2],
    [17, 27, 2.2, 7.5],
    [15, 20, 4.5, 2],
    [11, 22, 3, 10.5],
    [7, 15, 2, 5.5],
    [3, 10, 1.6, 6],
    [0, 5, 1.2, 2.6],
  ];
  const CX = 16.5;
  const owner = Array.from({ length: 48 }, () => Array(32).fill(-1)), U = Array.from({ length: 48 }, () => Array(32).fill(0));
  tiers.forEach(([yT, yB, rl, rr], ti) => {
    for (let y = yT; y <= yB + 1; y++) {
      const t = Math.min(1, (y - yT) / (yB - yT)), L = 0.8 + (rl - 0.8) * t ** 0.6, Rr = 0.8 + (rr - 0.8) * t ** 0.6;
      for (let x = Math.floor(CX - L); x < CX + Rr; x++) {
        const u = (x + 0.5 - CX) / (x + 0.5 < CX ? L : Rr);
        const ph = (x + ti * 2 + 64) % 4;
        const bot = yB + (ph === 1 || ph === 2 ? 1 : 0) - (Math.abs(u) > 0.88 ? 1 : 0);
        if (y <= bot) { owner[y][x] = ti; U[y][x] = u; }
      }
    }
  });
  // shade each tier's visible band: dark dividing line under the skirt above, lit band, darker lee side, lobed edge
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) {
    const ti = owner[y][x]; if (ti < 0) continue;
    let y0 = y; while (y0 > 0 && owner[y0 - 1][x] === ti) y0--;
    let y1 = y; while (y1 < 47 && owner[y1 + 1][x] === ti) y1++;
    const covered = y0 > 0 && owner[y0 - 1][x] > ti, rel = y - y0, fromBot = y1 - y, u = U[y][x];
    const ph = (x + ti * 2 + 64) % 4;
    let k;
    if (covered && rel === 0) k = u < -0.6 ? R[3] : 'F';
    else if (rel <= (covered ? 2 : 1)) k = u < 0.1 && rel === (covered ? 1 : 0) ? R[0] : u < 0.55 ? R[1] : R[2];
    else k = u > 0.5 ? R[3] : R[2];
    if (fromBot === 0 && rel > 0) k = u < 0 ? R[2] : R[3];
    else if (fromBot === 1 && ph === 0 && rel > 1) k = R[3];
    else if (k === R[2] && hash(x, y >> 1, 9) < 0.12) k = u < 0.1 ? R[1] : R[3];
    c.set(x, y, k);
  }
  c.set(16, 0, 'I'); // leader
  c.outline('F');
  tw.outline('m');
  under(c, tw);
  tr.outline('T');
  under(c, tr);
  roots(c, 15, [[9, 45, 1.3], [21, 45, 1.3], [14, 47, 1], [24, 43, 0.9]]);
  tuft(c, 5, 46, false); tuft(c, 25, 47, true);
  lichenFoot(c, 10.5, 44.5, 2.2, 3);
  return c;
}

// ---------- dwarf birch / willow ----------
function willow() {
  const c = new Canvas(32, 48);
  const R = ['N', 'M', 'L', 'K'];
  // crooked stems
  const st = new Canvas(32, 48);
  limb(st, 15, GL, 11, 38, 7, 30, 1.7, 0.6, 'r');
  limb(st, 16, GL, 17, 34, 15, 22, 1.6, 0.6, 'r');
  limb(st, 16, GL - 2, 22, 38, 25, 29, 1.2, 0.5, 'r');
  limb(st, 15, 32, 12, 26, 11, 20, 0.8, 0.3, 'r');
  limb(st, 23, 33, 26, 28, 28, 24, 0.6, 0.3, 'r');
  shadeWood(st, 'r', ['W', 'V', 'U'], 2);
  // leaf clumps, back first: [cx, cy, r]
  const clumps = [
    [8, 22, 3.4], [15, 19, 4], [22, 18, 4.2], [28, 21, 3.4], [4, 27, 3.4], [12, 25, 4.4], [20, 24, 5], [27, 26, 4], [8, 31, 4], [17, 31, 4.2], [25, 32, 3.6], [2, 32, 2.4], [30, 31, 2.4],
  ];
  const owner = Array.from({ length: 48 }, () => Array(32).fill(-1));
  clumps.forEach(([cx, cy, r], ci) => {
    blob(c, cx, cy, r, r * 0.82, ci * 1.7, (x, y, dx, dy) => {
      const s = dx * 0.55 + dy * 0.85, n = hash(x, y, ci + 20);
      let k = s < -0.7 ? R[0] : s < -0.1 ? R[1] : s < 0.55 ? R[2] : R[3];
      // small leaves: light flecks on the lit side, dark gaps on the shade side
      if (k === R[2] && n < 0.18) k = R[1];
      else if (k === R[1] && n < 0.12) k = R[0];
      else if (k === R[2] && n > 0.88) k = R[3];
      c.set(x, y, k); owner[y] && (owner[y][x] = ci);
    }, 0.28);
    // shade cast by this clump on the clumps behind it, to its lower right
    blob(c, cx + 1.2, cy + 1.2, r, r * 0.82, ci * 1.7, (x, y) => {
      if (owner[y] && owner[y][x] >= 0 && owner[y][x] !== ci && 'NML'.includes(c.get(x, y))) c.set(x, y, 'K');
    }, 0.28);
  });
  c.outline('O');
  st.outline('T');
  under(c, st);
  roots(c, 15, [[10, 45, 1.2], [20, 46, 1.2], [24, 44, 0.8]]);
  tuft(c, 4, 46, false); tuft(c, 25, 46, true);
  lichenFoot(c, 22.5, 44.6, 2, 5);
  return c;
}

// ---------- dead snag ----------
function snag() {
  const c = new Canvas(32, 48);
  const w = new Canvas(32, 48);
  // twisted trunk, broken off at the top
  limb(w, 15, GL, 12, 26, 16, 6, 2.2, 1.1, 'r');
  // leeward (right) branches, bare and spiky; short broken stubs on the windward side
  limb(w, 15, 30, 21, 27, 27, 22, 1, 0.3, 'r');
  limb(w, 22, 26, 25, 23, 26, 16, 0.6, 0.2, 'r');
  limb(w, 14, 20, 20, 17, 25, 11, 0.9, 0.3, 'r');
  limb(w, 20, 16, 21, 12, 20, 9, 0.5, 0.2, 'r');
  limb(w, 15, 13, 18, 9, 21, 5, 0.6, 0.2, 'r');
  limb(w, 14, 36, 22, 35, 29, 31, 0.9, 0.3, 'r');
  limb(w, 13, 25, 9, 22, 6, 19, 0.8, 0.3, 'r');
  limb(w, 8, 21, 5, 21, 3, 23, 0.4, 0.2, 'r');
  limb(w, 14, 33, 10, 31, 7, 32, 0.7, 0.3, 'r');
  limb(w, 15, 15, 12, 12, 11, 9, 0.5, 0.2, 'r');
  // jagged broken top
  w.set(15, 5, 'r'); w.set(17, 4, 'r'); w.set(16, 3, 'r');
  shadeWood(w, 'r', ['S', 'R', 'Q'], 4);
  // bare heartwood crack running up the trunk, and crust lichen on the lit side
  for (let y = 10; y < 40; y++) { const x = Math.round(15 + Math.sin(y * 0.35) * 0.9 - (y - 26) * 0.0); if (w.get(x, y) === 'R' && y % 5 !== 0) w.set(x, y, 'Q'); }
  for (const [x, y, k] of [[13, 34, 'w'], [14, 35, 'v'], [13, 22, 'w'], [12, 28, 'v'], [14, 16, 'w'], [13, 39, 'g'], [14, 40, 'f']])
    if (w.get(x, y) !== '.') w.set(x, y, k);
  w.outline('m');
  under(c, w);
  roots(c, 15, [[8, 45, 1.4], [22, 45, 1.4], [14, 47, 1], [25, 43, 0.8]], ['S', 'R', 'Q'], 'm');
  tuft(c, 4, 46, false); tuft(c, 24, 47, true);
  lichenFoot(c, 19.5, 44.8, 2, 7);
  return c;
}

const one = c => [{ ms: 1000, canvas: c }];
writeAnim(DIR, 'stunted_conifer', one(spruce()));
writeAnim(DIR, 'dwarf_birch', one(willow()));
writeAnim(DIR, 'dead_tree', one(snag()));
