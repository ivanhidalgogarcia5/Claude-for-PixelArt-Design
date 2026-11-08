// Ore rocks, shared by sprites/ore_rocks (neutral, no ground) and sprites/ore_rocks_<biome>: one tag per ore, frames = [small, large], 32x32.
// Base silhouettes and shading follow the user's reference rocks (rim-lit cap, crack, shadow side on the right, a pebble
// at the foot of the large one). Each ore has its own way of sitting in the rock, not just its own colour:
// iron: round rust chunks. copper: orange lumps with green patina. gold: small bright nuggets and a thin seam.
// coal: wide angular black patches. nickel: flat sage plates. silver: thin branching wires with glints.
// quartz: milky band with stubby points. crystal: tall prisms breaking the silhouette.
//
// Biome variants grow out of the map instead of standing on it: the rock loses its ground outline and sinks into a skirt
// painted in the exact top-face colours of that biome's block, so the skirt melts into the tile. The game pivots these
// props at (0.5, 0.125), so row 28 sits on the centre of the tile's top diamond; the skirt stays inside that diamond.
// Cap (moss, snow) and terrain follow the biome; ore never gets buried: caps melt back around it, blades skip it.
const path = require('path');
const { Canvas, writeAnim, writePalette, hash } = require(path.join(__dirname, '..', 'tools', 'pixgen.js'));

const ROCK_BASE = { O: '231a14', W: 'b9a289', S: 'a08a75', L: '806c5c', M: '625246', D: '41372f' };
// ore ramps: highlight, light, mid, dark (+ optional accents p, q)
const ORES = {
  iron: { keys: 'ABCE', ramp: ['f6cdb4', 'cc5f3f', '96402a', '5e2318'] },
  copper: { keys: 'FGHI', ramp: ['ffcf8a', 'f4902f', 'c25a18', '7a3210'], accents: { p: ['J', '6fe0b4'], q: ['K', '2f9c84'] } },
  gold: { keys: 'NPQR', ramp: ['fffbc4', 'ffdc38', 'e8a012', '8f5a0a'] },
  coal: { keys: 'TUVX', ramp: ['6d7488', '30303c', '1c1c24', '111116'] },
  nickel: { keys: 'YZab', ramp: ['f2fbc8', 'c6e08a', '86a860', '4a6a42'] },
  silver: { keys: 'cdef', ramp: ['ffffff', 'd2e6f8', '93adcf', '56668a'] },
  quartz: { keys: 'ghij', ramp: ['ffffff', 'f7ebef', 'dcc2d0', 'a0849c'] },
  crystal: { keys: 'klmn', ramp: ['f6dcff', 'c780ff', '8742e4', '48208f'] },
};

