// Inventory UI kit for a 480x270 screen (x4 = 1920x1080, x8 = 3840x2160). This one script writes every ui_* sprite:
//   ui_inventory        the whole screen composed from the parts below, one tag per item-card tab (info, obtain,
//                       uses), 2 frames each for the cursor pulse; transparent around the book, hero window left empty,
//                       inventory and equipment slots empty. One layer per module, bottom to top (see LAYERS);
//                       the build also exports each layer as its own sheet, in place on the full canvas
//   ui_book             400x242 open book: leather cover, brass corners, two parchment pages, spine
//   ui_tab              58x15 ribbon bookmark per colour, <colour> and <colour>_selected; it slides out from under
//                       the book's left edge, the selected one 8px further
//   ui_category         30x24 category button (normal, selected); put a ui_icon (cat_* or item) at +7,+4
//   ui_slot             22x22 slot = 1px rim + 1px bevel + 16x16 icon area (icon at +3,+3); pitch 24 (2px gap)
//                       normal, selected, locked, unavailable, faded, equip_head/body/feet/weapon/offhand/accessory
//   ui_cursor           28x28 selection brackets, 2-frame pulse; draw at slot -3,-3
//   ui_icon             16x16 items, cat_* engraved category icons and station_* process icons
//   ui_stat             9x9 stat icons: hp mp xp atk def mag spd luk crt
//   ui_socket           11x11 sunken round socket a ui_stat sits in (icon at +1,+1)
//   ui_seal             20x20 sunken round seal for a station_* icon in a recipe row (icon at +2,+2)
//   ui_slot_small       18x18 recipe slot (normal, result); the 16x16 icon fills the inside at +1,+1
//   ui_arrow            7x5 recipe arrow (ingredients -> result)
//   ui_subtab           24x12 nine-slice tab over the item card (4px caps): normal, selected; the selected one has
//                       no bottom edge, so it joins the card below it
//   ui_search           24x13 nine-slice search field: left cap 13px holds the magnifier, right cap 4px
//   ui_statbar          40x3 thin stat gauge: track and one fill per stat (fill is 2px tall, at +0,+1)
//   ui_button           24x13 nine-slice text button (4px corners): normal, pressed
//   ui_close            13x13 close button: normal, pressed
//   ui_panel            24x24 nine-slice sources (4px corners): info (slate text box), window (hero view), inset,
//                       stats (ledger card with a brass stud in each corner), card (item card body under ui_subtab)
//   ui_bar              64x7 bar frame plus hp/mp/xp fills (inner 62x5 at +1,+1; stretch the 3px caps)
//   ui_scroll           7x24 scrollbar track (3px caps, stretch the middle) and thumb
// Text is not baked into the parts: the engine draws it. The mock-up uses the 5px font below.
// Light comes from the top-left: raised parts are lit top/left, sunken slots are shaded top/left.
// Run: node sprites/ui_inventory/generate.js
const fs = require('fs');
const path = require('path');
const { writeAnim, writePalette, hash } = require('../../tools/pixgen');
const SPRITES = path.join(__dirname, '..');

const C = {
  ol: '2e1d15', // the warm outline used by every part
  lea0: '3a1f22', lea1: '5c3328', lea2: '7e4c32', lea3: 'a06b3e', // leather, shadows lean purple, lights lean orange
  br0: '7a4a14', br1: 'b8781e', br2: 'e6b03a', br3: 'fbe08a', // brass
  pg0: 'fbf3dc', pg1: 'f2e3bb', pgI: 'ead6aa', pg2: 'e2cb9c', pg3: 'c8a874', pg4: '9a764c', // parchment
  ink: '3e2516', ink2: '8a6a48',
  sl0: '4a2e22', sl1: '664632', sl2: '7b5a45', sl3: '94714f', sl4: 'b08c66', // slot wood
  so: '262a3a', st0: '333849', st1: '434a60', st2: '5a6279', tx: 'eef1f6', tx2: 'a3aabb', // slate panel
  win0: '1c2030', win1: '272c40', win2: '32394f', win3: '3f4760', // hero window
  cu0: 'fff7d6', cu1: 'f6c046',
  r0: '5e1626', r1: 'a42c35', r2: 'e0524f', r3: 'f79a8a',
  b0: '1f2a5e', b1: '3a52a8', b2: '6b8ee6', b3: 'aec6f7',
  g0: '1d4134', g1: '2f6b45', g2: '5a9e52', g3: 'a3d27a',
  y0: '6e4210', y1: 'b97a1c', y2: 'eebd3c', y3: 'fbe79a',
  m0: '3b3f52', m1: '6d7488', m2: 'a3aabb', m3: 'dfe4ec', // steel
  w0: '4a2c1a', w1: '7a4d2c', w2: 'a87446', // brown leather / wood on items
  p0: '3e1f52', p1: '7a3f9e', p2: 'b678d8', p3: 'e6c2f5',
  t0: '173f45', t1: '24706c', t2: '42a394', t3: '93dcc4',
  o1: 'b4521e', o2: 'e8843a', o3: 'f7b86a',
  k1: '727889', k2: '9aa0ae', k3: 'c3c8d2', // stone
};

// ---- image of hex colours (null = transparent); keys are assigned per sprite when written ----
class Img {
  constructor(w, h) { this.w = w; this.h = h; this.px = Array.from({ length: h }, () => Array(w).fill(null)); }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  get(x, y) { return this.in(x, y) ? this.px[y][x] : null; }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (c && this.in(x, y)) this.px[y][x] = c; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  hline(x0, x1, y, c) { for (let x = x0; x <= x1; x++) this.set(x, y, c); }
  vline(x, y0, y1, c) { for (let y = y0; y <= y1; y++) this.set(x, y, c); }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c);
  }
  blit(src, x, y) { for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) this.set(x + i, y + j, src.px[j][i]); }
  // 1px outline around everything drawn so far
  outline(c) {
    const src = this.px.map(r => r.slice());
    const hit = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && src[y][x];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++)
      if (!src[y][x] && (hit(x - 1, y) || hit(x + 1, y) || hit(x, y - 1) || hit(x, y + 1))) this.px[y][x] = c;
  }
  map(fn) { const o = new Img(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.px[y][x]) o.px[y][x] = fn(this.px[y][x], x, y); return o; }
}

// filled mask -> bevel shading: top/left edges `hi`, bottom/right edges `lo`, rest `mid`
function bevel(im, inside, x0, y0, w, h, [hi, mid, lo]) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    if (!inside(x, y)) continue;
    const c = !inside(x, y - 1) || !inside(x - 1, y) ? hi : !inside(x, y + 1) || !inside(x + 1, y) ? lo : mid;
    im.set(x, y, c);
  }
}
const rounded = (x0, y0, w, h, cut = 1) => (x, y) => {
  if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return false;
  const dx = Math.min(x - x0, x0 + w - 1 - x), dy = Math.min(y - y0, y0 + h - 1 - y);
  return dx + dy >= cut;
};
// box: outline `ol` on the rim (corners cut), then the inside drawn by `fill(x, y)`
function box(im, x0, y0, w, h, ol, fill, cut = 1) {
  const outer = rounded(x0, y0, w, h, cut), inner = rounded(x0 + 1, y0 + 1, w - 2, h - 2, Math.max(0, cut - 1));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (outer(x, y)) im.set(x, y, inner(x, y) ? fill(x, y, inner) : ol);
}

// ---- 5px font (uppercase, digits, a little punctuation); "x" is the multiplication sign ----
const GLYPHS = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'], E: ['###', '#..', '##.', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'],
  G: ['.##', '#..', '#.#', '#.#', '.##'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'],
  J: ['..#', '..#', '..#', '#.#', '.#.'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], O: ['.#.', '#.#', '#.#', '#.#', '.#.'],
  P: ['##.', '#.#', '##.', '#..', '#..'], Q: ['.#.', '#.#', '#.#', '##.', '.##'], R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
  V: ['#.#', '#.#', '#.#', '#.#', '.#.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], Z: ['###', '..#', '.#.', '#..', '###'],
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'],
  6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '##.'],
  '+': ['...', '.#.', '###', '.#.', '...'], '-': ['...', '...', '###', '...', '...'], '/': ['..#', '..#', '.#.', '#..', '#..'],
  ':': ['.', '#', '.', '#', '.'], '.': ['.', '.', '.', '.', '#'], ',': ['.', '.', '.', '#', '#'], '%': ['#.#', '..#', '.#.', '#..', '#.#'],
  x: ['...', '#.#', '.#.', '#.#', '...'], ' ': ['..', '..', '..', '..', '..'],
};
const textW = s => [...s].reduce((w, ch) => w + GLYPHS[ch][0].length + 1, 0) - 1;
function text(im, x, y, s, c, halo) {
  const draw = (ox, oy, col) => { let cx = x + ox; for (const ch of s) { const g = GLYPHS[ch]; g.forEach((r, j) => [...r].forEach((p, i) => p === '#' && im.set(cx + i, y + oy + j, col))); cx += g[0].length + 1; } };
  if (halo) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) draw(ox, oy, halo);
  draw(0, 0, c);
  return textW(s);
}
const textR = (im, xr, y, s, c, halo) => text(im, xr - textW(s) + 1, y, s, c, halo);

