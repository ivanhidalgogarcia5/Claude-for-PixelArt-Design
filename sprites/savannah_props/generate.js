// Savannah props, 32x32 cells, base on rows 29-30 and centred (the game pivots on the feet), sized like desert_props.
// One tag per family:
// grass: tall plumed straw, wide arching clump, short tuft, olive tuft with golden tips.
// bushes: flat-topped thorn sapling, olive dome, dry orange bush, bush with red berries.
// rocks: pebbles, rounded boulder, balanced kopje stack, flat slab (the mauve granite of the biome's game rocks).
// termites: cathedral mound with spires, low dome with vents, broken twin spires (red laterite, like the cliff faces).
// bones: buffalo skull, ribcage, long bone with vertebrae. wood: fallen bleached log, broken snag.
// Run: node sprites/savannah_props/generate.js
const { Canvas, writeAnim, writePalette, bezier, lit, shadow, hash } = require('../../tools/pixgen');
const DIR = __dirname;
const N = 32;

writePalette(DIR, {
  // granite: ridge glint / top plane / lit face / front face / shade face / deep shade, cracks / outline
  R: 'dccfd0', r: 'bcaab0', e: '98838f', E: '776473', d: '584859', D: '3e3146', W: '2a2032',
  // contact shadow, translucent so it darkens whatever ground it sits on
  S: '3a1c0c70',
  // straw: glint / light / mid / dark / outline
  H: 'fbf0bc', Y: 'eed88a', y: 'd0b258', v: 'a48636', V: '5a4418',
  // olive leaves: highlight / light / mid / dark / outline
  G: 'b4c458', g: '86a646', n: '5e8638', M: '3f6432', N: '1c3422',
  // dry orange leaves: light / mid / dark / outline
  o: 'f0bc52', O: 'd08a34', u: 'a4602a', U: '4a2614',
  // berries: light / dark
  B: 'e8583c', b: 'a42c28',
  // aloe leaves: light / mid / dark / outline, flowers: light / dark
  h: 'b0ccaa', s: '76a08e', w: '4e7468', z: '1e3836', p: 'f68848', P: 'c8402c',
  // twigs and dark bark: light / mid / outline
  t: '8e6840', T: '5e3e28', K: '2c1a12',
  // termite laterite: highlight / light / mid / dark / outline, vent
  A: 'e4a874', a: 'c88054', c: 'a4583c', C: '7c3c2c', X: '3c1a14', k: '26100e',
  // bone: light / mid / shade / deep / outline
  I: 'f8f2dc', i: 'dcd2b4', j: 'ac9e80', J: '726248', Z: '3a2e22',
  // horn: light / dark
  q: '6a5444', Q: '3a2a24',
  // bleached wood: light / mid / dark / outline, cut face light / rings
  L: 'c8b296', l: '98826c', m: '6c5a4e', x: '362a26', f: 'ecd09a', F: 'b8905c',
});

function over(c, l) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) c.set(x, y, l.get(x, y)); }

// ---- grass ----

// blades = [tipX, tipY, ctrlX, ctrlY, keys top->root]; keys change along the blade from root to tip, a shadow blade under it thickens the base
function tuft(blades, heads = []) {
  const c = new Canvas(N, N);
  for (const [x1, y1, cx, cy, ks] of blades) {
    const x0 = 16 + Math.sign(x1 - 16) * Math.min(4, Math.round(Math.abs(x1 - 16) / 3));
    const pts = bezier(c, x0, 29, cx, cy, x1, y1);
    pts.forEach(([x, y], i) => {
      const t = i / (pts.length - 1), k = ks[Math.min(ks.length - 1, Math.floor(t * ks.length))];
      c.set(x, y, k);
      if (t < 0.45) c.set(x + (x1 < 16 ? 1 : 1), y, 'v');
    });
  }
  for (const [x, y] of heads) c.stamp(x - 1, y - 5, ['.H.', 'HYy', 'HYy', 'YYv', '.Yv', '.y.']);
  c.outline('V');
  return c;
}
const GOLD = ['y', 'y', 'Y', 'Y'], DARK = ['v', 'y', 'y'], OLIVE = ['n', 'g', 'y', 'Y'];

