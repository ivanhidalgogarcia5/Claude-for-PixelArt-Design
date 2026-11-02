// Deer: passive stag, tan with a darker neck, pale rump and muzzle, long legs and branching antlers. See tools/quadruped.js.
// Canvas 56x60, every frame and direction, pivot at (26, 48) = under the belly.
// Anims: idle 4 (breathes, flicks an ear and tail), move 4 (walk), run 8 (flee: gallop, loop), death 5 (collapses lying down, held, play once). No attack.
// Run: node sprites/deer/generate.js   (then .\tools\build.ps1 -Sprite deer)
const { buildSprite, gait, deathFrames, gallopFrames } = require('../../tools/quadruped');

const DARK = ['A', 'N', 'N', 'D']; // darker brown neck and chest
const ANTLER = ['T', 'T', 't', 't'];

const deer = {
  name: 'deer', W: 56, H: 60, OX: 26, GY: 48,
  hipZ: 16, frontU: 5, rearU: -6, legV: 3, bend: 0.8, flex: 1, legR: [2.3, 1.2, 0.9], foot: [1.3, 1], sock: false,
  bones: { front: [5.5, 5.8, 6], rear: [6.3, 6.8, 6.6], rearHip: -2 }, // hip to hoof, for the jointed legs of the gallop
  body: { rearU: -6.5, chestU: 5, z: 18, ru: 5, rv: [4.2, 3.8], rz: [4.8, 5.2], belly: 0.2 },
  neck: { from: [6, 21], r: [3.8, 2.8], ramp: DARK },
  head: { u: 10.5, z: 29.5, ru: 3.6, rv: 3, rz: 3 },
  muzzle: { len: 5.4, drop: 2, r: [2.2, 1.3] },
  ear: { base: [-1, 2.4, 1.6], tip: [-2.6, 6.6, 3], r: [1.5, 0.6] },
  eye: [2.5, 2.1, 0.7],
  // short tail over a pale rump patch
  tail(out, { p, du, rz, limb, ball, pt, PALE }) {
    const up = p.tail || 0;
    out.push(ball(pt(-10.2 + du, 0, 20 + rz), 2, 3, 3.4, PALE, 'rump'));
    limb(out, [pt(-11.5 + du, 0, 22.5 + rz), pt(-13 + du, (p.tw || 0) * 0.6, 20.5 + rz + up * 3)], [1.3, 0.7], PALE, 'tail');
  },
  // antlers: beams sweeping back then curling forward at the top (lyre), with a brow tine and a middle tine forward,
  // so the profile shows branches instead of one stick
  extra(out, { head, limb, pt }) {
    for (const side of [-1, 1]) {
      const a = pt(head.u - 0.8, side * 1.6, head.z + 2.4), b = pt(head.u - 3, side * 3.4, head.z + 6.5);
      const c = pt(head.u - 3.6, side * 5.4, head.z + 10.5), d = pt(head.u - 1.8, side * 6.4, head.z + 13.5);
      limb(out, [a, b, c, d], [0.55, 0.5, 0.45, 0.35], ANTLER, 'antler');
      limb(out, [pt(a.u - 0.4, a.v, a.z + 1), pt(a.u + 2.6, a.v + side * 0.3, a.z + 2.4)], [0.45, 0.3], ANTLER, 'antler');
      limb(out, [b, pt(b.u + 3.2, b.v, b.z + 2.6)], [0.45, 0.3], ANTLER, 'antler');
      limb(out, [c, pt(c.u - 1.6, c.v + side * 0.4, c.z + 2.6)], [0.4, 0.3], ANTLER, 'antler');
    }
  },
};

const walk = gait(3.4, 3.4);
const anims = {
  idle: [
    [{}, 340],
    [{ breath: 1, hz: 0.4 }, 300],
    [{ breath: 2, hz: 0.4, ear: 1, tail: 1 }, 260],
    [{ breath: 1 }, 300],
  ],
  move: [
    [{ feet: walk[0], dz: 0.4, hz: 0.5, hu: 0.3 }, 170],
    [{ feet: walk[1], dz: -0.4, hz: -0.3 }, 150],
    [{ feet: walk[2], dz: 0.4, hz: 0.5, hu: 0.3 }, 170],
    [{ feet: walk[3], dz: -0.4, hz: -0.3 }, 150],
  ],
  run: gallopFrames(8, 65),
  death: deathFrames(deer),
};

buildSprite(__dirname, deer, {
  // coat: highlight / light / mid / shadow, darker neck, crease, outline
  A: 'eec684', B: 'd49e58', C: 'a8703c', D: '6e4a2e', N: 'a86c34', E: '4e3024', O: '33201a',
  // pale muzzle and rump, hooves, eye, nose, antlers, hit flash
  W: 'fff2d8', w: 'd8c09a', K: '4e3026', k: '33201e', Y: '160e12', n: '221416', T: 'c49050', t: '7e5230', Z: 'ffffff',
}, anims);
