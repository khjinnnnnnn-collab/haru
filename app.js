'use strict';
{
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const com = n => Math.round(n).toLocaleString('en-US');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const p2 = n => String(n).padStart(2, '0');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ── 날짜: 항상 기기의 현지 날짜 'YYYY-MM-DD'
const key = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const date = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => key(new Date());
const clock = () => { const d = new Date(); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const WD = '일월화수목금토';
const isDay = k => /^\d{4}-\d\d-\d\d$/.test(k) && key(date(k)) === k;

// ── 아이콘
const I = Object.fromEntries(Object.entries({
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M5 12.5l4.5 4.5L19 7.5', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7',
  undo: 'M9 5L4 10l5 5M4 10h11a5 5 0 0 1 0 10h-2', drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
  cam: 'M4 8h3l2-3h6l2 3h3v11H4zM15.5 13a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0z', cal: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4',
  time: 'M19.5 13.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 0 1 15 0zM12 9.5v4l2.5 1.5M9.5 3h5',
  list: 'M4 6l1.5 1.5L8 5M4 13l1.5 1.5L8 12M4 19.5h3M12 6.5h8M12 13h8M12 19.5h8',
  set: 'M4 7h9M19 7h1M4 17h1M11 17h9M19 7a3 3 0 1 1-6 0a3 3 0 0 1 6 0zM11 17a3 3 0 1 1-6 0a3 3 0 0 1 6 0z',
}).map(([k, d]) => [k, `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`]));

// ── 데이터
const DEF = { v: 1, waterGoal: 2000, kcalGoal: 500, routines: [], exercises: [] };
// 부위: [이름, 추천 운동]
const PARTS = {
  chest: ['가슴', ['벤치프레스', '푸시업', '인클라인 덤벨프레스', '케이블 플라이']],
  back: ['등', ['랫풀다운', '풀업', '바벨로우', '시티드로우']],
  shoulder: ['어깨', ['숄더프레스', '사이드 레터럴 레이즈', '페이스풀']],
  legs: ['하체', ['스쿼트', '런지', '레그프레스', '데드리프트', '레그컬']],
  core: ['코어', ['크런치', '레그레이즈', '러시안 트위스트']],
  arms: ['팔', ['바벨컬', '해머컬', '트라이셉스 푸시다운']],
};
const partOf = e => PARTS[e.part] ? e.part : Object.keys(PARTS).find(p => PARTS[p][1].includes(e.name)) || ''; // 부위가 생기기 전 운동은 이름으로 찾는다
const CARDIO = ['러닝', '걷기', '사이클'];
let S = structuredClone(DEF), days = new Map();
const blank = k => ({ date: k, water: [], done: [], ex: {}, runs: [], meals: ['아침', '점심', '저녁'].map((name, i) => ({ id: 'm' + i, name, time: '', memo: '', photo: '' })), health: null });
const get = k => days.get(k) || blank(k);
const live = (list, k) => list.filter(x => x.from <= k && (!x.to || k < x.to)); // 그날 쓰이던 항목만
const ml = d => d.water.reduce((a, b) => a + b, 0);
const reps = e => e ? e.log.reduce((a, b) => a + b, 0) : 0;
const runsOf = d => (d.runs || []).filter(x => x.km || x.sec);
const runSum = d => { const l = runsOf(d); return { n: l.length, km: l.reduce((a, x) => a + x.km, 0), sec: l.reduce((a, x) => a + x.sec, 0) }; };
const dist = v => String(+v.toFixed(2));
const dur = v => v >= 3600 ? `${Math.floor(v / 3600)}시간 ${Math.floor(v / 60) % 60}분` : `${Math.floor(v / 60)}분${v % 60 ? ` ${v % 60}초` : ''}`;
const pace = x => { if (!x.km || !x.sec) return ''; if (x.kind === '사이클') return (x.km / x.sec * 3600).toFixed(1) + 'km/h'; const p = Math.round(x.sec / x.km); return `${Math.floor(p / 60)}'${p2(p % 60)}"/km`; };
const planned = k => { const d = days.get(k); return S.routines.some(x => x.once && x.from === k) || !!d && (d.meals.some(eaten) || runsOf(d).length > 0 || d.water.length > 0 || Object.values(d.ex).some(reps)); };
const eaten = m => !!(m.photo || m.memo.trim());
let failed = false;
const guard = p => p.then(() => { failed = false; }).catch(e => { console.error(e); if (!failed) toast('저장하지 못했어요. 저장 공간을 확인해 주세요'); failed = true; });
function edit(f) { const d = structuredClone(get(view.day)); f(d); days.set(d.date, d); guard(Store.saveDay(d)); }
function config(f) { f(S); guard(Store.saveSettings(S)); }

// ── 화면 이동: #/이름/날짜. 뒤로 밀기(스와이프)도 그대로 동작한다.
let view = { name: 'home', day: today() }, trail = [], open = {}, editing = false, filter = null;
const PARENT = { home: 'cal' };
const path = (name, day = view.day, part) => `#/${name}/${day}${part ? '/' + part : ''}`;
function parse() {
  const [, name, day, part] = location.hash.split('/'), T = today();
  const ok = Object.hasOwn(SCREENS, name || '');
  const k = name === 'cal' ? (/^\d{4}-(0[1-9]|1[0-2])$/.test(day) ? day : T.slice(0, 7)) : isDay(day || '') ? day : T;
  return { name: ok ? name : 'home', day: k, part: name === 'work' && (part === 'cardio' || Object.hasOwn(PARTS, part || '')) ? part : undefined };
}
const go = (name, day, part) => { location.hash = path(name, day, part); };
function back(to) { if (trail.length > 1 && trail[trail.length - 2] === to) history.back(); else swap(to); }
function swap(to) { if (to === location.hash) return; trail.pop(); location.replace(to); } // 기록을 쌓지 않고 바꾼다
addEventListener('hashchange', () => {
  const h = location.hash;
  if (trail[trail.length - 2] === h) trail.pop(); else trail.push(h);
  const was = view.name + (view.part || ''); view = parse(); editing = false; open = showRun ? { run: showRun } : {}; showRun = null; onceSet = null;
  if (view.name === 'meal') { const i = get(view.day).meals.findIndex(m => !eaten(m)); if (i >= 0) open.meal = get(view.day).meals[i].id; }
  draw(view.name + (view.part || '') !== was && view.name !== 'home' ? 'push' : ''); scrollTo(0, 0);
});

// ── 공통 조각
const short = k => k === today() ? '오늘' : `${date(k).getMonth() + 1}월 ${date(k).getDate()}일`;
const long = k => `${date(k).getMonth() + 1}월 ${date(k).getDate()}일 ${WD[date(k).getDay()]}요일`;
const btn = (act, inner, o = {}) => `<button type="button" data-act="${act}"${Object.entries(o).map(([k, v]) => v === undefined ? '' : ` ${k}="${esc(v)}"`).join('')}>${inner}</button>`;
const nav = (extra = '') => `<div class="nav">${btn('back', I.left + (view.part ? '운동' : short(view.day)), { class: 'back' })}${extra}</div>`;
const title = (t, n = '') => `<div class="title"><h1>${t}</h1><span>${n}</span></div>`;
const editBtn = on => on ? btn('editing', editing ? '완료' : '편집', { class: 'edit', 'aria-pressed': editing }) : '';
const level = (d, id) => { const p = Math.min(1, ml(d) / S.waterGoal) * 100; return `<div class="level" data-level="${id}" style="height:${p}%">${p ? '<svg viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 9C60 -2 110 0 180 8S320 18 400 5V16H0Z"/></svg>' : ''}</div>`; };
const addRow = (act, ph) => `<form class="add" data-form="${act}"><input class="field" id="${act}" name="v" aria-label="${ph}" placeholder="${ph}" maxlength="40" autocomplete="off" enterkeyhint="done"><button class="round" aria-label="${ph} 추가">${I.plus}</button></form>`;
function week(f, goal, label) {
  const d = date(view.day); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  const w = Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); const k = key(x); return { k, n: WD[x.getDay()], v: days.has(k) ? f(get(k)) : 0 }; });
  const has = w.filter(x => x.v > 0), max = Math.max(goal * 1.18, ...w.map(x => x.v));
  const h = v => v / max * 142, avg = has.length ? com(has.reduce((a, x) => a + x.v, 0) / has.length) : 0;
  return { avg, html: `<div class="bars"><hr style="bottom:${28 + h(goal)}px"><em style="bottom:${32 + h(goal)}px">${label}</em>${w.map(x => `<div class="${x.k === view.day ? 'on' : x.v ? '' : 'no'}" role="img" aria-label="${x.n}요일 ${com(x.v)}"><i style="height:${Math.max(4, h(x.v))}px"></i><span>${x.n}</span></div>`).join('')}</div>` };
}

