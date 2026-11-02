// Fox, 32x32, from the hand-drawn Desktop/fox.aseprite. The art faces SW: it is cut into parts as drawn, and the other views
// (W, NW, S, N) are drawn by hand in the same style and palette. SW, W and NW are mirrored on output into SE, E and NE; the
// engine flips them back. With no offsets the SW parts rebuild the original pixel for pixel.
// Legs are drawn from hip to paw, so poses only move paws, body and head. Poses are written for the SW view (dx < 0 = forward)
// and each view maps them onto its own screen axes.
// Anims: idle 4, walk 4, run 4 (gallop), attack 4 (crouch, lunge, bite, recover), death 5 (hit, buckle, collapse, down, held).
// Run: node sprites/fox/generate.js   (then .\tools\build.ps1 -Sprite fox)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname, S = 32;

writePalette(DIR, {
  // outline, darkest outline, eyes and nose
  A: '32171a', F: '2b1416', G: '302730',
  // coat: highlight, base, shadow, tail rim
  B: 'e6ac5b', C: 'd0722d', E: 'ad472a', D: 'af482d',
  // muzzle and tail tip, hit flash and bite spark
  H: 'c08449', W: 'fff6e8',
});

const stamp = (c, part, ox = 0, oy = 0) => {
  for (const [y, x, s] of part) [...s].forEach((k, i) => { if (k !== ' ') c.set(x + i + ox, y + oy, k); });
};
const half = v => Math.sign(v) * Math.ceil(Math.abs(v) / 2);

// ---- views: parts as [row, first column, pixels] ----
// head/flat (ears swept back)/jaw (open)/shut (eyes); body (hidden under the head at rest: an outlined neck that shows when it moves);
// tail/back (held straight back for the run and the lunge), from = first row the tail sway bends; legs in drawing order, with
// paw at rest and hip; order = part stacking; map = pose axes onto the screen; split = the rump slides on its own along the crease;
// flat = belly outline when lying down [x0, x1, y, moves with the rump]; paws = poking out when lying; lie/lieTail = rows the lying fox\n// and its tail are raised so they stay on the canvas; spark = bite flash from the head.
const LEG_LIT = ['C', 'E', 'B'], LEG_FAR = ['E', 'E', 'H'];

const SW_HEAD = [
  [8, 3, 'AAA'], [8, 13, 'AAA'], [9, 3, 'ABCAA'], [9, 11, 'AACBA'], [10, 3, 'ABCCCAAACCBBA'], [11, 4, 'ABCCCCCCBBBA'],
  [12, 4, 'ABCCCCCCBBA'], [13, 5, 'ACCCCCCCEF'], [14, 5, 'ACCCCCCEEEA'], [15, 5, 'ACCCCEEEEEF'], [16, 6, 'GCCCGGEEEA'],
  [17, 6, 'ECCBHHEAA'], [18, 6, 'ECBHHAA'], [19, 6, 'GGHHA'], [20, 7, 'AAA'],
];
const SW_TAIL = [
  [12, 23, 'DDD'], [13, 23, 'ACCDD'], [14, 24, 'ACCCD'], [15, 25, 'ACCCD'], [16, 25, 'ACCBD'], [17, 25, 'ABBBD'],
  [18, 25, 'AHBBD'], [19, 25, 'AHBBD'], [20, 25, 'AHHD'], [21, 25, 'AAA'],
];
const SW_TAIL_BACK = [
  [11, 25, 'DDDD'], [12, 23, 'DDCCCCD'], [13, 23, 'ACCCCCCD'], [14, 24, 'ACCCCBBD'], [15, 25, 'ACCBBHD'],
  [16, 25, 'AACBHHD'], [17, 27, 'AAAAA'],
];

// a block of rows from (y, x), '.' = transparent; leading dots only move the row's first column, so swayTail still finds the outline
const art = (y, x, block) => block.trim().split('\n').map((s, i) => {
  const r = s.trim(), lead = r.length - r.replace(/^\.+/, '').length;
  return [y + i, x + lead, r.slice(lead).replace(/\.+$/, '').replace(/\./g, ' ')];
});

