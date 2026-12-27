// Functional, accessibility and responsive checks. Run `npm run preview` first.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { TREKS, RULE, climb, OWN, nights } from './src/treks.js';
const require = createRequire(import.meta.url), routes = JSON.parse(fs.readFileSync(new URL('./src/routes.json', import.meta.url)));
const { chromium } = require(process.env.PW || 'playwright'), axe = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const URL_ = 'http://localhost:4175/', b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
const ok = (n, v, x = '') => { if (!v) bad++; console.log(v ? 'pass' : 'FAIL', n, v ? '' : x); };
// The promise the page makes: every itinerary follows the altitude guideline
for (const t of TREKS) {
  ok(`${t.id}: no night climbs over ${RULE.max} m`, t.days.every((_, i) => climb(t, i) <= RULE.max));
  let base = RULE.from, fine = true; t.days.forEach((d, i) => { if (!d[2]) return; const rest = i && d[2] === t.days[i - 1][2]; if (rest) base = d[2]; if (d[2] < base) base = Math.max(RULE.from, d[2]); if (d[2] - base >= RULE.rest) fine = false; }); ok(`${t.id}: a rest before every 1,000 m gained`, fine);
  ok(`${t.id}: every overnight stop is on its map`, t.days.every((d) => !d[2] || routes[t.region].stops[d[1]]), t.days.filter((d) => d[2] && !routes[t.region].stops[d[1]]).map((d) => d[1]).join());
  ok(`${t.id}: heights match the map`, t.days.every((d) => !d[2] || !routes[t.region].stops[d[1]] || Math.abs(routes[t.region].stops[d[1]][2] - d[2]) < 1));
}
ok('every private-bathroom village is on a trek', [...OWN].every((n) => TREKS.some((t) => nights(t).includes(n))));
const PH = JSON.parse(fs.readFileSync(new URL('./src/photos.json', import.meta.url)));
ok('every photo has files, caption, author, licence and source', Object.entries(PH).every(([k, p]) => p.cap && p.by && p.lic && p.page && ['', '-s'].every((x) => fs.existsSync(new URL(`./public/photos/${k}${x}.webp`, import.meta.url)))));
const open = async (w, h) => { const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text())); await p.goto(URL_, { waitUntil: 'load' }); await p.waitForTimeout(400); return p; };
async function size(w, h) {
  const p = await open(w, h); ok(`no sideways scroll at ${w}`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const r = await p.evaluate(() => [...document.querySelectorAll('button,select,input:not([type=checkbox]),.top a')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.height < 43.5 || q.width < 24); }).map((e) => e.id || e.textContent)); ok(`44px targets at ${w}`, !r.length, r.join('|'));
  ok(`hero fits at ${w}`, await p.evaluate(() => { const g = document.querySelector('.big').getBoundingClientRect(), m = document.querySelector('.hero-map').getBoundingClientRect(), n = document.querySelector('.top').getBoundingClientRect(), t = document.querySelector('h1').getBoundingClientRect(); return (innerWidth <= 860 || g.right <= m.left) && g.right <= innerWidth && t.top >= n.bottom - 2; }));
  if (w > 860) ok(`hero text fits its panel at ${w}`, await p.evaluate(() => { const h = document.querySelector('.hero').getBoundingClientRect(); return document.querySelector('.hero .fine').getBoundingClientRect().bottom <= h.bottom && document.querySelector('.pick').getBoundingClientRect().top >= document.querySelector('.lede').getBoundingClientRect().bottom + 8; }));
  ok(`nothing below the footer at ${w}`, await p.evaluate(() => document.documentElement.scrollHeight - document.body.offsetHeight < 2)); await p.context().close();
}
async function use() {
  const p = await open(1280, 860), txt = (s) => p.locator(s).textContent();
  for (const [v, n] of [['2000', 'Poon Hill'], ['4200', 'Annapurna Base Camp'], ['5000', 'Tserko Ri'], ['5400', 'Everest Base Camp']]) { await p.locator('#level').fill(v); ok(`height ${v} suggests ${n}`, (await txt('#pick-line')).includes(n)); }
  await p.locator('#level').focus(); await p.keyboard.press('ArrowDown'); ok('height ruler works by keyboard', (await txt('#alt')) === '5,390');
  const s = await p.locator('#level').boundingBox(); await p.mouse.move(s.x + 30, s.y + s.height * 0.1); await p.mouse.down(); await p.mouse.move(s.x + 30, s.y + s.height * 0.6, { steps: 6 }); await p.mouse.up(); const v = +(await p.inputValue('#level')); ok('height ruler drags', v > 2500 && v < 3100, v);
  await p.locator('#have').fill('8'); ok('days filter marks long treks', (await p.locator('#rows .no').count()) === 1); await p.selectOption('#month', '6'); ok('monsoon months are flagged', (await txt('#rows')).includes('July: monsoon'));
  await p.locator('#rows [data-t=langtang]').click(); ok('choosing a trek updates the days, form and hero', (await txt('#days-h')) === 'Langtang Valley' && (await p.inputValue('#b-trek')) === 'langtang' && (await txt('#alt')) === '4,980');
  await p.locator('#list li').nth(4).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - innerHeight * 0.45)); await p.waitForTimeout(300); ok('the day photo follows the day', (await p.locator('#day-photo img').last().getAttribute('src')) === './photos/langtang-4.webp'); ok('the opening photo follows the trek', (await p.locator('#lead-img').getAttribute('src')) === './photos/lead-langtang.webp'); ok('reading a day highlights it', await p.locator('#list li').nth(4).evaluate((e) => e.classList.contains('on')));
  await p.click('#b-go'); ok('a name is required', (await txt('#b-err')).length > 5 && !(await p.locator('.pass.made').count())); await p.fill('#b-name', '<b>Asha</b> Rai'); await p.click('#more'); await p.check('#b-porter');
  await p.locator('[name=room][value="1"]').check(); ok('comfort draws private bathrooms only where they exist', (await p.locator('.rooms .own').count()) === 2 && (await txt('#rooms')).includes('Shared only'));
  ok('shared groups are in English', await p.locator('#lang').isDisabled()); await p.locator('[name=priv][value="1"]').check(); await p.selectOption('#lang', 'French'); await p.selectOption('#b-before', '1'); await p.selectOption('#b-after', '2'); await p.check('#b-pickup'); await p.check('#b-kit'); await p.click('#b-go'); ok('pass shows lodges and guide', (await txt('#pass')).includes('Comfort') && (await txt('#pass')).includes('Private, French'));
  ok('pass is made and marked as a demo', (await p.locator('.pass.made').count()) === 1 && (await txt('#pass')).includes('Demo, not valid')); ok('name is shown as plain text', (await txt('#pass')).includes('<b>Asha</b> Rai')); ok('price adds up', (await txt('#sum')).includes(`US$${(3 * (58 * 8 + 50) + 2 * 22 * 8 + 3 * 4 * 35 + 30 * 8 + 2 * 3 * 45 + 10 + 3 * 8 * 4).toLocaleString('en-US')}`), await txt('#sum'));
  await p.locator('#pass').screenshot({ path: process.env.SHOT || '/tmp/pass.png' }); await p.fill('#b-date', '2020-01-01'); ok('past dates are refused', (await txt('#b-season')).includes('today onwards')); await p.fill('#b-date', '2027-10-10');
  await p.reload(); await p.waitForTimeout(300); ok('choices survive a reload', (await p.locator('[name=room][value="1"]').isChecked()) && (await p.inputValue('#lang')) === 'French' && (await p.inputValue('#b-after')) === '2' && (await p.inputValue('#b-trek')) === 'langtang' && (await p.inputValue('#b-date')) === '2027-10-10' && (await txt('#b-n')) === '3'); ok('no console errors', !p.errs.length, p.errs.join('|')); await p.context().close();
}
async function a11y(w) { const p = await open(w, 860); await p.evaluate(axe); const r = await p.evaluate(() => axe.run()); ok(`axe at ${w}`, !r.violations.length, r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => n.target + ' ' + (n.any[0]?.message || '')).join(' ; ')}`).join('\n')); await p.context().close(); }
async function nogl() { const x = await chromium.launch({ args: ['--disable-gpu', '--disable-3d-apis'] }), p = await x.newPage(), e = []; p.on('pageerror', (q) => e.push(q.message)); await p.goto(URL_, { waitUntil: 'load' }); await p.waitForTimeout(500); ok('credits list every photo', (await p.locator('#credit-list li').count()) === Object.keys(PH).length); ok('page works without WebGL', !e.length && (await p.locator('#list li').count()) === 13, e.join('|')); await x.close(); }
await Promise.all([size(360, 740), size(768, 1024), a11y(1440), a11y(390), nogl()]); await Promise.all([size(1024, 768), size(1920, 1080), use()]);
await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
