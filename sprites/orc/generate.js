// Orc: armoured war-band soldier with an iron axe, about 2x the player's height, between the goblin and the ogre.
// Canvas 48x48, every frame and direction; the room around the body is for the axe swings. Pivot at (24, 38) = between the feet.
// Built in 3D like sprites/ogre: the body is a set of balls (u forward, v to its right, z up) placed from a pose's joints.
// Each direction projects the same balls, keeps the front-most per pixel and lights them from the top-left, so a pose
// reaches all five. The axe is its own "weapon" layer, cut where the body stands in front of it.
// Anims: idle 4, move 4, attack 4 (anticipation, action, impact, recovery), death 5 (falls on its face, held, play once).
// Run: node sprites/orc/generate.js   (then .\tools\build.ps1 -Sprite orc)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 48, H = 48, OX = 24, GY = 38, FORE = 0.35, UP_D = 0.34, FWD_D = 0.94;

writePalette(DIR, {
  // skin: highlight / light / mid / shadow (a deeper, cooler green than the goblin and the ogre), crease, outline
  A: '8fb56a', B: '5f8f4e', C: '3f6b44', D: '2b4a3e', E: '1e3330', O: '1a1620',
  // leather armour, dark trousers, red war-band cloth
  L: '8a5c3c', l: '56362a', P: '5c5068', p: '3c3248', R: 'a83a34', r: '6e2430',
  // iron, axe wood, axe edge
  M: 'c8ced6', m: '7f8796', n: '4c5060', w: '8e6038', x: '5a3a2a', G: 'f2f4f4',
  // tusks, eyes, hair, hit flash
  T: 'f4eedc', t: 'c8b894', Y: 'ff5a3c', H: '221c26', Z: 'ffffff',
  // swing smear and impact spark
  F: 'e8f6ff90', S: 'fff4c0',
});
const SKIN = ['A', 'B', 'C', 'D'], LEATHER = ['L', 'L', 'l', 'l'], PANTS = ['P', 'P', 'p', 'p'], CLOTH = ['R', 'R', 'r', 'r'];
const IRON = ['M', 'M', 'm', 'n'], WOOD = ['w', 'w', 'x', 'x'], EDGE = ['G', 'G', 'M', 'M'], TUSK = ['T', 'T', 'T', 't'], HAIR = ['H', 'H', 'H', 'H'];

const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };
const LIGHT = (() => { const l = [-0.5, -0.45, 0.74], m = Math.hypot(...l); return l.map(c => c / m); })();

// evenly spread points on the unit sphere
const sphere = n => Array.from({ length: n }, (_, i) => {
  const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), a = i * Math.PI * (3 - Math.sqrt(5));
  return [r * Math.cos(a), r * Math.sin(a), z];
});
const FINE = sphere(1800), COARSE = sphere(400);

// ---- model ----

const pt = (u, v, z) => ({ u, v, z });
// ball: centre p, radii ru/rv/rz, ramp, group (a crease is drawn where groups overlap)
const ball = (p, ru, rv, rz, ramp, group) => ({ ...p, ru, rv: rv ?? ru, rz: rz ?? ru, ramp, group });

function limb(out, pts, radii, ramp, group) {
  for (let s = 0; s + 1 < pts.length; s++) {
    const a = pts[s], b = pts[s + 1], n = Math.max(2, Math.ceil(Math.hypot(b.u - a.u, b.v - a.v, b.z - a.z) / 0.5));
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = radii[s] + (radii[s + 1] - radii[s]) * t;
      out.push(ball(pt(a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t, a.z + (b.z - a.z) * t), r, r, r, ramp, group));
    }
  }
}

