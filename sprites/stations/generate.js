// Work stations, one tile each, 32x48 like the game's furnace (pivot 0.5, 0.2083: row 38 is the centre of the tile's
// top diamond). One tag per station, one frame per camera view (see VIEWS at the end); fire, embers and the glowing brew sit on the "glow" layer,
// which is the station's emissive map (_e). Modelled with ../stations_kit.js.
//   anvil          yunque: anvil (horn to the left) on an iron-banded stump, a hot bar on its face
//   drying_rack    secadero: rack with fish and strips of meat hanging from the pole, a tub of salt below
//   cooking_hearth fogón: stone stove with a fire box, a stew pot and a pan (egg, sausage) on the iron plate
//   workbench      mesa de trabajo: plank bench with saw, square and chisel on its back board, boards on the shelf
//   cauldron       caldero: iron cauldron on a ring of stones over embers, glowing brew and a paddle
//   tanning_rack   curtidor: leaning frame with a hide laced into it, propped from behind
// Run: node sprites/stations/generate.js
const path = require('path');
const { writeAnim, writePalette } = require(path.join(__dirname, '..', '..', 'tools', 'pixgen.js'));
const K = require('../stations_kit');
const { Scene, box, cyl, cone, ellipsoid, rod, union, sub, flat, shade, grain, bricks, splitGlow, hash, R2 } = K;
const DIR = __dirname;

const { PAL, GLOW, STONE, WOOD, IRON, CUT, relB, addAnvil } = require('../stations_parts');
const W = 32, H = 48;
const scene = yaw => new Scene(W, H, 16, 30, { yaw, cu: 8, cv: 8 });   // world (0,0,0) = top corner of the tile; tile centre (8,8,0) -> row 38

// ================================================================ anvil
function anvil(yaw) {
  const s = scene(yaw);
  addAnvil(s, 8, 8.4);
  return s;
}

// ================================================================ drying rack
// hanging things, drawn by hand: a fish by its tail (silver or dried), a strip of meat
const FISH_S = ['..z..', '..Z..', '.xsx.', '..s..', '.sSs.', '.SSsx', '.SSsx', '.SSsx', '.SXsx', '..sx.', '..s..'];
const FISH_G = ['..z..', '..Z..', '.jgj.', '..g..', '.gGg.', '.GGgj', '.GGgj', '.GGgj', '.GcGj', '..gj.', '..g..'];
const MEAT = ['.z.', '.Z.', 'qpq', 'pPq', 'ppq', 'qPp', 'ppq', 'qpq', '.q.'];
function dryingRack(yaw) {
  const s = scene(yaw), cu = 8, cv = 8.4, PZ = 20.5;
  const legs = [];
  for (const a of [-8, 8]) legs.push(rod([a, -3.2, 0], [a, 0.9, PZ + 3.2], 0.7, 0.55), rod([a, 3.2, 0], [a, -0.9, PZ + 3.2], 0.7, 0.55));
  const woodMat = shade(WOOD, ctx => (hash(Math.floor(ctx.z / 2), Math.floor(ctx.a), 7) < 0.2 ? 1 : 0));
  s.add({ outline: 'o', bias: 2, solids: legs.map(l => ({ d: flat(cu, cv, l), mat: woodMat })) });
  s.add({ outline: 'o', bias: 2, solids: [{ d: flat(cu, cv, rod([-10.6, 0, PZ], [10.6, 0, PZ], 0.75)), mat: woodMat },
    { d: flat(cu, cv, rod([-8, -2.6, 4.5], [8, -2.6, 4.5], 0.5)), mat: woodMat }] });
  // salt tub at the front
  const tu = 10.6, tv = 11.6;
  s.add({ outline: 'o', solids: [{ d: sub(cyl(tu, tv, 2.6, 0, 3.4), cyl(tu, tv, 2.0, 2.6, 9)), mat: shade(WOOD, ctx => (ctx.z > 1.1 && ctx.z < 1.9 ? 'N' : 0)) },
    { d: cyl(tu, tv, 2.1, 0, 2.9), mat: ctx => (hash(ctx.x, ctx.y, 2) < 0.3 ? 's' : 'S') }] });
  // what hangs from the pole: screen x offsets from the tile centre
  const items = [[-8, FISH_S], [-4, MEAT], [-0.5, FISH_G], [3, MEAT], [6.5, FISH_S]];
  for (const [X, rows] of items) {
    const [du, dv] = K.fromFlat(X / R2, 0.9);
    s.stampAt([cu + du, cv + dv, PZ - 0.6], Math.floor(rows[0].length / 2), 0, rows, { outline: 'O' });
  }
  return s;
}

