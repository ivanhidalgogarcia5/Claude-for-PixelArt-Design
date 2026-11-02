// Tundra A ("autumn tundra") props, 32x32 cells, base on rows 28-30 and centred (the game pivots on the feet).
// rocks: small, medium, large (orange lichen + a little snow). shrubs: rust dwarf birch, lingonberry, straw tussock.
// plants: cotton grass, arctic flowers, reindeer lichen, olive grass tufts. decor: antler, cairn, frozen puddle, snowdrift.
// Run: node sprites/tundra_a_props/generate.js
const { Canvas, writeAnim, writePalette, bezier, lit, hash } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  X: '2b2d3a', A: 'c6cad3', a: 'a0a5b3', c: '7b8091', C: '565b6c', // rock
  e: 'd08a3a', E: '9c5a28', // orange crustose lichen
  W: 'f1f5fb', w: 'd2dded', v: 'a7b7d0', U: '6f82a6', // snow
  Q: '4a160f', D: '7c2a1b', M: 'a03e22', L: 'c8602c', H: 'e69045', // rust dwarf birch leaves
  O: '0f2a24', d: '1d4637', m: '2b5e43', l: '3f7a4c', // lingonberry leaves
  R: 'c8323a', r: '7e1d2a', p: 'f58c8c', // berries
  K: '4a3a1c', y: '8a7038', Y: 'b89a50', Z: 'e0c779', // straw tussock
  T: '2f3a1c', t: '6f7a38', u: '9ea552', // olive grass
  V: 'b06ac8', P: '6e3a86', F: 'f2cf4a', f: 'c08a2a', // flowers
  k: 'e2dfc0', g: 'b8b48f', G: '7f7d63', // reindeer lichen
  B: 'efe6cf', b: 'c9bc9c', n: '8f8166', N: '4a4236', // bone
  I: 'd7ecf8', i: 'a2c9e4', j: '6e98bf', J: '3e5d80', // ice
});

const ROCK = ['A', 'a', 'c', 'C'];

// rock from lumps [cx, cy, rx, ry], outlined, with lichen dots on the lit face and snow on the top edge
function rock(lumps, { snow = 1, lichen = 0.08, seed = 1 } = {}) {
  const c = new Canvas(32, 32);
  for (const [cx, cy, rx, ry] of lumps) c.ellipse(cx, cy, rx, ry, lit(ROCK));
  // a crack line on the biggest lump
  const [bx, by, brx, bry] = lumps[0];
  if (brx > 5) bezier(c, bx + 1, by - bry * 0.4, bx + 3, by, bx + 1, by + bry * 0.6, 'C');
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const k = c.get(x, y);
    if ((k === 'a' || k === 'c') && hash(x, y, seed) < lichen) { c.set(x, y, 'e'); if (c.get(x + 1, y + 1) === 'c') c.set(x + 1, y + 1, 'E'); }
  }
  c.outline('X');
  if (snow) for (let x = 0; x < 32; x++) for (let y = 1; y < 31; y++) {
    if (c.get(x, y) === 'X' || c.get(x, y) === '.') continue;
    if (c.get(x, y - 1) === 'X' && x < 22 && hash(x, 0, seed + 3) < 0.85) {
      c.set(x, y, 'W'); if (snow > 1 && c.get(x, y + 1) !== 'X') c.set(x, y + 1, hash(x, 1, seed) < 0.5 ? 'w' : 'W');
      break;
    }
  }
  return c;
}

// round leafy scale lit from the top-left, rim at the bottom: ramp = [hi, light, mid, dark, rim]
function scale(c, cx, cy, r, [kH, kL, kM, kD, kO], tone = 0) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
    if (d > r) continue;
    const t = tone + (dy > r * 0.2 ? 1 : 0) + (dx - dy > r * 0.8 ? 1 : 0) - (dx + dy < -r * 0.7 ? 1 : 0);
    c.set(x, y, dy > 0 && d > r - 1.1 ? kO : [kH, kL, kM, kD][Math.max(0, Math.min(3, t))]);
  }
}
function bush(scales, ramp, outline) {
  const c = new Canvas(32, 32);
  for (const [x, y, r, tone] of scales) scale(c, x, y, r, ramp, tone);
  c.outline(outline);
  return c;
}

// grass blades fanning out of a base point; colors alternate, outline added after
function fan(c, x0, y0, tips, keys) {
  tips.forEach(([x1, y1, bend], i) => bezier(c, x0 + (i % 3) - 1, y0, (x0 + x1) / 2 + (bend || 0), (y0 + y1) / 2 - 2, x1, y1, keys[i % keys.length]));
}
function tuft(c, x, y) { c.stamp(x, y, ['.T..T.', 'TuT.Tu', 'TtuTtT', '.TtuT.']); }

