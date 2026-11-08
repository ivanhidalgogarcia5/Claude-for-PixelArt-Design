// Ruin decor for a_game's arrival plaza, round the «Pilar de llegada» (sprites/crystal_shrine): a broken column, a fallen
// carved block and a pile of rubble, in the shrine's stone, moss and grass (same PAL). Three static map props, one sprite
// each, every frame of its only tag ("variants") a variant:
//   sprites/ruin_column  2: short stump (≈ 1 block) with a moss-grown break; taller stump (≈ 1.5 blocks) with a carved
//                        band and a chipped top
//   sprites/ruin_block   2: a cornice piece (crown, shadow line, dentils) lying flat with its near end broken off; an
//                        ashlar with a carved panel and boss, one end sunk and a corner knocked off
//   sprites/ruin_rubble  3: low piles of broken stone and chips (≤ 12 px tall, walkable), the last round a column drum
// Modelled with ../stations_kit.js at the default view only (camera yaw 45°): the game shows the same billboard at every
// yaw, so the shapes stay neutral (round column, blocks lying at an angle). 16 ground units = 1 tile, 16 z units = 1 block.
// a_game slices every 32 px cell with the pivot 4 px above its lowest opaque row (ObjectSpriteSlicer.FeetAboveBottom) and
// puts that pivot on the tile centre. The tile centre is drawn on row H - 5; the base's outline reaches row H - 1, so the
// pivot falls 1 px below the centre and the prop sits 1 px back. The script prints each variant's rows and that offset.
// In a_game: Art/Objects/Decor/Ruin<Kind>/ruin_<kind>_<n>.png = export/frames/ruin_<kind>_variants_<n>.png, and the
// sprite's ruin_<kind>.aseprite next to them.
// Run: node sprites/ruin_decor/generate.js, then .\tools\build.ps1 -Sprite ruin_*
const path = require('path');
const { writeAnim, writePalette } = require(path.join(__dirname, '..', '..', 'tools', 'pixgen.js'));
const { Scene, box, cyl, rod, union, sub, hash, clamp, R2 } = require('../stations_kit');
const ROOT = path.join(__dirname, '..');
const C = 8;

const PAL = {                                                             // sprites/crystal_shrine, without the crystal
  O: '13230f',                                                            // outline
  1: 'cbb69c', 2: 'b9a289', 3: 'a08a75', 4: '806c5c', 5: '625246', 6: '41372f', // stone
  g: '4f8a2a', h: '4b802e', i: '356c1a', j: '2c5629', J: '213725',          // moss
  t: '51b43c', w: '7ad45f', v: '368a2a', x: '0b2e08',                       // grass blades (meadow)
};
const STONE = ['2', '3', '4', '5', '6'];
const FRESH = ['1', '1', '2', '3', '4'];     // stone just broken: paler than the weathered faces
const MOSS = ['g', 'g', 'i', 'j', 'J'];
const BLADES = [['.x.', 'xwx', 'xtx'], ['x..', 'wx.', 'tx.'], ['..x', '.xw', '.xt'], ['x', 'w', 't']];

// ---------------------------------------------------------------- helpers
const sm = t => t * t * (3 - 2 * t);
const vnoise = (x, y, seed) => {                              // smooth value noise 0..1
  const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
};
const TAU = 2 * Math.PI;
const angOf = (u, v) => Math.atan2(v - C, u - C);             // round the tile centre: π/4 faces the camera, π/2 its left
const inArc = (a, from, to) => { const d = ((a * 180 / Math.PI - from) % 360 + 360) % 360; return d <= to - from; };
// a block's own axes: x along it, y across (toward the viewer at yaw 0), z up, round (u, v, zc); turned `yaw`° from the
// screen-horizontal axis (yaw > 0 brings its +x end toward the viewer) and rolled `roll`° round its length (roll > 0 tips
// its top back, showing more of its front), then pitched `pitch`° round its width (pitch > 0 sinks its +x end)
const local = (p, u, v, yaw, roll, zc, pitch = 0) => {
  const du = p[0] - u, dv = p[1] - v, a = (du - dv) / R2, b = (du + dv) / R2;
  const r = yaw * Math.PI / 180, q = roll * Math.PI / 180, e = pitch * Math.PI / 180;
  const x = a * Math.cos(r) + b * Math.sin(r), y = -a * Math.sin(r) + b * Math.cos(r), z = p[2] - zc;
  const y1 = y * Math.cos(q) - z * Math.sin(q), z1 = y * Math.sin(q) + z * Math.cos(q);
  return [x * Math.cos(e) - z1 * Math.sin(e), y1, x * Math.sin(e) + z1 * Math.cos(e)];
};
const above0 = d => p => Math.max(d(p), -p[2]);               // cut at the ground: what is below is buried
// grass blades at the foot: [u, v, blade]
const grass = (s, list) => { for (const [u, v, b] of list) s.stampAt([u, v, 0], 1, 2, BLADES[b], { bias: 4 }); };
// moss in patches on what looks up; a dark fringe where a patch ends
function mossOn(ctx, seed, amount, scale = 0.45) {
  if (ctx.no[2] < 0.5) return null;
  const m = vnoise(ctx.u * scale + 3, ctx.v * scale, seed);
  if (m < amount) return MOSS[clamp(ctx.i, 0, 4)];
  if (m < amount + 0.05) return 'J';
  return null;
}

