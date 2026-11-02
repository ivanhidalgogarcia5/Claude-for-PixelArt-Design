// Ghost character (from a_game/ArtSource/Character/ghost/ghost.aseprite) plus RPG class outfits:
// warrior, mage, rogue, archer, cleric, peasant, miner, king, noble, merchant, general,
// fire_mage, ice_mage, necromancer, druid, knight, dark_knight, paladin, lumberjack, gatherer, rancher, fisher.
// Writes src/<anim>_<dir>.txt for S, SE, E, NE, N into sprites/ghost (no outfit) and sprites/ghost_<class>.
// W/SW/NW are horizontal flips done in the engine. Canvas 32x32, feet on row 31 like the original.
// The plain ghost is the player (idle, walk, run, jump, dash, punch, attack, swim, death, sword on a "weapon" layer);
// the classes are NPCs (idle, move, attack, death).
// The ghost parts are stamped as drawn in the original; outfits recolor the body and feet and add a hat,
// a held weapon and an off-hand item, each on its own layer with a dark outline.
// Usage: node sprites/ghost/generate.js   (then run tools/build.ps1 -Sprite ghost*)
const fs = require('fs');
const path = require('path');
const { Canvas, writeAnim, writePalette } = require('../../tools/pixgen');
const N = 32;
const SPRITES = path.join(__dirname, '..');

// ---------- ghost parts (exact pixels of the original) ----------
const HEAD = ['..cccccc..', '.cWWWWWWc.', 'cWWWWWWWWc', 'cWWWWWWWWc', 'cWWWWWWWWc', 'aeWWWWWWea', 'aeeeeeeeea', 'aeeeeeeeea', '.aeeeeeea.', '..aaaaaa..'];
const BODY = ['.bbbbbbbb.', '.eaaaaaae.', 'eWdggggWWe', 'eWWhhhWWWe', '.aWWWWWWa.', '.bWWWBWWb.', '..bbBBbb..'];
const HAND_L = ['..b.', '.aWW', 'bWWW', 'aWWa', '.aa.'];
const HAND_R = ['.b..', 'WWa.', 'WWWb', 'aWWa', '.aa.'];
const FOOT_L = ['bWWB', 'bWWc', '.aa.'];
const FOOT_R = ['BWWb', 'bWWb', '.aa.'];
const HEAD_X = 11, HEAD_Y = 15, BODY_X = 11, BODY_Y = 23;

const GHOST = { W: 'ffffff', h: 'e5e5e5', d: 'dadada', e: 'cecece', c: 'cccccc', g: 'c9c9c9', B: 'bbbbbb', b: 'b9b9b9', a: 'adadad', K: '212121' };
// Outfit keys, same meaning in every class palette:
// X Y Z garment light/mid/dark, P Q R hat, G H accent light/dark, M N T weapon metal light/dark/glint,
// w v wood light/dark, u t boots, k trim/guard/bowstring, O gear outline, f smear, S spark, F magic glow.
const COMMON = { O: '2e2a3d', f: 'ffffffa0', S: 'fff1a8', F: 'e8f6ffd0', T: 'ffffff', u: '8a5a3c', t: '5e3b2e', w: 'a9784b', v: '6e4a30', k: 'f2c94c' };

// ---------- views ----------
// w = weapon hand (the character's right hand), o = off hand; st = which hand stamp; grip = stamp-local grip pixel.
const VIEWS = {
  s: { eyes: [2, 7], w: { x: 9, y: 24, st: 'L' }, o: { x: 19, y: 24, st: 'R' }, f: [0, 1] },
  se: { eyes: [4, 8], w: { x: 10, y: 24, st: 'L' }, o: { x: 19, y: 24, st: 'R' }, f: [1, 1] },
  e: { eyes: [8], w: { x: 18, y: 25, st: 'R' }, o: { x: 9, y: 24, st: 'L', behind: true }, f: [1, 0] },
  ne: { eyes: [], w: { x: 19, y: 24, st: 'R' }, o: { x: 9, y: 24, st: 'L' }, f: [1, -1], back: true },
  n: { eyes: [], w: { x: 19, y: 24, st: 'R' }, o: { x: 9, y: 24, st: 'L' }, f: [0, -1], back: true },
};
const GRIP = { L: [2, 2], R: [1, 2] };
// screen offset of front decorations (cross, strap) per view; null = not visible
const FRONT_DX = { s: 0, se: 1, e: 3, ne: null, n: null };

// ---------- helpers ----------
const paste = (dst, src) => src.px.forEach((r, y) => r.forEach((k, x) => { if (k !== '.') dst.px[y][x] = k; }));
const stamp = (c, x, y, rows, map) => rows.forEach((r, j) => [...r].forEach((k, i) => c.set(x + i, y + j, map && map[k] || k)));
const DIRS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
const dirIndex = d => DIRS.findIndex(([x, y]) => x === d[0] && y === d[1]);
// directions passed when rotating from a to b the short way (a included, b excluded)
function sweep(a, b) {
  const ia = dirIndex(a), ib = dirIndex(b), out = [];
  const step = ((ib - ia + 8) % 8) <= 4 ? 1 : -1;
  for (let i = ia; i !== ib; i = (i + step + 8) % 8) out.push(DIRS[i]);
  return out;
}
const plus = (l, x, y, k, r = 1) => { l.set(x, y, k); for (let i = 1; i <= r; i++) { l.set(x - i, y, k); l.set(x + i, y, k); l.set(x, y - i, k); l.set(x, y + i, k); } };
const star = (l, x, y) => { plus(l, x, y, 'S', 2); l.set(x - 1, y - 1, 'T'); l.set(x + 1, y + 1, 'T'); l.set(x + 1, y - 1, 'T'); l.set(x - 1, y + 1, 'T'); l.set(x, y, 'T'); };

// hand position for a pose: base + class hold offset + pose offset
function handAt(view, which, cls, p) {
  const h = VIEWS[view][which];
  const hold = which === 'w' && cls.hold && cls.hold[view] || [0, 0];
  const d = p[which] || [0, 0];
  const x = h.x + hold[0] + d[0], y = h.y + hold[1] + d[1];
  return { x, y, st: h.st, behind: h.behind, gx: x + GRIP[h.st][0], gy: y + GRIP[h.st][1] };
}

// ---------- weapons ----------
// spec: back = pixels behind the grip, fwd = pixels from the grip outward ('+' = crossguard), head(l, x, y, d, side) at the tip;
// side (+1/-1) picks which side of the shaft one-sided heads (axe, sickle, crook) point to
function weapon(l, spec, gx, gy, d, side = 1) {
  spec.back.forEach((k, i) => l.set(gx - d[0] * (i + 1), gy - d[1] * (i + 1), k));
  spec.fwd.forEach((k, i) => {
    const x = gx + d[0] * (i + 1), y = gy + d[1] * (i + 1);
    if (k === '+') { l.set(x, y, 'k'); l.set(x - d[1], y + d[0], 'k'); l.set(x + d[1], y - d[0], 'k'); } else l.set(x, y, k);
  });
  const n = spec.fwd.length, tip = [gx + d[0] * n, gy + d[1] * n];
  if (spec.head) spec.head(l, tip[0], tip[1], d, side);
  return tip;
}
const smear = (l, spec, gx, gy, from, to) => sweep(from, to).forEach(d => {
  for (let i = 2; i <= spec.fwd.length; i++) l.set(gx + d[0] * i, gy + d[1] * i, 'f');
});

