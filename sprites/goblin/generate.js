// Goblin: small, hunched meadow raider with a rusty short sword in its right hand and stones to throw with its left,
// about 1.25x the player's height. Canvas 32x32, every frame and direction; the room around the body is for the swings
// and the throw. Pivot at (16, 29) = between the feet.
// Built in 3D like sprites/orc: the body is a set of balls (u forward, v to its right, z up) placed from a pose's joints.
// Each direction projects the same balls, keeps the front-most per pixel and lights them from the top-left, so a pose
// reaches all five. The sword is its own "weapon" layer, cut where the body stands in front of it.
// Anims: idle 4, move 4, attack 4 (sword chop: anticipation, action, impact, recovery), throw 4 (wind-up, swing,
// release, recovery), death 5 (falls on its back, held, play once). The stone leaves the hand at the start of throw
// frame 3: spawn the projectile (sprites/goblin_rock) there; throw_points.json has that point per direction.
// Run: node sprites/goblin/generate.js   (then .\tools\build.ps1 -Sprite goblin)
const fs = require('fs');
const path = require('path');
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 32, H = 32, OX = 16, GY = 29, FORE = 0.35, UP_D = 0.34, FWD_D = 0.94;

writePalette(DIR, {
  // skin: highlight / light / mid / shadow (a warm yellow-green, lighter than the orc so it pops on grass), crease, outline
  A: 'd4e070', B: 'a2bf4e', C: '6f9a3c', D: '4a6e34', E: '2c3e2a', O: '1c1a24',
  // patched leather tunic, maroon rag shorts, rope belt
  L: '9a6a48', l: '6a4436', K: '442c30', P: '7a3a4a', p: '52283a', R: 'c9a866', r: '8c6c44',
  // rusty iron, rust, grip wood
  M: 'cfd4da', m: '8a909e', n: '535866', u: 'a65f34', w: '7a5236', x: '4e3428',
  // throwing stone (same ramp as sprites/goblin_rock)
  S: 'b5ada0', s: '857e78', q: '5c5660',
  // eyes, teeth, hit flash
  Y: 'ffd84a', T: 'f2ead2', Z: 'ffffff',
  // swing smear and impact spark
  F: 'e8f6ff90', G: 'fff4c0',
});
const SKIN = ['A', 'B', 'C', 'D'], TUNIC = ['L', 'L', 'l', 'K'], RAG = ['P', 'P', 'p', 'p'], ROPE = ['R', 'R', 'r', 'r'];
// thin parts are a pixel wide, so lighting each ball would leave them all in shadow: they get flat colours per strip instead
const flat = k => [k, k, k, k], WOOD = ['w', 'w', 'x', 'x'];
const STONE = ['.OOO.', 'OSSsO', 'OSsqO', 'OsqqO', '.OOO.'];

const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };
const LIGHT = (() => { const l = [-0.5, -0.45, 0.74], m = Math.hypot(...l); return l.map(c => c / m); })();

// evenly spread points on the unit sphere
const sphere = n => Array.from({ length: n }, (_, i) => {
  const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), a = i * Math.PI * (3 - Math.sqrt(5));
  return [r * Math.cos(a), r * Math.sin(a), z];
});
const FINE = sphere(1200), COARSE = sphere(300);

// ---- model ----

const pt = (u, v, z) => ({ u, v, z });
const add = (a, u, v, z) => pt(a.u + u, a.v + v, a.z + z);
// ball: centre p, radii ru/rv/rz, ramp, group (a crease is drawn where groups overlap)
const ball = (p, ru, rv, rz, ramp, group) => ({ ...p, ru, rv: rv ?? ru, rz: rz ?? ru, ramp, group });

function limb(out, pts, radii, ramp, group) {
  for (let s = 0; s + 1 < pts.length; s++) {
    const a = pts[s], b = pts[s + 1], n = Math.max(2, Math.ceil(Math.hypot(b.u - a.u, b.v - a.v, b.z - a.z) / 0.4));
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = radii[s] + (radii[s + 1] - radii[s]) * t;
      out.push(ball(pt(a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t, a.z + (b.z - a.z) * t), r, r, r, ramp, group));
    }
  }
}

