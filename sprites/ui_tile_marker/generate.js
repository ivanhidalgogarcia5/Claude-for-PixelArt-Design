// Tile selection marker: a top-down 16x16 texture (one tile) that the engine lays on the ground quad of the hovered
// cell, so it follows the camera's rotation. 16 texels per side like the terrain's top faces, so each marker pixel is
// as big as a grass pixel. Static and quiet, in the game's own selection style (the inventory cursor and the hotbar's
// selected slot): L-shaped corners with a cream outer line over a gold inner line, which reads as a slightly raised
// brass rim, a translucent dark-brown outline and a soft shadow on the inside, and a faint cream edge across the gaps so
// the whole cell reads. The centre stays clear. The bevel is the same on every side because the texture turns with the
// camera. Unlit; use point filtering.
// Frames: pulse 1 only (the name matches the game's Resources/TileMarker/ui_tile_marker_pulse_1.png).
// Run: node sprites/ui_tile_marker/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;
const N = 16, ARM = 4; // corner arms, corner included

writePalette(DIR, {
  // cursor cream / gold (ui_inventory cu0, cu1), the shared outline colour made translucent
  W: 'fff7d6', G: 'f6c046', k: '2e1d1590',
  // soft shadow inside the corners, faint cream edge between them
  s: '1c103024', F: 'fff7d640',
});

const mirror = (c, x, y, k) => { c.set(x, y, k); c.set(N - 1 - x, y, k); c.set(x, N - 1 - y, k); c.set(N - 1 - x, N - 1 - y, k); };
const ring = (x, y) => Math.min(x, y, N - 1 - x, N - 1 - y);

// corners: cream on the cell edge, gold one texel inside, outline around both
const line = new Canvas(N, N);
for (let i = 0; i < ARM; i++) { mirror(line, i, 0, 'W'); mirror(line, 0, i, 'W'); }
for (let i = 1; i < ARM; i++) { mirror(line, i, 1, 'G'); mirror(line, 1, i, 'G'); }
line.outline('k');

const c = new Canvas(N, N);
for (let i = ARM + 1; i < N - ARM - 1; i++) { mirror(c, i, 0, 'F'); mirror(c, 0, i, 'F'); }
const touches = (x, y) => [[-1, 0], [0, -1], [1, 0], [0, 1]].some(([i, j]) => line.get(x + i, y + j) !== '.');
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  if (line.get(x, y) !== '.') c.set(x, y, line.get(x, y));
  else if (c.get(x, y) === '.' && ring(x, y) > 0 && touches(x, y)) c.set(x, y, 's');
}

writeAnim(DIR, 'pulse', [{ ms: 500, canvas: c }]);