// Terrain colours come from each biome's real block: t top face, u shade, v dark, w light, x deep (blade outline).
// cap: y on the rim, z on the cap, s where it drips over the body. 1-5: biome details. 6-7: flecks on the rock.
const grass = { style: 'grass', lift: 3, spread: 3, blades: [2, 4] };
const BIOMES = {
  meadow: {
    rock: ROCK_BASE, ...grass,
    terrain: { t: '51b43c', u: '46a034', v: '368a2a', w: '7ad45f', x: '0b2e08' },
    details: [{ n: 2, stamp: ['1'], colors: { 1: 'f0d850' } }],
  },
  forest: {
    rock: { ...ROCK_BASE, O: '13230f' }, ...grass,
    terrain: { t: '46a040', u: '3e9038', v: '30723c', w: '66c25a', x: '08363b' },
    cap: { y: '4f8a2a', z: '356c1a', s: '2c5629', drip: 0.7 },
    details: [{ n: 2, stamp: ['1'], colors: { 1: 'c25a34' } }],
  },
  swamp: {
    rock: { O: '1c2a20', W: 'a3a48c', S: '8a8c76', L: '6e7262', M: '54594c', D: '3a4038' }, ...grass, blades: [1, 3],
    terrain: { t: '66823e', u: '5a7436', v: '4c6634', w: '90ae54', x: '1c3022' },
    cap: { y: '7c9a48', z: '5a7436', s: '3a502e', drip: 0.9 },
    details: [{ n: 1, stamp: ['.1112.', '11111.'], colors: { 1: '3e5a4c', 2: '8eae9a' }, front: true }],
  },
  savanna: {
    rock: { O: '2a2032', W: 'dccfd0', S: 'bcaab0', L: '98838f', M: '776473', D: '584859' }, ...grass, blades: [2, 5],
    terrain: { t: 'c4ab4a', u: 'b39a40', v: '9a8434', w: 'e6d27a', x: '3c2a1a' }, dust: { key: '1', rows: 2 },
    details: [{ n: 2, stamp: ['1'], colors: { 1: 'b8693e' } }],
  },
  taiga: {
    rock: { O: '1b2230', W: 'bfc2cc', S: 'a3a6b1', L: '7a7f8f', M: '5e6376', D: '444960' }, ...grass, blades: [2, 3],
    terrain: { t: '44704f', u: '3a6245', v: '2a4a36', w: '578560', x: '1b3226' },
    cap: { y: 'eef4fb', z: '578560', s: '3a6245', drip: 0.7 },
    details: [{ n: 3, stamp: ['1'], colors: { 1: '8a5a34' } }, { n: 1, stamp: ['2'], colors: { 2: 'c43c3c' } }],
  },
  tundra: {
    rock: { O: '2c2c34', W: 'c2c4cc', S: 'a3a6b1', L: '7a7f8f', M: '5e6272', D: '464a5a' }, ...grass, blades: [1, 2],
    terrain: { t: '918b47', u: '7f7a3e', v: '615b31', w: 'a39c55', x: '3d3922' },
    lichen: { 6: 'ab5a35', 7: 'e09a3a', amount: 0.09 },
    details: [{ n: 3, stamp: ['1'], colors: { 1: 'ab5a35' } }, { n: 1, stamp: ['2'], colors: { 2: 'd2cca3' } }],
  },
  snow: {
    rock: { O: '1b1d2e', W: '9fb4d4', S: '8f9fbc', L: '7b88a2', M: '5a6682', D: '3c4562' }, style: 'drift', lift: 4, spread: 3, wind: 0.5,
    terrain: { t: 'eef4fb', u: 'd8e3f0', v: 'a9bdd6', w: 'ffffff', x: '1b1d2e' },
    cap: { y: 'fbfdff', z: 'dbe6f4', s: '9fb4d4', drip: 0.6 },
  },
  desert: {
    rock: { O: '4e2a1e', W: 'f6d2b0', S: 'eab47e', L: 'd09062', M: 'ae6e46', D: '844c32' }, style: 'drift', lift: 4, spread: 3, wind: 0.8, strata: true,
    terrain: { t: 'f4dd9c', u: 'e8cb85', v: 'cea566', w: 'fdedbc', x: '956c40' }, dust: { key: 'u', rows: 2 },
  },
  beach: {
    rock: { O: '3a3430', W: 'cfc8b8', S: 'b0a898', L: '8c8476', M: '6c665c', D: '4c4842' }, style: 'drift', lift: 3, spread: 3, wind: 0.3, wet: true,
    terrain: { t: 'f6e6bc', u: 'e8d4a4', v: 'c4a678', w: 'fff6dc', x: '866846' },
    details: [{ n: 2, stamp: ['1'], colors: { 1: 'f4ead8' } }, { n: 1, stamp: ['2'], colors: { 2: 'd88a70' } }],
  },
  mountain: {
    rock: { O: '2a2e3a', W: 'c4ccd8', S: 'a0a9b9', L: '7c8597', M: '5e6678', D: '434a5a' }, style: 'scree', lift: 1, spread: 3,
    terrain: { t: 'a9b3c2', u: '8e98a8', v: '6a7284', w: 'c8d0dc', x: '2a2e3a' },
  },
};

