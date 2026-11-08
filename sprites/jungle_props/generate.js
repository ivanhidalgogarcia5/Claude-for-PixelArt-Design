// Jungle props, 32x32 cells, one tag per object family (WorldGen1Objects ids in brackets):
//   grass [SmallGrass]: seedlings, creeping peperomia, fern sprout, broadleaf sprigs.
//   tallgrass [TallGrass]: fern, elephant ear, wild ginger, calathea.
//   bushes [Bush]: glossy shrub, monstera, palm sapling.
//   flowers [Flowers]: heliconia, bromeliad, anthurium.
//   berries [BerryBush]: coffee shrub, purple berry shrub.
//   mushrooms [ForestMushrooms]: orange cluster, yellow parasols, shelf fungi on a rotten log.
//   rocks [RockSmall/RockLarge]: mossy stones, mossy boulder, carved ruin block.
//   stumps [Stump]: fallen log, buttress stump.
//
// They grow out of the floor instead of standing on it: nothing has an outline where it meets the ground. Stems and
// trunks fade into a contact shadow painted in the jungle tile's own shade steps (../jungle_common.js), heavier on the
// right because the light comes from the top-left; rocks and logs sink into a skirt of the tile's top colour with the
// floor's tiny sprouts over their foot. Everything stays inside the tile's top diamond and keeps a pixel on row 31, so
// the game's pivot (4 px above the lowest pixel) puts row 28 on the centre of the tile.
// Run: node sprites/jungle_props/generate.js
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const { FEET, onTile, PALETTE, makeKit } = require('../jungle_common');
const DIR = __dirname;

writePalette(DIR, PALETTE);

const { LIGHT, curve, clamp, blank, leaf, put, lay, stem, scale, shadow, rootIn, sprouts, anchor, sink,
  lance, paddle, ovate, heart, thin, LEAF, LIME, TEAL, FERN, frond, foliage } = makeKit(32);

const out = {};

// ================================================================ grass [SmallGrass]
{
  // seedlings: three sprouts, two rounded leaves each
  const se = blank();
  for (const [x, y, h, s] of [[12, 28, 5, 1], [18, 27, 7, 2], [21, 29, 4, 3]]) {
    stem(se, x, y, x, y - h / 2, x + (s === 2 ? 1 : 0), y - h, 'g', 'n');
    const tx = x + (s === 2 ? 1 : 0), ty = y - h;
    put(se, leaf(tx, ty, tx - 2, ty - 2, tx - 4, ty - 1, ovate(0.9), LIME), 'O', 'n');
    put(se, leaf(tx + 1, ty, tx + 3, ty - 2, tx + 5, ty - 1, ovate(0.9), LIME, { tone: 1 }), 'O', 'n');
  }
  shadow(se, 16, 7, 1); rootIn(se, 10, 23); sprouts(se, [[8, 30], [23, 31]]);

  // creeping peperomia: a low mound of small round leaves hugging the floor
  const pe = blank();
  for (const [x, y, r, tone] of [[11, 26, 2.3, 1], [15, 24, 2.6, 0], [20, 25, 2.4, 0], [8, 28, 2.1, 1], [13, 28, 2.5, 0], [18, 28, 2.5, 1], [23, 28, 2.1, 1], [16, 26, 2.4, 0]])
    put(pe, (() => { const s = blank(); scale(s, x, y, r, LIME, tone); return s; })(), 'O', 'n');
  shadow(pe, 16, 9, 2); sprouts(pe, [[5, 30], [25, 31]]);

  // fern sprout: three short fronds and an uncurling fiddlehead
  const fs = blank();
  put(fs, frond(15, 28, 12, 22, 7, 20, LIME, { len: 2, tone: 1 }), 'O', 'n');
  put(fs, frond(17, 28, 21, 22, 25, 19, LIME, { len: 2, tone: 1 }), 'O', 'n');
  put(fs, frond(16, 28, 14, 21, 12, 15, LIME, { len: 2 }), 'O', 'n');
  stem(fs, 17, 28, 18, 23, 19, 20, 'F', 'g'); fs.stamp(18, 17, ['.ff', 'f.F', '.FF']); fs.outline('O', ['f', 'F']);
  shadow(fs, 16, 6, 3); rootIn(fs, 13, 20); sprouts(fs, [[9, 30], [21, 30]]);

  // broadleaf sprigs: low pointed leaves fanning out from one point, the jungle's own grass
  const sp = blank();
  for (const [x1, y1, cx, cy, W, tone] of [[6, 20, 10, 20, 0.9, 1], [26, 19, 21, 19, 0.9, 1], [12, 14, 13, 20, 0.9, 1], [21, 15, 19, 20, 0.9, 0], [4, 26, 9, 24, 0.8, 0], [28, 26, 23, 24, 0.8, 0], [16, 16, 16, 22, 1, 0]])
    put(sp, leaf(16, 28, cx, cy, x1, y1, lance(W), LEAF, { tone }), 'O', 'E');
  shadow(sp, 16, 8, 4); rootIn(sp, 14, 18); sprouts(sp, [[12, 30], [18, 31]]);

  out.grass = [se, pe, fs, sp];
}

