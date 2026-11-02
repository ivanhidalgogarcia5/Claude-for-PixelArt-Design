// Tundra C terrain (arctic summer): 32x32 iso blocks, silhouette copied from the game's grass/snow blocks.
// Top = sage moss carpet; side = moss turf lip, dark peat, a thin ice band, grey permafrost.
// ground.txt frames: 0 plain, 1 lichen + bog patches, 2 leftover snow in hollows, 3 stony.
// Run: node sprites/tundra_c_terrain/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const { PAL, inDiamond, blob, hash } = require('./palette_c');
const DIR = __dirname;
writePalette(DIR, PAL);

// region map of the game's block (tundra/forest_basic_0): A top rim, B top, C/D left turf side (C = edge),
// E/F right turf side (F = edge), G/I left soil (G = outline), H/J right soil (H = outline)
const T = [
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

// soil depth below the turf: row of the first soil pixel in each column
const soilTop = [];
for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) if ('GHIJ'.includes(T[y][x])) { soilTop[x] = y; break; }

function block(top) {
  const c = new Canvas(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const k = T[y][x], left = x < 16, n = hash(x, y, 5);
    const d = y - soilTop[x];
    let col = '.';
    if (k === '.') continue;
    if (k === 'A') col = 'b';
    else if (k === 'B') col = 'c';
    else if (k === 'C' || k === 'F') col = '1';
    else if (k === 'D') col = n < 0.12 ? 'c' : 'b';                 // turf lip, a few lit moss tips
    else if (k === 'E') col = n < 0.1 ? 'b' : 'a';
    else if (k === 'G' || k === 'H') col = d <= 4 ? 'i' : 'm';        // outline follows the layer it wraps
    else {                                                             // I / J soil
      if (d <= 4) col = left ? (d === 1 && n < 0.3 ? 'j' : n > 0.9 ? 'l' : 'k') : (n > 0.9 ? 'k' : 'j');
      else if (d === 5) col = left ? 's' : 'r';                        // thin ice band
      else col = left ? (n < 0.1 ? 'p' : n > 0.96 ? 's' : 'o') : (n < 0.08 ? 'o' : n > 0.97 ? 'p' : 'n');
    }
    c.set(x, y, col);
  }
  // hanging moss over the peat edge, here and there
  for (let x = 1; x < 31; x++) if (hash(x, 1, 9) < 0.28) {
    const y = soilTop[x];
    if (x !== 15 && x !== 16) c.set(x, y, x < 16 ? 'b' : 'a');
  }
  // top texture: calm mottling, short horizontal dashes so it reads as a flat surface
  for (let y = 1; y < 16; y++) for (let x = 0; x < 32; x += 1) {
    if (!inDiamond(x, y, 1.2)) continue;
    const n = hash(x >> 1, y, top.seed);
    if (n < top.light) c.set(x, y, 'd');
    else if (n > 1 - top.dark) c.set(x, y, 'b');
    else if (hash(x, y, top.seed + 1) < top.lichenDots) c.set(x, y, 'g');
  }
  for (const f of top.features || []) f(c);
  return c;
}

