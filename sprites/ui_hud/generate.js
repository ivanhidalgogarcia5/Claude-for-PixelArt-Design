// In-game HUD for a 640x360 screen, in the art style of the inventory book: leather, parchment, brass corners, sunken slots.
// This one script writes every ui_hud* sprite plus layout.json (where each module goes and every rect the engine needs):
//   ui_hud_unit    portrait medallion + stepped plate with health, food and mana, player name plaque under the portrait
//   ui_hud_status  row above the game's hotbar, same width: stamina, brass diamond that fills with experience, worn armour
//   ui_hud_gear    9x9 armour icons for that row, one tag per <piece>_<state> (empty, ok, worn, broken)
//   ui_hud_compass long strip at the top of the screen for map markers, with a brass compass diamond in the middle
//   ui_hud_needle  21x21 compass needle, one tag per direction (n, ne, e, se, s, sw, w, nw)
//   ui_hud_dial    21x21 day/night dial contents, one tag per time of day (dawn, day, dusk, night)
//   ui_hud_map     minimap frame (transparent 128x72 hole), north tab, thermometer, day/night diamond and gold tab
//   ui_hud_quests  quest tracker: title plaque + marker + parchment note, main quest and side quest
//   ui_hud         every module composed on the 640x360 screen, to judge the whole
// The hotbar itself stays the game's own; layout.json records its rect (hotbar_reference), measured from a screenshot.
// Tags: chrome = for the game (no values, no text; layer "fill" = bars full, crop it per value), demo = sample values and text,
// *_anim = 24 frames with the looping bar animations of tools/hud.js. Text is not baked into chrome: the engine draws it.
// Run: node sprites/ui_hud/generate.js
const fs = require('fs');
const path = require('path');
const { hash } = require('../../tools/pixgen');
const { T, MS, PAL, RAMP, drawIcon, drawFill, drawMap } = require('../../tools/hud');
const { C, Img, box, rounded, stamp, text, textR, textW, socket, bar, panel, writeSprite, one } = require('../ui_inventory/generate');

const SCREEN = { w: 640, h: 360 };
const HOTBAR = { x: 222, y: 329, w: 196, h: 26 }; // the game's own hotbar
// which value goes in which bar: swap names here to rearrange the HUD
const UNIT_BARS = ['health', 'hunger', 'mana'], STATUS_BAR = 'stamina';
const SAMPLE = { health: 0.82, hunger: 0.6, mana: 0.6, stamina: 0.92, level: 0.72 };
const LABEL = { health: '20/24', hunger: '12/20', mana: '9/15' };
const LEVEL = '6', DEFENSE = '12', NAME = 'JAIME DEL MONTE';
// drawing style per value where it differs from the value's name in tools/hud.js
const STYLE = { mana: 'magic' };
const XP_RAMP = [C.r1, C.r2, C.o2, C.o3, C.y2, C.y3, C.cu0]; // bottom to top; the last is only reached by lit edges

// lets the Canvas-based drawing of tools/hud.js paint on an Img
const adapt = (im, skip = () => false) => ({
  set(x, y, k) { if (!skip(x, y)) im.set(x, y, PAL[k]); },
  stamp(x, y, rows) { rows.forEach((r, j) => [...r].forEach((k, i) => { if (k !== '.') this.set(x + i, y + j, k); })); },
});
const flipH = im => { const o = new Img(im.w, im.h); for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) o.px[y][x] = im.px[y][im.w - 1 - x]; return o; };
const empty = im => new Img(im.w, im.h);
const mod = (a, n) => ((a % n) + n) % n;

// ---- shared chrome ----
// book-cover plate over any mask: outline, leather, page seam, parchment. Light comes from the top-left.
function plate(im, inside, x0, y0, w, h, { stack = false } = {}) {
  const dist = new Map(), key = (x, y) => x + y * 4096;
  const d = (x, y) => (inside(x, y) ? dist.get(key(x, y)) ?? 99 : -1);
  for (let pass = 0; pass < 6; pass++) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inside(x, y) || dist.has(key(x, y))) continue;
    if ([[0, -1], [-1, 0], [1, 0], [0, 1]].some(([i, j]) => d(x + i, y + j) === pass - 1)) dist.set(key(x, y), pass);
    if (pass === 5) dist.set(key(x, y), 5);
  }
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inside(x, y)) continue;
    const k = d(x, y), lit = d(x, y - 1) < k || d(x - 1, y) < k;
    let c;
    if (k === 0) c = C.ol;
    else if (k === 1) c = lit ? C.lea3 : C.lea1;
    else if (k === 2) c = hash(x, y, 3) < 0.05 ? C.lea1 : C.lea2;
    else if (k === 3) c = C.pg4;
    else if (k === 4) c = lit ? C.pg0 : C.pg2;
    else c = hash(x, y, 7) < 0.015 ? C.pgI : C.pg1;
    im.set(x, y, c);
  }
  if (stack) for (let x = x0; x < x0 + w; x++) { // stacked page edges along the bottom
    if (d(x, y0 + h - 5) >= 4) im.set(x, y0 + h - 5, C.pg3);
    if (d(x, y0 + h - 6) >= 4) im.set(x, y0 + h - 6, C.pg1);
  }
}

