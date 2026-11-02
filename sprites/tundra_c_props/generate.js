// Tundra C props (arctic summer), 32x32, centered, base resting on rows 28-30.
// rocks: small / medium / large flat slabby rocks with orange crust lichen.
// shrubs: dwarf willow mat / crowberry mat / sedge tussock.
// plants: cotton grass / saxifrage + poppies / reindeer-lichen clump / small sedge tufts.
// decor: caribou antler / stone cairn / frozen puddle / leftover snowdrift.
// Run: node sprites/tundra_c_props/generate.js
const { Canvas, writeAnim, writePalette, bezier } = require('../../tools/pixgen');
const { PAL, blob, hash } = require('../tundra_c_terrain/palette_c');
const DIR = __dirname;
writePalette(DIR, PAL);
const N = () => new Canvas(32, 32);
function under(c, t) { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) c.under(x, y, t.get(x, y)); }

// moss skirt the prop sits in (like the game's snow skirts under its snow props)
function skirt(c, cx, gy, rx, seed = 1) {
  blob(c, cx, gy, rx, 1.8, seed, (x, y, dx, dy) => c.under(x, y, dy < -0.2 ? (hash(x, y, seed) < 0.25 ? 'd' : 'c') : 'b'), 0.12);
}
// small sedge tuft, bottom at (x, y)
function tuft(c, x, y, flip, big) {
  const rows = big ? ['..4...', '4.3.4.', '.43.3.', '..33..', '..3...'] : ['.4..', '43.4', '.33.', '..3.'];
  rows.forEach((r, j) => [...r].forEach((k, i) => c.set(flip ? x + r.length - 1 - i : x + i, y - rows.length + 1 + j, k)));
}

// ---------- rocks ----------
// flat slab: lit top face, darker front/side face with a stratum crack, rounded corners
function slab(c, x0, x1, yT, yB, topH, seed, opt = {}) {
  const w = x1 - x0;
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / w; // 0 left .. 1 right
    const cut = Math.min(x - x0, x1 - x); // round the corners
    const tOff = cut === 0 ? 2 : cut === 1 ? 1 : 0, bOff = cut === 0 ? 1 : 0;
    const lean = Math.round((opt.tilt || 0) * (u - 0.5));
    for (let y = yT + tOff + lean; y <= yB - bOff; y++) {
      const top = y < yT + topH + lean;
      let k;
      if (top) k = y === yT + tOff + lean ? (u < 0.6 ? '5' : 'q') : u < 0.7 ? 'q' : 'p';
      else k = y === yB - bOff ? 'n' : u < 0.3 ? 'p' : u < 0.78 ? 'o' : 'n';
      if (!top && y === yT + topH + lean) k = u < 0.75 ? 'o' : 'n';                    // shaded lip under the top face
      if (!top && opt.crack && y === opt.crack && hash(x >> 1, y, seed) < 0.75) k = 'n';
      c.set(x, y, k);
    }
  }
  // crust lichen on the lit side
  for (const [x, y, k] of opt.lichen || []) c.set(x, y, k);
}
function rockSmall() {
  const c = N();
  slab(c, 12, 21, 23, 29, 3, 1, { lichen: [[14, 25, 'w'], [15, 25, 'v']] });
  c.outline('m');
  skirt(c, 16.5, 29, 7);
  tuft(c, 21, 30, true);
  return c;
}
function rockMedium() {
  const c = N();
  slab(c, 7, 25, 20, 29, 4, 2, { crack: 27, tilt: 1, lichen: [[20, 22, 'g'], [21, 22, 'h'], [10, 25, 'w']] });
  slab(c, 10, 19, 16, 22, 3, 3, { lichen: [[12, 18, 'w'], [13, 18, 'w'], [14, 19, 'v'], [13, 19, 'v']] });
  c.outline('m');
  skirt(c, 16.5, 29, 11);
  tuft(c, 5, 30, false); tuft(c, 24, 30, true);
  return c;
}
function rockLarge() {
  const c = N();
  slab(c, 2, 29, 19, 29, 4, 4, { crack: 27, tilt: -1, lichen: [[25, 21, 'g'], [26, 21, 'h'], [27, 22, 'g'], [4, 24, 'w'], [5, 24, 'v'], [4, 25, 'v']] });
  slab(c, 4, 21, 12, 21, 4, 5, { crack: 18, tilt: 2, lichen: [[17, 14, 'g'], [18, 14, 'h'], [6, 16, 'w'], [7, 16, 'v']] });
  slab(c, 12, 22, 6, 13, 3, 6, { tilt: -1, lichen: [[14, 8, 'w'], [15, 8, 'w'], [16, 8, 'v'], [15, 9, 'v'], [14, 9, 'w']] });
  c.outline('m');
  skirt(c, 16, 29, 15);
  tuft(c, 0, 30, false, true); tuft(c, 26, 30, true, true);
  return c;
}

