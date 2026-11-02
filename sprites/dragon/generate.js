// Dragon: huge red boss, about 350 px from tail to nose (11 tiles of 32 px) and 220 px to the wing tips; the player is 18 px tall.
// Canvas 520x408 for every frame, pivot (218, 262) on the ground under the chest. W, SW, NW: flip around the pivot.
// Built in 3D like sprites/ogre, at a size where the balls are ray-traced instead of splatted: spine, neck, tail and legs are
// tubes of ellipsoids with a frame (T along, S side, U dorsal), so the hide knows where it is on the body: scale rows, belly
// plates and spikes stick to it. Wings are ruled patches between the finger bones. Each direction projects the same model
// with the terrain's 2:1 camera and a fixed top-left light in screen space, with hard cast shadows from a light depth map.
// Fire, smoke, dust and claw trails go on the "fx" layer, already cut by what stands in front of them.
// Anims: idle, sleep, move, jump, attack (claw), bite, fire, death. Run: node sprites/dragon/generate.js [anim | anim_dir | DIR ...]
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 520, H = 408, OX = 218, GY = 262; // the pivot is off-centre: the fire needs more room in front than the tail behind

writePalette(DIR, {
  // hide: highlight / light / mid / shadow / deep, outline (hue slides from coral to plum)
  A: 'f47a4e', B: 'd8402f', C: 'a92334', D: '751b3b', E: '4b1639', O: '1f0b24',
  // belly plates
  G: 'fbe4ab', g: 'edbb6b', h: 'c98743', i: '8c5033', J: '5a2c31',
  // horns, claws, teeth
  T: 'fff4d9', t: 'e2caa0', u: 'ad8e6c', v: '705554', V: '45303f',
  // wing membrane
  M: 'a42d3d', m: '7b2240', n: '561b3e', p: '3b1539', P: '2a1030',
  // eye, mouth, tongue
  Y: 'ffe65e', y: 'ff9a2e', R: 'c5304a', r: '6a1a35', q: 'e0637a',
  // fire: core to rim
  w: 'fff8cf', x: 'ffd84d', X: 'ff8f2b', Q: 'e8432a', e: 'a81f2c',
  // hit flash, smoke, dust, claw trail
  Z: 'ffffff', s: '2d2233a0', S: '6d6070a0', d: 'e8d2b0c0', F: 'fff0d890',
});
const RAMP = { body: 'ABCDE', belly: 'GghiJ', horn: 'TtuvV', wing: 'MmnpP' };

const r2 = Math.SQRT1_2, CU = Math.cos(Math.PI / 6), SU = 0.5;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };
const LIGHT = (() => { const l = [-0.52, -0.72, 0.46], m = Math.hypot(...l); return l.map(c => c / m); })();

// ---- vectors ----

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lerp = (a, b, t) => a + (b - a) * t;
const rad = d => d * Math.PI / 180;

// Catmull-Rom through rows of numbers, n samples per segment
function spline(ctrl, n) {
  const out = [], at = i => ctrl[Math.max(0, Math.min(ctrl.length - 1, i))];
  for (let i = 0; i + 1 < ctrl.length; i++) for (let k = 0; k < n; k++) {
    const s = k / n, p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    out.push(p1.map((_, m) => 0.5 * (2 * p1[m] + (p2[m] - p0[m]) * s + (2 * p0[m] - 5 * p1[m] + 4 * p2[m] - p3[m]) * s * s + (3 * p1[m] - p0[m] - 3 * p2[m] + p3[m]) * s * s * s)));
  }
  out.push(ctrl[ctrl.length - 1].slice());
  return out;
}

// ---- model: primitives ----

// Scene: ellipsoids (centre c, orthonormal axes e, radii r) plus surface samples of the membranes.
const newScene = () => ({ prims: [], patches: [], samples: [] });
function ell(S, c, e, r, mat, group, extra) { const p = { c, e, r, mat, group, ...extra }; S.prims.push(p); return p; }
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// Tube through ctrl rows [u, v, z, rs, ru, cols?]; o: side (reference for S), belly (radians from dorsal), cols, shift, glow
function tube(S, ctrl, mat, group, o = {}) {
  let longest = 1;
  for (let i = 1; i < ctrl.length; i++) longest = Math.max(longest, Math.hypot(ctrl[i][0] - ctrl[i - 1][0], ctrl[i][1] - ctrl[i - 1][1], ctrl[i][2] - ctrl[i - 1][2]));
  const fine = spline(ctrl, Math.ceil(longest / 0.5)), lens = [0];
  for (let i = 1; i < fine.length; i++) lens[i] = lens[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1], fine[i][2] - fine[i - 1][2]);
  const total = lens[lens.length - 1] || 1, out = [];
  // start with U up whichever way the tube leaves, then carry the frame along so a curl does not twist it
  const start = norm([fine[1][0] - fine[0][0], fine[1][1] - fine[0][1], fine[1][2] - fine[0][2]]), flat = cross([0, 0, 1], start);
  let side = o.side || (Math.hypot(...flat) > 0.3 ? norm(flat) : [0, 1, 0]), q = 0, acc = 1e9;
  for (let i = 0; i < fine.length; i++) {
    const f = fine[i], ds = i ? lens[i] - lens[i - 1] : 0, rowH = Math.max(1, (f[3] + f[4]) / 2 * 0.3);
    q += ds / rowH; acc += ds;
    if (acc < Math.max(0.4, Math.min(f[3], f[4]) * 0.16) && i !== fine.length - 1) continue;
    acc = 0;
    const a = fine[Math.max(0, i - 1)], b = fine[Math.min(fine.length - 1, i + 1)], T = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    side = norm(sub(side, mul(T, dot(side, T))));
    out.push(ell(S, [f[0], f[1], f[2]], [T, side, cross(T, side)], [Math.min(f[3], f[4]), f[3], f[4]], mat, group,
      { q, rowH, cols: o.cols || f[5] || 12, belly: o.belly, t: lens[i] / total, shift: o.shift || 0, glow: o.glow }));
  }
  return out;
}

// Ruled patch A(t)..B(t), t 0..tmax(w): bow scoops the trailing edge, sag billows it along its normal. Samples go to S.samples.
function patch(S, A, B, o) {
  const meta = S.patches.length;
  S.patches.push({ mat: o.mat, group: o.group, shift: o.shift || 0 });
  const a0 = A(0), a1 = A(1), b0 = B(0), b1 = B(1);
  const nrm = norm(cross(sub(mix(a1, b1, 0.5), mix(a0, b0, 0.5)), sub(mix(b0, b1, 0.5), mix(a0, a1, 0.5))));
  const len = Math.max(Math.hypot(...sub(a1, a0)), Math.hypot(...sub(b1, b0)), 1), wid = Math.max(Math.hypot(...sub(mix(a0, a1, 0.7), mix(b0, b1, 0.7))), 1);
  const nt = Math.ceil(len / 0.55), nw = Math.ceil(wid / 0.55), bow = o.bow || 0, sag = o.sag || 0;
  const pos = (t, w) => add(mix(A(t), B(t), w), mul(nrm, sag * Math.sin(Math.PI * w) * Math.sin(Math.PI * Math.min(1, t * 1.05))));
  for (let i = 0; i <= nw; i++) {
    const w = i / nw, tmax = 1 - bow * 4 * w * (1 - w);
    for (let j = 0; j <= nt; j++) {
      const t = j / nt * tmax, P = pos(t, w), n = norm(cross(sub(pos(t + 0.015, w), P), sub(pos(t, Math.min(1, w + 0.015)), P)));
      S.samples.push(P[0], P[1], P[2], n[0], n[1], n[2], w, t / tmax, meta);
    }
  }
}

// ---- model: dragon ----

const TAIL = [[-20, -11, 18], [-42, -24, 14.5], [-64, -38, 11], [-88, -46, 8], [-110, -47, 5.4], [-130, -42, 3.4], [-146, -33, 1.8]];
// Neck from the chest (u, height, v), the last row is the head's centre.
const NECK = {
  regal: [[20, 10], [36, 24], [44, 44], [44, 62], [50, 76], [64, 83]],
  prowl: [[22, 10], [40, 22], [55, 36], [70, 45], [84, 50], [101, 52]],
  low: [[22, 4], [40, 4], [58, 2], [76, -3], [92, -10], [109, -14]],
  recoil: [[18, 12], [28, 32], [26, 54], [18, 72], [18, 88], [30, 98]],
  strike: [[24, 4], [44, 2], [66, -8], [90, -20], [112, -28], [132, -30]],
  tug: [[24, 2], [44, -4], [66, -10], [88, -16], [108, -22], [126, -25]],
  inhale: [[18, 14], [26, 36], [22, 58], [14, 78], [12, 96], [22, 110]],
  breath: [[22, 8], [38, 18], [52, 25], [66, 27], [80, 25], [96, 18]],
  roar: [[18, 12], [26, 32], [26, 52], [22, 70], [22, 86], [36, 98]],
  fall: [[22, 2], [40, -6], [58, -14], [76, -22], [92, -28], [108, -32]],
  ground: [[22, -4], [42, -12], [62, -16], [82, -18], [100, -18], [118, -17]],
  // lying down: from the chest forward, around to the near side, chin on the ground, nose back toward the tail tip
  sleep: [[20, 0, 4], [38, -6, 12], [52, -13, 24], [54, -17, 38], [44, -17, 50], [30, -15, 58]],
};
const STAND = { fl: { u: 34, v: -30 }, fr: { u: 40, v: 30 }, rl: { u: -44, v: -32 }, rr: { u: -38, v: 32 } };

