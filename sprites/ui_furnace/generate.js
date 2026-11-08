// Furnace screen for a 640x360 screen: the masonry furnace itself is the interface, with the player's satchel beside it.
// Items flow left to right: satchel -> materials (6 slots) -> crucible over the fire -> molten channel -> result (1 slot).
// This one script writes every ui_furnace* sprite plus layout.json (where everything goes, for the engine):
//   ui_furnace         the furnace, one layer per module. Tags: chrome = for the game (cold, no items, no text),
//                      demo_cold, demo_smelting (6 frames), demo_done = sample values and text, to judge the look
//   ui_furnace_satchel the player's satchel shown beside it: chrome, demo (static)
//   ui_furnace_fire    hearth overlay (at layout rects.fire): lit = 6-frame loop, embers = 4-frame loop
//   ui_furnace_glow    firelight on the stone around the hearth (at the furnace's origin): lit = 6-frame loop
//   ui_furnace_smoke   chimney smoke (at the furnace's origin's top): lit = 6-frame loop
//   ui_furnace_channel progress: tag fill has 16 frames, frame = floor(progress * 15)
//   ui_furnace_fuel    fuel gauge fill, crop it from the right per value
//   ui_furnace_output  30x30 result slot: normal, ready (2-frame pulse)
// No close button: the game closes the screen with its own key.
// Slots, buttons, scrollbar and cursor are the inventory's own (ui_slot, ui_button, ui_scroll, ui_cursor).
// Text is not baked into chrome: the engine draws it. Light comes from the top-left.
// Run: node sprites/ui_furnace/generate.js
const fs = require('fs');
const path = require('path');
const { hash } = require('../../tools/pixgen');
const { C, Img, box, stamp, text, textR, textW, slot, smallSlot, cursor, bar, panel, button, scroll, ICONS, writeSprite, one } = require('../ui_inventory/generate');

const SCREEN = { w: 640, h: 360 };
const FRAMES = 6, MS = 110;
const BAG = { x: 0, y: 66, w: 192, h: 190 }, F = { x: 198, y: 0, w: 232, h: 256 };
const W = F.x + F.w, H = F.h, AT = { x: 105, y: 46 }; // bottom edge stops just above the HUD's status row

// masonry: cool stone that leans violet in the shade, iron and fire as on the crafting stations
const ST = { mortar: '38334a', s0: '4d4a63', s1: '67647e', s1b: '716c80', s2: '86849c', s3: 'a8a6b8', s4: 'cfccd4' };
const IR = { o: '20243a', d: '414a64', m: '64748e', l: '96a8bc', h: 'd6e2ee' };
const FIRE = ['fff6c0', 'ffd24c', 'ff8c24', 'e8461a', 'a02818'];
const WARM = { [ST.mortar]: '5a3638', [ST.s0]: '7c4c4a', [ST.s1]: 'a0644e', [ST.s1b]: 'a86c50', [ST.s2]: 'c88a5c', [ST.s3]: 'e6ae78', [ST.s4]: 'f4d09a' };

// ---- layout, in furnace coordinates ----
const CX = 116, ARCH = { rx: 34, ry: 26, spring: 94, sill: 152, ringRx: 41, ringRy: 33 };
const TRAY = { x: 12, y: 74, w: 54, h: 78 }, LABEL_Y = 62;
const INPUTS = [0, 1, 2].flatMap(r => [0, 1].map(c => ({ x: TRAY.x + 4 + c * 24, y: TRAY.y + 4 + r * 24 })));
const OUTPUT = { x: 177, y: 104, w: 30, h: 30 }, RESULT_X = 165, RESULT_LABEL_Y = 137, COLLECT_Y = 150;
const FUELS = [0, 1, 2].map(i => ({ x: 81 + i * 24, y: 170 }));
const GAUGE = { x: 81, y: 195, w: 70 };
const STATUS = { x: 12, y: 206, w: 208, h: 26 };
const CHAN = { x0: 136, x1: 193, y: 85, x: 191, y1: 103 }; // the 3px bed: along the top, then down into the result slot
const CHAN_LEN = CHAN.x1 - CHAN.x0 + 1 + CHAN.y1 - (CHAN.y + 3) + 1;
const inOpening = (x, y) => {
  if (y > ARCH.sill - 1) return false;
  const dx = x + 0.5 - CX;
  if (y >= ARCH.spring) return Math.abs(dx) <= ARCH.rx;
  return (dx / ARCH.rx) ** 2 + ((y + 0.5 - ARCH.spring) / ARCH.ry) ** 2 <= 1;
};
const inRing = (x, y) => {
  if (y > ARCH.sill - 1) return false;
  const dx = x + 0.5 - CX;
  if (y >= ARCH.spring) return Math.abs(dx) <= ARCH.ringRx;
  return (dx / ARCH.ringRx) ** 2 + ((y + 0.5 - ARCH.spring) / ARCH.ringRy) ** 2 <= 1;
};
const FIRE_RECT = { x: CX - ARCH.rx - 1, y: ARCH.spring - ARCH.ry, w: ARCH.rx * 2 + 2, h: ARCH.sill - ARCH.spring + ARCH.ry };

