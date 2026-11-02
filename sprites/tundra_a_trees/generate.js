// Tundra A ("autumn tundra") trees, 32x48, roots on row 47 like the game's trees. One frame per tag.
// Foliage is stacked tiers with scalloped lower edges, as in the game's trees.
// stunted_conifer: short lopsided spruce, light frost on top. dwarf_birch: rust-red autumn crown, white trunk.
// dead_tree: bare grey snag with frost on the lit side of the branches.
// Run: node sprites/tundra_a_trees/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  // spruce, cool to warm
  O: '0f2a24', d: '1d4637', m: '2b5e43', l: '3f7a4c', h: '64995a',
  // dwarf birch crown, rust to amber
  Q: '4a160f', D: '7c2a1b', M: 'a03e22', L: 'c8602c', H: 'e69045',
  // frost
  W: 'eef4fb', w: 'c9d7ea',
  // spruce bark
  K: '2e1c14', B: '5a3a28', b: '7f5a3c', n: '412a1c',
  // birch bark
  Z: '3a3437', z: 'd8d2c4', y: 'f2eee2', x: '9c9488',
  // dead wood
  X: '2b2a33', g: '6e6870', G: '9d97a0', j: 'bdb8bf',
  // olive tundra grass tufts at the base
  T: '2f3a1c', t: '6f7a38', u: '9ea552',
});

// One tier of foliage: a dome whose lower edge is a row of round scallops rimmed in the outline colour, with a second
// row of scallop rims inside (offset by half a scallop) on tall tiers. ramp = [hi, light, mid, dark, outline].
// Tiers are drawn bottom first so each upper tier hangs over the next.
function tier(c, { cx, yT, yB, w, p = 5, ramp, lean = 0, snow = 0 }) {
  const [kH, kL, kM, kD, kO] = ramp, H = yB - yT, ks = [kH, kL, kM, kD];
  const bottom = x => {
    const nd = (x + 0.5 - cx) / w, ph = (((x - cx - lean + 100 * p + p / 2) % p) + 0.5) / p;
    return Math.round(yB + 1.6 * Math.sin(Math.PI * ph) - 3.5 * nd ** 4);
  };
  for (let x = Math.floor(cx - w); x <= cx + w; x++) {
    const nd = (x + 0.5 - cx) / w; if (Math.abs(nd) > 1) continue;
    const top = Math.round(yT + H * (1 - Math.sqrt(1 - nd * nd)) * 0.85), bot = bottom(x);
    for (let y = top; y <= bot; y++) {
      const fromTop = y - top, db = bot - y;
      const t = (nd < -0.3 ? 1 : nd < 0.35 ? 2 : 3) - (fromTop < 2 ? 1 : 0) + (db <= 1 && nd > -0.5 ? 1 : 0);
      let k = db === 0 ? kO : ks[Math.max(0, Math.min(3, t))];
      if (H >= 8 && db !== 0 && Math.abs(nd) < 0.8) { // inner row of scallop rims
        const ph = (((x - cx - lean + 100 * p) % p) + 0.5) / p, inner = Math.round(yB - 4 + 1.4 * Math.sin(Math.PI * ph));
        if (y === inner) k = kO; else if (y === inner - 1 && t <= 2) k = ks[Math.max(0, t - 1)];
      }
      // snow resting on the lit shoulder of the tier
      if (snow && db > 1 && nd < 0.25 && fromTop < snow + (nd < -0.3 ? 1 : 0)) k = fromTop === snow - 1 + (nd < -0.3 ? 1 : 0) && nd > -0.6 ? 'w' : 'W';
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

// splayed roots like the game's trees: a flared base and three roots reaching the last rows (drawn behind)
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

// olive grass tufts beside the roots
function tufts(c, spots) {
  for (const [x, y] of spots) c.stamp(x, y, ['.T..T.', 'TuT.Tu', 'TtuTtT', '.TtuT.', '..TT..']);
}

// snow on upward-facing edges, mostly on the lit left side
function frost(c, keys, n, seed) {
  for (let y = 1; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const up = c.get(x, y - 1);
    if (!keys.includes(c.get(x, y)) || (up !== '.' && !/[OXQ]/.test(up))) continue;
    if (hash(x, y, seed) < n && x < c.w * 0.6) {
      c.set(x, y, 'W');
      if (keys.includes(c.get(x, y + 1)) && hash(x, y + 1, seed) < 0.5) c.set(x, y + 1, 'w');
    }
  }
}

// stunted conifer: four tiers, narrow and a bit lopsided (the wind pushes the skirts to the right)
{
  const c = new Canvas(32, 48);
  const ramp = ['h', 'l', 'm', 'd', 'O'];
  limb(c, [[16, 30], [16, 40]], () => 3, ['b', 'B', 'n']);
  [[3, 14, 5, 0], [9, 21, 8, 1], [15, 28, 11, 1.5], [21, 35, 13.5, 2]].reverse()
    .forEach(([yT, yB, w, lean]) => tier(c, { cx: 16 + lean, yT, yB, w, p: 5, ramp, lean, snow: 2 }));
  c.outline('O');
  roots(c, 16, ['b', 'B', 'n'], 'K');
  tufts(c, [[0, 42], [26, 41]]);
  writeAnim(DIR, 'stunted_conifer', [{ ms: 1000, canvas: c }]);
}

// dwarf birch: a round rust-red crown of short wide tiers on a white trunk
{
  const c = new Canvas(32, 48);
  const ramp = ['H', 'L', 'M', 'D', 'Q'];
  limb(c, [[15, 26], [15, 40]], () => 3, ['y', 'z', 'x']);
  for (const [x, y] of [[14, 31], [16, 34], [14, 36]]) { c.set(x, y, 'Z'); c.set(x + 1, y, 'Z'); }
  [[3, 13, 8], [8, 20, 12.5], [14, 27, 14.5], [21, 32, 12]].reverse()
    .forEach(([yT, yB, w]) => tier(c, { cx: 16, yT, yB, w, p: 6, ramp }));
  c.outline('Q');
  roots(c, 15, ['y', 'z', 'x'], 'Z');
  tufts(c, [[0, 42], [26, 41]]);
  writeAnim(DIR, 'dwarf_birch', [{ ms: 1000, canvas: c }]);
}

// dead tree: forked bare snag, frost on the lit (upper-left) edges
{
  const c = new Canvas(32, 48);
  const k = ['j', 'G', 'g'];
  limb(c, [[15, 41], [15, 34], [17, 24], [19, 14], [22, 5]], s => 4.5 - s, k);
  limb(c, [[16, 30], [11, 22], [7, 15], [5, 9]], s => 3 - s, k);
  limb(c, [[17, 22], [24, 17], [28, 13]], s => 2.5 - s, k);
  for (const pts of [[[11, 21], [13, 14], [12, 9]], [[7, 15], [3, 13]], [[19, 14], [15, 9], [14, 5]], [[24, 17], [26, 22]], [[22, 5], [24, 2]], [[5, 9], [3, 5]]])
    limb(c, pts, () => 1, k);
  c.outline('X');
  frost(c, ['j', 'G'], 0.5, 11);
  roots(c, 15, k, 'X');
  tufts(c, [[2, 42], [24, 42]]);
  writeAnim(DIR, 'dead_tree', [{ ms: 1000, canvas: c }]);
}
