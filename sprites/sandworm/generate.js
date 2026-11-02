// Desert sandworm: big burrowing enemy. Its head column stands about 50 px out of the sand (the player is 18 px tall),
// 18 px thick. Canvas 128x128 for every frame and direction, pivot (56, 84) = the hole it comes out of, on the ground.
// W, SW, NW: flip around the pivot.
// Built in 3D like sprites/scorpion: the body is a tube of balls along a spine (u forward, v to its right, z up), ringed
// plates with a row of dorsal spikes, a three-jawed mouth at the head. Everything below z = 0 is cut by the sand, and the
// sand itself is a heightfield (mounds, rims around the holes, the trail of the burrow) shaded with the same top-left
// light, so the hidden worm reads as a lump that breathes and moves.
// Anims (underground): mound 4 (lump at rest), burrow 4 (lump moving with its trail), breach 4 (back arching out while it
// swims). Head out: emerge 5, idle 4, attack 4 (rear, lunge, bite, recover), submerge 5, death 5 (held last frame).
// emerge starts and submerge ends on the mound, so mound -> emerge -> idle/attack -> submerge -> mound chains cleanly.
// Run: node sprites/sandworm/generate.js   (then .\tools\build.ps1 -Sprite sandworm)
const { Canvas, writeAnim, writePalette, hash } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 128, H = 128, OX = 56, OY = 84, FORE = 0.5, R = 9, SEG = 6;

writePalette(DIR, {
  // plates: gloss / light / mid / dark (rust to plum, so it reads on the pale sand), belly: light / mid / dark
  A: 'f0b080', B: 'c87a5a', C: '945050', D: '5e3040', F: 'f4c49a', G: 'd09070', H: '9a5a52',
  // mouth: flesh light / dark, throat; teeth light / shade; outline
  M: 'ff7a6a', m: 'c03c50', t: '4a1028', W: 'fff4dc', w: 'd8c8a8', O: '24101c',
  // sand (b = the desert tile's top): highlight / flat / shade 1-3 / hole; translucent ground shadow
  a: 'fdedbc', b: 'f4dd9c', c: 'e6c27c', d: 'cea566', e: 'a8794a', f: '6e4a2c', Z: '3a1e1460',
});
const PLATE = ['A', 'B', 'C', 'D'], BELLY = ['F', 'F', 'G', 'H'], SPIKE = ['C', 'C', 'D', 'D'];
const WORM_KEYS = 'ABCDFGHMmtWwO';

const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };

// ---- vectors ----
const V = (u, v, z) => ({ u, v, z });
const add = (a, b) => V(a.u + b.u, a.v + b.v, a.z + b.z), sub = (a, b) => V(a.u - b.u, a.v - b.v, a.z - b.z);
const mul = (a, k) => V(a.u * k, a.v * k, a.z * k), dot = (a, b) => a.u * b.u + a.v * b.v + a.z * b.z;
const len = a => Math.hypot(a.u, a.v, a.z), unit = a => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => V(a.v * b.z - a.z * b.v, a.z * b.u - a.u * b.z, a.u * b.v - a.v * b.u);
const rad = d => d * Math.PI / 180;

// ---- spines: polylines from the tail (deep underground) to the head ----

// Standing worm: straight up from (0, 0, z0 - 48) to (0, 0, z0), then segments of SEG at absolute angles in the u-z plane
// (90 = up, 0 = forward, negative = diving), the head leaning sideways by sway at the end.
function chain(p) {
  const pts = [], z0 = p.z0;
  for (let z = z0 - 48; z < z0; z += 2) pts.push(V(0, 0, z));
  let q = V(0, 0, z0);
  pts.push(q);
  p.angles.forEach((a, i) => {
    for (let k = 1; k <= 3; k++) {
      const t = (i + k / 3) / p.angles.length;
      q = V(q.u + SEG / 3 * Math.cos(rad(a)), (p.sway || 0) * t * t, q.z + SEG / 3 * Math.sin(rad(a)));
      pts.push(q);
    }
  });
  return pts;
}

// Swimming worm: a travelling wave along u, both ends pulled deep under the sand so only humps break the surface.
function wave(p) {
  const pts = [];
  for (let u = -44; u <= 34; u += 1) {
    const edge = Math.max(0, Math.abs(u + 5) - 26) / 8;
    pts.push(V(u, 1.5 * Math.sin(u * 0.15), 11 * Math.cos(2 * Math.PI * (u + p.phase) / 56) - 3 - 30 * edge * edge));
  }
  return pts;
}

