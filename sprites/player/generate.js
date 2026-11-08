// Player: the ghost of a_game/ArtSource/Character/ghost/ghost.aseprite on a small rig, so the moves are posed instead of stamped.
// Poses are written once in the character's own space (f = forward, r = its right, u = up, in pixels from the ground under it)
// and projected into each view, with a per-view override where the projection does not read well.
// Canvas 32x32, feet on row 27, so a tool can reach the ground in front of the character when it faces the camera.
// Layers: "main" = player and effects, "tool" = the held tool or weapon alone, cut where the hands, head or body cover it.
// Swap the tool: node sprites/player/generate.js [--attack=<tool>] [--chop=<tool>] [--hoe=<tool>]  (names in TOOLS, then tools/build.ps1 -Sprite player)
const path = require('path');
const fs = require('fs');
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const N = 32, GY = 27, CX = 15.5;

const PALETTE = {
  W: 'ffffff', h: 'e5e5e5', d: 'dadada', e: 'cecece', c: 'cccccc', g: 'c9c9c9', B: 'bbbbbb', b: 'b9b9b9', a: 'adadad', K: '212121', // ghost
  O: '2e2a3d', M: 'd6e0ec', N: '8e9bb3', T: 'ffffff', w: 'a9784b', v: '6e4a30', k: 'f2c94c', H: 'b5832f', // tools
  f: 'ffffffc0', i: 'ffffff60', S: 'fff1a8', A: 'dcebff60', C: 'dcebff30', // smear, spark, afterimage
  q: 'e4f6ff', p: 'a8d8f2', D: '8fc8eb70', y: 'e4dccc', z: 'b8ae9c', j: '7a5230', l: '4f3420', // water, dust, soil
};

// ---------- the ghost's parts (exact pixels of the original) ----------
const HEAD = ['..cccccc..', '.cWWWWWWc.', 'cWWWWWWWWc', 'cWWWWWWWWc', 'cWWWWWWWWc', 'aeWWWWWWea', 'aeeeeeeeea', 'aeeeeeeeea', '.aeeeeeea.', '..aaaaaa..'];
const BODY_S = ['.bbbbbbbb.', '.eaaaaaae.', 'eWdggggWWe', 'eWWhhhWWWe', '.aWWWWWWa.', '.bWWWBWWb.', '..bbBBbb..'];
const BODY_SE = ['.bbbbbbbb.', '.eaaaaaae.', 'eWWdgggWWe', 'eWWWhhhWWe', '.aWWWWWWa.', '.bWWWWBWb.', '..bbbBbb..'];
const BODY_E = ['.bbbbbb.', '.eaaaae.', 'eWWdggge', 'eWWWhhWe', '.aWWWWa.', '.bWWWWb.', '..bbbb..'];
const BODY_N = ['.bbbbbbbb.', '.eaaaaaae.', 'eWggggggWe', 'eWWWWWWWWe', '.aWWWWWWa.', '.bWWWWWWb.', '..bbbbbb..'];

// ---------- views ----------
// f, r: screen vector of one pixel forward / to the character's right. sf, sr: how much of it comes toward the viewer (depth).
// rest: where the joints sit standing still, placed by hand per view (pixel centres, x.5 = the 2px column pair around x).
// R/L are the character's right and left: facing the camera its right hand is on the screen's left.
// gait: where the feet swing from while walking or running, closer together than standing so both half steps match.
// In the 3/4 views the legs lean one pixel toward the facing and the far hand goes behind the torso; in profile the near arm hangs over the torso.
const side = (sh, hand, hip, foot) => ({ sh, hand, hip, foot });
const LEFT = side([11.5, 21.5], [10.5, 22.5], [13.5, 23.5], [13.5, 25.5]), RIGHT = side([19.5, 21.5], [20.5, 22.5], [17.5, 23.5], [17.5, 25.5]);
const VIEWS = {
  s: { f: [0, 0.5], r: [-1, 0], sf: 1, sr: 0, eyes: [2, 7], body: BODY_S, toolSide: -1, rest: { R: LEFT, L: RIGHT } },
  se: { f: [0.75, 0.35], r: [-0.8, 0.35], sf: 0.7, sr: 0.7, eyes: [4, 8], body: BODY_SE, gait: { R: { hip: [14.5, 23.5], foot: [15.5, 25.5] }, L: { hip: [17.5, 23.5], foot: [17.5, 25.5] }, f: [0.55, 0.35] }, rest: { R: { ...LEFT, foot: [14.5, 25.5] }, L: { ...RIGHT, foot: [18.5, 25.5] } } },
  e: { f: [1, 0], r: [0, 0.2], sf: 0, sr: 1, eyes: [8], body: BODY_E, toe: 1, gait: { R: { hip: [16.5, 23.5], foot: [16.5, 25.5] }, L: { hip: [15.5, 23.5], foot: [15.5, 25.5] }, f: [1, 0] },
    rest: { R: side([14.5, 21.5], [14.5, 22.5], [17.5, 23.5], [17.5, 25.5]), L: side([16.5, 21.5], [16.5, 22.5], [14.5, 23.5], [14.5, 25.5]) } },
  ne: { f: [0.75, -0.35], r: [0.8, 0.35], sf: -0.7, sr: 0.7, eyes: [], body: BODY_N, gait: { R: { hip: [17.5, 23.5], foot: [17.5, 25.5] }, L: { hip: [14.5, 23.5], foot: [15.5, 25.5] }, f: [0.55, -0.35] }, rest: { R: { ...RIGHT, foot: [18.5, 25.5] }, L: { ...LEFT, foot: [14.5, 25.5] } } },
  n: { f: [0, -0.5], r: [1, 0], sf: -1, sr: 0, eyes: [], body: BODY_N, rest: { R: RIGHT, L: LEFT } },
};

