// Screens for the new work stations (sprites/stations), built like the furnace's (sprites/ui_furnace): the station
// itself, drawn big, is the interface, 232x256, shown beside the player's satchel (ui_furnace_satchel, unchanged).
// Each writes one sprite ui_<station> with:
//   chrome           for the game: the station with empty slots, no items, no text
//   demo_*           sample values and text, to judge the look (cursor included)
//   fx_*             animated overlays, full panel size, drawn at the panel's origin (their rect in layout.json says
//                    which part they cover; crop to it if you like)
// one layer per module (glow, fire, pieces, slots, fx, items, text, cursor), and its rects in ./layout.json.
// Two ways of working, as in a_game/docs/plan-interactuables.md:
//   process (own slots, runs with game time): cooking_hearth and cauldron burn fuel; drying_rack and tanning_rack
//   only need time
//   recipes (pick a recipe and an amount, one hammer or saw stroke per unit): anvil, workbench
// Slots, buttons, bars, the 30x30 result slot and the cursor are the inventory's and the furnace's own; text is drawn
// by the engine (the mock-ups use the 5px font). Light comes from the top-left.
// Sample icons are the game's own (a_game next to this repo); without it the demos show grey squares.
// Run: node sprites/ui_stations/generate.js
const fs = require('fs');
const path = require('path');
const { hash } = require('../../tools/pixgen');
const UI = require('../ui_inventory/generate');
const { C, Img, box, stamp, text, textR, textW, slot, smallSlot, cursor, bar, panel, button, scroll, writeSprite } = UI;
const K = require('./common');
const { PW, PH, CX, STATUS, ST, IR, FIRE, BRK, PLA, TIM, CI, BREW, COP, STEW, GLASS, bond, body, plaque, plaqueText, ironFrame,
  outputSlot, FLAME, fillStrip, statusPanel, btnText, icon, count } = K;

const MS = 110, FR = 6;
const LAYERS = ['glow', 'fire', 'pieces', 'slots', 'fx', 'items', 'text', 'cursor'];
const newLayers = () => Object.fromEntries(LAYERS.map(n => [n, new Img(PW, PH)]));
const rect = (x, y, w, h) => ({ x, y, w, h });
const slots22 = list => list.map(([x, y]) => rect(x, y, 22, 22));

// the furnace's arch, parametrised: opening and ring tests around CX
function archKit(A) {
  const inOpening = (x, y) => {
    if (y > A.sill - 1) return false;
    const dx = x + 0.5 - CX;
    if (y >= A.spring) return Math.abs(dx) <= A.rx;
    return (dx / A.rx) ** 2 + ((y + 0.5 - A.spring) / A.ry) ** 2 <= 1;
  };
  const inRing = (x, y) => {
    if (y > A.sill - 1) return false;
    const dx = x + 0.5 - CX;
    if (y >= A.spring) return Math.abs(dx) <= A.ringRx;
    return (dx / A.ringRx) ** 2 + ((y + 0.5 - A.spring) / A.ringRy) ** 2 <= 1;
  };
  // ring of voussoirs in the palette P, a brass keystone, an iron sill
  function draw(im, P) {
    for (let y = A.spring - A.ringRy - 1; y < A.sill; y++) for (let x = CX - A.ringRx - 1; x <= CX + A.ringRx + 1; x++) {
      if (!inRing(x, y) || inOpening(x, y)) continue;
      const edge = !inRing(x - 1, y) || !inRing(x + 1, y) || !inRing(x, y - 1) || !inRing(x, y + 1);
      let c;
      if (edge) c = C.ol;
      else if (y >= A.spring) c = (y - A.spring) % 12 === 11 ? P.mortar : (y - A.spring) % 12 === 0 ? P.s4 : x < CX ? P.s3 : P.s2;
      else {
        const a = Math.atan2(y + 0.5 - A.spring, x + 0.5 - CX), seg = (a + Math.PI) / (Math.PI / 9);
        c = seg % 1 < 0.14 ? P.mortar : seg % 1 < 0.3 ? P.s4 : a < -Math.PI / 2 ? P.s3 : P.s2;
      }
      im.set(x, y, c);
    }
    const k0 = A.spring - A.ringRy;
    for (let y = k0; y < k0 + 11; y++) for (let x = CX - 5; x < CX + 5; x++)
      im.set(x, y, y === k0 || y === k0 + 10 || x === CX - 5 || x === CX + 4 ? C.ol : y === k0 + 1 || x === CX - 4 ? C.br2 : x === CX + 3 || y === k0 + 9 ? C.br0 : C.br1);
    im.set(CX - 1, k0 + 5, C.br3); im.set(CX, k0 + 5, C.br0);
    for (let y = A.sill; y < A.sill + 5; y++) for (let x = CX - A.ringRx - 2; x <= CX + A.ringRx + 1; x++)
      im.set(x, y, y === A.sill || y === A.sill + 4 || x === CX - A.ringRx - 2 || x === CX + A.ringRx + 1 ? C.ol : y === A.sill + 1 ? IR.l : y === A.sill + 3 ? IR.d : IR.m);
  }
  // sooty back wall inside the opening
  function back(im, dark = ['14101e', '1c1628', '2a2234']) {
    for (let y = 0; y < A.sill; y++) for (let x = CX - A.rx; x <= CX + A.rx; x++) {
      if (!inOpening(x, y)) continue;
      const u = x + (Math.floor(y / 7) % 2 ? 6 : 0), line = y % 7 === 6 || u % 12 === 11;
      im.set(x, y, !inOpening(x, y - 3) || !inOpening(x - 3, y) ? dark[0] : line ? dark[1] : dark[2]);
    }
  }
  // flames rising from the sill (t = phase), height h, then the fire's light on the back wall
  function flames(im, f, h = 44, width = 31) {
    const t = f / FR * Math.PI * 2;
    for (let y = 0; y < A.sill; y++) for (let x = CX - A.rx; x <= CX + A.rx; x++) {
      if (!inOpening(x, y)) continue;
      const u = x + (Math.floor(y / 7) % 2 ? 6 : 0), line = y % 7 === 6 || u % 12 === 11;
      const d = Math.hypot((x + 0.5 - CX) / 34, (y - A.sill) / 62);
      if (d < 1) im.set(x, y, d < 0.55 ? (line ? '6e2a24' : 'a23c22') : d < 0.8 ? (line ? '4a2028' : '6e2a24') : (x + y) % 2 ? (line ? '2e1c2a' : '4a2028') : null);
    }
    for (let y = A.sill - h; y < A.sill; y++) for (let x = CX - A.rx; x <= CX + A.rx; x++) {
      const nx = (x + 0.5 - CX) / width, env = 1 - nx * nx;
      if (env <= 0 || !inOpening(x, y)) continue;
      const wob = 0.7 + 0.2 * Math.sin(t + x * 0.31) + 0.1 * Math.sin(2 * t - x * 0.73 + 0.6);
      const v = (A.sill - 1 - y) / (h * env * wob);
      if (v >= 1) continue;
      im.set(x, y, v < 0.32 && Math.abs(nx) < 0.62 ? FIRE[0] : v < 0.52 ? FIRE[1] : v < 0.72 ? FIRE[2] : v < 0.92 ? FIRE[3] : FIRE[4]);
    }
  }
  function coals(im, lit, f) {
    const t = f / FR * Math.PI * 2;
    for (let x = CX - A.rx; x <= CX + A.rx; x++) for (let y = A.sill - 7; y < A.sill; y++) {
      const top = A.sill - 3 - Math.round(3 * Math.abs(Math.sin(x * 0.7)) + hash(x, 3, 9));
      if (y < top || !inOpening(x, y)) continue;
      if (lit === null) { im.set(x, y, hash(x, y, 2) < 0.28 ? '6a6478' : hash(x, y, 4) < 0.5 ? '463a4e' : '2a2234'); continue; }
      const beat = hash(x, y, 2) + (lit ? 0.45 : 0.1) * Math.sin(t + x * y);
      im.set(x, y, beat < 0.22 ? '463a4e' : beat < 0.45 ? FIRE[4] : beat < (lit ? 0.75 : 0.95) ? FIRE[3] : FIRE[2]);
    }
  }
  return { A, inOpening, inRing, draw, back, flames, coals, rect: rect(CX - A.rx - 1, A.spring - A.ry, A.rx * 2 + 2, A.sill - A.spring + A.ry) };
}

// the process screens share the furnace's places: materials on the left, result on the right, fuel below
const PROC = {
  label_in: rect(12, 62, 54, 11), tray: rect(12, 74, 54, 78),
  inputs: slots22([[16, 78], [40, 78], [16, 102], [40, 102], [16, 126], [40, 126]]),
  output: rect(177, 104, 30, 30), label_out: rect(165, 137, 54, 11), collect: rect(165, 150, 54, 13), empty: rect(17, 158, 44, 13),
  label_fuel: rect(81, 158, 70, 11), fuel_tray: rect(77, 168, 78, 26), fuel: slots22([[81, 170], [105, 170], [129, 170]]),
  gauge: rect(81, 195, 70, 7),
};
const shift = (r, dx, dy) => (Array.isArray(r) ? r.map(q => shift(q, dx, dy)) : { ...r, x: r.x + dx, y: r.y + dy });

