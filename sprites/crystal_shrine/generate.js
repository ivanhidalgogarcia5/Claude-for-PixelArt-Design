// Crystal shrine: a map multiblock three blocks tall on one tile. Block 1 (z 0-16) is a stone pedestal, block 2
// (z 16-32) holds a light blue crystal that floats, bobs and spins, block 3 (z 32-48) is a mossy stone that floats above
// it and closes the stack. Rock and moss colours are the game's (a_game/.../Rocks/Medium/rock_medium_meadow.png). The
// crystal lights the pedestal's top and the capstone's underside.
//
// Written as three sprites so the game can build it block by block: sprites/crystal_shrine_pedestal, _crystal, _cap.
// Each is 32x40 with its block's tile centre at row 30, pivot (0.5, 0.25); part n goes one block above part n - 1.
// Modelled with ../stations_kit.js and drawn in 8 camera views like the stations: tag view<k+1> = camera yaw 45°+45°·k
// (game index k = round((yaw - 45) / 45) mod 8). Pedestal and cap have one frame per view, the crystal 8 frames of its
// loop with the crystal and sparkles on the "glow" layer (emissive map).
// Run: node sprites/crystal_shrine/generate.js
const path = require('path');
const { writeAnim, writePalette } = require(path.join(__dirname, '..', '..', 'tools', 'pixgen.js'));
const { Scene, box, union, inter, shade, splitGlow, hash, clamp } = require('../stations_kit');
const DIR = __dirname;
const W = 32, H = 40, VIEWS = 8, FRAMES = 8, MS = 110;
const C = 8;

const PAL = {
  O: '13230f',                                                            // outline (the mossy rock's)
  1: 'cbb69c', 2: 'b9a289', 3: 'a08a75', 4: '806c5c', 5: '625246', 6: '41372f', // stone
  g: '4f8a2a', h: '4b802e', i: '356c1a', j: '2c5629', J: '213725',          // moss
  t: '51b43c', w: '7ad45f', v: '368a2a', x: '0b2e08',                       // grass blades (meadow)
  k: 'f4feff', l: 'b4ecff', m: '6cc4f4', n: '3488d0', Q: '1a3c6c',          // crystal, light blue (emissive), its outline
  b: 'bcd8e4', c: '98b4c4', d: '7890a4',                                    // stone lit by the crystal
};
const GLOW = ['k', 'l', 'm', 'n'];
const STONE = ['2', '3', '4', '5', '6'];
const MOSS = ['g', 'g', 'i', 'j', 'J'];

// ---------------------------------------------------------------- materials
// a crack: a jagged line on one face, u (or v) wobbling with z
const crack = (face, along, z0, z1, seed) => ctx => {
  if (ctx.face !== face || ctx.z < z0 || ctx.z > z1) return false;
  const a = face === 'left' ? ctx.u : ctx.v, k = Math.floor(ctx.z * 0.9);
  return Math.abs(a - along - (hash(k, 0, seed) - 0.5) * 1.6 - (ctx.z - z0) * 0.25) < 0.5;
};
// crystal light on stone: violet near the axis on the face that looks at the crystal
const spill = (ctx, faceOk, r) => {
  if (!faceOk) return null;
  const d = Math.hypot(ctx.u - C, ctx.v - C);
  return d < r * 0.45 ? 'b' : d < r * 0.8 ? 'c' : d < r && hash(Math.floor(ctx.u * 2), Math.floor(ctx.v * 2), 4) < 0.5 ? 'd' : null;
};

// pedestal: plinth, slightly tapered shaft, top slab
const P_TOP = 16;
const pedestal = union(
  box([C, C, 1.6], [7, 7, 1.6], 0.6),
  inter(box([C, C, 8], [5.6, 5.6, 6]), p => Math.max(Math.abs(p[0] - C), Math.abs(p[1] - C)) - (5.6 - (p[2] - 3) * 0.06)),
  box([C, C, 14.5], [6.6, 6.6, 1.5], 0.6));
const pedestalCracks = [crack('left', 6, 4, 11, 1), crack('right', 10, 5, 9, 2), crack('left', 3.5, 13.3, 15.5, 3)];
const pedestalMat = ctx => {
  if (ctx.z > P_TOP - 0.4) { const s = spill(ctx, true, 4.8); if (s) return s; }
  if (pedestalCracks.some(f => f(ctx))) return ctx.vface === 'left' ? '5' : '6';
  // moss creeping up from the ground on the plinth
  if (ctx.z < 3.4 && ctx.face !== 'top' && hash(Math.floor((ctx.u + ctx.v) * 0.7), 0, 9) < 0.45 && ctx.z < 1 + hash(Math.floor(ctx.u + ctx.v), 1, 9) * 3) return MOSS[clamp(ctx.i, 1, 4)];
  if (ctx.face === 'top' && ctx.z < 3.4 && hash(Math.floor(ctx.u / 2), Math.floor(ctx.v / 2), 8) < 0.35) return MOSS[clamp(ctx.i, 0, 4)];
  // chiselled band under the top slab and above the plinth
  const band = Math.abs(ctx.z - 12.6) < 0.5 || Math.abs(ctx.z - 3.6) < 0.5;
  return STONE[clamp(ctx.i + (band ? 1 : 0), 0, 4)];
};

// capstone: a rough block, narrower at the bottom, with a moss cap that drips over the sides
const S0 = 36, S1 = 47.5;
const capstone = union(
  box([C, C, S0 + 1.2], [4.8, 4.8, 1.2], 0.6),
  box([C, C, (S0 + 2 + S1) / 2 - 0.5], [6.2, 6.2, (S1 - S0 - 3) / 2], 2.4),
  box([C + 0.6, C - 0.4, S1 - 1.8], [4.4, 4.8, 1.8], 1.8));