const LARGE = [
  '................................', '................................', '................................',
  '................................', '................................', '................................',
  '................................', '................................', '................................',
  '...............OOOOO............',
  '...........OOOOWWWWWO...........',
  '..........OWWWWSSSSSWOO.........',
  '.........OWSSSSSSSSSSWWO........',
  '........OWSSSSSSSSSSSSDDO.......',
  '.......OWSSSSSSSSSSSLLDDO.......',
  '.......OLSSSSSSSLLSLDDDDDO......',
  '......OLLLLLSLLLMMLMDDDDDDO.....',
  '.....OLLLLLMLMMMMMMMDDDDDDO.....',
  '....OLLLLLLLMMMMMMMMMDDDDDO.....',
  '....OLLLLLLLMMMOMMMMMDDDDDO.....',
  '....OLLLLLLLMMMOMMMMMDDDDDDO....',
  '....OLLLLLLLLMOMMMMMMMDOODDO....',
  '....OLLLLLLLLMOMMMMMMMOWWOOO....',
  '....OLLLLLLLMMMOMMMMMOWSSWWO....',
  '....OLLLLLLMMMMOMMMMOWLLSLDO....',
  '....OMLLLLLMMMMMMMMOLLLLLDDDO...',
  '.....OMMMMDDDDDDDDDOMMMMDDDDO...',
  '......OOOOOOOOOOOOOOOOOOOOOO....',
  '................................', '................................', '................................', '................................',
];
const SMALL = [
  '................................', '................................', '................................',
  '................................', '................................', '................................',
  '................................', '................................', '................................',
  '................................', '................................', '................................',
  '................................', '................................', '................................',
  '............OOOOOOOO............',
  '...........OWWWWWWWWO...........',
  '..........OWSSSSSSSSWO..........',
  '.........OWSSSSSSSSSSWO.........',
  '.........OSSSSSSSSSSSSWO........',
  '........OWLLSSSSSSSLLSDO........',
  '........OLLLSLLOLLLDDLDO........',
  '........OLLLLLLOLDDDDDDO........',
  '........OMLLLLLOLDDDDDDO........',
  '.........OMLLLLOLDDDDDO.........',
  '..........OMMMMMMDDDDO..........',
  '...........OOOOOOOOOO...........',
  '................................', '................................', '................................', '................................', '................................',
];

const DARKER = { W: 'S', S: 'L', L: 'M', M: 'D', D: 'O' };
const ROCK = new Set(Object.keys(DARKER).concat('O'));
const isRock = k => ROCK.has(k);
const isOre = k => k !== '.' && oreKeys.has(k);
const oreKeys = new Set(Object.values(ORES).flatMap(o => [...o.keys, ...Object.values(o.accents || {}).map(a => a[0])]));

// a = highlight, b = light, c = mid, d = dark, p/q = accents
const n1 = ['b'], glint = ['a'];
const n2 = ['ab', 'cd'];
const n3 = ['ab.', 'abc', '.cd'];
const n4 = ['.ab.', 'abbc', 'bccd', '.cd.'];
const n5 = ['.aab.', 'abbbc', 'bbccd', '.ccd.'];

// ore pixels may only land on rock, never in the air or on the outline
function place(c, ore, x, y, rows) {
  const map = key => {
    const i = 'abcd'.indexOf(key);
    if (i >= 0) return ore.keys[i];
    return ore.accents && ore.accents[key] ? ore.accents[key][0] : null;
  };
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const k = map(ch), px = x + i, py = y + j;
    if (k && isRock(c.get(px, py)) && c.get(px, py) !== 'O') c.px[py][px] = k;
  }));
}

// embed: the rock just below and right of each given pixel falls one step darker, like a socket (light is top-left)
function embed(c, cells) {
  const hits = new Set();
  for (const [x, y] of cells) for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) if (DARKER[c.get(nx, ny)]) hits.add(`${nx},${ny}`);
  for (const h of hits) { const [x, y] = h.split(',').map(Number); c.px[y][x] = DARKER[c.px[y][x]]; }
}
const oreCells = c => { const out = []; c.px.forEach((r, y) => r.forEach((k, x) => { if (isOre(k)) out.push([x, y]); })); return out; };