// ---- model: balls { c, r, ramp, group, seam, N (dorsal), flat (no shading) } ----

function model(p) {
  const out = [], ball = (c, r, ramp, group, extra = {}) => out.push({ c, r, ramp, group, ...extra });
  if (!p.angles && p.phase == null) return { balls: out, pts: [] };
  const pts = p.angles ? chain(p) : wave(p);
  // arc length from the head
  const sAt = [0];
  for (let i = 1; i < pts.length; i++) sAt.push(sAt[i - 1] + len(sub(pts[i], pts[i - 1])));
  const total = sAt[sAt.length - 1], head = !!p.angles;
  const end = pts[pts.length - 1], T = unit(sub(end, pts[pts.length - 3]));
  // the tube stops short of the mouth so the mouth disc is not buried in the last ball
  const stop = head ? total - R * 0.85 : total;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = unit(sub(b, a)), N = unit(V(-d.z, 0, d.u));
    const n = Math.max(1, Math.ceil(len(sub(b, a)) / 0.6));
    for (let k = 0; k < n; k++) {
      const s = sAt[i - 1] + (sAt[i] - sAt[i - 1]) * k / n;
      if (s > stop) break;
      const c = add(a, mul(sub(b, a), k / n)), fromHead = total - s, q = (fromHead / 5) % 1;
      const r = (R + 1.8 * Math.max(0, 1 - fromHead / 14)) * (0.93 + 0.07 * Math.sin(Math.PI * q));
      if (c.z < -r - 1) continue;
      ball(c, r, PLATE, 'body', { seam: q < 0.16, N });
      // one dorsal spike per plate, swept back toward the tail
      if (Math.abs(q - 0.55) < 0.06 && fromHead > 4) {
        ball(add(c, mul(N, r - 0.3)), 2, SPIKE, 'body', { N });
        ball(add(add(c, mul(N, r + 1.4)), mul(d, -0.9)), 1.1, SPIKE, 'body', { N });
        ball(add(add(c, mul(N, r + 2.6)), mul(d, -1.8)), 0.6, SPIKE, 'body', { N });
      }
    }
  }
  if (head) {
    // mouth frame: T out of the mouth, N dorsal, B to the side
    const N0 = unit(V(-T.z, 0, T.u));
    const B = unit(cross(T, N0)), E = end;
    const around = (ang, k) => add(mul(N0, Math.cos(ang) * k), mul(B, Math.sin(ang) * k));
    // lip: a ring of plate balls around the opening
    for (let i = 0; i < 22; i++) ball(add(add(E, around(i / 22 * 2 * Math.PI, R - 1)), mul(T, -0.6)), 2.8, PLATE, 'head', { N: unit(around(i / 20 * 2 * Math.PI, 1)) });
    // mouth disc: throat, flesh, a ring of teeth, flesh again
    const disc = (rr, n, r, k) => { for (let i = 0; i < n; i++) ball(add(add(E, around((i + 0.5) / n * 2 * Math.PI, rr)), mul(T, -0.2)), r, [k, k, k, k], 'mouth', { flat: true }); };
    disc(0, 1, 3, 't'); disc(2.6, 9, 1.6, 't'); disc(4.4, 13, 1.3, 'm'); disc(6.4, 16, 1.3, 'M'); disc(5.6, 12, 0.9, 'W');
    // three hooked jaws (dorsal, lower left, lower right) opening like petals, teeth on their inner side
    const open = p.open || 0;
    for (let j = 0; j < 3; j++) {
      const ang = j * 2 * Math.PI / 3, radial = around(ang, 1);
      const a1 = rad(-35 + open * 115), a2 = a1 - rad(32);
      const dir = (a) => add(mul(T, Math.cos(a)), mul(radial, Math.sin(a)));
      const inner = (a) => add(mul(T, Math.sin(a)), mul(radial, -Math.cos(a)));
      const p0 = add(E, mul(radial, R - 2)), p1 = add(p0, mul(dir(a1), 6.5)), p2 = add(p1, mul(dir(a2), 6));
      const seg = (from, to, r0, r1, a) => {
        for (let k = 0; k <= 8; k++) {
          const c = add(from, mul(sub(to, from), k / 8)), r = r0 + (r1 - r0) * k / 8;
          ball(c, r, PLATE, `jaw${j}`, { N: radial });
          if (k % 2 === 1) ball(add(c, mul(inner(a), r * 0.9)), 1, ['W', 'W', 'w', 'w'], `jaw${j}`, { N: radial });
        }
      };
      seg(p0, p1, 3.6, 2.6, a1); seg(p1, p2, 2.6, 0.8, a2);
    }
  }
  return { balls: out, pts, tip: add(end, mul(T, 6)) };
}

