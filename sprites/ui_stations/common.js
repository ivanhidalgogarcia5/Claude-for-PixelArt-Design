// Parts shared by the work-station screens (generate.js): the furnace screen's pieces (sprites/ui_furnace) rebuilt
// here because its generator writes files when required, plus wall textures, wooden trays and sample icons.
const path = require('path');
const fs = require('fs');
const { hash } = require('../../tools/pixgen');
const PNG = require('../../tools/png');
const UI = require('../ui_inventory/generate');
const { C, Img, box, stamp, text, textR, textW, button } = UI;

const PW = 232, PH = 256, CX = 116;                       // every station panel, like the furnace's
const STATUS = { x: 12, y: 206, w: 208, h: 26 };

// ---- palettes ----
const ST = { mortar: '38334a', s0: '4d4a63', s1: '67647e', s1b: '716c80', s2: '86849c', s3: 'a8a6b8', s4: 'cfccd4' }; // the furnace's stone
const IR = { o: '20243a', d: '414a64', m: '64748e', l: '96a8bc', h: 'd6e2ee' };
const FIRE = ['fff6c0', 'ffd24c', 'ff8c24', 'e8461a', 'a02818'];
const BRK = { mortar: '4a2a2c', s0: '663432', s1: '84443a', s1b: '8e4c3e', s2: 'a6604a', s3: 'c4825e', s4: 'e2ae86' };    // kitchen brick
const PLA = ['f4ecda', 'e2d6bc', 'c9b898', 'a5916f', '7c6a52'];                                                        // plaster
const TIM = ['3a2216', '5a3622', '7a4a2c', '9a6038', 'b87c48', 'd49c62'];                                              // timber, dark to light
const REED = ['7e6236', 'a4874c', 'c4a866', 'dcc486', 'efdea8'];                                                       // reed mat
const BARN = ['281c18', '36261e', '443026', '523c2e', '624a38'];                                                       // shed planks
const SOOT = { mortar: '1c1a24', s0: '272532', s1: '33313f', s1b: '393746', s2: '464456', s3: '5e5c74', s4: '807e96' }; // smithy wall
const PINE = ['5e4024', '8a6238', 'b08450', 'd0a46c', 'e6c08a'];                                                       // pegboard
const CI = ['14151e', '222431', '313445', '464a5f', '62677f', '8c92ab'];                                               // cast iron
const BREW = ['d8ff9a', '7cdc5a', '34a04a', '1e6038', '123a26'];
const COP = ['5a2a1a', '8e4a28', 'c07440', 'e8a868', 'fbd8a8'];
const STEW = ['fbd890', 'e8a858', 'c47a38', '8e4a22'];
const GLASS = ['eaf6fa', 'b8dce8', '7aa8bc'];

// ---- wall textures: each returns a colour for (x, y) ----
// running bond: courses `bh` tall, blocks `bw` long; light top/left lip, dark bottom/right lip, mortar between
const bond = (P, bw = 20, bh = 10, seed = 5, off = [3, 11]) => (x, y) => {
  const course = Math.floor(y / bh), u = x + off[course % 2], v = y % bh, a = u % bw;
  if (v === bh - 1 || a === bw - 1) return P.mortar;
  if (v === 0 || a === 0) return P.s2;
  if (v === bh - 2 || a === bw - 2) return P.s0;
  return hash(Math.floor(u / bw), course, seed) < 0.3 ? P.s1b : P.s1;
};
// vertical planks `pw` wide with grain and a nail at the top and bottom of each board (ramp dark..light)
const planksV = (R, pw = 14, seed = 3) => (x, y) => {
  const b = Math.floor(x / pw), a = x % pw;
  if (a === pw - 1) return R[0];
  if (a === 0) return R[3];
  const g = hash(b, Math.floor((y + b * 7) / 9), seed);
  return g < 0.12 ? R[1] : a === pw - 2 ? R[1] : R[2];
};
// horizontal boards `ph` tall (pegboard): holes on a grid
const planksH = (R, ph = 12, seed = 4) => (x, y) => {
  const b = Math.floor(y / ph), a = y % ph, u = x + (b % 2) * 37;
  if (a === ph - 1) return R[0];
  if (a === 0) return R[4];
  if (u % 61 === 60) return R[1];
  if (a === 5 && x % 8 === 4) return R[0];        // peg holes
  return hash(Math.floor(u / 9), b, seed) < 0.15 ? R[2] : R[3];
};
// woven reed mat: over-under strips 4px, light catching the raised ones
const reed = R => (x, y) => {
  const cx = Math.floor(x / 4), cy = Math.floor(y / 4), over = (cx + cy) % 2 === 0;
  const a = over ? x % 4 : y % 4;
  if (a === 3) return R[0];
  return over ? (a === 0 ? R[4] : R[3]) : (a === 0 ? R[2] : R[1]);
};

