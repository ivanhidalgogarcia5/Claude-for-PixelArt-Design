// Savannah surface blocks for the game (Terrain/Savannah/savannah_basic_<n>.png), 32x32, same cube as
// meadow/forest/swamp: dry golden grass on top, a straw lip over red laterite soil on the sides.
// Variants only add to the top face, never touching its rim, so every frame tiles with the others.
// Frames: 0 base (dry grass texture), 1 straw tufts, 2 greener patch, 3 bare red earth, 4 sun-bleached patch, 5 dry twigs.
// Run: node sprites/savannah_ground/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const { SHAPE } = require('../../tools/underground');
const DIR = __dirname;

writePalette(DIR, {
  // same keys as the game's grass blocks: A rim, B top, C/D left lip, E/F right lip, G/H outlines, I/J side faces
  // straw a step more yellow-green than the desert sand (e6c27c), soil a reddish laterite instead of forest brown
  A: 'b39a40', B: 'c4ab4a', C: '3c2a1a', D: 'a08a36', E: '7e6a2c', F: '332216', G: '5a2a1c', H: '4c2418', I: 'a4553a', J: '8c4630',
  // grass: dark / light / tuft shade / tuft light
  d: 'b09a3e', l: 'd8c266', t: '9a8434', T: 'e6d27a',
  // greener patch: olive / lit olive
  g: '9c9e40', h: 'b0b04c',
  // bare red earth: light / dark / pebble
  e: 'b8693e', n: '944c30', p: 'd0b48c',
  // sun-bleached grass
  s: 'dccb84',
  // twigs: bark / lit bark
  k: '6a4428', K: '8e6236',
});

// Only paint on the plain grass ('B') of the top face, at least `margin` px inside the diamond.
const inset = (x, y) => (1 - Math.abs(x + 0.5 - 16) / 16 - Math.abs(y + 0.5 - 8) / 8) * 8;
function top(c, x, y, k, margin = 1) { if (c.get(x, y) === 'B' && inset(x, y) >= margin) c.set(x, y, k); }

function base() {
  const c = new Canvas(32, 32); c.stamp(0, 0, SHAPE);
  // dry grass texture: darker specks and short light streaks (wind-combed blades), the same on every frame
  for (let y = 1; y < 16; y++) for (let x = 0; x < 32; x++) {
    const h = hash(x, y, 47);
    if (h < 0.07) top(c, x, y, 'd', 1.5);
    else if (h > 0.97) { top(c, x, y, 'l', 1.5); top(c, x + 1, y, 'l', 1.5); }
  }
  // a few darker pebbles in the laterite faces
  for (const [x, y] of [[4, 21], [5, 21], [9, 24], [11, 19], [20, 20], [25, 23], [26, 23], [22, 26]])
    c.set(x, y, SHAPE[y][x] === 'I' ? 'G' : SHAPE[y][x] === 'J' ? 'H' : SHAPE[y][x]);
  return c;
}
// straw tuft: taller than a meadow tuft, two lit blades leaning right with a shaded base
function tuft(c, x, y) {
  top(c, x, y - 2, 'T'); top(c, x + 1, y - 1, 'T'); top(c, x - 1, y - 1, 'l');
  top(c, x - 1, y, 't'); top(c, x, y, 't'); top(c, x + 1, y, 't');
}

// blob on the top face with a dithered edge; pick(edge, x, y) -> key
function blob(c, cx, cy, rx, ry, seed, pick, margin = 2) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (hash(x, y, seed) - 0.5) * 0.3;
    if (d < 0.65 || (d < 1 && (x + y) % 2 === 0)) top(c, x, y, pick(d, x, y), margin);
  }
}

const frames = [];

// 0: base, only the dry grass texture
frames.push(base());
// 1: straw tufts
{
  const c = base();
  for (const [x, y] of [[9, 9], [20, 6], [16, 12], [24, 10], [13, 6]]) tuft(c, x, y);
  frames.push(c);
}
// 2: greener patch where the soil holds water, lit on its top-left
{
  const c = base();
  blob(c, 15, 8.5, 7.5, 3.4, 3, (d, x, y) => y + 0.5 < 8 && x + 0.5 < 16 ? 'h' : 'g', 1.5);
  tuft(c, 23, 10); tuft(c, 10, 7);
  frames.push(c);
}
// 3: bare red earth, shaded on its lower edge, with a pebble
{
  const c = base();
  blob(c, 17, 8.5, 6, 2.6, 4, (d, x, y) => d > 0.6 && y + 0.5 > 8.5 ? 'n' : 'e');
  top(c, 18, 8, 'p', 0); c.get(19, 8) === 'e' && c.set(19, 8, 'n');
  tuft(c, 9, 8); tuft(c, 25, 9);
  frames.push(c);
}
// 4: sun-bleached patch with tufts
{
  const c = base();
  blob(c, 17, 7.5, 7.5, 3.2, 5, () => 's', 1.5);
  tuft(c, 14, 8); tuft(c, 21, 9);
  frames.push(c);
}
// 5: a few dry twigs fallen from an acacia
{
  const c = base();
  for (const [x, y, len] of [[8, 8, 4], [18, 5, 3], [17, 11, 4]]) {
    for (let i = 0; i < len; i++) top(c, x + i, y + (i >> 1), i === 0 ? 'K' : 'k', 1.5);
    top(c, x + 1, y - 1, 'k', 1.5);
  }
  tuft(c, 24, 9); tuft(c, 12, 12);
  frames.push(c);
}

writeAnim(DIR, 'ground', frames.map(canvas => ({ ms: 1000, canvas })));