// draw the shared process pieces (labels, trays, slots, buttons, status) for a layout P
function processPieces(L, P, { fuel = true, inLabel = true, trayFn = ironFrame } = {}) {
  const pc = L.pieces;
  if (inLabel) plaque(pc, P.label_in.x, P.label_in.y, P.label_in.w, 11);
  plaque(pc, P.label_out.x, P.label_out.y, P.label_out.w, 11);
  trayFn(pc, P.tray.x, P.tray.y, P.tray.w, P.tray.h);
  pc.blit(button(false, P.empty.w), P.empty.x, P.empty.y);
  pc.blit(button(false, P.collect.w), P.collect.x, P.collect.y);
  if (fuel) {
    plaque(pc, P.label_fuel.x, P.label_fuel.y, P.label_fuel.w, 11);
    trayFn(pc, P.fuel_tray.x, P.fuel_tray.y, P.fuel_tray.w, P.fuel_tray.h);
    pc.blit(FLAME, P.gauge.x - 11, P.gauge.y - 1);
    pc.blit(bar('frame', P.gauge.w), P.gauge.x, P.gauge.y);
    for (const s of P.fuel) L.slots.blit(slot('normal'), s.x, s.y);
  }
  statusPanel(pc);
  for (const s of P.inputs) L.slots.blit(slot('normal'), s.x, s.y);
}
// sample contents and text for a process screen
function processDemo(L, P, { title, inLabel, outLabel, fuelLabel, inputs = [], fuel = [], out, outN, line1, line2, line2c = C.tx2, time, statusIcon, emptyLabel = 'VACIAR', collectLabel = 'RECOGER' }) {
  const T = L.text, I = L.items;
  if (title) plaqueText(T, title.x, title.y, title.w, title.h, title.s);
  if (inLabel) plaqueText(T, P.label_in.x, P.label_in.y, P.label_in.w, 11, inLabel);
  plaqueText(T, P.label_out.x, P.label_out.y, P.label_out.w, 11, outLabel);
  if (fuelLabel) plaqueText(T, P.label_fuel.x, P.label_fuel.y, P.label_fuel.w, 11, fuelLabel);
  btnText(T, P.empty.x, P.empty.y, P.empty.w, emptyLabel); btnText(T, P.collect.x, P.collect.y, P.collect.w, collectLabel);
  const put = (r, [n, k, tint]) => { I.blit(icon(n, tint), r.x + 3, r.y + 3); count(T, r.x + 19, r.y + 14, k); };
  inputs.forEach((it, i) => put(P.inputs[i], it));
  fuel.forEach((it, i) => put(P.fuel[i], it));
  if (out) { I.blit(icon(out[0], out[2]), P.output.x + 7, P.output.y + 7); count(T, P.output.x + 25, P.output.y + 21, outN); }
  if (statusIcon) I.blit(icon(statusIcon[0], statusIcon[1]), STATUS.x + 5, STATUS.y + 5);
  const x1 = STATUS.x + 27;
  text(T, x1, STATUS.y + 6, line1, C.tx); if (line2) text(T, x1, STATUS.y + 15, line2, line2c);
  if (time) textR(T, STATUS.x + STATUS.w - 7, STATUS.y + 6, time, C.tx);
}
function fuelFillInto(L, P, frac, f) {
  const fl = fillStrip(P.gauge.w - 2, FIRE.slice(0, 4), f), n = Math.round((P.gauge.w - 2) * frac);
  for (let y = 0; y < 5; y++) for (let x = 0; x < n; x++) L.fx.set(P.gauge.x + 1 + x, P.gauge.y + 1 + y, fl.px[y][x]);
}
function cursorAt(L, r, f) { L.cursor.blit(cursor(f % 6 < 3 ? 0 : 1), r.x - 3, r.y - 3); }
function stripInto(L, r, frac, ramp, f) { // a bar's fill (frame drawn in pieces)
  const fl = fillStrip(r.w - 2, ramp, f), n = Math.round((r.w - 2) * frac);
  for (let y = 0; y < 5; y++) for (let x = 0; x < n; x++) L.fx.set(r.x + 1 + x, r.y + 1 + y, fl.px[y][x]);
}

// ================================================================ cooking hearth (fogón)
// Kitchen hearth in red brick under a plaster hood and a timber mantel; a stew pot on a trivet over the fire.
const HEARTH = (() => {
  const AK = archKit({ rx: 34, ry: 26, spring: 94, sill: 152, ringRx: 41, ringRy: 33 }), A = AK.A;
  const P = { ...PROC, cook: rect(165, 92, 54, 7) };
  const half = y => (y < 10 ? -1 : y < 15 ? 22 : y < 28 ? 17 : y < 52 ? Math.round(30 + (y - 28) * 78 / 23) : y < 60 ? 114 : y < 236 ? 109 : y < PH ? 116 : -1);
  const inside = (x, y) => Math.abs(x + 0.5 - CX) <= half(y);
  const brick = bond(BRK);
  const fill = (x, y) => {
    if (y < 15) return y === 10 ? IR.o : y === 11 ? IR.l : y === 14 ? IR.o : x < CX - 8 ? IR.m : IR.d;
    if (y < 28) return bond(BRK, 10, 5, 7)(x, y);
    if (y < 52) { // plaster: lit to the left, a few hairline cracks, shadow where it meets the mantel
      const s = (x + 0.5 - CX) / half(y);
      if (y >= 49) return PLA[3];
      if (hash(Math.floor(x / 3), Math.floor(y / 2), 11) < 0.03) return PLA[3];
      return s < -0.55 ? PLA[0] : s < 0.35 ? PLA[1] : PLA[2];
    }
    if (y < 60) { const v = y - 52; return v === 0 ? TIM[5] : v < 3 ? TIM[4] : v < 6 ? (hash(Math.floor(x / 6), v, 3) < 0.2 ? TIM[2] : TIM[3]) : TIM[1]; }
    if (y >= 236) { // plinth: dark stone blocks
      const u = x + (y >= 246 ? 14 : 0);
      return y === 245 || u % 38 === 37 || y === 244 || y === PH - 2 ? ST.mortar : y === 236 || y === 246 || u % 38 === 0 ? ST.s1 : ST.s0;
    }
    return brick(x, y);
  };
  function pot(im, hot, f = 0) {
    // trivet: a ring under the pot and two splayed legs
    for (let y = 127; y < A.sill; y++) for (const s of [-1, 1]) {
      const x = CX + s * Math.round(14 + (y - 127) * 0.35);
      im.set(x - 1, y, C.ol); im.set(x, y, hot ? 'c0603a' : IR.d); im.set(x + 1, y, C.ol);
    }
    for (let x = CX - 18; x <= CX + 18; x++) { im.set(x, 126, C.ol); im.set(x, 127, hot ? 'e07a3a' : IR.m); im.set(x, 128, C.ol); }
    const hw = y => 27 * Math.sqrt(Math.max(0, 1 - ((y - 107) / 21) ** 2));
    for (let y = 100; y < 127; y++) for (let x = CX - 28; x <= CX + 28; x++) {
      const dx = x + 0.5 - CX, h = hw(y); if (Math.abs(dx) > h) continue;
      const s = dx / h, edge = Math.abs(dx) > h - 1 || y === 126;
      let c = s < -0.62 ? CI[4] : s < -0.45 && y < 112 ? CI[5] : s < 0.3 ? CI[3] : CI[2];
      if (hot && y > 118) c = y > 123 ? FIRE[3] : s < 0.3 ? 'a85a3a' : '7a3e32';
      im.set(x, y, edge ? C.ol : c);
    }
    // handles
    for (const s of [-1, 1]) for (let y = 102; y < 109; y++) for (let i = 0; i < 5; i++) {
      const x = CX + s * (27 + i), ring = (i === 0 || i === 4 || y === 102 || y === 108);
      if (ring) im.set(x, y, i === 0 || i === 4 || y === 102 || y === 108 ? (y === 102 || i === 4 ? C.ol : CI[4]) : null);
    }
    // rim seen from above, the stew inside
    const ell = (x, y, rx, ry) => ((x + 0.5 - CX) / rx) ** 2 + ((y + 0.5 - 100) / ry) ** 2 <= 1;
    for (let y = 94; y < 107; y++) for (let x = CX - 30; x <= CX + 30; x++) {
      if (!ell(x, y, 28.5, 5.5)) continue;
      if (!ell(x, y, 27.5, 4.5)) im.set(x, y, C.ol);
      else if (ell(x, y, 23.5, 3)) im.set(x, y, (x + y) % 5 === 0 ? STEW[2] : y < 100 ? STEW[1] : STEW[2]);
      else im.set(x, y, y < 100 ? CI[5] : x < CX ? CI[4] : CI[3]);
    }
  }
  function base() {
    const im = body(PW, PH, inside, fill, null, null);
    // the lit and shaded rims, only on the brick body (the hood and beam shade themselves)
    for (let y = 61; y < 236; y++) for (let x = 0; x < PW; x++) {
      if (!inside(x, y) || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y + 1)) continue;
      if (!inside(x - 2, y)) im.set(x, y, BRK.s3); else if (!inside(x + 2, y) || !inside(x, y + 2)) im.set(x, y, BRK.s0);
    }
    for (let x = 6; x < PW - 6; x += 22) { im.set(x, 55, IR.h); im.set(x, 56, IR.d); } // mantel pegs
    AK.draw(im, BRK); AK.back(im); pot(im, false); AK.coals(im, null);
    return im;
  }
  // stew bubbling and a little steam over the pot (fx_stew)
  function stew(f) {
    const im = new Img(PW, PH), ell = (x, y) => ((x + 0.5 - CX) / 23.5) ** 2 + ((y + 0.5 - 100) / 3) ** 2 <= 1;
    for (let y = 96; y < 104; y++) for (let x = CX - 24; x <= CX + 24; x++) if (ell(x, y)) im.set(x, y, (x + f) % 9 < 2 ? STEW[0] : y < 100 ? STEW[1] : STEW[2]);
    for (const [bx, ph] of [[-12, 0], [6, 2], [15, 4], [-3, 3]]) {
      const a = (f + ph) % FR;
      if (a < 3) { im.set(CX + bx, 99, STEW[0]); im.set(CX + bx + 1, 99, STEW[0]); if (a === 1) im.set(CX + bx, 98, STEW[0]); }
    }
    for (const [sx, ph] of [[-8, 0], [4, 3], [14, 1]]) { // steam curls rising into the hood
      const a = (f + ph) % FR, y = 92 - a * 3, x = CX + sx + Math.round(2 * Math.sin((f + ph) * 1.1));
      if (y > 70) for (let i = 0; i < 2; i++) im.set(x + i, y, a < 4 ? 'f4ecdad0' : 'c9b898a0');
    }
    return im;
  }
  function fire(f) { const im = new Img(PW, PH); AK.flames(im, f, 40); pot(im, true, f); AK.coals(im, true, f); return im; }
  function embers(f) { const im = new Img(PW, PH); AK.coals(im, false, f); return im; }

  function compose(state, f = 0) {
    const L = newLayers(), main = base(), lit = state === 'cooking', done = state === 'done';
    processPieces(L, P);
    plaque(L.pieces, 84, 33, 64, 15);
    L.pieces.blit(bar('frame', P.cook.w), P.cook.x, P.cook.y);
    L.slots.blit(outputSlot(done ? 'ready' : 'normal', f), P.output.x, P.output.y);
    if (lit) { L.fire.blit(fire(f), 0, 0); L.fx.blit(stew(f), 0, 0); }
    if (done) L.fire.blit(embers(f), 0, 0);
    if (state === 'chrome') return { img: main, layers: L, ms: MS };
    const common = { title: { x: 84, y: 33, w: 64, h: 15, s: 'FOGON' }, inLabel: 'INGREDIENTES', outLabel: 'PLATO', fuelLabel: 'COMBUSTIBLE' };
    if (state === 'cold') processDemo(L, P, { ...common, inputs: [['Economy/carne', 4]], line1: 'CARNE ASADA', line2: 'FALTA COMBUSTIBLE', line2c: C.r3, statusIcon: ['venison'] });
    if (lit) {
      processDemo(L, P, { ...common, inputs: [['Economy/carne', 4], ['Economy/hierbas', 2]], fuel: [['wood', 9], ['Economy/carbon', 3]], out: ['venison'], outN: 1,
        line1: 'CARNE ASADA', line2: 'EN COLA x3', time: '0:20', statusIcon: ['venison'] });
      stripInto(L, P.cook, 0.55, STEW, f); fuelFillInto(L, P, 0.7, f);
    }
    if (done) { processDemo(L, P, { ...common, fuel: [['wood', 2]], out: ['venison'], outN: 4, line1: 'LISTO', line2: 'RECOGE EL PLATO', statusIcon: ['venison'] }); fuelFillInto(L, P, 0.2, f); }
    cursorAt(L, done ? { x: P.output.x + 1, y: P.output.y + 1 } : P.inputs[0], f);
    return { img: main, layers: L, ms: done ? 300 : MS };
  }
  return {
    name: 'ui_cooking_hearth',
    tags: () => ({
      chrome: [compose('chrome')], demo_cold: [compose('cold')],
      demo_cooking: Array.from({ length: FR }, (_, f) => compose('cooking', f)), demo_done: [0, 1].map(f => compose('done', f)),
      fx_fire: Array.from({ length: FR }, (_, f) => fxFrame(fire(f))), fx_embers: Array.from({ length: 4 }, (_, f) => fxFrame(embers(f), 200)),
      fx_stew: Array.from({ length: FR }, (_, f) => fxFrame(stew(f))),
    }),
    layout: () => ({ ...layoutOf(P), title: rect(84, 33, 64, 15), cook_bar: P.cook, cook_bar_fill: rect(P.cook.x + 1, P.cook.y + 1, P.cook.w - 2, 5),
      fx_fire: AK.rect, fx_embers: AK.rect, fx_stew: rect(CX - 25, 66, 50, 40), fill_ramp: STEW }),
  };
})();

