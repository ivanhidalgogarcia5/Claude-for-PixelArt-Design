// Tundra B props (winter / glacial tundra), 32x32, base resting on row ~29, centred. Variants are frames of a tag:
// rocks: small, medium, large | shrubs: dwarf heather, crowberry, grass tussock
// plants: cotton grass, arctic flowers, lichen/moss clump, small grass tufts | decor: antler, cairn, frozen puddle, snowdrift
// Run: node sprites/tundra_b_props/generate.js
const { Canvas, writeAnim, writePalette, bezier, hash } = require('../../tools/pixgen');
const PAL = require('../tundra_b_terrain/palette_b');
const DIR = __dirname;
writePalette(DIR, PAL);

const GY = 29; // ground row
const SNOWK = ['W', 'w', 'c', 'v'];
const over = (c, top) => { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) c.set(x, y, top.get(x, y)); };
const under = (c, bot) => { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) c.under(x, y, bot.get(x, y)); };

// union of ellipses, each pixel shaded by the lobe it is deepest inside; light from the top-left; flat bottom at `gy`
function lumps(c, lobes, ramp, gy = GY, ragged = 0, seed = 0) {
  for (let y = 0; y <= gy; y++) for (let x = 0; x < c.w; x++) {
    let best = 9, s = 0;
    for (const [cx, cy, rx, ry] of lobes) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
      if (d < best) { best = d; s = dx * 0.55 + dy * 0.85; }
    }
    if (best > 1 || (ragged && best > 0.72 && hash(x, y, seed) < ragged)) continue;
    c.set(x, y, s < -0.75 ? ramp[0] : s < -0.15 ? ramp[1] : s < 0.5 ? ramp[2] : ramp[3]);
  }
}

// snow cap on whatever of `keys` faces the sky; deeper on the windward/lit left. Returns the cap bottom per column.
function cap(c, keys, seed, deep = 2, x0 = 0, x1 = 31, split = 16, fall = 99) {
  const bottoms = {};
  let minTop = 99;
  for (let x = x0; x <= x1; x++) for (let y = 0; y < c.h; y++) if (keys.includes(c.get(x, y))) { minTop = Math.min(minTop, y); break; }
  for (let x = x0; x <= x1; x++) {
    let y0 = -1;
    for (let y = 0; y < c.h; y++) if (keys.includes(c.get(x, y))) { y0 = y; break; }
    if (y0 < 0 || y0 - minTop > fall) continue; // snow only rests on the upper part
    const r = hash(x, 7, seed);
    const d = Math.max(1, Math.round(deep * (x < split ? 1 : 0.6) + (r > 0.7 ? 1 : r < 0.2 ? -1 : 0)));
    for (let k = 0; k < d; k++) c.set(x, y0 + k, k === d - 1 && d > 1 ? (x < split ? 'w' : 'c') : x < split ? 'W' : 'w');
    if (y0 > 0) c.set(x, y0 - 1, x < split + 2 ? 'W' : 'w');  // soft rounded crest above the object
    bottoms[x] = y0 + d - 1;
  }
  return bottoms;
}

// icicles hanging off the lee (right) edge of a snow cap, over the body
function icicles(c, bottoms, body, xs) {
  for (const [x, len] of xs) {
    const y = bottoms[x]; if (y === undefined) continue;
    for (let k = 1; k <= len; k++) if (body.includes(c.get(x, y + k))) c.set(x, y + k, k === 1 ? 'I' : k === len ? 'j' : 'i');
  }
}

// soft translucent shadow under the prop, nudged right
function shadow(c, cx, rx, ry = 1.8, gy = GY) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const dx = (x + 0.5 - cx - 1.5) / rx, dy = (y + 0.5 - gy - 0.6) / ry;
    if (dx * dx + dy * dy <= 1) c.under(x, y, 'x');
  }
}

// little snow patch the prop stands in
function snowPatch(c, cx, rx, ry = 1.6, gy = GY) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - gy - 0.3) / ry;
    if (dx * dx + dy * dy <= 1) c.under(x, y, dy < -0.2 ? 'W' : dx > 0.3 || dy > 0.5 ? 'c' : 'w');
  }
}