// ================================================================ cooking hearth
function cookingHearth(yaw) {
  const s = scene(yaw), u0 = 1.8, u1 = 14.4, v0 = 2.2, v1 = 14.6, top = 10;
  // fire box on the lit (left) face: an arch with flames and logs
  const arch = (u, z) => { const hw = 3.4, d = Math.abs(u - 8.2); return d < hw && z > 1.2 && z < 5.4 + Math.sqrt(Math.max(0, hw * hw - d * d)) * 0.5; };
  const fire = ctx => {
    if (ctx.face !== 'left' || !arch(ctx.u, ctx.z)) return shade(STONE, bricks(4, 3, 5))(ctx);
    if (!arch(ctx.u - 0.9, ctx.z) || !arch(ctx.u + 0.9, ctx.z) || !arch(ctx.u, ctx.z + 0.9)) return 'c';
    const d = Math.abs(ctx.u - 8.2), fl = 4.6 - d * 0.9 + (hash(Math.floor(ctx.u), 0, 3) - 0.5) * 1.6;
    if (ctx.z < 2.4) return hash(Math.floor(ctx.u), 1, 4) < 0.5 ? 'D' : 'R';
    const t = (ctx.z - 2.4) / fl;
    return t > 1 ? 'C' : t > 0.75 ? 'r' : t > 0.45 ? 'f' : t > 0.2 ? 'y' : 'Y';
  };
  s.add({ outline: 'O', solids: [{ d: box([(u0 + u1) / 2, (v0 + v1) / 2, top / 2], [(u1 - u0) / 2, (v1 - v0) / 2, top / 2]), mat: fire }] });
  // iron plate on top
  s.add({ outline: null, solids: [{ d: box([(u0 + u1) / 2, (v0 + v1) / 2, top + 0.4], [(u1 - u0) / 2 - 0.4, (v1 - v0) / 2 - 0.4, 0.4]), mat: shade(IRON, () => 1) }] });
  // stew pot at the back right, a pan with an egg and a sausage at the front left
  const pu = 10.6, pv = 6.0, pr = 3.4, pt = top + 6.2;
  s.add({ outline: 'O', bias: 3, solids: [
    { d: sub(cone(pu, pv, top + 0.8, pt, pr - 0.6, pr), cyl(pu, pv, pr - 0.7, pt - 1.2, 40)), mat: shade(IRON, ctx => (ctx.z > pt - 1.0 ? -1 : 0)) },
    { d: cyl(pu, pv, pr - 0.6, top, pt - 1.0), mat: ctx => (hash(ctx.x, ctx.y, 9) < 0.25 ? 'h' : hash(ctx.x, ctx.y, 8) < 0.2 ? 'H' : 'e') },
    { d: rod([pu - pr - 0.6, pv, pt - 1.6], [pu - pr + 0.2, pv, pt - 1.6], 0.45), mat: shade(IRON) },
    { d: rod([pu, pv + pr - 0.2, pt - 1.6], [pu, pv + pr + 0.6, pt - 1.6], 0.45), mat: shade(IRON) }] });
  const fu = 5.2, fv = 10.6, fr = 2.6, ft = top + 1.9;
  s.add({ outline: 'O', bias: 3, solids: [
    { d: sub(cyl(fu, fv, fr, top + 0.8, ft), cyl(fu, fv, fr - 0.6, ft - 0.6, 40)), mat: shade(IRON) },
    { d: rod([fu - 1.6, fv + 1.6, ft - 0.3], [fu - 4.4, fv + 4.4, ft + 0.5], 0.4), mat: shade(IRON) },
    { d: cyl(fu + 0.4, fv - 0.3, 1.0, top, ft - 0.4), mat: () => 'S' },
    { d: cyl(fu + 0.4, fv - 0.3, 0.55, top, ft - 0.25), mat: () => 'G' },
    { d: rod([fu - 1.2, fv + 0.6, ft - 0.5], [fu + 0.2, fv + 1.8, ft - 0.5], 0.45), mat: () => 'p' }] });
  return s;
}