const SWORD = { back: ['v'], fwd: ['+', 'M', 'M', 'M', 'N', 'T'] };
const DAGGER = { back: ['v'], fwd: ['+', 'M', 'N', 'T'] };
const MACE = {
  back: ['v'], fwd: ['v', 'v', 'v'],
  head: (l, x, y, d) => { const cx = x + d[0], cy = y + d[1]; plus(l, cx, cy, 'M'); l.set(cx, cy, 'T'); l.set(cx + 1, cy + 1, 'N'); l.set(cx - 1, cy + 1, 'N'); l.set(cx + 1, cy - 1, 'M'); l.set(cx - 1, cy - 1, 'M'); },
};
const STAFF = {
  back: ['v', 'v', 'v', 'v'], fwd: ['w', 'w', 'w', 'w', 'w', 'v'],
  head: (l, x, y, d) => { const cx = x + d[0], cy = y + d[1]; l.set(cx, cy, 'M'); l.set(cx + 1, cy, 'N'); l.set(cx, cy - 1, 'M'); l.set(cx + 1, cy - 1, 'M'); l.set(cx, cy - 1, 'T'); },
};
const perp = d => [-d[1], d[0]];
const PITCHFORK = {
  back: ['v', 'v'], fwd: ['w', 'w', 'w', 'w', 'N'],
  head: (l, x, y, d) => { const p = perp(d); for (const o of [-1, 1]) { l.set(x + p[0] * o, y + p[1] * o, 'N'); l.set(x + p[0] * o + d[0], y + p[1] * o + d[1], 'M'); l.set(x + p[0] * o + d[0] * 2, y + p[1] * o + d[1] * 2, 'T'); } l.set(x + d[0], y + d[1], 'M'); l.set(x + d[0] * 2, y + d[1] * 2, 'T'); },
};
const PICKAXE = {
  back: ['v'], fwd: ['w', 'w', 'w', 'w', 'v'],
  head: (l, x, y, d) => { const p = perp(d); for (const o of [-1, 1]) { l.set(x + p[0] * o, y + p[1] * o, 'M'); l.set(x + p[0] * o * 2, y + p[1] * o * 2, 'M'); l.set(x + p[0] * o * 3 - d[0], y + p[1] * o * 3 - d[1], 'N'); } l.set(x, y, 'N'); },
};
const SCEPTER = {
  back: ['H'], fwd: ['G', 'H', 'G', 'H'],
  head: (l, x, y, d) => { const cx = x + d[0] * 2, cy = y + d[1] * 2; plus(l, cx, cy, 'G'); l.set(cx, cy, 'M'); l.set(cx + 1, cy + 1, 'H'); l.set(cx - 1, cy + 1, 'H'); l.set(cx + d[0] * 2, cy + d[1] * 2, 'T'); },
};
const RAPIER = { back: ['k'], fwd: ['+', 'M', 'M', 'M', 'M', 'M', 'T'] };
const SABER = { back: ['k'], fwd: ['+', 'M', 'M', 'M', 'M', 'N'] };
const CANE = { back: ['G'], fwd: ['w', 'w', 'w', 'w', 'v'] };
// shapes given as [along d, along perp] offsets from the tip
const shape = (l, x, y, d, pts, side = 1) => { const p = perp(d); pts.forEach(([a, b, k]) => l.set(x + d[0] * a + p[0] * b * side, y + d[1] * a + p[1] * b * side, k)); };
const GREATSWORD = { back: ['v', 'k'], fwd: ['+', 'M', 'M', 'M', 'M', 'M', 'N', 'T'] };
const HAMMER = {
  back: ['v'], fwd: ['w', 'w', 'w', 'w'],
  head: (l, x, y, d) => shape(l, x, y, d, [[1, -2, 'N'], [1, -1, 'M'], [1, 0, 'M'], [1, 1, 'M'], [1, 2, 'N'], [2, -2, 'N'], [2, -1, 'M'], [2, 0, 'T'], [2, 1, 'M'], [2, 2, 'N']]),
};
const AXE = {
  back: ['v'], fwd: ['w', 'w', 'w', 'w', 'v'],
  head: (l, x, y, d, side) => shape(l, x, y, d, [[-1, 1, 'N'], [0, 1, 'N'], [1, 1, 'N'], [-2, 2, 'M'], [-1, 2, 'M'], [0, 2, 'M'], [1, 2, 'M'], [2, 2, 'T'], [-1, 3, 'M'], [0, 3, 'T']], side),
};
const SICKLE = {
  back: ['v'], fwd: ['w', 'w', 'N'],
  head: (l, x, y, d, side) => shape(l, x, y, d, [[1, 0, 'M'], [2, 1, 'M'], [2, 2, 'M'], [1, 3, 'M'], [0, 3, 'T']], side),
};
const CROOK = {
  back: ['v', 'v', 'v'], fwd: ['w', 'w', 'w', 'w', 'w', 'w'],
  head: (l, x, y, d, side) => shape(l, x, y, d, [[1, 0, 'w'], [2, 1, 'w'], [2, 2, 'v'], [1, 3, 'v'], [0, 3, 'v']], side),
};
// fishing rod: the line hangs from the tip (fx layer, no outline) with a red float
const ROD = {
  back: ['v'], fwd: ['w', 'w', 'w', 'w', 'v', 'v', 'v'],
  fx: (l, [x, y]) => { for (let i = 1; i <= 4; i++) l.set(x + 1, y + i, 'k'); l.set(x + 1, y + 5, 'x'); l.set(x + 1, y + 6, 'W'); },
};
// staff heads: orb at the tip, like STAFF
const staffWith = head => ({ back: ['v', 'v', 'v', 'v'], fwd: ['w', 'w', 'w', 'w', 'w', 'v'], head });
const FIRE_STAFF = staffWith((l, x, y, d) => { const cx = x + d[0], cy = y + d[1]; l.set(cx, cy, 'M'); l.set(cx + 1, cy, 'N'); l.set(cx, cy - 1, 'G'); l.set(cx + 1, cy - 1, 'M'); l.set(cx, cy - 2, 'T'); l.set(cx + 1, cy - 3, 'G'); });
const ICE_STAFF = staffWith((l, x, y, d) => { const cx = x + d[0], cy = y + d[1]; l.set(cx, cy, 'N'); l.set(cx - 1, cy - 1, 'M'); l.set(cx, cy - 1, 'M'); l.set(cx + 1, cy - 1, 'N'); l.set(cx, cy - 2, 'T'); l.set(cx, cy - 3, 'M'); });
const SKULL_STAFF = staffWith((l, x, y, d) => { const cx = x + d[0], cy = y + d[1]; for (const [a, b] of [[-1, -2], [0, -2], [1, -2], [-1, -1], [1, -1], [0, -1]]) l.set(cx + a, cy + b, 'W'); l.set(cx - 1, cy - 1, 'M'); l.set(cx + 1, cy - 1, 'M'); l.set(cx, cy, 'e'); });
const LEAF_STAFF = staffWith((l, x, y, d) => { const cx = x + d[0], cy = y + d[1]; l.set(cx, cy, 'v'); l.set(cx + 1, cy - 1, 'v'); l.set(cx, cy - 2, 'v'); for (const [a, b, k] of [[-1, 0, 'M'], [-1, -1, 'N'], [1, -2, 'M'], [2, -2, 'N'], [-1, -3, 'M'], [0, -3, 'M']]) l.set(cx + a, cy + b, k); });
const orbOf =(gx, gy, d) => [gx + d[0] * 7 + (d[0] >= 0 ? 0 : 0), gy + d[1] * 7 - 1];

// bow: limbs curve back away from the facing; vertical (facing e: dir +1) or horizontal (facing s: +1, n: -1)
const BEND = [2, 1, 1, 0, 0, 0, 1, 1, 2];
function bow(L, gx, gy, axis, dir, pull) {
  const P = (along, across) => axis === 'v' ? [gx + across * dir, gy + along] : [gx + along, gy + across * dir];
  for (let i = -4; i <= 4; i++) { const [x, y] = P(i, -BEND[i + 4]); L.wpn.set(x, y, Math.abs(i) <= 1 ? 'v' : 'w'); }
  const top = P(-4, -3), bot = P(4, -3), mid = P(0, -3 - (pull || 0));
  L.fx.line(top[0], top[1], mid[0], mid[1], 'k');
  L.fx.line(mid[0], mid[1], bot[0], bot[1], 'k');
  return mid;
}
function arrow(l, x, y, d, len = 6) {
  l.set(x - d[0], y - d[1], 'G');
  for (let i = 0; i < len; i++) l.set(x + d[0] * i, y + d[1] * i, 'v');
  l.set(x + d[0] * len, y + d[1] * len, 'M');
}

// ---------- hats ----------
const span = (l, y, x0, x1, pick) => { for (let x = x0; x <= x1; x++) l.set(x, y, pick(x)); };
const shade3 = (x0, x1) => x => x <= x0 + 1 ? 'P' : x >= x1 - 1 ? 'R' : 'Q';

function helmet(l, hx, hy, view) {
  const S = (r, a, b) => span(l, hy + r, hx + a, hx + b, x => x - hx <= a + 1 && r <= 1 ? 'P' : x - hx >= b - 1 ? 'R' : 'Q');
  S(-1, 2, 7); S(0, 1, 8); S(1, 0, 9); S(2, 0, 9);
  span(l, hy + 3, hx - 1, hx + 10, x => (x - hx) % 3 === 1 ? 'P' : 'R');
  for (const [x, y, k] of [[-1, 2, 'H'], [-1, 1, 'G'], [-2, 1, 'G'], [-2, 0, 'G'], [-2, -1, 'G'], [-3, -2, 'G']]) {
    l.set(hx + x, hy + y, k); l.set(hx + 9 - x, hy + y, k === 'G' && y >= 0 ? 'H' : k);
  }
  return [hx, hx + 9, hy + 4, hy + 9];
}

function wizardHat(l, hx, hy, view) {
  const tip = view === 'e' || view === 'n' || view === 'ne' ? -1 : 1;
  span(l, hy + 3, hx - 2, hx + 11, x => x - hx < 1 ? 'P' : x - hx > 8 ? 'R' : 'Q');
  span(l, hy + 2, hx + 0, hx + 9, () => 'G');
  const rows = [[1, 1, 8], [0, 1, 8], [-1, 2, 7], [-2, 2, 7], [-3, 3, 6], [-4, 3, 6], [-5, 4, 6], [-6, 4, 5]];
  for (const [r, a, b] of rows) span(l, hy + r, hx + a, hx + b, shade3(hx + a, hx + b));
  // floppy tip
  const t = [[4, -7, 'Q'], [5, -7, 'Q'], [6, -7, 'R'], [6, -8, 'Q'], [7, -8, 'R'], [8, -8, 'R'], [9, -8, 'R']];
  t.forEach(([x, y, k]) => l.set(hx + (tip > 0 ? x : 9 - x), hy + y, k));
  l.set(hx + (tip > 0 ? 3 : 6), hy - 1, 'G');
  return [hx, hx + 9, hy + 4, hy + 9];
}

// hood over the head; scarf = G/H band over the lower face, shadow = the face is a dark hollow with glowing E eyes
const makeHood = ({ scarf = false, shadow = false } = {}) => function (l, hx, hy, view) {
  const rows = [[-2, 4, 5], [-1, 2, 7], [0, 1, 8], [1, 0, 9], [2, 0, 9], [3, -1, 10], [4, -1, 10], [5, -1, 10], [6, -1, 10], [7, -1, 10], [8, -1, 10], [9, 0, 9]];
  const open = { s: [1, 8], se: [2, 9], e: [5, 9] }[view];
  for (const [r, a, b] of rows) span(l, hy + r, hx + a, hx + b, x => {
    const i = x - hx;
    if (open && r >= 3 && r <= 8 && i >= open[0] && i <= open[1]) return shadow ? 'R' : '.';
    if (open && r >= 3 && r <= 8 && (i === open[0] - 1 || i === open[1] + 1)) return 'R';
    return i <= a + 1 ? 'P' : i >= b - 1 ? 'R' : 'Q';
  });
  if (open && scarf) span(l, hy + 7, hx + open[0], hx + open[1], () => 'G'), span(l, hy + 8, hx + open[0], hx + open[1], () => 'H');
  if (open && shadow) VIEWS[view].eyes.forEach(x => { l.set(hx + x, hy + 5, 'E'); l.set(hx + x, hy + 6, 'E'); });
  if (view === 'e') { l.set(hx - 2, hy + 2, 'Q'); l.set(hx - 2, hy + 3, 'R'); l.set(hx - 3, hy + 3, 'R'); }
  return open && [hx + open[0], hx + open[1], hy + 3, hy + (scarf ? 6 : 8)];
};
const hood = makeHood({ scarf: true });

