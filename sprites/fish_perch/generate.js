// Perch: olive-gold river fish with dark vertical bars and orange fins, spiky dorsal. See tools/fish.js.
// Run: node sprites/fish_perch/generate.js   (then .\tools\build.ps1 -Sprite fish_perch)
const { build } = require('../../tools/fish');
build(__dirname, {
  name: 'perch', len: 14, width: 2.2, height: 3,
  tail: [3.5, 2.6, 0.45], dorsal: [0.2, 0.65, 1.6], anal: [0.6, 0.8, 0.9], pectoral: [0.25, 2], eye: [0.1, 0.45],
  pattern: (t, th) => Math.sin(th) > -0.25 && t > 0.22 && t < 0.82 && (t * 5) % 1 < 0.3 ? ['P', 'p'] : null,
}, {
  A: 'eef09a', B: 'c4cc5a', C: '869e3c', D: '4c6a3c', P: '62783a', p: '3e5432',
  Y: 'f2eed0', y: 'c8c69e', F: 'f2904c', f: 'c0563a', K: '161a1a', O: '22302a',
});