// ================================================================ tallgrass [TallGrass]
{
  // big fern: arching fronds fanning out of one crown, the far ones darker, tips drooping
  const fe = blank();
  for (const [x1, y1, cx, cy, tone, len] of [
    [10, 5, 11, 12, 1, 3], [22, 4, 20, 11, 1, 3],
    [2, 12, 5, 7, 0, 3], [30, 11, 26, 6, 0, 3],
    [2, 24, 3, 15, 0, 3], [30, 23, 29, 14, 0, 3],
    [10, 27, 8, 19, 0, 2], [22, 27, 24, 19, 0, 2],
  ]) lay(fe, frond(16, 28, cx, cy, x1, y1, FERN, { len, tone }));
  foliage(fe, 'O', 'E');
  shadow(fe, 16, 9, 5); rootIn(fe, 13, 19); sprouts(fe, [[10, 30], [19, 31]]);

  // elephant ear: big arrow-heart leaves on thick stalks, hanging outward
  const ee = blank();
  for (const [x0, cx, cy, x1, y1] of [[15, 12, 20, 10, 12], [17, 20, 19, 22, 10], [16, 17, 24, 16, 17], [16, 15, 16, 15, 9]]) {
    stem(ee, x0, 28, cx, cy, x1, y1, 'k', 'K'); stem(ee, x0 + 1, 28, cx + 1, cy, x1 + 1, y1, 'K', 'Z');
  }
  put(ee, leaf(15, 9, 14, 5, 12, 2, heart(2.4), TEAL, { tone: 1, vein: 'J' }), 'O', 'Z');
  put(ee, leaf(10, 11, 5, 11, 2, 20, heart(5), TEAL, { tone: 1, vein: 'j' }), 'O', 'Z');
  put(ee, leaf(22, 9, 27, 9, 30, 18, heart(5), TEAL, { vein: 'j' }), 'O', 'Z');
  put(ee, leaf(16, 17, 20, 19, 21, 27, heart(4.4), TEAL, { vein: 'j' }), 'O', 'Z');
  shadow(ee, 16, 9, 6); rootIn(ee, 14, 18, 2); sprouts(ee, [[10, 30], [12, 28]]);

  // jungle broadgrass: long lance blades arching out of one tussock and crossing each other
  const gi = blank();
  for (const [x1, y1, cx, cy, W, tone] of [
    [10, 4, 13, 10, 1.1, 1], [23, 3, 19, 9, 1.1, 1], [16, 2, 16, 12, 1, 1],
    [3, 11, 9, 9, 1.2, 0], [29, 10, 23, 8, 1.2, 0],
    [2, 23, 5, 10, 1.2, 0], [30, 22, 27, 9, 1.2, 0],
    [8, 27, 10, 18, 1.1, 0], [24, 27, 22, 18, 1.1, 0],
  ]) put(gi, leaf(16, 28, cx, cy, x1, y1, lance(W), LEAF, { tone, vein: tone ? null : 'L' }), 'O', 'E');
  shadow(gi, 16, 9, 7); rootIn(gi, 10, 23, 2); sprouts(gi, [[14, 30], [7, 29]]);

  // calathea: upright oval leaves with dark feathered bands, one showing its purple underside
  const ca = blank();
  for (const [x1, y1, cx, cy, W, tone, under] of [
    [9, 8, 12, 17, 2.4, 1, false], [23, 7, 20, 16, 2.4, 1, true], [16, 5, 16, 16, 2.6, 0, false],
    [5, 16, 9, 20, 2.2, 0, false], [27, 15, 23, 20, 2.2, 0, true], [12, 15, 14, 22, 2.3, 0, false],
  ]) put(ca, leaf(16, 28, cx, cy, x1, y1, ovate(W), TEAL, { tone, stripes: 'K', under: under ? ['P', 'Q'] : null }), 'O', 'Z');
  shadow(ca, 16, 8, 8); rootIn(ca, 14, 18, 2); sprouts(ca, [[9, 30], [20, 31]]);

  out.tallgrass = [fe, ee, gi, ca];
}

