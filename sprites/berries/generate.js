// Berry plants, 32x32 tiles, base on row 28. Each plant has a *_full and a *_picked tag (harvestable resource).
// Plants, not bushes: visible stems with individual leaves, berries hanging from them.
// blueberry: forest, thin woody twigs with small leaves. raspberry: meadow, arching canes with big leaves.
// strawberry: meadow, low rosette of three-lobed leaves on stalks with berries lying in front.
// Run: node sprites/berries/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  O: '112f11', // forest outline (pines)
  D: '24502c', M: '2f6a34', P: '3f8638', L: '58a446', // forest leaves
  o: '163f12', // meadow outline
  d: '3d832a', m: '519c34', l: '72b848', h: '9ad264', // meadow leaves
  t: '5c4a2a', // woody twig (blueberry)
  u: '8a3f30', // raspberry cane
  g: '4f8f30', // green stalk (strawberry)
  X: '1a1d46', B: '33449a', b: '5470c8', c: 'a6bcf0', // blueberries
  Y: '5a0e08', R: '7f190f', r: 'a5261a', q: 'd84a36', w: 'f3a08e', // reds (same as the toadstools)
  y: 'f2d36b', // seeds / flower centres
  W: 'f4f0e4', // white petals
  s: '0000002d', // ground shadow
  S: '00000050', // darker ground right at the base, where the stems go in
  k: '11330b', v: '2a5b0f', i: '51750d', j: '5c850f', // grass blades, same colours as the map's grass tufts
});

const G = 28;

// quadratic bezier stem; returns the sampled integer points (base first)
function stem(c, x0, y0, cx, cy, x1, y1, k) {
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), e = t * t;
    const p = [Math.round(a * x0 + b * cx + e * x1), Math.round(a * y0 + b * cy + e * y1)];
    const last = pts[pts.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) { pts.push(p); c.set(p[0], p[1], k); }
  }
  return pts;
}

// leaf stamps, `x` marks the pixel that touches the stem; [light, mid, dark] keys substituted in
const LEAF = {
  smallR: ['.ah', 'xbb', '.c.'], smallL: ['ha.', 'bbx', '.c.'],
  bigR: ['..ah.', 'xbbba', '.cbb.', '..c..'], bigL: ['.ha..', 'abbbx', '.bbc.', '..c..'],
  up: ['.a.', 'abh', 'bbc', '.x.'],
};
function leaf(c, shape, x, y, [hi, lo, mid, dk]) {
  const rows = LEAF[shape], j = rows.findIndex(r => r.includes('x')), i = rows[j].indexOf('x');
  rows.forEach((r, yy) => [...r].forEach((k, xx) => {
    const key = { h: hi, a: lo, b: mid, c: dk, x: mid }[k];
    if (key) c.set(x - i + xx, y - j + yy, key);
  }));
}
// leaves alternating left/right along a stem, every `step` points, skipping the base
function leaves(c, pts, step, sizes, ramp, from = 3) {
  for (let n = from, side = 1; n < pts.length - 1; n += step, side = -side) {
    const [x, y] = pts[n];
    leaf(c, sizes[side > 0 ? 0 : 1], x + side, y, ramp);
  }
}

// Root the plant in the tile: stems lose their bottom outline and sink into a dark patch of ground,
// a soft shadow spreads toward the bottom-right, and grass blades like the map's grow in front of the base.
const TUFT = {
  one: ['.k.', 'kjk', 'kik', 'kvk', 'kvk'],
  two: ['.k...', 'kjk.k', 'kikjk', 'kvkik', 'kvkvk'],
};
function ground(c, cx, rx, tufts) {
  for (let y = G; y < 32; y++) for (let x = 0; x < 32; x++) {
    const p = c.get(x, y);
    if (p === 'O' || p === 'o') c.px[y][x] = '.';
    else if ('tug'.includes(p) && p !== '.') c.px[y][x] = 'S';
  }
  const ell = (ecx, ecy, erx, ery, k) => { for (let y = G - 3; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = (x + 0.5 - ecx) / erx, dy = (y + 0.5 - ecy) / ery;
    if (dx * dx + dy * dy <= 1) c.under(x, y, k);
  } };
  ell(cx + 0.5, G + 0.5, Math.max(3, rx * 0.4), 1.3, 'S');
  ell(cx + 1.5, G + 0.8, rx, 2.3, 's');
  for (const [shape, x] of tufts) c.stamp(x, G - 3, TUFT[shape]);
  return c;
}