function cap(l, hx, hy, view) {
  const rows = [[-2, 3, 6], [-1, 2, 7], [0, 1, 8], [1, 1, 8], [2, 0, 9]];
  for (const [r, a, b] of rows) span(l, hy + r, hx + a, hx + b, shade3(hx + a, hx + b));
  span(l, hy + 3, hx - 1, hx + 10, x => x - hx < 2 ? 'Q' : 'R');
  // pointed back of the cap in side views
  if (view === 'e') { l.set(hx - 2, hy + 2, 'Q'); l.set(hx - 3, hy + 3, 'R'); l.set(hx - 2, hy + 3, 'R'); }
  if (view === 'se') { l.set(hx - 2, hy + 3, 'R'); }
  const fx = view === 'n' || view === 'ne' ? -1 : 1;
  const feather = [[9, 0, 'H'], [10, -1, 'G'], [10, -2, 'G'], [11, -3, 'G'], [11, -4, 'G'], [12, -5, 'G']];
  feather.forEach(([x, y, k]) => l.set(hx + (fx > 0 ? x : 9 - x), hy + y, k));
  return [hx, hx + 9, hy + 4, hy + 9];
}

function halo(l, hx, hy, view) {
  const w = view === 'e' ? [3, 6] : [2, 7];
  span(l, hy - 5, hx + w[0], hx + w[1], () => 'G');
  l.set(hx + w[0] - 1, hy - 4, 'G'); l.set(hx + w[1] + 1, hy - 4, 'G');
  span(l, hy - 3, hx + w[0], hx + w[1], () => 'H');
}

const FACE = (hx, hy, top = 4) => [hx, hx + 9, hy + top, hy + 9];
const isBack = view => view === 'n' || view === 'ne';
// x of a front detail (lamp, gem, cockade) for each view; null from behind
const frontCol = (view, s) => ({ s, se: s + 1, e: 8 }[view] ?? null);

function strawHat(l, hx, hy, view) {
  const w = view === 'e' ? [-2, 11] : [-3, 12];
  span(l, hy + 3, hx + w[0], hx + w[1], x => x - hx < 1 ? 'P' : x - hx > 8 ? 'R' : (x - hx) % 4 === 2 ? 'R' : 'Q');
  span(l, hy + 2, hx + w[0] + 2, hx + w[1] - 2, x => x - hx < 2 ? 'P' : x - hx > 7 ? 'R' : 'Q');
  span(l, hy + 1, hx + 2, hx + 7, () => 'G');
  span(l, hy + 0, hx + 2, hx + 7, shade3(hx + 2, hx + 7));
  span(l, hy - 1, hx + 3, hx + 6, shade3(hx + 3, hx + 6));
  return FACE(hx, hy);
}

function hardHat(l, hx, hy, view) {
  const S = (r, a, b) => span(l, hy + r, hx + a, hx + b, x => x - hx <= a + 1 ? 'P' : x - hx >= b - 1 ? 'R' : 'Q');
  S(-1, 2, 7); S(0, 1, 8); S(1, 0, 9); S(2, 0, 9);
  span(l, hy + 3, hx - 1, hx + 10, x => x - hx < 1 ? 'Q' : 'R');
  const lx = frontCol(view, 4);
  if (lx !== null) { const a = Math.min(lx, 8); l.set(hx + a, hy + 0, 'H'); l.set(hx + a + 1, hy + 0, 'H'); l.set(hx + a, hy + 1, 'G'); l.set(hx + a + 1, hy + 1, 'T'); }
  return FACE(hx, hy);
}

function crown(l, hx, hy, view) {
  span(l, hy + 3, hx + 0, hx + 9, x => x - hx < 2 ? 'P' : x - hx > 7 ? 'R' : 'Q');
  span(l, hy + 2, hx + 0, hx + 9, x => x - hx < 2 ? 'P' : x - hx > 7 ? 'R' : 'Q');
  for (const [x, y] of [[0, 1], [1, 1], [4, 1], [5, 1], [8, 1], [9, 1], [0, 0], [4, 0], [5, 0], [9, 0], [4, -1], [5, -1]]) l.set(hx + x, hy + y, x < 2 ? 'P' : x > 7 ? 'R' : 'Q');
  const g = frontCol(view, 4);
  if (g !== null) { l.set(hx + Math.min(g, 8), hy + 2, 'M'); if (view !== 'e') { l.set(hx + g - 3, hy + 2, 'N'); l.set(hx + g + 3, hy + 2, 'N'); } }
  return FACE(hx, hy);
}

function cavalierHat(l, hx, hy, view) {
  span(l, hy + 3, hx - 2, hx + 11, x => x - hx < 1 ? 'P' : x - hx > 8 ? 'R' : 'Q');
  span(l, hy + 2, hx + 1, hx + 8, () => 'H');
  for (const [r, a, b] of [[1, 1, 8], [0, 1, 8], [-1, 2, 7]]) span(l, hy + r, hx + a, hx + b, shade3(hx + a, hx + b));
  const m = isBack(view) || view === 'e' ? -1 : 1, X = x => hx + (m > 0 ? x : 9 - x);
  [[6, -2], [7, -3], [8, -3], [9, -3], [10, -2], [11, -1], [12, 0], [12, 1]].forEach(([x, y]) => l.set(X(x), hy + y, 'G'));
  [[7, -2], [8, -2], [9, -2], [10, -1], [11, 0]].forEach(([x, y]) => l.set(X(x), hy + y, 'H'));
  return FACE(hx, hy);
}

function turban(l, hx, hy, view) {
  for (const [r, a, b] of [[-2, 3, 6], [-1, 1, 8], [0, 0, 9], [1, 0, 9], [2, 0, 9], [3, 0, 9]])
    span(l, hy + r, hx + a, hx + b, x => (x - hx + r) % 4 === 0 ? 'R' : shade3(hx + a, hx + b)(x));
  const g = frontCol(view, 4);
  if (g !== null) { const a = Math.min(g, 8); l.set(hx + a, hy + 1, 'M'); l.set(hx + a + 1, hy + 1, 'N'); l.set(hx + a, hy, 'G'); }
  return FACE(hx, hy);
}

// closed helm with an eye slit; E = eye glow. extra: 'plume' | 'horns' | 'wings'
const greatHelm = extra => function (l, hx, hy, view) {
  for (const [r, a, b] of [[-1, 2, 7], [0, 1, 8], [1, 0, 9], [2, 0, 9], [3, 0, 9], [4, 0, 9], [5, 0, 9], [6, 0, 9], [7, 0, 9], [8, 1, 8]])
    span(l, hy + r, hx + a, hx + b, shade3(hx + a, hx + b));
  const slit = { s: [1, 8], se: [2, 9], e: [5, 9] }[view];
  if (slit) {
    span(l, hy + 5, hx + slit[0], hx + slit[1], () => 'O');
    VIEWS[view].eyes.forEach(x => l.set(hx + x, hy + 5, 'E'));
    const rx = { s: 4, se: 5, e: 8 }[view];
    for (let r = 0; r <= 8; r++) if (r !== 5) l.set(hx + rx, hy + r, 'P');
    if (view !== 'e') for (const r of [7]) [rx - 2, rx + 2].forEach(x => l.set(hx + x, hy + r, 'R'));
  }
  const back = isBack(view) || view === 'e' ? -1 : 1, X = x => hx + (back > 0 ? x : 9 - x);
  if (extra === 'plume') [[4, -2], [5, -2], [5, -3], [6, -3], [6, -4], [7, -4], [7, -5], [8, -5], [8, -4]].forEach(([x, y], i) => l.set(X(x), hy + y, i % 3 === 2 ? 'H' : 'G'));
  if (extra === 'horns') for (const [x, y, k] of [[0, 0, 'H'], [-1, -1, 'G'], [-1, -2, 'G'], [-2, -3, 'G'], [-2, -4, 'G']]) { l.set(hx + x, hy + y, k); l.set(hx + 9 - x, hy + y, k); }
  if (extra === 'wings') for (const [x, y, k] of [[-1, 2, 'H'], [-1, 1, 'G'], [-2, 1, 'G'], [-2, 0, 'G'], [-3, 0, 'G'], [-3, -1, 'G'], [-2, 2, 'H'], [-3, 1, 'H']]) { l.set(hx + x, hy + y, k); l.set(hx + 9 - x, hy + y, k); }
};

function antlers(l, hx, hy, view) {
  span(l, hy + 3, hx - 1, hx + 10, x => (x - hx) % 3 === 0 ? 'R' : (x - hx) % 3 === 1 ? 'P' : 'Q');
  span(l, hy + 2, hx + 0, hx + 9, x => (x - hx) % 3 === 2 ? 'P' : 'Q');
  for (const [x, y] of [[1, 1], [1, 0], [0, -1], [0, -2], [-1, -3], [-1, -4], [1, -3], [2, -4]]) { l.set(hx + x, hy + y, 'G'); l.set(hx + 9 - x, hy + y, 'H'); }
  return FACE(hx, hy);
}

function beanie(l, hx, hy, view) {
  for (const [r, a, b] of [[-1, 2, 7], [0, 1, 8], [1, 0, 9], [2, 0, 9]]) span(l, hy + r, hx + a, hx + b, shade3(hx + a, hx + b));
  span(l, hy + 3, hx - 1, hx + 10, x => (x - hx) % 2 ? 'Q' : 'R');
  l.set(hx + 4, hy - 2, 'G'); l.set(hx + 5, hy - 2, 'H'); l.set(hx + 4, hy - 3, 'G'); l.set(hx + 5, hy - 3, 'G');
  return FACE(hx, hy);
}

function headscarf(l, hx, hy, view) {
  for (const [r, a, b] of [[-1, 2, 7], [0, 1, 8], [1, 0, 9], [2, 0, 9], [3, 0, 9]]) span(l, hy + r, hx + a, hx + b, x => r === 3 ? 'R' : shade3(hx + a, hx + b)(x));
  if (!isBack(view)) [[2, 1], [6, 0], [4, 2]].forEach(([x, y]) => l.set(hx + x + (view === 'se' ? 1 : 0), hy + y, 'G'));
  const k = view === 'e' ? [[-1, 3], [-2, 4], [-2, 5]] : isBack(view) ? [[4, 4], [5, 4], [4, 5], [6, 5]] : [[10, 3], [11, 4], [11, 5]];
  k.forEach(([x, y]) => l.set(hx + x, hy + y, 'Q'));
  return isBack(view) ? null : FACE(hx, hy);
}

