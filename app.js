import { category, AGES, EFFORT, dose, ridgeVisible, clock, lessons, average, calibrate, plan } from './air.js';
import { SAMPLE } from './sample.js';
import { paint, photo } from './scene.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const START = {
  city: { name: 'Almaty', where: 'Kazakhstan', lat: 43.25249, lon: 76.9115 },
  bells: { start: 480, length: 45, gap: 10, count: 8, room: 1 }, lang: 'en', edited: false,
  classes: [
    { name: '3A', lesson: 1, age: 'young', effort: 'moderate', minutes: 40, fixed: false },
    { name: '7B', lesson: 2, age: 'mid', effort: 'high', minutes: 40, fixed: false },
    { name: '9A', lesson: 6, age: 'mid', effort: 'high', minutes: 40, fixed: false },
    { name: '10B', lesson: 7, age: 'old', effort: 'high', minutes: 40, fixed: false }],
};
let S = structuredClone(START);
try { const s = JSON.parse(localStorage.getItem('mountains')); if (s?.classes && s.bells && s.city) S = { ...S, ...s }; } catch {}
const save = () => { try { localStorage.setItem('mountains', JSON.stringify(S)); } catch {} };
let air = null, day = null, reading = NaN, shown = [], raf = 0, open = -1;

/* ---------- forecast ---------- */
async function load() {
  air = null; day = null; reading = NaN; $('#head').textContent = 'Loading the air forecast…'; $('#sub').textContent = '';
  const c = S.city;
  try {
    const r = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${c.lat}&longitude=${c.lon}&hourly=pm2_5&timezone=auto&forecast_days=5`, { signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw 0; const j = await r.json(); if (c !== S.city) return;
    let last = null; const pm = j.hourly.pm2_5.map(v => v ?? last).map(v => last = v ?? last); // carry over gaps
    if (pm.some(v => v == null)) throw 0;
    air = { from: j.hourly.time[0].slice(0, 10), offset: j.utc_offset_seconds, pm, live: true };
  } catch { if (c !== S.city) return; air = { ...SAMPLE, live: false }; }
  draw();
}
const nowIndex = () => Math.round((Date.now() + air.offset * 1000 - Date.parse(air.from + 'T00:00Z')) / 36e5);
const series = () => calibrate(air.pm, nowIndex(), reading);
const bell = () => lessons(S.bells);
const dayAir = (all, d) => bell().map(l => average(all.slice(d * 24, d * 24 + 25), l.from, l.to));
const dateOf = d => new Date(Date.parse(air.from + 'T00:00Z') + d * 864e5);
const fmt = (d, o, loc = 'en-GB') => new Intl.DateTimeFormat(loc, { timeZone: 'UTC', ...o }).format(dateOf(d));
const pct = x => Math.round(x * 100);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

/* ---------- drawing ---------- */
function draw() {
  if (!air) return;
  S.classes.forEach(c => { c.lesson = Math.min(c.lesson, S.bells.count - 1); });
  const all = series(), days = Math.floor(air.pm.length / 24), plans = [];
  for (let d = 0; d < days; d++) { const pm = dayAir(all, d); plans.push({ pm, p: plan(S.classes, pm, S.bells.room) }); }
  if (day == null) { // open on the day with the most to gain, skipping one that is already over
    const first = air.live && nowIndex() >= Math.ceil(bell().at(-1).to / 60) ? 1 : 0; day = first;
    for (let d = first; d < days; d++) if ((plans[d].p?.saved ?? 0) > (plans[day].p?.saved ?? 0) + .005) day = d;
  }
  const { pm, p } = plans[day], place = air.live ? S.city.name : 'Almaty', L = bell();
  $('#days').innerHTML = plans.map((x, d) => `<button data-d="${d}" aria-pressed="${d === day}"><b>${fmt(d, { weekday: 'short' })} ${fmt(d, { day: 'numeric' })}<i> ${fmt(d, { month: 'short' })}</i></b><span>${!x.p ? 'no plan' : x.p.saved >= .01 ? `${pct(x.p.saved)}% less<i> smog</i>` : 'no moves<i> needed</i>'}</span></button>`).join('');
  $('#days').querySelectorAll('button').forEach(b => b.onclick = () => { day = +b.dataset.d; draw(); $(`#days [data-d="${day}"]`).focus(); });
  const tab = $('#days [aria-pressed=true]'); $('#days').scrollLeft = tab.offsetLeft - $('#days').offsetLeft - 3;

  const moved = p ? S.classes.map((c, i) => i).filter(i => p.to[i] !== S.classes[i].lesson) : [], wd = fmt(day, { weekday: 'long' });
  const best = pm.indexOf(Math.min(...pm)), worst = pm.indexOf(Math.max(...pm));
  $('#head').textContent = !S.classes.length ? `${wd} in ${place}: lesson ${best + 1} has the cleanest air`
    : !p ? 'These classes don’t fit in the yard'
    : moved.length ? `${wd} in ${place}: move ${list(moved.map(i => S.classes[i].name || 'a class'))}${p.saved >= .01 ? `, and your classes breathe in ${pct(p.saved)}% less smog` : ' so everyone fits in the yard'}`
    : `${wd} in ${place}: leave the timetable as it is`;
  $('#sub').textContent = (!air.live ? 'The live forecast isn’t answering, so this is a saved one for Almaty from 23 December 2026. ' : '') + (!p && S.classes.length ? 'There are more classes than places in the yard. Unlock a class, add lessons, or let more classes share the yard.'
    : `The air is cleanest in lesson ${best + 1}, at ${Math.round(pm[best])} µg/m³ of PM2.5, and worst in lesson ${worst + 1}, at ${Math.round(pm[worst])}.`) + (S.edited ? '' : ' The classes below are examples. Change them to yours.');

  $('#board').style.setProperty('--n', L.length);
  const said = p ? S.classes.map((c, i) => category(pm[p.to[i]]).advice) : [], same = said.length > 1 && said.every(a => a === said[0]);
  $('#board').innerHTML = `<div class="head"><div class="corner"><b>Lesson</b><time>Starts at</time><span class="pm">PM2.5, µg/m³</span></div>${L.map((l, i) => `<div class="pane"><b>${l.n}</b><time>${clock(l.from)}</time><span class="pm">${Math.round(pm[i])}</span><span class="word">${category(pm[i]).word}</span></div>`).join('')}</div>` +
    S.classes.map((c, i) => row(c, i, p, L, same ? '' : said[i])).join('');
  wireRows();
  const lost = pm.map((v, i) => ridgeVisible(v) ? 0 : i + 1).filter(Boolean);
  $('#ridge').textContent = !lost.length ? 'In dry air you could see mountains 20 km away in every lesson.' : lost.length === L.length ? 'The smog hides anything 20 km away all day.' : `The smog hides the ridge in ${lost.length > 1 ? 'lessons' : 'lesson'} ${list(lost)}.`;
  $('#view').setAttribute('aria-label', `The mountains across the school day. ${$('#ridge').textContent}`);
  if (same) $('#ridge').innerHTML += `<br><b>For every class:</b> ${esc(said[0])}`;
  bellForm(); calForm(all); notice(p, pm, L, place); animate(pm); save();
}
function row(c, i, p, L, advice) {
  const to = p ? p.to[i] : c.lesson, move = to !== c.lesson, a = Math.min(to, c.lesson), b = Math.max(to, c.lesson), id = `r${i}`;
  const sel = (k, o) => `<select id="${id}${k}" data-k="${k}">${Object.entries(o).map(([v, t]) => `<option value="${v}" ${c[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  return `<div class="row" data-i="${i}"><div class="who"><input class="name" data-k="name" value="${esc(c.name)}" maxlength="12" aria-label="Class name"><button class="edit" aria-expanded="${open === i}">${AGES[c.age]} yrs, ${c.minutes} min${c.fixed ? ', locked' : ''}</button></div>
    <div class="track" role="radiogroup" aria-label="Current lesson for ${esc(c.name)}">${move ? `<i class="go ${to < c.lesson ? 'back' : ''}" style="grid-column:${a + 1}/${b + 2};--span:${b - a + 1}"></i>` : ''}${L.map((l, k) => `<button role="radio" aria-checked="${k === c.lesson}" tabindex="${k === c.lesson ? 0 : -1}" data-l="${k}" class="${k === c.lesson ? 'now' : ''} ${k === to ? 'to' : ''}" style="grid-column:${k + 1}" aria-label="Lesson ${l.n}${k === c.lesson ? ', now' : ''}${k === to && move ? ', suggested' : ''}"></button>`).join('')}</div>
    <p class="say">${!p ? '' : move ? `<b>Lesson ${to + 1} instead of ${c.lesson + 1}, ${p.then[i] <= p.now[i] ? `${pct(1 - p.then[i] / p.now[i])}% less` : `${pct(p.then[i] / p.now[i] - 1)}% more, to free a cleaner lesson for another class`}.</b> ` : `<b>Stay in lesson ${c.lesson + 1}.</b> `}${advice}</p>
    ${open === i ? `<div class="form"><label for="${id}age">Age ${sel('age', AGES)}</label><label for="${id}effort">Doing ${sel('effort', EFFORT)}</label><label>Minutes outside <input type="number" data-k="minutes" min="5" max="${S.bells.length}" value="${c.minutes}"></label><label class="tick"><input type="checkbox" data-k="fixed" ${c.fixed ? 'checked' : ''}> This lesson can’t move</label><button class="del">Remove ${esc(c.name) || 'class'}</button></div>` : ''}</div>`;
}
function wireRows() {
  document.querySelectorAll('.row').forEach(r => {
    const i = +r.dataset.i, c = S.classes[i], again = sel => { S.edited = true; draw(); if (sel) $(`.row[data-i="${i}"] ${sel}`)?.focus(); };
    const setL = k => { c.lesson = k; again(`[data-l="${k}"]`); };
    r.querySelectorAll('[data-l]').forEach(b => {
      b.onclick = () => setL(+b.dataset.l);
      b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); setL((c.lesson + d + S.bells.count) % S.bells.count); } };
    });
    r.querySelector('.edit').onclick = () => { open = open === i ? -1 : i; draw(); $(`.row[data-i="${i}"] .edit`).focus(); };
    r.querySelectorAll('[data-k]').forEach(f => f.onchange = () => {
      const k = f.dataset.k; c[k] = f.type === 'checkbox' ? f.checked : k === 'minutes' ? Math.max(5, Math.min(S.bells.length, +f.value || 40)) : f.value.trim(); again(`[data-k="${k}"]`);
    });
    const del = r.querySelector('.del'); if (del) del.onclick = () => { S.classes.splice(i, 1); open = -1; S.edited = true; draw(); $('#add').focus(); };
  });
}
function animate(pm) {
  cancelAnimationFrame(raf);
  const view = $('#view'), panes = document.querySelectorAll('.pane'), land = $('#land').offsetHeight, gap = (parseFloat(getComputedStyle($('.head')).columnGap) || 0) / 2, x0 = panes[0].getBoundingClientRect().left - gap, x1 = panes[pm.length - 1].getBoundingClientRect().right + gap;
  const from = shown.length === pm.length ? shown : pm, t0 = performance.now();
  const step = now => { const t = calm ? 1 : Math.min(1, (now - t0) / 900), e = 1 - (1 - t) ** 4; shown = pm.map((v, i) => from[i] + (v - from[i]) * e); paint(view, land, x0, x1, shown); if (t < 1) raf = requestAnimationFrame(step); };
  step(t0); photo($('#clear canvas'), view, land, 5);
}
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (air) animate(shown); }, 80); });