// ================================================================ bushes [Bush]
{
  // glossy shrub: overlapping leaf clusters, pointed leaves breaking the silhouette, specular dots
  const sh = blank();
  // pointed leaves sticking out of the silhouette, behind the clusters
  for (const [x0, y0, x1, y1] of [[13, 9, 10, 3], [19, 9, 23, 3], [16, 8, 16, 2], [6, 17, 1, 13], [26, 16, 31, 12], [6, 23, 1, 22], [26, 22, 31, 22]])
    lay(sh, leaf(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2 - 1, x1, y1, lance(0.9), LEAF, { tone: 1 }));
  for (const [x, y, r, tone] of [[16, 10, 3.6, 0], [11, 12, 3.8, 0], [21, 12, 3.8, 1], [7, 18, 3.8, 0], [13, 17, 4, 0], [19, 17, 4, 0], [25, 18, 3.8, 1], [10, 23, 4, 1], [16, 22, 4.2, 0], [22, 23, 4, 1], [6, 26, 2.8, 1], [26, 26, 2.8, 2]])
    scale(sh, x, y, r, LEAF, tone, 'E');
  // single leaves drawn into each cluster: a lit edge and a dark notch, so it reads as foliage, not as balls
  for (const [x, y] of [[14, 8], [9, 11], [19, 11], [5, 17], [11, 16], [17, 16], [23, 17], [8, 22], [14, 21], [20, 22]]) {
    sh.set(x, y, 'H'); sh.set(x + 1, y, 'L'); sh.set(x + 2, y + 1, 'D'); sh.set(x - 1, y + 1, 'L');
  }
  foliage(sh, 'O', 'E');
  shadow(sh, 16, 11, 9); rootIn(sh, 9, 23); sprouts(sh, [[6, 30], [21, 31]]);

  // monstera: four big split leaves at different angles, slits shown as dark cuts
  const mo = blank();
  stem(mo, 15, 28, 11, 22, 9, 15, 'D', 'E'); stem(mo, 17, 28, 21, 21, 23, 14, 'D', 'E'); stem(mo, 16, 28, 16, 22, 15, 19, 'M', 'E');
  const monLeaf = (x0, y0, cx, cy, x1, y1, W, tone, seed) => {
    const l = leaf(x0, y0, cx, cy, x1, y1, ovate(W), LEAF, { tone, vein: 'D' });
    const pts = curve(x0, y0, cx, cy, x1, y1, 40);
    for (const t of [0.3, 0.5, 0.7]) for (const side of [-1, 1]) { // slits from the edge toward the midrib
      const p = pts[Math.round(t * 40)], hw = W * 0.9;
      for (let s = hw * 0.4; s <= hw + 1; s += 0.5) { const X = Math.floor(p.x + p.nx * s * side + p.tx * (s - hw * 0.4) * 0.5), Y = Math.floor(p.y + p.ny * s * side + p.ty * (s - hw * 0.4) * 0.5); if (l.get(X, Y) !== '.') l.set(X, Y, 'E'); }
    }
    return l;
  };
  put(mo, monLeaf(9, 15, 3, 10, 3, 3, 4.2, 1, 1), 'O', 'E');
  put(mo, monLeaf(23, 14, 29, 9, 29, 3, 4.2, 1, 2), 'O', 'E');
  put(mo, monLeaf(10, 18, 5, 21, 3, 27, 3.6, 0, 3), 'O', 'E');
  put(mo, monLeaf(15, 19, 17, 12, 17, 5, 4.2, 0, 4), 'O', 'E');
  put(mo, monLeaf(22, 19, 27, 22, 28, 27, 3.6, 0, 5), 'O', 'E');
  shadow(mo, 16, 11, 10); rootIn(mo, 13, 19, 2); sprouts(mo, [[12, 30], [18, 31]]);

  // palm sapling: a short ringed trunk and arching feather fronds with drooping leaflets
  const pa = blank();
  for (let y = 20; y <= 28; y++) for (let x = 15; x <= 17; x++) pa.set(x, y, x === 15 ? 'c' : x === 17 ? 'd' : (y % 3 === 0 ? 'd' : 'C'));
  pa.outline('W', ['c', 'C', 'd']);
  const crown = blank();
  for (const [x1, y1, cx, cy, tone] of [[8, 5, 11, 5, 1], [24, 4, 21, 4, 1], [1, 16, 5, 8, 0], [31, 15, 27, 7, 0], [6, 26, 5, 18, 0], [26, 26, 27, 18, 0]])
    lay(crown, frond(16, 19, cx, cy, x1, y1, LIME, { len: 3, tone, gap: 2, droop: 1.1 }));
  foliage(crown, 'O', 'n');
  lay(pa, crown);
  shadow(pa, 16, 10, 11); rootIn(pa, 15, 17, 2); sprouts(pa, [[11, 30], [18, 31], [20, 29]]);

  out.bushes = [sh, mo, pa];
}

