// Tundra B trees (winter / glacial tundra), 32x48, roots reaching row 47 like the game's trees, one frame per tag.
// Wind blows from the left: crowns lean right, the windward (left, also lit) side carries rime and snow.
// stunted_conifer: krummholz spruce, dense snow-buried skirt plus a flagged top. dwarf_birch: multi-stem, white bark,
// bare twigs with a few last frozen leaves. dead_tree: grey snag with a broken top and snow along every branch.
// Run: node sprites/tundra_b_trees/generate.js
const { Canvas, writeAnim, writePalette, bezier, shadow, hash } = require('../../tools/pixgen');
const PAL = require('../tundra_b_terrain/palette_b');
const DIR = __dirname;
writePalette(DIR, PAL);

const GL = 44; // trunk base row; roots and tufts go down to 47
const SNOW = 'WwcvI';

// merge `top` over `c`
const over = (c, top) => { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) c.set(x, y, top.get(x, y)); };
const under = (c, bot) => { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) c.under(x, y, bot.get(x, y)); };

// bezier limb, `w` px thick to the right of the curve: lit pixel on the left, shade on the right
function limb(c, x0, y0, cx, cy, x1, y1, w0, w1, keys) {
  const pts = bezier(c, x0, y0, cx, cy, x1, y1);
  pts.forEach(([x, y], i) => {
    const w = Math.max(1, Math.round(w0 + (w1 - w0) * i / (pts.length - 1)));
    for (let k = 0; k < w; k++) c.set(x + k, y, w === 1 ? keys[1] : k === 0 ? keys[0] : k === w - 1 ? keys[2] : keys[1]);
  });
  return pts;
}

// snow caps: every pixel of `keys` with open air above gets snow; deeper on the windward/lit left
function snowOn(c, keys, seed, depthL = 2, depthR = 1, cutX = 16) {
  const caps = [];
  for (let y = 1; y < c.h; y++) for (let x = 0; x < c.w; x++)
    if (keys.includes(c.get(x, y)) && c.get(x, y - 1) === '.') {
      const r = hash(x, y, seed);
      if (r < 0.15) continue;
      const d = (x < cutX ? depthL : depthR) + (r > 0.8 ? 1 : 0);
      caps.push([x, y, d]);
    }
  for (const [x, y, d] of caps) {
    for (let k = 1; k <= d; k++) c.set(x, y - k, k === d ? 'W' : 'w');
    if (x >= cutX && hash(x, y, seed + 1) < 0.6) c.set(x, y - 1, 'c'); // the lee side of the cap is in shade
  }
}

// snow mound around the base, painted behind everything already there
function snowBase(c, cx, rx, ry = 2.2) {
  for (let y = GL - 4; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - (GL + 0.8)) / ry;
    if (dx * dx + dy * dy <= 1) c.under(x, y, dy < -0.3 && dx < 0.3 ? 'W' : dy < 0.45 ? 'w' : dx < 0.2 ? 'c' : 'v');
  }
}

// straw grass tuft poking out of the snow at the base, outlined dark like the game's tufts
function tuft(t, x, y, flip) {
  const s = flip ? -1 : 1;
  t.line(x, y, x - 1 * s, y - 3, 'y'); t.set(x - 1 * s, y - 3, 'Y');
  t.line(x + 1 * s, y, x + 2 * s, y - 2, 'y'); t.set(x + 2 * s, y - 2, 'Y');
  t.set(x, y, 'Z'); t.set(x + 1 * s, y, 'Z');
}

// roots splayed over the snow mound, with tufts
function roots(c, cx, keys, spread = 6) {
  const t = new Canvas(c.w, c.h);
  // chunky splayed roots like the game's trees: two long side roots, three short front ones
  limb(t, cx, GL - 3, cx - 3, GL - 1, cx - spread, GL + 2, 3, 1, keys);
  limb(t, cx + 1, GL - 3, cx + 5, GL - 1, cx + spread + 1, GL + 2, 3, 1, keys);
  limb(t, cx, GL - 2, cx - 2, GL + 1, cx - 3, GL + 3, 2, 1, keys);
  limb(t, cx + 1, GL - 2, cx + 1, GL + 1, cx + 1, GL + 3, 2, 1, keys);
  limb(t, cx + 2, GL - 2, cx + 4, GL + 1, cx + 5, GL + 3, 2, 1, keys);
  return t;
}

function finish(c, cx, base) {
  snowBase(c, cx, base);
  c.outline('U', ['W', 'w', 'c', 'v']);
  const t = new Canvas(32, 48);
  tuft(t, cx - base - 1, 46); tuft(t, cx + base + 1, 47, true); tuft(t, cx + 4, 47);
  const tt = new Canvas(32, 48); over(tt, t); tt.outline('z', ['y', 'Y', 'Z']);
  under(c, tt);
  over(c, t);
  shadow(c, cx + 1, GL + 1.5, base + 3, 2.6, 'x');
  return c;
}