// ---------- shrubs ----------
// leafy clumps lit from the top-left, with small-leaf flecks
function leafMat(c, clumps, R, seed) {
  clumps.forEach(([cx, cy, rx, ry], ci) => blob(c, cx, cy, rx, ry, ci * 1.9 + seed, (x, y, dx, dy) => {
    const s = dx * 0.55 + dy * 0.85, n = hash(x, y, ci + seed);
    let k = s < -0.65 ? R[0] : s < -0.05 ? R[1] : s < 0.55 ? R[2] : R[3];
    if (k === R[2] && n < 0.18) k = R[1]; else if (k === R[1] && n < 0.12) k = R[0]; else if (k === R[2] && n > 0.88) k = R[3];
    c.set(x, y, k);
  }, 0.3));
}
function dwarfShrub() {
  const c = N();
  const tw = N(); // reddish-brown twigs poking out
  for (const [x0, y0, x1, y1] of [[15, 29, 8, 19], [17, 29, 24, 18], [16, 29, 16, 15], [13, 28, 5, 23], [19, 28, 28, 23]]) tw.line(x0, y0, x1, y1, 'V');
  leafMat(c, [[10, 23, 4.5, 3.5], [21, 22, 5, 3.8], [16, 19, 4.2, 3.4], [6, 26, 3.6, 3], [26, 26, 3.6, 3], [16, 25, 6.5, 3.8]], ['N', 'M', 'L', 'K'], 3);
  c.outline('O');
  tw.outline('T');
  under(c, tw);
  skirt(c, 16, 29, 13, 2);
  return c;
}
function berryBush() {
  const c = N();
  // crowberry: dark needle mat (spruce greens), needles as short strokes, blue-black berries
  leafMat(c, [[11, 23, 5.5, 3.6], [21, 22, 5.5, 3.6], [16, 20, 4.5, 3.2], [7, 26, 4, 3], [25, 26, 4, 3], [16, 26, 7, 3.6]], ['J', 'I', 'H', 'G'], 7);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const k = c.get(x, y);
    if ((k === 'H' || k === 'I') && (x + y * 2) % 5 === 0) c.set(x, y, k === 'H' ? 'G' : 'H'); // needle streaks
  }
  c.outline('F');
  for (const [x, y] of [[9, 22], [14, 24], [20, 21], [23, 25], [17, 27], [7, 26], [26, 23], [12, 27], [18, 19]]) {
    c.set(x, y, 'B'); c.set(x + 1, y, 'B'); c.set(x, y + 1, 'A'); c.set(x + 1, y + 1, 'A'); c.set(x, y, 'C');
  }
  skirt(c, 16, 29, 13, 4);
  return c;
}
function tussock() {
  const c = N();
  // sedge tussock: chunky 2 px blades fanning out of a packed base (like the game's tall grass), old straw draped at the sides
  const straw = N();
  bezier(straw, 9, 21, 5, 21, 3, 27, '7'); bezier(straw, 10, 22, 7, 23, 6, 28, '8');
  bezier(straw, 23, 21, 27, 21, 29, 27, '8'); bezier(straw, 22, 23, 25, 24, 26, 28, '8');
  const blade = (xi, base, h, lean, L, R) => {
    for (let y = base; y >= base - h; y--) {
      const t = (base - y) / h, x = xi + Math.round(lean * t * t);
      const tip = y <= base - h + 1;
      c.set(x, y, y > base - 3 ? '2' : tip ? L : L); if (!tip) c.set(x + 1, y, y > base - 3 ? 'O' : R);
    }
  };
  for (let xi = 7; xi <= 24; xi += 3) {              // back row, tall
    const d = xi + 1 - 16, h = 15 - Math.abs(d) * 0.55 + hash(xi, 1, 3) * 2;
    blade(xi, 27, Math.round(h), d * 0.45, d < 0 ? '4' : '3', d < 0 ? '3' : '2');
  }
  for (let xi = 8.5; xi <= 23; xi += 3) {            // front row, shorter
    const d = xi + 1 - 16, h = 9 - Math.abs(d) * 0.3 + hash(xi | 0, 2, 3) * 2;
    blade(Math.round(xi), 28, Math.round(h), d * 0.6, d < 2 ? '4' : '3', d < 0 ? '3' : '2');
  }
  c.outline('O');
  straw.outline('9');
  under(c, straw);
  skirt(c, 16, 29, 11, 5);
  return c;
}