const grass = [
  // tall plumed straw, bending a little with the wind
  tuft([
    [8, 13, 12, 20, DARK], [24, 14, 20, 20, DARK], [5, 20, 11, 22, DARK], [27, 21, 21, 23, DARK],
    [11, 8, 14, 18, GOLD], [21, 7, 17, 17, GOLD], [16, 5, 15, 16, GOLD], [8, 19, 12, 22, GOLD], [25, 18, 20, 22, GOLD],
  ], [[11, 8], [21, 7], [16, 5]]),
  // wide arching clump, tips drooping outwards
  tuft([
    [3, 25, 8, 13, DARK], [29, 25, 24, 13, DARK], [6, 19, 11, 12, DARK], [26, 19, 21, 12, DARK],
    [4, 22, 10, 13, GOLD], [28, 22, 22, 13, GOLD], [9, 17, 13, 12, GOLD], [23, 17, 19, 12, GOLD], [14, 15, 15, 14, GOLD], [18, 15, 17, 14, GOLD],
  ]),
  // short tuft
  tuft([
    [9, 25, 12, 24, DARK], [23, 25, 20, 24, DARK], [12, 20, 14, 24, GOLD], [20, 20, 18, 24, GOLD], [16, 18, 16, 24, GOLD], [8, 27, 12, 27, GOLD], [24, 27, 20, 27, GOLD],
  ]),
  // new growth: olive at the root, gold at the tips
  tuft([
    [6, 20, 11, 22, ['n', 'g', 'y']], [26, 19, 21, 22, ['n', 'g', 'y']],
    [10, 13, 13, 21, OLIVE], [22, 12, 19, 21, OLIVE], [16, 10, 16, 20, OLIVE], [7, 24, 11, 25, OLIVE], [25, 24, 21, 25, OLIVE],
  ]),
];

// ---- bushes ----

// stems: bezier [x0, y0, cx, cy, x1, y1, width]; 2px stems are lit on the left and shaded on the right, all outlined together
function stems(list, outline = 'K') {
  const w = new Canvas(N, N);
  for (const [x0, y0, cx, cy, x1, y1, wd = 1] of list)
    for (const [x, y] of bezier(w, x0, y0, cx, cy, x1, y1)) { w.set(x, y, wd > 1 ? 't' : 'T'); if (wd > 1) w.set(x + 1, y, 'T'); }
  w.outline(outline);
  return w;
}

// foliage built from leaf clumps [cx, cy, r], back (upper) ones first. Each clump is lit from the top-left with a few
// leaf glints, and leaves a dark crease on whatever clump it overlaps, so the bush reads as a cluster, not a ball.
// Single leaf tips stick out of the top and sides before the outline goes on. ramp = [hi, light, mid, dark].
function foliage(list, ramp, outline, seed = 1, holes = 0) {
  const l = new Canvas(N, N);
  for (const [cx, cy, r] of list) {
    const ry = r * 0.85, inC = (x, y, g) => ((x + 0.5 - cx) / (r + g)) ** 2 + ((y + 0.5 - cy) / (ry + g)) ** 2 <= 1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
      if (!inC(x, y, 0) && inC(x, y, 1) && l.get(x, y) !== '.') l.px[y][x] = ramp[3];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inC(x, y, 0)) {
      const dx = (x + 0.5 - cx) / r, dy = (y + 0.5 - cy) / ry, s = dx * 0.55 + dy * 0.85, h = hash(x, y, seed);
      let k = s < -0.45 ? ramp[1] : s < 0.4 ? ramp[2] : ramp[3];
      if (s < -0.6 && s > -0.95 && h < 0.55) k = ramp[0]; // highlight arc on the lit shoulder of each clump
      else if (s > -0.1 && s < 0.3 && h < 0.07) k = ramp[1]; // a stray lit leaf
      l.px[y][x] = k;
    }
  }
  // gaps where the twigs show through (dry bush)
  if (holes) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    if (l.get(x, y) === ramp[3] && hash(x, y, seed + 3) < holes) l.px[y][x] = '.';
  // leaf tips on the outer edge
  const src = l.px.map(r => r.slice());
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (src[y][x] !== '.') {
    const h = hash(x, y, seed + 7);
    if (src[y - 1][x] === '.' && h < 0.28) l.px[y - 1][x] = src[y][x] === ramp[3] ? ramp[2] : ramp[1];
    else if (src[y][x - 1] === '.' && h > 0.85) l.px[y][x - 1] = ramp[1];
    else if (src[y][x + 1] === '.' && h > 0.85) l.px[y][x + 1] = ramp[3];
  }
  l.outline(outline);
  return l;
}
const LEAF = ['G', 'g', 'n', 'M'], ORANGE = ['o', 'O', 'u', 'U'];
const layer = (...ls) => { const c = new Canvas(N, N); ls.forEach(l => over(c, l)); return c; };