// ---------------------------------------------------------------- column
// round two-step plinth, a shaft of radius R with 8 flutes, a broken top: a plane falling toward `fall` (radians) with
// a toothed rim; optional carved band and a chip bitten out of the rim
function column({ H, shaftTop, slope, fall, teeth, seed, band, chip, crack, mossTop, mossPlinth, blades }) {
  const R = 3.9;
  const top = (u, v) => {
    const du = u - C, dv = v - C, r = Math.hypot(du, dv), a = Math.atan2(dv, du);
    const t = ((a / TAU) * teeth.length % teeth.length + teeth.length) % teeth.length, k = Math.floor(t), f = t - k;
    const tooth = teeth[k] + (teeth[(k + 1) % teeth.length] - teeth[k]) * sm(clamp((f - 0.6) / 0.4, 0, 1));
    let z = shaftTop - slope * (du * Math.cos(fall) + dv * Math.sin(fall)) + tooth * clamp(r / R, 0, 1);
    if (chip && inArc(a, chip.from, chip.to)) z -= chip.depth * clamp((r - 1.2) / 2.2, 0, 1);
    return z;
  };
  const cut = p => (p[2] - top(p[0], p[1])) * 0.45;
  const shaft = p => Math.max(Math.hypot(p[0] - C, p[1] - C) - R, 2.4 - p[2], cut(p));
  const solids = [cyl(C, C, 5.7, 0, 1.4), cyl(C, C, 4.8, 1.4, 2.6), shaft];
  if (band) solids.push(p => Math.max(cyl(C, C, R + 0.7, band - 0.7, band + 0.7)(p), cut(p)));
  // a bite out of the plinth's front-right edge
  const plinthChip = box([C + 5.6 * Math.cos(-0.35), C + 5.6 * Math.sin(-0.35), 1.6], [1.4, 1.4, 1.3], 0.4);
  const d = sub(union(...solids), plinthChip);
  const mat = ctx => {
    const r = Math.hypot(ctx.u - C, ctx.v - C), a = angOf(ctx.u, ctx.v), tz = top(ctx.u, ctx.v);
    const onShaft = ctx.z > 2.6 && r < R + 0.35;
    // the break: fresh stone, moss grown over its high back
    if (ctx.z > 2.6 && ctx.z > tz - 0.5 && r < R + 0.8) {
      const back = -((ctx.u - C) * Math.cos(fall) + (ctx.v - C) * Math.sin(fall)) / R;   // 1 at the high side
      const m = back + (vnoise(ctx.u * 0.8, ctx.v * 0.8, seed + 5) - 0.5) * 0.9;
      if (m > 1 - mossTop) return MOSS[clamp(ctx.i, 0, 4)];
      if (m > 0.86 - mossTop) return 'J';
      return FRESH[clamp(ctx.i, 0, 4)];
    }
    // a little moss hanging over the break's high side
    if (onShaft) {
      const back = -((ctx.u - C) * Math.cos(fall) + (ctx.v - C) * Math.sin(fall)) / R;
      const len = mossTop * 5 * (back - 0.1) + (vnoise(a * 2.5, 0, seed + 6) - 0.5) * 1.6;
      if (ctx.z > tz - len) return MOSS[clamp(ctx.i + 1, 0, 4)];
    }
    if (plinthChip([ctx.u, ctx.v, ctx.z]) < 0.3) return FRESH[clamp(ctx.i, 0, 4)];
    // plinth: moss in a patch or two on its steps
    if (ctx.z < 2.65 && r > R + 0.2 && mossPlinth) { const m = mossOn(ctx, seed + 7, mossPlinth, 0.6); if (m) return m; }
    let step = 0;
    if (onShaft) {
      const f = ((a / TAU) * 8 % 1 + 1) % 1;                     // 8 flutes
      if (f < 0.3) step = 1;
      if (crack) {                                                // a crack running down from the break
        const w = (vnoise(ctx.z * 0.6, 3, seed + 3) - 0.5) * 0.45;
        if (ctx.z > crack.z0 && Math.abs(a - crack.a - w) < 0.12) return STONE[clamp(ctx.i + 2, 0, 4)];
      }
    }
    if (band && r > R + 0.25 && Math.abs(ctx.z - band) < 0.8) step = ctx.z < band - 0.3 ? 1 : 0;
    if (r > 4.85 && ctx.z > 1.0 && ctx.z < 1.45) step = 1;      // shadow line under the plinth's upper step
    return STONE[clamp(ctx.i + step, 0, 4)];
  };
  const s = new Scene(32, H, 16, H - 13, {});
  s.add({ outline: 'O', solids: [{ d, mat }] });
  grass(s, blades);
  return s;
}

