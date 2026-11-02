// Taiga trees, 32x48, roots on row 47 like the game's trees. One frame per tag.
// Foliage is stacked tiers with scalloped lower edges, as in the game's trees (see sprites/tundra_a_trees).
// spruce_a: broad dark spruce, snow on the lit shoulders. spruce_b: tall narrow spruce. pine: Scots pine, bare orange
// upper trunk under two flat crowns. larch: golden autumn larch, airy tiers with the trunk showing between them.
// birch: white trunk, round crown of yellow leaves.
// Run: node sprites/taiga_trees/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  // spruce, dark cool green (darker and bluer than the game's forest green, to sit on the taiga moss)
  O: '0c2220', d: '163a33', m: '22503f', l: '33684c', h: '4f875b',
  // Scots pine needles, a warmer green
  Q: '14271a', P: '24452a', p: '356135', q: '4d7f41', k: '6e9a4f',
  // larch, gold
  Z: '4f2e0c', D: '9a5a16', M: 'c8841f', L: 'e6ae35', H: 'f6d76a',
  // birch, yellow
  Y: '4d3a0e', y: 'a8861d', u: 'd4b22d', U: 'efd659', V: 'fbefa0',
  // snow
  W: 'f1f5fb', w: 'cbd9ea',
  // bark: dark spruce bark / pine orange bark / birch white bark
  K: '2b1b14', B: '573826', b: '7d5638', n: '3f281b',
  R: '7a3a1e', r: 'b5622f', s: 'd9874a',
  X: '34302f', z: 'dcd6c8', x: 'f4f0e4', c: 'a39b8e',
  // moss tufts at the base (the taiga ground's moss)
  T: '1b3226', t: '3a6245', g: '578560',
});

