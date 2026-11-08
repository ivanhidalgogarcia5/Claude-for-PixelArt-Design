// Smithy building, 4 tiles wide (128x160): clay-tile roof, stone chimney with smoke, timber-framed plaster walls on a
// stone footing, wide open doorway with the forge glowing inside, window, hanging anvil sign and a water barrel.
// Footprint about 4x2 tiles (the wall's front edge); base on rows 156-157, centred.
// Tag: idle (4 frames, loops): forge glow flickers inside, smoke rises from the chimney.
// Run: node sprites/building_smithy/generate.js
const { Canvas, writeAnim, writePalette, shadow, PAL, rect, poly, piece, recolor, cyl, stones, planks, puff, hash } = require('../stations_common');
const DIR = __dirname;
writePalette(DIR, PAL);

const W = 128, H = 160;
const GROUND = 156, WALL_TOP = 100, FOOT = 144;            // rows
const DOOR = [52, 75], DOOR_TOP = 112;
const post = (p, x0, y0, y1) => { rect(p, x0, y0, x0 + 3, y1, 'w'); rect(p, x0, y0, x0, y1, 'h'); rect(p, x0 + 3, y0, x0 + 3, y1, 'd'); };

function building(c, f) {
  // walls: plaster panels, timber frame, stone footing
  piece(c, 'K', p => {
    rect(p, 8, WALL_TOP, 119, FOOT - 1, 'c');
    for (let y = WALL_TOP; y < FOOT; y++) for (let x = 8; x <= 119; x++) if (hash(x, y, 3) < 0.06) p.set(x, y, 'e');
    for (const x of [8, 44, 80, 116]) post(p, x, WALL_TOP, FOOT - 1);
    rect(p, 8, WALL_TOP, 119, WALL_TOP + 2, 'w'); rect(p, 8, WALL_TOP + 2, 119, WALL_TOP + 2, 'd');
    rect(p, 8, 128, 47, 129, 'w'); rect(p, 80, 128, 119, 129, 'w'); rect(p, 8, 129, 47, 129, 'd'); rect(p, 80, 129, 119, 129, 'd');
    // braces in the lower side panels
    for (const x0 of [12, 84]) for (let i = 0; i < 14; i++) { p.set(x0 + i * 2.2, 143 - i, 'w'); p.set(x0 + i * 2.2 + 1, 143 - i, 'd'); }
    // stone footing
    rect(p, 6, FOOT, 121, GROUND, 's');
    stones(p, 6, FOOT, 121, GROUND, { bw: 8, bh: 4, seed: 21, tone: x => (x < 10 ? 0.5 : x > 117 ? 2 : 1.1) });
    // eave shadow on the top of the wall
    recolor(p, { c: 'e', w: 'd', h: 'w' }, 8, WALL_TOP + 3, 119, WALL_TOP + 5);
    // doorway with its frame
    rect(p, DOOR[0], DOOR_TOP, DOOR[1], GROUND, 'k');
    rect(p, DOOR[0] - 4, DOOR_TOP - 3, DOOR[1] + 4, DOOR_TOP - 1, 'w'); rect(p, DOOR[0] - 4, DOOR_TOP - 3, DOOR[1] + 4, DOOR_TOP - 3, 'h');
    post(p, DOOR[0] - 4, DOOR_TOP, GROUND - 1); post(p, DOOR[1] + 1, DOOR_TOP, GROUND - 1);
    // window with shutters
    rect(p, 20, 112, 35, 124, 'k');
    rect(p, 20, 119, 35, 124, 'a');
    rect(p, 27, 112, 28, 124, 'w'); rect(p, 20, 118, 35, 118, 'w');
    rect(p, 19, 111, 36, 111, 'w'); rect(p, 18, 125, 37, 126, 'h'); rect(p, 18, 126, 37, 126, 'd');
    planks(p, 14, 111, 18, 125, { size: 2, vertical: true, seed: 1, tone: () => 1 });
    planks(p, 37, 111, 41, 125, { size: 2, vertical: true, seed: 2, tone: () => 2 });
  });
  // inside the doorway: the forge at the back wall (coals flicker per frame), its light on the floor, anvil in front
  piece(c, 'X', p => {
    rect(p, 56, 128, 71, 140, 'T'); rect(p, 56, 128, 71, 129, 't');
    stones(p, 56, 130, 71, 140, { bw: 5, bh: 3, seed: 41, ramp: ['t', 'T', 'a', 'k', 'k'], tone: () => 1 });
  });
  for (let x = 58; x <= 69; x++) {
    const h = hash(x, 0, f);
    c.set(x, 129, h < 0.35 ? 'f' : h < 0.7 ? 'o' : 'r'); c.set(x, 130, h < 0.5 ? 'r' : 'R');
    if (h < 0.3) c.set(x, 128, 'o');
    if (h < 0.12) c.set(x, 127, 'f');
  }
  for (let y = 141; y <= GROUND; y++) for (let x = DOOR[0]; x <= DOOR[1]; x++) {
    const dx = (x + 0.5 - 64) / 13, dy = (y - 141) / 16, d = dx * dx + dy * dy * 0.6, h = hash(x, y, f + 3);
    c.set(x, y, d < 0.25 ? (h < 0.6 ? 'R' : 'r') : d < 0.6 ? (h < 0.5 ? 'R' : 'a') : 'a');
  }
  for (let x = 58; x <= 69; x++) if (hash(x, 1, f) < 0.4) c.set(x, 126 - Math.round(hash(x, 2, f) * 2), 'o');  // sparks
  rect(c, 56, 147, 70, 148, 'k'); rect(c, 53, 146, 57, 147, 'k'); rect(c, 61, 149, 65, 152, 'k'); rect(c, 58, 153, 68, 154, 'k');   // anvil silhouette
  rect(c, 56, 146, 70, 146, 'r');                                                                                                   // firelit anvil face
  // warm light spilling on the door posts and window glass
  recolor(c, { h: 'n', w: 'N' }, DOOR[0] - 4, 132, DOOR[0] - 1, GROUND - 1);
  recolor(c, { h: 'n', w: 'N' }, DOOR[1] + 1, 132, DOOR[1] + 4, GROUND - 1);
  recolor(c, { a: f % 2 ? 'R' : 'N' }, 20, 120, 35, 124);

  // roof: clay tiles in staggered courses, ridge on top
  piece(c, 'P', p => {
    poly(p, [[14, 38], [113, 38], [125, 103], [2, 103]], 'q');
    for (let y = 36; y <= 103; y++) for (let x = 0; x < W; x++) {
      if (p.get(x, y) === '.') continue;
      const row = Math.floor((y - 38) / 6), iy = (y - 38) % 6, ix = (x + (row % 2) * 4) % 8;
      let k = iy === 0 ? 'Q' : iy >= 5 ? 'P' : iy === 4 ? 'p' : 'q';
      if (ix === 7 && iy < 5) k = 'p';
      if (k === 'q' && hash(Math.floor((x + (row % 2) * 4) / 8), row, 5) < 0.12) k = 'p';
      p.px[y][x] = k;
    }
    rect(p, 12, 34, 115, 38, 'p'); rect(p, 12, 34, 115, 34, 'Q'); rect(p, 12, 35, 115, 35, 'q');
    rect(p, 2, 102, 125, 103, 'P');
  });
  // chimney on the right of the roof
  piece(c, 'X', p => {
    rect(p, 92, 20, 106, 62, 's');
    stones(p, 92, 20, 106, 62, { bw: 5, bh: 3, seed: 31, tone: x => cyl(x, 99.5, 8) * 0.8 + 0.2 });
    rect(p, 90, 18, 108, 21, 't'); rect(p, 90, 18, 108, 18, 'S'); rect(p, 91, 19, 107, 19, 's');
    rect(p, 94, 22, 104, 22, 'k');
  });
  // hanging sign with an anvil on it, on a bracket from the right post
  piece(c, 'K', p => {
    rect(p, 84, 108, 106, 109, 'w'); rect(p, 84, 108, 106, 108, 'h');
    for (const x of [90, 102]) rect(p, x, 110, x, 112, 'J');
    planks(p, 87, 113, 105, 125, { size: 4, seed: 9, tone: () => 1 });
  });
  piece(c, 'Y', p => {
    rect(p, 91, 116, 101, 117, 'i'); poly(p, [[88, 116], [91, 116], [91, 118]], 'i');
    rect(p, 94, 118, 98, 119, 'j'); rect(p, 92, 120, 100, 121, 'j'); rect(p, 91, 116, 101, 116, 'I');
  });
  // water barrel by the right post
  piece(c, 'K', p => {
    for (let y = 136; y <= GROUND; y++) for (let x = 99; x <= 113; x++) p.set(x, y, ['H', 'h', 'w', 'd'][cyl(x, 106.5, 7.5)]);
    for (const y of [140, 150]) for (let x = 99; x <= 113; x++) p.set(x, y, x < 104 ? 'i' : 'j');
    p.ellipse(106.5, 136, 7.5, 2.2, (dx, dy) => (dy < -0.2 ? 'h' : 'w'));
    p.ellipse(106.5, 136.3, 5.8, 1.4, () => 'J');
    p.px[GROUND][99] = p.px[GROUND][113] = '.';
  });
}

function smoke(c, f) {
  for (let i = 0; i < 5; i++) {
    const t = (f + i * 4) / 20, y = 16 - t * 18, x = 99 + t * 9 + Math.sin(t * 9) * 2, r = 2.5 + t * 4;
    puff(c, x, y, r, t < 0.5 ? 'u' : 'U', t < 0.5 ? 'U' : null);
  }
}

function frame(f) {
  const c = new Canvas(W, H);
  building(c, f);
  smoke(c, f);
  shadow(c, 64, GROUND, 60, 2.5, 'Z');
  return c;
}

writeAnim(DIR, 'idle', [0, 1, 2, 3].map(f => ({ ms: 160, canvas: frame(f) })));
