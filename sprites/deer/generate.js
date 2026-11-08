// Deer (stag), from the user's hand-drawn references in this folder: deer_s_idle, deer_se_idle and deer_sw_running
// (SW is the flip of SE). Flat colours with coloured outlines: brown chest and neck, tan rump and legs, cream face,
// big antlers, closed-eye line. Canvas 50x50 like the references, pivot at (24, 45) = the ground under the body.
// Body, neck, tail and legs are built in 3D (u forward, v to its right, z up) and projected with the terrain's 2:1
// camera, so one pose reaches all five views; each part is filled flat and outlined in its own colour, the nearer
// part outlining itself where it overlaps a farther one. Legs are two bones with a knee found by IK (front knees bend
// forward, rear hocks backward), so they fold instead of stretching.
// Heads: upright heads are hand-drawn stamps (S and SE copied from the references, E, NE and N drawn to match);
// a lowered head (grazing, death) is built in 3D with the same colours so it can pitch down in every view.
// Anims: idle 4, eat 4 (lowers the head, tears, chews), run 4 (gallop, tail up), death 5 (hit, buckle, collapse,
// head drops, held; play once).
// Run: node sprites/deer/generate.js   (then .\tools\build.ps1 -Sprite deer)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname, SIZE = 50, CX = 24, GY = 45, FORE = 0.5;

writePalette(DIR, {
  // antlers: outline, fill
  A: '714e3a', B: 'b58262',
  // chest and neck: outline, fill, throat patch
  C: '74482d', I: 'b47a3d', J: '995d4d',
  // tan coat (rump, legs, head): fill, far-leg fill, outline, lower outline
  D: 'ecad56', d: 'cf9449', N: '916645', T: '6c4327',
  // head: outline, ear inside, ear outline, cream face, muzzle outline, eyes and nose
  M: '8d5e3d', E: 'a1725f', P: '996d44', F: 'f8e99b', Q: '885b3f', G: '3f2d07',
  // hooves: outline, fill
  K: '57331d', L: '987353',
  // hit flash
  W: 'fff6e0',
});