// ================================================================ workbench
// tools hanging on the back board, drawn by hand: saw, hammer, square, chisel
const TOOLS = [
  '..E..........E....E......',
  '..z..........z...mMn..m..',
  '.MMMMMMMMwWw..m...W...m..',
  'Mmmmmmmmmw.w..m...w...m..',
  '.nNnNnNnNwWw..m...w...mm.',
  '..............mmmmW...m..',
  '..................W...w..',
  '......................w..',
];
function workbench(yaw) {
  const s = scene(yaw), cu = 8, cv = 8.4, top = 10, th = 1.6, LA = 9.6, B0 = -2.6, B1 = 3.0;
  const TOP = ['T', 'W', 'w', 'd', 'D'];
  const slab = shade(TOP, ctx => (ctx.face === 'top' ? (((relB(ctx, cu, cv) - B0) % 1.9 + 1.9) % 1.9 < 0.5 ? 1 : 0) : grain('a', 0, 1)(ctx)));
  const legs = [];
  for (const a of [-LA + 1.4, LA - 1.4]) for (const b of [B0 + 1.0, B1 - 1.0]) legs.push(box([a, b, top / 2], [0.8, 0.8, top / 2]));
  s.add({ outline: 'o', bias: 2, solids: [
    { d: flat(cu, cv, union(...legs)), mat: shade(WOOD) },
    { d: flat(cu, cv, box([0, (B0 + B1) / 2, 2.6], [LA - 1.4, (B1 - B0) / 2 - 0.6, 0.45])), mat: shade(WOOD) },
    { d: flat(cu, cv, box([0, (B0 + B1) / 2, top + th / 2], [LA, (B1 - B0) / 2, th / 2])), mat: slab }] });
  // boards on the shelf
  s.add({ outline: 'o', bias: 2, solids: [
    { d: flat(cu, cv, box([-0.6, 0.6, 3.5], [6.6, 1.4, 0.45])), mat: shade(CUT) },
    { d: flat(cu, cv, box([0.4, 0.2, 4.4], [5.4, 1.2, 0.45])), mat: shade(CUT) }] });
  // back board on two uprights
  const ZB = top + th, ZT = top + th + 9.6;
  s.add({ outline: 'o', bias: 2, solids: [
    { d: flat(cu, cv, box([0, B0 + 0.5, (ZB + ZT) / 2], [LA - 0.6, 0.4, (ZT - ZB) / 2])), mat: shade(WOOD, grain('a', 2.4, 4)) },
    { d: flat(cu, cv, box([-LA + 1.4, B0 + 1.1, (ZB + ZT + 1) / 2], [0.7, 0.3, (ZT + 1 - ZB) / 2])), mat: shade(WOOD) },
    { d: flat(cu, cv, box([LA - 1.4, B0 + 1.1, (ZB + ZT + 1) / 2], [0.7, 0.3, (ZT + 1 - ZB) / 2])), mat: shade(WOOD) }] });
  const [bx, by] = s.proj(cu + K.fromFlat(0, B0 + 1)[0], cv + K.fromFlat(0, B0 + 1)[1], ZT);
  // painted just in front of the back board, so they turn with the bench and the board hides them from behind
  s.decal(Math.round(bx) - 12, Math.round(by) + 1, TOOLS, flat(cu, cv, box([0, B0 + 1.45, (ZB + ZT + 2) / 2], [LA, 0.15, (ZT + 2 - ZB) / 2])), { back: () => '.' });
  // a board and shavings on the top
  s.add({ outline: 'o', bias: 2, solids: [{ d: flat(cu, cv, box([-2.4, 1.0, top + th + 0.4], [4.4, 1.1, 0.4])), mat: shade(CUT) }] });
  s.add({ outline: null, solids: [{ d: union(flat(cu, cv, cyl(4.4, 0.8, 0.6, top, top + th + 0.7)), flat(cu, cv, cyl(5.6, 1.8, 0.5, top, top + th + 0.6))), mat: () => 'T' }] });
  return s;
}