// ================================================================ flowers [Flowers]
{
  // heliconia: paddle leaves behind an upright zigzag of red boat-shaped bracts with yellow lips
  const he = blank();
  put(he, leaf(14, 28, 9, 18, 6, 6, paddle(2.2), LEAF, { tone: 1, vein: 'D' }), 'O', 'E');
  put(he, leaf(18, 28, 24, 19, 26, 8, paddle(2.2), LEAF, { tone: 1, vein: 'D' }), 'O', 'E');
  put(he, leaf(15, 28, 7, 24, 3, 18, paddle(1.8), LEAF, { vein: 'D' }), 'O', 'E');
  const st = blank(); stem(st, 16, 28, 16, 18, 17, 7, 'g', 'n', 0.6);
  for (const [j, y] of [[0, 9], [1, 12], [2, 15], [3, 18]]) {
    const side = j % 2 ? 1 : -1, x = 16 + (j > 1 ? 0 : 1);
    const br = side < 0 ? ['y.....', 'rrRR..', '.qRRR.', '...qq.'] : ['.....y', '..RRrr', '.RRRq.', '.qq...'];
    st.stamp(side < 0 ? x - 5 : x, y - 1, br);
  }
  put(he, st, 'O', 'E', ['r', 'R', 'q', 'y']);
  shadow(he, 16, 9, 12); rootIn(he, 12, 20, 2); sprouts(he, [[9, 30], [19, 31]]);

  // bromeliad: a rosette of stiff strap leaves arching out, pink bracts in its heart
  const br = blank();
  for (const [x1, y1, cx, cy, tone] of [[8, 13, 12, 15, 1], [24, 12, 20, 14, 1], [16, 10, 16, 16, 1], [3, 20, 8, 15, 0], [29, 20, 24, 15, 0], [5, 27, 7, 21, 0], [27, 27, 25, 21, 0], [11, 18, 12, 20, 0], [21, 18, 20, 20, 0]])
    put(br, leaf(16, 25, cx, cy, x1, y1, lance(1.1), LEAF, { tone, vein: 'L' }), 'O', 'E');
  br.stamp(12, 15, ['...p...', '..p&p..', '.p&&&%.', 'pp&&%%%', '.&&%%%.', '..&%%..', '...%...']);
  br.stamp(14, 12, ['.p.', 'p&%', '.%.']);
  br.outline('O', ['p', '&', '%']);
  for (let x = 10; x <= 22; x++) for (let y = 24; y <= 28; y++) if (br.get(x, y) !== '.' && y >= 26) br.set(x, y, y === 28 ? 'x' : 'E');
  shadow(br, 16, 10, 13); sprouts(br, [[10, 30], [20, 31]]);

  // anthurium: dark glossy heart leaves and two red spathes on taller stalks, each with a yellow spadix
  const an = blank();
  stem(an, 15, 28, 12, 22, 10, 16, 'D', 'E'); stem(an, 17, 28, 20, 22, 22, 15, 'D', 'E');
  put(an, leaf(10, 15, 4, 16, 3, 25, heart(3.2), LEAF, { tone: 1, vein: 'L' }), 'O', 'E');
  put(an, leaf(22, 14, 28, 15, 29, 24, heart(3.2), LEAF, { tone: 1, vein: 'L' }), 'O', 'E');
  put(an, leaf(16, 22, 11, 24, 9, 29, heart(2.6), LEAF, { vein: 'L' }), 'O', 'E');
  stem(an, 16, 28, 15, 16, 12, 11, 'g', 'n'); stem(an, 16, 28, 18, 18, 21, 13, 'g', 'n');
  // spathe: a glossy red heart facing the viewer, its yellow spadix pointing up and out
  const spathe = (x, y, flip) => {
    const s = blank();
    const rows = ['.rr.RR.', 'rirRRRq', 'rrRRRRq', '.RRRRq.', '..RRq..', '...q...'];
    s.stamp(x, y, flip ? rows.map(r => [...r].reverse().join('').replace(/r/g, '1').replace(/q/g, 'r').replace(/1/g, 'q')) : rows);
    const sx = x + 3, d = flip ? 1 : -1;
    s.set(sx, y + 1, 'Y'); s.set(sx, y, 'y'); s.set(sx + d, y - 1, 'y');
    return s;
  };
  put(an, spathe(9, 7, false), 'O', 'q'); put(an, spathe(18, 9, true), 'O', 'q');
  shadow(an, 16, 9, 14); rootIn(an, 13, 19, 2); sprouts(an, [[19, 30], [8, 31]]);

  out.flowers = [he, br, an];
}