const W_HEAD = art(5, 0, `
....AAA....AAA...
....ABAA...ABAA..
....ABBCA..ABBCA.
....ABBCCAAABBCCA
...ACBCCCCCCBCCCA
...ACCCCCCCCCCCCA
..ACCCCCCCCCCCCEA
..ACCCCCCCCCEEEEA
.ACCGGCCCCEEEEEA.
AHHCCCCCCCEEEEEA.
GHHHHCCCCCCEEEA..
.AAHHHHHCCCCEAA..
...AAHHHHCCAA....
.....AAAAAA......
`);
const S_HEAD = art(6, 8, `
AAA..........AAA
ABAA........AABA
ABBCA......ACBBA
ABBCCAAAAAACCBBA
.ABCCCCCCCCCCBA.
.ACCCCCCCCCCCCA.
.ACCCCCCCCCCCEA.
ACCCCCCCCCCCCCEA
ACCGGCCCCCCGGCEA
.ACCCCHHHHCCCEA.
.ACCHHHHHHHHCEA.
..AEHHHGGHHHEA..
...AAHHHHHHAA...
.....AAAAAA.....
`);
const N_HEAD = art(6, 8, `
AAA..........AAA
ACAA........AACA
ACCCA......ACCEA
ACCCCAAAAAACCCEA
.ACCCCCCCCCCCEA.
.ABCCCCCCCCCCEA.
.ABCCCCCCCCCCEA.
.ACCCCCCCCCCEEA.
.ACCCCCCCCCCEEA.
..ACCCCCCCCEEA..
...AACCCCEEAA...
.....AAAAAA.....
`);
const NE_HEAD = art(5, 2, `
.AAA........AAA.
.ACAA......AACA.
.ACCCA....ACCEA.
.ACCCCAAAACCCEA.
.ABCCCCCCCCCCEA.
.ABCCCCCCCCCCEA.
AACCCCCCCCCCCEEA
GHACCCCCCCCCCEEA
AACCCCCCCCCCEEA.
..ACCCCCCCCCEEA.
...ACCCCCCCEEA..
....AAAAAAAAA...
`);

