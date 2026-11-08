// Isometric kit for work stations (sprites/stations, sprites/station_smithy): objects are modelled as solids and
// projected with the game's 2:1 tile (a 16x16x16 unit cube = one 32x32 tile), then outlined per piece.
//
// World axes: u runs screen right-down, v runs screen left-down, z is up; 1 unit = 1 px of height.
//   screen x = ox + u - v,  screen y = oy + (u + v) / 2 - z
// "Flat" axes for things seen side-on: a = (u - v)/√2 runs screen-horizontal, b = (u + v)/√2 runs toward the viewer.
// Light comes from the top-left: tops are lightest, faces looking down-left (+v) are lit, faces looking down-right
// (+u) are in shade. Shading uses 5-step ramps: 0 highlight, 1 top, 2 lit side, 3 shaded side, 4 deep shadow.
const path = require('path');
const { Canvas, hash } = require(path.join(__dirname, '..', 'tools', 'pixgen.js'));

const R2 = Math.SQRT2;
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
// light direction (toward the light) in u, v, z: from the screen's top-left
const LIGHT = norm([(0.35 - 0.5) / R2, (0.35 + 0.5) / R2, 0.85]);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------- signed distance solids, p = [u, v, z]
const box = (c, h, r = 0) => p => {
  const q = [0, 1, 2].map(i => Math.abs(p[i] - c[i]) - h[i] + r);
  return Math.hypot(...q.map(x => Math.max(x, 0))) + Math.min(Math.max(...q), 0) - r;
};
// vertical cylinder (circle in u, v), from z0 to z1; ry stretches it along v (ellipse) when given
const cyl = (cu, cv, r, z0, z1, ry = r) => p => {
  const d = Math.hypot(p[0] - cu, (p[1] - cv) * r / ry) - r, dz = Math.max(z0 - p[2], p[2] - z1);
  return Math.max(d, dz);
};
// vertical frustum: radius r0 at z0 to r1 at z1
const cone = (cu, cv, z0, z1, r0, r1) => p => {
  const t = clamp((p[2] - z0) / (z1 - z0), 0, 1), r = r0 + (r1 - r0) * t;
  return Math.max(Math.hypot(p[0] - cu, p[1] - cv) - r, z0 - p[2], p[2] - z1);
};
const ellipsoid = (c, r) => p => {
  const k = Math.hypot(...[0, 1, 2].map(i => (p[i] - c[i]) / r[i]));
  return (k - 1) * Math.min(...r);
};
// segment from A to B with radius r0 at A and r1 at B (logs, poles, handles, horns)
const rod = (A, B, r0, r1 = r0) => p => {
  const ab = [0, 1, 2].map(i => B[i] - A[i]), ap = [0, 1, 2].map(i => p[i] - A[i]);
  const t = clamp((ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2), 0, 1);
  return Math.hypot(...ap.map((x, i) => x - ab[i] * t)) - (r0 + (r1 - r0) * t);
};
const union = (...s) => p => Math.min(...s.map(f => f(p)));
const inter = (...s) => p => Math.max(...s.map(f => f(p)));
const sub = (a, ...b) => p => Math.max(a(p), ...b.map(f => -f(p)));
// a solid written in flat axes (a, b, z) around the point (cu, cv): the solid's p is [a, b, z]
const flat = (cu, cv, s) => p => { const du = p[0] - cu, dv = p[1] - cv; return s([(du - dv) / R2, (du + dv) / R2, p[2]]); };
// a solid written in axes turned by `deg` around z at (cu, cv)
const turn = (cu, cv, deg, s) => p => {
  const r = deg * Math.PI / 180, du = p[0] - cu, dv = p[1] - cv;
  return s([du * Math.cos(r) + dv * Math.sin(r), -du * Math.sin(r) + dv * Math.cos(r), p[2]]);
};
const toFlat = (u, v) => [(u - v) / R2, (u + v) / R2];
const fromFlat = (a, b) => [(b + a) / R2, (b - a) / R2];