// Pose: dz body height, lean upper body forward, sway sideways, twist axe shoulder forward, nod/hop head offsets,
// fL/fR feet and kL/kR knees, eL/hL and eR/hR elbows and hands, sw axe direction from the hand, or axe = {p, d, free}.
function bodyBalls(p) {
  const out = [], dz = p.dz || 0, lean = p.lean || 0, sway = p.sway || 0, twist = p.twist || 0, hipZ = 11 + dz, breath = p.breath || 0;
  const head = pt(2 + lean * 1.4 + (p.nod || 0), sway, hipZ + 15 + (p.hop || 0));
  for (const [side, k, f] of [[-1, p.kL, p.fL], [1, p.kR, p.fR]]) {
    const hip = pt(lean * 0.2, sway + side * 4, hipZ), ankle = pt(f.u, f.v, f.z + 2.4), g = `leg${side}`;
    limb(out, [hip, k], [3.4, 2.9], PANTS, g);
    limb(out, [k, ankle], [2.8, 2.5], LEATHER, g);
    out.push(ball(pt(f.u + 1.4, f.v, f.z + 1.7), 3.9, 2.9, 1.8, IRON, `foot${side}`));
  }
  // leather cuirass with a skin V at the neck, belt with an iron buckle, red cloth front and back
  out.push(ball(pt(lean * 0.4, sway, hipZ + 3), 5.5, 6.6, 5, LEATHER, 'torso'));
  out.push(ball(pt(lean, sway, hipZ + 8 + breath * 0.5), 5.5, 7.8, 5.6, LEATHER, 'torso'));
  out.push(ball(pt(lean + 3.6, sway, hipZ + 11 + breath * 0.5), 2.2, 3.2, 2.6, SKIN, 'neck'));
  out.push(ball(pt(lean * 0.3, sway, hipZ + 0.4), 6.2, 6.9, 1.9, ['n', 'n', 'n', 'n'], 'belt'));
  out.push(ball(pt(6 + lean * 0.3, sway, hipZ + 0.4), 1, 1.6, 1.4, IRON, 'buckle'));
  out.push(ball(pt(5.8 + lean * 0.3, sway, hipZ - 3), 1.1, 3, 3.4, CLOTH, 'cloth'));
  out.push(ball(pt(-5.8 + lean * 0.3, sway, hipZ - 3), 1.1, 3, 3.4, CLOTH, 'cloth'));
  for (const [side, e, h] of [[-1, p.eL, p.hL], [1, p.eR, p.hR]]) {
    const sh = pt(lean + side * twist, sway + side * 8.5, hipZ + 10.5 + breath * 0.5), g = `arm${side}`;
    limb(out, [sh, e], [3, 2.6], SKIN, g);
    limb(out, [e, h], [2.6, 2.4], LEATHER, g);
    out.push(ball(h, 2.8, 2.8, 2.8, SKIN, `hand${side}`));
    // iron pauldron with a spike pointing up and out
    out.push(ball(pt(sh.u, sh.v + side * 0.5, sh.z + 1), 3.8, 3.8, 3, IRON, `pauldron${side}`));
    limb(out, [pt(sh.u, sh.v + side * 1.5, sh.z + 3), pt(sh.u, sh.v + side * 3, sh.z + 5.6)], [1, 0.4], IRON, `pauldron${side}`);
  }
  // head: heavy jaw, tusks, pointed ears and a black mohawk
  out.push(ball(head, 4.6, 4.6, 4.4, SKIN, 'head'));
  out.push(ball(pt(head.u + 1.2, head.v, head.z - 2.8), 4.2, 5, 2.6, SKIN, 'jaw'));
  out.push(ball(pt(head.u + 4.5, head.v, head.z - 0.6), 1.2, 1.3, 1.1, SKIN, 'head'));
  for (const side of [-1, 1]) {
    limb(out, [pt(head.u - 0.5, head.v + side * 4.2, head.z + 0.4), pt(head.u - 1.4, head.v + side * 7, head.z + 2)], [1.2, 0.4], SKIN, 'ear');
    limb(out, [pt(head.u + 4.8, head.v + side * 2.4, head.z - 3), pt(head.u + 5, head.v + side * 2.7, head.z - 1.4)], [0.5, 0.3], TUSK, 'tusk');
  }
  limb(out, [pt(head.u + 3, head.v, head.z + 4), pt(head.u, head.v, head.z + 5.4), pt(head.u - 3.6, head.v, head.z + 3.6)], [0.8, 1.1, 0.7], HAIR, 'hair');
  return { balls: out, head };
}

// axe from the grip along d: wooden haft, iron head flared at its tips, turned 45 degrees so it reads from front and side
function axeBalls(hand, d) {
  const out = [], at = t => pt(hand.u + d[0] * t, hand.v + d[1] * t, hand.z + d[2] * t);
  limb(out, [at(-2), at(12)], [0.9, 1], WOOD, 'axe');
  const dot = d[0] * r2 + d[1] * r2, raw = [r2 - d[0] * dot, r2 - d[1] * dot, -d[2] * dot], m = Math.hypot(...raw) || 1, o = raw.map(a => a / m);
  for (let t = 6.5; t <= 12; t += 0.4) for (let s = 0.4; s <= 4.6; s += 0.4) {
    if (Math.abs(t - 9.5) > 0.8 + s * 0.42) continue;
    const c = at(t);
    out.push(ball(pt(c.u + o[0] * s, c.v + o[1] * s, c.z + o[2] * s), 0.6, 0.6, 0.6, s > 3.4 ? EDGE : IRON, 'axe'));
  }
  return out;
}