// brass L plates as on the book, with a dark rim where they sit on the leather; which = 'tl tr bl br'
function brass(im, x0, y0, w, h, which = 'tl tr bl br', L = 11, Th = 4) {
  for (const corner of which.split(' ')) {
    const fx = corner[1] === 'r', fy = corner[0] === 'b';
    const U = x => (fx ? x0 + w - 1 - x : x - x0), V = y => (fy ? y0 + h - 1 - y : y - y0);
    const ins = (x, y) => { const u = U(x), v = V(y); return u >= 0 && v >= 0 && ((u < L && v < Th) || (u < Th && v < L)) && u + v >= 2; };
    const bx0 = fx ? x0 + w - L - 1 : x0 - 1, by0 = fy ? y0 + h - L - 1 : y0 - 1;
    for (let y = by0; y <= by0 + L + 1; y++) for (let x = bx0; x <= bx0 + L + 1; x++) {
      if (ins(x, y)) im.set(x, y, !ins(x, y - 1) || !ins(x - 1, y) ? C.br2 : !ins(x, y + 1) || !ins(x + 1, y) ? C.br0 : C.br1);
      else if ((ins(x - 1, y) || ins(x + 1, y) || ins(x, y - 1) || ins(x, y + 1)) && U(x) >= 0 && V(y) >= 0 && U(x) + V(y) >= 2) im.set(x, y, C.ol);
    }
    im.set(fx ? x0 + w - 3 : x0 + 2, fy ? y0 + h - 3 : y0 + 2, C.br3);
  }
}

// small leather plaque with brass ends and rivets, same as the character's name plate on the book
function plaque(im, x0, y0, w, h, ends = true) {
  box(im, x0, y0, w, h, C.ol, (x, y) => (y === y0 + 1 ? C.lea3 : y === y0 + h - 2 ? C.lea1 : C.lea2), 2);
  if (!ends) return;
  for (const [x, hi] of [[x0 + 1, true], [x0 + 2, false], [x0 + w - 3, true], [x0 + w - 2, false]])
    for (let y = y0 + 2; y <= y0 + h - 3; y++) im.set(x, y, hi ? C.br2 : C.br1);
}
const plaqueText = (im, x, y, s) => { text(im, x, y + 1, s, C.sl0); text(im, x, y, s, C.pg0); };

// bar well (ui_bar's frame at any width) + fill. value = null leaves the fill out
function well(im, x, y, w) { im.blit(bar('frame', w), x, y); }
function fillBar(im, x, y, w, name, t, value, mirrored = false) {
  const inner = w - 2, tmp = new Img(inner, 5);
  const corner = (px, py) => px === 0 && (py === 0 || py === 4); // keep the well's rounded end
  drawFill(adapt(tmp, corner), -13, -4, STYLE[name] || name, t, value, inner + 15);
  im.blit(mirrored ? flipH(tmp) : tmp, x + 1, y + 1);
}
// icon in a sunken socket, as in the inventory's stat card
function iconSocket(im, x, y, name, t) { im.blit(socket(), x, y); drawIcon(adapt(im), x + 1, y + 1, STYLE[name] || name, t); }

const fillRect = (x, y, w, dir = 'right') => ({ x: x + 1, y: y + 1, w: w - 2, h: 5, dir });

