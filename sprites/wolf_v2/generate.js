// Grey wolf, about 1.5 tiles long from nose to rump. Canvas 80x64, every frame and direction,
// pivot at (40, 50) = the middle of the body on the ground.
// Built in 3D like sprites/scorpion: the wolf is a set of balls on the ground plane (u forward, v to its right, z up).
// Each direction projects the same balls (ground depth foreshortened to 0.5, like the 2:1 tiles) and paints the
// nearest ball surface per pixel, lit from the top-left, so a pose reaches all five directions.
// Legs are two-bone IK chains from shoulder/hip to a paw target, so poses only move paws, body and head.
// Anims: idle 4, move 4 (trot: diagonal pairs), attack 4 (crouch, leap, bite, recover), death 5 (hit, yelp, buckle, collapsed held).
// Run: node sprites/wolf_v2/generate.js   (then .\tools\build.ps1 -Sprite wolf_v2)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 80, H = 64, OX = 40, OY = 50, FORE = 0.5, SCALE = 1.3;

writePalette(DIR, {
  // fur: warm light grey -> cool blue-grey shadow
  A: 'c9c2b6', B: '8e8a92', C: '5e5d72', D: '3a3a52',
  // cream belly / cheeks / throat: light, shadow
  E: 'e6d8bc', e: 'b0a08e',
  // eyes, mouth light / dark, outline (also nose), fangs + flash + spark
  Y: 'ffcf3a', R: 'b83a3e', r: '6e1e2e', O: '1a1624', W: 'fff6e8',
});
const FUR = ['A', 'B', 'C', 'D'], SADDLE = ['B', 'C', 'C', 'D'], CREAM = ['E', 'E', 'e', 'C'], LEG = ['B', 'B', 'C', 'D'], DARK = ['C', 'D', 'D', 'D'];
const MOUTH = ['R', 'R', 'r', 'r'], NOSE = ['D', 'O', 'O', 'O'], INNER = ['e', 'e', 'C', 'D'];
const MUZZLE = ['A', 'A', 'B', 'C'], PAW = ['A', 'B', 'C', 'D']; // front view only

const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };

// ---- model ----

const ball = (u, v, z, r, ramp, group) => ({ u, v, z, r, ramp, group });
const P = (u, v, z) => ({ u, v, z });
const lerp = (a, b, t) => P(a.u + (b.u - a.u) * t, a.v + (b.v - a.v) * t, a.z + (b.z - a.z) * t);

// balls along a segment from a to b, radius r0 -> r1
function limb(out, a, b, r0, r1, ramp, group) {
  const n = Math.max(2, Math.ceil(Math.hypot(b.u - a.u, b.v - a.v, b.z - a.z) / 0.5));
  for (let i = 0; i <= n; i++) { const t = i / n; out.push({ ...ball(0, 0, 0, r0 + (r1 - r0) * t, ramp, group), ...lerp(a, b, t) }); }
}

