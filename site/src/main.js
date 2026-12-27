import '@fontsource/khand/latin-500.css'; import '@fontsource/khand/latin-600.css'; import '@fontsource/khand/latin-700.css'; import '@fontsource/khand/latin-ext-600.css'; import '@fontsource/khand/devanagari-600.css';
import '@fontsource/hind/latin-400.css'; import '@fontsource/hind/latin-600.css';
import './style.css';
import { TREKS, MONTHS, SEASON, RULE, byId, climb, maxClimb, sleepHigh, fmt, stops, nights, OWN, LANGS, quote } from './treks.js';
import PHOTOS from './photos.json';
import { Relief, route } from './map.js';
const $ = (s) => document.querySelector(s), mq = matchMedia('(prefers-reduced-motion: reduce)'), calm = () => mq.matches, KEY = 'ukalo-v1';
const now = new Date(), iso = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const firstClear = () => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30); while (byId('ebc').season[d.getMonth()] !== 2) d.setMonth(d.getMonth() + 1, 5); return iso(d); };
let st = { trek: 'ebc', have: 13, month: null, date: firstClear(), n: 2, porter: false, comfort: false, priv: false, lang: 'English', before: 0, after: 0, pickup: false, kit: false, name: '' };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && byId(s.trek)) { for (const k in st) if (typeof s[k] === typeof st[k] || k === 'month') st[k] = s[k] ?? st[k]; if (!(st.date >= iso(now))) st.date = firstClear(); st.n = Math.min(8, Math.max(1, st.n | 0)); for (const k of ['before', 'after']) st[k] = Math.min(3, Math.max(0, st[k] | 0)); if (!LANGS.includes(st.lang)) st.lang = 'English'; } } catch { /* fine without */ }
if (!Number.isInteger(st.month) || !MONTHS[st.month]) st.month = +st.date.slice(5, 7) - 1;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* fine without */ } };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- hero: pull the level up and the real terrain fills to it ---------- */
const hero = new Relief($('#hero-map'), { calm }), level = $('#level'), LO = 1000, HI = 5600, pc = (h) => (h - LO) / (HI - LO) * 100;
hero.brief = true; hero.key = TREKS.map((t) => t.topName);
$('#ticks').innerHTML = Array.from({ length: 24 }, (_, i) => 1000 + i * 200).map((h) => `<i style="bottom:${pc(h)}%"${h % 1000 ? '' : ` class="k"><b>${fmt(h)}</b`}></i>`).join('') + TREKS.map((t) => `<span data-t="${t.id}" style="bottom:${pc(t.top)}%">${t.name}</span>`).join('');
$('#ticks').addEventListener('click', (e) => { const s = e.target.closest('[data-t]'); if (s) choose(s.dataset.t); });
const best = (h) => TREKS.filter((t) => t.top <= h).pop();
let chosen = null;
function setLevel(h, now) {
  const t = best(h), s = t || TREKS[0]; level.value = h; $('#alt').textContent = fmt(h); $('#flag').style.bottom = pc(h) + '%';
  level.setAttribute('aria-valuetext', `${fmt(h)} metres. ${t ? `Reaches ${t.topName}` : 'Below all four treks'}`);
  if (chosen !== (t?.id ?? null)) { chosen = t?.id ?? null; $('#pick-line').innerHTML = t ? `<b>${t.topName}</b>, ${t.days.length} days from ${t.from}.` : `Keep going. The first stop is <b>Poon Hill</b> at 3,210 m.`; document.querySelectorAll('#ticks span').forEach((e) => { e.classList.toggle('in', byId(e.dataset.t).top <= h); e.classList.toggle('on', e.dataset.t === t?.id); }); }
  hero.here = t?.topName ?? null; hero.show(s.region); hero.aim({ level: h }, now); return s;
}
level.addEventListener('input', () => { stop = true; const s = setLevel(+level.value); if (s.id !== st.trek) choose(s.id, 'hero'); });
let stop = false; const goal = byId(st.trek).top;
hero.show(byId(st.trek).region); if (calm()) setLevel(goal, true);
else { const t0 = performance.now() + 500, from = 1900; const run = (t) => { if (stop) return; const k = Math.min(1, Math.max(0, (t - t0) / 2400)), e = 1 - (1 - k) ** 3, h = Math.round((from + (goal - from) * e) / 10) * 10; $('#alt').textContent = fmt(h); $('#flag').style.bottom = pc(h) + '%'; level.value = h; hero.aim({ level: h }); if (k < 1) requestAnimationFrame(run); else setLevel(goal); }; requestAnimationFrame(run); }