// ---------------------------------------------------------------- scene
// Camera views: `view.yaw` (degrees) turns the object around (view.cu, view.cv) as the game's camera does when its yaw
// grows by that much (seen from above the object turns counter-clockwise: what was on the right goes to the back).
// Pieces are written in object space at yaw 0; the light stays at the screen's top-left, as the game's sun follows the
// camera. Materials get object-space u, v, a, b, face (textures stay on the object); `vface` is the face on screen.
class Scene {
  constructor(w, h, ox, oy, view = {}) {
    Object.assign(this, { w, h, ox, oy }); this.pieces = []; this.stamps = []; this.zTop = h;
    this.yaw = view.yaw || 0; this.cu = view.cu ?? 8; this.cv = view.cv ?? 8;
    const r = this.yaw * Math.PI / 180; this.cos = Math.cos(r); this.sin = Math.sin(r);
  }
  proj(u, v, z) { return [this.ox + u - v, this.oy + (u + v) / 2 - z]; }
  // object (u, v) turned by `sign` * yaw around the centre, in flat axes: sign 1 = object -> view, -1 = view -> object
  turnUV(u, v, sign) {
    const du = u - this.cu, dv = v - this.cv, a = (du - dv) / R2, b = (du + dv) / R2, s = this.sin * sign;
    const A = a * this.cos + b * s, B = -a * s + b * this.cos;
    return [this.cu + (B + A) / R2, this.cv + (B - A) / R2];
  }
  toView(p) { if (!this.yaw) return p; const [u, v] = this.turnUV(p[0], p[1], 1); return [u, v, p[2]]; }
  toObj(p) { if (!this.yaw) return p; const [u, v] = this.turnUV(p[0], p[1], -1); return [u, v, p[2]]; }
  // directions turn without the centre
  dirToObj(n) { if (!this.yaw) return n; const [u, v] = this.turnUV(this.cu + n[0], this.cv + n[1], -1); return [u - this.cu, v - this.cv, n[2]]; }
  // piece: { solids: [{ d: sdf, mat: ctx => key }], outline: key|null, rim: bool, bias: number, noShadow: bool }
  add(piece) {
    if (this.yaw) piece.solids = piece.solids.map(so => ({ d: p => so.d(this.toObj(p)), mat: so.mat }));
    this.pieces.push(Object.assign({ bias: 2, rim: true, casts: true, ao: 4 }, piece)); return piece;
  }
  // 2D pixels at screen (x, y) drawn with the depth of world point w = [u, v, z]; rows use '.' for empty.
  // A stamp does not turn with the view: use stampAt (it follows its anchor) or decal (painted on a solid).
  stamp(x, y, rows, w, opts = {}) { w = this.toView(w); this.stamps.push({ x, y, rows, depth: w[0] + w[1] + w[2] + (opts.bias || 0), outline: opts.outline }); }
  // the stamp's top-left placed so its (ax, ay) pixel lands on world point w (object space)
  stampAt(w, ax, ay, rows, opts) { const [x, y] = this.proj(...this.toView(w)); this.stamp(Math.floor(x) - ax, Math.floor(y) - ay, rows, w, opts); }
  // rows as a stamp at screen (x, y) of the yaw-0 view, painted onto `solid` (object space) along that view's rays, so
  // it turns with the object; '.' leaves the solid transparent. back(key, ctx) recolours pixels seen from behind
  // (return '.' to hide them). The piece casts no shadow, like a stamp.
  decal(x, y, rows, solid, opts = {}) {
    const ox = this.ox, oy = this.oy;
    const mat = ctx => {
      const sx = ox + ctx.u - ctx.v, sy = oy + (ctx.u + ctx.v) / 2 - ctx.z;
      const k = (rows[Math.floor(sy + 1e-6) - y] || '')[Math.floor(sx + 1e-6) - x] || '.';
      const behind = ctx.no[0] + ctx.no[1] < 0;               // faces away from the yaw-0 camera (which looks along -u -v)
      return behind && opts.back && k !== '.' ? opts.back(k, ctx) : k;
    };
    return this.add({ outline: opts.outline || null, bias: opts.bias ?? 2, rim: false, casts: false, noShadow: true, ao: 0, solids: [{ d: solid, mat }] });
  }