// ── 사진: 화면에 필요한 것만 불러오고 주소를 재사용한다.
const urls = new Map();
function pic(m, big) {
  if (!m.photo) return `<span class="nopic">${I.cam}${big ? '사진 추가' : ''}</span>`;
  const u = urls.get(m.photo);
  if (u) return `<img class="pic" src="${u}" alt="${esc(m.name)} 사진">`;
  if (u === undefined) {
    urls.set(m.photo, null);
    Store.getPhoto(m.photo).then(b => { urls.set(m.photo, b ? URL.createObjectURL(new Blob([b.data], { type: b.type })) : ''); draw(); }).catch(e => { console.error(e); urls.set(m.photo, ''); });
  }
  return `<span class="nopic">${I.cam}</span>`;
}
async function shrink(file) { // 긴 변 1280px JPEG로 줄여 저장 공간을 아낀다
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u; await im.decode();
    const r = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * r); c.height = Math.round(im.naturalHeight * r);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82));
    if (!b) throw new Error('이미지 변환 실패');
    return { type: b.type, data: await b.arrayBuffer() };
  } finally { URL.revokeObjectURL(u); }
}

// ── 타이머: 시작 시각을 저장하므로 앱을 닫아도 계속 잰다
const TK = 'haru-timer';
let tm = { t0: 0, acc: 0, laps: [] }, wake = null;
try { const t = JSON.parse(localStorage.getItem(TK)); if (t && Array.isArray(t.laps)) tm = t; } catch {}
const elapsed = () => tm.acc + (tm.t0 ? Math.max(0, Date.now() - tm.t0) : 0);
const fmt = t => { const s = Math.floor(t / 1000); return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60); };
const keepT = () => { try { localStorage.setItem(TK, JSON.stringify(tm)); } catch {} };
async function awake() {
  const want = view.name === 'timer' && tm.t0 && !document.hidden;
  try { if (want && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } else if (!want && wake) await wake.release(); } catch {}
}
setInterval(() => {
  if (!tm.t0 || document.hidden) return;
  const e = elapsed();
  if (view.name === 'timer' && $('#tmain')) {
    $('#tmain').textContent = fmt(e); $('#tmain').classList.toggle('long', e >= 36e5); $('#tsub').textContent = '.' + p2(Math.floor(e / 10) % 100);
    $('#tarc').setAttribute('stroke-dasharray', e % 6e4 / 6e4 * 816.8 + ' 900');
  } else if ($('#tq')) $('#tq').textContent = fmt(e);
}, 50);

