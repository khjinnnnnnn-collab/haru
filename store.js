// 저장소: 하루 기록(days), 설정(meta), 식단 사진(photos)을 이 기기의 IndexedDB에 둔다.
const Store = (() => {
  let db;
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = (names, mode, f) => new Promise((ok, no) => {
    const t = db.transaction(names, mode); let out;
    t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error);
    out = f(t);
  });
  return {
    async open() {
      const r = indexedDB.open('haru', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('days', { keyPath: 'date' });
        r.result.createObjectStore('meta');
        r.result.createObjectStore('photos');
      };
      db = await req(r);
      db.onversionchange = () => db.close();
      const t = db.transaction(['days', 'meta']);
      const [days, settings] = await Promise.all([req(t.objectStore('days').getAll()), req(t.objectStore('meta').get('settings'))]);
      return { days, settings };
    },
    saveDay: d => tx(['days'], 'readwrite', t => { t.objectStore('days').put(d); }),
    saveSettings: s => tx(['meta'], 'readwrite', t => { t.objectStore('meta').put(s, 'settings'); }),
    getPhoto: id => req(db.transaction('photos').objectStore('photos').get(id)),
    // 사진과 그 사진을 가리키는 하루 기록을 함께 저장해 한쪽만 남는 일을 막는다.
    savePhoto: (id, photo, day, oldId) => tx(['photos', 'days'], 'readwrite', t => {
      if (photo) t.objectStore('photos').put(photo, id);
      if (oldId) t.objectStore('photos').delete(oldId);
      t.objectStore('days').put(day);
    }),
    async photos() {
      const s = db.transaction('photos').objectStore('photos');
      const [k, v] = await Promise.all([req(s.getAllKeys()), req(s.getAll())]);
      return k.map((id, i) => [id, v[i]]);
    },
    replaceAll: (settings, days, photos) => tx(['days', 'meta', 'photos'], 'readwrite', t => {
      for (const n of ['days', 'meta', 'photos']) t.objectStore(n).clear();
      t.objectStore('meta').put(settings, 'settings');
      days.forEach(d => t.objectStore('days').put(d));
      photos.forEach(([id, p]) => t.objectStore('photos').put(p, id));
    }),
  };
})();