// ---------- tools: drawn upright, grip at (gx, gy), side of the blade toward +x ----------
// reach = pixels from the grip to the far end. All are held in the right hand
const TOOLS = {
  sword: { gx: 2, gy: 7, reach: 8, rows: ['..T..', '.TMN.', '.TMN.', '.TMN.', '.TMN.', '.TMN.', 'kkkHH', '..v..', '..v..', '..k..'] },
  axe: { gx: 2, gy: 8, reach: 8, rows: ['..v.....', '..vMMM..', '..vTMMN.', '..vTMMN.', '..vMMN..', '..v.....', '..w.....', '..w.....', '..w.....', '..v.....'] },
  hoe: { gx: 2, gy: 8, reach: 8, rows: ['..vv....', '..vNMM..', '..w.NMM.', '..w...T.', '..w.....', '..w.....', '..w.....', '..w.....', '..w.....', '..v.....'] },
  mace: { gx: 2, gy: 7, reach: 8, rows: ['.MTM.', 'MTMMN', 'MMMNN', '.MNN.', '..v..', '..w..', '..w..', '..w..', '..w..', '..v..'] },
  pickaxe: { gx: 3, gy: 8, reach: 8, rows: ['.NMMMMN.', 'NM.v..MN', 'N..v...N', '...w....', '...w....', '...w....', '...w....', '...w....', '...w....', '...v....'] },
};
// EPX: keeps diagonals of pixel art when a shape is enlarged before rotating (RotSprite)
function scale2x(g) {
  const h = g.length, w = g[0].length, at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? '.' : g[y][x]);
  const o = Array.from({ length: h * 2 }, () => Array(w * 2));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1);
    o[y * 2][x * 2] = C === A && C !== D && A !== B ? A : p;
    o[y * 2][x * 2 + 1] = A === B && A !== C && B !== D ? B : p;
    o[y * 2 + 1][x * 2] = D === C && D !== B && C !== A ? C : p;
    o[y * 2 + 1][x * 2 + 1] = B === D && B !== A && D !== C ? D : p;
  }
  return o;
}
for (const t of Object.values(TOOLS)) t.big = scale2x(scale2x(scale2x(t.rows.map(r => [...r]))));
// draws the tool with its grip on (x, y), pointing along screen vector d (shortened by its length: foreshortening)
function drawTool(l, t, x, y, d, side) {
  const L = Math.max(Math.hypot(d[0], d[1]), 0.62), u = [d[0] / Math.hypot(d[0], d[1]), d[1] / Math.hypot(d[0], d[1])], p = [-u[1] * side, u[0] * side];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const ox = i - x, oy = j - y, tx = ox * p[0] + oy * p[1], ty = -(ox * u[0] + oy * u[1]) / L;
    const row = t.big[Math.floor((t.gy + ty + 0.5) * 8)], k = row && row[Math.floor((t.gx + tx + 0.5) * 8)];
    if (k && k !== '.') l.px[j][i] = k;
  }
  l.outline('O');
  // how many of the tool's pixels fall outside the canvas
  let cut = 0;
  t.rows.forEach((r, j) => [...r].forEach((k, i) => {
    if (k === '.') return;
    const tx = i - t.gx, ty = (j - t.gy) * L, sx = x + p[0] * tx - u[0] * ty, sy = y + p[1] * tx - u[1] * ty;
    if (Math.round(sx) < 0 || Math.round(sy) < 0 || Math.round(sx) >= N || Math.round(sy) >= N) cut++;
  }));
  return cut;
}

// ---------- drawing the rig ----------
const norm = v => { const n = Math.hypot(...v) || 1; return v.map(a => a / n); };
function mapRows(rows, f) { return f(rows.map(r => [...r])); }
function resizeRows(rows, dw, dh, keep = () => true) {
  return mapRows(rows, g => {
    for (let i = 0; i < Math.abs(dh); i++) { if (dh > 0) g.splice(3, 0, g[3].slice()); else g.splice(3, 1); }
    const free = [4, 5, 3, 6, 2, 7].filter(c => g.every(r => r[c] !== 'K') && keep(c));
    for (let i = 0; i < Math.abs(dw); i++) g.forEach(r => { if (dw > 0) r.splice(free[0], 0, r[free[0]]); else r.splice(free[0], 1); });
    return g;
  });
}
function headRows(V, eyes, dw = 0, dh = 0) {
  const g = HEAD.map(r => [...r]);
  V.eyes.forEach(x => {
    if (eyes === 'shut') { g[6][x] = 'K'; g[6][x + (x < 5 && V.eyes.length > 1 ? -1 : 1)] = 'K'; }
    else { g[5][x] = 'K'; g[6][x] = 'K'; }
  });
  return resizeRows(g, dw, dh);
}
function bodyRows(V, crouch) {
  const g = V.body.map(r => [...r]);
  for (let i = 0; i < crouch; i++) g.splice(4 - i, 1);
  for (let i = 0; i < -crouch; i++) g.splice(4, 0, g[4].slice());
  return g;
}
// a pixel column pair for a limb centred on x; rounds the same way on both sides of the character, so front and back views stay symmetric
const snapX = x => { const d = x - CX; return CX + Math.sign(d) * Math.ceil(Math.abs(d) - 0.5); };
// thick round limb from a to b (screen, pixel centres), white with a grey outline; within mergeR of a its outline is dropped over what is already there
function limb(c, put, a, b, { end = 2, mergeR = 1.6, tip, toe = 0, joint } = {}) {
  const l = new Canvas(N, N);
  const brush = (x, y, s) => { const x0 = s === 2 ? snapX(x) - 0.5 : Math.round(x - (s - 1) / 2), y0 = Math.round(y - (s - 1) / 2); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) l.set(x0 + i, y0 + j, 'W'); };
  const pts = joint ? [a, joint, b] : [a, b];
  for (let k = 0; k + 1 < pts.length; k++) {
    const [p0, p1] = [pts[k], pts[k + 1]], n = Math.ceil(Math.max(Math.abs(p1[0] - p0[0]), Math.abs(p1[1] - p0[1]))) || 1;
    for (let i = 0; i <= n; i++) brush(p0[0] + (p1[0] - p0[0]) * i / n, p0[1] + (p1[1] - p0[1]) * i / n, 2);
  }
  if (end > 2) brush(b[0], b[1], end);
  if (tip) for (let i = 1; i <= tip.len; i++) l.set(b[0] + tip.d[0] * (i + 0.5), b[1] + tip.d[1] * (i + 0.5), 'W');
  if (toe) l.set(snapX(b[0]) + (toe > 0 ? 1.5 : -1.5), Math.round(b[1] + 0.5), 'W');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (l.get(x, y) !== '.') continue;
    const up = l.get(x, y + 1) !== '.', side = l.get(x - 1, y) !== '.' || l.get(x + 1, y) !== '.', dn = l.get(x, y - 1) !== '.';
    if (!up && !side && !dn) continue;
    if (Math.hypot(x - a[0], y - a[1]) < mergeR && c.get(x, y) !== '.') continue;
    put(x, y, up && !dn ? 'b' : 'a');
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (l.get(x, y) !== '.') put(x, y, 'W');
}

