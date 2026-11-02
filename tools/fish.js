// Fish: small ambient animals for water, every species on the same 24x24 canvas (smaller than a 32x32 tile), pivot at
// the centre (12, 12). Used by sprites/fish_<species>/generate.js.
// Each fish is a 3D body (u forward, v to its right, z up): a spine that bends sideways as it swims, elliptic cross
// sections, and flat fins (tail, dorsal, anal, pectorals). The surface is sampled densely, projected with the same
// camera from above (ground depth x0.8, height x0.6), z-buffered and lit from the top-left, so one species
// definition gives all five directions. Anims: idle 4 (hovering: slow tail wave, fins paddle), move 4 (full S-wave).
// Palette keys every species defines:
//   A B C D body ramp (highlight, light, mid, dark), Y y belly (light, dark), F f fins (light, dark), K eye, O outline;
//   pattern keys are free (P p, Q q...), returned by species.pattern.
const { Canvas, writeAnim, writePalette } = require('./pixgen');

// fish are seen from higher up than the terrain's 2:1 (about 53 degrees), so their backs read from every direction
const W = 24, H = 24, OX = 12, OY = 12, FORE = 0.8, UP = 0.6;
const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };
const LIGHT = (() => { const l = [-0.55, -0.45, 0.75], m = Math.hypot(...l); return l.map(c => c / m); })();

// default body profile: tapered snout, widest at 35%, then easing down to a thin tail stem
const profile = t => t < 0.35 ? 0.12 + 0.88 * Math.pow(t / 0.35, 0.7) : 0.2 + 0.8 * Math.pow(Math.cos(Math.PI / 2 * (t - 0.35) / 0.65), 0.9);