// flat-topped thorn sapling: a small acacia, three clean stems fanning out under a flat pad of clumps, thorns on the stems
const thorn = layer(
  stems([[16, 30, 16, 25, 16, 17, 2], [16, 28, 12, 24, 8, 17, 2], [16, 28, 21, 24, 24, 17, 2], [13, 24, 10, 22, 7, 21], [20, 23, 23, 22, 26, 21]]),
  foliage([[9, 14, 4], [16, 12, 4.5], [23, 14, 4], [5, 16, 3], [27, 16, 3], [12, 16, 4], [20, 16, 4]], LEAF, 'N', 7),
);
for (const [x, y] of [[13, 21], [20, 20], [17, 24], [9, 22], [24, 22]]) thorn.set(x, y, 'L');

// round olive bush on short stems
const olive = layer(
  stems([[15, 30, 14, 28, 12, 26], [17, 30, 18, 28, 20, 26]]),
  foliage([[16, 14, 4.5], [11, 17, 4.5], [21, 17, 4.5], [7, 22, 4], [16, 20, 5], [25, 22, 4], [11, 25, 4.5], [21, 25, 4.5], [16, 26, 4]], LEAF, 'N', 2),
);

// dry bush: few orange clumps left on a tangle of dead twigs, the twigs showing through and above it
const dry = layer(
  stems([[16, 30, 15, 22, 12, 11, 2], [16, 30, 20, 21, 23, 12, 2], [15, 28, 9, 25, 5, 18], [17, 28, 24, 25, 28, 19], [14, 17, 17, 13, 18, 9]]),
  foliage([[11, 19, 3.5], [20, 18, 3.5], [8, 24, 3.5], [16, 23, 4.5], [24, 24, 3.5], [12, 27, 3.5], [21, 27, 3.5]], ORANGE, 'U', 3, 0.12),
);

// berry bush: like the olive one, red berries in twos and threes tucked into the creases, each with a glint
const berry = layer(
  stems([[15, 30, 14, 28, 12, 26], [17, 30, 18, 28, 20, 26]]),
  foliage([[15, 14, 4.5], [10, 18, 4.5], [21, 17, 5], [6, 23, 3.5], [15, 21, 5], [25, 23, 3.5], [10, 25, 4.5], [20, 25, 5]], LEAF, 'N', 4),
);
for (const [x, y, n] of [[12, 15, 3], [19, 13, 2], [23, 20, 3], [7, 21, 2], [14, 23, 3], [25, 25, 2], [9, 27, 2], [19, 27, 3]]) {
  berry.stamp(x, y, n === 3 ? ['Bb.', 'bBb', '.bb'] : ['Bb', 'bb']);
  berry.set(x, y, 'I');
}

