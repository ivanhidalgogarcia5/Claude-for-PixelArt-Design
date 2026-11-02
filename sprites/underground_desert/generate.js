// Underground desert block: layered orange sandstone on every face (the desert cube's sides), no loose sand top. 2 variants.
// Run: node sprites/underground_desert/generate.js
const { build } = require('../../tools/underground');
const { hash } = require('../../tools/pixgen');
build(__dirname, {
  // sandstone halfway between desert_basic_0's orange sides and beach_basic_0's sand (L, M, G, H), lighter top
  T: 'd9a86f', R: 'd19e66', L: 'cc9661', M: 'b37f50', G: 'a16c44', H: '8a5b39',
  k: 'd8a46d', l: 'c08b5a', // strata on the left / right face
  c: 'c49058',              // grains on the top
}, {
  // strata run parallel to the faces' top edge, like the game block; the upper one is broken
  extra(c, v, part) {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const p = part(x, y); if (p !== 'L' && p !== 'R') continue;
      const off = y - (8 + Math.floor((x < 16 ? x : 31 - x) / 2));
      if (off === 11 || off === 16 - v || (off === 5 + v && hash(x, y, v) > 0.35)) c.set(x, y, p === 'L' ? 'k' : 'l');
    }
  },
  spots: { top: [{ n: 5, stamp: ['c'] }, { n: 1, stamp: ['cc'] }] },
});
