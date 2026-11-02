// Frog (ambient animal, no attack), about half a tile wide sitting. Canvas 32x32, every frame and direction,
// pivot at (16, 26) = the middle of the frog on the ground.
// Built in 3D like sprites/wolf: balls on the ground plane (u forward, v to its right, z up), projected per direction
// (ground depth foreshortened to 0.5) and painted nearest-surface-first, lit from the top-left with normals smoothed
// per part (at this size per-ball shading turns into speckle).
// Legs are keyposes blended per frame: hind legs folded <-> stretched back, front legs reach <-> planted <-> tucked.
// The ground shadow is its own layer ("== shadow", only where the frog is not) so the engine can drop it.
// Anims: idle 4 (long rest, then the belly and throat puff up), move 4 (hop), flee 4 (long fast leap),
// death 5 (hit flash, hop up, tumble over, belly up with legs in the air, held; play once).
// Run: node sprites/frog/generate.js   (then .\tools\build.ps1 -Sprite frog)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 32, H = 32, OX = 16, OY = 26, FORE = 0.5, SCALE = 1.15;

writePalette(DIR, {
  // skin: yellow-green highlight -> teal shadow
  A: 'c4e86a', B: '7cc048', C: '3f8c3e', D: '275a3c',
  // belly / throat sac: light, shadow
  E: 'f6e88a', e: 'd4b450',
  // outline (also pupils), eye glint, ground shadow
  O: '1c2418', W: 'ffffff', x: '00000048',
});
const SKIN = ['A', 'B', 'C', 'D'], LEG = ['B', 'C', 'C', 'D'], BELLY = ['E', 'E', 'e', 'e'];

const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };

// ---- model ----

const ball = (u, v, z, r, ramp, group) => ({ u, v, z, r, ramp, group });
const P = (u, v, z) => ({ u, v, z });
const lerp = (a, b, t) => P(a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t, a.z + (b.z - a.z) * t);

// balls along a segment from a to b, radius r0 -> r1
function limb(out, a, b, r0, r1, ramp, group) {
  const n = Math.max(2, Math.ceil(Math.hypot(b.u - a.u, b.v - a.v, b.z - a.z) / 0.4));
  for (let i = 0; i <= n; i++) { const t = i / n; out.push({ ...ball(0, 0, 0, r0 + (r1 - r0) * t, ramp, group), ...lerp(a, b, t) }); }
}

// hind leg keyposes for the right side (v mirrored for the left): hip, knee, ankle, toe
const FOLD = [P(-2.4, 2.8, 2.2), P(0.4, 4.9, 1.9), P(-2.4, 5.0, 0.9), P(0.6, 5.6, 0.4)];
const STRETCH = [P(-2.2, 2.2, 2.4), P(-5.2, 2.7, 1.8), P(-8.0, 2.7, 1.2), P(-10.4, 2.5, 1.0)];
// front hand: reach forward (landing) / planted / tucked under the belly (in the air)
const HAND = { '-1': P(5.2, 2.6, 0.4), 0: P(3.6, 2.8, 0.5), 1: P(0.8, 2.4, 1.6) };