// aloe: rosette of thick blue-green leaves with pale spots and red tips, two candelabra flower spikes standing over it
const aloe = new Canvas(N, N);
over(aloe, (() => { // spikes behind the rosette
  const s = new Canvas(N, N);
  // each spike: a cone of drooping tube flowers, red buds at the top opening to orange and yellow lower down
  for (const [x0, cx, x1, y1] of [[15, 14, 12, 3], [18, 20, 22, 6]]) {
    bezier(s, x0, 22, cx, 14, x1, y1 + 7, 't');
    const cone = ['.P.', 'PPP', 'PpP', 'ppp', 'pop', 'ooo', 'o.o'];
    cone.forEach((r, j) => [...r].forEach((k, i) => s.set(x1 - 1 + i, y1 + j, k)));
    s.set(x1 - 2, y1 + 4, 'p'); s.set(x1 + 2, y1 + 3, 'P'); s.set(x1 - 2, y1 + 6, 'o'); s.set(x1 + 2, y1 + 5, 'o');
  }
  s.outline('K');
  return s;
})());
for (const [tx, ty, front] of [[16, 12, 0], [21, 14, 0], [11, 14, 0], [25, 18, 0], [7, 19, 0], [27, 24, 1], [5, 24, 1], [19, 19, 1], [13, 19, 1], [16, 22, 1]]) {
  const leaf = new Canvas(N, N);
  const bx = 16 + Math.sign(tx - 16), by = 29;
  const pts = bezier(leaf, bx, by, (bx + tx) / 2 + (tx < 16 ? 2 : -2), (by + ty) / 2 + 1, tx, ty);
  pts.forEach(([x, y], i) => {
    const t = i / (pts.length - 1), w = t < 0.45 ? 2 : t < 0.8 ? 1 : 0;
    for (let o = 0; o <= w; o++) leaf.set(x + o, y, o === 0 ? (front ? 's' : 'h') : o === w ? 'w' : 's');
    if (t > 0.3 && t < 0.8 && i % 3 === 0 && w > 0) leaf.set(x + 1, y, 'h'); // pale spots
  });
  leaf.set(tx, ty, 'P');
  leaf.outline('z');
  over(aloe, leaf);
}

// ---- rocks ----

const inPoly = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
// same construction as desert_props: pieces back to front, each = faces painted in order (first is the silhouette);
// lit ridge above the side faces, darker ground row, cracks, then the contact shadow
function facetRock(pieces, { cracks = [], seed = 1, sh = [16, 13] } = {}) {
  const c = new Canvas(N, N);
  for (const { faces } of pieces) {
    const p = new Canvas(N, N);
    for (const [k, pts] of faces) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inPoly(pts, x + 0.5, y + 0.5)) p.set(x, y, k);
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N; x++)
      if (p.get(x, y) === 'r' && 'eEd'.includes(p.get(x, y + 1)) && hash(x, y, seed) < 0.8) p.set(x, y, 'R');
    for (let x = 0; x < N; x++) for (let y = N - 1; y >= 0; y--) if (p.get(x, y) !== '.') {
      p.set(x, y, { r: 'e', e: 'E', E: 'd', d: 'D', R: 'r' }[p.get(x, y)]);
      break;
    }
    p.outline('W');
    over(c, p);
  }
  for (const pts of cracks) for (const [x, y] of pts) if ('rRedE'.includes(c.get(x, y))) c.set(x, y, 'D');
  shadow(c, sh[0], 30, sh[1], 1.6, 'S');
  return c;
}