// ---- portrait + stepped plate ----
const UNIT = {
  w: 200, h: 67, name: { x: 0, y: 56, h: 11, pad: 6 },
  plate: { x: 48, y: 3 }, wideR: 199, wideB: 39, narrowR: 157, narrowB: 53,
  portrait: { cx: 28, cy: 28, r: 21 },
  rows: [9, 23, 37], icon: 57, barX: 69, barW: [96, 96, 62], textR: [193, 193, 151],
};
function portraitBase(im) {
  const S = 56, c = 27.5;
  box(im, 0, 0, S, S, C.ol, (x, y) => (x === 1 || y === 1 ? C.lea3 : x === S - 2 || y === S - 2 ? C.lea1 : hash(x, y, 3) < 0.05 ? C.lea1 : C.lea2), 2);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = y - c, r = Math.hypot(dx, dy), s = (dx * 0.55 + dy * 0.85) / Math.max(r, 1);
    if (r <= 21) { // hero window: night-blue backdrop, lighter towards the floor, dithered between bands (ui_panel window)
      const t = (y - 7) / 42, band = t < 0.42 ? 0 : t < 0.5 ? ((x + y) % 2 ? 0 : 1) : t < 0.72 ? 1 : t < 0.8 ? ((x + y) % 2 ? 1 : 2) : 2;
      im.set(x, y, [C.win1, C.win2, C.win3][band]);
    } else if (r <= 22) im.set(x, y, C.ol);
    else if (r <= 24.4) im.set(x, y, s < -0.55 ? C.br3 : s < 0.2 ? C.br2 : s < 0.7 ? C.br1 : C.br0);
    else if (r <= 25.4) im.set(x, y, C.ol);
  }
  brass(im, 0, 0, S, S);
}
// placeholder bust so the demo reads; the game draws its own character inside { cx, cy, r }
function bust(im) {
  const P = new Img(56, 56);
  const HAIR = ['2a6a9c', '4a9fd2', '86d3ec'], SKIN = ['f6d3ae', 'd99c7c'], TUNIC = [C.w1, C.w2, C.lea3];
  for (let y = 36; y < 56; y++) for (let x = 0; x < 56; x++) { // shoulders
    const dx = (x + 0.5 - 28) / 14, dy = (y + 0.5 - 52) / 15;
    if (dx * dx + dy * dy <= 1) P.set(x, y, dx < -0.45 ? TUNIC[2] : dx > 0.45 ? TUNIC[0] : TUNIC[1]);
  }
  for (const [x, y] of [[26, 38], [27, 39], [28, 39], [29, 38]]) P.set(x, y, C.y2); // collar clasp
  for (let y = 12; y < 42; y++) for (let x = 0; x < 56; x++) { // face
    const dx = (x + 0.5 - 28) / 10.5, dy = (y + 0.5 - 26) / 11;
    if (dx * dx + dy * dy <= 1) P.set(x, y, dx > 0.62 || dy > 0.78 ? SKIN[1] : SKIN[0]);
  }
  for (let y = 10; y < 36; y++) for (let x = 0; x < 56; x++) { // hair: cap, a zigzag fringe and locks beside the face
    const dx = (x + 0.5 - 28) / 12.5, dy = (y + 0.5 - 22) / 12;
    if (dx * dx + dy * dy > 1) continue;
    const fringe = 22 + ((x >> 1) * 7 % 3) + (x > 28 ? 1 : 0);
    if (y >= fringe && Math.abs(x + 0.5 - 28) < 9.5) continue;
    const s = dx * 0.55 + dy * 0.85;
    P.set(x, y, s < -0.5 ? HAIR[2] : s < 0.25 ? HAIR[1] : HAIR[0]);
  }
  for (const x of [22, 32]) { P.rect(x, 27, 2, 4, C.ink); P.set(x, 27, C.pg0); }
  P.set(27, 34, SKIN[1]); P.set(28, 34, SKIN[1]);
  P.outline(C.ol);
  const { cx, cy, r } = UNIT.portrait;
  for (let y = 0; y < 56; y++) for (let x = 0; x < 56; x++) if (P.px[y][x] && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) im.set(x, y, P.px[y][x]);
}
function unit(t, demo) {
  const U = UNIT, { x: px, y: py } = U.plate, im = new Img(U.w, U.h), fill = empty(im);
  const wide = rounded(px, py, U.wideR - px + 1, U.wideB - py + 1, 2), narrow = rounded(px, py, U.narrowR - px + 1, U.narrowB - py + 1, 2);
  plate(im, (x, y) => wide(x, y) || narrow(x, y), px, py, U.w - px, U.h - py);
  brass(im, px, py, U.wideR - px + 1, U.wideB - py + 1, 'tr br', 9, 3);
  brass(im, px, py, U.narrowR - px + 1, U.narrowB - py + 1, 'br', 9, 3);
  portraitBase(im);
  UNIT_BARS.forEach((name, i) => {
    const y = U.rows[i];
    iconSocket(im, U.icon, y, name, t);
    well(im, U.barX, y + 2, U.barW[i]);
    fillBar(demo ? im : fill, U.barX, y + 2, U.barW[i], name, t, demo ? SAMPLE[name] : 1);
    if (demo && LABEL[name]) textR(im, U.textR[i], y + 3, LABEL[name], C.ink);
  });
  if (demo) bust(im);
  // name plaque right under the portrait, as long as the name (nine-slice, 4px caps)
  const N = U.name, nw = (demo ? textW(NAME) : 20) + 2 * N.pad;
  plaque(im, N.x, N.y, nw, N.h);
  if (demo) plaqueText(im, N.x + N.pad, N.y + 3, NAME);
  return { img: im, layers: { fill }, ms: t === null ? 100 : MS };
}
const unitRects = () => ({
  name: { x: UNIT.name.x, y: UNIT.name.y, h: UNIT.name.h, text_x: UNIT.name.x + UNIT.name.pad, text_y: UNIT.name.y + 3, pad: UNIT.name.pad, nine_slice_caps: 4 },
  fills: Object.fromEntries(UNIT_BARS.map((n, i) => [n, fillRect(UNIT.barX, UNIT.rows[i] + 2, UNIT.barW[i])])),
  portrait: UNIT.portrait,
  text: Object.fromEntries(UNIT_BARS.map((n, i) => [n, { xr: UNIT.textR[i], y: UNIT.rows[i] + 3 }])),
});

