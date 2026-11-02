// Koi: chubby white fish with orange patches and a red cap, long flowing fins (ponds, swamp lilypads). See tools/fish.js.
// Run: node sprites/fish_koi/generate.js   (then .\tools\build.ps1 -Sprite fish_koi)
const { build } = require('../../tools/fish');
build(__dirname, {
  name: 'koi', len: 15, width: 2.8, height: 3.1,
  tail: [4, 3, 0.3], dorsal: [0.25, 0.75, 1.1], anal: [0.68, 0.82, 0.7], pectoral: [0.25, 2.6], eye: [0.1, 0.35],
  pattern: (t, th) => {
    const s = Math.sin(th);
    if (s > 0.1 && t < 0.2) return ['Q', 'q'];
    if (s > -0.3 && Math.sin(t * 9 + 1.3) * Math.cos(th * 1.5 + t * 4) > 0.15) return ['P', 'p'];
    return null;
  },
}, {
  A: 'ffffff', B: 'f2eee6', C: 'd2cac4', D: 'a49ca6', P: 'ffa040', p: 'd8602a', Q: 'e8402e', q: 'a82a2e',
  Y: 'fbf8f2', y: 'd8d0ca', F: 'fff0e6', f: 'dcc4c0', K: '1a1418', O: '3a2a32',
});