// ================================================================ berries [BerryBush]
{
  // coffee shrub: arching branches with pairs of glossy leaves and red cherries at the nodes
  const co = blank();
  const branches = [[16, 28, 10, 18, 4, 9], [16, 28, 22, 17, 28, 9], [16, 28, 15, 15, 17, 4]];
  for (const b of branches) stem(co, ...b, 'C', 'd', 0.4);
  for (const [x0, y0, cx, cy, x1, y1] of branches) {
    for (const t of [0.35, 0.55, 0.75, 0.95]) {
      const p = curve(x0, y0, cx, cy, x1, y1, 20)[Math.round(t * 20)];
      for (const side of [-1, 1]) {
        const ex = p.x + p.nx * side * 4 + p.tx * 1.5, ey = p.y + p.ny * side * 4 + p.ty * 1.5 + 1;
        put(co, leaf(p.x, p.y, (p.x + ex) / 2, (p.y + ey) / 2 - 1, ex, ey, lance(1), LEAF, { tone: t < 0.5 ? 1 : 0 }), 'O', 'E');
      }
    }
  }
  for (const [x0, y0, cx, cy, x1, y1] of branches) for (const t of [0.45, 0.65, 0.85]) {
    const p = curve(x0, y0, cx, cy, x1, y1, 20)[Math.round(t * 20)], x = Math.floor(p.x), y = Math.floor(p.y);
    co.stamp(x - 1, y, ['rR', 'Rq']); co.set(x - 1, y, 'i'); co.stamp(x + 1, y + 1, ['R', 'q']);
  }
  shadow(co, 16, 10, 15); rootIn(co, 14, 18, 2); sprouts(co, [[10, 30], [20, 31]]);

  // purple berry shrub: a low leafy dome with drooping grape-like bunches
  const pu = blank();
  for (const [x, y, r, tone] of [[16, 13, 4.4, 0], [10, 17, 4.4, 0], [22, 17, 4.4, 1], [6, 23, 3.8, 0], [16, 20, 5, 0], [26, 23, 3.8, 1], [11, 25, 4, 1], [21, 25, 4, 1]]) {
    const s = blank(); scale(s, x, y, r, LEAF, tone); put(pu, s, 'O', 'E');
  }
  for (const [x, y] of [[9, 18], [18, 15], [22, 21], [13, 23], [5, 24], [25, 25]]) {
    const s = blank(); s.stamp(x, y, ['bBB', 'BB#', '.B#', '.#.']); s.set(x, y, 'b'); put(pu, s, 'O', '#');
  }
  shadow(pu, 16, 11, 16); rootIn(pu, 9, 23); sprouts(pu, [[8, 30], [22, 31]]);

  out.berries = [co, pu];
}

