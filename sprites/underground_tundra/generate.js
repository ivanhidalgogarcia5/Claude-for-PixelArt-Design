// Underground tundra block: permafrost, the tundra cube's peat with grey stones and ice lenses, no moss. 2 variants.
// Run: node sprites/underground_tundra/generate.js
const { build } = require('../../tools/underground');
build(__dirname, {
  // peat from tundra_basic_0 (K, L, outlines I/J -> G, H) plus a lighter top
  T: '7a5747', R: '725141', L: '6a4c3c', M: '573e33', G: '47322b', H: '3a2925',
  s: '7b7a82', t: '65646d', // stone light / shadow
  i: 'a9bdd6',              // ice lens
  m: '846050',              // light peat fleck
}, {
  spots: {
    top: [{ n: 2, stamp: ['st'] }, { n: 1, stamp: ['ii'] }, { n: 3, stamp: ['m'] }],
    L: [{ n: 2, stamp: ['s', 't'] }, { n: 1, stamp: ['ii'] }, { n: 1, stamp: ['m'] }],
    R: [{ n: 1, stamp: ['st'] }, { n: 1, stamp: ['i'] }, { n: 2, stamp: ['t'] }],
  },
});
