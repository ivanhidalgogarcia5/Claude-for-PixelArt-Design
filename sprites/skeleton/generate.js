// Skeleton warrior: reanimated bones with a rusty sword, about 1.5x the player's height. Canvas 32x32, every frame and
// direction; the extra room around the 24px body is for the sword swings. Pivot at (16, 29) = between the feet.
// A pose is written once as joints in 3D (u forward, v to its right, z up) and projected to each direction; only the
// skull and ribcage are per-view stamps, so a pose fix reaches all five. The sword is its own "weapon" layer.
// Anims: idle 4, move 4, attack 4 (anticipation, action, impact, recovery), death 5 (ends on a held bone pile, play once).
// Run: node sprites/skeleton/generate.js   (then .\tools\build.ps1 -Sprite skeleton)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 32, H = 32, OX = 16, GY = 29, FORE = 0.35;

writePalette(DIR, {
  // bone: highlight / light / mid / shadow (purple-shifted), inner gaps, outline
  W: 'f4ecd2', B: 'd8c9a3', b: 'a9957c', D: '6d5a63', N: '3a2a3e', O: '241829',
  // eye sockets and teal soul fire (the accent that pops on sand and grass)
  X: '1a1020', E: '7df2dc', e: '2fa8a8',
  // rotted loincloth, rusty iron, leather grip
  R: '9c3b3a', r: '662a3c', M: 'd3dae2', m: '8088a0', u: 'a8683c', k: '5a3a2c',
  // swing smear and impact spark
  F: 'e8f6ffa0', Y: 'fff4c0',
});

const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };

// ---- per-view stamps ----

// Cranium (with upper teeth) + jaw, so the jaw can drop. Light comes from the top-left.
const SKULL = {
  S: [[
    '..WWWWWBB..',
    '.WWWWWBBBB.',
    'WWWBBBBBBBb',
    'WBBBBBBBBBb',
    'BXXXBBBXXXb',
    'BXEXBBBXEXb',
    'bBXBBXBBXBb',
    '.bBBXBXBBb.',
    '..WNWNWNb..',
  ], [
    '..bBbBbBb..',
    '...bbbbb...',
  ]],
  SE: [[
    '..WWWWWBB..',
    '.WWWWWBBBB.',
    'WWWBBBBBBBb',
    'WBBBBBBBBBb',
    'BBBXXXBBXXX',
    'BBBXEXBBXEX',
    'bBBBXBBXBXb',
    '.bBBBBXBBb.',
    '...bWNWNWNb',
  ], [
    '...bBbBbBb.',
    '....bbbbb..',
  ]],
  E: [[
    '..WWWWWBB..',
    '.WWWWWBBBB.',
    'WWWBBBBBBBB',
    'WBBBBBBBBBB',
    'BBBBBBBXXXB',
    'bBBBBBBXEXB',
    'bbBBBBBBXBX',
    '.bbBBBBBBBB',
    '..DbbWNWNWN',
  ], [
    '....bbBbBbB',
    '.....bbbbb.',
  ]],
  NE: [[
    '..WWWWWBB..',
    '.WWWWWBBBB.',
    'WWWBBBBBBBb',
    'WBBBBBBBBBb',
    'BBBBBBBBBXX',
    'bBBBBBBBBXE',
    'bbBBBBBBBBb',
    '.bbBBBBBBb.',
    '..DbbbbbbD.',
  ], [
    '...DbbbbbD.',
  ]],
  N: [[
    '..WWWWWBB..',
    '.WWWWWBBBB.',
    'WWWBBBBBBBb',
    'WBBBBDBBBBb',
    'BBBBBBDBBBb',
    'BBBBBDBBBBb',
    'bBBBBBBBBbb',
    '.bbBBBBBbb.',
    '..DbbbbbD..',
  ], [
    '...DbbbD...',
  ]],
};

