// Small frog (side view, from the user's in-game reference), canvas 16x16, feet on row 14.
// Drawn: S, SE, E, NE, N (W, SW, NW are flips). E is the reference's side view; the others follow its size, rows and palette.
// Poses are hand-drawn grids; the other frames are made from them by moving, blinking, puffing the throat,
// flashing and turning them over (a 180 deg turn is lossless in pixel art).
// The ground shadow is its own layer ("== shadow", only where the frog is not) so the engine can drop it.
// Anims: idle 4 (rest, throat puffs, blink), move 4 (hop in place, the engine moves it),
// death 5 (hit flash, flips over, lands belly up, held; play once). N and NE show no throat, so their idle breathes instead.
// Run: node sprites/frog_small/generate.js   (then .\tools\build.ps1 -Sprite frog_small)
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const W = 16, H = 16, GROUND = 14, CX = 8;

writePalette(DIR, {
  // skin: yellow-green highlight -> teal shadow (outline is a dark teal, not black)
  A: '9ad45c', B: '54a847', C: '3a8a48', D: '25603e',
  // throat / belly: light, shadow
  Y: 'f2ee80', y: 'cfc45a',
  O: '173a2e', W: 'ffffff', x: '00000048',
});

// ---- poses (full 16x16, facing E) ----

const REST = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '.........OOO....',
  '.....OOOOAWOO...',
  '....OAAAAAAOBO..',
  '...OAABBBBBBBBO.',
  '..OABBBBBBBBBBBO',
  '..OBBCCCBBBDDDDO',
  '.OBBCBBBCBYYYYO.',
  '.OBCBBBBBCBYyO..',
  '.OCCBBBBCCOBBO..',
  '..OOOOOOOOOOOO..',
  '................',
];

// pushing off: nose up, hind legs straightening down-back to the ground
const LAUNCH = [
  '................',
  '................',
  '...........OOO..',
  '..........OAWOO.',
  '.......OOOAAAOBO',
  '.....OOAAAABBBBO',
  '....OAABBBBBBDDO',
  '...OABBBBBBBYYO.',
  '...OBBBBBBBYYyO.',
  '..OCBCCCBBYyOO..',
  '..OCCOOCCBOBO...',
  '.OCCO..OCCOBO...',
  '.OCO....OO.O....',
  'OCO.............',
  'OO..............',
  '................',
];

// in the air: body stretched flat, hind legs trailing, hands tucked
const AIR = [
  '................',
  '................',
  '................',
  '..........OOO...',
  '......OOOOAWOO..',
  '....OOAAAAAAOBO.',
  '..OOAABBBBBBBBBO',
  'OOCBBBBBBBBDDDDO',
  'OCCCCBBBBYYYYYO.',
  '.OOOOCCyYYYyOO..',
  '......OOOOOBBO..',
  '...........OO...',
  '................',
  '................',
  '................',
  '................',
];

// landing: hands down first, nose down, hind legs still coming in
const LAND = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '......OOO.......',
  '..OOOOAWOOO.....',
  '.OAAAAAAOBBOO...',
  'OCABBBBBBBBBBO..',
  'OCCBBBBBBBBBBBO.',
  '.OCCCCBBBBBDDDDO',
  '.OCCOOCCBBYYYYO.',
  '..OO..OOOOYYyBO.',
  '........OOOOBBO.',
  '................',
];

// dead, belly up (head still to the E): hind leg folded up at the back, hand sticking up at the front
const DEAD_UP = [
  '................',
  '................',
  '................',
  '................',
  '.OO.............',
  '.OBO............',
  '..OBO.......OO..',
  '..OCO......OBO..',
  '..OCO......OBO..',
  '..OCOOOOOOOOBO..',
  '..OBYYYYYYYYBO..',
  '.OBYYYYYYYYYyBO.',
  'OBByyyyyyyyyBDDO',
  '.OCCBBBBBBBBDDO.',
  '..OOOOOOOOOOOO..',
  '................',
];

// legs sag over to the sides (held)
const DEAD = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  'OO..............',
  'OBO..........OO.',
  '.OCO........OBO.',
  '..OCOOOOOOOOBO..',
  '..OBYYYYYYYYBO..',
  '.OBYYYYYYYYYyBO.',
  'OBByyyyyyyyyBDDO',
  '.OCCBBBBBBBBDDO.',
  '..OOOOOOOOOOOO..',
  '................',
];

// ---- other directions: rest poses (eyes, mouth and throat in the same rows as E) ----