function cowboyHat(l, hx, hy, view) {
  const w = view === 'e' ? [-2, 11] : [-3, 12];
  span(l, hy + 3, hx + w[0] + 1, hx + w[1] - 1, x => x - hx < 1 ? 'P' : x - hx > 8 ? 'R' : 'Q');
  l.set(hx + w[0], hy + 2, 'P'); l.set(hx + w[1], hy + 2, 'R');
  span(l, hy + 2, hx + 1, hx + 8, () => 'H');
  for (const [r, a, b] of [[1, 1, 8], [0, 1, 8], [-1, 1, 3], [-1, 6, 8]]) span(l, hy + r, hx + a, hx + b, shade3(hx + 1, hx + 8));
  span(l, hy, hx + 4, hx + 5, () => 'R');
  return FACE(hx, hy);
}

function souwester(l, hx, hy, view) {
  const w = view === 'e' ? [-4, 10] : isBack(view) ? [-3, 12] : [-2, 11];
  span(l, hy + 3, hx + w[0], hx + w[1], x => x - hx < 1 ? 'P' : x - hx > 8 ? 'R' : 'Q');
  if (isBack(view) || view === 'e') span(l, hy + 4, hx + w[0] + (view === 'e' ? 0 : 1), hx + (view === 'e' ? 0 : w[1] - 1), () => 'R');
  for (const [r, a, b] of [[-1, 2, 7], [0, 1, 8], [1, 1, 8], [2, 0, 9]]) span(l, hy + r, hx + a, hx + b, shade3(hx + a, hx + b));
  return FACE(hx, hy, 4);
}

// kite shield on the off hand: x field with a k cross from the front, wood from behind
function kiteShield(L, view, O) {
  const back = VIEWS[view].back, cx = O.gx + (back ? -1 : 1), cy = O.gy - 1;
  const narrow = view === 'se' || view === 'ne' ? 1 : view === 'e' ? 2 : 0;
  [2, 3, 3, 3, 2, 2, 1, 0].forEach((h, i) => {
    const hw = Math.max(h - narrow, 0), y = cy - 3 + i;
    for (let x = cx - hw; x <= cx + hw; x++) {
      const edge = x === cx - hw || x === cx + hw || i === 0;
      L.wpn.set(x, y, back ? (i === 3 ? 'v' : 'w') : edge ? (x <= cx ? 'P' : 'R') : (x === cx || i === 2) && view !== 'e' ? 'k' : 'x');
    }
  });
}

function bicorne(l, hx, hy, view) {
  const rows = view === 'e'
    ? [[2, 1, 8], [1, 1, 8], [0, 2, 7], [-1, 2, 7], [-2, 3, 6], [-3, 4, 5]]
    : view === 'se' || view === 'ne'
      ? [[2, -1, 10], [1, 0, 9], [0, 1, 8], [-1, 2, 7], [-2, 3, 6]]
      : [[2, -2, 11], [1, -1, 10], [0, 0, 9], [-1, 1, 8], [-2, 3, 6]];
  for (const [r, a, b] of rows) span(l, hy + r, hx + a, hx + b, r === 2 ? (() => 'G') : shade3(hx + a, hx + b));
  const g = frontCol(view, 6);
  if (g !== null) { const a = Math.min(g, 7); l.set(hx + a, hy + 0, 'x'); l.set(hx + a + 1, hy + 0, 'x'); l.set(hx + a, hy + 1, 'x'); l.set(hx + a + 1, hy + 1, 'W'); }
  return FACE(hx, hy, 3);
}

// ---------- classes ----------
const ROBE = { W: 'X', h: 'X', d: 'Y', g: 'Y', e: 'Y', c: 'Y', B: 'Y', b: 'Z', a: 'Z' };
const BOOTS = { W: 'u', h: 'u', d: 'u', g: 't', e: 't', c: 't', B: 't', b: 't', a: 't' };

// melee swing per view: hand offset, weapon direction, smear from direction, spark at the tip
const MELEE = {
  s: [{ w: [-1, -2], d: [-1, -1], hy: 0 }, { w: [1, -5], d: [0, -1], from: [-1, -1] }, { w: [4, -1], d: [1, 1], from: [0, -1], spark: 1, hy: 1 }, { w: [1, 0], d: [0, -1] }],
  se: [{ w: [-1, -2], d: [-1, -1] }, { w: [1, -5], d: [0, -1], from: [-1, -1] }, { w: [4, -1], d: [1, 1], from: [0, -1], spark: 1, hy: 1 }, { w: [1, 0], d: [0, -1] }],
  e: [{ w: [-3, -2], d: [-1, -1] }, { w: [0, -3], d: [1, -1], from: [-1, -1] }, { w: [3, 0], d: [1, 0], from: [1, -1], spark: 1 }, { w: [1, 0], d: [1, -1] }],
  ne: [{ w: [-1, 1], d: [1, 1] }, { w: [1, -1], d: [1, 0], from: [1, 1] }, { w: [2, -3], d: [1, -1], from: [1, 0], spark: 1 }, { w: [0, 0], d: [0, -1] }],
  n: [{ w: [1, -1], d: [1, -1] }, { w: [-1, -4], d: [0, -1], from: [1, -1] }, { w: [-3, -5], d: [-1, -1], from: [0, -1], spark: 1 }, { w: [0, 0], d: [0, -1] }],
};
const MELEE_MS = [140, 60, 120, 140];

function meleeClass(spec, rest) {
  return {
    hold: { s: [-1, 0], se: [-2, 0], e: [1, 0], ne: [1, 0], n: [1, 0] },
    attack: view => MELEE[view].map((p, i) => ({ ...p, ms: MELEE_MS[i] })),
    weapon(L, view, W, p) {
      const d = p.d || rest[view];
      if (p.from) smear(L.smear, spec, W.gx, W.gy, p.from, d);
      // one-sided heads point away from the body: the weapon hand is on the left in S and SE
      const tip = weapon(L.wpn, spec, W.gx, W.gy, d, view === 's' || view === 'se' ? -1 : 1);
      if (spec.fx) spec.fx(L.fx, tip, d, p);
      if (p.spark) star(L.fx, tip[0] + d[0], tip[1] + d[1]);
    },
    dropped: L => weapon(L.wpn, spec, 22, 30, [1, 0]),
  };
}

// cast: raise the staff (orb glows), thrust it (flash), bolt leaves the orb, recover. staff = weapon spec of 6 fwd pixels.
function mageClass(staff) {
  return {
    hold: { s: [-1, 0], se: [-2, 0], e: [2, 0], ne: [1, 0], n: [1, 0] },
    attack: view => {
      const f = VIEWS[view].f;
      // front views keep the staff upright on the near side so it never crosses the face
      const tilt = { s: [0, -1], se: [0, -1], e: [1, -1], ne: [1, -1], n: [0, -1] }[view];
      const hw = view === 's' || view === 'se' ? [0, -1] : [f[0] * 2, -2 + Math.max(f[1], 0)];
      return [
        { w: [0, -2], glow: 1, ms: 160 },
        { w: hw, d: tilt, glow: 2, ms: 80 },
        { w: hw, d: tilt, bolt: 1, ms: 140 },
        { w: [0, 0], ms: 160 },
      ];
    },
    weapon(L, view, W, p) {
      const d = p.d || [0, -1];
      weapon(L.wpn, staff, W.gx, W.gy, d);
      const ox = W.gx + d[0] * 7, oy = W.gy + d[1] * 7 - 1;
      if (p.glow === 1) [[-2, 0], [2, -1], [0, -3], [1, 2]].forEach(([x, y]) => L.fx.set(ox + x, oy + y, 'F'));
      if (p.glow === 2) { plus(L.fx, ox, oy, 'F', 2); L.fx.set(ox, oy, 'T'); }
      if (p.bolt) {
        // the bolt leaves the orb toward the facing, kept clear of the head in the front views
        const f = { s: [-1, 1], se: [-1, 1], e: [1, 0], ne: [1, -1], n: [0, -1] }[view];
        const bx = ox + f[0] * 4, by = oy + f[1] * 4;
        for (let i = 1; i <= 2; i++) L.fx.set(ox + f[0] * i, oy + f[1] * i, 'F');
        star(L.fx, bx, by); L.fx.set(bx, by, 'M');
      }
    },
    dropped: L => weapon(L.wpn, staff, 23, 30, [1, 0]),
  };
}

// helmeted classes wear gauntlets: the ghost hands take the armor ramp
const GAUNTLETS = { W: 'X', b: 'Y', a: 'Z' };
const UPRIGHT = { s: [0, -1], se: [0, -1], e: [1, -1], ne: [0, -1], n: [0, -1] };

