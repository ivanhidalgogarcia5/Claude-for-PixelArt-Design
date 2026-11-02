// Ogre: big, stooped brute with a studded wooden club, a bit over one tile tall (about 2.4x the player).
// Canvas 64x64, every frame and direction; the room around the body is for the club swings. Pivot at (32, 50) = between the feet.
// Built in 3D like sprites/scorpion: the body is a set of balls (u forward, v to its right, z up) placed from a pose's
// joints. Each direction projects the same balls, keeps the front-most per pixel and lights them from the top-left, so a
// pose reaches all five. The club is its own "weapon" layer, cut where the body stands in front of it.
// Anims: idle 4, move 4, attack 4 (anticipation, action, impact, recovery), death 5 (falls on its back, held, play once).
// Run: node sprites/ogre/generate.js   (then .\tools\build.ps1 -Sprite ogre)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 64, H = 64, OX = 32, GY = 50, FORE = 0.35, UP_D = 0.34, FWD_D = 0.94;

writePalette(DIR, {
  // skin: highlight / light / mid / shadow, crease between body parts, outline
  A: 'c9cc86', B: '9fa661', C: '72804a', D: '4d5e42', E: '33403a', O: '1f1a24',
  // leather belt and loincloth, wood, iron studs
  L: '8a5a38', l: '5e3a2a', w: 'a87444', x: '744a30', y: '4e3028', M: 'c8ced6', m: '7f8796',
  // tusks, eye, hair, hit flash
  T: 'f4eedc', t: 'c8b894', Y: 'ffd94a', H: '3a2a2a', Z: 'ffffff',
  // swing smear and impact dust
  F: 'e8f6ff90', d: 'e8d2b0c0',
});
const SKIN = ['A', 'B', 'C', 'D'], LEATHER = ['L', 'L', 'l', 'l'], WOOD = ['w', 'w', 'x', 'y'], IRON = ['M', 'M', 'm', 'm'];
const TUSK = ['T', 'T', 't', 't'], HAIR = ['H', 'H', 'H', 'H'];

const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };
const LIGHT = (() => { const l = [-0.5, -0.45, 0.74], m = Math.hypot(...l); return l.map(c => c / m); })();

// evenly spread points on the unit sphere
const sphere = n => Array.from({ length: n }, (_, i) => {
  const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), a = i * Math.PI * (3 - Math.sqrt(5));
  return [r * Math.cos(a), r * Math.sin(a), z];
});
const FINE = sphere(2600), COARSE = sphere(500);

// ---- model ----

const pt = (u, v, z) => ({ u, v, z });
// ball: centre p, radii ru/rv/rz, ramp, group (a crease is drawn where groups overlap)
const ball = (p, ru, rv, rz, ramp, group) => ({ ...p, ru, rv: rv ?? ru, rz: rz ?? ru, ramp, group });

function limb(out, pts, radii, ramp, group) {
  for (let s = 0; s + 1 < pts.length; s++) {
    const a = pts[s], b = pts[s + 1], n = Math.max(2, Math.ceil(Math.hypot(b.u - a.u, b.v - a.v, b.z - a.z) / 0.6));
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = radii[s] + (radii[s + 1] - radii[s]) * t;
      out.push(ball(pt(a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t, a.z + (b.z - a.z) * t), r, r, r, ramp, group));
    }
  }
}