// straw grass tuft (blades leaning downwind), outlined like the game's tufts
function tuft(t, x, y, tall = 3, flip = false) {
  const s = flip ? -1 : 1;
  t.line(x, y, x - s, y - tall, 'y'); t.set(x - s, y - tall, 'Y');
  t.line(x + s, y, x + 2 * s, y - tall + 1, 'y'); t.set(x + 2 * s, y - tall + 1, 'Y');
  t.set(x, y, 'Z'); t.set(x + s, y, 'Z');
}
function tufts(c, list) {
  const t = new Canvas(32, 32);
  for (const a of list) tuft(t, ...a);
  const o = new Canvas(32, 32); over(o, t); o.outline('z', ['y', 'Y', 'Z']);
  under(c, o); over(c, t);
}

// ---------------------------------------------------------------- rocks
function rock(lobes, deep, ice, extra) {
  const c = new Canvas(32, 32);
  lumps(c, lobes, ['R', 'r', 's', 'S']);
  const body = ['R', 'r', 's', 'S'];
  const xs = lobes.map(l => l[0]);
  const split = Math.round((Math.min(...xs) + Math.max(...xs)) / 2 + 1);
  const b = cap(c, body, lobes.length * 13, deep, 0, 31, split);
  icicles(c, b, body, ice);
  if (extra) extra(c);
  c.outline('X');
  const minX = Math.min(...lobes.map(l => l[0] - l[2])), maxX = Math.max(...lobes.map(l => l[0] + l[2]));
  shadow(c, (minX + maxX) / 2, (maxX - minX) / 2 + 2);
  return c;
}
const rockSmall = () => rock([[16, 27.5, 4.5, 3]], 1, [[18, 1]]);
const rockMedium = () => rock([[14, 25.5, 6, 4.5], [20, 27, 4, 3]], 2, [[17, 2], [19, 1], [21, 2]], c => {
  c.set(13, 27, 'S'); c.set(14, 28, 'S'); // crack
});
const rockLarge = () => {
  const c = rock([[13, 19.5, 9.5, 9.5], [22, 22.5, 8, 7], [6.5, 25.5, 5.5, 4]], 2.5, [[18, 3], [20, 2], [22, 1], [23, 3], [25, 2], [27, 1]], c => {
    // crack and frost-shattered facet
    for (const [x, y] of [[12, 21], [12, 22], [13, 23], [13, 24], [14, 25], [20, 26], [21, 27]]) c.set(x, y, 'S');
    for (const [x, y] of [[11, 21], [11, 22], [12, 23]]) c.set(x, y, 'R');
    for (const [x, y] of [[5, 26], [6, 27], [9, 27]]) c.set(x, y, 'G'); // a little pale lichen low on the lit side
    c.set(6, 26, 'l');
  });
  tufts(c, [[2, 30, 3], [27, 30, 2, true]]);
  return c;
};

// ---------------------------------------------------------------- shrubs
function dwarfShrub() {
  const c = new Canvas(32, 32);
  lumps(c, [[16, 25, 8.5, 4.5], [11, 25.5, 5, 3.5], [22, 25.5, 5, 3.5], [17, 22, 4.5, 3]], ['o', 'h', 'H', 'H'], GY, 0.5, 5);
  cap(c, ['o', 'h', 'H'], 9, 1.4, 7, 21, 17);
  // wiry twig tips poking out of the top, bent downwind
  for (const [x, y, h] of [[9, 22, 2], [12, 20, 3], [15, 18, 2], [19, 18, 3], [22, 20, 2], [25, 22, 2], [17, 19, 2]]) {
    for (let k = 1; k <= h; k++) c.set(x + (k === h ? 1 : 0), y - k, k === h ? 'o' : 'h');
  }
  // patchy snow lying in the crown
  for (const [x, y, n] of [[10, 22, 3], [14, 20, 4], [19, 20, 2], [8, 24, 2]]) for (let i = 0; i < n; i++) c.set(x + i, y, i < n - 1 ? 'W' : 'w');
  c.set(11, 21, 'W'); c.set(15, 19, 'W'); c.set(16, 19, 'w');
  // frost speckles on the lit side
  for (const [x, y] of [[9, 25], [12, 24], [10, 27], [14, 23]]) c.set(x, y, 'w');
  c.outline('k', ['o', 'h', 'H', 'W', 'w']);
  snowPatch(c, 16, 12);
  c.outline('u', ['W', 'w', 'c']);
  shadow(c, 16, 11);
  return c;
}

