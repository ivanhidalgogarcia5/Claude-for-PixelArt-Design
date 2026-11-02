// Underground snow block: frozen soil on every face (the snow cube's sides), no snow cap. Unlike the game's flat
// snow-dirt_basic_0 it keeps a lit top and the ice flecks. 2 variants.
// Run: node sprites/underground_snow/generate.js
const { build } = require('../../tools/underground');
build(__dirname, {
  // frozen soil from snow_basic_0 (I, J); the snow block has no outline, so G/H = the faces
  T: '7a686b', R: '726164', L: '6b5a5e', M: '5a4a50', G: '6b5a5e', H: '5a4a50',
  i: 'd8ecfa', j: 'a6c8e6', // ice crystal light / shade
  m: '857579', n: '4a3c42', // light / dark grit
}, {
  spots: {
    top: [{ n: 2, stamp: ['i', 'j'] }, { n: 2, stamp: ['j'] }, { n: 3, stamp: ['m'] }],
    L: [{ n: 2, stamp: ['i', 'j'] }, { n: 2, stamp: ['m'] }],
    R: [{ n: 1, stamp: ['i', 'j'] }, { n: 3, stamp: ['n'] }],
  },
});