// ---- render ----

function renderer(dir, tilt) {
  const [fx, fy] = DIRS[dir], rx = -fy, ry = fx, cp = Math.cos(tilt.pitch), sp = Math.sin(tilt.pitch);
  // whole-body fall: rotate about the v axis, then shift
  const turn = (u, z) => [u * cp - z * sp, u * sp + z * cp];
  const toScreen = (u0, v, z0) => {
    const [u1, z1] = turn(u0, z0), u = u1 + tilt.du, z = z1 + tilt.dz;
    const X = u * fx + v * rx, Y = u * fy + v * ry;
    return [OX + X, GY - z + Y * FORE, Y * FWD_D + z * UP_D];
  };
  return { toScreen, turn, world: (u, v, z) => [u * fx + v * rx, u * fy + v * ry, z] };
}

const blank = () => Array.from({ length: H }, () => Array(W).fill(null));

function draw(balls, r, buf, label, onlyInFront) {
  for (const b of balls) {
    for (const n of Math.max(b.ru, b.rz) > 1.5 ? FINE : COARSE) {
      const [su, sz] = r.turn(n[0] / b.ru, n[2] / b.rz), [X, Y, Z] = r.world(su, n[1] / b.rv, sz);
      const m = Math.hypot(X, Y, Z);
      if (Y * FWD_D + Z * UP_D < 0) continue; // faces away from the camera
      const [sx, sy, d] = r.toScreen(b.u + n[0] * b.ru, b.v + n[1] * b.rv, b.z + n[2] * b.rz);
      const x = Math.floor(sx), y = Math.floor(sy);
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) throw `${label}: leaves the canvas at ${x},${y}`;
      const s = (X * LIGHT[0] + Y * LIGHT[1] + Z * LIGHT[2]) / m;
      const k = b.ramp[s > 0.8 ? 0 : s > 0.35 ? 1 : s > -0.15 ? 2 : 3];
      if (onlyInFront && onlyInFront[y][x] && onlyInFront[y][x].d >= d) continue;
      if (!buf[y][x] || d > buf[y][x].d) buf[y][x] = { d, k, g: b.group };
    }
  }
}

// dark crease on the far side of a depth jump between two body parts, so an arm reads against the chest
function toCanvas(buf, crease = 'O') {
  const c = new Canvas(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = buf[y][x];
    if (!p) continue;
    c.px[y][x] = p.k;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = buf[y + b] && buf[y + b][x + a];
      if (q && q.g !== p.g && q.d > p.d + 1.2) { c.px[y][x] = crease; break; }
    }
  }
  return c;
}

// eyes, brow and mouth as pixels on the head, only where they are the visible surface
function drawFace(c, buf, r, head, dead) {
  for (let v = -1.5; v <= 1.5; v += 0.5) {
    const [sx, sy, d] = r.toScreen(head.u + 5.2, head.v + v, head.z - 2), x = Math.floor(sx), y = Math.floor(sy), hit = buf[y][x];
    if (hit && hit.d - d < 1.4 && hit.g !== 'tusk') c.px[y][x] = 'E';
  }
  for (const side of [-1, 1]) {
    const [sx, sy, d] = r.toScreen(head.u + 3.9, head.v + side * 2.2, head.z + 0.7);
    const x = Math.floor(sx), y = Math.floor(sy), hit = buf[y][x];
    if (!hit || hit.d - d > 1.4) continue;
    const put = (px, py, k) => { if (buf[py] && buf[py][px]) c.px[py][px] = k; };
    put(x, y - 1, 'E'); put(x + side, y - 1, 'E');
    put(x, y, dead ? 'E' : 'Y');
  }
}

