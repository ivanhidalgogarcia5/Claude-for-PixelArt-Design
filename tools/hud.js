// HUD kit shared by ui_hud_bars, ui_minimap and ui_hud_overlay: chrome taken from the hotbar (plate + recessed slots),
// five hue-shifted bar ramps and per-bar looping fill animations. Every animation loops over T frames of MS ms.
const { hash } = require('./pixgen');

const T = 24, MS = 80;

const PAL = {
  // chrome, same colours as the hotbar and ui_slot
  A: '2e1d15', B: 'a06b3e', C: 'e2cb9c', D: 'f2e3bb', E: '4a2e22', F: '664632', G: '7b5a45', H: '94714f', I: '5c3328', J: '3f2a20',
  K: 'fff7d6', L: 'f6c046', U: 'b97a1c',
  // ramps dark -> bright
  a: '6e1d33', b: 'a42c35', c: 'e0524f', d: 'f79a8a', e: 'ffd9c6', // health
  f: '2a3580', g: '3a52a8', h: '6b8ee6', i: 'aec6f7', j: 'e6f0ff', // mana
  k: '257179', l: '38b764', m: '72d66a', n: 'a7f070', o: 'e8ffb8', // stamina
  p: '8a3a16', q: 'b4521e', r: 'e8843a', s: 'f7b86a', t: 'fde3ad', // hunger
  u: '4a2470', v: '7a3f9e', w: 'b678d8', x: 'e6c2f5', y: 'f9ecff', // level
  // minimap terrain
  1: '8fb565', 2: '6c9a52', 3: '467a4c', 4: '2f5a45', 5: '3f7fb5', 6: '74b4d6', 7: 'e2c98a', 8: 'b89a66', 9: 'c2d6dc',
};

const RAMP = { health: 'abcde', mana: 'fghij', stamina: 'klmno', hunger: 'pqrst', level: 'uvwxy', magic: 'uvwxy' };
const BRIGHTER = {};
for (const r of Object.values(RAMP)) [...r].forEach((k, i) => { BRIGHTER[k] = r[Math.min(i + 1, 4)]; });
BRIGHTER.U = 'L'; BRIGHTER.L = 'K';

const ICON = {
  health: ['.AAA.AAA.', 'AddcAcccA', 'AdKccccbA', 'AdcccccbA', '.AccccbA.', '..AccbA..', '...AbA...', '....A....', '.........'],
  stamina: ['....AAAA.', '...AonA..', '..AonA...', '.AonAAAA.', 'AonnnnmA.', 'AAAAnmA..', '..AnmA...', '.AmlA....', '.AAA.....'],
  hunger: ['...AAAA..', '..AssrrA.', '.AssrrrqA', '.AsrrrrqA', '.ArrrrqA.', '..ArqqA..', '.AKAAA...', 'AKKA.....', '.AKA.....'],
  level: ['....A....', '...ALA...', 'AAAAKLAAA', 'ALKKKLLUA', '.ALKLLUA.', '..ALLLA..', '.ALLAUUA.', '.ALA.AUA.', '.AA...AA.'],
  mana: ['....A....', '...AiA...', '...AiA...', '..AjihA..', '.AjihhgA.', '.AihhhgA.', '.AihhggA.', '..AhggA..', '...AAA...'],
  magic: ['....A....', '...AyA...', '...AxA...', '.AAywwAA.', 'AyxwwwvvA', '.AAwvvAA.', '...AvA...', '...AvA...', '....A....'],
};

const BARS = ['health', 'mana', 'stamina', 'hunger', 'level'];
const STRIP = { w: 75, h: 13, fill: { x: 13, y: 4, w: 60, h: 5 } };

const fillWidth = len => len - (STRIP.w - STRIP.fill.w);
const mod = (a, n) => ((a % n) + n) % n;
const up = (k, n = 1) => { for (let i = 0; i < n; i++) k = BRIGHTER[k] || k; return k; };

// heart beats twice per loop; the other icons get one soft diagonal glint and the drumstick also bobs
function drawIcon(c, x, y, bar, t) {
  const beat = t !== null && [0, 1, 5, 6].includes(t);
  const bob = t !== null && bar === 'hunger' && t >= 8 && t < 14 ? 1 : 0;
  ICON[bar].forEach((row, j) => [...row].forEach((k, i) => {
    if (k === '.') return;
    if (k !== 'A' && t !== null) {
      if (bar === 'health') { if (beat) k = up(k); }
      else if (mod(i + j - t, T) < 2) k = up(k);
    }
    c.set(x + i, y + j + bob, k);
  }));
}

// bubble / twinkle columns spread every ~16px along a fill of width w, cycling through phases (and rows)
const spots = (w, phases, rows = []) => Array.from({ length: Math.max(1, Math.round((w - 6) / 16)) }, (_, j) =>
  [9 + Math.round(j * (w - 14) / Math.max(1, Math.round((w - 6) / 16) - 1)), phases[j % phases.length], rows[j % rows.length]]);