// Pose: dz body height, lean upper body forward, sway sideways, twist sword shoulder forward, nod/hop head offsets,
// fL/fR feet and kL/kR knees, eL/hL and eR/hR elbows and hands, sw sword direction from the hand, or sword = {p, d, free},
// stone = true puts a stone in the left hand.
function bodyBalls(p) {
  const out = [], dz = p.dz || 0, lean = p.lean || 0, sway = p.sway || 0, twist = p.twist || 0, hipZ = 5.5 + dz, breath = p.breath || 0;
  const head = pt(1.4 + lean * 0.9 + (p.nod || 0), sway, hipZ + 10.6 + (p.hop || 0));
  for (const [side, k, f] of [[-1, p.kL, p.fL], [1, p.kR, p.fR]]) {
    const hip = pt(lean * 0.15, sway + side * 1.9, hipZ), ankle = pt(f.u, f.v, f.z + 1.3), g = `leg${side}`;
    limb(out, [hip, k], [1.6, 1.3], RAG, g);
    limb(out, [k, ankle], [1.25, 1.05], SKIN, g);
    // bare, long-toed feet
    out.push(ball(pt(f.u + 0.9, f.v, f.z + 0.8), 1.9, 1.3, 0.85, SKIN, `foot${side}`));
  }
  // leather tunic, rope belt with a stone pouch on the left hip, rag flap in front
  out.push(ball(pt(lean * 0.3, sway, hipZ + 2), 2.8, 3.3, 2.5, TUNIC, 'torso'));
  out.push(ball(pt(lean * 0.7, sway, hipZ + 4.5 + breath * 0.3), 2.8, 3.7, 2.6, TUNIC, 'torso'));
  out.push(ball(pt(lean * 0.9 + 1.2, sway, hipZ + 6.8 + breath * 0.3), 1.4, 1.8, 1.4, SKIN, 'neck'));
  out.push(ball(pt(lean * 0.2, sway, hipZ + 0.5), 3.1, 3.5, 0.9, ROPE, 'belt'));
  out.push(ball(pt(0.8 + lean * 0.2, sway - 3.4, hipZ - 0.4), 1.3, 1.1, 1.4, TUNIC, 'pouch'));
  out.push(ball(pt(2.7 + lean * 0.2, sway, hipZ - 1.3), 0.6, 1.5, 1.7, RAG, 'flap'));
  for (const [side, e, h] of [[-1, p.eL, p.hL], [1, p.eR, p.hR]]) {
    const sh = pt(lean * 0.8 + side * twist, sway + side * 3.9, hipZ + 6 + breath * 0.3), g = `arm${side}`;
    limb(out, [sh, e], [1.3, 1.1], SKIN, g);
    // leather bracers keep the forearms apart from the green head when an arm goes up
    limb(out, [e, h], [1.1, 1.0], TUNIC, g);
    out.push(ball(h, 1.3, 1.3, 1.3, SKIN, `hand${side}`));
    // one leather pad on the sword shoulder
    if (side === 1) out.push(ball(pt(sh.u, sh.v + 0.4, sh.z + 0.6), 1.8, 1.7, 1.4, TUNIC, 'pad'));
  }
  // head: big bald skull, pointed chin, long hooked nose and long ears sticking out sideways
  out.push(ball(head, 3.5, 3.7, 3.2, SKIN, 'head'));
  out.push(ball(add(head, 0.9, 0, -1.7), 2.8, 3.1, 1.8, SKIN, 'head'));
  limb(out, [add(head, 2.8, 0, 0), add(head, 4.3, 0, -0.6), add(head, 4.7, 0, -1.4)], [0.9, 0.6, 0.4], SKIN, 'nose');
  for (const side of [-1, 1]) {
    limb(out, [add(head, -0.4, side * 3, 0.5), add(head, -1.2, side * 5.6, 1.4), add(head, -2, side * 7.6, 2.4)], [1.1, 0.75, 0.35], SKIN, 'ear');
  }
  return { balls: out, head };
}