// Pose: rise = body height change while sitting, pitch = deg nose up (+) or down (-) for the whole frog,
// air = height off the ground (omit = feet on the ground), hind = 0 folded .. 1 stretched, front = -1 reach .. 0 planted .. 1 tucked,
// puff = belly/throat swell 0..1, splay = legs pushed down and out (stick up once it is on its back), roll = deg turned over sideways (180 = on its back), flash = white hit frame.
function model(p) {
  const out = [], pts = [], rise = p.rise || 0, puff = p.puff || 0;
  // body: wide pear, rump low, chest up; head with a broad mouth
  for (const v of [-1.5, 0, 1.5]) limb(out, P(-2.6, v, 2.6 + rise), P(1.4, v * 1.1, 3.2 + rise), 3.2, 3.1, SKIN, 'body');
  out.push(ball(3.2, 0, 3.7 + rise, 2.9, SKIN, 'body'));
  for (const s of [-1, 1]) out.push(ball(3.4, 1.8 * s, 3.2 + rise, 2.4, SKIN, 'body'));
  // belly and throat sac (in front of the body surface only when puffed or seen from below)
  out.push(ball(0.2, 0, 2.0 + rise, 2.6 + puff * 1.0, BELLY, 'body'));
  out.push(ball(3.6, 0, 2.6 + rise, 2.1 + puff * 1.5, BELLY, 'body'));
  // bulging eyes with pupils and a glint
  for (const s of [-1, 1]) {
    out.push(ball(3.1, 2.3 * s, 6.1 + rise, 1.85, SKIN, `eye${s}`));
    for (const [du, dv, dz] of [[1.4, 0.5, 0.2], [1.1, 0.9, -0.3], [1.5, 0.2, -0.4]]) pts.push({ ...P(3.1 + du, (2.3 + dv) * s, 6.1 + dz + rise), k: 'O', group: `eye${s}` });
    pts.push({ ...P(2.9, 1.9 * s, 7.5 + rise), k: 'W', group: `eye${s}` });
  }
  // wide smile line round the snout
  for (let a = -70; a <= 70; a += 10) { const t = a * Math.PI / 180; pts.push({ ...P(3.4 + 2.9 * Math.cos(t), 3.1 * Math.sin(t), 2.9 + rise), k: 'D', group: 'body' }); }
  // a few back spots
  for (const [u, v] of [[-1.6, 1.1], [-0.2, -1.3], [-2.8, -0.6]]) pts.push({ ...P(u, v, 5.9 + rise), k: 'C', group: 'body' });
  // legs
  const e = p.hind || 0, f = p.front || 0, sp = p.splay || 0, drop = [0, 2.2, 3.6, 4.4], out_ = [0, 0.8, 1.2, 1.4];
  for (const s of [-1, 1]) {
    const [hip, knee, ankle, toe] = FOLD.map((q, i) => { const r = lerp(q, STRETCH[i], e); return P(r.u, (r.v + out_[i] * sp) * s, r.z + rise * (i ? 0.3 : 1) - drop[i] * sp); });
    limb(out, hip, knee, 2.2, 1.5, SKIN, `hl${s}`);
    limb(out, knee, ankle, 1.2, 0.8, LEG, `hl${s}`);
    limb(out, ankle, toe, 0.8, 0.9, LEG, `hl${s}`);
    const h0 = HAND[f < 0 ? -1 : 0], h1 = HAND[f < 0 ? 0 : 1], hand = lerp(h0, h1, f < 0 ? f + 1 : f);
    const sh = P(2.2, 2.0 * s, 2.8 + rise), hd = P(hand.u + sp, (hand.v + sp) * s, hand.z + rise * 0.3 - 3 * sp);
    limb(out, sh, hd, 1.0, 0.75, LEG, `fl${s}`);
    out.push(ball(hd.u + 0.3, hd.v, hd.z - 0.1, 0.95, LEG, `fl${s}`));
  }
  return { balls: out, pts };
}

// pitch the whole frog about its middle, then set it on the ground (or at `air` height), scale
function place(m, p) {
  const a = (p.pitch || 0) * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const b = (p.roll || 0) * Math.PI / 180, cr = Math.cos(b), sr = Math.sin(b);
  const rl = q => ({ ...q, v: q.v * cr - (q.z - 3) * sr, z: 3 + q.v * sr + (q.z - 3) * cr });
  const tf = q => { q = rl(q); return { ...q, u: q.u * cs - (q.z - 3) * sn, z: 3 + q.u * sn + (q.z - 3) * cs }; };
  const balls = m.balls.map(tf), pts = m.pts.map(tf);
  const lift = (p.air || 0) - Math.min(...balls.map(b => b.z - b.r));
  for (const q of [...balls, ...pts]) q.z += lift;
  const sc = q => ({ ...q, u: q.u * SCALE, v: q.v * SCALE, z: q.z * SCALE, r: (q.r || 0) * SCALE });
  return { balls: balls.map(sc), pts: pts.map(sc) };
}

// ---- render ----

function project(u, v, z, [fx, fy]) {
  const gx = u * fx - v * fy, gy = u * fy + v * fx;
  return { sx: OX + gx, sy: OY + gy * FORE - z, depth: gy * 0.87 + z * 0.5 };
}