// ---- sand: heightfield features ----

// smooth value noise for lumpy sand
function noise(u, v, s) {
  const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, sm = t => t * t * (3 - 2 * t);
  const h = (x, y) => hash(x, y, s);
  const a = h(iu, iv) + (h(iu + 1, iv) - h(iu, iv)) * sm(fu), b = h(iu, iv + 1) + (h(iu + 1, iv + 1) - h(iu, iv + 1)) * sm(fu);
  return a + (b - a) * sm(fv);
}

// features: { bump: [u, v, height, radius u, radius v] }, rims and holes come from where the spine crosses the ground
function sandField(p, pts) {
  const bumps = (p.sand || []).slice(), holes = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if ((a.z < 0) !== (b.z < 0)) {
      const t = a.z / (a.z - b.z), c = add(a, mul(sub(b, a), t)), d = unit(sub(b, a));
      // a slanted body cuts a longer hole along its direction
      const stretch = 1 / Math.max(0.45, Math.abs(d.z)), hl = Math.hypot(d.u, d.v);
      holes.push({ u: c.u, v: c.v, R: R + 0.4, du: hl > 1e-6 ? d.u / hl : 1, dv: hl > 1e-6 ? d.v / hl : 0, st: stretch });
    }
  }
  const holeDist = (u, v, h) => {
    const x = u - h.u, y = v - h.v, along = x * h.du + y * h.dv, across = -x * h.dv + y * h.du;
    return Math.hypot(along / h.st, across) - h.R;
  };
  const height = (u, v) => {
    let z = 0;
    for (const [bu, bv, bh, su, sv] of bumps) z += bh * Math.exp(-(((u - bu) / su) ** 2) - ((v - bv) / sv) ** 2);
    for (const h of holes) { const d = holeDist(u, v, h); if (d > -1) z += (p.rim ?? 3.2) * Math.exp(-(((d - 1.6) / 2.2) ** 2)); }
    return z > 0.2 ? z * (0.85 + 0.3 * noise(u * 0.35, v * 0.35, p.seed || 1)) : z;
  };
  const inHole = (u, v) => holes.some(h => holeDist(u, v, h) < 0);
  return { height, inHole, holes, bumps };
}

// ---- render ----

function frame(f) {
  const [fx, fy] = f;
  const gx = V(fx, -fy, 0), gy = V(fy, fx, 0), up = add(mul(gy, -0.5), V(0, 0, 0.87)), toward = add(mul(gy, 0.87), V(0, 0, 0.5));
  const L = unit(add(add(mul(gx, -0.55), mul(gy, -0.45)), V(0, 0, 0.7)));
  const project = (q) => {
    const x = q.u * fx - q.v * fy, y = q.u * fy + q.v * fx;
    return { sx: OX + x, sy: OY + y * FORE - q.z, depth: y * 0.87 + q.z * 0.5 };
  };
  return { gx, gy, up, toward, L, project };
}