function render(sp, dir, pose) {
  const [fx, fy] = DIRS[dir], rx = -fy, ry = fx;
  const c = new Canvas(W, H), zb = Array.from({ length: H }, () => Array(W).fill(-1e9));
  const toWorld = (u, v, z) => [u * fx + v * rx, u * fy + v * ry, z];
  const splat = (p, k) => {
    const [X, Y, Z] = toWorld(p[0], p[1], p[2]);
    const sx = OX + X, sy = OY + Y * FORE - Z * UP, d = Y * UP + Z * FORE;
    const x = Math.floor(sx), y = Math.floor(sy);
    if (x < 0 || y < 0 || x >= W || y >= H) throw `${sp.name} ${dir}: fish leaves the canvas at ${x},${y}`;
    if (d > zb[y][x]) { zb[y][x] = d; c.px[y][x] = k; }
    return [x, y, d];
  };
  const shade = (n, ramp) => {
    const [X, Y, Z] = toWorld(n[0], n[1], n[2]), m = Math.hypot(X, Y, Z) || 1;
    const s = (X * LIGHT[0] + Y * LIGHT[1] + Z * LIGHT[2]) / m;
    return ramp.length === 4 ? (s > 0.78 ? ramp[0] : s > 0.3 ? ramp[1] : s > -0.25 ? ramp[2] : ramp[3]) : (s > 0.1 ? ramp[0] : ramp[1]);
  };
  // fins are two-sided: flip the normal toward the camera before shading
  const finShade = (n, ramp = ['F', 'f']) => {
    const [, Y, Z] = toWorld(n[0], n[1], n[2]);
    return shade(Y * UP + Z * FORE < 0 ? n.map(a => -a) : n, ramp);
  };

  const L = sp.len, wave = t => pose.amp * (0.12 + t * t) * Math.sin(2 * Math.PI * 0.85 * t - pose.phase) - pose.amp * 0.12 * Math.sin(-pose.phase);
  const spine = t => [L * (0.5 - t) + sp.tail[0] / 2, wave(t), pose.bob || 0];
  const frame = t => { // forward F and right R in the u-v plane at t
    const e = 0.01, a = spine(Math.max(0, t - e)), b = spine(Math.min(1, t + e));
    const du = a[0] - b[0], dv = a[1] - b[1], m = Math.hypot(du, dv);
    return [[du / m, dv / m, 0], [-dv / m, du / m, 0]];
  };
  const add = (p, ...terms) => terms.reduce((q, [vec, s]) => q.map((a, i) => a + vec[i] * s), p);
  const Z = [0, 0, 1];
  const rv = t => sp.width * (sp.profileV || profile)(t), rz = t => sp.height * (sp.profileZ || profile)(t);

  // body
  const nt = Math.ceil(L * 10), nth = 64;
  for (let i = 0; i <= nt; i++) {
    const t = i / nt, P = spine(t), [F, R] = frame(t);
    const a = rv(t), b = rz(t), slope = (rv(Math.min(1, t + 0.01)) - rv(Math.max(0, t - 0.01))) / 0.02 / L;
    for (let j = 0; j < nth; j++) {
      const th = j / nth * 2 * Math.PI, cs = Math.cos(th), sn = Math.sin(th);
      const p = add(P, [R, a * cs], [Z, b * sn]);
      const n = add([0, 0, 0], [R, cs / Math.max(a, 0.3)], [Z, sn / Math.max(b, 0.3)], [F, slope * 1.5]);
      let k = sn < -0.35 ? shade(n, ['Y', 'Y', 'y', 'y']) : shade(n, ['A', 'B', 'C', 'D']);
      const pat = sp.pattern && sp.pattern(t, th, i, j);
      if (pat) k = shade(n, pat);
      splat(p, k);
    }
  }

  // tail fin: a fan behind the tail stem, tilted most of the way flat (stylised) so it reads from above as well as from the side
  const [Ft, Rt] = frame(1), P1 = spine(1), spread = add([0, 0, 0], [Rt, 0.85], [Z, 0.53]), tn = add([0, 0, 0], [Z, 0.85], [Rt, -0.53]), tl = sp.tail[0], th = sp.tail[1], fork = sp.tail[2] || 0;
  for (let a = 0; a <= 1; a += 0.02) for (let h = -1; h <= 1; h += 0.02) {
    const half = th * (0.25 + 0.75 * a);
    if (Math.abs(h) * th > half) continue;
    if (fork && a > 1 - fork && Math.abs(h) * th < half * (a - (1 - fork)) / fork) continue;
    splat(add(P1, [Ft, -a * tl], [spread, h * th]), finShade(tn));
  }
  // dorsal and anal fins: thin plates along the back / belly, peaking near their front, in the body's dark tones
  // (seen from above they are a ridge on the back, not a stripe of fin colour)
  const plate = ([t0, t1, hgt], down) => {
    for (let t = t0; t <= t1; t += 0.01) {
      const P = spine(t), [, R] = frame(t), s = (t - t0) / (t1 - t0), top = hgt * Math.min(1, s * 4) * (1 - s * 0.7);
      for (let h = 0; h <= top; h += 0.1) splat(add(P, [Z, (down ? -1 : 1) * (rz(t) * 0.92 + h)]), finShade(R, ['C', 'D']));
    }
  };
  if (sp.dorsal) plate(sp.dorsal, false);
  if (sp.anal) plate(sp.anal, true);
  // pectoral fins: small paddles behind the gills, sweeping out and back; flap = 0..1 how far they open
  if (sp.pectoral) {
    const [t0, size] = sp.pectoral, P = spine(t0), [F, R] = frame(t0);
    for (const side of [-1, 1]) {
      const open = 0.35 + 0.65 * (pose.flap ?? 0.5), base = add(P, [R, side * rv(t0) * 0.9], [Z, -rz(t0) * 0.35]);
      const out = add([0, 0, 0], [F, -0.75], [R, side * open], [Z, -0.25]);
      for (let a = 0; a <= 1; a += 0.04) for (let w = -0.5; w <= 0.5; w += 0.1)
        splat(add(base, [out, a * size], [F, w * (1 - a) * 1.2]), finShade(Z));
    }
  }
  // whiskers (catfish): from the snout corners, out and slightly forward, drooping
  if (sp.barbels) {
    const P = spine(0.03), [F, R] = frame(0.03);
    for (const side of [-1, 1]) for (let a = 0; a <= 1; a += 0.03)
      splat(add(P, [R, side * (rv(0.03) * 0.7 + a * sp.barbels * 0.75)], [F, a * sp.barbels * 0.35], [Z, -rz(0.03) * 0.4 - a]), 'f');
  }
  // eyes: drawn only where the eye point is the front-most surface
  for (const side of [-1, 1]) {
    const t = sp.eye[0], P = spine(t), [, R] = frame(t), up = sp.eye[1];
    const p = add(P, [R, side * rv(t) * Math.cos(up) * 1.02], [Z, rz(t) * Math.sin(up) * 1.02]);
    const [X, Y, Zw] = toWorld(...p), x = Math.floor(OX + X), y = Math.floor(OY + Y * FORE - Zw * UP), d = Y * UP + Zw * FORE;
    if (d >= zb[y][x] - 0.35) c.px[y][x] = 'K';
  }
  c.outline('O');
  return c;
}

const IDLE = [{ amp: 0.6, phase: 0, flap: 1, bob: 0 }, { amp: 0.6, phase: Math.PI / 2, flap: 0.5, bob: 0.4 },
  { amp: 0.6, phase: Math.PI, flap: 0, bob: 0.4 }, { amp: 0.6, phase: 3 * Math.PI / 2, flap: 0.5, bob: 0 }];
const MOVE = [0, 1, 2, 3].map(i => ({ amp: 1.8, phase: i * Math.PI / 2, flap: 0.1, bob: 0 }));

function build(dir, sp, palette) {
  writePalette(dir, palette);
  for (const d of Object.keys(DIRS)) {
    writeAnim(dir, `idle_${d.toLowerCase()}`, IDLE.map(p => ({ ms: 220, canvas: render(sp, d, p) })));
    writeAnim(dir, `move_${d.toLowerCase()}`, MOVE.map(p => ({ ms: 110, canvas: render(sp, d, p) })));
  }
  console.log(`ok ${sp.name}`);
}

module.exports = { build, profile };