// ---- hand-drawn upright heads: rows, and the hook = the pixel that sits on the top of the neck ----
const art = s => s.trim().split('\n').map(r => r.trim());
const HEADS = {
  s: { hook: [7, 19], rows: art(`
...AA.....AA...
..ABA.....ABA..
..ABA.....ABA..
.ABA.......ABA.
.ABA.......ABA.
.ABA.......ABA.
.ABA.AA.AA.ABA.
..ABABA.ABABA..
..ABBA...ABBA..
...ABA...ABA...
...ABAA.AABA...
....ABA.ABA....
CCCCABACABACCCC
CDDDDDDDDDDDDDC
.CECDFFDFFDCEC.
..CCGGFFFGGCC..
...CFFFFFFFC...
...CFFFGFFFC...
....CFFFFFC....
.....CCCCC.....
`) },
  se: { hook: [6, 18], rows: art(`
..........AA..
...AA.....ABA.
..ABA.....ABA.
..ABA......ABA
.ABA.......ABA
.ABA.......ABA
.ABA....AA.ABA
.ABA.AA.ABABA.
..ABABA..ABBA.
..ABBA...ABA..
...ABA...ABA..
...ABAA.ABA...
....ABAMABAMMM
MMMMABADDDAEEM
MDDDDDDDDDDMM.
.MDMDDDFFDFC..
..MMDDGGFFFC..
...MDDFFFFFFG.
....MDDFFFFFC.
.......CCCCC..
`) },
  e: { hook: [6, 21], rows: art(`
...AA.....AA....
..ABA....ABA....
..ABA....ABA....
.ABA.....ABA....
.ABA....ABA.....
.ABA.AA.ABA.AA..
..ABABA.ABAABA..
..ABBA...ABBA...
...ABA...ABA....
...ABAA.ABA.....
....ABAAABA.....
.....ABABA......
.....ABBBA......
PP....ABA.......
PEP..MABAMM.....
PEEPMDDDDDDMM...
.PEMDDDDDDDDDM..
..MDDDDDDGGDFFM.
..MDDDDDDDDFFFFG
..MDDDDDDDFFFFFM
...MDDDDDFFFFMM.
....MMDDDFQQQ...
......MMMM......
`) },
  // from behind and to the right: the back of the skull, both ears, the right cheek turning into the muzzle
  ne: { hook: [7, 20], rows: art(`
..AA...........
.ABA.....AA....
.ABA.....ABA...
ABA......ABA...
ABA.......ABA..
ABA.......ABA..
ABA.AA....ABA..
.ABABA.AA.ABA..
.ABBA..ABABA...
..ABA...ABBA...
..ABA...ABA....
...ABA.AABA....
PP.ABAAABA..PP.
PDPABADDABMPDDP
.PDMDDDDDDDDDP.
..PMDDDDDDDDDDM
...MDDDDDDDDDDM
...MDDDDDDDDDM.
...MDDDDDDDDM..
....MDDDDDDM...
.....MDDDDM....
......MMMM.....
`) },
  // from behind: a round skull between two ears, the back of the ears tan
  n: { hook: [7, 19], rows: art(`
...AA.....AA...
..ABA.....ABA..
..ABA.....ABA..
.ABA.......ABA.
.ABA.......ABA.
.ABA.......ABA.
.ABA.AA.AA.ABA.
..ABABA.ABABA..
..ABBA...ABBA..
...ABA...ABA...
...ABAA.AABA...
....ABA.ABA....
PP.MABAMABAM.PP
PDPMDDDDDDDMPDP
.PDDDDDDDDDDDP.
..PMDDDDDDDMP..
...MDDDDDDDM...
...MDDDDDDDM...
...MDDDDDDDM...
....MDDDDDM....
.....MMMMM.....
`) },
};

// ---- 3D ----
const r2 = Math.SQRT1_2;
const FACING = { s: [0, 1], se: [r2, r2], e: [1, 0], ne: [r2, -r2], n: [0, -1] };
function project(view, p) {
  const [fx, fy] = FACING[view], rx = -fy, ry = fx; // +v (the deer's right) = heading turned clockwise on screen
  const gx = p.u * fx + p.v * rx, gy = p.u * fy + p.v * ry;
  return { x: CX + gx, y: GY - p.z + gy * FORE, d: gy * 0.87 + p.z * 0.5 };
}
const sphere = n => Array.from({ length: n }, (_, i) => {
  const z = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - z * z), a = i * Math.PI * (3 - Math.sqrt(5));
  return [r * Math.cos(a), r * Math.sin(a), z];
});
const BALL = sphere(2500);