/* ---------- forms ---------- */
function bellForm() {
  const b = S.bells; if ($('#bellform').contains(document.activeElement)) return;
  $('#bellform').innerHTML = `<label>First lesson starts <input type="time" data-b="start" value="${clock(b.start)}"></label>` + [['length', 'Lesson, minutes', 20, 90], ['gap', 'Break, minutes', 0, 40], ['count', 'Lessons a day', 2, 10], ['room', 'Classes the yard can hold at once', 1, 4]].map(([k, t, lo, hi]) => `<label>${t} <input type="number" data-b="${k}" min="${lo}" max="${hi}" value="${b[k]}"></label>`).join('');
  $('#bellform').querySelectorAll('input').forEach(f => f.onchange = () => {
    if (f.type === 'time') { const [h, m] = f.value.split(':').map(Number); if (h >= 0) b.start = h * 60 + m; } else b[f.dataset.b] = Math.max(+f.min, Math.min(+f.max, Math.round(+f.value) || +f.min));
    b.start = Math.min(b.start, 1439 - b.count * (b.length + b.gap)); S.classes.forEach(c => { c.minutes = Math.min(c.minutes, b.length); }); S.edited = true; f.blur(); draw();
  });
}
function calForm() {
  if (!air.live) { $('#cal').innerHTML = '<p>This needs the live forecast.</p>'; return; }
  const v = air.pm[Math.max(0, Math.min(air.pm.length - 1, nowIndex()))];
  if (!$('#read')) {
    $('#cal').innerHTML = `<p>The forecast says <b id="fnow"></b> right now.</p><label for="read">Your sensor says <input id="read" type="number" min="1" max="900" inputmode="decimal"> µg/m³</label><p id="calsay" aria-live="polite"></p>`;
    $('#read').oninput = e => { reading = parseFloat(e.target.value); draw(); };
  }
  $('#fnow').textContent = `${Math.round(v)} µg/m³`;
  $('#calsay').textContent = reading > 0 ? `The plan now uses your reading. The correction fades over the next day or two, as the air changes.` : '';
}
const T = {
  en: { name: 'English', loc: 'en-GB', t: 'Outdoor lessons', air: c => `Based on the smog forecast for ${c}.`, move: (n, a, b, h) => `${n}: lesson ${b} instead of ${a}, at ${h}`, stay: (n, a, h) => `${n}: lesson ${a} as usual, at ${h}`, easy: 'slower pace, more breaks', gym: 'in the gym if possible', stayin: 'indoors only' },
  ru: { name: 'Русский', loc: 'ru-RU', t: 'Уроки на улице', air: c => c === 'Almaty' ? 'По прогнозу смога для Алматы.' : 'По прогнозу смога.', move: (n, a, b, h) => `${n}: урок ${b} вместо ${a}, в ${h}`, stay: (n, a, h) => `${n}: урок ${a}, как обычно, в ${h}`, easy: 'спокойный темп, больше перерывов', gym: 'по возможности в зале', stayin: 'только в помещении' },
  kk: { name: 'Қазақша', loc: 'kk-KZ', t: 'Даладағы сабақтар', air: c => c === 'Almaty' ? 'Алматыдағы смог болжамы бойынша.' : 'Смог болжамы бойынша.', move: (n, a, b, h) => `${n}: ${a}-сабақтың орнына ${b}-сабақ, сағат ${h}`, stay: (n, a, h) => `${n}: ${a}-сабақ, өзгеріссіз, сағат ${h}`, easy: 'баяу қарқын, үзіліс көбірек', gym: 'мүмкін болса, залда', stayin: 'тек ғимарат ішінде' },
};
// Not every browser ships Kazakh dates
const kkDate = d => `${['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'][d.getUTCDay()]}, ${d.getUTCDate()} ${['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'][d.getUTCMonth()]}`;
function notice(p, pm, L, place) {
  $('#langs').innerHTML = Object.entries(T).map(([k, v]) => `<button data-g="${k}" lang="${k}" aria-pressed="${k === S.lang}">${v.name}</button>`).join('');
  $('#langs').querySelectorAll('button').forEach(b => b.onclick = () => { S.lang = b.dataset.g; draw(); $(`[data-g="${S.lang}"]`).focus(); });
  const t = T[S.lang], extra = v => { const k = category(v).key; return k === 'sensitive' ? `, ${t.easy}` : k === 'unhealthy' ? `, ${t.gym}` : k === 'very' || k === 'hazard' ? `, ${t.stayin}` : ''; };
  const rows = p ? S.classes.map((c, i) => ({ l: p.to[i], s: (p.to[i] !== c.lesson ? t.move(c.name, c.lesson + 1, p.to[i] + 1, clock(L[p.to[i]].from)) : t.stay(c.name, c.lesson + 1, clock(L[c.lesson].from))) + extra(pm[p.to[i]]) })).sort((a, b) => a.l - b.l).map(r => r.s) : [];
  $('#notice').lang = S.lang; $('#notice').innerHTML = `<b>${t.t}, ${S.lang === 'kk' ? kkDate(dateOf(day)) : fmt(day, { weekday: 'long', day: 'numeric', month: 'long' }, t.loc)}</b>\n${esc(t.air(place))}\n\n${esc(rows.join('\n'))}`;
}
$('#copy').onclick = async e => { const b = e.target; try { await navigator.clipboard.writeText($('#notice').textContent); b.textContent = 'Copied'; } catch { b.textContent = 'Select the text to copy it'; } setTimeout(() => { b.textContent = 'Copy the notice'; }, 2000); };
$('#print').onclick = () => print();
$('#add').onclick = () => {
  if (S.classes.length >= S.bells.count * S.bells.room) { $('#ridge').textContent = 'The yard is full in every lesson. Add lessons, or let more classes share the yard.'; return; }
  const free = Array.from({ length: S.bells.count }, (_, i) => i).find(i => S.classes.filter(c => c.lesson === i).length < S.bells.room) ?? 0;
  S.classes.push({ name: 'New', lesson: free, age: 'mid', effort: 'high', minutes: Math.min(40, S.bells.length), fixed: false }); open = S.classes.length - 1; S.edited = true; draw(); const f = $(`.row[data-i="${open}"] .name`); f.focus(); f.select();
};

