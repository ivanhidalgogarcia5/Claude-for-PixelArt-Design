// Shared palette and parts for the work stations (sprites/stations, sprites/station_smithy), built on stations_kit.js.
const K = require('./stations_kit');
const { box, cyl, rod, union, sub, flat, shade, hash, R2 } = K;

const PAL = {
  O: '2a2630', o: '24160e',                                                     // outlines: stone/iron, wood/leather
  1: 'c8c4cc', 2: 'a8a4b0', 3: '8a8494', 4: '6a6472', 5: '4a4450',              // stone (the furnace's)
  W: 'd0965c', w: 'b47a46', d: '9a5e36', D: '7a4828', E: '54301c',              // wood
  T: 'f0cc90', t: 'd0a064',                                                     // cut wood
  M: 'd4d4de', m: '9c9cac', n: '6c6c7c', N: '46465a', I: '2c2a38',              // iron
  Y: 'fff4b0', y: 'ffc84a', f: 'f88a24', r: 'd8461a', R: '9a2a14',              // fire, hot metal (emissive)
  c: '1c1214', C: '2e2628',                                                     // soot, fire chamber
  L: 'f0d0a0', l: 'd0a070', k: 'a87048', K: '7a4a2e',                           // leather, hide
  S: 'e8f0f6', s: 'a8bccc', x: '6e8098', X: '44506a',                           // fish, silver
  G: 'f4d080', g: 'd09848', j: '9a6630',                                        // fish, dried
  P: 'f0a090', p: 'd05858', q: '9a3438', Q: '621e26',                           // meat
  z: 'e8d4a0', Z: 'b09058',                                                     // rope
  A: 'a8dcf4', a: '5aa0d4', B: '30609c',                                        // water
  V: 'd8ff9a', v: '7cdc5a', u: '34a04a', U: '1e6038',                           // brew (emissive)
  e: 'e8a858', h: 'b86a30', H: '5aa83c',                                        // stew, herbs
};
const GLOW = ['Y', 'y', 'f', 'r', 'R', 'V', 'v'];
const STONE = ['1', '2', '3', '4', '5'], WOOD = ['W', 'w', 'd', 'D', 'E'], IRON = ['M', 'm', 'n', 'N', 'I'];
const LEATHER = ['L', 'l', 'k', 'K', 'E'], CUT = ['T', 'T', 't', 'd', 'D'];

// flat coordinates of a hit relative to (cu, cv)
const relA = (ctx, cu, cv) => ((ctx.u - cu) - (ctx.v - cv)) / R2;
const relB = (ctx, cu, cv) => ((ctx.u - cu) + (ctx.v - cv)) / R2;
// bark: vertical streaks around a cylinder centred at (cu, cv)
const bark = (cu, cv, seed) => ctx => {
  if (ctx.face === 'top') return null;
  const ang = Math.atan2(ctx.v - cv, ctx.u - cu), col = Math.floor(ang * 5), r = hash(col, Math.floor(ctx.z / 3), seed);
  return r < 0.3 ? 1 : 0;
};
// end grain on a cut top: rings around (cu, cv), bark rim at radius R
const rings = (cu, cv, R) => ctx => {
  const d = Math.hypot(ctx.u - cu, ctx.v - cv);
  if (d > R - 0.9) return 'd';
  return Math.floor(d / 1.6) % 2 ? 't' : 'T';
};

// anvil side-on (horn to the left) on an iron-banded stump centred at (cu, cv), with a hot bar on its face
function addAnvil(s, cu, cv, { top = 8, R = 6.4, z0 = 0, bar = true } = {}) {
  const T = z0 + top;
  const stumpMat = ctx => (ctx.face === 'top' ? rings(cu, cv, R)(ctx) : shade(WOOD, bark(cu, cv, 3))(ctx));
  s.add({ outline: 'o', solids: [{ d: cyl(cu, cv, R, z0, T), mat: stumpMat }] });
  s.add({ outline: null, rim: false, solids: [{ d: sub(cyl(cu, cv, R + 0.35, z0 + 4.4, z0 + 5.8), cyl(cu, cv, R - 0.3, 0, 99)), mat: shade(IRON) }] });
  // arched feet, waist, face, horn to the left, heel to the right
  const F = T + 7.8, A = 0.6;                                  // top of the face, shift to the right
  const body = flat(cu, cv, union(
    sub(box([A, 0, T + 0.9], [3.9, 2.5, 0.9]), box([A, 0, T], [1.5, 3, 0.8])),
    box([A, 0, T + 3.2], [1.8, 1.3, 1.5]),
    box([A + 0.7, 0, F - 1.5], [5.9, 1.9, 1.5]),
    rod([A - 5.0, 0, F - 1.5], [A - 9.9, 0, F - 0.4], 1.5, 0.3),
  ));
  s.add({ outline: 'O', bias: 3, solids: [{ d: body, mat: shade(IRON) }] });
  if (bar) {
    const b = flat(cu, cv, box([A - 0.6, -0.2, F + 0.4], [2.6, 0.5, 0.4]));
    s.add({ outline: null, rim: false, solids: [{ d: b, mat: ctx => (ctx.face === 'top' ? (relA(ctx, cu, cv) < A - 2.4 ? 'Y' : 'y') : 'r') }] });
  }
  return F;
}

// wooden tub or barrel with iron hoops, filled to `fill` below the rim with `top` (a key or a material)
function addTub(s, cu, cv, r, h, { z0 = 0, hoops = [0.3, 0.7], fill = 0.6, top = 'B', staves = true } = {}) {
  const hoop = ctx => hoops.some(f => Math.abs(ctx.z - z0 - h * f) < 0.55) ? 'N' : 0;
  const stave = ctx => (staves && Math.floor((Math.atan2(ctx.v - cv, ctx.u - cu) + 4) * r / 1.6) % 2 ? 0 : 0);
  s.add({ outline: 'o', solids: [
    { d: sub(cyl(cu, cv, r, z0, z0 + h), cyl(cu, cv, r - 0.6, z0 + h - fill - 0.4, 99)), mat: shade(WOOD, ctx => hoop(ctx) || stave(ctx)) },
    { d: cyl(cu, cv, r - 0.5, z0, z0 + h - fill), mat: typeof top === 'function' ? top : () => top }] });
}

module.exports = { PAL, GLOW, STONE, WOOD, IRON, LEATHER, CUT, relA, relB, bark, rings, addAnvil, addTub };
