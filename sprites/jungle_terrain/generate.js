// Jungle ground blocks for the game (Terrain/Jungle/jungle_basic_<n>.png), 32x32, the same cube as every other biome.
// Top: deep emerald floor under the canopy (colours in ../jungle_common.js, shared with the props).
// Sides: a leafy green lip with roots and moss hanging over, a band of black humus, then wet red clay. The sides have no
// dark outline on their outer columns, the seam or the bottom: only the line between the lip and the soil stays dark.
// Variants only touch the top face, at least 1.5 px inside its rim, so every frame tiles with the others, and they stay
// very quiet: marks a step or two from the floor's own green, no dithering, nothing that reads as an object.
// Frames (most to least frequent, as BiomeBlockArt expects):
//   0 plain floor, 1 clover, 2 seedlings, 3 a few fallen leaves, 4 half-buried pebbles, 5 moss cushions.
// Run: node sprites/jungle_terrain/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const { GROUND: G } = require('../jungle_common');
const DIR = __dirname;

writePalette(DIR, {
  A: G.rim, B: G.top,
  // leafy lip on the sides: left (lit) / right, their outlines, and darker leaf marks in the lip
  D: '2a8046', E: '1f6a3e', C: '0c3d30', F: '082e25', c: '247543', e: '1a5e38',
  // soil: outlines left / right, humus left / right, clay left / right, light clay specks, pale root threads
  K: '3a1c17', L: '2d1512', h: '47271f', H: '3b201a', I: '723b2b', J: '5e3024', p: '985238', r: '8e6a48',
  // top-face steps (see jungle_common.js)
  s: G.shade1, S: G.shade2, l: G.light1, m: G.light2,
  // seedlings: lit leaf / leaf / shade at the foot
  y: G.blade, Y: '3fa152', z: G.shade3,
  // fallen leaves: olive and its shade, dull brown-olive and its shade
  o: '4c9c46', O: '408d42', b: '5c9642', n: '4d8840',
  // pebbles: lit top / body, a step greyer than the floor
  R: '7aa585', q: '5b8a68', Q: G.shade3,
});

const yTop = x => 7 - (Math.min(x, 31 - x) >> 1);
const yBot = x => 8 + (Math.min(x, 31 - x) >> 1);
// inset of (x, y) from the border of the top diamond, in px
const inset = (x, y) => (1 - Math.abs(x + 0.5 - 16) / 16 - Math.abs(y + 0.5 - 8) / 8) * 8;
// paint on the plain top face only, `margin` px inside the diamond
function top(c, x, y, k, margin = 1.5) { if (c.get(x, y) === 'B' && inset(x, y) >= margin) c.set(x, y, k); }
// paint over anything already on the top face (for layered marks), still inside the margin
function over(c, x, y, k, margin = 1.5) { if (y >= yTop(x) && y <= yBot(x) && inset(x, y) >= margin) c.set(x, y, k); }

function block() {
  const c = new Canvas(32, 32);
  const seed = 7; // the sides are the same on every frame, so neighbouring blocks match
  for (let x = 0; x < 32; x++) {
    const left = x < 16, cx = Math.min(x, 31 - x);
    for (let y = yTop(x); y <= yBot(x); y++) c.set(x, y, y === yTop(x) || cx < 2 ? 'A' : 'B');
    // how far the lip hangs over the soil in this column: mostly not at all, now and then a drip or a root
    const h = hash(x, 0, seed);
    const drip = x === 0 || x === 31 || x === 15 || x === 16 ? 0 : h < 0.3 ? 1 : h < 0.4 ? 2 : 0;
    const root = !drip && cx > 2 && cx < 14 && hash(x, 1, seed) < 0.16 ? 2 + Math.floor(hash(x, 2, seed) * 3) : 0;
    for (let k = 1; k <= 16; k++) {
      // outer columns, seam and bottom: no outline, the face colour runs to the edge
      const y = yBot(x) + k, edge = x === 0 || x === 31 || (k >= 7 && (x === 15 || x === 16)) || k === 16;
      let key;
      if (k <= 6) {
        const divider = k === 6; // the dark line between the green lip and the soil stays
        key = divider ? (left ? 'C' : 'F') : (left ? 'D' : 'E');
        // a few darker leaf marks in the lip, never on its first row (that one continues the top face)
        if (!divider && !edge && k > 1 && hash(x, y, seed + 1) < 0.14) key = left ? 'c' : 'e';
      } else if (k === 7) key = left ? 'K' : 'L';
      else if (k <= 9) key = left ? 'h' : 'H'; // humus
      else key = left ? 'I' : 'J'; // red clay
      if (k === 10 && !edge && hash(x, y, seed + 4) < 0.35) key = left ? 'h' : 'H'; // the humus reaches down unevenly
      if ((key === 'I' || key === 'J') && hash(x, y, seed + 5) < 0.07) key = 'p';
      if (!edge && k >= 7 && k < 7 + drip) key = left ? 'C' : 'F'; // moss hanging over the humus
      if (!edge && k >= 7 && k < 7 + root) key = 'r'; // a pale root thread poking out of the humus
      c.set(x, y, key);
    }
  }
  return c;
}

