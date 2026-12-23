// One continuous landscape. Left to right is the school day, and each layer fades with its real distance.
import { seen, category } from './air.js';
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = c => `rgb(${c})`;
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
let cache = {};

function line(seed, n, rough) { // midpoint displacement, 0..1
  const r = rng(seed); let p = [.45, .8, .5, .95, .55, .85, .4, .7, .5];
  while (p.length < n) { const q = []; for (let i = 0; i < p.length - 1; i++) q.push(p[i], (p[i] + p[i + 1]) / 2 + (r() - .5) * rough); q.push(p.at(-1)); p = q; rough *= .55; }
  return p;
}
const GRID = (() => { const r = rng(4021); return Float32Array.from({ length: 65536 }, r); })();
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), g = (p, q) => GRID[(p & 255) + (q & 255) * 256]; const m = g(i, j) + (g(i + 1, j) - g(i, j)) * u, n = g(i, j + 1) + (g(i + 1, j + 1) - g(i, j + 1)) * u; return m + (n - m) * v; };
const crests = (x, y) => { let s = 0, amp = .5, w = 1; for (let o = 0; o < 5; o++) { let n = 1 - Math.abs(2 * noise(x, y) - 1); n *= n * w; w = Math.min(1, n * 1.9); s += n * amp; amp *= .5; const t = x * 1.62 - y * 1.18; y = x * 1.18 + y * 1.62 + 7.3; x = t + 3.1; } return s; };
// A real height map seen from the city, lit from the left and printed in a few flat tones
const soft = (v, at) => Math.max(0, Math.min(1, (at - v) / .07 + .5)); // 0 above the threshold, 1 below it
function range(g, W, H, peak) {
  const w = Math.min(1800, Math.round(W * 1.5)), h = Math.round(H * w / W), D = 320, k = 1 / h, hs = new Float32Array((w + 1) * (D + 1));
  for (let z = 0; z <= D; z++) for (let x = 0; x <= w; x++) {
    const d = z / D, X = x * k, up = Math.min(1, d / .72), rise = up * up * (3 - 2 * up) * (1 - .5 * Math.max(0, (d - .8) / .2));
    const swell = .62 + .5 * noise(X * .9 + 11, 2.5) + .2 * Math.exp(-(((x / w - peak) * w * k / .3) ** 2));
    hs[x + z * (w + 1)] = rise * swell * (.3 + crests(X * 1.5 + 40, d * 1.9 + 9));
  }
  const im = new ImageData(w, h), tones = [[252, 254, 255], [226, 236, 245], [173, 194, 216], [126, 152, 182], [92, 114, 138], [104, 125, 143]], base = h * .66;
  for (let x = 0; x < w; x++) {
    let low = h, min = h, last;
    for (let z = 0; z < D; z++) {
      const i = x + z * (w + 1), t = hs[i], X = x * k, d = z / D, exact = Math.max(0, base - h * (.43 * t + .08 * z / D)), y = Math.ceil(exact); if (exact < min) min = exact; if (y >= low) continue;
      const sx = (hs[i + 1] - t) / k * .45, sz = (hs[i + w + 1] - t) * D * .3, lit = (sx * .78 + .52 - sz * .16) / Math.hypot(sx, sz, 1);
      const f = t < .3 && lit < .3 ? 4 : soft(lit, .5) + soft(lit, .24) + soft(lit, -.12) + soft(lit, -.42), i0 = Math.floor(f), c = mix(mix(tones[i0], tones[Math.min(4, i0 + 1)], f - i0), tones[5], soft(t, .22 + .2 * (noise(X * 7, d * 14) - .5))); last = c;
      for (let q = y; q < low; q++) { const o = (q * w + x) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = 255; }
      low = y;
    }
    if (last && low > 0) { const o = ((low - 1) * w + x) * 4; im.data[o] = last[0]; im.data[o + 1] = last[1]; im.data[o + 2] = last[2]; im.data[o + 3] = (low - min) * 255; } // soften the skyline
  }
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H);
}
function layers(W, H, peak, trees) {
  const key = [W, H, peak, trees].join(); if (cache.key === key) return cache.v;
  const make = (km, draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d')); return { km, c }; };
  const v = [
    make(20, g => range(g, W, H, peak)),
    make(8, g => { const p = line(29, 60, .3); g.beginPath(); g.moveTo(0, H); p.forEach((h, i) => g.lineTo(i / (p.length - 1) * W, H * (.665 - h * .165))); g.lineTo(W, H); g.fillStyle = '#566f80'; g.fill(); }),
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
      const sn = g.createLinearGradient(0, H * .84, 0, H); sn.addColorStop(0, '#e4eaee'); sn.addColorStop(1, '#fff'); g.fillStyle = sn; g.fillRect(0, H * .84, W, H * .16); g.fillStyle = '#d8dee3'; g.fillRect(0, H * .84, W, H * .012);
      g.strokeStyle = '#4d5a62'; g.lineWidth = Math.max(1, H * .006); g.beginPath(); for (let x = 0; x < W; x += H * .045) { g.moveTo(x, H * .775); g.lineTo(x, H * .85); } g.moveTo(0, H * .785); g.lineTo(W, H * .785); g.moveTo(0, H * .835); g.lineTo(W, H * .835); g.stroke();
      const r = rng(9), tree = (x, y, len, ang, d) => { if (!d) return; const a = x + Math.cos(ang) * len, b = y + Math.sin(ang) * len; g.lineWidth = d * H * .0032; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); for (const s of [-1, 1, .2]) tree(a, b, len * (.6 + r() * .16), ang + s * (.24 + r() * .16), d - 1); };
      g.strokeStyle = '#3c342e'; for (const [x, s] of trees) tree(x, H * (.87 + s * .05), H * .115 * s, -Math.PI / 2, 5);
    }),
  ];
  cache = { key, v }; return v;
}
// The eye loses a shape at about 5% contrast, so the drawing lets go of it there too
const drawn = (pm, km) => { const s = seen(pm, km), t = Math.max(0, Math.min(1, (s - .035) / .045)); return s * t * t * (3 - 2 * t); };
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const SW = 192, SH = 256, sky = canvas(SW, SH), wash = canvas(SW, SH), tmp = canvas(1, 1); // gradients are smooth, so they are drawn small and scaled up
const across = (g, f) => { const l = g.createLinearGradient(0, 0, SW, 0); for (let i = 0; i <= 48; i++) l.addColorStop(i / 48, f(i / 48)); return l; };