// Prisms stand in front of caps, so they are queued and drawn after them. Outline covers what is behind, but not below the foot.
function prism(c, ore, x, top, foot, w, lean = 0) { c.prisms.push([ore, x, top, foot, w, lean]); }
function drawPrism(c, ore, x, top, foot, w, lean) {
  const [a, b, m, d] = ore.keys;
  const cells = new Map();
  for (let y = top; y <= foot; y++) {
    const step = y - top, off = Math.round(lean * (foot - y));
    const width = Math.min(w, step === 0 ? Math.max(1, w - 2) : step === 1 ? Math.max(2, w - 1) : w);
    const x0 = x + off + (step < 2 ? Math.floor((w - width) / 2) : 0);
    for (let i = 0; i < width; i++) {
      const pos = x0 + i - (x + off); // position across the full width, so facets stay in columns up to the tip
      const face = step === 0 ? a : pos === 0 ? b : pos >= w - 1 ? d : pos === 1 ? a : m;
      cells.set(`${x0 + i},${y}`, face);
    }
  }
  for (const key of cells.keys()) {
    const [px, py] = key.split(',').map(Number);
    for (const [nx, ny] of [[px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]]) {
      if (ny <= foot && !cells.has(`${nx},${ny}`)) c.set(nx, ny, 'O');
    }
  }
  for (const [key, k] of cells) { const [px, py] = key.split(',').map(Number); c.set(px, py, k); }
  return [...cells.keys()].map(k => k.split(',').map(Number));
}