// ── 화면
const SCREENS = {
  home() {
    const k = view.day, T = k === today(), d = get(k), h = d.health || {}, kc = h.kcal || 0, pc = kc / S.kcalGoal;
    const rs = live(S.routines, k), dn = rs.filter(r => d.done.includes(r.id)).length, nx = rs.find(r => !d.done.includes(r.id));
    const ex = live(S.exercises, k), tot = ex.reduce((a, e) => a + reps(d.ex[e.id]), 0);
    const run = runSum(d), did = [...Object.keys(PARTS).filter(p => ex.some(e => partOf(e) === p && reps(d.ex[e.id]))).map(p => PARTS[p][0]), ...(run.n ? ['유산소'] : [])];
    const sub = [h.steps && com(h.steps) + '걸음', h.mins && '운동 ' + com(h.mins) + '분'].filter(Boolean).join(' · ');
    return `<header class="hero"><svg class="wave" viewBox="0 0 390 286" preserveAspectRatio="none" aria-hidden="true"><path d="M0 226C96 236 176 214 252 178S352 128 390 122V286H0Z" fill="#fff" fill-opacity=".05"/></svg>
<div class="date">${T ? '' : btn('back', I.left, { class: 'plain', 'aria-label': '캘린더로 돌아가기' })}<h1>${long(k)}</h1>${T ? btn('go', I.set, { class: 'plain', 'data-to': 'set', 'aria-label': '설정' }) : btn('today', '오늘로', { class: 'pill' })}</div>
<button type="button" class="act" data-act="go" data-to="move"><span class="row"><span><b>활동 칼로리</b><span class="num" style="display:block">${com(kc)}<small> kcal</small></span><span>${sub || `목표 ${com(S.kcalGoal)}kcal`}</span></span>
<svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true" style="flex:none"><circle cx="56" cy="56" r="47" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="11"/>${kc ? `<circle cx="56" cy="56" r="47" fill="none" stroke="#F2EFA2" stroke-width="11" stroke-linecap="round" stroke-dasharray="${Math.min(1, pc) * 295.3} 400" transform="rotate(-90 56 56)"/>` : ''}<text x="56" y="64" text-anchor="middle" fill="#fff" font-size="24" font-weight="800">${Math.round(pc * 100)}%</text></svg></span>
<span class="row foot"><span>${h.at ? `건강 앱 · ${esc(h.at)} 기준` : '건강 기록 넣기'}</span>${I.right}</span></button></header>
<div class="quick">${btn('water', `<span>${I.drop}</span>물 섭취`, { 'data-n': 500, 'aria-label': '물 섭취 500ml 추가' })}${btn('go', `<span>${I.cal}</span>캘린더`, { 'data-to': 'cal' })}<button type="button" data-act="go" data-to="timer"><span>${I.time}</span><div id="tq">${elapsed() ? fmt(elapsed()) : '타이머'}</div></button>${btn('go', `<span>${I.list}</span>할 일`, { 'data-to': 'todo' })}</div>
<main class="tiles">
<button type="button" class="tile" data-act="go" data-to="water">${level(d, 'home')}<b>물</b><strong>${com(ml(d))}<small>ml / ${S.waterGoal / 1000}L</small></strong></button>
<button type="button" class="tile" data-act="go" data-to="todo"><span><b>할 일</b><strong>${dn}/${rs.length}</strong></span>${nx ? `<span><em>다음</em><span class="next">${esc(nx.name)}</span></span>` : `<span class="next">${rs.length ? '모두 완료' : '할 일 추가하기'}</span>`}</button>
<button type="button" class="tile" data-act="go" data-to="meal"><span><b>식단</b><strong>${d.meals.filter(eaten).length}/${d.meals.length}</strong></span><span class="thumbs">${d.meals.slice(0, 3).map(m => `<span>${pic(m)}</span>`).join('')}</span></button>
<button type="button" class="tile" data-act="go" data-to="work"><span><b>운동</b><strong>${tot || !run.n ? com(tot) + '회' : run.km ? dist(run.km) + 'km' : dur(run.sec)}</strong>${tot && run.n ? `<em>유산소 ${run.km ? dist(run.km) + 'km' : dur(run.sec)}</em>` : ''}</span><span class="next">${did.join(' · ') || '부위 고르기'}</span></button></main>`;
  },
  water() {
    const d = get(view.day), m = ml(d), L = S.waterGoal / 1000, w = week(ml, S.waterGoal, `목표 ${L}L`);
    return `<main><section class="pool">${level(d, 'pool')}<div>${nav()}</div><div><div class="nav"><h1 style="font-size:17px">물</h1>${d.water.length ? btn('unwater', I.undo, { class: 'plain', 'aria-label': '마지막 물 기록 취소' }) : ''}</div>
<div class="num">${com(m)}<small> ml</small></div><p style="margin-top:8px">${m >= S.waterGoal ? `목표 ${L}L 달성` : `목표 ${L}L까지 ${com(S.waterGoal - m)}ml`}</p>
<div class="pour">${[100, 250, 500].map(n => btn('water', `+${n}ml`, { 'data-n': n })).join('')}</div></div></section>
<section class="below"><div class="h2"><h2>이번 주</h2><span>하루 평균 ${w.avg}ml</span></div>${w.html}</section></main>`;
  },
  todo() {
    const k = view.day, d = get(k), rs = live(S.routines, k), dn = rs.filter(r => d.done.includes(r.id)).length;
    const idea = ['유산균 먹기', '스트레칭 10분', '책 20쪽 읽기', '영어 단어 30개', '11시 30분 취침'].filter(n => !rs.some(r => r.name === n));
    return `<main class="page">${nav(editBtn(rs.length))}${title('할 일', rs.length ? `${dn}/${rs.length}` : '')}<div class="rule"></div>
${rs.map(r => editing ? `<div class="item"><input class="field" data-in="rname" data-id="${r.id}" aria-label="할 일 이름" value="${esc(r.name)}" maxlength="40">${btn('delr', '삭제', { class: 'del', 'data-id': r.id, 'aria-label': r.name + ' 삭제' })}</div>` : btn('check', `<span class="ring">${I.check}</span><span>${esc(r.name)}</span>${r.once ? '<em class="tag">이 날만</em>' : ''}`, { class: 'item', 'data-id': r.id, 'aria-pressed': d.done.includes(r.id) })).join('')}
${rs.length ? '' : '<p class="empty">매일 반복할 일이나 이 날만 할 일을 추가해 보세요.</p>'}<div class="seg" role="group" aria-label="반복">${[['', '매일'], ['1', k === today() ? '오늘만' : '이 날만']].map(([v, t]) => btn('once', t, { 'data-v': v, 'aria-pressed': once() === !!v })).join('')}</div>${addRow('addr', '새 할 일')}
${rs.length < 3 ? `<div class="chips">${idea.map(n => btn('ideaR', '+ ' + n, { 'data-v': n })).join('')}</div>` : ''}</main>`;
  },
  meal() {
    const d = get(view.day);
    return `<main class="page">${nav()}${title('식단', `${d.meals.filter(eaten).length}/${d.meals.length}`)}<div class="rule"></div>
${d.meals.map(m => { const on = open.meal === m.id; return `<section class="fold">${btn('openM', `<span class="th">${pic(m)}</span><span class="t"><b>${esc(m.name)}</b><em data-sub="${m.id}">${esc(m.memo || (m.photo ? m.time || '사진 기록됨' : '아직 기록 전'))}</em></span><span class="chev">${I.right}</span>`, { 'data-id': m.id, 'aria-expanded': on })}
${on ? `<div class="in"><label class="photo">${pic(m, 1)}<input type="file" accept="image/*" data-file="${m.id}" aria-label="${esc(m.name)} 사진 ${m.photo ? '바꾸기' : '추가'}"></label>
<div class="memo"><input class="field" data-in="memo" data-id="${m.id}" aria-label="${esc(m.name)} 메모" placeholder="뭘 먹었나요?" value="${esc(m.memo)}" maxlength="200"><input class="field" type="time" data-in="mtime" data-id="${m.id}" aria-label="${esc(m.name)} 시간" value="${esc(m.time)}"></div>
<div class="ops">${m.photo ? btn('delpic', '사진 삭제', { class: 'del', 'data-id': m.id }) : ''}${m.id[0] === 's' ? btn('delsnack', '간식 삭제', { class: 'del', 'data-id': m.id }) : ''}</div></div>` : ''}</section>`; }).join('')}
<div class="stack">${btn('snack', '간식 추가', { class: 'wide' })}</div></main>`;
  },
  work() {
    if (view.part) return view.part === 'cardio' ? cardio() : partPage(view.part);
    const k = view.day, d = get(k), ex = live(S.exercises, k), tot = ex.reduce((a, e) => a + reps(d.ex[e.id]), 0), run = runSum(d);
    const row = (p, name, sub, val) => btn('go', `<span class="t"><b>${name}</b><em>${sub}</em></span><span class="n">${val}</span>${I.right}`, { class: 'part', 'data-to': 'work', 'data-part': p });
    const lost = ex.filter(e => !partOf(e));
    return `<main class="page">${nav()}${title('운동', tot ? com(tot) + '회' : '')}<div class="rule"></div>
${Object.entries(PARTS).map(([p, [name]]) => { const l = ex.filter(e => partOf(e) === p), n = l.reduce((a, e) => a + reps(d.ex[e.id]), 0); return row(p, name, esc(l.map(e => e.name).join(', ')) || '운동 추가하기', n ? com(n) + '회' : ''); }).join('')}
${row('cardio', '유산소', run.n ? [dur(run.sec), run.n > 1 && run.n + '번'].filter(Boolean).join(' · ') : '러닝, 걷기, 사이클', run.km ? dist(run.km) + 'km' : '')}
${lost.length ? `<div class="gap"></div><div class="h2"><h2>부위를 정해 주세요</h2></div>${lost.map(e => `<div class="item"><span style="flex:1">${esc(e.name)}</span>${partSel(e)}</div>`).join('')}` : ''}</main>`;
  },
  move() {
    const d = get(view.day), h = d.health || {}, kc = h.kcal || 0, w = week(x => x.health?.kcal || 0, S.kcalGoal, `목표 ${com(S.kcalGoal)}kcal`);
    const f = (n, t, u) => `<label>${t}<span><input class="field" type="text" inputmode="decimal" name="${n}" id="h-${n}" value="${h[n] ?? ''}" placeholder="0">${u}</span></label>`;
    return `<main class="page">${nav()}${title('활동 칼로리', Math.round(kc / S.kcalGoal * 100) + '%')}
<div class="num">${com(kc)}<small> kcal</small></div><p class="note" style="margin-top:6px">${kc >= S.kcalGoal ? '목표 달성' : `목표까지 ${com(S.kcalGoal - kc)}kcal`}</p>
<div class="stats"><div>걸음<b>${com(h.steps || 0)}</b></div><div>운동 시간<b>${com(h.mins || 0)}분</b></div><div>거리<b>${(h.km || 0).toFixed(1)}km</b></div></div>
<div class="h2"><h2>이번 주</h2><span>하루 평균 ${w.avg}kcal</span></div>${w.html}<div class="gap"></div>
<div class="h2"><h2>건강 기록 넣기</h2><span>${h.at ? esc(h.at) + ' 기준' : ''}</span></div>
<form class="form" data-form="health">${f('kcal', '활동 칼로리', 'kcal')}${f('steps', '걸음', '보')}${f('mins', '운동 시간', '분')}${f('km', '거리', 'km')}<div class="stack"><button class="wide main">저장</button>${btn('paste', '단축어에서 복사한 값 붙여넣기', { class: 'wide' })}</div></form></main>`;
  },
  cal() {
    const ym = view.day, [Y, M] = ym.split('-').map(Number), T = today(), n = new Date(Y, M, 0).getDate(), off = (new Date(Y, M - 1, 1).getDay() + 6) % 7;
    const ks = Array.from({ length: n }, (_, i) => `${ym}-${p2(i + 1)}`), past = ks.filter(k => k <= T);
    const rs = S.routines.filter(r => !r.once && past.some(k => r.from <= k && (!r.to || k < r.to)));
    if (filter && !rs.some(r => r.id === filter)) filter = null;
    const rate = k => { const d = get(k), l = live(S.routines, k); if (filter) return d.done.includes(filter) ? 1 : 0; return l.length ? l.filter(r => d.done.includes(r.id)).length / l.length : 0; };
    return `<main class="page"><div class="nav">${btn('today', I.left + '오늘', { class: 'back' })}</div>
<div class="nav" style="margin:8px 0 16px;gap:8px"><h1 style="flex:1;font-size:32px;line-height:1.25;font-weight:800">${Y}년 ${M}월</h1>${btn('month', I.left, { class: 'round', 'data-n': -1, 'aria-label': '이전 달' })}${btn('month', I.right, { class: 'round', 'data-n': 1, 'aria-label': '다음 달' })}</div>
<div class="cal">${[...'월화수목금토일'].map(x => `<span>${x}</span>`).join('')}${'<i></i>'.repeat(off)}${ks.map((k, i) => { const f = k > T, r = rate(k), p = f && !filter && planned(k); return `<button type="button" data-act="pick" data-k="${k}" class="l${r >= 1 ? 3 : r >= .6 ? 2 : r > 0 ? 1 : 0}${k === T ? ' today' : ''}${f ? ' ahead' : ''}${p ? ' plan' : ''}" aria-label="${M}월 ${i + 1}일, ${f && !r ? (p ? '계획 있음' : '계획 없음') : `할 일 ${Math.round(r * 100)}%`}">${i + 1}</button>`; }).join('')}</div>
<div class="h2" style="margin-top:28px"><h2>루틴별 기록</h2><span>${filter ? '다시 누르면 전체' : ''}</span></div>
${rs.map(r => { const on = past.filter(k => r.from <= k && (!r.to || k < r.to)), c = on.filter(k => get(k).done.includes(r.id)).length; return btn('filter', `<span>${esc(r.name)}</span><span class="track"><i style="width:${c / on.length * 100}%"></i></span><b>${c}/${on.length}일</b>`, { class: 'trk', 'data-id': r.id, 'aria-pressed': filter === r.id }); }).join('') || '<p class="empty">매일 하는 할 일의 한 달 기록이 여기에 쌓여요.</p>'}</main>`;
  },
  timer() {
    const e = elapsed(), run = !!tm.t0;
    return `<main class="timer">${nav()}<h1>운동 타이머</h1><div class="dial"><svg width="280" height="280" viewBox="0 0 280 280" aria-hidden="true"><circle cx="140" cy="140" r="130" fill="#184548" stroke="#31595B" stroke-width="10"/><circle id="tarc" cx="140" cy="140" r="130" fill="none" stroke="#F2EFA2" stroke-width="10" stroke-dasharray="${e % 6e4 / 6e4 * 816.8} 900" transform="rotate(-90 140 140)"/></svg><div role="timer"><b id="tmain" class="${e >= 36e5 ? 'long' : ''}">${fmt(e)}</b><i id="tsub">.${p2(Math.floor(e / 10) % 100)}</i></div></div>
<div class="ctl">${run ? btn('tlap', '세트 기록') + btn('tstop', '정지', { class: 'go' }) : e ? btn('treset', '초기화') + btn('tstart', '계속', { class: 'go' }) : btn('tstart', '시작', { class: 'go' })}</div>
<div style="margin-top:20px">${tm.laps.map((t, i) => `<div class="lap"><span>${i + 1}세트</span><span>${fmt(t - (tm.laps[i - 1] || 0))}</span></div>`).reverse().join('')}</div></main>`;
  },
  set() {
    const f = (n, t, u, v) => `<label>${t}<span><input class="field" type="text" inputmode="decimal" data-in="${n}" id="s-${n}" value="${v}">${u}</span></label>`;
    return `<main class="page">${nav()}${title('설정')}<div class="rule"></div><div class="form">${f('waterGoal', '물 목표', 'L', S.waterGoal / 1000)}${f('kcalGoal', '활동 칼로리 목표', 'kcal', S.kcalGoal)}</div>
<div class="gap"></div>${syncPart()}<div class="h2"><h2>백업</h2><span>${S.backupAt ? short(S.backupAt) + ' 백업함' : ''}</span></div>
<p class="note">기록과 사진은 이 기기에 저장돼요. 앱을 지우거나 기기를 바꾸면 사라지니 가끔 백업 파일을 저장해 두세요.</p>
<div class="stack">${btn('export', '백업 파일 저장', { class: 'wide main' })}<label class="wide" style="position:relative;cursor:pointer">백업 파일 불러오기<input type="file" accept=".json,application/json" data-restore aria-label="백업 파일 불러오기" style="position:absolute;inset:0;width:100%;height:100%;opacity:0"></label></div></main>`;
  },
};
const partSel = e => `<select class="field sel" data-in="epart" data-id="${e.id}" aria-label="${esc(e.name)} 부위">${partOf(e) ? '' : '<option value="">부위 선택</option>'}${Object.entries(PARTS).map(([p, [n]]) => `<option value="${p}"${partOf(e) === p ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
function partPage(p) {
  const k = view.day, d = get(k), [name, tips] = PARTS[p], all = live(S.exercises, k), ex = all.filter(e => partOf(e) === p), tot = ex.reduce((a, e) => a + reps(d.ex[e.id]), 0);
  const idea = tips.filter(n => !all.some(e => e.name === n));
  return `<main class="page">${nav(editBtn(ex.length))}${title(name, ex.length ? com(tot) + '회' : '')}<div class="rule"></div>
${ex.map(e => {
    const x = d.ex[e.id] || { kg: e.kg, log: [] }, n = reps(x), on = open.ex === e.id;
    if (editing) return `<div class="ed"><div><input class="field" data-in="ename" data-id="${e.id}" aria-label="운동 이름" value="${esc(e.name)}" maxlength="40">${btn('dele', '삭제', { class: 'del', 'data-id': e.id, 'aria-label': e.name + ' 삭제' })}</div><div>${partSel(e)}<label>목표<input class="field" type="text" inputmode="numeric" data-in="egoal" data-id="${e.id}" aria-label="${esc(e.name)} 목표 횟수" value="${e.goal || ''}" placeholder="0">회</label></div></div>`;
    return `<section class="fold">${btn('openE', `<span class="t"><b>${esc(e.name)}</b><em>${x.kg ? x.kg + 'kg' : '맨몸'}</em></span><span class="n">${n}${e.goal ? '/' + e.goal : ''}회</span><span class="chev">${I.right}</span>`, { 'data-id': e.id, 'aria-expanded': on })}
${on ? `<div class="in"><div class="step">${btn('kg', I.minus, { class: 'plain', 'data-id': e.id, 'data-n': -1, 'aria-label': '무게 1kg 줄이기' })}<label><input type="text" inputmode="decimal" data-in="kg" data-id="${e.id}" aria-label="${esc(e.name)} 무게" value="${x.kg}">kg</label>${btn('kg', I.plus, { class: 'plain', 'data-id': e.id, 'data-n': 1, 'aria-label': '무게 1kg 늘리기' })}</div>
<div class="reps"><div>${n}<small>회</small></div>${x.log.length ? btn('unrep', I.undo, { class: 'plain', 'data-id': e.id, 'aria-label': '마지막 횟수 취소' }) : ''}</div>
<div class="three">${[1, 5, 10].map(q => btn('rep', `+${q}회`, { 'data-id': e.id, 'data-n': q })).join('')}</div></div>` : ''}</section>`;
  }).join('')}
${ex.length ? '' : `<p class="empty">${name} 운동을 추가해 보세요. 이름, 부위, 목표 횟수는 편집에서 바꿔요.</p>`}${addRow('adde', '새 운동')}
${idea.length ? `<div class="chips">${idea.map(n => btn('ideaE', '+ ' + n, { 'data-v': n })).join('')}</div>` : ''}</main>`;
}
const runLine = x => [x.sec && dur(x.sec), pace(x), x.kind === '걷기' && x.inc && `인클라인 ${x.inc}%`, x.hr && x.hr + 'bpm'].filter(Boolean).join(' · ') || '거리와 시간을 입력해 주세요';
function cardio() {
  const d = get(view.day), l = d.runs || [], t = runSum(d);
  const f = (x, n, label, unit, v, mode = 'numeric') => `<label><span>${label}</span><span><input class="field" type="text" inputmode="${mode}" data-in="${n}" data-id="${x.id}" aria-label="${label}${unit === '초' ? ' 초' : unit === '분' ? ' 분' : ''}" value="${v || ''}" placeholder="0">${unit}</span></label>`;
  return `<main class="page">${nav()}${title('유산소', t.km ? dist(t.km) + 'km' : '')}<div class="rule"></div>
${l.map(x => { const on = open.run === x.id; return `<section class="fold">${btn('openR', `<span class="t"><b>${esc(x.kind)}</b><em data-line="${x.id}">${runLine(x)}</em></span><span class="n" data-km="${x.id}">${x.km ? dist(x.km) + 'km' : ''}</span><span class="chev">${I.right}</span>`, { 'data-id': x.id, 'aria-expanded': on })}
${on ? `<div class="in"><div class="seg" role="group" aria-label="종류">${CARDIO.map(n => btn('kind', n, { 'data-id': x.id, 'data-v': n, 'aria-pressed': x.kind === n })).join('')}</div>
<div class="pace"><span>${x.kind === '사이클' ? '평균 속도' : '평균 페이스'}</span><b data-pace="${x.id}">${pace(x) || '-'}</b></div>
<div class="form runs">${f(x, 'rkm', '거리', 'km', x.km, 'decimal')}<label><span>시간</span><span><input class="field two" type="text" inputmode="numeric" data-in="rmin" data-id="${x.id}" aria-label="시간 분" value="${Math.floor(x.sec / 60) || ''}" placeholder="0">분<input class="field two" type="text" inputmode="numeric" data-in="rsec" data-id="${x.id}" aria-label="시간 초" value="${x.sec % 60 || ''}" placeholder="0">초</span></label>${x.kind === '걷기' ? f(x, 'rinc', '인클라인', '%', x.inc, 'decimal') : ''}${f(x, 'rhr', '평균 심박', 'bpm', x.hr)}</div>
<div class="ops">${btn('delrun', '기록 삭제', { class: 'del', 'data-id': x.id })}</div></div>` : ''}</section>`; }).join('')}
${l.length ? '' : '<p class="empty">거리와 시간을 넣으면 페이스는 자동으로 계산돼요.</p>'}<div class="stack">${btn('paste', '애플워치 운동 붙여넣기', { class: 'wide main' })}</div><div class="three">${CARDIO.map(n => btn('addrun', '+ ' + n, { 'data-v': n })).join('')}</div></main>`;
}
let onceSet = null; // 앞날은 '이 날만', 오늘과 지난날은 '매일'이 기본
const once = () => onceSet ?? view.day > today();

function draw(cls = '') {
  const a = document.activeElement, keep = a && a.dataset && a.dataset.act ? ['act', 'id', 'n', 'to', 'v', 'k'].filter(k => a.dataset[k] !== undefined).map(k => `[data-${k}="${CSS.escape(a.dataset[k])}"]`).join('') : '';
  const old = {}; app.querySelectorAll('[data-level]').forEach(e => { old[e.dataset.level] = e.style.height; });
  // 입력 중인 칸은 다시 그려도 내용과 커서를 유지한다
  const typing = a && a.matches?.('input:not([type=file])') && app.contains(a) ? { sel: a.id ? '#' + CSS.escape(a.id) : `[data-in="${a.dataset.in}"][data-id="${CSS.escape(a.dataset.id || '')}"]`, v: a.value } : null;
  app.innerHTML = SCREENS[view.name]();
  if (cls) app.firstElementChild.classList.add(cls);
  if (typing) { const e = $(typing.sel); if (e) { e.value = typing.v; e.focus({ preventScroll: true }); } }
  else if (keep) app.querySelector(keep)?.focus({ preventScroll: true });
  if (!calm.matches) app.querySelectorAll('[data-level]').forEach(e => { const o = old[e.dataset.level]; if (o && o !== e.style.height) e.animate([{ height: o }, { height: e.style.height }], { duration: 500, easing: 'ease' }); });
  document.title = view.name === 'home' ? '루틴 트래커' : (app.querySelector('h1')?.textContent || '') + ' · 루틴 트래커';
  awake();
}
let tt; function toast(t) { $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 2600); }
const num = (v, max) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) && n >= 0 ? Math.min(max, n) : null; };
const slot = (d, id) => d.ex[id] || (d.ex[id] = { kg: S.exercises.find(e => e.id === id).kg, log: [] });
function setKg(id, v) { edit(d => { slot(d, id).kg = v; }); if (view.day === today()) config(s => { s.exercises.find(e => e.id === id).kg = v; }); }
function addTo(list, name, more = {}) {
  name = name.trim(); if (!name) return;
  const day = view.day, had = live(S[list], day).find(x => x.name === name);
  if (had) return toast(list === 'exercises' && partOf(had) && partOf(had) !== view.part ? `${PARTS[partOf(had)][0]}에 이미 있는 운동이에요` : '이미 있는 이름이에요');
  const later = !more.once && S[list].find(x => x.name === name && x.from > day && !x.once && (!more.part || partOf(x) === more.part)); // 뒤 날짜부터 있던 항목은 앞으로 늘린다
  if (later) { config(() => { later.from = day; }); return later.id; }
  const id = uid(); config(s => { s[list].push({ id, name, from: view.day, ...more }); }); return id;
}
const nextDay = k => { const d = date(k); d.setDate(d.getDate() + 1); return key(d); };
const addTodo = n => addTo('routines', n, once() ? { once: true, to: nextDay(view.day) } : {});
const addEx = n => addTo('exercises', n, { kg: 0, goal: 0, part: view.part });
function drop(list, id) { // 지난 기록은 남기고 그날부터 목록에서 뺀다
  const x = S[list].find(r => r.id === id);
  if (!confirmTwice(id, x.name)) return;
  config(s => { if (x.from >= view.day) s[list] = s[list].filter(r => r !== x); else x.to = view.day; });
  draw();
}
let sure = null; // 삭제는 두 번 눌러야 실행된다
function confirmTwice(id, name) {
  if (sure === id) { sure = null; return true; }
  sure = id; toast(`${name}: 한 번 더 누르면 삭제돼요`); setTimeout(() => { if (sure === id) sure = null; }, 2600); return false;
}
function parseHealth(t) { // 예: "kcal=412.3 steps=6840 mins=38 km=4.9 date=2026-12-27"
  const o = {}; const max = { kcal: 20000, steps: 200000, mins: 1440, km: 500 };
  for (const [, k, v] of t.matchAll(/(?:^|[^\w])(kcal|steps|mins|km)[ \t]*[=:][ \t]*([\d,.]+)/gi)) { const n = num(v, max[k.toLowerCase()]); if (n !== null) o[k.toLowerCase()] = n; }
  const d = t.match(/\bdate\s*[=:]\s*(\d{4})\D{1,2}(\d{1,2})\D{1,2}(\d{1,2})/i), k = d ? `${d[1]}-${p2(d[2])}-${p2(d[3])}` : null;
  return { o, day: k && isDay(k) && k <= today() ? k : null, bad: !!k && !(isDay(k) && k <= today()) };
}
// 단축어가 적은 시각: ISO(2026-12-27T07:10:00+09:00)나 한국어 표기(2026. 12. 27. 오후 7:10)
function when(v) {
  const m = v.match(/(\d{4})\D{1,3}(\d{1,2})\D{1,3}(\d{1,2})\D*?(오전|오후|AM|PM)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i); if (!m) return null;
  const ap = (m[4] || m[8] || '').toUpperCase(); let h = +m[5];
  if (/오후|PM/.test(ap) && h < 12) h += 12; if (/오전|AM/.test(ap) && h === 12) h = 0;
  const d = new Date(+m[1], m[2] - 1, +m[3], h, +m[6], +(m[7] || 0)); return isNaN(d) ? null : d;
}
// 애플워치 운동 한 건: run_start, run_end, run_km, run_hr
function parseRun(t) {
  const g = k => t.match(new RegExp(`run_${k}[ \\t]*[=:][ \\t]*([^\\n;]+)`, 'i'))?.[1].trim() || '';
  if (!g('start') && !g('end')) return null;
  const a = when(g('start')), b = when(g('end')), sec = a && b ? Math.round((b - a) / 1000) : 0;
  if (sec < 30 || sec > 12 * 3600 || b > Date.now() + 6e4) return { bad: true };
  // km_t/km_v, hr_t/hr_v: 하루치 샘플의 시각과 값 목록. 단축어가 시각으로 거르지 못해 여기서 운동 시간만 고른다
  const list = k => (t.match(new RegExp(`(?:^|\\n)${k}[ \\t]*[=:]([\\s\\S]*?)(?=\\n\\s*[a-z_]+[ \\t]*[=:]|$)`, 'i'))?.[1] || '').split('\n').map(x => x.trim()).filter(Boolean);
  const inRun = k => { const ts = list(k + '_t'), vs = list(k + '_v'); if (ts.length !== vs.length) return []; return vs.filter((_, i) => { const w = when(ts[i]); return w && w >= a && w <= b; }).map(v => num(v, 1000)).filter(v => v !== null); };
  const sum = l => l.reduce((x, y) => x + y, 0), ks = inRun('km'), hs = inRun('hr');
  const km = ks.length ? Math.min(500, sum(ks)) : num(g('km'), 500) ?? 0, hr = hs.length ? Math.min(250, sum(hs) / hs.length) : num(g('hr'), 250) ?? 0;
  return { id: 'w' + a.getTime().toString(36), day: key(a), km: Math.round(km * 100) / 100, sec, hr: Math.round(hr) };
}
function saveRun(w) { // 같은 운동을 다시 붙여넣으면 값만 갱신하고 종류와 인클라인은 남긴다
  const { day, ...x } = w, was = view.day; view.day = day;
  edit(d => { const l = d.runs ||= [], old = l.find(y => y.id === x.id); if (old) Object.assign(old, { sec: x.sec }, x.km && { km: x.km }, x.hr && { hr: x.hr }); else l.push({ kind: x.km && x.sec / x.km >= 510 ? '걷기' : '러닝', ...x }); });
  view.day = was;
}
let showRun = null;
const saveHealth = (o, at) => edit(d => { d.health = { ...d.health, ...o, at: at || (view.day === today() ? clock() : '하루 전체') }; });

