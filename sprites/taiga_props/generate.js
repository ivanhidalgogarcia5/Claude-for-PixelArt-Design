// Taiga props, 32x32 cells, base on rows 29-30 and centred (the game pivots on the feet), sized like the game's
// forest props. One tag per object family (WorldGen1Objects ids in brackets):
// grass [SmallGrass]: moss tuft, horsetail, fallen cones, fern sprout. mushrooms [Mushrooms]: penny bun, pair, chanterelles.
// berries [BerryBush]: bilberry, lingonberry, bilberry with snow. bushes [Bush]: juniper, spruce sapling, fern clump.
// rocks [RockSmall/RockLarge]: mossy stone, snowy stone, mossy boulder. stumps [Stump]: spruce stump, fallen log.
// decor: wood-ant mound.
// Run: node sprites/taiga_props/generate.js
const { Canvas, writeAnim, writePalette, bezier, lit, hash } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  // greens (the taiga trees' spruce greens) and a blue-green for juniper
  O: '0c2220', d: '1f4237', m: '2d5c43', l: '437a50', h: '6a9e5e',
  j: '2c5650', J: '467a6c', i: '6e9f8a',
  // moss tufts, as at the foot of the taiga trees
  T: '1b3226', t: '3a6245', g: '578560',
  // rock
  X: '262a3a', A: 'c3c8d2', a: '9aa0ae', c: '727889', C: '50566a',
  // snow
  W: 'f1f5fb', w: 'cbd9ea', v: 'a3b4cd',
  // wood: outline, bark mid/light/dark, cut face light/mid/ring
  K: '2b1b14', B: '5a3a28', b: '805a3c', n: '41291c', x: 'e6c890', y: 'd0a56a', Y: 'a87a48',
  // penny bun: cap outline, cap hi/mid/dark, stem light/mid/shade
  Z: '3a1d12', q: 'c98a4c', Q: 'a05c30', z: '74391f', s: 'f1e9d4', S: 'cbbf9f', k: '958668',
  // chanterelle
  F: 'f6c046', f: 'dc8c24', E: 'a65a16',
  // bilberry, lingonberry
  u: '4b5db0', U: '2c3570', p: '9eb2ec', R: 'd23c3c', r: '7e1d2a', P: 'f59090',
  // needles and the ant mound
  N: '6b4128', o: '9a6a3c', e: '3e2516',
});

// ---- shared bits ----

// round leafy scale lit from the top-left, rim at the bottom: ramp = [hi, light, mid, dark, rim]
function scale(c, cx, cy, r, [kH, kL, kM, kD, kO], tone = 0) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
    if (d > r) continue;
    const t = tone + (dy > r * 0.2 ? 1 : 0) + (dx - dy > r * 0.8 ? 1 : 0) - (dx + dy < -r * 0.7 ? 1 : 0);
    c.set(x, y, dy > 0 && d > r - 1.1 ? kO : [kH, kL, kM, kD][Math.max(0, Math.min(3, t))]);
  }
}

// rock from lumps [cx, cy, rx, ry]: moss on the upward faces of the lit side, optional snow cap on top
function rock(lumps, { moss = 0.6, snow = 0, seed = 1 } = {}) {
  const c = new Canvas(32, 32);
  for (const [cx, cy, rx, ry] of lumps) c.ellipse(cx, cy, rx, ry, lit(['A', 'a', 'c', 'C']));
  const [bx, by, brx, bry] = lumps[0];
  if (brx > 5) bezier(c, bx + 2, by - bry * 0.3, bx + 4, by + 1, bx + 2, by + bry * 0.7, 'C'); // crack
  c.outline('X');
  // moss creeps down from the top edge, a few px deep, thicker on the left (where it is wetter in the shade of trees)
  for (let x = 0; x < 32; x++) {
    let y = 0; while (y < 32 && c.get(x, y) === '.') y++;
    if (y >= 31 || hash(x, 0, seed) > moss) continue;
    const depth = 2 + Math.floor(hash(x, 1, seed) * 3) + (x < bx ? 1 : 0);
    for (let k = 0; k < depth; k++) {
      const yy = y + k, cur = c.get(x, yy);
      if (cur === '.' || cur === 'C') break;
      c.set(x, yy, k === 0 ? 'O' : k === 1 ? 'h' : k === depth - 1 ? 'm' : 'l');
    }
  }
  if (snow) for (let x = 0; x < 32; x++) {
    let y = 0; while (y < 32 && c.get(x, y) === '.') y++;
    if (y >= 31 || x > bx + brx * 0.7) continue;
    c.set(x, y, 'W'); if (c.get(x, y + 1) !== 'X' && c.get(x, y + 1) !== '.') c.set(x, y + 1, snow > 1 ? 'W' : 'w');
    if (snow > 1 && c.get(x, y + 2) !== '.' && c.get(x, y + 2) !== 'X') c.set(x, y + 2, 'w');
  }
  return c;
}