// Wing poses relative to the shoulder (u back is negative, v outwards, z up); f = [mid, tip] of the 4 fingers, root = where the membrane meets the flank.
const WING = {
  rest: { elbow: [-24, 30, 28], wrist: [-8, 54, 78], f: [[[-42, 84, 96], [-88, 118, 84]], [[-46, 80, 66], [-98, 106, 34]], [[-40, 66, 42], [-92, 84, 6]], [[-30, 48, 28], [-76, 52, -8]]], root: [-80, 8, -6] },
  fold: { elbow: [-22, 24, 10], wrist: [-10, 30, 30], f: [[[-50, 40, 34], [-104, 46, 16]], [[-50, 40, 24], [-110, 42, 0]], [[-44, 34, 14], [-98, 34, -12]], [[-34, 26, 6], [-78, 24, -16]]], root: [-80, 8, -6] },
  // open like a gliding bird, the tips higher than the wrist: a flat wing reads from every direction, a vertical one goes edge-on in the diagonals
  spread: { elbow: [-14, 44, 32], wrist: [8, 92, 58], f: [[[8, 140, 78], [-12, 180, 84]], [[-24, 132, 68], [-64, 164, 70]], [[-44, 106, 50], [-98, 126, 48]], [[-46, 72, 28], [-100, 82, 24]]], root: [-80, 8, -6] },
  high: { elbow: [-18, 34, 44], wrist: [-14, 62, 100], f: [[[-30, 84, 134], [-58, 98, 150]], [[-56, 88, 104], [-100, 104, 104]], [[-62, 72, 66], [-104, 84, 50]], [[-50, 50, 36], [-84, 52, 8]]], root: [-80, 8, -6] },
  down: { elbow: [-8, 46, 6], wrist: [12, 96, -12], f: [[[12, 148, -34], [4, 190, -72]], [[-14, 138, -44], [-36, 168, -74]], [[-36, 108, -40], [-70, 122, -60]], [[-44, 70, -24], [-78, 78, -36]]], root: [-80, 8, -6] },
  cloak: { elbow: [-6, 40, 38], wrist: [24, 78, 78], f: [[[10, 112, 104], [-24, 140, 104]], [[-14, 108, 80], [-60, 130, 62]], [[-30, 88, 50], [-82, 104, 18]], [[-34, 60, 30], [-76, 62, -4]]], root: [-80, 8, -6] },
  droop: { elbow: [-14, 36, -6], wrist: [0, 74, -24], f: [[[-6, 118, -30], [-20, 168, -32]], [[-30, 110, -32], [-60, 146, -32]], [[-50, 84, -32], [-92, 104, -32]], [[-50, 54, -30], [-86, 62, -30]]], root: [-76, 10, -22] },
};

// The pose fields a frame can leave out
const POSE = {
  dz: 0, hip: [-44, 56], chest: [26, 62], breath: 0, neck: NECK.regal,
  head: { pitch: 8, yaw: 0, roll: 0, open: 0 }, tail: { lift: 0, sway: 0, ph: 0, curl: 40 }, feet: STAND, wings: [WING.rest, WING.rest],
};

// A leg: mass at the hip, two-bone IK to the ankle, third bone to the paw, toes and claws. f = { u, v, z, a (ankle tilt), tip (toe pitch), spread }
function leg(S, key, p, hipP, far) {
  const front = key[0] === 'f', side = key[1] === 'l' ? -1 : 1, shift = far ? 1 : 0, g = `leg${key}`;
  const f = { z: 0, a: front ? -10 : -34, tip: 0, spread: 1, ...p.feet[key] };
  const [upper, lower, cannon] = front ? [31, 28, 15] : [32, 30, 22];
  const hip = [hipP[0], side * 19, hipP[1]], foot = [f.u, f.v, f.z + 6];
  const ank = [foot[0] + cannon * Math.sin(rad(f.a)), lerp(foot[1], hip[1], 0.1), foot[2] + cannon * Math.cos(rad(f.a))];
  let dx = ank[0] - hip[0], dh = ank[2] - hip[2], d = Math.hypot(dx, dh);
  const max = upper + lower - 0.01;
  if (d > max) { // out of reach: the leg goes straight and the paw comes along
    const k = max / d;
    ank[0] = hip[0] + dx * k; ank[2] = hip[2] + dh * k;
    foot[0] = ank[0] - cannon * Math.sin(rad(f.a)); foot[2] = ank[2] - cannon * Math.cos(rad(f.a));
    dx *= k; dh *= k; d = max;
  }
  const along = (upper * upper + d * d - lower * lower) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - along * along)), s = front ? -1 : 1;
  const knee = [hip[0] + dx / d * along - dh / d * h * s, lerp(hip[1], ank[1], 0.5) + side * 7, hip[2] + dh / d * along + dx / d * h * s];
  // muscle over the joint
  if (front) ell(S, [hip[0] + 3, hip[1] + side * 2, hip[2] + 2], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [24, 9.5, 16], 'hide', g, { q: 0, rowH: 5, cols: 18, shift });
  else ell(S, [hip[0] + 1, hip[1] + side * 2, hip[2] - 6], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [23, 10.5, 20], 'hide', g, { q: 0, rowH: 5.5, cols: 20, shift });
  const rr = front ? [12.5, 9.5, 7.8, 7.2] : [14.5, 10, 7, 7];
  tube(S, [[...hip, rr[0], rr[0]], [...knee, rr[1], rr[1]], [...ank, rr[2], rr[2]], [...foot, rr[3], rr[3]]], 'hide', g, { cols: 13, shift });
  // paw
  const tip = rad(f.tip), c0 = Math.cos(tip), s0 = Math.sin(tip), paw = [foot[0] + 3, foot[1], foot[2] - 0.5];
  const toeAt = (du, dv, l, dz) => [paw[0] + du * l * c0, paw[1] + dv * l, paw[2] + dz - l * s0];
  ell(S, paw, AXES, [10.5, 9.5, 6], 'hide', g, { q: 0, rowH: 3, cols: 12, shift });
  for (const yaw of [-34, 0, 34]) {
    const y = rad(yaw * f.spread), du = Math.cos(y), dv = Math.sin(y);
    const a = toeAt(du, dv, 6, -2), b = toeAt(du, dv, 14, -3.2), c = toeAt(du, dv, 20, -4.6), e = toeAt(du, dv, 25, -6.2);
    tube(S, [[...a, 4.2, 3.6], [...b, 3.4, 2.8]], 'skin', g, { shift });
    tube(S, [[...b, 2.8, 2.6], [...c, 2, 1.7], [...e, 0.45, 0.45]], 'horn', `claw${key}`);
  }
}

// The whole body; dir decides which wing and legs are the far ones (a step darker).
function buildDragon(p0, dir) {
  const p = { ...POSE, ...p0 }, S = newScene(), ry = DIRS[dir][0], dz = p.dz, hd = { ...POSE.head, ...p0.head }, tl = { ...POSE.tail, ...p0.tail };
  const hip = [p.hip[0], p.hip[1] + dz], chest = [p.chest[0], p.chest[1] + dz], mid = [(hip[0] + chest[0]) / 2 + 1, (hip[1] + chest[1]) / 2 - 2];
  const b = p.breath, grounded = dz < 2;

  // spine: tail tip to the head
  const ctrl = [];
  const tailPts = tl.path || TAIL.map(([du, dh, r], i) => {
    const t = (i + 1) / TAIL.length, v = tl.curl * t * t + tl.sway * Math.sin(tl.ph + t * 2.6) * t;
    let z = hip[1] + dh + tl.lift * t;
    if (grounded) z = Math.max(z, r + 0.6);
    return [hip[0] + du, v, z, r, r, t > 0.45 ? 10 : 14];
  });
  for (let i = tailPts.length - 1; i >= 0; i--) ctrl.push(tailPts[i]);
  ctrl.push([hip[0], 0, hip[1], 20.5, 23.5, 22]);
  ctrl.push([mid[0], 0, mid[1], 24 + b * 1.4, 27 + b * 1.6, 24]);
  ctrl.push([chest[0], 0, chest[1], 24 + b, 28.5 + b, 24]);
  const rn = [[19, 21], [15.5, 16.5], [13, 13.5], [11.5, 11.8], [10.2, 10.4]];
  const neckPts = p.neck.map(([u, h, v], i) => [chest[0] + u, v || 0, chest[1] + h, ...(rn[i] || [8.6, 9]), i < 2 ? 18 : 14]);
  neckPts.forEach(q => ctrl.push(q));
  const head = neckPts[5].slice(0, 3);
  const spine = tube(S, ctrl, 'hide', 'spine', { belly: 1.95, glow: hd.glow || 0 });
  spikes(S, spine);
  tailSpade(S, tailPts);

  // legs: shoulders hang off the chest, hips off the hip
  const far = side => ry * side < -0.1, fHip = [chest[0] + 8, chest[1] + 4], rHip = [hip[0] - 4, hip[1] + 2];
  leg(S, 'fl', p, fHip, far(-1));
  leg(S, 'fr', p, fHip, far(1));
  leg(S, 'rl', p, rHip, far(-1));
  leg(S, 'rr', p, rHip, far(1));

  wing(S, -1, p.wings[0], chest, far(-1));
  wing(S, 1, p.wings[1], chest, far(1));
  buildHead(S, head, hd);
  return S;
}

