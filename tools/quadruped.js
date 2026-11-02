// Four-legged animals: a set of balls (u forward, v to its right, z up) placed from a pose and a species definition.
// Used by sprites/deer/generate.js and sprites/cow/generate.js.
// Each direction projects the same balls with the terrain's 2:1 camera (ground depth x0.5, height x0.87), keeps the
// front-most per pixel and lights them from the top-left, so a pose reaches all five. Legs on the far side use a darker
// ramp, so the profile reads as four legs.
// sp.foot = [length, width, height?] of the hoof ball (height defaults to 0.8).
// Palette keys every species defines: A B C D coat ramp, E crease, O outline, W w pale parts (light, dark), K k feet
// (light, dark), Y eye, n nose, Z hit flash; a mouth also needs R (inside) and S (bite spark).
// Optional coat patches (cow): sp.patches(group, u, v, z) -> true paints that point of the trunk, neck, head or ears
// with sp.patchRamp; u v z are relative to the body (trunk, neck) or the head centre (head, ears), so patches stick to it.
const { Canvas, writeAnim, writePalette } = require('./pixgen');

const FORE = 0.5, UP = 0.87;
const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };
const LIGHT = (() => { const l = [-0.5, -0.45, 0.74], m = Math.hypot(...l); return l.map(c => c / m); })();

const sphere = n => Array.from({ length: n }, (_, i) => {
  const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), a = i * Math.PI * (3 - Math.sqrt(5));
  return [r * Math.cos(a), r * Math.sin(a), z];
});
const FINE = sphere(1500), COARSE = sphere(300);

const COAT = ['A', 'B', 'C', 'D'], FAR = ['B', 'C', 'D', 'D'], PALE = ['W', 'W', 'w', 'w'], FEET = ['K', 'K', 'k', 'k'], NOSE = ['n', 'n', 'n', 'n'];

const pt = (u, v, z) => ({ u, v, z });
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

// Leg with real joints and fixed bone lengths: f = { u, z, c } puts the hoof at u forward of its hip's rest place and z
// above the ground, with the cannon bone c degrees from vertical (c > 0: the joint above the hoof is ahead of it).
// Two-bone IK finds the joint between: the rear stifle bends forward, the front elbow backward, so the leg zigzags.
function jointedLeg(out, sp, hip, u0, side, f, front, ramp, g) {
  const [upper, lower, cannon] = sp.bones[front ? 'front' : 'rear'], a = f.c * Math.PI / 180;
  const foot = { u: u0 + f.u, z: f.z + 0.8 };
  let ank = { u: foot.u + cannon * Math.sin(a), z: foot.z + cannon * Math.cos(a) };
  let dx = ank.u - hip.u, dz = ank.z - hip.z, d = Math.hypot(dx, dz);
  const max = upper + lower - 0.01;
  if (d > max) { // out of reach: the leg goes straight and the hoof comes along
    const k = max / d, mu = hip.u + dx * k - ank.u, mz = hip.z + dz * k - ank.z;
    ank = { u: ank.u + mu, z: ank.z + mz }; foot.u += mu; foot.z += mz;
    dx *= k; dz *= k; d = max;
  }
  const along = (upper * upper + d * d - lower * lower) / (2 * d), h = Math.sqrt(Math.max(0, upper * upper - along * along)), s = front ? -1 : 1;
  const mid = pt(hip.u + dx / d * along - dz / d * h * s, side * sp.legV, hip.z + dz / d * along + dx / d * h * s);
  const v = side * sp.legV;
  limb(out, [hip, mid], [sp.legR[0] * (front ? 1 : 1.25), sp.legR[1] * (front ? 1.05 : 1.25)], ramp, g);
  limb(out, [mid, pt(ank.u, v, ank.z)], [sp.legR[1] * (front ? 1.05 : 1.25), sp.legR[2] * 1.05], ramp, g);
  limb(out, [pt(ank.u, v, ank.z), pt(foot.u, v, foot.z)], [sp.legR[2] * 1.05, sp.legR[2]], sp.sock ? FEET : ramp, g);
  out.push(ball(pt(foot.u + 0.5 * Math.cos(a), v, foot.z - 0.5 * Math.sin(a)), 1.15, sp.foot[1], 0.9, FEET, g));
}

