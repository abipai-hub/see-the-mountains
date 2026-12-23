import test from 'node:test';
import assert from 'node:assert/strict';
import * as a from './air.js';

test('categories follow the 2024 breakpoints', () => {
  for (const [pm, key] of [[9, 'good'], [9.1, 'moderate'], [35.4, 'moderate'], [35.5, 'sensitive'], [55.5, 'unhealthy'], [125.5, 'very'], [300, 'hazard']]) assert.equal(a.category(pm).key, key);
});
test('the ridge is lost at about the level where air is unhealthy for children', () => {
  assert.ok(a.ridgeVisible(33)); assert.ok(!a.ridgeVisible(37));
});
test('lesson times and averages', () => {
  const l = a.lessons({ start: 480, length: 45, gap: 10, count: 8 });
  assert.equal(a.clock(l[1].from), '08:55'); assert.equal(a.clock(l[7].to), '15:10');
  assert.ok(Math.abs(a.average([0, 10, 20, 30], 60, 120) - 15) < 1e-9);
});
test('a sensor reading is matched now and fades later', () => {
  const s = a.calibrate(Array(72).fill(50), 10, 100);
  assert.equal(s[10], 100); assert.ok(s[34] < 70 && s[34] > 60); assert.ok(s[71] < 55);
  assert.deepEqual(a.calibrate([5, 5], 0, NaN), [5, 5]);
});
const rnd = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(42);
test('the plan matches brute force on 300 random timetables', () => {
  for (let k = 0; k < 300; k++) {
    const L = 5, room = 1 + (k % 2), n = 1 + Math.floor(rnd() * 4), pm = Array.from({ length: L }, () => 5 + rnd() * 100);
    const used = Array(L).fill(0), ss = [];
    while (ss.length < n) { const lesson = Math.floor(rnd() * L); if (used[lesson] < room) { used[lesson]++; ss.push({ lesson, age: ['young', 'mid', 'old'][Math.floor(rnd() * 3)], effort: ['light', 'moderate', 'high'][Math.floor(rnd() * 3)], minutes: 20 + rnd() * 25, fixed: rnd() < .2 }); } }
    const price = to => to.reduce((t, l, i) => t + a.dose(pm[l], ss[i]) + (l !== ss[i].lesson ? a.WORTH * a.dose(pm[ss[i].lesson], ss[i]) : 0), 0);
    let best = Infinity;
    (function walk(to) { if (to.length === n) { best = Math.min(best, price(to)); return; } for (let l = 0; l < L; l++) if (to.filter(x => x === l).length < room && (!ss[to.length].fixed || l === ss[to.length].lesson)) walk([...to, l]); })([]);
    const p = a.plan(ss, pm, room);
    assert.ok(Math.abs(price(p.to) - best) < 1e-6);
    assert.ok(p.saved >= -1e-9);
  }
});
test('impossible timetables are reported, not guessed', () => {
  const s = { lesson: 0, age: 'mid', effort: 'high', minutes: 40, fixed: true };
  assert.equal(a.plan([s, { ...s }], [10, 20], 1), null);
  assert.equal(a.plan([s, s, s], [10, 20], 1), null);
});