// brass diamond; cxL..cxR is its centre, 2px wide when it has to sit on an even width. window(x, y) paints the inside
function diamond(im, cxL, cxR, cy, r, window) {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cxL - r; x <= cxR + r; x++) {
    const dx = x < cxL ? cxL - x : x > cxR ? x - cxR : 0, d = dx + Math.abs(y - cy);
    if (d > r) continue;
    const lit = (x < cxL ? -dx : dx) + (y - cy) < 0;
    if (d === r || d === r - 3) im.set(x, y, C.ol);
    else if (d > r - 3) im.set(x, y, d === r - 1 ? (lit ? C.br3 : C.br1) : lit ? C.br2 : C.br0);
    else window(x, y);
  }
}

// ---- row above the hotbar: stamina <experience diamond> armour ----
const STATUS = {
  w: HOTBAR.w, h: 29, cxL: 97, cxR: 98, cy: 14, r: 14, rail: { y: 8, h: 13 }, barX: 2, barW: 80,
  xp: { x: 87, y: 4, w: 22, h: 21 }, gearX: 116, gearPitch: 15, badge: { x: 179, y: 5, w: 17, h: 19 },
};
const GEAR = ['helmet', 'armor', 'boots', 'shield'];
const GEAR_ICON = {
  helmet: ['...AAA...', '..AabbA..', '.AaabbcA.', '.AabbbcA.', '.AAAAAAA.', '.AbAbAcA.', '.AbbbbcA.', '..AbbcA..', '...AAA...'],
  armor: ['.AA...AA.', 'AaaAAAbcA', 'AaabbbbcA', '.AabbbcA.', '.AabbbcA.', '.AabbbcA.', '.AabbbcA.', '.AbbbbcA.', '.AAAAAAA.'],
  boots: ['..AAAA...', '..AabA...', '..AabA...', '..AabA...', '..AabbAA.', '..AabbbcA', '..AabbbcA', '..AcccccA', '..AAAAAAA'],
  shield: ['.AAAAAAA.', 'AaabbbbcA', 'AaabbbbcA', 'AaabbbbcA', 'AaabbbbcA', '.AabbbcA.', '.AabbbcA.', '..AbbcA..', '...AAA...'],
};
const GEAR_STATE = {
  empty: { A: C.pg4, a: C.pg3, b: C.pg3, c: C.pg3 }, // no piece: the shape engraved, as on the empty equipment slots
  ok: { A: C.ol, a: C.m3, b: C.m2, c: C.m1 },
  worn: { A: C.ol, a: C.o3, b: C.o2, c: C.o1 },
  broken: { A: C.ol, a: C.r3, b: C.r2, c: C.r1 },
};
const gearIcon = (piece, state) => stamp(GEAR_ICON[piece], GEAR_STATE[state]);
const DEMO_GEAR = { helmet: 'ok', armor: 'worn', boots: 'broken', shield: 'empty' };