// ---- furnace silhouette: chimney, stepped corbels, iron cornice, body, plinth ----
function halfWidth(y) {
  if (y < 14) return -1;
  if (y < 20) return 25;  // chimney cap
  if (y < 34) return 21;  // chimney
  if (y < 41) return 42;
  if (y < 48) return 65;
  if (y < 56) return 90;
  if (y < 60) return 113; // cornice
  if (y < 235) return 109;
  return y < F.h ? 116 : -1;
}
const inFurnace = (x, y) => Math.abs(x + 0.5 - CX) <= halfWidth(y);

function brick(x, y) { // stone by course; returns a colour, or null on a mortar line
  const course = Math.floor(y / 10), off = course % 2 ? 11 : 3, u = x + off;
  if (y % 10 === 9 || u % 20 === 19) return ST.mortar;
  const id = Math.floor(u / 20), alt = hash(id, course, 5) < 0.3;
  if (y % 10 === 0 || u % 20 === 0) return ST.s2;
  if (y % 10 === 8 || u % 20 === 18) return ST.s0;
  return alt ? ST.s1b : ST.s1;
}

function masonry() {
  const im = new Img(F.w, F.h);
  for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) {
    if (!inFurnace(x, y)) continue;
    const edge = !inFurnace(x - 1, y) || !inFurnace(x + 1, y) || !inFurnace(x, y - 1) || !inFurnace(x, y + 1);
    if (edge) { im.set(x, y, C.ol); continue; }
    const lit = !inFurnace(x, y - 2) || !inFurnace(x - 2, y), dark = !inFurnace(x + 2, y) || !inFurnace(x, y + 2);
    const c = lit ? ST.s3 : dark ? ST.s0 : brick(x, y);
    im.set(x, y, c);
  }
  // chimney cap: iron, with its dark mouth on top
  for (let y = 15; y < 20; y++) for (let x = CX - 24; x < CX + 24; x++) im.set(x, y, y === 15 ? IR.o : y === 16 ? IR.l : y === 19 ? IR.o : x < CX - 12 ? IR.m : IR.d);
  // plinth: big dark blocks that ground the whole thing
  for (let y = 236; y < F.h - 1; y++) for (let x = 1; x < F.w - 1; x++) {
    const u = x + (y >= 246 ? 14 : 0), seam = y === 245 || u % 38 === 37;
    im.set(x, y, seam ? ST.mortar : y === 236 || y === 246 || u % 38 === 0 ? ST.s1 : y === 244 || y === F.h - 2 ? ST.mortar : ST.s0);
  }
  // cornice: an iron strap with rivets
  for (let y = 56; y < 60; y++) for (let x = 3; x < F.w - 3; x++) im.set(x, y, y === 56 ? IR.o : y === 57 ? IR.l : y === 59 ? IR.o : IR.m);
  for (let x = 8; x < F.w - 6; x += 16) { im.set(x, 57, IR.h); im.set(x, 58, IR.d); }
  arch(im);
  return im;
}

function arch(im) {
  // ring of voussoirs, then jambs; light stone so the mouth is the first thing the eye finds
  for (let y = 50; y < ARCH.sill; y++) for (let x = CX - ARCH.ringRx - 1; x <= CX + ARCH.ringRx + 1; x++) {
    if (!inRing(x, y) || inOpening(x, y)) continue;
    const edge = !inRing(x - 1, y) || !inRing(x + 1, y) || !inRing(x, y - 1) || !inRing(x, y + 1);
    let c;
    if (edge) c = C.ol;
    else if (y >= ARCH.spring) {
      c = (y - ARCH.spring) % 12 === 11 ? ST.mortar : (y - ARCH.spring) % 12 === 0 ? ST.s4 : x < CX ? ST.s3 : ST.s2;
    } else {
      const a = Math.atan2(y + 0.5 - ARCH.spring, x + 0.5 - CX), seg = (a + Math.PI) / (Math.PI / 9);
      c = seg % 1 < 0.14 ? ST.mortar : seg % 1 < 0.3 ? ST.s4 : a < -Math.PI / 2 ? ST.s3 : ST.s2;
    }
    im.set(x, y, c);
  }
  // keystone in brass
  for (let y = 60; y < 71; y++) for (let x = CX - 5; x < CX + 5; x++) {
    const inset = Math.floor((70 - y) / 5);
    if (x < CX - 5 + (4 - inset) * 0 || x >= CX + 5) continue;
    im.set(x, y, y === 60 || y === 70 || x === CX - 5 || x === CX + 4 ? C.ol : y === 61 || x === CX - 4 ? C.br2 : x === CX + 3 || y === 69 ? C.br0 : C.br1);
  }
  im.set(CX - 1, 65, C.br3); im.set(CX, 65, C.br0);
  // sill
  for (let y = ARCH.sill; y < ARCH.sill + 5; y++) for (let x = CX - ARCH.ringRx - 2; x <= CX + ARCH.ringRx + 1; x++)
    im.set(x, y, y === ARCH.sill || y === ARCH.sill + 4 || x === CX - ARCH.ringRx - 2 || x === CX + ARCH.ringRx + 1 ? C.ol : y === ARCH.sill + 1 ? IR.l : y === ARCH.sill + 3 ? IR.d : IR.m);
  hearth(im);
}