// ---- book ----
function book(W = 400, H = 242) {
  const im = new Img(W, H), gx = W / 2;
  // cover
  box(im, 0, 0, W, H, C.ol, (x, y) => (y === 1 || x === 1) ? C.lea3 : (y === H - 2 || x === W - 2) ? C.lea1 : hash(x, y, 3) < 0.04 ? C.lea1 : C.lea2, 2);
  // page block: outline, pages, stacked page edges at the bottom and outer sides
  const top = 5, pageBot = H - 11, stackBot = H - 7;
  im.rect(5, top, W - 10, stackBot - top + 2, C.pg4);
  const stack = [C.pg3, C.pg1, C.pg3, C.pg2];
  for (let i = 0; i < 4; i++) {
    im.hline(6, W - 7, pageBot + 1 + i, stack[i]);
    im.vline(6 + i, top + 1, stackBot, stack[3 - i]); im.vline(W - 7 - i, top + 1, stackBot, stack[3 - i]);
  }
  for (const [x0, x1] of [[9, gx - 1], [gx, W - 10]]) {
    im.rect(x0, top + 1, x1 - x0 + 1, pageBot - top, C.pg1);
    for (let y = top + 1; y <= pageBot; y++) for (let x = x0; x <= x1; x++) if (hash(x, y, 7) < 0.012) im.set(x, y, C.pgI);
  }
  im.hline(9, W - 10, top + 1, C.pg0); im.vline(9, top + 1, pageBot, C.pg0);
  im.hline(9, W - 10, pageBot, C.pg2); im.vline(W - 10, top + 1, pageBot, C.pg2);
  // spine: pages curl down into a deep fold
  const fold = [C.pg4, C.pg3, C.pg2, C.pg2];
  for (let y = top + 1; y <= stackBot; y++) {
    fold.forEach((c, i) => { im.set(gx - 1 - i, y, c); im.set(gx + i, y, c); });
    if (y % 2) { im.set(gx - 5, y, C.pg2); im.set(gx + 4, y, C.pg2); }
  }
  // brass corner plates, lit from the top-left, with a dark rim where they sit on the cover
  const T = 5, L = 14;
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const ins = (x, y) => { const u = fx ? W - 1 - x : x, v = fy ? H - 1 - y : y; return u >= 0 && v >= 0 && ((u < L && v < T) || (u < T && v < L)) && u + v >= 2; };
    bevel(im, ins, 0, 0, W, H, [C.br2, C.br1, C.br0]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
      if (!ins(x, y) && (ins(x - 1, y) || ins(x + 1, y) || ins(x, y - 1) || ins(x, y + 1)) && (fx ? W - 1 - x : x) + (fy ? H - 1 - y : y) >= 2) im.set(x, y, C.ol);
    im.set(fx ? W - 3 : 2, fy ? H - 3 : 2, C.br3);
  }
  return im;
}

// ---- small parts ----
// cloth ribbon bookmark with a swallowtail end and a stitched hem; ramp = [hi, mid, dark, deep]
const RIBBONS = {
  red: [C.r3, C.r2, C.r1, C.r0], blue: [C.b3, C.b2, C.b1, C.b0], green: [C.g3, C.g2, C.g1, C.g0],
  gold: [C.y3, C.y2, C.y1, C.y0], purple: [C.p3, C.p2, C.p1, C.p0], teal: [C.t3, C.t2, C.t1, C.t0],
};
function tab(ramp, selected) {
  const W = 58, H = 15, im = new Img(W, H);
  const [hi, mid, dark, deep] = selected ? ramp : [ramp[1], ramp[2], ramp[3], ramp[3]];
  const left = y => Math.round(4 * (1 - Math.abs(y - 7) / 7)); // notch is 4px deep at the middle row
  const ins = (x, y) => y >= 0 && y < H && x >= left(y) && x < W;
  for (let y = 0; y < H; y++) for (let x = left(y); x < W; x++) {
    if (!ins(x, y - 1) || !ins(x, y + 1) || !ins(x - 1, y)) { im.set(x, y, C.ol); continue; }
    const stitch = (y === 3 || y === H - 4) && x > left(y) + 2 && x % 3 !== 0;
    im.set(x, y, stitch ? hi : y === 1 ? hi : y >= H - 3 ? dark : mid);
  }
  im.vline(W - 1, 1, H - 2, deep); im.vline(W - 2, 1, H - 2, deep); // shade where it slides under the cover
  return im;
}

function category(selected) {
  const im = new Img(30, 24);
  // raised wooden button with 2px of thickness under it; the selected one is lighter with a brass inner rim
  box(im, 0, 0, 30, 24, C.ol, (x, y, inn) => {
    if (y >= 21) return C.sl0;
    if (selected && (x === 1 || x === 28 || y === 1 || y === 20)) return C.br2;
    const ramp = selected ? [C.sl4, C.sl3, C.sl2] : [C.sl3, C.sl2, C.sl1];
    return !inn(x, y - 1) || !inn(x - 1, y) ? ramp[0] : !inn(x, y + 1) || !inn(x + 1, y) || y === 20 ? ramp[2] : ramp[1];
  }, 2);
  return im;
}

function slot(state, ghostIcon) {
  const im = new Img(22, 22);
  const look = {
    normal: [C.sl0, C.sl1, C.sl2, C.sl3], selected: [C.sl0, C.sl2, C.sl3, C.sl4],
    locked: [C.sl0, C.sl0, C.sl1, C.sl2], unavailable: [C.sl0, C.sl1, C.sl2, C.sl3], faded: [C.pg3, C.pg2, C.pgI, C.pg0],
  }[state] || [C.sl0, C.sl1, C.sl2, C.sl3];
  const [rim, shade, fill, lip] = look;
  // sunken: shaded along the inner top/left, catching light along the inner bottom/right
  box(im, 0, 0, 22, 22, rim, (x, y) => x === 1 || y === 1 ? shade : x === 20 || y === 20 ? lip : fill);
  if (state === 'unavailable') for (let y = 2; y < 20; y++) for (let x = 2; x < 20; x++) if ((x + y) % 4 === 0) im.set(x, y, C.sl1);
  if (state === 'locked') {
    im.blit(stamp(['..###..', '.#...#.', '.#...#.', '#######', '#######', '###.###', '###.###', '#######'],
      { '#': C.sl3 }), 7, 6);
    for (const [x, y] of [[10, 12], [10, 13]]) im.set(x, y, C.sl0);
  }
  if (ghostIcon) im.blit(ghostIcon.map(c => c === C.ol ? null : C.sl1), 3, 3); // empty equip slot: the item's shape, engraved
  return im;
}

function cursor(f) {
  const im = new Img(28, 28), o = f; // brackets step 1px in on the second frame
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const X = i => fx ? 27 - o - i : o + i, Y = j => fy ? 27 - o - j : o + j;
    for (let i = 0; i < 6; i++) { im.set(X(i), Y(0), C.cu0); im.set(X(0), Y(i), C.cu0); im.set(X(i), Y(1), C.cu1); im.set(X(1), Y(i), C.cu1); }
  }
  im.outline(C.ol);
  return im;
}

function stamp(rows, keys) {
  const im = new Img(rows[0].length, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => keys[ch] && im.set(x, y, keys[ch])));
  return im;
}

// small hand-drawn icon: letters a/b/c = the ramp's light/mid/dark, other letters from `extra`; outline added around it
function glyph(rows, [a, b, c], extra = {}) {
  const im = stamp(rows, { a, b, c, w: C.pg0, ...extra });
  im.outline(C.ol);
  return im;
}