  // distance to the nearest solid of every piece that casts shadows
  near(q) {
    let m = 1e9;
    for (const pc of this.pieces) if (pc.casts) for (const so of pc.solids) { const d = so.d(q); if (d < m) m = d; }
    return m;
  }
  // sphere-traced toward the light; steps stay short because some solids only bound their distance
  occluded(p) {
    for (let s = 0.6; s < 18;) {
      const d = this.near([p[0] + LIGHT[0] * s, p[1] + LIGHT[1] * s, p[2] + LIGHT[2] * s]);
      if (d < 0) return true;
      s += Math.max(0.12, d * 0.7);
    }
    return false;
  }

  covered(p, reach) {
    for (let s = 0.5; s < reach;) {
      const d = this.near([p[0], p[1], p[2] + s]);
      if (d < 0) return true;
      s += Math.max(0.12, d * 0.7);
    }
    return false;
  }

  renderPiece(pc) {
    const { w, h } = this, hit = Array.from({ length: h }, () => Array(w).fill(null));
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const X = px + 0.5 - this.ox, Y = py + 0.5 - this.oy;
      const at = z => [Y + z + X / 2, Y + z - X / 2, z];
      let found = null, step = 0.05;
      for (let z = this.zTop; z > -2;) {                         // sphere tracing along the view ray (|dp| = √3 dz)
        const p = at(z); let m = 1e9;
        for (const so of pc.solids) { const d = so.d(p); if (d < 0) { found = { so, z }; break; } if (d < m) m = d; }
        if (found) break;
        step = Math.max(0.03, m * 0.6 / 1.732); z -= step;
      }
      if (!found) continue;
      let hi = found.z + step, lo = found.z;                     // hi outside, lo inside
      for (let i = 0; i < 12; i++) { const m = (hi + lo) / 2; if (found.so.d(at(m)) < 0) lo = m; else hi = m; }
      const p = at(lo), e = 0.04, d = found.so.d;
      const n = norm([0, 1, 2].map(i => { const a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; return d(a) - d(b); }));
      const L = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
      const face = n[2] > 0.7 ? 'top' : n[2] < -0.7 ? 'under' : n[1] > n[0] ? 'left' : 'right';
      let i = L >= 0.7 ? 1 : L >= 0.3 ? 2 : L >= -0.2 ? 3 : 4;
      const lifted = [p[0] + n[0] * 0.3, p[1] + n[1] * 0.3, p[2] + n[2] * 0.3];
      const shadow = !pc.noShadow && L > 0 && this.occluded(lifted);
      if (shadow) i = Math.min(4, i + 1);
      // overhang: something solid right above (within pc.ao units) darkens one step
      if (!shadow && pc.ao && n[2] > -0.5 && this.covered(lifted, pc.ao)) i = Math.min(4, i + 1);
      const po = this.toObj(p), no = this.dirToObj(n), [a, b] = toFlat(po[0], po[1]);
      const oface = no[2] > 0.7 ? 'top' : no[2] < -0.7 ? 'under' : no[1] > no[0] ? 'left' : 'right';
      hit[py][px] = { so: found.so, u: po[0], v: po[1], z: p[2], a, b, n, no, L, face: oface, vface: face, i, shadow, x: px, y: py, depth: p[0] + p[1] + p[2] };
    }
    // rim light: a top pixel just above a side pixel of the same piece is one step lighter
    const out = new Canvas(w, h), depth = Array.from({ length: h }, () => Array(w).fill(-1e9));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = hit[y][x]; if (!c) continue;
      const below = y + 1 < h ? hit[y + 1][x] : null;
      c.edge = !!(pc.rim && c.face === 'top' && below && below.face !== 'top' && below.so === c.so && Math.abs(below.depth - c.depth) < 3);
      if (c.edge) c.i = Math.max(0, c.i - 1);
      c.hit = hit;
      const k = c.so.mat(c);
      if (k && k !== '.') { out.px[y][x] = k; depth[y][x] = c.depth; }
    }
    if (pc.outline) {
      const src = out.px.map(r => r.slice());
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (src[y][x] !== '.') continue;
        let best = -1e9;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + dx, Y = y + dy;
          if (X >= 0 && Y >= 0 && X < w && Y < h && src[Y][X] !== '.') best = Math.max(best, depth[Y][X]);
        }
        if (best > -1e9) { out.px[y][x] = pc.outline; depth[y][x] = best + pc.bias; }
      }
    }
    return { out, depth };
  }

  render() {
    const { w, h } = this, c = new Canvas(w, h), zb = Array.from({ length: h }, () => Array(w).fill(-1e9));
    const put = (x, y, k, d) => { if (x < 0 || y < 0 || x >= w || y >= h || k === '.') return; if (d >= zb[y][x]) { zb[y][x] = d; c.px[y][x] = k; } };
    for (const pc of this.pieces) {
      const { out, depth } = this.renderPiece(pc);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (out.px[y][x] !== '.') put(x, y, out.px[y][x], depth[y][x]);
    }
    for (const s of this.stamps) {
      const k = s.rows.map(r => [...r]);
      if (s.outline) for (let j = -1; j <= k.length; j++) for (let i = -1; i <= (k[0] || []).length; i++) {
        const at = (I, J) => (J >= 0 && J < k.length && I >= 0 && I < k[J].length ? k[J][I] : '.');
        if (at(i, j) === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(i + dx, j + dy) !== '.')) put(s.x + i, s.y + j, s.outline, s.depth - 0.5);
      }
      k.forEach((r, j) => r.forEach((ch, i) => put(s.x + i, s.y + j, ch, s.depth)));
    }
    this.zbuf = zb;
    return c;
  }
}