// Pose: dz body height, lean upper body forward, sway sideways, nod/hop head offsets, fL/fR feet and kL/kR knees,
// eL/hL and eR/hR elbows and hands, sw club direction from the hand, or club = {p, d} for a club that left the hand.
function bodyBalls(p) {
  const out = [], dz = p.dz || 0, lean = p.lean || 0, sway = p.sway || 0, hipZ = 14 + dz, breath = p.breath || 0;
  const head = pt(3 + lean * 1.4 + (p.nod || 0), sway, hipZ + 20 + (p.hop || 0));
  for (const [side, k, f] of [[-1, p.kL, p.fL], [1, p.kR, p.fR]]) {
    const hip = pt(lean * 0.2, sway + side * 6, hipZ), ankle = pt(f.u, f.v, f.z + 3);
    limb(out, [hip, k, ankle], [4.6, 3.8, 3.3], SKIN, `leg${side}`);
    out.push(ball(pt(f.u + 2, f.v, f.z + 2.2), 5.5, 4, 2.4, SKIN, `foot${side}`));
  }
  out.push(ball(pt(lean * 0.4, sway, hipZ + 4.5), 8.5, 9, 8 + breath * 0.5, SKIN, 'torso'));
  out.push(ball(pt(lean, sway, hipZ + 11.5 + breath * 0.5), 7, 10, 7.5, SKIN, 'torso'));
  // belt and front/back cloth flaps
  out.push(ball(pt(lean * 0.3, sway, hipZ + 0.5), 9, 9.5, 2.5, LEATHER, 'belt'));
  out.push(ball(pt(8 + lean * 0.3, sway, hipZ - 3), 1.4, 4, 4, LEATHER, 'cloth'));
  out.push(ball(pt(-8 + lean * 0.3, sway, hipZ - 3), 1.4, 4, 4, LEATHER, 'cloth'));
  for (const [side, e, h] of [[-1, p.eL, p.hL], [1, p.eR, p.hR]]) {
    const sh = pt(lean, sway + side * 11, hipZ + 13.5 + breath * 0.5);
    out.push(ball(sh, 4.6, 4.6, 4.6, SKIN, `arm${side}`));
    limb(out, [sh, e, h], [3.8, 3.2, 3.4], SKIN, `arm${side}`);
    out.push(ball(h, 3.8, 3.8, 3.8, SKIN, `hand${side}`));
  }
  // small head sunk between the shoulders, with a heavy underbite, ears and a tuft of hair
  out.push(ball(head, 6, 6, 5.5, SKIN, 'head'));
  out.push(ball(pt(head.u + 1.8, head.v, head.z - 3.6), 5.4, 6.6, 3.4, SKIN, 'jaw'));
  out.push(ball(pt(head.u + 5.8, head.v, head.z - 0.6), 1.7, 1.7, 1.5, SKIN, 'head'));
  for (const side of [-1, 1]) {
    out.push(ball(pt(head.u - 0.5, head.v + side * 6.4, head.z + 0.5), 1.4, 1.6, 2.2, SKIN, 'ear'));
    limb(out, [pt(head.u + 6, head.v + side * 3.2, head.z - 4), pt(head.u + 6.4, head.v + side * 3.6, head.z - 1.2)], [0.8, 0.4], TUSK, 'tusk');
  }
  limb(out, [pt(head.u - 1, head.v, head.z + 5), pt(head.u - 3, head.v, head.z + 6.2)], [1.6, 0.9], HAIR, 'hair');
  return { balls: out, head };
}

// club from the grip along d: handle thickening into a heavy head, with iron studs
function clubBalls(hand, d) {
  const out = [], at = t => pt(hand.u + d[0] * t, hand.v + d[1] * t, hand.z + d[2] * t);
  limb(out, [at(-2.5), at(8), at(15)], [1.5, 1.8, 3.6], WOOD, 'club');
  out.push(ball(at(15.5), 3.8, 3.8, 3.8, WOOD, 'club'));
  // two rings of studs on a frame around the club axis
  const side = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const a = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]];
  const b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]];
  [[12, 3, 0], [15.5, 3.9, 0.5]].forEach(([t, r, off]) => {
    const c = at(t);
    for (let i = 0; i < 6; i++) {
      const th = (i + off) * Math.PI / 3, x = Math.cos(th) * r, y = Math.sin(th) * r;
      out.push(ball(pt(c.u + a[0] * x + b[0] * y, c.v + a[1] * x + b[1] * y, c.z + a[2] * x + b[2] * y), 0.9, 0.9, 0.9, IRON, 'stud'));
    }
  });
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
    for (const n of Math.max(b.ru, b.rz) > 2.5 ? FINE : COARSE) {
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

// dark crease on the far side of a depth jump between two body parts, so an arm reads against the belly
function toCanvas(buf, crease = 'E') {
  const c = new Canvas(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = buf[y][x];
    if (!p) continue;
    c.px[y][x] = p.k;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = buf[y + b] && buf[y + b][x + a];
      if (q && q.g !== p.g && q.d > p.d + 1.6) { c.px[y][x] = crease; break; }
    }
  }
  return c;
}

// eyes and brow as pixels on the head, only where they are the visible surface
function drawFace(c, buf, r, head, dead) {
  for (let v = -2.5; v <= 2.5; v += 0.5) {
    const [sx, sy, d] = r.toScreen(head.u + 6.9, head.v + v, head.z - 2.6), x = Math.floor(sx), y = Math.floor(sy), hit = buf[y][x];
    if (hit && hit.d - d < 1.6 && hit.g !== 'tusk') c.px[y][x] = 'E';
  }
  for (const side of [-1, 1]) {
    const [sx, sy, d] = r.toScreen(head.u + 5.1, head.v + side * 2.9, head.z + 0.9);
    const x = Math.floor(sx), y = Math.floor(sy), hit = buf[y][x];
    if (!hit || hit.d - d > 1.6) continue;
    const put = (px, py, k) => { if (buf[py] && buf[py][px]) c.px[py][px] = k; };
    put(x, y - 1, 'E'); put(x - 1, y - 1, 'E'); put(x + 1, y - 1, 'E');
    put(x, y, dead ? 'E' : 'Y');
    if (!dead) put(x - side, y, 'E');
  }
}

