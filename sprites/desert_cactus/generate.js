// Desert cactus variants, 32x35 like the game's cactus.png (a_game Art/Objects/Plants/Cactus), base on the bottom row.
// Saguaros reuse cactus.png's palette and build: ribbed columns lit from the left, light cap with rib lines, grey
// spine tufts on the edges, elbowed arms. Frames:
// 0 tall saguaro, no arms. 1 saguaro, one arm. 2 saguaro, two arms in bloom. 3 young saguaro.
// 4 prickly pear with fruit. 5 barrel cactus with a flower crown.
// Run: node sprites/desert_cactus/generate.js
const { Canvas, writeAnim, writePalette, lit, hash } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 32, H = 35;

writePalette(DIR, {
  // cactus.png: cap light / cap edge / cap rib, rib, body, shade, outline
  A: '5db649', B: '507b35', C: '355e37', D: '245f3b', E: '3b7f44', F: '316448', G: '103b22',
  // cactus.png spine tufts
  H: '897d7e', I: 'd2d4db', J: '49595d', K: '726869',
  // saguaro flowers: petals light / shade, centre
  w: 'f6efd8', v: 'd8cba8', y: 'f0c040',
  // prickly pear: pad hi / light / mid / dark / outline, fruit light / dark
  p: '9ccb5e', q: '78b04c', r: '58913f', s: '3f7136', o: '1d4426', f: 'ea5a7c', g: 'a52c55',
  // barrel cactus: yellow hooked spines, flower petals / centre
  h: 'e4c46c', k: 'f6d046', l: 'd8782c',
});

// ---- saguaro parts ----

// rib columns per width (index from the column's left edge), as in cactus.png
const RIBS = { 7: [3], 9: [3, 6], 12: [3, 8] };

// ribbed column from yTop to yBot, rounded cap (light, rib lines), rounded foot when `foot`
function column(c, x0, w, yTop, yBot, foot = true) {
  const caps = w >= 12 ? [4, 2, 1, 1] : w >= 9 ? [3, 1, 1] : [2, 1];
  const ribs = RIBS[w];
  for (let y = yTop; y <= yBot; y++) {
    const r = y - yTop, b = yBot - y;
    const inset = Math.max(r < caps.length ? caps[r] : 0, foot ? [3, 1][b] ?? 0 : 0);
    for (let i = inset; i < w - inset; i++) {
      const edgeL = i === inset, edgeR = i === w - inset - 1, rib = ribs.includes(i);
      let k;
      if (r < caps.length) k = edgeL || edgeR ? (r === 0 ? 'A' : 'B') : rib ? 'C' : 'A';
      else {
        k = i === 0 ? 'D' : i === w - 1 ? 'G' : i >= w - 3 ? 'F' : rib ? 'D' : 'E';
        const t = r - caps.length; // light from the cap runs down the middle for one row, then one row of ribs
        if (t < 1 && k === 'E' && i > 1) k = 'A';
        if (t < 1 && rib) k = 'C';
        if (t === 1 && k === 'E' && i > 3 && i < w - 3) k = 'A';
      }
      c.set(x0 + i, y, k);
    }
  }
}

// arm: a 7-wide column from yTop down to the elbow, then a bar into the trunk at x = trunkEdge
function arm(c, side, x0, yTop, yElbow, trunkEdge) {
  const rows = side < 0 ? ['E', 'D', 'E', 'D', 'G'] : ['F', 'E', 'D', 'F', 'G'];
  rows.forEach((k, j) => {
    const y = yElbow + j;
    if (side < 0) for (let x = x0 + 1 + j; x <= trunkEdge; x++) c.set(x, y, j === 4 || x === x0 + 1 + j ? 'G' : k);
    else for (let x = trunkEdge; x <= x0 + 5 - j; x++) c.set(x, y, j === 4 || x === x0 + 5 - j ? 'G' : k);
  });
  column(c, x0, 7, yTop, yElbow + 2, false);
}