// z-buffer of keys, groups and depths
class ZBuf {
  constructor() { this.k = []; this.g = []; this.d = []; for (let i = 0; i < SIZE * SIZE; i++) { this.k.push('.'); this.g.push(null); this.d.push(-1e9); } }
  plot(x, y, d, k, g) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const i = y * SIZE + x;
    if (d > this.d[i]) { this.d[i] = d; this.k[i] = k; this.g[i] = g; }
  }
  // ellipsoid at c with radii r; xf(point) maps the local point into the world (for the pitched head); color(n) -> key
  ellipsoid(view, c, r, color, g, xf = q => q) {
    for (const n of BALL) {
      const q = { u: c.u + n[0] * r[0], v: c.v + n[1] * r[1], z: c.z + n[2] * r[2] }, w = xf(q);
      const p = project(view, w);
      this.plot(p.x, p.y, p.d, color(n, q), g);
    }
  }
  // capsule from a to b (world points), radius r0 -> r1
  // r0, r1: radius, or [radius, sideways radius]
  capsule(view, a, b, r0, r1, key, g, xf) {
    const n = Math.max(2, Math.ceil(Math.hypot(b.u - a.u, b.v - a.v, b.z - a.z) / 0.4)), R0 = [].concat(r0), R1 = [].concat(r1);
    for (let i = 0; i <= n; i++) {
      const t = i / n, r = R0[0] + (R1[0] - R0[0]) * t, rv = (R0[1] ?? R0[0]) + ((R1[1] ?? R1[0]) - (R0[1] ?? R0[0])) * t;
      const c = { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, z: a.z + (b.z - a.z) * t };
      this.ellipsoid(view, c, [r, rv, r], typeof key === 'function' ? n2 => key(n2, t) : () => key, g, xf);
    }
  }
  // thin 3D line, one pixel wide, for antlers
  thin(view, a, b, key, g) {
    const pa = project(view, a), pb = project(view, b), n = Math.ceil(Math.max(Math.abs(pb.x - pa.x), Math.abs(pb.y - pa.y)) * 2) + 1;
    for (let i = 0; i <= n; i++) { const t = i / n; this.plot(pa.x + (pb.x - pa.x) * t, pa.y + (pb.y - pa.y) * t, pa.d + (pb.d - pa.d) * t + 0.3, key, g); }
  }
  // outlines: inner groups turn their own edge pixels into the outline (against empty space or a farther part),
  // thin groups get an outline around them
  outline(spec) {
    const k0 = this.k.slice(), g0 = this.g.slice(), d0 = this.d.slice(), at = (x, y) => (x < 0 || y < 0 || x >= SIZE || y >= SIZE ? -1 : y * SIZE + x);
    const has = (a, key, b) => !!(spec[a] && spec[a][key] && spec[a][key].includes(b));
    const same = (a, b) => a === b || has(a, 'merge', b) || has(b, 'merge', a);
    // a seam between two parts goes on the side of the one in front: `beats` settles parts at almost the same depth
    const front = (i, j) => (has(g0[i], 'beats', g0[j]) ? true : has(g0[j], 'beats', g0[i]) ? false : d0[j] < d0[i]);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, g = g0[i], s = g && spec[g];
      if (!s || s.thin) continue;
      for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
        const j = at(x + dx, y + dy);
        if (j >= 0 && dy === 1 && s.over && s.over.includes(g0[j])) continue; // sits on that part: no seam
        if (j < 0 || k0[j] === '.' || (!same(g, g0[j]) && front(i, j))) {
          // a key, or a function of the fill it outlines and the fills left and right of it
          const e = dy === 1 && s.low ? s.low : s.edge, side = [at(x - 1, y), at(x + 1, y)].map(n => (n >= 0 && g0[n] === g ? k0[n] : '.'));
          this.k[i] = typeof e === 'function' ? e(k0[i], side) : e; break;
        }
      }
    }
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, g = g0[i], s = g && spec[g];
      if (!s || !s.thin) continue;
      for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
        const j = at(x + dx, y + dy);
        if (j >= 0 && (k0[j] === '.' || (g0[j] !== g && d0[j] < d0[i]))) { this.k[j] = s.edge; this.g[j] = g; this.d[j] = d0[i]; }
      }
    }
  }
  paint(c) { for (let i = 0; i < SIZE * SIZE; i++) if (this.k[i] !== '.') c.set(i % SIZE, Math.floor(i / SIZE), this.k[i]); }
}

// chest, barrel, rump and neck are one 'body': a single silhouette, brown in front and tan behind with no seam between
// (a seam made them read as two animals); its outline takes the colour of the coat it closes
const brownish = k => 'IJ'.includes(k);
const OUTLINES = () => ({
  body: { edge: (k, side) => (brownish(k) || side.some(brownish) ? 'C' : 'N'), low: k => (brownish(k) ? 'C' : 'T') }, tail: { edge: 'N', low: 'T', merge: ['body'] },
  head: { edge: 'M', merge: ['ear'] }, ear: { edge: 'P', merge: ['head'] }, antler: { edge: 'A', thin: true },
});

