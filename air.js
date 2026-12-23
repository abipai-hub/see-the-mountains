// Pure logic, no DOM. Covered by air.test.js.

// US EPA PM2.5 categories (2024 breakpoints, µg/m³) with the flag colours schools use.
export const CATS = [
  { max: 9, key: 'good', word: 'Good', flag: '#3aa655', advice: 'Fine to be outside.' },
  { max: 35.4, key: 'moderate', word: 'Moderate', flag: '#f2c230', advice: 'Fine to be outside. Keep an eye on children who react to smog.' },
  { max: 55.4, key: 'sensitive', word: 'Unhealthy for children', flag: '#ee7f2d', advice: 'All right for one lesson. Slow the pace and add breaks.' },
  { max: 125.4, key: 'unhealthy', word: 'Unhealthy', flag: '#d5372f', advice: 'Use the gym if you can. Otherwise keep it short and light.' },
  { max: 225.4, key: 'very', word: 'Very unhealthy', flag: '#7d4a9b', advice: 'Stay indoors.' },
  { max: Infinity, key: 'hazard', word: 'Hazardous', flag: '#6e1f33', advice: 'Stay indoors.' },
];
export const category = pm => CATS.find(c => Math.round(pm * 10) / 10 <= c.max);

// Air breathed, m³ per minute: US EPA Exposure Factors Handbook (2011), table 6-2, means.
export const AGES = { young: '6–10', mid: '11–15', old: '16–18' };
export const EFFORT = { high: 'running or sport', moderate: 'active games', light: 'standing or strolling' };
export const BREATH = {
  young: { light: .011, moderate: .022, high: .042 },
  mid: { light: .013, moderate: .025, high: .049 },
  old: { light: .012, moderate: .026, high: .049 },
};
export const dose = (pm, s) => pm * BREATH[s.age][s.effort] * s.minutes; // µg

// How much of an object's contrast survives d km of air.
const RAYLEIGH = .01, MASS_EXT = .004; // per km; per km per µg/m³ (4 m²/g)
export const seen = (pm, km) => Math.exp(-(RAYLEIGH + MASS_EXT * pm) * km);
export const RIDGE_KM = 20;
export const ridgeVisible = pm => seen(pm, RIDGE_KM) >= .05;

export const clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
export function lessons({ start, length, gap, count }) {
  return Array.from({ length: count }, (_, i) => { const from = start + i * (length + gap); return { n: i + 1, from, to: from + length }; });
}

// Average of an hourly series (value i = air at hour i) between two minutes of the day, joined by straight lines.
export function average(hours, from, to) {
  const at = m => { const h = Math.max(0, Math.min(hours.length - 1, m / 60)), i = Math.floor(h), j = Math.min(i + 1, hours.length - 1); return hours[i] + (hours[j] - hours[i]) * (h - i); };
  let sum = 0; const n = 20;
  for (let k = 0; k < n; k++) sum += at(from + (to - from) * (k + .5) / n);
  return sum / n;
}

// Pull the forecast toward a real reading taken now; the correction fades with a 24 h time scale.
export function calibrate(series, nowIndex, reading) {
  const base = series[Math.max(0, Math.min(series.length - 1, nowIndex))];
  if (!(reading > 0) || !(base > 0)) return series;
  const ratio = Math.max(.25, Math.min(4, reading / base));
  return series.map((v, i) => v * (1 + (ratio - 1) * Math.exp(-Math.abs(i - nowIndex) / 24)));
}

// Minimum-cost assignment of rows to columns (Hungarian method, rows <= columns).
export function assign(cost) {
  const n = cost.length, m = n ? cost[0].length : 0;
  if (n > m) return null;
  const u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const minv = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]) {
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const out = Array(n); for (let j = 1; j <= m; j++) if (p[j]) out[p[j] - 1] = j - 1;
  return out;
}

export const WORTH = .1; // a move has to save at least a tenth of the class's dose
const NEVER = 1e9;
// sessions: [{ lesson, age, effort, minutes, fixed }], pm: air per lesson, room: classes the yard holds at once
export function plan(sessions, pm, room = 1) {
  const L = pm.length, now = sessions.map(s => dose(pm[s.lesson], s));
  const cost = sessions.map((s, i) => Array.from({ length: L * room }, (_, c) => {
    const l = c % L;
    return l === s.lesson ? now[i] : s.fixed ? NEVER : dose(pm[l], s) + WORTH * now[i];
  }));
  const pick = assign(cost);
  if (!pick || pick.some((c, i) => cost[i][c] >= NEVER)) return null;
  const to = pick.map(c => c % L), then = sessions.map((s, i) => dose(pm[to[i]], s));
  const sum = a => a.reduce((x, y) => x + y, 0);
  return { to, now, then, saved: sum(now) ? 1 - sum(then) / sum(now) : 0 };
}