const LAYOUT = {
  iron: {
    small: (c, o) => { place(c, o, 11, 18, n4); place(c, o, 17, 20, n3); place(c, o, 10, 23, n2); },
    large: (c, o) => {
      place(c, o, 10, 12, n4); place(c, o, 17, 14, n3); place(c, o, 6, 19, n5);
      place(c, o, 17, 20, n4); place(c, o, 22, 16, n2); place(c, o, 10, 23, n3); place(c, o, 23, 24, n1);
    },
  },
  copper: {
    small: (c, o) => {
      place(c, o, 11, 18, ['.ab.', 'abbp', 'bcqp']); place(c, o, 17, 19, ['ab.', 'pbc', 'qcd']);
      place(c, o, 10, 22, ['ab', 'pq']);
    },
    large: (c, o) => {
      place(c, o, 9, 12, ['.ab.', 'abcp', 'bcqp']); place(c, o, 16, 13, ['ab.', 'pbc', '.qd']);
      place(c, o, 6, 19, ['.aab.', 'pbbbc', 'pqccd', '.qcd.']);
      place(c, o, 17, 20, ['.ab.', 'abbc', 'pccd', 'qp..']);
      place(c, o, 22, 17, ['bp', 'cq']); place(c, o, 10, 24, ['ab', 'pc']); place(c, o, 23, 24, ['p']);
    },
  },
  gold: {
    small: (c, o) => {
      place(c, o, 11, 17, n3); place(c, o, 16, 17, ['a']); place(c, o, 17, 20, n3);
      place(c, o, 10, 22, ['b.', 'cb', '.c']); place(c, o, 15, 19, ['b']);
    },
    large: (c, o) => {
      place(c, o, 11, 12, n3); place(c, o, 18, 13, n2); place(c, o, 16, 11, glint); // cap
      place(c, o, 6, 19, n4); place(c, o, 10, 22, ['.b', 'c.']); // nugget with a thin seam
      place(c, o, 17, 19, n4); place(c, o, 18, 23, n2); place(c, o, 22, 16, n2); place(c, o, 11, 25, n1);
      place(c, o, 7, 16, glint); place(c, o, 24, 23, glint);
    },
  },
  coal: {
    small: (c, o) => {
      place(c, o, 10, 18, ['.abcc', 'abccd', 'bccd.']); place(c, o, 17, 20, ['abcc', 'bccd', '.cdd']);
      place(c, o, 10, 22, ['bcc', 'cdd']);
    },
    large: (c, o) => {
      place(c, o, 10, 11, ['..abc.', '.abccc', 'abccdd', 'bccd..']); place(c, o, 18, 14, ['abc', 'ccd']);
      place(c, o, 6, 18, ['..abcc', '.abccd', 'abcccd', 'bccdd.', '.cdd..']);
      place(c, o, 17, 19, ['.abc', 'abcc', 'bccd', 'ccd.', 'dd..']);
      place(c, o, 22, 17, ['bc', 'cd']); place(c, o, 9, 24, ['bcc', 'cd.']);
    },
  },
  nickel: {
    small: (c, o) => {
      place(c, o, 10, 18, ['aabb', 'bbcc', 'ccdd']); place(c, o, 17, 19, ['abb', 'bcc', 'cdd']);
      place(c, o, 10, 22, ['ab', 'cd']);
    },
    large: (c, o) => {
      place(c, o, 9, 12, ['aabbb', 'bbbcc', 'cccdd']); place(c, o, 17, 14, ['abb', 'ccd']);
      place(c, o, 6, 19, ['aabbb', 'abbcc', 'bcccd', 'ccddd']);
      place(c, o, 17, 20, ['aabb', 'bbcc', 'ccdd']); place(c, o, 22, 16, ['ab', 'cd']);
      place(c, o, 9, 24, ['abb', 'cdd']);
    },
  },
  silver: {
    small: (c, o) => {
      place(c, o, 10, 17, ['...ab', '..abb', '.abc.', 'abc..', 'bc...']); place(c, o, 13, 22, glint);
      place(c, o, 17, 18, ['..a', '.ab', 'abc', 'bc.']); place(c, o, 19, 22, ['ab', 'cd']);
    },
    large: (c, o) => {
      place(c, o, 9, 12, ['....aab', '...abb.', '.aabc..', 'abc.c..', 'bc.....']); // wire on the cap
      place(c, o, 17, 12, glint); place(c, o, 19, 14, n3);
      place(c, o, 6, 18, ['....ab', '...abb', '..abc.', '.abc..', 'abbab.', 'bc..bc']); // wire on the lit side
      place(c, o, 8, 24, ['ab', 'cd']);
      place(c, o, 16, 18, ['...ab', '..abb', '.abc.', 'abbb.', 'bc.bc']); place(c, o, 22, 16, ['ab', 'cd']);
      place(c, o, 23, 24, glint);
    },
  },
  quartz: {
    small: (c, o) => {
      place(c, o, 9, 22, ['abbc....', '.bbcbbc.', '.....ccd']); // milky band
      prism(c, o, 9, 14, 20, 3, -0.3); prism(c, o, 16, 15, 19, 3, 0.2); prism(c, o, 12, 11, 19, 4);
    },
    large: (c, o) => {
      place(c, o, 5, 20, ['abb.......', '.bbcc.....', '...abbc...', '.....cbbc.', '.......ccd']); // milky band
      place(c, o, 17, 21, ['abb', 'bcd']); place(c, o, 23, 24, ['ab']);
      prism(c, o, 8, 10, 16, 3, -0.3); prism(c, o, 16, 10, 15, 3, 0.25); prism(c, o, 11, 6, 15, 4);
      prism(c, o, 22, 13, 17, 3, 0.25);
    },
  },
  crystal: {
    small: (c, o) => {
      prism(c, o, 9, 12, 20, 3, -0.3); prism(c, o, 18, 11, 20, 3, 0.3); prism(c, o, 13, 7, 20, 4);
      place(c, o, 10, 22, n2); place(c, o, 18, 22, n2);
    },
    large: (c, o) => {
      prism(c, o, 7, 10, 18, 3, -0.4); prism(c, o, 21, 8, 17, 3, 0.4);
      prism(c, o, 17, 5, 16, 4, 0.2); prism(c, o, 9, 6, 17, 4, -0.2); prism(c, o, 13, 2, 16, 4);
      place(c, o, 7, 21, n3); place(c, o, 18, 21, n3); place(c, o, 12, 24, n2);
    },
  },
};

