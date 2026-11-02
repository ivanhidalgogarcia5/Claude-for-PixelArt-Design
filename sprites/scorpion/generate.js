// Desert scorpion, about two tiles long from claw tips to the bend of the tail. Canvas 72x64, every frame and
// direction, pivot at (36, 40) = the middle of the body on the ground.
// Built in 3D like sprites/snake: the scorpion is a set of balls (flattened ones for the body plates and claws) on the
// ground plane (u forward, v to its right, z up). Each direction projects the same balls (ground depth foreshortened to
// 0.5, like the 2:1 tiles) and paints the front-most one per pixel, lit from the top-left, so a pose reaches all five.
// Anims: idle 4, move 4 (alternating leg gait), attack 4 (cock the tail, sting, impact, recover).
// Run: node sprites/scorpion/generate.js   (then .\tools\build.ps1 -Sprite scorpion)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 72, H = 64, OX = 36, OY = 40, FORE = 0.5, SCALE = 1.15;

writePalette(DIR, {
  // chitin: gloss / light / mid / dark (dark plum-brown so it reads on pale sand)
  A: 'd49a7a', B: '84504a', C: '5a3240', D: '3c1e2e',
  // stinger bulb: light / dark, legs: light / dark
  S: 'f08a3c', s: 'b0482a', L: '9a6252', l: '6a3a40',
  // outline, eye glints, impact spark
  O: '1e0e18', W: 'fff2dc',
});
const CHITIN = ['A', 'B', 'C', 'D'], BULB = ['S', 'S', 's', 's'], LEG = ['L', 'L', 'l', 'l'], TIP = ['D', 'D', 'O', 'O'];

const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };

// ---- model ----

// ball: centre (u, v, z), radius r across, rz up (flat when rz < r), ramp, part group, seam = plate edge
const ball = (u, v, z, r, rz, ramp, group, seam = false) => ({ u, v, z, r, rz, ramp, group, seam });

// balls along a segment from a to b ({u, v, z}), radius r0 -> r1, flatness f (rz = r * f)
function limb(out, a, b, r0, r1, ramp, group, f = 1, waist = false) {
  const n = Math.max(2, Math.ceil(Math.hypot(b.u - a.u, b.v - a.v, b.z - a.z) / 0.5));
  for (let i = 0; i <= n; i++) {
    const t = i / n, r = (r0 + (r1 - r0) * t) * (waist ? 1 - 0.18 * Math.abs(2 * t - 1) ** 3 : 1);
    out.push(ball(a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t, a.z + (b.z - a.z) * t, r, r * f, ramp, group));
  }
}