// ================================================================ mushrooms [ForestMushrooms]
{
  // orange cluster: little domed caps on thin pale stems, the tallest at the back
  const oc = blank();
  for (const [x, foot, h, r] of [[14, 26, 8, 3.2], [19, 27, 6, 2.6], [10, 28, 5, 2.4], [17, 29, 4, 2.2], [22, 29, 3, 1.8]]) {
    const m = blank();
    for (let y = foot - h; y <= foot; y++) { m.set(x, y, 's'); if (r > 2.5) m.set(x + 1, y, 'S'); }
    const cy = foot - h;
    for (let yy = Math.floor(cy - r * 0.8); yy <= cy + 1; yy++) for (let xx = Math.floor(x - r); xx <= x + r + 1; xx++) {
      const dx = (xx + 0.5 - x - 0.5) / r, dy = (yy + 0.5 - cy - 0.5) / (r * 0.8);
      if (dy > 0.6 || dx * dx + dy * dy > 1) continue;
      const sh = dx * 0.6 + dy * 0.8;
      m.set(xx, yy, dy > 0.3 ? '=' : sh < -0.5 ? 'o' : sh < 0.2 ? '+' : '=');
    }
    m.set(Math.floor(x - r * 0.4), Math.floor(cy - r * 0.45), 's');
    put(oc, m, 'O', '=');
  }
  shadow(oc, 16, 7, 17); rootIn(oc, 9, 24); sprouts(oc, [[7, 30], [12, 31]]);

  // yellow parasols: tall slender stems with bell caps and a darker knob on top, and one closed bud
  const vl = blank();
  for (const [x, top, cap, wide] of [
    [14, 13, ['...Y...', '..yYY..', '.yyYY~.', 'yyyYY~~', '.^^^^^.'], true],
    [20, 17, ['..Y..', '.yY~.', 'yyY~~', '.^^^.'], true],
    [10, 22, ['.Y.', 'yY~', 'yY~', '.^.'], false],
  ]) {
    const m = blank(), half = cap[0].length >> 1;
    for (let y = top + cap.length - 1; y <= 28; y++) { m.set(x, y, 's'); if (wide) m.set(x + 1, y, y > 26 ? 's' : 'S'); }
    m.stamp(x - half + (wide ? 1 : 0), top, cap);
    put(vl, m, 'O', '^');
  }
  shadow(vl, 16, 7, 18); rootIn(vl, 9, 22); sprouts(vl, [[6, 30], [17, 31]]);

  // shelf fungi on a rotten log stub, moss on its top
  const sf = blank();
  for (let y = 18; y <= 28; y++) for (let x = 11; x <= 21; x++) sf.set(x, y, x <= 12 ? 'c' : x >= 20 ? 'd' : (x + y) % 4 === 0 ? 'd' : 'C');
  sf.ellipse(16.5, 18, 5.5, 2.4, (dx, dy) => { const r = Math.hypot(dx, dy); return r > 0.75 ? '!' : r > 0.45 && r < 0.6 ? '?' : 'e'; });
  for (let x = 11; x <= 15; x++) for (let y = 16; y <= 18; y++) if (sf.get(x, y) !== '.' && hash(x, y, 3) < 0.6) sf.set(x, y, y === 16 ? 'L' : 'M');
  sf.outline('W');
  for (const [x, y, w] of [[19, 21, 5], [20, 24, 4], [8, 23, 4], [18, 27, 3]]) {
    const s = blank();
    for (let i = 0; i < w; i++) { s.set(x + i, y, i === 0 ? 'y' : 'o'); s.set(x + i, y + 1, i < w - 1 ? '+' : '='); }
    s.set(x + 1, y - 1, 'y'); s.set(x + 2, y - 1, 'o');
    put(sf, s, 'O', '=');
  }
  sink(sf, () => 27, 19, { spread: 3 });
  out.mushrooms = [oc, vl, sf];
}

