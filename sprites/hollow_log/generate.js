// Tronco hueco caído (map prop, forest): a fallen trunk lying on the ground across 2 tiles, in the look of the user's
// reference (2026-11-08): dull red-brown wood with smooth bands, thin walls round a big dark hollow, a warm lip at the
// open end, two rot holes on its back and a splintered break at the other end. Built with the stations kit so it keeps
// its place on the grid when a_game's orbit camera turns: one frame per camera view, frame k + 1 = camera yaw 45° + 45°·k.
//
// Format of a_game's view sheets (WorldObjectViews): every frame has the pivot at the footprint centre, 10 px above the
// bottom edge and centred in x. Two tags, one per footprint (the same log turned 90°):
//   horizontal: 2x1 footprint, along the game's x axis (kit -v): runs "/" on screen at the default camera
//   vertical:   1x2 footprint, along the game's z axis (kit -u): runs "\" on screen at the default camera
// Drawn as placed, so the game needs FrontView 7 (offset 0). The log is shorter than its footprint (26 of 32 units, plus
// splinters) so it never reaches the tiles' far corners.
// Run: node sprites/hollow_log/generate.js
const path = require('path');
const { writeAnim, writePalette } = require(path.join(__dirname, '..', '..', 'tools', 'pixgen.js'));
const { Scene, ellipsoid, sub, shade, hash } = require('../stations_kit');
const DIR = __dirname;
const W = 48, H = 40, PIVOT = 10, VIEWS = 8;

const PAL = {
  o: '1e1214',                                                      // outline
  A: '9a6652', B: '7c5046', C: '663f3a', D: '4e302e', E: '3a2224',  // bark: highlight, top, lit side, shaded side, deep
  k: '9e6a54', K: '764e44',                                         // bare wood at the ends: lit, shaded (above the bark)
  Y: 'a85a3e', X: '6a3a30', x: '1a0c0e',                            // hollow: warm lip, lip in shade, deep inside
};
const BARK = ['A', 'B', 'C', 'D', 'E'];

// ---------------------------------------------------------------- shape (object space: axis along v, centre at 0, 0)
// A round trunk seen from the game's 30° camera: 16 ground units = 1 tile, but 16 z units = 1 level (0.82 tile), so a
// round section is an ellipse with its z radius 1.22x the ground radius.
const RG = 4.9, RZ = 6.0, SINK = 0.8, ZC = RZ - SINK;     // outer section, sunk a little into the soil
const RGI = 3.6, RZI = 4.5, ZCI = ZC + 0.25;              // the hollow: thin walls, the bottom one a bit thicker
const HALF = 13;                                          // half length
const ang = p => Math.atan2((p[2] - ZC) / RZ, p[0] / RG); // angle around the axis: 0 = +u, π/2 = top
// the ends, by angle sector (0 = -u at the back, 2 = bottom, 5 = +u front, 7 = top): the +v end is a fairly clean open
// mouth, the -v end is broken into pointed splinters on its upper half
const SECTORS = 10;
const TEETH = { 1: [0, 0.2, 0.1, 0, 0.2, 0.5, 0.2, 0.6, 0.4, 0.1], [-1]: [0.6, 0, 0.2, 0.7, 1.4, 0.5, 2.6, 1.1, 2.9, 1.0] };
const endAt = (p, side) => {
  const t = ((ang(p) + Math.PI) / (2 * Math.PI)) * SECTORS, s = Math.floor(t) % SECTORS, f = t - Math.floor(t);
  const point = side < 0 ? 0.3 + 0.7 * (1 - Math.abs(2 * f - 1)) : 1;         // splinters taper to a point
  return HALF + TEETH[side][s] * point + 0.25 * Math.sin(ang(p)) * side;
};
const outer = p => {
  const k = Math.hypot(p[0] / RG, (p[2] - ZC) / RZ);
  const side = p[1] >= 0 ? 1 : -1;
  return Math.max((k - 1) * Math.min(RG, RZ), Math.abs(p[1]) - endAt(p, side), -p[2]);
};
const hollowK = p => Math.hypot(p[0] / RGI, (p[2] - ZCI) / RZI);
const hollow = p => (hollowK(p) - 1) * Math.min(RGI, RZI);
// rot holes through the shell, long along the grain: two on the upper front, one on the upper back (so the log turned
// 90° shows one at the default camera too)
const onShell = (deg, v) => { const a = deg * Math.PI / 180; return [RG * Math.cos(a), v, ZC + RZ * Math.sin(a)]; };
const HOLES = [
  ellipsoid(onShell(48, 1.0), [2.1, 3.2, 2.2]), ellipsoid(onShell(68, -6.2), [1.5, 2.0, 1.6]),
  ellipsoid(onShell(128, 4.0), [2.0, 2.9, 2.1]),
];
const log = sub(outer, hollow, ...HOLES);

// ---------------------------------------------------------------- materials
const fromEnd = ctx => HALF - Math.abs(ctx.v);
const isHollow = ctx => hollowK([ctx.u, ctx.v, ctx.z]) < 1.1;
const isHole = ctx => HOLES.some(h => h([ctx.u, ctx.v, ctx.z]) < 0.45);   // on the wall a hole cut
const isEnd = ctx => Math.abs(ctx.no[1]) > 0.62;
// a few long grain lines on the bark, one step darker
const grainLine = ctx => {
  const s = ang([ctx.u, ctx.v, ctx.z]) * 5.4, cell = Math.floor(s / 3.1);
  return ((s % 3.1) + 3.1) % 3.1 < 0.5 && hash(cell, Math.floor((ctx.v + 40) / 6), 3) < 0.35 ? 1 : 0;
};
const logMat = ctx => {
  if (isHole(ctx) && !isHollow(ctx)) return ctx.i <= 2 ? 'X' : 'x';         // the cut edge of a rot hole
  if (isHollow(ctx)) {
    const e = fromEnd(ctx);
    if (e > 1.8) return 'x';                                                 // deep inside (also what shows through the holes)
    if (e < 1.0 && ctx.no[2] > 0.25) return 'Y';                             // the bottom lip of the mouth always glows warm
    return !ctx.shadow && ctx.i <= 2 ? 'Y' : ctx.no[2] > 0.25 ? 'X' : 'x';
  }
  if (isEnd(ctx)) return ctx.i <= 2 ? 'k' : 'K';
  return shade(BARK, grainLine)(ctx);
};

function hollowLog(yaw) {
  const s = new Scene(W, H, W / 2, H - PIVOT, { yaw, cu: 0, cv: 0 });
  s.add({ outline: 'o', solids: [{ d: log, mat: logMat }] });
  return s.render();
}

writePalette(DIR, PAL);
const views = turn => Array.from({ length: VIEWS }, (_, k) => ({ ms: 250, canvas: hollowLog(k * 360 / VIEWS + turn) }));
writeAnim(DIR, 'horizontal', views(0));
writeAnim(DIR, 'vertical', views(90));
console.log('hollow_log: horizontal + vertical,', VIEWS, 'views each');