// ---- item icons 16x16 ----
function lens(im, cx, cy, len, wid, ang, ramp) { // pointed leaf from its centre, ang in degrees from straight up
  const a = ang * Math.PI / 180, dir = [Math.sin(a), -Math.cos(a)], perp = [Math.cos(a), Math.sin(a)];
  const lit = perp[0] * -0.55 + perp[1] * -0.85 > 0 ? 1 : -1; // which side of the midrib faces the light
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
    const px = x + 0.5 - cx, py = y + 0.5 - cy;
    const u = (px * dir[0] + py * dir[1]) / len, v = (px * perp[0] + py * perp[1]) / wid;
    if (Math.abs(u) > 1 || Math.abs(v) > 1 - u * u) continue;
    const side = v * lit;
    im.set(x, y, Math.abs(v) < 0.3 && u > -0.8 && u < 0.6 ? ramp[1] : side > 0.45 ? ramp[3] : side > 0 ? ramp[2] : ramp[1]);
  }
}
function herb([d, m, l, h]) {
  const im = new Img(16, 16);
  im.line(8, 14, 4, 9, d); im.line(8, 14, 12, 9, d); im.line(8, 14, 8, 8, d);
  lens(im, 4.6, 8.4, 4.4, 2.3, -40, [d, m, l, h]);
  lens(im, 11.4, 8.4, 4.4, 2.3, 40, [d, m, l, h]);
  lens(im, 8, 6.2, 5.2, 2.6, 0, [d, m, l, h]);
  im.rect(7, 12, 2, 1, C.pg2); im.set(9, 12, C.pg3); im.rect(7, 13, 2, 2, d); // twine tie
  im.outline(C.ol);
  return im;
}
function potion([d, m, l, h]) {
  const im = new Img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = x + 0.5 - 8, dy = y + 0.5 - 10.5, r = Math.hypot(dx, dy);
    if (r > 4.8) continue;
    if (y < 9 || !d) im.set(x, y, dx * 0.55 + dy * 0.85 < -1.5 ? C.pg0 : dx * 0.55 + dy * 0.85 > 2.5 ? C.m2 : C.m3);
    else im.set(x, y, y === 9 ? h : dx * 0.55 + dy * 0.85 > 2.2 ? d : dx * 0.55 + dy * 0.85 > 0.4 ? m : l);
  }
  im.rect(7, 3, 2, 3, C.m3); im.set(8, 4, C.m2); im.set(8, 5, C.m2);
  im.rect(6, 2, 4, 1, C.m2); im.rect(7, 1, 2, 1, C.w2); im.set(8, 1, C.w1); im.set(7, 0, C.w2); im.set(8, 0, C.w1);
  im.set(5, 8, C.pg0); im.set(5, 10, l); im.set(4, 11, C.pg0);
  im.outline(C.ol);
  return im;
}
function sword() {
  const im = new Img(16, 16);
  for (let i = 0; i <= 8; i++) { im.set(5 + i, 10 - i, C.m3); im.set(6 + i, 10 - i, C.m1); im.set(5 + i, 9 - i, C.m2); }
  im.set(14, 1, C.m3); im.set(13, 1, C.m2);
  im.line(2, 8, 7, 13, C.y2); im.line(3, 8, 7, 12, C.y2); im.set(7, 13, C.y1); im.set(6, 13, C.y1);
  im.set(4, 11, C.w1); im.set(3, 12, C.w2); im.set(2, 13, C.w1); im.set(1, 14, C.y2); im.set(2, 14, C.y1); im.set(1, 13, C.y2);
  im.outline(C.ol);
  return im;
}
function shield() {
  const im = new Img(16, 16);
  const half = y => y <= 9 ? 6 : 15 - y;
  const ins = (x, y) => y >= 2 && y <= 14 && Math.abs(x + 0.5 - 8) <= half(y);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (ins(x, y)) {
    const rim = !ins(x - 1, y) || !ins(x + 1, y) || !ins(x, y - 1) || !ins(x, y + 1);
    im.set(x, y, rim ? (x < 8 && y < 10 ? C.y2 : C.y1) : x < 8 ? C.b2 : C.b1);
  }
  im.vline(7, 3, 12, C.y2); im.vline(8, 3, 12, C.y1); im.hline(3, 12, 6, C.y2); im.hline(3, 12, 7, C.y1);
  im.set(4, 4, C.b3); im.set(4, 3, C.b3);
  im.outline(C.ol);
  return im;
}
function helmet() {
  const im = new Img(16, 16);
  for (let y = 2; y <= 8; y++) for (let x = 0; x < 16; x++) {
    const dx = (x + 0.5 - 8) / 6, dy = (y + 0.5 - 9) / 6.5;
    if (dx * dx + dy * dy <= 1) im.set(x, y, dx * 0.55 + dy * 0.85 < -0.55 ? C.m3 : dx > 0.35 ? C.m1 : C.m2);
  }
  im.hline(2, 13, 8, C.y2); im.set(13, 8, C.y1); im.set(12, 8, C.y1);
  for (let y = 9; y <= 13; y++) { im.hline(2, 4, y, y === 9 ? C.m2 : C.m2); im.hline(11, 13, y, C.m1); im.set(2, y, C.m3); }
  im.hline(5, 10, 9, C.m0); im.rect(7, 9, 2, 4, C.m2); im.set(8, 10, C.m1); im.set(8, 11, C.m1);
  im.vline(7, 0, 2, C.r2); im.vline(8, 0, 2, C.r1); im.set(6, 1, C.r2); im.set(9, 1, C.r1);
  im.outline(C.ol);
  return im;
}
function armor() {
  const im = new Img(16, 16);
  const rows = {
    2: [[2, 4], [11, 13]], 3: [[1, 5], [10, 14]], 4: [[1, 5], [10, 14]], 5: [[1, 6], [9, 14]],
    6: [[2, 13]], 7: [[3, 12]], 8: [[3, 12]], 9: [[3, 12]], 10: [[3, 12]], 11: [[3, 12]], 12: [[3, 12]], 13: [[3, 12]],
  };
  for (const [y, spans] of Object.entries(rows)) for (const [a, b] of spans) for (let x = a; x <= b; x++)
    im.set(x, +y, x < 6 ? C.m3 : x < 10 ? C.m2 : C.m1);
  for (const [x, y] of [[1, 3], [2, 2], [10, 3], [11, 2], [14, 4]]) im.set(x, y, C.y2);
  im.hline(1, 5, 5, C.y1); im.hline(10, 14, 5, C.y1);
  im.vline(7, 7, 10, C.m1); im.hline(3, 12, 11, C.w1); im.rect(7, 11, 2, 1, C.y2); im.hline(3, 12, 13, C.m1);
  im.outline(C.ol);
  return im;
}
function boots() {
  const im = new Img(16, 16);
  const rows = [
    '.oooooo.....', '.oCCCCo.....', '.occcco.....', '.oLMMDo.....', '.oLMMDo.....', '.oLMMDo.....', '.oLMMDo.....',
    '.oLMMMDoo...', '.oLMMMMMDo..', '.oLMMMMMMDo.', '.oLMMMMMMMDo', '.oSSSSSSSSSo', '..oooooooooo',
  ];
  im.blit(stamp(rows, { o: C.ol, C: C.pg2, c: C.pg3, L: C.w1, M: C.w1, D: C.w0, S: C.ol }), 0, 1); // the far boot, in shadow
  im.blit(stamp(rows, { o: C.ol, C: C.pg1, c: C.pg3, L: C.w2, M: C.w1, D: C.w0, S: C.w0 }), 3, 2);
  return im;
}
function ring() {
  const im = new Img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = x + 0.5 - 8, dy = y + 0.5 - 10, r = Math.hypot(dx, dy);
    if (r <= 5 && r > 2.7) im.set(x, y, dx * 0.55 + dy * 0.85 < -2.2 ? C.y3 : dx * 0.55 + dy * 0.85 > 1.8 ? C.y1 : C.y2);
  }
  im.blit(stamp(['.#.', '###', '.#.'], { '#': C.p1 }), 7, 2);
  im.set(7, 3, C.p3); im.set(8, 2, C.p2); im.set(8, 4, C.p0);
  im.outline(C.ol);
  return im;
}
function key() {
  const im = new Img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const r = Math.hypot(x + 0.5 - 4.5, y + 0.5 - 8);
    if (r <= 3.6 && r > 1.5) im.set(x, y, (x + 0.5 - 4.5) * 0.55 + (y + 0.5 - 8) * 0.85 < -1 ? C.y3 : y > 8 ? C.y1 : C.y2);
  }
  im.hline(8, 14, 7, C.y2); im.hline(8, 14, 8, C.y1);
  im.rect(11, 9, 2, 2, C.y1); im.set(14, 9, C.y1); im.set(14, 10, C.y1); im.set(14, 11, C.y1);
  im.outline(C.ol);
  return im;
}
function gem() {
  const im = new Img(16, 16);
  const rows = { 3: [5, 10], 4: [3, 12], 5: [2, 13], 6: [2, 13], 7: [3, 12], 8: [4, 11], 9: [5, 10], 10: [6, 9], 11: [7, 8], 12: [7, 8] };
  for (const [y, [a, b]] of Object.entries(rows)) for (let x = a; x <= b; x++)
    im.set(x, +y, +y <= 4 ? C.p3 : +y <= 6 ? (x < 6 ? C.p2 : x < 10 ? C.p3 : C.p1) : x < 8 ? C.p1 : C.p0);
  im.hline(2, 13, 6, null);
  for (let x = 2; x <= 13; x++) im.set(x, 6, x < 8 ? C.p1 : C.p0);
  im.set(6, 4, C.pg0); im.set(4, 5, C.pg0);
  im.outline(C.ol);
  return im;
}
function coins() {
  const im = new Img(16, 16);
  // each coin gets its own outline so the stack reads as separate discs; back to front
  const coin = draw => { const t = new Img(16, 16); draw(t); t.outline(C.ol); im.blit(t, 0, 0); };
  for (const cy of [12.5, 10, 7.5]) coin(t => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = (x + 0.5 - 6) / 4.6, top = (y + 0.5 - cy) / 2, side = (y + 0.5 - cy - 1) / 2;
      if (dx * dx + top * top <= 1) t.set(x, y, dx < -0.2 && top < 0.2 ? C.y3 : C.y2);
      else if (dx * dx + side * side <= 1) t.set(x, y, C.y1);
    }
  });
  coin(t => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 11.5, dy = y + 0.5 - 10.5, r = Math.hypot(dx, dy);
      if (r <= 3.7) t.set(x, y, r > 2.6 ? (dx * 0.55 + dy * 0.85 < 0 ? C.y3 : C.y1) : C.y2);
    }
    t.set(11, 9, C.y1); t.set(11, 10, C.y1); t.set(11, 11, C.y1);
  });
  return im;
}

