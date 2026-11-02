// Tundra A ("autumn tundra") ground blocks, 32x32, same silhouette as the game's snow/forest blocks.
// Top: olive-ochre moss with rust dwarf-shrub patches. Side: 5px turf band, then peat over grey permafrost.
// Frames: 0 plain, 1 lichen + rust patches, 2 snow patches, 3 stony.
// Run: node sprites/tundra_a_terrain/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  A: '7f7a3e', // top rim (a bit darker than the top, like the game's blocks)
  B: '918b47', // top base
  b: '7a7640', // tuft marks
  c: 'a39c55', // lit specks
  r: '8e4630', R: 'ab5a35', q: '6e3529', // rust dwarf shrubs
  l: 'd2cca3', k: 'aaa585', // lichen
  W: 'f1f5fb', w: 'd2dded', v: 'a7b7d0', // snow
  G: 'a3a6b1', g: '7a7f8f', x: '565a6b', // stones
  D: '7a733b', E: '615b31', // turf left / right
  C: '4d4728', F: '3d3922', // turf outline left / right
  I: '6a4c3c', J: '573e33', // peat left / right
  H: '47322b', K: '3a2925', // soil outline left / right
  P: '7b7a82', p: '65646d', // permafrost (left/right), the lower part of the side
  i: 'a9bdd6', // ice vein / frost glint
  m: '846050', // peat specks
});

const yTop = x => 7 - (Math.min(x, 31 - x) >> 1);
const yBot = x => 8 + (Math.min(x, 31 - x) >> 1);
const onTop = (x, y) => y >= yTop(x) && y <= yBot(x);
// distance (in px) from the top-face border, so patches never touch the tile edge and tiles stay seamless
const inset = (x, y) => (1 - Math.abs(x - 15.5) / 16 - Math.abs(y - 7.5) / 8) * 8;

function block(seed) {
  const c = new Canvas(32, 32);
  for (let x = 0; x < 32; x++) {
    const left = x < 16, cx = Math.min(x, 31 - x);
    for (let y = yTop(x); y <= yBot(x); y++) c.set(x, y, y === yTop(x) || cx < 2 ? 'A' : 'B');
    for (let k = 1; k <= 16; k++) {
      const y = yBot(x) + k, edge = x === 0 || x === 31 || (k >= 7 && (x === 15 || x === 16)) || k === 16;
      let key;
      if (k <= 5) key = edge ? (left ? 'C' : 'F') : (left ? 'D' : 'E');
      else if (k === 6) key = left ? 'C' : 'F';
      else if (k === 7 || edge) key = left ? 'H' : 'K';
      else if (k >= 13) key = left ? 'P' : 'p'; // permafrost
      else key = left ? 'I' : 'J';
      // turf hangs over the peat in little roots
      if (k === 7 && !edge && hash(x, 3, seed) < 0.25) key = left ? 'C' : 'F';
      if ((key === 'I' || key === 'J') && hash(x, y, seed + 7) < 0.07) key = 'm';
      if ((key === 'P' || key === 'p') && k === 13 && hash(x, y, seed + 9) < 0.35) key = 'i'; // frost line
      c.set(x, y, key);
    }
  }
  // sparse texture on the top: short dark tufts and lit specks, away from the rim
  for (let y = 1; y < 16; y++) for (let x = 2; x < 30; x++) {
    if (!onTop(x, y) || inset(x, y) < 1.5) continue;
    const h = hash(x, y, seed);
    if (h < 0.035) { c.set(x, y, 'b'); c.set(x + 1, y, 'b'); }
    else if (h < 0.06) c.set(x, y, 'c');
  }
  return c;
}

// soft blob on the top face: fill key, a lit top-left edge and a shaded bottom-right edge
function patch(c, cx, cy, rx, ry, [lit, fill, shade], seed) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (hash(x, y, seed) - 0.5) * 0.5;
    if (d > 1 || !onTop(x, y) || inset(x, y) < 1) continue;
    const below = ((x - cx) / rx) ** 2 + ((y + 1 - cy) / ry) ** 2 > 1;
    const above = ((x - cx) / rx) ** 2 + ((y - 1 - cy) / ry) ** 2 > 1;
    const k = below ? shade : above && x <= cx ? lit : fill;
    c.set(x, y, k === fill && fill === 'r' && hash(x, y, seed + 1) < 0.2 ? 'q' : k === fill && fill === 'r' && hash(x, y, seed + 2) < 0.15 ? 'R' : k);
  }
}

function stone(c, x, y, w) { // small embedded stone, w = 2 or 3 px wide
  c.set(x - 1, y, 'x'); for (let i = 0; i < w; i++) { c.set(x + i, y - 1, i === 0 ? 'G' : 'G'); c.set(x + i, y, 'g'); }
  c.set(x + w, y, 'x'); c.set(x, y + 1, 'x'); for (let i = 1; i < w; i++) c.set(x + i, y + 1, 'x');
}

const frames = [];
// 0: plain moss
frames.push(block(1));
// 1: lichen and rust shrub patches
{
  const c = block(2);
  patch(c, 10, 7, 5, 2.4, ['R', 'r', 'q'], 5);
  patch(c, 21, 9, 4.5, 2.2, ['R', 'r', 'q'], 6);
  patch(c, 17, 4, 3, 1.5, ['l', 'l', 'k'], 7);
  patch(c, 15, 11, 2.6, 1.3, ['l', 'l', 'k'], 8);
  frames.push(c);
}
// 2: leftover snow patches (first frost)
{
  const c = block(3);
  patch(c, 11, 7, 6, 2.8, ['W', 'W', 'w'], 9);
  patch(c, 21, 10, 4, 1.9, ['W', 'W', 'w'], 10);
  patch(c, 21, 5, 2.4, 1.2, ['W', 'W', 'w'], 11);
  // snow crust along the left rim of the side
  for (let x = 1; x < 6; x++) if (hash(x, 1, 3) < 0.6) c.set(x, yBot(x) + 1, 'w');
  frames.push(c);
}
// 3: stony
{
  const c = block(4);
  stone(c, 8, 7, 3); stone(c, 17, 4, 2); stone(c, 20, 9, 3); stone(c, 13, 11, 2); stone(c, 24, 7, 2);
  patch(c, 11, 4, 2.4, 1.2, ['l', 'l', 'k'], 12);
  frames.push(c);
}

writeAnim(DIR, 'ground', frames.map(canvas => ({ ms: 1000, canvas })));