// berries on their own layer, outlined as a group, then laid over the plant
function berries(c, spots, draw, outline) {
  const b = new Canvas(32, 32);
  for (const [x, y] of spots) draw(b, x, y);
  b.outline(outline);
  b.rows().forEach((r, y) => [...r].forEach((k, x) => { if (k !== '.') c.set(x, y, k); }));
  return c;
}
const blue = (b, x, y) => { b.stamp(x, y, ['cb', 'bB']); b.stamp(x + 2, y + 1, ['cb', 'bB']); };
const rasp = (b, x, y) => b.stamp(x, y, ['qr', 'rR', 'R.']);
const straw = (b, x, y) => b.stamp(x, y, ['.mm.', 'qqyr', 'qyrr', '.rR.']);

const FOREST = ['L', 'P', 'M', 'D'], MEADOW = ['h', 'l', 'm', 'd'];

// --- blueberry: three thin woody twigs, small leaves, berries hanging under them
function blueberryPicked() {
  const c = new Canvas(32, 32);
  const a = stem(c, 15, G, 12, 18, 7, 11, 't');
  const b = stem(c, 16, G, 17, 16, 16, 6, 't');
  const d = stem(c, 17, G, 21, 19, 26, 12, 't');
  stem(c, 16, 17, 19, 13, 21, 10, 't'); // side twig
  leaves(c, a, 3, ['smallR', 'smallL'], FOREST);
  leaves(c, b, 3, ['smallR', 'smallL'], FOREST, 4);
  leaves(c, d, 3, ['smallR', 'smallL'], FOREST);
  leaf(c, 'up', 7, 10, FOREST); leaf(c, 'up', 16, 5, FOREST); leaf(c, 'up', 26, 11, FOREST); leaf(c, 'up', 21, 9, FOREST);
  c.outline('O');
  return ground(c, 16, 9, [['one', 10], ['two', 15], ['one', 21]]);
}
const blueberryFull = () => berries(blueberryPicked(), [[8, 15], [18, 11], [21, 17], [11, 21], [17, 21], [24, 14]], blue, 'X');

// --- raspberry: two arching canes and an upright one, big leaves, berries at the tips
function raspberryPicked() {
  const c = new Canvas(32, 32);
  const a = stem(c, 14, G, 9, 5, 5, 15, 'u');
  const b = stem(c, 18, G, 23, 5, 27, 14, 'u');
  const d = stem(c, 16, G, 16, 14, 17, 8, 'u');
  leaves(c, a, 6, ['bigR', 'bigL'], MEADOW, 6);
  leaves(c, b, 6, ['bigL', 'bigR'], MEADOW, 6);
  leaves(c, d, 5, ['bigR', 'bigL'], MEADOW, 4);
  leaf(c, 'up', 17, 7, MEADOW);
  c.outline('o');
  return ground(c, 16, 10, [['two', 10], ['one', 16], ['one', 21]]);
}
const raspberryFull = () => berries(raspberryPicked(), [[4, 16], [26, 15], [9, 11], [22, 10], [12, 19], [20, 18], [7, 19]], rasp, 'Y');

// --- strawberry: rosette of three-lobed leaves on green stalks, berries lying in front
function trifoliate(c, cx, cy) {
  for (const [ox, oy] of [[-2.7, 0.8], [2.7, 0.8], [0, -2]]) {
    c.ellipse(cx + ox, cy + oy, 1.9, 1.6, (dx, dy) => { const s = dx * 0.7 + dy; return s < -0.6 ? 'h' : s < 0.2 ? 'l' : s < 0.7 ? 'm' : 'd'; });
  }
  c.set(cx, cy + 1, 'd'); c.set(cx - 1, cy + 1, 'd'); // vein where the lobes meet
}
function strawberryPicked() {
  const c = new Canvas(32, 32);
  const tops = [[8, 20], [16, 14], [24, 19], [14, 23]];
  for (const [x, y] of tops) stem(c, 16, G - 1, (16 + x) / 2, y + 3, x, y + 1, 'g');
  for (const [x, y] of tops) trifoliate(c, x + 0.5, y);
  c.outline('o');
  // white flowers
  c.stamp(19, 16, ['.W.', 'WyW', '.W.']);
  c.stamp(5, 23, ['.W.', 'WyW', '.W.']);
  return ground(c, 16, 11, [['one', 7], ['two', 14], ['one', 23]]);
}
const strawberryFull = () => berries(strawberryPicked(), [[5, 24], [19, 24], [24, 24], [10, 17]], straw, 'Y');

const one = c => [{ ms: 1000, canvas: c }];
writeAnim(DIR, 'blueberry_full', one(blueberryFull()));
writeAnim(DIR, 'blueberry_picked', one(blueberryPicked()));
writeAnim(DIR, 'raspberry_full', one(raspberryFull()));
writeAnim(DIR, 'raspberry_picked', one(raspberryPicked()));
writeAnim(DIR, 'strawberry_full', one(strawberryFull()));
writeAnim(DIR, 'strawberry_picked', one(strawberryPicked()));