// one spruce tier (as in sprites/taiga_trees): dome with a scalloped rim, snow on the lit shoulder
function tier(c, { cx, yT, yB, w, p = 4, ramp, snow = 0 }) {
  const [kH, kL, kM, kD, kO] = ramp, H = yB - yT, ks = [kH, kL, kM, kD];
  for (let x = Math.floor(cx - w); x <= cx + w; x++) {
    const nd = (x + 0.5 - cx) / w; if (Math.abs(nd) > 1) continue;
    const ph = (((x - cx + 100 * p + p / 2) % p) + 0.5) / p;
    const top = Math.round(yT + H * (1 - Math.sqrt(1 - nd * nd)) * 0.85), bot = Math.round(yB + 1.2 * Math.sin(Math.PI * ph) - 2.5 * nd ** 4);
    for (let y = top; y <= bot; y++) {
      const fromTop = y - top, db = bot - y;
      const tone = (nd < -0.3 ? 1 : nd < 0.35 ? 2 : 3) - (fromTop < 1 ? 1 : 0) + (db <= 1 && nd > -0.5 ? 1 : 0);
      let k = db === 0 ? kO : ks[Math.max(0, Math.min(3, tone))];
      if (snow && db > 1 && nd < 0.3 && fromTop < snow) k = fromTop === snow - 1 && nd > -0.7 ? 'w' : 'W';
      c.set(x, y, k);
    }
  }
}

// fern frond from the base to the tip, leaflets on both sides shrinking toward the tip
function frond(c, x0, y0, cx, cy, x1, y1, [kL, kM, kD]) {
  const pts = bezier(c, x0, y0, cx, cy, x1, y1);
  pts.forEach(([x, y], i) => {
    const t = i / pts.length, len = Math.round(2.5 * (1 - t) + 0.5);
    if (i % 3 === 0 && i > 1) for (let k = 1; k <= len; k++) { c.set(x - k, y - (k > 1 ? 1 : 0), kL); c.set(x + k, y - (k > 1 ? 1 : 0), kM); }
  });
  pts.forEach(([x, y]) => c.set(x, y, kD));
}

const GREEN = ['h', 'l', 'm', 'd', 'O'];
const out = {};

// ---- grass: small ground cover, as small as the game's small_grass_variants ----
{
  // moss cushions: two small lumpy mounds, brighter than the ground moss so they read on it
  const mo = new Canvas(32, 32);
  for (const [x, y, r] of [[13, 27, 3], [18, 28, 2.4]]) scale(mo, x, y, r, ['h', 'h', 'l', 'm', 'd']);
  for (const [x, y] of [[12, 25], [14, 24], [17, 26]]) mo.set(x, y - 1, 'h');
  mo.outline('O');

  // horsetail: thin upright stems with whorls of short side shoots
  const ho = new Canvas(32, 32);
  for (const [x, top, lean] of [[13, 19, -1], [16, 16, 0], [19, 20, 1]]) {
    for (let y = top; y <= 29; y++) ho.set(x + (y < top + 4 ? lean : 0), y, y < top + 2 ? 'h' : 'l');
    for (let y = top + 3; y <= 26; y += 3) { ho.set(x - 1, y, 'l'); ho.set(x + 1, y, 'm'); ho.set(x - 2, y - 1, 'h'); ho.set(x + 2, y - 1, 'l'); }
  }
  ho.outline('O');

  // two fallen spruce cones on a little needle litter
  const co = new Canvas(32, 32);
  for (const [x0, x1, y] of [[9, 23, 29], [11, 20, 28]]) for (let x = x0; x <= x1; x++) if (hash(x, y, 4) < 0.6) co.set(x, y, hash(x, y, 5) < 0.5 ? 'N' : 'o');
  for (const [cx, cy] of [[13, 26], [19, 27]]) {
    co.ellipse(cx, cy, 3.5, 1.8, (dx, dy, x, y) => ((x + y) % 2 ? (dy < 0 ? 'o' : 'N') : dy < 0 ? 'y' : 'o'));
  }
  co.set(17, 26, 'n'); co.set(10, 25, 'n');
  co.outline('K', ['o', 'N', 'y', 'n']);

  // fern sprout: two short fronds and a fiddlehead
  const sp = new Canvas(32, 32);
  frond(sp, 15, 29, 12, 24, 10, 21, ['h', 'l', 'm']);
  frond(sp, 17, 29, 20, 25, 22, 22, ['h', 'l', 'm']);
  bezier(sp, 16, 29, 16, 25, 16, 22, 'l'); sp.stamp(15, 19, ['.hh', 'h.l', '.ll']);
  sp.outline('O');

  out.grass = [mo, ho, co, sp];
}