// colour of fill pixel (x, y); t = null is the static version. Returns null where the mana surface dips.
function fillPixel(bar, x, y, t, w) {
  const r = RAMP[bar];
  let i = [3, 2, 2, 1, 1][y];
  if (y === 0 && ((x >= 2 && x <= 8) || x === 10 || x === 11)) i = 4; // glass glint
  if (t === null) return r[i];
  if (bar === 'health') { // lub-dub travelling away from the heart
    const u = mod(x - t, T);
    if (u <= 2) i += 1; else if (u >= 5 && u <= 6) i += 1;
  } else if (bar === 'stamina') { // chevrons running right
    if (mod(x - Math.abs(y - 2) - 2 * t, 12) < 2) i += 1;
  } else if (bar === 'hunger') { // slow slanted stripes
    if (y > 0 && mod(x + y - t, 8) < 3) i += 1;
  } else if (bar === 'mana') { // liquid surface plus a slow current
    const crest = Math.sin(2 * Math.PI * (x - t) / T) > 0.35;
    if (y === 0) { if (crest) return null; i = Math.max(i, 3); }
    if (y === 1 && crest) i = 3;
    if (y === 3 && mod(x + t, 12) < 3) i += 1;
    for (const [bx, ph] of spots(w, [0, 9, 16, 5])) {
      const by = 4 - Math.floor(mod(t + ph, T) / 4);
      if (by >= 1 && x === bx + (by % 2) && y === by) i = 3;
    }
  } else if (bar === 'level' || bar === 'magic') { // one sweep per loop plus twinkles: gold for level, white for magic
    const u = mod(x + y - 3 * t, 3 * T);
    if (u < 5) i += u === 2 ? 2 : 1;
    for (const [sx, ph, sy] of spots(w, [0, 8, 15, 4], [2, 1, 3, 2])) {
      const p = mod(t + ph, T), dx = Math.abs(x - sx), dy = Math.abs(y - sy);
      const [lo, hi] = bar === 'magic' ? ['x', 'y'] : ['L', 'K'];
      if (p < 6 && dx === 0 && dy === 0) return p >= 2 && p < 4 ? hi : lo;
      if (p >= 2 && p < 4 && dx + dy === 1) return lo;
    }
  }
  return r[Math.min(i, 4)];
}

// fill pixels from the left up to value (0..1) with a brighter leading edge when partial; len = strip length
function drawFill(c, ox, oy, bar, t, value = 1, len = STRIP.w) {
  const { x: fx, y: fy, h } = STRIP.fill, w = fillWidth(len), n = Math.round(w * value);
  for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) {
    if (x === w - 1 && (y === 0 || y === h - 1)) continue; // rounded end of the cavity
    let k = fillPixel(bar, x, y, t, w);
    if (k && value < 1 && x === n - 1) k = up(k);
    if (k) c.set(ox + fx + x, oy + fy + y, k);
  }
}

// icon socket (same scheme as ui_slot) joined to a recessed track; empty cavity, no fill
function drawStrip(c, ox, oy, bar, t, W = STRIP.w) {
  const { h: H } = STRIP, s = H - 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) {
    if ((x === 0 || x === s) && (y === 0 || y === s)) continue;
    const edge = x === 0 || y === 0 || x === s || y === s;
    c.set(ox + x, oy + y, edge ? 'E' : x === 1 || y === 1 ? 'F' : x === s - 1 || y === s - 1 ? 'H' : 'G');
  }
  for (let x = s + 1; x < W; x++) {
    const end = x === W - 1;
    for (let y = 2; y <= 10; y++) {
      if (end && (y === 2 || y === 10)) continue;
      const k = y === 2 || y === 10 || end ? 'E' : y === 3 ? 'F' : y === 9 || x === W - 2 ? 'H' : y === 4 ? 'A' : y === 8 ? 'I' : 'J';
      c.set(ox + x, oy + y, k);
    }
  }
  c.set(ox + W - 3, oy + 4, 'F'); c.set(ox + W - 3, oy + 8, 'H');
  drawIcon(c, ox + 2, oy + 2, bar, t);
}

// hotbar plate: outline, copper, tan, cream; the bottom edge drops to a dark lip as on the hotbar
function drawPlate(c, x0, y0, w, h) {
  const x1 = x0 + w - 1, y1 = y0 + h - 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = Math.min(x - x0, x1 - x), dy = y - y0, db = y1 - y;
    if (dx === 0 && (dy === 0 || db === 0)) continue;
    const d = Math.min(dx, dy, db);
    let k = d === 0 ? 'A' : d === 1 ? 'B' : d === 2 ? 'C' : 'D';
    if (db === 1 && dx > 0) k = 'I';
    if (db <= 2 && db > 1 && dx > 1) k = 'D';
    c.set(x, y, k);
  }
}