// experience colour of diamond pixel (x, y): lit from the top-left; t adds a slow sweep and gold twinkles
function xpPixel(x, y, t) {
  const S = STATUS, X = S.xp, u = (y - X.y) / (X.h - 1), ramp = XP_RAMP;
  // red at the bottom through orange to yellow at the top, dithered where two bands meet
  const b = (1 - u) * (ramp.length - 2);
  let i = Math.floor(b) + ((b % 1) > 0.7 && (x + y) % 2 ? 1 : 0);
  if (x - S.cxL + (y - S.cy) < -5) i += 1;
  if (t !== null) {
    if (mod(x + y - 3 * t, 3 * T) < 5) i += 1;
    for (const [sx, sy, ph] of [[92, 15, 0], [103, 13, 8], [97, 20, 15]]) {
      const p = mod(t + ph, T);
      if (p < 4 && x === sx && y === sy) return p >= 1 && p < 3 ? PAL.K : C.y3;
    }
  }
  return ramp[Math.min(i, ramp.length - 1)];
}
function defBadge(im, value) {
  const { x: x0, y: y0, w, h } = STATUS.badge;
  const ins = (x, y) => { // heraldic shield: square shoulders, tapering to a point
    const j = y - y0, half = j <= 10 ? 8 : 18 - j;
    if (j < 0 || j >= h) return false;
    if (j === 0 && (x === x0 || x === x0 + w - 1)) return false;
    return Math.abs(x - (x0 + 8)) <= half;
  };
  const rim = (x, y) => !ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1);
  const deep = (x, y) => [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => rim(x + a, y + b));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!ins(x, y)) continue;
    const lit = x - x0 < 8;
    im.set(x, y, rim(x, y) ? C.ol : deep(x, y) ? (lit ? C.br2 : C.br1) : y === y0 + 2 ? C.lea3 : lit ? C.lea2 : C.lea1);
  }
  if (value) plaqueText(im, x0 + ((w - textW(value)) >> 1), y0 + 5, value);
}
function status(t, demo) {
  const K = STATUS, im = new Img(K.w, K.h), fill = empty(im);
  const { y: ry, h: rh } = K.rail, by = ry + 3;
  const railRow = (x, y) => (x === 1 || y === ry + 1 ? C.lea3 : y === ry + rh - 2 ? C.lea1 : y === ry + 2 ? C.pg0 : y === ry + rh - 3 ? C.pg2 : C.pg1);
  const right = new Img(K.w, K.h);
  box(right, 8, ry, K.cxL - 7, rh, C.ol, railRow, 2);
  box(im, 0, ry, K.cxL + 1, rh, C.ol, railRow, 2);
  im.blit(flipH(right), 0, 0);
  well(im, K.barX, by, K.barW);
  fillBar(demo ? im : fill, K.barX, by, K.barW, STATUS_BAR, t, demo ? SAMPLE[STATUS_BAR] : 1);
  // armour: one medallion per piece, its colour says the piece's state; the shield badge totals the defense
  GEAR.forEach((piece, i) => {
    const x0 = K.gearX + i * K.gearPitch, y0 = K.cy - 7;
    for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
      const r = Math.hypot(x - 7, y - 7), s = x + y - 14;
      if (r <= 7.5) im.set(x0 + x, y0 + y, r > 6.5 ? C.ol : s < -3 ? C.br2 : s < 4 ? C.br1 : C.br0);
    }
    im.blit(socket(), x0 + 2, y0 + 2);
    im.blit(gearIcon(piece, demo ? DEMO_GEAR[piece] : 'empty'), x0 + 3, y0 + 3);
  });
  defBadge(im, demo ? DEFENSE : null);
  // experience: the window fills from the bottom; layer "fill" holds it full, crop it from the top per value
  const fillTop = K.xp.y + Math.round(K.xp.h * (1 - SAMPLE.level));
  const xpFill = empty(im);
  diamond(im, K.cxL, K.cxR, K.cy, K.r, (x, y) => {
    im.set(x, y, y === K.xp.y ? C.ol : C.lea0);
    if (!demo) xpFill.set(x, y, xpPixel(x, y, t));
    else if (y >= fillTop) im.set(x, y, y === fillTop ? C.cu0 : xpPixel(x, y, t));
  });
  if (demo) text(im, K.cxL + 1 - (textW(LEVEL) >> 1), K.cy - 2, LEVEL, C.pg0, C.ol);
  else fill.blit(xpFill, 0, 0);
  return { img: im, layers: { fill }, ms: t === null ? 100 : MS };
}
const statusRects = () => {
  const K = STATUS;
  return {
    fills: { [STATUS_BAR]: fillRect(K.barX, K.rail.y + 3, K.barW), experience: { ...K.xp, dir: 'up' } },
    gear: Object.fromEntries(GEAR.map((p, i) => [p, { x: K.gearX + i * K.gearPitch + 3, y: K.cy - 4, w: 9, h: 9 }])),
    text: { level: { cx: K.cxL + 1, y: K.cy - 2 }, defense: { cx: K.badge.x + 8, y: K.badge.y + 5 } },
  };
};

// ---- compass strip at the top of the screen: markers go on the parchment, the needle in the diamond ----
const DIAL = 21;
const COMPASS = { w: 217, h: 29, cx: 108, cy: 14, r: 14, rail: { y: 10, h: 9 }, needle: 21 };
const DIRS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
const compassMarkers = () => { const { y, h } = COMPASS.rail; return { x: 3, y, w: COMPASS.w - 6, h, center_x: COMPASS.cx }; }; // markers up to 9px tall cover the whole strip
function rose() {
  const S = DIAL, c = S >> 1, im = new Img(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = y - c, ax = Math.abs(dx), ay = Math.abs(dy), d = ax + ay;
    if (d > c) continue;
    im.set(x, y, d === c ? (dx + dy < 0 ? C.pg0 : C.pg2) : C.pg1);
    // four-point star with one shaded facet per point
    const lo = Math.min(ax, ay), hi = Math.max(ax, ay);
    if (d < c && hi <= 8 && lo <= (hi <= 2 ? 2 : hi <= 5 ? 1 : 0)) im.set(x, y, (ax >= ay ? dy >= 0 : dx >= 0) ? C.pg3 : C.pg2);
  }
  // north is a red point, the other three are ink
  for (const [x, y] of [[c, 0], [c, 1], [c - 1, 1], [c + 1, 1], [c, 2]]) im.set(x, y, x === c + 1 ? C.r1 : C.r2);
  for (const [x, y] of [[c, S - 1], [c, S - 2], [0, c], [1, c], [S - 1, c], [S - 2, c]]) im.set(x, y, C.ink2);
  return im;
}
function needle(dir) {
  const S = COMPASS.needle, c = S >> 1, im = new Img(S, S), a = DIRS.indexOf(dir) * Math.PI / 4;
  const ux = Math.sin(a), uy = -Math.cos(a), L = DIRS.indexOf(dir) % 2 ? 7 : 8.5;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = y - c, along = dx * ux + dy * uy, across = dx * -uy + dy * ux;
    if (Math.abs(along) > L || Math.abs(across) > Math.max(0.55, 1.7 * (1 - Math.abs(along) / L))) continue;
    const lit = across < 0.01;
    im.set(x, y, along >= 0 ? (lit ? C.r2 : C.r1) : lit ? C.m3 : C.m1);
  }
  im.outline(C.ol);
  im.set(c, c, C.br3); // pivot
  return im;
}
function compass(demo) {
  const K = COMPASS, { y: ry, h: rh } = K.rail, im = new Img(K.w, K.h), half = new Img(K.w, K.h);
  box(half, 0, ry, K.cx + 1, rh, C.ol, (x, y) => (x === 1 ? C.br2 : x === 2 ? C.br1 : y === ry + 1 ? C.lea3 : y === ry + rh - 2 ? C.lea1 : y === ry + 2 ? C.pg3 : y === ry + rh - 3 ? C.pg0 : C.pgI), 2);
  // scale along the bottom: short tick every 8px from the centre, long every 24px
  for (let n = 24; K.cx - n > 4; n += 8) for (let j = 0; j < (n % 24 ? 1 : 3); j++) half.set(K.cx - n, ry + rh - 4 - j, C.pg3);
  im.blit(half, 0, 0); im.blit(flipH(half), 0, 0);
  diamond(im, K.cx, K.cx, K.cy, K.r, () => {});
  im.blit(rose(), K.cx - (DIAL >> 1), K.cy - (DIAL >> 1));
  if (demo) {
    im.blit(needle('ne'), K.cx - (DIAL >> 1), K.cy - (DIAL >> 1));
    im.blit(circleMarker(), K.cx + 44, ry); // examples of what the strip will carry
    im.blit(diamondMarker(), K.cx - 66, ry);
  }
  return { img: im, ms: 100 };
}
const compassRects = () => ({ needle: { x: COMPASS.cx - (DIAL >> 1), y: COMPASS.cy - (DIAL >> 1), w: DIAL, h: DIAL }, markers: compassMarkers() });

