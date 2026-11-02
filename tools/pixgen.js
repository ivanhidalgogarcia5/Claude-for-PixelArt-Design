// Tiny helpers for generate.js scripts: a char grid canvas, primitives, auto-outline and src/*.txt output.
const fs = require('fs');
const path = require('path');

class Canvas {
  constructor(w, h) { this.w = w; this.h = h; this.px = Array.from({ length: h }, () => Array(w).fill('.')); }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '.' : this.px[y][x]; }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h && c !== '.') this.px[y][x] = c; }
  // paint only where empty (for things that sit behind what is already drawn)
  under(x, y, c) { if (this.get(Math.round(x), Math.round(y)) === '.') this.set(x, y, c); }
  stamp(x, y, rows) { rows.forEach((r, j) => [...r].forEach((c, i) => this.set(x + i, y + j, c))); }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c);
  }
  ellipse(cx, cy, rx, ry, pick) { // pick(dx, dy) -> char, dx/dy normalised to -1..1
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) this.set(x, y, pick(dx, dy, x, y));
    }
  }
  // 1px outline around every non-empty pixel whose key is in `keys` (all keys if omitted)
  outline(c, keys) {
    const src = this.px.map(r => r.slice());
    const hit = (x, y) => { const k = x < 0 || y < 0 || x >= this.w || y >= this.h ? '.' : src[y][x]; return k !== '.' && (!keys || keys.includes(k)); };
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++)
      if (src[y][x] === '.' && (hit(x - 1, y) || hit(x + 1, y) || hit(x, y - 1) || hit(x, y + 1))) this.px[y][x] = c;
  }
  rows() { return this.px.map(r => r.join('')); }
}

// writes src/<name>.txt; frames = [{ ms, canvas, layers? }], layers = { <name>: Canvas } become "== <name>" layers above "main"
function writeAnim(dir, name, frames) {
  const layer = ([n, c]) => [`== ${n}`, ...c.rows()];
  const out = frames.map(f => [`---- ${f.ms}`, ...f.canvas.rows(), ...Object.entries(f.layers || {}).flatMap(layer)].join('\n')).join('\n') + '\n';
  fs.writeFileSync(path.join(dir, 'src', `${name}.txt`), out);
}

function writePalette(dir, pal) {
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'palette.txt'), Object.entries(pal).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
}

// quadratic bezier from (x0,y0) to (x1,y1) bent toward (cx,cy); draws key k (if given), returns the integer points
function bezier(c, x0, y0, cx, cy, x1, y1, k) {
  const pts = [];
  for (let i = 0; i <= 64; i++) {
    const t = i / 64, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), e = t * t;
    const p = [Math.round(a * x0 + b * cx + e * x1), Math.round(a * y0 + b * cy + e * y1)];
    const last = pts[pts.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) { pts.push(p); if (k) c.set(p[0], p[1], k); }
  }
  return pts;
}

// ellipse picker lit from the top-left: ramp = [highlight, light, mid, dark]
function lit(ramp, bias = 0) {
  return (dx, dy) => { const s = dx * 0.55 + dy * 0.85 + bias; return s < -0.8 ? ramp[0] : s < -0.2 ? ramp[1] : s < 0.5 ? ramp[2] : ramp[3]; };
}

// soft drop shadow under a prop: ellipse painted only on empty pixels, nudged right (light is top-left)
function shadow(c, cx, gy, rx, ry, k) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const dx = (x + 0.5 - cx - 1.5) / rx, dy = (y + 0.5 - gy - 0.5) / ry;
    if (dx * dx + dy * dy <= 1) c.under(x, y, k);
  }
}

// deterministic pseudo-random 0..1 for texture decisions
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

module.exports = { Canvas, writeAnim, writePalette, bezier, lit, shadow, hash };