// w, h: the whole picture. land: height of the landscape at its foot. from, to: where the first lesson starts and the last one ends.
function draw(g, w, h, land, from, to, pm, set, flags) {
  const n = pm.length, top = h - land;
  const at = u => { const v = Math.max(0, Math.min(n - 1, (u * w - from) / (to - from) * n - .5)), i = Math.min(n - 1, Math.floor(v)), j = Math.min(n - 1, i + 1); return pm[i] + (pm[j] - pm[i]) * (v - i); };
  const air = v => mix([216, 230, 240], [186, 173, 151], 1 - Math.exp(-v / 55));
  const s = sky.getContext('2d'), a = wash.getContext('2d');
  a.globalCompositeOperation = 'source-over'; a.fillStyle = across(a, u => { const v = at(u); return css(mix(air(v), [112, 166, 214], seen(v, 7))); }); a.fillRect(0, 0, SW, SH);
  const down = a.createLinearGradient(0, 0, 0, SH * (top + land * .55) / h); down.addColorStop(0, '#000'); down.addColorStop(1, 'transparent');
  a.globalCompositeOperation = 'destination-in'; a.fillStyle = down; a.fillRect(0, 0, SW, SH);
  s.fillStyle = across(s, u => css(air(at(u)))); s.fillRect(0, 0, SW, SH); s.drawImage(wash, 0, 0);
  g.drawImage(sky, 0, 0, w, h);
  if (tmp.width !== w || tmp.height !== land) { tmp.width = w; tmp.height = land; }
  const t = tmp.getContext('2d');
  for (const l of layers(w, land, set.peak, set.trees)) {
    a.globalCompositeOperation = 'copy'; a.drawImage(sky, 0, SH * top / h, SW, SH * land / h, 0, 0, SW, SH);
    a.globalCompositeOperation = 'destination-in'; a.fillStyle = across(a, u => `rgba(0,0,0,${1 - drawn(at(u), l.km)})`); a.fillRect(0, 0, SW, SH);
    t.globalCompositeOperation = 'copy'; t.drawImage(l.c, 0, 0); t.globalCompositeOperation = 'source-atop'; t.drawImage(wash, 0, 0, w, land);
    g.drawImage(tmp, 0, top);
  }
  const foot = g.createLinearGradient(0, h - land * .09, 0, h); foot.addColorStop(0, '#fff0'); foot.addColorStop(1, '#fff'); g.fillStyle = foot; g.fillRect(0, h - land * .09, w, land * .09);
  if (flags) pm.forEach((v, i) => { // the air-quality flag schools fly
    const step = (to - from) / n, x = from + step * (i + .5), f = Math.min(land * .1, step * .34), y = top + land * .6; g.strokeStyle = '#2f3a42'; g.lineWidth = Math.max(1.5, land * .008); g.beginPath(); g.moveTo(x, y); g.lineTo(x, top + land * .95); g.stroke();
    g.fillStyle = category(v).flag; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + f * .5, y - f * .14, x + f, y + f * .06); g.lineTo(x + f, y + f * .68); g.quadraticCurveTo(x + f * .5, y + f * .48, x, y + f * .62); g.fill();
  });
}
const fit = cv => { const k = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return k; };
// Trees stand between lessons, clear of the flags. The highest peak stands where the photo is held up.
let set;
export function paint(cv, land, from, to, pm) {
  const k = fit(cv), w = cv.width, h = cv.height; if (!w || !h) return;
  const a = from * k, step = (to - from) * k / pm.length, l = Math.round(land * k);
  const t = (i, s) => [a + step * (i + .17), s * Math.min(1, step / l / .3)]; // a flag fills the first third of the gap to its right
  set = { peak: +((a - 95 * k) / w).toFixed(3), trees: [...a > l * .3 ? [[a * .08, .95]] : [], t(0, 1), t(2, .78), t(5, 1.05), t(7, .8), ...a > l * .3 ? [[w - (w - a - step * pm.length) * .2, 1]] : []] };
  draw(cv.getContext('2d'), w, h, l, a, to * k, pm, set, true);
}
// The same piece of the view on a clear day, cut out so it lines up with the scene behind it
export function photo(cv, view, land, pm) {
  const k = fit(cv); if (!cv.width || !cv.height || !set) return;
  const w = view.width, l = Math.round(land * k), full = canvas(w, l), a = cv.getBoundingClientRect(), b = view.getBoundingClientRect();
  draw(full.getContext('2d'), w, l, l, 0, w, [pm], set, false);
  cv.getContext('2d').drawImage(full, Math.round((b.left - a.left) * k), Math.round((b.bottom - land - a.top) * k));
}
