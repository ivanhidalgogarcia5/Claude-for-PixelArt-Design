// Smithy (herrería), a 2x2-tile work station, 64x96. The footprint's centre (where the four tiles meet) is row 78,
// so the pivot is (0.5, 0.1875). One frame; coals, the ash-pit glow and the hot bar are on the "glow" layer (_e map).
// On a flagstone floor: brick forge with a glowing firepot, its hood and chimney in the back corner; bellows on the
// forge's left; anvil on its stump in the right corner; quench tub and a heap of coal in front.
// Modelled with ../stations_kit.js, sharing palette and parts with sprites/stations (../stations_parts.js).
// Run: node sprites/station_smithy/generate.js
const path = require('path');
const { writeAnim, writePalette } = require(path.join(__dirname, '..', '..', 'tools', 'pixgen.js'));
const { Scene, box, rod, ellipsoid, union, inter, shade, bricks, splitGlow, hash } = require('../stations_kit');
const { PAL, GLOW, STONE, WOOD, IRON, LEATHER, addAnvil, addTub } = require('../stations_parts');
const DIR = __dirname;

const W = 64, H = 96;
const s = new Scene(W, H, 32, 62);   // world (0,0,0) = top corner of the 2x2 footprint; its centre (16,16,0) -> row 78
const FLOOR = 1.4;

// flagstone floor: staggered slabs, joints one step darker; its sides in courses
const flags = ctx => {
  if (ctx.face !== 'top') return bricks(5, 2, 8)(ctx) + 1;
  const row = Math.floor(ctx.v / 4.2), off = (row % 2) * 2.3 + hash(row, 0, 4) * 1.5, col = Math.floor((ctx.u + off) / 5.2);
  const ju = ((ctx.u + off) % 5.2 + 5.2) % 5.2 < 0.8, jv = (ctx.v % 4.2 + 4.2) % 4.2 < 0.8;
  if (ju || jv) return 2;
  return 1 + (hash(col, row, 6) < 0.25 ? 1 : 0);
};
s.add({ outline: 'O', ao: 0, solids: [{ d: box([16, 16, FLOOR / 2], [15, 15, FLOOR / 2]), mat: shade(STONE, flags) }] });

// forge in the back corner: brick hearth, firepot of coals on the front half of its top, ash pit on the lit face
const hu0 = 2.5, hu1 = 14.5, hv0 = 2.5, hv1 = 13.6, HT = FLOOR + 8.6;
const inPot = (u, v) => u > 5.2 && u < 13.2 && v > 8.2 && v < 12.6;
const pit = (u, z) => Math.abs(u - 9.2) < 2.6 && z > FLOOR + 0.9 && z < FLOOR + 3.0 + Math.sqrt(Math.max(0, 6.76 - (u - 9.2) ** 2)) * 0.6;
const forgeMat = ctx => {
  if (ctx.face === 'top' && inPot(ctx.u, ctx.v)) {
    if (!inPot(ctx.u - 0.8, ctx.v) || !inPot(ctx.u + 0.8, ctx.v) || !inPot(ctx.u, ctx.v - 0.8) || !inPot(ctx.u, ctx.v + 0.8)) return 'C';
    const h = hash(ctx.x, ctx.y, 21), d = Math.hypot((ctx.u - 9.2) / 3.6, (ctx.v - 10.4) / 2.2);
    return d < 0.45 ? (h < 0.5 ? 'Y' : 'y') : d < 0.8 ? (h < 0.35 ? 'y' : h < 0.75 ? 'f' : 'r') : (h < 0.3 ? 'f' : h < 0.65 ? 'r' : h < 0.85 ? 'R' : 'c');
  }
  if (ctx.face === 'left' && pit(ctx.u, ctx.z)) {
    if (!pit(ctx.u - 0.8, ctx.z) || !pit(ctx.u + 0.8, ctx.z) || !pit(ctx.u, ctx.z + 0.8)) return 'c';
    return ctx.z < FLOOR + 2.0 ? (hash(ctx.x, ctx.y, 3) < 0.5 ? 'r' : 'R') : 'C';
  }
  return shade(STONE, bricks(4, 3, 12))(ctx);
};
s.add({ outline: 'O', solids: [{ d: box([(hu0 + hu1) / 2, (hv0 + hv1) / 2, (FLOOR + HT) / 2], [(hu1 - hu0) / 2, (hv1 - hv0) / 2, (HT - FLOOR) / 2]), mat: forgeMat }] });

