// Tools and weapons as items: one tag per item, one 16x16 frame, drawn on the diagonal (grip bottom-left, head top-right).
// Scale is the 32x32 player's (14x17 px body): a dagger is about half its height, polearms and two-handed gear about its full height.
// a_game copies src/ into ArtSource/Items/Tools/src and ui_items.py turns each grid into Art/Items/<Tools|Weapons>/<id>_icon.png.
//
// Every item is a list of parts (handle, grip, head, blade...) written as shapes, each shaded the same way: light from the
// top-left, so a pixel whose top or left neighbour is outside its part is lit, one whose bottom or right neighbour is outside
// is in shade, the rest is the mid tone. Where two parts meet, each one keeps its own edge, which separates them without an
// outline. Then a dark outline around everything, and strings drawn last.
//
// Shapes use diagonal coordinates: t runs along the item from the grip end (pixel 1,14: t 0) to the top-right corner (14,1:
// t 13), one diagonal pixel step per unit; s runs across it, positive toward the top-left. A pixel's neighbour to the right is
// (t + .5, s - .5), the one above is (t + .5, s + .5): a 2 px wide handle is s in [-0.5, 0]. Items that are not long (bucket,
// bow...) are written in plain pixel coordinates (x, y of the pixel centre).
// Run: node sprites/items/generate.js, then tools/build.ps1 -Sprite items
const path = require('path');
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');

const OUT = path.join(__dirname);
const N = 16;
const PALETTE = {
  A: '2e1d15', // outline, same as ui_icon
  X: 'fbfcff', W: 'dfe4ec', V: 'a3aabb', Y: '6d7488', Z: '3b3f52', // iron
  G: 'd2ab78', T: 'a87446', U: '7a4d2c', b: '4a2c1a', // wood
  N: 'fbe79a', L: 'eebd3c', M: 'b97a1c', n: '7a4a14', // gold
  h: 'c08a5a', m: '8e5e3c', l: '6b4630', o: '432a1c', // leather
  e: 'f08a7a', R: 'e0524f', r: 'a42c35', q: '6a1c2a', // red
  p: 'c8dcff', P: '8fb0f0', Q: '4a64bc', // water
  k: 'f79a3a', j: 'c9501e', y: 'fff0a0', // flame, not lit by the game
  s: 'e8dcc0', // string
};
// ramps: highlight, lit, mid, shade
const IRON = ['X', 'W', 'V', 'Y'], DARK = ['W', 'V', 'Y', 'Z'], BLACK = ['V', 'Y', 'Z', 'Z'];
const WOOD = ['G', 'G', 'T', 'U'], OLDWOOD = ['T', 'T', 'U', 'b'];
const GOLD = ['N', 'L', 'M', 'n'], LEATHER = ['h', 'm', 'l', 'o'], RED = ['e', 'R', 'r', 'q'];
const FLAME = ['y', 'y', 'k', 'j'];

// ---------------------------------------------------------------- shapes
const T = (x, y) => (x - y + 13) / 2, S = (x, y) => (15 - x - y) / 2;
// p = { x, y (pixel centre), t, s }
const seg = (t0, t1, s0, s1) => p => p.t >= t0 - 1e-6 && p.t <= t1 + 1e-6 && p.s >= s0 - 1e-6 && p.s <= s1 + 1e-6;
const disc = (t0, s0, r) => p => Math.hypot(p.t - t0, p.s - s0) <= r + 1e-6;
const ellipse = (cx, cy, rx, ry) => p => ((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2 <= 1 + 1e-6;
const rect = (x0, y0, x1, y1) => p => p.x >= x0 && p.x <= x1 + 1 && p.y >= y0 && p.y <= y1 + 1;   // pixel bounds, inclusive
const inPoly = (pts, a, b) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ai, bi] = pts[i], [aj, bj] = pts[j];
    if ((bi > b) !== (bj > b) && a < (aj - ai) * (b - bi) / (bj - bi) + ai) inside = !inside;
  }
  return inside;
};
const poly = pts => p => inPoly(pts, p.t, p.s);          // in (t, s)
const polyXY = pts => p => inPoly(pts, p.x, p.y);        // in pixel coordinates
const and = (...f) => p => f.every(g => g(p));
const or = (...f) => p => f.some(g => g(p));
const not = f => p => !f(p);
const mirror = f => p => f({ ...p, s: -p.s - 0.5, x: p.x, y: p.y }); // across a 2 px handle (s = -0.25)