function salve([band, lit] = [C.g2, C.g3]) { // clay jar of ointment (a coloured band) with a wooden lid
  const im = new Img(16, 16);
  for (let y = 7; y <= 14; y++) for (let x = 3; x <= 12; x++) {
    if (y === 14 && (x === 3 || x === 12)) continue;
    im.set(x, y, y >= 9 && y <= 10 ? (x < 6 ? lit : band) : x < 5 ? C.pg0 : x > 10 ? C.pg3 : C.pg1);
  }
  im.hline(4, 11, 6, C.pg2); im.rect(2, 3, 12, 3, C.w1); im.hline(2, 13, 3, C.w2); im.hline(2, 13, 5, C.w0); im.rect(6, 1, 4, 2, C.w2); im.set(9, 1, C.w1);
  im.outline(C.ol);
  return im;
}
function seeds() {
  const im = new Img(16, 16);
  for (const [cx, cy] of [[5, 9], [10.5, 6.5], [9.5, 12]]) { // each seed outlined on its own so they overlap cleanly
    const t = new Img(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = (x + 0.5 - cx) / 2.1, dy = (y + 0.5 - cy) / 2.8, l = dx * 0.55 + dy * 0.85;
      if (dx * dx + dy * dy <= 1) t.set(x, y, l < -0.5 ? C.y3 : l > 0.4 ? C.w1 : C.y1);
    }
    t.outline(C.ol); im.blit(t, 0, 0);
  }
  return im;
}
function sickle() {
  const im = new Img(16, 16);
  for (let a = 190; a <= 345; a += 2) {
    const t = a * Math.PI / 180;
    im.set(9 + Math.cos(t) * 5.6, 8 + Math.sin(t) * 5.6, C.m3);
    im.set(9 + Math.cos(t) * 4.6, 8 + Math.sin(t) * 4.6, a > 300 ? C.m1 : C.m2);
  }
  im.set(4, 9, C.y2); im.line(4, 10, 2, 14, C.w2); im.line(5, 10, 3, 14, C.w1);
  im.outline(C.ol);
  return im;
}
function sprout() {
  const im = new Img(16, 16);
  im.line(8, 12, 8, 6, C.g1);
  lens(im, 5.2, 6.3, 3.2, 1.7, -60, [C.g0, C.g1, C.g2, C.g3]);
  lens(im, 10.8, 5.2, 3.4, 1.8, 60, [C.g0, C.g1, C.g2, C.g3]);
  for (let y = 0; y <= 14; y++) for (let x = 0; x < 16; x++) {
    const dx = (x + 0.5 - 8) / 6.5, dy = (y + 0.5 - 14) / 3;
    if (dx * dx + dy * dy <= 1) im.set(x, y, dy < -0.55 ? C.w2 : dx > 0.4 ? C.w0 : C.w1);
  }
  im.outline(C.ol);
  return im;
}
function sack() {
  const im = new Img(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = (x + 0.5 - 8) / 5.6, dy = (y + 0.5 - 10.2) / 4.6, l = dx * 0.55 + dy * 0.85;
    if (dx * dx + dy * dy <= 1) im.set(x, y, l < -0.45 ? C.pg2 : l > 0.5 ? C.w1 : C.w2);
  }
  im.rect(6, 4, 4, 2, C.w2); im.hline(5, 10, 3, C.w2); im.set(5, 2, C.w2); im.set(10, 2, C.w1); im.set(8, 3, C.w1);
  im.hline(5, 10, 6, C.y1); im.set(6, 6, C.y2);
  im.rect(7, 9, 3, 3, C.y2); im.set(7, 9, C.y3); im.set(9, 11, C.y1);
  im.outline(C.ol);
  return im;
}
function cauldron() {
  const im = new Img(16, 16);
  for (let y = 7; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = (x + 0.5 - 8) / 6.3, dy = (y + 0.5 - 9.5) / 4.6;
    if (dx * dx + dy * dy <= 1) im.set(x, y, dx * 0.55 + dy * 0.85 < -0.35 ? C.m1 : C.m0);
  }
  im.hline(1, 14, 6, C.m1); im.hline(2, 13, 6, C.m2); im.hline(3, 12, 7, C.g2); im.hline(4, 7, 7, C.g3);
  im.set(6, 4, C.g3); im.set(9, 3, C.g2); im.set(10, 4, C.g2); im.set(11, 2, C.g3);
  im.set(4, 14, C.m0); im.set(11, 14, C.m0); im.set(4, 15, C.m0); im.set(11, 15, C.m0);
  im.outline(C.ol);
  return im;
}
function furnace() {
  const im = new Img(16, 16);
  for (let y = 4; y <= 14; y++) for (let x = 2; x <= 13; x++) { // stone courses with staggered joints
    const row = Math.floor((y - 4) / 3), j = (x + (row % 2) * 3) % 6;
    im.set(x, y, (y - 4) % 3 === 2 || j === 0 ? C.k1 : x < 5 || (y - 4) % 3 === 0 ? C.k3 : C.k2);
  }
  im.rect(10, 1, 3, 3, C.k1); im.hline(10, 12, 1, C.k2);
  for (let y = 8; y <= 14; y++) for (let x = 5; x <= 10; x++) {
    if (y === 8 && (x === 5 || x === 10)) continue;
    im.set(x, y, y <= 9 ? C.r0 : y <= 11 ? C.o1 : (x === 7 || x === 8) ? C.y3 : C.o2);
  }
  im.set(6, 11, C.y2); im.set(9, 10, C.o2);
  im.outline(C.ol);
  return im;
}
function workbench() {
  const im = new Img(16, 16);
  im.rect(1, 7, 14, 2, C.w2); im.hline(1, 14, 7, C.pg3); im.hline(1, 14, 9, C.w0);
  im.rect(2, 10, 2, 5, C.w1); im.rect(12, 10, 2, 5, C.w1); im.vline(3, 10, 14, C.w0); im.vline(13, 10, 14, C.w0); im.hline(4, 11, 12, C.w0);
  im.rect(3, 2, 3, 4, C.m2); im.vline(3, 2, 5, C.m3); im.hline(6, 12, 4, C.w2); im.hline(6, 12, 5, C.w1);
  im.outline(C.ol);
  return im;
}