// Ribcage down to the pelvis and the loincloth; row 0 sits at the shoulders.
const TORSO = {
  S: [
    'WWWBBBBb',
    'NNNBbNNN',
    'WWBBBbbb',
    'NNNBbNNN',
    '.WBBBbb.',
    '..NBbN..',
    '.WBBBBb.',
    '.BBRrbb.',
    '..NRrN..',
    '...Rr...',
  ],
  SE: [
    'WWWBBBBb',
    'NNNNBbNN',
    'WWWBBBbb',
    'NNNNBbNN',
    '.WWBBBb.',
    '...NBbN.',
    '.WWBBBb.',
    '.BBBRrb.',
    '...NRrN.',
    '....Rr..',
  ],
  E: [
    '.WBBBB',
    '.BbNNN',
    '.WBBBb',
    '.BbNNN',
    '.WBBb.',
    '.BbN..',
    '.WBBb.',
    '.BBRr.',
    '..NRr.',
    '...Rr.',
  ],
  NE: [
    'WWWBBBBb',
    'WBbBbNbb',
    'NNBbNNbb',
    'WWBbBBbb',
    '.NBbNNb.',
    '..BbN...',
    '.WBBBbb.',
    '.Bbrrbb.',
    '..Nrr...',
    '...rr...',
  ],
  N: [
    'WWWBBBBb',
    'WBbBbNbb',
    'NNNBbNNN',
    'WWBBbBbb',
    '.NNBbNN.',
    '...Bb...',
    '.WBBBbb.',
    '.BbrrDb.',
    '..Nrr...',
    '...rr...',
  ],
};
const PAULDRON = ['.MMm.', 'MMmmm', 'mmmum'];

// ---- drawing helpers ----

function project(dir, p) {
  const [fx, fy] = DIRS[dir], rx = -fy, ry = fx;
  return [OX + p.u * fx + p.v * rx, GY - p.z + (p.u * fy + p.v * ry) * FORE];
}
const depth = (dir, p) => { const [fx, fy] = DIRS[dir]; return p.u * fy + p.v * fx; };

// 2px-thick bone from a to b (screen points), lit edge on top/left
function bone(c, a, b, lit, shade) {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1), flat = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(a[0] + (b[0] - a[0]) * i / n - 0.5), y = Math.round(a[1] + (b[1] - a[1]) * i / n);
    c.set(x, y, lit); c.set(flat ? x : x + 1, flat ? y + 1 : y, shade);
  }
}
function paste(to, part, outline = true) {
  if (outline) part.outline('O');
  part.px.forEach((r, y) => r.forEach((k, x) => to.set(x, y, k)));
}
const layer = () => new Canvas(W, H);

// Two-segment limb on its own canvas, so it gets its own outline against whatever it crosses. Far limbs use darker bone.
function limb(to, dir, pts, far) {
  const c = layer(), [lit, shade] = far ? ['b', 'D'] : ['B', 'b'];
  const s = pts.map(p => project(dir, p));
  for (let i = 0; i + 1 < s.length; i++) bone(c, s[i], s[i + 1], lit, shade);
  // knobby joint: the middle point gets a highlight
  const m = s[1]; c.set(Math.round(m[0] - 0.5), Math.round(m[1]), far ? 'B' : 'W');
  paste(to, c);
  return s;
}

// Foot pointing the way it faces: a stub from the ankle, wider in side views
function foot(to, dir, p, far) {
  const c = layer(), [fx] = DIRS[dir], [ax, ay] = project(dir, p), x = Math.round(ax - 0.5), y = Math.round(ay);
  const toe = Math.round(fx * 2);
  for (let i = Math.min(0, toe); i <= Math.max(1, 1 + toe); i++) c.set(x + i, y, far ? 'b' : 'B');
  if (toe === 0) { c.set(x - 1, y, far ? 'b' : 'B'); c.set(x + 2, y, far ? 'D' : 'b'); }
  paste(to, c);
}

function drawSkull(to, dir, x, y, jaw, fx = {}) {
  const c = layer(), [top, bottom] = SKULL[dir], w = top[0].length, x0 = Math.round(x - w / 2);
  c.stamp(x0, y, top);
  c.stamp(x0, y + top.length + (jaw || 0), bottom);
  if (jaw) for (let i = 0; i < jaw; i++) [...bottom[0]].forEach((k, j) => { if (k !== '.') c.set(x0 + j, y + top.length + i, 'N'); });
  if (fx.dead) c.px.forEach(r => r.forEach((k, i) => { if (k === 'E') r[i] = 'X'; }));
  paste(to, c);
}

// Rusty sword from the hand along dir3 (unit-ish 3D vector): pommel, grip, guard, blade, tip
function drawSword(to, dir, hand, d, len = 9) {
  const c = layer(), at = t => project(dir, { u: hand.u + d[0] * t, v: hand.v + d[1] * t, z: hand.z + d[2] * t });
  bone(c, at(-1.5), at(1), 'k', 'k');
  bone(c, at(2.5), at(len), 'M', 'm');
  const tip = at(len + 1); c.set(Math.round(tip[0] - 0.5), Math.round(tip[1]), 'M');
  // rust freckles close to the guard
  for (const t of [3, 5.5]) { const a = at(t); c.set(Math.round(a[0] - 0.5) + 1, Math.round(a[1]), 'u'); }
  // guard across the blade, on screen
  const g = at(1.8), e = at(1), sx = g[0] - e[0], sy = g[1] - e[1], m = Math.hypot(sx, sy) || 1;
  for (const t of [-2, -1, 0, 1, 2, 3]) c.set(Math.round(g[0] - 0.5 - sy / m * (t - 0.5)), Math.round(g[1] + sx / m * (t - 0.5)), t === 3 || t === 2 ? 'm' : 'u');
  paste(to, c);
  return tip;
}