// two-bone IK in the u-z plane: joint between a and b, bones l1 and l2, bend +1 = joint pushes forward (+u)
function ik(a, b, l1, l2, bend) {
  const du = b.u - a.u, dz = b.z - a.z, d = Math.min(Math.hypot(du, dz), l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const ux = du / d, uz = dz / d;
  return P(a.u + ux * x - uz * h * bend * (dz < 0 ? -1 : 1), (a.v + b.v) / 2, a.z + uz * x + ux * h * bend * (dz < 0 ? -1 : 1));
}

// Pose: z = body raise, du = whole wolf shifted forward, lean = rump raised (+) or lowered (-),
// head = { u, z, pitch (deg, + = nose up), jaw (deg open), ears (0 up .. 1 flat back) },
// legs = { FL, FR, HL, HR: [paw du, paw dz, paw splayed out] } (gait fills them), tail = [base angle, bend, bend, bend] (deg, 180 = straight back),
// sway = tail tip sideways, breathe = chest swell, roll = deg tipped onto its side (death), dead = eyes shut, spark = bite flash.
// front = seen from the S (set by render): head raised and rump lowered so the ears clear the back, darker ears,
// ruff merged into the face, smaller chin, wide paws with toes.
function model(p) {
  const fr = p.front, up = fr && !p.roll;
  const out = [], pts = [], bz = 13 + (p.z || 0), lean = (p.lean || 0) - (up ? 1.6 : 0), hd = { u: 0, z: 0, pitch: 0, jaw: 0, ears: 0, ...p.head };
  if (up) { hd.z += 3.0; hd.u += 0.5; hd.pitch -= 14; } // nose tipped down so the muzzle shows below the eyes
  const legs = { FL: [0.9, 0], FR: [-0.7, 0], HL: [-0.9, 0], HR: [0.7, 0], ...p.legs };
  if (p.gait != null) for (const [k, ph] of [['FL', 0], ['HR', 0], ['FR', Math.PI], ['HL', Math.PI]]) {
    const a = p.gait + ph; legs[k] = [2.8 * Math.sin(a), Math.max(0, Math.cos(a)) * 2.4];
  }
  // torso sculpted from cross-sections [u, z above bz, radius, half width]: deep chest and high withers in front,
  // the underline rising to a tucked waist, then round haunches and a sloping croup; the rear follows lean
  const at = s => P(s[0], 0, bz + s[1] + lean * Math.min(1.2, Math.max(0, -s[0] / 8)));
  const TORSO = [[6.4, -1.0, 4.4 + (p.breathe || 0), 1.3], [2.4, 0.6, 4.9 + (p.breathe || 0) * 0.6, 1.2], [-2.6, 2.2, 3.2, 0.4], [-7.0, 1.0, 4.4, 1.5], [-9.6, 1.0, 3.2, 1.0]];
  for (let i = 0; i + 1 < TORSO.length; i++) for (const lane of [-1, 0, 1]) {
    const [s0, s1] = [TORSO[i], TORSO[i + 1]], a0 = at(s0), a1 = at(s1);
    limb(out, P(a0.u, lane * s0[3], a0.z), P(a1.u, lane * s1[3], a1.z), s0[2], s1[2], FUR, 'body');
  }
  out.push(ball(4.6, 0, bz + 2.0, 3.9, FUR, 'body'));                                   // withers
  for (const s of [-1, 1]) out.push(ball(5.0, 2.0 * s, bz + 0.6, 3.6, FUR, 'body'));     // shoulder blades
  // darker saddle riding just under the topline, withers to croup
  const SAD = [[4.6, 2.6, 3.4], [1.0, 2.3, 3.4], [-2.8, 2.6, 2.6], [-7.0, 2.4, 3.0], [-9.4, 2.4, 2.4]];
  for (let i = 0; i + 1 < SAD.length; i++) limb(out, at(SAD[i]), at(SAD[i + 1]), SAD[i][2], SAD[i + 1][2], SADDLE, 'body');
  out.push(ball(9.0, 0, bz - 2.0, 3.6, CREAM, 'body'));                                 // pale chest bib
  // head frame: neck end at hc, local (x forward, v, y up) pitched
  const hc = P(13.0 + hd.u, 0, bz + 6.0 + hd.z), pr = hd.pitch * Math.PI / 180;
  const hp = (x, v, y, pitch = pr) => P(hc.u + x * Math.cos(pitch) - y * Math.sin(pitch), v, hc.z + x * Math.sin(pitch) + y * Math.cos(pitch));
  const hball = (x, v, y, r, ramp, group = 'head') => out.push(ball(...Object.values(hp(x, v, y)), r, ramp, group));
  // neck rising from the shoulders, with a thick ruff framing the face and a pale throat
  limb(out, P(6.4, 0, bz + 1.2), hp(-1.4, 0, -0.6), 4.4, 3.6, FUR, 'body');
  limb(out, P(5.8, 0, bz + 3.8), hp(-2.0, 0, 1.8), 3.2, 2.6, SADDLE, 'body');
  limb(out, P(8.8, 0, bz - 0.6), hp(0.2, 0, -2.6), 3.2, 2.4, CREAM, 'body');
  for (const s of [-1, 1]) limb(out, hp(-2.4, 1.6 * s, -0.4), hp(-0.6, 2.7 * s, -1.3), 3.2, 2.2, FUR, fr ? 'head' : 'body');
  // skull, brow ridge over the eyes, pale cheeks, a narrow muzzle stepping down from the brow, dark nose
  hball(-0.2, 0, 0.3, 3.4, FUR);
  for (const s of [-1, 1]) hball(1.9, 1.15 * s, 1.3, 1.8, FUR);
  for (const s of [-1, 1]) hball(0.0, 2.3 * s, -0.9, 2.0, CREAM);
  limb(out, hp(2.4, 0, 0.1), hp(7.0, 0, -0.6), 2.1, 1.5, fr ? MUZZLE : FUR, 'head');
  if (fr) hball(0.4, 0, 2.3, 1.6, SADDLE); // darker forehead between the ears
  const jr = pr - hd.jaw * Math.PI / 180, hinge = hp(1.6, 0, -2.0);
  const jaw = (x, y, a = jr) => P(hinge.u + x * Math.cos(a) - y * Math.sin(a), 0, hinge.z + x * Math.sin(a) + y * Math.cos(a));
  if (hd.jaw > 0) limb(out, jaw(0.4, 0.5, pr - hd.jaw * Math.PI / 360), jaw(4.4, 0.8, pr - hd.jaw * Math.PI / 360), 1.9, 1.3, MOUTH, 'head');
  limb(out, jaw(0, 0), jaw(5.0, -0.2), fr ? 1.4 : 1.8, fr ? 0.8 : 1.1, CREAM, 'head');
  hball(7.4, 0, -0.4, fr ? 1.45 : 1.25, NOSE);
  // tall pointed ears set back on the skull, darker tips
  for (const s of [-1, 1]) {
    const e = hd.ears, base = hp(-0.9, 1.9 * s, 2.4), tip = fr ? hp(-0.4 - e * 4.0, 3.9 * s, 8.6 - e * 3.4) : hp(-1.4 - e * 4.0, 3.3 * s, 7.2 - e * 3.4);
    limb(out, base, lerp(base, tip, 0.8), 2.5, 0.9, fr ? SADDLE : FUR, `ear${s}`);
    limb(out, lerp(base, tip, 0.8), tip, 0.9, 0.45, DARK, `ear${s}`);
    limb(out, hp(0.9, 2.0 * s, 3.4), hp(-0.2 - e * 3.0, 2.9 * s, 6.0 - e * 2.6), 1.1, 0.5, INNER, `ear${s}`); // pale inner ear on the front face
    pts.push({ ...hp(2.9, 1.6 * s, 0.6), k: p.dead ? 'D' : 'Y', group: 'head' });
    if (fr) pts.push({ ...hp(2.7, 2.4 * s, 0.4), k: 'D', group: 'head' }, { ...hp(2.9, 1.0 * s, 1.2), k: 'D', group: 'head' }); // eye corner, brow
  }
  if (hd.jaw > 12) for (const s of [-1, 1]) pts.push({ ...hp(6.6, 0.9 * s, -2.0), k: 'W', group: 'head' });
  // paw; from the front it is wider than the leg, with two toe gaps and pale claw tips
  const paw = (q, g) => {
    if (!fr) { out.push(ball(q.u + 0.6, q.v, q.z - 0.1, 1.6, LEG, g)); return; }
    out.push(ball(q.u + 0.6, q.v, q.z + 0.3, 2.0, PAW, g));
    for (const t of [-0.75, 0.75]) pts.push({ u: q.u + 2.5, v: q.v + t, z: q.z, k: 'D', group: g }, { u: q.u + 2.5, v: q.v + t, z: q.z + 0.8, k: 'D', group: g });
    for (const t of [-1.5, 0, 1.5]) pts.push({ u: q.u + 2.4, v: q.v + t, z: q.z - 1.0, k: 'e', group: g });
  };
  // legs: front from the elbow, hind from the hip through the stifle to the hock, then the paw
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const [fu, fz, fv = 0] = legs['F' + side], [hu, hz, hv = 0] = legs['H' + side];
    const fTop = P(5.4, 2.9 * s, bz - 4.0), fPaw = P(6.8 + fu, (3.1 + fv) * s, 0.9 + fz);
    limb(out, P(5.4, 2.6 * s, bz + 0.2), fTop, 2.9, 2.0, FUR, `fl${s}`);
    const wrist = ik(fTop, fPaw, 4.4, 4.2, 1);
    limb(out, fTop, wrist, 1.8, 1.45, LEG, `fl${s}`);
    limb(out, wrist, fPaw, 1.45, 1.3, LEG, `fl${s}`);
    paw(fPaw, `fl${s}`);
    // the thigh is a round haunch mass tapering to the stifle
    const hTop = P(-7.6, 2.7 * s, bz - 0.6 + lean), hPaw = P(-9 + hu, (3.2 + hv) * s, 0.9 + hz), hock = P(hPaw.u - 1.4, hPaw.v, hPaw.z + 3.2);
    const stifle = ik(hTop, hock, 5.0, 4.6, 1);
    limb(out, hTop, stifle, 4.0, 2.2, FUR, `hl${s}`);
    limb(out, stifle, hock, 1.7, 1.3, LEG, `hl${s}`);
    limb(out, hock, hPaw, 1.3, 1.3, LEG, `hl${s}`);
    paw(hPaw, `hl${s}`);
  }
  // bushy tail, chained segments, darker tip
  const tail = p.tail || [228, 10, 10, 8];
  let a = P(-11.6, 0, bz + 1.6 + lean), ang = tail[0];
  const radii = [[1.8, 2.5], [2.5, 2.9], [2.9, 2.6], [2.6, 1.3]];
  for (let i = 0; i < 4; i++) {
    if (i) ang += tail[i];
    const rad = ang * Math.PI / 180, b = P(a.u + 3.1 * Math.cos(rad), (p.sway || 0) * (i + 1) / 4, a.z + 3.1 * Math.sin(rad));
    limb(out, a, b, ...radii[i], i === 3 ? DARK : FUR, 'tail');
    a = b;
  }
  const nose = hp(9.4, 0, -1.5);
  return { balls: out, pts, spark: p.spark ? nose : null };
}