// ---------------------------------------------------------------- drawing
// part: { shape, ramp, sphere: [cx, cy, r] (radial shading instead of edges), detail(p, key) -> key }
function draw(c, parts) {
  for (const part of parts) {
    const m = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => {
      if (x < 1 || y < 1 || x > 14 || y > 14) return false;     // room for the outline
      const X = x + 0.5, Y = y + 0.5;
      return part.shape({ x: X, y: Y, t: T(x, y), s: S(x, y), px: x, py: y });
    }));
    const inM = (x, y) => x >= 0 && y >= 0 && x < N && y < N && m[y][x];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!m[y][x]) continue;
      const r = part.ramp;
      let k;
      if (part.sphere) {
        const [cx, cy, R] = part.sphere, dx = (x + 0.5 - cx) / R, dy = (y + 0.5 - cy) / R, l = dx * 0.6 + dy * 0.8;
        k = l < -0.55 ? r[0] : l < -0.05 ? r[1] : l < 0.5 ? r[2] : r[3];
        if (!inM(x + 1, y) || !inM(x, y + 1)) k = r[3];
      } else {
        const lit = (!inM(x, y - 1)) + (!inM(x - 1, y)), dark = (!inM(x, y + 1)) + (!inM(x + 1, y));
        if (lit && !dark) k = lit === 2 ? r[0] : r[1];
        else if (dark && !lit) k = r[3];
        else if (lit && dark) k = lit > dark ? r[1] : lit < dark ? r[3] : r[2];
        else k = r[2];
      }
      const p = { x: x + 0.5, y: y + 0.5, t: T(x, y), s: S(x, y), px: x, py: y };
      if (part.detail) k = part.detail(p, k) || k;
      if (k !== '.') c.px[y][x] = k;
    }
  }
}
// leather or cloth wrapped round a grip: a darker band every `every` diagonal steps
const wrap = (every = 1, ph = 0) => (p, k) => (Math.floor(p.t + ph) % (every * 2) === 0 ? null : LEATHER[3] === k ? 'o' : 'l');
// pixel centre of a (t, s) point, for sphere shading
const xyOf = (t, s) => [t - s + 1.5, 14.5 - t - s];
const at = (...pts) => p => pts.some(([x, y]) => p.px === x && p.py === y);

