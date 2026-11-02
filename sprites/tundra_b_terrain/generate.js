// Tundra B terrain (winter / glacial tundra), 32x32 iso blocks, 4 variants in ground.txt:
// 0 wind-crust snow with straw grass and heather, 1 heather/moss/lichen patches blown clear, 2 fresh drifts, 3 stones.
// The silhouette is the game's snow block (tundra_basic / snow_basic_0), only colours and texture change.
// Run: node sprites/tundra_b_terrain/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const PAL = require('./palette_b');
const DIR = __dirname;
writePalette(DIR, PAL);

// region map copied from the game's snow block: A top edge, B/C/D top, E/F left lip, G/H right lip,
// I/K left soil (edge/fill), J/L right soil, M/N icicles, O/P soil specks
const REF = [
  '..............AAAA..............',
  '............AABBBBAA............',
  '..........AABBBBBBBBAA..........',
  '........AABBBBBBBBBBBBAA........',
  '......AABBBBBBBBBBCCBBBBAA......',
  '....AABBBDBBBBBBBBBBCBBBBBAA....',
  '..AABBBBBBBBBBBBBBBBBBBBBBBBAA..',
  'AABBBBBBBBBBBBBBBBBBBBBBBDBBBBAA',
  'AABBBBBBBBBBBBBBBBBBBDBBBBBBBBAA',
  'EFBBBBCCBBBBBBBBBBBBBBBBBBBBBBGH',
  'EFFFBBBBCCBBBBBBBBBBBBBBBBBBGGGH',
  'EFFFFFBBBBBBBBDBBBBBBBBBBBGGGGGH',
  'EFFFFFFFBBBBBBBBBBBBBBBBGGGGGGGH',
  'EFFFFFFFFFBBBBBBBBBBBBGGGGGGGGGH',
  'EEFFFFFFFFFFBBBBBBBBGGGGGGGGGGHH',
  'IIEEFFFFFFFFFFBBBBGGGGGGGGGGHHJJ',
  'IKIIEEFFFFFFFFFFGGGGGGGGGGHHJJLJ',
  'IKKMIIEEFFFFFFFFGGGGGGGGHHJJMLLJ',
  'IKKNKKIIEEFFFFFFGGGGGGHHJJLLNLLJ',
  'IKKKKKKKIIEEFFFFGGGGHHJJLLLLLLLJ',
  'IKKKKKKKMKIIEEFFGGHHJJLMLLLLLLLJ',
  'IKKKKKKKNKKKIIEEHHJJLLLNLLLLLLLJ',
  'IKKKKKKKKKKKMKIIJJLMLLLLLLLLLLLJ',
  'IKKKKKKKKKKKKKKIJLLLLLLLLLLLLLLJ',
  'IKKKKOKKKKKKKKKIJLLLLLLLLLLLLLLJ',
  '..IIKKKKKKKKKKKIJLLLLLLLLPLLJJ..',
  '....IIKKKKKKKKKIJLLLLLLLLLJJ....',
  '......IIKKOKKKKIJLLLPLLLJJ......',
  '........IIKKKKKIJLLLLLJJ........',
  '..........IIKKKIJLLLJJ..........',
  '............IIKIJLJJ............',
  '..............IIJJ..............',
];
const reg = (x, y) => (x < 0 || y < 0 || x > 31 || y > 31 ? '.' : REF[y][x]);
const isTop = (x, y) => 'BCD'.includes(reg(x, y));
// interior = top pixel whose 8 neighbours are top too (keeps texture off the tile seams)
const inner = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!isTop(x + dx, y + dy)) return false; return true; };

const MAP = { A: 'c', B: 'w', C: 'w', D: 'w', E: 'u', F: 'c', G: 'v', H: 'U', I: 'Q', K: 'P', J: 'q', L: 'p', M: 'I', N: 'i', O: 'v', P: 'Q' };