// ================================================================ cauldron (caldero)
// A squat iron cauldron is the whole screen: brew seen over its lip, a brass rune on the belly that lights while it
// brews, a copper still-pipe from the lip down into the flask slot, legs in a ring of stones with the fire between.
const CAULDRON = (() => {
  const cy = 113, ry = 77, rx = 112, LIP = { y: 40, rx: 92, ry: 13, irx: 80, iry: 8 };
  const P = {
    ...PROC, label_in: rect(22, 66, 54, 11), tray: rect(22, 78, 54, 78), inputs: shift(PROC.inputs, 10, 4), empty: rect(27, 160, 44, 13),
    output: rect(173, 98, 30, 30), label_out: rect(161, 131, 54, 11), collect: rect(161, 144, 54, 13),
    label_fuel: rect(81, 146, 70, 11), fuel_tray: rect(77, 156, 78, 26), fuel: slots22([[81, 158], [105, 158], [129, 158]]), gauge: rect(81, 184, 70, 7),
    tube: rect(187, 48, 3, 48),
  };
  const bellyHalf = y => { const d = Math.abs((y + 0.5 - cy) / ry); return d >= 1 ? -1 : rx * Math.pow(1 - d ** 3, 1 / 3); };
  const inBelly = (x, y) => Math.abs(x + 0.5 - CX) <= bellyHalf(y);
  const lipOut = (x, y) => ((x + 0.5 - CX) / LIP.rx) ** 2 + ((y + 0.5 - LIP.y) / LIP.ry) ** 2 <= 1;
  const lipIn = (x, y) => ((x + 0.5 - CX) / LIP.irx) ** 2 + ((y + 0.5 - LIP.y) / LIP.iry) ** 2 <= 1;
  const LEGS = [40, 192];
  const inLeg = (x, y) => y >= 176 && y < 204 && LEGS.some(l => Math.abs(x + 0.5 - l) <= 7 - (y - 176) * 0.12);
  const UNDER = (x, y) => y >= 182 && y < 204 && x >= 44 && x < 188;             // the hollow under the pot, where the fire is
  const stones = (() => { // big rounded stones in a row, then flat plinth blocks
    const list = []; for (let i = 0; i < 8; i++) list.push([8 + i * 31 + (i % 2) * 3, 219 + (i % 3) * 2, 19 + (i % 2) * 2, 15 - (i % 3)]);
    return list;
  })();
  const inStone = (x, y) => stones.findIndex(([sx, sy, a, b]) => ((x + 0.5 - sx) / a) ** 2 + ((y + 0.5 - sy) / b) ** 2 <= 1);
  const inPlinth = (x, y) => y >= 236 && y < PH && x >= 0 && x < PW;
  const RUNE = { x: CX, y: 104, r: 25 };
  function base() {
    const im = new Img(PW, PH);
    // fire hollow, stones and plinth
    for (let y = 176; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (inPlinth(x, y)) { const u = x + (y >= 246 ? 14 : 0); im.set(x, y, y === 236 || y === PH - 1 || x === 0 || x === PW - 1 ? C.ol : y === 245 || u % 38 === 37 || y === 244 || y === PH - 2 ? ST.mortar : y === 237 || y === 246 || u % 38 === 0 ? ST.s1 : ST.s0); continue; }
      if (UNDER(x, y)) im.set(x, y, hash(x, y, 4) < 0.08 ? '463a4e' : y > 196 ? '2a2234' : '1c1628');
    }
    for (let y = 194; y < 240; y++) for (let x = 0; x < PW; x++) {
      const i = inStone(x, y); if (i < 0) continue;
      const [sx, sy, a, b] = stones[i], edge = inStone(x - 1, y) !== i || inStone(x + 1, y) !== i || inStone(x, y - 1) !== i || inStone(x, y + 1) !== i;
      const l = (x + 0.5 - sx) / a * 0.6 + (y + 0.5 - sy) / b * 0.8;
      im.set(x, y, edge ? C.ol : l < -0.55 ? ST.s3 : l < -0.1 ? ST.s2 : l < 0.45 ? ST.s1 : ST.s0);
    }
    // legs
    for (let y = 176; y < 206; y++) for (let x = 0; x < PW; x++) {
      if (!inLeg(x, y)) continue;
      const edge = !inLeg(x - 1, y) || !inLeg(x + 1, y) || !inLeg(x, y + 1);
      const l = LEGS.find(c => Math.abs(x + 0.5 - c) <= 8), s = (x + 0.5 - l) / 6;
      im.set(x, y, edge ? C.ol : s < -0.4 ? CI[4] : s < 0.3 ? CI[3] : CI[2]);
    }
    // belly: superellipse lit from the top-left, a highlight streak, two riveted straps
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (!inBelly(x, y)) continue;
      const edge = !inBelly(x - 1, y) || !inBelly(x + 1, y) || !inBelly(x, y - 1) || !inBelly(x, y + 1);
      if (edge) { im.set(x, y, C.ol); continue; }
      const nx = (x + 0.5 - CX) / bellyHalf(y), ny = (y + 0.5 - cy) / ry, l = nx * 0.55 + ny * 0.7;
      let c = l < -0.62 ? CI[4] : l < -0.15 ? CI[3] : l < 0.45 ? CI[2] : CI[1];
      if (nx > -0.78 && nx < -0.66 && ny > -0.6 && ny < 0.45) c = CI[5];
      if (y === 64 || y === 168) c = C.ol; else if (y === 65 || y === 169) c = CI[5]; else if (y > 65 && y < 69 || y > 169 && y < 173) c = nx < -0.3 ? CI[4] : CI[3]; else if (y === 69 || y === 173) c = CI[1];
      im.set(x, y, c);
    }
    for (const yy of [67, 171]) for (let x = 10; x < PW - 10; x += 14) if (inBelly(x - 1, yy) && inBelly(x + 1, yy)) { im.set(x, yy, CI[5]); im.set(x, yy - 1, PLA[1]); }
    // lip ring and the brew inside it (the inner wall shows above the brew at the back)
    for (let y = LIP.y - LIP.ry - 1; y <= LIP.y + LIP.ry + 1; y++) for (let x = CX - LIP.rx - 1; x <= CX + LIP.rx + 1; x++) {
      if (!lipOut(x, y)) continue;
      if (!lipOut(x - 1, y) || !lipOut(x + 1, y) || !lipOut(x, y - 1) || !lipOut(x, y + 1)) { im.set(x, y, C.ol); continue; }
      if (lipIn(x, y)) {
        if (!lipIn(x, y - 1) || !lipIn(x - 1, y) || !lipIn(x + 1, y)) im.set(x, y, C.ol);
        else im.set(x, y, y < LIP.y - 4 ? CI[1] : y < LIP.y - 2 ? BREW[3] : hash(x, y, 13) < 0.06 ? BREW[1] : y > LIP.y + 4 ? BREW[3] : BREW[2]);
        continue;
      }
      const top = y < LIP.y; im.set(x, y, top ? (x < CX ? CI[5] : CI[4]) : y > LIP.y + LIP.ry - 3 ? CI[2] : x < CX - 30 ? CI[4] : CI[3]);
    }
    // the paddle standing in the brew
    for (let i = 0; i < 46; i++) {
      const x = 150 + Math.round(i * 0.85), y = LIP.y - 1 - i;
      for (let k = -2; k <= 2; k++) im.set(x + k, y, k === -2 || k === 2 ? C.ol : k === -1 ? TIM[5] : k === 0 ? TIM[4] : TIM[2]);
    }
    for (let y = LIP.y - 47; y < LIP.y - 44; y++) for (let x = 186; x < 193; x++) im.set(x, y, y === LIP.y - 47 || x === 186 || x === 192 ? C.ol : TIM[4]); // its knob
    rune(im, false);
    tube(im);
    return im;
  }
  // brass medallion with an engraved sign: a circle, a triangle and a cross (the alchemist's mark)
  function rune(im, lit, f = 0) {
    for (let y = RUNE.y - RUNE.r - 1; y <= RUNE.y + RUNE.r + 1; y++) for (let x = RUNE.x - RUNE.r - 1; x <= RUNE.x + RUNE.r + 1; x++) {
      const d = Math.hypot(x + 0.5 - RUNE.x, y + 0.5 - RUNE.y), l = (x + 0.5 - RUNE.x) * 0.6 + (y + 0.5 - RUNE.y) * 0.8;
      if (d > RUNE.r) continue;
      let c = null;
      if (!lit) c = d > RUNE.r - 1 ? C.ol : d > RUNE.r - 4 ? (l < -8 ? C.br3 : l < 6 ? C.br2 : C.br1) : d > RUNE.r - 5 ? C.ol : CI[2];
      // engraving: inner circle, triangle, cross
      const tri = (() => { const ty = y + 0.5 - RUNE.y + 6, tx = Math.abs(x + 0.5 - RUNE.x); return ty >= -9 && ty <= 10 && Math.abs(tx - (ty + 9) * 0.6) < 0.8 || Math.abs(ty - 10) < 0.6 && tx < 11.4; })();
      const ring = Math.abs(d - 15) < 0.7, cross = Math.abs(x + 0.5 - RUNE.x) < 0.7 && y + 0.5 - RUNE.y < -4 && y + 0.5 - RUNE.y > -14;
      if (d < RUNE.r - 5 && (tri || ring || cross)) c = lit ? (((x + y + f) % 7) < 2 ? BREW[0] : BREW[1]) : C.br0;
      if (c) im.set(x, y, c);
    }
  }
  function tube(im) { // copper pipe from the lip down into the flask slot, a glass window along it
    const x0 = P.tube.x - 2, y0 = 44, y1 = P.output.y - 1;
    for (let y = y0; y <= y1; y++) for (let i = 0; i < 7; i++) {
      const band = (y - y0) % 12 < 2;
      im.set(x0 + i, y, i === 0 || i === 6 ? C.ol : band ? (i === 1 ? COP[4] : i === 5 ? COP[1] : COP[3]) : i === 1 ? COP[3] : i === 5 ? COP[1] : GLASS[2]);
    }
    for (let y = y0 - 3; y < y0; y++) for (let i = -1; i < 8; i++) im.set(x0 + i, y, y === y0 - 3 || i === -1 || i === 7 ? C.ol : y === y0 - 2 ? COP[4] : COP[2]);
  }
  function fire(f) {
    const im = new Img(PW, PH), t = f / FR * Math.PI * 2;
    for (let y = 168; y < 204; y++) for (let x = 44; x < 188; x++) {
      const nx = (x + 0.5 - CX) / 46, env = 1 - nx * nx; if (env <= 0) continue;
      const wob = 0.65 + 0.25 * Math.sin(t + x * 0.37) + 0.1 * Math.sin(2 * t - x * 0.9);
      const v = (203 - y) / (20 * env * wob); if (v >= 1) continue;
      if (inBelly(x, y) && v > 0.55) continue;                                   // only the tips lick the iron
      im.set(x, y, v < 0.3 && Math.abs(nx) < 0.6 ? FIRE[0] : v < 0.5 ? FIRE[1] : v < 0.72 ? FIRE[2] : v < 0.9 ? FIRE[3] : FIRE[4]);
    }
    return im;
  }
  function embers(f) { const im = new Img(PW, PH); for (let y = 196; y < 204; y++) for (let x = 44; x < 188; x++) { const b = hash(x, y, 2) + 0.15 * Math.sin(f * 1.6 + x * y); if (b > 0.55) im.set(x, y, b > 0.85 ? FIRE[2] : FIRE[3]); } return im; }
  function brew(f) { // bubbles on the surface and a wisp of vapour
    const im = new Img(PW, PH);
    for (const [bx, by, ph] of [[-40, 41, 0], [-12, 43, 2], [18, 40, 4], [44, 42, 1], [-60, 42, 3], [62, 41, 5]]) {
      const a = (f + ph) % FR, x = CX + bx;
      if (a < 2) { im.set(x, by, BREW[0]); im.set(x + 1, by, BREW[1]); }
      else if (a < 4) { im.set(x - 1, by, BREW[1]); im.set(x, by - 1, BREW[0]); im.set(x + 1, by - 1, BREW[0]); im.set(x + 2, by, BREW[1]); }
      else if (a === 4) { im.set(x - 1, by, BREW[0]); im.set(x + 2, by, BREW[0]); }
    }
    for (const [sx, ph] of [[-30, 0], [10, 2], [36, 4]]) {
      const a = (f + ph) % FR, y = 30 - a * 4, x = CX + sx + Math.round(2 * Math.sin((f + ph) * 1.2));
      if (y > 4) for (let i = 0; i < 3; i++) im.set(x + i, y, a < 3 ? 'c8ffb0b0' : 'a8d89080');
    }
    rune(im, true, f);
    return im;
  }
  function tubeFill(n, f) { // brew running down the glass window, `n` pixels of it
    const im = new Img(PW, PH);
    for (let i = 0; i < Math.min(n, P.tube.h); i++) for (let k = 0; k < 3; k++) {
      const y = P.tube.y + i, band = (y - 44) % 12 < 2;
      if (band) continue;
      im.set(P.tube.x + k, y, i >= n - 2 ? BREW[0] : k === 0 ? ((i + f) % 5 === 0 ? BREW[0] : BREW[1]) : k === 1 ? BREW[1] : BREW[2]);
    }
    return im;
  }
  function compose(state, f = 0) {
    const L = newLayers(), main = base(), lit = state === 'brewing', done = state === 'done';
    processPieces(L, P);
    plaque(L.pieces, 84, 48, 64, 15);
    L.slots.blit(outputSlot(done ? 'ready' : 'normal', f), P.output.x, P.output.y);
    if (lit) { L.fire.blit(fire(f), 0, 0); L.fx.blit(brew(f), 0, 0); L.fx.blit(tubeFill(Math.round(P.tube.h * 0.6), f), 0, 0); }
    if (done) L.fire.blit(embers(f), 0, 0);
    if (state === 'chrome') return { img: main, layers: L, ms: MS };
    const common = { title: { x: 84, y: 48, w: 64, h: 15, s: 'CALDERO' }, inLabel: 'INGREDIENTES', outLabel: 'RESULTADO', fuelLabel: 'COMBUSTIBLE' };
    if (state === 'cold') processDemo(L, P, { ...common, inputs: [['Economy/hierbas', 6], ['water', 3]], line1: 'POCION', line2: 'FALTA COMBUSTIBLE', line2c: C.r3, statusIcon: ['Economy/pociones'] });
    if (lit) { processDemo(L, P, { ...common, inputs: [['Economy/hierbas', 6], ['water', 3], ['gel', 2]], fuel: [['wood', 7]], out: ['Economy/pociones'], outN: 2, line1: 'POCION', line2: 'EN COLA x2', time: '0:35', statusIcon: ['Economy/pociones'] }); fuelFillInto(L, P, 0.62, f); }
    if (done) { processDemo(L, P, { ...common, out: ['Economy/pociones'], outN: 4, line1: 'LISTO', line2: 'RECOGE EL RESULTADO', statusIcon: ['Economy/pociones'] }); fuelFillInto(L, P, 0.15, f); }
    cursorAt(L, done ? { x: P.output.x + 1, y: P.output.y + 1 } : P.inputs[0], f);
    return { img: main, layers: L, ms: done ? 300 : MS };
  }
  return {
    name: 'ui_cauldron',
    tags: () => ({
      chrome: [compose('chrome')], demo_cold: [compose('cold')],
      demo_brewing: Array.from({ length: FR }, (_, f) => compose('brewing', f)), demo_done: [0, 1].map(f => compose('done', f)),
      fx_fire: Array.from({ length: FR }, (_, f) => fxFrame(fire(f))), fx_embers: Array.from({ length: 4 }, (_, f) => fxFrame(embers(f), 200)),
      fx_brew: Array.from({ length: FR }, (_, f) => fxFrame(brew(f))),
      fx_tube: Array.from({ length: 16 }, (_, f) => fxFrame(tubeFill(Math.round(P.tube.h * (f + 1) / 16), f), 100)),
    }),
    layout: () => ({ ...layoutOf(P), title: rect(84, 48, 64, 15), tube_fill: P.tube, fx_fire: rect(44, 168, 144, 36), fx_embers: rect(44, 196, 144, 8),
      fx_brew: rect(CX - LIP.irx, 0, LIP.irx * 2, 130), fx_tube: P.tube, note: 'fx_tube has 16 frames: frame = floor(progress * 15); fx_brew also lights the rune' }),
  };
})();

