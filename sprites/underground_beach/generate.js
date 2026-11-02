// Underground beach block: compact damp sand on every face (the beach cube's side sand), no dry top layer. 2 variants.
// Run: node sprites/underground_beach/generate.js
const { build } = require('../../tools/underground');
build(__dirname, {
  // side sand from beach_basic_0 (L, M, G, H) plus a lighter top
  T: 'd3b785', R: 'caad7b', L: 'c4a678', M: 'ad8f64', G: '9a7a52', H: '866846',
  a: 'a88c66', b: '957a57', // dark grains
  w: 'f4ead8',              // shell bit
}, {
  spots: {
    top: [{ n: 5, stamp: ['a'] }, { n: 1, stamp: ['w'] }, { n: 2, stamp: ['b'] }],
    L: [{ n: 3, stamp: ['a'] }, { n: 1, stamp: ['w'] }],
    R: [{ n: 3, stamp: ['b'] }],
  },
});