const VIEWS = {
  se: {
    mirror: true,
    head: SW_HEAD,
    flat: [[9, 5, 'AAAA'], [9, 15, 'AAAA'], [10, 4, 'AABBCAAAAACCBBA'], [11, 4, 'ABCCCCCCCCBBAA'],
      ...SW_HEAD.filter(([y]) => y > 11), [12, 15, 'EEA'], [13, 15, 'EA']], // the swept ear meets the back: no hole under it
    jaw: [[20, 6, 'AAAAAA'], [21, 7, 'ADBDDA'], [22, 7, 'AHHHHA'], [23, 8, 'AAAA']],
    shut: [[16, 6, 'E'], [16, 10, 'CC'], [15, 10, 'A'], [16, 11, 'A']],
    body: [
      [12, 18, 'AAAAA'], [13, 17, 'ACCCCC'], [14, 16, 'ACCCCCCC'], [15, 12, 'AEEECCCCCCCCC'], [16, 11, 'AEEEECCCCCCCCC'],
      [17, 10, 'AEEEECCCCCCACCC'], [18, 10, 'AEEEECCCCCACCCC'], [19, 10, 'AEEECCCCCCACCCC'], [20, 9, 'AHHECCCCCCCACCCE'],
      [21, 9, 'ABBBCCCCCCBACCCE'], [22, 10, 'ABBCCCCCBA'], [23, 10, 'ACEBBCCCA'],
    ],
    tail: SW_TAIL, back: SW_TAIL_BACK, from: 17,
    legs: {
      ff: { foot: [10, 26], hip: [11, 24], ramp: LEG_LIT, noCorner: true },
      rn: { foot: [21, 24], hip: [22, 22], ramp: LEG_LIT, rest: [[24, 24, 'A']], top: 'E' },
      fn: { foot: [14, 28], hip: [15, 24], ramp: LEG_LIT, thick: 2 },
    },
    order: ['tail', 'legs', 'body', 'head'], map: (x, y) => [x, y], split: 12,
    flatLine: [[11, 18, 24, 0], [21, 24, 22, 1]], paws: [[12, 23], [21, 21]], spark: [4, 19],
  },
  e: {
    mirror: true, ox: 1, minDx: -1, maxDx: 0,
    head: W_HEAD,
    flat: [...art(8, 0, `
......AAA...AAAA..
.....ABBCAAABBCCAA
`), ...W_HEAD.filter(([y]) => y > 9)],
    jaw: art(16, 0, `
AAAAAAA
ADBDDA
.AHHHHA
..AAAA
`),
    shut: [[13, 4, 'AC'], [14, 5, 'A']],
    body: art(13, 0, `
..............AAAAAA
.............ACCCCCCAA
............ACCCCCCCCCA
...........ACCCCCCCCCCEA
..........ACCCCCCCCACCEA
.........ACCCCCCCCCACCEA
........ACCCCCCCCCCACCEA
........ABHCCCCCCCCACEEA
........ABBHCCCCCEEACEEA
.........ABHCCCCEEAACEA
..........AAAAAAAAA.AAA
`),
    tail: art(9, 20, `
...DDDD...
..DCCCCDD.
.DCCCCCCCD
.ACCCCCCCD
.ACCCCCCBD
..ACCCCBBD
..ACCCBBBD
..ACCBBHHD
..ABBHHHD.
..AHHHHD..
...AAAA...
`),
    back: art(12, 19, `
..DDDDD...
DDCCCCCDD.
ACCCCCBBBD
.ACCCBBHHD
..AACHHHHD
....AAAAA.
`), from: 15,
    legs: {
      rf: { foot: [21, 27], hip: [21, 22], ramp: LEG_FAR },
      ff: { foot: [14, 27], hip: [14, 22], ramp: LEG_FAR },
      rn: { foot: [18, 28], hip: [19, 22], ramp: LEG_LIT, thick: 2 },
      fn: { foot: [10, 28], hip: [11, 22], ramp: LEG_LIT, thick: 2 },
    },
    order: ['tail', 'legs', 'body', 'head'], map: (x, y) => [x, y], split: 13,
    flatLine: [[10, 19, 23, 0], [20, 22, 23, 1]], paws: [[9, 22], [17, 22]], spark: [2, 15],
  },
  ne: {
    mirror: true,
    head: NE_HEAD,
    flat: [...art(8, 1, `
.AAA..........AAA
ACCCAA......AACCEA
.AACCCAAAAAACCEAA
`), ...NE_HEAD.filter(([y]) => y > 10)],
    jaw: [], shut: [],
    body: [
      [13, 15, 'AAAAAAA'], [14, 13, 'AACCCCCCCAA'], [15, 12, 'ACCCCCCCCCCCA'], [16, 11, 'ABCCCCCCCCCCCEA'], [17, 11, 'ABCCCCCCCCCCCEA'],
      [18, 11, 'ABCCCCCCCCCCCEA'], [19, 11, 'ACCCCCACCCCCCEA'], [20, 11, 'ACCCCACCCCCCCEA'], [21, 12, 'ACCCACCCCCCEEA'],
      [22, 12, 'ACCCACCCCCCEEA'], [23, 13, 'ACCACCCCCCEEA'], [24, 13, 'ACEACCCCCCEEA'],
    ],
    tail: [
      [14, 20, 'DDDD'], [15, 19, 'ACCCCD'], [16, 19, 'ACCCCCD'], [17, 20, 'ACCCCCD'], [18, 20, 'ACCCCBD'], [19, 21, 'ACCBBBD'],
      [20, 21, 'ACBBBBD'], [21, 22, 'ABBHHD'], [22, 22, 'AHHHHD'], [23, 23, 'AAAA'],
    ],
    back: [[10, 22, 'DDDDD'], [11, 21, 'DCCCCCD'], [12, 21, 'ACCCBBD'], [13, 21, 'ACBBHHD'], [14, 20, 'ACCBHHD'], [15, 20, 'ACCCCA'], [16, 20, 'ACCA'], [17, 20, 'AAA']],
    from: 18,
    legs: {
      fn: { foot: [13, 26], hip: [14, 25], ramp: LEG_LIT },
      rf: { foot: [22, 28], hip: [22, 25], ramp: LEG_LIT, thick: 2 },
      rn: { foot: [17, 28], hip: [18, 25], ramp: LEG_LIT, thick: 2 },
    },
    order: ['head', 'legs', 'body', 'tail'], map: (x, y) => [x, y + half(x)], lie: -1,
    flatLine: [[14, 15, 25, 0], [17, 24, 25, 1]], paws: [[13, 23], [17, 24]], spark: [4, 12],
  },
  s: {
    head: S_HEAD,
    flat: [...art(8, 6, `
.AAA............AAA.
ABBCAA........AACBBA
.AABCCAAAAAAAACCBAA.
`), ...S_HEAD.filter(([y]) => y > 10)],
    jaw: art(18, 12, `
AHDDDDHA
AHHDDHHA
.AHHHHA.
..AAAA..
`),
    shut: [[14, 11, 'CC'], [15, 11, 'AA'], [14, 19, 'CC'], [15, 19, 'AA']],
    body: art(18, 9, `
...AAAAAAAA...
..ACCCCCCCCA..
.ACCBBBBBBCCA.
.ACCBBBBBBCEA.
ACCCCBBBBCCEEA
ACCCCCBBCCCEEA
ACCCCCCCCCEEEA
AAAAAAAAAAAAAA
`),
    tail: art(18, 22, `
...DDD..
..DCCCD.
.ACCCCD.
ACCCCCBD
ACCCCBBD
ACCBBBHD
ACBBHHD.
.AHHHHD.
..AAAA..
`),
    back: art(16, 22, `
...DDD..
..DCCCD.
.ACCCCD.
ACCCCCBD
ACCCCBBD
ACCBBBHD
.ACBHHD.
..AAAA..
`),
    from: 22,
    legs: {
      ff: { foot: [17, 28], hip: [18, 24], ramp: LEG_LIT, thick: 3, pawShift: 1 },
      fn: { foot: [11, 28], hip: [12, 24], ramp: LEG_LIT, thick: 3, pawShift: 1 },
    },
    order: ['tail', 'legs', 'body', 'head'], map: (x, y) => [0, y - half(x)], lie: -2,
    flatLine: [[10, 21, 25, 0]], paws: [[11, 25], [17, 25]], spark: [15, 24],
  },
  n: {
    head: N_HEAD,
    flat: [...art(8, 6, `
.AAA............AAA.
ACCCAA........AACCEA
.AABCCAAAAAAAACCEAA.
`), ...N_HEAD.filter(([y]) => y > 10)],
    jaw: [], shut: [],
    body: art(15, 9, `
...AAAAAAAA...
..ACCCCCCCCA..
.ACCCCCCCCCEA.
.ABCCCCCCCCEA.
ABCCCCCCCCCCEA
ABCCCCCCCCCEEA
ACCCCCCCCCCEEA
ACCCCCCCCCEEEA
ACCCCCCCCEEEEA
AAAAAAAAAAAAAA
`),
    tail: art(17, 11, `
...DDDD...
..DCCCCD..
.DCCCCCCD.
.ACCCCCEA.
ACCCCCCCEA
ACCCBBCCEA
ACBBBBBBEA
ABBBHHBBEA
.ABHHHHBA.
.AHHHHHHA.
..AAAAAA..
`),
    back: art(17, 12, `
..DDDD..
.DCCCCD.
ACCBBCCA
ACBHHBCA
ACBHHBCA
.ACBBCA.
..AAAA..
`),
    from: 23, shift: true, lie: -1, lieTail: -3,
    legs: {
      rn: { foot: [10, 28], hip: [11, 24], ramp: LEG_LIT, thick: 3, pawShift: 1 },
      rf: { foot: [18, 28], hip: [18, 24], ramp: LEG_LIT, thick: 3, pawShift: 1 },
    },
    order: ['head', 'legs', 'body', 'tail'], map: (x, y) => [0, y + half(x)],
    flatLine: [[10, 21, 24, 0]], paws: [[11, 24], [18, 24]], spark: [15, 4],
  },
};