// ---------------------------------------------------------------- krummholz spruce
function needleClump(c, cx, cy, rx, ry, seed, snow = 1) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
    if (d > 1) continue;
    if (dy > 0.3 && d > 0.6 && hash(x, y, seed) < 0.45) continue; // ragged needle tips underneath
    const s = dx * 0.55 + dy * 0.85;
    c.set(x, y, s < -0.45 ? 'N' : s < 0.35 ? 'n' : 'm');
  }
  // snow load on top, deeper on the windward left; lumpy lower edge
  for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    let y0 = -1;
    for (let y = 0; y < c.h; y++) if ('Nnm'.includes(c.get(x, y))) { y0 = y; break; }
    if (y0 < 0 || y0 > cy + ry * 0.2) continue;
    const dx = (x + 0.5 - cx) / rx;
    const d = Math.round(snow * (dx < -0.2 ? 2.2 : dx < 0.4 ? 1.6 : 0.9) * (ry / 3) + hash(x, 3, seed) * 1.2);
    for (let k = 0; k < d; k++) c.set(x, y0 + k, k === d - 1 ? (dx < 0.3 ? 'w' : 'c') : dx < 0.2 ? 'W' : 'w');
    if (dx > 0.2 && d > 1) c.set(x, y0 + d - 1, 'v');
  }
}

function conifer() {
  const c = new Canvas(32, 48);
  // trunk, leaning right, visible between the tufts
  const tr = new Canvas(32, 48);
  limb(tr, 14, GL, 11, 24, 21, 4, 3, 1, ['b', 'K', 'K']);
  // dead windward stubs: bare twigs on the left, rimed
  for (const [x0, y0, x1, y1] of [[17, 13, 13, 10], [15, 18, 9, 16], [16, 18, 12, 14], [13, 23, 7, 22], [13, 29, 9, 27]]) tr.line(x0, y0, x1, y1, 'b');
  over(c, tr);
  // foliage: snow-buried skirt first (back), then flagged tufts from the bottom up so each tuft hangs over the next
  needleClump(c, 16, 36.5, 15.5, 5.5, 1, 1.1);
  needleClump(c, 7, 33.5, 5, 2.6, 2, 1.2);
  needleClump(c, 21, 29.5, 10, 3, 3);
  needleClump(c, 23.5, 24.5, 7.5, 2.6, 4);
  needleClump(c, 20.5, 20, 5.5, 2.3, 5);
  needleClump(c, 24.5, 15.5, 6.5, 2.3, 6);
  needleClump(c, 22.5, 10.5, 4.5, 2.2, 7);
  needleClump(c, 22, 6, 2.6, 2, 8);
  c.set(21, 3, 'n'); c.set(21, 2, 'w');
  // rime feathers growing into the wind on the left edge of every tuft
  for (let y = 0; y < 48; y++) for (let x = 1; x < 32; x++)
    if ('Nn'.includes(c.get(x, y)) && c.get(x - 1, y) === '.' && hash(x, y, 9) < 0.55) c.set(x - 1, y, 'w');
  snowOn(c, ['b'], 12, 1, 1, 32);
  c.outline('M', ['N', 'n', 'm', 'b', 'K']);
  c.outline('u', ['W', 'w', 'c', 'v']);
  const r = roots(c, 14, ['b', 'K', 'K']);
  r.outline('k'); under(c, r);
  return finish(c, 15, 9);
}