const ARM_LEN = 5.5;
const REST = { R: [0, 5, 4.5], L: [0, -5, 4.5], fR: [0, 2, 1.5], fL: [0, -2, 1.5] };

function renderFrame(view, pose, prevTool, toolName) {
  const V = VIEWS[view], p = { ...pose, ...(pose.over && pose.over[view]) };
  const c = new Canvas(N, N), toolLayer = new Canvas(N, N);
  const lift = p.lift || 0, rootF = p.rf || 0;
  const rdx = Math.round(rootF * V.f[0]), rdy = Math.round(rootF * V.f[1]) - lift;
  const P = ([f, r, u]) => [CX + rdx + f * V.f[0] + r * V.r[0], GY + rdy - u + f * V.f[1] + r * V.r[1]];
  // a joint: where it sits at rest in this view, moved by how far the pose takes it from rest
  const J = (rest, restPose, now) => [rest[0] + rdx + (now[0] - restPose[0]) * V.f[0] + (now[1] - restPose[1]) * V.r[0],
    rest[1] + rdy - (now[2] - restPose[2]) + (now[0] - restPose[0]) * V.f[1] + (now[1] - restPose[1]) * V.r[1]];
  const depth = ([f, r]) => f * V.sf + r * V.sr;
  // drop: hips, torso and shoulders sink as one piece while the feet stay planted
  const crouch = p.crouch || 0, lean = p.lean || 0, drop = p.drop || 0;
  const lx = Math.round(lean * V.f[0]), ly = Math.trunc(lean * V.f[1]);

  // the tool hand and blade come from the swing table: [x, y from the right shoulder at rest, angle (0 = up, clockwise), z, length]
  const key = p.swing && SWINGS[p.swing][view][p.frame];
  const spec = key && TOOLS[toolName];
  const [kx, ky, angle, toolZ, toolLen = 1] = key || [];
  const hR = p.R || REST.R, hL = p.L || REST.L;
  const toolAt = key && [V.rest.R.sh[0] + rdx + kx, V.rest.R.sh[1] + rdy + ky];
  const dirOf = a => [Math.sin(a * Math.PI / 180), -Math.cos(a * Math.PI / 180)];
  // z of an arm: 0 behind the body, 1 over the body but behind the head (raised and pulled back), 2 in front of everything
  const behindHead = h => h[2] > 8 && h[0] < 1 && h[0] * V.sf <= 0;
  const armZ = h => {
    if (p.armZ) return p.armZ === 'front' ? 2 : 0;
    return depth(h) < -0.5 ? 0 : behindHead(h) ? 1 : 2;
  };
  const toolSlot = { back: 0, mid: 1, front: 2 }[toolZ];
  // everything painted after the tool's slot hides the tool there
  const hide = new Set();
  let recording = false;
  const put = (x, y, k) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= N || y >= N || k === '.') return; c.px[y][x] = k; if (recording) hide.add(y * N + x); };
  const handR = [];
  const arm = (hand, sign, held, end, tipLen) => {
    const R = V.rest[sign > 0 ? 'R' : 'L'];
    // the shoulder travels with the torso and swings forward or back as it twists
    const sw = (p.sw || 0) * sign;
    const sh = [R.sh[0] + rdx + Math.round(lx / 2) + sw * V.f[0], R.sh[1] + rdy + drop + crouch + (ly > 0 ? 1 : 0) + sw * V.f[1]];
    const rest = [R.hand[0] + rdx, R.hand[1] + rdy];
    let b = held ? toolAt : J(R.hand, sign > 0 ? REST.R : REST.L, hand);
    // fixed arm length: a hand asked to go further stops at the end of the arm
    let reach = Math.hypot(b[0] - sh[0], b[1] - sh[1]);
    if (reach > ARM_LEN) { b = [sh[0] + (b[0] - sh[0]) * ARM_LEN / reach, sh[1] + (b[1] - sh[1]) * ARM_LEN / reach]; reach = ARM_LEN; }
    // the elbow folds out and back as the hand comes closer; hanging at rest the arm stays a straight stub
    const away = Math.min(1, Math.max(0, (Math.hypot(b[0] - rest[0], b[1] - rest[1]) - 1.5) / 1.5));
    const bend = away * Math.min(2, Math.max(0, (ARM_LEN - reach) * 0.7));
    const out = norm([-0.6 * V.f[0] + 0.8 * sign * V.r[0], -0.6 * V.f[1] + 0.8 * sign * V.r[1] + 0.4]);
    const joint = bend > 0.3 ? [(sh[0] + b[0]) / 2 + out[0] * bend, (sh[1] + b[1]) / 2 + out[1] * bend] : null;
    if (sign > 0) handR.push(b);
    const tip = tipLen && { d: norm([b[0] - sh[0], b[1] - sh[1]]), len: tipLen };
    return () => limb(c, put, sh, b, { end, tip, joint });
  };
  const arms = [{ draw: arm(hR, 1, !!key, p.fist ? 3 : 2, p.finger), z: key ? toolSlot : armZ(hR), held: !!key },
    { draw: arm(hL, -1, false, 2, p.fingerL), z: armZ(hL), held: false }];
  const layer = z => { if (key && z === toolSlot) recording = true; arms.filter(a => a.z === z).forEach(a => a.draw()); };

  layer(0);
  // body
  const rows = bodyRows(V, crouch), bw = rows[0].length;
  const tBottom = 25 + rdy + drop, tTop = tBottom - rows.length + 1, tx = 11 + (10 - bw) / 2 + rdx;
  const shear = Math.abs(lx) >= 2 ? Math.sign(lx) : 0;
  // with the head lifted off the torso, the row under the chin is its soft shadow instead of the chin line
  if ((p.hu || 0) > 0) rows[1] = rows[1].map(k => (k === 'a' ? 'g' : k));
  rows.forEach((r, j) => r.forEach((k, i) => put(tx + i + (j < 3 ? shear : 0), tTop + j, k)));
  // legs, far one first
  const feet = [[p.fR || REST.fR, REST.fR, V.rest.R], [p.fL || REST.fL, REST.fL, V.rest.L]].sort((a, b) => depth(a[0]) - depth(b[0]));
  if (!p.noLegs) feet.forEach(([foot, restFoot, R], i) => {
    // hips twist against the shoulders; a lifted foot pushes the knee forward
    const sign = restFoot === REST.fR ? 1 : -1, sw = -(p.sw || 0) * sign * 0.5;
    const G = p.gait && V.gait ? V.gait[sign > 0 ? 'R' : 'L'] : R, gf = p.gait && V.gait ? V.gait.f : V.f;
    const hip = [G.hip[0] + rdx + sw * V.f[0], G.hip[1] + rdy + drop + sw * V.f[1]];
    const end = [G.foot[0] + rdx + (foot[0] - restFoot[0]) * gf[0] + (foot[1] - restFoot[1]) * V.r[0], G.foot[1] + rdy - (foot[2] - restFoot[2]) + (foot[0] - restFoot[0]) * gf[1] + (foot[1] - restFoot[1]) * V.r[1]];
    const up = Math.min(2, Math.max(0, (foot[2] - restFoot[2]) * 0.9));
    const joint = up > 0.3 ? [(hip[0] + end[0]) / 2 + up * V.f[0] + sign * 0.3 * up * V.r[0], (hip[1] + end[1]) / 2 + up * V.f[1]] : null;
    limb(c, put, hip, end, { mergeR: 2.6, toe: i === 1 ? V.toe || 0 : 0, joint });
  });
  layer(1);
  // head
  const [dw, dh] = p.hs || [0, 0];
  const hd = headRows(V, p.eyes, dw, dh), hBottom = tTop + 1 + ly - (p.hu || 0);
  const hX = 11 + rdx + lx + (p.hx || 0) - Math.floor(dw / 2);
  hd.forEach((r, j) => r.forEach((k, i) => put(hX + i, hBottom - hd.length + 1 + j, k)));
  layer(2);
  recording = false;

  const ctx = { c, V, P, view, p, hand: handR[0] };
  // tool on its own layer, minus what covers it
  let grip = null, toolCut = 0;
  if (key) {
    const g = handR[0], d = dirOf(angle), L = toolLen;
    grip = { g, angle, L };
    toolCut = drawTool(toolLayer, spec, g[0], g[1], [d[0] * L, d[1] * L], V.toolSide || 1);
    toolLayer.px.forEach((r, y) => r.forEach((k, x) => { if (k !== '.' && hide.has(y * N + x)) toolLayer.px[y][x] = '.'; }));
    // outline left without anything to outline (the rest of the tool is hidden)
    const solid = (x, y) => { const k = toolLayer.get(x, y); return k !== '.' && k !== 'O'; };
    toolLayer.px.forEach((r, y) => r.forEach((k, x) => { if (k === 'O' && ![-1, 0, 1].some(a => [-1, 0, 1].some(b => solid(x + a, y + b)))) toolLayer.px[y][x] = '.'; }));
    ctx.tip = [g[0] + d[0] * spec.reach * L, g[1] + d[1] * spec.reach * L];
    // smear: the band the blade swept since the last frame, along the angles of the table
    if (p.smear && prevTool) {
      for (let s = 0; s <= 24; s++) {
        const t = s / 24, a = prevTool.angle + (angle - prevTool.angle) * t, un = dirOf(a), len = spec.reach * (prevTool.L + (L - prevTool.L) * t);
        const gx = prevTool.g[0] + (g[0] - prevTool.g[0]) * t, gy = prevTool.g[1] + (g[1] - prevTool.g[1]) * t;
        for (let q = len * 0.5; q <= len + 0.5; q += 0.5) c.under(gx + un[0] * q, gy + un[1] * q, q > len - 2 ? 'f' : 'i');
      }
    }
  }
  if (p.fx) p.fx(ctx);
  return { canvas: c, tool: toolLayer, used: !!key, grip, toolCut };
}