const capCracks = [crack('right', 6, S0 + 3, S0 + 8, 5)];
const capMat = ctx => {
  if (ctx.z < S0 + 0.5 || ctx.face === 'under') { const s = spill(ctx, true, 3.8); if (s) return s; }
  // moss on the crown, dripping unevenly down the sides; a bare patch of rock on the shaded back
  const drip = S1 - 2.6 - hash(Math.floor((ctx.u - ctx.v) * 0.45), 2, 7) * 3.4;
  const bare = ctx.u > 10 && ctx.v < 7 && hash(Math.floor(ctx.u / 3), Math.floor(ctx.v / 3), 6) < 0.6;
  if (!bare && ctx.z > drip) return MOSS[ctx.i];
  if (!bare && ctx.z > drip - 0.7) return 'J';
  if (capCracks.some(f => f(ctx))) return ctx.vface === 'left' ? '5' : '6';
  return STONE[ctx.i];
};

// crystal: hexagonal bipyramid with a short prism waist, turned by `spin` around its axis
function crystal(zc, spin) {
  const R = 2.7, waist = 2.2, tip = 7.2, slope = R / (tip - waist), n = Math.hypot(1, slope);
  return p => {
    const du = p[0] - C, dv = p[1] - C, dz = Math.abs(p[2] - zc);
    let side = -1e9, cone = -1e9;
    for (let k = 0; k < 6; k++) {
      const a = spin + k * Math.PI / 3, r = du * Math.cos(a) + dv * Math.sin(a);
      side = Math.max(side, r - R);
      cone = Math.max(cone, (r + slope * (dz - waist) - R) / n);
    }
    return Math.max(side, cone, dz - tip);
  };
}
const crystalMat = (spin, zc) => ctx => {
  // facet index around the axis: alternate facets are one step apart, ridges catch the light
  const ang = Math.atan2(ctx.no[1], ctx.no[0]) - spin, f = ((Math.round(ang / (Math.PI / 3)) % 6) + 6) % 6;
  const ramp = ['k', 'l', 'l', 'm', 'n'];
  let i = clamp(ctx.i - (ctx.n[2] > 0.2 ? 1 : 0) + (f % 2 && ctx.i > 1 ? 1 : 0), 0, 4);
  if (Math.abs(ctx.z - zc) < 0.5 && ctx.i < 3) i = 0;    // bright girdle line
  return ramp[i];
};

// ---------------------------------------------------------------- stamps
const BLADES = [['.x.', 'xwx', 'xtx'], ['x..', 'wx.', 'tx.'], ['..x', '.xw', '.xt'], ['x', 'w', 't']];

// one part of the stack: 0 pedestal (z 0-16), 1 crystal (z 16-32), 2 capstone (z 32-48). Every part is drawn on the same
// 32x40 canvas with its own block's tile centre at row 30, so the three sprites share the pivot (0.5, 0.25) and stack by
// placing part n one block (16 px) above part n - 1.
function part(n, yaw, f) {
  const s = new Scene(W, H, 16, 22 + 16 * n, { yaw, cu: C, cv: C });
  s.zTop = 16 * n + H;
  const t = f / FRAMES, bob = Math.sin(t * 2 * Math.PI) * 1.1, spin = t * Math.PI / 3, zc = 26 + bob;

  if (n === 0) {
    s.add({ outline: 'O', solids: [{ d: pedestal, mat: pedestalMat }] });
    // grass at the foot (fixed to the object, so it turns with the view)
    for (const [u, v, b] of [[1.5, 9, 0], [4, 15.4, 1], [12.5, 15.6, 2], [15.4, 6, 3], [9, 15.8, 3], [15.6, 12, 0]])
      s.stampAt([u, v, 0], 1, 2, BLADES[b], { bias: 4 });
  }
  if (n === 2) s.add({ outline: 'O', solids: [{ d: capstone, mat: capMat }] });
  if (n === 1) {
    s.add({ outline: 'Q', bias: 3, casts: false, ao: 0, solids: [{ d: crystal(zc, spin), mat: crystalMat(spin, zc) }] });
    // sparkles: a few points drifting around the crystal, each living part of the loop
    for (let q = 0; q < 5; q++) {
      const ph = (t + q / 5) % 1;
      if (ph > 0.6) continue;
      const a = hash(q, 3, 11) * Math.PI * 2, r = 4.5 + hash(q, 4, 11) * 2.5, big = ph >= 0.15 && ph <= 0.45;
      const w = [C + Math.cos(a) * r, C + Math.sin(a) * r, zc - 6 + hash(q, 5, 11) * 10 + ph * 5];
      s.stampAt(w, big ? 1 : 0, big ? 1 : 0, big ? ['.l.', 'lkl', '.l.'] : ['l'], { bias: 6 });
    }
  }
  return s;
}

// pedestal and capstone are still (one frame per view), the crystal loops
const PARTS = [['pedestal', 1], ['crystal', FRAMES], ['cap', 1]];
PARTS.forEach(([name, frames], n) => {
  const dir = path.join(DIR, '..', 'crystal_shrine_' + name);
  writePalette(dir, PAL);
  for (let k = 0; k < VIEWS; k++) {
    writeAnim(dir, 'view' + (k + 1), Array.from({ length: frames }, (_, f) => {
      const { main, glow } = splitGlow(part(n, k * 360 / VIEWS, f).render(), GLOW);
      return frames > 1 ? { ms: MS, canvas: main, layers: { glow } } : { ms: MS, canvas: main };
    }));
  }
  console.log('crystal_shrine_' + name + ':', VIEWS, 'views x', frames, 'frames');
});