// ---- the deer ----
// the back runs low and level from the withers to the rump, below the chin, so the neck shows between head and body
const BODY = {
  chest: { u: 3, z: 15.4, r: [4.4, 5.3, 5.2] },
  barrel: { u: -1.8, z: 15.1, r: [4.4, 4.4, 4.6] },
  rump: { u: -6, z: 15.2, r: [5.6, 4.4, 4.2] },
  // the neck is wider sideways than deep, so from the front it fills the space under the chin
  neck: { from: [3.4, 17], top: [4.6, 23], r: [[2.9, 3.8], [2.4, 3.2]] },
  // the line between the brown front and the tan back: u at height z0, leaning back by k per unit of height lower down
  seam: { u: 0.6, z0: 15, k: 0.35 },
  tail: { u: -11.4, z: 16.8, r: [1.4, 1.3, 1.9] },
  legV: 2.5, hipZ: 12, ankleZ: 3, bones: [4.6, 4.55],
  legs: { fl: [3, -1, true], fr: [3, 1, true], rl: [-6.5, -1, false], rr: [-6.5, 1, false] }, // [u, side, front]
};

function ik(h, a, l1, l2, bend) { // in the (u, z) plane; bend +1 = knee ahead of the line hip-ankle
  let du = a.u - h.u, dz = a.z - h.z, d = Math.hypot(du, dz);
  if (d > l1 + l2 - 0.01) { const k = (l1 + l2 - 0.01) / d; du *= k; dz *= k; d = l1 + l2 - 0.01; }
  d = Math.max(d, 0.5);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  let pu = -dz / d, pz = du / d; if (pu * bend < 0) { pu = -pu; pz = -pz; }
  return { knee: { u: h.u + du / d * along + pu * hh, z: h.z + dz / d * along + pz * hh }, ankle: { u: h.u + du, z: h.z + dz } };
}

function drawLeg(c, view, hip, knee, ankle, far) {
  const t = new Canvas(SIZE, SIZE), fill = far ? 'd' : 'D', P = q => project(view, q);
  const H = P(hip), K = P(knee), A = P(ankle);
  const seg = (a, b, w) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) * 2)), flat = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
    for (let i = 0; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n;
      for (let j = 0; j < w; j++) flat ? t.set(Math.floor(x), Math.floor(y - (w - 1) / 2) + j, fill) : t.set(Math.floor(x - (w - 1) / 2) + j, Math.floor(y), fill);
    }
  };
  seg(H, K, 2); seg(K, A, 1);
  // the hoof hangs below the cannon bone, or carries on beside it when the leg lies nearly flat
  const ex = A.x - K.x, ey = A.y - K.y, el = Math.hypot(ex, ey) || 1;
  const lying = Math.abs(ey / el) < 0.6, sx = lying ? Math.sign(ex) : 0, sy = lying ? 0 : Math.sign(ey) || 1;
  const ax = Math.floor(A.x), ay = Math.floor(A.y);
  t.set(ax + sx, ay + sy, 'L'); t.set(ax + 2 * sx, ay + 2 * sy, 'L');
  t.outline(far ? 'T' : 'N', [fill]);
  t.outline('K', ['L']);
  const px = sy ? 1 : 0, py = sy ? 0 : 1; // tip: the hoof's front edge, one pixel wider
  t.set(ax + 3 * sx, ay + 3 * sy, 'G'); t.set(ax + 3 * sx + px, ay + 3 * sy + py, 'G');
  t.px.forEach((r, y) => r.forEach((k, x) => { if (k !== '.') c.set(x, y, k); }));
}

// falling onto its side: the whole deer drops by ldz, then rolls (degrees, > 0 = onto its left side, legs out to
// its right) about the line v = 0, z = ROLLZ
const ROLLZ = 5;
function rigid(roll, ldz) {
  const rc = Math.cos(roll * Math.PI / 180), rs = Math.sin(roll * Math.PI / 180);
  return q => { const z = q.z + ldz - ROLLZ; return { u: q.u, v: q.v * rc - z * rs, z: ROLLZ + q.v * rs + z * rc }; };
}

