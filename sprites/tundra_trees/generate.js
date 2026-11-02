// Tundra trees, 32x48, ground line row 44 (like cherry_tree). Static props, one frame per tag.
// spruce_a/b: dark snowy spruces built from drooping tiers, snow resting on the lit (left) side of each tier.
// larch: golden autumn larch, lightly frosted. dead: bare frozen tree with snow along the branches.
// Run: node sprites/tundra_trees/generate.js
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const DIR = __dirname;

writePalette(DIR, {
  O: '0e2429', // spruce outline
  S: '173a3a', // shadow under each tier skirt
  D: '1f4c47', M: '2b6355', L: '3d7c5d', H: '5c9765', // spruce needles, cool to warm
  o: '4a2a0c', // larch outline
  d: 'a0581a', m: 'c9802a', l: 'e2a73c', h: 'f2d070', // larch needles (golden, like the autumn biome)
  W: 'f4f8ff', w: 'cddcef', v: '9cb1d0', // snow light, snow shade, snow edge
  K: '2a1a12', B: '5a3a26', b: '7f5a3c', // bark
  X: '2b2d3a', g: '6f6a74', G: '9c97a0', // frozen dead wood
  s: '0000002d', // ground shadow
});

const GL = 44;

function rng(seed) { // mulberry32, so every run gives the same tree
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Conifer from stacked tiers, drawn bottom tier first so each upper skirt hangs over the one below.
// p: { cx, top, bottom, w (half width of the lowest tier), n (tiers), droop, snow (0..2), ramp: [dark, mid, light, hi, skirtShadow] }
function conifer(c, p) {
  const [kD, kM, kL, kH, kS] = p.ramp, H = p.bottom - p.top, tierH = H / p.n;
  for (let i = p.n - 1; i >= 0; i--) {
    const yB = p.top + tierH * (i + 1), yT = i === 0 ? p.top : yB - tierH * 1.75;
    const w = p.w * (0.3 + 0.7 * (i + 1) / p.n);
    const edge = [];
    for (let x = 0; x < c.w; x++) {
      const nd = (x + 0.5 - p.cx) / w;
      if (Math.abs(nd) > 1) continue;
      const colTop = yT + (yB - yT) * Math.abs(nd) ** 1.15;
      const colBot = Math.round(yB + p.droop * nd * nd) + ((x + i) % 3 === 0 && Math.abs(nd) > 0.15 ? 1 : 0); // needle tips
      edge.push([x, colBot]);
      for (let y = Math.ceil(colTop - 0.5); y <= colBot; y++) {
        const rel = y - colTop;
        const snowDepth = p.snow * (nd < -0.15 ? 1.6 : nd < 0.45 ? 1 : 0.3);
        let k;
        if (rel < snowDepth) k = nd < 0.1 ? 'W' : rel < snowDepth - 1 ? 'w' : 'v';
        else if (rel < snowDepth + 1 && nd < -0.1) k = kH;
        else k = nd < -0.4 ? kL : nd < 0.3 ? kM : kD;
        if (k === kM && (x * 5 + y * 3 + i) % 7 === 0) k = nd < 0 ? kL : kD; // needle streaks
        if (y >= colBot && k !== 'W' && k !== 'w') k = nd < -0.4 ? kM : kD; // dark lip at the skirt
        c.set(x, y, k);
      }
    }
    // the next tier down sits in this skirt's shadow
    if (i < p.n - 1) for (const [x, y] of edge) if (c.get(x, y + 1) !== '.') c.set(x, y + 1, kS);
  }
}

function trunk(c, cx, from, keys = ['K', 'B', 'b']) {
  const [kO, kD, kL] = keys;
  for (let y = from; y <= GL; y++) { c.set(cx - 1, y, kL); c.set(cx, y, kD); c.set(cx + 1, y, kD); }
  // splayed roots like the forest trees
  c.stamp(cx - 3, GL - 1, ['.' + kL + '...' + kD, kL + kL + '...' + kD + kD]);
  c.set(cx - 2, GL, kL); c.set(cx + 2, GL, kD);
  c.outline(kO, [kD, kL]);
}

// snow mound around the base, behind everything already drawn
function snowBase(c, cx, rx) {
  for (let y = GL - 3; y <= GL + 2; y++) for (let x = 0; x < c.w; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - (GL + 0.3)) / 2.2;
    if (dx * dx + dy * dy <= 1) c.under(x, y, dy < -0.2 && dx < 0.4 ? 'W' : dy < 0.5 ? 'w' : 'v');
  }
}