// ---------- effects (all on main) ----------
const star = (c, x, y, r = 2) => {
  x = Math.round(x); y = Math.round(y);
  for (let i = 1; i <= r; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(x + a * i, y + b * i, i === r ? 'S' : 'T');
  c.set(x, y, 'T');
  if (r > 1) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) c.set(x + a, y + b, 'S');
};
const dust = (c, x, y, stage) => {
  x = Math.round(x); y = Math.round(y);
  const shapes = [[[0, 0, 'y'], [1, 0, 'y'], [0, -1, 'y'], [1, -1, 'z']],
    [[-1, 0, 'y'], [0, -1, 'y'], [1, -1, 'y'], [2, 0, 'z'], [0, 0, 'z'], [1, 0, 'y'], [0, -2, 'z'], [1, -2, 'y']],
    [[-2, 0, 'z'], [2, -2, 'y'], [0, -3, 'z'], [3, 0, 'z']]];
  shapes[stage].forEach(([a, b, k]) => c.under(x + a, y + b, k));
};
const bits = (c, x, y, list) => list.forEach(([a, b, k]) => c.set(Math.round(x + a), Math.round(y + b), k));
// translucent copies of what is already drawn, left behind along the facing
const afterimages = (ctx, n) => {
  const { c, V } = ctx, u = norm(V.f), src = c.px.map(r => r.slice());
  for (let i = 1; i <= n; i++) src.forEach((r, y) => r.forEach((k, x) => {
    if (k !== '.') c.under(x - Math.round(u[0] * 4 * i), y - Math.round(u[1] * 4 * i), i === 1 ? 'A' : 'C');
  }));
};
const speedLines = (ctx, n) => {
  const { c, V } = ctx, u = norm(V.f), pp = [-u[1], u[0]];
  [[-5, 10], [1, 13], [5, 9]].slice(0, n).forEach(([off, back]) => {
    const x0 = CX + pp[0] * off - u[0] * back, y0 = 21 + pp[1] * off - u[1] * back;
    for (let i = 0; i < 5; i++) c.under(x0 - u[0] * i, y0 - u[1] * i, 'f');
  });
};