// Row of dorsal spikes from the nape to the tail tip, biggest over the shoulders, swept a little toward the tail.
function spikes(S, spine) {
  let acc = 0, last = spine[spine.length - 1].c;
  for (let i = spine.length - 2; i > 1; i--) {
    const pr = spine[i];
    acc += Math.hypot(...sub(pr.c, last)); last = pr.c;
    const t = pr.t;
    if (acc < (t > 0.72 ? 10 : t > 0.42 ? 14 : t > 0.2 ? 10 : 7)) continue;
    acc = 0;
    const h = t > 0.86 ? 10 : t > 0.72 ? 14 : t > 0.42 ? 18 : t > 0.2 ? 12 : 7;
    const [Tt, , U] = pr.e, ru = pr.r[2], up = norm(add(U, mul(Tt, -0.34))), base = add(pr.c, mul(U, ru * 0.82));
    const tip = add(base, mul(up, h + ru * 0.12)), midP = add(add(base, mul(up, h * 0.55)), mul(Tt, 0.8));
    tube(S, [[...base, 3, h * 0.44], [...midP, 1.8, h * 0.22], [...tip, 0.35, 0.35]], 'spine', 'spike', { side: pr.e[1] });
  }
}

function tailSpade(S, tailPts) {
  const end = tailPts[tailPts.length - 1], before = tailPts[tailPts.length - 2];
  const T = norm([end[0] - before[0], end[1] - before[1], end[2] - before[2]]), Sd = norm(sub([0, 1, 0], mul(T, T[1]))), flat = norm(add(Sd, mul(cross(T, Sd), 0.8))); // tilted so it reads from the side and from above
  const at = (a, b) => add(add(end.slice(0, 3), mul(T, a)), mul(flat, b)), m = { mat: 'fin', group: 'spade' };
  for (const s of [-1, 1]) {
    patch(S, t => mix(at(-3, 0), at(3, s * 7), t), t => mix(at(-3, 0), at(10, 0), t), { ...m, sag: s * 0.8 });
    patch(S, t => mix(at(3, s * 7), at(19, 0), t), t => mix(at(10, 0), at(19, 0), t), { ...m, sag: s * 0.8 });
  }
  tube(S, [[...at(-4, 0), 1.6, 1.6], [...at(8, 0), 1.2, 1.2], [...at(19, 0), 0.4, 0.4]], 'spine', 'spade');
}

// Bat wing: arm, thumb claw, 4 fingers, and membranes between them with a scalloped trailing edge.
function wing(S, side, w, chest, far) {
  const shift = far ? 1 : 0, g = `wing${side}`, sh = [chest[0] + 2, side * 15, chest[1] + 24];
  const P = q => add(sh, [q[0], side * q[1], q[2]]);
  const elbow = P(w.elbow), wrist = P(w.wrist), root = P(w.root);
  const line = (a, b) => t => mix(a, b, t);
  const curve = (a, m, b) => t => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1], u * u * a[2] + 2 * u * t * m[2] + t * t * b[2]]; };
  const F = w.f.map(([m, tip]) => curve(wrist, P(m), P(tip)));
  // arm and fingers
  tube(S, [[...sh, 11, 11], [...elbow, 7.4, 7.8], [...wrist, 5.2, 5.6]], 'skin', g, { shift });
  ell(S, wrist, AXES, [6, 6, 6], 'skin', g, { shift });
  F.forEach((f, i) => {
    const r = [3.8, 3.3, 2.9, 2.6][i], pts = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8, rr = lerp(r, 0.8, t); pts.push([...f(t), rr, rr]); }
    tube(S, pts, 'skin', g, { shift });
  });
  // thumb claw, on top of the wrist
  tube(S, [[...wrist, 3, 3], [...add(wrist, [7, side * 2, 7]), 2.2, 2.2], [...add(wrist, [15, side * 3, 7]), 0.4, 0.4]], 'horn', `claw${g}`);
  // membranes: front of the arm, between the fingers, finger 4 to the flank, flank to the shoulder
  const mem = { mat: 'wing', group: `mem${side}`, shift };
  patch(S, line(elbow, wrist), line(elbow, sh), { ...mem, bow: 0.32, sag: 1.5 });
  for (let i = 0; i < 3; i++) patch(S, F[i], F[i + 1], { ...mem, bow: 0.13, sag: 3.5 });
  patch(S, F[3], line(elbow, root), { ...mem, bow: 0.16, sag: 3 });
  patch(S, line(sh, root), line(elbow, root), { ...mem, sag: 1 });
}

