// Forja (the game's furnace, a_game/Assets/_Game/Art/Objects/Lights/Furnace/furnace.png) rebuilt with the stations kit
// so it can turn with the camera: 32x48, pivot (0.5, 0.2083) like the stations (row 38 = centre of the tile's top
// diamond). A 12x12 stone tower with a hipped roof, a chimney with embers in its mouth and the fire box on its lit face.
// One tag, one frame per camera view: frame k + 1 = camera yaw 45° + 45°·k. Fire and embers are on the "glow" layer.
// Run: node sprites/furnace/generate.js
const path = require('path');
const { writeAnim, writePalette } = require(path.join(__dirname, '..', '..', 'tools', 'pixgen.js'));
const { Scene, box, union, shade, bricks, splitGlow, hash, clamp } = require('../stations_kit');
const { PAL, GLOW, STONE } = require('../stations_parts');
const DIR = __dirname;
const W = 32, H = 48, VIEWS = 8;

const C = 8, HALF = 6, BODY = 19;                      // tower: 12x12 around the tile centre, 19 tall
const CH = 2.3, CH_TOP = 34, ROOF_TOP = 25.5;          // chimney half side and top, where the roof meets it

// hipped roof: a square frustum from HALF at BODY to CH at ROOF_TOP
const K = (HALF - CH) / (ROOF_TOP - BODY), KN = Math.hypot(1, K);
const roof = p => Math.max(
  (Math.abs(p[0] - C) + K * (p[2] - BODY) - HALF) / KN,
  (Math.abs(p[1] - C) + K * (p[2] - BODY) - HALF) / KN,
  BODY - 0.01 - p[2], p[2] - ROOF_TOP);

// the fire box: an arch on the left face (+v), seen in the first view
const FU = 7.7, FW = 2.7, FZ0 = 1.4, FZ1 = 8.4;
const inArch = (u, z) => { const d = Math.abs(u - FU); return d < FW && z > FZ0 && z < FZ1 + Math.sqrt(Math.max(0, FW * FW - d * d)) * 0.8; };
// mortar one step darker on every face, like the hand-drawn furnace
const mortar = bricks(6, 3, 9);
const stone = shade(STONE, ctx => (ctx.face === 'top' ? mortar(ctx) : Math.abs(mortar(ctx))));
const bodyMat = ctx => {
  if (ctx.face !== 'left' || !inArch(ctx.u, ctx.z)) return stone(ctx);
  if (!inArch(ctx.u - 0.8, ctx.z) || !inArch(ctx.u + 0.8, ctx.z) || !inArch(ctx.u, ctx.z + 0.8)) return 'C';
  const d = Math.abs(ctx.u - FU), fl = 6.4 - d * 1.3 + (hash(Math.floor(ctx.u * 1.4), 0, 5) - 0.5) * 2;
  if (ctx.z < FZ0 + 1.2) return hash(Math.floor(ctx.u * 1.4), 1, 6) < 0.5 ? 'R' : 'r';
  const t = (ctx.z - FZ0 - 1.2) / fl;
  return t > 1 ? 'c' : t > 0.7 ? 'r' : t > 0.4 ? 'f' : t > 0.15 ? 'y' : 'Y';
};
// roof slopes: courses of slabs running round the roof
const roofMat = shade(STONE, ctx => {
  const row = Math.floor((ctx.z - BODY) / 1.6);
  if (((ctx.z - BODY) % 1.6) < 0.45) return 1;
  const along = Math.abs(ctx.u - C) > Math.abs(ctx.v - C) ? ctx.v : ctx.u;
  return hash(Math.floor((along + row * 1.7) / 2.6), row, 4) < 0.18 ? 1 : 0;
});
// chimney: stone, the mouth dark with embers
const chimneyMat = ctx => {
  if (ctx.face === 'top' && Math.max(Math.abs(ctx.u - C), Math.abs(ctx.v - C)) < CH - 0.9) {
    const h = hash(ctx.x, ctx.y, 3);
    return h < 0.3 ? 'r' : h < 0.45 ? 'f' : 'c';
  }
  const t = bricks(3, 3, 12)(ctx);
  return shade(STONE, () => (ctx.face === 'top' ? t : Math.abs(t)))(ctx);
};

function furnace(yaw) {
  const s = new Scene(W, H, 16, 30, { yaw, cu: C, cv: C });
  s.add({ outline: 'O', solids: [
    { d: box([C, C, BODY / 2], [HALF, HALF, BODY / 2]), mat: bodyMat },
    { d: roof, mat: roofMat }] });
  s.add({ outline: 'O', bias: 3, solids: [{ d: box([C, C, (ROOF_TOP - 1 + CH_TOP) / 2], [CH, CH, (CH_TOP - ROOF_TOP + 1) / 2]), mat: chimneyMat }] });
  return s;
}

writePalette(DIR, PAL);
writeAnim(DIR, 'furnace', Array.from({ length: VIEWS }, (_, k) => {
  const { main, glow } = splitGlow(furnace(k * 360 / VIEWS).render(), GLOW);
  return { ms: 250, canvas: main, layers: { glow } };
}));
console.log('furnace:', VIEWS, 'views');
