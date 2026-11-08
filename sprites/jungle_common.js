// Jungle colours shared by sprites/jungle_terrain (the ground blocks) and sprites/jungle_props (plants, rocks, logs),
// so the props can grow out of the exact colours of the tile they stand on.
//
// The jungle floor is a deep emerald, cooler and a little darker than the forest grass (46a040): the canopy shades it.
// Every step of the top face is close to the next one, so the variants read as soft light and shade, not as stickers.
const GROUND = {
  top: '33964c',     // top face (B)
  rim: '2c8a47',     // upper rim of the top face (A)
  shade1: '2f8e49',  // soft shade, outer step
  shade2: '2b8645',  // soft shade, inner step
  shade3: '247a40',  // contact shadow under a plant, inner
  shade4: '1e6c3a',  // contact shadow right at the foot of a stem
  light1: '389d50',  // sunfleck, outer step
  light2: '40a655',  // sunfleck, inner step
  blade: '4cb05c',   // lit tips of the ground's own little blades and sprouts
};

// Game props pivot 4 px above their lowest pixel (ObjectSpriteSlicer.FeetAboveBottom), and that point sits on the
// centre of the tile's top diamond. Every prop keeps a pixel on row 31, so its feet are row 28.
const FEET = 28;
// is (x, y) of a 32x32 prop cell over the top diamond of its own tile?
const onTile = (x, y, margin = 0) => Math.abs(y + 0.5 - FEET) <= (16 - Math.abs(x + 0.5 - 16)) / 2 - margin;

// Palette of the jungle props and trees: the floor keys (t U u v x w) are the tile's own colours, the rest are the
// plants, fungi, wood and stone. jungle_trees adds its own keys on top.
const G = GROUND;
const PALETTE = {
  // the floor: top face, soft shade steps, contact shadow, lit sprout tips
  t: G.top, U: G.shade1, u: G.shade2, v: G.shade3, x: G.shade4, w: G.blade,
  // outline of everything green, and the darkest green inside a plant
  O: '0b3127', E: '17583c',
  // leaf green: highlight, light, mid, dark
  H: 'a8e27c', L: '62c25c', M: '3da653', D: '257d48',
  // lime, young growth and ferns: highlight, light, mid, dark
  f: 'c8f092', F: '84d45a', g: '54ae46', n: '378a3c',
  // teal, elephant ear and calathea: highlight, light, mid, dark, deep
  j: '9cf0b8', J: '44c482', k: '28966c', K: '1b6a52', Z: '0f4035',
  // calathea underside
  P: '7a3268', Q: '4e1f4a',
  // reds (heliconia, anthurium, coffee cherries): glint, light, mid, dark
  i: 'ffd6c4', r: 'ff7452', R: 'df323d', q: '961c3a',
  // yellow tips and spadix
  y: 'ffe470', Y: 'e2a12c',
  // bromeliad pinks
  p: 'ff98c8', '&': 'e3528f', '%': '962364',
  // purple berries
  b: 'c08cf0', B: '7a48c4', '#': '43247e',
  // mushrooms: orange caps light / mid / dark, pale stems light / shade, yellow parasol shade / gills
  o: 'ffb65c', '+': 'ec7a2c', '=': 'a8441e', s: 'f6eed8', S: 'cbbf9e', '~': 'c8962a', '^': '7e5a1e',
  // wood: bark light / mid / dark, outline, cut face light / mid / ring
  c: '8a5c3e', C: '67412c', d: '462a1d', W: '27160f', e: 'dcb27a', '!': 'b7864f', '?': '8e6038',
  // stone: light / mid / dark / deep, outline
  a: 'c3c7b0', A: '9aa08b', m: '757d6b', N: '545c4e', X: '262e27',
};