const CLASSES = {
  // the player: no outfit, its own move set (see playerAnims)
  // A C afterimage near/far, q ripple, p water line on the body, D body seen under water
  ghost: {
    pal: { A: 'dcebff90', C: 'dcebff48', q: 'e4f6ff', p: 'a8d8f2', D: '8fc8eb70' },
  },

  warrior: {
    pal: { X: 'c8464a', Y: '9b3043', Z: '66213b', P: 'e2e8f0', Q: 'a3afc2', R: '6b7591', G: 'f3e3b8', H: 'c4a978', M: 'e6edf5', N: '9aa6bd', k: 'f2c14e' },
    body: ROBE, feet: BOOTS, hat: helmet,
    deco(l, view, by) { span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'v'); const dx = FRONT_DX[view]; if (dx !== null) l.set(BODY_X + 4 + dx, BODY_Y + 4 + by, 'k'); },
    ...meleeClass(SWORD, UPRIGHT),
    // round shield on the off hand: face (red field, gold boss) from the front, wooden back from behind
    offItem(L, view, O) {
      const cx = O.gx + (view === 'n' || view === 'ne' ? -1 : 1), cy = O.gy;
      const back = VIEWS[view].back, rx = view === 'se' || view === 'ne' ? 2.6 : view === 'e' ? 1.6 : 3.6;
      L.wpn.ellipse(cx + 0.5, cy + 0.5, rx, 3.6, (dx, dy) => {
        if (back) return Math.abs(dy) < 0.25 ? 'v' : 'w';
        if (dx * dx + dy * dy > 0.55) return dx + dy < 0 ? 'P' : 'R';
        return dx + dy < -0.2 ? 'X' : 'Y';
      });
      if (!back && view !== 'e') L.wpn.set(cx, cy, 'k');
    },
    dropped(L) {
      weapon(L.wpn, SWORD, 22, 30, [1, 0]);
      L.wpn.ellipse(6, 29.5, 3.5, 1.5, (dx, dy) => dx * dx + dy * dy > 0.5 ? 'Q' : 'X');
    },
  },

  mage: {
    pal: { X: '7b68d6', Y: '574aab', Z: '3a3178', P: '7e6ee0', Q: '5547ad', R: '372d74', G: 'f2c94c', H: 'b5832f', M: 'a8f4ff', N: '45b5e6', F: 'b8f4ffd0' },
    body: ROBE, feet: ROBE, hat: wizardHat,
    deco(l, view, by) { span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'G'); },
    ...mageClass(STAFF),
  },

  rogue: {
    pal: { X: '5d6878', Y: '3f4858', Z: '2a303f', P: '5f6a7d', Q: '434c5e', R: '2c3242', G: 'c04a54', H: '86303f', M: 'e0e8f2', N: '8d99ae', u: '6b4a36', t: '45302a', k: 'c9a24a' },
    body: ROBE, feet: BOOTS, hat: hood,
    deco(l, view, by) {
      span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'v');
      const dx = FRONT_DX[view];
      if (dx !== null) for (let i = 0; i < 3; i++) l.set(BODY_X + 2 + dx + i, BODY_Y + 2 + i + by, 'v');
    },
    ...meleeClass(DAGGER, { s: [0, 1], se: [0, 1], e: [1, 1], ne: [0, 1], n: [0, 1] }),
    // the empty hood would hide the puddle: leave the scarf on it instead
    puddleDeco(c) { for (let x = 11; x <= 20; x++) c.set(x, 27 + (x > 17 ? 1 : 0), 'G'); c.set(21, 29, 'H'); c.set(22, 30, 'H'); },
  },

  archer: {
    pal: { X: '6fb352', Y: '488a43', Z: '2f5d39', P: '86c95e', Q: '569a48', R: '356a3b', G: 'e05a47', H: 'a23a3e', M: 'd9e2ea', N: '8b97ab', w: 'b07c4a', v: '764e31', k: 'efe6cf' },
    body: ROBE, feet: BOOTS, hat: cap,
    deco(l, view, by) {
      span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'v');
      const dx = FRONT_DX[view];
      if (dx !== null) for (let i = 0; i < 4; i++) l.set(BODY_X + 1 + dx + i * 2, BODY_Y + 2 + i + by, 'v'), l.set(BODY_X + 2 + dx + i * 2, BODY_Y + 2 + i + by, 'v');
    },
    // quiver: over the right shoulder, seen behind the head from the front and on the back from behind
    backItem(L, view, hy) {
      const q = { s: [8, 20, -1], se: [9, 20, -1], e: [9, 21, -1], ne: [19, 20, 1], n: [19, 20, 1] }[view];
      const [x, y, s] = q;
      for (let i = 0; i < 6; i++) { L.wpn.set(x + (s > 0 ? -1 : 1) * (i >> 1), y + 2 + i + hy, i % 2 ? 'v' : 'w'); L.wpn.set(x + 1 + (s > 0 ? -1 : 1) * (i >> 1), y + 2 + i + hy, 'v'); }
      L.wpn.set(x, y + hy, 'G'); L.wpn.set(x + 1, y + 1 + hy, 'G'); L.wpn.set(x + 1, y + hy, 'H');
    },
    offItem(L, view, O) {
      const back = VIEWS[view].back;
      bow(L, O.gx + (back ? -1 : 1), O.gy, 'v', back ? -1 : 1, 0);
    },
    attack: view => [
      { draw: 1, pull: 2, ms: 160 }, { draw: 1, pull: 3, ms: 140 }, { release: 1, ms: 80 }, { release: 2, ms: 160 },
    ].map(p => ({ ...p, hideOff: true })),
    weapon(L, view, W, p, O) {
      if (!p.draw && !p.release) return;
      const f = VIEWS[view].f, pull = p.draw ? p.pull : 0;
      // S: bow across the chest, string drawn to the chin, arrow pointing at the camera.
      // N: bow raised just above the head, arrow pointing away; the string hand is hidden by the head.
      if (view === 's' || view === 'n') {
        const gy = view === 's' ? 30 : 14, dir = f[1];
        const mid = bow(L, 16, gy, 'h', dir, pull);
        if (p.draw) arrow(L.wpn, 16, mid[1] + dir, [0, dir], view === 's' ? gy + 2 - mid[1] - 1 : 8 + pull);
        if (view === 'n' && p.release === 1) for (let y = 2; y <= 8; y++) L.fx.set(16, y, y < 4 ? 'v' : 'f');
        if (view === 'n' && p.release === 2) for (let y = 1; y <= 7; y += 2) L.fx.set(16, y, 'f');
        if (view === 's' && p.release) for (const [x, y] of [[13, 31], [19, 31], [12, 30], [20, 30]]) L.fx.set(x, y, p.release === 1 ? 'S' : 'f');
        return;
      }
      const g = { se: [24, 27], e: [25, 27], ne: [24, 24] }[view];
      const mid = bow(L, g[0], g[1], 'v', 1, pull);
      if (p.draw) arrow(L.wpn, mid[0] + 1, mid[1], [1, 0], 6);
      if (p.release === 1) for (let x = g[0] + 2; x < 32; x++) L.fx.set(x, g[1], x > 28 ? 'v' : 'f');
      if (p.release === 2) for (let x = g[0] + 3; x < 32; x += 2) L.fx.set(x, g[1], 'f');
    },
    // the bow hand moves to the bow; the string hand pulls back to the bow's string
    handsFor(view, p) {
      if (!p.draw && !p.release) return null;
      const pull = p.draw ? p.pull : 0;
      if (view === 's') return { o: [14, 27], w: [14, 27 - pull - 2] };
      if (view === 'n') return { o: [14, 12], w: null };
      const g = { se: [24, 27], e: [25, 27], ne: [24, 24] }[view];
      return { o: [g[0] - 1, g[1] - 2], w: [g[0] - 6 - pull + (p.release ? -1 : 0), g[1] - 2] };
    },
    dropped(L) { bow(L, 24, 29, 'h', 1, 0); },
  },

  cleric: {
    pal: { X: '7fbde8', Y: '4b86c4', Z: '30558f', G: 'ffe48a', H: 'e0a93a', M: 'f2d26b', N: 'b98a30', T: 'fff6c8', k: 'f2c94c', F: 'fff2a8d0' },
    body: ROBE, feet: ROBE, hat: halo, hatGlow: true,
    deco(l, view, by) {
      span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'k');
      const dx = FRONT_DX[view];
      if (dx !== null && dx < 3) { const x = BODY_X + 4 + dx, y = BODY_Y + 2 + by; l.set(x, y, 'k'); l.set(x, y + 1, 'k'); l.set(x - 1, y + 1, 'k'); l.set(x + 1, y + 1, 'k'); l.set(x, y + 2, 'k'); }
    },
    ...(() => {
      const m = meleeClass(MACE, UPRIGHT);
      const hit = m.weapon;
      return { ...m, weapon(L, view, W, p) { hit(L, view, W, p); if (p.spark) { const f = VIEWS[view].f; [[-4, 1], [4, 0], [-2, -3], [3, -3]].forEach(([x, y]) => plus(L.fx, W.gx + f[0] * 4 + x, W.gy + f[1] * 4 + y, 'F')); } } };
    })(),
  },

  peasant: {
    pal: { X: 'c2a47a', Y: '967a58', Z: '654f3d', P: 'f0d98c', Q: 'cfae5c', R: '93733b', G: 'b5493f', H: '7d2f33', M: 'c9d1db', N: '7f8a9c', k: 'd9b77c' },
    body: ROBE, feet: BOOTS, hat: strawHat,
    deco(l, view, by) {
      span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, x => (x - BODY_X) % 3 === 1 ? 'Z' : 'k');
      const dx = FRONT_DX[view];
      if (dx !== null && dx < 3) { l.set(BODY_X + 6 + dx, BODY_Y + 2 + by, 'Z'); l.set(BODY_X + 7 + dx, BODY_Y + 2 + by, 'Y'); }
    },
    ...meleeClass(PITCHFORK, UPRIGHT),
  },

  miner: {
    pal: { X: '5b7fb5', Y: '3f5f94', Z: '2b4170', P: 'f5d04a', Q: 'd9a22e', R: '9a6a24', G: 'fff3b0', H: '6b5a40', M: 'c3ccd8', N: '737f94', k: 'd9a22e', F: 'fff3b0b0' },
    body: ROBE, feet: BOOTS, hat: hardHat,
    deco(l, view, by) {
      const dx = FRONT_DX[view] ?? 0;
      for (const sx of view === 'e' ? [5] : [2, 7]) for (let r = 2; r <= 5; r++) l.set(BODY_X + sx + (view === 'e' ? 0 : dx), BODY_Y + r + by, r === 2 && !isBack(view) ? 'k' : 'Z');
    },
    ...meleeClass(PICKAXE, UPRIGHT),
  },

  king: {
    pal: { X: 'c43a4a', Y: '8f2440', Z: '5c1a36', P: 'ffe27a', Q: 'f2c14e', R: 'b8832f', G: 'ffe27a', H: 'c8902f', M: 'e2475a', N: '6fb0e8', k: 'f2c14e', T: 'fffbe0' },
    body: ROBE, feet: ROBE, hat: crown,
    // ermine collar and a gold-edged opening down the front
    deco(l, view, by) {
      span(l, BODY_Y + 2 + by, BODY_X + 1, BODY_X + 8, x => [2, 5, 8].includes(x - BODY_X) ? 'K' : 'W');
      const dx = FRONT_DX[view];
      if (dx !== null && dx < 3) for (let r = 3; r <= 6; r++) l.set(BODY_X + 4 + dx, BODY_Y + r + by, 'k');
    },
    ...meleeClass(SCEPTER, UPRIGHT),
  },

  noble: {
    pal: { X: '3f9e8f', Y: '2c766f', Z: '1d4f50', P: '5a4870', Q: '3e3054', R: '271e38', G: 'f4f0e8', H: 'c4bcd6', M: 'e6edf5', N: '9aa6bd', k: 'f2c94c', u: '3b3346', t: '27222f' },
    body: ROBE, feet: BOOTS, hat: cavalierHat,
    // white ruff, gold buttons
    deco(l, view, by) {
      span(l, BODY_Y + 2 + by, BODY_X + 1, BODY_X + 8, x => (x - BODY_X) % 2 ? 'G' : 'H');
      const dx = FRONT_DX[view];
      if (dx !== null && dx < 3) for (const r of [3, 5]) l.set(BODY_X + 4 + dx, BODY_Y + r + by, 'k');
    },
    ...meleeClass(RAPIER, UPRIGHT),
  },

  merchant: {
    pal: { X: 'e0913a', Y: 'b0652c', Z: '7a4026', P: 'f4ead2', Q: 'd9c7a0', R: 'a8916a', G: 'f2c94c', H: 'b5832f', M: '3fc0b0', N: '23807a', j: 'd9b98a', J: 'a3825a', y: 'ffd75e', w: '8a5a3c', v: '5e3b2e' },
    body: ROBE, feet: BOOTS, hat: turban,
    deco(l, view, by) {
      span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'G');
      const dx = FRONT_DX[view];
      if (dx !== null && dx < 3) for (const r of [2, 3, 5]) l.set(BODY_X + 4 + dx, BODY_Y + r + by, 'Z');
    },
    ...(() => {
      const m = meleeClass(CANE, { s: [0, 1], se: [0, 1], e: [1, 1], ne: [0, 1], n: [0, 1] });
      const hit = m.weapon;
      const bag = (l, x, y) => {
        l.ellipse(x + 0.5, y + 0.5, 2.6, 2.2, (dx, dy) => dx + dy > 0.6 ? 'J' : 'j');
        l.set(x, y - 2, 'H'); l.set(x + 1, y - 2, 'H'); l.set(x, y, 'y');
      };
      return {
        ...m,
        weapon(L, view, W, p) {
          hit(L, view, W, p);
          if (p.spark) { const f = VIEWS[view].f; [[-3, -2], [3, -1], [0, -4]].forEach(([x, y]) => L.fx.set(W.gx + f[0] * 4 + x, W.gy + f[1] * 4 + y, 'y')); }
        },
        // coin purse hanging from the off hand
        offItem(L, view, O) { bag(L.wpn, O.gx, Math.min(O.gy + 3, 29)); },
        dropped(L) { weapon(L.wpn, CANE, 23, 30, [1, 0]); bag(L.wpn, 5, 29); },
      };
    })(),
  },

  general: {
    pal: { X: '4a63a6', Y: '34488a', Z: '243262', P: '3a4670', Q: '283252', R: '1a2038', G: 'f2c94c', H: 'b5832f', M: 'e6edf5', N: '9aa6bd', k: 'f2c94c', x: 'd0434d', z: '8c2a3a', u: '3b3346', t: '27222f' },
    body: ROBE, feet: BOOTS, hat: bicorne,
    // red sash across the chest, gold buttons; epaulettes go over the hands (after)
    deco(l, view, by) {
      const dx = FRONT_DX[view];
      if (dx !== null && dx < 3) {
        for (let i = 0; i < 4; i++) { l.set(BODY_X + 2 + dx + i * 2, BODY_Y + 2 + i + by, 'x'); l.set(BODY_X + 3 + dx + i * 2, BODY_Y + 2 + i + by, 'z'); }
        for (const r of [3, 5]) l.set(BODY_X + 4 + dx - 1, BODY_Y + r + by, 'k');
      } else span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'x');
    },
    after(c, view, by) {
      const xs = view === 'e' ? [15, 16] : [11, 12, 19, 20];
      xs.forEach(x => c.set(x, BODY_Y + 1 + by, 'k'));
      if (view !== 'e') { c.set(11, BODY_Y + 2 + by, 'H'); c.set(20, BODY_Y + 2 + by, 'H'); }
    },
    ...meleeClass(SABER, UPRIGHT),
  },

  // ---- mages ----
  fire_mage: {
    pal: { X: 'd8553a', Y: 'a83a34', Z: '6e2433', P: 'e0603e', Q: 'b03c36', R: '74253a', G: 'ffb03a', H: 'c46a2a', M: 'ffb347', N: 'e8642c', F: 'ffd28ad0', T: 'fff6c8' },
    body: ROBE, feet: ROBE, hat: wizardHat,
    deco(l, view, by) { span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, x => (x - BODY_X) % 2 ? 'G' : 'H'); },
    ...mageClass(FIRE_STAFF),
  },
  ice_mage: {
    pal: { X: 'cfe8f5', Y: '8fbfe0', Z: '5a86b8', P: 'e6f4fc', Q: 'a8d0ea', R: '6a98c8', G: 'ffffff', H: 'a8d0ea', M: 'c8f6ff', N: '5ab8e8', F: 'e0faffd0' },
    body: ROBE, feet: ROBE, hat: makeHood(),
    deco(l, view, by) { span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'N'); const dx = FRONT_DX[view]; if (dx !== null && dx < 3) plus(l, BODY_X + 4 + dx, BODY_Y + 2 + by, 'M'); },
    ...mageClass(ICE_STAFF),
  },
  necromancer: {
    pal: { X: '4a4a5a', Y: '33333f', Z: '22222b', P: '56604f', Q: '3a4238', R: '1c211c', G: 'a8ff6a', H: '4fb84a', E: 'b8ff7a', M: 'a8ff6a', N: '4fb84a', F: 'b8ff8ad0', w: '6a6070', v: '433b4a' },
    body: ROBE, feet: ROBE, hat: makeHood({ shadow: true }),
    deco(l, view, by) { span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'v'); const dx = FRONT_DX[view]; if (dx !== null && dx < 3) l.set(BODY_X + 4 + dx, BODY_Y + 4 + by, 'W'); },
    ...mageClass(SKULL_STAFF),
  },
  druid: {
    pal: { X: '7a9a4a', Y: '587a38', Z: '3a5530', P: 'a6d86a', Q: '6aa848', R: '3f7a3a', G: 'e2cfa6', H: 'a08a62', M: 'c8f08a', N: '6ab84a', F: 'd8ffb0d0', w: '8a6a42', v: '5e4430' },
    body: ROBE, feet: ROBE, hat: antlers,
    deco(l, view, by) { span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, x => (x - BODY_X) % 3 ? 'v' : 'Q'); },
    ...mageClass(LEAF_STAFF),
  },

  // ---- knights: closed helm, gauntlets, tabard ----
  knight: {
    pal: { X: 'd5dbe6', Y: '9aa4b8', Z: '5f6880', P: 'e2e8f0', Q: 'a3afc2', R: '6b7591', x: '3b6fc4', z: '284d8f', k: 'f2c94c', G: 'e0574a', H: 'a23a3e', E: 'e8f6ff', u: 'a3afc2', t: '6b7591' },
    body: ROBE, feet: BOOTS, hands: GAUNTLETS, hat: greatHelm('plume'),
    deco: tabard(true),
    ...meleeClass(SWORD, UPRIGHT),
    offItem: kiteShield,
    dropped(L) { weapon(L.wpn, SWORD, 22, 30, [1, 0]); },
  },
  dark_knight: {
    pal: { X: '6a6478', Y: '48435a', Z: '2c2838', P: '76708a', Q: '4a455c', R: '2a2636', x: '8c2a3a', z: '5c1a2a', k: '8c2a3a', G: 'd8d0bc', H: '8a8274', E: 'ff4a4a', M: 'a0a6bc', N: '5a6078', T: 'e0e4ee', u: '48435a', t: '2c2838', S: 'ff9a8a', f: 'ff6a6a80' },
    body: ROBE, feet: BOOTS, hands: GAUNTLETS, hat: greatHelm('horns'),
    deco: tabard(false),
    ...meleeClass(GREATSWORD, UPRIGHT),
  },
  paladin: {
    pal: { X: 'eef0f8', Y: 'c0c6dc', Z: '7d86a6', P: 'ffe9a0', Q: 'e8c055', R: 'a8803a', x: 'f4f2ea', z: 'c8c2b0', k: 'd0434d', G: 'ffffff', H: 'cfd6e6', E: 'fff2a8', M: 'e8c055', N: 'a8803a', T: 'fff6c8', F: 'fff2a8d0', u: 'c0c6dc', t: '7d86a6' },
    body: ROBE, feet: BOOTS, hands: GAUNTLETS, hat: greatHelm('wings'),
    deco: tabard(true),
    ...(() => {
      const m = meleeClass(HAMMER, UPRIGHT), hit = m.weapon;
      return { ...m, weapon(L, view, W, p) { hit(L, view, W, p); if (p.spark) { const f = VIEWS[view].f; [[-4, 1], [4, 0], [-2, -3], [3, -3]].forEach(([x, y]) => plus(L.fx, W.gx + f[0] * 4 + x, W.gy + f[1] * 4 + y, 'F')); } } };
    })(),
  },

  // ---- trades ----
  lumberjack: {
    pal: { X: 'c8463e', Y: '9b3038', Z: '5e2230', P: 'd8574a', Q: 'a83a3a', R: '6e2433', G: 'f4f0e8', H: 'c4bcb0', M: 'dfe6ef', N: '8a96ae', u: '7a5236', t: '4e3428' },
    body: ROBE, feet: BOOTS, hat: beanie,
    // plaid: dark lines every 3 pixels
    deco(l, view, by) {
      for (let r = 2; r <= 6; r++) for (let x = 1; x <= 8; x++) if ((r === 3 || x % 3 === 0) && l.get(BODY_X + x, BODY_Y + r + by) === 'X') l.set(BODY_X + x, BODY_Y + r + by, 'Z');
      span(l, BODY_Y + 5 + by, BODY_X + 2, BODY_X + 7, () => 'v');
    },
    ...meleeClass(AXE, UPRIGHT),
  },
  gatherer: {
    pal: { X: 'a8a46a', Y: '7d7a4c', Z: '545236', P: '7cb85a', Q: '569a48', R: '356a3b', G: 'e8e0a0', H: 'b8a870', M: 'dfe6ef', N: '8a96ae', j: 'c9a061', J: '8a6a3c', x: 'e05a6a', z: '7cc35a' },
    body: ROBE, feet: BOOTS, hat: headscarf,
    deco(l, view, by) { span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'v'); },
    // basket on the back, herbs and berries sticking out
    backItem(L, view, hy) {
      const back = isBack(view);
      const [x0, y0, w, h] = back ? [11, 20, 10, 8] : view === 'e' ? [7, 20, 5, 8] : [9, 20, 14, 6];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) L.wpn.set(x0 + x, y0 + y + hy, y === 0 ? 'J' : (x + y) % 2 ? 'j' : 'J');
      for (const [x, y, k] of [[1, -1, 'z'], [2, -2, 'z'], [3, -1, 'x'], [w - 3, -1, 'z'], [w - 2, -2, 'x']]) L.wpn.set(x0 + x, y0 + y + hy, k);
    },
    ...meleeClass(SICKLE, UPRIGHT),
  },
  rancher: {
    pal: { X: 'efe3c8', Y: 'cdbd9c', Z: '8f7c5c', P: 'c9925a', Q: '9a6a3c', R: '6a4527', G: 'e0574a', H: '3a2a20', M: 'dfe6ef', N: '8a96ae', x: 'd0434d', z: '8c2a3a' },
    body: ROBE, feet: BOOTS, hat: cowboyHat,
    // leather vest over a cream shirt, red neckerchief
    deco(l, view, by) {
      const front = FRONT_DX[view];
      for (let r = 2; r <= 6; r++) for (let x = 1; x <= 8; x++) {
        const open = front !== null && front < 3 && x >= 4 + front && x <= 5 + front;
        if (!open && l.get(BODY_X + x, BODY_Y + r + by) !== '.') l.set(BODY_X + x, BODY_Y + r + by, x < 3 ? 'P' : x > 6 ? 'R' : 'Q');
      }
      span(l, BODY_Y + 2 + by, BODY_X + 2, BODY_X + 7, x => (x - BODY_X) % 2 ? 'x' : 'z');
    },
    ...meleeClass(CROOK, UPRIGHT),
  },
  fisher: {
    pal: { X: 'f5d24a', Y: 'd9a82e', Z: '9a6a24', P: 'f8dc5a', Q: 'dcae32', R: '9e6e26', G: 'fff3b0', H: 'b5832f', M: 'dfe6ef', N: '8a96ae', k: 'e8e2d0', x: 'e0434d', u: '4f6b4a', t: '33463a' },
    body: ROBE, feet: BOOTS, hat: souwester,
    deco(l, view, by) { const dx = FRONT_DX[view]; if (dx !== null && dx < 3) for (const r of [2, 4, 6]) l.set(BODY_X + 4 + dx, BODY_Y + r + by, 'H'); },
    ...meleeClass(ROD, UPRIGHT),
  },
};