// ---------- plants ----------
function cottonGrass() {
  const c = N();
  const stems = [[9, 14], [13, 9], [16, 12], [19, 8], [23, 13], [11, 18], [21, 17]];
  for (const [x1, y1] of stems) bezier(c, 16, 28, (16 + x1) / 2 - 1, (28 + y1) / 2, x1, y1 + 2, '3');
  tuft(c, 12, 29, false, true); tuft(c, 16, 29, true, true);
  // fluffy white heads, lit top-left
  for (const [x1, y1] of stems) c.stamp(x1 - 1, y1 - 1, ['.DD.', 'DDDE', 'DDEE', '.EE.']);
  c.outline('2');
  skirt(c, 16, 29, 7, 6);
  return c;
}
function arcticFlowers() {
  const c = N();
  // purple-saxifrage cushion: tight moss cushion covered with magenta stars
  blob(c, 12, 26, 7, 3.4, 2, (x, y, dx, dy) => {
    const s = dx * 0.55 + dy * 0.85;
    c.set(x, y, s < -0.5 ? 'd' : s < 0.35 ? 'c' : 'b');
  }, 0.2);
  c.outline('1');
  for (const [x, y] of [[8, 24], [11, 23], [14, 24], [10, 26], [13, 26], [16, 25], [7, 27], [17, 27]]) {
    c.set(x, y, 'z'); c.set(x + 1, y, 'y'); c.set(x, y + 1, 'y');
  }
  // arctic poppies on thin stems, cups lit from the left
  for (const [x, y, h] of [[20, 13, 0], [25, 17, 0], [18, 18, 0]]) {
    bezier(c, x + 1, y + 2, x + 2, y + 7, 20 + (x - 20) * 0.3, 28, '2');
    c.stamp(x - 1, y - 1, ['x.x.', 'xxxw', '.xw.']);
    c.set(x + 1, y, 'v');
  }
  c.set(19, 27, '3'); c.set(21, 27, '3'); c.set(22, 26, '3'); c.set(18, 26, '3');
  c.outline('2');
  skirt(c, 15.5, 29, 11, 7);
  return c;
}
function lichenClump() {
  const c = N();
  // reindeer lichen: bumpy cushions made of small knobs, pale mint-grey, moss between them
  const knobs = [[10, 24, 4], [16, 22, 4.6], [22, 24, 4], [13, 27, 3.6], [20, 27, 3.6], [7, 27, 2.6], [25, 27, 2.6]];
  blob(c, 16, 26, 11, 4.2, 3, (x, y) => c.set(x, y, 'b'), 0.15);
  knobs.forEach(([cx, cy, r], i) => blob(c, cx, cy, r, r * 0.8, i * 2.1, (x, y, dx, dy) => {
    const s = dx * 0.55 + dy * 0.85, n = hash(x, y, i + 30);
    let k = s < -0.55 ? 'h' : s < 0.3 ? 'g' : 'f';
    if (k === 'g' && n < 0.2) k = 'h'; else if (k === 'g' && n > 0.85) k = 'f'; // branched, coral-like texture
    c.set(x, y, k);
  }, 0.35));
  c.set(15, 20, 'w'); c.set(16, 20, 'w'); c.set(16, 21, 'v'); // a fleck of yellow lichen
  c.outline('a');
  skirt(c, 16, 29, 12, 8);
  return c;
}
function grassTufts() {
  const c = N();
  tuft(c, 5, 27, false, true); tuft(c, 12, 30, true, false); tuft(c, 17, 25, false, false);
  tuft(c, 21, 29, true, true); tuft(c, 9, 22, true, false); tuft(c, 25, 24, false, false);
  c.outline('2');
  return c;
}