// smear between the tip positions of two sword poses, on the weapon layer but only where no body pixel is
function smear(to, body, dir, h0, d0, h1, d1, len = 9) {
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, h = { u: h0.u + (h1.u - h0.u) * t, v: h0.v + (h1.v - h0.v) * t, z: h0.z + (h1.z - h0.z) * t };
    const d = [0, 1, 2].map(k => d0[k] + (d1[k] - d0[k]) * t), m = Math.hypot(...d);
    for (const r of [len, len - 1, len - 2]) {
      const [x, y] = project(dir, { u: h.u + d[0] / m * r, v: h.v + d[1] / m * r, z: h.z + d[2] / m * r });
      if (body.get(Math.round(x - 0.5), Math.round(y)) === '.') to.set(Math.round(x - 0.5), Math.round(y), 'F');
    }
  }
}

const plus = (c, x, y, k) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => c.set(x + a, y + b, k));

// ---- pose -> frame ----

// Pose: dz body height, lean torso shift forward, nod skull shift (relative to torso), jaw drop, hipW/footW leg spread,
// fL/fR feet and kL/kR knees {u,v,z} (absolute), eL/hL and eR/hR elbows and hands, sw sword direction.
function frame(dir, p, ms) {
  const main = layer(), wpn = layer();
  const dz = p.dz || 0, lean = p.lean || 0, hipZ = 8 + dz;
  const shoulderZ = 13.5 + dz, skullBase = 14 + dz;
  const legs = [['L', -1], ['R', 1]].map(([n, side]) => ({
    side,
    hip: { u: lean * 0.5, v: side * 2, z: hipZ },
    knee: p['k' + n],
    foot: p['f' + n],
  }));
  legs.sort((a, b) => depth(dir, a.foot) - depth(dir, b.foot));
  const midD = (depth(dir, legs[0].foot) + depth(dir, legs[1].foot)) / 2;
  for (const l of legs) {
    const far = depth(dir, l.foot) < midD - 0.4;
    limb(main, dir, [l.hip, l.knee, l.foot], far);
    foot(main, dir, l.foot, far);
  }
  const arm = n => {
    const side = n === 'L' ? -1 : 1;
    const sh = { u: lean, v: side * 4.5, z: shoulderZ };
    return { n, sh, el: p['e' + n], hand: p['h' + n], d: depth(dir, p['h' + n]) };
  };
  const arms = [arm('L'), arm('R')];
  const drawArm = a => {
    const far = a.d < -0.5;
    limb(main, dir, [a.sh, a.el, a.hand], far);
  };
  for (const a of arms) if (a.d < -0.5) drawArm(a);
  // ribcage, pauldron over the sword shoulder when it faces us
  const tc = layer(), t = TORSO[dir], [tx, ty] = project(dir, { u: lean, v: 0, z: shoulderZ + 0.5 });
  tc.stamp(Math.round(tx - t[0].length / 2), Math.round(ty), t);
  paste(main, tc);
  for (const a of arms) if (a.d >= -0.5) drawArm(a);
  const [px, py] = project(dir, { u: lean, v: 4.5, z: shoulderZ + 1 });
  const pc = layer(); pc.stamp(Math.round(px - 2.5), Math.round(py), PAULDRON); paste(main, pc);
  const [sx, sy] = project(dir, { u: lean + (p.nod || 0), v: 0, z: skullBase + (p.hop || 0) });
  const rows = SKULL[dir][0].length + SKULL[dir][1].length;
  drawSkull(main, dir, sx, Math.round(sy) - rows + 1, p.jaw || 0);
  if (p.smear) smear(wpn, main, dir, ...p.smear);
  const tip = drawSword(wpn, dir, p.hR, p.sw);
  if (p.spark) plus(wpn, Math.max(1, Math.min(W - 2, Math.round(tip[0]))), Math.max(1, Math.min(H - 2, Math.round(tip[1]))), 'Y');
  return { ms, canvas: main, layers: { weapon: wpn } };
}