const HEAD_K = 1.3;
function buildHead(S, C, h) {
  const py = rad(h.pitch), yw = rad(h.yaw), rl = rad(h.roll || 0);
  // frame: a along the snout, b to its right, c up
  const a = [Math.cos(py) * Math.cos(yw), Math.cos(py) * Math.sin(yw), -Math.sin(py)];
  let b = norm([-Math.sin(yw), Math.cos(yw), 0]), c = cross(a, b);
  if (rl) { const b2 = add(mul(b, Math.cos(rl)), mul(c, Math.sin(rl))); c = add(mul(c, Math.cos(rl)), mul(b, -Math.sin(rl))); b = b2; }
  const at = (x, y, z) => add(C, add(mul(a, x * HEAD_K), add(mul(b, y * HEAD_K), mul(c, z * HEAD_K))));
  const open = rad((h.open || 0) * 40), co = Math.cos(open), so = Math.sin(open), hx = -5, hz = -4;
  const jaw = (x, y, z) => at(hx + (x - hx) * co + (z - hz) * so, y, hz + (z - hz) * co - (x - hx) * so);
  const K = HEAD_K, E = (x, y, z, rx, ry, rz, mat, g) => ell(S, at(x, y, z), [a, b, c], [rx * K, ry * K, rz * K], mat, g);
  const TB = (fn, pts, mat, g) => tube(S, pts.map(q => [...fn(q[0], q[1], q[2]), q[3] * K, q[4] * K]), mat, g, { side: b });

  // skull and snout
  E(-1, 0, 2, 14, 10.8, 9.6, 'skin', 'skull');
  TB(at, [[3, 0, 0.5, 9.6, 7.8], [14, 0, -0.8, 7.6, 6], [26, 0, -2, 6.2, 4.8], [33, 0, -2.4, 5, 3.8]], 'skin', 'snout');
  E(31, 0, -0.8, 5.2, 6.4, 4.8, 'skin', 'snout');
  for (const s of [-1, 1]) E(33.4, s * 3.7, 0.5, 1.5, 1.1, 1.1, 'deep', 'nostril');
  // two nubs on the snout
  TB(at, [[28, 0, 2.4, 2.6, 2.6], [30, 0, 5.6, 1.5, 1.8], [29.5, 0, 8.4, 0.3, 0.3]], 'horn', 'nub');
  TB(at, [[18, 0, 4.4, 2, 2.2], [17, 0, 7.4, 0.3, 0.3]], 'horn', 'nub');
  for (const s of [-1, 1]) {
    // brow: heavy and slanted, the whole expression
    TB(at, [[-4, s * 8.6, 9, 3.4, 3.4], [7, s * 6.2, 7.4, 2.8, 2.8], [17, s * 4.4, 4, 1.7, 1.7]], 'skin', `brow${s}`);
    // eye under the brow, standing out of its socket so it reads from the front as well
    E(11.5, s * 6.5, 3, 5.4, 2.8, 3.3, 'socket', `eye${s}`);
    if (h.shut) TB(at, [[7, s * 8.4, 2.8, 0.8, 0.8], [15, s * 6.8, 1.2, 0.8, 0.8]], 'deep', `eye${s}`);
    else {
      E(12, s * 7.5, 2.7, 4.3, 2.3, 2.5, 'eye', `eye${s}`);
      E(13.2, s * 8.6, 2.5, 0.8, 1.5, 2.3, 'deep', `pupil${s}`);
    }
    // cheek, back horns (a V, so they read from behind too), frills
    TB(at, [[-9, s * 9.2, -2, 3.8, 3.8], [4, s * 8.6, -3, 3, 3]], 'skin', `cheek${s}`);
    TB(at, [[-8, s * 6.6, 8, 4.4, 4.4], [-19, s * 10, 11.5, 3.6, 3.6], [-29, s * 14.5, 17, 2.6, 2.6], [-36, s * 18.5, 26, 1.3, 1.3], [-37, s * 20, 34, 0.3, 0.3]], 'horn', `horn${s}`);
    TB(at, [[-10, s * 9.2, 1.5, 2.8, 2.8], [-21, s * 14, 3, 1.9, 1.9], [-28, s * 18, 8, 0.35, 0.35]], 'horn', `horn${s}`);
    TB(at, [[-8, s * 9, -4, 2.2, 2.2], [-17, s * 13.6, -6, 1.2, 1.2], [-22, s * 16, -5, 0.3, 0.3]], 'horn', `horn${s}`);
    // teeth along the upper lip: uneven, with two pairs of fangs
    for (let x = 8; x <= 33; x += 4.1) {
      const f = 1 - (x - 3) / 34, w = 5 + f * 4.4, top = -1.8 - (4 + f * 3.2) * 0.75, fang = Math.abs(x - 28.5) < 2 ? 6.5 : Math.abs(x - 16.2) < 2 ? 4 : 1.8 + (x % 3) * 0.3;
      TB(at, [[x, s * w * 0.86, top, 1.1, 1.1], [x + 0.2, s * w * 0.86, top - fang, 0.3, 0.3]], 'tooth', 'tooth');
    }
  }
  // lower jaw hinged at the cheek, inset under the snout
  TB(jaw, [[-7, 0, -6, 9, 6.2], [8, 0, -9.6, 7.5, 5.6], [22, 0, -10.8, 5.8, 4.4], [31, 0, -10, 4.4, 3.2]], 'jawskin', 'jaw');
  for (const s of [-1, 1]) for (let x = 11; x <= 29; x += 3.6) {
    const w = lerp(6.6, 4.2, (x - 8) / 22), fang = Math.abs(x - 28.2) < 1.8 ? 6 : 3, top = lerp(-4.6, -6, (x - 8) / 22);
    TB(jaw, [[x, s * w * 0.8, top, 1, 1], [x, s * w * 0.8, top + fang, 0.3, 0.3]], 'tooth', 'tooth');
  }
  // inside of the mouth, seen once it opens
  if (h.open) {
    const mouth = (h.glow || 0) > 0.5 ? 'fireIn' : 'mouth';
    TB(at, [[1, 0, -5, 7.4, 2.8], [28, 0, -6, 4.2, 1.8]], mouth, 'mouth');
    TB(jaw, [[-4, 0, -5, 7, 2], [28, 0, -6, 3.6, 1.2]], mouth, 'mouth');
    TB(jaw, [[0, 0, -3.6, 4.4, 1.6], [12, 0, -4, 3.6, 1.4], [23, 0, -4.8, 2.4, 1]], 'tongue', 'tongue');
    E(-3, 0, -5 - h.open * 4, 7, 7, 5 + h.open * 6, mouth, 'mouth');
    for (const s of [-1, 1]) {
      const up = t => at(lerp(-6, 16, t), s * lerp(8.6, 7, t), lerp(-5, -6, t)), lo = t => jaw(lerp(-6, 16, t), s * lerp(8, 6.6, t), lerp(-7, -7.6, t));
      patch(S, up, lo, { mat: 'cheekskin', group: 'jaw' });
    }
  }
  S.mouth = at(36, 0, -6 - (h.open || 0) * 3);
  S.nose = [at(35, -3.7, 1), at(35, 3.7, 1)];
  S.forward = a;
}

// ---- render ----

// rows: screen x, screen y (down), depth toward the camera
function camera(dir) {
  const [fx, fy] = DIRS[dir], rx = -fy, ry = fx;
  return [[fx, rx, 0], [fy * SU, ry * SU, -CU], [fy * CU, ry * CU, SU]];
}
// light view from camera space: x, y across the light, depth toward the light
function lightBasis() {
  const x = norm(cross([0, 1, 0], LIGHT));
  return [x, cross(LIGHT, x), LIGHT];
}
const apply = (M, a) => [dot(M[0], a), dot(M[1], a), dot(M[2], a)];
const compose = (A, B) => [0, 1, 2].map(i => [0, 1, 2].map(j => A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]));

// Depth buffer of the scene through matrix M; ids say who won each pixel. keep: the matrix is the camera, store it for shading.
function rasterize(S, M, ox, oy, w, h, keep) {
  const z = new Float32Array(w * h).fill(-1e9), id = new Int32Array(w * h).fill(-1), aux = new Int32Array(w * h).fill(-1), prims = S.prims;
  for (let i = 0; i < prims.length; i++) {
    const pr = prims[i], c = apply(M, pr.c), cx = c[0] + ox, cy = c[1] + oy, cd = c[2], e = pr.e.map(v => apply(M, v)), r = pr.r;
    const a0 = e[0][0] / r[0], b0 = e[0][1] / r[0], c0 = e[0][2] / r[0], a1 = e[1][0] / r[1], b1 = e[1][1] / r[1], c1 = e[1][2] / r[1], a2 = e[2][0] / r[2], b2 = e[2][1] / r[2], c2 = e[2][2] / r[2];
    const A = c0 * c0 + c1 * c1 + c2 * c2, R = Math.max(r[0], r[1], r[2]);
    const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(w - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(h - 1, Math.ceil(cy + R));
    if (keep) pr.cam = { cx, cy, cd, a0, b0, c0, a1, b1, c1, a2, b2, c2, e };
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5 - cy;
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - cx, q0 = px * a0 + py * b0, q1 = px * a1 + py * b1, q2 = px * a2 + py * b2;
        const B = q0 * c0 + q1 * c1 + q2 * c2, C = q0 * q0 + q1 * q1 + q2 * q2 - 1, D = B * B - A * C;
        if (D < 0) continue;
        const d = cd + (-B + Math.sqrt(D)) / A, o = y * w + x;
        if (d > z[o]) { z[o] = d; id[o] = i; }
      }
    }
  }
  const s = S.samples;
  for (let i = 0; i < s.length; i += 9) {
    const X = s[i], Y = s[i + 1], Zw = s[i + 2];
    const xi = Math.floor(M[0][0] * X + M[0][1] * Y + M[0][2] * Zw + ox), yi = Math.floor(M[1][0] * X + M[1][1] * Y + M[1][2] * Zw + oy), d = M[2][0] * X + M[2][1] * Y + M[2][2] * Zw;
    if (xi < 0 || yi < 0 || xi >= w || yi >= h) continue;
    const o = yi * w + xi;
    if (d > z[o]) { z[o] = d; id[o] = -2; aux[o] = i; }
  }
  return { z, id, aux };
}

const level = s => s > 0.8 ? 0 : s > 0.52 ? 1 : s > 0.1 ? 2 : s > -0.32 ? 3 : 4;
const pickRamp = (ramp, i) => ramp[Math.max(0, Math.min(ramp.length - 1, i))];

