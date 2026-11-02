// Cattail reeds, 32x32 tiles. shore_*: on sand/grass by the water (ground line row 28).
// water_*: standing in water (waterline row 21, submerged stems tinted toward the water colour).
// Run: node sprites/reeds/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  O: '0a320c', // leaf outline (same as the game's current reeds)
  d: '23551b', // leaf dark
  g: '4f7d2a', // leaf mid
  l: '7ea446', // leaf light
  h: 'a9c461', // leaf highlight
  X: '230b02', // head outline
  b: '4a1b0b', // head dark
  r: '7d371a', // head mid
  t: '9a4a20', // head light
  u: 'c06a33', // head highlight
  k: '2f5e52', // submerged stem dark
  n: '4f8676', // submerged stem
  w: 'b9d2c2', // ripple light
  v: '8fb0a0', // ripple
  s: '0000002d', // ground shadow (darkens any tile like the game's opaque shadows do on sand)
});

const G = 28;

// quadratic bezier blade from base (x0,y0) via control (cx,cy) to tip (x1,y1); 2px wide near the base
function blade(c, x0, y0, cx, cy, x1, y1, front) {
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), e = t * t;
    const x = a * x0 + b * cx + e * x1, y = a * y0 + b * cy + e * y1;
    const lean = x1 < x0 ? -1 : 1; // which way the blade bends
    if (front) {
      c.set(x, y, t > 0.82 ? 'h' : 'l');
      if (t < 0.4) c.set(x - lean, y, 'g'); // shaded underside of the blade
    } else {
      c.set(x, y, 'g');
      if (t < 0.35) c.set(x - lean, y, 'd');
    }
  }
}

// cattail: stem from (sx, base) up to a 3px wide head whose top is at (hx, top)
function cattail(c, sx, base, hx, top, stem = 'g') {
  c.line(sx, base, hx, top + 7, stem);
  c.set(hx, top - 1, 'l'); c.set(hx, top - 2, 'l'); // spike
  c.stamp(hx - 1, top, ['.r.', 'trb', 'urb', 'trb', 'trb', 'trb', 'tbb', '.b.']);
}

function finish(c, shadow) {
  c.outline('X', ['r', 't', 'b', 'u']);
  c.outline('O', ['d', 'g', 'l', 'h']);
  if (shadow) shadow(c);
  return c;
}
const groundShadow = (cx, rx) => c => {
  for (let y = G - 1; y <= G + 2; y++) for (let x = 0; x < 32; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - (G + 0.8)) / 1.9;
    if (dx * dx + dy * dy <= 1) c.under(x, y, 's');
  }
};

function shoreA() {
  const c = new Canvas(32, 32);
  // back blades
  blade(c, 15, G, 13, 18, 7, 13, false);
  blade(c, 17, G, 20, 16, 25, 11, false);
  blade(c, 16, G, 16, 14, 15, 7, false);
  cattail(c, 15, G, 11, 7);
  cattail(c, 16, G, 17, 3);
  cattail(c, 18, G, 22, 9);
  // front blades
  blade(c, 14, G, 10, 22, 4, 19, true);
  blade(c, 15, G, 13, 17, 10, 12, true);
  blade(c, 18, G, 22, 21, 27, 17, true);
  blade(c, 17, G, 19, 18, 20, 13, true);
  blade(c, 16, G, 15, 21, 14, 15, true);
  return finish(c, groundShadow(17.5, 11));
}

function shoreB() {
  const c = new Canvas(32, 32);
  blade(c, 14, G, 11, 19, 6, 16, false);
  blade(c, 17, G, 19, 15, 23, 9, false);
  cattail(c, 15, G, 13, 5);
  cattail(c, 17, G, 19, 9);
  blade(c, 14, G, 11, 23, 5, 21, true);
  blade(c, 16, G, 17, 18, 16, 12, true);
  blade(c, 17, G, 21, 21, 26, 18, true);
  return finish(c, groundShadow(17, 9.5));
}

function shoreC() { // leaves only
  const c = new Canvas(32, 32);
  blade(c, 15, G, 12, 17, 8, 11, false);
  blade(c, 17, G, 19, 15, 22, 8, false);
  blade(c, 16, G, 16, 15, 17, 6, false);
  blade(c, 14, G, 10, 22, 4, 18, true);
  blade(c, 15, G, 14, 16, 11, 9, true);
  blade(c, 18, G, 22, 20, 27, 15, true);
  blade(c, 16, G, 18, 19, 19, 12, true);
  return finish(c, groundShadow(16.5, 10));
}

// in water: everything above the waterline is drawn as usual, below it only tinted stems
const WL = 21;
function inWater(c, stems) {
  // ripple ring around the stems at the waterline
  const xs = stems.map(s => s[0]), lo = Math.min(...xs), hi = Math.max(...xs);
  for (let x = lo - 4; x <= hi + 4; x++) {
    const edge = x <= lo - 3 || x >= hi + 3;
    c.under(x, WL + 1, edge ? 'v' : 'w');
  }
  c.under(lo - 6, WL + 2, 'v'); c.under(lo - 5, WL + 2, 'v'); c.under(hi + 5, WL + 2, 'v'); c.under(hi + 6, WL + 2, 'v');
  for (const [x, len] of stems) for (let y = WL + 2; y < WL + 2 + len; y++) c.set(x, y, y < WL + 4 ? 'n' : 'k');
}

function waterA() {
  const c = new Canvas(32, 32);
  blade(c, 15, WL, 12, 14, 7, 12, false);
  blade(c, 17, WL, 20, 13, 24, 10, false);
  cattail(c, 14, WL, 12, 3);
  cattail(c, 16, WL, 17, 1);
  cattail(c, 18, WL, 21, 6);
  blade(c, 15, WL, 10, 18, 5, 17, true);
  blade(c, 17, WL, 22, 18, 27, 15, true);
  blade(c, 16, WL, 15, 15, 14, 10, true);
  finish(c);
  inWater(c, [[14, 7], [16, 9], [18, 6]]);
  return c;
}

function waterB() {
  const c = new Canvas(32, 32);
  blade(c, 16, WL, 19, 13, 23, 11, false);
  cattail(c, 15, WL, 13, 4);
  cattail(c, 17, WL, 18, 7);
  blade(c, 15, WL, 11, 17, 6, 16, true);
  blade(c, 17, WL, 21, 18, 26, 17, true);
  finish(c);
  inWater(c, [[15, 8], [17, 6]]);
  return c;
}

const one = c => [{ ms: 1000, canvas: c }];
writeAnim(DIR, 'shore_a', one(shoreA()));
writeAnim(DIR, 'shore_b', one(shoreB()));
writeAnim(DIR, 'shore_c', one(shoreC()));
writeAnim(DIR, 'water_a', one(waterA()));
writeAnim(DIR, 'water_b', one(waterB()));