function frame(dir0, p, ms, label) {
  const dir = p.view || dir0, tilt = { pitch: p.pitch || 0, du: p.du || 0, dz: p.lift || 0 };
  const r = renderer(dir, tilt), { balls, head } = bodyBalls(p), main = blank(), club = blank();
  draw(balls, r, main, label);
  const c = toCanvas(main);
  drawFace(c, main, r, head, p.dead);
  if (p.flash) c.px.forEach(row => row.forEach((k, x) => { if ('ABCDLl'.includes(k)) row[x] = 'Z'; }));
  c.outline('O');
  // the club goes on its own layer, already cut by whatever of the body stands in front of it
  const hold = p.club || { p: p.hR, d: p.sw };
  draw(clubBalls(hold.p, hold.d), hold.free ? renderer(dir, { pitch: 0, du: 0, dz: 0 }) : r, club, label, main);
  const wpn = toCanvas(club, 'y');
  wpn.outline('O');
  const free = hold.free ? renderer(dir, { pitch: 0, du: 0, dz: 0 }) : r;
  if (p.smear) smear(wpn, c, free, ...p.smear);
  if (p.dust) dust(wpn, free, hold);
  return { ms, canvas: c, layers: { weapon: wpn } };
}

// arc behind the club head between two poses, only where nothing else is drawn
function smear(wpn, body, r, h0, d0, h1, d1) {
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, h = [0, 1, 2].map(k => [h0.u, h0.v, h0.z][k] + ([h1.u, h1.v, h1.z][k] - [h0.u, h0.v, h0.z][k]) * t);
    const d = [0, 1, 2].map(k => d0[k] + (d1[k] - d0[k]) * t), m = Math.hypot(...d);
    for (let l = 11; l <= 19; l++) {
      const [x, y] = r.toScreen(h[0] + d[0] / m * l, h[1] + d[1] / m * l, h[2] + d[2] / m * l);
      const px = Math.floor(x), py = Math.floor(y);
      if (body.get(px, py) === '.' && wpn.get(px, py) === '.') wpn.set(px, py, 'F');
    }
  }
}

// puffs of dust on both sides of the club head where it hits the ground
function dust(wpn, r, hold) {
  const d = hold.d, t = 16, c = pt(hold.p.u + d[0] * t, hold.p.v + d[1] * t, 0);
  for (const [a, b, s] of [[-5, 2, 2], [5, 2, 3], [-8, -1, 1], [8, -2, 2], [1, 6, 2]]) {
    const [x, y] = r.toScreen(c.u + a * 0.7, c.v + a * 0.7, b + 1);
    for (let i = -s; i <= s; i++) for (let j = -s; j <= s; j++)
      if (i * i + j * j <= s * s && wpn.get(Math.floor(x) + i, Math.floor(y) + j) === '.') wpn.set(Math.floor(x) + i, Math.floor(y) + j, 'd');
  }
}

// ---- poses ----

const STAND = { kL: pt(1.5, -6.5, 8), kR: pt(1.5, 6.5, 8), fL: pt(0, -7, 0), fR: pt(0, 7, 0) };
const ARMS = { eL: pt(1, -14.5, 21), hL: pt(3, -15, 13), eR: pt(1, 14.5, 21), hR: pt(3, 15, 13), sw: [0.2, 0.45, 0.87] };
const base = extra => ({ lean: 2, ...STAND, ...ARMS, ...extra });
// arms sink as the chest falls
const armsAt = dz => ({ eL: pt(1, -14.5, 21 + dz), hL: pt(3, -15, 13 + dz), eR: pt(1, 14.5, 21 + dz), hR: pt(3, 15, 13 + dz) });

const IDLE = [
  [base({}), 320],
  [base({ breath: 1, hop: 0.5, ...armsAt(0.5), sw: [0.26, 0.45, 0.85] }), 280],
  [base({ breath: 2, dz: 0.5, hop: 1, ...armsAt(1) }), 320],
  [base({ breath: 1, hop: 0.5, ...armsAt(0.5), sw: [0.14, 0.45, 0.88] }), 280],
];