// short sword from the grip along d: wooden grip, iron guard across the blade's flat, blade with rust spots
function swordBalls(hand, d) {
  const out = [], at = t => pt(hand.u + d[0] * t, hand.v + d[1] * t, hand.z + d[2] * t);
  limb(out, [at(-1.3), at(0.9)], [0.5, 0.5], WOOD, 'sword');
  const dot = d[0] * r2 + d[1] * r2, raw = [r2 - d[0] * dot, r2 - d[1] * dot, -d[2] * dot], m = Math.hypot(...raw) || 1, o = raw.map(a => a / m);
  const g = at(1.2);
  limb(out, [pt(g.u - o[0] * 1.6, g.v - o[1] * 1.6, g.z - o[2] * 1.6), pt(g.u + o[0] * 1.6, g.v + o[1] * 1.6, g.z + o[2] * 1.6)], [0.45, 0.45], flat('n'), 'sword');
  // blade: bright edge on the lit side, mid face, dark spine, two rust spots
  for (let t = 1.6; t <= 9.4; t += 0.3) {
    const c = at(t), w = t > 8.4 ? 0.1 : 0.45, rust = Math.abs(t - 4.6) < 0.35 || Math.abs(t - 7.2) < 0.25;
    for (const [s, k] of [[-w, 'n'], [0, rust ? 'u' : 'm'], [w, 'M']]) out.push(ball(pt(c.u + o[0] * s, c.v + o[1] * s, c.z + o[2] * s), 0.35, undefined, undefined, flat(k), 'sword'));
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
    for (const n of Math.max(b.ru, b.rz) > 1.2 ? FINE : COARSE) {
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
      if (q && q.g !== p.g && q.d > p.d + 1) { c.px[y][x] = crease; break; }
    }
  }
  return c;
}

// eyes and a toothy grin as pixels on the head, only where they are the visible surface
function drawFace(c, buf, r, head, dead) {
  const visible = (u, v, z) => {
    const [sx, sy, d] = r.toScreen(head.u + u, head.v + v, head.z + z), x = Math.floor(sx), y = Math.floor(sy), hit = buf[y] && buf[y][x];
    return hit && hit.g === 'head' && hit.d - d < 1.2 ? [x, y] : null;
  };
  for (const v of [-1.2, -0.4, 0.4, 1.2]) {
    const m = visible(3.4, v, -1.9);
    if (m) c.px[m[1]][m[0]] = Math.abs(v) < 1 && !dead ? 'T' : 'E';
  }
  for (const side of [-1, 1]) {
    const e = visible(3.1, side * 1.7, 0.4);
    if (!e) continue;
    c.px[e[1]][e[0]] = dead ? 'E' : 'Y';
    // angry brow: the inner corner above the eye
    if (buf[e[1] - 1] && buf[e[1] - 1][e[0]]) c.px[e[1] - 1][e[0]] = 'E';
  }
}