// Pose: tail = [start angle, ...bends] in degrees in the u-z plane (180 = straight back, bends curl it up and
// forward), sway = sideways lean of the tail tip, open = claw opening 0..1, reach = claws pushed forward,
// low = body lowered, du = whole body shifted forward, gait = walk phase in radians (null = standing), spark = draw the impact spark.
function model(p) {
  const out = [], z0 = 3 - (p.low || 0), du = p.du || 0;
  // prosoma (head plate) and six mesosoma plates
  limb(out, { u: 10, v: 0, z: z0 }, { u: 4, v: 0, z: z0 }, 4.2, 5.2, CHITIN, 'body', 0.45);
  for (let i = 0; i < 6; i++) {
    const u0 = 3 - i * 3, r0 = 5.4 - i * 0.25;
    const first = out.length;
    limb(out, { u: u0 + 0.5, v: 0, z: z0 }, { u: u0 - 2.5, v: 0, z: z0 }, r0, r0 - 0.25, CHITIN, 'body', 0.45);
    for (let j = first; j < out.length; j++) if (out[j].u > u0 - 0.3) out[j].seam = true; // plate edge
  }
  // legs: four pairs, hip -> knee -> foot, front pairs reach forward, back pairs back
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const hu = 3 - i * 3, ku = [3, 1, -1, -3][i], fu = [6, 2, -3, -7][i];
    let sw = 0, lift = 0;
    if (p.gait != null) {
      const ph = p.gait + (i % 2 ? Math.PI : 0) + (side > 0 ? Math.PI : 0);
      sw = 2.2 * Math.sin(ph); lift = Math.max(0, Math.cos(ph)) * 1.6;
    }
    const hip = { u: hu, v: 4 * side, z: z0 }, knee = { u: hu + ku + sw * 0.5, v: 9 * side, z: z0 + 4 + lift * 0.5 };
    const foot = { u: hu + fu + sw, v: 12 * side, z: lift };
    limb(out, hip, knee, 1.1, 0.9, LEG, `leg${side}${i}a`);
    limb(out, knee, foot, 0.9, 0.6, LEG, `leg${side}${i}b`);
  }
  // pedipalps: arm, wrist, big flat claw, two fingers that open sideways
  for (const side of [-1, 1]) {
    const reach = p.reach || 0, open = p.open || 0;
    const sh = { u: 9, v: 3.5 * side, z: z0 }, el = { u: 12 + reach * 0.4, v: 9 * side, z: z0 + 1.5 };
    const wr = { u: 16 + reach * 0.7, v: 10 * side, z: z0 + 1.5 }, hand = { u: 19.5 + reach, v: 9 * side, z: z0 + 1.5 };
    limb(out, sh, el, 1.5, 1.6, CHITIN, `arm${side}`);
    limb(out, el, wr, 1.6, 1.9, CHITIN, `fore${side}`);
    limb(out, wr, hand, 2.4, 3.6, CHITIN, `claw${side}`, 0.7);
    out.push(ball(hand.u + 0.6, hand.v, hand.z, 3.6, 2.6, CHITIN, `claw${side}`));
    const base = { u: hand.u + 2.5, z: hand.z };
    limb(out, { ...base, v: hand.v + 1.3 * side }, { u: base.u + 4.5, v: hand.v + (1 + open * 2.5) * side, z: base.z }, 1.5, 0.6, CHITIN, `fa${side}`);
    limb(out, { ...base, v: hand.v - 1.3 * side }, { u: base.u + 4, v: hand.v - (1 + open * 2.5) * side, z: base.z }, 1.4, 0.6, CHITIN, `fb${side}`);
  }
  // metasoma: five tail segments chained by angle, then the bulb and the curved stinger
  let a = { u: -15, v: 0, z: z0 + 0.5 }, ang = p.tail[0];
  const radii = [3, 2.8, 2.6, 2.45, 2.3];
  for (let i = 0; i < 5; i++) {
    if (i) ang -= p.tail[i];
    const rad = ang * Math.PI / 180, len = i === 0 ? 4.5 : 4.2;
    const b = { u: a.u + len * Math.cos(rad), v: (p.sway || 0) * (i + 1) / 5, z: a.z + len * Math.sin(rad) };
    limb(out, a, b, radii[i], radii[i] - 0.15, CHITIN, `tail${i}`, 1, true);
    a = b;
  }
  ang -= p.tail[5];
  let rad = ang * Math.PI / 180;
  const bulb = { u: a.u + 2.4 * Math.cos(rad), v: a.v, z: a.z + 2.4 * Math.sin(rad) };
  limb(out, a, bulb, 2.2, 2.9, BULB, 'bulb');
  let t = { u: bulb.u + 2.2 * Math.cos(rad), v: a.v, z: bulb.z + 2.2 * Math.sin(rad) };
  rad -= 0.9; // the stinger hooks down
  const tip = { u: t.u + 3 * Math.cos(rad), v: a.v, z: t.z + 3 * Math.sin(rad) };
  limb(out, t, tip, 1.1, 0.4, TIP, 'sting');
  return { balls: out.map(b => ({ ...b, u: (b.u + du) * SCALE, v: b.v * SCALE, z: b.z * SCALE, r: b.r * SCALE, rz: b.rz * SCALE })), tip };
}

// ---- render ----

function project(u, v, z, [fx, fy]) {
  const gx = u * fx - v * fy, gy = u * fy + v * fx;
  return { sx: OX + gx, sy: OY + gy * FORE - z, depth: gy * 0.87 + z * 0.5 };
}