// Pose: du/dz whole body shift, cz/rz chest and rump height offsets (crouch, rear up), rs rump and hind legs forward
// (spine gathers) or back (stretches), hu/hz head offset, feet {fl, fr, rl, rr} each {du, lift} or jointed {u, z, c},
// tail 0..1 raise and tw sideways, ear 0..1 flick, earBack 0..1 ears flat, mouth open, breath, pitch head tilt in degrees
// (> 0: nose down, turns muzzle, ears, eyes and extras around the head centre); death: flash, dead (eyes shut).
function build(sp, p, dir) {
  const out = [], du = p.du || 0, dz = p.dz || 0, breath = p.breath || 0, rs = p.rs || 0, earBack = p.earBack || 0;
  const cz = dz + (p.cz || 0), rz = dz + (p.rz || 0), ry = DIRS[dir][0]; // ry: how much +v faces the camera
  const feet = { fl: { du: 0, lift: 0 }, fr: { du: 0, lift: 0 }, rl: { du: 0, lift: 0 }, rr: { du: 0, lift: 0 }, ...p.feet };
  const legs = [['fl', sp.frontU, -1, cz], ['fr', sp.frontU, 1, cz], ['rl', sp.rearU, -1, rz], ['rr', sp.rearU, 1, rz]];
  for (const [key, u0, side, hz] of legs) {
    const f = feet[key], front = u0 === sp.frontU, far = ry * side < -0.1, ramp = far ? FAR : COAT, g = `leg${key}`;
    if (f.c !== undefined) {
      // the hip joint sits further back than the walk's leg root (sp.bones.rearHip), so the thigh starts in the rump
      jointedLeg(out, sp, pt(u0 + du + (front ? 0 : rs + (sp.bones.rearHip || 0)), side * sp.legV, sp.hipZ + hz), u0 + du, side, f, front, ramp, g);
      continue;
    }
    // a lifted leg folds (sp.flex): the front knee pushes forward with the hoof tucked back under it,
    // the rear hock goes back and up with the hoof swinging under the belly
    const flex = (sp.flex || 0) * f.lift;
    const hip = pt(u0 + du, side * sp.legV, sp.hipZ + hz), foot = pt(u0 + du + f.du + (front ? -0.7 : 0.4) * flex, side * sp.legV, f.lift);
    const mid = pt((hip.u + foot.u) / 2 + (front ? sp.bend + 0.8 * flex : -sp.bend - 0.7 * flex), side * sp.legV, (hip.z + foot.z) / 2 + 0.5 + 0.3 * flex);
    limb(out, [hip, mid], [sp.legR[0], sp.legR[1]], ramp, g);
    limb(out, [mid, pt(foot.u, foot.v, foot.z + 0.8)], [sp.legR[1], sp.legR[2]], sp.sock ? FEET : ramp, g);
    const hh = sp.foot[2] ?? 0.8; // hoof height (radius), its sole stays on the ground
    out.push(ball(pt(foot.u + 0.5, foot.v, foot.z + hh), sp.foot[0], sp.foot[1], hh, FEET, g));
  }
  // trunk: rump to chest, the breath swells the middle
  const B = sp.body, n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = Math.sin(t * Math.PI);
    out.push(ball(pt(B.rearU + (B.chestU - B.rearU) * t + du + rs * (1 - t), 0, B.z + rz + (cz - rz) * t),
      B.ru, B.rv[0] + (B.rv[1] - B.rv[0]) * t + s * (B.belly + breath * 0.2), B.rz[0] + (B.rz[1] - B.rz[0]) * t + s * breath * 0.2, COAT, 'trunk'));
  }
  const head = pt(sp.head.u + du + (p.hu || 0), 0, sp.head.z + cz + (p.hz || 0));
  const pc = Math.cos((p.pitch || 0) * Math.PI / 180), ps = Math.sin((p.pitch || 0) * Math.PI / 180);
  const hp = (a, v, c) => pt(head.u + a * pc + c * ps, v, head.z + c * pc - a * ps); // point at head-local (u, v, z)
  // neck
  limb(out, [pt(sp.neck.from[0] + du, 0, sp.neck.from[1] + cz), pt(head.u - sp.head.ru * 0.5, 0, head.z - sp.head.rz * 0.4)], sp.neck.r, sp.neck.ramp || COAT, 'neck');
  // head, muzzle (pale), lower jaw that drops when the mouth opens, nose
  out.push(ball(head, sp.head.ru, sp.head.rv, sp.head.rz, COAT, 'head'));
  const mz = sp.muzzle, open = p.mouth || 0;
  limb(out, [hp(sp.head.ru * 0.4, 0, -sp.head.rz * 0.25), hp(mz.len, 0, -mz.drop)], [mz.r[0], mz.r[1]], PALE, 'muzzle');
  out.push(ball(hp(mz.len + mz.r[1] * 0.5, 0, -mz.drop + mz.r[1] * 0.3), 0.9, 0.9, 0.8, NOSE, 'nose'));
  if (open) {
    limb(out, [hp(sp.head.ru * 0.3, 0, -sp.head.rz * 0.7), hp(mz.len - 1, 0, -mz.drop - 1.2 - open * 1.8)], [mz.r[1], mz.r[1] * 0.7], PALE, 'jaw');
    out.push(ball(hp(mz.len - 1.5, 0, -mz.drop - 0.9 - open * 0.6), 1.5, 1.1, 0.8, ['R', 'R', 'R', 'R'], 'tongue'));
  }
  // ears
  for (const side of [-1, 1]) {
    const e = sp.ear, flick = side === 1 ? (p.ear || 0) : 0, base = hp(e.base[0], side * e.base[1], e.base[2]);
    const t = hp(e.tip[0] - flick * 1.2 - earBack * 2.2, side * (e.tip[1] + flick * 0.8 - earBack * 1.4), e.tip[2] - flick * 0.8 - earBack * 1.2);
    limb(out, [base, t], e.r, COAT, 'ear');
    if (e.tipRamp) out.push(ball(t, e.r[1] + 0.2, e.r[1] + 0.2, e.r[1] + 0.2, FEET, 'ear'));
  }
  // tail and antlers belong to the species
  sp.tail(out, { p, du: du + rs, rz, limb, ball, pt, COAT, PALE, FEET });
  if (sp.extra) sp.extra(out, { p, head, hp, limb, pt, ball });
  if (sp.patches) for (const b of out) {
    if (b.ramp !== COAT) continue;
    if (b.group === 'trunk' || b.group === 'neck') b.pat = { u: du, v: 0, z: dz };
    else if (b.group === 'head' || b.group === 'ear') b.pat = head;
  }
  return { balls: out, head, hp };
}