// One tier of foliage: a dome whose lower edge is a row of round scallops rimmed in the outline colour, with a second
// row of scallop rims inside on tall tiers. ramp = [hi, light, mid, dark, outline]. Draw bottom tier first.
// snow > 0 puts that many rows of snow on the lit shoulder of the tier.
// `above` (the tier drawn over this one) adds the same snow just under its scalloped edge, where this tier shows.
function tierBottom({ cx, yB, w, p = 5, lean = 0 }, x) {
  const nd = (x + 0.5 - cx) / w, ph = (((x - cx - lean + 100 * p + p / 2) % p) + 0.5) / p;
  return Math.round(yB + 1.6 * Math.sin(Math.PI * ph) - 3.5 * nd ** 4);
}
function tier(c, t) {
  const { cx, yT, yB, w, ramp, lean = 0, snow = 0, above } = t;
  const [kH, kL, kM, kD, kO] = ramp, H = yB - yT, ks = [kH, kL, kM, kD], p = t.p || 5;
  const bottom = x => tierBottom(t, x);
  for (let x = Math.floor(cx - w); x <= cx + w; x++) {
    const nd = (x + 0.5 - cx) / w; if (Math.abs(nd) > 1) continue;
    const top = Math.round(yT + H * (1 - Math.sqrt(1 - nd * nd)) * 0.85), bot = bottom(x);
    for (let y = top; y <= bot; y++) {
      const fromTop = y - top, db = bot - y;
      const tone = (nd < -0.3 ? 1 : nd < 0.35 ? 2 : 3) - (fromTop < 2 ? 1 : 0) + (db <= 1 && nd > -0.5 ? 1 : 0);
      let k = db === 0 ? kO : ks[Math.max(0, Math.min(3, tone))];
      if (H >= 8 && db !== 0 && Math.abs(nd) < 0.8) { // inner row of scallop rims
        const ph = (((x - cx - lean + 100 * p) % p) + 0.5) / p, inner = Math.round(yB - 4 + 1.4 * Math.sin(Math.PI * ph));
        if (y === inner) k = kO; else if (y === inner - 1 && tone <= 2) k = ks[Math.max(0, tone - 1)];
      }
      const snowRows = snow + (nd < -0.3 ? 1 : 0);
      if (snow && db > 1 && nd < 0.3 && fromTop < snowRows) k = fromTop === snowRows - 1 && nd > -0.7 ? 'w' : 'W';
      if (snow && above && db > 1 && nd < 0.3) { // snow on the part this tier shows below the one above it
        const under = y - tierBottom(above, x);
        if (under >= 1 && under <= snowRows - 1) k = under === snowRows - 1 && nd > -0.7 ? 'w' : 'W';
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

// splayed roots like the game's trees, drawn behind what is already there
function roots(c, cx, keys, outline) {
  const r = new Canvas(32, 48);
  limb(r, [[cx, 37], [cx - 3, 42], [cx - 8, 45], [cx - 9, 46]], s => 3.5 - s, keys);
  limb(r, [[cx + 1, 37], [cx + 4, 42], [cx + 8, 44], [cx + 9, 45]], s => 3.5 - s, keys);
  limb(r, [[cx, 38], [cx - 1, 43], [cx - 2, 46]], s => 3 - s, keys);
  limb(r, [[cx + 1, 40], [cx + 3, 46]], s => 2 - s, keys);
  limb(r, [[cx - 1, 35], [cx - 1, 40]], () => 5, keys);
  r.outline(outline);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) c.under(x, y, r.get(x, y));
}

function tufts(c, spots) {
  for (const [x, y] of spots) c.stamp(x, y, ['.T..T.', 'TgT.Tg', 'TtgTtT', '.TtgT.', '..TT..']);
}

const SPRUCE = ['h', 'l', 'm', 'd', 'O'];
const BARK = ['b', 'B', 'n'];

// spruce_a: broad, five tiers, snow on the shoulders
{
  const c = new Canvas(32, 48);
  limb(c, [[16, 30], [16, 40]], () => 3, BARK);
  const tiers = [[1, 10, 4.5], [5, 16, 7.5], [10, 23, 10.5], [16, 30, 13], [22, 37, 15]]
    .map(([yT, yB, w]) => ({ cx: 16, yT, yB, w, p: 5, ramp: SPRUCE, snow: 2 }));
  tiers.forEach((t, i) => { t.above = tiers[i - 1]; });
  [...tiers].reverse().forEach(t => tier(c, t));
  c.outline('O');
  roots(c, 16, BARK, 'K');
  tufts(c, [[0, 42], [26, 42]]);
  writeAnim(DIR, 'spruce_a', [{ ms: 1000, canvas: c }]);
}

// spruce_b: tall and narrow, six short tiers, less snow, the tip leaning a little with the wind
{
  const c = new Canvas(32, 48);
  limb(c, [[16, 30], [16, 40]], () => 3, BARK);
  const tiers = [[0, 8, 3.5, -0.5], [3, 12, 5.5, 0], [7, 17, 7.5, 0], [11, 22, 9, 0], [16, 28, 10.5, 0], [22, 35, 12, 0]]
    .map(([yT, yB, w, lean]) => ({ cx: 16 + lean, yT, yB, w, p: 4, ramp: SPRUCE, lean, snow: 2 }));
  tiers.forEach((t, i) => { t.above = tiers[i - 1]; });
  [...tiers].reverse().forEach(t => tier(c, t));
  c.outline('O');
  roots(c, 16, BARK, 'K');
  tufts(c, [[2, 42], [24, 42]]);
  writeAnim(DIR, 'spruce_b', [{ ms: 1000, canvas: c }]);
}

// pine: tall bare trunk, orange in its upper half, two flat crowns offset to each side and a small top
{
  const c = new Canvas(32, 48);
  const PINE = ['k', 'q', 'p', 'P', 'Q'];
  limb(c, [[16, 40], [16, 30], [15, 20], [16, 8]], s => 4 - s * 0.6, ['s', 'r', 'R']);
  limb(c, [[16, 40], [16, 31]], () => 4, BARK); // grey-brown bark at the foot, orange higher up
  limb(c, [[15, 22], [9, 17]], s => 2 - s, ['s', 'r', 'R']); // limbs into the crowns
  limb(c, [[16, 16], [22, 12]], s => 2 - s, ['s', 'r', 'R']);
  const crowns = new Canvas(32, 48);
  tier(crowns, { cx: 10, yT: 11, yB: 20, w: 9.5, p: 5, ramp: PINE });
  tier(crowns, { cx: 21, yT: 5, yB: 14, w: 9.5, p: 5, ramp: PINE });
  tier(crowns, { cx: 15, yT: 0, yB: 7, w: 6, p: 4, ramp: PINE });
  crowns.outline('Q');
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) if (crowns.get(x, y) !== '.') c.set(x, y, crowns.get(x, y));
  // a couple of dead stubs on the bare trunk
  c.set(17, 27, 'R'); c.set(18, 26, 'R'); c.set(14, 31, 'R');
  c.outline('K');
  roots(c, 16, BARK, 'K');
  tufts(c, [[1, 42], [25, 42]]);
  writeAnim(DIR, 'pine', [{ ms: 1000, canvas: c }]);
}

// larch: golden cone of airy tiers with gaps, so the trunk shows between them
{
  const c = new Canvas(32, 48);
  const LARCH = ['H', 'L', 'M', 'D', 'Z'];
  limb(c, [[16, 2], [16, 40]], s => 1.5 + s * 2, BARK);
  [[1, 8, 3.5], [6, 14, 6.5], [12, 20, 9], [18, 27, 11.5], [25, 35, 13.5]].reverse()
    .forEach(([yT, yB, w]) => tier(c, { cx: 16, yT, yB, w, p: 5, ramp: LARCH }));
  c.outline('Z');
  roots(c, 16, BARK, 'K');
  tufts(c, [[0, 42], [26, 42]]);
  writeAnim(DIR, 'larch', [{ ms: 1000, canvas: c }]);
}

// birch: tall white trunk with dark marks, round crown of yellow leaves
{
  const c = new Canvas(32, 48);
  const BIRCH = ['V', 'U', 'u', 'y', 'Y'];
  limb(c, [[15, 20], [15, 40]], () => 3, ['x', 'z', 'c']);
  for (const [x, y] of [[14, 26], [16, 29], [14, 33], [16, 36]]) { c.set(x, y, 'X'); c.set(x + 1, y, 'X'); }
  [[2, 12, 8], [6, 18, 12.5], [12, 24, 14.5], [18, 29, 12]].reverse()
    .forEach(([yT, yB, w]) => tier(c, { cx: 16, yT, yB, w, p: 6, ramp: BIRCH }));
  c.outline('Y');
  roots(c, 15, ['x', 'z', 'c'], 'X');
  tufts(c, [[0, 42], [26, 42]]);
  writeAnim(DIR, 'birch', [{ ms: 1000, canvas: c }]);
}