// contents of the diamond window, one per time of day
function dial(phase) {
  const S = DIAL, c = S >> 1, im = new Img(S, S);
  const SKY = {
    dawn: [C.p1, C.p2, C.r3, C.o3, C.y3], day: [C.b1, C.b2, C.b2, C.b3, C.b3],
    dusk: [C.p0, C.p1, C.r1, C.o1, C.o2], night: [C.win0, C.win1, C.win1, C.win2, C.win3],
  }[phase];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (Math.abs(x - c) + Math.abs(y - c) <= c) {
    const u = y / (S - 1) * 4, i = Math.floor(u);
    im.set(x, y, SKY[(u - i > 0.72 && (x + y) % 2) ? Math.min(i + 1, 4) : i]);
  }
  const clip = (x, y, k) => { if (Math.abs(x - c) + Math.abs(y - c) <= c) im.set(x, y, k); };
  const disc = (cx, cy, r, pick) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (Math.hypot(x - cx, y - cy) <= r) clip(x, y, pick(x - cx, y - cy)); };
  if (phase === 'day') {
    disc(c, c - 1, 3.6, (a, b) => (a + b < -2 ? C.y3 : a + b > 3 ? C.y1 : C.y2));
    for (const [a, b] of [[0, -6], [6, 0], [-6, 0], [0, 5], [4, -5], [-4, -5], [4, 3], [-4, 3]]) clip(c + a, c - 1 + b, C.y3);
  } else if (phase === 'night') {
    disc(c, c - 1, 4.6, (a, b) => (a + b < -2 ? C.pg0 : C.m3));
    disc(c + 2, c - 2, 3.8, (a, b) => SKY[Math.floor((c - 2 + b) / (S - 1) * 4)]);
    for (const [a, b] of [[-5, 2], [5, 3], [3, -7], [-2, 6], [-4, -3]]) clip(c + a, c + b, C.cu0);
  } else { // sun half over the horizon
    const hz = c + 4;
    disc(c, hz, 5, (a, b) => (a + b < -3 ? C.y3 : C.y2));
    for (let y = hz + 1; y < S; y++) for (let x = 0; x < S; x++) clip(x, y, phase === 'dawn' ? C.g1 : C.g0);
    for (let x = 0; x < S; x++) clip(x, hz + 1, phase === 'dawn' ? C.g2 : C.g1);
  }
  return im;
}

