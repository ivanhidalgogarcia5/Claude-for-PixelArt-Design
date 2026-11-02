// Desert viper, a small snake about 1.5 tiles (46 px) long when stretched. Canvas 64x40, every frame and direction,
// pivot at (32, 22) = the middle of the body on the ground.
// The snake is a spine of fixed length on the ground plane: its heading wiggles as a sine wave (the pose) and the
// head can rise off the ground. Each direction projects the same spine (ground depth foreshortened to 0.5, like the
// 2:1 tiles) and paints it as a tube of discs lit from the top-left, so a pose fix reaches all five directions.
// Anims: idle 4, move 4, attack 4 (anticipation, lunge, bite, recovery), dash 4 (wind-up, launch, dash, brake).
// Run: node sprites/snake/generate.js   (then .\tools\build.ps1 -Sprite snake)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 64, H = 40, OX = 32, OY = 22, L = 46, FORE = 0.5, STEP = 0.5;

writePalette(DIR, {
  // body: highlight / light / mid / dark (rust orange so it reads on the sand; lights to yellow, shadows to red-violet)
  A: 'f6b06c', B: 'dc7a40', C: 'b2522e', D: '7a3026',
  // dark saddle bands on the lit / shaded side
  p: '64261e', P: '44181a',
  // outline (also the eyes), tongue and mouth, bite spark
  O: '2a1618', R: 'd8403c', W: 'fff4dc',
  // dash: dust light / dark, afterimage
  d: 'efdcae', e: 'cdb07c', g: 'b2522e70',
});

// facing per direction on the ground plane, +y toward the camera; W/SW/NW are flips done in the engine
const r2 = Math.SQRT1_2;
const DIRS = { S: [0, 1], SE: [r2, r2], E: [1, 0], NE: [r2, -r2], N: [0, -1] };

const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// body radius by distance from the snout: snout, wide viper head, thin neck, thick body, thin tail
const PROFILE = [[0, 1.4], [1.5, 2.4], [4, 3.2], [5.5, 2.4], [7, 1.8], [9, 2], [17, 2.7], [30, 2.1], [L, 0.5]];
function radius(a) {
  for (let i = 1; i < PROFILE.length; i++) if (a <= PROFILE[i][0]) {
    const [a0, r0] = PROFILE[i - 1], [a1, r1] = PROFILE[i];
    return r0 + (r1 - r0) * (a - a0) / (a1 - a0);
  }
  return PROFILE[PROFILE.length - 1][1];
}
const HEAD = 6; // pixels owned by a sample closer than this to the snout are head

// Pose: A = wiggle in radians, lam = wavelength, ph = phase, front = straight length behind the snout,
// z = head height, neck = where the neck is back on the ground, du = shift along the facing.
// Returns spine points from snout to tail tip in ground coords (u forward, v to the snake's right... toward camera in E).
function spine({ A = 0, lam = 22, ph = 0, front = 4, z = 0, neck = 8, du = 0 }) {
  const pts = [];
  let u = 0, v = 0, pz = null;
  for (let a = 0; a <= L + 1e-9; a += STEP) {
    const phi = A * smooth(front, front + 10, a) * Math.sin(2 * Math.PI * a / lam - ph);
    const zz = z * (1 - smooth(1, neck, a));
    if (pz !== null) { // a rising neck spends part of its length going up, not along the ground
      const g = Math.sqrt(Math.max(0, STEP * STEP - (zz - pz) ** 2));
      u -= g * Math.cos(phi); v -= g * Math.sin(phi);
    }
    pz = zz;
    pts.push({ a, u, v, z: zz, phi });
  }
  const mu = pts.reduce((s, p) => s + p.u, 0) / pts.length, mv = pts.reduce((s, p) => s + p.v, 0) / pts.length;
  for (const p of pts) { p.u += du - mu; p.v -= mv; }
  return pts;
}

// ground (u, v, z) -> screen for a facing; depth grows toward the camera (seen from 30 deg up, so height counts too)
function project(u, v, z, [fx, fy]) {
  const gx = u * fx - v * fy, gy = u * fy + v * fx;
  return { sx: OX + gx, sy: OY + gy * FORE - z, depth: gy * 0.87 + z * 0.5 };
}

