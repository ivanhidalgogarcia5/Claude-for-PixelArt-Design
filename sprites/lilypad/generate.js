// Lily pads floating on water, 32x32 tiles, seen from the game's top-down 3/4 view (pads squashed vertically).
// Run: node sprites/lilypad/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  O: '1d4a1a', // outline
  e: '2f6a26', // pad thickness (rim below the top surface)
  d: '387530',
  g: '4e8c38',
  l: '6aa746',
  h: '93c463',
  w: 'b9d2c2', // light on the water right under the rim
  P: 'e898b4', // flower petals (same pinks as the cherry tree)
  Q: 'f2c2c8',
  R: 'c45690',
  y: 'f0d060', // flower centre
});

// pad centred at (cx, cy), notch pointing at angle `notch` (radians, 0 = right, y grows down)
function pad(c, cx, cy, rx, notch) {
  const ry = rx * 0.68;
  const inPad = (x, y) => {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
    if (dx * dx + dy * dy > 1) return false;
    let a = Math.atan2(dy, dx) - notch; a = Math.atan2(Math.sin(a), Math.cos(a));
    return !(Math.abs(a) < 0.32 && dx * dx + dy * dy > 0.02);
  };
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (!inPad(x, y)) continue;
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, s = dx * 0.7 + dy;
    c.set(x, y, s < -0.75 ? 'h' : s < -0.1 ? 'l' : s < 0.55 ? 'g' : 'd');
    if (!inPad(x, y + 1)) c.under(x, y + 1, 'e'); // thickness on the lower edge
  }
}

function finish(c) {
  c.outline('O', ['h', 'l', 'g', 'd', 'e', 'P', 'Q', 'R', 'y']);
  // a few light pixels on the water just under each pad's outline
  const src = c.rows();
  for (let y = 1; y < 31; y++) for (let x = 0; x < 32; x++)
    if (src[y][x] === '.' && src[y - 1][x] === 'O' && (x + y) % 3 !== 0 && src[y - 2] && src[y - 2][x] === 'e') c.set(x, y, 'w');
  return c;
}

function flower(c, x, y) {
  c.stamp(x - 3, y - 2, ['..Q.Q..', '.QPQPQ.', 'QPPyPPQ', '.RPPPR.', '..RRR..']);
}

const one = c => [{ ms: 1000, canvas: c }];
writeAnim(DIR, 'lily_a', one(finish((() => { const c = new Canvas(32, 32); pad(c, 16, 17, 10, -0.6); return c; })())));
writeAnim(DIR, 'lily_b', one(finish((() => { const c = new Canvas(32, 32); pad(c, 11, 13, 7.5, 0.4); pad(c, 21, 21, 7, -2.4); return c; })())));
writeAnim(DIR, 'lily_c', one(finish((() => { const c = new Canvas(32, 32); pad(c, 16, 18, 9.5, 0.9); flower(c, 13, 15); return c; })())));
writeAnim(DIR, 'lily_d', one(finish((() => { const c = new Canvas(32, 32); pad(c, 15, 16, 6, 2.6); pad(c, 23, 23, 4.5, -0.3); pad(c, 8, 24, 4, -1.6); return c; })())));