const out = {};

// ---- rocks ----
out.rocks = [
  rock([[16, 27, 4.5, 2.8], [19, 28, 2.5, 1.8]], { seed: 1 }),
  rock([[14, 25, 7, 4.8], [21, 27, 4.5, 3.2]], { seed: 2, snow: 2 }),
  rock([[14, 20, 10.5, 8.5], [23, 24, 6.5, 5.5], [8, 26, 5, 3]], { seed: 3, snow: 2, lichen: 0.1 }),
];

// ---- shrubs ----
{
  const RUST = ['H', 'L', 'M', 'D', 'Q'];
  const shrub = bush([[16, 15, 3.4, 0], [12, 18, 3.8, 0], [20, 18, 3.8, 1], [8, 23, 3.6, 0], [15, 22, 4, 0], [23, 23, 3.6, 1], [11, 27, 3.4, 1], [18, 27, 3.6, 1], [24, 27, 2.8, 2]], RUST, 'Q');
  // a couple of bare twigs poking out
  shrub.set(15, 10, 'Q'); shrub.set(15, 11, 'Q'); shrub.set(26, 19, 'Q'); shrub.set(27, 18, 'Q');

  const GREEN = ['l', 'l', 'm', 'd', 'O'];
  const berry = bush([[11, 24, 3.4, 0], [17, 21, 3.6, 0], [22, 25, 3.2, 1], [15, 26, 3.6, 1]], GREEN, 'O');
  for (const [x, y] of [[10, 22], [16, 19], [19, 23], [13, 26], [22, 24], [18, 27]]) {
    berry.set(x, y, 'R'); berry.set(x + 1, y, 'R'); berry.set(x, y + 1, 'r'); berry.set(x + 1, y + 1, 'r'); berry.set(x, y, 'p');
  }
  for (const x of [15, 16, 17, 18]) if (berry.get(x, 18) !== '.') berry.set(x, 18, 'W'); // a pinch of snow

  const tus = new Canvas(32, 32);
  fan(tus, 16, 29, [[5, 17, -2], [8, 13], [11, 10], [14, 8], [17, 9], [20, 11], [23, 13], [26, 16, 2], [28, 21, 2], [3, 22], [12, 14], [21, 15]], ['Z', 'Y', 'y', 'Y']);
  for (let x = 10; x <= 22; x++) for (let y = 25; y <= 29; y++) if (Math.abs(x - 16) / 6 + Math.abs(y - 28) / 3 < 1) tus.set(x, y, x < 15 ? 'Y' : 'y');
  tus.outline('K');
  out.shrubs = [shrub, berry, tus];
}

// ---- plants ----
{
  // cotton grass: thin stems with white tufts, olive leaves at the base
  const cg = new Canvas(32, 32);
  const heads = [[10, 12], [15, 8], [20, 11], [24, 15], [13, 16]];
  for (const [x, y] of heads) bezier(cg, 16 + (x - 16) * 0.2, 29, (16 + x) / 2, (29 + y) / 2, x, y + 2, 't');
  fan(cg, 16, 29, [[11, 24], [13, 22], [19, 23], [22, 25]], ['u', 't']);
  cg.outline('T');
  for (const [x, y] of heads) cg.stamp(x - 2, y - 1, ['.vWW.', 'vWWWw', 'WWWww', '.www.']);

  // arctic flowers: low leaves, violet saxifrage and yellow poppies
  const fl = new Canvas(32, 32);
  fan(fl, 16, 29, [[10, 24], [12, 22], [15, 21], [18, 21], [21, 23], [23, 25], [14, 25], [19, 25]], ['u', 't', 't']);
  for (const [x, y, top] of [[12, 15, 'v'], [17, 13, 'y'], [22, 17, 'v'], [9, 20, 'y']]) bezier(fl, 16, 27, (16 + x) / 2, y + 6, x, y + 2, 't');
  fl.outline('T');
  for (const [x, y, k] of [[12, 15, 'V'], [17, 13, 'F'], [22, 17, 'V'], [9, 20, 'F']])
    fl.stamp(x - 2, y - 1, k === 'V' ? ['.VV.', 'VPVV', 'VVPV', '.PP.'] : ['.FF.', 'FFfF', 'FfFF', '.ff.']);

  // reindeer lichen: a low pale lumpy mound
  const li = bush([[11, 25, 3.2, 0], [16, 23, 3.6, 0], [21, 25, 3.2, 1], [14, 27, 3, 1], [19, 27, 3, 1]], ['k', 'k', 'g', 'G', 'G'], 'N');
  for (let i = 0; i < 40; i++) { const x = 9 + Math.floor(hash(i, 1, 5) * 15), y = 21 + Math.floor(hash(i, 2, 5) * 8); if (li.get(x, y) === 'k') li.set(x, y, 'g'); }

  // olive grass tufts
  const gr = new Canvas(32, 32);
  tuft(gr, 7, 25); tuft(gr, 15, 22); tuft(gr, 20, 26);
  out.plants = [cg, fl, li, gr];
}