// ---------- animations ----------
// Vocabulary: drop sinks hips, torso and shoulders with the feet planted; hu moves the head against the torso (a frame of lag);
// sw twists the torso (+ = right shoulder forward, hips go the other way); lean tips the head and shoulders along the facing.
const TAU = Math.PI * 2;
// the same pose with the sides swapped, for the second step of a cycle
const swapSides = p => ({
  ...p, sw: -(p.sw || 0),
  fR: p.fL && [p.fL[0], 2, p.fL[2]], fL: p.fR && [p.fR[0], -2, p.fR[2]],
  R: p.L && [p.L[0], -p.L[1], p.L[2]], L: p.R && [p.R[0], -p.R[1], p.R[2]],
});
const twoSteps = half => [...half, ...half.map(swapSides)].map(p => ({ ...p, gait: true }));

// breathing as a wave: the torso and shoulders sink from the hips, the head settles a frame later with the hands; on the way up the hands arrive last
const idle = [
  { ms: 300 },
  { ms: 160, drop: 1, hu: 1 },
  { ms: 320, drop: 1, R: [0, 5, 3.5], L: [0, -5, 3.5] },
  { ms: 160, R: [0, 5, 3.5], L: [0, -5, 3.5] },
];

// contact, recoil (lowest, the head arrives a frame late), passing (highest, the back knee comes through). Arms swing against the legs, the shoulders with them
const walk = twoSteps([
  { ms: 120, drop: 1, hu: 1, sw: -1, fR: [2, 2, 1.5], fL: [-2.5, -2, 2], R: [-2, 5, 4.5], L: [2, -5, 4.5] },
  { ms: 110, drop: 1, sw: -0.5, fR: [1, 2, 1.5], fL: [-1.5, -2, 2.8], R: [-1, 5, 4.5], L: [1, -5, 4.5] },
  { ms: 110, fR: [-0.5, 2, 1.5], fL: [0.5, -2, 3.2], R: [0, 5, 4.5], L: [0, -5, 4.5] },
]);

// contact, drive (the back knee comes high, kicks dust), flight (both feet off the floor). Elbows bent, the hands pump against the legs
const runDust = ctx => { const o = ctx.P([-3.5, 2, 0]); dust(ctx.c, o[0], o[1] - 1, 0); };
const runDust2 = ctx => { const o = ctx.P([-5.5, 2, 0]); dust(ctx.c, o[0], o[1] - 1, 1); };
const run = twoSteps([
  { ms: 80, lean: 1, sw: -1, fR: [2.5, 2, 1.5], fL: [-3, -2, 3], R: [-3, 4.5, 4.5], L: [2.5, -4.5, 6.5], fx: runDust },
  { ms: 70, lean: 1, drop: 1, hu: 1, sw: -0.5, fR: [0.5, 2, 1.5], fL: [-0.5, -2, 4], R: [-1.5, 4.5, 5], L: [1.5, -4.5, 6], fx: runDust2 },
  { ms: 80, lean: 1, lift: 2, fR: [-3, 2, 2.5], fL: [2.5, -2, 3], R: [0, 4.5, 5.5], L: [0, -4.5, 5.5] },
]);