// 3D head for the lowered poses: frame a forward, b right, c up, origin at the top of the neck; pitch > 0 = nose down,
// roll > 0 = tips onto its right side
function head3d(zb, view, o, pitch, roll, outer) {
  const pc = Math.cos(pitch * Math.PI / 180), ps = Math.sin(pitch * Math.PI / 180), rc = Math.cos(roll * Math.PI / 180), rs = Math.sin(roll * Math.PI / 180);
  const xf = q => { const b = q.v * rc - q.z * rs, cz = q.v * rs + q.z * rc; return outer({ u: o.u + q.u * pc + cz * ps, v: o.v + b, z: o.z - q.u * ps + cz * pc }); };
  zb.ellipsoid(view, { u: 1.2, v: 0, z: 2.8 }, [4, 4.2, 3.6], () => 'D', 'head', xf);
  zb.ellipsoid(view, { u: 5.2, v: 0, z: 1.3 }, [3.2, 2.7, 2.4], n => (n[2] > 0.6 && n[0] < 0.2 ? 'D' : 'F'), 'head', xf);
  for (const s of [-1, 1]) {
    zb.ellipsoid(view, { u: -0.4, v: s * 4.6, z: 4.6 }, [1.2, 2.4, 0.9], n => (n[2] > 0 ? 'E' : 'D'), 'ear', xf);
    // lyre-shaped beam spreading out then in, with one tine forward and inward (as in the references)
    // seen from the side the two beams would hide each other: like the drawn E head, set them apart along the head
    const sp = view === 'e' ? s * 2.6 : 0;
    const pts = [[0, 1.8, 6], [-0.6, 4.6, 10], [-0.8, 3.8, 16]].map(([u, v, z]) => xf({ u: u + sp * Math.min(1, (z - 4) / 5), v: s * v, z }));
    for (let i = 0; i + 1 < pts.length; i++) zb.thin(view, pts[i], pts[i + 1], 'B', 'antler');
    zb.thin(view, xf({ u: -0.4 + sp, v: s * 4.0, z: 8.6 }), xf({ u: 1.8 + sp, v: s * 2.8, z: 11.4 }), 'B', 'antler');
  }
  // closed eyes and the nose, painted onto whatever surface is in front
  const decals = [[8.3, 0, 1.6], [3.8, 2.9, 3.8], [3.8, -2.9, 3.8], [4.1, 2.5, 3.8], [4.1, -2.5, 3.8]].map(([u, v, z]) => xf({ u, v, z }));
  return decals;
}

