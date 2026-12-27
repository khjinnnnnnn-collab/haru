# 루틴 트래커

물, 할 일, 식단 사진, 운동 횟수, 활동 칼로리를 기록하는 아이폰용 웹앱(PWA)입니다. 빌드 과정과 서버가 없고, 정적 파일을 HTTPS로 올리면 동작합니다.

- 기록과 사진은 사용한 기기의 브라우저(IndexedDB)에만 저장됩니다. 사파리와 홈 화면 앱의 저장 공간은 서로 다르므로, 홈 화면에 추가한 뒤 기록을 시작하세요.
- 파일을 고쳐 배포할 때는 `sw.js`의 `CACHE` 번호를 올리세요.
- 건강 기록 붙여넣기 형식: `kcal=412 steps=6840 mins=38 km=4.9 date=2026-12-27` (필요한 항목만 있어도 됩니다)
- 애플워치 운동 붙여넣기 형식(한 줄에 하나): `run_start=2026-12-27T07:10:00+09:00`, `run_end=...`, `run_km=5.2`, `run_hr=152`
- 테스트: `node tests/e2e.js`, `node tests/layout.js` (Playwright 필요)
- 폰트: 나눔고딕, SIL Open Font License (`fonts/OFL.txt`)