// wind up, burst with an afterimage, glide, brake kicking dust, recover. In place: the engine moves the sprite
const stretch = { s: [0, 1], se: [1, 0], e: [2, -1], ne: [1, 0], n: [0, 1] };
const dash = [
  { ms: 100, drop: 2, lean: -1, rf: -1, fR: [1, 2, 1.5], fL: [1, -2, 1.5], R: [-2.5, 5, 3.5], L: [-2.5, -5, 3.5], eyes: 'shut' },
  { ms: 60, rf: 3, lean: 2, fR: [-3, 2, 3.5], fL: [-4, -2, 2.5], R: [-4, 4.5, 5.5], L: [-4, -4.5, 5.5], fx: ctx => { afterimages(ctx, 1); speedLines(ctx, 3); }, stretchHead: true },
  { ms: 90, rf: 3, lean: 2, fR: [-2, 2, 2.5], fL: [-3, -2, 2], R: [-3.5, 5, 5], L: [-3.5, -5, 5], fx: ctx => speedLines(ctx, 2), stretchHead: true },
  { ms: 90, rf: 2, lean: -1, drop: 1, fR: [2, 2, 1.5], fL: [1, -2, 1.5], R: [1.5, 5.5, 4], L: [1.5, -5.5, 4], fx: ctx => { const o = ctx.P([-1, 3, 0]), o2 = ctx.P([-1, -3, 0]); dust(ctx.c, o[0], o[1] - 1, 1); dust(ctx.c, o2[0], o2[1] - 1, 0); } },
  { ms: 110, rf: 1, fx: ctx => { const o = ctx.P([-2.5, 3, 0]); dust(ctx.c, o[0], o[1] - 1, 2); } },
].map(f => ({ ...f, over: f.stretchHead ? Object.fromEntries(Object.entries(stretch).map(([v, hs]) => [v, { hs }])) : undefined }));

// right hand. Wind up with the shoulder back, the punch starts in the hips and arrives with the shoulder, impact, recover
const punch = [
  { ms: 130, drop: 1, lean: -1, sw: -1.5, fist: true, R: [-3, 4.5, 5], L: [1.5, -4.5, 6], fR: [-1, 2, 1.5], fL: [1, -2, 1.5] },
  { ms: 50, lean: 1, sw: 1.5, fist: true, R: [5, 4.5, 6.5], L: [-1, -5, 5], fR: [-1.5, 2, 1.5], fL: [2, -2, 1.5],
    fx: ctx => { const a = ctx.P([-3, 4.5, 5]), b = ctx.hand; for (let t = 0; t < 1; t += 0.05) { const j = Math.round(a[1] + (b[1] - a[1]) * t), i = Math.round(a[0] + (b[0] - a[0]) * t); for (const o of [0, 1]) ctx.c.under(i, j + o, 'f'); } } },
  { ms: 110, rf: 1, lean: 2, drop: 1, hu: 1, sw: 2, fist: true, R: [8, 5, 6.5], L: [-2, -5, 4.5], fR: [-2.5, 2, 2], fL: [2, -2, 1.5], eyes: 'shut', over: { s: { R: [6, 1.5, 7.5] }, n: { R: [6, 6, 8] } },
    fx: ctx => { const u = norm(ctx.V.f); star(ctx.c, ctx.hand[0] + u[0] * 3, ctx.hand[1] + u[1] * 3); } },
  { ms: 130, lean: 1, sw: 0.5, fist: true, R: [2.5, 5, 5], L: [0, -5, 4.5], fR: [-1, 2, 1.5], fL: [1, -2, 1.5] },
];

// Swings, placed by hand per view and frame: [hand x, hand y from the right shoulder at rest, tool angle (0 = up, clockwise), z, length].
// z: mid = behind the head, front = over everything, back = behind the body. Length under 1 foreshortens a tool coming at the camera.
// In S the tool sweeps down the screen's left side, so its angles go negative; the others go clockwise over the head.
const SWINGS = {
  attack: {
    s: [[-3, -3.5, -40, 'mid'], [-3.5, -0.5, -100, 'front'], [0, 3, -150, 'front', 0.7], [6, 2.5, -230, 'front', 0.85], [1, 2.5, -210, 'front', 0.75]],
    se: [[-3, -3.5, -55, 'mid'], [0, -3.5, 30, 'mid'], [4, 1, 100, 'front'], [3.5, 3.5, 150, 'front', 0.8], [1.5, 3, 135, 'front', 0.85]],
    e: [[-5, -2, -45, 'mid'], [3, -4, 55, 'front'], [5, -0.5, 100, 'front'], [3.5, 3, 145, 'front'], [1.5, 2.5, 130, 'front']],
    ne: [[2, -3.5, -15, 'front'], [2, -3.5, 35, 'front'], [1.5, -1.5, 75, 'front'], [1.5, 1, 115, 'front'], [1, 2, 135, 'front', 0.85]],
    n: [[3, -3, 15, 'front'], [3, -4, 45, 'front'], [2.5, -1.5, 80, 'front', 0.9], [2, 1.5, 125, 'front', 0.9], [1.5, 2, 140, 'front', 0.9]],
  },
  chop: {
    s: [[-3, -3, -25, 'mid'], [-3.5, -4.5, -10, 'mid'], [-3.5, -1, -95, 'front'], [1, 1, -150, 'front', 0.75], [0.5, 1, -135, 'front', 0.8]],
    se: [[-3, -3, -40, 'mid'], [-3, -4.5, -58, 'mid'], [-0.5, -3, 10, 'mid'], [4, 2.5, 105, 'front'], [3, 3, 125, 'front', 0.85]],
    e: [[-5, -1.5, -30, 'mid'], [-5, -2.5, -55, 'mid'], [2.5, -4.5, 35, 'front'], [4, 0.5, 90, 'front'], [3, 2, 118, 'front']],
    ne: [[2, -3.5, -5, 'front'], [1.5, -5, -28, 'front'], [2.5, -3, 40, 'front'], [1.5, -1, 85, 'front'], [1.5, 0.5, 112, 'front']],
    n: [[3, -3, 20, 'front'], [3, -5, 0, 'front'], [3.5, -4, 45, 'front'], [2.5, -1, 80, 'front', 0.8], [2.5, 0.5, 105, 'front', 0.8]],
  },
  hoe: {
    s: [[-3, -3, -20, 'mid'], [-3.5, -4.5, -8, 'mid'], [-3.5, -1, -95, 'front'], [1, 1, -150, 'front', 0.75], [1, 0.5, -142, 'front', 0.75]],
    se: [[-3, -3, -35, 'mid'], [-3, -4.5, -52, 'mid'], [-0.5, -3, 15, 'mid'], [3.5, 2, 118, 'front'], [2.5, 2.5, 122, 'front', 0.9]],
    e: [[-5, -1.5, -25, 'mid'], [-5, -2.5, -48, 'mid'], [2.5, -4, 45, 'front'], [4, 1.5, 115, 'front'], [2.5, 2.5, 112, 'front']],
    ne: [[2, -3.5, 0, 'front'], [1.5, -5, -22, 'front'], [2.5, -3, 45, 'front'], [1.5, 1, 112, 'front'], [1.5, 1.5, 112, 'front']],
    n: [[3, -3, 15, 'front'], [3, -5, 0, 'front'], [3, -4, 50, 'front'], [3, 0.5, 112, 'front', 0.75], [2.5, 1, 112, 'front', 0.75]],
  },
};
const swing = (name, poses) => poses.map((p, frame) => ({ ...p, swing: name, frame, gait: true }));

