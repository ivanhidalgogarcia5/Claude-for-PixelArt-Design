// Shared palette + helpers for tundra version C ("lichen and permafrost", arctic summer).
// Required by the generate.js of tundra_c_terrain, tundra_c_trees and tundra_c_props.
const { hash } = require('../../tools/pixgen');

const PAL = {
  // moss carpet (sage / grey-green, shadows lean teal, highlights lean yellow)
  '1': '27342f', a: '3a4a43', b: '4e6256', c: '647767', d: '7d8e78', e: '9aa78c',
  // reindeer lichen (pale mint-grey)
  f: '85988f', g: 'a6b8a8', h: 'c9d7c4',
  // peat
  i: '2a211e', j: '3d312b', k: '524238', l: '6c5949',
  // slate / permafrost / rock
  m: '2c2f38', n: '505664', o: '707785', p: '9097a2', q: 'b2b8c0', '5': 'd2d6da',
  // ice / leftover snow
  r: '7c9cb2', s: 'a7c3d1', t: 'd2e1ea', u: 'f1f6f8',
  // accents: crustose lichen, poppy, saxifrage, crowberry, cotton grass
  v: 'b8692a', w: 'e09a3a', x: 'f2d55c', y: 'a83c6c', z: 'e26c9e',
  A: '232646', B: '3a4677', C: '7a8bc0', D: 'f7f6ec', E: 'cfd0c4',
  // spruce needles (dark teal-green)
  F: '16282a', G: '1f3a3a', H: '2a504b', I: '3b675c', J: '578070',
  // dwarf willow leaves (yellow-green) and outline
  O: '283020', K: '465530', L: '6b7d3e', M: '96a553', N: 'c0c57a',
  // silver weathered wood
  Q: '6f6c6c', R: '9a968f', S: 'c6c2b6',
  // bark
  T: '261d1b', U: '4a3830', V: '6d5545', W: '8c6f58',
  // sedge / tussock grass
  '2': '56634a', '3': '83905e', '4': 'b1b67e',
  // bone
  '6': 'efe9d6', '7': 'c9bfa4', '8': '948a74', '9': '554d42',
  // translucent ground shadow
  X: '1a24206e',
};

// is (x, y) inside the 32x16 top diamond of a block, with `m` px of margin
const inDiamond = (x, y, m = 0) => Math.abs(x + 0.5 - 16) / 16 + Math.abs(y + 0.5 - 8) / 8 <= 1 - m / 8;

// flattened blob with a gently wavy edge; calls f(x, y, dx, dy) for every pixel inside (dx, dy normalised)
function blob(c, cx, cy, rx, ry, seed, f, bump = 0.18) {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, an = Math.atan2(dy, dx);
    const lim = 1 + bump * (Math.sin(3 * an + seed) + 0.6 * Math.sin(5 * an + seed * 2.3)) / 1.6;
    if (Math.sqrt(dx * dx + dy * dy) <= lim) f(x, y, dx, dy);
  }
}

module.exports = { PAL, inDiamond, blob, hash };