// ---- mushrooms: penny buns (brown cap, fat pale stem) and orange chanterelles ----
{
  function bolete(c, cx, by, r, stemH) {
    const sy = by - stemH;
    for (let y = sy; y <= by; y++) {
      const half = Math.round(r * 0.45 + (y - sy) / stemH * r * 0.25); // stem bulges toward the foot
      for (let x = cx - half; x <= cx + half; x++) c.set(x, y, x <= cx - half + 1 ? 's' : x >= cx + half - 1 ? 'k' : 'S');
    }
    c.ellipse(cx, sy, r, r * 0.75, (dx, dy) => (dy > 0.45 ? 'Y' : lit(['q', 'q', 'Q', 'z'], -0.1)(dx, dy * 1.2)));
    for (let x = cx - r + 1; x <= cx + r - 1; x++) if (c.get(x, sy + Math.floor(r * 0.75) - 1) === 'Y') c.set(x, sy + Math.floor(r * 0.75), 'k');
    c.set(cx - Math.round(r * 0.4), sy - Math.round(r * 0.45), 's'); // glint
  }
  const one = new Canvas(32, 32); bolete(one, 16, 29, 5.5, 6); one.outline('Z');
  const two = new Canvas(32, 32); bolete(two, 19, 29, 3.5, 4); bolete(two, 13, 29, 5, 6); two.outline('Z');

  // chanterelles: small funnels with wavy rims
  // each funnel drawn and outlined on its own, back to front, so they stay separate
  const ch = new Canvas(32, 32);
  for (const [cx, by, w, hgt] of [[17, 27, 3, 7], [11, 28, 2, 5], [21, 29, 2, 5], [14, 30, 2, 6]]) {
    const f1 = new Canvas(32, 32);
    for (let y = by - hgt; y <= by; y++) {
      const f = (by - y) / hgt, half = Math.round(f > 0.6 ? w * (f - 0.2) / 0.8 : 0.6);
      for (let x = cx - half; x <= cx + half; x++) f1.set(x, y, y <= by - hgt + 1 ? (x < cx ? 'F' : x > cx + 1 ? 'E' : 'f') : x <= cx - half + (half > 1 ? 1 : 0) ? 'F' : x >= cx + half - 1 && half > 1 ? 'E' : 'f');
    }
    f1.set(cx - w, by - hgt - 1, 'F'); f1.set(cx + w, by - hgt + 1, 'E'); // wavy rim
    f1.outline('Z');
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (f1.get(x, y) !== '.') ch.set(x, y, f1.get(x, y));
  }
  out.mushrooms = [one, two, ch];
}