// ---- poses ----

const pt = (u, v, z) => ({ u, v, z });
const REST = { eL: pt(0, -6, 10.5), hL: pt(1, -6, 7.5), eR: pt(2.5, 7.5, 10.5), hR: pt(6, 8, 8.5), sw: [0.45, 0.15, 0.88] };
const STAND = { kL: pt(0.4, -2.5, 4), kR: pt(0.4, 2.5, 4), fL: pt(0, -3, 0), fR: pt(0, 3, 0) };
const base = extra => ({ ...STAND, ...REST, ...extra });

const IDLE = [
  [base({}), 300],
  [base({ dz: -1, kL: pt(0.8, -2.8, 3.5), kR: pt(0.8, 2.8, 3.5), eR: pt(2.5, 7.5, 9.5), hR: pt(6, 8, 7.5), eL: pt(0, -6, 9.5), hL: pt(1, -6, 6.5) }), 260],
  [base({ jaw: 1 }), 300],
  [base({ hop: 1, sw: [0.52, 0.15, 0.84] }), 260],
];

// One step: front foot forward, back foot trailing; passing frames lift the free foot and the body. side = leg in front.
const stride = (side, dz) => {
  const [a, b] = side === 'R' ? ['R', 'L'] : ['L', 'R'], va = side === 'R' ? 3 : -3, vb = -va;
  return { dz, [`f${a}`]: pt(3.5, va, 0.5), [`k${a}`]: pt(3, va * 0.85, 4), [`f${b}`]: pt(-3.5, vb, 0.5), [`k${b}`]: pt(-1, vb * 0.85, 4) };
};
const passing = (side, dz) => {
  const [a, b] = side === 'R' ? ['R', 'L'] : ['L', 'R'], va = side === 'R' ? 3 : -3, vb = -va;
  return { dz, [`f${a}`]: pt(0, va, 0), [`k${a}`]: pt(0.5, va * 0.85, 4), [`f${b}`]: pt(-0.5, vb, 2.5), [`k${b}`]: pt(2, vb * 0.85, 5.5) };
};
const swing = (r, l) => ({ eR: pt(2.5 + r * 0.5, 7.5, 10.5), hR: pt(5.5 + r, 8, 8.5), eL: pt(l * 0.5, -6, 10.5), hL: pt(l * 1.2, -6, 7.5) });
const MOVE = [
  [base({ ...stride('R', -1), ...swing(-1, 2), lean: 1 }), 170],
  [base({ ...passing('R', 0), ...swing(0, 0), lean: 0, hop: 1, jaw: 1 }), 150],
  [base({ ...stride('L', -1), ...swing(1, -2), lean: 1 }), 170],
  [base({ ...passing('L', 0), ...swing(0, 0), lean: 0, hop: 1 }), 150],
];

// wind-up holds the sword behind the skull, out to the side, so it never crosses the face
const WIND = { hR: pt(-6, 8, 16), sw: [-0.4, 0.2, 0.89] };
const OVER = { hR: pt(5, 4, 15), sw: [0.75, 0, 0.65] }; // where the smear starts, already clear of the skull
const CUT = { hR: pt(5.5, 3, 12), sw: [0.95, -0.1, 0.3] };
const HIT = { hR: pt(6, 2, 7.5), sw: [0.9, -0.1, -0.42] };
const ATTACK = [
  [base({ ...WIND, eR: pt(-3, 7.5, 15), lean: -1, nod: -1, dz: -1, kL: pt(0.8, -2.8, 3.5), kR: pt(0.8, 2.8, 3.5), fL: pt(2, -3, 0), fR: pt(-2, 3, 0), eL: pt(1.5, -6, 10), hL: pt(3.5, -6, 8) }), 280],
  [base({ ...CUT, eR: pt(2, 6, 13), lean: 2, nod: 1, jaw: 1, fL: pt(4, -3, 0), kL: pt(3.5, -2.8, 4), fR: pt(-3, 3, 0), kR: pt(-1, 2.8, 4), eL: pt(-1, -6, 10.5), hL: pt(-2.5, -6, 8), smear: [OVER.hR, OVER.sw, CUT.hR, CUT.sw] }), 70],
  [base({ ...HIT, eR: pt(3, 5, 10.5), lean: 2, nod: 1, jaw: 1, dz: -1, fL: pt(4, -3, 0), kL: pt(4, -2.8, 3.5), fR: pt(-3, 3, 0), kR: pt(-1, 2.8, 3.5), eL: pt(-1, -6, 9.5), hL: pt(-2.5, -6, 7), spark: true }), 130],
  [base({ eR: pt(2, 6, 10.5), hR: pt(4, 5, 8), sw: [0.7, 0, 0.55], lean: 1, fL: pt(2, -3, 0), kL: pt(2, -2.6, 4), fR: pt(-1, 3, 0), kR: pt(0, 2.6, 4) }), 220],
];

