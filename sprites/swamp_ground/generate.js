// Swamp surface blocks for the game (a_game Art/Terrain/Swamp/swamp_basic_<n>.png), 32x32, same cube as
// meadow/forest: boggy olive moss on top, a moss lip over dark wet peat on the sides.
// Variants only add to the top face, never touching its rim, so every frame tiles with the others.
// Frames: 0 base (sparse moss texture), 1 tufts, 2 murky puddle, 3 puddle with duckweed, 4 moss cushions, 5 wet mud.
// Run: node sprites/swamp_ground/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const { SHAPE } = require('../../tools/underground');
const DIR = __dirname;

writePalette(DIR, {
  // same keys as the game's grass blocks: A rim, B top, C/D left lip, E/F right lip, G/H outlines, I/J side faces
  // olive moss a step duller and darker than forest_basic (46a040), wet peat darker than forest soil (6a4238)
  A: '5a7436', B: '66823e', C: '1c3022', D: '4c6634', E: '3a502e', F: '18281e', G: '2c241e', H: '251e1a', I: '4a3c2e', J: '3f3228',
  // moss: dark / light / tuft shade / tuft light
  d: '587338', l: '7c9a48', t: '4a6430', T: '90ae54',
  // murky water: deep / mid / glint, muddy rim; duckweed
  w: '3e5a4c', v: '52705e', W: '8eae9a', m: '4a4a2c', k: '8cb84c',
  // wet mud: light / dark / sheen
  e: '5a4c34', n: '43382a', s: '7a6c50',
});

// Only paint on the plain moss ('B') of the top face, at least `margin` px inside the diamond.
const inset = (x, y) => (1 - Math.abs(x + 0.5 - 16) / 16 - Math.abs(y + 0.5 - 8) / 8) * 8;
function top(c, x, y, k, margin = 1) { if (c.get(x, y) === 'B' && inset(x, y) >= margin) c.set(x, y, k); }

function base() {
  const c = new Canvas(32, 32); c.stamp(0, 0, SHAPE);
  // sparse moss texture: a few darker specks and short light streaks, the same on every frame
  for (let y = 1; y < 16; y++) for (let x = 0; x < 32; x++) {
    const h = hash(x, y, 31);
    if (h < 0.06) top(c, x, y, 'd', 1.5);
    else if (h > 0.975) { top(c, x, y, 'l', 1.5); top(c, x + 1, y, 'l', 1.5); }
  }
  // a few darker clods in the peat faces
  for (const [x, y] of [[4, 20], [5, 20], [10, 23], [7, 26], [21, 19], [26, 22], [27, 22], [20, 25]])
    c.set(x, y, SHAPE[y][x] === 'I' ? 'G' : SHAPE[y][x] === 'J' ? 'H' : SHAPE[y][x]);
  return c;
}
function tuft(c, x, y) { top(c, x, y - 1, 'T'); top(c, x - 1, y, 't'); top(c, x + 1, y, 't'); }

// blob on the top face with a dithered edge; pick(edge, x, y) -> key
function blob(c, cx, cy, rx, ry, seed, pick, margin = 2) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (hash(x, y, seed) - 0.5) * 0.3;
    if (d < 1) top(c, x, y, pick(d, x, y), margin);
  }
}

// murky puddle: mud ring, deep water with the lit (top-left) bank reflected lighter, one glint
function puddle(c, cx, cy, rx, ry, seed) {
  blob(c, cx, cy, rx, ry, seed, (d, x, y) => d > 0.7 ? 'm' : (y + 0.5 < cy - ry * 0.25 || x + 0.5 < cx - rx * 0.5) ? 'v' : 'w');
  top(c, Math.floor(cx + rx * 0.2), Math.floor(cy - 0.5), 'W', 0); top(c, Math.floor(cx + rx * 0.2) + 1, Math.floor(cy - 0.5), 'W', 0);
}

const frames = [];

// 0: base, only the moss texture
frames.push(base());
// 1: reedy tufts
{
  const c = base();
  for (const [x, y] of [[9, 8], [21, 5], [16, 11], [24, 9], [13, 5]]) tuft(c, x, y);
  frames.push(c);
}
// 2: murky puddle
{
  const c = base();
  puddle(c, 16, 8.5, 6.5, 3, 4);
  tuft(c, 8, 8); tuft(c, 24, 7);
  frames.push(c);
}
// 3: puddle covered in duckweed
{
  const c = base();
  puddle(c, 15, 8, 7.5, 3.4, 5);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++)
    if ((c.get(x, y) === 'w' || c.get(x, y) === 'v') && hash(x, y, 6) < 0.35) c.set(x, y, 'k');
  tuft(c, 23, 9);
  frames.push(c);
}
// 4: moss cushions: light round clumps with a dark underside
{
  const c = base();
  for (const [cx, cy, r] of [[11, 8, 2.6], [19, 6, 2.2], [20, 11, 2.4]])
    blob(c, cx, cy, r * 1.6, r * 0.9, cx, (d, x, y) => y + 0.5 > cy + r * 0.35 ? 't' : d < 0.35 ? 'T' : 'l', 1.5);
  frames.push(c);
}
// 5: patch of wet mud with a sheen and a tuft
{
  const c = base();
  blob(c, 17, 8.5, 6, 2.8, 7, (d, x, y) => d > 0.7 ? 'n' : y + 0.5 < 8 && x + 0.5 < 17 ? 's' : 'e');
  tuft(c, 10, 7); tuft(c, 25, 8);
  frames.push(c);
}

writeAnim(DIR, 'ground', frames.map(canvas => ({ ms: 1000, canvas })));
