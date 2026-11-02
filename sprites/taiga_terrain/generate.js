// Taiga ground blocks, 32x32, same silhouette as the game's forest/snow blocks (see a_game Art/Terrain/Forest).
// Top: dark cool moss under the snowy spruces, with needle litter and snow in patches. Side: moss band, then a boreal
// soil profile: dark humus, a thin ash-grey layer and rusty soil below.
// Frames (taiga_basic_0..5): 0 plain moss, 1 needle litter + cone, 2 snow patches, 3 mostly snowed over,
// 4 lingonberry sprigs, 5 mossy stones.
// Run: node sprites/taiga_terrain/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  A: '3a5f48', B: '44704f', b: '3a6245', c: '578560', // top rim, moss, dark marks, lit marks
  n: '8a5a34', N: '6b4128', o: '4e301e', O: '9a6a3c', // needle litter, pine cone
  W: 'eef4fb', w: 'd4e0ee', v: 'b3c4da', // snow (the snow biome's colours)
  g: '2a4a36', G: '3f6a48', R: 'c43c3c', r: '7e2028', // lingonberry leaves and berries
  S: 'a3a6b1', s: '7a7f8f', x: '50546a', // stone
  D: '3a6245', E: '2b4a37', C: '1b3226', F: '13261d', // moss band left/right, its outline left/right
  h: '3b2b27', H: '30231f', // humus
  a: '8d8780', e: '76716c', // ash-grey layer
  I: '74493a', J: '613c31', K: '45302a', L: '3a2723', p: '8a5d46', // rusty soil left/right, outline, specks
  q: 'd4e0ee', Q: 'b3c4da', U: '6f86a6', u: '5a6f8e', // snow on the side band
});

const yTop = x => 7 - (Math.min(x, 31 - x) >> 1);
const yBot = x => 8 + (Math.min(x, 31 - x) >> 1);
const inset = (x, y) => (1 - Math.abs(x + 0.5 - 16) / 16 - Math.abs(y + 0.5 - 8) / 8) * 8;
function top(c, x, y, k, margin = 1) { if (y >= yTop(x) && y <= yBot(x) && c.get(x, y) !== 'A' && inset(x, y) >= margin) c.set(x, y, k); }

// snowSide: snow band along the top of the side faces instead of moss, as on the game's snow block
function block(seed, snowSide = false) {
  const c = new Canvas(32, 32);
  for (let x = 0; x < 32; x++) {
    const left = x < 16, cx = Math.min(x, 31 - x);
    for (let y = yTop(x); y <= yBot(x); y++) c.set(x, y, y === yTop(x) || cx < 2 ? (snowSide ? 'w' : 'A') : snowSide ? 'W' : 'B');
    for (let k = 1; k <= 16; k++) {
      const y = yBot(x) + k, edge = x === 0 || x === 31 || (k >= 7 && (x === 15 || x === 16)) || k === 16;
      let key;
      if (k <= 6) {
        const outline = edge || k === 6;
        key = snowSide && (k <= 4 || (k === 5 && hash(x, 5, seed) < 0.5))
          ? (outline && k > 1 ? (left ? 'U' : 'u') : (left ? 'q' : 'Q'))
          : outline ? (left ? 'C' : 'F') : (left ? 'D' : 'E');
      } else if (k === 7 || edge) key = left ? 'K' : 'L';
      else if (k <= 9) key = left ? 'h' : 'H'; // humus
      else if (k === 10) key = left ? 'a' : 'e'; // ash-grey layer, broken here and there
      else key = left ? 'I' : 'J';
      if (k === 10 && !edge && hash(x, y, seed + 4) < 0.25) key = left ? 'h' : 'H';
      if (k === 7 && !edge && hash(x, 3, seed) < 0.3) key = left ? 'C' : 'F'; // moss roots hanging over
      if ((key === 'I' || key === 'J') && hash(x, y, seed + 7) < 0.08) key = 'p';
      c.set(x, y, key);
    }
  }
  // calm texture on the moss: a few short dark marks and lit specks
  if (!snowSide) for (let y = 1; y < 16; y++) for (let x = 2; x < 30; x++) {
    const h = hash(x, y, seed);
    if (h < 0.03) { top(c, x, y, 'b', 1.5); top(c, x + 1, y, 'b', 1.5); }
    else if (h < 0.05) top(c, x, y, 'c', 1.5);
  }
  return c;
}

