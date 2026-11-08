// Jungle trees, 32x48 like the game's other trees (roots on row 47, so the pivot, 4 px above it, is row 44 on the
// centre of the tile). One tag per tree:
//   ceiba: emergent giant, pale trunk on plank buttresses, flat umbrella crown, a liana up the trunk.
//   fig: strangler fig, a trunk woven from roots, dense dark crown, aerial roots dropping to the floor.
//   broadleaf: round lush crown of glossy leaf clusters, short trunk, lianas looping under the crown.
//   flowering: the same kind of crown sprinkled with magenta blossom, petals fallen around its foot.
//   treefern: slender scaly trunk under a crown of long arching fern fronds.
// Like the jungle props they grow out of the floor: roots run into a contact shadow in the tile's own colours,
// nothing has an outline where it meets the ground, and the floor's tiny sprouts stand in front of the roots.
// Shares palette and drawing kit with sprites/jungle_props (../jungle_common.js).
// Run: node sprites/jungle_trees/generate.js
const { writeAnim, writePalette, hash } = require('../../tools/pixgen');
const { PALETTE, makeKit } = require('../jungle_common');
const DIR = __dirname;

writePalette(DIR, {
  ...PALETTE,
  // ceiba bark: light / mid / dark / outline
  G: 'cbc2a2', I: '9e957a', T: '6d6653', V: '2f2b23',
  // fig bark: light / mid / dark
  h: 'a8936f', l: '7b6a4e', z: '4e4232',
});

const { H, FEET, onTile, curve, clamp, blank, leaf, put, lay, stem, scale, shadow, rootIn, sprouts, anchor,
  lance, LEAF, LIME, FERN, frond, foliage } = makeKit(48);

// a crown of round leaf clusters [x, y, r, tone], drawn top to bottom so each lower cluster laps over the one above
// with its dark rim (the scalloped underside of the game's trees); leaf marks keep it from reading as balls
function crown(clusters, ramp, seed, tips = []) {
  const c = blank();
  for (const [x0, y0, x1, y1] of tips) lay(c, leaf(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 - 1, x1, y1, lance(0.9), ramp, { tone: 1 }));
  for (const [x, y, r, tone = 0] of clusters.slice().sort((a, b) => a[1] - b[1])) scale(c, x, y, r, ramp, tone, 'E');
  for (const [x, y, r] of clusters) for (let i = 0; i < 1; i++) {
    const mx = Math.round(x - r * 0.45 + hash(i, 1, seed + x) * r * 0.5), my = Math.round(y - r * 0.5 + hash(i, 2, seed + y) * r * 0.4);
    if (c.get(mx, my) === ramp[0] || c.get(mx, my) === ramp[1]) { c.set(mx, my, ramp[0]); c.set(mx + 1, my, ramp[1]); c.set(mx + 2, my + 1, ramp[3]); c.set(mx - 1, my + 1, ramp[1]); }
  }
  return c;
}

// a plank root: from the trunk's side down and out to the floor; its lit top edge, then its side face
function fin(c, sx, sy, cx, cy, ex, ey, h, [kTop, kSide], outline) {
  for (const p of curve(sx, sy, cx, cy, ex, ey, 80)) {
    const x = Math.floor(p.x), y = Math.floor(p.y), th = Math.round(h * (1 - p.t));
    for (let j = 0; j <= th; j++) if (y + j <= FEET + 2) c.set(x, y + j, j === 0 ? kTop : kSide);
  }
}

// a trunk column between x0 and x1 from y0 down to the feet: lit left edge, mid, dark right side, furrows
function trunk(c, x0, x1, y0, [kL, kM, kD], seed, furrow = kD) {
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= FEET; y++) {
    let k = x === x0 ? kL : x >= x1 - (x1 - x0 > 3 ? 1 : 0) ? kD : kM;
    if (k === kM && hash(x, y >> 1, seed) < 0.18) k = furrow;
    c.set(x, y, k);
  }
}

// a liana: a 1 px vine along a curve with small leaves now and then
function liana(c, x0, y0, cx, cy, x1, y1, seed) {
  curve(x0, y0, cx, cy, x1, y1, 80).forEach((p, i) => {
    const x = Math.floor(p.x), y = Math.floor(p.y);
    c.set(x, y, 'n');
    if (i % 9 === 4 && p.t > 0.1) { const s = hash(i, 3, seed) < 0.5 ? -1 : 1; c.set(x + s, y, 'L'); c.set(x + s, y + 1, 'D'); }
  });
}

// finish: no outline where anything meets the floor, and the pivot pixel on the last row
function finish(c) {
  for (let x = 0; x < 32; x++) {
    let y = H - 1; while (y >= 0 && c.px[y][x] === '.') y--;
    if (y >= FEET - 1 && 'OWXV'.includes(c.px[y][x]) && onTile(x, y)) c.px[y][x] = 'x';
  }
  return anchor(c);
}

const out = {};
const BARK = ['c', 'C', 'd'], PALE = ['G', 'I', 'T'], FIG = ['h', 'l', 'z'];