// ---- biome passes ----

function rockFlecks(c, b, seed) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const k = c.px[y][x];
    if (b.strata && y % 3 === 0 && (k === 'S' || k === 'L' || k === 'M') && hash(x, y, seed) < 0.75) c.px[y][x] = DARKER[k];
    if (b.lichen && (k === 'W' || k === 'S' || k === 'L')) {
      const h = hash(x, y, seed + 7);
      if (h < b.lichen.amount) c.px[y][x] = '6'; else if (h < b.lichen.amount * 1.5) c.px[y][x] = '7';
    }
  }
}

// moss or snow on the rock's upward faces, melted back around any ore
function applyCap(c, b, seed) {
  if (!b.cap) return;
  const near = new Set();
  for (const [x, y] of oreCells(c)) for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) near.add(`${x + i},${y + j}`);
  const src = c.px.map(r => r.slice());
  const capped = (x, y) => src[y] && (src[y][x] === 'W' || src[y][x] === 'S') && !near.has(`${x},${y}`);
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    if (!capped(x, y)) continue;
    c.px[y][x] = src[y][x] === 'W' ? 'y' : 'z';
  }
  // drips: one or two pixels over the body below the cap's edge
  for (let x = 0; x < c.w; x++) for (let y = 1; y < c.h; y++) {
    if (!capped(x, y - 1) || capped(x, y) || !['L', 'M'].includes(src[y][x]) || near.has(`${x},${y}`)) continue;
    if (hash(x, y, seed + 1) < b.cap.drip) {
      c.px[y][x] = 's';
      if (['L', 'M'].includes(src[y + 1][x]) && !near.has(`${x},${y + 1}`) && hash(x, y, seed + 2) < b.cap.drip * 0.55) c.px[y + 1][x] = 's';
    }
  }
}

const FEET = 28; // row on the centre of the tile's top diamond
const onTile = (x, y) => Math.abs(y + 0.5 - FEET) <= (16 - Math.abs(x + 0.5 - 16)) / 2;