// tail swing: the base stays against the rump, the rows from `from` down gain or lose a column after their outline
// (or, seen from behind, slide sideways); the last row is the tip's outline and stays
function swayTail(v, n) {
  const last = Math.max(...v.tail.map(([y]) => y));
  if (!n) return v.tail;
  return v.tail.map(([y, x, s]) => {
    if (y < v.from) return [y, x, s];
    if (v.shift) return [y, x + n, s];
    if (y === last) return [y, x, s];
    return [y, x, n > 0 ? s[0] + s[1].repeat(n) + s.slice(1) : s[0] + s.slice(1 - n)];
  });
}

// ---- legs ----

// hip stays on the body (hx, hy), paw at (fx, fy): two pixels wide with a shadow side, widening towards the hip for `thick` rows
function drawLeg(c, leg, hx, hy, fx, fy) {
  const t = new Canvas(S, S), [lit, dark, paw] = leg.ramp, top = leg.hip[1] + hy, ps = leg.pawShift || 0;
  for (let y = top - 3; y < fy; y++) {
    const k = fy - 1 > top ? Math.max(0, (y - top) / (fy - 1 - top)) : 0, x = Math.round(leg.hip[0] + hx + (fx + 1 - leg.hip[0] - hx) * k);
    const fat = leg.thick && y < top + leg.thick;
    t.set(x, y, leg.top && y <= top ? dark : lit);
    if (fat) t.set(x + 1, y, lit);
    t.set(x + (fat ? 2 : 1), y, dark);
  }
  // a paw thrown far sideways of a short leg: the last row reaches it, so it never floats loose
  const end = Math.round(leg.hip[0] + hx + (fx + 1 - leg.hip[0] - hx) * (fy - 1 > top ? 1 : 0));
  if (Math.abs(end - fx - ps) > 1) for (let x = Math.min(end, fx + ps); x <= Math.max(end, fx + ps); x++) t.set(x, fy - 1, lit);
  t.set(fx + ps, fy, paw); t.set(fx + ps + 1, fy, paw);
  t.outline('A');
  t.set(fx + ps - 1, fy + 1, 'A');
  if (!leg.noCorner) t.set(fx + ps + 2, fy + 1, 'A');
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (t.px[y][x] !== '.') c.set(x, y, t.px[y][x]);
  if (leg.rest && hx === 0 && hy === 0 && fx === leg.foot[0] && fy === leg.foot[1]) for (const [x, y, k] of leg.rest) c.set(x, y, k);
}