// silhouette painter: outline, a lit rim top/left, a dark rim bottom/right, the texture inside
function body(w, h, inside, fill, lit, dark, ol = C.ol) {
  const im = new Img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    if (edge) { im.set(x, y, ol); continue; }
    const l = !inside(x, y - 2) || !inside(x - 2, y), d = !inside(x + 2, y) || !inside(x, y + 2);
    im.set(x, y, l && lit ? lit : d && dark ? dark : fill(x, y));
  }
  return im;
}
// rectangle painted with a texture, outlined, lit top-left
function slab(im, x0, y0, w, h, fill, lit, dark) {
  const inn = (x, y) => x >= x0 && y >= y0 && x < x0 + w && y < y0 + h;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const edge = !inn(x - 1, y) || !inn(x + 1, y) || !inn(x, y - 1) || !inn(x, y + 1);
    im.set(x, y, edge ? C.ol : (y === y0 + 1 || x === x0 + 1) && lit ? lit : (y === y0 + h - 2 || x === x0 + w - 2) && dark ? dark : fill(x, y));
  }
}
// round log lying across (x0..x1) at y0, `th` thick: lit top, dark underside, bark streaks
function logH(im, x0, x1, y0, th = 8, R = TIM) {
  for (let y = y0; y < y0 + th; y++) for (let x = x0; x <= x1; x++) {
    const v = y - y0, edge = v === 0 || v === th - 1 || x === x0 || x === x1;
    const t = v / (th - 1), streak = hash(Math.floor(x / 5), v, 8) < 0.18;
    im.set(x, y, edge ? C.ol : t < 0.25 ? R[5] : t < 0.5 ? (streak ? R[3] : R[4]) : t < 0.8 ? (streak ? R[2] : R[3]) : R[2]);
  }
  for (const x of [x0 + 1, x1 - 1]) for (let y = y0 + 1; y < y0 + th - 1; y++) im.set(x, y, (y - y0) % 2 ? R[4] : R[3]); // end grain
}
function postV(im, x0, y0, y1, w = 12, R = TIM) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x < x0 + w; x++) {
    const u = x - x0, edge = u === 0 || u === w - 1 || y === y0 || y === y1;
    const s = u / (w - 1), streak = hash(u, Math.floor(y / 6), 9) < 0.15;
    im.set(x, y, edge ? C.ol : s < 0.25 ? R[5] : s < 0.55 ? (streak ? R[3] : R[4]) : s < 0.8 ? (streak ? R[2] : R[3]) : R[2]);
  }
}
// rope lashing: a few diagonal turns of cord across a joint
function lashing(im, x, y, w, h) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const d = (i + j) % 4;
    if (d === 0) im.set(x + i, y + j, C.ol); else if (d === 1) im.set(x + i, y + j, 'efdcae'); else if (d === 2) im.set(x + i, y + j, 'd2b880');
  }
}
const cord = (im, x, y0, y1) => { for (let y = y0; y <= y1; y++) { im.set(x, y, y % 2 ? 'efdcae' : 'c8a870'); im.set(x + 1, y, C.ol); } };