// ---------- decor ----------
function antler() {
  const c = N();
  const bone = N();
  // shed caribou antler lying on its side: long curved beam, forward brow palm, tines up
  const beam = bezier(bone, 7, 24, 12, 13, 28, 17, 'r');
  beam.forEach(([x, y], i) => { if (i < beam.length * 0.6) bone.set(x, y + 1, 'r'); });
  for (const [x0, y0, x1, y1] of [[12, 17, 10, 10], [17, 15, 16, 8], [22, 15, 23, 9], [26, 16, 29, 12], [9, 21, 13, 23]]) bone.line(x0, y0, x1, y1, 'r');
  bone.stamp(12, 22, ['rr.', 'rrr']); // brow palm
  // shade the bone: top-left light, bottom-right darker
  const src = bone.px.map(r => r.slice());
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (src[y][x] === 'r') {
    const up = y > 0 && src[y - 1][x] === 'r', dn = y < 31 && src[y + 1][x] === 'r';
    bone.px[y][x] = !up ? '6' : !dn ? '8' : '7';
  }
  bone.outline('9');
  under(c, bone);
  // weathered caribou skull the antler is still attached to
  c.stamp(1, 23, [
    '..9999...',
    '.966779..',
    '96666779.',
    '96996789.',
    '.9667889.',
    '..97889..',
    '...999...',
  ]);
  c.stamp(21, 26, ['.99.', '9679', '.99.']);
  skirt(c, 16, 29, 13, 9);
  tuft(c, 13, 30, false); tuft(c, 26, 30, true);
  return c;
}
function cairn() {
  const c = N();
  // stacked flat stones, each slightly offset, smallest on top
  const stones = [[8, 24, 24, 29, 2], [9, 20, 22, 25, 2], [11, 16, 21, 21, 2], [10, 12, 18, 17, 2], [12, 8, 18, 13, 2], [13, 5, 17, 9, 1]];
  stones.forEach(([x0, yT, x1, yB, th], i) => slab(c, x0, x1, yT, yB, th, i + 10));
  for (const [x, y, k] of [[10, 25, 'w'], [11, 25, 'v'], [13, 13, 'w'], [12, 18, 'g'], [13, 18, 'h'], [18, 21, 'w']]) c.set(x, y, k);
  c.outline('m');
  skirt(c, 16.5, 29, 11, 10);
  tuft(c, 5, 30, false); tuft(c, 23, 30, true, true);
  return c;
}
function frozenPuddle() {
  const c = N();
  // ice flush with the ground: peat/moss rim, pale ice with sky glint, dark cracks
  blob(c, 16, 25.5, 13.5, 5, 2, (x, y) => c.set(x, y, 'b'), 0.12);
  blob(c, 16, 25.5, 12, 4.2, 2, (x, y, dx, dy) => {
    const s = dx * 0.5 + dy * 0.9;
    c.set(x, y, s < -0.45 ? 'r' : s < 0.5 ? 's' : 't'); // far (top-left) edge sits in the bank's shade
  }, 0.12);
  for (const [x, y] of [[9, 25], [10, 25], [11, 26], [12, 26], [13, 26], [18, 24], [19, 25], [20, 25], [21, 26], [15, 27], [16, 27], [20, 27]]) c.set(x, y, 'r');
  for (const [x, y] of [[15, 23], [16, 23], [17, 24], [22, 24], [8, 27], [9, 27]]) c.set(x, y, 'u');
  c.outline('a');
  tuft(c, 2, 25, false); tuft(c, 26, 29, true);
  return c;
}
function snowdrift() {
  const c = N();
  // leftover drift in the lee of a hummock: long gentle windward slope rising to a crest, short steep lee face
  for (let x = 2; x <= 29; x++) {
    const u = (x - 2) / 27; // 0 windward .. 1 lee
    const hgt = u < 0.66 ? 1.5 + 6 * Math.sin(u / 0.66 * Math.PI / 2) ** 1.3 : 7.5 * Math.cos((u - 0.66) / 0.34 * Math.PI / 2) ** 0.6;
    const top = Math.round(28 - hgt - (u > 0.3 && u < 0.6 ? 0.4 : 0)), bot = 29 - (x < 4 || x > 27 ? 1 : 0);
    for (let y = top; y <= bot; y++) {
      const d = y - top;
      let k;
      if (u > 0.7) k = d === 0 ? 't' : x > 26 || d > 5 ? 'r' : 's';           // lee face in blue shade
      else k = d === 0 ? 'u' : d === 2 && x % 5 === 1 ? 't' : d < 2 + u * 2 ? 'u' : d < 5 ? 't' : 's'; // wind ripples
      if (y === bot) k = u > 0.6 ? 'r' : 's';
      c.set(x, y, k);
    }
  }
  c.outline('n');
  skirt(c, 16, 29, 15, 11);
  tuft(c, 3, 30, false); tuft(c, 25, 30, true);
  return c;
}

const many = cs => cs.map(canvas => ({ ms: 1000, canvas }));
writeAnim(DIR, 'rocks', many([rockSmall(), rockMedium(), rockLarge()]));
writeAnim(DIR, 'shrubs', many([dwarfShrub(), berryBush(), tussock()]));
writeAnim(DIR, 'plants', many([cottonGrass(), arcticFlowers(), lichenClump(), grassTufts()]));
writeAnim(DIR, 'decor', many([antler(), cairn(), frozenPuddle(), snowdrift()]));