// ---- render ----

// Pose (SW axes): dx/dy whole fox; head { dx, dy, flat (ears back), jaw (open), shut (eyes) }; haunch = rump, rear legs and tail
// pushed back (+) or in (-); tail { sway, dx, dy, back }; feet { fn, ff, rn, rf: [dx, dy] } from the rest paw (rf follows rn unless
// given); flat = belly on the ground with no legs, paws = how many paws poke out from under it, flash = hit frame, spark = bite.
function render(v, p) {
  const ox = v.ox || 0, at = (x, y) => { const [a, b] = v.map(x, y); return [a + ox, b]; };
  const hd = p.head || {}, rump = p.haunch || 0, tl = p.tail || {}, feet = p.feet || {}, dx = Math.max(Math.min(p.dx || 0, v.maxDx ?? 9), v.minDx ?? -9), dy = (p.dy || 0) + (p.flat && v.lie || 0);
  const [bx, by] = at(dx, dy), c = new Canvas(S, S);
  const draw = {
    tail() { const [x, y] = at(dx + rump + (tl.dx || 0), dy + (tl.dy || 0) + (p.flat && v.lieTail || 0)); stamp(c, tl.back ? v.back : swayTail(v, tl.sway || 0), x, y); },
    legs() {
      if (p.flat) return;
      for (const [k, leg] of Object.entries(v.legs)) {
        const [fdx, fdy] = feet[k] || (k === 'rf' && feet.rn) || [0, 0], [hx, hy] = at(dx + (k[0] === 'r' ? rump : 0), dy), [mx, my] = at(fdx, fdy);
        drawLeg(c, leg, hx, hy, leg.foot[0] + mx, leg.foot[1] + my);
      }
    },
    body() {
      // front half, then the rump shifted from its crease; a gap between them is filled with coat
      const b = new Canvas(S, S);
      stamp(b, v.body);
      for (let y = 0; y < S; y++) {
        const row = b.px[y], split = y >= 17 && y <= 21 ? row.indexOf('A', 19) : 21, moved = row.slice(split);
        if (v.split && rump && moved.some(k => k !== '.')) {
          for (let x = split; x < S; x++) row[x] = '.';
          moved.forEach((k, i) => { if (k !== '.') row[split + i + rump] = k; });
          for (let x = split; x < split + rump; x++) row[x] = y === v.split ? 'A' : 'C';
        }
        row.forEach((k, x) => { if (k !== '.') c.set(x + bx, y + by, k); });
      }
      if (p.flat) for (const [x0, x1, y, r] of v.flatLine) {
        const [fx, fy] = at(dx + (r ? rump : 0), dy);
        for (let x = x0; x <= x1; x++) c.set(x + fx, y + fy, 'A');
      }
      for (const [x, y] of v.paws.slice(0, p.paws || 0)) stamp(c, [[y, x, 'ABBA'], [y + 1, x, 'AAAA']], bx, by);
    },
    head() {
      const [hx, hy] = at(dx + (hd.dx || 0), dy + (hd.dy || 0));
      stamp(c, hd.flat ? v.flat : v.head, hx, hy);
      if (hd.jaw) stamp(c, v.jaw, hx, hy);
      if (hd.shut) stamp(c, v.shut, hx, hy);
      if (p.spark) { const [x, y] = [hx + v.spark[0], hy + v.spark[1]]; for (const [i, j] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [0, -2], [0, 2]]) c.set(x + i, y + j, 'W'); }
    },
  };
  for (const part of v.order) draw[part]();
  if (p.flash) for (const r of c.px) r.forEach((k, x) => { if (!'.AFGD'.includes(k)) r[x] = 'W'; });
  return c;
}

