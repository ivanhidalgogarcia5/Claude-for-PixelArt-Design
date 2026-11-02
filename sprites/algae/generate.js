// Underwater algae, 32x32 tiles, base on row 30 (the river floor). Each tag is a 4-frame sway loop.
// strand_*: zig-zag strands of alternating leaflets; tuft: a clump of long blades.
// Run: node sprites/algae/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  O: '123a2c', // outline, cooler than the reeds' so it sits under water
  d: '1f5a3e',
  g: '2e7a4a',
  l: '4c9c58',
  h: '84c06a',
});

const BASE = 30, FRAMES = 4, MS = 220;

// horizontal offset of a strand at height fraction t (0 base .. 1 tip) in frame f
const sway = (t, f, phase, amp) => Math.round(amp * Math.pow(t, 1.4) * Math.sin(2 * Math.PI * f / FRAMES + phase));

function strand(c, bx, height, f, phase, amp = 2.2, firstSide = 1) {
  let side = firstSide;
  for (let i = 0; i <= height; i++) {
    const y = BASE - i, t = i / height, x = bx + sway(t, f, phase, amp);
    c.set(x, y, i === height ? 'h' : 'g');
    if (i > 1 && i < height && i % 3 === 0) { // leaflet: angled up and out
      c.set(x + side, y, 'l');
      c.set(x + side, y - 1, 'l');
      c.set(x + 2 * side, y - 1, 'l');
      c.set(x + 2 * side, y - 2, t > 0.55 ? 'h' : 'l');
      c.set(x - side, y + 1, 'd'); // shade under the opposite leaflet
      side = -side;
    }
  }
}

function blade(c, bx, height, lean, f, phase) {
  for (let i = 0; i <= height; i++) {
    const t = i / height, y = BASE - i;
    const x = bx + Math.round(lean * t * t * height * 0.35) + sway(t, f, phase, 1.6);
    c.set(x, y, t > 0.8 ? 'h' : 'l');
    if (t < 0.45) c.set(x + (lean < 0 ? 1 : -1), y, 'g');
  }
}

function anim(draw) {
  return Array.from({ length: FRAMES }, (_, f) => {
    const c = new Canvas(32, 32);
    draw(c, f);
    c.outline('O');
    return { ms: MS, canvas: c };
  });
}

writeAnim(DIR, 'strand_a', anim((c, f) => strand(c, 16, 13, f, 0)));
writeAnim(DIR, 'strand_b', anim((c, f) => { strand(c, 11, 19, f, 0.6, 2.2, -1); strand(c, 21, 12, f, 2.0); }));
writeAnim(DIR, 'strand_c', anim((c, f) => { strand(c, 7, 14, f, 1.4); strand(c, 16, 24, f, 0, 2.6, -1); strand(c, 25, 18, f, 2.6); }));
writeAnim(DIR, 'strand_d', anim((c, f) => { strand(c, 11, 27, f, 0.3, 2.8); strand(c, 21, 21, f, 2.2, 2.4, -1); }));
writeAnim(DIR, 'tuft', anim((c, f) => {
  blade(c, 13, 11, -1.4, f, 0.5); blade(c, 19, 12, 1.3, f, 2.0);
  blade(c, 15, 15, -0.5, f, 1.2); blade(c, 17, 14, 0.6, f, 2.7);
  blade(c, 16, 18, 0.1, f, 0);
}));