const rocks = [
  // pebbles
  facetRock([
    { faces: [['E', [[8, 26], [12, 24.5], [15, 26], [15, 29], [13, 30.5], [8, 30.5], [7, 28]]], ['r', [[8, 26], [12, 24.5], [15, 26], [13, 27], [8, 27.5]]], ['d', [[13, 27], [15, 26], [15, 29], [13, 30.5]]]] },
    { faces: [['E', [[18, 27], [21, 26], [24, 27.5], [24, 30], [22, 30.5], [18, 30.5]]], ['r', [[18, 27], [21, 26], [24, 27.5], [21, 28.5], [18, 28.5]]], ['d', [[22, 28.5], [24, 27.5], [24, 30], [22, 30.5]]]] },
  ], { seed: 1, sh: [16, 10] }),
  // rounded boulder with a chip at its foot
  facetRock([
    { faces: [
      ['E', [[9, 16], [16, 15], [21, 18], [23, 23], [22, 29], [14, 30.5], [7, 29.5], [5, 24], [6, 19]]],
      ['r', [[9, 16], [16, 15], [21, 18], [19, 21], [12, 22], [6, 19.5]]],
      ['e', [[6, 19.5], [12, 22], [12.5, 30.5], [7, 29.5], [5, 24]]],
      ['d', [[19, 21], [21, 18], [23, 23], [22, 29], [18, 30.5]]],
    ] },
    { faces: [
      ['E', [[20, 25], [24, 23.5], [27.5, 25.5], [27.5, 29], [25, 30.5], [20, 30.5], [19, 28]]],
      ['r', [[20, 25], [24, 23.5], [27.5, 25.5], [25, 27], [20.5, 27]]],
      ['d', [[25, 27], [27.5, 25.5], [27.5, 29], [25, 30.5]]],
    ] },
  ], { cracks: [[[15, 22], [15, 23], [16, 24], [16, 25], [15, 26], [15, 27]], [[10, 17], [11, 18], [12, 18]]], seed: 2 }),
  // kopje: a round granite boulder balanced on two others, the landmark rock of the savannah
  facetRock([
    { faces: [
      ['E', [[4, 22], [9, 19], [15, 20], [17, 24], [17, 29], [13, 30.5], [5, 30.5], [3, 27]]],
      ['r', [[4, 22], [9, 19], [15, 20], [13, 23], [6, 24]]],
      ['e', [[3.5, 24], [6, 24], [8, 30.5], [5, 30.5], [3, 27]]],
      ['d', [[13, 23], [15, 20], [17, 24], [17, 29], [14, 30.5]]],
    ] },
    { faces: [
      ['E', [[16, 21], [22, 19], [27, 21], [29, 25], [28.5, 29], [25, 30.5], [17, 30.5], [15, 27]]],
      ['r', [[16, 21], [22, 19], [27, 21], [25, 24], [18, 24]]],
      ['e', [[15.5, 24], [18, 24], [20, 30.5], [17, 30.5], [15, 27]]],
      ['d', [[25, 24], [27, 21], [29, 25], [28.5, 29], [25, 30.5]]],
    ] },
    { faces: [
      ['E', [[12, 9], [18, 8], [23, 10.5], [24, 15], [21, 20], [14, 21], [9, 19], [8, 14]]],
      ['r', [[12, 9], [18, 8], [23, 10.5], [20, 13.5], [12, 14.5], [8.5, 12.5]]],
      ['e', [[8.5, 12.5], [12, 14.5], [13, 21], [9, 19], [8, 14]]],
      ['d', [[20, 13.5], [23, 10.5], [24, 15], [21, 20], [18, 20.5]]],
    ] },
  ], { cracks: [[[16, 15], [16, 16], [17, 17], [17, 18]], [[23, 25], [23, 26], [22, 27]], [[10, 24], [11, 25], [11, 26]]], seed: 6, sh: [16, 15] }),
  // flat slab with a smaller slab on its back half
  facetRock([
    { faces: [
      ['E', [[4, 25], [9, 23], [24, 22.5], [28, 25], [28, 29], [24, 30.5], [7, 30.5], [4, 28.5]]],
      ['r', [[4, 25], [9, 23], [24, 22.5], [28, 25], [25, 26.5], [6, 26.5]]],
      ['d', [[25, 26.5], [28, 25], [28, 29], [24, 30.5]]],
    ] },
    { faces: [
      ['E', [[7, 21], [12, 19], [19, 19], [21, 21], [20, 24.5], [8, 25], [6, 23]]],
      ['r', [[7, 21], [12, 19], [19, 19], [21, 21], [19, 22], [8, 22.5]]],
      ['d', [[19, 22], [21, 21], [20, 24.5], [18, 25]]],
    ] },
  ], { cracks: [[[17, 27], [17, 28], [18, 29]], [[12, 23], [12, 24]]], seed: 5 }),
];

// ---- termite mounds ----