// Hide: rows of overlapping scales; the whole scale takes the light of its centre, its tip edge is a step darker.
// Toward the belly (theta past pr.belly) it turns into plates, which light up from the chest to the jaw while it breathes in.
function hidePixel(pr, q, nc, shadow) {
  const r = pr.r, theta = Math.atan2(q[1], q[2]), a = Math.abs(theta), rowf = pr.q + q[0] * r[0] / pr.rowH, light = dot(nc, LIGHT);
  if (pr.belly && a > pr.belly) {
    const plate = rowf * 0.5, f = plate - Math.floor(plate), platePx = pr.rowH * 2;
    let i = level(light + 0.28) + shadow;
    if (a - pr.belly < 0.1) return 'E';
    if (f < 1.1 / platePx) i += 2;
    else if (f > 1 - 1.6 / platePx && i > 0) i -= 1;
    if (pr.glow) {
      const g = pr.glow * Math.min(1, Math.max(0, (pr.t - 0.5) / 0.3));
      if (g > 0.25) return f < 1.1 / platePx ? (g > 0.7 ? 'Q' : 'h') : g > 0.75 ? 'x' : g > 0.5 ? 'X' : 'Q';
    }
    return pickRamp(RAMP.belly, i);
  }
  const N = pr.cols, wpx = 2 * Math.PI * (r[1] + r[2]) / 2 / N, row = Math.floor(rowf), fy = rowf - row;
  const off = row & 1 ? 0.5 : 0, colf = theta / (2 * Math.PI) * N + off, col = Math.floor(colf), fx = colf - col - 0.5, curve = 0.62 * 4 * fx * fx;
  let thetaC;
  if (fy < curve) { const off2 = (row - 1) & 1 ? 0.5 : 0; thetaC = (Math.floor(theta / (2 * Math.PI) * N + off2) + 0.5 - off2) / N * 2 * Math.PI; }
  else thetaC = (col + 0.5 - off) / N * 2 * Math.PI;
  const ct = Math.cos(thetaC), st = Math.sin(thetaC), e1 = pr.cam.e[1], e2 = pr.cam.e[2];
  const sc = (ct * e2[0] + st * e1[0]) * LIGHT[0] + (ct * e2[1] + st * e1[1]) * LIGHT[1] + (ct * e2[2] + st * e1[2]) * LIGHT[2];
  // mostly the scale's light, a bit of the true surface so ellipsoid ends stay round
  let i = level(sc * 0.6 + light * 0.4);
  if (Math.abs(fy - curve) < 1 / pr.rowH && nc[2] > 0.32 && wpx >= 3.4 && pr.rowH >= 2.4) i += 1;
  return pickRamp(RAMP.body, i + shadow + (pr.shift || 0));
}

const BOX = [1e9, -1e9, 1e9, -1e9];
function bounds(c) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (c.px[y][x] !== '.') { BOX[0] = Math.min(BOX[0], x); BOX[1] = Math.max(BOX[1], x); BOX[2] = Math.min(BOX[2], y); BOX[3] = Math.max(BOX[3], y); } }

function renderFrame(dir, pose, ms) {
  const S = buildDragon(pose, dir), cam = camera(dir), view = rasterize(S, cam, OX, GY, W, H, true);
  // cast shadows: depth as seen from the light
  const LB = lightBasis(), SM = 900, lightBuf = rasterize(S, compose(LB, cam), SM / 2, SM / 2, SM, SM);
  const c = new Canvas(W, H), groupAt = new Array(W * H).fill(null);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * W + x, id = view.id[o];
    if (id === -1) continue;
    const d = view.z[o], px = x + 0.5 - OX, py = y + 0.5 - GY;
    const lxi = Math.floor(LB[0][0] * px + LB[0][1] * py + LB[0][2] * d + SM / 2), lyi = Math.floor(LB[1][0] * px + LB[1][1] * py + LB[1][2] * d + SM / 2), ld = LB[2][0] * px + LB[2][1] * py + LB[2][2] * d;
    const occl = lightBuf.z[lyi * SM + lxi] > ld + 7 ? 1 : 0;
    let k, g;
    if (id === -2) {
      const i = view.aux[o], s = S.samples, meta = S.patches[s[i + 8]];
      let n = apply(cam, [s[i + 3], s[i + 4], s[i + 5]]); if (n[2] < 0) n = mul(n, -1);
      // a membrane is thin: lit from either side, a bit less from behind
      const lit = dot(n, LIGHT), light = meta.mat === 'wing' ? Math.max(lit, -lit * 0.75) : lit;
      g = meta.group;
      if (meta.mat === 'wing') {
        let idx = light > 0.5 ? 0 : light > 0.2 ? 1 : light > -0.1 ? 2 : 3;
        if (Math.abs(s[i + 6] - 0.5) < 0.02 && s[i + 7] > 0.15) idx += 1; // a vein down each panel
        k = pickRamp(RAMP.wing, idx + occl + meta.shift);
      } else if (meta.mat === 'fin') k = pickRamp(RAMP.body, level(light) + occl);
      else k = 'r';
    } else {
      const pr = S.prims[id], cm = pr.cam, r = pr.r, dx = x + 0.5 - cm.cx, dy = y + 0.5 - cm.cy, dd = d - cm.cd;
      const q = [dx * cm.a0 + dy * cm.b0 + dd * cm.c0, dx * cm.a1 + dy * cm.b1 + dd * cm.c1, dx * cm.a2 + dy * cm.b2 + dd * cm.c2];
      const nc = norm([0, 1, 2].map(m => q[0] / r[0] * cm.e[0][m] + q[1] / r[1] * cm.e[1][m] + q[2] / r[2] * cm.e[2][m])), light = dot(nc, LIGHT);
      g = pr.group;
      switch (pr.mat) {
        case 'hide': k = hidePixel(pr, q, nc, occl); break;
        case 'skin': k = pickRamp(RAMP.body, level(light) + occl + (pr.shift || 0)); break;
        case 'jawskin': k = pickRamp(RAMP.body, level(light + 0.34)); break; // faces down, would be a black strip with no reflected light
        case 'horn': { const ring = (pr.t * 7) % 1 < 0.14 && pr.t < 0.7 && r[1] > 1.4; k = pickRamp(RAMP.horn, level(light + 0.42) + (ring ? 1 : 0) + occl); break; }
        case 'tooth': k = pickRamp(RAMP.horn, Math.min(2, level(light + 0.5))); break;
        case 'spine': k = pr.t > 0.68 ? pickRamp(RAMP.horn, level(light + 0.55)) : pickRamp(RAMP.body, level(light + 0.1) + occl); break;
        case 'deep': k = 'O'; break;
        case 'socket': k = 'E'; break;
        case 'eye': k = light > 0 ? 'Y' : 'y'; break;
        case 'mouth': k = light > 0.1 ? 'r' : 'E'; break;
        case 'fireIn': k = light > 0.1 ? 'x' : 'X'; break;
        case 'tongue': k = light > 0 ? 'q' : 'R'; break;
        default: k = 'C';
      }
    }
    c.px[y][x] = k;
    groupAt[o] = g;
  }
  // creases: dark line on the far side of a depth jump between two parts
  const out = c.px.map(row => row.slice());
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const o = y * W + x;
    if (!groupAt[o]) continue;
    let jump = 0;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = (y + b) * W + x + a;
      if (groupAt[q] && groupAt[q] !== groupAt[o]) jump = Math.max(jump, view.z[q] - view.z[o]);
    }
    // legs melt into the body, only a deep overlap draws a line there
    if (groupAt[o] === 'spine' && jump < 7) jump = 0;
    // the mouth line is a crease whatever the depth
    if (groupAt[o] === 'jaw' && groupAt[(y - 1) * W + x] === 'snout') jump = Math.max(jump, 20);
    if (jump > 9) out[y][x] = 'O';
    else if (jump > 2.2) out[y][x] = RAMP.horn.includes(c.px[y][x]) ? 'v' : RAMP.belly.includes(c.px[y][x]) ? 'J' : 'E';
  }
  c.px = out;
  if (pose.flash) c.px.forEach(row => row.forEach((k, x) => { if (k !== '.' && !'OYy'.includes(k)) row[x] = 'Z'; }));
  c.outline('O');
  bounds(c);
  const fx = renderFx(pose, S, cam, view);
  if (fx) bounds(fx);
  return { ms, canvas: c, layers: fx ? { fx } : undefined };
}

// ---- fx ----

// All fx paint on their own canvas, in world positions, cut by the body where it stands in front.
function fxBase(cam, view) {
  const c = new Canvas(W, H);
  return { c, proj: P => { const q = apply(cam, P); return [q[0] + OX, q[1] + GY, q[2]]; }, visible: (x, y, d) => x >= 0 && y >= 0 && x < W && y < H && view.z[y * W + x] <= d + 1 };
}

// lumpy disc of one colour around a world point
function puff(fx, P, r, key, seed = 0, only) {
  const [cx, cy, d] = fx.proj(P), R = Math.ceil(r * 1.4 + 1);
  for (let y = Math.floor(cy) - R; y <= cy + R; y++) for (let x = Math.floor(cx) - R; x <= cx + R; x++) {
    const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx), rr = r * (1 + 0.22 * Math.sin(a * 3 + seed) + 0.12 * Math.sin(a * 5 + seed * 2.3));
    if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= rr && fx.visible(x, y, d) && (!only || fx.c.get(x, y) === '.')) fx.c.set(x, y, key);
  }
}

// dust kicked out around ground points (u, v)
function dust(fx, points, size, spread, stage) {
  points.forEach((g, i) => {
    for (let k = 0; k < 5; k++) {
      const a = (k + i * 0.7) * 1.257 + hash(i, k, 3) * 0.8, dist = spread * (0.45 + 0.55 * hash(i, k, 7)) * (1 + stage * 0.5);
      puff(fx, [g[0] + Math.cos(a) * dist, g[1] + Math.sin(a) * dist, 2 + hash(k, i, 9) * 5 + stage * 4], size * (0.55 + 0.6 * hash(k, i, 11)) * (1 - stage * 0.25), 'd', i + k, true);
    }
  });
}