// pale reindeer-lichen cushion: lit top-left, mint-grey shadow bottom-right, moss shade under it
function lichen(cx, cy, rx, seed) {
  return c => {
    blob(c, cx + 0.8, cy + 0.6, rx, rx / 2, seed, (x, y) => { if (inDiamond(x, y, 0.5)) c.set(x, y, 'b'); });
    blob(c, cx, cy, rx, rx / 2, seed, (x, y, dx, dy) => {
      if (!inDiamond(x, y, 0.8)) return;
      const s = dx * 0.6 + dy * 0.8, n = hash(x, y, seed);
      c.set(x, y, s < -0.45 ? 'h' : s > 0.4 ? 'f' : n < 0.18 ? 'h' : n > 0.85 ? 'f' : 'g');
    });
  };
}
// darker moss hummock
function moss(cx, cy, rx, seed) {
  return c => blob(c, cx, cy, rx, rx / 2, seed, (x, y, dx, dy) => {
    if (!inDiamond(x, y, 0.8)) return;
    const s = dx * 0.6 + dy * 0.8;
    c.set(x, y, s < -0.5 ? 'd' : s > 0.35 ? 'a' : 'b');
  });
}
// sunken peat bog: dark rim on the far (top-left) inner edge, wet glint
function bog(cx, cy, rx, seed) {
  return c => {
    blob(c, cx, cy, rx, rx / 2, seed, (x, y, dx, dy) => {
      if (!inDiamond(x, y, 1)) return;
      const s = dx * 0.6 + dy * 0.8, r = Math.hypot(dx, dy);
      c.set(x, y, r > 0.72 ? (s < -0.3 ? 'i' : s > 0.4 ? 'l' : 'k') : s < -0.25 ? 'm' : 'n'); // peat mud rim, dark pool
    }, 0.12);
    c.set(Math.round(cx + rx * 0.15), Math.round(cy + 0.2), 's'); c.set(Math.round(cx + rx * 0.15) + 1, Math.round(cy + 0.2), 'r');
  };
}
// leftover snow lying in a hollow: shaded under the top-left lip
function snow(cx, cy, rx, seed) {
  return c => {
    blob(c, cx + 0.6, cy + 0.6, rx + 0.6, rx / 2 + 0.4, seed, (x, y) => { if (inDiamond(x, y, 0.4)) c.set(x, y, 'e'); });
    blob(c, cx, cy, rx, rx / 2, seed, (x, y, dx, dy) => {
      if (!inDiamond(x, y, 0.8)) return;
      const s = dx * 0.6 + dy * 0.8;
      c.set(x, y, s < -0.55 ? 's' : s < -0.25 ? 't' : 'u');
    });
  };
}
// flat stone slab flush with the ground: lit top-left edge, dark bottom-right lip
function slab(cx, cy, rx, seed, crust) {
  return c => {
    blob(c, cx + 0.7, cy + 0.7, rx, rx / 2, seed, (x, y) => { if (inDiamond(x, y, 0.5)) c.set(x, y, 'a'); }, 0.1);
    blob(c, cx, cy, rx, rx / 2, seed, (x, y, dx, dy) => {
      if (!inDiamond(x, y, 0.8)) return;
      const s = dx * 0.6 + dy * 0.8;
      c.set(x, y, s < -0.5 ? 'q' : s > 0.45 ? 'n' : 'p');
    }, 0.1);
    if (crust) { c.set(Math.round(cx - rx * 0.3), Math.round(cy - 0.5), 'w'); c.set(Math.round(cx - rx * 0.3) + 1, Math.round(cy - 0.5), 'v'); }
  };
}

const frames = [
  block({ seed: 11, light: 0.04, dark: 0.04, lichenDots: 0.012 }),
  block({ seed: 12, light: 0.045, dark: 0.045, lichenDots: 0.01, features: [
    moss(20, 4, 3.5, 2), lichen(9, 7.5, 4, 1), lichen(22, 10, 3, 4), bog(15, 11.2, 4.2, 3), lichen(19, 4.3, 2, 6),
  ] }),
  block({ seed: 13, light: 0.045, dark: 0.045, lichenDots: 0.01, features: [
    snow(11, 8, 5, 7), snow(22, 6, 3, 8), lichen(19, 11, 2.2, 9),
  ] }),
  block({ seed: 14, light: 0.045, dark: 0.045, lichenDots: 0.01, features: [
    slab(10, 7.5, 4, 1, true), slab(20, 10.5, 3, 2, false), slab(19, 4.5, 2.2, 3, false), slab(13, 12, 1.6, 4, false), lichen(24, 7.5, 2, 5),
  ] }),
];
writeAnim(DIR, 'ground', frames.map(canvas => ({ ms: 1000, canvas })));