// stone plinth along the bottom, as under the furnace (from y0 down)
function plinth(im, y0 = 238) {
  for (let y = y0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const v = y - y0, u = x + (v >= 9 ? 14 : 0);
    im.set(x, y, v === 0 || y === PH - 1 || x === 0 || x === PW - 1 ? C.ol : v === 8 || u % 38 === 37 || y === PH - 2 ? ST.mortar : v === 1 || v === 9 || u % 38 === 0 ? ST.s1 : ST.s0);
  }
}
// a hanging S-hook at the top of a slot
function hook(im, x, y) { for (const [dx, dy, c] of [[0, 0, C.ol], [1, 0, IR.l], [2, 0, C.ol], [1, 1, IR.m], [0, 2, C.ol], [1, 2, IR.d], [2, 2, C.ol]]) im.set(x + dx, y + dy, c); }
// 22x5 progress strip under a hanging slot
function miniBar(im, x, y) { box(im, x, y, 22, 5, C.ol, (i, j) => (j === y + 1 ? C.sl0 : C.sl1)); }
// round sunken seal with a weather glyph slot (the engine draws sun / cloud / rain into it)
function seal(im, x0, y0) {
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
    const dx = x + 0.5 - 10, dy = y + 0.5 - 10, r = Math.hypot(dx, dy), l = dx * 0.55 + dy * 0.85;
    if (r <= 10) im.set(x0 + x, y0 + y, r > 9 ? C.ol : r > 8 ? (l < 0 ? C.br2 : C.br0) : l < -5 ? C.pg3 : l > 6 ? C.pg0 : C.pg2);
  }
}
const WEATHER = {
  sun: stamp(['....a....', '.a..a..a.', '..abbba..', '..bwbbc..', 'aabbbbcaa', '..bbbbc..', '..accca..', '.a..a..a.', '....a....'], { a: C.y2, b: C.y2, c: C.y1, w: C.y3 }),
  cloud: stamp(['.........', '...aaa...', '..awwab..', '.aawwabb.', 'awwwaabbb', 'abbbbbbbc', '.cccccc..', '.........', '.........'], { a: C.pg0, w: 'ffffff', b: C.pg2, c: C.pg4 }),
  rain: stamp(['...aaa...', '..awwab..', '.aaaabbb.', 'abbbbbbbc', '.ccccccc.', '..r..r...', '.r..r..r.', '...r..r..', '.........'], { a: C.pg2, w: C.pg0, b: C.pg3, c: C.pg4, r: C.b2 }),
};