// ---------------------------------------------------------------- ceiba
{
  const c = blank();
  // back buttresses, trunk, front buttresses
  fin(c, 14, 35, 10, 39, 7, 40, 2, ['G', 'I']); fin(c, 18, 35, 22, 39, 25, 40, 2, ['I', 'T']);
  trunk(c, 13, 18, 15, PALE, 3, 'T');
  for (let y = 20; y <= 40; y += 5) { c.set(15, y, 'T'); c.set(16, y, 'T'); } // ring scars
  fin(c, 13, 31, 9, 37, 4, 45, 3, ['G', 'I']); fin(c, 18, 31, 23, 37, 27, 45, 3, ['I', 'T']);
  fin(c, 15, 37, 14, 42, 12, 46, 1, ['G', 'I']); fin(c, 17, 37, 18, 42, 20, 46, 1, ['I', 'T']);
  // branches spreading under the crown
  for (const [x1, y1] of [[7, 12], [25, 11]]) { stem(c, 15, 18, (15 + x1) / 2, 15, x1, y1, 'I', 'I'); stem(c, 16, 19, (16 + x1) / 2, 16, x1, y1 + 1, 'T', 'T'); }
  c.outline('V');
  const cr = crown([[16, 5, 4.6], [9, 6, 4.4], [23, 6, 4.4], [3, 9, 3.8], [29, 9, 3.8, 1], [12, 10, 4.6, 1], [20, 10, 4.6, 1], [6, 13, 3.6, 1], [26, 13, 3.6, 1], [16, 13, 3.8, 1]], LEAF, 1,
    [[3, 12, 0, 15], [29, 12, 31, 15]]);
  lay(c, cr);
  // foliage outline only around the crown
  const fo = blank(); lay(fo, cr); foliage(fo, 'O', 'E');
  for (let y = 0; y < H; y++) for (let x = 0; x < 32; x++) if (fo.px[y][x] === 'O' && c.px[y][x] === '.') c.px[y][x] = 'O';
  liana(c, 20, 15, 22, 28, 18, 40, 1);
  shadow(c, 16, 12, 4); rootIn(c, 12, 20, 1); sprouts(c, [[9, 46], [21, 47], [14, 47]]);
  out.ceiba = finish(c);
}

// ---------------------------------------------------------------- strangler fig
{
  const c = blank();
  // woven trunk: root strands crossing each other
  for (const [x0, x1, ph] of [[11, 13, 0], [13, 15, 1.7], [16, 18, 0.6], [18, 20, 2.4], [14, 17, 3.3]]) {
    for (let y = 22; y <= FEET; y++) {
      const off = Math.round(Math.sin(y * 0.35 + ph) * 1.2) + (y > 39 ? (x0 < 15 ? -(y - 39) : x0 > 16 ? y - 39 : 0) : 0);
      for (let x = x0; x <= x1; x++) c.set(x + off, y, x === x0 ? 'h' : x === x1 ? 'z' : 'l');
    }
  }
  c.outline('W');
  // aerial roots dropping from the crown to the floor
  for (const [x, top] of [[6, 25], [26, 25], [10, 29]]) for (let y = top; y <= 42; y++) c.set(x + (y > 38 ? (x < 16 ? -1 : 1) : 0), y, y > 39 ? 'z' : 'l');
  const cr = crown([[16, 5, 5.4, 1], [9, 8, 5.2, 1], [23, 8, 5.2, 1], [4, 14, 4.6, 1], [28, 14, 4.6, 2], [12, 14, 5.6, 1], [20, 14, 5.6, 1], [7, 21, 4.8, 2], [16, 21, 5.2, 1], [25, 21, 4.8, 2], [11, 26, 3.8, 2], [21, 26, 3.8, 2]], LEAF, 2,
    [[3, 12, 0, 9], [29, 12, 31, 9]]);
  const fo = blank(); lay(fo, cr); foliage(fo, 'O', 'E');
  lay(c, fo);
  shadow(c, 16, 12, 5); rootIn(c, 5, 27, 1); sprouts(c, [[11, 46], [20, 47]]);
  out.fig = finish(c);
}

