/* 저장 · 점수 계산 · 사진(IndexedDB) · 탭 사이 알림 */
(function () {
  'use strict';
  const D = window.APP_DATA;
  const KEY = 'ucr-final-state';
  const DB_NAME = 'ucr-final-photos';
  const listeners = new Set();
  let state = null;

  /* ── 상태 ── */
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      state = raw ? JSON.parse(raw) : null;
    } catch (_) { state = null; }
    if (!state || state.v !== 2) { state = D.seed(); persist(false); }
    return state;
  }
  function persist(broadcast) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      emit({ type: 'storage-error', error: e });
      return false;
    }
    if (broadcast !== false) post({ t: Date.now() });
    return true;
  }
  // 바꾸는 일은 모두 여기로: 최신 상태를 읽고 → 고치고 → 저장 → 알림
  function update(fn, meta) {
    load();
    const r = fn(state);
    persist();
    emit(Object.assign({ type: 'change' }, meta || {}));
    return r;
  }
  function get() { return state || load(); }
  function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  function emit(ev) { listeners.forEach(fn => { try { fn(ev); } catch (e) { setTimeout(() => { throw e; }); } }); }

  /* ── 탭 사이 알림 (같은 브라우저의 다른 탭) ── */
  let bc = null;
  try { bc = new BroadcastChannel('ucr-final'); } catch (_) { bc = null; }
  function post(msg) { if (bc) bc.postMessage(msg); }
  function remote() { load(); emit({ type: 'remote' }); }
  if (bc) bc.onmessage = remote;
  else window.addEventListener('storage', e => { if (e.key === KEY) remote(); });

  /* ── 찾기 ── */
  const car = id => get().cars.find(c => c.id === id) || null;
  const staff = id => D.STAFF.find(s => s.id === id) || null;
  const branch = id => D.BRANCHES.find(b => b.id === id) || null;
  const carByToken = tok => {
    for (const c of get().cars) {
      if (c.report && c.report.token === tok) return { car: c, closed: c.report.status !== 'live' };
      if (c.report && (c.report.closed || []).includes(tok)) return { car: c, closed: true };
    }
    return null;
  };
  const ruleVersion = id => get().rules.versions.find(v => v.id === id) || null;
  const currentRules = () => ruleVersion(get().rules.current);
  // 발급된 리포트는 발급 때 고정한 기준 버전, 아니면 지금 기준
  const rulesFor = c => (c && c.report && ruleVersion(c.report.ruleVersion)) || currentRules();

  /* ── 점수 계산: 기준(rules)을 인자로 받는다. 코드 안에 감점 숫자는 없다 ── */
  const ST_WORD = { paint: '도장', sheet: '판금', replace: '교환', warn: '주의', bad: '불량' };
  // 부위 상태: 직원이 직접 고른 것(manual)만 그대로 두고, 나머지는 그때의 기준값(rules.threshold)으로 정한다.
  // 그래서 관리자가 도막 기준값을 바꾸면 점수 · 그림이 다시 계산된다. 수치가 없으면 null(아직 안 잼).
  function partSt(c, partId, rules) {
    const v = c && c.panels && c.panels[partId];
    if (!v) return null;
    if (v.manual && v.st) return v.st;
    if (v.um === '' || v.um == null) return null;
    return autoStatus(v.um, rules);
  }
  const measured = v => !!v && v.um !== '' && v.um != null;
  function computeScore(c, rules) {
    const lines = [];
    let deduct = 0;
    D.PARTS.forEach(p => {
      const st = partSt(c, p.id, rules);
      if (!st || st === 'ok') return;
      const d = Number(rules.panel[st]) || 0;
      lines.push({ kind: 'panel', st, label: ST_WORD[st] + ' · ' + p.name, d, part: p.id });
      deduct += d;
    });
    D.GROUPS.forEach(g => g.items.forEach(it => {
      const v = c.items[it.id];
      if (!v || (v.st !== 'warn' && v.st !== 'bad')) return;
      const d = Number(rules.item[g.id][v.st]) || 0;
      lines.push({ kind: 'item', st: v.st, label: ST_WORD[v.st] + ' · ' + it.name, d });
      deduct += d;
    }));
    const frameBad = D.FRAME.filter(f => c.frame && c.frame[f.id] === 'bad');
    frameBad.forEach(f => {
      const d = Number(rules.frame.bad) || 0;
      lines.push({ kind: 'frame', st: 'bad', label: '골격 손상 · ' + f.name, d });
      deduct += d;
    });
    const base = Number(rules.base) || 100;
    let score = Math.max(0, base - deduct);
    let capped = false;
    if (frameBad.length && score > Number(rules.frame.cap)) { score = Number(rules.frame.cap); capped = true; }
    const eff = base - score;
    return { score, base, deduct, eff, lines, capped, frameBad: frameBad.length, grade: gradeOf(eff, rules) };
  }
  function gradeOf(eff, rules) {
    const g = rules.grade;
    if (eff <= g.A) return { g: 'A', range: '감점 ' + g.A + '점 이하' };
    if (eff <= g.B) return { g: 'B', range: '감점 ' + (Number(g.A) + 1) + '~' + g.B + '점' };
    if (eff <= g.C) return { g: 'C', range: '감점 ' + (Number(g.B) + 1) + '~' + g.C + '점' };
    return { g: 'D', range: '감점 ' + (Number(g.C) + 1) + '점 이상' };
  }
  const scoreOf = c => computeScore(c, rulesFor(c).rules);

  // 입력한 수치로 상태 자동 선택 (교환은 수치로 알 수 없어 직원이 고른 값 유지)
  function autoStatus(um, rules) {
    const n = Number(um);
    if (!isFinite(n) || um === '' || um == null) return 'ok';
    if (n >= rules.threshold.sheet) return 'sheet';
    if (n >= rules.threshold.paint) return 'paint';
    return 'ok';
  }
  // 수치 확인: 0~2,000 밖, 또는 같은 차 다른 입력 부위 평균의 3배 이상 (저장은 막지 않음)
  function umWarning(c, partId, um) {
    if (um === '' || um == null) return '';
    const n = Number(String(um).replace(/,/g, ''));
    if (!isFinite(n) || n < 0 || n > 2000) return '0~2,000μm 밖의 값입니다. 수치를 다시 확인해 주세요. 저장은 됩니다.';
    const others = D.PARTS.filter(p => p.id !== partId).map(p => c.panels[p.id]).filter(v => v && v.um !== '' && isFinite(Number(v.um)) && Number(v.um) > 0).map(v => Number(v.um));
    if (others.length) {
      const avg = others.reduce((a, b) => a + b, 0) / others.length;
      if (n >= avg * 3) return '다른 부위 평균(' + Math.round(avg) + 'μm)의 3배가 넘습니다. 측정기를 다시 대고 다시 확인해 주세요. 저장은 됩니다.';
    }
    return '';
  }

  // 다시 확인할 부위(넘긴 뒤에도 그림 · 제출 목록에 남김)
  function recheckList(c) {
    return D.PARTS.map(p => {
      const v = c.panels[p.id];
      if (!measured(v)) return null;
      const msg = umWarning(c, p.id, v.um);
      return msg ? { part: p.id, name: p.name, um: v.um, msg } : null;
    }).filter(Boolean);
  }

  // 제출 전 확인
  function checklist(c) {
    const out = [];
    const i = c.info || {};
    const infoOk = !!(i.name && i.plate && i.year && i.km);
    out.push({ id: 'info', step: 'info', ok: infoOk, label: '차량 정보', miss: '차량명 · 번호판 · 연식 · 주행거리' });
    const allItems = [].concat(...D.GROUPS.map(g => g.items));
    const missItems = allItems.filter(it => !c.items[it.id] || !c.items[it.id].st);
    out.push({ id: 'items', step: 'items', ok: !missItems.length, label: '점검 항목 ' + allItems.length + '개', miss: missItems.length + '개 남음' + (missItems.length <= 3 ? ' · ' + missItems.map(x => x.name).join(' · ') : '') });
    const missParts = D.PARTS.filter(p => !c.panels[p.id] || c.panels[p.id].um === '' || c.panels[p.id].um == null);
    out.push({ id: 'panels', step: 'panels', ok: !missParts.length, label: '도막 ' + D.PARTS.length + '부위', miss: missParts.length + '부위 남음' + (missParts.length <= 3 ? ' · ' + missParts.map(x => x.name).join(' · ') : '') });
    const missSlots = D.SLOTS.filter(s => !c.photos[s.id]);
    out.push({ id: 'photos', step: 'photos', ok: !missSlots.length, label: '사진 ' + D.SLOTS.length + '칸', miss: missSlots.length + '칸 빠짐 · ' + missSlots.map(s => s.name).join(' · ') });
    return out;
  }

  /* ── 토큰 · 시각 ── */
  function token() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const a = new Uint32Array(22);
    crypto.getRandomValues(a);
    return Array.from(a, n => abc[n % abc.length]).join('');
  }
  const pad = n => String(n).padStart(2, '0');
  function nowStr() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  const dateOf = s => (s || '').slice(0, 10);
  const timeOf = s => (s || '').slice(11, 16);
  const dt = s => dateOf(s) + ' ' + timeOf(s);

  /* ── 사진: IndexedDB (localStorage 에는 사진을 넣지 않는다) ── */
  // 연결을 붙잡아 두지 않는다: 일마다 열고 끝나면 닫는다. 다른 탭이 데모를 초기화(삭제)해도 막히지 않는다.
  function openDb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('photos')) r.result.createObjectStore('photos', { keyPath: 'id' }); };
      r.onsuccess = () => { const d = r.result; d.onversionchange = () => d.close(); res(d); };
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('blocked'));
    });
  }
  async function withStore(mode, fn) {
    const d = await openDb();
    try {
      return await new Promise((res, rej) => {
        const tx = d.transaction('photos', mode);
        let out;
        const q = fn(tx.objectStore('photos'));
        if (q) q.onsuccess = () => { out = q.result; };
        tx.oncomplete = () => res(out);
        tx.onerror = () => rej(tx.error);
        tx.onabort = () => rej(tx.error || new Error('abort'));
      });
    } finally { d.close(); }
  }
  const putPhoto = rec => withStore('readwrite', st => st.put(rec));
  const getPhoto = async id => (await withStore('readonly', st => st.get(id))) || null;
  // 긴 변 1280px JPEG 로 줄인다
  async function shrink(file) {
    let src;
    try { src = await createImageBitmap(file); } catch (_) {
      src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); });
    }
    const w0 = src.width, h0 = src.height;
    const k = Math.min(1, 1280 / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(src, 0, 0, w, h);
    if (src.close) src.close();
    const blob = await new Promise(res => cv.toBlob(res, 'image/jpeg', 0.82));
    if (!blob) throw new Error('사진을 줄이지 못했습니다');
    return { blob, w, h };
  }
  // 찍는 즉시 원본을 이 기기(IndexedDB)에 먼저 저장하고, 뒤에서 긴 변 1280px JPEG로 줄여 같은 자리에 바꿔 넣는다.
  // 줄이는 도중 새로고침해도 원본은 남고, 다음에 열 때 이어서 줄인다(resumePending).
  async function saveOriginal(file, meta) {
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    await putPhoto(Object.assign({ id, blob: file, at: nowStr(), pending: true }, meta || {}));
    setUrl(id, file);
    return id;
  }
  async function shrinkStored(id) {
    const rec = await getPhoto(id);
    if (!rec) return false;
    if (!rec.pending) return true;
    const { blob, w, h } = await shrink(rec.blob);
    await putPhoto(Object.assign({}, rec, { blob, w, h, pending: false }));
    setUrl(id, blob);
    return true;
  }
  const urlCache = new Map();
  const pending = new Map();
  function setUrl(id, blob) {
    const old = urlCache.get(id);
    urlCache.set(id, URL.createObjectURL(blob));
    if (old) setTimeout(() => URL.revokeObjectURL(old), 4000);
  }
  // 사진 주소: 정적 파일이면 바로, IndexedDB 사진이면 비동기로 불러와 캐시
  function photoUrl(ph, cb) {
    if (!ph) return '';
    if (ph.src) return ph.src;
    if (urlCache.has(ph.idb)) return urlCache.get(ph.idb);
    if (!pending.has(ph.idb)) {
      pending.set(ph.idb, getPhoto(ph.idb).then(rec => {
        if (rec && rec.blob && !urlCache.has(ph.idb)) urlCache.set(ph.idb, URL.createObjectURL(rec.blob));
        return urlCache.get(ph.idb) || '';
      }).catch(() => '').finally(() => pending.delete(ph.idb)));
    }
    if (cb && pending.has(ph.idb)) pending.get(ph.idb).then(cb);
    return '';
  }

  async function resetAll() {
    try { localStorage.removeItem(KEY); } catch (_) {}
    try { sessionStorage.clear(); } catch (_) {}
    // 다른 탭의 연결은 versionchange 에서 닫히므로 삭제가 막히지 않는다
    await new Promise(res => { const r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = r.onerror = () => res(); r.onblocked = () => setTimeout(res, 1500); });
    post({ t: Date.now(), reset: true });
  }

  window.CORE = {
    load, get, update, on, persist, car, staff, branch, carByToken, ruleVersion, currentRules, rulesFor,
    computeScore, scoreOf, gradeOf, autoStatus, partSt, measured, umWarning, recheckList, checklist, token, nowStr, dateOf, timeOf, dt,
    saveOriginal, shrinkStored, photoUrl, resetAll, ST_WORD,
  };
})();