// Pose: du/dz whole body; breath lifts chest, neck and head; cz/rz chest and rump height on top; rs rump (and hind legs) forward; tail raise 0..2;
// head { du, dz } offset of the upright head, or head { at: [u, z] above the ground, pitch, roll } for the 3D lowered head;
// feet { fl, fr, rl, rr: [du, lift] } from the rest hoof; flash = hit frame; ldz then roll: the whole deer
// drops and rolls onto its side (see rigid), legs, neck and head included.
function render(view, p) {
  const c = new Canvas(SIZE, SIZE), zb = new ZBuf(), B = BODY, du = p.du || 0, dz = p.dz || 0, cz = dz + (p.cz || 0), rz = dz + (p.rz || 0), rs = p.rs || 0;
  const hd = p.head || {};
  // legs, far side first
  const R = rigid(p.roll || 0, p.ldz || 0);
  const legs = Object.entries(B.legs).map(([k, [u0, side, front]]) => {
    const f = (p.feet || {})[k] || [0, 0], far = project(view, { u: 0, v: side, z: 0 }).d < project(view, { u: 0, v: 0, z: 0 }).d - 0.01;
    const hip = { u: u0 + du + (front ? 0 : rs), v: side * B.legV, z: B.hipZ + (front ? cz : rz) };
    const ankle = { u: u0 + f[0], v: side * B.legV, z: B.ankleZ + f[1] };
    const { knee, ankle: a } = ik(hip, ankle, B.bones[0], B.bones[1], front ? 1 : -1);
    return { far, hip: R(hip), knee: R({ ...knee, v: hip.v }), ankle: R({ ...a, v: hip.v }), d: project(view, R(hip)).d };
  }).sort((a, b) => a.d - b.d);
  for (const l of legs) drawLeg(c, view, l.hip, l.knee, l.ankle, l.far);
  // body, neck and tail
  const br = p.breath || 0; // the chest (with neck and head) rises as one piece; the hips stay, so the legs keep still
  const chest = { u: B.chest.u + du, v: 0, z: B.chest.z + cz + br }, rump = { u: B.rump.u + du + rs, v: 0, z: B.rump.z + rz };
  const barrel = { u: B.barrel.u + du + rs / 2, v: 0, z: B.barrel.z + (cz + rz) / 2 + br / 2 };
  const coat = (n, q) => (q.u - du - (rs || 0) / 2 > B.seam.u - (B.seam.z0 - (q.z - dz)) * B.seam.k ? 'I' : 'D');
  zb.ellipsoid(view, rump, B.rump.r, coat, 'body', R);
  zb.ellipsoid(view, barrel, B.barrel.r, coat, 'body', R);
  zb.ellipsoid(view, chest, B.chest.r, coat, 'body', R);
  const tl = p.tail || 0;
  // facing the camera the short tail would only peek out between the antlers: leave it out
  if (view !== 's') zb.ellipsoid(view, { u: B.tail.u + du + rs - tl * 0.4, v: 0, z: B.tail.z + rz + tl * 0.8 }, B.tail.r, () => 'D', 'tail', R);
  const base = { u: B.neck.from[0] + du, v: 0, z: B.neck.from[1] + cz + br };
  const top = hd.at ? { u: hd.at[0] + du, v: hd.v || 0, z: hd.at[1] } : { u: B.neck.top[0] + du + (hd.du || 0), v: 0, z: B.neck.top[1] + cz + br + (hd.dz || 0) };
  const nl = Math.hypot(top.u - base.u, top.z - base.z) || 1, thu = (top.z - base.z) / nl, thz = -(top.u - base.u) / nl; // throat side
  zb.capsule(view, base, top, B.neck.r[0], B.neck.r[1], (n, t) => (!hd.at && n[0] * thu + n[2] * thz > 0.5 && t > 0.72 ? 'J' : 'I'), 'body', R);
  // the lowered head goes into the same buffer, so the body hides it where it is in front
  let decals = [];
  if (hd.at) decals = head3d(zb, view, top, hd.pitch || 0, hd.roll || 0, R);
  zb.outline(OUTLINES(view));
  const behind = view === 'n' || view === 'ne';
  const stampHead = () => {
    const h = HEADS[view], t = project(view, R(top)), x0 = Math.floor(t.x) - h.hook[0], y0 = Math.floor(t.y) - h.hook[1];
    h.rows.forEach((r, j) => [...r].forEach((k, i) => c.set(x0 + i, y0 + j, k)));
  };
  if (!hd.at && behind) stampHead();
  zb.paint(c);
  if (!hd.at && !behind) stampHead();
  for (const q of decals) {
    const pp = project(view, q), x = Math.floor(pp.x), y = Math.floor(pp.y), i = y * SIZE + x;
    if (zb.g[i] === 'head' && Math.abs(zb.d[i] - pp.d) < 1.6 && 'DF'.includes(zb.k[i])) c.set(x, y, 'G');
  }
  if (p.flash) c.px.forEach(r => r.forEach((k, x) => { if ('DdIJFBEL'.includes(k)) r[x] = 'W'; }));
  return c;
}

