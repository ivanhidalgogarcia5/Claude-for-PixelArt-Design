// Underground meadow block: the meadow cube's brown soil on every face, no grass. 2 variants.
// Run: node sprites/underground_meadow/generate.js
const { build } = require('../../tools/underground');
build(__dirname, {
  // soil ramp from meadow_basic_0 (L, M, G, H) plus a lighter top lit from above
  T: '86553f', R: '7d4f3c', L: '75483d', M: '6a4137', G: '5d3930', H: '50312a',
  d: '5d3930', e: '573530', // darker clods
  p: '9a8678', q: '7d6a5e', // pebble light / shadow
}, {
  spots: {
    top: [{ n: 2, stamp: ['pq'] }, { n: 4, stamp: ['d'] }, { n: 2, stamp: ['dd'] }],
    L: [{ n: 1, stamp: ['pq'] }, { n: 3, stamp: ['d'] }],
    R: [{ n: 1, stamp: ['p', 'q'] }, { n: 3, stamp: ['e'] }],
  },
});