// ---------------------------------------------------------------- broadleaf with lianas, and the flowering one
function roundTree(seed, clusters, tips) {
  const c = blank();
  fin(c, 14, 38, 11, 41, 9, 42, 1, ['h', 'l']); fin(c, 18, 38, 21, 41, 23, 42, 1, ['l', 'z']);
  trunk(c, 13, 18, 28, FIG, seed);
  fin(c, 13, 36, 9, 40, 6, 45, 2, ['h', 'l']); fin(c, 18, 36, 23, 40, 26, 45, 2, ['l', 'z']);
  fin(c, 15, 40, 14, 43, 13, 46, 1, ['h', 'l']);
  for (const [x1, y1] of [[8, 24], [24, 23]]) stem(c, 15, 31, (15 + x1) / 2, 28, x1, y1, 'l', 'l');
  c.outline('W');
  const cr = crown(clusters, LEAF, seed, tips);
  const fo = blank(); lay(fo, cr); foliage(fo, 'O', 'E');
  lay(c, fo);
  return c;
}
{
  const c = roundTree(6, [[16, 5, 5.5], [9, 8, 5.4], [23, 8, 5.4], [4, 14, 4.4], [28, 14, 4.4, 1], [12, 13, 5.6], [20, 13, 5.6, 1], [6, 20, 4.6, 1], [16, 19, 5.6, 1], [26, 20, 4.6, 1], [11, 25, 4.4, 2], [21, 25, 4.4, 2]],
    [[3, 11, 0, 8], [29, 11, 31, 8]]);
  // lianas looping under the crown and dangling on the right
  liana(c, 6, 24, 9, 35, 12, 29, 2);
  liana(c, 26, 24, 27, 31, 26, 38, 3);
  liana(c, 22, 29, 21, 33, 20, 36, 4);
  shadow(c, 16, 12, 6); rootIn(c, 6, 26, 1); sprouts(c, [[10, 46], [20, 47], [3, 44]]);
  out.broadleaf = finish(c);
}
{
  const c = roundTree(7, [[16, 5, 5.4], [9, 8, 5.2], [23, 8, 5.2], [4, 14, 4.4], [28, 14, 4.4, 1], [12, 13, 5.6], [20, 13, 5.6, 1], [7, 20, 4.8, 1], [16, 19, 5.4, 1], [25, 20, 4.8, 1], [11, 25, 4.2, 2], [21, 25, 4.2, 2]],
    [[3, 11, 0, 8], [29, 11, 31, 8]]);
  // blossom: little magenta clusters on the lit tops of the crown, darker ones in its shade
  for (const [x, y] of [[13, 2], [18, 3], [7, 5], [22, 5], [3, 11], [10, 10], [16, 9], [25, 11], [8, 16], [19, 15], [4, 18], [27, 18], [13, 20], [22, 21], [10, 25], [18, 25]]) {
    if (c.get(x, y) === '.' || c.get(x, y) === 'O') continue;
    const shade = x > 20 || y > 17;
    c.set(x, y, shade ? '&' : 'p'); c.set(x + 1, y, '&'); c.set(x, y + 1, shade ? '%' : '&'); c.set(x + 1, y + 1, '%');
    if (!shade) c.set(x, y - 1, c.get(x, y - 1) === 'O' ? 'O' : 'p');
  }
  shadow(c, 16, 12, 7); rootIn(c, 6, 26, 1);
  for (const [x, y] of [[8, 45], [11, 47], [22, 46], [25, 44], [19, 45]]) // fallen petals
    if (onTile(x, y, 0.5) && (c.get(x, y) === '.' || 'tUuvx'.includes(c.get(x, y)))) c.set(x, y, hash(x, y, 1) < 0.5 ? 'p' : '&');
  sprouts(c, [[13, 47], [3, 44]]);
  out.flowering = finish(c);
}

// ---------------------------------------------------------------- tree fern
{
  const c = blank();
  // scaly trunk, a little bent, with leaf scars and a fibrous flared foot
  for (let y = 14; y <= FEET; y++) {
    const off = Math.round(Math.sin((y - 14) / 30 * Math.PI) * 1.5), w = y > 40 ? 2 + (y - 40) : 2;
    for (let x = 15 - Math.floor(w / 2) + off; x <= 16 + Math.ceil(w / 2) + off - 1; x++) {
      const rel = x - (15 + off);
      c.set(x, y, rel <= -1 || (rel === 0 && w <= 2) ? 'c' : rel >= 2 ? 'd' : (x + y) % 3 === 0 ? 'd' : 'C');
    }
  }
  c.outline('W');
  const cr = blank();
  for (const [x1, y1, cx, cy, tone] of [[8, 1, 11, 3, 1], [24, 1, 21, 3, 1], [0, 10, 5, 3, 1], [31, 10, 26, 3, 1], [0, 24, 1, 8, 0], [31, 23, 30, 8, 0], [5, 31, 4, 16, 0], [27, 31, 28, 16, 0]])
    lay(cr, frond(16, 13, cx, cy, x1, y1, FERN, { len: 4, tone, gap: 2, droop: 0.7 }));
  // uncurling fiddleheads in the middle
  for (const [x, y] of [[14, 8], [18, 7]]) { cr.set(x, y, 'F'); cr.set(x + 1, y - 1, 'F'); cr.set(x + 1, y, 'g'); cr.set(x, y + 1, 'g'); cr.set(x, y + 2, 'g'); }
  foliage(cr, 'O', 'E');
  lay(c, cr);
  shadow(c, 16, 9, 8); rootIn(c, 13, 19, 1); sprouts(c, [[10, 46], [20, 47]]);
  out.treefern = finish(c);
}

for (const [name, c] of Object.entries(out)) {
  for (let y = FEET; y < H; y++) for (let x = 0; x < 32; x++) if ('tUuvxw'.includes(c.px[y][x]) && !onTile(x, y)) throw new Error(`${name}: floor at (${x},${y}) is off the tile`);
  writeAnim(DIR, name, [{ ms: 1000, canvas: c }]);
}
