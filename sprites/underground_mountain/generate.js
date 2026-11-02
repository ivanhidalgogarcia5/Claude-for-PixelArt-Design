// Underground mountain block: unweathered bedrock on every face (darker than the sunlit surface stone). 2 variants.
// Run: node sprites/underground_mountain/generate.js
const { build } = require('../../tools/underground');
build(__dirname, {
  // stone from mountain_basic_0 (L, M, outlines I/J -> G, H) plus a top a step under the weathered surface
  T: '7c8597', R: '747d8f', L: '6a7284', M: '565e70', G: '454c5c', H: '3a404e',
  n: '7c8496', p: '525a6b', // left face: light fleck / crack
  m: '646c7e', o: '434a5a', // right face: light fleck / crack
  c: '646c7e', s: '8e98a8', // top: crack / mica fleck
}, {
  spots: {
    top: [{ n: 2, stamp: ['c.', '.c'] }, { n: 1, stamp: ['cc'] }, { n: 3, stamp: ['s'] }],
    L: [{ n: 2, stamp: ['n', 'p'] }, { n: 1, stamp: ['pp', '.p'] }],
    R: [{ n: 2, stamp: ['m'] }, { n: 2, stamp: ['oo'] }],
  },
});