function shadow(c, cx, rx) {
  for (let y = GL - 1; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - (GL + 1.2)) / 2.3;
    if (dx * dx + dy * dy <= 1) c.under(x, y, 's');
  }
}

function spruce(o) {
  const c = new Canvas(32, 48);
  const ramp = ['D', 'M', 'L', 'H', 'S'];
  conifer(c, { ...o, ramp });
  c.set(o.cx - 0.5, o.top - 1, 'L'); // leader tip
  c.outline('O');
  const t = new Canvas(32, 48);
  trunk(t, Math.floor(o.cx), o.bottom - 1);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) c.under(x, y, t.get(x, y));
  snowBase(c, o.cx + 0.5, o.base);
  c.outline('O', ['W', 'w', 'v']);
  shadow(c, o.cx + 1.5, o.base + 2);
  return c;
}

function larch() {
  const c = new Canvas(32, 48);
  conifer(c, { cx: 16, top: 3, bottom: 38, w: 13, n: 6, droop: 1.5, snow: 0.6, ramp: ['d', 'm', 'l', 'h', 'o'] });
  c.set(15, 2, 'l');
  // larch is airy: punch a few gaps through the needles
  const r = rng(7);
  for (let y = 8; y < 38; y++) for (let x = 0; x < 32; x++)
    if ('dm'.includes(c.get(x, y)) && r() < 0.06 && c.get(x - 1, y) !== '.' && c.get(x + 1, y) !== '.') c.px[y][x] = 'o';
  c.outline('o');
  const t = new Canvas(32, 48);
  trunk(t, 16, 37);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) c.under(x, y, t.get(x, y));
  shadow(c, 17.5, 10);
  return c;
}

// bare frozen tree: recursive branches, snow on the upper side of every gently sloped branch
function dead() {
  const c = new Canvas(32, 48), r = rng(31);
  const branch = (x, y, ang, len, thick, depth) => {
    const x1 = x + Math.cos(ang) * len, y1 = y - Math.sin(ang) * len;
    for (let i = 0; i <= len * 2; i++) {
      const t = i / (len * 2), px = x + (x1 - x) * t, py = y + (y1 - y) * t;
      for (let k = 0; k < thick; k++) c.set(px + k, py, k === 0 && thick > 1 ? 'G' : 'g');
    }
    if (depth === 0) return;
    const spread = 0.45 + r() * 0.25;
    branch(x1, y1, ang + spread, len * (0.62 + r() * 0.12), Math.max(1, thick - 1), depth - 1);
    branch(x1, y1, ang - spread, len * (0.62 + r() * 0.12), Math.max(1, thick - 1), depth - 1);
  };
  // trunk with a slight lean, then the crown
  for (let y = GL; y >= 24; y--) { const x = 15 + Math.round((GL - y) * 0.06); c.set(x, y, 'G'); c.set(x + 1, y, 'g'); c.set(x + 2, y, 'g'); }
  branch(16, 24, Math.PI / 2 + 0.05, 9, 3, 3);
  branch(16, 31, Math.PI / 2 + 0.75, 8, 2, 2);
  branch(17, 28, Math.PI / 2 - 0.85, 8, 2, 2);
  c.stamp(12, GL - 1, ['.G....g', 'GG....gg']);
  // snow: any wood pixel with open sky above gets a cap, thicker on the left
  const snow = [];
  for (let y = 1; y < GL - 4; y++) for (let x = 0; x < 32; x++)
    if ('Gg'.includes(c.get(x, y)) && c.get(x, y - 1) === '.' && r() < 0.8) snow.push([x, y - 1, x < 16 ? 'W' : 'w']);
  for (const [x, y, k] of snow) c.set(x, y, k);
  c.outline('X');
  snowBase(c, 16.5, 7);
  c.outline('X', ['W', 'w', 'v']);
  shadow(c, 18, 8);
  return c;
}

const one = c => [{ ms: 1000, canvas: c }];
writeAnim(DIR, 'spruce_a', one(spruce({ cx: 16, top: 2, bottom: 39, w: 14, n: 5, droop: 3, snow: 1.4, base: 9 })));
writeAnim(DIR, 'spruce_b', one(spruce({ cx: 16, top: 8, bottom: 40, w: 11, n: 4, droop: 2.5, snow: 1.8, base: 8 })));
writeAnim(DIR, 'larch', one(larch()));
writeAnim(DIR, 'dead', one(dead()));