function base() {
  const c = new Canvas(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) c.set(x, y, MAP[reg(x, y)] || '.');
  // permafrost strata: horizontal in 3D, so slope +1/2 on the left face and -1/2 on the right face
  const vein = (x0, x1, y0, side, k1, k2) => {
    for (let x = x0; x <= x1; x++) {
      const y = Math.round(side === 'L' ? y0 + x / 2 : y0 + (31 - x) / 2);
      if (reg(x, y) === (side === 'L' ? 'K' : 'L')) c.set(x, y, (x + y) % 3 ? k1 : k2);
    }
  };
  vein(2, 9, 21, 'L', 'j', 'i');
  vein(10, 13, 25, 'L', 'v', 'v');
  vein(20, 27, 21.5, 'R', 'J', 'j');
  // frozen pebbles in the soil
  for (const [x, y, k] of [[5, 27, 'r'], [6, 27, 's'], [12, 21, 's'], [22, 27, 'S'], [27, 21, 'S'], [3, 23, 'c']]) c.set(x, y, k);
  return c;
}

// placement helpers: every stamp pixel must land on the tile interior; a stamp that would touch the seam
// is nudged to the nearest position that fits (deterministic), or the script stops
const OFFS = [];
for (let d = 0; d <= 4; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === d) OFFS.push([dx, dy]);
function put(c, x, y, rows) {
  const fits = (ox, oy) => rows.every((r, j) => [...r].every((k, i) => k === '.' || inner(ox + i, oy + j)));
  const o = OFFS.find(([dx, dy]) => fits(x + dx, y + dy));
  if (!o) throw new Error(`feature at ${x},${y} does not fit on the top face`);
  rows.forEach((r, j) => [...r].forEach((k, i) => c.set(x + o[0] + i, y + o[1] + j, k)));
}
const ridge = (c, x, y, n) => put(c, x, y, ['W'.repeat(n) + '.', '.' + 'c'.repeat(n)]);
const tuft = (c, x, y) => put(c, x, y, ['Y.Y.', 'yZyc']);
const tuftBig = (c, x, y) => put(c, x, y, ['.Y.Y.', 'Y.yZ.', 'yZZyc']);
const heather = (c, x, y) => put(c, x, y, ['.o..', 'ohH.', 'hHHc']);
const stone = (c, x, y) => put(c, x, y, ['.WWw.', 'RrrsS', '.sSSv', '..vv.']);
const stoneBig = (c, x, y) => put(c, x, y, ['..WWW..', '.WWwwc.', 'RRrrrsS', '.rssSSv', '..vvvv.']);
const pebble = (c, x, y) => put(c, x, y, ['Wr.', 'sSv']);

// wind-flattened straw stubble and pits in the crust: single sprigs scattered over open crust
function stubble(c, seed, density) {
  for (let y = 1; y < 15; y++) for (let x = 0; x < 31; x++) {
    if (!inner(x, y) || !inner(x + 1, y) || !inner(x, y - 1)) continue;
    const near = [[-1, 0], [1, 0], [0, -1], [0, 1], [2, 0], [-1, -1], [1, 1]].some(([dx, dy]) => c.get(x + dx, y + dy) !== 'w');
    if (c.get(x, y) !== 'w' || near) continue;
    const r = hash(x, y, seed);
    if (r < density * 0.55) { c.set(x, y - 1, 'y'); c.set(x, y, 'Z'); }        // upright sprig
    else if (r < density * 0.8) { c.set(x, y, 'y'); c.set(x + 1, y, 'Y'); }    // flattened, pointing downwind
    else if (r < density * 0.86) c.set(x, y, 'h');                              // heather speck
    else if (r < density) c.set(x, y, 'c');                                     // crust pit
  }
}