// the cold hearth: dark firebrick, chains, the crucible, a bed of dead coal
function hearth(im) {
  for (let y = 60; y < ARCH.sill; y++) for (let x = CX - ARCH.rx; x <= CX + ARCH.rx; x++) {
    if (!inOpening(x, y)) continue;
    const u = x + (Math.floor(y / 7) % 2 ? 6 : 0), line = y % 7 === 6 || u % 12 === 11;
    const shade = !inOpening(x, y - 3) || !inOpening(x - 3, y) ? 0 : 1; // the ring's shadow falls in from the top-left
    im.set(x, y, shade === 0 ? '14101e' : line ? '1c1628' : '2a2234');
  }
  crucible(im, false);
  for (let x = CX - ARCH.rx; x <= CX + ARCH.rx; x++) for (let y = ARCH.sill - 7; y < ARCH.sill; y++) {
    if (!inOpening(x, y)) continue;
    const top = ARCH.sill - 3 - Math.round(3 * Math.abs(Math.sin(x * 0.7)) + hash(x, 3, 9));
    if (y >= top) im.set(x, y, hash(x, y, 2) < 0.28 ? '6a6478' : hash(x, y, 4) < 0.5 ? '463a4e' : '2a2234');
  }
}
// round-bellied pot hung from two chains; hot = molten inside and the fire lighting its underside
function crucible(im, hot, f = 0) {
  for (const cx of [CX - 15, CX + 14]) for (let y = 69; y < 84; y++) im.set(cx, y, y % 3 === 0 ? IR.o : y % 3 === 1 ? IR.l : IR.m);
  const half = y => { const k = (y - 90) / 25; return Math.max(0, 17 * Math.sqrt(Math.max(0, 1 - k * k))); };
  for (let y = 88; y < 112; y++) for (let x = CX - 18; x < CX + 18; x++) {
    const dx = x + 0.5 - CX, h = half(y);
    if (Math.abs(dx) > h) continue;
    const edge = Math.abs(dx) > h - 1 || y === 111, s = dx / h;
    let c = s < -0.6 ? IR.l : s < -0.42 && y < 102 ? IR.h : s < 0.25 ? IR.m : IR.d;
    if (hot && y > 102) c = y > 108 ? FIRE[3] : y > 105 ? (s < 0.25 ? 'b86a54' : '8a4a48') : (x + y) % 2 ? c : s < 0.25 ? 'b86a54' : '8a4a48';
    im.set(x, y, edge ? C.ol : c);
  }
  // rim seen slightly from above, opening onto the molten surface
  const ell = (x, y, rx, ry) => ((x + 0.5 - CX) / rx) ** 2 + ((y + 0.5 - 86.5) / ry) ** 2 <= 1;
  for (let y = 81; y < 93; y++) for (let x = CX - 20; x < CX + 20; x++) {
    if (!ell(x, y, 19.5, 5)) continue;
    if (!ell(x, y, 18.5, 4)) im.set(x, y, C.ol);
    else if (ell(x, y, 15.5, 2.6)) im.set(x, y, hot ? ((x + f) % 7 < 2 ? FIRE[0] : y < 87 ? FIRE[1] : FIRE[2]) : y < 86 ? IR.o : C.ol);
    else im.set(x, y, y < 86 ? IR.h : x < CX ? IR.l : IR.m);
  }
}

