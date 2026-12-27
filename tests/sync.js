// 실행: (cd server && npx wrangler dev --port 8799) 를 켜고 node tests/sync.js
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'text/plain' }); s.end(e ? '' : b); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  c.setDefaultTimeout(8000); const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.clock.install({ time: new Date('2026-12-27T18:20:00+09:00') });
  const shot = async n => { if (shots) { await p.clock.runFor(700); await p.waitForTimeout(400); await p.screenshot({ path: `${shots}/${n}.png` }); } };
  const txt = s => p.locator(s).first().innerText(), tap = s => p.locator(s).first().click(), has = async (s, t) => { for (let i = 0; i < 40; i++) { if ((await p.locator(s).count()) && (await txt(s)).includes(t)) return; await new Promise(r => setTimeout(r, 50)); } assert.fail(`${s}: "${await txt(s)}" ⊉ "${t}"`); };
  const step = async (n, f) => { await f(); console.log('ok', n); };
  await p.goto(url); await p.waitForSelector('.hero'); await shot('0-empty');
  const S = 'http://localhost:8799', post = (u, t, json) => fetch(u, { method: 'POST', headers: { 'content-type': json ? 'application/json' : 'text/plain' }, body: json ? JSON.stringify({ t }) : t });
  let u; const run = 'run_start=2026-12-27T12:44:00+09:00\nrun_end=2026-12-27T13:06:00+09:00\n', wake = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await step('서버: 잘못된 주소와 내용 거절', async () => { assert.equal((await fetch(S + '/s/short')).status, 404); assert.equal((await post(S + '/s/' + 'a'.repeat(40), 'hello')).status, 400); });
  await step('연결하고 주소 만들기', async () => { await tap('[data-to=set]'); await p.fill('#sync', S); await p.keyboard.press('Enter'); await p.waitForSelector('#syncurl'); u = await p.inputValue('#syncurl'); assert(/\/s\/[0-9a-f]{48}$/.test(u)); await shot('sync'); await tap('.back'); });
  // 받은 시각은 실제 시계라 앱 시계도 맞춘다
  await p.clock.setFixedTime(new Date()); const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), R = run.replaceAll('2026-12-27', new Date(Date.now() - 15 * 3600e3).toISOString().slice(0, 10)); await p.reload(); await p.waitForSelector('.hero');
  const day = R.slice(10, 20);
  await step('붙여넣기 없이 홈에 반영', async () => { assert.equal((await post(u, R + 'km_t=' + day + 'T12:50:00+09:00\nkm_v=3.6\nhr_t=\nhr_v=\nkcal=282.731\nsteps=5509', true)).status, 200); await wake(); await has('.act', '283'); await has('.act', '5,509걸음'); });
  await step('늦게 도착한 심박 채움, 지난 날짜에 저장', async () => { await post(u, R + 'km_t=' + day + 'T12:50:00+09:00\nkm_v=3.6\nhr_t=' + day + 'T12:50:00+09:00\nhr_v=155\nkcal=300\nsteps=6000'); await wake(); await has('.act', '300'); await p.evaluate(d => { location.hash = '#/work/' + d + '/cardio'; }, day); await has('.fold em', `22분 · 6'07"/km · 155bpm`); });
  await step('손으로 고친 값과 지운 운동은 다시 바뀌지 않음', async () => {
    const again = async () => { await post(u, R + 'km_t=' + day + 'T12:50:00+09:00\nkm_v=9\nkcal=310'); await wake(); await p.waitForFunction(() => JSON.parse(localStorage.getItem('haru-sync')).seq >= window.__n); };
    await tap('.fold button'); await p.fill('[data-in=rkm]', '4'); await p.evaluate(() => { window.__n = JSON.parse(localStorage.getItem('haru-sync')).seq + 1; }); await again(); await has('.title span', '4km');
    await tap('[data-act=delrun]'); await tap('[data-act=delrun]'); await p.waitForSelector('.empty'); await p.evaluate(() => { window.__n++; }); await again(); await p.waitForTimeout(200); assert.equal(await p.locator('.fold').count(), 0);
  });
  await step('연동 끊으면 서버 기록도 삭제', async () => { await p.evaluate(() => { location.hash = '#/set'; }); await tap('[data-act=unsync]'); await tap('[data-act=unsync]'); await p.waitForSelector('#sync'); await p.waitForTimeout(300); assert.equal((await (await fetch(u)).json()).posts.length, 0); });
  const real = errs.filter(e => !/ERR_INTERNET|ERR_CONNECTION|ERR_FAILED|EncodingError|cannot be decoded|형식이 다른/.test(e)); console.log('errors', real); assert.equal(real.length, 0); await b.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