// thin smoke rising from the nostrils
function smoke(fx, S, amount, ph) {
  for (const n of S.nose) for (let k = 0; k < 4; k++)
    puff(fx, add(n, [Math.sin(k * 1.9 + ph) * (1 + k), Math.cos(k + ph) * 1.5, (k + ph) * 6 + 2]), (1.2 + k * 0.8) * amount, k > 1 ? 's' : 'S', k + ph, true);
}

// The fire stream, a field of overlapping blobs from the mouth: hot and thin at the mouth, wide and red further out. When it
// reaches the ground it spreads along it. f: len 0..1, ph flicker frame, gap 0..1 (the part next to the mouth has burned out).
function drawFire(fx, S, view, f) {
  const field = new Float32Array(W * H), M = S.mouth, D = S.forward, Lmax = 108, L = Lmax * f.len, sp = 8, ground = 3, side = norm(cross(D, [0, 0, 1]));
  for (let i = 0; i * sp < L + sp; i++) {
    const t = Math.min(L, (i + (f.ph % 3) / 3) * sp);
    if (f.gap && t < f.gap * L) continue;
    let r = 6 + t * 0.2 + (hash(i, f.ph, 21) - 0.5) * (2 + t * 0.06), sq = 1;
    let Q = add(add(M, mul(D, t)), mul(side, Math.sin(i * 1.7 + f.ph * 2.1) * (0.5 + t * 0.05)));
    if (Q[2] < ground + r * 0.55) { Q = [Q[0], Q[1], ground + r * 0.55]; r *= 1.14; sq = 0.72; }
    Q = add(Q, [0, 0, (hash(i, f.ph, 5) - 0.5) * t * 0.05]);
    const [cx, cy, d] = fx.proj(Q), R = Math.ceil(r * 1.4), a1 = hash(i, f.ph, 31) * 6.28, a2 = hash(i, f.ph, 37) * 6.28, h = 1.15 - 0.72 * t / Lmax;
    for (let y = Math.floor(cy) - R; y <= cy + R; y++) for (let x = Math.floor(cx) - R; x <= cx + R; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || view.z[y * W + x] > d + r * 0.4) continue;
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / sq, a = Math.atan2(dy, dx), rr = r * (1 + 0.2 * Math.sin(a * 3 + a1) + 0.11 * Math.sin(a * 7 + a2));
      const v = (1 - Math.hypot(dx, dy) / rr) * h;
      if (v > field[y * W + x]) field[y * W + x] = v;
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = field[y * W + x];
    if (v > 0) fx.c.px[y][x] = v > 0.62 ? 'w' : v > 0.42 ? 'x' : v > 0.26 ? 'X' : v > 0.11 ? 'Q' : 'e';
  }
  // embers flying off the edge
  for (let i = 0; i < 26 * f.len; i++) {
    const t = hash(i, f.ph, 41) * L, Q = add(add(M, mul(D, t)), mul(side, (hash(i, f.ph, 43) - 0.5) * (14 + t * 0.55)));
    const [x, y, d] = fx.proj([Q[0], Q[1], Math.max(4, Q[2] + (hash(i, f.ph, 47) - 0.3) * 22)]), xi = Math.floor(x), yi = Math.floor(y);
    if (fx.visible(xi, yi, d) && fx.c.get(xi, yi) === '.') { fx.c.set(xi, yi, hash(i, f.ph, 53) > 0.5 ? 'x' : 'X'); if (hash(i, f.ph, 59) > 0.6) fx.c.set(xi + 1, yi, 'Q'); }
  }
}

// trails of three claws along an arc in world space, side by side across the swing so they read from any direction
function claws(fx, a, b, m, half) {
  const across = norm(cross(sub(b, a), [0, 1, 0]));
  for (const off of [-half, 0, half]) for (let i = 0; i <= 160; i++) {
    const t = i / 160, u = 1 - t, spread = off * (0.35 + 0.65 * Math.sin(Math.PI * t));
    const P = add(add([u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1], u * u * a[2] + 2 * u * t * m[2] + t * t * b[2]], mul(across, spread)), [0, spread * 0.7, 0]);
    const [x, y, d] = fx.proj(P), w = 0.8 + 3 * Math.sin(Math.PI * t * t), yi = Math.floor(y), xi = Math.floor(x);
    for (let j = -Math.ceil(w); j <= w; j++) for (let k = -Math.ceil(w); k <= w; k++) {
      if (j * j + k * k > w * w || !fx.visible(xi + k, yi + j, d + 8)) continue;
      fx.c.set(xi + k, yi + j, j * j + k * k < w * w * 0.3 ? 'w' : 'F');
    }
  }
}

// four-point flash at the jaws
function spark(fx, P, r) {
  const [cx, cy] = fx.proj(P), xc = Math.floor(cx), yc = Math.floor(cy);
  for (let i = -r; i <= r; i++) { const k = r - Math.abs(i) < 2 ? 'x' : 'w'; fx.c.set(xc + i, yc, k); fx.c.set(xc, yc + i, k); }
  for (let i = -(r >> 1); i <= r >> 1; i++) { fx.c.set(xc + i, yc + i, 'x'); fx.c.set(xc + i, yc - i, 'x'); }
}

// fast streaks behind the head during the strike
function streak(fx, S, back) {
  for (const [a, b] of [[-8, 12], [0, -2], [8, -10]]) {
    const start = add(S.mouth, [-16, a, b]);
    for (let i = 0; i < back; i++) { const [x, y, d] = fx.proj(add(start, mul(S.forward, -i))); if (fx.visible(Math.floor(x), Math.floor(y), d) && hash(a, i, 3) < 0.9 - i / back * 0.5) fx.c.set(Math.floor(x), Math.floor(y), 'F'); }
  }
}

function renderFx(pose, S, cam, view) {
  if (!pose.fx) return null;
  const fx = fxBase(cam, view);
  for (const e of pose.fx) {
    if (e.fire) drawFire(fx, S, view, e.fire);
    if (e.smoke) smoke(fx, S, e.smoke, e.ph || 0);
    if (e.dust) dust(fx, e.dust, e.size || 7, e.spread || 14, e.stage || 0);
    if (e.claws) claws(fx, ...e.claws);
    if (e.spark) spark(fx, S.mouth, e.spark);
    if (e.streak) streak(fx, S, e.streak);
  }
  return fx.c;
}

// ---- poses ----

const mixW = (a, b, t) => ({ elbow: mix(a.elbow, b.elbow, t), wrist: mix(a.wrist, b.wrist, t), root: mix(a.root, b.root, t), f: a.f.map((q, i) => [mix(q[0], b.f[i][0], t), mix(q[1], b.f[i][1], t)]) });
const mixN = (a, b, t) => a.map((q, i) => q.map((v, m) => lerp(v, b[i][m] ?? 0, t)));
const wings = w => [w, w];
// head and upper neck shifted, the base stays
const bump = (n, du, dh) => n.map(([u, h, v], i) => { const k = i / (n.length - 1); return v === undefined ? [u + du * k, h + dh * k] : [u + du * k, h + dh * k, v]; });
const body = (hu, hz, cu, cz) => ({ hip: [-44 + hu, 56 + hz], chest: [26 + cu, 62 + cz] });
const foot = (u, v, z = 0, x = {}) => ({ u, v, z, ...x });
const N_ = NECK, W_ = WING;

const REST_UP = mixW(W_.rest, W_.high, 0.09);
const IDLE = Array.from({ length: 6 }, (_, i) => {
  const ph = i / 6 * 2 * Math.PI, b = (1 - Math.cos(ph)) / 2;
  return [{ ...body(0, b * 0.8, 0, b * 2), breath: b, neck: bump(N_.regal, Math.sin(ph) * 0.8, b * 3), head: { pitch: 8 - b * 2.5 }, tail: { sway: 7, ph }, wings: wings(mixW(W_.rest, REST_UP, b)),
    fx: i >= 3 ? [{ smoke: i === 4 ? 1 : 0.8, ph: i - 3 }] : undefined }, 240];
});

const SLEEP_TAIL = [[-62, 4, 23, 18, 18, 14], [-74, 12, 18, 14.5, 14.5, 14], [-84, 26, 13.5, 11, 11, 14], [-84, 44, 10.5, 8, 8, 10], [-68, 60, 8.2, 5.6, 5.6, 10], [-48, 68, 6.8, 3.6, 3.6, 10], [-30, 70, 6, 1.8, 1.8, 10]];
const SLEEP_FEET = { fl: foot(56, -28), fr: foot(60, 26), rl: foot(-16, -38), rr: foot(-10, 38) };
const SLEEP = Array.from({ length: 4 }, (_, i) => {
  const ph = i / 4 * 2 * Math.PI, b = (1 - Math.cos(ph)) / 2;
  return [{ ...body(0, -26 + b * 0.8, 0, -30 + b * 1.4), breath: b * 1.2, neck: N_.sleep, head: { pitch: 6, yaw: 142, shut: true }, tail: { path: SLEEP_TAIL }, feet: SLEEP_FEET,
    wings: wings(mixW(W_.fold, REST_UP, b * 0.05)), fx: i === 1 || i === 2 ? [{ smoke: i === 2 ? 0.8 : 0.5, ph: i }] : undefined }, 520];
});