// ---- berries: low bilberry and lingonberry bushes ----
{
  const LEAF = ['h', 'l', 'm', 'd', 'O'];
  const bil = new Canvas(32, 32);
  for (const [x, y, r, tone] of [[16, 17, 3.4, 0], [11, 20, 3.6, 0], [21, 20, 3.6, 1], [8, 25, 3.4, 0], [15, 23, 4, 0], [24, 25, 3.4, 1], [12, 27, 3.2, 1], [19, 27, 3.4, 1]])
    scale(bil, x, y, r, LEAF, tone);
  bil.outline('O');
  for (const [x, y] of [[10, 19], [15, 16], [20, 21], [8, 24], [14, 23], [23, 25], [18, 26], [12, 27]]) {
    bil.set(x, y, 'u'); bil.set(x + 1, y, 'u'); bil.set(x, y + 1, 'U'); bil.set(x + 1, y + 1, 'U'); bil.set(x, y, 'p');
  }

  const lin = new Canvas(32, 32);
  for (const [x, y, r, tone] of [[12, 24, 3.2, 0], [17, 22, 3.4, 0], [22, 25, 3, 1], [15, 27, 3.2, 1], [9, 27, 2.6, 1], [20, 28, 2.6, 1]])
    scale(lin, x, y, r, ['l', 'm', 'd', 'd', 'O'], tone);
  lin.outline('O');
  for (const [x, y] of [[11, 22], [16, 21], [18, 23], [21, 25], [13, 26], [9, 26], [17, 27]]) {
    lin.set(x, y, 'R'); lin.set(x + 1, y, 'R'); lin.set(x, y + 1, 'r'); lin.set(x + 1, y + 1, 'r'); lin.set(x, y, 'P');
  }

  // bilberry with a crust of snow on top
  const sno = new Canvas(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) sno.set(x, y, bil.get(x, y));
  for (let x = 0; x < 32; x++) {
    let y = 0; while (y < 32 && sno.get(x, y) === '.') y++;
    if (y >= 31 || x > 24) continue;
    sno.set(x, y, 'W'); if (sno.get(x, y + 1) !== 'O') sno.set(x, y + 1, x < 14 ? 'W' : 'w');
    if (x < 12 && sno.get(x, y + 2) !== 'O') sno.set(x, y + 2, 'w');
  }
  out.berries = [bil, lin, sno];
}

// ---- bushes: juniper, a young spruce, a fern clump ----
{
  // juniper: blue-green, upright and ragged, with spiky tips poking out of the outline
  const ju = new Canvas(32, 32);
  const JUN = ['i', 'J', 'j', 'd', 'O'];
  for (const [x, y, r, tone] of [[15, 13, 3.2, 0], [12, 17, 3.6, 0], [19, 16, 3.4, 1], [10, 22, 3.8, 0], [16, 21, 4.2, 0], [22, 21, 3.6, 1], [12, 27, 3.4, 1], [19, 27, 3.6, 1], [25, 26, 2.6, 2], [7, 26, 2.6, 1]])
    scale(ju, x, y, r, JUN, tone);
  for (const [x, y] of [[14, 9], [8, 18], [24, 17], [5, 24], [27, 23], [17, 11]]) { ju.set(x, y, 'J'); ju.set(x + (x < 16 ? 1 : -1), y + 1, 'j'); }
  ju.outline('O');
  for (const [x, y] of [[13, 20], [18, 24], [11, 25]]) ju.set(x, y, 'U'); // a few dark blue berries

  // spruce sapling with snow on its shoulders
  const sa = new Canvas(32, 32);
  for (let y = 24; y <= 29; y++) { sa.set(15, y, 'b'); sa.set(16, y, 'B'); }
  for (const [yT, yB, w] of [[17, 26, 9], [12, 21, 7], [7, 15, 5], [3, 9, 3]]) tier(sa, { cx: 16, yT, yB, w, ramp: GREEN, snow: 2 });
  sa.outline('O');
  sa.set(15, 30, 'K'); sa.set(16, 30, 'K');

  // fern clump: arching fronds, the far ones darker
  const fe = new Canvas(32, 32);
  for (const [x1, y1, cx, cy, ramp] of [
    [9, 12, 11, 16, ['l', 'm', 'd']], [23, 12, 21, 15, ['l', 'm', 'd']],
    [4, 21, 8, 16, ['h', 'l', 'm']], [28, 20, 24, 15, ['h', 'l', 'm']], [15, 10, 14, 18, ['h', 'l', 'm']],
  ]) frond(fe, 16, 29, cx, cy, x1, y1, ramp);
  fe.outline('O');
  out.bushes = [ju, sa, fe];
}

// ---- rocks: mossy small stone, snowy small stone, big mossy boulder with a snow cap ----
out.rocks = [
  rock([[16, 27, 4.5, 2.8], [19, 28, 2.5, 1.8]], { seed: 1, moss: 0.7 }),
  rock([[15, 27, 5, 3], [20, 28, 3, 2]], { seed: 2, moss: 0.2, snow: 1 }),
  rock([[14, 21, 9.5, 7.5], [22, 25, 6, 4.5], [8, 26, 5, 3]], { seed: 3, moss: 0.85, snow: 1 }),
];