function renderer(sp, dir) {
  const [fx, fy] = DIRS[dir], rx = -fy, ry = fx;
  const toScreen = (u, v, z) => {
    const X = u * fx + v * rx, Y = u * fy + v * ry;
    return [sp.OX + X, sp.GY - z * UP + Y * FORE, Y * UP + z * FORE];
  };
  const normal = (u, v, z) => [u * fx + v * rx, u * fy + v * ry, z];
  return { toScreen, normal };
}

function draw(sp, balls, r, buf, label) {
  for (const b of balls) for (const n of Math.max(b.ru, b.rz) > 1.2 ? FINE : COARSE) {
    const [X, Y, Z] = r.normal(n[0] / b.ru, n[1] / b.rv, n[2] / b.rz);
    if (Y * UP + Z * FORE < 0) continue; // faces away from the camera
    const [sx, sy, d] = r.toScreen(b.u + n[0] * b.ru, b.v + n[1] * b.rv, b.z + n[2] * b.rz), x = Math.floor(sx), y = Math.floor(sy);
    if (x < 1 || y < 1 || x >= sp.W - 1 || y >= sp.H - 1) throw `${label}: leaves the canvas at ${x},${y}`;
    const s = (X * LIGHT[0] + Y * LIGHT[1] + Z * LIGHT[2]) / Math.hypot(X, Y, Z);
    const o = b.pat, ramp = o && sp.patches(b.group, b.u + n[0] * b.ru - o.u, b.v + n[1] * b.rv - o.v, b.z + n[2] * b.rz - o.z) ? sp.patchRamp : b.ramp;
    if (!buf[y][x] || d > buf[y][x].d) buf[y][x] = { d, k: ramp[s > 0.75 ? 0 : s > 0.3 ? 1 : s > -0.2 ? 2 : 3], g: b.group };
  }
}

