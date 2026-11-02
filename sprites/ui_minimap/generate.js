// Run: node generate.js. Rectangular minimap frame with a transparent 128x72 window at (6, 6); demo tags show sample terrain.
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const { T, MS, PAL, drawPlate, drawMapFrame, drawMap } = require('../../tools/hud');

const HOLE = { w: 128, h: 72 }, W = HOLE.w + 12, H = HOLE.h + 12, RX = 4, RY = 4;

function frame(t, demo) {
  const c = new Canvas(W, H);
  drawPlate(c, 0, 0, W, H);
  // the window ring clears its hole, so for the demo terrain goes in after it and the ring's tab/brackets on top
  drawMapFrame(c, RX, RY, HOLE.w + 4, HOLE.h + 4, t);
  if (demo) {
    const top = new Canvas(W, H);
    drawMapFrame(top, RX, RY, HOLE.w + 4, HOLE.h + 4, t);
    drawMap(c, RX + 2, RY + 2, HOLE.w, HOLE.h, t);
    c.stamp(0, 0, top.rows());
  }
  return { ms: t === null ? 100 : MS, canvas: c };
}

writePalette(__dirname, PAL);
writeAnim(__dirname, 'frame', [frame(null, false)]);
writeAnim(__dirname, 'frame_anim', Array.from({ length: T }, (_, t) => frame(t, false)));
writeAnim(__dirname, 'demo', [frame(null, true)]);
writeAnim(__dirname, 'demo_anim', Array.from({ length: T }, (_, t) => frame(t, true)));