/* ---------- town search ---------- */
const city = $('#city'), hits = $('#hits'); let found = [], at = -1, wait;
const shut = () => { hits.hidden = true; city.setAttribute('aria-expanded', 'false'); at = -1; };
const show = () => { hits.innerHTML = found.length ? found.map((h, i) => `<li role="option" id="h${i}" aria-selected="${i === at}">${esc(h.name)}<span>${esc([h.admin1, h.country].filter(Boolean).join(', '))}</span></li>`).join('') : '<li class="none">No town with that name</li>'; hits.hidden = false; city.setAttribute('aria-expanded', 'true'); city.setAttribute('aria-activedescendant', at >= 0 ? `h${at}` : ''); hits.querySelectorAll('[role=option]').forEach((li, i) => li.onmousedown = e => { e.preventDefault(); choose(found[i]); }); };
const choose = h => { S.city = { name: h.name, where: h.country || '', lat: h.latitude, lon: h.longitude }; city.value = h.name; shut(); city.blur(); save(); load(); };
city.value = S.city.name; city.onfocus = () => city.select(); city.onblur = () => { shut(); city.value = S.city.name; };
city.oninput = () => { clearTimeout(wait); const q = city.value.trim(); if (q.length < 2) return shut(); wait = setTimeout(async () => { try { const j = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en`)).json(); if (city.value.trim() !== q) return; found = j.results || []; at = found.length ? 0 : -1; show(); } catch { found = []; hits.innerHTML = '<li class="none">The town search isn’t answering. Try again.</li>'; hits.hidden = false; } }, 220); };
city.onkeydown = e => { if (e.key === 'Escape') shut(); if (hits.hidden || !found.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; show(); } };
$('#search').onsubmit = e => { e.preventDefault(); if (!hits.hidden && found[at]) choose(found[at]); };
load();