function frame(dir0, p, ms, label) {
  const dir = p.view || dir0, tilt = { pitch: p.pitch || 0, du: p.du || 0, dz: p.lift || 0 };
  const r = renderer(dir, tilt), { balls, head } = bodyBalls(p), main = blank(), axe = blank();
  draw(balls, r, main, label);
  const c = toCanvas(main);
  drawFace(c, main, r, head, p.dead);
  if (p.flash) c.px.forEach(row => row.forEach((k, x) => { if ('ABCDLlPpRrMmn'.includes(k)) row[x] = 'Z'; }));
  c.outline('O');
  // the axe goes on its own layer, already cut by whatever of the body stands in front of it
  const hold = p.axe || { p: p.hR, d: p.sw }, ar = hold.free ? renderer(dir, { pitch: 0, du: 0, dz: 0 }) : r;
  draw(axeBalls(hold.p, hold.d), ar, axe, label, main);
  const wpn = toCanvas(axe, 'n');
  wpn.outline('O');
  if (p.smear) smear(wpn, c, ar, ...p.smear);
  if (p.spark) {
    const d = hold.d, [x, y] = ar.toScreen(hold.p.u + d[0] * 12, hold.p.v + d[1] * 12, hold.p.z + d[2] * 12);
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]].forEach(([a, b]) => { if (c.get(Math.floor(x) + a, Math.floor(y) + b) === '.') wpn.set(Math.floor(x) + a, Math.floor(y) + b, 'S'); });
  }
  return { ms, canvas: c, layers: { weapon: wpn } };
}

// arc behind the axe head between two poses, only where nothing else is drawn
function smear(wpn, body, r, h0, d0, h1, d1) {
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, h = [0, 1, 2].map(k => [h0.u, h0.v, h0.z][k] + ([h1.u, h1.v, h1.z][k] - [h0.u, h0.v, h0.z][k]) * t);
    const d = [0, 1, 2].map(k => d0[k] + (d1[k] - d0[k]) * t), m = Math.hypot(...d);
    for (let l = 8; l <= 13; l++) {
      const [x, y] = r.toScreen(h[0] + d[0] / m * l, h[1] + d[1] / m * l, h[2] + d[2] / m * l);
      const px = Math.floor(x), py = Math.floor(y);
      if (body.get(px, py) === '.' && wpn.get(px, py) === '.') wpn.set(px, py, 'F');
    }
  }
}

// ---- poses ----

const STAND = { kL: pt(1.2, -4.8, 6), kR: pt(1.2, 4.8, 6), fL: pt(0, -5, 0), fR: pt(0, 5, 0) };
const armsAt = dz => ({ eL: pt(0.5, -10.8, 15.5 + dz), hL: pt(2, -11.2, 9.5 + dz), eR: pt(1.5, 10.8, 15.5 + dz), hR: pt(3, 11.2, 10 + dz) });
const base = extra => ({ lean: 1, ...STAND, ...armsAt(0), sw: [0.3, 0.55, 0.78], ...extra });

const IDLE = [
  [base({}), 300],
  [base({ breath: 1, ...armsAt(0.5), sw: [0.36, 0.55, 0.75] }), 260],
  [base({ breath: 2, dz: 0.5, hop: 0.5, ...armsAt(1) }), 300],
  [base({ breath: 1, ...armsAt(0.5), sw: [0.24, 0.55, 0.8] }), 260],
];

// March: contact frames dip and plant the front foot, passing frames rise with the free foot lifted.
const contact = fwd => {
  const a = fwd === 'R' ? 1 : -1, back = fwd === 'R' ? 'L' : 'R';
  return { dz: -0.8, sway: a * 0.5, [`f${fwd}`]: pt(4.5, a * 5, 0), [`k${fwd}`]: pt(5, a * 4.8, 6), [`f${back}`]: pt(-4.5, -a * 5, 0.5), [`k${back}`]: pt(-1.5, -a * 4.8, 6) };
};
const passing = fwd => {
  const a = fwd === 'R' ? 1 : -1, back = fwd === 'R' ? 'L' : 'R';
  return { dz: 0.4, sway: -a * 0.5, [`f${fwd}`]: pt(0, a * 5, 2.8), [`k${fwd}`]: pt(3.5, a * 4.8, 7), [`f${back}`]: pt(0, -a * 5, 0), [`k${back}`]: pt(1.2, -a * 4.8, 6) };
};
const swing = s => ({ eL: pt(0.5 + s, -10.8, 15), hL: pt(2 + s * 2.2, -11.2, 9.2), eR: pt(1.5 - s, 10.8, 15), hR: pt(3 - s * 1.5, 11.2, 9.5) });
const MOVE = [
  [base({ ...contact('R'), ...swing(-1.2), lean: 2 }), 150],
  [base({ ...passing('L'), ...swing(0), lean: 1, hop: 0.4 }), 130],
  [base({ ...contact('L'), ...swing(1.2), lean: 2 }), 150],
  [base({ ...passing('R'), ...swing(0), lean: 1, hop: 0.4 }), 130],
];

