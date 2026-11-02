// Underground blocks: the game's 32x32 terrain cube with no surface layer (no grass/snow/moss), only the biome's
// subsoil material on all three faces. Used by sprites/underground_<biome>/generate.js.
// Palette keys every biome must define:
//   T top face, R top rim (upper edges, a bit darker than T, like the game's blocks), L left face, M right face,
//   G left outline, H right outline (set G=L / H=M for biomes whose blocks have no outline).
// Speckle keys are free (lowercase), given per face in `spots`.
const { Canvas, writeAnim, writePalette, hash } = require('./pixgen');

// Silhouette of every game block (meadow_basic_0): A/B = top face, the rest = sides.
const SHAPE = [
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

// Which part of the block a pixel belongs to: '.', 'rim', 'top', 'L', 'R', 'olL', 'olR' (outline / seam)
function part(x, y) {
  const s = SHAPE[y][x];
  if (s === '.') return '.';
  if (s === 'A') return 'rim';
  if (s === 'B') return 'top';
  const left = x < 16;
  const edge = x === 0 || x === 31 || (y >= 25 && (s === 'G' || s === 'H')) || ((x === 15 || x === 16) && y >= 16);
  return (edge ? 'ol' : '') + (left ? 'L' : 'R');
}

// inset of a top-face pixel from the diamond's border, in px (same measure as forest_ground)
const insetTop = (x, y) => (1 - Math.abs(x + 0.5 - 16) / 16 - Math.abs(y + 0.5 - 8) / 8) * 8;
// inset of a side pixel from its face's border (top edge, outer column, seam, bottom edge)
function insetSide(x, y) {
  const fx = x < 16 ? x : 31 - x;                  // 0 at the outer column, 15 at the seam
  const top = y - (8 + fx / 2), bottom = 24 + fx / 2 - y;
  return Math.min(fx, 15 - fx, top, bottom);
}

function base() {
  const c = new Canvas(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const p = part(x, y);
    if (p !== '.') c.set(x, y, { rim: 'R', top: 'T', L: 'L', R: 'M', olL: 'G', olR: 'H' }[p]);
  }
  return c;
}

// spots: { top: [...], L: [...], R: [...] }, each entry { n, stamp: ['ab', '.c'], margin } placed n times at
// hash-picked positions on that face, keeping `margin` px from its border and not overlapping earlier spots.
function scatter(c, spots, seed) {
  const taken = new Set();
  for (const face of ['top', 'L', 'R']) for (const [si, s] of (spots[face] || []).entries()) {
    let placed = 0;
    for (let tries = 0; placed < s.n && tries < 400; tries++) {
      const x = Math.floor(hash(tries, si, seed * 31 + face.length) * 32), y = Math.floor(hash(si, tries, seed * 17 + face.length) * 32);
      const cells = [];
      s.stamp.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') cells.push([x + i, y + j, k]); }));
      const ok = cells.every(([px, py]) => px < 32 && py < 32
        && part(px, py) === (face === 'top' ? 'top' : face)
        && (face === 'top' ? insetTop(px, py) : insetSide(px, py)) >= (s.margin ?? 1.5)
        && ![-1, 0, 1].some(dx => [-1, 0, 1].some(dy => taken.has(`${px + dx},${py + dy}`))));
      if (!ok) continue;
      cells.forEach(([px, py, k]) => { c.set(px, py, k); taken.add(`${px},${py}`); });
      placed++;
    }
  }
}

// build(dir, palette, { spots, extra(c, variant) }) -> writes src/palette.txt and src/ground.txt with 2 variants
function build(dir, palette, { spots, extra }) {
  writePalette(dir, palette);
  const frames = [0, 1].map(v => {
    const c = base();
    if (extra) extra(c, v, part);
    scatter(c, spots, v + 1);
    return { ms: 1000, canvas: c };
  });
  writeAnim(dir, 'ground', frames);
}

module.exports = { build, part, SHAPE };
