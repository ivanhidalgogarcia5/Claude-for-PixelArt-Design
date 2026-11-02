// Underground forest block: the forest cube's soil (palette of sprites/forest_ground) on every face, no grass. 2 variants.
// Run: node sprites/underground_forest/generate.js
const { build } = require('../../tools/underground');
build(__dirname, {
  // soil ramp from sprites/forest_ground (I, J, G, H) plus a lighter top lit from above
  T: '7a4d3c', R: '724838', L: '6a4238', M: '5f3c33', G: '53332b', H: '472c26',
  d: '53332b', e: '4d2f28', // darker clods
  p: '9a8678', q: '7d6a5e', // pebble light / shadow
  r: '8a6046',              // old root fibre
}, {
  spots: {
    top: [{ n: 2, stamp: ['pq'] }, { n: 4, stamp: ['d'] }, { n: 1, stamp: ['rr.', '..r'] }],
    L: [{ n: 1, stamp: ['pq'] }, { n: 3, stamp: ['d'] }, { n: 1, stamp: ['r.', '.r'] }],
    R: [{ n: 1, stamp: ['p', 'q'] }, { n: 3, stamp: ['e'] }],
  },
});