// ---------------------------------------------------------------- dwarf birch
function birch() {
  const c = new Canvas(32, 48);
  // twig haze: the bare crown reads as a soft rounded mass of fine twigs, leaning downwind (right)
  const lobes = [[19, 13.5, 10.5, 7.5], [10.5, 21.5, 6, 4.5], [25.5, 21, 6, 4.5], [22.5, 7, 5.5, 4]];
  const hz = new Canvas(32, 48);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) {
    let best = 9, s = 0;
    for (const [cx, cy, rx, ry] of lobes) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
      if (d < best) { best = d; s = dx * 0.55 + dy * 0.85; }
    }
    const r = hash(x, y, 41);
    if (best > 1 || (best > 0.7 && r < 0.45)) continue; // ragged twiggy edge
    let k = s < -0.45 ? 'h' : s < 0.35 ? (r < 0.5 ? 'b' : 'H') : 'K';  // red-brown birch twigs
    if (r < 0.16) k = 'K'; else if (r > 0.93 && k !== 'K') k = 'o';
    hz.set(x, y, k);
  }
  // twigs sticking out past the haze, mostly upward and downwind
  const tips = [];
  for (const [x0, y0, x1, y1] of [[22, 5, 25, 1], [18, 7, 16, 3], [27, 9, 30, 6], [29, 17, 31, 15], [30, 22, 31, 25], [9, 18, 6, 15], [6, 22, 3, 21], [14, 9, 11, 6], [26, 4, 28, 2], [5, 25, 3, 27]]) {
    hz.line(x0, y0, x1, y1, 'h'); tips.push([x1, y1]);
  }
  over(c, hz);
  // stems: white bark, lit left; papery dark marks
  const st = new Canvas(32, 48);
  const stems = [
    [15, GL, 10, 27, 21, 9, 3, 2],
    [16, GL, 22, 36, 26, 22, 2, 1],
    [14, GL, 6, 34, 10, 22, 2, 1],
  ];
  const stemPts = stems.map(([a, b, d, e, f, g, w0, w1]) => limb(st, a, b, d, e, f, g, w0, w1, ['W', 'c', 'v']));
  stemPts.forEach((pts, si) => pts.forEach(([x, y], i) => { if (i % 4 === si % 2 && i > 2) st.set(x + (i % 8 < 4 ? 0 : 1), y, 'k'); }));
  // main limbs inside the crown, dark against the haze
  for (const [x0, y0, x1, y1] of [[20, 12, 25, 8], [19, 15, 13, 11], [21, 10, 22, 4], [25, 24, 28, 19], [10, 24, 7, 19]]) st.line(x0, y0, x1, y1, 'K');
  over(c, st);
  // rime on the windward/top edge of the crown
  for (let y = 1; y < 40; y++) for (let x = 0; x < 32; x++)
    if ('ohHKb'.includes(c.get(x, y)) && c.get(x, y - 1) === '.' && hash(x, y, 21) < (x < 20 ? 0.8 : 0.35)) c.set(x, y - 1, x < 20 ? 'W' : 'w');
  for (let y = 0; y < 40; y++) for (let x = 1; x < 32; x++)
    if ('ohb'.includes(c.get(x, y)) && c.get(x - 1, y) === '.' && hash(x, y, 22) < 0.5) c.set(x - 1, y, 'w');
  // the last frozen leaves, mostly on the sheltered right side
  const leaves = [[23, 10], [26, 13], [27, 18], [21, 17], [24, 21], [14, 15], [17, 9], [12, 20], [28, 23], [25, 6], [20, 20], [8, 21], ...tips.slice(2, 4)];
  leaves.forEach(([x, y], i) => { c.set(x, y, i % 3 ? 'Y' : 'y'); if (i % 4 === 1) c.set(x + 1, y + 1, 'y'); });
  c.outline('k', ['W', 'c', 'v', 'K', 'o', 'h', 'H', 'b', 'w', 'Y', 'y']);
  const r = roots(c, 14, ['c', 'v', 'v'], 5);
  r.outline('k'); under(c, r);
  return finish(c, 15, 8);
}

// ---------------------------------------------------------------- dead tree
function dead() {
  const c = new Canvas(32, 48);
  const keys = ['B', 'b', 'K'];
  limb(c, 13, GL, 10, 28, 19, 8, 4, 2, keys);
  // broken, splintered top
  c.set(19, 7, 'B'); c.set(20, 6, 'b'); c.set(19, 5, 'B'); c.set(21, 7, 'b'); c.set(21, 6, 'B');
  // thick limbs swept downwind (right); the windward side keeps only short broken stubs
  limb(c, 13, 31, 9, 29, 7, 25, 2, 1, keys);
  limb(c, 7, 25, 6, 23, 7, 21, 1, 1, keys);
  limb(c, 13, 21, 10, 19, 10, 15, 2, 1, keys);
  limb(c, 14, 27, 21, 26, 29, 21, 2, 1, keys);
  limb(c, 29, 21, 30, 19, 31, 18, 1, 1, keys);
  limb(c, 16, 18, 22, 17, 28, 12, 2, 1, keys);
  limb(c, 17, 13, 21, 11, 23, 6, 2, 1, keys);
  limb(c, 15, 35, 21, 35, 25, 32, 2, 1, keys);
  for (const [x0, y0, x1, y1] of [[22, 25, 23, 21], [26, 23, 28, 25], [21, 17, 21, 13], [25, 15, 28, 16], [26, 13, 27, 9], [22, 34, 26, 35], [10, 17, 8, 15]])
    c.line(x0, y0, x1, y1, 'b');
  // knot hole and bark seams
  c.set(14, 33, 'k'); c.set(13, 37, 'K'); c.set(15, 28, 'K');
  snowOn(c, ['B', 'b', 'K'], 31, 2, 1, 17);
  c.outline('k', ['B', 'b', 'K']);
  c.outline('U', ['W', 'w', 'c', 'v']);
  const r = roots(c, 13, keys, 7);
  r.outline('k'); under(c, r);
  return finish(c, 15, 9);
}

const one = c => [{ ms: 1000, canvas: c }];
writeAnim(DIR, 'stunted_conifer', one(conifer()));
writeAnim(DIR, 'dwarf_birch', one(birch()));
writeAnim(DIR, 'dead_tree', one(dead()));