// ---------------------------------------------------------------- blocks
// cornice: a long block lying flat, its moulded front toward the light (screen down-left): a crown that juts out on top,
// the dark line in its shadow, a row of dentils and a plain face, the end nearest the viewer broken off. The bands get
// fixed tones (light crown, dark line, dentils with dark gaps), which read better at this size than the lighting alone.
function cornice({ yaw, pitch, at, seed }) {
  const L = 6.4, BK = -2.0, FR = 1.4;                         // half length; back and front faces (y)
  const ZT = 7.4;                                             // top
  const DENT = 2.4;                                           // dentil spacing along x
  const P = p => local(p, at[0], at[1], yaw, 0, at[2], pitch);
  const end = q => L - 1.8 * vnoise(q[1] * 0.7 + 4, q[2] * 0.7, seed);        // the +x end is broken, jagged
  const gap = q => { const k = Math.round(q[0] / DENT); return Math.abs(q[0] - k * DENT) > 0.7; };
  const slab = (y1, z0, z1) => box([0, (BK + y1) / 2, (z0 + z1) / 2], [L + 1, (y1 - BK) / 2, (z1 - z0) / 2], 0.12);
  const profile = q => Math.max(Math.min(
    slab(FR, 0, ZT)(q),                                       // body
    slab(FR + 1.0, 5.4, ZT)(q),                               // crown
    gap(q) ? 1e9 : slab(FR + 0.5, 2.4, 4.4)(q),               // dentils
  ), q[0] - end(q), -q[0] - L);
  const d = above0(p => profile(P(p)));
  const mat = ctx => {
    const q = P([ctx.u, ctx.v, ctx.z]), [y, z] = [q[1], q[2]];
    if (q[0] > end(q) - 0.35) return FRESH[clamp(ctx.i, 0, 4)];                 // the broken end
    if (ctx.z < 0.8 && vnoise(q[0] * 0.9, 5, seed + 3) < 0.5) return MOSS[clamp(ctx.i, 1, 4)];   // grass-stained foot
    if (ctx.no[2] > 0.6) {                                                         // tops: moss on the block's top
      if (z > ZT - 0.3) { const m = mossOn(ctx, seed + 2, 0.42); if (m) return m; }
      return STONE[clamp(ctx.i, 0, 4)];
    }
    if (y < FR - 0.3) return STONE[clamp(ctx.i, 0, 4)];                          // back and ends: plain
    if (z > 5.4) return '2';                                                      // crown face
    if (z > 4.4) return '6';                                                      // the line in the crown's shadow
    if (z > 2.4) return gap(q) || y < FR + 0.2 ? '5' : '3';                        // dentils and their gaps
    return z > 1.8 ? '5' : '4';                                                   // the plain face below
  };
  const s = new Scene(32, 32, 16, 19, {});
  s.add({ outline: 'O', solids: [{ d, mat }] });
  grass(s, [[1.6, 12.4, 0], [14.6, 7.0, 2], [11.8, 15.2, 3]]);
  return s;
}