// ---- minimap ----
const MAP = { w: 144, h: 105, dial: { cx: 72, cy: 90, r: 14 }, frame: { x: 0, y: 3, w: 144, h: 88 }, hole: { x: 8, y: 11, w: 128, h: 72 }, thermo: { x: 10, y: 86, w: 13, h: 13 }, gold: { x: 95, y: 86, w: 39, h: 13 } };
const COIN = ['..AAAAA..', '.AyyyyyA.', 'AyYYYYymA', 'AyYmmYymA', 'AyYmYYymA', 'AyYmmYymA', 'AyyYYymmA', '.AmmmmmA.', '..AAAAA..'];
const THERMO = ['..AAA..', '..AwA..', '..AwA..', '..AwA..', '..AwA..', '..ArA..', '.ArrrA.', '.ArRrA.', '.ArrrA.', '..AAA..'];
function map(t, demo) {
  const M = MAP, F = M.frame, H = M.hole, im = new Img(M.w, M.h), fill = empty(im);
  plate(im, rounded(F.x, F.y, F.w, F.h, 2), F.x, F.y, F.w, F.h);
  // sunken window: dark rim, shaded top/left, catching light bottom/right
  for (let y = H.y - 1; y <= H.y + H.h; y++) for (let x = H.x - 1; x <= H.x + H.w; x++) {
    const rim = x === H.x - 1 || y === H.y - 1 || x === H.x + H.w || y === H.y + H.h;
    if (rim) im.set(x, y, C.ol); else im.px[y][x] = null;
  }
  brass(im, F.x, F.y, F.w, F.h, 'tl tr bl br', 14, 5);
  if (demo) {
    drawMap(adapt(im), H.x, H.y, H.w, H.h, t);
  }
  // north tab straddling the top edge
  plaque(im, (M.w >> 1) - 6, 0, 13, 11, false);
  text(im, (M.w >> 1) - 2, 3, 'N', C.sl0); text(im, (M.w >> 1) - 2, 2, 'N', C.br3);
  // thermometer and gold tabs straddling the bottom edge
  const { x: tx, y: ty, w: tw, h: th } = M.thermo, { x: gx, y: gy, w: gw, h: gh } = M.gold;
  plaque(im, tx, ty, tw, th, false);
  im.blit(stamp(THERMO, { A: C.ol, w: C.pg0, r: C.r2, R: C.r3 }), tx + 3, ty + 2);
  if (demo) for (let y = 3; y <= 5; y++) im.set(tx + 6, ty + 2 + y, C.r2);
  else for (let y = 1; y <= 5; y++) fill.set(tx + 6, ty + 2 + y, C.r2);
  plaque(im, gx, gy, gw, gh);
  im.blit(stamp(COIN, { A: C.ol, y: C.y2, Y: C.y3, m: C.y1 }), gx + 4, gy + 2);
  if (demo) { const s = '145'; plaqueText(im, gx + gw - 5 - textW(s), gy + 4, s); }
  // day/night diamond straddling the bottom edge, between the two tabs
  const D = M.dial;
  diamond(im, D.cx, D.cx, D.cy, D.r, (x, y) => im.set(x, y, C.win1));
  if (demo) im.blit(dial('day'), D.cx - (DIAL >> 1), D.cy - (DIAL >> 1));
  return { img: im, layers: { fill }, ms: t === null ? 100 : MS };
}
const mapRects = () => ({
  map: MAP.hole,
  dial: { x: MAP.dial.cx - (DIAL >> 1), y: MAP.dial.cy - (DIAL >> 1), w: DIAL, h: DIAL },
  thermometer: { x: MAP.thermo.x + 6, y: MAP.thermo.y + 3, w: 1, h: 5, dir: 'up' },
  text: { gold: { xr: MAP.gold.x + MAP.gold.w - 5, y: MAP.gold.y + 4 } },
});

// ---- quest tracker ----
const QUESTS = {
  w: 124, h: 96, markerX: 111,
  main: { title: { x: 5, y: 0, w: 102, h: 9 }, note: { x: 1, y: 12, w: 106, h: 38 } },
  side: { title: { x: 5, y: 58, w: 102, h: 9 }, note: { x: 5, y: 70, w: 102, h: 25 } },
};
const circleMarker = () => {
  const m = new Img(9, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
    const r = Math.hypot(x - 4, y - 4), s = x + y - 8;
    if (r <= 4.5) m.set(x, y, r > 3.4 ? C.ol : r <= 1.5 ? (s < 0 ? C.br3 : C.br2) : s < -1 ? C.br2 : s > 1 ? C.br0 : C.br1);
  }
  return m;
};
const diamondMarker = () => {
  const m = new Img(9, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
    const d = Math.abs(x - 4) + Math.abs(y - 4), s = x + y - 8;
    if (d <= 4) m.set(x, y, d === 4 ? C.ol : d === 0 ? C.br3 : s < 0 ? C.br2 : C.br1);
  }
  return m;
};
function quests(demo) {
  const Q = QUESTS, im = new Img(Q.w, Q.h);
  for (const { title: t, note: n } of [Q.main, Q.side]) {
    plaque(im, t.x, t.y, t.w, t.h);
    im.blit(panel('stats', n.w, n.h), n.x, n.y);
  }
  im.blit(circleMarker(), Q.markerX, Q.main.title.y);
  im.blit(diamondMarker(), Q.markerX, Q.side.title.y);
  im.blit(diamondMarker(), Q.markerX, Q.side.note.y + 2);
  if (demo) {
    const row = (n, y, k, v) => {
      const a = n.x + 5 + textW(k) + 3, b = n.x + n.w - 6 - textW(v) - 3;
      text(im, n.x + 5, y, k, C.ink2); textR(im, n.x + n.w - 6, y, v, C.ink);
      for (let x = a; x <= b; x += 2) im.set(x, y + 4, C.pg3); // dotted leader, as on the item card
    };
    const { main: m, side: s } = Q;
    plaqueText(im, m.title.x + 6, m.title.y + 2, 'EL BOSQUE ROJO');
    text(im, m.note.x + 5, m.note.y + 5, 'HABLA CON EL ANCIANO', C.ink);
    text(im, m.note.x + 5, m.note.y + 13, 'DEL CLARO DEL BOSQUE', C.ink2);
    for (let x = m.note.x + 5; x <= m.note.x + m.note.w - 6; x += 2) im.set(x, m.note.y + 21, C.pg3);
    row(m.note, m.note.y + 26, 'HIERBAS', '2/5');
    plaqueText(im, s.title.x + 6, s.title.y + 2, 'CAZA DE LOBOS');
    row(s.note, s.note.y + 6, 'LOBOS', '1/3');
    row(s.note, s.note.y + 14, 'PIELES', '0/2');
  }
  return { img: im, ms: 100 };
}
const questRects = () => ({
  main: { ...QUESTS.main, marker: { x: QUESTS.markerX, y: QUESTS.main.title.y, w: 9, h: 9 } },
  side: { ...QUESTS.side, marker: { x: QUESTS.markerX, y: QUESTS.side.title.y, w: 9, h: 9 }, objective_marker: { x: QUESTS.markerX, y: QUESTS.side.note.y + 2, w: 9, h: 9 } },
  nine_slice_caps: { title: 4, note: 4 },
});