// A mound is a few fused chimneys, back ones first, each outlined on its own like the rock pieces. A chimney tapers
// from a flared foot (no separate base blob) to a rounded tip; its width wobbles in 2-row lumps so the edge looks
// built up from mud pellets. Shading follows the chimney (lit left), the top rows are sun-dried a step lighter, and
// vertical buttress ridges (lit edge + dark groove) run down it, broken here and there. GROUND = row the feet sit on.
const GROUND = 29, LIGHTER = { C: 'c', c: 'a', a: 'A', A: 'A' }, DARKER = { A: 'a', a: 'c', c: 'C', C: 'C' };
function chimney({ cx, top, hw, lean = 0, flare = 3, seed = 1, cut = 0 }) {
  const p = new Canvas(N, N), mids = {};
  for (let y = top; y <= GROUND; y++) {
    const t = (y - top) / (GROUND - top), f = Math.max(0, (y - (GROUND - 5)) / 5);
    const w = 1.1 + (hw - 1.1) * Math.pow(t, 0.7) + flare * f * f + (hash(y >> 1, 7, seed) - 0.5) * 1.3;
    const mid = cx + lean * Math.pow(1 - t, 1.5);
    mids[y] = mid;
    for (let x = Math.round(mid - w); x < Math.round(mid + w); x++) {
      const nd = (x + 0.5 - mid) / w;
      let k = nd < -0.55 ? 'A' : nd < -0.05 ? 'a' : nd < 0.5 ? 'c' : 'C';
      if (y - top < 3 && !cut) k = LIGHTER[k];
      if (y === GROUND) k = DARKER[k];
      p.set(x, y, k);
    }
  }
  // buttress ridges, following the lean
  for (let y = top + 2; y < GROUND; y++) for (let x = 0; x < N; x++) {
    const rx = x - Math.round(mids[y]);
    if (hash(rx + 40, 3, seed) < 0.28 && hash(x, y >> 2, seed + 2) > 0.18 && p.get(x, y) !== '.' && p.get(x + 1, y) !== '.') {
      p.px[y][x] = LIGHTER[p.get(x, y)];
      p.px[y][x + 1] = DARKER[p.get(x + 1, y)];
    }
  }
  p.outline('X');
  return p;
}
// pock holes: dark mouth, lit lower-right lip (light comes from the top-left)
function pocks(c, spots) {
  for (const [x, y, big] of spots) {
    if (c.get(x, y) === '.' || c.get(x, y) === 'X') continue;
    c.set(x, y, 'k'); c.set(x + 1, y, 'k');
    if (big) { c.set(x, y + 1, 'k'); c.set(x + 1, y + 1, 'C'); c.set(x + 2, y + 1, 'a'); c.set(x + 1, y + 2, 'a'); }
    else c.set(x + 1, y + 1, 'a');
  }
}
// crumbs of dug-out laterite on the ground
function crumbs(c, spots) { for (const [x, y] of spots) c.stamp(x, y, ['XXX', 'XaX', '.X.']); }
// two small straw tufts at the foot
function footTufts(c, spots) { for (const [x, y] of spots) c.stamp(x, y, ['V..V.', 'YV.YV', 'VYVyV', '.VyV.']); }
function mound(list, { holes = [], crumb = [], tufts = [], sh = 13 } = {}) {
  const c = new Canvas(N, N);
  for (const ch of list) over(c, ch.canvas || chimney(ch));
  pocks(c, holes);
  shadow(c, 16, 30, sh, 1.6, 'S');
  crumbs(c, crumb);
  footTufts(c, tufts);
  return c;
}

const termites = [
  // cathedral mound: tall main chimney leaning back, two shorter ones fused to its sides
  mound([
    { cx: 22, top: 11, hw: 4, lean: 2, flare: 3, seed: 2 },
    { cx: 10, top: 14, hw: 4, lean: -2, flare: 3, seed: 3 },
    { cx: 16, top: 1, hw: 6, lean: -1, flare: 4, seed: 4 },
    { cx: 25, top: 21, hw: 3, lean: 1, flare: 2, seed: 5 },
  ], { holes: [[13, 15], [18, 22, 1], [9, 23], [23, 18]], crumb: [[27, 28], [3, 28]], tufts: [[0, 26]], sh: 14 }),
  // low wide dome, a few stubby vents on top, still being built up
  mound([
    { cx: 12, top: 15, hw: 3, lean: -1, flare: 1, seed: 6 },
    { cx: 20, top: 13, hw: 3, lean: 1, flare: 1, seed: 7 },
    { cx: 16, top: 18, hw: 12, flare: 2, seed: 8 },
    { cx: 25, top: 23, hw: 4, flare: 1, seed: 9 },
  ], { holes: [[11, 15], [20, 13], [8, 22, 1], [16, 21, 1], [22, 25]], crumb: [[3, 28]], tufts: [[26, 26]], sh: 14 }),
  // broken tall chimney: its top fell off, tunnels showing in the break, the chunk lying at its foot
  (() => {
    const big = chimney({ cx: 13, top: 1, hw: 5.5, lean: -1, flare: 3, seed: 11, cut: 1 });
    for (let y = 0; y < 9; y++) for (let x = 0; x < N; x++) big.px[y][x] = '.';
    const jag = [9, 10, 9, 9, 11, 10, 9, 10, 11, 10, 9];
    for (let x = 0; x < N; x++) {
      const yb = jag[x % jag.length];
      let first = true;
      for (let y = 9; y < 13; y++) if (big.get(x, y) !== '.') {
        if (y < yb) big.px[y][x] = '.';
        else if (first) { big.px[y][x] = 'X'; first = false; }
        else if (y === yb + 1 && big.get(x, y) !== 'X') big.px[y][x] = x % 3 === 0 ? 'k' : 'C';
      }
    }
    const chunk = new Canvas(N, N);
    chunk.ellipse(26, 27.5, 3.5, 2.6, lit(['A', 'a', 'c', 'C']));
    chunk.set(25, 28, 'k'); chunk.set(26, 28, 'k');
    chunk.outline('X');
    return mound([
      { cx: 20, top: 9, hw: 4, lean: 2, flare: 2, seed: 10 },
      { canvas: big },
      { canvas: chunk },
    ], { holes: [[11, 16], [15, 21, 1], [19, 14], [9, 24]], crumb: [[3, 28], [22, 29]], sh: 14 });
  })(),
  // cluster of three young chimneys, a small prop for the gaps
  mound([
    { cx: 20, top: 13, hw: 3.5, lean: 1, flare: 2, seed: 12 },
    { cx: 11, top: 16, hw: 3.5, lean: -1, flare: 2, seed: 13 },
    { cx: 16, top: 19, hw: 4, flare: 2, seed: 14 },
  ], { holes: [[19, 16], [10, 20], [15, 24]], crumb: [[24, 28], [5, 28]], tufts: [[25, 26]], sh: 11 }),
];

