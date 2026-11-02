// Desert props, 32x32 cells, base on rows 29-30 and centred (the game pivots on the feet), sized like the game's
// Rocks/Small, Rocks/Medium, Rocks/Large and Plants/Bush. One tag per family:
// rocks: sandstone pebbles, medium rock, large layered boulder, flat layered slab (red sandstone, reads on the sand).
// plants: agave, tumbleweed, dry grass tuft, brittlebush in flower.
// Run: node sprites/desert_props/generate.js
const { Canvas, writeAnim, writePalette, bezier, lit, shadow, hash } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  // red sandstone: highlight / light / mid / dark / outline, strata band
  A: 'eab47e', a: 'd09062', c: 'ae6e46', C: '844c32', X: '4e2a1e', k: '9a5a3a',
  // faceted boulders: ridge glint / top plane / lit face / front face / shade face (violet) / deep shade, cracks / outline,
  // contact shadow (translucent so it darkens whatever sand it sits on)
  R: 'f6d2b0', r: 'e2a882', e: 'c07858', E: '9c5444', d: '723a3e', D: '4e2632', W: '2e1822', S: '3a1a1c80',
  // agave: highlight / light / mid / dark / outline, spine tips
  G: 'acc8a0', g: '80a88a', m: '5e8a6e', M: '3f6650', O: '22402f', t: '6e3a28',
  // tumbleweed: light / mid / dark / outline
  T: 'dcbc7c', u: 'b08a50', U: '7a5a30', K: '4e3820',
  // dry grass: light / mid / dark / outline
  Y: 'e8d48c', y: 'c6aa56', v: '967c36', V: '5a4a1e',
  // brittlebush: highlight / light / mid / dark / outline, flower / flower centre
  B: 'bac69c', b: '98a67c', n: '76845c', N: '56603f', Z: '2e3a24', F: 'f6d248', f: 'c8901e',
});

// ---- rocks ----

// rock from lumps [cx, cy, rx, ry]; strata = darker broken bands across the lower faces every 3 rows
function rock(lumps, { strata = false, crack = false, seed = 1 } = {}) {
  const c = new Canvas(32, 32);
  for (const [cx, cy, rx, ry] of lumps) c.ellipse(cx, cy, rx, ry, lit(['A', 'a', 'c', 'C']));
  if (strata) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const k = c.get(x, y);
    if ((k === 'a' || k === 'c') && y % 3 === 0 && hash(x, y, seed) < 0.8) c.set(x, y, k === 'a' ? 'c' : 'k');
  }
  if (crack) { // only on the rock itself, never past its edge
    const [bx, by, , bry] = lumps[0];
    for (const [x, y] of bezier(c, bx + 1, by - bry * 0.6, bx + 3, by, bx + 1, by + bry * 0.5)) if (c.get(x, y) !== '.') c.set(x, y, 'C');
  }
  c.outline('X');
  return c;
}

// faceted rock: each piece = { faces: [[key, polygon]...] } painted in order (first one is the silhouette), outlined
// on its own and stacked back to front; then lit ridges, darker ground row, cracks and a contact shadow on the sand
const inPoly = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
function facetRock(pieces, { cracks = [], strata = [], shade = [], seed = 1 } = {}) {
  const c = new Canvas(32, 32);
  for (const { faces } of pieces) {
    const p = new Canvas(32, 32);
    for (const [k, pts] of faces) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (inPoly(pts, x + 0.5, y + 0.5)) p.set(x, y, k);
    // lit ridge where the top plane meets a face below it, broken here and there
    for (let y = 0; y < 31; y++) for (let x = 0; x < 32; x++)
      if (p.get(x, y) === 'r' && 'eEd'.includes(p.get(x, y + 1)) && hash(x, y, seed) < 0.8) p.set(x, y, 'R');
    // the rows touching the ground sit in their own shade
    for (let x = 0; x < 32; x++) for (let y = 31; y >= 0; y--) if (p.get(x, y) !== '.') {
      p.set(x, y, { r: 'e', e: 'E', E: 'd', d: 'D', R: 'r' }[p.get(x, y)]);
      break;
    }
    p.outline('W');
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) c.set(x, y, p.get(x, y));
  }
  // strata: darker broken bands along the side faces
  for (const [y, x0, x1] of strata) for (let x = x0; x <= x1; x++)
    if (hash(x, y, seed) < 0.85) c.set(x, y, { e: 'E', E: 'd', d: 'D' }[c.get(x, y)] || c.get(x, y));
  for (const [x, y, k] of shade) c.set(x, y, k);
  // cracks: dark line with its lit lower-right lip
  for (const pts of cracks) for (const [x, y] of pts) {
    if (!'rRedE'.includes(c.get(x, y))) continue;
    c.set(x, y, 'D');
    if ('rReE'.includes(c.get(x + 1, y)) && !pts.some(([px, py]) => px === x + 1 && py === y)) c.set(x + 1, y, c.get(x + 1, y) === 'E' ? 'e' : c.get(x + 1, y));
  }
  shadow(c, 16, 30, 13.5, 1.5, 'S');
  return c;
}