// The skirt: replaces the rock's ground outline with the biome's terrain, so the rock rises from the tile with no seam.
function applySkirt(c, b, seed) {
  let gy = 0; c.px.forEach((r, y) => { if (r.includes('O')) gy = y; });
  const row = c.px[gy - 1];
  const xL = row.findIndex(k => k !== '.'), xR = row.length - 1 - [...row].reverse().findIndex(k => k !== '.');
  const cx = (xL + xR) / 2, hw = (xR - xL) / 2, ext = 4;
  const tops = {};
  const smooth = t => t * t * (3 - 2 * t);
  for (let x = Math.max(0, xL - ext); x <= Math.min(31, xR + ext); x++) {
    const edge = Math.min(1, Math.min(x - (xL - ext), xR + ext - x) / (ext + 1));
    const windy = 1 + (b.wind || 0) * (cx - x) / hw; // sand and snow pile up on the left, the windward side
    let h = b.lift * Math.min(1, hw / 11) * smooth(edge) * windy; // small rocks stay more exposed, or the ore would drown
    // drifts roll in slow waves, the rest is rough
    h += b.style === 'drift' ? Math.sin(x * 0.75 + seed) * 0.7 * edge : (hash(x, 3, seed) - 0.5) * 1.6 * edge;
    const top = gy - Math.round(h);
    tops[x] = top;
    const bottom = Math.min(31, gy + 1 + Math.round(b.spread * smooth(edge)));
    for (let y = top; y <= bottom; y++) {
      const here = c.get(x, y);
      if (here === '.' && !onTile(x, y)) continue;
      // edges break up into single pixels, so no line shows if the tile has a variant under it
      if (here === '.' && (edge < 0.45 || y === bottom) && hash(x, y, seed + 3) > 0.55) continue;
      let k = 't';
      if (y === top && b.style === 'drift') k = x <= cx + 2 ? 'w' : 't'; // lit crest
      if (y === top + 1 && b.style === 'drift' && x > cx + 2) k = 'u';
      if (y <= top + 1 && b.style !== 'drift' && hash(x, y, seed + 4) < 0.2) k = 'u'; // only the mound on the rock has texture
      c.px[y][x] = k;
    }
  }
  // rock meets ground: darken the pixel above the skirt, dust settles on the rock's foot
  for (const [xs, top] of Object.entries(tops)) {
    const x = +xs;
    if (DARKER[c.get(x, top - 1)]) c.px[top - 1][x] = DARKER[c.px[top - 1][x]];
    if (b.dust) for (let j = 1; j <= b.dust.rows; j++) {
      if (isRock(c.get(x, top - j)) && c.get(x, top - j) !== 'O' && hash(x, top - j, seed + 5) < 0.55 / j) c.px[top - j][x] = b.dust.key;
    }
    if (b.wet && isRock(c.get(x, top - 1)) && c.get(x, top - 1) !== 'O') c.px[top - 1][x] = 'D'; // tide mark
  }
  // cast shadow, hugging the rock's foot on the side away from the light (top-left), thicker toward the right
  for (let x = Math.ceil(cx); x <= xR + 2; x++) {
    if (tops[x] === undefined) continue;
    const t = (x - cx) / (hw + 2), depth = 1 + Math.round(2 * t);
    for (let j = 0; j < depth; j++) {
      const y = tops[x] + j;
      if (y > 31 || isOre(c.get(x, y)) || (c.get(x, y) === '.' && !onTile(x, y))) continue;
      c.px[y][x] = j === 0 && t > 0.3 ? 'v' : 'u';
    }
  }
  if (b.style === 'grass') drawBlades(c, b, tops, xL, xR, gy, seed);
  if (b.style === 'scree') drawScree(c, tops, xL, xR, gy, seed);
  for (const d of b.details || []) drawDetail(c, d, gy, xL, xR, seed);
}

// grass over the rock's foot, with the dark contour of the reference's blades; tufts in front stay flat on the tile
function drawBlades(c, b, tops, xL, xR, gy, seed) {
  // a serrated band, not loose lines: columns touch, and only every 2-4 columns one rises into a blade
  const heights = {};
  let next = xL - 2;
  for (let x = xL - 3; x <= xR + 3; x++) {
    if (tops[x] === undefined) continue;
    let h = hash(x, 18, seed) < 0.5 ? 1 : 0;
    if (x >= next) {
      h = b.blades[0] + Math.floor(hash(x, 11, seed) * (b.blades[1] - b.blades[0] + 1));
      next = x + 2 + Math.floor(hash(x, 12, seed) * 3);
    }
    heights[x] = h;
  }
  const cells = new Map();
  for (const [xs, h] of Object.entries(heights)) {
    const x = +xs;
    for (let j = 0; j <= h; j++) {
      const y = tops[x] - j;
      if (y >= 0 && !isOre(c.get(x, y))) cells.set(`${x},${y}`, j === h && h > 0 ? 'w' : j >= h - 1 ? 't' : 'u');
    }
  }
  // the reference's dark contour on the rock; over the ground it softens to dark grass
  for (const key of cells.keys()) {
    const [x, y] = key.split(',').map(Number);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1]]) {
      if (cells.has(`${nx},${ny}`) || isOre(c.get(nx, ny))) continue;
      const k = c.get(nx, ny);
      if (isRock(k) || k === 's' || k === 'z' || k === 'y') c.px[ny][nx] = ny < y ? 'x' : 'v'; // near-black only over the tips, or the blades read as a comb
      else if (k === '.' && onTile(nx, ny)) c.px[ny][nx] = 'v';
    }
  }
  for (const [key, k] of cells) { const [x, y] = key.split(',').map(Number); c.px[y][x] = k; }
  // tufts in front: the game's own "^" ground mark
  for (let i = 0; i < 3; i++) {
    const x = Math.round(xL + (xR - xL) * (0.1 + 0.8 * hash(i, 15, seed))), y = gy + 2 + Math.floor(hash(i, 16, seed) * 2);
    if (y > 31 || !onTile(x, y) || !onTile(x + 2, y)) continue;
    c.px[y][x] = 'v'; c.px[y - 1][x + 1] = 'w'; c.px[y][x + 2] = 'v';
  }
}

