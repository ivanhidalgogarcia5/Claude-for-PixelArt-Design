// Universal item notification ("SETA +1"): one box for every item, same layout as the game's old toast
// (icon on the left, text on the right, drop shadow below) in the inventory book's materials:
// warm dark outline, bevelled leather band, parchment inside, a brass stud in each corner.
// Tags: ui_toast/toast = the box for the game (no icon, no text). ui_toast_demo = sample icon + text, to judge the look.
// Nine-slice: height fixed (H = 25, the last row and column are the shadow). Caps: 6 px on every side; the middle repeats.
// Engine draws: item icon 16x16 at (5,4); text in the 5px UI font, top at y 10, from x 24, ink 3e2516 (the "+1" in 2f6b45).
// Width = 24 + text width + 7.
// Run: node sprites/ui_toast/generate.js
const { C, Img, box, stamp, text, textW, writeSprite, one } = require('../ui_inventory/generate');

const H = 25, ICON = { x: 5, y: 4 }, TEXT = { x: 24, y: 10 }, RIGHT_PAD = 7;

function toast(w) {
  const im = new Img(w, H), bw = w - 1, bh = H - 1; // box without the shadow
  box(im, 1, 1, bw, bh, C.lea0, () => C.lea0, 2); // drop shadow, 1px down-right
  box(im, 0, 0, bw, bh, C.ol, (x, y) => {
    const e = Math.min(x, y, bw - 1 - x, bh - 1 - y); // distance from the outline
    const top = y === e || x === e;
    if (e === 1) return top ? C.lea3 : C.lea1;
    if (e === 2) return C.lea2;
    if (e === 3) return top ? C.pg4 : C.pg2;        // sunken edge of the parchment
    if (e === 4 && (y === 4 || x === 4)) return C.pg0;
    return C.pg1;
  }, 2);
  const stud = stamp(['ab', 'bc'], { a: C.br3, b: C.br1, c: C.br0 });
  for (const [x, y] of [[1, 1], [bw - 3, 1], [1, bh - 3], [bw - 3, bh - 3]]) im.blit(stud, x, y);
  return im;
}

// placeholder mushroom so the demo reads; the game draws the picked item's own 16x16 icon
const MUSHROOM = (() => {
  const im = stamp([
    '................',
    '................',
    '.....aabbbb.....',
    '....awabbwbb....',
    '...aabbbbbbbc...',
    '..awwbbbwwbbbc..',
    '..abbbbbwwbbcc..',
    '..bbwbbbbbbccc..',
    '...cccccccccc...',
    '.....sssst......',
    '.....sssst......',
    '.....sssst......',
    '....sssstt......',
    '....uuuuuu......',
    '................',
    '................',
  ], { a: C.r3, b: C.r2, c: C.r1, w: C.pg0, s: C.pg1, t: C.pg3, u: C.pg4 });
  im.outline(C.ol);
  return im;
})();

function demo(label, gain) {
  const im = toast(TEXT.x + textW(label + ' ' + gain) + RIGHT_PAD);
  im.blit(MUSHROOM, ICON.x, ICON.y);
  const x = TEXT.x + text(im, TEXT.x, TEXT.y, label + ' ', C.ink);
  text(im, x + 1, TEXT.y, gain, C.g1);
  return im;
}

writeSprite('ui_toast', { toast: one(toast(48)) });
writeSprite('ui_toast_demo', { demo: one(demo('SETA', '+1')) });