// soft patch on the top: solid core, dithered rim; keys = [fill, lowerEdge] (lowerEdge shades its bottom side)
function patch(c, cx, cy, rx, ry, [fill, lower], seed, margin = 1.5) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (hash(x, y, seed) - 0.5) * 0.4;
    if (d >= 1 || (d > 0.75 && (x + y) % 2)) continue;
    const below = ((x + 0.5 - cx) / rx) ** 2 + ((y + 1.5 - cy) / ry) ** 2 > 0.9;
    top(c, x, y, below && lower ? lower : fill, margin);
  }
}

const frames = [];

// 0: plain moss
frames.push(block(1));

// 1: needle litter (short brown dashes, denser in the middle) and a fallen cone
{
  const c = block(2);
  for (let y = 2; y < 15; y++) for (let x = 3; x < 29; x++) {
    const d = ((x - 15) / 11) ** 2 + ((y - 8) / 5) ** 2, h = hash(x, y, 21);
    if (d < 1 && h < 0.16 * (1.2 - d)) { top(c, x, y, h < 0.05 ? 'N' : 'n', 1.5); if (h < 0.08) top(c, x + 1, y, 'n', 1.5); }
  }
  for (const [x, y, k] of [[19, 9, 'O'], [20, 9, 'n'], [18, 10, 'O'], [19, 10, 'n'], [20, 10, 'o'], [19, 11, 'o']]) top(c, x, y, k, 1);
  frames.push(c);
}

// 2: snow patches
{
  const c = block(3);
  patch(c, 11, 7, 5.5, 2.6, ['W', 'w'], 31);
  patch(c, 21, 10, 3.8, 1.8, ['W', 'w'], 32);
  patch(c, 21, 4.5, 2.4, 1.2, ['W', 'w'], 33);
  frames.push(c);
}

// 3: snowed over: the snow block's top and side band on taiga soil, a few moss tips poking through
{
  const c = block(4, true);
  for (const [x, y] of [[9, 9], [20, 5], [23, 10]]) { top(c, x, y, 'v'); top(c, x + 1, y, 'v'); } // soft dips in the snow
  for (const [x, y] of [[15, 6], [11, 11]]) { top(c, x, y, 'b'); top(c, x + 1, y, 'c'); }
  frames.push(c);
}

// 4: lingonberry sprigs: tiny dark clusters with red berries
{
  const c = block(5);
  for (const [x, y] of [[9, 7], [13, 10], [19, 5], [22, 9], [16, 12]]) {
    top(c, x - 1, y, 'g'); top(c, x, y - 1, 'G'); top(c, x, y, 'g'); top(c, x + 1, y, 'G'); top(c, x + 1, y + 1, 'g');
  }
  for (const [x, y] of [[9, 8], [14, 10], [20, 5], [22, 10]]) top(c, x, y, 'R');
  top(c, 16, 13, 'r');
  frames.push(c);
}

// 5: a few stones half sunk in the moss, moss creeping over the top of one
{
  const c = block(6);
  const stone = (x, y, w) => {
    top(c, x - 1, y, 'x');
    for (let i = 0; i < w; i++) { top(c, x + i, y - 1, i < w - 1 ? 'S' : 's'); top(c, x + i, y, 's'); top(c, x + i, y + 1, 'x'); }
    top(c, x + w, y, 'x');
  };
  stone(9, 7, 4); stone(19, 5, 2); stone(20, 10, 3); stone(14, 11, 2);
  top(c, 10, 6, 'c'); top(c, 11, 6, 'B'); // moss on the big stone
  frames.push(c);
}

writeAnim(DIR, 'ground', frames.map(canvas => ({ ms: 1000, canvas })));
