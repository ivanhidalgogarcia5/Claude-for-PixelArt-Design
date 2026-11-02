// Riverbed block and the loose decorations that sit on it, all 32x32 and drawn separately so the engine can stack them.
// block: top face rows 1-21, front face rows 22-30 (earth tones of the game's sand ledges).
// pebbles_*: base on row 28 like every other ground prop. To put any decoration (pebbles, algae) on top of a block,
// draw it 16 px higher than the block.
// Run: node sprites/riverbed/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  O: '4a2e14', // block outline
  T: 'd2b07e', // top highlight edge
  A: 'bc955f', // top face
  B: 'a98351', // top speckles / worn spots
  C: '9c7448', // front face light (crenels like the ledges)
  F: '7f582f', // front face
  G: '62411f', // front face dark
  X: '4a4460', // stone outline
  a: 'dcd4e4', // stone highlight
  m: 'aaa2be', // stone
  n: '7d7594', // stone shade
  s: '0000002d', // ground shadow
});

function block() {
  const c = new Canvas(32, 32);
  for (let y = 1; y <= 30; y++) for (let x = 1; x <= 30; x++) {
    let k;
    if (y <= 21) k = y === 1 || x === 1 ? 'T' : 'A';
    else if (y === 22) k = x % 4 === 1 || x % 4 === 2 ? 'C' : 'F'; // crenelated lip like the sand ledges
    else k = y >= 28 ? 'G' : 'F';
    c.set(x, y, k);
  }
  // worn spots on the top face, a couple of cracks on the front
  for (const [x, y] of [[6, 5], [7, 5], [20, 4], [25, 9], [26, 9], [11, 13], [18, 17], [19, 17], [5, 18], [27, 15], [14, 8]]) c.set(x, y, 'B');
  for (const [x, y] of [[4, 11], [22, 12], [16, 3]]) c.set(x, y, 'T');
  for (const [x, y] of [[9, 24], [9, 25], [10, 26], [23, 25], [24, 26], [24, 27], [16, 27]]) c.set(x, y, 'G');
  c.set(30, 1, 'A'); c.set(1, 30, 'G');
  c.outline('O');
  return c;
}

function stone(c, cx, cy, rx, ry) {
  c.ellipse(cx, cy, rx, ry, (dx, dy) => { const s = dx * 0.7 + dy; return s < -0.7 ? 'a' : s < 0.35 ? 'm' : 'n'; });
}
function decor(draw, shadows) {
  const c = new Canvas(32, 32);
  draw(c);
  c.outline('X');
  for (const [cx, cy, rx] of shadows) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / 1.6;
    if (dx * dx + dy * dy <= 1) c.under(x, y, 's');
  }
  return c;
}

const one = c => [{ ms: 1000, canvas: c }];
writeAnim(DIR, 'block', one(block()));
writeAnim(DIR, 'pebbles_a', one(decor(c => { stone(c, 13, 24.5, 5.5, 3.6); stone(c, 22, 26.5, 3, 2.1); }, [[14.5, 28.2, 6.5], [23, 29, 3.5]])));
writeAnim(DIR, 'pebbles_b', one(decor(c => { stone(c, 10, 25.5, 3.5, 2.5); stone(c, 18.5, 24, 4.2, 3); stone(c, 23.5, 27.5, 2.6, 1.8); }, [[11, 28.4, 4.2], [19.5, 27.5, 5], [24, 29.6, 3]])));