// ---- bones ----

const bones = [];
// buffalo skull seen from the front, horns sweeping out and up
{
  const c = new Canvas(N, N);
  const h = new Canvas(N, N);
  for (const [x0, cx, x1] of [[11, 2, 5], [20, 29, 26]]) {
    const pts = bezier(h, x0, 18, cx, 19, x1, 10);
    pts.forEach(([x, y], i) => {
      const t = i / (pts.length - 1), th = t < 0.35 ? 2 : t < 0.75 ? 1 : 0;
      for (let o = 0; o <= th; o++) h.set(x, y + o, o === 0 ? 'j' : o === th ? 'Q' : 'q');
      if (t > 0.8) h.set(x, y, 'Q');
    });
  }
  h.outline('Z');
  over(c, h);
  const s = new Canvas(N, N);
  s.stamp(10, 15, [
    '.IIIIIIIIIi.',
    'IIIIIIiiiiij',
    'IIIiiIiiiijj',
    'IZZZiIiiZZZj',
    'IZZZiIiiZZZj',
    '.IZiiIiiiZjj',
    '.IIiiIiiijj.',
    '..IIiIiiijj.',
    '..IIiIiijj..',
    '..IiiIiijj..',
    '...IZiiZj...',
    '...IZiiZj...',
    '...iiiijJ...',
    '....ijjJ....',
  ]);
  s.outline('Z');
  over(c, s);
  shadow(c, 16, 29, 9, 1.5, 'S');
  bones.push(c);
}
// ribcage: spine on the ground, arcs of ribs rising from it, far ones darker
{
  const c = new Canvas(N, N);
  // each rib an arch from the spine up and over, hooking down at its free end; far ribs darker and offset right
  const rib = (cv, x, top, k1, k2) => {
    const pts = bezier(cv, x, 28, x - 1, top - 6, x + 6, top + 4);
    pts.forEach(([px, py], i) => { cv.set(px, py, k1); if (i < pts.length * 0.75) cv.set(px + 1, py, k2); });
  };
  const back = new Canvas(N, N);
  for (const [x, top] of [[10, 18], [15, 16], [20, 18]]) rib(back, x + 2, top, 'j', 'J');
  back.outline('Z');
  over(c, back);
  const front = new Canvas(N, N);
  for (const [x, top] of [[6, 20], [11, 17], [16, 16], [21, 18]]) rib(front, x, top, 'I', 'i');
  front.outline('Z');
  over(c, front);
  const sp = new Canvas(N, N);
  for (let x = 3; x <= 28; x++) sp.set(x, 28, x % 3 === 0 ? 'j' : 'I'), sp.set(x, 29, x % 3 === 0 ? 'J' : 'j');
  sp.outline('Z');
  over(c, sp);
  shadow(c, 16, 30, 13, 1.4, 'S');
  bones.push(c);
}
// long bone with a couple of vertebrae beside it
{
  const c = new Canvas(N, N);
  const b = new Canvas(N, N);
  b.line(7, 26, 21, 20, 'I');
  b.line(7, 27, 21, 21, 'i');
  b.line(8, 28, 22, 22, 'j');
  b.stamp(3, 25, ['.II.', 'IIii', 'Iijj', '.ijj', '..j.']);
  b.stamp(20, 17, ['.II.', 'IIii', 'Iiij', '.iij', '..j.']);
  b.outline('Z');
  over(c, b);
  for (const [x, y] of [[20, 26], [25, 27]]) {
    const v = new Canvas(N, N);
    v.stamp(x, y, ['.I.', 'IiJ', 'ijJ']);
    v.outline('Z');
    over(c, v);
  }
  shadow(c, 16, 30, 13, 1.4, 'S');
  bones.push(c);
}

