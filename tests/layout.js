// 실행: node tests/layout.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'text/plain' }); s.end(e ? '' : b); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), c = await b.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  c.setDefaultTimeout(8000); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.clock.install({ time: new Date('2026-12-27T18:20:00+09:00') });
  const shot = async n => { if (shots) { await p.clock.runFor(700); await p.waitForTimeout(400); await p.screenshot({ path: `${shots}/${n}.png` }); } };
  const txt = s => p.locator(s).first().innerText(), tap = s => p.locator(s).first().click(), has = async (s, t) => { for (let i = 0; i < 40; i++) { if ((await p.locator(s).count()) && (await txt(s)).includes(t)) return; await new Promise(r => setTimeout(r, 50)); } assert.fail(`${s}: "${await txt(s)}" ⊉ "${t}"`); };
  const step = async (n, f) => { await f(); console.log('ok', n); };
  await p.goto(url); await p.waitForSelector('.hero'); await shot('0-empty');
  await step('360px과 넓은 화면에서 가로 넘침 없음', async () => { for (const w of [360, 1280]) { await p.setViewportSize({ width: w, height: 800 }); for (const n of ['home', 'water', 'todo', 'meal', 'work', 'move', 'timer', 'set', 'cal', 'work/2026-12-27/legs', 'work/2026-12-27/cardio']) { await p.evaluate(n => { location.hash = n.includes('/') ? `#/${n}` : `#/${n}/2026-12-27`; }, n); await p.waitForTimeout(60); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert(o <= 0, `${n}@${w}: ${o}`); } } });
  const real = errs.filter(e => !/ERR_INTERNET|ERR_CONNECTION|ERR_FAILED|EncodingError|cannot be decoded|형식이 다른/.test(e)); console.log('errors', real); assert.equal(real.length, 0); await b.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