function frame(dir0, p, ms, label) {
  const dir = p.view || dir0, tilt = { pitch: p.pitch || 0, du: p.du || 0, dz: p.lift || 0 };
  const r = renderer(dir, tilt), { balls, head } = bodyBalls(p), main = blank(), blade = blank();
  draw(balls, r, main, label);
  const c = toCanvas(main);
  drawFace(c, main, r, head, p.dead);
  // the stone sits in the fingers, so the throwing hand and arm never hide it
  if (p.stone) {
    const [sx, sy, d] = r.toScreen(p.hL.u + 0.6, p.hL.v, p.hL.z + 0.6), x0 = Math.round(sx) - 2, y0 = Math.round(sy) - 2;
    STONE.forEach((row, j) => [...row].forEach((k, i) => { const b = main[y0 + j][x0 + i]; if (k !== '.' && (!b || b.d < d || b.g === 'hand-1' || b.g === 'arm-1')) c.px[y0 + j][x0 + i] = k; }));
  }
  if (p.flash) c.px.forEach(row => row.forEach((k, x) => { if ('ABCDLlKPpRrSsq'.includes(k)) row[x] = 'Z'; }));
  c.outline('O');
  // the sword goes on its own layer, already cut by whatever of the body stands in front of it
  const hold = p.sword || { p: p.hR, d: p.sw }, sr = hold.free ? renderer(dir, { pitch: 0, du: 0, dz: 0 }) : r;
  draw(swordBalls(hold.p, hold.d), sr, blade, label, main);
  const wpn = toCanvas(blade, 'n');
  wpn.outline('O');
  if (p.smear) smear(wpn, c, sr, ...p.smear);
  if (p.spark) {
    const d = hold.d, [x, y] = sr.toScreen(hold.p.u + d[0] * 9.4, hold.p.v + d[1] * 9.4, hold.p.z + d[2] * 9.4);
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, -2]].forEach(([a, b]) => { if (c.get(Math.floor(x) + a, Math.floor(y) + b) === '.') wpn.set(Math.floor(x) + a, Math.floor(y) + b, 'G'); });
  }
  return { ms, canvas: c, layers: { weapon: wpn } };
}

// arc behind the blade between two poses, only where nothing else is drawn
function smear(wpn, body, r, h0, d0, h1, d1) {
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, h = [0, 1, 2].map(k => [h0.u, h0.v, h0.z][k] + ([h1.u, h1.v, h1.z][k] - [h0.u, h0.v, h0.z][k]) * t);
    const d = [0, 1, 2].map(k => d0[k] + (d1[k] - d0[k]) * t), m = Math.hypot(...d);
    for (let l = 5; l <= 9.4; l += 0.5) {
      const [x, y] = r.toScreen(h[0] + d[0] / m * l, h[1] + d[1] / m * l, h[2] + d[2] / m * l);
      const px = Math.floor(x), py = Math.floor(y);
      if (body.get(px, py) === '.' && wpn.get(px, py) === '.') wpn.set(px, py, 'F');
    }
  }
}

// ---- poses ----

const STAND = { kL: pt(0.8, -2.1, 3), kR: pt(0.8, 2.1, 3), fL: pt(0, -2.3, 0), fR: pt(0, 2.3, 0) };
const armsAt = dz => ({ eL: pt(0.2, -4.9, 8.6 + dz), hL: pt(1.6, -4.9, 5.6 + dz), eR: pt(0.6, 4.9, 8.6 + dz), hR: pt(2.6, 4.6, 6.2 + dz) });
// hunched: always leaning a bit forward, sword held low and pointing ahead
const base = extra => ({ lean: 1.2, ...STAND, ...armsAt(0), sw: [0.5, 0.3, 0.81], ...extra });

const IDLE = [
  [base({}), 280],
  [base({ breath: 1, ...armsAt(0.4), sw: [0.54, 0.3, 0.79] }), 240],
  [base({ breath: 2, dz: 0.4, hop: 0.4, ...armsAt(0.7), sw: [0.58, 0.3, 0.76] }), 280],
  [base({ breath: 1, ...armsAt(0.4), sw: [0.46, 0.3, 0.84] }), 240],
];