// hood over the back half of the hearth, stepping in to the chimney
const chim = union(
  box([8.5, 5.2, HT + 2.4], [6.0, 2.7, 2.4]),
  box([8.4, 5.0, HT + 5.6], [4.6, 2.3, 1.0]),
  box([8.0, 4.9, HT + 14.4], [2.8, 2.0, 8.0]),
  box([8.0, 4.9, HT + 23.0], [3.4, 2.6, 0.8]),
);
const chimMat = ctx => (ctx.face === 'top' && Math.abs(ctx.u - 8) < 2.4 && Math.abs(ctx.v - 4.9) < 1.6 && ctx.z > HT + 23.5 ? 'c' : shade(STONE, bricks(4, 3, 14))(ctx));
s.add({ outline: 'O', solids: [{ d: chim, mat: chimMat }] });

// bellows on a stand at the forge's left (lit) side, pointing back into it: boards top and bottom, pleated leather between
const bu = 7.4, bv0 = hv1 + 1.4, bv1 = hv1 + 8.4, BZ = FLOOR + 4.6;
s.add({ outline: 'o', solids: [
  { d: union(box([bu, bv0 + 1.2, (FLOOR + BZ) / 2], [1.8, 0.7, (BZ - FLOOR) / 2]), box([bu, bv1 - 1.2, (FLOOR + BZ) / 2], [1.8, 0.7, (BZ - FLOOR) / 2])), mat: shade(WOOD) }] });
const wedge = p => Math.max(box([bu, (bv0 + bv1) / 2, BZ + 3], [2.5, (bv1 - bv0) / 2, 3])(p), p[2] - (BZ + 1.3 + (p[1] - bv0) * 0.45));
const pleats = ctx => (Math.floor((ctx.z - BZ) / 0.9) % 2 ? 1 : 0);
s.add({ outline: 'o', solids: [
  { d: inter(wedge, p => p[2] - (BZ + 0.6)), mat: shade(WOOD) },
  { d: wedge, mat: ctx => (ctx.face === 'top' ? shade(WOOD)(ctx) : shade(LEATHER, pleats)(ctx)) }] });
s.add({ outline: 'O', solids: [{ d: rod([bu, hv1 - 0.6, BZ + 1.0], [bu, bv0 + 0.6, BZ + 1.0], 0.6), mat: shade(IRON) }] });
s.add({ outline: 'o', solids: [{ d: rod([bu, bv1 - 0.6, BZ + 4.6], [bu, bv1 + 1.8, BZ + 9.8], 0.45), mat: shade(WOOD) }] });

// anvil in the right corner, quench tub in the left one
addAnvil(s, 26.4, 7.0, { z0: FLOOR });
addTub(s, 4.6, 27.2, 3.3, 7.0, { z0: FLOOR, fill: 0.9, top: ctx => (hash(ctx.x, ctx.y, 2) < 0.15 ? 'A' : ctx.v < 26 ? 'B' : 'a') });

// coal bin in front: a plank crate heaped with lumps that catch the light
const cu0 = 19.6, cu1 = 26.4, cv0 = 20.6, cv1 = 26.2, CZ = FLOOR + 3.2;
s.add({ outline: 'o', solids: [{ d: inter(box([(cu0 + cu1) / 2, (cv0 + cv1) / 2, (FLOOR + CZ) / 2], [(cu1 - cu0) / 2, (cv1 - cv0) / 2, (CZ - FLOOR) / 2]),
  p => -box([(cu0 + cu1) / 2, (cv0 + cv1) / 2, CZ], [(cu1 - cu0) / 2 - 0.6, (cv1 - cv0) / 2 - 0.6, 0.8])(p)),
  mat: shade(WOOD, ctx => (ctx.face !== 'top' && Math.abs(ctx.z - FLOOR - 1.6) < 0.35 ? 1 : 0)) }] });
const lumps = [];
for (let k = 0; k < 16; k++) {
  const t = k * 2.4, r = (k % 5) * 0.55;
  lumps.push(ellipsoid([23 + Math.cos(t) * r * 1.2, 23.4 + Math.sin(t) * r, CZ + 0.6 - r * 0.35], [1.0, 1.0, 0.8]));
}
s.add({ outline: null, solids: [{ d: union(...lumps), mat: shade(['n', 'N', 'I', 'c', 'c'], ctx => (hash(ctx.x, ctx.y, 9) < 0.15 ? -1 : 0)) }] });

// iron bars stacked by the bellows
const bars = [];
for (const [u, v, z] of [[12.6, 22.6, 0], [13.0, 24.0, 0], [12.8, 23.3, 1]]) bars.push(box([u, v, FLOOR + 0.45 + z * 0.9], [2.0, 0.6, 0.45]));
s.add({ outline: 'O', solids: [{ d: union(...bars), mat: shade(IRON) }] });

const c = s.render(), { main, glow } = splitGlow(c, GLOW);
writePalette(DIR, PAL);
writeAnim(DIR, 'idle', [{ ms: 100, canvas: main, layers: { glow } }]);
console.log('station_smithy: idle');