// recessed map window: E ring + slot rim, hole left transparent. hole = { x, y, w, h }
function drawMapFrame(c, x0, y0, w, h, t) {
  const x1 = x0 + w - 1, y1 = y0 + h - 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.min(x - x0, x1 - x, y - y0, y1 - y);
    if (d > 1) { c.px[y][x] = '.'; continue; }
    if (d === 0 && (x === x0 || x === x1) && (y === y0 || y === y1)) continue;
    c.set(x, y, d === 0 ? 'E' : x === x0 + 1 || y === y0 + 1 ? 'F' : 'H');
  }
  // selection-style corner brackets, breathing 1px with a glint running along the arms
  const out = t !== null && t >= T / 2 ? 1 : 0, len = 6;
  [[x0, y0, 1, 1, 0], [x1, y0, -1, 1, 6], [x1, y1, -1, -1, 12], [x0, y1, 1, -1, 18]].forEach(([cx, cy, sx, sy, ph]) => {
    const px = cx - sx * out + sx, py = cy - sy * out + sy;
    const glint = t === null ? -1 : mod(t - ph, T);
    for (let i = 0; i < len; i++) {
      const k = i === 0 || glint === i || glint === i + 1 ? 'K' : 'L';
      c.set(px + sx * i, py + sy, 'A'); c.set(px + sx, py + sy * i, 'A');
      c.set(px + sx * i, py, k); c.set(px, py + sy * i, k);
    }
  });
  // north tab straddling the top edge
  const nx = x0 + (w >> 1) - 4, ny = y0 - 2;
  c.stamp(nx, ny, ['.AAAAAAA.', 'ABBBBBBBA', 'ACDDDDDBA', 'ACDDDDDBA', 'ACDDDDDBA', 'ACDDDDDBA', 'ACDDDDDBA', 'ABIIIIIBA', '.AAAAAAA.']);
  const needle = t !== null && t >= 8 && t < 14 ? 'c' : 'b';
  ['N...N', 'NN..N', 'N.N.N', 'N..NN', 'N...N'].forEach((row, j) => [...row].forEach((k, i) => { if (k === 'N') c.set(nx + 2 + i, ny + 2 + j, needle); }));
}

// sample terrain for previews: meadow, woods, a river and a dirt path
function drawMap(c, x0, y0, w, h, t) {
  const riverX = y => w * 0.68 + Math.sin(y / 9) * 6 + Math.sin(y / 4) * 2;
  const pathY = x => h * 0.62 + Math.sin(x / 11) * 5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = Math.sin(x / 13 + y / 17) + Math.sin(x / 7 - y / 11) * 0.7 + hash(x >> 1, y >> 1, 3) * 0.5;
    let k = n > 1.05 ? '4' : n > 0.55 ? '3' : n > -0.6 ? '2' : '1';
    if (n > 1.05 && hash(x, y, 7) > 0.8) k = '3';
    if (Math.abs(y - pathY(x)) < 1.3) k = hash(x, y, 2) > 0.7 ? '8' : '7';
    const d = Math.abs(x - riverX(y));
    if (d < 5.5) {
      k = d > 4 ? '7' : '5';
      const ripple = t === null ? 0 : t;
      if (d <= 4 && mod(y * 3 + Math.round(x / 2) * 5 - ripple, T) < 2) k = '6';
    }
    if (y === 0 || x === 0) k = k === '6' || k === '5' ? '5' : '4'; // inner shadow, light from top-left
    c.set(x0 + x, y0 + y, k);
  }
  // a boulder cluster and a village marker
  for (const [mx, my] of [[Math.round(w * 0.16), Math.round(h * 0.22)], [Math.round(w * 0.2), Math.round(h * 0.28)]]) {
    c.stamp(x0 + mx, y0 + my, ['.99.', '9998', '.88.']);
  }
  // player: cream arrowhead pulsing a ring on the second half of the loop; quest marker pulses gold
  const px = x0 + Math.round(w * 0.42), py = y0 + Math.round(h * 0.5);
  if (t !== null && t >= 12 && t < 18) {
    const r = t < 15 ? 4 : 5;
    for (let a = 0; a < 24; a++) c.set(px + Math.cos(a * Math.PI / 12) * r, py + Math.sin(a * Math.PI / 12) * r, 'K');
  }
  c.stamp(px - 2, py - 3, ['..A..', '.AKA.', '.AKA.', 'AKKKA', 'AKAKA', '.A.A.']);
  const qx = x0 + Math.round(w * 0.82), qy = y0 + Math.round(h * 0.2), hot = t !== null && t % 12 < 6;
  c.stamp(qx - 2, qy - 2, ['..A..', '.ALA.', 'AL' + (hot ? 'K' : 'L') + 'UA', '.AUA.', '..A..']);
}

module.exports = { T, MS, PAL, RAMP, BARS, STRIP, fillWidth, drawIcon, drawFill, drawStrip, drawPlate, drawMapFrame, drawMap };