function render(p, f) {
  const { balls, pts } = place(model(p), p);
  const c = new Canvas(W, H), own = Array.from({ length: H }, () => Array(W).fill(null));
  for (const b of balls) {
    const q = project(b.u, b.v, b.z, f);
    for (let y = Math.floor(q.sy - b.r - 1); y <= q.sy + b.r + 1; y++) for (let x = Math.floor(q.sx - b.r - 1); x <= q.sx + b.r + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const nx = (x + 0.5 - q.sx) / b.r, ny = (y + 0.5 - q.sy) / b.r, d = nx * nx + ny * ny;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d), depth = q.depth + nz * b.r;
      if (own[y][x] && own[y][x].depth >= depth) continue;
      own[y][x] = { group: b.group, depth, n: [nx, ny, nz], ramp: b.ramp };
    }
  }
  // shade from normals averaged over each part (3x3, twice) so overlapping balls read as one smooth surface
  for (let pass = 0; pass < 2; pass++) {
    const sm = own.map((row, y) => row.map((o, x) => {
      if (!o) return null;
      const n = [0, 0, 0];
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const q = own[y + j]?.[x + i];
        if (q && q.group === o.group) q.n.forEach((v, k) => { n[k] += v; });
      }
      const l = Math.hypot(...n);
      return { ...o, n: n.map(v => v / l) };
    }));
    sm.forEach((row, y) => { own[y] = row; });
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = own[y][x]; if (!o) continue;
    const [nx, ny, nz] = o.n, s = -0.5 * nx - 0.7 * ny + 0.5 * nz, rp = o.ramp;
    c.set(x, y, s > 0.74 ? rp[0] : s > 0.3 ? rp[1] : s > -0.15 ? rp[2] : rp[3]);
  }
  // inner outline on the far side where one part passes in front of another
  const lines = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = own[y][x]; if (!o) continue;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const q = own[ny]?.[nx];
      if (q && q.group !== o.group && q.depth > o.depth + 0.6) { lines.push([x, y]); break; }
    }
  }
  for (const [x, y] of lines) c.set(x, y, 'O');
  // pupils, glints, spots: only where their part is the visible surface
  for (const q of pts) {
    const s = project(q.u, q.v, q.z, f), x = Math.floor(s.sx), y = Math.floor(s.sy), o = own[y]?.[x];
    if (o && o.group === q.group && s.depth > o.depth - 1.6 && c.get(x, y) !== 'O') c.set(x, y, q.k);
  }
  if (p.flash) for (const r of c.px) r.forEach((ch, x) => { if (ch !== '.') r[x] = 'W'; });
  c.outline('O');
  // soft ground shadow, shrinking with height
  const sh = new Canvas(W, H), air = (p.air || 0) * SCALE, rx = Math.max(4.2, 6.5 - air * 0.22), ry = Math.max(1.9, 2.6 - air * 0.07);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x + 0.5 - OX) / rx, dy = (y + 0.5 - OY - 0.5) / ry;
    if (dx * dx + dy * dy <= 1 && c.get(x, y) === '.') sh.set(x, y, 'x');
  }
  return { canvas: c, layers: { shadow: sh } };
}

// ---- animations: [pose, ms] ----

const ANIMS = {
  idle: [
    [{}, 1500],                         // sit still a while
    [{ puff: 0.5, rise: 0.2 }, 120],
    [{ puff: 1, rise: 0.4 }, 320],      // belly and throat full
    [{ puff: 0.4, rise: 0.1 }, 140],
  ],
  move: [
    [{ rise: -0.6, pitch: -4 }, 110],                                // crouch
    [{ pitch: 28, hind: 0.85, front: 0.5 }, 70],                     // push off
    [{ air: 4.5, pitch: 6, hind: 1, front: 1 }, 130],                // in the air, legs trailing
    [{ pitch: -12, hind: 0.35, front: -1 }, 110],                    // land on the hands
  ],
  flee: [
    [{ pitch: 34, hind: 0.9, front: 0.6 }, 60],                      // launch straight from the landing
    [{ air: 8, pitch: 12, hind: 1, front: 1 }, 120],                 // high leap
    [{ air: 4, pitch: -16, hind: 0.75, front: -1 }, 80],             // coming down, hands out
    [{ rise: -0.7, pitch: -10, hind: 0.2, front: -0.6 }, 70],        // touch down, spring again
  ],
  death: [
    [{ flash: true, puff: 0.6 }, 80],                                // hit
    [{ air: 3, pitch: 18, roll: 50, hind: 0.7, front: 0.6, puff: 0.6 }, 110], // jolt up, starting to turn
    [{ air: 1, roll: 130, hind: 0.5, front: 0.3, splay: 0.6, puff: 0.7 }, 110],   // tumbling over
    [{ roll: 180, hind: 0.35, front: 0.2, splay: 1, puff: 1 }, 160],  // on its back, legs up
    [{ roll: 180, hind: 0.3, front: 0.3, splay: 0.8, puff: 0.9 }, 900], // legs sag, held
  ],
};

for (const [dir, f] of Object.entries(DIRS))
  for (const [anim, frames] of Object.entries(ANIMS))
    writeAnim(DIR, `${anim}_${dir.toLowerCase()}`, frames.map(([pose, ms]) => ({ ms, ...render(pose, f) })));
console.log('ok');