// ---- pieces from the furnace screen ----
function plaque(im, x0, y0, w, h) { // leather plate with brass ends
  box(im, x0, y0, w, h, C.ol, (x, y) => (y === y0 + 1 ? C.lea3 : y === y0 + h - 2 ? C.lea1 : C.lea2), 2);
  for (const [x, hi] of [[x0 + 1, true], [x0 + 2, false], [x0 + w - 3, true], [x0 + w - 2, false]])
    for (let y = y0 + 2; y <= y0 + h - 3; y++) im.set(x, y, hi ? C.br2 : C.br1);
}
const plaqueText = (im, x, y, w, h, s) => { const tx = x + Math.floor((w - textW(s)) / 2), ty = y + Math.floor((h - 5) / 2); text(im, tx, ty + 1, s, C.sl0); text(im, tx, ty, s, C.pg0); };
function ironFrame(im, x0, y0, w, h) { // riveted iron tray the slots sink into
  box(im, x0, y0, w, h, C.ol, (x, y) => {
    const e = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y);
    if (e === 1) return x === x0 + 1 || y === y0 + 1 ? IR.l : IR.d;
    if (e === 2) return IR.m;
    return x === x0 + 3 || y === y0 + 3 ? IR.o : IR.d;
  }, 2);
  for (const [x, y] of [[x0 + 2, y0 + 2], [x0 + w - 3, y0 + 2], [x0 + 2, y0 + h - 3], [x0 + w - 3, y0 + h - 3]]) im.set(x, y, IR.h);
}
function woodFrame(im, x0, y0, w, h, R = TIM) { // the same tray in timber, pegged instead of riveted
  box(im, x0, y0, w, h, C.ol, (x, y) => {
    const e = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y);
    if (e === 1) return x === x0 + 1 || y === y0 + 1 ? R[5] : R[2];
    if (e === 2) return R[3];
    return x === x0 + 3 || y === y0 + 3 ? R[0] : R[1];
  }, 2);
  for (const [x, y] of [[x0 + 2, y0 + 2], [x0 + w - 3, y0 + 2], [x0 + 2, y0 + h - 3], [x0 + w - 3, y0 + h - 3]]) im.set(x, y, R[0]);
}
function outputSlot(state, f = 0) { // the furnace's 30x30 result slot (ui_furnace_output): normal, ready
  const im = new Img(30, 30), w = 30, ready = state === 'ready';
  const rim = ready ? (f ? [C.cu0, C.cu1, C.br2] : [C.cu1, C.br2, C.br1]) : [C.br2, C.br1, C.br0];
  box(im, 0, 0, w, w, C.ol, (x, y) => {
    const e = Math.min(x, y, w - 1 - x, w - 1 - y);
    if (e === 1) return x === 1 || y === 1 ? rim[0] : rim[2];
    if (e === 2) return rim[1];
    if (e === 3) return C.sl0;
    return x === 4 || y === 4 ? C.sl1 : x === w - 5 || y === w - 5 ? C.sl3 : C.sl2;
  }, 2);
  return im;
}
// 22x22 slot with a brass rim: an item in place that is done (drying rack); 2-frame pulse
function readySlot(f = 0) {
  const im = new Img(22, 22), rim = f ? [C.cu0, C.cu1] : [C.cu1, C.br2];
  box(im, 0, 0, 22, 22, C.br0, (x, y) => (x === 1 || y === 1 ? rim[0] : x === 20 || y === 20 ? rim[1] : x === 2 || y === 2 ? C.sl1 : C.sl2));
  return im;
}
const FLAME = (() => {
  const im = stamp(['....a....', '...aa....', '...aab...', '..aabb...', '.aawabb..', '.awwabbc.', '.awwwabc.', '..awwbc..', '...ccc...'], { a: FIRE[2], b: FIRE[3], c: FIRE[4], w: FIRE[0] });
  im.outline(C.ol); return im;
})();
// gauge fill strip, 3 bands from light to dark with a slow ripple (ramp of 4)
function fillStrip(w, ramp, f = 0, h = 5) {
  const im = new Img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x === 0 && (y === 0 || y === h - 1)) continue;
    const wave = (x + f * 2 + Math.round(2 * Math.sin((x + y * 3) * 0.6))) % 12 < 4;
    const b = h === 5 ? [0, wave ? 0 : 1, wave ? 1 : 2, 2, 3][y] : [wave ? 0 : 1, 2, 3][y];
    im.set(x, y, ramp[b]);
  }
  return im;
}
function gauge(im, x, y, w) { UI.bar && im.blit(UI.bar('frame', w), x, y); }
function statusPanel(im) { im.blit(UI.panel('info', STATUS.w, STATUS.h), STATUS.x, STATUS.y); im.blit(UI.smallSlot(false), STATUS.x + 4, STATUS.y + 4); }
const btnText = (T, x, y, w, s) => { const tx = x + Math.floor((w - textW(s)) / 2); text(T, tx, y + 4, s, C.sl0); text(T, tx, y + 3, s, C.pg0); };
// small square button with a glyph (stepper - and +)
function glyphButton(w, h, rows) {
  const im = button(false, w, h), g = stamp(rows, { '#': C.pg0 }), gx = Math.floor((w - g.w) / 2), gy = Math.floor((h - 2 - g.h) / 2);
  im.blit(g.map(() => C.sl0), gx, gy + 1); im.blit(g, gx, gy);
  return im;
}
const MINUS = ['#####'], PLUS = ['..#..', '..#..', '#####', '..#..', '..#..'];
function field(w) { const im = new Img(w, 13); box(im, 0, 0, w, 13, C.pg4, (x, y) => x === 1 || y === 1 ? C.pg3 : y === 11 ? C.pgI : C.pg0, 2); return im; }
function search(w) {
  const im = field(w);
  im.blit(stamp(['.###.', '#...#', '#...#', '#...#', '.###.'], { '#': C.ink2 }), 4, 3); im.set(9, 8, C.ink2); im.set(10, 9, C.ink2);
  return im;
}
function listRow(selected, w, h = 22) { const im = new Img(w, h); box(im, 0, 0, w, h, selected ? C.br1 : C.pg3, (x, y) => selected && x === 1 ? C.br2 : y === h - 2 ? C.pg1 : C.pg0, 2); return im; }
const arrowR = () => stamp(['...#...', '....#..', '######.', '....#..', '...#...'], { '#': C.ink });