// ashlar: a dressed block with a deep sunken panel and a round boss on its front, tipped so one end sinks, its top back
// corner knocked off
function ashlar() {
  const HX = 5.0, HY = 2.8, HZ = 3.6;
  const P = p => local(p, C, C + 0.4, 30, 3, 2.0, -6);
  const block = p => box([0, 0, 0], [HX, HY, HZ], 0.5)(P(p));
  const panel = p => box([0, HY, 0.2], [HX - 1.4, 0.75, HZ - 1.3], 0.1)(P(p));
  const boss = p => { const q = P(p); return Math.max(Math.hypot(q[0], q[2] - 0.2) - 1.3, Math.abs(q[1] - (HY - 0.5)) - 0.4); };
  const corner = p => { const q = P(p); return Math.hypot(q[0] + HX, q[1] + HY * 0.4, q[2] - HZ) - 2.5; };
  const d = above0(sub(union(sub(block, panel), boss), corner));
  const mat = ctx => {
    const q = P([ctx.u, ctx.v, ctx.z]), r = Math.hypot(q[0], q[2] - 0.2);
    if (corner([ctx.u, ctx.v, ctx.z]) < 0.3) return FRESH[clamp(ctx.i, 0, 4)];       // the knocked-off corner
    const m = mossOn(ctx, 31, 0.3); if (m) return m;
    if (ctx.z < 0.7 && vnoise(q[0] * 0.9 + q[1], 6, 32) < 0.45) return MOSS[clamp(ctx.i, 1, 4)];
    if (q[1] > HY - 1.0 && r < 1.4) return STONE[clamp(ctx.i - 1, 0, 4)];            // the boss
    const inField = q[1] < HY - 0.4 && q[1] > HY - 1.0 && Math.abs(q[0]) < HX - 1.3 && Math.abs(q[2] - 0.2) < HZ - 1.2;
    if (inField) return STONE[clamp(ctx.i + 1, 0, 4)];                                // the recess, in shade
    return STONE[clamp(ctx.i, 0, 4)];
  };
  const s = new Scene(32, 32, 16, 19, {});
  s.add({ outline: 'O', solids: [{ d, mat }] });
  grass(s, [[1.0, 10.6, 0], [15.0, 7.6, 2], [6.4, 15.6, 1]]);
  return s;
}

// ---------------------------------------------------------------- rubble
// chunks: [u, v, half x, half y, half z, yaw, roll, sink, moss]; each its own piece so the stones read apart. A broken
// chunk: a rough box with one corner sheared off (fresh stone)
function chunk(s, [u, v, hx, hy, hz, yaw, roll, sink, moss], n, seed) {
  const P = p => local(p, u, v, yaw, roll, hz - sink);
  const sx = hash(n, 2, seed) < 0.5 ? 1 : -1, dark = hash(n, 1, seed) < 0.4;
  const shear = p => { const q = P(p); return (sx * q[0] * 0.55 + q[1] * 0.35 + q[2] * 0.75) - (hx * 0.55 + hz * 0.75) * 0.8; };
  const d = above0(p => Math.max(box([0, 0, 0], [hx, hy, hz], Math.min(hx, hy, hz) * 0.3)(P(p)), shear(p)));
  const mat = ctx => {
    if (shear([ctx.u, ctx.v, ctx.z]) > -0.3) return FRESH[clamp(ctx.i, 0, 4)];
    if (moss) { const m = mossOn(ctx, seed + n, moss, 0.9); if (m) return m; }
    return STONE[clamp(ctx.i + (dark && ctx.no[2] < 0.6 ? 1 : 0), 0, 4)];   // some stones older, darker on their sides
  };
  s.add({ outline: 'O', solids: [{ d, mat }] });
}

function rubble(chunks, extra, blades, seed) {
  const s = new Scene(32, 32, 16, 19, {});
  chunks.forEach((c, n) => chunk(s, c, n, seed));
  if (extra) extra(s);
  grass(s, blades);
  return s;
}

// a fluted column drum lying on its side, sunk a little, both ends broken (rubble 3)
function drum(s) {
  const A = [3.8, 10.0, 1.8], B = [9.4, 4.4, 1.8], RR = 2.2;
  const ax = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], al = Math.hypot(...ax), along = ax.map(c => c / al);
  const side = [along[1], -along[0], 0];
  const d = above0(rod(A, B, RR));
  const mat = ctx => {
    const ap = [ctx.u - A[0], ctx.v - A[1], ctx.z - A[2]], t = ap[0] * along[0] + ap[1] * along[1] + ap[2] * along[2];
    if (t > al - 0.35 || t < 0.35) return FRESH[clamp(ctx.i, 0, 4)];          // the broken faces at both ends
    const m = mossOn(ctx, 44, 0.3, 0.7); if (m) return m;
    const pr = ap.map((c, i) => c - along[i] * t);
    const ang = Math.atan2(pr[2], pr[0] * side[0] + pr[1] * side[1]);
    const f = ((ang / TAU) * 8 % 1 + 1) % 1;                                   // the same 8 flutes, now lengthwise
    return STONE[clamp(ctx.i + (f < 0.3 ? 1 : 0), 0, 4)];
  };
  s.add({ outline: 'O', solids: [{ d, mat }] });
}

