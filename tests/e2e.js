// 실행: node tests/e2e.js [스크린샷 폴더]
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
  await step('물: 홈 버튼 500ml, 상세 추가·취소', async () => {
    await tap('.quick [data-act=water]'); await has('.tile[data-to=water]', '500ml / 2L');
    await tap('.tile[data-to=water]'); await tap('.pour [data-n="250"]'); await tap('.pour [data-n="500"]'); await tap('.pour [data-n="100"]'); await tap('[data-act=unwater]');
    await has('.pool .num', '1,250'); await has('.pool', '목표 2L까지 750ml'); await shot('water'); await tap('.back'); await has('.tile[data-to=water]', '1,250ml');
  });
  await step('할 일: 추가, 체크, HTML 입력은 글자로', async () => {
    await tap('.tile[data-to=todo]'); await shot('todo-empty');
    for (const v of ['유산균 먹기', '스트레칭 10분', '<img src=x onerror=alert(1)>']) { await p.fill('#addr', v); await p.keyboard.press('Enter'); }
    assert.equal(await p.locator('.item').count(), 3); assert.equal(await p.locator('.item img').count(), 0);
    await p.fill('#addr', '유산균 먹기'); await p.keyboard.press('Enter'); assert.equal(await p.locator('.item').count(), 3, '중복');
    await tap('.item >> nth=0'); await tap('.item >> nth=1'); await has('.title span', '2/3');
    await tap('[data-act=editing]'); await p.locator('.item input').nth(2).fill('책 20쪽 읽기'); await tap('[data-act=editing]'); await has('.item >> nth=2', '책 20쪽'); await shot('todo'); await tap('.back');
    await has('.tile[data-to=todo]', '2/3');
  });
  await step('식단: 사진과 메모', async () => {
    await tap('.tile[data-to=meal]');
    await p.locator('[data-file=m0]').setInputFiles(path.join(root, 'icons/icon-512.png')); await p.waitForSelector('.photo img');
    await p.fill('[data-in=memo]', '그릭요거트'); await p.locator('[data-in=memo]').blur(); await has('[data-sub=m0]', '그릭요거트'); await has('.title span', '1/3');
    assert.equal(await p.inputValue('[data-in=mtime]'), '18:20'); await shot('meal');
    await tap('[data-act=snack]'); await has('.title span', '1/4'); await tap('[data-act=delsnack]'); assert.equal(await p.locator('.fold').count(), 4); await tap('[data-act=delsnack]'); assert.equal(await p.locator('.fold').count(), 3);
    await p.locator('.fold >> nth=2').click(); await p.locator('[data-file=m2]').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('nope') }); await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('열 수 없어요'));
    await tap('.back');
  });
  await step('운동: 1·5·10회, 무게, 목표', async () => {
    await tap('.tile[data-to=work]'); await p.waitForSelector('.part'); assert.equal(await p.locator('.part').count(), 7); await tap('[data-part=legs]'); await tap('[data-act=ideaE][data-v="스쿼트"]');
    for (const n of [10, 10, 5, 1]) await tap(`[data-act=rep][data-n="${n}"]`); await tap('[data-act=unrep]'); await has('.reps', '25회');
    assert.equal(await p.locator('[data-act=rep]').count(), 3);
    await p.fill('[data-in=kg]', '60'); await p.locator('[data-in=kg]').blur(); await tap('[data-act=kg][data-n="1"]'); assert.equal(await p.inputValue('[data-in=kg]'), '61');
    await tap('[data-act=editing]'); await p.fill('[data-in=egoal]', '40'); await tap('[data-act=editing]'); await has('.fold .n', '25/40회'); await shot('part'); await tap('[data-act=editing]'); await shot('partedit');
    await p.selectOption('[data-in=epart]', 'chest'); await p.waitForSelector('.empty'); await tap('.back'); await has('[data-part=chest]', '25회'); await tap('[data-part=chest]'); await tap('[data-act=editing]'); await p.selectOption('[data-in=epart]', 'legs'); await tap('.back'); await has('[data-part=legs]', '스쿼트');
  });
  await step('유산소: 거리·시간·심박, 페이스 자동 계산', async () => {
    await tap('[data-part=cardio]'); await tap('[data-act=addrun][data-v="러닝"]'); await p.fill('[data-in=rkm]', '5.2'); await p.fill('[data-in=rmin]', '31'); await p.fill('[data-in=rsec]', '30'); await p.fill('[data-in=rhr]', '152');
    await has('[data-pace]', `6'03"/km`); await has('.fold em', '31분 30초'); await has('.title span', '5.2km'); await shot('cardio');
    assert.equal(await p.locator('[data-in=rinc]').count(), 0); await tap('[data-act=addrun][data-v="걷기"]'); await p.fill('[data-in=rinc]', '12.5'); await p.fill('[data-in=rmin]', '30'); await has('.fold >> nth=1', '30분 · 인클라인 12.5%'); await shot('walk'); await tap('[data-act=delrun]'); await tap('[data-act=delrun]'); assert.equal(await p.locator('.fold').count(), 1);
    await tap('.back'); await has('[data-part=cardio]', '5.2km'); await shot('work'); await tap('.back'); await has('.tile[data-to=work]', '25회'); await has('.tile[data-to=work]', '하체 · 유산소');
  });
  await step('활동: 직접 입력과 붙여넣기', async () => {
    await tap('.act'); await p.fill('#h-kcal', '300'); await tap('.form .main'); await has('.num', '300');
    await p.evaluate(() => navigator.clipboard.writeText('kcal=412.3 steps=6,840 mins=38 km=4.9 date=2026-12-27')); await tap('[data-act=paste]'); await p.waitForFunction(() => document.querySelector('.num').innerText.includes('412'));
    await has('.stats', '6,840'); await shot('move'); await tap('.back'); await has('.act', '82%'); await has('.act', '18:20 기준'); await shot('home');
  });
  await step('타이머: 닫았다 열어도 이어짐', async () => {
    await tap('[data-to=timer]'); await tap('[data-act=tstart]'); await p.clock.fastForward(45000); await tap('[data-act=tlap]'); await p.clock.fastForward(20000);
    await p.reload(); await p.waitForSelector('#tmain'); assert(/^01:(0[4-9]|1\d)$/.test(await txt('#tmain'))); await has('.lap', '00:4'); await shot('timer'); await tap('[data-act=tstop]'); const held = await txt('#tmain'); await p.clock.fastForward(5000); await has('#tmain', held); await tap('[data-act=treset]'); await has('#tmain', '00:00'); await tap('.back');
  });
  await step('새로고침 후 기록과 사진 유지', async () => { await p.reload(); await p.waitForSelector('.thumbs img'); await has('.tile[data-to=water]', '1,250ml'); await has('.tile[data-to=work]', '25회'); });
  await step('캘린더: 지난 날짜 열어 수정하고 돌아오기', async () => {
    await tap('[data-to=cal]'); await p.waitForSelector('.cal'); assert.equal(await p.locator('.cal button:disabled').count(), 0); await shot('cal'); await tap('[data-k="2026-12-15"]'); await has('h1', '12월 15일 화요일'); await has('.tile[data-to=water]', '0ml');
    await tap('.quick [data-act=water]'); await tap('.tile[data-to=meal]'); await p.locator('.fold >> nth=0').waitFor(); await p.fill('[data-in=memo]', '김밥'); await p.locator('[data-in=memo]').blur(); await tap('.back');
    await has('h1', '12월 15일'); await has('.tile[data-to=water]', '500ml'); await has('.tile[data-to=meal]', '1/3'); await shot('past');
    await tap('.date [data-act=back]'); await has('h1', '2026년 12월'); await tap('[data-act=month][data-n="-1"]'); await has('h1', '11월'); await tap('[data-act=month][data-n="1"]'); await tap('.cal .today'); await has('h1', '12월 27일'); await has('.tile[data-to=water]', '1,250ml');
  });
  await step('애플워치 운동 붙여넣기: 새 기록, 갱신, 잘못된 시각', async () => {
    const clip = x => p.evaluate(v => navigator.clipboard.writeText(v), x), toastHas = x => p.waitForFunction(v => document.querySelector('#toast').textContent.includes(v), x);
    await tap('.tile[data-to=work]'); await tap('[data-part=cardio]'); await p.waitForSelector('[data-act=paste]');
    await clip('run_start=2026-12-26T07:10:00+09:00\nrun_end=2026-12-26T07:40:30+09:00\nrun_km=5.004 km\nrun_hr=151.6\nkcal=433\nsteps=7,012\ndate=2026-12-27'); await tap('[data-act=paste]');
    await has('.nav', '운동'); await has('.fold b', '러닝'); await has('.fold em', `30분 30초 · 6'06"/km · 152bpm`); assert(p.url().includes('2026-12-26/cardio')); await shot('pasted');
    await clip('run_start=2026. 12. 26. 오전 7:10\nrun_end=2026. 12. 26. 오전 7:40\nrun_km=2.5\nrun_hr='); await p.click('[data-act=kind][data-v="걷기"]'); await p.fill('[data-in=rinc]', '8'); await tap('[data-act=paste]');
    await has('.fold em', `30분 · 12'00"/km · 인클라인 8%`); assert.equal(await p.locator('.fold').count(), 1);
    await clip('run_start=2026-12-26T09:00:00+09:00\nrun_end=2026-12-26T07:40:30+09:00\nrun_km=5'); await tap('[data-act=paste]'); await toastHas('맞지 않아요'); assert.equal(await p.locator('.fold').count(), 1);
    // 하루치 샘플 목록에서 운동 시간만 고르고, 클립보드가 막히면 손으로 붙여넣는다
    await p.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new DOMException('x', 'NotAllowedError')); }); await tap('[data-act=paste]'); await p.waitForSelector('dialog textarea'); await shot('box');
    await clip('run_start=2026-12-26T12:44:00+09:00\nrun_end=2026-12-26T13:06:00+09:00\nkm_t=2026-12-26T09:00:00+09:00\n2026-12-26T12:45:00+09:00\n2026-12-26T13:00:00+09:00\nkm_v=9\n1.5 km\n2.1\nhr_t=2026-12-26T12:50:00+09:00\n2026-12-26T12:55:00+09:00\n2026-12-26T20:00:00+09:00\nhr_v=150\n160\n60\nkcal=282.731\nsteps=5509'); await p.focus('#clip'); await p.keyboard.press('Control+V');
    await has('.fold >> nth=1', `22분 · 6'07"/km · 155bpm`); await has('.fold >> nth=1', '3.6km'); await p.evaluate(() => { delete navigator.clipboard.readText; });
    await clip('hello'); await tap('[data-act=paste]'); await toastHas('찾지 못했어요');
    await tap('.back'); await tap('.back'); await has('h1', '12월 26일'); await tap('[data-act=today]'); await has('h1', '12월 27일'); await has('.act', '283');
  });
  await step('앞날 계획: 다음 달 이동, 이 날만 할 일은 그날만', async () => {
    await tap('[data-to=cal]'); await tap('[data-act=month][data-n="1"]'); await has('h1', '2027년 1월'); await tap('[data-k="2027-01-05"]'); await has('h1', '1월 5일'); await tap('.tile[data-to=todo]');
    assert.equal(await p.getAttribute('[data-act=once][data-v="1"]', 'aria-pressed'), 'true'); await p.fill('#addr', '하체 하는 날'); await p.keyboard.press('Enter'); await has('.item >> nth=3', '이 날만'); await shot('plan'); await tap('.back');
    await tap('.date [data-act=back]'); await p.waitForSelector('.cal .plan'); assert.equal(await p.locator('.cal .plan').count(), 1); await shot('calnext'); await tap('[data-k="2027-01-06"]'); await has('.tile[data-to=todo]', '/3'); await tap('[data-act=today]'); await has('h1', '12월 27일');
  });
  await step('자정이 지나면 새 날로, 할 일은 이어지고 체크는 초기화', async () => {
    await p.clock.fastForward(6 * 3600e3); await has('h1', '12월 28일 월요일'); await has('.tile[data-to=todo]', '0/3'); await has('.tile[data-to=water]', '0ml');
    await tap('.tile[data-to=work]'); await tap('[data-part=legs]'); await has('.fold', '61kg'); await tap('.back'); await has('h1', '운동'); await tap('.back');
    await tap('.tile[data-to=todo]'); await tap('[data-act=editing]'); await tap('[data-act=delr]'); await tap('[data-act=delr]'); assert.equal(await p.locator('.item').count(), 2); await tap('.back');
    await tap('[data-to=cal]'); await tap('[data-k="2026-12-27"]'); await has('.tile[data-to=todo]', '2/3'); await tap('[data-act=today]'); await has('h1', '12월 28일');
  });
  await step('설정과 백업·복원', async () => {
    await tap('[data-to=set]'); await p.fill('#s-waterGoal', '2.5'); await shot('set'); const [d] = await Promise.all([p.waitForEvent('download'), tap('[data-act=export]')]); const f = await d.path(), j = JSON.parse(fs.readFileSync(f)); assert.equal(j.days.find(d => d.date === '2026-12-27').runs[0].sec, 1890); assert.equal(j.photos.length, 1); assert(j.photos[0][2].length > 1000);
    await tap('.back'); await has('.tile[data-to=water]', '2.5L'); await tap('.quick [data-act=water]'); await tap('[data-to=set]');
    await p.locator('[data-restore]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('아니에요'));
    await p.locator('[data-restore]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: fs.readFileSync(f) }); await tap('dialog .main'); await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('불러왔어요')); await tap('.back'); await has('.tile[data-to=water]', '0ml');
    await tap('[data-to=cal]'); await tap('[data-k="2026-12-27"]'); await p.waitForSelector('.thumbs img'); await has('.tile[data-to=work]', '하체 · 유산소');
  });
  await step('오프라인에서 열림', async () => { await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => (await caches.keys()).length && navigator.serviceWorker.controller); await c.setOffline(true); await new Promise(r => { srv.closeAllConnections(); srv.close(r); }); await p.reload(); await p.waitForSelector('.hero'); await p.waitForSelector('.thumbs img'); });
  const real = errs.filter(e => !/ERR_INTERNET|ERR_CONNECTION|ERR_FAILED|EncodingError|cannot be decoded|형식이 다른/.test(e)); console.log('errors', real); assert.equal(real.length, 0); await b.close(); process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