// ================================================================ drying rack (secadero)
// The rack is the screen: two posts and two poles lashed with rope in front of a reed mat; ten S-hooks, each with
// its own slot and drying strip, so fish and meat dry where they hang (the slot is input and output at once).
const DRYING = (() => {
  const XS = [33, 69, 105, 141, 177], ROWS = [{ pole: 30, th: 9, y: 54 }, { pole: 106, th: 7, y: 124 }];
  const HOOKS = ROWS.flatMap(r => XS.map(x => ({ x, y: r.y, w: 22, h: 22, bar: rect(x, r.y + 24, 22, 5) })));
  const P = { title: rect(84, 25, 64, 15), hooks: HOOKS, salt_label: rect(18, 160, 52, 11), salt: rect(33, 178, 22, 22), salt_tub: rect(29, 174, 30, 30),
    weather: rect(76, 178, 20, 20), weather_glyph: rect(81, 183, 9, 9), weather_label: rect(98, 182, 40, 11), collect: rect(144, 182, 72, 13), status: STATUS };
  const inMat = (x, y) => x >= 15 && x <= 216 && y >= 36 && y < 239;
  function base() {
    const im = new Img(PW, PH), mat = K.reed(K.REED);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (!inMat(x, y)) continue;
      const edge = !inMat(x - 1, y) || !inMat(x + 1, y) || !inMat(x, y - 1);
      im.set(x, y, edge ? C.ol : y < 42 || y >= ROWS[1].pole + ROWS[1].th && y < ROWS[1].pole + ROWS[1].th + 3 ? K.REED[0] : mat(x, y));
    }
    plinth(im);
    for (const x0 of [3, 216]) K.postV(im, x0, 12, 239, 13);
    for (const x0 of [3, 216]) for (let y = 12; y < 16; y++) for (let x = x0; x < x0 + 13; x++) if (Math.abs(x + 0.5 - x0 - 6.5) > (y - 12) * 2 + 2) im.px[y][x] = null; // rounded tops
    K.logH(im, 0, PW - 1, ROWS[0].pole, ROWS[0].th); K.logH(im, 10, PW - 11, ROWS[1].pole, ROWS[1].th);
    for (const r of ROWS) for (const x0 of [3, 216]) K.lashing(im, x0 + 1, r.pole - 1, 11, r.th + 2);
    for (const h of HOOKS) {
      const pole = ROWS.find(r => r.y === h.y);
      K.cord(im, h.x + 10, pole.pole + pole.th, h.y - 4); hook(im, h.x + 9, h.y - 3);
    }
    return im;
  }
  function compose(state, f = 0) {
    const L = newLayers(), main = base(), demo = state !== 'chrome';
    plaque(L.pieces, P.title.x, P.title.y, P.title.w, P.title.h);
    plaque(L.pieces, P.salt_label.x, P.salt_label.y, P.salt_label.w, 11);
    K.woodFrame(L.pieces, P.salt_tub.x, P.salt_tub.y, P.salt_tub.w, P.salt_tub.h);
    seal(L.pieces, P.weather.x, P.weather.y); plaque(L.pieces, P.weather_label.x, P.weather_label.y, P.weather_label.w, 11);
    L.pieces.blit(button(false, P.collect.w), P.collect.x, P.collect.y);
    for (const h of HOOKS) miniBar(L.pieces, h.bar.x, h.bar.y);
    statusPanel(L.pieces);
    const filled = demo ? { 0: ['Economy/pescado', 3, null, 0.3], 1: ['Economy/carne', 2, null, 0.65], 2: ['Economy/pescado', 4, 'dried', 1], 4: ['Economy/pescado', 1, null, 0.1], 5: ['Economy/carne', 3, 'jerky', 1], 7: ['Economy/pescado', 2, null, 0.85] } : {};
    HOOKS.forEach((h, i) => L.slots.blit(filled[i] && filled[i][3] >= 1 ? K.readySlot(f) : slot('normal'), h.x, h.y));
    L.slots.blit(slot('normal'), P.salt.x, P.salt.y);
    if (!demo) return { img: main, layers: L, ms: MS };
    const T = L.text, I = L.items;
    plaqueText(T, P.title.x, P.title.y, P.title.w, P.title.h, 'SECADERO'); plaqueText(T, P.salt_label.x, P.salt_label.y, P.salt_label.w, 11, 'SAL');
    btnText(T, P.collect.x, P.collect.y, P.collect.w, 'RECOGER TODO');
    for (const [i, [n, k, tint, frac]] of Object.entries(filled)) {
      const h = HOOKS[i]; I.blit(icon(n, tint), h.x + 3, h.y + 3); count(T, h.x + 19, h.y + 14, k);
      const fl = fillStrip(20, frac >= 1 ? [C.y3, C.y2, C.y1, C.y0] : DRY, f, 3), w = Math.round(20 * Math.min(1, frac));
      for (let y = 0; y < 3; y++) for (let x = 0; x < w; x++) L.fx.set(h.bar.x + 1 + x, h.bar.y + 1 + y, fl.px[y][x]);
    }
    I.blit(icon('Economy/sal'), P.salt.x + 3, P.salt.y + 3); count(T, P.salt.x + 19, P.salt.y + 14, 5);
    L.items.blit(WEATHER.sun, P.weather_glyph.x, P.weather_glyph.y);
    plaqueText(T, P.weather_label.x, P.weather_label.y, P.weather_label.w, 11, 'AL SOL');
    I.blit(icon('Economy/pescado', 'dried'), STATUS.x + 5, STATUS.y + 5);
    text(T, STATUS.x + 27, STATUS.y + 6, 'PESCADO SECO', C.tx); text(T, STATUS.x + 27, STATUS.y + 15, '4 SECANDOSE, 2 LISTOS', C.tx2);
    textR(T, STATUS.x + STATUS.w - 7, STATUS.y + 6, '1:20', C.tx);
    cursorAt(L, HOOKS[2], f);
    return { img: main, layers: L, ms: 300 };
  }
  return {
    name: 'ui_drying_rack',
    tags: () => ({ chrome: [compose('chrome')], demo: [0, 1].map(f => compose('demo', f)) }),
    layout: () => ({ ...P, note: 'each hook slot is input and output: the item dries in place; when done draw ui_station_bits slot_ready over it. bar = 22x5 strip under the slot, fill 20x3 at +1,+1 (ui_station_bits fill_dry, or fill_done when ready). weather_glyph: ui_station_bits weather_sun / weather_cloud / weather_rain' }),
  };
})();
const DRY = ['f4e0a0', 'd8b060', 'b08038', '7a5428'];

