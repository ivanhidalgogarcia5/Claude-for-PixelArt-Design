// Goblin rock: the stone sprites/goblin throws. Canvas 12x12 with the rock centred at (6, 6); the room is for the break.
// The lump is a bumpy circle that turns a quarter per frame while the light stays top-left, so it reads as spinning.
// Anims (no directions, the rock is round): fly 4 (loop), break 4 (hits the ground or a target and crumbles, play once,
// the last frame is a few pebbles and dust: remove the projectile after it).
// Run: node sprites/goblin_rock/generate.js   (then .\tools\build.ps1 -Sprite goblin_rock)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 12, H = 12, CX = 6, CY = 6;

writePalette(DIR, {
  // stone: highlight / light / mid / shadow (same as the goblin's stone), crack, outline
  W: 'd8d0c0', S: 'b5ada0', s: '857e78', q: '5c5660', c: '3e3a46', O: '1c1a24',
  // dust puff, fading
  U: 'c9b89480', u: 'c9b89448',
});

// radius of the lump at angle a: two bumps and a flat side, so a quarter turn is visible
const R = a => 2.8 + 0.3 * Math.cos(2 * a + 0.6) + 0.2 * Math.cos(3 * a - 1.2);

function rock(c, cx, cy, turn, sx = 1, sy = 1) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x + 0.5 - cx) / sx, dy = (y + 0.5 - cy) / sy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const r = R(a - turn);
    if (d > r) continue;
    // lit from the top-left, whatever the turn
    const l = (dx * 0.7 + dy * 0.7) / r;
    c.set(x, y, l < -0.55 ? 'W' : l < -0.05 ? 'S' : l < 0.45 ? 's' : 'q');
  }
  // a crack that turns with the rock
  const ca = turn + 0.9;
  for (const t of [0.2, 0.9]) {
    const x = Math.floor(cx + Math.cos(ca) * t * sx * 1.6), y = Math.floor(cy + Math.sin(ca) * t * sy * 1.6);
    if (c.get(x, y) !== '.') c.set(x, y, 'c');
  }
  return c;
}

// one fragment: 2x2 or 1x2 chip with its lit pixel top-left
const chip = (c, x, y, big) => big ? c.stamp(x, y, ['Ss', 'sq']) : c.stamp(x, y, ['S', 'q']);
const dust = (c, pts, k) => pts.forEach(([x, y]) => c.under(x, y, k));

const fly = [0, 1, 2, 3].map(i => {
  const c = rock(new Canvas(W, H), CX, CY, i * Math.PI / 2);
  c.outline('O');
  return { ms: 80, canvas: c };
});

const brk = [];
{ // impact: squashed, cracked through, first dust
  const c = rock(new Canvas(W, H), CX, CY + 0.8, 0, 1.25, 0.75);
  c.set(5, 6, 'c'); c.set(6, 7, 'c'); c.set(6, 5, 'c');
  c.outline('O');
  dust(c, [[1, 8], [2, 9], [10, 8], [9, 9]], 'U');
  brk.push({ ms: 60, canvas: c });
}
{ // splits into four chips flying out and up
  const c = new Canvas(W, H);
  chip(c, 2, 3, true); chip(c, 7, 2, true); chip(c, 1, 7, false); chip(c, 9, 6, true);
  c.outline('O');
  dust(c, [[4, 8], [5, 9], [6, 9], [7, 8], [3, 9], [8, 9], [5, 8], [6, 8]], 'U');
  brk.push({ ms: 70, canvas: c });
}
{ // chips falling back, dust spreading
  const c = new Canvas(W, H);
  chip(c, 1, 5, true); chip(c, 8, 4, false); chip(c, 0, 9, false); chip(c, 9, 8, true);
  c.outline('O');
  dust(c, [[3, 8], [4, 9], [5, 9], [6, 9], [7, 9], [8, 9], [4, 8], [7, 8], [2, 10], [9, 10]], 'u');
  brk.push({ ms: 90, canvas: c });
}
{ // a few pebbles on the ground and the last of the dust
  const c = new Canvas(W, H);
  // too small for an outline: dark pebbles straight on the ground
  c.stamp(1, 10, ['sq']); c.stamp(9, 10, ['sc']); c.set(5, 10, 'q');
  dust(c, [[4, 9], [6, 9], [7, 9]], 'u');
  brk.push({ ms: 120, canvas: c });
}

writeAnim(DIR, 'fly', fly);
writeAnim(DIR, 'break', brk);
console.log('ok');
