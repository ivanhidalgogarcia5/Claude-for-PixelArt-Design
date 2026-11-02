// Underground taiga block: the taiga cube's red-brown subsoil with gravel, no moss or dark humus band. 2 variants.
// Run: node sprites/underground_taiga/generate.js
const { build } = require('../../tools/underground');
build(__dirname, {
  // subsoil from taiga_basic_0 (M, O, outlines H/I -> G, H) plus a lighter top
  T: '825341', R: '7a4d3c', L: '74493a', M: '613c31', G: '45302a', H: '3a2723',
  p: '8a5d46',              // light soil fleck
  g: '8d8780', h: '76716c', // gravel light / shadow
  d: '5a3a2f',              // dark clod
}, {
  spots: {
    top: [{ n: 3, stamp: ['gh'] }, { n: 3, stamp: ['p'] }, { n: 2, stamp: ['d'] }],
    L: [{ n: 2, stamp: ['gh'] }, { n: 2, stamp: ['p'] }],
    R: [{ n: 2, stamp: ['h'] }, { n: 2, stamp: ['p'] }, { n: 1, stamp: ['d'] }],
  },
});