// dark crease on the far side of a depth jump between two body parts
function toCanvas(sp, buf) {
  const c = new Canvas(sp.W, sp.H);
  for (let y = 0; y < sp.H; y++) for (let x = 0; x < sp.W; x++) {
    const p = buf[y][x];
    if (!p) continue;
    c.px[y][x] = p.k;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = buf[y + b] && buf[y + b][x + a];
      if (q && q.g !== p.g && q.d > p.d + 1.5) { c.px[y][x] = 'E'; break; }
    }
  }
  return c;
}

function frame(sp, dir, p, ms, label) {
  const r = renderer(sp, dir), { balls, hp } = build(sp, p, dir);
  const buf = Array.from({ length: sp.H }, () => Array(sp.W).fill(null));
  draw(sp, balls, r, buf, label);
  const c = toCanvas(sp, buf);
  // eyes only where they are the visible surface; a shut eye is a dash
  for (const side of [-1, 1]) {
    const e = hp(sp.eye[0], side * sp.eye[1], sp.eye[2]), [sx, sy, d] = r.toScreen(e.u, e.v, e.z), x = Math.floor(sx), y = Math.floor(sy), hit = buf[y] && buf[y][x];
    if (!hit || hit.d - d > 1.2) continue;
    c.px[y][x] = p.dead ? 'E' : 'Y';
    if (p.dead && buf[y][x + 1]) c.px[y][x + 1] = 'E';
  }
  if (p.flash) c.px.forEach(row => row.forEach((k, x) => { if (k !== '.' && !'OYnRS'.includes(k)) row[x] = 'Z'; }));
  if (p.spark) {
    const e = hp(sp.muzzle.len + 3.5, 0, -sp.muzzle.drop - 1), [sx, sy] = r.toScreen(e.u, e.v, e.z), x = Math.floor(sx), y = Math.floor(sy);
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]])
      if (c.get(x + a, y + b) === '.') c.set(x + a, y + b, 'S');
  }
  c.outline('O');
  return { ms, canvas: c };
}

// 4-frame gait: diagonal legs move together, a foot lifts as it swings forward
const gait = (reach, lift) => [0, 1, 2, 3].map(i => {
  const ph = i * Math.PI / 2, leg = off => ({ du: reach * Math.sin(ph + off), lift: lift * Math.max(0, Math.cos(ph + off)) });
  return { fl: leg(0), rr: leg(0), fr: leg(Math.PI), rl: leg(Math.PI) };
});

// value at phase t (0..1, wraps) of periodic keys [[t, ...values]], smooth (Catmull-Rom)
function cycle(keys, t) {
  const n = keys.length, at = i => { const k = keys[(i + n) % n]; return [k[0] + Math.floor(i / n), ...k.slice(1)]; };
  t = ((t % 1) + 1) % 1;
  let i = n - 1;
  for (let j = 0; j < n; j++) if (keys[j][0] <= t) i = j;
  const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), s = (t - b[0]) / (c[0] - b[0]);
  return b.slice(1).map((_, m) => {
    const p0 = a[m + 1], p1 = b[m + 1], p2 = c[m + 1], p3 = d[m + 1];
    return 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s * s * s);
  });
}