// knights' tabard down the front (and back); cross = k cross on the chest in the front views
function tabard(cross) {
  return (l, view, by) => {
    const dx = view === 'e' ? 2 : FRONT_DX[view] ?? 0;
    const w = view === 'e' ? [3, 6] : [2 + dx, 7 + Math.min(dx, 1)];
    for (let r = 2; r <= 6; r++) for (let x = w[0]; x <= w[1]; x++) l.set(BODY_X + x, BODY_Y + r + by, x === w[1] ? 'z' : 'x');
    span(l, BODY_Y + 4 + by, BODY_X + 1, BODY_X + 8, () => 'v');
    if (cross && !isBack(view) && view !== 'e') { const x = BODY_X + 4 + dx, y = BODY_Y + 2 + by; l.set(x, y, 'k'); l.set(x, y + 1, 'k'); l.set(x - 1, y + 1, 'k'); l.set(x + 1, y + 1, 'k'); l.set(x, y + 2, 'k'); }
  };
}

// ---------- poses ----------
const IDLE = [{ ms: 260 }, { hy: 1, ms: 200 }, { hy: 1, w: [0, 1], o: [0, 1], ms: 260 }, { w: [0, 1], o: [0, 1], ms: 200 }];
function move(view) {
  const side = view === 'e' || view === 'se' || view === 'ne';
  const up = (lift, fwd) => side ? [fwd, -lift] : [0, -lift];
  return [
    { fl: up(1, 1), fr: up(0, -1), w: [0, -1], o: [0, 1], ms: 140 },
    { hy: -1, by: -1, w: [0, -1], o: [0, -1], ms: 120 },
    { fl: up(0, -1), fr: up(1, 1), w: [0, 1], o: [0, -1], ms: 140 },
    { hy: -1, by: -1, w: [0, -1], o: [0, -1], ms: 120 },
  ];
}
const DEATH = [
  { hy: -1, w: [-1, -2], o: [1, -2], eyes: 'hurt', ms: 100 },
  { hy: 2, by: 1, w: [-2, 2], o: [2, 2], eyes: 'hurt', drop: 1, ms: 150 },
  { hy: 5, by: 3, w: [-3, 4], o: [3, 4], eyes: 'closed', drop: 1, ms: 150 },
  { puddle: 1, drops: 1, ms: 200 },
  { puddle: 1, ms: 1000 },
];