// engraved two-tone version of an icon for the category buttons
const engrave = icon => icon.map(c => c === C.ol ? C.sl0 : lum(c) > 0.55 ? C.pg0 : C.pg2);
const lum = hex => { const n = parseInt(hex, 16); return (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255; };
function catAll() {
  const im = new Img(16, 16);
  for (const [x, y] of [[2, 2], [9, 2], [2, 9], [9, 9]]) { im.rect(x, y, 5, 5, C.pg1); im.hline(x, x + 4, y, C.pg0); im.vline(x, y, y + 4, C.pg0); }
  im.outline(C.ol);
  return im;
}

const R = {
  green: [C.g0, C.g1, C.g2, C.g3], red: [C.r0, C.r1, C.r2, C.r3], yellow: [C.y0, C.y1, C.y2, C.y3], blue: [C.b0, C.b1, C.b2, C.b3],
};
const ICONS = {
  herb_green: herb(R.green), herb_red: herb(R.red), herb_yellow: herb(R.yellow), herb_blue: herb(R.blue),
  potion_red: potion(R.red), potion_blue: potion(R.blue),
  sword: sword(), shield: shield(), helmet: helmet(), armor: armor(), boots: boots(), ring: ring(),
  key: key(), gem: gem(), coins: coins(),
  flask: potion([]), herb_dried: herb([C.w0, C.w1, C.w2, C.y1]), salve: salve(), salve_blue: salve([C.b2, C.b3]), seeds: seeds(),
  station_sickle: sickle(), station_garden: sprout(), station_merchant: sack(),
  station_cauldron: cauldron(), station_furnace: furnace(), station_workbench: workbench(),
};
Object.assign(ICONS, {
  cat_all: engrave(catAll()), cat_consumable: engrave(ICONS.potion_red), cat_equipment: engrave(ICONS.sword),
  cat_material: engrave(ICONS.herb_green), cat_key: engrave(ICONS.key),
});

// ---- 9x9 stat icons ----
const STATS = {
  hp: glyph(['.........', '.aab.bbb.', '.awbbbbc.', '.abbbbbc.', '..bbbbc..', '...bbc...', '....c....', '.........', '.........'], [C.r3, C.r2, C.r1]),
  mp: glyph(['.........', '....a....', '...aab...', '...abb...', '..awbbb..', '..abbbc..', '..bbbcc..', '...ccc...', '.........'], [C.b3, C.b2, C.b1]),
  xp: glyph(['.........', '....a....', '...aab...', '..aabbb..', '.aaabbbc.', '...abc...', '...abc...', '...bcc...', '.........'], [C.g3, C.g2, C.g1]),
  atk: glyph(['.........', '.......a.', '......ab.', '.....ab..', '..y.ab...', '...yb....', '..h.y....', '.y.......', '.........'], [C.m3, C.m2, C.m1], { y: C.y2, h: C.w1 }),
  def: glyph(['.........', '.aaaybbb.', '.awaybbc.', '.yyyyyyy.', '.aaaybbc.', '..aaybc..', '...ayc...', '....y....', '.........'], [C.b2, C.b1, C.b0], { y: C.y2 }),
  mag: glyph(['.........', '....a....', '....a....', '.aaaabbb.', '..awbbc..', '...abc...', '..ab.bc..', '..a...c..', '.........'], [C.p3, C.p2, C.p1]),
  spd: glyph(['.........', '....aab..', '...aab...', '..aab....', '.aawbbbc.', '....bbc..', '...bbc...', '..bc.....', '.........'], [C.y3, C.y2, C.y1]),
  luk: glyph(['.........', '..ab.ab..', '.awb.wbc.', '..bbabc..', '.abb.bbc.', '..bc.bc..', '....c....', '.....c...', '.........'], [C.g3, C.g2, C.g1]),
  crt: glyph(['.........', '....a....', '.a..a..b.', '..aaabb..', '.aaawbbb.', '..abbbc..', '.b..b..c.', '....c....', '.........'], [C.o3, C.o2, C.o1]),
};
const STAT_FILL = { atk: [C.r2, C.r1], def: [C.b2, C.b1], mag: [C.p2, C.p1], spd: [C.y2, C.y1], luk: [C.g2, C.g1], crt: [C.o2, C.o1] };

// sunken round socket a stat icon sits in
function socket() {
  const im = new Img(11, 11);
  for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) {
    const dx = x + 0.5 - 5.5, dy = y + 0.5 - 5.5, r = Math.hypot(dx, dy), s = dx * 0.55 + dy * 0.85;
    if (r <= 5.6) im.set(x, y, r > 4.6 ? C.pg3 : s < -1.6 ? C.pg3 : s > 2.2 ? C.pg0 : C.pg2);
  }
  return im;
}
// thin gauge under each stat: sunken track, 2px fill
function statbar(kind, w, fill = 1) {
  const im = new Img(w, 3);
  if (kind === 'track') { im.hline(0, w - 1, 0, C.pg4); im.rect(0, 1, w, 2, C.pg3); }
  else { const n = Math.round(w * fill); im.hline(0, n - 1, 1, STAT_FILL[kind][0]); im.hline(0, n - 1, 2, STAT_FILL[kind][1]); }
  return im;
}

// bigger sunken seal that holds a station icon in a recipe row
function seal() {
  const im = new Img(20, 20);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
    const dx = x + 0.5 - 10, dy = y + 0.5 - 10, r = Math.hypot(dx, dy), l = dx * 0.55 + dy * 0.85;
    if (r <= 10) im.set(x, y, r > 9 ? C.pg4 : l < -6.5 ? C.pg3 : l > 7 ? C.pg0 : C.pg2);
  }
  return im;
}
function smallSlot(result) { // the result slot gets a brass rim; 'missing' = an ingredient you don't have enough of
  const im = new Img(18, 18), miss = result === 'missing';
  if (miss) result = false;
  box(im, 0, 0, 18, 18, result ? C.br1 : miss ? C.r1 : C.sl0, (x, y) => x === 1 || y === 1 ? (result ? C.br2 : miss ? C.r0 : C.sl1) : x === 16 || y === 16 ? C.sl3 : C.sl2);
  return im;
}
const arrow = () => stamp(['...#...', '....#..', '######.', '....#..', '...#...'], { '#': C.ink });
function subtab(selected, w = 24) {
  const im = new Img(w, 12);
  box(im, 0, 0, w, selected ? 13 : 12, C.pg4, (x, y) => selected ? (y === 1 ? C.pg0 : C.pgI) : y === 1 ? C.pgI : C.pg2, 2);
  return im;
}
function search(w = 24) { // sunken light field with a magnifier in the left cap
  const im = new Img(w, 13);
  box(im, 0, 0, w, 13, C.pg4, (x, y) => x === 1 || y === 1 ? C.pg3 : y === 11 ? C.pgI : C.pg0, 2);
  im.blit(stamp(['.###.', '#...#', '#...#', '#...#', '.###.'], { '#': C.ink2 }), 4, 3);
  im.set(9, 8, C.ink2); im.set(10, 9, C.ink2);
  return im;
}

// ---- mouse buttons ----
function button(pressed, w = 24, h = 13) {
  const im = new Img(w, h);
  // raised wood like the category buttons; pressed drops 1px and loses its lit edge
  box(im, 0, pressed ? 1 : 0, w, pressed ? h - 1 : h, C.ol, (x, y, inn) => {
    if (!pressed && y === h - 2) return C.sl0;
    const ramp = pressed ? [C.sl1, C.sl1, C.sl1] : [C.sl3, C.sl2, C.sl1];
    return !inn(x, y - 1) || !inn(x - 1, y) ? ramp[0] : !inn(x, y + 1) || !inn(x + 1, y) ? ramp[2] : ramp[1];
  }, 2);
  return im;
}
function closeButton(pressed) {
  const im = new Img(13, 13), oy = pressed ? 1 : 0;
  box(im, 0, oy, 13, 13 - oy, C.ol, (x, y, inn) => {
    if (!pressed && y === 11) return C.r0;
    return pressed ? C.r1 : !inn(x, y - 1) || !inn(x - 1, y) ? C.r3 : !inn(x + 1, y) || y === 10 ? C.r1 : C.r2;
  }, 3);
  for (let i = 0; i < 5; i++) { im.set(4 + i, 3 + oy + i, C.pg0); im.set(8 - i, 3 + oy + i, C.pg0); }
  return im;
}