// Drawing kit for a 32 px wide cell of height H whose feet (the pivot, 4 px above the lowest row) are on row H - 4:
// leaves, fronds, stems, round clusters, outlines, and the floor helpers that make things grow out of the tile.
function makeKit(H) {
  const { Canvas, hash } = require('../tools/pixgen');
  const FEET = H - 4;
  const onTile = (x, y, margin = 0) => Math.abs(y + 0.5 - FEET) <= (16 - Math.abs(x + 0.5 - 16)) / 2 - margin;
  // ---------------------------------------------------------------- geometry
  const LIGHT = [-0.6, -0.8]; // toward the light (top-left)
  const qb = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c;
  const qd = (a, b, c, t) => 2 * (1 - t) * (b - a) + 2 * t * (c - b);
  function curve(x0, y0, cx, cy, x1, y1, n = 160) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n; let tx = qd(x0, cx, x1, t), ty = qd(y0, cy, y1, t); const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      pts.push({ t, x: qb(x0, cx, x1, t), y: qb(y0, cy, y1, t), tx, ty, nx: -ty, ny: tx });
    }
    return pts;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const blank = () => new Canvas(32, H);

  // A leaf blade along base -> ctrl -> tip. w(t) is the extra half-width beyond a 1 px line. ramp = [hi, light, mid, dark].
  // The half facing the light is lit (with a highlight streak by the midrib), the other half is mid with a dark edge.
  // opts: tone (shift toward dark), vein (key for the midrib), stripes (key painted in bands across the lit half).
  function leaf(x0, y0, cx, cy, x1, y1, w, ramp, { tone = 0, vein = null, stripes = null, under = null } = {}) {
    const c = blank(), pts = curve(x0, y0, cx, cy, x1, y1);
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < 32; X++) {
      const qx = X + 0.5, qy = Y + 0.5;
      let best = pts[0], bd = Infinity;
      for (const p of pts) { const d = (qx - p.x) ** 2 + (qy - p.y) ** 2; if (d < bd) { bd = d; best = p; } }
      const along = (qx - best.x) * best.tx + (qy - best.y) * best.ty;
      if ((best === pts[0] || best === pts[pts.length - 1]) && Math.abs(along) > 0.45) continue;
      const s = (qx - best.x) * best.nx + (qy - best.y) * best.ny, hw = w(best.t) + 0.5;
      if (Math.abs(s) > hw) continue;
      const facing = best.nx * LIGHT[0] + best.ny * LIGHT[1], e = Math.abs(s) / hw;
      const litSide = s * facing > 0 || (Math.abs(facing) < 0.2 && s < 0);
      let idx = litSide ? (e < 0.6 && best.t > 0.15 && best.t < 0.8 ? 0 : 1) : e > 0.6 ? 3 : 2;
      if (under && !litSide) { c.set(X, Y, e > 0.6 ? under[1] : under[0]); continue; }
      idx = clamp(idx + tone, 0, 3);
      let k = ramp[idx];
      if (stripes && litSide && e > 0.25 && Math.round(best.t * 14) % 2 === 0 && best.t > 0.1 && best.t < 0.9) k = stripes;
      if (vein && Math.abs(s) < 0.5 && best.t > 0.04 && best.t < 0.85) k = vein;
      c.set(X, Y, k);
    }
    return c;
  }

  // copy src onto dst with an outline around src: outline pixels over empty space get `out`, over dst's pixels `inner`
  function put(dst, src, out = 'O', inner = 'E', keys) {
    const o = blank(); o.px = src.px.map(r => r.slice()); o.outline('@', keys);
    for (let y = 0; y < H; y++) for (let x = 0; x < 32; x++) {
      const k = o.px[y][x]; if (k === '.') continue;
      if (k === '@') { if (inner === null && dst.get(x, y) !== '.') continue; dst.set(x, y, dst.get(x, y) === '.' ? out : inner); }
      else dst.set(x, y, k);
    }
  }
  // copy without outline
  function lay(dst, src) { for (let y = 0; y < H; y++) for (let x = 0; x < 32; x++) if (src.px[y][x] !== '.') dst.px[y][x] = src.px[y][x]; }

  // a 1 px stem along a curve, darker toward the foot
  function stem(c, x0, y0, cx, cy, x1, y1, kTop, kFoot, split = 0.5) {
    for (const p of curve(x0, y0, cx, cy, x1, y1, 60)) c.set(Math.floor(p.x), Math.floor(p.y), p.t < split ? kFoot : kTop);
  }

  // round leafy scale lit from the top-left (glossy shrubs): ramp = [hi, light, mid, dark]
  // rim: key for the lower edge, which separates it from the cluster below without a full outline
  function scale(c, cx, cy, r, [kH, kL, kM, kD], tone = 0, rim = null) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
      if (d > r) continue;
      const s = (dx * 0.6 + dy * 0.8) / r;
      let i = s < -0.55 ? 0 : s < -0.05 ? 1 : s < 0.5 ? 2 : 3;
      c.set(x, y, rim && dy > r * 0.15 && d > r - 1 ? rim : [kH, kL, kM, kD][clamp(i + tone, 0, 3)]);
    }
  }

  // ---------------------------------------------------------------- the floor
  // Contact shadow around a foot at cx: only on empty pixels over this tile, darker in the middle and to the right.
  function shadow(c, cx, rx, seed, ry = Math.max(2, rx * 0.42)) {
    const ox = cx + rx * 0.25, oy = FEET + 0.6;
    for (let y = FEET - 3; y < H; y++) for (let x = 0; x < 32; x++) {
      if (c.get(x, y) !== '.' || !onTile(x, y, 0.5)) continue;
      const dx = (x + 0.5 - ox) / rx, dy = (y + 0.5 - oy) / ry;
      const d = dx * dx + dy * dy + (hash(x, y, seed) - 0.5) * 0.3 - (dx > 0 ? 0.12 : -0.08);
      const k = d < 0.2 ? 'x' : d < 0.5 ? 'v' : d < 0.78 ? 'u' : d < 1 ? 'U' : null;
      if (k) c.set(x, y, k);
    }
  }
  // stems sink into the floor: the last rows of anything at the foot turn into the darkest shadow
  function rootIn(c, x0, x1, rows = 1) {
    for (let x = x0; x <= x1; x++) for (let j = 0; j < rows; j++) { const y = FEET - j; if (c.get(x, y) !== '.' && c.get(x, y) !== 'O') c.set(x, y, j ? 'v' : 'x'); }
  }
  // the floor's own little sprouts ("^" with a lit tip), in front of the foot so they overlap stems and skirts
  function sprouts(c, list) {
    for (const [x, y] of list) {
      if (!onTile(x, y, 0.5) || !onTile(x + 2, y, 0.5)) continue;
      c.set(x, y, 'u'); c.set(x + 1, y - 1, 'w'); c.set(x + 2, y, 'u'); c.set(x + 1, y, 't');
    }
  }
  // guarantee the pivot: the game anchors 4 px above the lowest pixel, which must be on the last row
  function anchor(c) {
    if (c.px[H - 1].some(k => k !== '.')) return c;
    for (let y = H - 2; y >= 0; y--) if (c.px[y].some(k => k !== '.')) { c.set(16, H - 1, 'U'); c.set(17, H - 1, 'U'); for (let yy = y + 1; yy < H - 1; yy++) if (c.get(16, yy) === '.') c.set(16, yy, 'U'); break; }
    return c;
  }

  // Sink a solid object (rock, log) into the floor: from the wavy line top(x) down, its pixels and a band of 1-3 px
  // around its foot become floor, shaded on the right; the object's own outline never touches the ground.
  function sink(c, top, seed, { x0 = 0, x1 = 31, spread = 3, mossy = true } = {}) {
    const solid = (x, y) => c.get(x, y) !== '.';
    let xl = 31, xr = 0; for (let x = x0; x <= x1; x++) for (let y = 0; y < H; y++) if (solid(x, y)) { xl = Math.min(xl, x); xr = Math.max(xr, x); }
    const cx = (xl + xr) / 2, hw = Math.max(1, (xr - xl) / 2);
    const tops = {};
    for (let x = xl - spread; x <= xr + spread; x++) {
      const out = Math.max(0, x < xl ? xl - x : x > xr ? x - xr : 0);
      const yT = Math.round(top(x)) + out; // the skirt slopes down beyond the object's sides
      tops[x] = yT;
      for (let y = yT; y < H; y++) {
        const here = c.get(x, y);
        if (!onTile(x, y, 0.5)) { if (here !== '.') c.px[y][x] = '.'; continue; } // under the floor, past the tile's edge
        if (here === '.' && out > 0 && hash(x, y, seed) < 0.35 + out * 0.15) continue; // broken edge, no line on variants
        const right = (x - cx) / hw; // -1 left .. 1 right
        const depth = y - yT;
        let k = 't';
        if (right > 0.15 && depth < 1 + right * 2.5) k = depth === 0 && right > 0.5 ? 'v' : 'u'; // shade on the right
        else if (depth === 0 && hash(x, y, seed + 1) < 0.25) k = 'U';
        c.px[y][x] = k;
      }
    }
    // where object meets floor, darken the object one row up (its foot is in the shade of the floor's sprouts)
    for (const [xs, yT] of Object.entries(tops)) {
      const x = +xs, y = yT - 1; const k = c.get(x, y);
      const darker = { a: 'A', A: 'm', m: 'N', N: 'X', c: 'C', C: 'd', d: 'W', e: '!', '!': '?', H: 'L', L: 'M', M: 'D', D: 'E' };
      if (darker[k]) c.px[y][x] = darker[k];
    }
    if (mossy) { // short blades rising over the foot, now and then
      let next = xl - 1;
      for (let x = xl - 1; x <= xr + 1; x++) {
        if (tops[x] === undefined || x < next || !onTile(x, tops[x], 0.5)) continue;
        const h = 1 + Math.floor(hash(x, 5, seed) * 2), y = tops[x];
        for (let j = 1; j <= h; j++) if (y - j >= 0) c.px[y - j][x] = j === h ? 'w' : 't';
        if (c.get(x - 1, y - 1) !== '.' && c.get(x - 1, y - 1) !== 't' && c.get(x - 1, y - 1) !== 'w') c.px[y - 1][x - 1] = 'u';
        next = x + 2 + Math.floor(hash(x, 6, seed) * 3);
      }
    }
    return tops;
  }

  // ---------------------------------------------------------------- shapes of leaves
  const lance = W => t => W * Math.sin(Math.PI * t) ** 0.9;               // pointed at both ends
  const paddle = W => t => W * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.6; // broad, blunt
  const ovate = W => t => W * Math.sin(Math.PI * t ** 0.8) ** 0.7;          // widest below the middle
  const heart = W => t => W * clamp(0.75 + 0.7 * t - 1.45 * t * t, 0, 1) * (t < 0.06 ? 0.7 : 1); // lobed base
  const thin = W => t => W * (1 - t);                                     // grass blade
  const LEAF = ['H', 'L', 'M', 'D'], LIME = ['f', 'F', 'g', 'n'], TEAL = ['j', 'J', 'k', 'K'], FERN = ['F', 'L', 'M', 'D'];

  // fern frond: rachis from base to tip with a pair of leaflets every `gap` px, shrinking to the tip and leaning toward
  // it. No outline of its own: foliage() outlines the whole plant and darkens the gaps between leaflets.
  function frond(x0, y0, cx, cy, x1, y1, ramp, { len = 3, tone = 0, gap = 2, droop = 0.25 } = {}) {
    const c = blank(), pts = curve(x0, y0, cx, cy, x1, y1, 120);
    const [kH, kL, kM, kD] = ramp.map((_, i) => ramp[clamp(i + tone, 0, 3)]);
    let arc = 0, next = 2;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i]; arc += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
      if (arc < next || p.t < 0.1 || p.t > 0.96) continue; next = arc + gap;
      const L = Math.max(1, Math.round(len * Math.sin(Math.PI * Math.min(1, (p.t - 0.02) * 1.08))));
      for (const side of [-1, 1]) {
        // leaflet direction: the normal, bent toward the tip and drooping a little
        let dx = p.nx * side * 0.8 + p.tx * 0.55, dy = p.ny * side * 0.8 + p.ty * 0.55 + droop; const l = Math.hypot(dx, dy); dx /= l; dy /= l;
        const lit = dx * LIGHT[0] + dy * LIGHT[1] > -0.1;
        for (let k = 1; k <= L; k++) c.set(Math.floor(p.x + dx * k), Math.floor(p.y + dy * k), lit ? (k === L && L > 1 ? kH : kL) : kM);
      }
    }
    for (const p of pts) if (p.t < 0.97) c.set(Math.floor(p.x), Math.floor(p.y), p.t < 0.3 ? kD : kM);
    return c;
  }

  // outline a whole plant at once: the silhouette gets `out`, the 1 px gaps inside it (between leaflets, between
  // clusters) get the darkest green, so the foliage reads as layered instead of as a cut-out
  function foliage(c, out = 'O', inner = 'E') {
    const src = c.px.map(r => r.slice()), f = (x, y) => x >= 0 && y >= 0 && x < 32 && y < H && src[y][x] !== '.';
    for (let y = 0; y < H; y++) for (let x = 0; x < 32; x++) {
      if (src[y][x] !== '.' || !(f(x - 1, y) || f(x + 1, y) || f(x, y - 1) || f(x, y + 1))) continue;
      c.px[y][x] = (f(x - 1, y) && f(x + 1, y)) || (f(x, y - 1) && f(x, y + 1)) ? inner : out;
    }
  }

  return { H, FEET, onTile, LIGHT, curve, clamp, blank, leaf, put, lay, stem, scale, shadow, rootIn, sprouts, anchor, sink,
    lance, paddle, ovate, heart, thin, LEAF, LIME, TEAL, FERN, frond, foliage };
}

module.exports = { GROUND, FEET, onTile, PALETTE, makeKit };