/* ---------- compare: all four climbs on one chart ---------- */
const pts = (t) => { const o = [[0, t.days[0][2] - 250]]; t.days.forEach(([, , h, , , hi], i) => { if (hi) o.push([i + 0.5, hi]); if (h) o.push([i + 1, h]); }); return o; };
const fits = (t) => t.days.length <= st.have;
function chart() {
  const w = $('#chart').clientWidth, small = w < 640, h = small ? 380 : Math.min(620, Math.max(420, w * 0.4)), L = small ? 38 : 64, R = small ? 10 : 24, B = 38, T = 26, X = (d) => L + d / 13 * (w - L - R), Y = (m) => T + (5700 - m) / 4700 * (h - T - B);
  let s = ''; for (let m = 1000; m <= 5000; m += 1000) s += `<path class="g" d="M${L} ${Y(m)}H${w - R}"/><text x="${L - 8}" y="${Y(m) + 5}" text-anchor="end">${small ? m / 1000 + 'k' : fmt(m)}</text>`;
  for (let d = 1; d <= 13; d += small ? 2 : 1) s += `<text x="${X(d)}" y="${h - 10}" text-anchor="middle">${d === 1 ? 'Day 1' : d}</text>`;
  s += `<path class="have" d="M${X(Math.min(13, st.have))} ${T}V${h - B}"/>`;
  const order = [...TREKS].sort((a, b) => (a.id === st.trek) - (b.id === st.trek));
  const sel = pts(byId(st.trek)); s = `<path class="area" d="${sel.map(([a, c], i) => (i ? 'L' : 'M') + X(a).toFixed(1) + ' ' + Y(c).toFixed(1)).join('')}V${Y(1000)}H${X(0)}Z"/>` + s;
  for (const t of order) { const p = pts(t), d = p.map(([a, b], i) => (i ? 'L' : 'M') + X(a).toFixed(1) + ' ' + Y(b).toFixed(1)).join(''), on = t.id === st.trek; s += `<g class="t${on ? ' on' : ''}${fits(t) ? '' : ' no'}" data-t="${t.id}"><path class="hit" d="${d}"/><path class="l" d="${d}"/>${on ? t.days.map((q, i) => (q[2] ? `<circle cx="${X(i + 1)}" cy="${Y(q[2])}" r="${small ? 3.5 : 5}"/>` : '')).join('') : ''}</g>`; }
  for (const t of order) { const p = pts(t), on = t.id === st.trek, e = p.reduce((a, b) => (b[1] > a[1] ? b : a)); s += `<g class="t${on ? ' on' : ''}" data-t="${t.id}"><text class="n" x="${X(e[0])}" y="${Y(e[1]) - 11}" text-anchor="middle">${small && !on ? '' : t.name}</text></g>`; }
  $('#chart').innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Height by day for the four treks. The same details are in the list below.">${s}</svg>`;
  $('#rows').innerHTML = TREKS.map((t) => { const q = t.season[st.month]; return `<button type="button" data-t="${t.id}" aria-pressed="${t.id === st.trek}" class="${fits(t) ? '' : 'no'}"><b>${t.name}</b><span>${t.days.length} days${fits(t) ? '' : `, ${t.days.length - st.have} more than you have`}</span><span>Highest night ${fmt(sleepHigh(t))} m</span><span class="s${q}">${MONTHS[st.month]}: ${SEASON[q].toLowerCase()}</span></button>`; }).join('');
}
$('#chart').addEventListener('click', (e) => { const g = e.target.closest('[data-t]'); if (g) choose(g.dataset.t); });
$('#rows').addEventListener('click', (e) => { const g = e.target.closest('[data-t]'); if (g) { choose(g.dataset.t); $(`#rows [data-t="${g.dataset.t}"]`).focus({ preventScroll: true }); } });
$('#month').innerHTML = MONTHS.map((m, i) => `<option value="${i}">${m}</option>`).join('');
$('#have').addEventListener('input', (e) => { st.have = +e.target.value; $('#have-o').textContent = st.have; chart(); save(); });
$('#month').addEventListener('change', (e) => { st.month = +e.target.value; const y = now.getFullYear(), d = new Date(y, st.month, 5); if (d < now) d.setFullYear(y + 1); st.date = iso(d); chart(); booking(); save(); });
let cw = 0; new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - cw) > 1) { cw = e.contentRect.width; chart(); } }).observe($('#chart'));