function berryBush() {
  const c = new Canvas(32, 32);
  const body = ['N', 'n', 'm'];
  lumps(c, [[16, 23.5, 9.5, 5.5], [9.5, 25.5, 5, 3.8], [23, 25, 5.5, 4], [15, 20, 6, 3.5]], ['N', 'N', 'n', 'm'], GY, 0.4, 11);
  const b = cap(c, body, 21, 3.2, 5, 27, 18, 4);
  // red crowberries peeking out under the snow line and in the shaded skirt
  for (const [x, y] of [[8, 25], [11, 27], [14, 23], [19, 22], [21, 26], [24, 23], [26, 27], [17, 27], [12, 23]]) {
    if (!body.includes(c.get(x, y))) continue;
    c.set(x, y, 'E'); if (body.includes(c.get(x + 1, y + 1))) c.set(x + 1, y + 1, 'e');
  }
  icicles(c, b, body, [[22, 1], [25, 1]]);
  c.outline('M', ['N', 'n', 'm', 'E', 'e']);
  c.outline('u', ['W', 'w', 'c', 'I', 'i', 'j']);
  snowPatch(c, 16, 13);
  c.outline('u', ['W', 'w', 'c']);
  shadow(c, 16, 12);
  return c;
}

function tussock() {
  const c = new Canvas(32, 32);
  const t = new Canvas(32, 32);
  // dense dome body
  lumps(t, [[16, 26, 6.5, 3.2]], ['Y', 'y', 'Z', 'Z'], 28);
  for (let y = 20; y < 29; y++) for (let x = 9; x < 24; x++) if (t.get(x, y) !== '.' && (x + y * 2) % 5 === 0) t.set(x, y, t.get(x, y) === 'Y' ? 'y' : 'Z'); // strand streaks
  // upright blades, tips combed slightly downwind; alternate long/short so the top is spiky
  for (let x0 = 10; x0 <= 22; x0++) {
    const dome = Math.sqrt(Math.max(0, 1 - ((x0 - 16) / 7.5) ** 2));
    const h = x0 % 2 ? Math.round(6 + 7 * dome) : 3 + Math.round(2 * dome);
    const lean = Math.round(h * 0.18) + (x0 > 17 ? 1 : 0);
    const k = x0 < 14 ? (x0 % 2 ? 'Y' : 'y') : x0 < 18 ? (x0 % 2 ? 'y' : 'Y') : (x0 % 2 ? 'y' : 'Z');
    bezier(t, x0, 26, x0, 26 - h * 0.6, x0 + lean, 26 - h, k);
  }
  // blades flopping over the sides
  bezier(t, 11, 22, 8, 20, 7, 23, 'Y'); bezier(t, 21, 20, 25, 18, 27, 21, 'y'); bezier(t, 22, 23, 25, 22, 26, 25, 'Z');
  over(c, t);
  // snow lodged on the windward top
  for (const [x, y] of [[10, 23], [11, 23], [12, 23], [13, 23], [11, 22], [13, 22], [12, 22], [15, 22]]) if (c.get(x, y) !== '.') c.set(x, y, 'W');
  c.set(14, 23, 'w'); c.set(15, 23, 'c');
  c.outline('z', ['y', 'Y', 'Z', 'W', 'w']);
  snowPatch(c, 16, 10);
  c.outline('u', ['W', 'w', 'c']);
  shadow(c, 16, 10);
  return c;
}

// ---------------------------------------------------------------- plants
function cottonGrass() {
  const c = new Canvas(32, 32);
  const t = new Canvas(32, 32);
  const stalks = [[10, 13], [14, 9], [17, 11], [21, 8], [24, 14]];
  for (const [x, top] of stalks) bezier(t, x - 1, 28, x - 1, top + 6, x + 1, top + 2, 'Z');
  over(c, t);
  tufts(c, [[9, 29, 3], [15, 29, 4], [21, 29, 3, true], [25, 29, 2]]);
  const heads = new Canvas(32, 32);
  for (const [x, top] of stalks) heads.stamp(x, top - 1, ['.WW.', 'WWwc', '.wcc']); // fluffy heads streaming right
  heads.outline('u');
  over(c, heads);
  snowPatch(c, 17, 11);
  c.outline('u', ['W', 'w', 'c']);
  shadow(c, 17, 10);
  return c;
}