// ---- crafting ----
// disabled buttons go flat and pale, like the faded slots: they read as printed on the page
function flatButton(w, h) {
  const im = new Img(w, h);
  box(im, 0, 1, w, h - 1, C.pg4, (x, y) => y === 2 || x === 1 ? C.pg1 : C.pg2, 2);
  return im;
}
// a wooden button (raised, pressed or disabled) with a glyph centred on its face; the glyph is drawn in `face`
// with a dark drop shadow when raised, and engraved when disabled
function iconButton(state, w, h, glyphRows) {
  const im = state === 'disabled' ? flatButton(w, h) : button(state === 'pressed', w, h);
  const g = stamp(glyphRows, { '#': C.pg0 }), gx = Math.floor((w - g.w) / 2), gy = Math.floor((h - 2 - g.h) / 2) + (state === 'normal' ? 0 : 1);
  if (state === 'normal') im.blit(g.map(() => C.sl0), gx, gy + 1);
  im.blit(state === 'disabled' ? g.map(() => C.pg3) : g, gx, gy);
  return im;
}
const PLUS = ['..#..', '..#..', '#####', '..#..', '..#..'], MINUS = ['#####'], CHECK = ['....#', '...##', '#.##.', '###..', '.#...'];
// 18x18 craft button: a hammer, the same height as the recipe slots it sits next to
function craftButton(state) {
  const im = state === 'disabled' ? flatButton(18, 18) : button(state === 'pressed', 18, 18);
  const ham = glyph([ // upright hammer: steel head with a striking face on the left, wooden handle
    'aaaabbbb.', 'abbbbbbcc', 'aabbbbcc.', '...wd....', '...wd....', '...wd....', '...wd....', '...wd....',
  ], [C.m3, C.m2, C.m1], { w: C.w2, d: C.w0 });
  const oy = state === 'normal' ? 0 : 1;
  im.blit(state === 'disabled' ? ham.map(c => c === C.ol ? C.pg3 : C.pg2) : ham, 4, 2 + oy);
  return im;
}
// 10x18 "more" button beside it: opens the amount popover
const moreButton = state => iconButton(state, 10, 18, ['.#.', '###', '.#.']);
// 13x13 stepper buttons in the amount popover
const stepper = (kind, state) => iconButton(state, 13, 13, { minus: MINUS, plus: PLUS, ok: CHECK }[kind]);
// sunken light text field (nine-slice, 4px caps): the search box without its magnifier, used for the amount
function field(w = 24) {
  const im = new Img(w, 13);
  box(im, 0, 0, w, 13, C.pg4, (x, y) => x === 1 || y === 1 ? C.pg3 : y === 11 ? C.pgI : C.pg0, 2);
  return im;
}
// floating parchment card (nine-slice, 5px caps) with a 1px drop shadow to the bottom-right, and its pointer
function popover(w = 24, h = 24) {
  const im = new Img(w, h);
  box(im, 1, 1, w - 1, h - 1, C.pg4, () => C.pg4, 2); // shadow
  box(im, 0, 0, w - 1, h - 1, C.ol, (x, y) => y === 1 || x === 1 ? C.pg0 : y === h - 3 || x === w - 3 ? C.pg2 : C.pg1, 2);
  return im;
}
function popoverTail(up) { // 9x5, overlaps the popover's edge by 1 row so the outline opens into it
  const rows = ['....#....', '...#a#...', '..#aaa#..', '.#aaaaa#.', '#aaaaaaa#'];
  const im = stamp(up ? rows : rows.slice().reverse(), { '#': C.ol, a: C.pg1 });
  if (up) im.set(4, 1, C.pg0);
  return im;
}
// list row highlight behind a search result (nine-slice, 3px caps): hover and selected
function listRow(selected, w = 24, h = 18) {
  const im = new Img(w, h);
  box(im, 0, 0, w, h, selected ? C.br1 : C.pg3, (x, y) => selected && x === 1 ? C.br2 : y === h - 2 ? C.pg1 : C.pg0, 2);
  return im;
}
// 7x7 ink glyphs: recent-crafts clock, clear-search cross
const GLYPHS7 = {
  clock: stamp(['.#####.', '#..a..#', '#..a..#', '#..aa.#', '#.....#', '#.....#', '.#####.'], { '#': C.ink2, a: C.ink }),
  clear: stamp(['#.....#', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#.....#'], { '#': C.ink2 }),
};

// ---- nine-slice panels, bars, scrollbar ----
function panel(kind, w, h) {
  const im = new Img(w, h);
  if (kind === 'info') box(im, 0, 0, w, h, C.so, (x, y) => y === 1 || x === 1 ? C.st2 : y === h - 2 || x === w - 2 ? C.st0 : C.st1, 2);
  if (kind === 'stats') { // ledger card: leather band around parchment, a brass stud in each corner
    box(im, 0, 0, w, h, C.ol, (x, y) => {
      if (x === 1 || y === 1) return C.lea3;
      if (x === w - 2 || y === h - 2) return C.lea1;
      if (x === 2 || y === 2) return C.pg2;
      return C.pg1;
    }, 2);
    for (const [x, y] of [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]]) im.set(x, y, C.br2);
  }
  if (kind === 'card') box(im, 0, 0, w, h, C.pg4, (x, y) => y === h - 2 || x === w - 2 ? C.pg2 : C.pgI, 2);
  if (kind === 'inset') box(im, 0, 0, w, h, C.pg3, (x, y) => y === 1 || x === 1 ? C.pg2 : y === h - 2 || x === w - 2 ? C.pg0 : C.pgI, 2);
  if (kind === 'window') box(im, 0, 0, w, h, C.ol, (x, y) => {
    if (y === 1 || x === 1) return C.win0;
    const t = (y - 2) / (h - 4); // night-blue backdrop, lighter towards the floor, dithered between bands
    const band = t < 0.45 ? 0 : t < 0.5 ? ((x + y) % 2 ? 0 : 1) : t < 0.75 ? 1 : t < 0.8 ? ((x + y) % 2 ? 1 : 2) : 2;
    return [C.win1, C.win2, C.win3][band];
  }, 2);
  return im;
}
function bar(kind, w, fill = 1) {
  const im = new Img(w, 7);
  if (kind === 'frame') box(im, 0, 0, w, 7, C.ol, (x, y) => y === 1 ? C.sl0 : C.sl1, 2);
  else {
    const ramp = { hp: [C.r3, C.r2, C.r2, C.r1, C.r1], mp: [C.b3, C.b2, C.b2, C.b1, C.b1], xp: [C.g3, C.g2, C.g2, C.g1, C.g1] }[kind];
    const n = Math.round((w - 2) * fill);
    for (let y = 1; y <= 5; y++) for (let x = 1; x <= n; x++) if (!((x === 1 || x === w - 2) && (y === 1 || y === 5))) im.set(x, y, ramp[y - 1]);
  }
  return im;
}
function scroll(kind, h) {
  const im = new Img(7, h);
  if (kind === 'track') box(im, 0, 0, 7, h, C.pg4, (x, y) => x === 1 || y === 1 ? C.pg3 : C.pg2, 2);
  else {
    box(im, 0, 0, 7, h, C.ol, (x, y) => x === 1 || y === 1 ? C.lea3 : x === 5 || y === h - 2 ? C.lea1 : C.lea2, 2);
    const m = Math.floor(h / 2);
    for (const y of [m - 2, m, m + 2]) im.hline(2, 4, y, C.lea1);
  }
  return im;
}

// ---- the composed screen; view = which tab of the item card is open ----
// recipe rows: [station icon, process, where, ingredients [[item, n]], [result, n]]
const RECIPES = {
  obtain: [
    ['station_sickle', 'GATHER', 'MEADOWS', [], ['herb_green', '1-3']],
    ['station_garden', 'GROW', 'GARDEN PLOT', [['seeds', 1]], ['herb_green', 3]],
    ['station_merchant', 'BUY', 'MERCHANT', [['coins', 5]], ['herb_green', 1]],
  ],
  uses: [
    ['station_cauldron', 'BREW', 'CAULDRON', [['herb_green', 2], ['flask', 1]], ['potion_red', 1]],
    ['station_furnace', 'DRY', 'FURNACE', [['herb_green', 1]], ['herb_dried', 1]],
    ['station_workbench', 'CRAFT', 'WORKBENCH', [['herb_green', 2], ['herb_red', 1]], ['salve', 1]],
  ],
};
const count = (S, xr, y, n) => { if (n !== 1) textR(S, xr, y, String(n), C.pg0, C.ol); };
// "main" is the bottom layer the build always creates; here it holds the bookmarks, which sit under the book.
// All baked text is on "text" (the engine draws its own), example item icons in the item card on "item_icons".
const LAYERS = ['main', 'book', 'categories', 'search', 'grid', 'scrollbar', 'actions', 'equipment', 'hero', 'stats', 'bars',
  'item_header', 'item_card', 'crafting', 'item_icons', 'cursor', 'text', 'popover'];

// crafting tab: only recipes made by hand in the bag; anything that needs a station (furnace, cauldron, workbench)
// is crafted at that block and only shows up under USES. Recipes as [name, category, [[item, n]], [result, n]]
const HAVE = { herb_green: 6, herb_red: 3, herb_blue: 2, gem: 0 };
const CRAFTS = {
  salve: ['UNGUENTO', 'CONSUMIBLE', [['herb_green', 2], ['herb_red', 1]], ['salve', 1]],
  seeds: ['SEMILLAS', 'MATERIAL', [['herb_green', 1]], ['seeds', 3]],
  salve_blue: ['UNGUENTO AZUL', 'CONSUMIBLE', [['herb_blue', 2], ['herb_green', 1], ['gem', 1]], ['salve_blue', 1]],
};
const canMake = ([, , ins]) => Math.min(...ins.map(([it, n]) => Math.floor((HAVE[it] || 0) / n)));
// recipe row, slots at y: ingredients right-aligned up to the arrow (room for 4), result, craft and "more" buttons;
// an ingredient you are short of gets a red slot and a red count
function craftRow(L, y, recipe, more = 'normal') {
  const [, , ins, [out, n]] = recipe, K = L.crafting, I = L.item_icons, ok = canMake(recipe) > 0;
  ins.forEach(([item, k], j) => {
    const x = 359 - 22 * (ins.length - 1 - j), miss = (HAVE[item] || 0) < k;
    K.blit(smallSlot(miss ? 'missing' : false), x, y); I.blit(ICONS[item], x + 1, y + 1);
    if (k !== 1 || miss) textR(I, x + 16, y + 11, String(k), miss ? C.r3 : C.pg0, C.ol);
    if (j < ins.length - 1) text(L.text, x + 19, y + 6, '+', C.ink);
  });
  K.blit(arrow(), 380, y + 6);
  K.blit(smallSlot(true), 389, y); I.blit(ICONS[out], 390, y + 1); count(I, 405, y + 11, n);
  K.blit(craftButton(ok ? 'normal' : 'disabled'), 411, y);
  K.blit(moreButton(ok ? more : 'disabled'), 431, y);
}
function screen(f, view) {
  const L = Object.fromEntries(LAYERS.map(n => [n, new Img(480, 270)]));
  const T = L.text;

  // ribbon bookmarks slide out from under the book's left edge; the open one sticks out further
  const tabs = [['INVENTORY', 'red'], ['EQUIPMENT', 'blue'], ['QUESTS', 'green'], ['SKILLS', 'gold'], ['MAP', 'purple'], ['OPTIONS', 'teal']];
  tabs.forEach(([label, colour], i) => {
    const sel = i === 0, x = sel ? 4 : 12, y = 30 + i * 18;
    L.main.blit(tab(RIBBONS[colour], sel), x, y);
    text(T, x + 7, y + 6, label, RIBBONS[colour][3]); text(T, x + 7, y + 5, label, C.pg0);
  });
  L.book.blit(book(), 60, 14);

  // ---- left page: categories, search, grid, actions ----
  const cats = ['all', 'consumable', 'equipment', 'material', 'key'];
  const catColor = { all: catAll(), consumable: ICONS.potion_red, equipment: ICONS.sword, material: ICONS.herb_green, key: ICONS.key };
  cats.forEach((c, i) => {
    const x = 75 + i * 34, sel = i === 0;
    L.categories.blit(category(sel), x, 28);
    L.categories.blit(sel ? catColor[c] : ICONS['cat_' + c], x + 7, 32);
  });
  L.search.blit(search(134), 75, 56); text(T, 90, 60, 'SEARCH...', C.pg3);
  textR(T, 240, 60, '0/40', C.ink2);

  const gy = 74;
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
    const i = r * 7 + c, x = 75 + c * 24, y = gy + r * 24;
    L.grid.blit(slot(i === 0 ? 'selected' : r === 5 ? 'faded' : r === 4 && c >= 4 ? (c === 4 ? 'unavailable' : 'locked') : 'normal'), x, y);
  }
  L.scrollbar.blit(scroll('track', 142), 244, gy); L.scrollbar.blit(scroll('thumb', 36), 244, gy + 2);
  L.cursor.blit(cursor(f), 72, gy - 3);
  let fx = 75;
  for (const label of ['USE', 'DROP', 'DISCARD']) {
    const w = textW(label) + 12;
    L.actions.blit(button(false, w), fx, 224); text(T, fx + 6, 228, label, C.sl0); text(T, fx + 6, 227, label, C.pg0);
    fx += w + 4;
  }

  // ---- right page: equipment (all empty: the item's shape engraved), hero window, stats ----
  ['helmet', 'armor', 'boots', 'sword', 'shield', 'ring'].forEach((ghost, i) =>
    L.equipment.blit(slot('normal', ICONS[ghost]), i < 3 ? 271 : 345, 28 + (i % 3) * 24));
  L.hero.blit(panel('window', 46, 70), 296, 28);
  const floorY = 28 + 70 - 10, cx = 319; // the engine draws the character standing on this shadow
  for (let y = -2; y <= 2; y++) for (let x = -12; x <= 12; x++) if ((x / 12.5) ** 2 + (y / 2.6) ** 2 <= 1) L.hero.set(cx + x, floorY + y, C.win1);
  text(T, 300, 32, 'LV 12', C.tx);

  // stats card: icon in a socket, name, value and a gauge out of 20
  L.stats.blit(panel('stats', 73, 72), 371, 28);
  [['ATK', 18, 'atk'], ['DEF', 12, 'def'], ['MAG', 7, 'mag'], ['SPD', 9, 'spd'], ['LUK', 5, 'luk'], ['CRT', 4, 'crt']]
    .forEach(([label, val, k], i) => {
      const y = 31 + i * 11;
      L.stats.blit(socket(), 374, y); L.stats.blit(STATS[k], 375, y + 1);
      text(T, 388, y + 1, label, C.ink); textR(T, 439, y + 1, k === 'crt' ? val + '%' : String(val), C.ink);
      L.stats.blit(statbar('track', 52), 388, y + 7); L.stats.blit(statbar(k, 52, val / 20), 388, y + 7);
    });
  // health, and experience towards the next level
  for (const [i, [k, now, max]] of [['hp', 96, 120], ['xp', 340, 500]].entries()) {
    const y = 104 + i * 10;
    L.bars.blit(STATS[k], 271, y - 1); L.bars.blit(bar('frame', 110), 283, y); L.bars.blit(bar(k, 110, now / max), 283, y);
    textR(T, 443, y + 1, k === 'xp' ? `${now}/${max} XP` : `${now}/${max}`, C.ink);
  }
  L.bars.hline(271, 443, 125, C.pg3); L.bars.hline(272, 444, 126, C.pg0);

  // ---- right page: selected item header; on the crafting tab it holds the recipe search instead ----
  const crafting = view.startsWith('craft');
  if (crafting) {
    const query = { craft: '', craft_search: 'UNGUENTO', craft_recipe: 'UNGUENTO', craft_amount: 'UNGUENTO' }[view];
    L.crafting.blit(search(173), 271, 135);
    if (query) { text(T, 286, 139, query, C.ink); L.crafting.blit(GLYPHS7.clear, 433, 138); }
    else text(T, 286, 139, 'BUSCAR RECETA...', C.pg3);
  } else {
    L.item_header.blit(slot('normal'), 271, 131); L.item_icons.blit(ICONS.herb_green, 274, 134);
    text(T, 298, 134, 'GREEN HERB', C.ink); text(T, 298, 143, 'CONSUMABLE, MATERIAL', C.ink2);
    textR(T, 443, 134, 'x6', C.ink);
    L.item_header.blit(STATS.hp, 416, 141); textR(T, 443, 143, '+120', C.r1);
  }

  // ---- right page: item card with tabs; crafting is the first one and opens by default ----
  const K = L.item_card;
  K.blit(panel('card', 173, 78), 271, 167);
  let tx = 274;
  for (const [id, label] of [['craft', 'CRAFTEO'], ['info', 'INFO'], ['obtain', 'COMO CONSEGUIR'], ['uses', 'USOS']]) {
    const w = textW(label) + 12, sel = id === view.split('_')[0];
    K.blit(subtab(sel, w), tx, 156);
    text(T, tx + 6, 160, label, sel ? C.ink : C.ink2);
    tx += w + 2;
  }
  const dots = (x0, x1, y) => { for (let x = x0; x <= x1; x += 2) K.set(x, y, C.pg3); };
  if (view === 'craft') { // empty search: the last recipes crafted, as many as fit, no scrolling
    L.crafting.blit(GLYPHS7.clock, 277, 170); text(T, 287, 171, 'RECIENTES', C.ink2);
    [CRAFTS.salve, CRAFTS.seeds, CRAFTS.salve_blue].forEach((r, i) => {
      craftRow(L, 180 + i * 22, r);
      if (i < 2) dots(277, 437, 199 + i * 22);
    });
  } else if (view === 'craft_search') { // matching recipes; hover highlights a row, a click opens it
    [CRAFTS.salve, CRAFTS.salve_blue].forEach((r, i) => {
      const y = 170 + i * 20, n = canMake(r);
      if (i === 0) L.crafting.blit(listRow(false, 167), 274, y);
      L.item_icons.blit(ICONS[r[3][0]], 277, y + 1);
      text(T, 297, y + 7, r[0], C.ink); textR(T, 436, y + 7, 'x' + n, n ? C.ink : C.r1);
    });
  } else if (view === 'craft_recipe' || view === 'craft_amount') { // one recipe: its category and what you have of each ingredient
    const r = CRAFTS.salve;
    text(T, 278, 171, r[0], C.ink); textR(T, 436, 171, r[1], C.ink2);
    craftRow(L, 180, r, view === 'craft_amount' ? 'pressed' : 'normal');
    dots(278, 436, 201);
    r[2].forEach(([item, k], i) => {
      const y = 205 + i * 9, have = HAVE[item] || 0, v = `${have}/${k}`, name = { herb_green: 'HIERBA VERDE', herb_red: 'HIERBA ROJA' }[item];
      text(T, 278, y, name, C.ink2); textR(T, 436, y, v, have >= k ? C.g1 : C.r1);
      dots(278 + textW(name) + 3, 436 - textW(v) - 3, y + 4);
    });
    text(T, 278, 234, 'PUEDES CREAR', C.ink2); textR(T, 436, 234, String(canMake(r)), C.ink);
    dots(278 + textW('PUEDES CREAR') + 3, 436 - 3 - 3, 238);
    if (view === 'craft_amount') { // amount popover under the "more" button: - [n] + MAX ok
      const P = L.popover, px = 333, py = 203;
      P.blit(popover(109, 22), px, py); P.blit(popoverTail(true), 431, py - 4);
      P.blit(stepper('minus', 'normal'), px + 4, py + 4);
      P.blit(field(26), px + 19, py + 4); textR(P, px + 35, py + 8, '3', C.ink);
      P.blit(stepper('plus', 'disabled'), px + 47, py + 4);
      P.blit(button(false, 25), px + 63, py + 4); text(P, px + 69, py + 8, 'MAX', C.sl0); text(P, px + 69, py + 7, 'MAX', C.pg0);
      P.blit(stepper('ok', 'normal'), px + 91, py + 4);
    }
  } else if (view === 'info') {
    text(T, 278, 173, 'RESTORES A SMALL AMOUNT OF HEALTH.', C.ink);
    text(T, 278, 181, 'COMMON IN SUNNY MEADOWS.', C.ink2);
    for (let x = 278; x <= 436; x += 2) K.set(x, 191, C.pg3);
    [['EFFECT', '+120 HP'], ['STACK', '99'], ['SELL', '8 G'], ['RARITY', 'COMMON'], ['WEIGHT', '0.1']].forEach(([k, v], i) => {
      const y = 196 + i * 9, a = 278 + textW(k) + 3, b = 436 - textW(v) - 3;
      text(T, 278, y, k, C.ink2); textR(T, 436, y, v, C.ink);
      for (let x = a; x <= b; x += 2) K.set(x, y + 4, C.pg3); // dotted leader
    });
  } else RECIPES[view].forEach(([station, verb, where, ins, [out, n]], i) => {
    const y = 170 + i * 24, I = L.item_icons;
    K.blit(seal(), 275, y + 2); K.blit(ICONS[station], 277, y + 4);
    text(T, 299, y + 6, verb, C.ink); text(T, 299, y + 14, where, C.ink2);
    ins.forEach(([item, k], j) => {
      const x = 391 - 22 * (ins.length - 1 - j);
      K.blit(smallSlot(false), x, y + 3); I.blit(ICONS[item], x + 1, y + 4); count(I, x + 16, y + 14, k);
      if (j < ins.length - 1) text(T, x + 19, y + 9, '+', C.ink2);
    });
    K.blit(arrow(), 412, y + 9);
    K.blit(smallSlot(true), 421, y + 3); I.blit(ICONS[out], 422, y + 4); count(I, 437, y + 14, n);
    if (i < 2) for (let x = 277; x <= 437; x += 2) K.set(x, y + 23, C.pg3);
  });
  return L;
}

