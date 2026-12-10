// Zrzuty ekranu i podstawowe sprawdzenia w przeglądarce (iPhone i Android, emulacja Chromium).
// Uruchom serwer (npm start), potem: npm run screens. Zrzuty: test/e2e/out/
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const { chromium, devices } = pw;
const BASE = process.env.BASE || 'http://127.0.0.1:3000';
const OUT = new URL('./out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
let ok = 0, fail = 0;
const check = (name, cond, info = '') => { if (cond) { ok++; console.log('✔', name); } else { fail++; console.log('✖', name, info); } };

const browser = await chromium.launch();
for (const [name, dev] of [['iphone', devices['iPhone 14']], ['android', devices['Pixel 7']]]) {
  const ctx = await browser.newContext({ ...dev, locale: 'pl-PL', geolocation: { latitude: 51.2478, longitude: 22.56 }, permissions: ['geolocation'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|tiles\.openfreemap/.test(m.text())) errors.push(m.text()); });
  await page.goto(BASE + '/#/map');
  await page.waitForSelector('.maplibregl-canvas', { timeout: 20000 });
  await page.waitForTimeout(4000);
  check(`${name}: nazwa aplikacji to „x”`, (await page.title()) === 'x' && (await page.$eval('.brand', (e) => e.textContent)) === 'x');
  check(`${name}: dwie zakładki (mapa, pusta)`, (await page.$$('.tab')).length === 2);
  const barMap = await page.$eval('.tabs', (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), getComputedStyle(e).visibility]; });
  await page.screenshot({ path: `${OUT}${name}-1-mapa.png` });
  await page.click('#locateBtn');
  await page.waitForSelector('.me-dot', { timeout: 5000 }).catch(() => {});
  check(`${name}: „pokaż moją okolicę” stawia kropkę`, !!(await page.$('.me-dot')));
  await page.click('.tab[data-tab="empty"]');
  await page.waitForTimeout(300);
  check(`${name}: pusta zakładka`, await page.$eval('#view-empty', (e) => !e.hidden) && await page.$eval('#view-map', (e) => e.hidden));
  const barEmpty = await page.$eval('.tabs', (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height), getComputedStyle(e).visibility]; });
  await page.screenshot({ path: `${OUT}${name}-2-pusta.png` });
  check(`${name}: pasek zawsze widoczny, w tym samym miejscu`, JSON.stringify(barMap) === JSON.stringify(barEmpty) && barMap[2] === 'visible', `${barMap} vs ${barEmpty}`);
  await page.waitForTimeout(2000);
  const barLater = await page.$eval('.tabs', (e) => Math.round(e.getBoundingClientRect().top));
  check(`${name}: pasek się nie chowa`, barLater === barEmpty[0]);
  const noAnim = await page.evaluate(() => [...document.querySelectorAll('*')].every((e) => { const s = getComputedStyle(e); return (s.transitionDuration === '0s' || s.transitionDuration === '') && s.animationName === 'none'; }));
  check(`${name}: bez animacji i przejść w interfejsie`, noAnim);
  // konto demo: załóż → zdjęcie + opis → zapis przetrwa odświeżenie → usuń
  page.on('dialog', (d) => d.accept());
  await page.click('#profileBtn');
  await page.waitForSelector('#pf-new-nick');
  await page.screenshot({ path: `${OUT}${name}-3-zaloz-konto.png` });
  await page.fill('#pf-new-nick', 'Ola');
  await page.click('form.profile button[type=submit]');
  await page.waitForSelector('#pf-nick');
  await page.setInputFiles('#pf-photo', new URL('./fixtures/avatar-gps.jpg', import.meta.url).pathname);
  await page.waitForSelector('.pf-pic img.avatar');
  await page.fill('#pf-bio', 'Lubię mapy i spacery.');
  await page.click('form.profile button[type=submit]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}${name}-4-konto.png` });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('x.profile')));
  const exifFree = saved?.avatar && !atob(saved.avatar.split(',')[1]).includes('Exif');
  check(`${name}: konto zapisane na telefonie (ksywka, opis, zdjęcie bez EXIF/GPS)`, saved?.nick === 'Ola' && saved.bio === 'Lubię mapy i spacery.' && exifFree);
  await page.reload(); await page.waitForSelector('#profileBtn img.avatar');
  check(`${name}: po odświeżeniu zdjęcie w prawym górnym rogu`, !!(await page.$('#profileBtn img.avatar')));
  await page.click('.tab[data-tab="map"]');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}${name}-5-mapa-z-kontem.png` });
  await page.click('#profileBtn');
  await page.click('button.danger');
  await page.waitForSelector('#pf-new-nick');
  check(`${name}: usunięcie konta czyści dane`, (await page.evaluate(() => localStorage.getItem('x.profile'))) === null);
  check(`${name}: bez błędów w konsoli`, errors.length === 0, errors.join(' | '));
  await ctx.close();
}
await browser.close();
console.log(`${ok}/${ok + fail} OK`);
process.exit(fail ? 1 : 0);