// Lumbering step: wide stance, weight swings over the planted foot, head dips on contact.
const step = (fwd, sign) => {
  const a = fwd === 'R' ? 1 : -1;
  return sign === 'contact'
    ? { dz: -1, sway: a * 1, nod: 0.5,
        [`f${fwd}`]: pt(6, a * 7, 0), [`k${fwd}`]: pt(6.5, a * 6.5, 7),
        [`f${fwd === 'R' ? 'L' : 'R'}`]: pt(-6, -a * 7, 0), [`k${fwd === 'R' ? 'L' : 'R'}`]: pt(-2, -a * 6.5, 7) }
    : { dz: 0.5, sway: -a * 1.5, hop: 0.5,
        [`f${fwd}`]: pt(0, a * 7, 3.5), [`k${fwd}`]: pt(4.5, a * 6.5, 9),
        [`f${fwd === 'R' ? 'L' : 'R'}`]: pt(0, -a * 7, 0), [`k${fwd === 'R' ? 'L' : 'R'}`]: pt(1.5, -a * 6.5, 7) };
};
const swing = s => ({ eL: pt(1 + s, -14.5, 20.5), hL: pt(3 + s * 2.5, -15, 12.5), eR: pt(1 - s, 14.5, 20.5), hR: pt(3 - s * 2, 15, 12.5) });
const MOVE = [
  [base({ ...step('R', 'contact'), ...swing(-1.5), lean: 3 }), 190],
  [base({ ...step('L', 'lift'), ...swing(0), lean: 2 }), 170],
  [base({ ...step('L', 'contact'), ...swing(1.5), lean: 3 }), 190],
  [base({ ...step('R', 'lift'), ...swing(0), lean: 2 }), 170],
];

const WIND = { hR: pt(-4, 13, 29), sw: [-0.75, 0.15, 0.62] };
const DOWN = { hR: pt(9, 7, 27), sw: [0.75, -0.05, 0.66] };
const HIT = { hR: pt(8, 6, 10), sw: [0.98, -0.05, -0.2] };
const ATTACK = [
  [base({ ...WIND, eR: pt(-5, 16, 26), lean: -3, nod: -1, dz: -1, fL: pt(4, -7, 0), kL: pt(4.5, -6.5, 7), fR: pt(-4, 7, 0), kR: pt(-2, 7, 7), eL: pt(4, -15, 19), hL: pt(9, -13, 15) }), 340],
  [base({ ...DOWN, eR: pt(5, 13, 27), lean: 2, fL: pt(5, -7, 0), kL: pt(5.5, -6.5, 7), fR: pt(-4, 7, 0), kR: pt(-2, 7, 7), eL: pt(-1, -15, 19), hL: pt(-3, -15.5, 12), smear: [WIND.hR, WIND.sw, DOWN.hR, DOWN.sw] }), 80],
  [base({ ...HIT, eR: pt(7, 12, 17), lean: 6, nod: 1, dz: -2.5, fL: pt(6, -7.5, 0), kL: pt(7, -7.5, 6), fR: pt(-5, 7.5, 0), kR: pt(-3, 8, 6), eL: pt(-2, -15, 17), hL: pt(-4, -15.5, 10), dust: true }), 160],
  [base({ hR: pt(9, 13, 10), sw: [0.8, 0.1, 0.55], eR: pt(4, 15, 18), lean: 4, dz: -1, fL: pt(3, -7, 0), kL: pt(4, -7, 7), fR: pt(-3, 7, 0), kR: pt(-1, 7, 7) }), 280],
];

// Death: hit flash and recoil, staggers back and drops the club, topples backwards, slams flat, held on its back.
// The toppling frames use the side view in every direction: lying towards or away from the camera is just a blob of limbs.
const LIMP = { eL: pt(-1, -17, 19), hL: pt(-2, -20, 12), eR: pt(-1, 17, 19), hR: pt(-2, 20, 12) };
const DROPPED = { p: pt(-8, 12, 1.5), d: [0.99, -0.1, 0.05], free: true };
const FLAT = { view: 'E', kL: pt(1, -8, 8), kR: pt(1, 7, 8), fL: pt(0, -9, 0), fR: pt(0, 8, 0) };
const FALLING = { p: pt(10, 15, 11), d: [0.75, -0.1, -0.65], free: true };
const fall = deg => deg * Math.PI / 180;
const DEATH = [
  [base({ flash: true, lean: -2, nod: -1, hop: 1 }), 100],
  [base({ ...LIMP, club: FALLING, lean: -4, nod: -2, pitch: fall(14), du: 3, kL: pt(3, -7, 6), kR: pt(3, 7, 6) }), 150],
  [base({ ...LIMP, ...FLAT, club: { ...DROPPED, p: pt(-8, 12, 5) }, lean: -2, pitch: fall(48), du: 9, lift: 2, dead: true }), 140],
  [base({ ...LIMP, ...FLAT, club: DROPPED, lean: 0, pitch: fall(84), du: 16, lift: 10, dead: true }), 170],
  [base({ ...LIMP, ...FLAT, club: DROPPED, lean: 0, pitch: fall(90), du: 16, lift: 8.5, dead: true }), 800],
];

const ANIMS = { idle: IDLE, move: MOVE, attack: ATTACK, death: DEATH };
for (const dir of Object.keys(DIRS)) for (const [anim, frames] of Object.entries(ANIMS)) {
  const name = `${anim}_${dir.toLowerCase()}`;
  writeAnim(DIR, name, frames.map(([p, ms], i) => frame(dir, p, ms, `${name} f${i + 1}`)));
}
console.log('ok');
