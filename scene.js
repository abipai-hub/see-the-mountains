// One continuous landscape, cut into a window per lesson. Each layer fades with its real distance.
import { seen, category } from './air.js';
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = c => `rgb(${c})`;
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
let cache = {};

function ridgeLine(seed, n, rough) { // midpoint displacement, 0..1
  const r = rng(seed); let p = [.45, .8, .5, .95, .55, .85, .4, .7, .5];
  while (p.length < n) { const q = []; for (let i = 0; i < p.length - 1; i++) q.push(p[i], (p[i] + p[i + 1]) / 2 + (r() - .5) * rough); q.push(p.at(-1)); p = q; rough *= .55; }
  return p;
}
function layers(W, H) {
  const key = W + 'x' + H; if (cache.key === key) return cache.v;
  const make = (km, draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d')); return { km, c }; };
  const v = [
    make(20, g => { // the snowy ridge
      const p = ridgeLine(11, 200, .34), X = i => i / (p.length - 1) * W, Y = h => H * (.60 - h * .47), r = rng(5);
      const path = off => { g.beginPath(); g.moveTo(0, H); p.forEach((h, i) => g.lineTo(X(i), Y(h) + off)); g.lineTo(W, H); g.closePath(); };
      path(0); g.fillStyle = '#f6fafd'; g.fill(); g.save(); g.clip();
      // shaded faces fall away to the right of every crest
      for (let i = 2; i < p.length - 2; i++) if (p[i] >= p[i - 1] && p[i] > p[i + 1] && p[i] > Math.max(p[i - 2], p[i + 2])) {
        const x = X(i), y = Y(p[i]), s = H * (.16 + p[i] * .3 + r() * .1);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * .2, y + s * .34); g.lineTo(x + s * .12, y + s * .5); g.lineTo(x + s * .42, y + s * 1.1); g.lineTo(x + s * .95, y + s * 1.15); g.lineTo(x + s * .5, y + s * .42); g.closePath();
        g.fillStyle = 'rgba(74,108,143,.62)'; g.fill();
      }
      for (let k = 0; k < W / 9; k++) { const x = r() * W, y = H * (.38 + r() * .24), s = H * (.03 + r() * .07); g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * .5, y + s * 1.5); g.lineTo(x - s * .5, y + s * 1.6); g.fillStyle = 'rgba(66,88,112,.5)'; g.fill(); }
      g.restore();
    }),
    make(8, g => { const p = ridgeLine(29, 60, .3); g.beginPath(); g.moveTo(0, H); p.forEach((h, i) => g.lineTo(i / (p.length - 1) * W, H * (.70 - h * .17))); g.lineTo(W, H); g.fillStyle = '#51677a'; g.fill(); }),
    make(5, g => { // near hill with the TV mast
      g.fillStyle = '#4b5a55'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, H * (.72 - .07 * Math.exp(-(((x / W - .29) / .13) ** 2)) - .035 * Math.exp(-(((x / W - .8) / .16) ** 2)))); g.lineTo(W, H); g.fill();
      const x = W * .29, y = H * .655, h = H * .3, w = Math.max(3, H * .022);
      g.fillStyle = '#8d3f38'; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w * .25, y - h); g.lineTo(x + w * .25, y - h); g.lineTo(x + w, y); g.fill(); g.fillRect(x - w * 1.3, y - h * .42, w * 2.6, h * .09);
    }),
    make(1.2, g => { // apartment blocks
      const r = rng(77); let x = -10;
      while (x < W) {
        const w = H * (.2 + r() * .34), h = H * (.1 + r() * .15), y = H * .82 - h; g.fillStyle = ['#b9a48c', '#a9b0b3', '#c2b7a4', '#9b8f86'][Math.floor(r() * 4)]; g.fillRect(x, y, w, h + H * .1);
        g.fillStyle = 'rgba(48,58,68,.72)'; const s = H * .026; for (let a = x + s * .7; a < x + w - s; a += s * 1.7) for (let b = y + s * .8; b < y + h - s * .3; b += s * 1.75) g.fillRect(a, b, s * .85, s);
        x += w + H * (.015 + r() * .1);
      }
    }),
    make(.05, g => { // the yard under snow
      g.fillStyle = '#eef1f3'; g.fillRect(0, H * .84, W, H * .16); g.fillStyle = '#d8dee3'; g.fillRect(0, H * .84, W, H * .012);
      g.strokeStyle = '#4d5a62'; g.lineWidth = Math.max(1, H * .006); g.beginPath(); for (let x = 0; x < W; x += H * .045) { g.moveTo(x, H * .775); g.lineTo(x, H * .85); } g.moveTo(0, H * .785); g.lineTo(W, H * .785); g.moveTo(0, H * .835); g.lineTo(W, H * .835); g.stroke();
      const r = rng(9), tree = (x, y, len, ang, d) => { if (!d) return; const a = x + Math.cos(ang) * len, b = y + Math.sin(ang) * len; g.lineWidth = d * H * .0032; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); for (const s of [-1, 1, .2]) tree(a, b, len * (.6 + r() * .16), ang + s * (.24 + r() * .16), d - 1); };
      g.strokeStyle = '#3c342e'; for (const t of [.018, .137, .243, .492, .618, .745, .872, .985]) tree(W * t, H * .9, H * .13, -Math.PI / 2, 5);
    }),
  ];
  cache = { key, v }; return v;
}
const tmp = document.createElement('canvas');
export function paint(cv, pm, index, count, gap) {
  const k = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k); if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const step = w + Math.round(gap * k), W = step * count, x0 = step * index, g = cv.getContext('2d');
  const air = mix([216, 230, 240], [186, 173, 151], 1 - Math.exp(-pm / 55)), top = mix(air, [66, 126, 190], seen(pm, 9));
  const sky = g.createLinearGradient(0, 0, 0, h * .7); sky.addColorStop(0, css(top)); sky.addColorStop(1, css(air)); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  if (tmp.width < w || tmp.height < h) { tmp.width = w; tmp.height = h; }
  const t = tmp.getContext('2d');
  for (const l of layers(W, h)) {
    t.globalCompositeOperation = 'source-over'; t.globalAlpha = 1; t.clearRect(0, 0, w, h); t.drawImage(l.c, x0, 0, w, h, 0, 0, w, h);
    t.globalCompositeOperation = 'source-atop'; t.globalAlpha = 1 - seen(pm, l.km); t.fillStyle = sky; t.fillRect(0, 0, w, h);
    g.drawImage(tmp, 0, 0, w, h, 0, 0, w, h);
  }
  // the air-quality flag schools fly
  const x = w * .5, s = Math.min(h * .13, w * .36), y = h * .5; g.strokeStyle = '#39444c'; g.lineWidth = Math.max(1.5, h * .008); g.beginPath(); g.moveTo(x, y); g.lineTo(x, h * .92); g.stroke();
  g.fillStyle = category(pm).flag; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * .5, y - s * .14, x + s, y + s * .06); g.lineTo(x + s, y + s * .68); g.quadraticCurveTo(x + s * .5, y + s * .48, x, y + s * .62); g.fill();
}