// Paints the body. Returns { c, own } where own[y][x] is the spine sample that owns the pixel.
function body(pose, f) {
  // facing the camera (or away) a raised head would sit on top of its own coil: keep it lower there
  const lift = 0.4 + 0.6 * Math.abs(f[0]);
  const pts = spine({ ...pose, z: (pose.z || 0) * lift }).map(p => ({ ...p, ...project(p.u, p.v, p.z, f), r: radius(p.a) }));
  const c = new Canvas(W, H), own = Array.from({ length: H }, () => Array(W).fill(null));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const hits = [];
    for (const p of pts) {
      const dx = x + 0.5 - p.sx, dy = y + 0.5 - p.sy, d2 = dx * dx + dy * dy;
      if (d2 <= Math.max(p.r * p.r, 0.3)) hits.push({ p, dx, dy, d2 });
    }
    if (!hits.length) continue;
    // the stretch of body nearest the camera wins; within it, the sample whose centre is closest (smooth tube)
    const front = hits.reduce((b, h) => h.p.depth > b.p.depth ? h : b);
    const h = hits.filter(k => Math.abs(k.p.a - front.p.a) < 4).reduce((b, k) => k.d2 / k.p.r ** 2 < b.d2 / b.p.r ** 2 ? k : b);
    const { p, dx, dy, d2 } = h;
    const n = (dx * 0.55 + dy * 0.85) / p.r;
    let k = n < -0.45 ? 'A' : n < 0.1 ? 'B' : n < 0.6 ? 'C' : 'D';
    if (p.a > 9 && p.a < L - 6 && Math.abs(((p.a - 9) % 6) / 6 - 0.5) < 0.2 && d2 < (p.r * 0.9) ** 2)
      k = k === 'A' || k === 'B' ? 'p' : 'P'; // saddle bands across the back
    c.set(x, y, k);
    own[y][x] = p;
  }
  // inner outline where the body passes in front of another stretch of itself
  const lines = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = own[y][x]; if (!p) continue;
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
      const q = own[ny]?.[nx];
      if (q && Math.abs(p.a - q.a) > 6 && q.depth > p.depth) { lines.push([x, y]); break; }
    }
  }
  for (const [x, y] of lines) c.set(x, y, 'O');
  c.outline('O');
  return { c, own, pts };
}

// head-relative point: forward along the head's heading, lateral to its right, up
function headPoint(pts, a, fwd, lat, up, f) {
  const p = pts[Math.round(a / STEP)], cu = Math.cos(p.phi), cv = Math.sin(p.phi);
  return project(p.u + fwd * cu - lat * cv, p.v + fwd * cv + lat * cu, p.z + up, f);
}

// screen direction the snout points to, as a unit vector
function snoutDir(pts, f) {
  const a = headPoint(pts, 0, 0, 0, 0, f), b = headPoint(pts, 0, 1, 0, 0, f);
  const dx = b.sx - a.sx, dy = b.sy - a.sy, n = Math.hypot(dx, dy) || 1;
  return { x0: a.sx, y0: a.sy, dx: dx / n, dy: dy / n };
}

function eyes(c, own, pts, f) {
  for (const side of [-1, 1]) {
    // which side faces the camera: ground-y of the eye's offset from the head centre
    const p = pts[6], cu = Math.cos(p.phi), cv = Math.sin(p.phi);
    const ou = 0.5 * cu - 0.8 * side * cv, ov = 0.5 * cv + 0.8 * side * cu;
    if (ou * f[1] + ov * f[0] < -0.4) continue;
    const e = headPoint(pts, 3, 0.8, 1.4 * side, 1.4, f), x = Math.floor(e.sx), y = Math.floor(e.sy);
    if (!own[y]?.[x] || own[y][x].a >= HEAD || c.get(x, y) === 'O') continue;
    c.set(x, y, 'O');
    if (own[y - 1]?.[x]?.a < HEAD && c.get(x, y - 1) !== 'O') c.set(x, y - 1, 'A'); // lit brow over the eye
  }
}

// forked tongue flicking out of the snout; long = with the fork
function tongue(c, pts, f, long) {
  const { x0, y0, dx, dy } = snoutDir(pts, f), len = long ? 4 : 2.5;
  const put = (x, y) => { const k = c.get(Math.floor(x), Math.floor(y)); if (k === '.' || k === 'O') c.set(Math.floor(x), Math.floor(y), 'R'); };
  for (let t = 1.5; t <= len; t += 0.5) put(x0 + dx * t, y0 + dy * t);
  if (long) { put(x0 + dx * (len + 1) - dy, y0 + dy * (len + 1) + dx); put(x0 + dx * (len + 1) + dy, y0 + dy * (len + 1) - dx); }
}

// open mouth for the bite: red gape and two fangs at the snout
function bite(c, pts, f) {
  const { x0, y0, dx, dy } = snoutDir(pts, f);
  c.set(Math.floor(x0 + dx * 1.5), Math.floor(y0 + dy * 1.5), 'R');
  for (const s of [-1, 1]) {
    const x = Math.floor(x0 + dx * 2 - dy * s * 1.2), y = Math.floor(y0 + dy * 2 + dx * s * 1.2);
    if (c.get(x, y) === '.' || c.get(x, y) === 'O') c.set(x, y, 'W');
  }
}