// Scurry: contact frames dip and plant the front foot, passing frames rise with the free foot lifted.
const contact = fwd => {
  const a = fwd === 'R' ? 1 : -1, back = fwd === 'R' ? 'L' : 'R';
  return { dz: -0.5, sway: a * 0.3, [`f${fwd}`]: pt(2.6, a * 2.3, 0), [`k${fwd}`]: pt(2.9, a * 2.1, 3), [`f${back}`]: pt(-2.6, -a * 2.3, 0.4), [`k${back}`]: pt(-0.6, -a * 2.1, 3) };
};
const passing = fwd => {
  const a = fwd === 'R' ? 1 : -1, back = fwd === 'R' ? 'L' : 'R';
  return { dz: 0.4, sway: -a * 0.3, [`f${fwd}`]: pt(0.2, a * 2.3, 1.7), [`k${fwd}`]: pt(2.3, a * 2.1, 3.7), [`f${back}`]: pt(0, -a * 2.3, 0), [`k${back}`]: pt(0.8, -a * 2.1, 3) };
};
const swing = s => ({ eL: pt(0.2 + s * 0.6, -4.9, 8.4), hL: pt(1.6 + s * 1.6, -4.9, 5.6), eR: pt(0.6 - s * 0.6, 4.9, 8.4), hR: pt(2.6 - s * 1, 4.6, 6) });
const MOVE = [
  [base({ ...contact('R'), ...swing(-1), lean: 2.2, sw: [0.62, 0.3, 0.72] }), 120],
  [base({ ...passing('L'), ...swing(0), lean: 1.8, hop: 0.3 }), 110],
  [base({ ...contact('L'), ...swing(1), lean: 2.2, sw: [0.62, 0.3, 0.72] }), 120],
  [base({ ...passing('R'), ...swing(0), lean: 1.8, hop: 0.3 }), 110],
];

// Sword: an overhead chop down in front of it, with a hop-step onto the left foot.
const WIND = { hR: pt(-1.2, 3.6, 14.2), sw: [-0.62, 0.15, 0.77] };
const CUT = { hR: pt(4.2, 2.6, 10.4), sw: [0.92, -0.12, 0.38] };
const HIT = { hR: pt(3.8, 1.4, 6.8), sw: [0.86, -0.28, -0.38] };
const STEP = { fL: pt(2.6, -2.3, 0), kL: pt(3, -2.1, 3), fR: pt(-2.2, 2.3, 0), kR: pt(-0.6, 2.1, 3) };
const ATTACK = [
  [base({ ...WIND, eR: pt(-0.8, 5, 12.2), twist: -1, lean: -0.6, nod: -0.4, dz: -0.4, eL: pt(1.4, -4.6, 8.8), hL: pt(3.6, -4, 7.6) }), 260],
  [base({ ...CUT, ...STEP, eR: pt(2.4, 4.4, 11.2), twist: 0.8, lean: 2, hop: 0.3, eL: pt(-0.8, -4.9, 8.4), hL: pt(-1.8, -4.9, 5.8), smear: [WIND.hR, WIND.sw, CUT.hR, CUT.sw] }), 70],
  [base({ ...HIT, ...STEP, eR: pt(3, 3.6, 9.4), twist: 1.4, lean: 3, nod: 0.4, dz: -0.8, eL: pt(-1, -4.9, 8), hL: pt(-2.2, -4.9, 5.4), spark: true }), 130],
  [base({ hR: pt(3, 4.4, 6.6), sw: [0.6, 0.3, 0.74], eR: pt(1.2, 5, 9), lean: 1.8, dz: -0.3, fL: pt(1.2, -2.3, 0), kL: pt(1.8, -2.1, 3), fR: pt(-1, 2.3, 0), kR: pt(0, 2.1, 3) }), 220],
];