// soft two-step patch: outer step k1, inner step k2; the border wobbles a little so it is not an ellipse
function patch(c, lumps, k1, k2, seed) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    let d = Infinity;
    for (const [cx, cy, rx, ry] of lumps) d = Math.min(d, ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2);
    d += (hash(x, y, seed) - 0.5) * 0.25;
    if (d < 0.45) top(c, x, y, k2); else if (d < 1) top(c, x, y, k1);
  }
}

const frames = [];

// 0: plain floor, nothing on it
frames.push(block());

// 1: clover: a few tiny trefoils, lit leaflets one step above the floor, a dot of shade under each
{
  const c = block();
  for (const [x, y] of [[9, 8], [19, 5], [15, 11], [23, 9]]) {
    top(c, x, y - 1, 'm'); top(c, x - 1, y, 'l'); top(c, x + 1, y, 'l'); top(c, x, y, 's'); top(c, x, y + 1, 'S');
  }
  frames.push(c);
}

// 2: seedlings: three tiny two-leaf sprouts, each with a dot of shade at its foot
{
  const c = block();
  const sprout = (x, y, flip) => {
    top(c, x, y, 'z'); top(c, x + 1, y, 's');
    over(c, x - 1, y - 1, flip ? 'Y' : 'y'); over(c, x + 1, y - 1, flip ? 'y' : 'Y'); over(c, x, y - 1, 'Y');
  };
  sprout(10, 8, false); sprout(20, 6, true); sprout(17, 11, false);
  frames.push(c);
}

// 3: a few fallen leaves: small, flat, two tones each, close to the ground's own green
{
  const c = block();
  const leaf = (x, y, rows) => rows.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') top(c, x + i, y + j, k); }));
  leaf(8, 7, ['oo.', '.OO']);
  leaf(19, 4, ['.b', 'bn']);
  leaf(15, 10, ['ooO']);
  leaf(23, 9, ['b.', 'nn']);
  leaf(12, 12, ['.o', 'O.']);
  frames.push(c);
}

// 4: two small pebbles half sunk in the floor: lit top, body, the floor's shade on their lower right
{
  const c = block();
  const pebble = (x, y, w) => {
    for (let i = 0; i < w; i++) { top(c, x + i, y, i < w - 1 ? 'R' : 'q'); top(c, x + i, y + 1, 'q'); }
    top(c, x + w, y + 1, 'Q'); top(c, x + 1, y + 2, 'S'); top(c, x + w - 1, y + 2, 'S');
  };
  pebble(10, 8, 3); pebble(19, 6, 2); pebble(17, 11, 2);
  frames.push(c);
}

// 5: moss cushions: low soft bumps, a lit crown over a shaded foot, no outline
{
  const c = block();
  const cushion = (x, y, w) => {
    for (let i = 1; i < w - 1; i++) top(c, x + i, y - 1, 'm');
    for (let i = 0; i < w; i++) top(c, x + i, y, i < w / 2 ? 'l' : 's');
    for (let i = 1; i < w; i++) top(c, x + i, y + 1, 'S');
  };
  cushion(8, 8, 4); cushion(18, 6, 3); cushion(15, 11, 4); cushion(23, 10, 3);
  frames.push(c);
}

writeAnim(DIR, 'ground', frames.map(canvas => ({ ms: 1000, canvas })));