// ---- animations: [pose, ms] ----
// head down to the grass: the 3D head hangs from the top of the neck at `at` = [u, z] (whole-body frame)
const FOLD = { fl: [-2.5, 0], fr: [-1.5, 0], rl: [2, 0], rr: [2.5, 0] }, OUT = { fl: [1.5, 0.5], fr: [0.5, 0], rl: [-1, 0.5], rr: [-2, 0] };
const graze = (u, z, pitch, extra = {}) => ({ cz: -0.6, ...extra, head: { at: [u, z], pitch } });
const ANIMS = {
  idle: [
    [{}, 380],
    [{ breath: 1, head: { dz: -1 } }, 260],              // breathes in: the chest rises, the head is a frame late
    [{ breath: 1, tail: 1 }, 320],                       // the head has caught up; a tail flick
    [{ head: { dz: 1 } }, 260],                          // breathes out, the head settles last
  ],
  eat: [
    [graze(7, 14, 50, { feet: { fl: [0.6, 0] } }), 200],                 // lowers the head
    [graze(7.6, 8.4, 82, { feet: { fl: [0.6, 0] } }), 260],              // muzzle in the grass
    [graze(7.4, 9.4, 74, { feet: { fl: [0.6, 0] }, tail: 1 }), 220],     // tears a mouthful
    [graze(7.6, 8.8, 80, { feet: { fl: [0.6, 0] } }), 300],              // chews
  ],
  run: [
    // suspension: legs stretched both ways, body high, head forward
    [{ dz: 1.5, cz: 0.5, tail: 1.2, head: { du: 1, dz: -1 }, feet: { fl: [4.5, 2], fr: [3.2, 3], rl: [-4.5, 2.5], rr: [-3.4, 1.5] } }, 90],
    // front hooves land, the chest dips, the hind legs swing forward folded
    [{ dz: 0, cz: -1, rz: 1, tail: 1.2, head: { dz: -1 }, feet: { fl: [1.5, 0], fr: [2.5, 0.5], rl: [-1.5, 4], rr: [-0.5, 3] } }, 90],
    // gathered: front legs push back, hind hooves land under the belly, the back rounds
    [{ dz: -0.5, rs: 1, rz: 0.5, tail: 1.2, head: { dz: -2 }, feet: { fl: [-2.5, 1.5], fr: [-1.5, 0], rl: [2.5, 0], rr: [3.2, 0.5] } }, 90],
    // hind legs push off, front legs fold up ready to reach
    [{ dz: 1, cz: 1.5, tail: 1.2, head: { dz: -1 }, feet: { fl: [0.5, 4], fr: [1.5, 3], rl: [-1, 0], rr: [-2, 0] } }, 90],
  ],
  death: [
    [{ du: -0.5, flash: true, tail: 1, head: { du: -1, dz: 1 } }, 100],                              // hit: recoils
    [{ dz: -3, cz: -1.5, rz: 0.5, head: { dz: -2 }, feet: { fl: [-0.5, 0], fr: [0.5, 0] } }, 160],    // knees buckle
    [{ dz: -5, ldz: -3, roll: 30, head: { at: [8, 13], pitch: 30 }, feet: FOLD }, 150],                // collapses, tipping over
    [{ dz: -2, ldz: -8.5, roll: 70, head: { at: [9.2, 15], pitch: 40, roll: 5 }, feet: OUT }, 150],    // falls onto its side
    [{ dz: -1, ldz: -10, roll: 85, head: { at: [9.5, 14], pitch: 55, roll: 15 }, feet: OUT }, 1000],   // held: head dropped
  ],
};

const VIEWS = ['s', 'se', 'e', 'ne', 'n'];
for (const view of VIEWS)
  for (const [anim, frames] of Object.entries(ANIMS))
    writeAnim(DIR, `${anim}_${view}`, frames.map(([pose, ms]) => ({ ms, canvas: render(view, pose) })));
console.log('ok');