/* ---------- photographs: every one shows the place it names ---------- */
const src = (k) => `src="./photos/${k}.webp" srcset="./photos/${k}-s.webp 900w, ./photos/${k}.webp 1500w"`, tag = (p) => `${p.h ? `<b>${fmt(p.h)} m</b> ` : ''}${p.cap}`;
function lead() {
  const k = `lead-${st.trek}`, p = PHOTOS[k], i = $('#lead-img'); if (i.dataset.k === k) return; i.dataset.k = k; i.srcset = `./photos/${k}-s.webp 900w, ./photos/${k}.webp 2400w`; i.sizes = '(max-aspect-ratio: 16/9) 178vh, 100vw'; i.src = `./photos/${k}.webp`; i.alt = p.cap; $('#lead-cap').innerHTML = tag(p);
  if (!calm() && i.complete === false) i.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' });
}
$('#credit-list').innerHTML = Object.values(PHOTOS).map((p) => `<li><a href="${p.page}">${esc(p.title)}</a> by ${esc(p.by)}, ${p.licurl ? `<a href="${p.licurl}">${p.lic}</a>` : p.lic}</li>`).join('');

/* ---------- day by day: the map follows the day you are reading ---------- */
const dm = new Relief($('#day-map'), { calm }); let io;
function dayPhoto(k, p) { // the new photo is laid over the old one, like prints on a table
  const box = $('#day-photo'); box.classList.toggle('none', !k); $('#day-map').classList.toggle('half', !!k); if (!k || box.dataset.k === k) return; box.dataset.k = k;
  const d = document.createElement('div'); d.innerHTML = `<img ${src(k)} sizes="50vw" width="1500" height="1000" alt=""><p class="sign"><span>${tag(p)}</span></p>`; box.append(d); const im = d.firstChild;
  im.decode().catch(() => {}).then(() => { if (!calm() && d.previousSibling) d.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(tidy, tidy); else tidy(); });
  const tidy = () => { while (box.firstChild && box.firstChild !== d && box.contains(d)) box.firstChild.remove(); };
}
const stopXY = (t, n) => route(t.region).stops[n];
function days() {
  const t = byId(st.trek), m = maxClimb(t); $('#days-h').textContent = t.name; $('#days-line').textContent = t.line;
  $('#days-facts').innerHTML = [['Length', `${t.days.length} days from ${t.from}`], ['High point', `${t.topName}, ${fmt(t.top)} m`], ['Highest night', `${fmt(sleepHigh(t))} m`], ['Permits', t.permits.join('; ')]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('#rule').innerHTML = m ? `Above 3,000 m, no night here is more than <b>${m} m</b> higher than the last. The usual advice is ${RULE.max} m at most. The bars show each climb against that limit.` : `You never sleep above 3,000 m on this trek, so the usual limit on climbing between nights does not come into play.`;
  $('#list').innerHTML = t.days.map((d, i) => { const c = climb(t, i), rest = i && d[2] === t.days[i - 1][2]; const f = PHOTOS[`${t.id}-${i}`]; return `<li data-i="${i}">${f ? `<figure class="li-photo"><img ${src(`${t.id}-${i}`)} sizes="92vw" width="1500" height="1000" loading="lazy" alt="${esc(f.cap)}"><figcaption>${tag(f)}</figcaption></figure>` : ''}<p class="dn">Day ${i + 1}</p><div><h3>${d[0]}</h3><p>${d[4]}</p><p class="meta"><span>${d[3]}</span>${d[5] ? `<span>Up to about ${fmt(d[5])} m</span>` : ''}</p>${c ? `<p class="bar"><i style="--c:${c / RULE.max}"></i><span>${c} m higher than ${i && t.days[i - 1][2] > RULE.from ? 'last night' : '3,000 m'}</span></p>` : rest ? '<p class="rest">Same bed, no height gained overnight</p>' : ''}</div><p class="sl">${d[2] ? `<b>${fmt(d[2])}<small> m</small></b><span>${d[1]}</span>` : `<span>${d[1]}</span>`}</p></li>`; }).join('');
  dm.key = [...new Set(t.days.map((d) => d[1]))]; dm.show(t.region); io?.disconnect(); let cur = -1;
  const at = (i) => { if (i === cur) return; cur = i; const d = t.days[i], q = stopXY(t, d[1]) || stopXY(t, t.days[i - 1]?.[1]); document.querySelectorAll('#list li').forEach((l) => l.classList.toggle('on', +l.dataset.i === i)); dm.here = d[2] ? d[1] : null; const f = PHOTOS[`${t.id}-${i}`], wide = innerWidth > 860; if (wide) dayPhoto(f && `${t.id}-${i}`, f);
    if (q) dm.aim({ x: q[0], y: q[1], z: wide && f ? 2.7 : 2.3, level: d[2] || 1800 }); dm.kick(); };
  io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) at(+e.target.dataset.i); }, { rootMargin: innerWidth <= 860 ? '-58% 0px -36% 0px' : '-42% 0px -52% 0px' }); document.querySelectorAll('#list li').forEach((l) => io.observe(l)); at(0);
}

