// Minnow: tiny bright silver fish with a near-black back (silver, not blue, so it shows on blue water), for schools in rivers and the sea shore. See tools/fish.js.
// Run: node sprites/fish_minnow/generate.js   (then .\tools\build.ps1 -Sprite fish_minnow)
const { build } = require('../../tools/fish');
build(__dirname, {
  name: 'minnow', len: 10, width: 1.4, height: 1.9,
  tail: [2.5, 1.7, 0.45], dorsal: [0.4, 0.55, 1], pectoral: [0.25, 1.3], eye: [0.1, 0.35],
  pattern: (t, th) => Math.sin(th) > 0.7 && t > 0.1 ? ['P', 'p'] : null,
}, {
  A: 'ffffff', B: 'd6dee4', C: '9aa8b4', D: '5e6c7c', P: '34405a', p: '222a40',
  Y: 'ffffff', y: 'cfd6dc', F: 'dce4ea', f: '9aa8b4', K: '10141e', O: '1a2030',
});