// ================================================================ rocks [RockSmall/RockLarge]
{
  const STONE = ['a', 'A', 'm', 'N'];
  function rock(lumps, mossAmount, seed) {
    const c = blank();
    for (const [cx, cy, rx, ry] of lumps) c.ellipse(cx, cy, rx, ry, (dx, dy) => { const s = dx * 0.55 + dy * 0.85; return STONE[s < -0.6 ? 0 : s < 0 ? 1 : s < 0.55 ? 2 : 3]; });
    c.outline('X');
    // moss creeps down from the top edge, deeper on the left
    for (let x = 0; x < 32; x++) {
      let y = 0; while (y < 32 && c.get(x, y) === '.') y++;
      if (y >= 31 || hash(x, 0, seed) > mossAmount) continue;
      const depth = 2 + Math.floor(hash(x, 1, seed) * 3) + (x < lumps[0][0] ? 1 : 0);
      for (let k = 0; k < depth; k++) { const cur = c.get(x, y + k); if (cur === '.' || cur === 'N') break; c.set(x, y + k, k === 0 ? 'O' : k === 1 ? 'L' : k === depth - 1 ? 'D' : 'M'); }
    }
    return c;
  }
  const s1 = rock([[13, 25, 5, 3.8], [21, 27, 3.6, 2.8], [8, 28, 2.4, 1.8]], 0.45, 1);
  sink(s1, x => 28 + (hash(x, 9, 1) < 0.4 ? 1 : 0), 21, { spread: 3 });

  const s2 = rock([[15, 20, 9, 7.5], [22, 24, 6, 4.5], [8, 25, 4.5, 3]], 0.85, 2);
  // a fern sprouting from the boulder's foot on the left
  put(s2, frond(9, 28, 6, 23, 3, 21, LIME, { len: 2 }), 'O', 'n');
  put(s2, frond(10, 28, 9, 22, 8, 18, LIME, { len: 2, tone: 1 }), 'O', 'n');
  sink(s2, x => 28 - (x > 8 && x < 26 ? 1 : 0) + (hash(x, 9, 2) < 0.3 ? 1 : 0), 22, { spread: 3 });

  // carved ruin block: a small iso cube tilted into the floor, a spiral on its lit face, moss on its top
  const ru = blank();
  ru.stamp(5, 9, [
    '.........aa............',
    '.......aaaaaa..........',
    '.....aaaaaaaaaa........',
    '...aaaaaaaaaaaaaa......',
    '.AAaaaaaaaaaaaaaaaa....',
    '.AAAAaaaaaaaaaaaaammm..',
    '.AAAAAAaaaaaaaaammmmm..',
    '.AAAAAAAAaaaaammmmmmm..',
    '.AAAAAAAAAAammmmmmmmm..',
    '.AAAAAAAAAAAmmmmmmmmN..',
    '.AAAAAAAAAAAmmmmmmmNN..',
    '.AAAAAAAAAAAmmmmmmmNN..',
    '.AAAAAAAAAAAmmmmmmNNN..',
    '.AAAAAAAAAAAmmmmmmNNN..',
    '.AAAAAAAAAAAmmmmmNNNN..',
    '.AAAAAAAAAAAmmmmmNNNN..',
    '..AAAAAAAAAAmmmmNNNN...',
    '...AAAAAAAAAmmmNNN.....',
    '....AAAAAAAAmmNN.......',
    '......AAAAAAmN.........',
  ]);
  // spiral glyph cut into the lit face
  for (const [x, y] of [[9, 17], [10, 17], [11, 17], [12, 18], [12, 19], [12, 20], [11, 21], [10, 21], [9, 21], [8, 20], [8, 19], [9, 19], [10, 19], [10, 20]]) ru.set(x, y + 1, 'm');
  ru.set(7, 14, 'N'); ru.set(8, 14, 'm'); // a chipped corner
  ru.outline('X');
  for (let x = 0; x < 32; x++) { // moss blanket over the top face, dripping down the left
    let y = 0; while (y < 32 && ru.get(x, y) === '.') y++;
    if (y >= 31) continue;
    for (let k = 0; k < 4; k++) { const cur = ru.get(x, y + k); if (cur === '.' || (k > 1 && hash(x, k, 4) > 0.5)) break; ru.set(x, y + k, k === 0 ? 'O' : k === 1 ? 'L' : 'M'); }
  }
  sink(ru, x => 27 + (x > 16 ? -1 : 0) + (hash(x, 9, 3) < 0.3 ? 1 : 0), 23, { spread: 3 });

  out.rocks = [s1, s2, ru];
}