// ================================================================ cauldron
function cauldron(yaw) {
  const s = scene(yaw), cu = 8, cv = 8.4, cz = 8.4, R = 6.2;
  // ring of stones with embers inside
  const stones = [];
  for (let k = 0; k < 9; k++) {
    const t = k / 9 * Math.PI * 2 + 0.3, r = 6.4;
    stones.push(ellipsoid([cu + Math.cos(t) * r, cv + Math.sin(t) * r, 0.6], [1.7, 1.7, 1.6 + (k % 3) * 0.3]));
  }
  s.add({ outline: 'O', bias: 2, solids: [{ d: union(...stones), mat: shade(STONE) }] });
  s.add({ outline: null, rim: false, solids: [{ d: cyl(cu, cv, 5.2, 0, 0.8), mat: ctx => (hash(ctx.x, ctx.y, 5) < 0.4 ? 'R' : hash(ctx.x, ctx.y, 6) < 0.5 ? 'r' : 'C') }] });
  // legs, the pot and its rim
  const legs = [0.6, 2.7, 4.8].map(t => rod([cu + Math.cos(t) * 3.4, cv + Math.sin(t) * 3.4, cz - 3.5], [cu + Math.cos(t) * 4.4, cv + Math.sin(t) * 4.4, 0.6], 0.5));
  const rimZ = cz + 4.2;
  const pot = sub(union(ellipsoid([cu, cv, cz], [R, R, 5.6]), sub(cyl(cu, cv, 5.0, rimZ - 0.8, rimZ + 0.6), cyl(cu, cv, 4.0, 0, 40))),
    cyl(cu, cv, 4.0, rimZ - 1.4, 40), cyl(cu, cv, 9, rimZ + 0.6, 40));
  s.add({ outline: 'O', bias: 3, solids: [{ d: union(pot, ...legs), mat: shade(['m', 'n', 'N', 'I', 'I'], ctx => (ctx.z > rimZ - 0.8 && ctx.face !== 'top' ? -1 : 0)) }] });
  // the brew (emissive) and a paddle standing in it
  s.add({ outline: null, rim: false, solids: [{ d: cyl(cu, cv, 4.1, cz, rimZ - 1.0), mat: ctx => { const h = hash(ctx.x, ctx.y, 11); return h < 0.18 ? 'V' : h < 0.75 ? 'v' : 'u'; } }] });
  s.add({ outline: 'o', bias: 2, solids: [{ d: rod([cu + 1.2, cv - 0.6, rimZ - 1.0], [cu + 4.4, cv - 4.0, rimZ + 7.5], 0.45), mat: shade(WOOD) }] });
  return s;
}