// The left arm is the counterweight: out in front on the wind-up, it pulls back as the shoulder throws the tool.
// Weight goes to the back foot (the front heel lifts), then the front foot takes the blow.

// one-handed slash over the shoulder and across. Tool layer: the sword
const attack = swing('attack', [
  { ms: 150, drop: 1, lean: -1, sw: -1.5, L: [2.5, -5, 6], fR: [-1, 2, 1.5], fL: [1, -2, 2] },
  { ms: 50, lean: 1, sw: 1, L: [0.5, -5, 5], fR: [-1, 2, 1.5], fL: [2, -2, 1.5], smear: true },
  { ms: 70, rf: 1, lean: 2, drop: 1, hu: 1, sw: 2, L: [-1.5, -5, 4.5], fR: [-2.5, 2, 2], fL: [2, -2, 1.5], eyes: 'shut', smear: true },
  { ms: 110, rf: 1, lean: 1, drop: 1, sw: 1, L: [-1.5, -5, 4.5], fR: [-2, 2, 1.5], fL: [2, -2, 1.5], smear: true },
  { ms: 150, fR: [-1, 2, 1.5], fL: [1, -2, 1.5] },
]);

// raise, hold high with the body stretched, throw, stop at waist height, ease off. Shared by the axe and the hoe
const toolBody = (hit, after) => [
  { ms: 140, drop: 1, lean: -1, sw: -1, L: [2.5, -5, 6], fR: [-1, 2, 1.5], fL: [1, -2, 1.5] },
  { ms: 120, lean: -1, sw: -1.5, L: [3, -5, 6.5], fR: [-1.5, 2, 1.5], fL: [1, -2, 2.2] },
  { ms: 50, lean: 1, sw: 1, L: [0.5, -5, 5], fR: [-1, 2, 1.5], fL: [2, -2, 1.5], smear: true },
  { ms: 130, rf: 1, lean: 2, drop: 2, hu: 1, sw: 2, eyes: 'shut', L: [-1.5, -5, 4.5], fR: [-2.5, 2, 2], fL: [2, -2, 1.5], smear: true, fx: hit },
  { ms: 140, lean: 1, drop: 1, sw: 0.5, L: [-1, -5, 4.5], fR: [-1, 2, 1.5], fL: [1, -2, 1.5], fx: after },
];

// Tool layer: the axe
const woodChips = (ctx, spread) => {
  const [x, y] = ctx.tip, u = norm(ctx.V.f);
  bits(ctx.c, x, y, [[-u[0] * 2 * spread, -2 * spread, 'w'], [u[1] * 3 * spread - u[0] * spread, -3 * spread, 'v'], [-u[1] * 3 * spread - u[0] * spread, -1 * spread, 'w'], [u[1] * 2 * spread, spread * 1.5, 'v']]);
};
const chop = swing('chop', toolBody(ctx => { star(ctx.c, ctx.tip[0], ctx.tip[1]); woodChips(ctx, 1); }, ctx => woodChips(ctx, 2)));

// Tool layer: the hoe
const soil = (ctx, spread) => {
  const [x, y] = ctx.tip, u = norm(ctx.V.f), s = spread;
  bits(ctx.c, x, y, [[0, -s, 'j'], [1, -s, 'l'], [-u[0] * 2 * s - 1, -2 * s, 'j'], [-u[0] * 2 * s, -2 * s, 'j'], [2 * s, -1.5 * s, 'l'], [-2 * s, -s, 'j'], [-u[0] * 3 * s, -3 * s, 'l'], [1, 0, 'j'], [-1, 0, 'l']]);
};
const hoe = swing('hoe', toolBody(ctx => soil(ctx, 1), ctx => soil(ctx, 2)));