// ---- wood ----

const wood = [];
// fallen bleached log with a cut end to the left, a broken branch and a split in the bark
{
  const c = new Canvas(N, N);
  const b = new Canvas(N, N);
  b.line(19, 22, 23, 16, 'L'); b.line(20, 22, 24, 16, 'l'); b.line(21, 22, 25, 17, 'm');
  b.line(22, 18, 27, 16, 'l');
  b.outline('x');
  over(c, b);
  const l = new Canvas(N, N);
  for (let x = 6; x <= 28; x++) {
    const end = x > 26 ? x - 26 : 0;
    for (let y = 22 + end; y <= 29 - end; y++) {
      const r = y - 22;
      let k = r < 2 ? 'L' : r < 5 ? 'l' : 'm';
      if (hash(y, x >> 2, 3) < 0.16) k = r < 2 ? 'l' : 'm'; // long grain
      l.set(x, y, k);
    }
  }
  l.line(14, 25, 20, 25, 'x'); l.line(20, 25, 22, 26, 'x');
  l.outline('x');
  over(c, l);
  const f = new Canvas(N, N);
  f.stamp(3, 22, ['.ff.', 'ffFf', 'fFfF', 'fFFF', 'fFfF', 'ffFf', 'ffFf', '.fF.']);
  f.outline('x');
  over(c, f);
  shadow(c, 16, 30, 14, 1.4, 'S');
  wood.push(c);
}
// broken snag: jagged top, splayed roots, dark bark
{
  const c = new Canvas(N, N);
  const r = new Canvas(N, N);
  for (const [x0, cx, x1, y1] of [[14, 10, 7, 30], [19, 22, 26, 29], [15, 13, 12, 30], [18, 20, 21, 30]]) {
    bezier(r, x0, 25, cx, 28, x1, y1, 't');
    bezier(r, x0, 26, cx, 29, x1, y1, 'T');
  }
  const top = [12, 9, 7, 10, 6, 9, 13, 11];
  for (let i = 0; i < 8; i++) for (let y = top[i]; y <= 28; y++) {
    const k = i < 2 ? 't' : i < 6 ? 'T' : 'K';
    r.set(12 + i, y, hash(12 + i, y >> 2, 4) < 0.12 ? 'K' : k);
  }
  // pale torn wood at the break
  for (let i = 0; i < 8; i++) { r.set(12 + i, top[i], 'L'); if (i < 5) r.set(12 + i, top[i] + 1, 'l'); }
  // stub of a branch
  r.line(20, 17, 24, 14, 'T'); r.line(20, 18, 24, 15, 'K'); r.set(24, 14, 'L');
  r.outline('K');
  over(c, r);
  shadow(c, 16, 30, 11, 1.4, 'S');
  footTufts(c, [[3, 26], [24, 26]]);
  wood.push(c);
}

const anim = (name, list) => writeAnim(DIR, name, list.map(canvas => ({ ms: 1000, canvas })));
anim('grass', grass);
anim('bushes', [thorn, olive, dry, berry, aloe]);
anim('rocks', rocks);
anim('termites', termites);
anim('bones', bones);
anim('wood', wood);
