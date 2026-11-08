// Food, materials, plants and creature loot as 16x16 items, drawn with the same rules as the tools in generate.js (parts shaded
// by edge rule or as spheres, light from the top-left, dark outline A around everything). Required by generate.js, which writes
// them next to the tools as src/<group>_<id>.txt: a_game's ui_items.py keys a grid by what follows the first "_", so
// food_roast_meat.txt is item roast_meat, and FOLDERS there puts it in Art/Items/Food.
//
// Names and folders are a_game's (ArtSource/UI/ui_items.py FOLDERS); colours follow each item's creature or world sprite
// (wolf_v2, slime, dragon, scorpion, sandworm, desert_cactus, the tulips/daisies/forget-me-nots of flower_variants).
module.exports = h => {
  const { seg, disc, ellipse, rect, polyXY, and, or, not, at } = h;

  const PALETTE = {
    F: 'b6e070', E: '6cbc48', D: '3a8a3c', C: '245638', // leaf green
    c: 'f2c070', B: 'cc7c34', H: '8e4420', I: '56241a', // cooked brown
    x: 'fffaea', t: 'c8b48e', v: '8a7456', // ivory, with s e8dcc0
    O: '2a3482', // deep blue
    i: 'e4ffc0', z: 'a2ec6a', S: '38b464', K: '1f6e6a', // slime
    1: 'ffd6a8', 2: 'ec8c4c', 3: 'b8542c', 4: '72301e', // copper, rust
    5: '262833', 6: '14141a', // coal
    9: 'fbecb8', 0: 'ecca88', // sand, with G T
    a: 'e8bcff', d: 'b46ee6', g: '7836ae', '#': '46196e', // purple
    w: 'fbd6c8', f: 'f4a088', // fat, gum
    u: 'efe6d6', 7: 'c4bbae', 8: '8e8892', J: '5c5a70', // wolf fur
    '%': '9ee8ee', '&': '4cc0cc', '*': '2a96a8', '+': '1a5e7a', // water (teal, as the old drop)
    '<': 'b9a289', '>': '9a846e', '[': '74604f', ']': '52443a', // ore rock (ore_rocks browns)
  };
  const LEAF = ['F', 'E', 'D', 'C'], COOKED = ['c', 'B', 'H', 'I'], IVORY = ['x', 's', 't', 'v'];
  const RAW = ['e', 'R', 'r', 'q'], SLIME = ['i', 'z', 'S', 'K'], COPPER = ['1', '2', '3', '4'];
  const SAND = ['9', '0', 'G', 'T'], SOIL = ['h', 'm', 'l', 'o'], STONE = ['W', 'V', 'Y', 'Z'], ROCK = ['W', 'V', 'Y', 'Z', '5', '5'];
  const GLASS = ['X', 'p', 'p', 'P'], WATER = ['p', 'P', 'Q', 'O'], FUR = ['u', '7', '8', 'J'];
  const IRON = ['X', 'W', 'V', 'Y'], WOOD = ['G', 'G', 'T', 'U'], BARK = ['T', 'U', 'b', 'o'];
  const PURPLE = ['a', 'd', 'g', '#'], YELLOW = ['N', 'L', 'M', 'n'], WHITE = ['X', 'X', 'W', 'V'], BLUE = ['p', 'P', 'Q', 'O'];
  const GUM = ['w', 'f', 'e', 'r'];

  // ---------------------------------------------------------------- more shapes (pixel coordinates)
  const circ = (cx, cy, r) => ellipse(cx, cy, r, r);
  const rotE = (cx, cy, rx, ry, deg) => {
    const a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    return p => { const dx = p.x - cx, dy = p.y - cy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca; return (u / rx) ** 2 + (v / ry) ** 2 <= 1 + 1e-6; };
  };
  const dSeg = (px, py, ax, ay, bx, by) => {
    const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy, k = l ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)) : 0;
    return Math.hypot(px - ax - k * vx, py - ay - k * vy);
  };
  const cap = (ax, ay, bx, by, r) => p => dSeg(p.x, p.y, ax, ay, bx, by) <= r + 1e-6;
  // tube along a cubic bezier, radius r(u) from r0 at the start to r1 at the end
  const tube = (P, r0, r1) => {
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const u = i / 80, a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, c = 3 * u * u * (1 - u), d = u ** 3;
      pts.push([a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0], a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1], r0 + (r1 - r0) * u, u]);
    }
    const f = p => pts.some(([x, y, r]) => Math.hypot(p.x - x, p.y - y) <= r);
    f.u = p => { let best = 1e9, bu = 0; for (const [x, y, , u] of pts) { const d = Math.hypot(p.x - x, p.y - y); if (d < best) { best = d; bu = u; } } return bu; };
    return f;
  };
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const near = f => p => f(p) || N4.some(([dx, dy]) => f({ ...p, x: p.x + dx, y: p.y + dy, px: p.px + dx, py: p.py + dy }));
  // pixels of `back` that touch `front`: a dark seam where one part crosses another of the same colour
  const seam = (front, back) => and(near(front), not(front), back);
  const darker = (ramp, k, n = 1) => { const i = ramp.indexOf(k); return i < 0 ? k : ramp[Math.min(ramp.length - 1, i + n)]; };
  const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

  // a fish lying on a slant, head at the bottom-left, tail fanning out at the top-right
  const fish = (ramp, fin, detail, cx = 6.2, cy = 9.6, L = 5.6, R = 3.2) => {
    const a = -32 * Math.PI / 180, ax = Math.cos(a), ay = Math.sin(a), nx = -ay, ny = ax;   // n points down-right (belly)
    const P = (u, v) => [cx + ax * u + nx * v, cy + ay * u + ny * v];
    const tail = polyXY([P(L - 1.2, 0), P(L + 3, -3.4), P(L + 2, -0.1), P(L + 3, 3.1)]);
    const fins = or(polyXY([P(-1.8, -R + 0.4), P(1.4, -R - 1.4), P(2.6, -R + 0.6)]), polyXY([P(0.4, R - 0.6), P(1.8, R + 1.0), P(2.8, R - 0.6)]));
    const [ex, ey] = P(-L + 1.7, -0.9);
    return [
      { shape: or(tail, fins), ramp: fin },
      { shape: rotE(cx, cy, L, R, -32), ramp, sphere: [cx - 0.6, cy - 0.6, 4.2], detail },
      { shape: p => { const u = (p.x - cx) * ax + (p.y - cy) * ay, v = (p.x - cx) * nx + (p.y - cy) * ny; return Math.abs(u + L - 2.8) < 0.45 && Math.abs(v) < R - 0.6 && ((u / L) ** 2 + (v / R) ** 2 <= 1); },
        ramp: [ramp[2], ramp[2], ramp[3], ramp[3]] },                                       // gill
      { shape: at([Math.floor(ex), Math.floor(ey)]), ramp: ['A', 'A', 'A', 'A'] },          // eye
    ];
  };
  // a bone from (ax, ay) to (bx, by): shaft and a double knob at each end
  const bone = (ax, ay, bx, by, r = 0.95, k = 1.3) => {
    const l = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / l, dy = (by - ay) / l, nx = -dy, ny = dx, o = 1.05;
    return or(cap(ax + dx * 1.2, ay + dy * 1.2, bx - dx * 1.2, by - dy * 1.2, r),
      circ(ax + nx * o + dx * 0.4, ay + ny * o + dy * 0.4, k), circ(ax - nx * o + dx * 0.4, ay - ny * o + dy * 0.4, k),
      circ(bx + nx * o - dx * 0.4, by + ny * o - dy * 0.4, k), circ(bx - nx * o - dx * 0.4, by - ny * o - dy * 0.4, k));
  };
  // grey rock chunk with flat facets (top lit, left mid, right and bottom in shade)
  const chunk = (r, faces) => faces.map(([pts, i]) => ({ shape: polyXY(pts), ramp: [r[i], r[i + 1], r[i + 1], r[i + 2]] }));
  const ROCK_FACES = [
    [[[2, 8], [4.5, 4], [9, 2.4], [12.6, 4.4], [10, 7.2], [5.6, 7.4]], 0],
    [[[1.4, 8.6], [2, 8], [5.6, 7.4], [7, 12], [2.4, 12.2]], 1],
    [[[5.6, 7.4], [10, 7.2], [12.6, 4.4], [14.6, 8.4], [12.6, 13], [7, 12]], 2],
    [[[2.4, 12.2], [7, 12], [12.6, 13], [10, 14.8], [4.6, 14.6]], 3],
  ];
  // tulip head over a stem with two long leaves
  const tulip = petal => [
    { shape: rect(7, 9, 8, 14), ramp: LEAF },
    { shape: rotE(4.6, 10.8, 3.9, 1.35, 53), ramp: LEAF, detail: (p, k) => (Math.abs((p.x - 4.6) * 0.8 - (p.y - 10.8) * 0.6) < 0.3 ? 'D' : null) },
    { shape: rotE(11.2, 11.6, 3.5, 1.3, -45), ramp: LEAF },
    { shape: or(and(ellipse(8, 5.2, 4.3, 4.1), p => p.y > 4), polyXY([[3.7, 5.6], [3.9, 1.2], [6.2, 3.4], [8, 0.9], [9.8, 3.4], [12.1, 1.2], [12.3, 5.6]])),
      ramp: petal, sphere: [7, 4.4, 5.2] },
    { shape: polyXY([[6.1, 3.6], [8, 0.9], [9.9, 3.6], [10.1, 8.6], [5.9, 8.6]]), ramp: petal, sphere: [7.4, 3.6, 5.4],
      detail: (p, k) => (k === petal[0] ? petal[0] : null) },
  ];

  // a bar of metal, hand drawn (polygons sample too softly at this size): front face sloping out at both ends, the top face
  // receding up-right and the right end in shade. H highlight, T top, B bevel, F front, D bottom, E end, K end shade.
  const INGOT = [
    '......HHHHHHHH..',
    '.....HTTTTTTTTE.',
    '....HTTTTTTTTEE.',
    '...HTTTTTTTTEEE.',
    '..BBBBBBBBBBEEK.',
    '..FFFFFFFFFFEK..',
    '.BFFFFFFFFFFFK..',
    '.FFFFFFFFFFFFK..',
    '.DDDDDDDDDDDD...',
  ];
  const template = (rows, y0, map) => Object.entries(map).map(([t, k]) => ({
    shape: at(...rows.flatMap((r, y) => [...r].map((c, x) => (c === t ? [x, y + y0] : null)).filter(Boolean))), ramp: [k, k, k, k] }));
  const ingot = r => template(INGOT, 4, { H: r[0], T: r[1], B: r[1], F: r[2], D: r[3], E: r[3], K: r[4] });

  // a hand-drawn grid of palette keys ('.' empty), outlined like the rest; sub maps template letters to keys
  const grid = (rows, y0 = 0, sub = {}) => {
    const by = {};
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '.') return; const k = sub[c] || c; (by[k] = by[k] || []).push([x, y + y0]); }));
    return Object.entries(by).map(([k, pts]) => ({ shape: at(...pts), ramp: [k, k, k, k] }));
  };
  // ore rock: L lit, M mid, D shade, E bottom; a b c ore (light to dark), g a second ore
  const ORE = [
    '......LLLLL.....',
    '....LLLabLLM....',
    '...LLLaabcLMM...',
    '..LLMMbcMMMgMD..',
    '..LMMMMMMagMDD..',
    '.LMabMMMMbcMDDD.',
    '.LMbcMMMDMMDDDD.',
    '.MMMMMDaDDDgDDD.',
    '..MMDDDbcDDDDE..',
    '..DDgDDDDDDEEE..',
    '....EEEEEEEE....',
  ];

  const ITEMS = {
    // ---------------------------------------------------------------- food
    food_berries: [
      { shape: rotE(4.9, 4.4, 3.4, 1.5, 36), ramp: LEAF, detail: (p, k) => (Math.abs((p.y - 4.4) - (p.x - 4.9) * 0.73) < 0.35 && k !== 'C' ? 'D' : null) },
      { shape: rotE(11.2, 4.2, 3.1, 1.4, -34), ramp: LEAF },
      { shape: or(cap(8, 6, 8, 3.5, 0.5), cap(8, 6, 5.5, 8, 0.45), cap(8, 6, 10.5, 7.5, 0.45)), ramp: ['D', 'D', 'C', 'C'] },
      { shape: circ(5.2, 10.2, 3.2), ramp: RAW, sphere: [5.2, 10.2, 3.2] },
      { shape: circ(10.9, 9.7, 3.2), ramp: RAW, sphere: [10.9, 9.7, 3.2] },
      { shape: circ(8.3, 12.6, 2.8), ramp: RAW, sphere: [8.3, 12.6, 2.8] },
      { shape: at([4, 8], [9, 7], [10, 7], [7, 11], [4, 9]), ramp: ['x', 'x', 'w', 'w'] },
    ],
    food_mushroom: [
      { shape: polyXY([[6, 8], [10, 8], [10.8, 15], [5.2, 15]]), ramp: IVORY },
      { shape: ellipse(8, 8.6, 5.8, 1.3), ramp: ['t', 't', 'v', 'v'] },
      { shape: and(ellipse(8, 8, 6.7, 6.4), p => p.y <= 8.4), ramp: RAW, sphere: [8, 8, 6.7] },
      { shape: at([4, 4], [5, 4], [4, 5], [9, 2], [10, 2], [10, 3], [8, 5], [12, 5], [12, 6], [2, 7], [6, 7], [7, 7]), ramp: ['x', 'x', 'x', 'w'] },
    ],
    food_water: grid([            // the old drop, bigger
      '.......%%.......',
      '......%&&*......',
      '.....%&&&**.....',
      '.....%&&&&*.....',
      '....%X&&&&**....',
      '....%X&&&&&*....',
      '...%XX&&&&&**...',
      '...%X&&&&&&**...',
      '...%&&&&&&***...',
      '...&&&&&&****...',
      '....&&&****+....',
      '.....****++.....',
      '......++++......',
    ], 1),
    food_stew: [
      { shape: and(ellipse(8, 8.4, 7, 6.2), p => p.y >= 8.4), ramp: ['T', 'T', 'U', 'b'], sphere: [5, 8, 8] },
      { shape: ellipse(8, 8.4, 7, 2.3), ramp: ['G', 'G', 'T', 'U'] },
      { shape: ellipse(8, 8.4, 5.6, 1.5), ramp: ['B', 'c', 'c', 'B'], detail: p => (p.py === 7 ? 'H' : null) },
      { shape: at([5, 8], [6, 8]), ramp: ['k', 'k', 'k', 'j'] },
      { shape: at([9, 7], [10, 8]), ramp: ['I', 'H', 'H', 'I'] },
      { shape: at([8, 9], [11, 7], [4, 8]), ramp: ['E', 'E', 'D', 'D'] },
      { shape: at([7, 7]), ramp: ['x', 'x', 'x', 'x'] },
    ],
    food_roast_meat: [
      { shape: or(seg(8.5, 11.6, -0.5, 0), disc(12.1, 0.55, 0.85), disc(12.1, -1.05, 0.85)), ramp: IVORY },
      { shape: rotE(6, 10, 5.3, 4.3, -45), ramp: COOKED, sphere: [4.6, 8.6, 6.4],
        detail: (p, k) => ([[6, 12], [9, 10], [4, 10], [8, 8]].some(([x, y]) => p.px === x && p.py === y) ? 'I' : null) },
      { shape: at([3, 8], [4, 7], [5, 6]), ramp: ['x', 'x', 'x', 'x'] },
    ],
    food_venison: [
      { shape: rotE(7.8, 8.6, 6.6, 5.1, -24), ramp: ['w', 'w', 'f', 't'] },
      { shape: rotE(8.4, 9.2, 5.7, 4.2, -24), ramp: RAW, sphere: [7, 7.5, 6.5],
        detail: (p, k) => ([[5, 8], [6, 9], [7, 9], [9, 12], [10, 12], [6, 11]].some(([x, y]) => p.px === x && p.py === y) ? 'w' : null) },
      { shape: circ(10.6, 8.4, 1.9), ramp: IVORY },
      { shape: at([10, 8]), ramp: ['v', 'v', 'v', 'v'] },
    ],
    food_frog_leg: [
      ...[[1, 9.4], [1, 14.6], [5.4, 15]].map(([x, y]) => ({ shape: cap(4.6, 11.4, x, y, 0.75), ramp: LEAF })),
      { shape: polyXY([[4.6, 10.6], [1.4, 9.8], [2.6, 12.4], [1.4, 14.2], [3.6, 13.6], [5.2, 14.6], [5.6, 12.2]]), ramp: ['F', 'F', 'E', 'E'] },
      { shape: at([1, 9], [1, 14], [5, 14]), ramp: ['D', 'D', 'D', 'D'] },
      { shape: cap(8.6, 7.4, 4.6, 11.4, 1.05), ramp: LEAF },
      { shape: rotE(10.1, 5.7, 4.3, 3.4, -45), ramp: LEAF, sphere: [8.6, 4.4, 5.4],
        detail: (p, k) => (p.x + p.y > 17.6 && k !== 'C' ? 'F' : null) },                       // pale belly side
      { shape: rotE(12.5, 3.3, 1.3, 2.7, -45), ramp: GUM },
    ],
    food_jerky: [
      ...[[2.1, 3.2, 11, 0], [-0.25, 1.2, 12.8, 1.7], [-2.6, 2.6, 10.8, 3.1]].map(([c, a, b, ph]) => ({
        shape: p => p.t >= a + 0.4 * Math.sin(p.s * 4 + ph) && p.t <= b + 0.5 * Math.sin(p.s * 5 + ph) && Math.abs(p.s - c - 0.3 * Math.sin(p.t * 0.8 + ph)) <= 0.85,
        ramp: ['H', 'r', 'q', 'I'],
        detail: (p, k) => (hash(p.px, p.py) % 9 === 0 && k === 'q' ? 'r' : null),
      })),
    ],
    food_dried_fish: [
      ...fish(SAND, ['0', 'G', 'T', 'U'], (p, k) => ([[6, 8], [7, 9], [8, 7], [9, 8], [10, 6]].some(([x, y]) => p.px === x && p.py === y) ? 'G' : null)),
    ],
    food_roast_fish: [
      { shape: cap(1, 14.2, 14.6, 5.6, 0.55), ramp: WOOD },
      ...fish(COOKED, ['B', 'H', 'I', 'I'], (p, k) => ((p.px + 2 * p.py) % 5 === 0 && k !== 'I' && k !== 'c' ? 'H' : null), 6.6, 9.4, 5.2, 3),
    ],

    // ---------------------------------------------------------------- creature loot
    loot_bones: [{ shape: bone(2.6, 13.4, 13.4, 2.6, 1.05, 1.45), ramp: IVORY }],
    loot_dragon_scale: grid([     // one scale, hand drawn: narrow attached end up, round free edge down, a keel and two ribs
      '.......eR.......',
      '......eRRr......',
      '.....eRRRRr.....',
      '....eRxeqRrr....',
      '...eReqeqrRqq...',
      '..eRReqeqrRqrq..',
      '..eReqReqrrRqq..',
      '..eReqReqrrRqq..',
      '..eReqReqrrRqq..',
      '..eeqRReqrrrRq..',
      '..ReqRReqrrrRq..',
      '...RqRReqrrrq...',
      '.....RReqrq.....',
    ], 1),
    loot_gel: [
      { shape: or(ellipse(8, 8.6, 6, 4.2), ellipse(5.8, 5.6, 2.8, 2.2), ellipse(10.4, 5.4, 2.6, 2), cap(4.2, 11, 4.2, 13.6, 1),
        cap(11.2, 11.4, 11.2, 13, 0.8), circ(7.6, 14.2, 0.9)), ramp: SLIME, sphere: [6.5, 6.5, 6.5] },
      { shape: at([9, 8], [6, 10], [11, 9]), ramp: ['i', 'i', 'i', 'i'] },
      { shape: at([4, 5], [5, 4], [4, 6], [9, 4]), ramp: ['x', 'x', 'x', 'x'] },
    ],
    loot_slime_mass: grid([       // the old flat dome, bigger
      '......zzSS......',
      '....zzxzSSSS....',
      '...zxxzSSSSSK...',
      '..zxzSSSSSSSSK..',
      '.zzSSSSSSSSSSKK.',
      '.SSSSSSSSSSSKKK.',
      '.KSKKSKKKKKKKKK.',
      '..KKKKKKKKKKKK..',
      '...........K....',
    ], 5),
    loot_ogre_tusk: (() => {
      const sc = t => -1.25 + 0.052 * (t - 6) ** 2, hw = t => 0.05 + 2.0 * Math.max(0, 1 - t / 13.4) ** 0.75;
      const tusk = p => p.t >= 0 && p.t <= 13.2 && Math.abs(p.s - sc(p.t)) <= hw(p.t);
      return [
        { shape: tusk, ramp: IVORY,
          detail: (p, k) => ([4.5, 6.5, 8.5].some(n => Math.abs(p.t - n) < 0.3) && p.s < sc(p.t) + 0.3 ? 'v' : null) },
        { shape: and(tusk, p => p.t <= 1.6), ramp: SOIL },
      ];
    })(),
    loot_sandworm_tooth: grid([   // the old hooked tooth standing in its gum, sand on the root
      '....xxsss.......',
      '...xsssstttv....',
      '...xsstv..ttv...',
      '...xsstv...tv...',
      '...xsstv....v...',
      '...xsttv........',
      '...xsstv........',
      '...xsttvv.......',
      '..xsstttvv......',
      '..sttttvvv......',
      '.ww0wff0ffe.....',
      '.ffeeeeeeeerr...',
      '..eerrrrrrrr....',
      '....rrrrrr......',
    ], 1),
    loot_snake_fang: grid([       // the old fang under its gum, venom at the tip
      '......ffRRR.....',
      '.....fRRRRrr....',
      '.....rrrrrrq....',
      '......xssstv....',
      '......xssstv....',
      '......xsstv.....',
      '......xsstv.....',
      '......xstv......',
      '......xstv......',
      '.....xstv.......',
      '.....xtv........',
      '....xtz.........',
      '...Sz...........',
      '...z............',
    ], 1),
    loot_scorpion_stinger: [
      { shape: circ(3.6, 12.6, 1.9), ramp: COOKED, sphere: [3, 11.6, 2.6] },
      { shape: circ(4.4, 8.8, 2.1), ramp: COOKED, sphere: [3.6, 7.8, 2.8] },
      { shape: circ(6.6, 5.4, 2.2), ramp: COOKED, sphere: [5.8, 4.4, 2.9] },
      { shape: rotE(10.4, 4.6, 3.1, 2.5, 20), ramp: COPPER, sphere: [9.4, 3.6, 3.6] },
      { shape: tube([[12.6, 6], [13.8, 7.6], [13.8, 9.6], [12.4, 11.6]], 1.25, 0.2), ramp: ['W', 'Y', 'Z', '6'] },
      { shape: at([9, 3], [5, 4], [3, 8]), ramp: ['x', 'x', 'x', 'x'] },
    ],
    loot_orc_scrap: (() => {
      // a broken orc axe blade: curved bright cutting edge on the left with two nicks, jagged break on the right, rivets, rust
      const edge = y => 1.3 + 0.13 * (y - 8.2) ** 2;
      const nick = or(circ(1.4, 5.4, 1.1), circ(1.2, 10.6, 1.0));
      const blade = and(polyXY([[3.4, 1.2], [7.4, 3.2], [10.4, 2.6], [12.6, 1.4], [13.8, 4.6], [12, 6.4], [14.6, 8.4], [12.6, 10.2], [13.8, 13.4],
        [10.2, 12.4], [7.2, 13.4], [3.4, 15], [0, 15], [0, 1.2]]), p => p.x >= edge(p.y) - 0.2, not(nick));
      const pix = list => p => list.some(([x, y]) => p.px === x && p.py === y);
      return [
        { shape: blade, ramp: IRON,
          detail: (p, k) => (p.x < edge(p.y) + 1.6 ? (k === 'Y' ? 'V' : 'X')
            : pix([[11, 11], [12, 11], [11, 12], [8, 12], [9, 12], [12, 4], [12, 3], [11, 9]])(p) ? '3'
            : pix([[12, 12], [9, 11], [11, 4]])(p) ? '4' : pix([[8, 5], [8, 6], [9, 7], [9, 8], [8, 9]])(p) ? 'Y' : null) },
        { shape: at([10, 5], [10, 10]), ramp: ['X', 'X', 'X', 'X'] },
        { shape: at([11, 6], [11, 11], [10, 6], [10, 11]), ramp: ['Z', 'Z', 'Z', 'Z'] },
      ];
    })(),
    loot_wolf_pelt: [
      // the hide laid flat: legs splayed to the corners, small head with ears at the top, tail at the bottom, darker back
      { shape: or(ellipse(8, 8.8, 4.4, 4.6), ellipse(8, 3.6, 2.1, 1.9), circ(6.6, 1.7, 0.85), circ(9.4, 1.7, 0.85),
        cap(6.2, 6.4, 2.2, 3, 1.2), cap(9.8, 6.4, 13.8, 3, 1.2), cap(6.2, 11.4, 2, 14, 1.25), cap(9.8, 11.4, 14, 14, 1.25),
        cap(8, 13, 8.6, 15, 0.85)), ramp: FUR, sphere: [6.6, 6.4, 8.5],
        detail: (p, k) => (Math.abs(p.x - 8) < 1.4 && p.y > 5 && p.y < 13 ? darker(FUR, k) : hash(p.px, p.py) % 6 === 0 && k === '7' ? 'u' : null) },
      { shape: at([7, 3], [9, 3]), ramp: ['J', 'J', 'J', 'J'] },
      { shape: at([8, 4]), ramp: ['A', 'A', 'A', 'A'] },
    ],

    // ---------------------------------------------------------------- materials
    mat_coal: [
      ...chunk(['V', 'Y', 'Z', '5', '6', '6'], [
        [[[1.4, 7.2], [5.2, 2.6], [10.4, 1.6], [12.2, 4.2], [8.6, 6.8]], 0],
        [[[1.4, 7.2], [8.6, 6.8], [9, 13.4], [2.6, 12.8], [1, 10]], 1],
        [[[8.6, 6.8], [12.2, 4.2], [13.2, 8.4], [9, 13.4]], 2],
      ]),
      ...chunk(['V', 'Y', 'Z', '5', '6', '6'], [
        [[[9.6, 10.4], [12.4, 8.6], [14.8, 10.4], [12.4, 11.8]], 0],
        [[[9.6, 10.4], [12.4, 11.8], [12.2, 15], [9.4, 14]], 1],
        [[[12.4, 11.8], [14.8, 10.4], [14.6, 13.6], [12.2, 15]], 2],
      ]),
      { shape: at([6, 3], [7, 3], [4, 5], [10, 2], [12, 9], [3, 9]), ramp: ['W', 'W', 'V', 'V'] },
    ],
    mat_stone: grid([             // the old low rock, bigger
      '......WWWV......',
      '...WWWWWWVVY....',
      '..WWWWYVVVVYY...',
      '..WWWVYVVYVYYY..',
      '.WWVVVVVYYYYYYZ.',
      '.VVVVVYYYYYYZZZ.',
      '.YYYYYYYZZZZZZZ.',
      '..ZZZZZZZZZZZZ..',
    ], 5),
    mat_iron_ore: grid(ORE, 2, { L: '<', M: '>', D: '[', E: ']', a: 'w', b: '3', c: '4', g: '3' }),
    mat_copper_ore: grid(ORE, 2, { L: '<', M: '>', D: '[', E: ']', a: '1', b: '2', c: '3', g: 'S' }),
    mat_iron_ingot: ingot(['X', 'W', 'V', 'Y', 'Z']),
    mat_copper_ingot: ingot(['1', '2', '3', '4', 'I']),
    mat_ice_shard: grid([         // the old tall shard and its small one, bigger
      '.....X..........',
      '.....Xp.........',
      '....XpP.........',
      '....XpPP........',
      '....XppPQ.......',
      '...XppPPQ..X....',
      '...XppPPQ.XpP...',
      '...XpPPPQ.XpPQ..',
      '..XppPPPQXppPQ..',
      '..XpPPPQQXpPPQ..',
      '..XpPPPQQXpPQQ..',
      '..ppPPQQQpPPQQ..',
    ], 2),
    mat_sand: grid([              // the old heap, bigger
      '.......99.......',
      '......9990......',
      '.....999000.....',
      '....9990000G....',
      '...99900000GG...',
      '..9990000G0GGG..',
      '.99000000GGGGTT.',
      '.000G00GGGGTTTT.',
      '..GGGGTTTTTTTT..',
    ], 4),
    mat_dirt: grid([              // the old mound with dark lumps, bigger
      '......hhm.......',
      '....hhhmmmm.....',
      '...hhmmomlmmm...',
      '..hmmmmmmmlmll..',
      '.hmmlmmomllmlll.',
      '.lmmmllllollllo.',
      '..oooooooooooo..',
    ], 6),
    mat_fiber: [
      ...[[2, 1.6, 'F'], [4.2, 1, 'E'], [6.6, 0.8, '0'], [9, 1, 'F'], [11.4, 1.2, 'E'], [13.6, 2.4, 'D'], [3, 3.6, 'D'], [12.6, 4.2, 'F'], [8, 2, 'D']].map(([x, y, k]) => ({
        shape: tube([[7.6 + (x - 8) * 0.1, 13.6], [7.6 + (x - 8) * 0.2, 9], [x + (8 - x) * 0.25, y + 3.5], [x, y]], 0.75, 0.5),
        ramp: [k, k, darker(LEAF.concat('C'), k === '0' ? 'E' : k), 'C'],
      })),
      { shape: rect(6, 10, 9, 11), ramp: ['s', 's', 't', 'v'] },
      ...[[6.4, 'E'], [7.6, 'F'], [8.8, 'D']].map(([x, k]) => ({ shape: cap(x, 12, x - (8 - x) * 0.3, 14.6, 0.55), ramp: [k, k, k, 'C'] })),
    ],
    mat_wood: grid([              // the old log on its side, end grain on the left, bigger
      '..........0G....',
      '..........TU....',
      '..00UGGGGGGGGG..',
      '.099UTTTTTTTTTT.',
      '.09GUTTbTTTTbTT.',
      '.0GTUUUUUbUUUUU.',
      '.09GUUbUUUUUbUU.',
      '.000UUUUUUUUUUb.',
      '..GGbbbbbbbbbb..',
    ], 4),
    plant_cactus: [
      { shape: or(cap(10.4, 9.4, 12.4, 9.4, 1.3), cap(12.4, 9.4, 12.4, 5.6, 1.3)), ramp: LEAF },
      { shape: or(cap(5, 11.2, 3, 11.2, 1.2), cap(3, 11.2, 3, 8, 1.2)), ramp: LEAF },
      { shape: and(cap(7.8, 5.2, 7.8, 15, 2.7), p => p.y <= 14.6), ramp: LEAF,
        detail: (p, k) => ((p.px === 6 || p.px === 9) && k === 'E' ? 'D' : null) },
      { shape: ellipse(7.8, 2.4, 2.1, 1.3), ramp: GUM },
      { shape: at([7, 2]), ramp: ['N', 'N', 'N', 'N'] },
    ],
    plant_flower_red: tulip(RAW),
    plant_flower_purple: tulip(PURPLE),
    plant_flower_yellow: tulip(YELLOW),
    plant_flower_white: (() => {
      const petals = odd => or(...[0, 1, 2, 3, 4, 5, 6, 7].filter(k => k % 2 === odd).map(k => {
        const a = k * Math.PI / 4 - Math.PI / 2;
        return rotE(8 + 2.9 * Math.cos(a), 5.8 + 2.9 * Math.sin(a), 2.2, 1.05, a * 180 / Math.PI);
      }));
      return [
        { shape: rect(7, 10, 8, 14), ramp: LEAF },
        { shape: rotE(4.8, 12, 3.2, 1.2, 40), ramp: LEAF },
        { shape: rotE(11.2, 12.4, 3, 1.15, -40), ramp: LEAF },
        { shape: petals(0), ramp: ['W', 'W', 'V', 'Y'] },
        { shape: petals(1), ramp: WHITE },
        { shape: circ(8, 5.8, 1.7), ramp: YELLOW, sphere: [7.4, 5.2, 2.2] },
      ];
    })(),
    plant_flower_blue: (() => {
      const head = (x, y) => or(...[0, 1, 2, 3, 4].map(k => { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; return circ(x + 1.5 * Math.cos(a), y + 1.5 * Math.sin(a), 1.25); }));
      const heads = [[4.6, 4.4], [11, 3.6], [8.6, 9]];
      return [
        { shape: or(cap(8, 14.6, 4.8, 5, 0.5), cap(8, 14.6, 10.8, 4.4, 0.5), cap(8, 14.6, 8.4, 9.6, 0.55)), ramp: ['E', 'D', 'D', 'C'] },
        { shape: rotE(4.6, 12.6, 2.8, 1.1, 35), ramp: LEAF },
        { shape: rotE(11.8, 12.8, 2.6, 1.05, -35), ramp: LEAF },
        ...heads.map(([x, y]) => ({ shape: head(x, y), ramp: BLUE, sphere: [x - 0.8, y - 0.8, 3] })),
        { shape: at(...heads.map(([x, y]) => [Math.floor(x), Math.floor(y)])), ramp: ['N', 'N', 'N', 'N'] },
      ];
    })(),
  };

  // drawn after the outline
  const AFTER = {
    food_stew(c) { for (const [x, y, k] of [[5, 4, 'W'], [6, 3, 'W'], [5, 2, 'V'], [9, 4, 'W'], [10, 3, 'W'], [10, 2, 'W'], [9, 1, 'V'], [12, 3, 'V']]) c.set(x, y, k); },
    plant_cactus(c) { for (const [x, y] of [[4, 6], [11, 7], [14, 4], [1, 9], [11, 12], [4, 13]]) if (c.get(x, y) === '.') c.set(x, y, 'x'); },
  };
  return { PALETTE, ITEMS, AFTER };
};