/* ---------- lodges and guide: one room plan for every stop, hung at its height ---------- */
const plan = (own) => `<svg viewBox="0 0 150 104" aria-hidden="true"><path class="fl" d="M3 3H93V101H3Z"/><path class="w" d="${own ? 'M3 3H93V101H3Z' : 'M93 44V3H3V101H93V68'}"/><path class="win" d="M22 3H56"/><rect x="12" y="46" width="26" height="46"/><rect x="50" y="46" width="26" height="46"/><path d="M12 60H38M50 60H76"/>${own ? '<path class="bath" d="M93 3H147V101H93Z"/><path class="door" d="M93 20V38"/><rect x="118" y="12" width="20" height="20"/><path d="M123 17L133 27M133 17L123 27"/><ellipse cx="128" cy="78" rx="9" ry="12"/><path d="M118 91H138"/>' : '<path class="walk" d="M98 56H147"/>'}</svg>`;
function stay() {
  const t = byId(st.trek), S = stops(t), N = nights(t), own = N.filter((x) => OWN.has(x)).length, lo = S[0][1], hi = S[S.length - 1][1];
  $('#stay-h').textContent = S.some((x, i) => !x[3] && S.slice(i + 1).some((y) => y[3])) ? 'Where you sleep each night' : 'Rooms get simpler as you climb';
  $('#stay-line').textContent = st.comfort ? `Comfort books a private bathroom on ${own} of your ${N.length} nights. ${own < N.length ? 'On the others, everyone shares.' : ''}` : `Two beds, blankets, and a shared bathroom down the corridor. Comfort adds a private bathroom on ${own} of your ${N.length} nights.`;
  $('#rooms').style.setProperty('--n', S.length); $('#rooms').innerHTML = S.map(([n, h, k, o]) => { const p = st.comfort && o; return `<li class="${p ? 'own' : ''}" style="--up:${((h - lo) / (hi - lo)).toFixed(3)}">${plan(p)}<div><p class="rh"><b>${fmt(h)}</b> m</p><p class="rn">${n}${k > 1 ? `, ${k}\u00a0nights` : ''}</p><p class="rb">${p ? 'Private bathroom' : st.comfort ? 'Shared only' : 'Shared bathroom'}</p></div></li>`; }).join('');
  document.querySelectorAll('[name=room]').forEach((e) => { e.checked = e.value === String(+st.comfort); }); document.querySelectorAll('[name=priv]').forEach((e) => { e.checked = e.value === String(+st.priv); });
  $('#lang').value = st.priv ? st.lang : 'English'; $('#lang').disabled = !st.priv; $('#lang-n').textContent = st.priv ? '' : 'Shared groups are guided in English.';
}
$('#lang').innerHTML = LANGS.map((l) => `<option>${l}</option>`).join('');
for (const [n, k] of [['room', 'comfort'], ['priv', 'priv']]) document.querySelectorAll(`[name=${n}]`).forEach((e) => e.addEventListener('change', () => { st[k] = e.value === '1'; stay(); edit(); }));
$('#lang').addEventListener('change', (e) => { st.lang = e.target.value; edit(); });