function render(p, f) {
  if (f[1] < -0.9) p = { ...p, sway: (p.sway || 0) + 5 }; // from behind, lean the tail so the stinger shows
  const { balls, tip } = model(p);
  const cand = Array.from({ length: H }, () => Array.from({ length: W }, () => []));
  for (const b of balls) {
    const q = project(b.u, b.v, b.z, f), ry = Math.hypot(b.r * FORE, b.rz * 0.87);
    for (let y = Math.floor(q.sy - ry - 1); y <= q.sy + ry + 1; y++) for (let x = Math.floor(q.sx - b.r - 1); x <= q.sx + b.r + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const nx = (x + 0.5 - q.sx) / b.r, ny = (y + 0.5 - q.sy) / ry, d = nx * nx + ny * ny;
      if (d <= 1 || (b.r < 0.8 && Math.abs(x + 0.5 - q.sx) <= 0.5 && Math.abs(y + 0.5 - q.sy) <= 0.5)) cand[y][x].push({ b, depth: q.depth, nx, ny, d });
    }
  }
  const c = new Canvas(W, H), own = Array.from({ length: H }, () => Array(W).fill(null));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const hs = cand[y][x]; if (!hs.length) continue;
    const front = hs.reduce((m, h) => h.depth > m.depth ? h : m);
    const h = hs.filter(k => k.b.group === front.b.group && k.depth > front.depth - 1.5).reduce((m, k) => k.d < m.d ? k : m);
    const n = h.nx * 0.55 + h.ny * 0.85, rp = h.b.ramp;
    let k = n < -0.75 ? rp[0] : n < 0 ? rp[1] : n < 0.55 ? rp[2] : rp[3];
    if (h.b.seam && h.d < 0.8 && rp === CHITIN) k = n < -0.3 ? 'C' : 'D';
    c.set(x, y, k);
    own[y][x] = { group: h.b.group, depth: h.depth };
  }
  // inner outline where a part passes in front of another
  const lines = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = own[y][x]; if (!o) continue;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const q = own[ny]?.[nx];
      if (q && q.group !== o.group && q.depth > o.depth + 0.6) { lines.push([x, y]); break; }
    }
  }
  for (const [x, y] of lines) c.set(x, y, 'O');
  c.outline('O');
  // two eye glints on top of the head plate
  for (const side of [-1, 1]) {
    const e = project((8 + (p.du || 0)) * SCALE, side * 1.2 * SCALE, (3 - (p.low || 0) + 2) * SCALE, f), x = Math.floor(e.sx), y = Math.floor(e.sy);
    if (own[y]?.[x]?.group === 'body' && c.get(x, y) !== 'O') c.set(x, y, 'W');
  }
  if (p.spark) {
    const q = project((tip.u + (p.du || 0) + 2) * SCALE, tip.v * SCALE, (tip.z - 1.5) * SCALE, f), x = Math.floor(q.sx), y = Math.floor(q.sy);
    for (const [i, j] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]]) c.set(x + i, y + j, 'W');
  }
  return c;
}

// ---- animations: [pose, ms] ----

const REST = [160, 40, 40, 40, 40, 40];
const ANIMS = {
  idle: [
    [{ tail: REST, open: 0.2 }, 260],
    [{ tail: [160, 40, 38, 40, 42, 40], sway: 0.6, open: 0.5 }, 200],
    [{ tail: [158, 40, 38, 42, 42, 40], sway: 0.9, open: 0.7, low: 0.3 }, 260],
    [{ tail: [160, 40, 40, 40, 40, 40], sway: 0.4, open: 0.4 }, 200],
  ],
  move: [0, 1, 2, 3].map(i => [{ tail: [160, 40, 40, 40, 40 + (i % 2), 40], sway: [0, 0.6, 0, -0.6][i], open: 0.3, gait: i * Math.PI / 2, low: i % 2 ? 0.4 : 0 }, 110]),
  attack: [
    [{ tail: [175, 40, 40, 40, 40, 35], open: 1, reach: -1.5, low: 0.6, du: -1.5 }, 240],             // cock: tail coiled back, claws wide
    [{ tail: [55, 15, 15, 15, 15, 40], open: 0.9, reach: 1.5, du: 2 }, 70],                      // sting over the head
    [{ tail: [55, 15, 15, 15, 15, 40], open: 0.9, reach: 1.5, du: 2, spark: true }, 140],        // impact
    [{ tail: [150, 40, 40, 42, 42, 40], open: 0.4 }, 220],                                 // recover
  ],
};

for (const [dir, f] of Object.entries(DIRS))
  for (const [anim, frames] of Object.entries(ANIMS))
    writeAnim(DIR, `${anim}_${dir.toLowerCase()}`, frames.map(([pose, ms]) => ({ ms, canvas: render(pose, f) })));
console.log('ok');