function render(p, f) {
  const F = frame(f), { balls, pts, tip } = model(p), sand = sandField(p, pts);
  // worm candidates per pixel, cut by the ground
  const cand = Array.from({ length: H }, () => Array.from({ length: W }, () => []));
  for (const b of balls) {
    const q = F.project(b.c), ry = b.r;
    for (let y = Math.floor(q.sy - ry - 1); y <= q.sy + ry + 1; y++) for (let x = Math.floor(q.sx - b.r - 1); x <= q.sx + b.r + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const nx = (x + 0.5 - q.sx) / b.r, ny = (y + 0.5 - q.sy) / ry, d = nx * nx + ny * ny;
      if (d > 1 && !(b.r < 1 && Math.abs(x + 0.5 - q.sx) <= 0.5 && Math.abs(y + 0.5 - q.sy) <= 0.5)) continue;
      const sq = Math.sqrt(Math.max(0, 1 - d));
      const o = add(add(mul(F.gx, nx), mul(F.up, -ny)), mul(F.toward, sq));
      if (b.c.z + b.r * o.z < -0.3) continue; // under the sand
      cand[y][x].push({ b, depth: q.depth + b.r * sq, o, d });
    }
  }
  const c = new Canvas(W, H), own = Array.from({ length: H }, () => Array(W).fill(null));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const hs = cand[y][x]; if (!hs.length) continue;
    const front = hs.reduce((m, h) => h.depth > m.depth ? h : m);
    const h = hs.filter(k => k.b.group === front.b.group && k.depth > front.depth - 1.5).reduce((m, k) => k.d < m.d ? k : m);
    let ramp = h.b.ramp;
    if (ramp === PLATE && h.b.group === 'body' && h.b.N && dot(h.o, h.b.N) < -0.4) ramp = BELLY;
    const l = dot(unit(h.o), F.L);
    let i = h.b.flat ? 0 : l > 0.62 ? 0 : l > 0.2 ? 1 : l > -0.3 ? 2 : 3;
    if (h.b.seam && h.d < 0.85 && ramp !== SPIKE) i = i < 2 ? 2 : 3;
    c.set(x, y, ramp[i]);
    own[y][x] = { group: h.b.group, depth: front.depth };
  }
  // sand heightfield, z-buffered against the worm
  const sz = Array.from({ length: H }, () => Array(W).fill(-1e9)), b0 = F.L.z;
  const region = [...sand.bumps.map(([u, v, , su, sv]) => [u, v, su * 2 + 2, sv * 2 + 2]), ...sand.holes.map(h => [h.u, h.v, R * 2.4 * h.st, R * 2.4])];
  for (const [cu, cv, ru, rv] of region) {
    for (let u = cu - ru; u <= cu + ru; u += 0.35) for (let v = cv - rv; v <= cv + rv; v += 0.35) {
      const hole = sand.inHole(u, v), z = hole ? 0 : sand.height(u, v);
      if (!hole && z < 0.35) continue;
      const q = F.project(V(u, v, z)), x = Math.floor(q.sx), y = Math.floor(q.sy);
      if (x < 0 || y < 0 || x >= W || y >= H || q.depth <= sz[y][x]) continue;
      sz[y][x] = q.depth;
      if (own[y][x] && own[y][x].group !== 'sand' && own[y][x].depth > q.depth) continue;
      let k;
      if (hole) k = sand.holes.some(hh => { const x2 = u - hh.u, y2 = v - hh.v; return Math.hypot(x2, y2) < hh.R - 1.5; }) ? 'f' : 'e';
      else {
        const e = 0.4, dx = (sand.height(u + F.gx.u * e, v + F.gx.v * e) - sand.height(u - F.gx.u * e, v - F.gx.v * e)) / (2 * e);
        const dy = (sand.height(u + F.gy.u * e, v + F.gy.v * e) - sand.height(u - F.gy.u * e, v - F.gy.v * e)) / (2 * e);
        const n = unit(V(-dx, -dy, 1)), l = (-0.55 * n.u - 0.45 * n.v + 0.7 * n.z) / Math.hypot(0.55, 0.45, 0.7) - b0;
        k = l > 0.06 ? 'a' : l > -0.05 ? 'b' : l > -0.16 ? 'c' : l > -0.32 ? 'd' : 'e';
        // scattered darker grains on disturbed sand
        if (z > 1.2 && hash(Math.round(u * 1.3), Math.round(v * 1.3), p.seed || 1) < 0.05) k = k === 'a' || k === 'b' ? 'c' : 'd';
      }
      c.px[y][x] = k;
      own[y][x] = { group: 'sand', depth: q.depth };
    }
  }
  // inner outline where a part passes in front of another
  const lines = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = own[y][x]; if (!o) continue;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const q = own[ny]?.[nx];
      if (q && q.group !== o.group && q.depth > o.depth + 0.8 && !(o.group === 'mouth' || q.group === 'mouth' && o.group === 'head')) {
        if (o.group === 'sand' || q.group !== 'sand') { lines.push([x, y]); break; }
      }
    }
  }
  for (const [x, y] of lines) c.set(x, y, 'O');
  c.outline('O', WORM_KEYS);
  // cast shadow toward the bottom right on the bare ground
  for (const b of balls) {
    if (b.c.z < 0 || b.r < 1.5) continue;
    const q = F.project(V(b.c.u, b.c.v, 0)), sx = q.sx + b.c.z * 0.5, sy = q.sy + b.c.z * 0.25;
    for (let y = Math.floor(sy - b.r); y <= sy + b.r; y++) for (let x = Math.floor(sx - b.r); x <= sx + b.r; x++) {
      const dx = (x + 0.5 - sx) / b.r, dy = (y + 0.5 - sy) / (b.r * 0.55);
      if (dx * dx + dy * dy <= 1) c.under(x, y, 'Z');
    }
  }
  // flying sand: [u, v, z, size]
  for (const [u, v, z, s, k] of p.grains || []) {
    const q = F.project(V(u, v, z)), x = Math.floor(q.sx), y = Math.floor(q.sy);
    c.set(x, y, k); if (s > 1) { c.set(x + 1, y, k); c.set(x, y - 1, 'b'); c.set(x + 1, y - 1, k); }
  }
  return { c, tip };
}