// ================================================================ tanning rack (curtidor)
// A timber frame in front of a shed wall; in its middle a smaller lacing frame where the hide hangs, laced with cord.
// The hide itself shows the progress: raw, scraped, tanning, leather (fx_hide frame 0..3).
const TANNING = (() => {
  const IN = { x: 76, y: 44, w: 81, h: 106 };                                     // lacing frame, outer edge
  const P = {
    title: rect(84, 15, 64, 15), label_in: rect(18, 50, 54, 11), tray: rect(18, 62, 54, 78), inputs: slots22([[22, 66], [46, 66], [22, 90], [46, 90], [22, 114], [46, 114]]),
    empty: rect(23, 146, 44, 13), frame: IN, hide: rect(IN.x + 5, IN.y + 5, IN.w - 10, IN.h - 10), progress: rect(IN.x, IN.y + IN.h + 4, IN.w, 7),
    output: rect(175, 70, 30, 30), label_out: rect(163, 104, 54, 11), collect: rect(163, 117, 54, 13),
    label_agent: rect(81, 166, 70, 11), agent_tray: rect(77, 176, 78, 26), agent: slots22([[81, 178], [105, 178], [129, 178]]), status: STATUS,
  };
  const inWall = (x, y) => x >= 13 && x <= 218 && y >= 26 && y < 239;
  function base() {
    const im = new Img(PW, PH), wall = K.planksV(K.BARN, 14, 6);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (inWall(x, y)) im.set(x, y, !inWall(x - 1, y) || !inWall(x + 1, y) ? C.ol : y < 31 ? K.BARN[0] : wall(x, y));
    plinth(im);
    for (const x0 of [1, 218]) K.postV(im, x0, 8, 239, 13);
    K.logH(im, 0, PW - 1, 20, 9);
    for (const x0 of [1, 218]) K.lashing(im, x0 + 1, 19, 11, 11);
    // the lacing frame: four sticks lashed at the corners, its shadow on the wall
    for (let y = IN.y + 3; y < IN.y + IN.h + 3; y++) for (let x = IN.x + 3; x < IN.x + IN.w + 3; x++) if (x > IN.x + IN.w - 2 || y > IN.y + IN.h - 2) im.set(x, y, K.BARN[0]);
    for (let y = IN.y + 4; y < IN.y + IN.h - 4; y++) for (let x = IN.x + 4; x < IN.x + IN.w - 4; x++) im.set(x, y, (x + y) % 2 ? K.BARN[1] : K.BARN[0]);
    K.logH(im, IN.x - 3, IN.x + IN.w + 2, IN.y, 5); K.logH(im, IN.x - 3, IN.x + IN.w + 2, IN.y + IN.h - 5, 5);
    K.postV(im, IN.x, IN.y - 3, IN.y + IN.h + 2, 5); K.postV(im, IN.x + IN.w - 5, IN.y - 3, IN.y + IN.h + 2, 5);
    for (const [x, y] of [[IN.x - 1, IN.y - 1], [IN.x + IN.w - 6, IN.y - 1], [IN.x - 1, IN.y + IN.h - 6], [IN.x + IN.w - 6, IN.y + IN.h - 6]]) K.lashing(im, x, y, 7, 7);
    // a two-handled drawknife hanging from two nails, under the result
    im.blit(stamp([
      '..o....................o..', '.oNo..................oNo.', '..o....................o..', '.ow.o................o.wo.', '.owwo................owwo.', '.owwoooooooooooooooooowwo.',
      '.owwMMMMMMMMMMMMMMMMMMwwo.', '.owwommmmmmmmmmmmmmmmowwo.', '.owwo.ommmmmmmmmmmmo.owwo.', '.oddo..oooooooooooo..oddo.', '..oo..................oo..',
    ], { o: C.ol, N: IR.l, w: TIM[4], d: TIM[2], M: IR.h, m: IR.l }), 177, 146);
    return im;
  }
  // the hide, flesh side out, in four stages; cords run from its edge to the lacing frame
  const STAGE = [
    { a: 'f0c4b0', b: 'dca08c', c: 'b87868', rim: '6a4a36', fur: '8a6448' },     // raw
    { a: 'f2d6bc', b: 'deb898', c: 'c09878', rim: '6a4a36', fur: '7a5a40' },     // scraped
    { a: 'e8c08c', b: 'cc9a62', c: 'a8763e', rim: '5a3a22', fur: '6a4a30' },     // tanning
    { a: 'd09a5c', b: 'b07a40', c: '8a5a2a', rim: '4a2c18', fur: '4a2c18' },     // leather
  ];
  function hide(stage, f = 0) {
    const im = new Img(PW, PH), S = STAGE[stage], cx = CX, cy = IN.y + IN.h / 2;
    const lobes = [[0, -1, 0.42, 0.26], [0.5, -0.82, 0.3, 0.2], [-0.5, -0.82, 0.3, 0.2], [0.55, 0.8, 0.3, 0.22], [-0.55, 0.8, 0.3, 0.22], [0, 1.0, 0.16, 0.18]];
    const inside = (x, y) => {
      const nx = (x + 0.5 - cx) / 30, ny = (y + 0.5 - cy) / 40;
      if ((nx / 0.82) ** 2 + (ny / 0.86) ** 2 <= 1) return true;
      return lobes.some(([lx, ly, rx, ry]) => ((nx - lx) / rx) ** 2 + ((ny - ly) / ry) ** 2 <= 1);
    };
    for (let y = IN.y + 5; y < IN.y + IN.h - 5; y++) for (let x = IN.x + 5; x < IN.x + IN.w - 5; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const rim = !inside(x - 2, y) || !inside(x + 2, y) || !inside(x, y - 2) || !inside(x, y + 2);
      const nx = (x + 0.5 - cx) / 30, ny = (y + 0.5 - cy) / 40, l = nx * 0.6 + ny * 0.8, blot = hash(Math.floor(x / 4), Math.floor(y / 4), 17 + stage) < (stage === 0 ? 0.12 : 0.04);
      im.set(x, y, edge ? C.ol : rim ? (stage < 3 && (x + y) % 2 ? S.fur : S.rim) : blot ? S.c : l < -0.35 ? S.a : l < 0.45 ? S.b : S.c);
    }
    const cords = [[-0.82, -0.9, IN.x + 4, IN.y + 4], [0.82, -0.9, IN.x + IN.w - 5, IN.y + 4], [-0.85, 0.95, IN.x + 4, IN.y + IN.h - 5], [0.85, 0.95, IN.x + IN.w - 5, IN.y + IN.h - 5],
      [0, -1.22, cx, IN.y + 4], [0, 1.18, cx, IN.y + IN.h - 5], [-0.82, 0, IN.x + 4, cy], [0.82, 0, IN.x + IN.w - 5, cy], [-0.8, -0.45, IN.x + 4, cy - 18], [0.8, -0.45, IN.x + IN.w - 5, cy - 18], [-0.8, 0.45, IN.x + 4, cy + 18], [0.8, 0.45, IN.x + IN.w - 5, cy + 18]];
    for (const [nx, ny, tx, ty] of cords) {
      let x0 = Math.round(cx + nx * 30), y0 = Math.round(cy + ny * 40);
      const n = Math.max(Math.abs(tx - x0), Math.abs(ty - y0));
      for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (tx - x0) * i / n), y = Math.round(y0 + (ty - y0) * i / n); if (!im.get(x, y) || im.get(x, y) === C.ol) im.set(x, y, i % 2 ? 'efdcae' : 'c8a870'); }
    }
    return im;
  }
  function compose(state, f = 0) {
    const L = newLayers(), main = base(), demo = state !== 'chrome';
    const pc = L.pieces;
    plaque(pc, P.title.x, P.title.y, P.title.w, P.title.h); plaque(pc, P.label_in.x, P.label_in.y, P.label_in.w, 11);
    plaque(pc, P.label_out.x, P.label_out.y, P.label_out.w, 11); plaque(pc, P.label_agent.x, P.label_agent.y, P.label_agent.w, 11);
    K.woodFrame(pc, P.tray.x, P.tray.y, P.tray.w, P.tray.h); K.woodFrame(pc, P.agent_tray.x, P.agent_tray.y, P.agent_tray.w, P.agent_tray.h);
    pc.blit(button(false, P.empty.w), P.empty.x, P.empty.y); pc.blit(button(false, P.collect.w), P.collect.x, P.collect.y);
    pc.blit(bar('frame', P.progress.w), P.progress.x, P.progress.y);
    statusPanel(pc);
    for (const s of [...P.inputs, ...P.agent]) L.slots.blit(slot('normal'), s.x, s.y);
    L.slots.blit(outputSlot(state === 'done' ? 'ready' : 'normal', f), P.output.x, P.output.y);
    if (!demo) return { img: main, layers: L, ms: MS };
    L.fx.blit(hide(2), 0, 0);
    stripInto(L, P.progress, 0.6, LEATHER, f);
    processDemo(L, { ...P, label_in: P.label_in, fuel: P.agent, label_fuel: P.label_agent }, {
      title: { ...P.title, s: 'CURTIDOR' }, inLabel: 'PIELES', outLabel: 'CUERO', fuelLabel: 'CURTIENTE',
      inputs: [['wolf_pelt', 2], ['Economy/pieles', 3]], fuel: [['Economy/sal', 4], ['Magic/item_ash', 6]], out: ['Economy/cuero'], outN: 1,
      line1: 'CUERO', line2: 'EN COLA x4', time: '2:10', statusIcon: ['Economy/cuero'],
    });
    cursorAt(L, P.inputs[0], f);
    return { img: main, layers: L, ms: MS };
  }
  return {
    name: 'ui_tanning_rack',
    tags: () => ({ chrome: [compose('chrome')], demo: [compose('demo')], fx_hide: [0, 1, 2, 3].map(s => fxFrame(hide(s), 400)) }),
    layout: () => ({ ...P, fx_hide: P.frame, progress_fill: rect(P.progress.x + 1, P.progress.y + 1, P.progress.w - 2, 5),
      note: 'fx_hide frames are the stages raw, scraped, tanning, leather: show frame floor(progress * 3.99) while a hide is in; progress fill = ui_station_bits fill_leather' }),
  };
})();
const LEATHER = ['f0c890', 'd09a5c', 'a8703c', '7a4a24'];

// ================================================================ recipe stations (anvil, workbench)
// Recipe list on the left (search and rows: the engine's RecipeListView), the work on the right: materials of the
// chosen recipe with have/need, amount, the verb button, the strokes bar, and the result slot sitting on the station.
const RECIPE = {
  title: rect(84, 6, 64, 15), board: rect(8, 26, 112, 178), search: rect(14, 33, 92, 13),
  rows: Array.from({ length: 6 }, (_, i) => rect(14, 49 + i * 24, 92, 22)), scrollbar: rect(108, 49, 7, 142),
  label_mat: rect(126, 26, 94, 11), mat_tray: rect(126, 38, 94, 34), mats: [140, 164, 188].map(x => rect(x, 42, 18, 18)), mat_counts_y: 63,
  minus: rect(128, 78, 13, 13), amount: rect(143, 78, 62, 13), plus: rect(207, 78, 13, 13),
  craft: rect(128, 96, 92, 16), strokes: rect(128, 116, 92, 7), output: rect(158, 126, 30, 30), status: STATUS,
};
function recipePieces(L, R, { boardFn, trayFn }) {
  const pc = L.pieces;
  plaque(pc, R.title.x, R.title.y, R.title.w, R.title.h); plaque(pc, R.label_mat.x, R.label_mat.y, R.label_mat.w, 11);
  boardFn(pc);
  pc.blit(K.search(R.search.w), R.search.x, R.search.y);
  pc.blit(scroll('track', R.scrollbar.h), R.scrollbar.x, R.scrollbar.y);
  trayFn(pc, R.mat_tray.x, R.mat_tray.y, R.mat_tray.w, R.mat_tray.h);
  for (const m of R.mats) L.slots.blit(smallSlot(false), m.x, m.y);
  pc.blit(K.glyphButton(13, 13, K.MINUS), R.minus.x, R.minus.y); pc.blit(K.field(R.amount.w), R.amount.x, R.amount.y); pc.blit(K.glyphButton(13, 13, K.PLUS), R.plus.x, R.plus.y);
  pc.blit(button(false, R.craft.w, R.craft.h), R.craft.x, R.craft.y);
  pc.blit(bar('frame', R.strokes.w), R.strokes.x, R.strokes.y);
  statusPanel(pc);
}
// demo: list rows [icon, name, can-make or missing], selected row, materials [icon, have, need], amount, result
function recipeDemo(L, R, f, { title, verb, rows, sel = 0, mats, amount, result, strokes, strokeRamp, line1, line2 }) {
  const T = L.text, I = L.items, pc = L.pieces;
  plaqueText(T, R.title.x, R.title.y, R.title.w, R.title.h, title); plaqueText(T, R.label_mat.x, R.label_mat.y, R.label_mat.w, 11, 'MATERIALES');
  text(T, R.search.x + 14, R.search.y + 4, 'BUSCAR...', C.pg3);
  pc.blit(scroll('thumb', 60), R.scrollbar.x, R.scrollbar.y);
  rows.forEach(([ic, name, can], i) => {
    const r = R.rows[i], ok = can > 0;
    if (i === sel) L.slots.blit(K.listRow(true, r.w), r.x, r.y);
    L.slots.blit(smallSlot(ok ? false : 'missing'), r.x + 2, r.y + 2);
    I.blit(icon(ic), r.x + 3, r.y + 3);
    text(T, r.x + 24, r.y + 5, name, ok ? C.ink : C.pg4);
    text(T, r.x + 24, r.y + 13, ok ? `PUEDES ${can}` : 'FALTA MATERIAL', ok ? C.g1 : C.r1);
    if (i < rows.length - 1) for (let x = r.x + 2; x < r.x + r.w - 2; x += 2) pc.set(x, r.y + 23, C.pg3);
  });
  mats.forEach(([ic, have, need], i) => {
    const m = R.mats[i]; I.blit(icon(ic), m.x + 1, m.y + 1);
    const s = `${have}/${need}`, ok = have >= need * amount;
    text(T, m.x + 9 - Math.floor(textW(s) / 2), R.mat_counts_y, s, ok ? C.g3 : C.r3, C.ol);
  });
  const amt = String(amount); text(T, R.amount.x + Math.floor((R.amount.w - textW(amt)) / 2), R.amount.y + 4, amt, C.ink);
  btnText(T, R.craft.x, R.craft.y + 1, R.craft.w, `${verb} x${amount}`);
  stripInto(L, R.strokes, strokes, strokeRamp, f);
  I.blit(icon(result[0]), R.output.x + 7, R.output.y + 7); count(T, R.output.x + 25, R.output.y + 21, result[1]);
  I.blit(icon(result[0]), STATUS.x + 5, STATUS.y + 5);
  text(T, STATUS.x + 27, STATUS.y + 6, line1, C.tx); text(T, STATUS.x + 27, STATUS.y + 15, line2, C.tx2);
}
// parchment pinned to a board (frame drawn by `edge`)
function parchment(im, b, edge) {
  edge(im, b);
  const x0 = b.x + 4, y0 = b.y + 4, w = b.w - 8, h = b.h - 8;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const e = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
    im.set(x, y, e ? C.pg4 : x === x0 + 1 || y === y0 + 1 ? C.pg0 : hash(x, y, 7) < 0.012 ? C.pgI : C.pg1);
  }
}
const HEAT = ['fff6c0', 'ffd24c', 'ff8c24', 'e8461a'];
const SAWDUST = ['f4dcae', 'e0b880', 'c09058', '8e6438'];