// Death: hit flash, knees buckle with the skull popping up, then the bones collapse into a pile (same in every direction,
// only the skull keeps its view). The soul fire leaves the sockets and rises as a wisp; the last frame holds.
const BUCKLE = base({ dz: -3, hop: 2, jaw: 1, kL: pt(1.5, -4.5, 3), kR: pt(1.5, 4.5, 3), eL: pt(0, -6.5, 7.5), hL: pt(0.5, -7, 4), eR: pt(0.5, 6.5, 7.5), hR: pt(3, 6.5, 4.5), sw: [0.75, 0.2, 0.35] });
const RIBS = ['.WWBBb.', 'NNNBbNN', 'WWBBBbb', 'NNNBbNN', '.WBBbb.'];
const PELVIS = ['.WBBb.', 'BBRrbb', '..Rr..'];

function pile(dir, stage, ms) {
  const main = layer(), wpn = layer(), g = GY;
  const bones = {
    3: [[[7, g - 2], [13, g - 4]], [[25, g - 2], [19, g - 4]], [[8, g - 6], [12, g - 9]], [[24, g - 7], [20, g - 9]]],
    4: [[[14, g - 2], [21, g - 3]], [[27, g - 2], [20, g - 4]], [[15, g - 5], [22, g - 2]]],
    5: [[[15, g - 2], [22, g - 2]], [[28, g - 2], [22, g - 4]], [[15, g - 6], [21, g - 3]]],
  }[stage];
  for (const [a, b] of bones) { const c = layer(); bone(c, a, b, 'B', 'b'); paste(main, c); }
  const pelvis = layer(); pelvis.stamp(stage === 3 ? 13 : 16, g - (stage === 3 ? 5 : 4), PELVIS); paste(main, pelvis);
  const ribs = layer(); ribs.stamp(stage === 3 ? 13 : 20, g - (stage === 3 ? 10 : 7), RIBS); paste(main, ribs);
  if (stage > 3) { const j = layer(); j.stamp(5, g - 1, ['bBbBb']); paste(main, j); } // the jaw fell off
  const skullBottom = { 3: g - 12, 4: g - 5, 5: g - 2 }[stage], skullX = { 3: 16, 4: 10, 5: 9 }[stage];
  const top = SKULL[dir][0];
  const sk = layer(), x0 = Math.round(skullX - top[0].length / 2);
  sk.stamp(x0, skullBottom - top.length + 1, top);
  if (stage === 3) sk.stamp(x0, skullBottom + 1, SKULL[dir][1]);
  if (stage > 3) sk.px.forEach(r => r.forEach((k, i) => { if (k === 'E') r[i] = 'X'; }));
  paste(main, sk);
  // the sword drops flat along the front of the pile, the same in every direction (it is drawn on the layer above)
  drawSword(wpn, 'E', pt(-5, 0, stage === 3 ? 3 : 0), stage === 3 ? [0.8, 0, 0.5] : [1, 0, 0]);
  if (stage === 4) { wpn.set(skullX, skullBottom - top.length - 2, 'E'); wpn.set(skullX + 1, skullBottom - top.length - 4, 'e'); }
  return { ms, canvas: main, layers: { weapon: wpn } };
}

function flash(f) {
  f.canvas.px.forEach(r => r.forEach((k, i) => { if ('BbDRr'.includes(k)) r[i] = 'W'; }));
  return f;
}

const build = {
  idle: dir => IDLE.map(([p, ms]) => frame(dir, p, ms)),
  move: dir => MOVE.map(([p, ms]) => frame(dir, p, ms)),
  attack: dir => ATTACK.map(([p, ms]) => frame(dir, p, ms)),
  death: dir => [flash(frame(dir, base({ jaw: 1, lean: -1, nod: -1 }), 90)), frame(dir, BUCKLE, 130), pile(dir, 3, 130), pile(dir, 4, 180), pile(dir, 5, 700)],
};

for (const dir of Object.keys(DIRS)) for (const [anim, make] of Object.entries(build))
  writeAnim(DIR, `${anim}_${dir.toLowerCase()}`, make(dir));
console.log('ok');