function arcticFlowers() {
  const c = new Canvas(32, 32);
  // purple saxifrage cushion
  const cu = new Canvas(32, 32);
  lumps(cu, [[12, 27, 6.5, 3.2], [9, 27.5, 3.5, 2.4]], ['G', 'g', 'g', 'm'], GY, 0.3, 3);
  for (const [x, y] of [[8, 26], [10, 25], [12, 24], [14, 25], [16, 26], [11, 27], [13, 27], [7, 28], [15, 28], [17, 28]]) if (cu.get(x, y) !== '.') { cu.set(x, y, 'a'); if (cu.get(x + 1, y + 1) !== '.') cu.set(x + 1, y + 1, 'A'); }
  cu.set(10, 24, 'W'); cu.set(9, 25, 'w'); // frost on top
  cu.outline('H');
  over(c, cu);
  // two arctic poppies on thin stalks
  const p = new Canvas(32, 32);
  for (const [x, top] of [[21, 17], [25, 20]]) {
    bezier(p, x - 1, 28, x - 2, top + 5, x, top + 2, 'g');
    p.stamp(x - 1, top, ['Y.Y', 'YyY', '.y.']);
  }
  p.set(23, 27, 'G'); p.set(24, 26, 'g'); p.set(19, 27, 'G');
  p.outline('z', ['Y', 'y', 'g', 'G']);
  under(c, p); over(c, p);
  snowPatch(c, 16, 12);
  c.outline('u', ['W', 'w', 'c']);
  shadow(c, 16, 11);
  return c;
}

function lichenClump() {
  const c = new Canvas(32, 32);
  lumps(c, [[16, 26.5, 7.5, 3.6], [11, 27.5, 4, 2.5], [21, 27.5, 4, 2.5]], ['G', 'G', 'g', 'm'], GY, 0.35, 7);
  // reindeer lichen: pale branched cups bunched on top
  for (const [x, y] of [[11, 24], [13, 23], [14, 24], [16, 22], [17, 23], [19, 23], [20, 24], [9, 26], [22, 25], [15, 25]]) {
    c.set(x, y, 'l'); c.set(x, y - 1, hash(x, y, 2) < 0.5 ? 'l' : '.'); if (c.get(x + 1, y) !== '.') c.set(x + 1, y, 'G');
  }
  // heather sprigs and frost
  for (const [x, y, k] of [[18, 27, 'h'], [19, 27, 'H'], [12, 27, 'h'], [24, 27, 'H'], [13, 26, 'W'], [10, 25, 'W'], [16, 21, 'W']]) c.set(x, y, k);
  c.outline('m', ['l', 'G', 'g', 'h', 'H', 'W']);
  snowPatch(c, 16, 11);
  c.outline('u', ['W', 'w', 'c']);
  shadow(c, 16, 10);
  return c;
}

function grassTufts() {
  const c = new Canvas(32, 32);
  tufts(c, [[8, 28, 3], [14, 30, 4], [16, 30, 3, true], [22, 27, 3], [25, 29, 2, true]]);
  for (const [cx, gy, rx] of [[9, 28, 3.5], [15.5, 30, 4.5], [23, 27, 3.5]]) snowPatch(c, cx, rx, 1.1, gy);
  c.outline('u', ['W', 'w', 'c']);
  return c;
}

// ---------------------------------------------------------------- decor
function antler() {
  const c = new Canvas(32, 32);
  const a = new Canvas(32, 32);
  // caribou antler lying on its side: curved beam with tines pointing up, a brow palm at the base
  const beam = bezier(a, 6, 27, 13, 17, 26, 16);
  beam.forEach(([x, y], i) => { a.set(x, y, 'T'); if (i < beam.length * 0.6) a.set(x, y + 1, 't'); });
  for (const [x0, y0, x1, y1] of [[12, 21, 11, 16], [16, 18, 16, 12], [20, 17, 21, 12], [24, 16, 27, 12], [26, 16, 29, 15]]) { a.line(x0, y0, x1, y1, 'T'); a.set(x1 + 1, y1 + 1, 't'); }
  a.stamp(8, 26, ['TTt', 'Ttt']); // brow palm
  a.line(4, 25, 7, 26, 'T');
  // loose bones
  a.stamp(19, 26, ['tTTt', '.tt.']); a.stamp(24, 27, ['T.', 'tT']);
  a.outline('L', ['T', 't']);
  over(c, a);
  // half buried: a drift of snow over the base of the beam
  for (let y = 24; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = (x + 0.5 - 8) / 6, dy = (y + 0.5 - 29) / 2.6;
    if (dx * dx + dy * dy <= 1) c.set(x, y, dy < -0.3 ? 'W' : dx > 0.4 ? 'c' : 'w');
  }
  snowPatch(c, 16, 13);
  c.outline('u', ['W', 'w', 'c']);
  shadow(c, 16, 12);
  return c;
}

