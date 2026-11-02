// Desert palm variants, 35x55 like the game's palmera.png (a_game Art/Objects/Trees/Desert), base on the bottom rows.
// Same build as palmera.png: ringed trunk (light left, dark right, pale ring tips), bright drooping fronds with a
// mid-green rim on top and a dark rim underneath, green tufts at the foot. Frames:
// 0 tall palm, gentle curve. 1 leaning palm. 2 short palm with dates. 3 twin palms. 4 palm with a skirt of dry fronds.
// Run: node sprites/desert_palms/generate.js
const { Canvas, writeAnim, writePalette, bezier } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 35, H = 55;

writePalette(DIR, {
  // palmera.png fronds: bright / light / mid / shade, rim top / rim under, midrib
  B: '57d03e', D: '51c23a', E: '54a540', F: '509d3d', A: '478c3f', h: '20422d', C: '3f8a3a',
  // palmera.png trunk: outline, light, mid, dark, ring, ring tips
  P: '391e02', Q: '995f49', R: '69403b', L: '452b25', N: '8c5c51', M: 'b77f77',
  // palmera.png foot tufts
  S: '004300', T: '8bd662', U: '59994f',
  // dates
  y: 'd8903c', Y: 'a65a26', z: '5a2e14',
  // dry fronds: light / mid / dark / outline
  d: 'd2ae66', e: 'a8823e', f: '7c5a2c', g: '4a3216',
});

// ---- trunk ----

const SEG = ['NMPPPPPPMN', 'PQQNNNNNNP', 'PQRRRLLLLP', 'PRRRRLLLLP', '.PRRLLLLP.', '.PRRLLLLP.'];
const SEG_S = ['MPPPPPM', 'PQNNNLP', 'PQRRLLP', 'PRRLLLP', '.PRLLP.'];
const FOOT = ['.PQRRLLLLP.', 'PQQRRLLLLLP', 'PPPPPPPPPPP'];

// trunk from the crown (tx, ty) down to the foot (bx, by = last row of the foot), bent toward (cx, cy)
function trunk(c, tx, ty, cx, cy, bx, by, slim = false) {
  const seg = slim ? SEG_S : SEG, half = Math.floor(seg[0].length / 2), footY = by - FOOT.length + 1;
  for (let y = ty; y < footY - 1; y += seg.length) {
    const t = (y - ty) / (footY - ty), a = (1 - t) * (1 - t), b = 2 * t * (1 - t), e = t * t;
    const x = Math.round(a * tx + b * cx + e * bx);
    c.stamp(x - half, y, seg.slice(0, Math.min(seg.length, footY - y)));
  }
  if (!slim) c.stamp(bx - 5, footY, FOOT);
  else c.stamp(bx - 3, footY + 1, ['PQRLLLP', 'PPPPPPP']);
}

// green tufts at the foot, as in palmera.png
function tufts(c, bx, by) {
  c.stamp(bx - 8, by - 3, ['.SS..', 'STTS.', 'SUUS.', '.SUS.']);
  c.stamp(bx + 4, by - 3, ['..SSS', '.STTTS', 'SUUUS', 'SUUS.']);
}

// ---- crown ----

// one frond from the crown to its tip, bent toward the control point; thick at the base, fringed underneath
function frond(c, x0, y0, cx, cy, x1, y1, ramp = ['B', 'D', 'E', 'F'], width = 3) {
  const pts = bezier(c, x0, y0, cx, cy, x1, y1);
  pts.forEach(([x, y], i) => {
    const t = i / (pts.length - 1), th = Math.max(1, Math.round(width * (1 - t * 0.8)));
    const fringe = i % 4 === 1 && t > 0.3 ? 2 : 0; // leaflet tips hanging under the frond
    for (let o = -th; o <= th + fringe; o++) {
      const k = o > th ? ramp[3] : o < -th / 3 ? ramp[0] : o <= th / 3 ? ramp[1] : ramp[2];
      c.set(x, y + o, k);
    }
  });
}

// crown: fronds is a list of [cx, cy, x1, y1, width] relative to the crown centre, back ones first
function crown(c, x, y, fronds, ramp) {
  for (const [cx, cy, x1, y1, w] of fronds) frond(c, x, y, x + cx, y + cy, x + x1, y + y1, ramp, w);
  c.stamp(x - 2, y - 1, ['.BB.', 'BDDB', 'DEED']); // heart of the crown
}