// One leg's stride: slides back while it carries the weight, then lifts and swings forward.
function stride(home, ph, reach, lift) {
  ph = ((ph % 1) + 1) % 1;
  const duty = 0.68;
  if (ph < duty) return { ...home, u: home.u + reach * (1 - 2 * ph / duty), z: 0, tip: 0 };
  const s = (ph - duty) / (1 - duty), e = s * s * (3 - 2 * s);
  return { ...home, u: home.u - reach + 2 * reach * e, z: lift * Math.sin(Math.PI * s), tip: 26 * Math.sin(Math.PI * s) };
}
const WALK_LEGS = { rl: 0, fl: 0.25, rr: 0.5, fr: 0.75 };
const MOVE = Array.from({ length: 8 }, (_, i) => {
  const t = i / 8, ph = t * 2 * Math.PI, feet = {};
  for (const [k, off] of Object.entries(WALK_LEGS)) feet[k] = stride(STAND[k], t - off, 22, 13);
  return [{ ...body(Math.sin(ph) * 1.5, Math.sin(ph * 2 + 1.8) * 1.6, Math.sin(ph) * 1.5, Math.sin(ph * 2 + 0.6) * 1.6), neck: bump(N_.prowl, 0, -Math.sin(ph * 2 + 0.6) * 1.8), head: { pitch: 6 + Math.sin(ph * 2) * 1.5 }, feet,
    tail: { sway: 16, ph, lift: 8, curl: 18 }, wings: wings(mixW(W_.fold, W_.rest, 0.16 + Math.sin(ph * 2) * 0.05)) }, 130];
});

// Jump: crouch with the wings cocked, push off with the hind legs on the downstroke, legs tucked at the top, fore legs reach
// for the ground, heavy landing. The height is in the frames; the ground travel between frames 2 and 5 is the engine's.
const LAND_FEET = { fl: foot(54, -38), fr: foot(60, 38), rl: foot(-36, -38), rr: foot(-30, 38) };
const JUMP = [
  [{ ...body(0, -14, 0, -18), neck: N_.low, head: { pitch: 4 }, feet: { fl: foot(40, -34), fr: foot(46, 34), rl: foot(-38, -34), rr: foot(-32, 34) }, tail: { lift: 12, curl: 24 }, wings: wings(mixW(W_.high, W_.rest, 0.2)) }, 190],
  [{ dz: 12, ...body(0, 0, 0, 12), neck: N_.prowl, head: { pitch: -4, open: 0.25 }, feet: { fl: foot(58, -30, 14, { tip: 30 }), fr: foot(64, 30, 20, { tip: 30 }), rl: foot(-66, -30, 0, { a: -18 }), rr: foot(-62, 30, 0, { a: -18 }) }, tail: { lift: -6, curl: 24 }, wings: wings(mixW(W_.high, W_.down, 0.5)), fx: [{ dust: [[-66, -30], [-62, 30]], size: 8, spread: 16 }] }, 70],
  [{ dz: 30, ...body(0, 0, 0, 8), neck: N_.prowl, head: { pitch: 0, open: 0.25 }, feet: { fl: foot(62, -28, 38, { a: 30, tip: 40 }), fr: foot(68, 28, 42, { a: 30, tip: 40 }), rl: foot(-78, -28, 24, { a: -60, tip: 50 }), rr: foot(-74, 28, 28, { a: -60, tip: 50 }) }, tail: { lift: 8, curl: 18 }, wings: wings(W_.down), fx: [{ dust: [[-66, -30], [-62, 30]], size: 8, spread: 22, stage: 1 }] }, 70],
  [{ dz: 38, ...body(0, 0, 0, 2), neck: N_.prowl, head: { pitch: 8 }, feet: { fl: foot(62, -26, 46, { a: 20, tip: 40 }), fr: foot(68, 26, 50, { a: 20, tip: 40 }), rl: foot(-52, -26, 42, { a: -30, tip: 40 }), rr: foot(-46, 26, 46, { a: -30, tip: 40 }) }, tail: { lift: 22, curl: 14 }, wings: wings(mixW(W_.spread, W_.down, 0.34)) }, 100],
  [{ dz: 20, ...body(0, 6, 0, -6), neck: bump(N_.prowl, 4, 8), head: { pitch: 16, open: 0.2 }, feet: { fl: foot(76, -32, 10, { a: -10, tip: 8, spread: 1.3 }), fr: foot(82, 32, 14, { a: -10, tip: 8, spread: 1.3 }), rl: foot(-30, -30, 20, { a: -20, tip: 20 }), rr: foot(-24, 30, 24, { a: -20, tip: 20 }) }, tail: { lift: 30, curl: 12 }, wings: wings(mixW(W_.rest, W_.spread, 0.5)) }, 70],
  [{ ...body(0, -8, 8, -20), neck: N_.low, head: { pitch: 14, open: 0.35 }, feet: LAND_FEET, tail: { lift: 10, curl: 30 }, wings: wings(mixW(W_.rest, W_.down, 0.45)), fx: [{ dust: [[54, -38], [60, 38], [-36, -38], [-30, 38]], size: 10, spread: 20 }] }, 120],
  [{ ...body(0, -4, 3, -8), neck: mixN(N_.low, N_.regal, 0.55), head: { pitch: 10 }, feet: { fl: foot(44, -33), fr: foot(50, 33), rl: foot(-40, -34), rr: foot(-34, 34) }, wings: wings(mixW(W_.rest, W_.high, 0.2)), fx: [{ dust: [[54, -38], [60, 38], [-36, -38], [-30, 38]], size: 9, spread: 26, stage: 1 }] }, 220],
];

// Claw: rears up with the near fore leg high, then slams it into the ground far in front.
const CLAW_A = [70, 38, 104], CLAW_M = [150, 40, 92], CLAW_B = [128, 26, 2], CLAW_WINGS = mixW(W_.high, W_.rest, 0.45);
const ATTACK = [
  [{ ...body(-2, -4, -2, 12), neck: mixN(N_.regal, N_.recoil, 0.6), head: { pitch: -2, open: 0.3 }, feet: { ...STAND, fl: foot(30, -32), fr: foot(66, 34, 44, { a: 36, tip: -36, spread: 1.4 }) }, tail: { lift: 8, curl: 30, sway: 8, ph: 1 }, wings: wings(mixW(W_.rest, W_.cloak, 0.7)) }, 190],
  [{ ...body(-4, -6, -4, 18), neck: N_.recoil, head: { pitch: -10, open: 0.55 }, feet: { ...STAND, fl: foot(26, -32), fr: foot(58, 36, 72, { a: 66, tip: -60, spread: 1.5 }) }, tail: { lift: 10, curl: 34, sway: 10, ph: 1.6 }, wings: wings(W_.cloak) }, 130],
  [{ ...body(6, -2, 18, 2), neck: mixN(N_.regal, N_.prowl, 0.7), head: { pitch: 6, open: 0.7 }, feet: { ...STAND, fl: foot(32, -32), fr: foot(100, 30, 34, { a: 22, tip: 10, spread: 1.4 }) }, tail: { sway: 16, ph: 3, curl: 24 }, wings: wings(CLAW_WINGS), fx: [{ claws: [CLAW_A, CLAW_B, CLAW_M, 11] }] }, 60],
  [{ ...body(14, -4, 30, -14), neck: N_.low, head: { pitch: 10, open: 0.8 }, feet: { ...STAND, fl: foot(38, -34), fr: foot(112, 26, 0, { a: -24, spread: 1.3 }), rr: foot(-30, 32) }, tail: { sway: 18, ph: 4, curl: 16, lift: 6 }, wings: wings(CLAW_WINGS), fx: [{ claws: [mix(CLAW_A, CLAW_B, 0.5), CLAW_B, mix(CLAW_M, CLAW_B, 0.5), 11] }, { dust: [[122, 26]], size: 11, spread: 22 }] }, 130],
  [{ ...body(13, -4, 28, -13), neck: N_.low, head: { pitch: 8, open: 0.5 }, feet: { ...STAND, fl: foot(38, -34), fr: foot(112, 26, 0, { a: -24, spread: 1.3 }), rr: foot(-30, 32) }, tail: { sway: 14, ph: 4.6, curl: 20, lift: 4 }, wings: wings(mixW(CLAW_WINGS, W_.rest, 0.5)), fx: [{ dust: [[122, 26]], size: 9, spread: 30, stage: 1 }] }, 110],
  [{ ...body(5, -2, 10, -6), neck: mixN(N_.low, N_.regal, 0.6), head: { pitch: 8, open: 0.1 }, feet: { ...STAND, fr: foot(72, 30, 8, { tip: 20 }) }, tail: { sway: 8, ph: 5.2 }, wings: wings(mixW(W_.rest, W_.high, 0.12)) }, 200],
];