// ================================================================ tanning rack
// a hide stretched flesh side out: four legs to the corners, neck on top, tail below; fur shows at the rim
const HIDE = [
  'KK.....kKk.....KK',
  '.Kkk..kklkk..kkK.',
  '..kllkllLllkllk..',
  '..klLLLLLLLLLlk..',
  '...lLLLLLLLLLl...',
  '...kLLLLLLLLLk...',
  '....lLLLLLLLl....',
  '....lLLLLLLll....',
  '...kLLLLLLLLlk...',
  '...lLLLLLLLLll...',
  '..klLLLLLLLLllk..',
  '..kllklllllkllk..',
  '.Kkk...klk...kkK.',
  'KK......K......KK',
];
function tanningRack(yaw) {
  const s = scene(yaw), cu = 8, cv = 8.4, B0 = 1.4, B1 = -1.6, ZT = 22, ZB = 3.6, PX = 7.6;
  const woodMat = shade(WOOD, ctx => (hash(Math.floor(ctx.z / 2), Math.floor(ctx.a), 3) < 0.2 ? 1 : 0));
  const at = z => B0 + (B1 - B0) * z / ZT;                     // the frame leans back
  s.add({ outline: 'o', bias: 2, solids: [
    { d: flat(cu, cv, rod([-PX, B0, 0], [-PX, B1, ZT + 1.5], 0.75)), mat: woodMat },
    { d: flat(cu, cv, rod([PX, B0, 0], [PX, B1, ZT + 1.5], 0.75)), mat: woodMat },
    { d: flat(cu, cv, rod([-PX - 1.6, at(ZT - 1), ZT - 1], [PX + 1.6, at(ZT - 1), ZT - 1], 0.65)), mat: woodMat },
    { d: flat(cu, cv, rod([-PX - 1.0, at(ZB), ZB], [PX + 1.0, at(ZB), ZB], 0.6)), mat: woodMat },
    // props at the back keep it standing
    { d: flat(cu, cv, rod([-PX, -6.2, 0], [-PX, at(14) - 0.4, 14], 0.5)), mat: woodMat },
    { d: flat(cu, cv, rod([PX, -6.2, 0], [PX, at(14) - 0.4, 14], 0.5)), mat: woodMat }] });
  // the hide and its cords on a small canvas spanning the inside of the frame
  const pt = z => s.proj(cu + K.fromFlat(0, at(z))[0], cv + K.fromFlat(0, at(z))[1], z);
  const [x0, yTop] = pt(ZT - 1), [, yBot] = pt(ZB);
  const inner = Math.round(PX * R2) - 1, Wd = inner * 2 + 1, Hd = Math.round(yBot - yTop) - 1;
  const c = new (require(path.join(__dirname, '..', '..', 'tools', 'pixgen.js')).Canvas)(Wd, Hd);
  const hx = Math.floor((Wd - HIDE[0].length) / 2), hy = Math.max(0, Math.floor((Hd - HIDE.length) / 2));
  const R = Wd - 1, B = Hd - 1, hw = HIDE[0].length - 1, hh = HIDE.length - 1;
  const cords = [[[0, 0], [0, 0]], [[hw, 0], [R, 0]], [[0, hh], [0, B]], [[hw, hh], [R, B]], [[8, 0], [8, -9]], [[8, hh], [8, B]],
    [[4, 6], [0, 6]], [[hw - 4, 6], [R, 6]]];
  for (const [[ax, ay], [bx, by]] of cords) c.line(hx + ax, hy + ay, by === 0 || by === B || bx === 0 || bx === R ? bx : hx + bx, by === -9 ? 0 : by === 0 || by === B ? by : hy + by, 'z');
  // one step darker than the rows read, so it looks like leather: flesh 'l', a lighter patch toward the light, rim 'k'/'K'
  const tone = { L: 'l', l: 'k', k: 'K', K: 'E' };
  c.stamp(hx, hy, HIDE.map((r, y) => [...r].map((k, x) => (k === 'L' && x + y < 10 ? 'L' : tone[k] || k)).join('')));
  // painted on a thin sheet in the frame's leaning plane; from behind it shows the darker fur side
  const sheet = flat(cu, cv, p => Math.max(Math.abs(p[1] - at(p[2])) * 0.98 - 0.3, Math.abs(p[0]) - PX, ZB - 1.5 - p[2], p[2] - ZT));
  const fur = { L: 'k', l: 'K', k: 'K', K: 'E' };
  s.decal(Math.round(x0) - inner, Math.round(yTop) + 1, c.rows(), sheet, { back: k => fur[k] || k });
  return s;
}

const STATIONS = { anvil, drying_rack: dryingRack, cooking_hearth: cookingHearth, workbench, cauldron, tanning_rack: tanningRack };
// one frame per camera view: frame k + 1 is the station seen with the game's camera yaw at 45° + 45°·k (frame 1 = the
// default isometric view). The game picks k = round((yaw − 45) / 45) mod 8; these are real turns, never flips.
const VIEWS = 8;
for (const [name, make] of Object.entries(STATIONS)) {
  writePalette(DIR, PAL);
  writeAnim(DIR, name, Array.from({ length: VIEWS }, (_, k) => {
    const { main, glow } = splitGlow(make(k * 360 / VIEWS).render(), GLOW);
    return { ms: 250, canvas: main, layers: { glow } };
  }));
}
console.log('stations:', Object.keys(STATIONS).join(' '));