// facing the viewer: both eyes on top with a glint, wide mouth, throat between the hands, thighs at the sides
const S_REST = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '...OO......OO...',
  '..OWAOOOOOOWAO..',
  '..OOOAAAAABOOO..',
  '.OAABBBBBBBBBCO.',
  'OAABBBBBBBBBBCCO',
  'OABDDDDDDDDDDBCO',
  'OBCBBYYYYYYBBCDO',
  'OBCOBBYYYyBBOCDO',
  '.OCOBBOOOOBBOCO.',
  '..OOOOOOOOOOOO..',
  '................',
];

// three-quarter front: near eye (right) and far eye, mouth across the front, throat, both hands
const SE_REST = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '.......OO..OO...',
  '....OOOWAOOWAO..',
  '...OAAAOOAAOOBO.',
  '..OAABBBBBBBBBBO',
  '.OABBBBBBBBBBBCO',
  '.OBCCCBDDDDDDDDO',
  'OBCBBBCBYYYYYYCO',
  'OBCBBBBCBYYYyBDO',
  '.OCCBBBCCOBOOBBO',
  '..OOOOOOOOOOOOO.',
  '................',
];

// three-quarter back: head up and to the right, eye bumps from behind, spotted back, thighs low
const NE_REST = [
  '................',
  '................',
  '................',
  '................',
  '.......OOO......',
  '......OAABO.OOO.',
  '....OOOABBOOABO.',
  '...OAAAAABBBBCO.',
  '..OAABBBBBBBBCCO',
  '.OAABCBBBBBBCCDO',
  '.OABBBBBBBBBCCDO',
  'OBBCCBBBBBCCDDO.',
  'OBCBBCBBBCBBCDO.',
  '.OCCCOCCCOCCDDO.',
  '..OOOOOOOOOOOO..',
  '................',
];

// from behind: eye bumps, spotted back, thighs at the sides
const N_REST = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '...OO......OO...',
  '..OAAOOOOOOABO..',
  '..OABAAAAABBCO..',
  '.OAABBBBBBBBBCO.',
  'OAABCBBBBBCBBCCO',
  'OABBBBBBBBBBBCDO',
  'OBCCBBBCBBBBCCDO',
  'OBBBCBBBBBBCBCDO',
  '.OCCCBBBBBBCCDO.',
  '..OOOOOOOOOOOO..',
  '................',
];

// belly up seen from the front or back: hind legs up at the sides, hands up in the middle
const BELLY = [
  '.OBYYYYYYYYYYBO.',
  'OBYYYYYYYYYYyyBO',
  'OBByyyyyyyyyyBDO',
  '.OCCBBBBBBBBBDO.',
  '..OOOOOOOOOOOO..',
  '................',
];
const S_DEAD_UP = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.OO..........OO.',
  '.OBO........OBO.',
  '..OCO.O..O.OCO..',
  '..OCOOBOOBOOCO..',
  ...BELLY,
];
const S_DEAD = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  'OO............OO',
  'OCOOO.O..O.OOOCO',
  ...BELLY,
];

// legs under the body while it pushes off (body 2 rows up) and while it is in the air (body 3 rows up)
const LEGS = {
  S: { launch: { 13: '.OCO........OCO.', 14: '.OOO........OOO.' }, air: { 12: 'OCO..........OCO', 13: 'OO............OO' } },
  SE: { launch: { 13: 'OCO..OCO........', 14: 'OO...OO.........' }, air: { 12: 'OCOOCO..........', 13: 'OO.OO...........' } },
};
LEGS.N = LEGS.S;
LEGS.NE = LEGS.SE;

// ---- grid ops ----

const grid = rows => rows.map(r => [...r]);
const text = g => g.map(r => r.join(''));
const map = (g, f) => g.map((r, y) => r.map((c, x) => f(c, x, y)));
const rowsOver = (g, rows) => map(g, (c, x, y) => (rows[y] && rows[y][x] !== '.' ? rows[y][x] : c));
const shift = (g, dx, dy) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => g[y - dy]?.[x - dx] ?? '.'));
const rot180 = g => g.slice().reverse().map(r => r.slice().reverse());
// move the drawn part so its bottom sits on `bottom` and it stays centred on CX
function fit(g, bottom = GROUND) {
  let x0 = W, x1 = -1, y1 = -1;
  g.forEach((r, y) => r.forEach((c, x) => { if (c !== '.') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }));
  return shift(g, Math.round(CX - (x0 + x1 + 1) / 2), bottom - y1);
}
const squash = g => fit([...g.slice(0, 9), ...g.slice(10), [...'.'.repeat(W)]]); // one body row shorter
const stretch = g => [...g.slice(1, 10), g[9], ...g.slice(10)];                // one body row taller
// hit flash: everything inside the outline goes white
const flash = g => map(g, c => (c === '.' || c === 'O' ? c : 'W'));
// E: the eye (rows 5-7, cols 8-12) closes into a curved lid; elsewhere the glint goes and the pupils stay as the lid line
function blinkE(g) {
  const eye = REST.slice(5, 8).map(r => r.slice(8, 13)), lid = ['.OOO.', 'OAAAO', 'AOOOB'];
  return map(g, (c, x, y) => (y >= 5 && y < 8 && x >= 8 && x < 13 && eye[y - 5][x - 8] !== '.' ? lid[y - 5][x - 8] : c));
}
const blinkGlint = g => map(g, (c, x, y) => (y >= 5 && y < 8 && c === 'W' ? 'A' : c));