// ── 자동 연동: 단축어가 서버에 보낸 값을 앱을 열 때와 켜 둔 동안 가져온다
const YK = 'haru-sync';
let sync = null, syncing = false, syncState = '';
try { sync = JSON.parse(localStorage.getItem(YK)); } catch {}
const keepSync = () => { try { sync ? localStorage.setItem(YK, JSON.stringify(sync)) : localStorage.removeItem(YK); } catch {} };
function applyPost({ at, text }) { // 화면을 옮기지 않고 저장만 한다. 손으로 고치거나 지운 운동은 건드리지 않는다
  const was = view.day, d = new Date(at), w = parseRun(text), { o, day, bad } = parseHealth(text);
  try {
    if (w && !w.bad) { const x = get(w.day), old = (x.runs || []).find(y => y.id === w.id); if (!old?.edited && !(x.gone || []).includes(w.id)) saveRun(w); }
    if (Object.keys(o).length && !bad) { view.day = day || key(d); saveHealth(o, `${p2(d.getHours())}:${p2(d.getMinutes())}`); }
  } finally { view.day = was; }
}
async function pull() {
  if (!sync || syncing || document.hidden) return;
  syncing = true; const me = sync, before = syncState; let got = 0;
  try {
    for (;;) {
      const res = await fetch(`${me.url}?after=${me.seq}`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const { posts } = await res.json(); if (sync !== me) return;
      if (!posts.length) break;
      for (const p of posts) { applyPost(p); me.seq = p.seq; me.at = p.at; got++; }
      keepSync();
    }
    syncState = 'ok';
  } catch (e) { console.warn(e); syncState = 'fail'; }
  finally { syncing = false; }
  if (got || (view.name === 'set' && before !== syncState)) draw();
}
async function connect(v) {
  let u; try { u = new URL(/^https?:/.test(v.trim()) ? v.trim() : 'https://' + v.trim()); } catch { return toast('주소를 다시 확인해 주세요'); }
  const had = u.pathname.match(/^\/s\/([\w-]{32,64})$/)?.[1];
  try { const j = await (await fetch(u.origin + '/', { signal: AbortSignal.timeout(10000) })).json(); if (j.app !== 'haru-sync') throw new Error('다른 서버'); }
  catch (e) { console.warn(e); return toast('서버를 찾지 못했어요. 주소를 확인해 주세요'); }
  const k = had || [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
  sync = { url: `${u.origin}/s/${k}`, seq: 0, at: 0 }; keepSync(); toast('연결했어요. 이제 주소를 단축어에 넣어 주세요'); draw(); pull();
}
const ago = t => { const d = new Date(t); return `${short(key(d))} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const syncPart = () => `<div class="h2"><h2>건강 앱 자동 연동</h2><span>${!sync ? '' : syncState === 'fail' ? '연결 안 됨' : sync.at ? ago(sync.at) + ' 받음' : '첫 기록 기다리는 중'}</span></div>
${sync ? `<p class="note">아래 주소를 단축어에 넣으면 기록이 자동으로 들어와요. 이 주소를 아는 사람은 기록을 볼 수 있으니 공유하지 마세요.</p><input class="field" id="syncurl" readonly aria-label="단축어에 넣을 주소" value="${esc(sync.url)}" style="margin-top:12px"><div class="stack">${btn('copysync', '주소 복사', { class: 'wide main' })}${btn('unsync', '연동 끊기', { class: 'wide' })}</div>`
  : `<p class="note">서버 주소를 넣으면 단축어가 보낸 칼로리, 걸음, 운동이 자동으로 들어와요.</p>${addRow('sync', '서버 주소').replace('maxlength="40"', 'maxlength="300" inputmode="url" autocapitalize="none"')}`}<div class="gap"></div>`;

function take(t) {
  const w = parseRun(t), { o, day, bad } = parseHealth(t), more = Object.keys(o).length;
  if (w && !w.bad) {
    saveRun(w);
    if (more && !bad) { const was = view.day; view.day = day || today(); saveHealth(o); view.day = was; }
    toast(w.km && w.hr ? '운동을 가져왔어요. 값을 확인해 주세요' : `${[!w.km && '거리', !w.hr && '심박'].filter(Boolean).join('와 ')} 값이 비어 있어요. 직접 입력해 주세요`); showRun = w.id;
    if (location.hash === path('work', w.day, 'cardio')) { open.run = showRun; showRun = null; draw(); } else go('work', w.day, 'cardio');
    return;
  }
  if (w && !more) return toast('운동 시작과 종료 시각이 맞지 않아요. 자동화를 확인해 주세요');
  if (view.name === 'work' && !more) return toast('운동 기록을 찾지 못했어요. 단축어를 먼저 실행해 주세요');
  if (!more) return toast('건강 기록을 찾지 못했어요');
  if (bad) return toast('날짜를 읽지 못했어요. 단축어를 확인해 주세요');
  if (day && day !== view.day) { const was = view.day; view.day = day; saveHealth(o); view.day = was; toast(`${short(day)} 기록으로 저장했어요`); } else { saveHealth(o); toast('건강 기록을 저장했어요'); }
  draw();
}
// 클립보드를 직접 읽지 못하는 기기에서는 칸을 띄워 손으로 붙여넣게 한다
function pasteBox() {
  const box = document.createElement('dialog');
  box.className = 'box';
  box.innerHTML = `<h2>여기에 붙여넣어 주세요</h2><p class="note">아래 칸을 길게 누르고 "붙여넣기"를 누르면 바로 저장돼요.</p><form method="dialog" class="stack"><textarea class="field" id="clip" rows="5" aria-label="단축어에서 복사한 값"></textarea><button class="wide main" value="ok">가져오기</button><button class="wide" value="">취소</button></form>`;
  document.body.append(box); box.showModal();
  const area = box.querySelector('textarea');
  area.addEventListener('paste', () => setTimeout(() => { if (area.value.trim()) box.close('ok'); }));
  box.addEventListener('close', () => { const t = area.value; box.remove(); if (box.returnValue === 'ok') take(t); });
}
const ACT = {
  go: e => { filter = null; go(e.to, e.to === 'cal' ? view.day.slice(0, 7) : e.to === 'set' ? today() : view.day, e.part); },
  back: () => back(view.part ? path('work') : view.name === 'home' ? path('cal', view.day.slice(0, 7)) : path('home')),
  today: () => back(path('home', today())),
  pick: e => go('home', e.k),
  month: e => { const [y, m] = view.day.split('-').map(Number); swap(path('cal', key(new Date(y, m - 1 + +e.n, 1)).slice(0, 7))); },
  filter: e => { filter = filter === e.id ? null : e.id; draw(); },
  editing: () => { editing = !editing; draw(); },
  water: e => { edit(d => { d.water.push(+e.n); }); draw(); if (view.name === 'home') toast(`물 ${e.n}ml를 기록했어요`); },
  unwater: () => { edit(d => { d.water.pop(); }); draw(); },
  check: e => { edit(d => { d.done = d.done.includes(e.id) ? d.done.filter(x => x !== e.id) : [...d.done, e.id]; }); draw(); },
  ideaR: e => { addTodo(e.v); draw(); }, delr: e => drop('routines', e.id),
  ideaE: e => { const id = addEx(e.v); if (id) open.ex = id; draw(); }, dele: e => drop('exercises', e.id),
  openM: e => { open.meal = open.meal === e.id ? null : e.id; draw(); }, openE: e => { open.ex = open.ex === e.id ? null : e.id; draw(); },
  once: e => { onceSet = !!e.v; draw(); },
  openR: e => { open.run = open.run === e.id ? null : e.id; draw(); },
  addrun: e => { const id = 'r' + uid(); edit(d => { (d.runs ||= []).push({ id, kind: e.v, km: 0, sec: 0, hr: 0 }); }); open.run = id; draw(); app.querySelector(`[data-in=rkm][data-id="${id}"]`)?.focus(); },
  kind: e => { edit(d => { const x = d.runs.find(y => y.id === e.id); x.kind = e.v; }); draw(); },
  delrun: e => { if (confirmTwice(e.id, '유산소 기록')) { edit(d => { d.runs = d.runs.filter(x => x.id !== e.id); if (e.id[0] === 'w') d.gone = [...(d.gone || []), e.id]; }); draw(); } },
  snack: () => { const id = 's' + uid(); edit(d => { d.meals.push({ id, name: '간식', time: '', memo: '', photo: '' }); }); open.meal = id; draw(); },
  delpic: e => { if (confirmTwice('p' + e.id, '사진')) removePhoto(e.id, false); },
  delsnack: e => { if (confirmTwice(e.id, '간식')) removePhoto(e.id, true); },
  kg: e => { const d = get(view.day), c = d.ex[e.id]?.kg ?? S.exercises.find(x => x.id === e.id).kg; setKg(e.id, Math.max(0, Math.min(999, c + +e.n))); draw(); },
  rep: e => { edit(d => { slot(d, e.id).log.push(+e.n); }); draw(); }, unrep: e => { edit(d => { slot(d, e.id).log.pop(); }); draw(); },
  tstart: () => { tm.t0 = Date.now(); keepT(); draw(); }, tstop: () => { tm.acc = elapsed(); tm.t0 = 0; keepT(); draw(); },
  treset: () => { tm = { t0: 0, acc: 0, laps: [] }; keepT(); draw(); }, tlap: () => { tm.laps.push(elapsed()); keepT(); draw(); },
  export: exportAll,
  copysync: async () => { try { await navigator.clipboard.writeText(sync.url); toast('주소를 복사했어요'); } catch { $('#syncurl').select(); toast('주소를 길게 눌러 복사해 주세요'); } },
  unsync: () => { if (!confirmTwice('sync', '자동 연동')) return; const u = sync.url; sync = null; syncState = ''; keepSync(); fetch(u, { method: 'DELETE' }).catch(() => {}); draw(); },
  paste: async () => {
    let t; try { t = await navigator.clipboard.readText(); } catch (e) { console.warn(e); return pasteBox(); }
    take(t);
  },
};
function removePhoto(id, whole) {
  const d = structuredClone(get(view.day)), m = d.meals.find(x => x.id === id), old = m.photo;
  m.photo = ''; if (whole) d.meals = d.meals.filter(x => x !== m);
  days.set(d.date, d); guard(Store.savePhoto('', null, d, old)); if (urls.get(old)) URL.revokeObjectURL(urls.get(old)); urls.delete(old); draw();
}
app.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b.dataset); });
app.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, k = f.dataset.form;
  document.activeElement?.blur?.();
  if (k === 'sync') return void connect(f.elements.v.value);
  if (k === 'health') {
    const max = { kcal: 20000, steps: 200000, mins: 1440, km: 500 }, o = {};
    for (const n in max) o[n] = num(f.elements[n].value, max[n]) ?? 0;
    saveHealth(o); toast('저장했어요');
  } else {
    const id = k === 'addr' ? addTodo(f.elements.v.value) : addEx(f.elements.v.value);
    if (id && k === 'adde') open.ex = id;
  }
  draw();
});
// 글자를 칠 때마다 저장하고, 화면은 칸을 벗어날 때 다시 그린다
app.addEventListener('input', e => {
  const t = e.target, { in: k, id } = t.dataset; if (!k) return;
  if (k === 'memo' || k === 'mtime') edit(d => { const m = d.meals.find(x => x.id === id); if (k === 'memo') { m.memo = t.value; if (!m.time && m.memo.trim() && view.day === today()) m.time = clock(); } else m.time = t.value; });
  else if (k === 'rname' || k === 'ename') { if (t.value.trim()) config(s => { s[k === 'rname' ? 'routines' : 'exercises'].find(x => x.id === id).name = t.value.trim(); }); }
  else if (k === 'epart') { if (t.value) { config(s => { s.exercises.find(x => x.id === id).part = t.value; }); toast(`옮겼어요: ${PARTS[t.value][0]}`); draw(); } }
  else if (/^r(km|min|sec|hr|inc)$/.test(k)) {
    const v = num(t.value, { rkm: 500, rmin: 1440, rsec: 59, rhr: 250, rinc: 40 }[k]) ?? 0;
    edit(d => { const x = d.runs.find(y => y.id === id); if (k !== 'rinc') x.edited = true; if (k === 'rkm') x.km = v; else if (k === 'rinc') x.inc = v; else if (k === 'rhr') x.hr = Math.round(v); else x.sec = k === 'rmin' ? Math.floor(v) * 60 + x.sec % 60 : Math.floor(x.sec / 60) * 60 + Math.floor(v); });
    const x = get(view.day).runs.find(y => y.id === id), put = (a, v) => { app.querySelector(`[data-${a}="${CSS.escape(id)}"]`).textContent = v; };
    put('line', runLine(x)); put('km', x.km ? dist(x.km) + 'km' : ''); put('pace', pace(x) || '-');
    const km = runSum(get(view.day)).km; app.querySelector('.title span').textContent = km ? dist(km) + 'km' : '';
  }
  else if (k === 'egoal') config(s => { s.exercises.find(x => x.id === id).goal = Math.round(num(t.value, 9999) ?? 0); });
  else if (k === 'kg') { const n = num(t.value, 999); if (n !== null) setKg(id, n); }
  else if (k === 'waterGoal') { const n = num(t.value, 20); if (n) config(s => { s.waterGoal = Math.max(100, Math.round(n * 1000)); }); }
  else if (k === 'kcalGoal') { const n = num(t.value, 20000); if (n) config(s => { s.kcalGoal = Math.max(1, Math.round(n)); }); }
});
app.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.file && t.files[0]) {
    const id = t.dataset.file, day = view.day, file = t.files[0]; let ph;
    toast('사진을 저장하는 중');
    try { ph = await shrink(file); } catch (err) { console.error(err); return toast('이 사진은 열 수 없어요'); }
    const d = structuredClone(get(day)), m = d.meals.find(x => x.id === id); if (!m) return;
    const old = m.photo, pid = uid(); m.photo = pid; if (!m.time && day === today()) m.time = clock();
    try { await Store.savePhoto(pid, ph, d, old); } catch (err) { console.error(err); return toast('사진을 저장하지 못했어요. 저장 공간을 확인해 주세요'); }
    // 저장하는 사이 바뀐 다른 내용을 덮어쓰지 않는다
    const now = structuredClone(get(day)), nm = now.meals.find(x => x.id === id); if (nm) { nm.photo = pid; nm.time ||= m.time; days.set(day, now); guard(Store.saveDay(now)); }
    urls.set(pid, URL.createObjectURL(new Blob([ph.data], { type: ph.type }))); toast('사진을 저장했어요'); draw();
  } else if (t.matches('[data-restore]') && t.files[0]) restore(t.files[0]);
  else if (t.dataset.in === 'memo') { const s = app.querySelector(`[data-sub="${CSS.escape(t.dataset.id)}"]`); if (s && t.value) s.textContent = t.value; }
});

// ── 백업
const b64 = buf => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(new Blob([buf])); });
async function exportAll() {
  try {
    const photos = []; for (const [id, p] of await Store.photos()) photos.push([id, p.type, await b64(p.data)]);
    const file = new File([JSON.stringify({ app: 'haru', v: 1, settings: S, days: [...days.values()], photos })], `루틴트래커-${today()}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) await navigator.share({ files: [file] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
    config(s => { s.backupAt = today(); }); draw();
  } catch (e) { if (e.name !== 'AbortError') { console.error(e); toast('백업 파일을 만들지 못했어요'); } }
}
// 불러온 파일은 믿지 않고 아는 항목만 형식을 맞춰 옮긴다
function clean(j) {
  if (j?.app !== 'haru' || !Array.isArray(j.days) || !j.settings) throw new Error('형식이 다른 파일');
  const str = (v, n = 200) => typeof v === 'string' ? v.slice(0, n) : '', id = v => /^[\w-]{1,40}$/.test(v) ? v : uid(), n = (v, m) => num(v, m) ?? 0;
  const items = (l, more) => (Array.isArray(l) ? l : []).filter(x => x && isDay(str(x.from))).map(x => ({ id: id(x.id), name: str(x.name, 40) || '이름 없음', from: x.from, ...(isDay(str(x.to)) ? { to: x.to } : {}), ...(x.once === true ? { once: true } : {}), ...more(x) }));
  const settings = { v: 1, waterGoal: n(j.settings.waterGoal, 20000) || 2000, kcalGoal: n(j.settings.kcalGoal, 20000) || 500, routines: items(j.settings.routines, () => ({})), exercises: items(j.settings.exercises, x => ({ kg: n(x.kg, 999), goal: n(x.goal, 9999), part: Object.hasOwn(PARTS, str(x.part)) ? x.part : '' })), backupAt: isDay(str(j.settings.backupAt)) ? j.settings.backupAt : undefined };
  const ds = j.days.filter(d => d && isDay(str(d.date))).map(d => ({
    date: d.date, water: (d.water || []).map(x => n(x, 5000)), done: (d.done || []).filter(x => typeof x === 'string'),
    ex: Object.fromEntries(Object.entries(d.ex || {}).filter(([k]) => /^[\w-]{1,40}$/.test(k)).map(([k, x]) => [k, { kg: n(x.kg, 999), log: (x.log || []).map(y => n(y, 999)) }])),
    runs: (d.runs || []).map(x => ({ id: id(x.id), kind: CARDIO.includes(x.kind) ? x.kind : '러닝', km: n(x.km, 500), sec: Math.round(n(x.sec, 86459)), hr: Math.round(n(x.hr, 250)), inc: n(x.inc, 40), ...(x.edited === true ? { edited: true } : {}) })),
    gone: (d.gone || []).filter(x => /^[\w-]{1,40}$/.test(x)),
    meals: (d.meals || []).map(m => ({ id: id(m.id), name: str(m.name, 40), time: /^\d\d:\d\d$/.test(m.time) ? m.time : '', memo: str(m.memo), photo: m.photo ? id(m.photo) : '' })),
    health: d.health ? { kcal: n(d.health.kcal, 20000), steps: n(d.health.steps, 200000), mins: n(d.health.mins, 1440), km: n(d.health.km, 500), at: str(d.health.at, 20) } : null }));
  const photos = (j.photos || []).filter(p => /^[\w-]{1,40}$/.test(p[0])).map(([k, , b]) => [k, { type: 'image/jpeg', data: Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer }]);
  return { settings, ds, photos };
}
let pending = null;
async function restore(file) {
  try { pending = clean(JSON.parse(await file.text())); } catch (e) { console.error(e); return toast('루틴 트래커 백업 파일이 아니에요'); }
  const n = pending.ds.length, box = document.createElement('dialog');
  box.style.cssText = 'border:0;border-radius:24px;padding:24px;max-width:340px;color:var(--ink)';
  box.innerHTML = `<h2 style="font-size:20px">${n}일치 기록을 불러올까요?</h2><p class="note">지금 이 기기에 있는 기록 ${days.size}일치는 지워지고 백업 내용으로 바뀌어요.</p><form method="dialog" class="stack"><button class="wide main" value="ok">불러오기</button><button class="wide" value="">취소</button></form>`;
  document.body.append(box); box.showModal();
  box.addEventListener('close', async () => {
    const ok = box.returnValue === 'ok', p = pending; box.remove(); pending = null; if (!ok) return draw();
    try { await Store.replaceAll(p.settings, p.ds, p.photos); S = p.settings; days = new Map(p.ds.map(d => [d.date, d])); urls.forEach(u => u && URL.revokeObjectURL(u)); urls.clear(); toast('백업을 불러왔어요'); }
    catch (e) { console.error(e); toast('불러오지 못했어요. 기존 기록은 그대로예요'); }
    draw();
  });
}

// ── 시작과 날짜 넘어감: 켜 둔 채 자정이 지나면 오늘 화면을 새 날짜로 옮긴다
let known = today();
function roll() { const T = today(); if (T === known) return; const was = known; known = T; if (view.name !== 'cal' && view.day === was && !document.activeElement?.matches('input')) swap(path(view.name, T, view.part)); else draw(); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { roll(); if (tm.t0) draw(); pull(); } awake(); });
setInterval(() => { roll(); pull(); }, 30000);
(async () => {
  try { const r = await Store.open(); if (r.settings) S = { ...DEF, ...r.settings }; days = new Map(r.days.map(d => [d.date, d])); }
  catch (e) { console.error(e); app.innerHTML = '<p class="boot">이 브라우저에서는 기록을 저장할 수 없어요. 사파리의 개인정보 보호 탭이라면 일반 탭에서 열어 주세요.</p>'; return; }
  view = parse(); history.replaceState(null, '', path(view.name, view.day)); trail = [location.hash]; draw();
  pull();
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