const rocks = [
  rock([[12, 28, 2.8, 2], [18, 29, 2.2, 1.5], [21, 27, 1.6, 1.2]]),
  // rounded boulder with a chip at its foot: lit cap, left face, front face, shadowed right face
  facetRock([
    { faces: [
      ['E', [[8, 16.5], [13, 15], [18, 15.5], [21.5, 18], [23, 22], [22.5, 29], [14, 30.5], [7, 29.5], [5, 25], [5.5, 19.5]]],
      ['r', [[8, 16.5], [13, 15], [18, 15.5], [16, 19], [12, 21.5], [5.5, 19.5]]],
      ['e', [[18, 15.5], [21.5, 18], [19.5, 21], [16, 19]]],
      ['e', [[5.5, 19.5], [12, 21.5], [12.5, 30.5], [7, 29.5], [5, 25]]],
      ['d', [[19.5, 21], [21.5, 18], [23, 22], [22.5, 29], [18, 30.5]]],
    ] },
    { faces: [
      ['E', [[20, 25], [24, 23.5], [27.5, 25.5], [27.5, 29], [25, 30.5], [20, 30.5], [19, 28]]],
      ['r', [[20, 25], [24, 23.5], [27.5, 25.5], [25, 27], [20.5, 27]]],
      ['d', [[25, 27], [27.5, 25.5], [27.5, 29], [25, 30.5]]],
    ] },
  ], { cracks: [[[15, 22], [15, 23], [16, 24], [16, 25], [15, 26], [15, 27]], [[10, 17], [11, 18], [12, 18]]], seed: 2 }),
  rock([[15, 22, 9, 8.5], [23, 26.5, 5, 4]], { strata: true, seed: 3 }),
  // flat layered slab: wide lower ledge with a smaller slab resting on its back, leaving a lit step on the left
  facetRock([
    { faces: [
      ['E', [[3.5, 25], [7, 23], [25, 22.5], [28.5, 24.5], [28.5, 29], [26, 30.5], [6, 30.5], [3.5, 28.5]]],
      ['r', [[3.5, 25], [7, 23], [25, 22.5], [28.5, 24.5], [26, 26.5], [5.5, 26.5]]],
      ['e', [[3.5, 25], [5.5, 26.5], [7, 30.5], [6, 30.5], [3.5, 28.5]]],
      ['d', [[26, 26.5], [28.5, 24.5], [28.5, 29], [26, 30.5]]],
    ] },
    { faces: [
      ['E', [[9, 20], [13, 18.5], [21, 18.5], [23, 20.5], [22, 24.5], [10, 25], [8, 23]]],
      ['r', [[9, 20], [13, 18.5], [21, 18.5], [23, 20.5], [21, 22], [10, 22.5]]],
      ['e', [[8, 23], [9, 20], [10, 22.5], [11, 25], [10, 25]]],
      ['d', [[21, 22], [23, 20.5], [22, 24.5], [20, 25]]],
    ] },
  ], { strata: [[28, 4, 28]], cracks: [[[17, 27], [17, 28], [18, 29]], [[14, 23], [14, 24]], [[10, 27], [10, 28]]], seed: 5 }),
];

// ---- plants ----