// ---- where everything goes on the 640x360 screen ----
const PLACE = {
  ui_hud_unit: { x: 5, y: 5, w: UNIT.w, h: UNIT.h },
  ui_hud_compass: { x: (SCREEN.w - COMPASS.w) >> 1, y: 5, w: COMPASS.w, h: COMPASS.h },
  ui_hud_map: { x: SCREEN.w - 5 - MAP.w, y: 2, w: MAP.w, h: MAP.h },
  ui_hud_quests: { x: 510, y: 108, w: QUESTS.w, h: QUESTS.h },
  ui_hud_status: { x: HOTBAR.x, y: HOTBAR.y + 2 - (STATUS.cy + STATUS.r), w: STATUS.w, h: STATUS.h }, // the diamond's tip enters the gap between slots 4 and 5
};
function whole(demo) {
  const S = new Img(SCREEN.w, SCREEN.h);
  const put = (name, fr) => {
    const { x, y } = PLACE[name];
    S.blit(fr.img, x, y);
    for (const l of Object.values(fr.layers || {})) S.blit(l, x, y);
  };
  put('ui_hud_map', map(null, demo));
  put('ui_hud_quests', quests(demo));
  put('ui_hud_compass', compass(demo));
  put('ui_hud_unit', unit(null, demo));
  put('ui_hud_status', status(null, demo));
  return S;
}

const loop = fn => Array.from({ length: T }, (_, t) => fn(t));
writeSprite('ui_hud_unit', { chrome: [unit(null, false)], chrome_anim: loop(t => unit(t, false)), demo: [unit(null, true)], demo_anim: loop(t => unit(t, true)) });
writeSprite('ui_hud_status', { chrome: [status(null, false)], chrome_anim: loop(t => status(t, false)), demo: [status(null, true)], demo_anim: loop(t => status(t, true)) });
writeSprite('ui_hud_gear', Object.fromEntries(GEAR.flatMap(p => Object.keys(GEAR_STATE).map(st => [`${p}_${st}`, one(gearIcon(p, st))]))));
writeSprite('ui_hud_compass', { chrome: [compass(false)], demo: [compass(true)] });
writeSprite('ui_hud_needle', Object.fromEntries(DIRS.map(d => [d, one(needle(d))])));
writeSprite('ui_hud_dial', Object.fromEntries(['dawn', 'day', 'dusk', 'night'].map(p => [p, one(dial(p))])));
writeSprite('ui_hud_map', { chrome: [map(null, false)], demo: [map(null, true)], demo_anim: loop(t => map(t, true)) });
writeSprite('ui_hud_quests', { chrome: [quests(false)], demo: [quests(true)] });
writeSprite('ui_hud', { chrome: one(whole(false)), demo: one(whole(true)) });

const RECTS = { ui_hud_unit: unitRects(), ui_hud_status: statusRects(), ui_hud_compass: compassRects(), ui_hud_map: mapRects(), ui_hud_quests: questRects() };
fs.writeFileSync(path.join(__dirname, 'layout.json'), JSON.stringify({
  screen: SCREEN,
  hotbar_reference: HOTBAR,
  note: 'x,y of each module are on the screen; every rect inside a module is relative to that module',
  modules: Object.fromEntries(Object.entries(PLACE).map(([name, at]) => [name, { ...at, ...RECTS[name] }])),
}, null, 2) + '\n');
console.log('wrote ui_hud* sprites');
