// Run: node generate.js. Whole top-left HUD on one plate, minimap on top and the bars below at the map's width:
// tags chrome(_anim) for the game (layer "fill" = every bar full, crop it per value), demo(_anim) with sample values and map.
// layout.json gives the engine each fill rect and the map window.
const fs = require('fs');
const path = require('path');
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const { T, MS, PAL, BARS, STRIP, fillWidth, drawFill, drawStrip, drawPlate, drawMapFrame, drawMap } = require('../../tools/hud');

const HOLE = { w: 128, h: 72 }, MAP_W = HOLE.w + 4, MAP_H = HOLE.h + 4, LEN = MAP_W;
const PITCH = STRIP.h + 1, PAD = 5, GAP = 3;
const W = PAD + MAP_W + PAD, H = PAD - 1 + MAP_H + GAP + PITCH * BARS.length - 1 + 4;
const MX = PAD, MY = PAD - 1, X0 = PAD, Y0 = MY + MAP_H + GAP;
const SAMPLE = { health: 0.82, mana: 0.6, stamina: 0.92, hunger: 0.5, level: 0.38 };

function frame(t, demo) {
  const c = new Canvas(W, H), fill = new Canvas(W, H);
  drawPlate(c, 0, 0, W, H);
  BARS.forEach((bar, i) => {
    drawStrip(c, X0, Y0 + i * PITCH, bar, t, LEN);
    drawFill(demo ? c : fill, X0, Y0 + i * PITCH, bar, t, demo ? SAMPLE[bar] : 1, LEN);
  });
  drawMapFrame(c, MX, MY, MAP_W, MAP_H, t);
  if (demo) {
    const top = new Canvas(W, H);
    drawMapFrame(top, MX, MY, MAP_W, MAP_H, t);
    drawMap(c, MX + 2, MY + 2, HOLE.w, HOLE.h, t);
    c.stamp(0, 0, top.rows());
  }
  return { ms: t === null ? 100 : MS, canvas: c, layers: { fill } };
}

writePalette(__dirname, PAL);
writeAnim(__dirname, 'chrome', [frame(null, false)]);
writeAnim(__dirname, 'chrome_anim', Array.from({ length: T }, (_, t) => frame(t, false)));
writeAnim(__dirname, 'demo', [frame(null, true)]);
writeAnim(__dirname, 'demo_anim', Array.from({ length: T }, (_, t) => frame(t, true)));

const { x: fx, y: fy, h: fh } = STRIP.fill;
fs.writeFileSync(path.join(__dirname, 'layout.json'), JSON.stringify({
  size: { w: W, h: H },
  fills: Object.fromEntries(BARS.map((bar, i) => [bar, { x: X0 + fx, y: Y0 + i * PITCH + fy, w: fillWidth(LEN), h: fh }])),
  map: { x: MX + 2, y: MY + 2, w: HOLE.w, h: HOLE.h },
}, null, 2) + '\n');