// ---------------------------------------------------------------- materials
// ramp: 5 keys [highlight, top, lit side, shaded side, deep]; tex(ctx) -> step offset (or a key string)
const shade = (ramp, tex) => ctx => {
  const t = tex ? tex(ctx) : 0;
  if (typeof t === 'string') return t;
  return ramp[clamp(ctx.i + t, 0, ramp.length - 1)];
};
// wood: grain along `axis` ('u','v','z','a'), plank seams every `plank` units across it
const grain = (axis, plank = 0, seed = 0) => ctx => {
  const across = { u: ctx.v, v: ctx.u, z: ctx.face === 'top' ? ctx.a : ctx.z, a: ctx.z }[axis];
  const along = { u: ctx.u, v: ctx.v, z: ctx.z, a: ctx.a }[axis];
  if (plank && ((across % plank) + plank) % plank < 0.7) return 1;
  const r = hash(Math.floor(across * 1.6), Math.floor(along / 4), seed);
  return r < 0.12 ? 1 : 0;
};
// stone courses: bricks `bw` long and `bh` tall, mortar one step darker (or lighter on the lit side)
const bricks = (bw = 5, bh = 3, seed = 0) => ctx => {
  if (ctx.face === 'top') {
    const gx = Math.floor(ctx.u / bw), gy = Math.floor(ctx.v / bw);
    const mu = ((ctx.u % bw) + bw) % bw < 0.9, mv = ((ctx.v % bw) + bw) % bw < 0.9;
    if (mu || mv) return 1;
    return hash(gx, gy, seed) < 0.2 ? 1 : 0;
  }
  // joints run along the face: u on faces looking along ±v, v on faces looking along ±u (back faces too when turned)
  const along = (ctx.no ? Math.abs(ctx.no[0]) > Math.abs(ctx.no[1]) : ctx.face !== 'left') ? ctx.v : ctx.u, row = Math.floor(ctx.z / bh);
  const off = row % 2 ? bw / 2 : 0, cell = Math.floor((along + off) / bw);
  if (((ctx.z % bh) + bh) % bh < 0.95) return (ctx.vface || ctx.face) === 'left' ? -1 : 1;
  if (((along + off) % bw + bw) % bw < 0.95) return (ctx.vface || ctx.face) === 'left' ? -1 : 1;
  return hash(cell, row, seed) < 0.15 ? ((ctx.vface || ctx.face) === 'left' ? -1 : 1) : 0;
};

// ---------------------------------------------------------------- output helpers
// move pixels with emissive keys onto their own layer (the game's _e map); returns { main, glow }
function splitGlow(c, keys) {
  const glow = new Canvas(c.w, c.h), main = new Canvas(c.w, c.h);
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const k = c.px[y][x];
    if (keys.includes(k)) glow.px[y][x] = k; else main.px[y][x] = k;
  }
  return { main, glow };
}

module.exports = { Scene, LIGHT, box, cyl, cone, ellipsoid, rod, union, inter, sub, flat, turn, toFlat, fromFlat, shade, grain, bricks, splitGlow, clamp, hash, R2 };