// ---- write every sprite: one tag per entry, keys assigned from the colours each sprite uses ----
const KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#$%&*+?@!^~<>[]{}()|;:,_/\'"`';
function writeSprite(name, tags) {
  const dir = path.join(SPRITES, name);
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  for (const f of fs.readdirSync(path.join(dir, 'src'))) if (f.endsWith('.txt')) fs.rmSync(path.join(dir, 'src', f));
  const imgs = Object.values(tags).flat().flatMap(fr => [fr.img, ...Object.values(fr.layers || {})]);
  const used = [...new Set(imgs.flatMap(im => im.px.flat().filter(Boolean)))];
  if (used.length > KEYS.length) throw new Error(`${name}: ${used.length} colours, only ${KEYS.length} keys`);
  const key = Object.fromEntries(used.map((hex, i) => [hex, KEYS[i]]));
  writePalette(dir, Object.fromEntries(used.map(hex => [key[hex], hex])));
  for (const [tag, frames] of Object.entries(tags))
    writeAnim(dir, tag, frames.map(({ img, ms, layers = {} }) => {
      const grid = im => ({ rows: () => im.px.map(r => r.map(c => c ? key[c] : '.').join('')) });
      return { ms, canvas: grid(img), layers: Object.fromEntries(Object.entries(layers).map(([n, im]) => [n, grid(im)])) };
    }));
}
const one = img => [{ img, ms: 100 }];
const each = (names, fn) => Object.fromEntries(names.map(n => [n, one(fn(n))]));