// ---------------------------------------------------------------- variants
const VARIANTS = {
  ruin_column: [
    column({ H: 40, shaftTop: 13.6, slope: 0.45, fall: Math.PI / 4, teeth: [0.6, -0.8, 1.2, 0, -0.6, 0.9], seed: 1,
      mossTop: 0.95, mossPlinth: 0.3, crack: { a: 1.9, z0: 5 },
      blades: [[1.6, 9.2, 1], [14.2, 12.8, 3], [10.8, 15.6, 0]] }),
    column({ H: 40, shaftTop: 22.4, slope: 0.25, fall: Math.PI / 4 - 0.5, teeth: [0.4, -0.4, 0.8, -0.2, 0.5], seed: 2,
      mossTop: 0.7, mossPlinth: 0.34, band: 18.0, chip: { from: 55, to: 150, depth: 3.6 }, crack: { a: 0.2, z0: 7 },
      blades: [[2.2, 12.4, 0], [15.0, 8.6, 3], [7.6, 15.6, 2]] }),
  ],
  ruin_block: [cornice({ yaw: 36, pitch: 4, at: [C - 0.6, C + 0.2, -1.4], seed: 21 }), ashlar()],
  ruin_rubble: [
    rubble([
      [7.0, 7.4, 2.6, 2.0, 1.6, 18, 8, 0.4, 0.4], [11.4, 7.6, 1.7, 1.4, 1.1, -32, -8, 0.3, 0],
      [9.0, 11.4, 1.9, 1.4, 1.2, 50, 10, 0.3, 0], [4.6, 11.0, 1.1, 0.9, 0.8, -10, 0, 0.2, 0],
      [12.8, 11.8, 0.8, 0.7, 0.6, 30, 0, 0.2, 0],
    ], null, [[2.4, 7.8, 3], [14.6, 13.6, 1]], 50),
    rubble([
      [8.0, 8.0, 3.0, 2.0, 1.2, -10, 6, 0.3, 0.38], [4.4, 7.0, 1.4, 1.2, 1.3, 30, -10, 0.2, 0],
      [12.4, 6.4, 1.3, 1.1, 1.0, 10, 10, 0.2, 0], [6.0, 11.6, 1.5, 1.1, 1.0, 60, 0, 0.3, 0],
      [11.2, 11.6, 1.0, 0.9, 0.7, -25, 0, 0.2, 0],
    ], null, [[14.4, 9.6, 2], [2.8, 12.8, 0]], 60),
    rubble([
      [12.4, 9.0, 1.7, 1.3, 1.2, 25, 10, 0.3, 0], [12.0, 13.2, 1.1, 0.9, 0.8, -15, 0, 0.2, 0.36],
      [3.4, 12.4, 0.9, 0.8, 0.6, 40, 0, 0.2, 0],
    ], drum, [[1.8, 6.4, 1], [15.2, 6.0, 3]], 70),
  ],
};

for (const [name, scenes] of Object.entries(VARIANTS)) {
  const dir = path.join(ROOT, name);
  writePalette(dir, PAL);
  const frames = scenes.map(s => ({ ms: 1000, canvas: s.render() }));
  writeAnim(dir, 'variants', frames);
  frames.forEach(({ canvas: c }, n) => {
    const rows = c.px.map((r, y) => (r.some(k => k !== '.') ? y : -1)).filter(y => y >= 0);
    const cols = c.px[0].map((_, x) => (c.px.some(r => r[x] !== '.') ? x : -1)).filter(x => x >= 0);
    const lowest = rows[rows.length - 1], pivotRow = lowest + 1 - 4, centre = c.h - 5;
    console.log(`${name}_${n + 1}: ${c.w}x${c.h}, rows ${rows[0]}-${lowest} (${lowest - rows[0] + 1} px tall), ` +
      `cols ${cols[0]}-${cols[cols.length - 1]}, pivot ${pivotRow - centre >= 0 ? '+' : ''}${pivotRow - centre} px from the tile centre`);
  });
}