// ---- sand spray ----

// n grains thrown from (u, v, z) at time t (0 = launch): spread across, up = launch speed, fall pulls them down
function spray(u, v, z, n, t, seed, spread = 10, up = 16, fwd = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = hash(i, 1, seed) * 2 * Math.PI, sp = spread * (0.4 + 0.6 * hash(i, 2, seed)), vu = up * (0.5 + 0.5 * hash(i, 3, seed));
    const gz = z + vu * t - 14 * t * t;
    if (gz < 0) continue;
    out.push([u + (Math.cos(a) * sp + fwd) * t, v + Math.sin(a) * sp * t, gz, hash(i, 4, seed) < 0.3 ? 2 : 1, hash(i, 5, seed) < 0.5 ? 'd' : 'e']);
  }
  return out;
}

// ---- animations: [pose, ms] ----

// the lump over the hidden worm: main dome + lumps around it
const lump = (k, extra = []) => [[0, 0, 6 + k, 11.5, 10.5], [-4, 5, 2 * k, 5, 5], [5, -4, 1.6 * (1 - k), 5, 5], [-6, -5, 1.2, 4, 4], ...extra];
const IDLE = { z0: 24, angles: [80, 70, 55, 35, 10, -10], open: 0.5 };
const ANIMS = {
  mound: [0, 1, 2, 3].map(i => [{ sand: lump([0, 0.5, 1, 0.5][i]), grains: i === 2 ? [[-4, -6, 4, 1, 'd'], [5, 4, 3, 1, 'e']] : [] }, [320, 220, 320, 220][i]]),
  burrow: [0, 1, 2, 3].map(i => {
    const ph = i * Math.PI / 2, trail = [];
    for (let u = -8; u >= -44; u -= 3) trail.push([u, 2.6 * Math.sin(u * 0.2 + ph), 4 * Math.exp(u / 26), 3.4, 4.2]);
    return [{ sand: [[3, 0, 6.5 + 0.7 * Math.sin(ph), 11, 9.5], [11, 0, 2, 5, 7], ...trail], seed: 1 + (i % 2),
      grains: [[12 + i, -4 + 2 * (i % 2), 2 + (i % 3), 1, 'd'], [11, 5 - i, 3 - (i % 2), 1, 'e'], [8 - i, -7, 1 + i % 2, 1, 'd']] }, 130];
  }),
  breach: [0, 1, 2, 3].map(i => [{ phase: i * 14, rim: 2.6, sand: [[30, 0, 4, 6, 6], [36, 0, 2, 4, 5]], seed: 3,
    grains: spray(30, 0, 3, 6, 0.4 + 0.15 * i, 10 + i, 8, 10, 6) }, 130]),
  emerge: [
    [{ sand: lump(1, [[0, 0, 2.5, 4, 4]]), seed: 2, grains: spray(0, 0, 4, 6, 0.3, 1, 8, 8) }, 260],                     // swells
    [{ z0: -30, angles: [90, 90, 90, 90, 90, 90], open: 0, sand: [[0, 0, 3, 10, 10]], rim: 4, grains: spray(0, 0, 2, 26, 0.45, 2, 16, 22) }, 90],  // the jaws break out
    [{ z0: -8, angles: [90, 90, 88, 85, 82, 80], open: 0.1, rim: 4, grains: spray(0, 0, 2, 30, 0.9, 2, 16, 22) }, 110],
    [{ z0: 22, angles: [95, 92, 85, 72, 55, 30], open: 1, grains: spray(0, 0, 2, 24, 1.35, 2, 16, 22) }, 260],              // rises and roars
    [{ ...IDLE, grains: spray(0, 0, 2, 14, 1.65, 2, 16, 22) }, 200],
  ],
  idle: [
    [IDLE, 260],
    [{ z0: 24.5, angles: [81, 71, 56, 36, 12, -8], open: 0.62, sway: 1 }, 220],
    [{ z0: 25, angles: [82, 72, 58, 38, 14, -6], open: 0.72, sway: 1.5 }, 260],
    [{ z0: 24.5, angles: [81, 71, 56, 36, 11, -9], open: 0.58, sway: 0.5 }, 220],
  ],
  attack: [
    [{ z0: 26, angles: [100, 105, 100, 88, 72, 50], open: 0.7 }, 300],                                       // rears back, jaws open
    [{ z0: 16, angles: [62, 48, 32, 12, -15, -35], open: 1 }, 70],                                         // lunge
    [{ z0: 10, angles: [52, 32, 12, -8, -28, -45], open: 0, grains: spray(30, 0, 2, 22, 0.35, 5, 12, 14, 4) }, 160], // bite: jaws snap at the ground
    [{ z0: 20, angles: [86, 76, 62, 42, 20, -2], open: 0.4, grains: spray(30, 0, 2, 16, 0.75, 5, 12, 14, 4) }, 240], // recover
  ],
  submerge: [
    [{ z0: 26, angles: [92, 90, 84, 76, 66, 55], open: 0.1 }, 200],                                         // closes up
    [{ z0: -2, angles: [90, 90, 90, 92, 95, 98], open: 0, rim: 4 }, 110],                                    // drops
    [{ z0: -20, angles: [90, 90, 90, 90, 92, 94], open: 0, rim: 4.4, grains: spray(0, 0, 2, 22, 0.4, 7, 14, 16) }, 110],
    [{ z0: -33, angles: [90, 90, 90, 90, 90, 90], open: 0, sand: [[0, 0, 3, 10, 10]], rim: 4.6, grains: spray(0, 0, 2, 22, 0.85, 7, 14, 16) }, 140],
    [{ sand: lump(0.6, [[0, 0, 1.5, 5, 5]]), seed: 2, grains: spray(0, 0, 2, 10, 1.25, 7, 14, 16) }, 260],   // sand settles back
  ],
  death: [
    [{ z0: 24, angles: [100, 110, 116, 122, 126, 130], open: 1 }, 160],                                     // hit: thrown back
    [{ z0: 22, angles: [86, 80, 70, 58, 46, 36], open: 0.8, sway: 3 }, 220],                                // sways
    [{ z0: 10, angles: [58, 46, 34, 24, 14, 6], open: 0.6, sway: 3 }, 160],                                 // topples
    [{ z0: 0, angles: [55, 18, 0, -4, 0, 0, 0], open: 0.5, sway: 2, grains: spray(26, 0, 2, 26, 0.4, 9, 18, 14) }, 180], // crashes
    [{ z0: -1, angles: [55, 18, 0, -4, 0, 0, 0], open: 0.7, sway: 2, sand: [[14, -9, 2, 10, 3], [14, 9, 2, 10, 3], [30, 0, 2.2, 6, 10]] }, 1000], // lies still
  ],
};

const only = process.argv.slice(2);
const bbox = {};
for (const [dir, f] of Object.entries(DIRS))
  for (const [anim, frames] of Object.entries(ANIMS)) {
    const name = `${anim}_${dir.toLowerCase()}`;
    if (only.length && !only.includes(anim) && !only.includes(name)) continue;
    const out = frames.map(([pose, ms]) => ({ ms, canvas: render(pose, f).c }));
    for (const { canvas } of out) canvas.rows().forEach((r, y) => [...r].forEach((k, x) => {
      if (k === '.') return;
      const b = bbox[name] = bbox[name] || [W, H, -1, -1];
      b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
    }));
    writeAnim(DIR, name, out);
  }
const edge = Object.entries(bbox).filter(([, b]) => b[0] === 0 || b[1] === 0 || b[2] === W - 1 || b[3] === H - 1);
console.log(edge.length ? `touches the canvas edge: ${edge.map(([n, b]) => `${n} ${b}`).join(', ')}` : 'ok', JSON.stringify(Object.values(bbox).reduce((m, b) => [Math.min(m[0], b[0]), Math.min(m[1], b[1]), Math.max(m[2], b[2]), Math.max(m[3], b[3])], [W, H, 0, 0])));
