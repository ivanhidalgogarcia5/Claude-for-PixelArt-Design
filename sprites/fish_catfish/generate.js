// Catfish: flat, wide-headed bottom fish, mottled brown, with long whiskers. See tools/fish.js.
// Run: node sprites/fish_catfish/generate.js   (then .\tools\build.ps1 -Sprite fish_catfish)
const { build, profile } = require('../../tools/fish');
const { hash } = require('../../tools/pixgen');
build(__dirname, {
  name: 'catfish', len: 16, width: 2.6, height: 2.3,
  profileV: t => Math.pow(Math.min(1, (t + 0.08) / 0.25), 0.5) * Math.pow(1 - t * 0.85, 1.2), profileZ: profile,
  tail: [3.5, 2.6, 0.2], dorsal: [0.25, 0.38, 1.5], anal: [0.55, 0.95, 0.8], pectoral: [0.2, 2.5], eye: [0.08, 0.65], barbels: 3,
  pattern: (t, th) => {
    const ct = t * 9, ca = th * 2, dt = ct - Math.round(ct), da = ca - Math.round(ca);
    return Math.sin(th) > 0 && dt * dt + da * da < 0.1 && hash(Math.round(ct), Math.round(ca), 3) < 0.5 ? ['Q', 'q'] : null;
  },
}, {
  A: 'c4b494', B: '948466', C: '665848', D: '3c3438', Q: '5a4c3e', q: '3e342e',
  Y: 'dccfb2', y: 'b2a68c', F: '6c5e52', f: '463a38', K: '0e0c0e', O: '1c181e',
});