// irregular blob filled by fn(x, y, lowEdge, highEdge, dy) on interior pixels only
function blob(c, cx, cy, rx, ry, seed, fn) {
  const inside = (x, y) => { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; return dx * dx + dy * dy <= 0.75 + 0.5 * hash(x, y, seed); };
  const pts = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) if (inside(x, y) && inner(x, y)) pts.push([x, y]);
  for (const [x, y] of pts) fn(x, y, !inside(x + 1, y) || !inside(x, y + 1), !inside(x - 1, y) || !inside(x, y - 1), (y + 0.5 - cy) / ry);
  return inside;
}

// 0: plain wind crust with straw grass and heather poking through
function plain(c) {
  ridge(c, 6, 6, 5); ridge(c, 16, 2, 4); ridge(c, 19, 10, 5);
  tuftBig(c, 10, 3); tuftBig(c, 23, 6); tuft(c, 14, 11); tuft(c, 4, 7);
  heather(c, 19, 4); heather(c, 8, 8);
  stubble(c, 21, 0.075);
  return c;
}

// 1: patches of heather, moss and lichen blown free of snow
function mossy(c) {
  const patch = (cx, cy, rx, ry, seed) => blob(c, cx, cy, rx, ry, seed, (x, y, lowEdge, highEdge, dy) => {
    const r = hash(x, y, seed + 9);
    let k = dy < -0.15 ? 'G' : 'g';
    if (r < 0.14) k = 'l';                       // lichen cups
    else if (hash(x >> 1, y, seed + 2) < 0.22) k = r < 0.6 ? 'h' : 'o'; // heather sprigs in little runs
    if (lowEdge) k = r < 0.6 ? 'H' : 'g';        // dark lower rim reads as a slight hollow
    if (highEdge && r < 0.45) k = 'c';           // snow feathers into the patch on the upper side
    c.set(x, y, k);
  });
  patch(10, 6.5, 5.5, 2.8, 3); patch(21, 9.5, 5.5, 2.8, 5); patch(19, 3.5, 3, 1.4, 7);
  ridge(c, 4, 8, 3); ridge(c, 13, 11, 3); ridge(c, 25, 5, 3);
  tuft(c, 8, 5); tuftBig(c, 20, 8); tuft(c, 15, 12);
  stubble(c, 23, 0.06);
  return c;
}

// 2: fresh snow drifted over the crust, almost no grass
function snowy(c) {
  const drift = (cx, cy, rx, ry, seed) => blob(c, cx, cy, rx, ry, seed, (x, y, lowEdge) => c.set(x, y, lowEdge ? 'c' : 'W'));
  drift(10, 6, 7, 2.6, 11); drift(21, 9.5, 7, 2.6, 13); drift(18, 3.2, 4, 1.4, 15);
  // the drift's lee edge throws a thin blue shadow on the crust below it
  const sh = [];
  for (let y = 1; y < 15; y++) for (let x = 0; x < 32; x++)
    if (c.get(x, y) === 'w' && inner(x, y) && (c.get(x - 1, y - 1) === 'c' || c.get(x, y - 1) === 'c')) sh.push([x, y]);
  for (const [x, y] of sh) c.set(x, y, 'v');
  ridge(c, 4, 9, 3); ridge(c, 26, 6, 2);
  tuft(c, 24, 4); tuft(c, 13, 11);
  stubble(c, 29, 0.025);
  return c;
}

// 3: stony ground, frost-heaved rocks poking through the crust
function stony(c) {
  stoneBig(c, 6, 4); stone(c, 19, 8); stoneBig(c, 21, 2); pebble(c, 14, 4); pebble(c, 27, 8); pebble(c, 12, 10); pebble(c, 7, 9);
  ridge(c, 15, 7, 3); ridge(c, 8, 12, 3);
  tuft(c, 16, 11); heather(c, 25, 9); tuft(c, 13, 2);
  stubble(c, 31, 0.06);
  return c;
}

writeAnim(DIR, 'ground', [plain, mossy, snowy, stony].map(f => ({ ms: 1000, canvas: f(base()) })));