// whole-model transforms: shift forward, roll onto its side (top goes to -v), keep the lowest point on the ground, scale
function place(m, p) {
  const roll = (p.roll || 0) * Math.PI / 180, cs = Math.cos(roll), sn = Math.sin(roll), du = p.du || 0;
  const tf = q => ({ ...q, u: q.u + du, v: q.v * cs - q.z * sn + 12 * sn, z: q.v * sn + q.z * cs });
  let balls = m.balls.map(tf), pts = m.pts.map(tf), spark = m.spark && tf(m.spark);
  if (roll) {
    const lift = -Math.min(...balls.map(b => b.z - b.r));
    balls.forEach(b => { b.z += lift; }); pts.forEach(q => { q.z += lift; });
  }
  const sc = q => q && ({ ...q, u: q.u * SCALE, v: q.v * SCALE, z: q.z * SCALE, r: (q.r || 0) * SCALE });
  return { balls: balls.map(sc), pts: pts.map(sc), spark: sc(spark) };
}

// ---- render ----

function project(u, v, z, [fx, fy]) {
  const gx = u * fx - v * fy, gy = u * fy + v * fx;
  return { sx: OX + gx, sy: OY + gy * FORE - z, depth: gy * 0.87 + z * 0.5 };
}

function render(p, f) {
  if (f[1] < -0.9 && !p.roll) p = { ...p, sway: (p.sway || 0) + 3 }; // from behind, swing the tail aside so it reads
  if (f[1] > 0.9) p = { ...p, front: true };
  const { balls, pts, spark } = place(model(p), p);
  const c = new Canvas(W, H), own = Array.from({ length: H }, () => Array(W).fill(null));
  for (const b of balls) {
    const q = project(b.u, b.v, b.z, f);
    for (let y = Math.floor(q.sy - b.r - 1); y <= q.sy + b.r + 1; y++) for (let x = Math.floor(q.sx - b.r - 1); x <= q.sx + b.r + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const nx = (x + 0.5 - q.sx) / b.r, ny = (y + 0.5 - q.sy) / b.r, d = nx * nx + ny * ny;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d), depth = q.depth + nz * b.r;
      if (own[y][x] && own[y][x].depth >= depth) continue;
      own[y][x] = { group: b.group, depth };
      const s = -0.5 * nx - 0.7 * ny + 0.5 * nz, rp = b.ramp;
      c.set(x, y, s > 0.62 ? rp[0] : s > 0.2 ? rp[1] : s > -0.25 ? rp[2] : rp[3]);
    }
  }
  // inner outline on the far side where one part passes in front of another
  const lines = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = own[y][x]; if (!o) continue;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const q = own[ny]?.[nx];
      if (q && q.group !== o.group && q.depth > o.depth + 1.2) { lines.push([x, y]); break; }
    }
  }
  for (const [x, y] of lines) c.set(x, y, 'O');
  // eyes, fangs: only where their part is the visible surface
  for (const q of pts) {
    const s = project(q.u, q.v, q.z, f), x = Math.floor(s.sx), y = Math.floor(s.sy), o = own[y]?.[x];
    if (o && o.group === q.group && s.depth > o.depth - 2.2 && c.get(x, y) !== 'O') c.set(x, y, q.k);
  }
  if (p.flash) for (const r of c.px) r.forEach((ch, x) => { if (ch !== '.') r[x] = 'W'; });
  c.outline('O');
  if (spark) {
    const q = project(spark.u, spark.v, spark.z, f), x = Math.floor(q.sx), y = Math.floor(q.sy);
    for (const [i, j] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]]) c.set(x + i, y + j, 'W');
  }
  return c;
}