// grey spine tufts sticking out of the left / right edge
const TUFT_L = ['.HIJ', 'HIHJ', 'KHJJ'];
const TUFT_R = ['JIH.', 'HHIH', 'JHHK'];
function tufts(c, list) { for (const [x, y, side] of list) c.stamp(side < 0 ? x - 1 : x - 2, y, side < 0 ? TUFT_L : TUFT_R); }

// white saguaro flower on a column top
function bloom(c, x, y) { c.stamp(x - 2, y - 1, ['.w.w.', 'wwyww', '.vwv.']); }

const frames = [];

// 0: tall saguaro, no arms
{
  const c = new Canvas(W, H);
  column(c, 10, 12, 1, 34);
  tufts(c, [[10, 8, -1], [21, 14, 1], [10, 21, -1], [21, 27, 1]]);
  frames.push(c);
}
// 1: saguaro with one arm raised on the right
{
  const c = new Canvas(W, H);
  arm(c, 1, 23, 6, 17, 20);
  column(c, 8, 12, 2, 34);
  tufts(c, [[8, 10, -1], [8, 24, -1], [29, 11, 1], [19, 27, 1]]);
  frames.push(c);
}
// 2: saguaro with two arms in bloom
{
  const c = new Canvas(W, H);
  arm(c, -1, 1, 7, 18, 11);
  arm(c, 1, 24, 3, 15, 20);
  column(c, 10, 12, 1, 34);
  tufts(c, [[1, 12, -1], [30, 9, 1], [21, 24, 1], [10, 27, -1]]);
  bloom(c, 15, 1); bloom(c, 4, 7); bloom(c, 27, 3); bloom(c, 18, 2);
  frames.push(c);
}
// 3: young saguaro, short and slim
{
  const c = new Canvas(W, H);
  column(c, 12, 9, 15, 34);
  tufts(c, [[12, 21, -1], [20, 27, 1]]);
  frames.push(c);
}
// 4: prickly pear: flat oval pads, each outlined on its own (back to front), fruit on the top rims
{
  const c = new Canvas(W, H);
  const ramp = lit(['p', 'q', 'r', 's']);
  for (const [cx, cy, rx, ry, fruit] of [[16, 8, 3.6, 4.6, [[15, 3], [18, 4]]], [9, 17, 4.6, 5.6, [[7, 11]]], [23, 15, 4.6, 5.6, [[22, 9], [26, 11]]], [16, 26, 6.4, 7.6, []]]) {
    const pad = new Canvas(W, H);
    pad.ellipse(cx, cy, rx, ry, ramp);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) // areoles: a sparse diagonal grid of spine dots
      if (pad.get(x, y) !== '.' && (x + 2 * y) % 5 === 0 && y % 3 === 0 && hash(x, y, 4) < 0.8) pad.set(x, y, 'I');
    pad.outline('o');
    for (const [fx, fy] of fruit) pad.stamp(fx, fy, ['ff', 'fg']);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (pad.get(x, y) !== '.') c.set(x, y, pad.get(x, y));
  }
  frames.push(c);
}
// 5: barrel cactus: squat ribbed barrel, yellow hooked spines on the ribs, crown of flowers
{
  const c = new Canvas(W, H);
  c.ellipse(16, 26.5, 9, 8.5, (dx, dy, x) => {
    const rib = (x - 16 + 32) % 3 === 0;                 // ribs every 3 px, curving with the barrel
    const t = dx * 0.7 + dy * 0.5;
    if (rib) return t < 0.3 ? 'D' : 'G';
    return t < -0.6 ? 'A' : t < 0 ? 'E' : t < 0.55 ? 'F' : 'D';
  });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if ((c.get(x, y) === 'D' || c.get(x, y) === 'G') && (x - 16 + 32) % 3 === 0 && y % 4 === 1 && y < 33) c.set(x, y, 'h');
  c.outline('G');
  c.stamp(11, 16, ['..k.k.k..', '.kklklkk.', 'kklllllkk', '.kkkkkkk.']);
  frames.push(c);
}

writeAnim(DIR, 'cactus', frames.map(canvas => ({ ms: 1000, canvas })));
