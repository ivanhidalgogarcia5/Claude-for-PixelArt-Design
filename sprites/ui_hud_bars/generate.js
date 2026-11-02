// Run: node generate.js. One tag per bar, static and <bar>_anim: layer "main" is the empty bar, layer "fill" the full fill to crop.
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const { T, MS, PAL, BARS, STRIP, drawFill, drawStrip, drawPlate } = require('../../tools/hud');

const W = STRIP.w + 10, H = STRIP.h + 8, OX = 5, OY = 4;

function frame(bar, t) {
  const main = new Canvas(W, H), fill = new Canvas(W, H);
  drawPlate(main, 0, 0, W, H);
  drawStrip(main, OX, OY, bar, t);
  drawFill(fill, OX, OY, bar, t);
  return { ms: t === null ? 100 : MS, canvas: main, layers: { fill } };
}

writePalette(__dirname, PAL);
for (const bar of BARS) {
  writeAnim(__dirname, bar, [frame(bar, null)]);
  writeAnim(__dirname, `${bar}_anim`, Array.from({ length: T }, (_, t) => frame(bar, t)));
}