const ITEMS = {
  // ---------------------------------------------------------------- tools
  tool_axe: [
    { shape: seg(0, 10.5, -0.5, 0), ramp: WOOD },
    { shape: seg(0, 2.5, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: seg(8, 10.5, -1.5, -0.5), ramp: DARK },                                 // poll behind the handle
    { shape: poly([[7.6, 0.5], [10.6, 0.5], [10.4, 1.6], [9.2, 3.2], [8.9, 4.9], [8.2, 5.5], [5.4, 5.5], [5.0, 4.9], [6.6, 3.0], [7.3, 1.6]]), ramp: IRON,
      detail: (p, k) => (p.s >= 4.9 ? 'X' : p.s >= 4.4 && k !== 'Y' ? 'W' : null) },        // bright sharpened edge
  ],
  tool_pickaxe: [
    { shape: seg(0, 9.5, -0.5, 0), ramp: WOOD },
    { shape: seg(0, 2, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: p => Math.abs(p.t - (10.4 - 0.13 * p.s * p.s)) <= 0.75 - 0.07 * Math.abs(p.s) && Math.abs(p.s + 0.25) <= 5.6, ramp: IRON },
    { shape: seg(9.2, 11, -1, 0.5), ramp: DARK },                                     // eye round the handle
  ],
  tool_hoe: [
    { shape: seg(0, 11, -0.5, 0), ramp: WOOD },
    { shape: seg(0, 2, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: seg(10, 11.6, -0.5, 1), ramp: DARK },
    { shape: poly([[11.6, 0.6], [11.6, 2.0], [10.6, 4.6], [7.2, 4.6], [7.6, 3.6], [10.0, 0.6]]), ramp: IRON,
      detail: (p, k) => (p.s >= 4.1 ? 'X' : null) },
  ],
  tool_shovel: [
    { shape: seg(0.5, 8, -0.5, 0), ramp: WOOD },
    { shape: or(seg(0, 0.6, -1.6, 1.1), seg(0, 2, 0.5, 1.1), seg(0, 2, -1.6, -1)), ramp: WOOD },  // D grip
    { shape: seg(7.2, 8.6, -1, 0.5), ramp: DARK },
    { shape: p => p.t >= 8 && p.t <= 12.6 && Math.abs(p.s + 0.25) <= 2.3 * Math.min(1, (12.7 - p.t) / 2.2), ramp: IRON,
      detail: (p, k) => (Math.abs(p.s + 0.25) < 0.3 && p.t < 11 && k === 'V' ? 'Y' : null) },  // ridge down the middle
  ],
  tool_sickle: [
    { shape: seg(0, 4, -0.5, 0), ramp: WOOD },
    { shape: seg(4, 5, -1, 0.5), ramp: GOLD },
    { shape: p => {
      const o = Math.hypot(p.t - 8.6, p.s - 2.0), i = Math.hypot(p.t - 7.6, p.s - 2.9);
      return o <= 3.9 && i > 3.1 && p.t >= 5 && !(p.s > 2.6 && p.t < 7.4);
    }, ramp: IRON, detail: (p, k) => (Math.hypot(p.t - 7.6, p.s - 2.9) < 3.6 && k !== 'Y' ? 'X' : null) },
  ],
  tool_scythe: [
    { shape: seg(0, 11.5, -0.5, 0), ramp: OLDWOOD },                                 // the snath
    { shape: seg(5.2, 6.2, 0.4, 1.6), ramp: WOOD },                                  // the second grip
    { shape: polyXY([[12.6, 1], [15, 1], [15, 3.4], [12, 3.8], [8, 4], [4.5, 4.8], [2.2, 6.4], [1.6, 5], [4, 2.8], [8, 1.8]]), ramp: IRON,
      detail: p => ((p.py === 4 && p.px < 12) || (p.py === 5 && p.px < 5) ? 'X' : null) },     // edge on the underside
  ],
  tool_hammer: [
    { shape: seg(0, 8.6, -0.5, 0), ramp: WOOD },
    { shape: seg(0, 2.5, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: or(seg(8.2, 10.8, -3.1, 0.6), poly([[8.4, 0.5], [10.6, 0.5], [9.9, 3.4], [9.1, 3.4]])), ramp: DARK,
      detail: (p, k) => (p.s <= -2.9 ? 'W' : p.s > 0.6 && k === 'V' ? 'Y' : null) },             // flat face, claw behind
  ],
  tool_saw: [
    { shape: polyXY([[6, 3.6], [15, 6.4], [15, 11], [6, 11]]), ramp: IRON,
      detail: (p, k) => (p.py === 10 ? (p.px % 2 ? 'V' : '.') : p.py === 9 ? 'Y' : null) },   // teeth along the bottom
    { shape: and(rect(1, 4, 5, 11), not(rect(2, 6, 3, 8))), ramp: WOOD,
      detail: p => ((p.px === 1 || p.px === 5) && (p.py === 4 || p.py === 11) ? '.' : null) },
    { shape: at([5, 6], [5, 9]), ramp: GOLD, detail: () => 'L' },                     // rivets
  ],
  tool_knife: [
    { shape: seg(0.5, 4, -0.5, 0), ramp: OLDWOOD },
    { shape: seg(4, 4.6, -1, 0.5), ramp: GOLD },
    { shape: p => p.t > 4.6 && p.t <= 11 && p.s <= 0.5 && p.s >= -1.3 * Math.pow(Math.max(0, 1 - (p.t - 4.6) / 6.6), 0.5) - 0.01, ramp: IRON,
      detail: (p, k) => (p.s <= -0.9 ? 'X' : null) },
  ],
  tool_shears: [
    // two small wooden bows, joined to the blades at a brass pivot
    { shape: or(and(rect(1, 8, 4, 11), not(at([2, 9], [3, 9], [2, 10], [3, 10])), not(at([1, 8], [4, 11]))),
      and(rect(4, 11, 7, 14), not(at([5, 12], [6, 12], [5, 13], [6, 13])), not(at([4, 11], [7, 14])))), ramp: WOOD },
    { shape: at([5, 9], [6, 8], [7, 10], [8, 9]), ramp: OLDWOOD },
    { shape: p => p.t >= 6.5 && p.t <= 12.8 && p.s >= -0.1 && p.s <= 0.6 && p.t + p.s <= 12.9, ramp: IRON, detail: p => (p.s > 0.25 ? 'X' : 'W') },
    { shape: p => p.t >= 6.5 && p.t <= 12.2 && p.s >= -0.6 && p.s <= -0.4, ramp: DARK, detail: () => 'V' },
    { shape: at([7, 8]), ramp: GOLD, detail: () => 'L' },                               // pivot
  ],
  tool_fishing_rod: [
    { shape: seg(0, 12, -0.1, 0.1), ramp: WOOD, detail: () => 'T' },
    { shape: seg(0, 4, -0.6, -0.4), ramp: WOOD, detail: () => 'U' },
    { shape: seg(0.5, 3.5, -0.5, 0.3), ramp: WOOD, detail: (p, k) => (k === 'U' ? 'T' : 'G') },  // cork grip
    { shape: disc(5.2, -1.6, 1.15), ramp: DARK, detail: (p, k) => (Math.hypot(p.t - 5.2, p.s + 1.6) < 0.4 ? 'L' : null) },  // reel
    { shape: seg(8, 8.4, -0.1, 0.6), ramp: GOLD },                                    // line guide
  ],
  tool_watering_can: [
    { shape: polyXY([[1, 2.4], [3, 1.6], [3.4, 3.4], [6.4, 9.6], [6.4, 11.4], [5, 11.4], [2.2, 4]]), ramp: IRON },   // spout
    { shape: polyXY([[0.6, 1.4], [3.2, 0.6], [3.8, 3], [1.4, 4]]), ramp: DARK },                                       // rose
    { shape: and(or(rect(12, 3, 13, 9), ellipse(10.8, 4.2, 3.2, 2.6)), not(ellipse(10.6, 5.2, 2.2, 2.1))), ramp: DARK }, // handle
    { shape: or(ellipse(9.6, 10.6, 4.6, 4.2), rect(5, 10, 14, 14)), ramp: IRON,
      detail: (p, k) => (p.py === 8 && k !== 'X' ? 'Y' : null) },                     // seam under the lid
  ],
  tool_torch: [
    { shape: seg(0, 6.6, -0.5, 0), ramp: WOOD },
    { shape: seg(6, 8, -1, 0.5), ramp: LEATHER, detail: (p, k) => (Math.floor(p.t * 2) % 2 ? null : 'l') },   // oiled rag
    { shape: p => p.t >= 7.8 && p.t <= 12.8 && Math.abs(p.s + 0.25 - 0.18 * Math.sin((p.t - 7.8) * 1.4)) <= 2.0 * Math.sin(Math.PI * Math.min(1, (12.9 - p.t) / 5.6)) ** 0.8, ramp: FLAME,
      detail: (p, k) => (Math.abs(p.s + 0.25) < 0.8 && p.t < 10.8 ? 'y' : null) },
  ],
  tool_bucket: [
    { shape: and(or(ellipse(7.5, 5.6, 7, 4.4), rect(1, 5, 14, 6)), not(ellipse(7.5, 6.4, 5.8, 4.4))), ramp: DARK, detail: (p, k) => (p.py > 6 ? '.' : null) },  // bail
    { shape: polyXY([[2, 6], [14, 6], [13, 15], [3, 15]]), ramp: WOOD,
      detail: (p, k) => (p.py === 7 || p.py === 12 ? (k === 'G' ? 'W' : k === 'U' ? 'Y' : 'V') : p.px === 5 || p.px === 9 || p.px === 12 ? 'U' : null) },  // hoops, staves
    { shape: ellipse(8, 6.5, 5.5, 1), ramp: ['p', 'P', 'P', 'Q'], detail: (p, k) => (p.px > 10 ? 'Q' : null) },
  ],

  // ---------------------------------------------------------------- weapons
  weapon_sword: [
    { shape: disc(0.6, -0.25, 0.85), ramp: GOLD },                                     // pommel
    { shape: seg(1.2, 4, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: seg(4, 4.9, -2.6, 2.1), ramp: GOLD },                                     // guard
    { shape: p => p.t > 4.9 && p.t <= 12.6 && Math.abs(p.s + 0.0) <= Math.min(0.5, (12.7 - p.t) * 0.55), ramp: IRON,
      detail: (p, k) => (Math.abs(p.s) < 0.1 && p.t < 10.5 && k === 'V' ? 'W' : null) },   // fuller catching the light
  ],
  weapon_dagger: [
    { shape: disc(2.4, -0.25, 0.75), ramp: GOLD },
    { shape: seg(2.8, 5, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: seg(5, 5.8, -2.1, 1.6), ramp: GOLD },
    { shape: p => p.t > 5.8 && p.t <= 10.8 && Math.abs(p.s) <= Math.min(0.5, (10.9 - p.t) * 0.5), ramp: IRON },
  ],
  weapon_greatsword: [
    { shape: disc(0.6, -0.25, 1.0), ramp: GOLD, detail: (p, k) => (Math.hypot(p.t - 0.6, p.s + 0.25) < 0.45 ? 'R' : null) },
    { shape: seg(1.4, 4.4, -0.5, 0), ramp: RED, detail: (p, k) => (Math.floor(p.t) % 2 ? null : k === 'q' ? 'q' : 'r') },
    { shape: or(seg(4.3, 5.3, -3.6, 3.1), disc(4.8, 3.2, 0.7), disc(4.8, -3.7, 0.7)), ramp: GOLD },
    { shape: p => p.t > 5.3 && p.t <= 12.6 && p.s <= 0.5 && p.s >= -1 && p.t - p.s <= 12.8 && p.t + p.s <= 12.9, ramp: IRON,
      detail: (p, k) => (Math.abs(p.s + 0.25) < 0.3 && p.t < 10.5 ? (k === 'X' || k === 'W' ? 'W' : 'Y') : null) },
  ],
  weapon_spear: [
    { shape: seg(0, 8.6, -0.5, 0), ramp: OLDWOOD },
    { shape: seg(0, 0.6, -0.6, 0.1), ramp: DARK },                                    // butt cap
    { shape: seg(7.8, 9, -1, 0.5), ramp: LEATHER, detail: wrap() },                   // binding
    { shape: p => p.t > 9 && p.t <= 12.8 && Math.abs(p.s + 0.25) <= 1.55 * Math.sin(Math.PI * Math.min(1, (p.t - 8.6) / 4.6)) ** 0.7, ramp: IRON,
      detail: (p, k) => (Math.abs(p.s + 0.25) < 0.3 && k === 'V' ? 'Y' : null) },
    { shape: or(seg(7.4, 8, 0.6, 1.6), seg(6.8, 7.4, 1.1, 1.6)), ramp: RED },        // pennant ribbon
  ],
  weapon_mace: [
    { shape: seg(0, 8.5, -0.5, 0), ramp: WOOD },
    { shape: seg(0, 3, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: seg(7.6, 8.6, -1, 0.5), ramp: DARK },
    { shape: or(poly([[11.6, -0.25], [13, -0.25], [11.6, 0.5]]), poly([[10, 1.6], [10, 3.1], [9.3, 1.6]]), poly([[10.4, -2.1], [10.4, -3.6], [11.1, -2.1]]),
      poly([[11.2, 1.0], [12.0, 1.9], [10.6, 1.4]]), poly([[8.6, -1.6], [8.0, -2.6], [9.2, -2.0]])), ramp: IRON },   // flanges
    { shape: disc(10, -0.25, 2.0), ramp: DARK, sphere: [...xyOf(10, -0.25), 2.8] },
  ],
  weapon_club: [
    { shape: p => p.t >= 0 && p.t <= 12 && Math.abs(p.s + 0.25 - 0.06 * p.t) <= 0.5 + 0.17 * p.t && Math.hypot(p.t - 10.4, p.s - 0.4) <= 3 + (p.t < 10.4 ? 9 : 0), ramp: WOOD,
      detail: at([8, 4], [10, 7], [6, 7], [12, 4]) },
    { shape: at([8, 4], [10, 7], [6, 7], [12, 4]), ramp: OLDWOOD, detail: () => 'b' },  // knots
    { shape: at([9, 2], [12, 6], [7, 6]), ramp: IRON, detail: () => 'W' },             // nails
    { shape: seg(0, 3, -0.6, 0.2), ramp: LEATHER, detail: wrap() },
  ],
  weapon_battleaxe: [
    { shape: seg(0, 12.2, -0.5, 0), ramp: WOOD },
    { shape: seg(0, 2.5, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: poly([[11.6, -0.6], [12.9, -0.25], [11.6, 0.1]]), ramp: IRON },          // top spike
    ...[1, -1].map(side => {
      const sh = poly([[7.8, 0.4], [10.2, 0.4], [10.0, 1.4], [10.9, 3.4], [10.2, 4.8], [9.0, 4.2], [7.2, 4.2], [5.8, 4.8], [5.6, 3.4], [7.2, 1.4]]);
      return { shape: side > 0 ? sh : mirror(sh), ramp: IRON,
        detail: (p, k) => ((side > 0 ? p.s >= 3.9 : p.s <= -4.4) ? 'X' : (side > 0 ? p.s <= 1.4 : p.s >= -1.9) && k === 'V' ? 'Y' : null) };
    }),
    { shape: seg(7.4, 10.6, -0.5, 0), ramp: DARK },
  ],
  weapon_warhammer: [
    { shape: seg(0, 12, -0.5, 0), ramp: WOOD },
    { shape: seg(0, 2.5, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: poly([[11.4, -0.6], [12.9, -0.25], [11.4, 0.1]]), ramp: IRON },
    { shape: seg(8, 10.6, 0.5, 2.9), ramp: DARK, detail: (p, k) => (p.s >= 2.7 ? 'W' : null) },   // hammer face
    { shape: poly([[8.4, -0.5], [10.4, -0.5], [9.6, -3.6], [9.3, -3.6]]), ramp: IRON },             // back spike
    { shape: seg(8, 10.6, -0.5, 0), ramp: DARK },
  ],
  weapon_halberd: [
    { shape: seg(0, 11.6, -0.5, 0), ramp: OLDWOOD },
    { shape: poly([[11.2, -0.8], [12.95, -0.25], [11.2, 0.3]]), ramp: IRON },
    { shape: poly([[7.4, 0.4], [10.6, 0.4], [10.2, 3.4], [8.4, 4.8], [6.0, 4.8], [6.6, 2.6]]), ramp: IRON,
      detail: (p, k) => (p.s >= 4.4 ? 'X' : null) },
    { shape: poly([[8.6, -0.5], [10, -0.5], [9.6, -2.4], [8.2, -3.4]]), ramp: DARK },   // back hook
    { shape: seg(7.4, 10.6, -0.5, 0), ramp: DARK },
    { shape: seg(5.6, 6.4, -1, 0.5), ramp: RED },
  ],
  weapon_bow: [
    { shape: p => { const d = Math.hypot(p.x - 15, p.y - 15); return d >= 11.2 && d <= 12.6 + 0.6 * Math.max(0, 1 - Math.abs(Math.atan2(15 - p.y, 15 - p.x) - Math.PI / 4) * 2); }, ramp: WOOD },
    { shape: p => { const d = Math.hypot(p.x - 15, p.y - 15); return d >= 11 && d <= 13.4 && Math.abs(Math.atan2(15 - p.y, 15 - p.x) - Math.PI / 4) < 0.16; }, ramp: LEATHER, detail: wrap() },
    { shape: or(at([2, 14], [3, 14]), at([14, 2], [14, 3])), ramp: DARK },            // horn tips
  ],
  weapon_crossbow: [
    { shape: seg(0, 9.5, -0.5, 0.2), ramp: WOOD },                                     // stock
    { shape: seg(0, 1.8, -0.9, 0.6), ramp: WOOD },                                     // butt
    { shape: p => Math.abs(p.t - (10.2 - 0.12 * (p.s + 0.25) ** 2)) <= 0.55 && Math.abs(p.s + 0.25) <= 5.4, ramp: DARK },   // steel prod
    { shape: seg(9.3, 10.6, -0.9, 0.4), ramp: DARK },
    { shape: seg(4, 5, -1.6, -0.6), ramp: DARK },                                      // trigger
    { shape: seg(6, 10.2, 0.4, 0.6), ramp: OLDWOOD, detail: () => 'T' },              // bolt
    { shape: poly([[10.1, 0.1], [11.4, 0.5], [10.1, 0.95]]), ramp: IRON },
  ],
  weapon_flail: [
    { shape: seg(0, 6, -0.5, 0), ramp: WOOD },
    { shape: seg(0, 2.5, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: seg(5.6, 6.6, -1, 0.5), ramp: DARK },
    { shape: at([8, 7], [9, 6], [10, 6]), ramp: DARK, detail: (p, k) => (p.px === 9 ? 'Y' : 'W') },   // chain links
    { shape: or(poly([[11, 0.6], [11, 2.0], [10.3, 0.6]]), poly([[12.4, -1.7], [13.4, -1.7], [12.4, -1.0]]), poly([[10.6, -3.6], [10.6, -4.8], [11.3, -3.6]]),
      poly([[9.0, -2.6], [8.2, -3.4], [9.6, -3.2]])), ramp: IRON },
    { shape: disc(10.8, -1.4, 1.9), ramp: DARK, sphere: [...xyOf(10.8, -1.4), 2.7] },
  ],
  weapon_arrow: [
    { shape: seg(0.6, 10.6, -0.1, 0.1), ramp: WOOD, detail: () => 'T' },
    { shape: seg(0.6, 10.6, -0.6, -0.4), ramp: WOOD, detail: () => 'U' },
    { shape: seg(0, 0.6, -0.6, 0.1), ramp: DARK },                                     // nock
    { shape: p => p.t >= 0.8 && p.t <= 4 && Math.abs(p.s + 0.25) <= 0.75 + 0.9 * Math.min(1, (4 - p.t) / 1.6) && p.t - Math.abs(p.s + 0.25) * 0.8 >= 0.7, ramp: RED,
      detail: (p, k) => (Math.abs(p.s + 0.25) < 0.3 ? 'T' : null) },
    { shape: p => p.t > 10.2 && p.t <= 12.95 && Math.abs(p.s + 0.25) <= 1.3 * Math.min(1, (12.95 - p.t) / 1.9), ramp: IRON },
  ],
  weapon_siege_hammer: [
    { shape: seg(0, 9.5, -0.5, 0), ramp: OLDWOOD },
    { shape: seg(0, 3.5, -0.5, 0), ramp: LEATHER, detail: wrap() },
    { shape: p => p.t >= 7.6 && p.t <= 10.8 && Math.abs(p.s + 0.25) <= 3.6 && p.t - p.s <= 13.1 && p.t + p.s <= 13.1, ramp: DARK,
      detail: (p, k) => (Math.abs(Math.abs(p.s + 0.25) - 2.4) < 0.3 && k !== 'W' ? 'Z' : null) },   // iron bands
  ],
  weapon_powder_keg: [
    { shape: p => p.y >= 4 && p.y <= 15 && Math.abs(p.x - 8) <= 4.6 + 1.1 * (1 - ((p.y - 9.8) / 5.4) ** 2), ramp: OLDWOOD,
      detail: (p, k) => (p.py === 6 || p.py === 13 ? (k === 'T' ? 'V' : k === 'b' ? 'Z' : 'Y') : p.px === 5 || p.px === 8 || p.px === 11 ? 'b' : null) },
    { shape: ellipse(8, 4.6, 4.6, 1.5), ramp: WOOD },                                  // lid
    { shape: at([7, 9], [8, 9], [7, 10], [8, 10], [9, 10], [8, 11], [6, 10]), ramp: BLACK, detail: () => 'Z' },   // powder mark
    { shape: at([10, 3], [11, 2], [12, 2]), ramp: ['s', 's', 's', 's'] },              // fuse
    { shape: at([13, 1], [12, 1], [13, 2]), ramp: FLAME, detail: p => (p.px === 13 && p.py === 1 ? 'y' : 'k') },
  ],
  weapon_cannonball: [
    { shape: ellipse(8, 9, 5.6, 5.6), ramp: ['W', 'V', 'Y', 'Z'], sphere: [8, 9, 5.6], detail: at() },
    { shape: at([5, 6]), ramp: IRON, detail: () => 'X' },
  ],
};

// drawn after the outline: strings, sparks
const AFTER = {
  tool_fishing_rod(c) {
    for (let y = 2; y <= 9; y++) c.set(14, y, 's');
    c.stamp(13, 10, ['R', 'X']); c.stamp(14, 10, ['r', 'W']);
  },
  weapon_bow(c) { c.line(3, 13, 13, 3, 's'); },
  weapon_crossbow(c) {
    // string from the prod's tips back to the nut
    c.line(2, 6, 6, 9, 's'); c.line(9, 13, 6, 10, 's');
  },
  weapon_powder_keg(c) { c.set(14, 1, 'y'); c.set(14, 3, 'k'); },
};

// food, materials, plants and creature loot (goods.js), same palette and drawing
const goods = require('./goods')({ seg, disc, ellipse, rect, polyXY, and, or, not, at, xyOf });
Object.assign(ITEMS, goods.ITEMS);
Object.assign(AFTER, goods.AFTER);
writePalette(OUT, { ...PALETTE, ...goods.PALETTE });

const names = Object.keys(ITEMS);
for (const name of names) {
  const c = new Canvas(N, N);
  draw(c, ITEMS[name]);
  c.outline('A');
  if (AFTER[name]) AFTER[name](c);
  writeAnim(OUT, name, [{ ms: 100, canvas: c }]);
}
console.log(`${names.length} items`);
