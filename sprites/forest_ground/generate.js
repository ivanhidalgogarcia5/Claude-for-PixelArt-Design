// Extra variants for the game's forest grass block (a_game Art/Terrain/Forest/forest_basic_0.png), 32x32.
// The base block is copied pixel for pixel; each variant only adds a little to the top face, never touching its rim,
// so they tile with the existing forest_basic_0..4. Tufts are the same "^" mark the existing variants use.
// Frames: 0 tufts, 1 darker grass patch, 2 sunlit patch, 3 fallen leaves, 4 bare earth, 5 clover.
// Run: node sprites/forest_ground/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  // forest_basic_0 recolored closer to meadow_basic_0 (51b43c top): same ramps, one step darker
  A: '3e9038', B: '46a040', C: '08363b', D: '30723c', E: '24543c', F: '01302b', G: '53332b', H: '472c26', I: '6a4238', J: '5f3c33',
  // marks used by forest_basic_1..4: tuft shade / tuft light, fallen leaves
  t: '38873a', T: '66c25a', y: 'e0b040', Y: 'b08a30', r: 'c25a34', R: '8f3f28',
  // new: one step darker and one step lighter than the grass for soft patches, and bare earth
  d: '3c8d39', l: '56b44a', e: '7a5440', n: '563a31',
});

const BASE = [
  '..............AAAA..............',
  '............AABBBBAA............',
  '..........AABBBBBBBBAA..........',
  '........AABBBBBBBBBBBBAA........',
  '......AABBBBBBBBBBBBBBBBAA......',
  '....AABBBBBBBBBBBBBBBBBBBBAA....',
  '..AABBBBBBBBBBBBBBBBBBBBBBBBAA..',
  'AABBBBBBBBBBBBBBBBBBBBBBBBBBBBAA',
  'AABBBBBBBBBBBBBBBBBBBBBBBBBBBBAA',
  'CDBBBBBBBBBBBBBBBBBBBBBBBBBBBBEF',
  'CDDDBBBBBBBBBBBBBBBBBBBBBBBBEEEF',
  'CDDDDDBBBBBBBBBBBBBBBBBBBBEEEEEF',
  'CDDDDDDDBBBBBBBBBBBBBBBBEEEEEEEF',
  'CDDDDDDDDDBBBBBBBBBBBBEEEEEEEEEF',
  'CCDDDDDDDDDDBBBBBBBBEEEEEEEEEEFF',
  'GGCCDDDDDDDDDDBBBBEEEEEEEEEEFFHH',
  'GIGGCCDDDDDDDDDDEEEEEEEEEEFFHHJH',
  'GIIIGGCCDDDDDDDDEEEEEEEEFFHHJJJH',
  'GIIIIIGGCCDDDDDDEEEEEEFFHHJJJJJH',
  'GIIIIIIIGGCCDDDDEEEEFFHHJJJJJJJH',
  'GIIIIIIIIIGGCCDDEEFFHHJJJJJJJJJH',
  'GIIIIIIIIIIIGGCCFFHHJJJJJJJJJJJH',
  'GIIIIIIIIIIIIIGGHHJJJJJJJJJJJJJH',
  'GIIIIIIIIIIIIIIGHJJJJJJJJJJJJJJH',
  'GIIIIIIIIIIIIIIGHJJJJJJJJJJJJJJH',
  '..GGIIIIIIIIIIIGHJJJJJJJJJJJHH..',
  '....GGIIIIIIIIIGHJJJJJJJJJHH....',
  '......GGIIIIIIIGHJJJJJJJHH......',
  '........GGIIIIIGHJJJJJHH........',
  '..........GGIIIGHJJJHH..........',
  '............GGIGHJHH............',
  '..............GGHH..............',
];

// Only paint on the plain grass ('B') of the top face, at least `margin` px inside the diamond.
const inset = (x, y) => (1 - Math.abs(x + 0.5 - 16) / 16 - Math.abs(y + 0.5 - 8) / 8) * 8;
function grass(c, x, y, k, margin = 1) { if (c.get(x, y) === 'B' && inset(x, y) >= margin) c.set(x, y, k); }

function base() { const c = new Canvas(32, 32); c.stamp(0, 0, BASE); return c; }
function tuft(c, x, y) { grass(c, x, y - 1, 'T'); grass(c, x - 1, y, 't'); grass(c, x + 1, y, 't'); }

// soft patch: solid core, dithered edge so it fades into the grass instead of making a hard blob
function patch(c, cx, cy, rx, ry, k, seed) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (hash(x, y, seed) - 0.5) * 0.35;
    if (d < 0.65 || (d < 1 && (x + y) % 2 === 0)) grass(c, x, y, k, 1.5);
  }
}

const frames = [];

// 0: a few tufts, nothing else (the commonest variant: just texture)
{
  const c = base();
  for (const [x, y] of [[9, 7], [20, 4], [16, 10], [25, 8], [12, 12]]) tuft(c, x, y);
  frames.push(c);
}
// 1: darker grass patch with a tuft at its edge
{
  const c = base();
  patch(c, 13, 8, 8, 3.8, 'd', 1);
  tuft(c, 21, 10); tuft(c, 18, 4);
  frames.push(c);
}
// 2: sunlit patch
{
  const c = base();
  patch(c, 18, 7, 7.5, 3.4, 'l', 2);
  grass(c, 16, 6, 'T'); grass(c, 20, 8, 'T');
  tuft(c, 9, 9);
  frames.push(c);
}
// 3: a few fallen leaves from the autumn trees
{
  const c = base();
  for (const [x, y, a, b] of [[9, 7, 'y', 'Y'], [17, 4, 'r', 'R'], [21, 9, 'y', 'Y'], [14, 11, 'r', 'R'], [24, 6, 'r', 'R']]) {
    grass(c, x, y, a); grass(c, x + 1, y, a); grass(c, x + 1, y + 1, b);
  }
  tuft(c, 12, 6);
  frames.push(c);
}
// 4: small patch of bare earth with a pebble
{
  const c = base();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    const d = ((x + 0.5 - 18) / 3.6) ** 2 + ((y + 0.5 - 9) / 1.7) ** 2;
    if (d < 1) grass(c, x, y, d > 0.55 && y + 0.5 > 9 ? 'n' : 'e', 2);
  }
  grass(c, 19, 9, 'I');
  tuft(c, 11, 7); tuft(c, 23, 6);
  frames.push(c);
}
// 5: clover: little darker clusters with a light leaf on top
{
  const c = base();
  for (const [x, y] of [[10, 8], [12, 9], [19, 5], [21, 6], [17, 11]]) {
    grass(c, x, y, 'd'); grass(c, x + 1, y, 'd'); grass(c, x, y + 1, 'd'); grass(c, x + 1, y + 1, 't'); grass(c, x, y, 'l');
  }
  frames.push(c);
}

writeAnim(DIR, 'ground', frames.map(canvas => ({ ms: 1000, canvas })));