// the HUD generator (sprites/ui_hud) requires this file for its parts, so only write when run directly
module.exports = { C, Img, box, rounded, bevel, stamp, text, textR, textW, slot, smallSlot, cursor, socket, bar, panel, button, closeButton, scroll, ICONS, writeSprite, one };
if (require.main === module) {
  writeSprite('ui_inventory', Object.fromEntries(['craft', 'craft_search', 'craft_recipe', 'craft_amount', 'info', 'obtain', 'uses'].map(v => [v, [0, 1].map(f => {
    const { main, ...layers } = screen(f, v);
    return { img: main, layers, ms: 300 };
  })])));
  writeSprite('ui_book', { book: one(book()) });
  writeSprite('ui_tab', Object.fromEntries(Object.keys(RIBBONS).flatMap(c => [[c, one(tab(RIBBONS[c], false))], [c + '_selected', one(tab(RIBBONS[c], true))]])));
  writeSprite('ui_category', each(['normal', 'selected'], n => category(n === 'selected')));
  writeSprite('ui_slot', {
    ...each(['normal', 'selected', 'locked', 'unavailable', 'faded'], n => slot(n)),
    ...each(['head', 'body', 'feet', 'weapon', 'offhand', 'accessory'].map(n => 'equip_' + n),
      n => slot('normal', ICONS[{ equip_head: 'helmet', equip_body: 'armor', equip_feet: 'boots', equip_weapon: 'sword', equip_offhand: 'shield', equip_accessory: 'ring' }[n]])),
  });
  writeSprite('ui_cursor', { pulse: [{ img: cursor(0), ms: 300 }, { img: cursor(1), ms: 300 }] });
  writeSprite('ui_icon', each(Object.keys(ICONS), n => ICONS[n]));
  writeSprite('ui_stat', each(Object.keys(STATS), n => STATS[n]));
  writeSprite('ui_socket', { socket: one(socket()) });
  writeSprite('ui_seal', { seal: one(seal()) });
  writeSprite('ui_slot_small', { normal: one(smallSlot(false)), result: one(smallSlot(true)), missing: one(smallSlot('missing')) });
  const STATES = ['normal', 'pressed', 'disabled'];
  writeSprite('ui_craft', each(STATES, craftButton));
  writeSprite('ui_more', each(STATES, moreButton));
  writeSprite('ui_stepper', Object.fromEntries(['minus', 'plus', 'ok'].flatMap(k => STATES.map(s => [s === 'normal' ? k : `${k}_${s}`, one(stepper(k, s))]))));
  writeSprite('ui_field', { field: one(field()) });
  writeSprite('ui_popover', { panel: one(popover()) });
  writeSprite('ui_popover_tail', { up: one(popoverTail(true)), down: one(popoverTail(false)) });
  writeSprite('ui_list_row', each(['hover', 'selected'], n => listRow(n === 'selected')));
  writeSprite('ui_glyph', each(Object.keys(GLYPHS7), n => GLYPHS7[n]));
  writeSprite('ui_arrow', { arrow: one(arrow()) });
  writeSprite('ui_subtab', each(['normal', 'selected'], n => subtab(n === 'selected')));
  writeSprite('ui_search', { field: one(search()) });
  writeSprite('ui_statbar', { track: one(statbar('track', 40)), ...each(Object.keys(STAT_FILL), n => statbar(n, 40)) });
  writeSprite('ui_button', each(['normal', 'pressed'], n => button(n === 'pressed')));
  writeSprite('ui_close', each(['normal', 'pressed'], n => closeButton(n === 'pressed')));
  writeSprite('ui_panel', each(['info', 'window', 'inset', 'stats', 'card'], n => panel(n, 24, 24)));
  writeSprite('ui_bar', { frame: one(bar('frame', 64)), ...each(['hp', 'mp', 'xp'], n => bar(n, 64)) });
  writeSprite('ui_scroll', { track: one(scroll('track', 24)), thumb: one(scroll('thumb', 24)) });
  console.log('wrote ui_* sprites');
}