// ---------- frame ----------
function eyes(c, view, hx, hy, mode) {
  const cols = VIEWS[view].eyes;
  if (!mode) cols.forEach(x => { c.set(hx + x, hy + 5, 'K'); c.set(hx + x, hy + 6, 'K'); });
  else if (mode === 'closed') cols.forEach(x => { c.set(hx + x, hy + 6, 'K'); c.set(hx + x + (x < 5 ? -1 : 1), hy + 6, 'K'); });
  else cols.forEach(x => { const s = x < 5 && cols.length > 1 ? 1 : -1; c.set(hx + x, hy + 4, 'K'); c.set(hx + x + s, hy + 5, 'K'); c.set(hx + x, hy + 6, 'K'); });
}

function layers() { return { smear: new Canvas(N, N), wpn: new Canvas(N, N), fx: new Canvas(N, N) }; }
// face = [x0, x1, y0, y1] where the gear outline is removed so it never touches the eyes
function flush(c, L, face) {
  paste(c, L.smear);
  L.wpn.outline('O');
  if (face) for (let y = face[2]; y <= face[3]; y++) for (let x = face[0]; x <= face[1]; x++) if (L.wpn.get(x, y) === 'O') L.wpn.px[y][x] = '.';
  paste(c, L.wpn); paste(c, L.fx);
}

// melted ghost: a dome with closed eyes, the hat resting on it, the weapon on the ground beside it
function puddleFrame(cls, view, p) {
  const c = new Canvas(N, N);
  if (cls.dropped) { const L = layers(); cls.dropped(L); flush(c, L); }
  const pl = new Canvas(N, N);
  pl.ellipse(16, 30, 7, 3.2, (dx, dy) => dy < -0.45 ? 'W' : dy < 0.4 ? 'e' : 'c');
  if (p.drops) for (const [x, y] of [[7, 25], [25, 24], [10, 22]]) pl.set(x, y, 'W');
  pl.outline('a');
  for (let x = 0; x < N; x++) if (pl.get(x, 31) !== '.') pl.px[31][x] = 'a';
  paste(c, pl);
  const ex = { s: [13, 18], se: [14, 19], e: [19], ne: [], n: [] }[view];
  ex.forEach(x => { c.set(x, 29, 'K'); c.set(x + 1, 29, 'K'); });
  if (cls.puddleDeco) cls.puddleDeco(c);
  else if (cls.hat) {
    const L = layers();
    if (cls.hatGlow) cls.hat(L.fx, 11, 28, view); else cls.hat(L.wpn, 7, 24, view);
    flush(c, L);
  }
  return c;
}

function frame(cls, view, p) {
  if (p.puddle) return puddleFrame(cls, view, p);
  const V = VIEWS[view], c = new Canvas(N, N);
  const hy = p.hy || 0, by = p.by || 0, hx = HEAD_X + (p.hx || 0), hY = HEAD_Y + hy, bx = BODY_X + (p.bx || 0);
  let W = handAt(view, 'w', cls, p), O = handAt(view, 'o', cls, p);
  const over = cls.handsFor && cls.handsFor(view, p);
  if (over) {
    const at = (h, [x, y]) => ({ ...h, x, y, gx: x + GRIP[h.st][0], gy: y + GRIP[h.st][1], behind: false });
    O = at({ ...O, st: view === 'n' || view === 's' ? 'L' : 'R' }, over.o);
    W = over.w ? at(W, over.w) : { ...W, hidden: true };
  }
  const handStamp = h => stamp(c, h.x, h.y, h.st === 'L' ? HAND_L : HAND_R, cls.hands);
  const armed = !p.drop;

  // behind the body
  if (cls.backItem && !V.back) { const L = layers(); cls.backItem(L, view, hy); flush(c, L); }
  if (V.back && armed && cls.weapon) { const L = layers(); cls.weapon(L, view, W, p, O); flush(c, L); }
  if (O.behind) { if (cls.offItem && !p.hideOff && armed) { const L = layers(); cls.offItem(L, view, O); flush(c, L); } handStamp(O); }

  // body, feet, head, hat
  stamp(c, bx, BODY_Y + by, BODY, cls.body);
  if (cls.deco) cls.deco(c, view, by);
  const fl = p.fl || [0, 0], fr = p.fr || [0, 0];
  if (!p.noFeet) {
    stamp(c, 12 + fl[0], 29 + fl[1], FOOT_L, cls.feet);
    stamp(c, 16 + fr[0], 29 + fr[1], FOOT_R, cls.feet);
  }
  stamp(c, hx, hY, HEAD);
  eyes(c, view, hx, hY, p.eyes);
  if (cls.backItem && V.back) { const L = layers(); cls.backItem(L, view, hy); flush(c, L); }
  if (cls.hat) { const L = layers(); const face = cls.hat(cls.hatGlow ? L.fx : L.wpn, hx, hY, view); flush(c, L, face); }

  // in front of the body
  if (!V.back && armed && cls.weapon) { const L = layers(); cls.weapon(L, view, W, p, O); flush(c, L); }
  if (!W.hidden) handStamp(W);
  if (!O.behind) {
    handStamp(O);
    if (cls.offItem && !p.hideOff && armed) { const L = layers(); cls.offItem(L, view, O); flush(c, L); }
  }
  if (cls.after && !p.drop) cls.after(c, view, by);
  if (p.drop && cls.dropped) { const L = layers(); cls.dropped(L); flush(c, L); }
  return c;
}

