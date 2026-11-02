// Cow: passive, black-and-white (Holstein) with a pink muzzle and udder, short legs, heavy barrel body, small horns and
// sideways ears, a long tail with a black tuft. See tools/quadruped.js.
// Canvas 46x44, every frame and direction, pivot at (OX, GY) = under the belly.
// Anims: idle 4 (breathes, flicks an ear, swishes the tail), walk 4, eat 4 (grazing loop: head down, tears, chews),
// run 4 (a heavy, slow trot: big body bob, short reach, longer frames than a deer's gallop), death 5 (held, play once).
// Run: node sprites/cow/generate.js   (then .\tools\build.ps1 -Sprite cow)
const { buildSprite, gait, deathFrames } = require('../../tools/quadruped');

const HORN = ['T', 'T', 't', 't'], TUFT = ['I', 'J', 'J', 'J'];
const inBlob = (u, v, z, [cu, cv, cz, ru, rv, rz]) => ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2 + ((z - cz) / rz) ** 2 < 1;
// black patches on the body (u from the rump -15 to the chest +12, v to its right, z up), different on each side
const SPOTS = [
  [-9, 4, 16, 4.5, 4, 4.5], [1.5, 5, 13.5, 3.5, 3, 3.5], [-2, -5, 17, 5, 3, 4], [-12, -4, 12, 3, 4, 4], [8, -3, 18, 3, 4, 4],
  [-5, 0, 20, 2.5, 3, 2], [6, 5, 17, 2.5, 2, 2],
];

const cow = {
  name: 'cow', W: 46, H: 44, OX: 21, GY: 30,
  hipZ: 11, frontU: 6.5, rearU: -8, legV: 3.4, bend: 0.5, flex: 0.8, legR: [2.8, 1.7, 1.3], foot: [1.9, 1.6, 1.6], sock: false, // big dark hooves
  body: { rearU: -8.5, chestU: 6.5, z: 14.5, ru: 6, rv: [5.4, 5.2], rz: [5.8, 5.8], belly: 0.5 },
  neck: { from: [8, 16], r: [4.4, 3.4] },
  head: { u: 14, z: 19, ru: 3.6, rv: 3, rz: 3 },
  muzzle: { len: 4.4, drop: 2, r: [2.5, 2.2] },
  ear: { base: [-1.2, 2.2, 1], tip: [-1.6, 5.2, 0.6], r: [1.3, 0.7] },
  eye: [1.2, 2.6, 0.9],
  patchRamp: ['H', 'I', 'J', 'J'],
  patches(g, u, v, z) {
    if (g === 'ear') return true;
    if (g === 'head') return u < -1.4 || (Math.abs(v) > 1.6 && u < -0.3 && z > -0.8); // black poll and cheeks, white blaze
    if (g === 'neck') return v < -0.5 && z > 15;
    return SPOTS.some(s => inBlob(u, v, z, s));
  },
  // udder under the rear belly, and a long tail hanging from the tailhead with a dark tuft; tw swings it sideways
  tail(out, { p, du, rz, limb, ball, pt, PALE }) {
    out.push(ball(pt(-4.5 + du, 0, 7.5 + rz), 2.2, 2, 1.6, PALE, 'udder'));
    const up = p.tail || 0, tw = p.tw || 0;
    const a = pt(-14 + du, 0, 18 + rz), b = pt(-15.2 + du - up * 2, tw * 0.6, 13 + rz + up * 3), c = pt(-15 + du - up * 4.5, tw * 1.5, 8 + rz + up * 6);
    limb(out, [a, b, c], [0.8, 0.6, 0.55], ['B', 'C', 'D', 'D'], 'tail');
    out.push(ball(pt(c.u, c.v, c.z - 0.8), 1, 1, 1.5, TUFT, 'tail'));
  },
  // short cream horns curving out and up above the ears
  extra(out, { hp, limb }) {
    for (const side of [-1, 1]) limb(out, [hp(-0.8, side * 1.6, 2.3), hp(-0.6, side * 3.3, 2.9), hp(0.4, side * 3.9, 3.8)], [0.65, 0.5, 0.35], HORN, 'horn');
  },
};

const walk = gait(3, 2.6);
const trot = gait(4.2, 3.6);
// grazing: head down at the grass, muzzle pointing at the ground
const graze = { hz: -14, hu: 3.5, pitch: 60 };
const anims = {
  idle: [
    [{ tw: -0.3 }, 400],
    [{ breath: 1, hz: -0.3, tw: 0.4 }, 360],
    [{ breath: 2, hz: -0.3, ear: 1, tw: 1 }, 320],
    [{ breath: 1, tw: 0.3 }, 360],
  ],
  walk: [
    [{ feet: walk[0], dz: 0.3, hz: -0.4, hu: 0.3, tw: 0.5 }, 220],
    [{ feet: walk[1], dz: -0.3, hz: -1, tw: 0 }, 200],
    [{ feet: walk[2], dz: 0.3, hz: -0.4, hu: 0.3, tw: -0.5 }, 220],
    [{ feet: walk[3], dz: -0.3, hz: -1, tw: 0 }, 200],
  ],
  eat: [
    [{ ...graze, tw: 0.4 }, 300],
    [{ ...graze, hz: -13, pitch: 50, mouth: 0.3 }, 160], // tears the grass
    [{ ...graze, mouth: 0.2, tw: -0.3 }, 220], // chews
    [{ ...graze, ear: 1 }, 260],
  ],
  // slow, lumbering trot: diagonal legs in pairs, the whole barrel rises and drops, head nods low
  run: [
    [{ feet: trot[0], dz: 1, cz: 0.4, hz: -1.2, hu: 1, tail: 0.5, tw: 0.3 }, 140],
    [{ feet: trot[1], dz: -0.6, cz: -0.3, hz: -2.4, hu: 1.3, tail: 0.3 }, 120],
    [{ feet: trot[2], dz: 1, rz: 0.4, hz: -1.2, hu: 1, tail: 0.5, tw: -0.3 }, 140],
    [{ feet: trot[3], dz: -0.6, rz: -0.3, hz: -2.4, hu: 1.3, tail: 0.3 }, 120],
  ],
  death: deathFrames(cow),
};

buildSprite(__dirname, cow, {
  // white coat: highlight / light / mid / shadow (cool), crease, outline
  A: 'fffaf0', B: 'e8dfd0', C: 'd2c8ba', D: 'a69cab', E: '6e6474', O: '1e1418',
  // black patches: light / mid / dark, warm
  H: '57484c', I: '3e3236', J: '2c2226',
  // pink muzzle and udder, hooves, eye, nostrils, mouth, horns, hit flash
  W: 'f4b4ac', w: 'd08480', K: '8a6450', k: '5a3e34', Y: '120a0e', n: '8c4650', R: 'b85868', T: 'f0e2c0', t: 'b49c74', Z: 'ffffff',
}, anims);