// agave: thick pointed leaves fanning out of the base, back (upright) leaves first, each outlined on its own
const agave = new Canvas(32, 32);
for (const [tx, ty, front] of [[15, 11, 0], [20, 13, 0], [11, 15, 0], [24, 18, 0], [7, 20, 0], [27, 24, 1], [5, 25, 1], [17, 20, 1], [12, 22, 1]]) {
  const leaf = new Canvas(32, 32);
  const bx = 16 + Math.sign(tx - 16), by = 29;
  const pts = bezier(leaf, bx, by, (bx + tx) / 2 + (tx < 16 ? 1 : -1), (by + ty) / 2 + 2, tx, ty);
  pts.forEach(([x, y], i) => {
    const t = i / (pts.length - 1), w = t < 0.5 ? 2 : t < 0.85 ? 1 : 0;
    for (let o = 0; o <= w; o++) leaf.set(x + o, y, o === 0 ? (front ? 'g' : 'G') : o === w ? 'M' : 'm');
  });
  leaf.outline('O');
  leaf.set(tx, ty - 1, 't');
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (leaf.get(x, y) !== '.') agave.set(x, y, leaf.get(x, y));
}

// tumbleweed: a ball of crossing twigs, open in the middle, rim drawn as a broken outline
const tumble = new Canvas(32, 32);
tumble.ellipse(16, 24, 8, 6.5, (dx, dy, x, y) => {
  const d = dx * dx + dy * dy, twig = (x + y) % 3 === 0 || (x - y + 64) % 4 === 0;
  if (d > 0.7) return hash(x, y, 9) < 0.75 ? (dx + dy < 0 ? 'u' : 'U') : '.';
  if (!twig) return '.';
  return dx * 0.6 + dy * 0.8 < -0.3 ? 'T' : dx * 0.6 + dy * 0.8 < 0.4 ? 'u' : 'U';
});
tumble.outline('K');

// dry grass: curved blades from one root, seed heads on the tallest
const grass = new Canvas(32, 32);
for (const [x1, y1, cx, k] of [[9, 17, 13, 'y'], [22, 16, 19, 'y'], [13, 13, 15, 'Y'], [18, 12, 17, 'Y'], [6, 23, 11, 'v'], [26, 22, 21, 'v'], [16, 15, 16, 'Y']]) {
  bezier(grass, 16 + Math.sign(x1 - 16), 29, cx, 22, x1, y1, k);
  bezier(grass, 16 + Math.sign(x1 - 16) + (x1 < 16 ? 1 : -1), 29, cx, 24, x1 + (x1 < 16 ? 1 : -1), y1 + 3, 'v');
}
for (const [x, y] of [[13, 13], [18, 12], [16, 15]]) grass.stamp(x - 1, y - 3, ['.Y.', 'YyY', '.y.']);
grass.outline('V');

// brittlebush: low dome of grey-green leaf clumps with yellow daisies standing above it
const bush = new Canvas(32, 32);
for (const [x, y, r, tone] of [[16, 21, 4, 0], [11, 24, 4, 0], [21, 24, 4, 1], [8, 27, 3, 1], [16, 26, 4.5, 0], [24, 27, 3, 1]]) {
  bush.ellipse(x, y, r, r * 0.9, (dx, dy) => { const s = dx * 0.55 + dy * 0.85 + tone * 0.4; return s < -0.7 ? 'B' : s < -0.1 ? 'b' : s < 0.55 ? 'n' : 'N'; });
}
for (const [x, y] of [[11, 17], [16, 15], [21, 17], [8, 21], [25, 21], [14, 19]]) { bush.set(x, y + 2, 'n'); bush.set(x, y + 1, 'n'); }
bush.outline('Z');
for (const [x, y] of [[11, 17], [16, 15], [21, 17], [8, 21], [25, 21], [14, 19]]) bush.stamp(x - 1, y - 1, ['.F.', 'FfF', '.F.']);

writeAnim(DIR, 'rocks', rocks.map(canvas => ({ ms: 1000, canvas })));
writeAnim(DIR, 'plants', [agave, tumble, grass, bush].map(canvas => ({ ms: 1000, canvas })));