// mountain: loose stones of the same rock heaped around the foot
function drawScree(c, tops, xL, xR, gy, seed) {
  const chips = [['SL', 'LM'], ['S', 'M'], ['LL', 'MD'], ['L']];
  for (let i = 0; i < 7; i++) {
    const x = Math.round(xL - 1 + (xR - xL + 2) * hash(i, 21, seed));
    const y = gy - 1 + Math.floor(hash(i, 22, seed) * 4);
    const chip = chips[Math.floor(hash(i, 23, seed) * chips.length)];
    chip.forEach((r, j) => [...r].forEach((k, n) => {
      const px = x + n, py = y + j, here = c.get(px, py);
      if (py > 31 || isOre(here) || (here === '.' && !onTile(px, py))) return;
      c.px[py][px] = k;
    }));
  }
}

// little things of the biome on the ground in front of the rock, never in the air
function drawDetail(c, d, gy, xL, xR, seed) {
  for (let i = 0; i < d.n; i++) {
    const w = d.stamp[0].length;
    const x = d.front ? Math.round(xR - w - 1 - 4 * hash(i, 31, seed)) : Math.round(xL - 1 + (xR - xL + 2 - w) * hash(i, 31, seed));
    const y = gy + 1 + Math.floor(hash(i, 32, seed) * (d.front ? 1 : 3));
    d.stamp.forEach((r, j) => [...r].forEach((k, n) => {
      if (k === '.') return;
      const px = x + n, py = y + j;
      if (py > 31 || (c.get(px, py) === '.' && !onTile(px, py))) return;
      c.px[py][px] = k;
    }));
  }
}

function make(rows, oreName, size, biome, oreIndex) {
  const c = new Canvas(32, 32);
  c.stamp(0, 0, rows);
  c.prisms = [];
  const seed = oreIndex * 17 + (size === 'large' ? 5 : 1);
  if (biome) rockFlecks(c, biome, seed);
  LAYOUT[oreName][size](c, ORES[oreName]);
  embed(c, oreCells(c));
  if (biome) applyCap(c, biome, seed);
  const prismCells = c.prisms.flatMap(p => drawPrism(c, ...p));
  embed(c, prismCells);
  if (biome) applySkirt(c, biome, seed);
  return c;
}

// biome: a key of BIOMES, or null for the neutral rocks without ground
function build(dir, biomeName) {
  const biome = biomeName ? BIOMES[biomeName] : null;
  const pal = { ...(biome ? biome.rock : ROCK_BASE) };
  for (const o of Object.values(ORES)) {
    [...o.keys].forEach((k, i) => { pal[k] = o.ramp[i]; });
    for (const [k, hex] of Object.values(o.accents || {})) pal[k] = hex;
  }
  if (biome) {
    Object.assign(pal, biome.terrain);
    if (biome.cap) Object.assign(pal, { y: biome.cap.y, z: biome.cap.z, s: biome.cap.s });
    if (biome.lichen) Object.assign(pal, { 6: biome.lichen[6], 7: biome.lichen[7] });
    if (biome.dust && biome.dust.key === '1') pal[1] = biome.terrain.u;
    for (const d of biome.details || []) Object.assign(pal, d.colors);
  }
  writePalette(dir, pal);
  Object.keys(LAYOUT).forEach((name, i) => {
    const frames = [['small', SMALL], ['large', LARGE]].map(([size, rows]) => ({ ms: 1000, canvas: make(rows, name, size, biome, i) }));
    writeAnim(dir, name, frames);
  });
}

module.exports = { build, BIOMES };