// ================================================================ stumps [Stump]
{
  // fallen log lying across the widest part of the tile, its cut end on the right, a moss blanket on top
  const lg = blank();
  const axis = x => 23.2 + (x - 5) * 0.07, R = 4.3;
  for (let x = 5; x <= 24; x++) for (let y = 16; y < 32; y++) {
    const rel = (y + 0.5 - axis(x)) / R; if (Math.abs(rel) > 1) continue;
    let k = rel < -0.5 ? 'c' : rel < 0.4 ? 'C' : 'd';
    if (rel > -0.5 && hash(x >> 1, y, 4) < 0.2) k = k === 'C' ? 'd' : 'W'; // bark furrows running along the log
    lg.set(x, y, k);
  }
  lg.ellipse(25, axis(25), 2.5, R, (dx, dy) => { const r = Math.hypot(dx, dy); return r > 0.8 ? 'd' : r > 0.42 && r < 0.62 ? '!' : r < 0.15 ? '?' : 'e'; });
  lg.outline('W');
  for (let x = 5; x <= 22; x++) { // moss blanket, dripping unevenly down the lit flank
    if (x > 19 && hash(x, 7, 9) < 0.5) continue;
    let y = 0; while (lg.get(x, y) === '.') y++;
    const depth = 2 + Math.floor(hash(x, 1, 9) * 3);
    lg.set(x, y, 'O');
    for (let k = 1; k <= depth; k++) if (lg.get(x, y + k) !== '.' && lg.get(x, y + k) !== 'W') lg.set(x, y + k, k === 1 ? 'L' : k === depth ? 'D' : 'M');
  }
  put(lg, leaf(11, 19, 9, 15, 6, 15, ovate(0.9), LIME), 'O', 'n');
  put(lg, leaf(12, 19, 14, 15, 17, 15, ovate(0.9), LIME, { tone: 1 }), 'O', 'n');
  lg.set(11, 20, 'g'); lg.set(12, 20, 'n');
  sink(lg, x => axis(x) + R - 1.6 + (hash(x, 9, 5) < 0.3 ? 1 : 0), 24, { spread: 2 });

  // buttress stump: a broken trunk with plank roots flaring out and running into the floor, moss on its lit side
  const bu = blank();
  const fin = (sx, sy, cx, cy, ex, ey, left, h) => {
    for (const p of curve(sx, sy, cx, cy, ex, ey, 80)) {
      const x = Math.floor(p.x), y = Math.floor(p.y), th = Math.round(h * (1 - p.t)) + 1;
      for (let j = 0; j <= th; j++) bu.set(x, y + j, j === 0 ? (left ? 'c' : 'C') : left ? 'C' : 'd');
    }
  };
  fin(13, 21, 9, 25, 7, 25, true, 2); fin(19, 21, 23, 24, 25, 25, false, 2); // back roots
  const tops = { 12: 13, 13: 10, 14: 12, 15: 8, 16: 11, 17: 9, 18: 12, 19: 11, 20: 14 };
  for (let x = 12; x <= 20; x++) for (let y = tops[x]; y <= 28; y++) {
    let k = x <= 13 ? 'c' : x >= 19 ? 'd' : 'C';
    if ((x === 15 || x === 17) && y > tops[x] + 2 && y % 4) k = 'd'; // bark furrows
    if (y === tops[x]) k = 'e'; else if (y === tops[x] + 1 && x >= 16) k = '!'; // pale broken splinters
    bu.set(x, y, k);
  }
  fin(12, 18, 7, 22, 4, 29, true, 3); fin(20, 18, 25, 22, 28, 29, false, 3); // front roots
  fin(14, 23, 13, 27, 12, 30, true, 1); fin(18, 23, 19, 27, 21, 30, false, 1);
  bu.outline('W');
  for (let y = 12; y <= 28; y++) for (let x = 11; x <= 14; x++) if (bu.get(x, y) !== '.' && bu.get(x, y) !== 'W' && bu.get(x, y) !== 'e' && hash(x, y, 7) < 0.6 - (x - 11) * 0.14) bu.set(x, y, hash(x, y, 8) < 0.5 ? 'L' : 'M');
  shadow(bu, 16, 11, 25); sprouts(bu, [[8, 30], [22, 31], [15, 31]]);

  out.stumps = [lg, bu];
}

for (const [name, frames] of Object.entries(out)) {
  frames.forEach((c, i) => {
    // no outline where a thing touches the floor: the lowest pixel of each column becomes contact shadow
    for (let x = 0; x < 32; x++) {
      let y = 31; while (y >= 0 && c.px[y][x] === '.') y--;
      if (y >= FEET - 1 && 'OWX'.includes(c.px[y][x]) && onTile(x, y)) c.px[y][x] = 'x';
    }
    anchor(c);
    // the floor painted by a prop must stay on its own tile, or it would show over the next tile's edge
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if ('tUuvxw'.includes(c.px[y][x]) && y >= FEET && !onTile(x, y)) {
      console.log(c.rows().join('\n')); throw new Error(`${name} ${i}: floor at (${x},${y}) is off the tile`);
    }
  });
  writeAnim(DIR, name, frames.map(canvas => ({ ms: 1000, canvas })));
}