// Throw: the left arm winds back with a stone, whips over the top, lets go (frame 3) and settles. The sword arm stays low.
// The stone swings low beside and behind the hip, then comes ahead of the chest, so it clears the big head in every view.
const LOW_SWORD = { hR: pt(2.4, 4.8, 6.4), eR: pt(0.4, 5, 8.6), sw: [0.45, 0.4, 0.8] };
const RELEASE = { hL: pt(6.6, -2.6, 10.6), eL: pt(3.6, -4.8, 12) };
const THROW = [
  [base({ ...LOW_SWORD, hL: pt(-6, -6.6, 10), eL: pt(-3, -6, 10.4), stone: true, twist: 1.2, lean: -0.8, nod: -0.4, dz: -0.3, fL: pt(1.4, -2.3, 0), kL: pt(1.8, -2.1, 3), fR: pt(-1.6, 2.3, 0), kR: pt(-0.4, 2.1, 3) }), 280],
  [base({ ...LOW_SWORD, hL: pt(6.2, -3.8, 13.4), eL: pt(3, -5.6, 13.4), stone: true, twist: -0.6, lean: 1.4, ...STEP }), 80],
  [base({ ...LOW_SWORD, ...RELEASE, twist: -1.2, lean: 2.8, nod: 0.4, dz: -0.6, ...STEP }), 120],
  [base({ ...LOW_SWORD, hL: pt(2.6, -4.4, 6.6), eL: pt(1, -4.9, 9), lean: 1.8, dz: -0.2, fL: pt(1.2, -2.3, 0), kL: pt(1.8, -2.1, 3), fR: pt(-1, 2.3, 0), kR: pt(0, 2.1, 3) }), 240],
];
const THROW_FRAME = 2, THROW_FROM = { ...RELEASE.hL, u: RELEASE.hL.u + 1.5, z: RELEASE.hL.z + 1 };

// Death: hit flash and recoil, drops to its knees and lets the sword go, topples back, lands nose up, held.
// (On its face the long nose would dig into the ground.)
// The toppling frames use the side view in every direction, like sprites/orc: end-on it would be just a blob of limbs.
const LIMP = { eL: pt(0, -5.2, 7.6), hL: pt(0.6, -5.4, 4.4), eR: pt(0, 5.2, 7.6), hR: pt(0.6, 5.4, 4.4) };
const FLAT = { view: 'E', ...LIMP, kL: pt(0, -2.3, 3), kR: pt(0, 2.3, 3), fL: pt(-0.3, -2.6, 0), fR: pt(-0.3, 2.6, 0) };
const DROPPED = { p: pt(4, 3.5, 0.7), d: [0.99, 0.1, 0.02], free: true };
const fall = deg => deg * Math.PI / 180;
const DEATH = [
  [base({ flash: true, lean: -0.8, nod: -0.8, hop: 0.3 }), 90],
  [base({ ...LIMP, lean: -1.2, nod: -0.8, dz: -2.4, kL: pt(2.2, -2.3, 1.3), kR: pt(2.2, 2.3, 1.3), fL: pt(-1.8, -2.3, 0), fR: pt(-1.8, 2.3, 0), sword: { p: pt(1, 5.4, 3), d: [0.2, 0.75, 0.63], free: true } }), 170],
  [base({ ...FLAT, sword: { ...DROPPED, p: pt(3, 3.5, 2.5) }, pitch: fall(45), du: 3.5, lift: 1.6, dead: true }), 130],
  [base({ ...FLAT, sword: DROPPED, pitch: fall(85), du: 8, lift: 3.6, dead: true }), 150],
  [base({ ...FLAT, sword: DROPPED, pitch: fall(90), du: 8, lift: 3, dead: true }), 800],
];

const ANIMS = { idle: IDLE, move: MOVE, attack: ATTACK, throw: THROW, death: DEATH };
const points = {};
for (const dir of Object.keys(DIRS)) {
  for (const [anim, frames] of Object.entries(ANIMS)) {
    const name = `${anim}_${dir.toLowerCase()}`;
    writeAnim(DIR, name, frames.map(([p, ms], i) => frame(dir, p, ms, `${name} f${i + 1}`)));
  }
  const [x, y] = renderer(dir, { pitch: 0, du: 0, dz: 0 }).toScreen(THROW_FROM.u, THROW_FROM.v, THROW_FROM.z);
  points[dir.toLowerCase()] = { x: Math.round(x), y: Math.round(y) };
}
// where the stone leaves the hand (canvas pixels, origin top-left, pivot at 16,29); W/SW/NW mirror x as 31 - x
fs.writeFileSync(path.join(DIR, 'throw_points.json'), JSON.stringify({ frame: THROW_FRAME + 1, pivot: { x: OX, y: GY }, points }, null, 2) + '\n');
console.log('ok');