// ---- stumps: a sawn spruce stump with moss and snow, and a mossy fallen log ----
{
  const st = new Canvas(32, 32);
  // flared roots, then the trunk cylinder, then the cut face on top
  for (const [x0, x1] of [[7, 12], [20, 25]]) for (let x = x0; x <= x1; x++) {
    const y = 29 - Math.round(Math.abs(x - (x0 < 16 ? x0 : x1)) * 0.5) * 0 - (x0 < 16 ? Math.round((x - x0) * 0.6) : Math.round((x1 - x) * 0.6));
    for (let yy = y; yy <= 29; yy++) st.set(x, yy, x0 < 16 ? 'b' : 'n');
  }
  for (let x = 9; x <= 23; x++) for (let y = 15; y <= 29; y++) st.set(x, y, x <= 10 ? 'b' : x >= 20 ? 'n' : (x + Math.floor(y / 3)) % 5 === 0 ? 'n' : 'B');
  st.ellipse(16, 15, 7.5, 3.4, (dx, dy) => { const r = Math.hypot(dx, dy); return r > 0.82 ? 'Y' : r > 0.55 && r < 0.68 ? 'y' : r < 0.18 ? 'Y' : 'x'; });
  // moss on the lit side of the trunk, snow resting on the left of the cut face
  for (let y = 19; y <= 29; y++) for (let x = 9; x <= 12; x++) if (hash(x, y, 7) < 0.55 - (x - 9) * 0.12) st.set(x, y, hash(x, y, 8) < 0.5 ? 'g' : 't');
  st.ellipse(13, 14.5, 4.2, 2, (dx, dy) => (dy > 0.3 ? 'w' : 'W'));
  st.outline('K');

  // fallen log lying across the cell, its cut end facing the viewer on the right
  const lg = new Canvas(32, 32);
  for (let x = 3; x <= 24; x++) {
    const yc = 24 - Math.round((x - 3) * 0.12);
    for (let y = yc - 4; y <= yc + 4; y++) lg.set(x, y, y <= yc - 3 ? 'b' : y >= yc + 3 ? 'n' : (x * 3 + y) % 7 === 0 ? 'n' : 'B');
  }
  lg.ellipse(25, 21.5, 3.2, 4.6, (dx, dy) => { const r = Math.hypot(dx, dy); return r > 0.78 ? 'Y' : r > 0.4 && r < 0.55 ? 'y' : 'x'; });
  for (let x = 3; x <= 22; x++) { // moss and snow along the top
    const yc = 24 - Math.round((x - 3) * 0.12) - 4;
    lg.set(x, yc, hash(x, 0, 9) < 0.35 ? 'W' : 'T'); if (hash(x, 1, 9) < 0.6) lg.set(x, yc + 1, hash(x, 2, 9) < 0.5 ? 'g' : 't');
  }
  for (const [x, y] of [[7, 26], [14, 27], [19, 25]]) { lg.set(x, y, 'K'); lg.set(x + 1, y, 'n'); } // bark cracks
  lg.outline('K');
  for (const [x, y] of [[3, 29], [13, 29]]) lg.stamp(x, y - 2, ['.T..T.', 'TgT.Tg', 'TtgTtT']); // moss at its foot
  out.stumps = [st, lg];
}

// ---- decor: wood-ant mound of needles and twigs ----
{
  const an = new Canvas(32, 32);
  an.ellipse(16, 29, 11, 10, (dx, dy, x, y) => {
    if (dy > 0) return null;
    const s = dx * 0.6 + dy * 0.8, h = hash(x, y, 12);
    const base = s < -0.75 ? 'y' : s < -0.2 ? 'o' : s < 0.4 ? 'N' : 'n';
    return h < 0.18 ? (base === 'y' ? 'o' : 'n') : h < 0.26 ? 'e' : base;
  });
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (an.px[y][x] === null) an.px[y][x] = '.';
  for (const [x0, y0, x1, y1] of [[9, 25, 13, 23], [18, 21, 22, 22], [12, 19, 15, 20], [20, 26, 23, 24]]) an.line(x0, y0, x1, y1, 'Y'); // twigs
  for (const [x, y] of [[14, 22], [19, 24], [11, 27], [17, 18], [23, 27]]) an.set(x, y, 'e'); // ants
  an.outline('e');
  for (const [x, y] of [[4, 28], [24, 28]]) an.stamp(x, y - 1, ['.T..T.', 'TgT.Tg', 'TtgTtT']);
  out.decor = [an];
}

for (const [name, frames] of Object.entries(out)) writeAnim(DIR, name, frames.map(canvas => ({ ms: 1000, canvas })));