// ---- sample item icons for the demos: the game's own 16x16 icons when a_game sits next to this repo ----
const ICON_DIR = path.join(__dirname, '..', '..', '..', 'a_game', 'Assets', '_Game', 'Art', 'Items');
const iconCache = {};
function icon(name, tint) {
  const key = name + (tint || '');
  if (iconCache[key]) return iconCache[key];
  const im = new Img(16, 16), file = path.join(ICON_DIR, name + '_icon.png');
  if (fs.existsSync(file)) {
    const p = PNG.read(file);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const o = (y * p.w + x) * 4; if (p.data[o + 3] < 128) continue;
      let [r, g, b] = [p.data[o], p.data[o + 1], p.data[o + 2]];
      const lum = 0.3 * r + 0.59 * g + 0.11 * b;
      if (tint === 'dried') [r, g, b] = [lum * 1.1 + 45, lum * 0.82 + 18, lum * 0.38];  // sun-dried: golden brown
      if (tint === 'jerky') [r, g, b] = [r * 0.55 + 20, g * 0.42, b * 0.4];              // cured meat: dark
      im.set(x, y, [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''));
    }
  } else box(im, 2, 2, 12, 12, C.ol, () => C.k2); // no game folder: a grey stand-in
  return (iconCache[key] = im);
}
const count = (T, xr, y, n) => { if (n !== 1) textR(T, xr, y, String(n), C.pg0, C.ol); };

module.exports = {
  PW, PH, CX, STATUS, ST, IR, FIRE, BRK, PLA, TIM, REED, BARN, SOOT, PINE, CI, BREW, COP, STEW, GLASS,
  bond, planksV, planksH, reed, body, slab, logH, postV, lashing, cord,
  plaque, plaqueText, ironFrame, woodFrame, outputSlot, readySlot, FLAME, fillStrip, gauge, statusPanel, btnText,
  glyphButton, MINUS, PLUS, field, search, listRow, arrowR, icon, count,
};