function cairn() {
  const c = new Canvas(32, 32);
  const stones = [[16, 26.5, 8.5, 3.2], [9, 27.5, 3, 2], [14.5, 22, 6.5, 2.6], [17.5, 17.8, 5.5, 2.4], [15.5, 13.8, 3.8, 2], [16.5, 10.5, 2.2, 1.6]];
  // bottom to top, each stone shaded separately and capped with a line of snow
  for (const [cx, cy, rx, ry] of stones) {
    const s = new Canvas(32, 32);
    lumps(s, [[cx, cy, rx, ry]], ['R', 'r', 's', 'S'], Math.floor(cy + ry - 0.01));
    const b = cap(s, ['R', 'r', 's', 'S'], cx * 7, 1, 0, 31, Math.round(cx + rx * 0.4));
    s.outline('X');
    over(c, s);
  }
  icicles(c, {}, [], []);
  c.set(21, 18, 'I'); c.set(21, 19, 'i'); c.set(22, 23, 'I'); // a couple of drips off the lee edges
  shadow(c, 16, 10);
  snowPatch(c, 16, 12);
  c.outline('u', ['W', 'w', 'c']);
  return c;
}

function frozenPuddle() {
  const c = new Canvas(32, 32);
  const cx = 16, cy = 26, rx = 13.5, ry = 4.6;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
    if (d > 1) continue;
    let k;
    if (d > 0.62) k = dy < 0 ? (dx < 0.3 ? 'W' : 'w') : 'c';   // crusted snow lip, lit on the far side
    else if (dy < -0.35) k = 'J';                                // near rim shades the far edge of the ice
    else k = dx * 0.6 + dy * 0.8 < -0.15 ? 'j' : 'j';
    c.set(x, y, k);
  }
  // diagonal sheen streaks and glints (light from the top-left)
  for (const [x0, y0, len] of [[8, 26, 4], [11, 27, 5], [17, 25, 3], [20, 26, 4]]) for (let i = 0; i < len; i++) if (c.get(x0 + i, y0 - (i >> 1)) === 'j') c.set(x0 + i, y0 - (i >> 1), i === 0 ? 'I' : 'i');
  // white crack lines
  for (const [x, y] of [[14, 27], [15, 28], [16, 28], [17, 28], [18, 27], [23, 26], [24, 27], [6, 27], [7, 28]]) if ('jiJ'.includes(c.get(x, y))) c.set(x, y, 'w');
  c.outline('U');
  return c;
}

function snowdrift() {
  const c = new Canvas(32, 32);
  // hand-drawn: long windward tail rising to a crest, a cornice lip overhanging the shaded lee face (right)
  c.stamp(2, 17, [
    '....................UUUU....',
    '..................UUWWWWUU..',
    '...............UUUWWWWWwwwU.',
    '.............UUWWWWWwwwwccuU',
    '...........UUWWWWwwwwwwcuuU.',
    '.........UUWWWWwwwwwwwcvvU..',
    '.......UUWWWWwwwccwwwwcvvU..',
    '.....UUWWWWwwwwwwwwwcwcvvvU.',
    '...UUWWWwwwccwwwwwwwwwccvvvU',
    '.UUWWwwwwwwwwwwccwwwwwccvvvU',
    'UWWwwwccwwwwwwwwwwwwwcccvvU.',
    'UcwwwwwwwwwwcccccccccccvvvU.',
    '.UUccccccccccvvvvvvvvvvvvU..',
    '...UUUUUUUUUUUUUUUUUUUUUU...',
  ]);
  tufts(c, [[3, 30, 3], [8, 30, 2]]);
  shadow(c, 17, 13, 1.8, 29.5);
  return c;
}

const fr = (...cs) => cs.map(canvas => ({ ms: 1000, canvas }));
writeAnim(DIR, 'rocks', fr(rockSmall(), rockMedium(), rockLarge()));
writeAnim(DIR, 'shrubs', fr(dwarfShrub(), berryBush(), tussock()));
writeAnim(DIR, 'plants', fr(cottonGrass(), arcticFlowers(), lichenClump(), grassTufts()));
writeAnim(DIR, 'decor', fr(antler(), cairn(), frozenPuddle(), snowdrift()));
