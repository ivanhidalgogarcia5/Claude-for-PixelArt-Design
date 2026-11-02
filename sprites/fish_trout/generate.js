// Trout: slim silver-green fish with a pink stripe along the side and dark freckles on the back. See tools/fish.js.
// Run: node sprites/fish_trout/generate.js   (then .\tools\build.ps1 -Sprite fish_trout)
const { build } = require('../../tools/fish');
const { hash } = require('../../tools/pixgen');
build(__dirname, {
  name: 'trout', len: 16, width: 2.1, height: 2.9,
  tail: [3.5, 2.5, 0.35], dorsal: [0.32, 0.52, 1.3], anal: [0.65, 0.8, 0.8], pectoral: [0.22, 2], eye: [0.08, 0.4],
  pattern: (t, th) => {
    const s = Math.sin(th);
    if (Math.abs(s) < 0.22 && t > 0.12 && t < 0.95) return ['P', 'p'];
    const ct = t * 11, ca = th * 2.5, dt = ct - Math.round(ct), da = ca - Math.round(ca);
    if (s > 0.3 && dt * dt + da * da < 0.08 && hash(Math.round(ct), Math.round(ca), 7) < 0.55) return ['Q', 'Q'];
    return null;
  },
}, {
  A: 'f0f4ee', B: 'bccab4', C: '869884', D: '52625a', P: 'f4a4aa', p: 'c4707c', Q: '3a3c3a',
  Y: 'f8f4ec', y: 'd2cec4', F: 'b6b49a', f: '86826e', K: '16181c', O: '262a32',
});