const ANVIL = (() => {
  const R = RECIPE;
  // sooty smithy wall under a timber lintel, stone plinth
  const inWall = (x, y) => x >= 0 && x < PW && y >= 2 && y < 238;
  function anvilArt(im) {
    const fx = 130, fw = 86, fy = 156;                                              // face
    const put = (x, y, c) => im.set(x, y, c);
    // stump with bark and iron band
    for (let y = 184; y < 205; y++) for (let x = 151; x < 199; x++) {
      const u = x - 151, edge = u === 0 || u === 47 || y === 204;
      const s = u / 47, streak = hash(Math.floor(u / 3), Math.floor(y / 5), 4) < 0.25;
      put(x, y, edge ? C.ol : y === 192 || y === 193 ? (s < 0.4 ? IR.l : IR.d) : s < 0.2 ? TIM[4] : s < 0.6 ? (streak ? TIM[2] : TIM[3]) : streak ? TIM[1] : TIM[2]);
    }
    // feet, waist, face, horn
    const parts = [[148, 178, 54, 7], [161, 166, 28, 13]];
    for (const [x0, y0, w, h] of parts) for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const e = x === x0 || x === x0 + w - 1 || y === y0 + h - 1 || (y === y0 && w > 30);
      put(x, y, e ? C.ol : x < x0 + 3 ? IR.l : x > x0 + w - 4 ? IR.o : y < y0 + 2 ? IR.d : IR.m);
    }
    for (let y = fy; y < fy + 10; y++) for (let x = fx; x < fx + fw; x++) {
      const e = x === fx || x === fx + fw - 1 || y === fy || y === fy + 9;
      put(x, y, e ? C.ol : y === fy + 1 ? IR.h : y < fy + 4 ? IR.l : y > fy + 7 ? IR.d : IR.m);
    }
    for (let x = fx - 14; x < fx + 1; x++) { // horn tapering to the left
      const t = (fx - x) / 14, top = Math.round(fy + t * 2), bot = Math.round(fy + 8 - t * 6);
      for (let y = top; y <= bot; y++) put(x, y, y === top || y === bot || x === fx - 14 ? C.ol : y === top + 1 ? IR.h : y > bot - 2 ? IR.d : IR.l);
    }
    put(fx + fw - 12, fy + 3, IR.o); put(fx + fw - 11, fy + 3, IR.o); put(fx + fw - 12, fy + 4, C.ol); // hardy hole
  }
  function base() {
    const im = new Img(PW, PH), wall = bond(K.SOOT, 18, 9, 21);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (!inWall(x, y)) continue;
      const edge = !inWall(x - 1, y) || !inWall(x + 1, y) || !inWall(x, y - 1);
      im.set(x, y, edge ? C.ol : x === 1 ? K.SOOT.s3 : x === PW - 2 ? K.SOOT.s0 : wall(x, y));
    }
    K.logH(im, 0, PW - 1, 2, 11);
    for (let x = 6; x < PW - 6; x += 20) { im.set(x, 6, IR.h); im.set(x, 7, IR.d); }
    plinth(im);
    // soot rising behind the anvil
    for (let y = 120; y < 205; y++) for (let x = 124; x < 222; x++) if (im.get(x, y) && hash(x, y, 3) < 0.25 * (1 - (205 - y) / 85)) im.set(x, y, K.SOOT.mortar);
    anvilArt(im);
    return im;
  }
  const board = im => parchment(im, R.board, (im2, b) => { box(im2, b.x, b.y, b.w, b.h, C.ol, (x, y) => (x === b.x + 1 || y === b.y + 1 ? TIM[4] : x === b.x + b.w - 2 || y === b.y + b.h - 2 ? TIM[1] : TIM[2]), 2); for (const [x, y] of [[b.x + 2, b.y + 2], [b.x + b.w - 3, b.y + 2], [b.x + 2, b.y + b.h - 3], [b.x + b.w - 3, b.y + b.h - 3]]) im2.set(x, y, IR.h); });
  // sparks thrown off the work piece when the hammer lands (fx_sparks, 4 frames)
  function sparks(f) {
    const im = new Img(PW, PH), cx = R.output.x + 15, cy = R.output.y + 28;
    if (f === 3) return im;
    for (let i = 0; i < 9; i++) {
      const a = -Math.PI * (0.1 + 0.8 * hash(i, 1, 5)), d = 6 + f * 7 + hash(i, 2, 5) * 6;
      const x = Math.round(cx + Math.cos(a) * d * 1.4), y = Math.round(cy + Math.sin(a) * d * 0.9 + f * f);
      im.set(x, y, f === 0 ? FIRE[0] : f === 1 ? FIRE[1] : FIRE[2]);
      if (f < 2) im.set(x - Math.sign(Math.cos(a)), y + 1, FIRE[3]);
    }
    return im;
  }
  function compose(state, f = 0) {
    const L = newLayers(), main = base();
    recipePieces(L, R, { boardFn: board, trayFn: ironFrame });
    L.slots.blit(outputSlot('normal'), R.output.x, R.output.y);
    if (state === 'chrome') return { img: main, layers: L, ms: MS };
    recipeDemo(L, R, f, {
      title: 'YUNQUE', verb: 'FORJAR', amount: 2, result: ['sword', 1], strokes: 0.4 + f * 0.1, strokeRamp: HEAT,
      rows: [['sword', 'ESPADA', 2], ['axe', 'HACHA', 3], ['hammer', 'MARTILLO', 4], ['dagger', 'DAGA', 6], ['pickaxe', 'PICO', 0], ['Economy/herramientas', 'HERRAMIENTAS', 1]],
      mats: [['Economy/lingote_hierro', 6, 3], ['wood', 14, 1]], line1: 'ESPADA DE HIERRO', line2: 'ATAQUE 12, FORJANDO 1 DE 2',
    });
    L.fx.blit(sparks(f % 4), 0, 0);
    return { img: main, layers: L, ms: 140 };
  }
  return {
    name: 'ui_anvil',
    tags: () => ({ chrome: [compose('chrome')], demo: [0, 1, 2, 3].map(f => compose('demo', f)), fx_sparks: [0, 1, 2, 3].map(f => fxFrame(sparks(f), 70)) }),
    layout: () => ({ ...R, strokes_fill: rect(R.strokes.x + 1, R.strokes.y + 1, R.strokes.w - 2, 5), fx_sparks: rect(R.output.x - 30, R.output.y - 10, 90, 50),
      note: 'rows are the RecipeListView (ui_list_row selected behind the chosen one, ui_slot_small with the result, name and PUEDES n / FALTA MATERIAL); strokes fill = ui_station_bits fill_heat, one stroke per unit; play fx_sparks on each stroke' }),
  };
})();