// ---- animations: [pose, ms] ----

const DEAD_LEGS = { FL: [4, 0, 2.5], FR: [5.5, 0, 2], HL: [-5, 0, 3], HR: [-3.5, 0, 2.5] }; // splayed flat
const DOWN = { z: -7.6, roll: 18, head: { u: 0.5, z: -8.5, pitch: -6, jaw: 6, ears: 1 }, legs: DEAD_LEGS, tail: [182, 2, 2, 2], sway: 2, dead: true };
const ANIMS = {
  idle: [
    [{ tail: [228, 10, 10, 8], sway: 0 }, 260],
    [{ tail: [227, 10, 9, 8], sway: 1.5, breathe: 0.3, head: { z: -0.3 } }, 220],
    [{ tail: [226, 10, 8, 6], sway: 0, breathe: 0.5, z: -0.4, head: { z: -0.9, ears: 0.15 } }, 260],
    [{ tail: [227, 10, 9, 8], sway: -1.5, breathe: 0.3, head: { z: -0.4 } }, 220],
  ],
  move: [0, 1, 2, 3].map(i => [{
    gait: i * Math.PI / 2, z: i % 2 ? -0.5 : 0.4, head: { z: i % 2 ? -0.8 : 0, pitch: -4, ears: 0.25 },
    tail: [200, 8, 8, 6], sway: [0, 1, 0, -1][i],
  }, 110]),
  attack: [
    [{ z: -2.6, du: -2, lean: 0.6, head: { u: -0.5, z: -2.4, pitch: -10, jaw: 14, ears: 0.6 },
       legs: { FL: [1, 0], FR: [1, 0], HL: [2, 0], HR: [2, 0] }, tail: [195, 4, 4, 4] }, 280],                    // crouch, snarl
    [{ z: 3, du: 3, lean: -0.8, head: { u: 1, z: 0.2, pitch: 10, jaw: 50, ears: 0.6 },
       legs: { FL: [5, 5.5], FR: [4.4, 5], HL: [-6, 3], HR: [-5.4, 2.6] }, tail: [180, 0, 2, 2] }, 80],             // leap, jaws wide
    [{ z: 1, du: 4.5, lean: -0.4, head: { u: 1.5, z: -0.6, pitch: -6, jaw: 6, ears: 0.5 },
       legs: { FL: [4, 1], FR: [3.4, 0.6], HL: [-4.5, 1.5], HR: [-3.6, 1] }, tail: [188, 2, 4, 4], spark: true }, 160], // bite
    [{ du: 1.5, z: -0.4, head: { pitch: -2, ears: 0.2 }, legs: { FL: [1, 0], FR: [0.5, 0], HL: [-1.5, 0], HR: [-1, 0] }, tail: [205, 10, 10, 8] }, 220],
  ],
  death: [
    [{ flash: true, head: { pitch: 12, jaw: 20, ears: 0.6 } }, 90],                                              // hit
    [{ z: -3, lean: 0.5, head: { z: -0.5, pitch: 18, jaw: 26, ears: 0.8 }, legs: { FL: [1.5, 0], FR: [1, 0], HL: [-1, 0], HR: [-1.5, 0] }, tail: [205, 8, 8, 8] }, 150], // yelp, legs buckle
    [{ z: -6, roll: 8, head: { z: -5, pitch: -2, jaw: 12, ears: 1 }, legs: { FL: [3, 0], FR: [4, 0], HL: [-3.5, 0], HR: [-2.5, 0] }, tail: [190, 4, 4, 4] }, 140],
    [DOWN, 170],                                                                                                  // down, eyes shut
    [DOWN, 900],
  ],
};

for (const [dir, f] of Object.entries(DIRS))
  for (const [anim, frames] of Object.entries(ANIMS))
    writeAnim(DIR, `${anim}_${dir.toLowerCase()}`, frames.map(([pose, ms]) => ({ ms, canvas: render(pose, f) })));
console.log('ok');