const mirror = c => { c.px.forEach(r => r.reverse()); return c; };

// ---- animations: [pose, ms] ----

// a step: p +1 reaches forward (towards SW on screen: left and down), -1 pushes back, lift raises the paw
const step = (p, lift = 0) => [-2 * p, (p < 0 ? -1 : 0) - lift];
const walk = (a, b, up) => ({ dy: up ? -1 : 0, head: { dy: up ? 0 : 1 }, tail: { sway: up ? 1 : 0 },
  feet: { fn: a, rf: a, ff: b, rn: b } });
const DOWN = { dy: 5, dx: 1, flat: true, head: { dx: -1, dy: 3, flat: true, shut: true }, tail: { sway: -1 }, paws: 2 };
const ANIMS = {
  idle: [
    [{}, 320],
    [{ tail: { sway: 1 } }, 240],
    [{ head: { dy: 1 } }, 320],
    [{ head: { dy: 1 }, tail: { sway: -1 } }, 240],
  ],
  walk: [
    [walk(step(1), step(-1), false), 130],
    [walk(step(0), step(0, 2), true), 130],
    [walk(step(-1), step(1), false), 130],
    [walk(step(0, 2), step(0), true), 130],
  ],
  run: [
    [{ dx: -1, dy: -2, haunch: 1, head: { flat: true }, tail: { back: true }, feet: { fn: [-3, -2], ff: [-3, -1], rn: [4, -2] } }, 80], // stretched in the air
    [{ dy: -1, head: { flat: true, dy: 1 }, tail: { back: true, dy: 1 }, feet: { fn: [-2, 0], ff: [-1, 0], rn: [1, -2] } }, 80],        // front paws land
    [{ dx: 1, haunch: -1, head: { flat: true, dy: 1 }, tail: { back: true, dy: 2 }, feet: { fn: [2, -1], ff: [3, -1], rn: [-3, 1] } }, 80], // gathered under the belly
    [{ dy: -1, head: { flat: true }, tail: { back: true, dy: 1 }, feet: { fn: [-1, -2], ff: [0, -2], rn: [2, 0] } }, 80],                 // rear paws push off
  ],
  attack: [
    [{ dx: 2, dy: 1, head: { flat: true, dy: 1 }, tail: { dy: -1 } }, 280],                                      // crouch, ears back
    [{ dx: -2, dy: -2, haunch: 1, head: { flat: true, jaw: true }, tail: { back: true }, feet: { fn: [-3, -1], ff: [-3, -2], rn: [3, -1] } }, 80], // lunge, jaws wide
    [{ dx: -2, head: { flat: true, dy: 1 }, tail: { back: true, dy: 1 }, feet: { fn: [-3, 0], ff: [-3, 0], rn: [-1, 0] }, spark: true }, 160],    // bite
    [{ dx: -1, head: { dy: 1 }, tail: { sway: -1 }, feet: { fn: [-1, 0], ff: [-1, 0] } }, 220],                                                 // back to the stance
  ],
  death: [
    [{ dx: 1, flash: true, head: { flat: true, dx: 1, dy: -1, jaw: true }, tail: { dy: -1 } }, 90],                                             // hit
    [{ dx: 1, dy: 2, head: { flat: true, dy: 1, shut: true }, tail: { sway: 1 }, feet: { fn: [0, 0], ff: [0, 0] } }, 150],                       // legs buckle
    [{ dx: 1, dy: 4, flat: true, head: { flat: true, dy: 2, shut: true }, paws: 1 }, 140],                                                      // collapse
    [{ ...DOWN, head: { ...DOWN.head, dy: 2 } }, 170],                                                                                          // head drops
    [DOWN, 900],                                                                                                                                // held
  ],
};

for (const [dir, v] of Object.entries(VIEWS))
  for (const [anim, frames] of Object.entries(ANIMS))
    writeAnim(DIR, `${anim}_${dir}`, frames.map(([pose, ms], i) => {
      const c = render(v, pose);
      return { ms, canvas: v.mirror ? mirror(c) : c };
    }));
console.log('ok');