// ---- decor ----
{
  // shed reindeer antler lying on the ground
  const an = new Canvas(32, 32);
  const beam = bezier(an, 5, 27, 13, 17, 26, 20);
  beam.forEach(([x, y], i) => { an.set(x, y, 'B'); an.set(x, y + 1, i < beam.length * 0.5 ? 'b' : 'n'); });
  for (const [x0, y0, x1, y1] of [[11, 21, 9, 14], [16, 19, 16, 12], [21, 19, 24, 13], [24, 20, 28, 16], [8, 24, 4, 20]]) {
    bezier(an, x0, y0, (x0 + x1) / 2 + 1, (y0 + y1) / 2, x1, y1, 'B');
    bezier(an, x0 + 1, y0, (x0 + x1) / 2 + 2, (y0 + y1) / 2, x1 + 1, y1 + 1, 'b');
  }
  an.set(5, 27, 'n'); an.set(5, 28, 'n'); an.set(6, 28, 'n');
  an.outline('N');

  // cairn: stacked flat stones, snow on the top stone
  const ca = new Canvas(32, 32);
  for (const [cx, cy, rx, ry] of [[16, 27, 8, 3.2], [15, 22.5, 6.5, 2.8], [17, 18.5, 5, 2.4], [15.5, 14.5, 4, 2.2], [16.5, 11, 2.6, 1.7]])
    ca.ellipse(cx, cy, rx, ry, lit(ROCK));
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if ('ac'.includes(ca.get(x, y)) && hash(x, y, 9) < 0.07) ca.set(x, y, 'e');
    // dark seam between stones
    if (ca.get(x, y) !== '.' && ca.get(x, y + 1) !== '.' && ['A', 'a'].includes(ca.get(x, y + 1)) && ['c', 'C'].includes(ca.get(x, y))) ca.set(x, y, 'X');
  }
  ca.outline('X');
  for (const [x, y] of [[15, 10], [16, 9], [17, 9], [18, 10], [14, 11]]) ca.set(x, y, 'W');

  // frozen puddle: flat iso ellipse of ice with glints and a snowy rim on the far edge
  const pu = new Canvas(32, 32);
  pu.ellipse(16, 25, 12.5, 5, (dx, dy) => {
    const r = dx * dx + dy * dy;
    return r > 0.75 ? (dy < 0 ? 'w' : 'j') : (dy < -0.3 ? 'i' : dx - dy > 0.6 ? 'j' : 'i');
  });
  for (const [x0, y0, x1] of [[9, 24, 13], [15, 23, 17], [18, 26, 22], [11, 27, 12]]) pu.line(x0, y0, x1, y0 - (x1 - x0 > 2 ? 1 : 0), 'I');
  pu.set(20, 23, 'W');
  pu.outline('J');

  // snowdrift: a wind-sculpted low mound, sharp ridge on the windward (left) side
  const sd = new Canvas(32, 32);
  sd.ellipse(15, 26, 12, 4.5, (dx, dy) => (dx + dy < -0.6 ? 'W' : dy > 0.45 ? 'v' : dx > 0.5 ? 'w' : 'W'));
  sd.ellipse(11, 23, 6.5, 3.5, (dx, dy) => (dy > 0.5 && dx > -0.2 ? 'w' : 'W'));
  sd.line(6, 21, 12, 20, 'W');
  for (const [x, y] of [[17, 25], [20, 27], [9, 26]]) { sd.set(x, y, 'w'); sd.set(x + 1, y, 'w'); }
  sd.outline('U');
  // a few straw blades sticking out of the drift
  for (const [x, y] of [[22, 21], [24, 22], [7, 23]]) { sd.set(x, y, 'Y'); sd.set(x, y - 1, 'Z'); sd.set(x + 1, y - 2, 'Y'); }

  out.decor = [an, ca, pu, sd];
}

for (const [name, frames] of Object.entries(out)) writeAnim(DIR, name, frames.map(canvas => ({ ms: 1000, canvas })));