// One leg's stride from its own touch-down, [phase, hoof u, hoof z, cannon degrees]: lands reaching forward, slides back
// under the body while it carries the weight (0..0.3), pushes off stretched, then folds and swings forward tucked up.
const FRONT_STRIDE = [[0, 7.5, 0, -22], [0.15, -0.5, 0, 2], [0.3, -8.5, 0, 28], [0.4, -11, 3, 62], [0.55, -4.5, 6.5, 100], [0.72, 3.5, 7, 80], [0.88, 10, 3, 2]];
const REAR_STRIDE = [[0, 8, 0, -24], [0.15, 0, 0, 4], [0.3, -8, 0, 34], [0.4, -12.5, 2.5, 62], [0.55, -10, 6.5, 80], [0.72, -1, 6.5, 30], [0.88, 7, 2.5, -22]];
// Footfalls of a gallop: rear hooves one after the other, the front ones, then all folded in the air.
const GALLOP_LEGS = { rl: 0, rr: 0.09, fr: 0.36, fl: 0.45 };
// Body over the stride, [phase, dz, cz, rz, rs, hu, hz]: rump low on landing, stretched long as the front reaches,
// chest low with the rump high on the front hooves, then gathered and highest in the air.
// The pitch stays small: a higher rump pokes above the back in the diagonal views.
// The head stays up and not too far forward, or the pale rump shows above it in the S view.
const GALLOP_BODY = [[0, 0, 0.6, -0.6, 0.3, 3, 0], [0.17, 0.2, 0.4, -0.3, 0, 3.3, -0.2], [0.33, -0.4, -0.4, -0.2, -0.6, 3.8, -0.3], [0.5, -0.6, -0.8, 0.3, -0.3, 3.5, -0.2], [0.67, 0.6, -0.1, 0.4, 0.3, 3, 0], [0.85, 2.2, 0.3, 0.1, 0.6, 2.6, 0]];

// Gallop (flee): n evenly spaced poses of one stride, plays in a loop. Needs sp.bones. Tail a little raised, ears flat.
function gallopFrames(n, ms) {
  return Array.from({ length: n }, (_, i) => {
    const t = i / n, [dz, cz, rz, rs, hu, hz] = cycle(GALLOP_BODY, t), feet = {};
    for (const [key, off] of Object.entries(GALLOP_LEGS)) {
      const [u, z, c] = cycle(key[0] === 'f' ? FRONT_STRIDE : REAR_STRIDE, t - off);
      feet[key] = { u, z: Math.max(0, z), c };
    }
    return [{ dz, cz, rz, rs, hu, hz, feet, tail: 0.25, earBack: 1 }, ms];
  });
}

// Death shared by every animal: hit flash, front legs buckle, the rump sinks, the head drops to the ground, held lying
// down with the legs folded under and the eyes shut. It stays in each direction's own view (lying on its side read
// badly from this camera: legs towards it look like short legs, legs away look like stubs).
function deathFrames(sp) {
  const rest = -(sp.hipZ - sp.body.rv[1]) + 0.5; // body height change that puts the belly on the ground
  const headDown = sp.head.rz + 1.5 - sp.head.z - rest; // head lowered relative to the chest, chin on the ground
  const fold = (f, r) => ({ fl: { du: f, lift: 0 }, fr: { du: f, lift: 0 }, rl: { du: r, lift: 0 }, rr: { du: r, lift: 0 } });
  return [
    [{ flash: true, hz: 0.5, hu: -0.5, ear: 1 }, 90],
    [{ cz: rest * 0.6, rz: 0, hz: -1, hu: 0.5, ear: 1, feet: fold(2.5, 0) }, 150],
    [{ cz: rest, rz: rest * 0.7, hz: headDown * 0.4, hu: 1, dead: true, feet: fold(3.5, 2) }, 140],
    [{ cz: rest, rz: rest, hz: headDown - 0.6, hu: 2, dead: true, feet: fold(3.5, 2.5) }, 140],
    [{ cz: rest, rz: rest, hz: headDown, hu: 2, dead: true, tail: -0.3, feet: fold(3.5, 2.5) }, 800],
  ];
}

function buildSprite(dir, sp, palette, anims) {
  writePalette(dir, palette);
  for (const d of Object.keys(DIRS)) for (const [anim, frames] of Object.entries(anims)) {
    const name = `${anim}_${d.toLowerCase()}`;
    writeAnim(dir, name, frames.map(([p, ms], i) => frame(sp, d, p, ms, `${name} f${i + 1}`)));
  }
  console.log(`ok ${sp.name}`);
}

module.exports = { buildSprite, gait, deathFrames, gallopFrames };