const WB_TITLE = rect(74, 6, 84, 15);
const WORKBENCH = (() => {
  const R = RECIPE;
  const inWall = (x, y) => x >= 0 && x < PW && y >= 2 && y < 238;
  function bench(im) {
    // top plank, apron and two legs; a vice holding the result slot
    for (let y = 156; y < 205; y++) for (let x = 122; x < 224; x++) {
      const top = y < 164, apron = y >= 164 && y < 171, leg = (x >= 128 && x < 138) || (x >= 208 && x < 218);
      if (!top && !apron && !leg) continue;
      const x0 = top || apron ? 122 : x < 170 ? 128 : 208, x1 = top || apron ? 223 : x0 + 9;
      const e = x === x0 || x === x1 || y === 156 || (top && y === 163) || (apron && y === 170) || y === 204;
      im.set(x, y, e ? C.ol : top ? (y === 157 ? K.TIM[5] : hash(Math.floor(x / 7), y, 2) < 0.15 ? K.TIM[3] : K.TIM[4]) : apron ? (y === 165 ? K.TIM[3] : K.TIM[2]) : x === x0 + 1 ? K.TIM[4] : K.TIM[2]);
    }
    // vice: two jaws either side of the slot, a screw through them and a T-bar on the right
    for (const jx of [150, 191]) for (let y = 128; y < 157; y++) for (let x = jx; x < jx + 7; x++) {
      const e = x === jx || x === jx + 6 || y === 128;
      im.set(x, y, e ? C.ol : x === jx + 1 ? K.TIM[5] : x === jx + 5 ? K.TIM[2] : K.TIM[3]);
    }
    for (let x = 156; x < 208; x++) { im.set(x, 146, C.ol); im.set(x, 147, IR.l); im.set(x, 148, IR.d); im.set(x, 149, C.ol); }
    for (let y = 138; y < 158; y++) { im.set(206, y, C.ol); im.set(207, y, IR.l); im.set(208, y, IR.d); im.set(209, y, C.ol); }
  }
  // tools hanging on the pegboard either side of the title: a saw on the left, a square and a mallet on the right
  const SAW = ['.........................ooo', '........................oWWdo', 'oooooooooooooooooooooooWWoWo', 'oMMMMMMMMMMMMMMMMMMMMMoWWoWo', 'ommmmmmmmmmmmmmmmmmmmmoWWWdo', '.onononononononononooooWWWdo', '..o.o.o.o.o.o.o.o.o....oooo.'];
  const SQUARE = ['oooo........', 'oMmo........', 'oMmo........', 'oMmo........', 'oMmo........', 'oMmooooooooo', 'oMmmmmmmmmmo', 'oooooooooooo'];
  const MALLET = ['.oooooooo.', 'oWWWWWWwdo', 'owwwwwwwdo', 'oddddddddo', '.ooowdooo.', '...owdo...', '...owdo...', '...owdo...', '...owdo...', '...oooo...'];
  function base() {
    const im = new Img(PW, PH), wall = K.planksH(K.PINE, 12, 8);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (!inWall(x, y)) continue;
      const edge = !inWall(x - 1, y) || !inWall(x + 1, y) || !inWall(x, y - 1);
      im.set(x, y, edge ? C.ol : wall(x, y));
    }
    K.logH(im, 0, PW - 1, 2, 11, K.TIM);
    plinth(im);
    const keys = { o: C.ol, M: IR.h, m: IR.l, n: IR.m, W: K.TIM[5], w: K.TIM[4], d: K.TIM[2] };
    im.blit(stamp(SAW, keys), 26, 15); im.blit(stamp(SQUARE, keys), 168, 14); im.blit(stamp(MALLET, keys), 188, 13);
    for (const [px, py] of [[39, 14], [172, 13], [192, 12]]) im.set(px, py, IR.o);
    bench(im);
    return im;
  }
  const board = im => parchment(im, R.board, (im2, b) => {
    box(im2, b.x, b.y, b.w, b.h, C.ol, (x, y) => (x === b.x + 1 || y === b.y + 1 ? C.pg2 : C.pg3), 2);           // pinned paper, a shade behind it
    for (const [x, y] of [[b.x + 5, b.y + 5], [b.x + b.w - 6, b.y + 5], [b.x + 5, b.y + b.h - 6], [b.x + b.w - 6, b.y + b.h - 6]]) { im2.set(x, y, IR.h); im2.set(x + 1, y + 1, IR.d); }
  });
  function compose(state, f = 0) {
    const L = newLayers(), main = base();
    recipePieces(L, { ...R, title: WB_TITLE }, { boardFn: board, trayFn: K.woodFrame });
    L.slots.blit(outputSlot('normal'), R.output.x, R.output.y);
    if (state === 'chrome') return { img: main, layers: L, ms: MS };
    recipeDemo(L, { ...R, title: WB_TITLE }, f, {
      title: 'MESA DE TRABAJO', verb: 'FABRICAR', amount: 4, result: ['Economy/tablones', 2], strokes: 0.25, strokeRamp: SAWDUST,
      rows: [['Economy/tablones', 'TABLONES', 4], ['bow', 'ARCO', 1], ['arrow', 'FLECHAS', 9], ['bucket', 'CUBO', 2], ['Economy/muebles', 'MUEBLES', 0], ['powder_keg', 'POLVORA', 0]],
      mats: [['wood', 14, 3]], line1: 'TABLONES', line2: 'x2 POR CADA 3 DE MADERA',
    });
    return { img: main, layers: L, ms: 300 };
  }
  return {
    name: 'ui_workbench',
    tags: () => ({ chrome: [compose('chrome')], demo: [0, 1].map(f => compose('demo', f)) }),
    layout: () => ({ ...R, title: WB_TITLE, strokes_fill: rect(R.strokes.x + 1, R.strokes.y + 1, R.strokes.w - 2, 5),
      note: 'same places as ui_anvil except the wider title plaque; strokes fill = ui_station_bits fill_sawdust' }),
  };
})();

// small loose parts for the engine, all at (0,0) of a 96x24 canvas
const BITS = {
  name: 'ui_station_bits',
  tags: () => {
    const at = draw => { const im = new Img(96, 24); draw(im); return im; };
    const strip = ramp => at(im => im.blit(fillStrip(90, ramp, 0), 0, 0));
    const small = ramp => at(im => im.blit(fillStrip(20, ramp, 0, 3), 0, 0));
    return {
      slot_ready: [0, 1].map(f => ({ img: at(im => im.blit(K.readySlot(f), 0, 0)), ms: 300, layers: {} })),
      minibar: [{ img: at(im => miniBar(im, 0, 0)), ms: 100, layers: {} }],
      fill_dry: [{ img: small(DRY), ms: 100, layers: {} }], fill_done: [{ img: small([C.y3, C.y2, C.y1, C.y0]), ms: 100, layers: {} }],
      fill_stew: [{ img: strip(STEW), ms: 100, layers: {} }], fill_leather: [{ img: strip(LEATHER), ms: 100, layers: {} }],
      fill_heat: [{ img: strip(HEAT), ms: 100, layers: {} }], fill_sawdust: [{ img: strip(SAWDUST), ms: 100, layers: {} }],
      weather_sun: [{ img: at(im => im.blit(WEATHER.sun, 0, 0)), ms: 100, layers: {} }], weather_cloud: [{ img: at(im => im.blit(WEATHER.cloud, 0, 0)), ms: 100, layers: {} }],
      weather_rain: [{ img: at(im => im.blit(WEATHER.rain, 0, 0)), ms: 100, layers: {} }],
    };
  },
  layout: () => ({ note: 'every part sits at (0,0): slot_ready 22x22 (2-frame pulse), minibar 22x5, fill_dry / fill_done 20x3, fill_stew / leather / heat / sawdust 90x5 (crop the width to the value), weather_* 9x9' }),
};

// ---------------------------------------------------------------- shared output
function fxFrame(im, ms = MS) { return { img: im, ms, layers: {} }; }
function layoutOf(P) {
  const o = {};
  for (const [k, v] of Object.entries(P)) o[k] = v;
  o.status = STATUS; o.status_icon = rect(STATUS.x + 5, STATUS.y + 5, 16, 16);
  return o;
}

// the grid format has 90 colour keys per sprite: when the game's icons in the demos push past that, their colours (and
// only theirs) are merged by median cut until everything fits
function fitColours(tags, max = 90) {
  const frames = Object.values(tags).flat(), all = im => im.px.flat().filter(Boolean);
  const fixed = new Set(frames.flatMap(fr => [fr.img, ...Object.entries(fr.layers).filter(([n]) => n !== 'items').map(([, im]) => im)].flatMap(all)));
  const items = [...new Set(frames.flatMap(fr => (fr.layers.items ? all(fr.layers.items) : [])))].filter(c => !fixed.has(c));
  const budget = max - fixed.size;
  if (items.length <= budget) return;
  const rgb = h => [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16));
  let boxes = [items.map(rgb)];
  while (boxes.length < budget) {
    boxes.sort((a, b) => b.length - a.length);
    const bx = boxes.shift(); if (bx.length < 2) { boxes.push(bx); break; }
    const ch = [0, 1, 2].map(k => Math.max(...bx.map(c => c[k])) - Math.min(...bx.map(c => c[k])));
    const k = ch.indexOf(Math.max(...ch)); bx.sort((a, b) => a[k] - b[k]);
    boxes.push(bx.slice(0, bx.length >> 1), bx.slice(bx.length >> 1));
  }
  const hex = c => c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const map = {};
  for (const bx of boxes) { const avg = [0, 1, 2].map(k => bx.reduce((s, c) => s + c[k], 0) / bx.length); for (const c of bx) map[hex(c)] = hex(avg); }
  for (const fr of frames) if (fr.layers.items) fr.layers.items = fr.layers.items.map(c => map[c] || c);
}
const isEmpty = im => !im.px.some(r => r.some(Boolean));

const STATIONS = [HEARTH, CAULDRON, DRYING, TANNING, ANVIL, WORKBENCH, BITS];
const only = process.argv[2];
const layoutFile = path.join(__dirname, 'layout.json');
const layout = fs.existsSync(layoutFile) ? JSON.parse(fs.readFileSync(layoutFile, 'utf8')) : {};
layout.screen = { w: 640, h: 360 };
layout.note = 'Every station panel is 232x256 at origin (303,46), the satchel (ui_furnace_satchel) at (105,112), as the furnace. Rects are relative to the panel. Slots 22x22 (icon at +3,+3), result slot 30x30 (icon at +7,+7), small recipe slots 18x18 (icon at +1,+1). fx_* tags are full-panel overlays drawn at the origin; gauges are filled by cropping a fill strip to the value.';
for (const st of STATIONS) {
  if (only && st.name !== only) continue;
  const tags = st.tags();
  fitColours(tags);
  // a layer left empty in every frame is not written; the build keeps the others in the same order
  const used = LAYERS.filter(n => Object.values(tags).flat().some(fr => fr.layers[n] && !isEmpty(fr.layers[n])));
  writeSprite(st.name, Object.fromEntries(Object.entries(tags).map(([t, frs]) => [t, frs.map(fr => ({ img: fr.img, ms: fr.ms,
    layers: Object.fromEntries(used.filter(n => fr.layers[n] && !isEmpty(fr.layers[n])).map(n => [n, fr.layers[n]])) }))])));
  layout[st.name] = { origin: { x: 303, y: 46 }, size: { w: PW, h: PH }, rects: st.layout() };
  console.log('wrote', st.name, Object.keys(tags).join(' '));
}
fs.writeFileSync(layoutFile, JSON.stringify(layout, null, 1) + '\n');
