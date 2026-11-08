// Magic targeting marker: top-down 32x32 texture laid on the targeted tile's ground quad, like ui_tile_marker.
// A violet rune circle: solid outer ring, a dashed inner ring that turns, four runes on the cardinal points, small
// corner ticks so it still reads as one tile, a glowing core and twinkling sparks. Emissive: bright raw colours,
// meant to skip the lit shader (or be drawn additive). Use point filtering.
// Frames: cast 0..3 loop; the dashes advance one quarter of their period per frame, so the loop is seamless.
// Run: node sprites/ui_tile_marker_magic/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const N = 32, C = 15.5;

writePalette(DIR, {
  // magic ramp: core / light / mid / deep, dark violet outline
  W: 'ffffff', L: 'e6d4ff', M: 'b07cff', D: '7a48e0', K: '26113f',
  // cyan accent for the runes and sparks
  c: '8ef0ff',
  // wash: rim glow / inner, and the faint halo just outside the ring
  A: 'a070ff58', B: 'a070ff22', H: 'b07cff30',
});

const dist = (x, y) => Math.hypot(x + 0.5 - C, y + 0.5 - C);
const angle = (x, y) => (Math.atan2(y + 0.5 - C, x + 0.5 - C) / (2 * Math.PI) + 1) % 1;
const RUNES = [ // 3x3, pointing outward from the centre (top one; the others are rotated)
  ['.c.', 'cWc', '.c.'],
];
const rot = (r) => r[0].split('').map((_, i) => r.map(row => row[i]).reverse().join(''));

function frame(f) {
  const c = new Canvas(N, N), line = new Canvas(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = dist(x, y);
    // outer ring, lit from the top-left: lighter on that side
    if (d >= 12.6 && d < 13.8) line.set(x, y, (x + y) < N - 4 ? 'L' : 'M');
  }
  // runes on the cardinal points, between the rings' gap
  let r = RUNES[0];
  for (const [rx, ry] of [[14, 1], [27, 14], [14, 27], [1, 14]]) { line.stamp(rx, ry, r); r = rot(r); }
  // corner ticks (2 px arms)
  for (const [x, y, sx, sy] of [[1, 1, 1, 1], [30, 1, -1, 1], [1, 30, 1, -1], [30, 30, -1, -1]])
    for (let i = 0; i < 3; i++) { line.set(x + sx * i, y, 'M'); line.set(x, y + sy * i, 'M'); }
  // core: a small star that breathes
  const big = f === 1 || f === 2;
  line.stamp(14, 14, ['LL', 'LL']);
  line.stamp(13, 13, big ? ['.MM.', 'MWWM', 'MWWM', '.MM.'] : ['....', '.WL.', '.LL.', '....']);
  if (big) for (const [x, y] of [[15, 11], [15, 12], [15, 19], [15, 20], [11, 15], [12, 15], [19, 15], [20, 15]]) line.set(x, y, 'M');
  line.outline('K');
  // twinkling sparks inside the ring (unoutlined, they glow)
  const SPARKS = [[7, 7], [24, 7], [24, 24], [7, 24]];
  SPARKS.forEach(([x, y], i) => {
    const on = (i + f) % 4;
    if (on === 0) { c.set(x, y, 'W'); c.set(x - 1, y, 'c'); c.set(x + 1, y, 'c'); c.set(x, y - 1, 'c'); c.set(x, y + 1, 'c'); }
    else if (on === 1) c.set(x, y, 'c');
  });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = dist(x, y);
    if (line.get(x, y) !== '.') c.px[y][x] = line.get(x, y);
    else if (c.get(x, y) !== '.') continue;
    // dashed inner ring, unoutlined so it glows: 8 dashes, turning a quarter period per frame
    else if (d >= 9.2 && d < 10.4 && Math.floor(angle(x, y) * 16 + f * 0.5) % 2 === 0) c.set(x, y, (x + y) < N - 1 ? 'M' : 'D');
    else if (d < 12.6) c.set(x, y, d > 11 ? 'A' : 'B');
    else if (d < 15 && (f % 2 === 0)) c.set(x, y, 'H');
  }
  return c;
}

writeAnim(DIR, 'cast', [0, 1, 2, 3].map(f => ({ ms: 140, canvas: frame(f) })));

