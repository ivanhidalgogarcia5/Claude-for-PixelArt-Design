// Underground swamp block: dark wet peat (the swamp cube's sides, sprites/swamp_ground) on every face, no moss. 2 variants.
// Run: node sprites/underground_swamp/generate.js
const { build } = require('../../tools/underground');
build(__dirname, {
  // peat ramp from sprites/swamp_ground (I, J, G, H) plus a lighter top lit from above
  T: '55463a', R: '4e4034', L: '4a3c2e', M: '3f3228', G: '2c241e', H: '251e1a',
  d: '362c22', e: '30271f', // darker clods
  r: '6a5a3c', f: '5e5034', // half-rotted plant fibres
  q: '2a3a32',              // wet seep
}, {
  spots: {
    top: [{ n: 3, stamp: ['d'] }, { n: 2, stamp: ['rr.', '..r'] }, { n: 1, stamp: ['qq'] }],
    L: [{ n: 3, stamp: ['d'] }, { n: 2, stamp: ['r.', '.r'] }, { n: 1, stamp: ['q', 'q'] }],
    R: [{ n: 3, stamp: ['e'] }, { n: 2, stamp: ['.f', 'f.'] }],
  },
});