// soft ground shadow on rows 14-15 (only shows where the frog is not), narrower the higher it is
function frame(g, ms, air = 0) {
  const c = new Canvas(W, H); c.px = grid(text(g));
  const sh = new Canvas(W, H), rx = Math.max(3.5, 6 - air * 0.6);
  for (let y = GROUND; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x + 0.5 - CX) / rx, dy = (y + 0.5 - GROUND - 0.5) / 1.2;
    if (dx * dx + dy * dy <= 1 && c.get(x, y) === '.') sh.set(x, y, 'x');
  }
  return { ms, canvas: c, layers: { shadow: sh } };
}

// ---- directions ----

// throat puff: rows replaced at half and full swell (null = throat not visible: the body breathes up instead)
const DIRS = {
  e: {
    rest: REST, blink: blinkE,
    puff: [{ 12: '.OBCBBBBBCBYYyO.' }, { 11: '.OBBCBBBCBYYYYYO', 12: '.OBCBBBBBCYYYYyO', 13: '.OCCBBBBCCOByyO.' }],
    launch: grid(LAUNCH), air: fit(grid(AIR), GROUND - 3), land: grid(LAND), deadUp: DEAD_UP, dead: DEAD,
  },
  s: {
    rest: S_REST, blink: blinkGlint, legs: LEGS.S, deadUp: S_DEAD_UP, dead: S_DEAD,
    puff: [{ 12: 'OBCOBYYYYyyBOCDO' }, { 11: 'OBCBYYYYYYYYBCDO', 12: 'OBCOYYYYYYyyOCDO', 13: '.OCOBYYyyyyBOCO.' }],
  },
  se: {
    rest: SE_REST, blink: blinkGlint, legs: LEGS.SE, deadUp: DEAD_UP, dead: DEAD,
    puff: [{ 12: 'OBCBBBBCYYYYyyDO' }, { 12: 'OBCBBBBCYYYYYyyO', 13: '.OCCBBBCCOYYyyBO' }],
  },
  ne: { rest: NE_REST, blink: blinkGlint, legs: LEGS.NE, deadUp: DEAD_UP, dead: DEAD },
  n: { rest: N_REST, blink: blinkGlint, legs: LEGS.N, deadUp: S_DEAD_UP, dead: S_DEAD },
};

for (const [dir, d] of Object.entries(DIRS)) {
  const rest = grid(d.rest);
  const launch = d.launch || rowsOver(shift(stretch(rest), 0, -2), d.legs.launch);
  const air = d.air || rowsOver(shift(rest, 0, -3), d.legs.air);
  const anims = {
    idle: d.puff
      ? [
        frame(rest, 1200),                         // sit still
        frame(rowsOver(rest, d.puff[0]), 120),
        frame(rowsOver(rest, d.puff[1]), 300),     // throat full
        frame(d.blink(rest), 140),                 // blink as it empties
      ]
      : [
        frame(rest, 1200),
        frame(stretch(rest), 140),                 // breathes in
        frame(stretch(rest), 300),
        frame(squash(rest), 140),                  // and out
      ],
    move: [
      frame(squash(rest), 100),                    // crouch
      frame(launch, 70),                           // push off
      frame(air, 140, 3),                          // in the air
      frame(d.land || rest, 100),                  // lands, legs coming in
    ],
    death: [
      frame(flash(rest), 80),                                   // hit
      frame(shift(d.blink(rest), 0, -2), 100, 2),               // jolts up, eyes shut
      frame(fit(rot180(d.blink(rest)), GROUND - 2), 110, 2),    // tumbles over, still in the air
      frame(grid(d.deadUp), 140),                               // lands belly up, legs in the air
      frame(grid(d.dead), 900),                                 // legs sag, held
    ],
  };
  for (const [anim, frames] of Object.entries(anims)) writeAnim(DIR, `${anim}_${dir}`, frames);
}
console.log('ok');