// ---- pieces drawn over the stone ----
function plaque(im, x0, y0, w, h) { // leather plate with brass ends, as on the character's name plate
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

// feed pipe from the tray to above the crucible, closed, with chevrons pointing along the flow
function feedPipe(im) {
  const x0 = TRAY.x + TRAY.w - 1, x1 = CX - 4, y0 = 72;
  for (let y = y0; y < y0 + 7; y++) for (let x = x0; x <= x1; x++)
    im.set(x, y, y === y0 || y === y0 + 6 ? C.ol : y === y0 + 1 ? IR.h : y === y0 + 5 ? IR.d : IR.m);
  for (const x of [x0 + 5, x0 + 14, x0 + 23, x0 + 32]) for (const [dx, dy] of [[0, 2], [1, 3], [0, 4]]) im.set(x + dx, y0 + dy, C.br2);
  // spout dropping into the pot
  for (let y = y0; y < 85; y++) for (let x = x1 - 6; x <= x1; x++) {
    if (y < y0 + 6 && x < x1) continue;
    im.set(x, y, x === x1 - 6 || x === x1 || y === 84 ? C.ol : x === x1 - 5 ? IR.l : x === x1 - 1 ? IR.d : IR.m);
  }
  for (let x = x1 - 5; x < x1; x++) im.set(x, y0 + 6, IR.m);
}
// open trough from the crucible's lip, along the top and down into the result slot
function channelBed(im) {
  const { x0, x1, y, x, y1 } = CHAN;
  const px = (i, j, c) => im.set(i, j, c);
  for (let i = x0; i <= x1 + 2; i++) { px(i, y - 2, C.ol); px(i, y - 1, IR.l); for (let j = y; j < y + 3; j++) px(i, j, IR.o); px(i, y + 3, IR.d); px(i, y + 4, C.ol); }
  for (let j = y + 4; j <= y1; j++) { px(x - 2, j, C.ol); px(x - 1, j, IR.l); for (let i = x; i < x + 3; i++) px(i, j, IR.o); px(x + 3, j, IR.d); px(x + 4, j, C.ol); }
  for (let i = x; i < x + 3; i++) px(i, y + 3, IR.o), px(i, y + 4, IR.o);
  for (let j = y - 2; j <= y + 4; j++) px(x1 + 3, j, C.ol);
  for (let j = y - 1; j <= y + 3; j++) px(x1 + 2, j, IR.d);
  px(x + 3, y + 3, IR.d);
}
// molten metal in the bed: `n` pixels of its length, with a bright front and a slow shimmer
function channelFill(im, n, f) {
  const { x0, x1, y, x, y1 } = CHAN;
  const pour = (a, b, c) => im.set(a, b, c);
  let i = 0;
  const tone = (band, s) => (s >= n - 2 ? FIRE[0] : band === 0 ? ((s + f) % 7 < 2 ? FIRE[0] : FIRE[1]) : band === 1 ? ((s + f) % 5 === 0 ? FIRE[1] : FIRE[2]) : (s - f + 40) % 6 < 2 ? FIRE[2] : FIRE[3]);
  for (let a = x0; a <= x1 && i < n; a++, i++) for (let b = 0; b < 3; b++) pour(a, y + b, tone(b, i));
  for (let b = y + 3; b <= y1 && i < n; b++, i++) for (let a = 0; a < 3; a++) pour(x + a, b, tone(a, i));
}

function outputSlot(state, f = 0) {
  const im = new Img(OUTPUT.w, OUTPUT.h), w = OUTPUT.w, ready = state === 'ready';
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

const FLAME = stamp(['....a....', '...aa....', '...aab...', '..aabb...', '.aawabb..', '.awwabbc.', '.awwwabc.', '..awwbc..', '...ccc...'],
  { a: FIRE[2], b: FIRE[3], c: FIRE[4], w: FIRE[0] });
FLAME.outline(C.ol);

function fuelFill(w = GAUGE.w, f = 0) {
  const im = new Img(w - 2, 5);
  for (let y = 0; y < 5; y++) for (let x = 0; x < w - 2; x++) {
    if (x === 0 && (y === 0 || y === 4)) continue;
    const wave = (x + f * 2 + Math.round(2 * Math.sin((x + y * 3) * 0.6))) % 12 < 4;
    im.set(x, y, y === 0 ? FIRE[0] : y === 1 ? (wave ? FIRE[0] : FIRE[1]) : y === 2 ? (wave ? FIRE[1] : FIRE[2]) : y === 3 ? FIRE[2] : FIRE[3]);
  }
  return im;
}

// ---- animated layers, all drawn in furnace coordinates ----
function fireLayer(f, kind) {
  const im = new Img(F.w, F.h);
  const lit = kind === 'lit', t = f / (lit ? FRAMES : 4) * Math.PI * 2;
  for (let y = 60; y < ARCH.sill; y++) for (let x = CX - ARCH.rx; x <= CX + ARCH.rx; x++) {
    if (!inOpening(x, y)) continue;
    // firelight on the back wall, rising from the coals
    const u = x + (Math.floor(y / 7) % 2 ? 6 : 0), line = y % 7 === 6 || u % 12 === 11;
    const d = Math.hypot((x + 0.5 - CX) / 34, (y - ARCH.sill) / (lit ? 62 : 22));
    if (d < 1) im.set(x, y, d < 0.55 ? (line ? '6e2a24' : 'a23c22') : d < 0.8 ? (line ? '4a2028' : '6e2a24') : (x + y) % 2 ? (line ? '2e1c2a' : '4a2028') : null);
  }
  if (lit) {
    for (let y = ARCH.sill - 44; y < ARCH.sill; y++) for (let x = CX - ARCH.rx; x <= CX + ARCH.rx; x++) {
      const nx = (x + 0.5 - CX) / 31, env = 1 - nx * nx;
      if (env <= 0) continue;
      const wob = 0.7 + 0.2 * Math.sin(t + x * 0.31) + 0.1 * Math.sin(2 * t - x * 0.73 + 0.6);
      const h = 44 * env * wob, v = (ARCH.sill - 1 - y) / h;
      if (v >= 1) continue;
      const sway = Math.abs(nx) < 0.62;
      im.set(x, y, v < 0.32 && sway ? FIRE[0] : v < 0.52 ? FIRE[1] : v < 0.72 ? FIRE[2] : v < 0.92 ? FIRE[3] : FIRE[4]);
    }
    for (const [sx, phase] of [[CX - 22, 0], [CX + 25, 2], [CX + 6, 4]]) { // sparks climbing past the pot
      const a = (f + phase) % FRAMES;
      im.set(sx + (a % 2), ARCH.sill - 38 - a * 7, a < 4 ? FIRE[1] : FIRE[3]);
    }
  }
  // chains and crucible stay in front of the flames, lit from below
  const pot = new Img(F.w, F.h);
  crucible(pot, lit, f);
  im.blit(pot, 0, 0);
  // coals
  for (let x = CX - ARCH.rx; x <= CX + ARCH.rx; x++) for (let y = ARCH.sill - 7; y < ARCH.sill; y++) {
    const top = ARCH.sill - 3 - Math.round(3 * Math.abs(Math.sin(x * 0.7)) + hash(x, 3, 9));
    if (y < top || !inOpening(x, y)) continue;
    const beat = hash(x, y, 2) + (lit ? 0.45 : 0.1) * Math.sin(t + x * y);
    im.set(x, y, beat < 0.22 ? '463a4e' : beat < 0.45 ? FIRE[4] : beat < (lit ? 0.75 : 0.95) ? FIRE[3] : FIRE[2]);
  }
  return im;
}

// warm tint over the bare stone around the hearth
function glowLayer(stone, f) {
  const r = 1.72 + 0.12 * Math.sin(f / FRAMES * Math.PI * 2);
  return stone.map((c, x, y) => {
    const warm = WARM[c];
    if (!warm || inOpening(x, y) || y < 60) return null;
    const n = Math.hypot((x + 0.5 - CX) / 34, (y - 112) / 42);
    if (n < r - 0.42) return warm;
    if (n < r) return (x + y) % 2 === 0 ? warm : null;
    return n < r + 0.28 && x % 2 === 0 && y % 2 === 0 ? warm : null;
  });
}

function smokeLayer(f) {
  const im = new Img(F.w, F.h);
  for (const [i, sx] of [[0, -6], [2, 3], [4, 9]]) {
    const a = (f + i) % FRAMES, cy = 13 - a * 2, cx = CX + sx + Math.round(2 * Math.sin((f + i) * 1.05)), r = a < 3 ? 2 : 3;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++)
      if (Math.hypot(x - cx, y - cy) <= r + 0.2 && y < 15 && y >= 0) {
        if (a === 5 && (x + y) % 2) continue;
        im.set(x, y, x + 0.5 < cx && y < cy + 1 ? 'c8c4d0a0' : '8a84a080');
      }
  }
  return im;
}

// ---- the satchel: stitched leather around a parchment pocket, flap and buckle on top ----
const GRID = { x: 8, y: 40, cols: 7, rows: 6, pitch: 24 };
const BAG_SLOTS = Array.from({ length: GRID.cols * GRID.rows }, (_, i) => ({ x: GRID.x + (i % GRID.cols) * GRID.pitch, y: GRID.y + Math.floor(i / GRID.cols) * GRID.pitch }));
const bagState = i => (i < 32 ? 'normal' : i < 35 ? 'locked' : 'faded');
function satchel() {
  const im = new Img(BAG.w, BAG.h), bw = BAG.w, bh = BAG.h;
  // carrying handle behind the flap
  for (let y = 0; y < 12; y++) for (let x = 0; x < bw; x++) {
    const dx = (x + 0.5 - bw / 2) / 44, dy = (y + 0.5 - 12) / 12, r = Math.hypot(dx, dy);
    if (r > 1 || r < 0.72) continue;
    const ro = Math.hypot((x + 0.5 - bw / 2) / 44, (y - 0.5 - 12) / 12), ri = Math.hypot((x + 0.5 - bw / 2) / 44, (y + 1.5 - 12) / 12);
    im.set(x, y, ro > 1 || ri < 0.72 ? C.ol : y < 6 ? C.lea3 : C.lea2);
  }
  box(im, 0, 8, bw, bh - 8, C.ol, (x, y) => {
    const e = Math.min(x, y - 8, bw - 1 - x, bh - 1 - y);
    const top = y - 8 === e || x === e;
    if (e === 1) return top ? C.lea3 : C.lea1;
    if (e <= 3) return hash(x, y, 3) < 0.05 ? C.lea1 : C.lea2;
    if (e === 4) return top ? C.pg4 : C.pg2;
    if (e === 5 && top) return C.pg0;
    return hash(x, y, 7) < 0.012 ? C.pgI : C.pg1;
  }, 3);
  // stitched hem around the parchment
  for (let x = 6; x < bw - 6; x += 1) if (x % 3 !== 0) im.set(x, bh - 3, C.pg3);
  for (let y = 36; y < bh - 4; y += 1) if (y % 3 !== 0) { im.set(2, y, C.pg3); im.set(bw - 3, y, C.pg3); }
  // flap
  box(im, 0, 8, bw, 29, C.ol, (x, y, inn) => {
    if (!inn(x, y - 1) || !inn(x - 1, y)) return C.lea3;
    if (!inn(x, y + 1) || !inn(x + 1, y)) return C.lea1;
    if (y === 33) return C.lea1;
    return hash(x, y, 3) < 0.05 ? C.lea1 : C.lea2;
  }, 3);
  for (let x = 5; x < bw - 5; x++) if (x % 3 !== 0) { im.set(x, 11, C.pg3); im.set(x, 32, C.pg3); }
  // buckle strap and brass buckle, hanging over the pocket
  for (let y = 27; y < 38; y++) for (let x = bw / 2 - 7; x < bw / 2 + 7; x++) {
    const u = x - (bw / 2 - 7), v = y - 27;
    im.set(x, y, u === 0 || u === 13 || v === 10 ? C.ol : u === 1 ? C.lea3 : u === 12 ? C.lea1 : C.lea2);
  }
  im.blit(stamp([
    'ooooooooooo',
    'oaaaaaaaaco',
    'oab.....bco',
    'oab.mmm.bco',
    'oab.....bco',
    'oabbbbbbbco',
    'ooooooooooo',
  ], { o: C.ol, a: C.br3, b: C.br1, c: C.br0, m: C.br2 }), bw / 2 - 5, 25);
  return im;
}

// ---- 16x16 sample items for the demos; the game draws its own icons ----
function lump(rows, keys) { const im = stamp(rows, keys); im.outline(C.ol); return im; }
const ROCK = ['................', '................', '................', '.....aaabb......', '...aaaabbbbb....', '..aaaxbbbbbbc...', '..aabxxbbbybbc..', '.aabbbbbbyybbc..', '.abbbbybbbbbcc..', '.abbyybbbbxbcc..', '.bbbbybbbxxccc..', '..bbbbbbbcccc...', '...ccccccccc....', '................', '................', '................'];
const ICON = {
  ore_iron: lump(ROCK, { a: C.k3, b: C.k2, c: C.k1, x: 'e8b08c', y: 'c47a5a' }),
  ore_copper: lump(ROCK, { a: C.k3, b: C.k2, c: C.k1, x: 'f7b86a', y: 'b4521e' }),
  coal: lump(ROCK, { a: ST.s0, b: ST.mortar, c: IR.o, x: ST.s2, y: IR.o }),
  log: lump(['................', '................', '................', '................', '......bbbbbbb...', '....bbbbbbbbbaa.', '..bbbbbbbbbaaxaa', '.ccbbbbbbaaxyyxa', '.ccccbbccaxyxyxa', '..cccccccaaxyyxa', '....cccccccaaxaa', '......ccccccaaa.', '................', '................', '................', '................'],
    { a: C.w1, b: C.w2, c: C.w1, x: 'e2ac70', y: 'c08450' }),
  ingot: lump(['................', '................', '................', '................', '.......aaaaaaa..', '.....aaaaaaaab..', '...aaawwaaaabbb.', '..aawwaaaaabbbb.', '..bbbbbbbbbcbbc.', '..bbbbbbbbbccc..', '..cbbbbbbbbcc...', '...ccccccccc....', '................', '................', '................', '................'],
    { a: C.m3, b: C.m2, c: C.m1, w: C.pg0 }),
};
const SAMPLE_BAG = [['ore_iron', 12], ['ore_copper', 5], ['coal', 9], ['log', 14], ['ingot', 2], ['herb_green', 5], ['gem', 3]];
const count = (S, xr, y, n) => { if (n !== 1) textR(S, xr, y, String(n), C.pg0, C.ol); };
const item = name => ICON[name] || ICONS[name];

// ---- compose: state = chrome | cold | smelting | done ----
function compose(state, f = 0) {
  const demo = state !== 'chrome', lit = state === 'smelting', done = state === 'done';
  const L = {}; for (const n of ['glow', 'fire', 'pieces', 'slots', 'smoke', 'channel', 'items', 'text', 'cursor']) L[n] = new Img(W, H);
  const main = new Img(W, H), stone = masonry();
  main.blit(satchel(), BAG.x, BAG.y);
  main.blit(stone, F.x, F.y);
  const put = (layer, im, x, y) => layer.blit(im, F.x + x, F.y + y);

  // satchel
  plaque(L.pieces, BAG.x + 8, BAG.y + 15, 52, 13);
  L.pieces.blit(scroll('track', 142), BAG.x + GRID.x + 168, BAG.y + GRID.y);
  L.pieces.blit(scroll('thumb', 60), BAG.x + GRID.x + 168, BAG.y + GRID.y);
  BAG_SLOTS.forEach((s, i) => L.slots.blit(slot(bagState(i)), BAG.x + s.x, BAG.y + s.y));

  // furnace pieces
  plaque(L.pieces, F.x + CX - 32, F.y + 37, 64, 15);
  for (const [x, y, w] of [[TRAY.x, LABEL_Y, TRAY.w], [CX - 35, 158, 70], [RESULT_X, RESULT_LABEL_Y, 54]]) plaque(L.pieces, F.x + x, F.y + y, w, 11);
  const piece = new Img(F.w, F.h);
  ironFrame(piece, TRAY.x, TRAY.y, TRAY.w, TRAY.h);
  feedPipe(piece); channelBed(piece);
  ironFrame(piece, FUELS[0].x - 4, FUELS[0].y - 1 - 1, 78, 25 + 1);
  piece.blit(FLAME, GAUGE.x - 11, GAUGE.y - 1);
  piece.blit(bar('frame', GAUGE.w), GAUGE.x, GAUGE.y);
  piece.blit(panel('info', STATUS.w, STATUS.h), STATUS.x, STATUS.y);
  piece.blit(smallSlot(false), STATUS.x + 4, STATUS.y + 4);
  piece.blit(button(false, 44), TRAY.x + 5, 158);
  piece.blit(button(false, 54), RESULT_X, COLLECT_Y);
  put(L.pieces, piece, 0, 0);
  for (const s of INPUTS) put(L.slots, slot('normal'), s.x, s.y);
  for (const s of FUELS) put(L.slots, slot('normal'), s.x, s.y);
  put(L.slots, outputSlot(done ? 'ready' : 'normal', f), OUTPUT.x, OUTPUT.y);

  // fire
  if (lit || done) put(L.fire, fireLayer(f, lit ? 'lit' : 'embers'), 0, 0);
  if (lit) { put(L.glow, glowLayer(stone, f), 0, 0); put(L.smoke, smokeLayer(f), 0, 0); }

  if (!demo) return { img: main, layers: L, ms: MS };

  // sample values
  const channel = new Img(F.w, F.h);
  if (lit) channelFill(channel, Math.round(CHAN_LEN * 0.6), f);
  if (done) channelFill(channel, 0, f);
  put(L.channel, channel, 0, 0);
  if (lit || done) {
    const fuel = fuelFill(GAUGE.w, f), n = Math.round((GAUGE.w - 2) * (lit ? 0.68 : 0.2));
    const cut = new Img(F.w, F.h);
    for (let y = 0; y < 5; y++) for (let x = 0; x < n; x++) cut.set(GAUGE.x + 1 + x, GAUGE.y + 1 + y, fuel.px[y][x]);
    put(L.channel, cut, 0, 0);
  }
  const T = L.text, I = L.items;
  const fx = F.x, fy = F.y;
  plaqueText(T, BAG.x + 8, BAG.y + 15, 52, 13, 'MOCHILA');
  textR(T, BAG.x + BAG.w - 11, BAG.y + 19, `${SAMPLE_BAG.length}/32`, C.pg1);
  plaqueText(T, fx + CX - 32, fy + 37, 64, 15, 'HORNO');
  plaqueText(T, fx + TRAY.x, fy + LABEL_Y, TRAY.w, 11, 'MATERIALES');
  plaqueText(T, fx + RESULT_X, fy + RESULT_LABEL_Y, 54, 11, 'RESULTADO');
  plaqueText(T, fx + CX - 35, fy + 158, 70, 11, 'COMBUSTIBLE');
  const btn = (x, y, w, s) => { const tx = fx + x + Math.floor((w - textW(s)) / 2); text(T, tx, fy + y + 4, s, C.sl0); text(T, tx, fy + y + 3, s, C.pg0); };
  btn(TRAY.x + 5, 158, 44, 'VACIAR'); btn(RESULT_X, COLLECT_Y, 54, 'RECOGER');

  // satchel contents
  SAMPLE_BAG.forEach(([n, k], i) => { const s = BAG_SLOTS[i]; I.blit(item(n), BAG.x + s.x + 3, BAG.y + s.y + 3); count(T, BAG.x + s.x + 19, BAG.y + s.y + 14, k); });
  const inSlots = st => st.forEach(([n, k], i) => { const s = INPUTS[i]; I.blit(item(n), fx + s.x + 3, fy + s.y + 3); count(T, fx + s.x + 19, fy + s.y + 14, k); });
  const inFuel = st => st.forEach(([n, k], i) => { const s = FUELS[i]; I.blit(item(n), fx + s.x + 3, fy + s.y + 3); count(T, fx + s.x + 19, fy + s.y + 14, k); });
  const inOutput = (n, k) => { I.blit(item(n), fx + OUTPUT.x + 7, fy + OUTPUT.y + 7); count(T, fx + OUTPUT.x + 25, fy + OUTPUT.y + 21, k); };
  const statusIcon = n => I.blit(item(n), fx + STATUS.x + 5, fy + STATUS.y + 5);
  const line1 = fx + STATUS.x + 27, tr = fx + STATUS.x + STATUS.w - 7, y1 = fy + STATUS.y + 6, y2 = fy + STATUS.y + 15;

  if (state === 'cold') {
    inSlots([['ore_iron', 12]]);
    text(T, line1, y1, 'LINGOTE DE HIERRO', C.tx); text(T, line1, y2, 'FALTA COMBUSTIBLE', C.r3);
    statusIcon('ingot');
  }
  if (lit) {
    inSlots([['ore_iron', 12], ['ore_copper', 3]]); inFuel([['coal', 8], ['log', 14]]); inOutput('ingot', 2);
    text(T, line1, y1, 'LINGOTE DE HIERRO', C.tx); text(T, line1, y2, 'EN COLA x6', C.tx2);
    textR(T, tr, y1, '0:12', C.tx);
    statusIcon('ingot');
  }
  if (done) {
    inFuel([['coal', 2]]); inOutput('ingot', 6);
    text(T, line1, y1, 'LISTO', C.tx); text(T, line1, y2, 'RECOGE EL RESULTADO', C.tx2);
    statusIcon('ingot');
  }
  const cu = cursor(f % 6 < 3 ? 0 : 1), hover = done ? { x: OUTPUT.x + 1, y: OUTPUT.y + 1 } : INPUTS[0];
  L.cursor.blit(cu, fx + hover.x - 3, fy + hover.y - 3);
  return { img: main, layers: L, ms: done ? 300 : MS };
}

// ---- parts for the game, each cropped to its own canvas ----
const crop = (im, x, y, w, h) => { const o = new Img(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.px[j][i] = im.get(x + i, y + j); return o; };
const frames = (n, fn, ms = MS) => Array.from({ length: n }, (_, f) => ({ img: fn(f), ms }));
const CHAN_RECT = { x: CHAN.x0, y: CHAN.y, w: CHAN.x + 3 - CHAN.x0, h: CHAN.y1 - CHAN.y + 1 };

// the screen is composed whole, then cut into the furnace and the satchel (they do not overlap)
const cut = (r, fr) => ({ ...fr, img: crop(fr.img, r.x, r.y, r.w, r.h), layers: Object.fromEntries(Object.entries(fr.layers).map(([n, im]) => [n, crop(im, r.x, r.y, r.w, r.h)])) });
const SCREENS = {
  chrome: [compose('chrome')],
  demo_cold: [compose('cold')],
  demo_smelting: Array.from({ length: FRAMES }, (_, f) => compose('smelting', f)),
  demo_done: [0, 1].map(f => compose('done', f)),
};
const part = r => Object.fromEntries(Object.entries(SCREENS).map(([t, frs]) => [t, frs.map(fr => cut(r, fr))]));
writeSprite('ui_furnace', part(F));
const BAG_LAYERS = ['pieces', 'slots', 'items', 'text']; // the furnace's other layers are empty over the satchel
const bagFrame = fr => { const c = cut(BAG, fr); return { ...c, layers: Object.fromEntries(BAG_LAYERS.map(n => [n, c.layers[n]])) }; };
writeSprite('ui_furnace_satchel', { chrome: SCREENS.chrome.map(bagFrame), demo: SCREENS.demo_cold.map(bagFrame) }); // it does not change with the fire
writeSprite('ui_furnace_fire', {
  lit: frames(FRAMES, f => crop(fireLayer(f, 'lit'), FIRE_RECT.x, FIRE_RECT.y, FIRE_RECT.w, FIRE_RECT.h)),
  embers: frames(4, f => crop(fireLayer(f, 'embers'), FIRE_RECT.x, FIRE_RECT.y, FIRE_RECT.w, FIRE_RECT.h), 200),
});
writeSprite('ui_furnace_glow', { lit: frames(FRAMES, f => glowLayer(masonry(), f)) });
writeSprite('ui_furnace_smoke', { lit: frames(FRAMES, f => crop(smokeLayer(f), CX - 24, 0, 48, 15)) });
writeSprite('ui_furnace_channel', {
  fill: frames(16, f => { const im = new Img(F.w, F.h); channelFill(im, Math.round(CHAN_LEN * (f + 1) / 16), f); return crop(im, CHAN_RECT.x, CHAN_RECT.y, CHAN_RECT.w, CHAN_RECT.h); }, 100),
});
writeSprite('ui_furnace_fuel', { fill: frames(FRAMES, f => fuelFill(GAUGE.w, f)) });
writeSprite('ui_furnace_output', { normal: one(outputSlot('normal')), ready: [0, 1].map(f => ({ img: outputSlot('ready', f), ms: 300 })) });

fs.writeFileSync(path.join(__dirname, 'layout.json'), JSON.stringify({
  screen: SCREEN,
  note: 'each sprite is drawn at its own origin on the screen; every rect is relative to the origin of the sprite it is listed under. Slots are 22x22 with the icon at +3,+3, the result slot is 30x30 with the icon at +7,+7. No close button: the game closes the screen with its own key',
  ui_furnace: {
    origin: { x: AT.x + F.x, y: AT.y + F.y },
    size: { w: F.w, h: F.h },
    rects: {
      inputs: INPUTS.map(s => ({ ...s, w: 22, h: 22 })),
      fuel: FUELS.map(s => ({ ...s, w: 22, h: 22 })),
      output: OUTPUT,
      channel: CHAN_RECT,
      fire: FIRE_RECT,
      glow: { x: 0, y: 0, w: F.w, h: F.h },
      smoke: { x: CX - 24, y: 0, w: 48, h: 15 },
      fuel_gauge_fill: { x: GAUGE.x + 1, y: GAUGE.y + 1, w: GAUGE.w - 2, h: 5 },
      status: STATUS,
      status_icon: { x: STATUS.x + 5, y: STATUS.y + 5, w: 16, h: 16 },
      title: { x: CX - 32, y: 37, w: 64, h: 15 },
      label_materials: { x: TRAY.x, y: LABEL_Y, w: TRAY.w, h: 11 },
      label_result: { x: RESULT_X, y: RESULT_LABEL_Y, w: 54, h: 11 },
      label_fuel: { x: CX - 35, y: 158, w: 70, h: 11 },
      button_empty: { x: TRAY.x + 5, y: 158, w: 44, h: 13 },
      button_collect: { x: RESULT_X, y: COLLECT_Y, w: 54, h: 13 },
    },
  },
  ui_furnace_satchel: {
    origin: { x: AT.x + BAG.x, y: AT.y + BAG.y },
    size: { w: BAG.w, h: BAG.h },
    rects: {
      slots: BAG_SLOTS.map((s, i) => ({ ...s, w: 22, h: 22, state: bagState(i) })),
      scrollbar: { x: GRID.x + 168, y: GRID.y, w: 7, h: 142 },
      title: { x: 8, y: 15, w: 52, h: 13 },
      count: { x_right: BAG.w - 11, y: 19 },
    },
  },
}, null, 2) + '\n');
console.log('wrote ui_furnace* sprites');