function spark(c, pts, f) {
  const { x0, y0, dx, dy } = snoutDir(pts, f), x = Math.floor(x0 + dx * 6), y = Math.floor(y0 + dy * 6);
  for (const [i, j] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]) if (c.get(x + i, y + j) === '.') c.set(x + i, y + j, 'W');
}

// sand puffs on the ground at (u, v) around the snake
function dust(c, f, list) {
  for (const [u, v, big] of list) {
    const { sx, sy } = project(u, v, 0, f), x = Math.floor(sx), y = Math.floor(sy);
    const rows = big ? ['.dd.', 'dded', '.ee.'] : ['.d.', 'de.'];
    rows.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') c.under(x - 1 + i, y - 1 + j, k); }));
  }
}

// speed lines on the ground behind the snake
function streaks(c, f, list) {
  for (const [u0, u1, v] of list) for (let u = u0; u <= u1; u += 0.5) {
    const { sx, sy } = project(u, v, 0, f); c.under(Math.floor(sx), Math.floor(sy), 'd');
  }
}

// afterimage of a pose shifted back along the facing, under the body
function ghost(c, pose, f, back) {
  const g = body({ ...pose, du: (pose.du || 0) - back }, f).c;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g.get(x, y) !== '.') c.under(x, y, 'g');
}

// [pose, ms, extras]
const IDLE = { A: 1.3, lam: 24, front: 5, neck: 11 };
const MOVE = { A: 0.9, lam: 22, front: 4, z: 2, neck: 8 };
const LUNGE = { A: 1.1, lam: 22, ph: 0.5, front: 16, z: 2, neck: 8, du: 4 };
const STRAIGHT = { A: 0, z: 1, neck: 6, du: 2 };
const ANIMS = {
  idle: [
    [{ ...IDLE, ph: 0.6, z: 7 }, 260],
    [{ ...IDLE, ph: 0.75, z: 8 }, 120, { tongue: 'short' }],
    [{ ...IDLE, ph: 0.75, z: 8 }, 120, { tongue: 'long' }],
    [{ ...IDLE, ph: 0.45, z: 7 }, 260],
  ],
  move: [0, 1, 2, 3].map(i => [{ ...MOVE, ph: i * Math.PI / 2 }, 110, i === 2 ? { tongue: 'short' } : {}]),
  attack: [
    [{ A: 1.5, lam: 18, ph: 0.5, front: 2, z: 7, neck: 12, du: -3 }, 220],         // coiled back, head up
    [LUNGE, 70],                                                                   // strike
    [LUNGE, 120, { bite: true, spark: true }],                                     // bite
    [{ A: 1.2, lam: 24, ph: 0.6, front: 4, z: 4, neck: 9 }, 200],                  // back to guard
  ],
  dash: [
    [{ A: 1.7, lam: 16, ph: 0.3, front: 3, z: 1, neck: 5, du: -4 }, 250],          // tight coil, head low
    [STRAIGHT, 60, { ghost: 7, dust: [[-22, -3, 1], [-24, 3, 0]] }],               // launch: fully stretched
    [{ ...STRAIGHT, A: 0.2, lam: 30, ph: 1 }, 100, { ghost: 9, streaks: [[-30, -18, -4], [-28, -16, 4]], dust: [[-27, 0, 1]] }],
    [{ A: 0.8, lam: 22, ph: 2, front: 4, z: 3, neck: 8, du: 1 }, 160, { dust: [[14, -5, 0], [16, 5, 0]] }], // brake
  ],
};

module.exports = { body, headPoint, DIRS }; // for poking at single frames from node
if (require.main === module) for (const [dir, f] of Object.entries(DIRS))
  for (const [anim, frames] of Object.entries(ANIMS)) {
    writeAnim(DIR, `${anim}_${dir.toLowerCase()}`, frames.map(([pose, ms, fx = {}]) => {
      const { c, own, pts } = body(pose, f);
      if (fx.ghost) ghost(c, pose, f, fx.ghost);
      if (fx.streaks) streaks(c, f, fx.streaks);
      if (fx.dust) dust(c, f, fx.dust);
      eyes(c, own, pts, f);
      if (fx.tongue) tongue(c, pts, f, fx.tongue === 'long');
      if (fx.bite) bite(c, pts, f);
      if (fx.spark) spark(c, pts, f);
      return { ms, canvas: c };
    }));
  }
if (require.main === module) console.log('ok');