// rim: mid green on top edges, dark underneath (any outline pixel with the frond above it)
function rim(c, keys, top = 'A', under = 'h') {
  const isFrond = (x, y) => keys.includes(c.get(x, y));
  const out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.get(x, y) === '.' && (isFrond(x - 1, y) || isFrond(x + 1, y) || isFrond(x, y - 1) || isFrond(x, y + 1)))
    out.push([x, y, isFrond(x, y - 1) ? under : top]);
  for (const [x, y, k] of out) c.set(x, y, k);
}

const GREEN = ['B', 'D', 'E', 'F'], DRY = ['d', 'e', 'f', 'f'];
// the six fronds of a full crown: two up, two out and drooping, two hanging in front
const FULL = [[-5, -9, -11, -9, 3], [5, -9, 11, -8, 3], [-11, -6, -16, 7, 4], [11, -6, 16, 7, 4], [-7, 1, -9, 10, 3], [7, 1, 9, 10, 3]];
const SMALL = FULL.map(([cx, cy, x1, y1, w]) => [Math.round(cx * 0.65), Math.round(cy * 0.65), Math.round(x1 * 0.65), Math.round(y1 * 0.65), Math.max(1, w - 1)]);

function dates(c, x, y) { c.stamp(x, y, ['.yy.', 'yyYy', 'yYYz', '.zz.']); }

const frames = [];

// 0: tall palm, trunk curving gently to the right
{
  const c = new Canvas(W, H);
  trunk(c, 18, 14, 13, 32, 16, 49);
  tufts(c, 16, 52);
  const cr = new Canvas(W, H); crown(cr, 18, 12, FULL, GREEN); rim(cr, GREEN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, cr.get(x, y));
  frames.push(c);
}
// 1: leaning palm, crown well to the left of the foot
{
  const c = new Canvas(W, H);
  trunk(c, 13, 18, 24, 34, 21, 49);
  tufts(c, 21, 52);
  const cr = new Canvas(W, H); crown(cr, 13, 16, FULL.map(([a, b, x1, y1, w]) => [a, b, x1, y1 + (x1 < 0 ? 2 : -1), w]), GREEN); rim(cr, GREEN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, cr.get(x, y));
  frames.push(c);
}
// 2: short palm with clusters of dates under the crown
{
  const c = new Canvas(W, H);
  trunk(c, 17, 30, 18, 40, 17, 49);
  tufts(c, 17, 52);
  const cr = new Canvas(W, H); crown(cr, 17, 28, FULL, GREEN); rim(cr, GREEN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, cr.get(x, y));
  dates(c, 12, 31); dates(c, 19, 32);
  frames.push(c);
}
// 3: twin palms from one foot, a tall one and a slim short one
{
  const c = new Canvas(W, H);
  trunk(c, 23, 25, 21, 38, 19, 49, true);
  trunk(c, 12, 11, 12, 30, 15, 49);
  tufts(c, 16, 52);
  const back = new Canvas(W, H); crown(back, 23, 24, SMALL, GREEN); rim(back, GREEN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, back.get(x, y));
  const cr = new Canvas(W, H); crown(cr, 12, 10, SMALL.map(([a, b, x1, y1, w]) => [a, b, x1, y1, w + 1]), GREEN); rim(cr, GREEN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, cr.get(x, y));
  frames.push(c);
}
// 4: palm with a skirt of dead fronds hanging down the top of the trunk
{
  const c = new Canvas(W, H);
  trunk(c, 17, 16, 19, 34, 17, 49);
  tufts(c, 17, 52);
  const sk = new Canvas(W, H);
  for (const [cx, x1] of [[-5, -6], [-2, -3], [2, 2], [5, 6]]) frond(sk, 17, 17, 17 + cx, 22, 17 + x1, 29, DRY, 1);
  rim(sk, DRY, 'g', 'g');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, sk.get(x, y));
  const cr = new Canvas(W, H); crown(cr, 17, 14, FULL, GREEN); rim(cr, GREEN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.set(x, y, cr.get(x, y));
  frames.push(c);
}

writeAnim(DIR, 'palm', frames.map(canvas => ({ ms: 1000, canvas })));