// ---------- player moves (plain ghost only) ----------
// idle, walk, run, jump, dash, punch, attack, swim, death. Jump and dash stay in place (the engine moves the sprite);
// attack holds a sword on its own "weapon" layer; swim has the water line on row SWIM_WL.
const isSide = view => view === 'e' || view === 'se' || view === 'ne';
// +1 when the weapon hand is on the screen right (sign to spread the hands apart)
const wSide = view => view === 's' || view === 'se' ? -1 : 1;
const spread = (view, dx, dy) => ({ w: [wSide(view) * dx, dy], o: [-wSide(view) * dx, dy] });
const handCenter = (view, which, cls, p) => { const h = handAt(view, which, cls, p); return [h.x + 2, h.y + 2]; };

function run(view) {
  const side = isSide(view), lean = side ? 1 : 0;
  const foot = (lift, fwd) => side ? [fwd, -lift] : [0, -lift];
  const hand = (fwd, up) => side ? [fwd, up] : [0, up];
  return [
    { hx: lean, fl: foot(0, 3), fr: foot(2, -3), w: hand(2, -2), o: hand(-2, 1), ms: 90 },
    { hx: lean, hy: -2, by: -1, fl: foot(2, 1), fr: foot(3, -1), w: hand(0, -1), o: hand(0, -1), ms: 90 },
    { hx: lean, fl: foot(2, -3), fr: foot(0, 3), w: hand(-2, 1), o: hand(2, -2), ms: 90 },
    { hx: lean, hy: -2, by: -1, fl: foot(3, -1), fr: foot(2, 1), w: hand(0, -1), o: hand(0, -1), ms: 90 },
  ];
}

// crouch, launch, rise (loop while going up), fall (loop while going down), land
function jump(view) {
  const tuck = isSide(view) ? -1 : 0;
  return [
    { hy: 2, by: 1, ...spread(view, 1, 2), ms: 100 },
    { hy: -2, by: -1, ...spread(view, 0, -4), ms: 80 },
    { hy: -1, by: -1, ...spread(view, 1, -3), fl: [tuck, -2], fr: [tuck, -3], ms: 140 },
    { ...spread(view, 2, -1), fl: [0, -1], ms: 140 },
    { hy: 3, by: 1, ...spread(view, 2, 1), ms: 120 },
  ];
}

// wind back, burst forward leaving afterimages behind, hold, recover
function dash(view) {
  const [fx, fy] = VIEWS[view].f, side = isSide(view);
  const trail = side ? { w: [-3, -1], o: [-3, -1] } : spread(view, 2, 0);
  const feet = side ? { fl: [-2, -1], fr: [-3, -2] } : { fl: [0, -1], fr: [0, -2] };
  const burst = { hx: 2 * fx, bx: fx, hy: fy, ...trail, ...feet };
  return [
    { hx: -fx, hy: 1, ...spread(view, -1, 0), ms: 100 },
    { ...burst, after: 2, ms: 60 },
    { ...burst, after: 1, ms: 90 },
    { hx: fx, ms: 120 },
  ];
}
function afterimages(c, view, n) {
  const [fx, fy] = VIEWS[view].f, src = c.px.map(r => r.slice());
  for (let i = 1; i <= n; i++) src.forEach((r, y) => r.forEach((k, x) => { if (k !== '.') c.under(x - fx * 5 * i, y - fy * 4 * i, i === 1 ? 'A' : 'C'); }));
}

// wind up, jab with a trail, impact spark, recover; the hand nearest the facing punches
const PUNCH = { s: ['w', [-1, -2], [4, 1]], se: ['o', [-2, -1], [3, 1]], e: ['w', [-4, -1], [5, -1]], ne: ['w', [-2, 1], [3, -4]], n: ['w', [1, 1], [0, -6]] };
function punch(view) {
  const [h, wind, hit] = PUNCH[view], g = h === 'w' ? 'o' : 'w', lean = VIEWS[view].f[0];
  const part = k => hit.map(v => Math.round(v * k));
  return [
    { [h]: wind, [g]: [0, -1], hx: -lean, ms: 120 },
    { [h]: part(0.6), hx: lean, trail: wind, ms: 60 },
    { [h]: hit, [g]: [0, 1], hx: lean, hy: 1, spark: 1, ms: 120 },
    { [h]: part(0.3), ms: 140 },
  ];
}
function punchFx(c, view, cls, p) {
  const h = PUNCH[view][0], f = VIEWS[view].f, [x, y] = handCenter(view, h, cls, p);
  if (p.trail) { const [x0, y0] = handCenter(view, h, cls, { [h]: p.trail }); const t = new Canvas(N, N); t.line(x0, y0, x, y, 'f'); t.px.forEach((r, j) => r.forEach((k, i) => { if (k !== '.') c.under(i, j, k); })); }
  if (p.spark) star(c, x + f[0] * 4, y + f[1] * 2);
}

// paddle with the head above water: the body under the water line is a faint tint, a ripple ring circles it
const SWIM_WL = 28;
function swim(view) {
  const side = isSide(view);
  const strokes = side
    ? [[[3, -1], [-1, 3]], [[1, 2], [1, 1]], [[-1, 3], [3, -1]], [[1, 1], [1, 2]]]
    : [[[1, -1], [0, 3]], [[0, 1], [0, 1]], [[0, 3], [1, -1]], [[0, 1], [0, 1]]]; // front/back: x > 0 = outward
  const sw = wSide(view);
  return strokes.map(([w, o], i) => ({
    hy: 3 + (i % 2), by: 3, noFeet: true, w: side ? w : [sw * w[0], w[1]], o: side ? o : [-sw * o[0], o[1]],
    ripple: 9 + (i % 2), splash: i === 0 ? 'w' : i === 2 ? 'o' : null, ms: 160,
  }));
}
function swimFx(c, view, cls, p) {
  for (let y = SWIM_WL; y < N; y++) for (let x = 0; x < N; x++) if (c.px[y][x] !== '.') c.px[y][x] = y === SWIM_WL ? 'p' : 'D';
  const cx = 16 + (isSide(view) ? 1 : 0);
  for (let i = 0; i < 96; i++) {
    const t = i / 96 * 2 * Math.PI, x = Math.round(cx + p.ripple * Math.cos(t)), y = Math.round(SWIM_WL + 0.4 + 2 * Math.sin(t));
    if (Math.sin(t) < 0) c.under(x, y, 'q'); else c.set(x, y, 'q');
  }
  if (p.splash) { const [x, y] = handCenter(view, p.splash, cls, p); c.set(x - 2, y - 3, 'q'); c.set(x + 2, y - 4, 'q'); c.set(x, y - 5, 'q'); }
}

// the sword swing of the warrior; the weapon layer is every pixel the sword changes, so main + weapon = the armed frame
const ARMED = { ...meleeClass(SWORD, UPRIGHT) }, BARE = { ...ARMED, weapon: undefined };
function armedFrame(view, p) {
  const full = frame(ARMED, view, p), body = frame(BARE, view, p), weapon = new Canvas(N, N);
  full.px.forEach((r, y) => r.forEach((k, x) => { if (k !== body.px[y][x]) weapon.px[y][x] = k; }));
  return { ms: p.ms, canvas: body, layers: { weapon } };
}

function playerAnims(cls, view) {
  const render = (poses, fx) => poses.map(p => { const c = frame(cls, view, p); if (fx) fx(c, view, cls, p); return { ms: p.ms, canvas: c }; });
  return {
    idle: render(IDLE), walk: render(move(view)), run: render(run(view)), jump: render(jump(view)),
    dash: render(dash(view), (c, v, _, p) => p.after && afterimages(c, v, p.after)),
    punch: render(punch(view), punchFx), attack: ARMED.attack(view).map(p => armedFrame(view, p)),
    swim: render(swim(view), swimFx), death: render(DEATH),
  };
}

// ---------- write ----------
// node generate.js [name...]: only those (ghost = the player, else a class); all when none given
const only = process.argv.slice(2);
for (const [name, cls] of Object.entries(CLASSES)) {
  if (only.length && !only.includes(name)) continue;
  const dir = path.join(SPRITES, name === 'ghost' ? 'ghost' : `ghost_${name}`);
  writePalette(dir, { ...GHOST, ...COMMON, X: 'ffffff', Y: 'cecece', Z: 'adadad', P: 'ffffff', Q: 'cecece', R: 'adadad', G: 'f2c94c', H: 'b5832f', M: 'e6edf5', N: '9aa6bd', ...cls.pal });
  for (const f of fs.readdirSync(path.join(dir, 'src'))) if (f !== 'palette.txt' && f.endsWith('.txt')) fs.unlinkSync(path.join(dir, 'src', f));
  for (const view of Object.keys(VIEWS)) {
    const anims = name === 'ghost' ? playerAnims(cls, view)
      : Object.fromEntries(Object.entries({ idle: IDLE, move: move(view), attack: cls.attack(view), death: DEATH })
        .map(([anim, poses]) => [anim, poses.map(p => ({ ms: p.ms, canvas: frame(cls, view, p) }))]));
    for (const [anim, frames] of Object.entries(anims)) writeAnim(dir, `${anim}_${view}`, frames);
  }
}