/* ---------- booking and the trek pass ---------- */
const dt = (s, o) => new Date(s + 'T12:00').toLocaleDateString('en-GB', o), plus = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const okDate = () => /^\d{4}-\d\d-\d\d$/.test(st.date) && st.date >= iso(now);
$('#b-trek').innerHTML = TREKS.map((t) => `<option value="${t.id}">${t.name}, ${t.days.length} days</option>`).join(''); $('#b-date').min = iso(now);
let made = false;
function booking() {
  const t = byId(st.trek), n = st.n, dn = t.days.length, porters = st.porter ? Math.ceil(n / 2) : 0, lines = quote(t, st), lodge = st.comfort ? 'Comfort' : 'Standard', guide = st.priv ? `Private, ${st.lang}` : 'Shared, English', ok = okDate(), q = ok ? t.season[+st.date.slice(5, 7) - 1] : null;
  $('#b-trek').value = st.trek; if ($('#b-date') !== document.activeElement) $('#b-date').value = st.date; $('#b-n').textContent = n; $('#less').disabled = n <= 1; $('#more').disabled = n >= 8; for (const k of ['porter', 'pickup', 'kit']) $('#b-' + k).checked = st[k]; for (const k of ['before', 'after']) { $('#b-' + k).innerHTML = [0, 1, 2, 3].map((v) => `<option value="${v}">${v ? `${v} night${v > 1 ? 's' : ''} in ${t.from}` : 'None'}</option>`).join(''); $('#b-' + k).value = st[k]; }
  $('#b-chosen').innerHTML = `<b>${lodge} lodges.</b> ${st.priv ? `Private guide, speaking ${st.lang}.` : 'Shared guide, speaking English.'}`; if ($('#b-name') !== document.activeElement) $('#b-name').value = st.name;
  $('#b-season').textContent = ok ? `${MONTHS[+st.date.slice(5, 7) - 1]}: ${SEASON[q].toLowerCase()}.` : 'Choose a date from today onwards.'; $('#b-season').className = 'note' + (q === 0 || !ok ? ' warn' : '');
  $('#sum').innerHTML = [...lines, ['Example total', lines.reduce((a, l) => a + l[1], 0)]].map(([a, b]) => `<div><dt>${a}</dt><dd>US$${fmt(b)}</dd></div>`).join('');
  const P = pts(t), W = 400, H = 150, d = P.map(([a, b], i) => (i ? 'L' : 'M') + (a / dn * W).toFixed(1) + ' ' + ((5600 - b) / 4700 * H).toFixed(1)).join('');
  $('#pass').classList.toggle('made', made);
  $('#pass').innerHTML = `<div class="stripe" aria-hidden="true"></div><div class="p-top"><p class="logo" aria-hidden="true"><span><i>U</i><i>k</i><i>a</i><i>l</i><i>o</i></span></p><p>Trek pass<br>${made ? 'Demo, not valid for travel' : 'Preview'}</p></div><h3>${t.name}</h3><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="a" d="${d}V${H}H0Z"/><path class="l" d="${d}"/></svg><p class="p-h"><b>${fmt(t.top)}</b> m</p><dl><div class="w"><dt>Name</dt><dd>${esc(st.name.trim()) || 'Your name'}</dd></div><div><dt>Start</dt><dd>${ok ? dt(st.date, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'}</dd></div><div><dt>Finish</dt><dd>${ok ? dt(plus(st.date, dn - 1), { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'}</dd></div><div><dt>Trekkers</dt><dd>${n}${porters ? ` + ${porters} porter${porters > 1 ? 's' : ''}` : ''}</dd></div><div><dt>Highest night</dt><dd>${fmt(sleepHigh(t))} m</dd></div><div><dt>Lodges</dt><dd>${lodge}</dd></div><div><dt>Guide</dt><dd>${guide}</dd></div></dl>`;
}
const edit = () => { made = false; $('#b-go').textContent = 'Make my trek pass'; booking(); save(); };
$('#b-trek').addEventListener('change', (e) => { made = false; choose(e.target.value); });
$('#b-date').addEventListener('input', (e) => { st.date = e.target.value; if (okDate()) { st.month = +st.date.slice(5, 7) - 1; $('#month').value = st.month; chart(); } edit(); });
$('#less').addEventListener('click', () => { st.n = Math.max(1, st.n - 1); edit(); }); $('#more').addEventListener('click', () => { st.n = Math.min(8, st.n + 1); edit(); });
for (const k of ['porter', 'pickup', 'kit']) $('#b-' + k).addEventListener('change', (e) => { st[k] = e.target.checked; edit(); }); for (const k of ['before', 'after']) $('#b-' + k).addEventListener('change', (e) => { st[k] = +e.target.value; edit(); }); $('#b-name').addEventListener('input', (e) => { st.name = e.target.value; $('#b-err').textContent = ''; edit(); });
$('#form').addEventListener('submit', (e) => { e.preventDefault(); if (!okDate()) { $('#b-date').focus(); return; } if (!st.name.trim()) { $('#b-err').textContent = 'Add a name for the pass.'; $('#b-name').focus(); return; } made = true; booking(); $('#b-go').textContent = 'Pass made'; $('#pass').scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); });

function choose(id, from) { if (from !== 'hero') { stop = true; setLevel(byId(id).top); } if (id !== st.trek) made = false; st.trek = id; chart(); lead(); days(); stay(); booking(); save(); }
$('#have').value = st.have; $('#have-o').textContent = st.have; $('#month').value = st.month; lead(); days(); stay(); booking();
document.fonts?.ready.then(() => { hero.kick(); dm.kick(); });