// shoulder leads the arm up with a small overshoot, then holds. Play once and hold the last frame, or loop 2-3
const POINT_OUT = { s: { R: [3, 8, 8] }, n: { R: [3, 8, 8] } };
// in the 3/4 front view the near arm would cross the face, so the far arm points, clear of the body
const POINT_SE = (u, rest = {}) => ({ se: { R: [0, 5, 4.5], finger: 0, fingerL: 2, L: [7, -5, u], ...rest } });
const point = [
  { ms: 100, drop: 1, hu: 1, sw: -0.5, R: [2, 5, 6], L: [0, -5, 4] },
  { ms: 90, lean: 1, sw: 1.5, R: [8, 5, 8.5], finger: 2, L: [-1, -5, 4.5], over: { ...POINT_OUT, ...POINT_SE(9.5) } },
  { ms: 240, lean: 1, sw: 1, R: [7, 5, 7.5], finger: 2, L: [-1, -5, 4.5], over: { ...POINT_OUT, ...POINT_SE(8.5) } },
  { ms: 240, lean: 1, sw: 1, drop: 1, hu: 1, R: [7, 5, 7.5], finger: 2, L: [-1, -5, 4], over: { ...POINT_OUT, ...POINT_SE(8.5) } },
];

// breaststroke on the surface; everything under the water line is a tint and the sprite's pivot is the surface
const WL = 27;
const swimPost = (i, ripple) => ctx => {
  const { c } = ctx;
  for (let y = WL; y < N; y++) for (let x = 0; x < N; x++) if (c.px[y][x] !== '.') c.px[y][x] = y === WL ? 'p' : 'D';
  for (let a = 0; a < 96; a++) {
    const t = a / 96 * TAU, x = Math.round(CX + ripple * Math.cos(t)), y = Math.round(WL + 0.4 + ripple * 0.28 * Math.sin(t));
    if (Math.sin(t) < 0) { if (a % 12 < 8) c.under(x, y, 'q'); } else if (a % 12 < 8) c.set(x, y, 'q');
  }
  if (i === 1 || i === 4) { const h = ctx.P([3, i === 1 ? 6 : -6, 9]); bits(c, h[0], WL, [[-2, -2, 'q'], [1, -3, 'q'], [3, -1, 'q']]); }
};
const swim = Array.from({ length: 6 }, (_, i) => {
  const reach = Math.cos(TAU * i / 6);
  const arm = (r, ph) => [2 + 4 * ph, r, 8.5 + Math.max(0, ph) * 2.5];
  return { ms: 130, lift: -8 + [0, 0, 1, 1, 0, 0][i], sw: reach, noLegs: true, R: arm(6, reach), L: arm(-6, -reach), hu: [0, 0, 0, 1, 1, 0][i], fx: swimPost(i, [7, 8, 9, 7, 8, 9][i]) };
});

// crouch, launch, rise, apex, fall, land. Has a small lift of its own so it reads; the engine adds the real height
const jump = [
  { ms: 90, drop: 2, hu: 1, eyes: 'shut', R: [-1.5, 5.5, 3], L: [-1.5, -5.5, 3] },
  { ms: 70, lift: 2, crouch: -1, hs: [0, 1], R: [0, 5, 10.5], L: [0, -5, 10.5], fR: [-1, 2, 0.5], fL: [-1, -2, 0.5], fx: ctx => { const a = ctx.P([0, 5, -2]), b = ctx.P([0, -5, -2]); dust(ctx.c, a[0], a[1] - 1, 0); dust(ctx.c, b[0], b[1] - 1, 0); } },
  { ms: 110, lift: 5, R: [0, 6, 9.5], L: [0, -6, 9.5], fR: [-1, 2, 2.5], fL: [-1, -2, 1.5] },
  { ms: 110, lift: 6, R: [0, 6.5, 7], L: [0, -6.5, 7], fR: [0, 2, 3.5], fL: [0, -2, 3] },
  { ms: 100, lift: 3, hu: 1, R: [0, 6, 9.5], L: [0, -6, 9.5], fR: [0, 2, 1], fL: [0, -2, 1.5] },
  { ms: 120, drop: 2, hs: [1, -1], eyes: 'shut', R: [0, 6.5, 3], L: [0, -6.5, 3], fx: ctx => { const a = ctx.P([0, 5, 0]), b = ctx.P([0, -5, 0]); dust(ctx.c, a[0], a[1] - 1, 1); dust(ctx.c, b[0], b[1] - 1, 1); } },
];

// ---------- write ----------
const opt = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const ANIMS = { idle, walk, run, dash, punch, attack: attack, chop, hoe, point, swim, jump };
const TOOL_OF = { attack: opt.attack || 'sword', chop: opt.chop || 'axe', hoe: opt.hoe || 'hoe' };

const dir = __dirname;
writePalette(dir, PALETTE);
for (const f of fs.readdirSync(path.join(dir, 'src'))) if (f !== 'palette.txt' && f.endsWith('.txt')) fs.unlinkSync(path.join(dir, 'src', f));
for (const view of Object.keys(VIEWS)) for (const [name, poses] of Object.entries(ANIMS)) {
  let prev = null;
  const frames = poses.map((pose, i) => {
    const out = renderFrame(view, pose, prev, TOOL_OF[name]);
    prev = out.grip;
    const f = { ms: pose.ms, canvas: out.canvas };
    if (out.used) f.layers = { tool: out.tool };
    if (out.toolCut) console.log(`tool leaves the canvas: ${name}_${view} frame ${i}: ${out.toolCut}px`);
    return f;
  });
  writeAnim(dir, `${name}_${view}`, frames);
}
console.log('player: written');