// Bite: pulls the neck back like a snake, then shoots the open jaws to the ground in front and snaps them shut.
const BITE_FEET = { fl: foot(46, -36), fr: foot(52, 36), rl: foot(-40, -34), rr: foot(-34, 34) };
const BITE = [
  [{ ...body(-3, -2, -5, 4), neck: N_.recoil, head: { pitch: -8, open: 0.3 }, wings: wings(mixW(W_.rest, W_.cloak, 0.5)), tail: { sway: 8, ph: 1 } }, 180],
  [{ ...body(-5, -3, -8, 7), neck: bump(N_.recoil, -6, 8), head: { pitch: -16, open: 0.85 }, feet: BITE_FEET, wings: wings(W_.cloak), tail: { sway: 10, ph: 1.6 } }, 140],
  [{ ...body(4, -3, 10, -8), neck: mixN(N_.strike, N_.regal, 0.28), head: { pitch: 8, open: 1 }, feet: BITE_FEET, wings: wings(mixW(W_.cloak, W_.rest, 0.5)), tail: { sway: 16, ph: 3 }, fx: [{ streak: 26 }] }, 60],
  [{ ...body(8, -5, 16, -15), neck: N_.strike, head: { pitch: 16, open: 0 }, feet: BITE_FEET, wings: wings(mixW(W_.rest, W_.down, 0.25)), tail: { sway: 18, ph: 4, lift: 6 }, fx: [{ spark: 13 }] }, 120],
  [{ ...body(6, -4, 10, -11), neck: N_.tug, head: { pitch: 8, open: 0.12, roll: 8 }, feet: BITE_FEET, wings: wings(W_.rest), tail: { sway: 14, ph: 4.8 } }, 140],
  [{ ...body(2, -1, 3, -4), neck: mixN(N_.prowl, N_.regal, 0.6), head: { pitch: 8 }, wings: wings(mixW(W_.rest, W_.high, 0.08)), tail: { sway: 8, ph: 5.4 } }, 200],
];

// Fire: breathes in with the throat lighting up, rears, then pours fire on the ground in front. Frames 5-7 loop while it lasts.
const FIRE_FEET = { fl: foot(40, -36), fr: foot(46, 36), rl: foot(-44, -34), rr: foot(-38, 34) };
const firePose = (x, cz, ph) => ({ ...body(x * 0.5, -3, x, cz), neck: bump(N_.breath, Math.sin(ph) * 1.5, Math.cos(ph) * 1.2), head: { pitch: 30 + Math.sin(ph) * 1.2, open: 0.9, glow: 1 }, feet: FIRE_FEET, wings: wings(mixW(W_.spread, W_.cloak, 0.2 + Math.sin(ph) * 0.1)), tail: { sway: 14, ph: ph + 2, lift: 4 } });
const FIRE = [
  [{ ...body(-2, -1, -2, 8), breath: 0.8, neck: mixN(N_.regal, N_.inhale, 0.6), head: { pitch: -14, open: 0.1, glow: 0.45 }, wings: wings(mixW(W_.rest, W_.cloak, 0.6)), tail: { sway: 8, ph: 1 }, fx: [{ smoke: 0.7, ph: 1 }] }, 220],
  [{ ...body(-4, -2, -5, 15), breath: 1.6, neck: N_.inhale, head: { pitch: -28, open: 0.45, glow: 0.9 }, feet: FIRE_FEET, wings: wings(W_.cloak), tail: { sway: 10, ph: 1.6 }, fx: [{ smoke: 1, ph: 2 }] }, 240],
  [{ ...body(3, -3, 6, 2), neck: mixN(N_.breath, N_.inhale, 0.3), head: { pitch: 12, open: 1, glow: 1 }, feet: FIRE_FEET, wings: wings(mixW(W_.cloak, W_.spread, 0.6)), tail: { sway: 14, ph: 2.6 }, fx: [{ fire: { len: 0.22, ph: 0 } }] }, 70],
  [{ ...firePose(5, -3, 0), fx: [{ fire: { len: 0.62, ph: 1 } }] }, 80],
  [{ ...firePose(6, -5, 0.8), fx: [{ fire: { len: 1, ph: 0 } }] }, 90],
  [{ ...firePose(6, -5, 2.9), fx: [{ fire: { len: 1, ph: 1 } }] }, 90],
  [{ ...firePose(6, -5, 5), fx: [{ fire: { len: 1, ph: 2 } }] }, 90],
  [{ ...firePose(4, -3, 6), head: { pitch: 24, open: 0.45, glow: 0.4 }, fx: [{ fire: { len: 1, ph: 1, gap: 0.55 } }, { smoke: 1, ph: 3 }] }, 100],
  [{ ...body(2, -1, 4, -2), neck: mixN(N_.breath, N_.regal, 0.6), head: { pitch: 12, open: 0.1 }, wings: wings(mixW(W_.spread, W_.rest, 0.7)), tail: { sway: 8, ph: 5 }, fx: [{ smoke: 1, ph: 1 }] }, 190],
];

// Death: hit flash, roars at the sky, staggers, the fore legs give way, the rump follows, chin on the ground and wings spread out.
const DEAD_FEET = { fl: foot(54, -46), fr: foot(60, 46), rl: foot(-18, -46), rr: foot(-12, 46) };
const dead = { ...body(0, -28, 0, -32), neck: N_.ground, feet: DEAD_FEET, wings: wings(W_.droop) };
const DEATH = [
  [{ flash: true, ...body(-2, 1, -3, 4), neck: bump(N_.regal, -4, 5), head: { pitch: -4, open: 0.5 }, wings: wings(mixW(W_.rest, W_.high, 0.3)) }, 90],
  [{ ...body(-4, -1, -6, 12), neck: N_.roar, head: { pitch: -36, open: 1 }, feet: { ...STAND, fl: foot(30, -34), fr: foot(36, 34) }, wings: wings(W_.spread), tail: { sway: 14, ph: 1, lift: 10 } }, 200],
  [{ ...body(0, -6, 2, -4), neck: mixN(N_.roar, N_.fall, 0.55), head: { pitch: 0, open: 0.65 }, feet: { ...STAND, fl: foot(44, -38), fr: foot(50, 40) }, wings: wings(mixW(W_.spread, W_.droop, 0.4)), tail: { sway: 10, ph: 2 } }, 170],
  [{ ...body(0, -12, 2, -22), neck: N_.fall, head: { pitch: 16, open: 0.45 }, feet: { ...DEAD_FEET, rl: foot(-30, -40), rr: foot(-24, 40) }, wings: wings(mixW(W_.spread, W_.droop, 0.72)), tail: { sway: 6, ph: 3 }, fx: [{ dust: [[54, -46], [60, 46]], size: 8, spread: 18 }] }, 150],
  [{ ...body(0, -24, 0, -30), neck: mixN(N_.fall, N_.ground, 0.6), head: { pitch: 12, open: 0.3, shut: true }, feet: DEAD_FEET, wings: wings(mixW(W_.spread, W_.droop, 0.94)), tail: { sway: 2, ph: 3 }, fx: [{ dust: [[-18, -46], [-12, 46], [70, 0]], size: 9, spread: 26 }] }, 150],
  [{ ...dead, head: { pitch: 6, open: 0.25, shut: true }, tail: { curl: 30 }, fx: [{ dust: [[70, 0], [-30, -60], [-30, 60], [20, -90], [20, 90]], size: 9, spread: 32, stage: 1 }] }, 170],
  [{ ...dead, hip: [-44, 27], head: { pitch: 6, open: 0.2, shut: true }, tail: { curl: 30 } }, 900],
];

const ANIMS = { idle: IDLE, sleep: SLEEP, move: MOVE, jump: JUMP, attack: ATTACK, bite: BITE, fire: FIRE, death: DEATH };
const only = process.argv.slice(2);
for (const dir of Object.keys(DIRS)) for (const [anim, frames] of Object.entries(ANIMS)) {
  const name = `${anim}_${dir.toLowerCase()}`;
  if (only.length && !only.includes(name) && !only.includes(anim) && !only.includes(dir)) continue;
  writeAnim(DIR, name, frames.map(([p, ms]) => renderFrame(dir, p, ms)));
}
console.log(`ok, used x ${BOX[0] - OX}..${BOX[1] - OX}, y ${BOX[2] - GY}..${BOX[3] - GY}`);