// A flat cleave across the body, from its right to its left, turning the shoulders into it.
const WIND = { hR: pt(-4, 11, 18), sw: [-0.55, 0.55, 0.63] };
const CUT = { hR: pt(7, 3, 16), sw: [0.88, -0.35, 0.3] };
const HIT = { hR: pt(6, -4, 14), sw: [0.72, -0.68, 0.1] };
const ATTACK = [
  [base({ ...WIND, eR: pt(-4, 12, 16), twist: -2.5, lean: -1, nod: -0.5, dz: -0.8, fL: pt(3, -5, 0), kL: pt(3.5, -4.8, 6), fR: pt(-3, 5, 0), kR: pt(-1.5, 5, 6), eL: pt(3, -10.5, 15), hL: pt(6.5, -9, 12) }), 280],
  [base({ ...CUT, eR: pt(5, 9, 16), twist: 1.5, lean: 2, fL: pt(4.5, -5, 0), kL: pt(5, -4.8, 6), fR: pt(-3.5, 5, 0), kR: pt(-1.5, 5, 6), eL: pt(-1.5, -10.8, 15), hL: pt(-3.5, -10.8, 10), smear: [WIND.hR, WIND.sw, CUT.hR, CUT.sw] }), 70],
  [base({ ...HIT, eR: pt(6, 5, 15), twist: 3, lean: 3, nod: 0.5, dz: -1.5, fL: pt(5, -5, 0), kL: pt(5.5, -5, 5.5), fR: pt(-4, 5, 0), kR: pt(-2, 5, 5.5), eL: pt(-2, -10.8, 14), hL: pt(-4.5, -10.8, 9), spark: true }), 130],
  [base({ hR: pt(4, 10, 11), sw: [0.5, 0.45, 0.74], eR: pt(3, 11, 15), lean: 2, dz: -0.5, fL: pt(2, -5, 0), kL: pt(2.5, -4.8, 6), fR: pt(-2, 5, 0), kR: pt(-0.5, 4.8, 6) }), 220],
];

// Death: hit flash and recoil, drops to its knees and lets the axe go, topples forward, slams on its face, held.
// The toppling frames use the side view in every direction, like sprites/ogre: end-on it would be just a blob of limbs.
const LIMP = { eL: pt(0, -11.5, 13), hL: pt(1, -12, 7.5), eR: pt(0, 11.5, 13), hR: pt(1, 12, 7.5) };
const FLAT = { view: 'E', ...LIMP, eR: pt(0, 14, 13), hR: pt(1, 14.5, 7.5), kL: pt(0, -5, 6), kR: pt(0, 5, 6), fL: pt(-0.5, -5.5, 0), fR: pt(-0.5, 5.5, 0) };
const DROPPED = { p: pt(-3, 10, 1.2), d: [0.98, 0.1, 0.02], free: true };
const fall = deg => deg * Math.PI / 180;
const DEATH = [
  [base({ flash: true, lean: -1, nod: -1, hop: 0.5 }), 90],
  [base({ ...LIMP, lean: 3, nod: 1, dz: -4.5, kL: pt(4, -5, 2.6), kR: pt(4, 5, 2.6), fL: pt(-3.5, -5, 0), fR: pt(-3.5, 5, 0), axe: { p: pt(2, 9, 10), d: [0.7, 0.1, -0.7], free: true } }), 170],
  [base({ ...FLAT, axe: { ...DROPPED, p: pt(-3, 10, 3) }, pitch: fall(-45), du: -6, lift: 3, dead: true }), 130],
  [base({ ...FLAT, axe: DROPPED, pitch: fall(-85), du: -13, lift: 7, dead: true }), 150],
  [base({ ...FLAT, axe: DROPPED, pitch: fall(-90), du: -13, lift: 5.5, dead: true }), 800],
];

const ANIMS = { idle: IDLE, move: MOVE, attack: ATTACK, death: DEATH };
for (const dir of Object.keys(DIRS)) for (const [anim, frames] of Object.entries(ANIMS)) {
  const name = `${anim}_${dir.toLowerCase()}`;
  writeAnim(DIR, name, frames.map(([p, ms], i) => frame(dir, p, ms, `${name} f${i + 1}`)));
}
console.log('ok');
