/* 저장소 + 탭 간 실시간 동기화
   - 데이터: localStorage 한 곳(모든 탭이 같이 씀)
   - 알림: BroadcastChannel로 "바뀜"을 즉시 보냄, 지원하지 않으면 storage 이벤트로 대신 받음
   - 실서비스에서는 이 자리가 서버 + WebSocket(SSE)입니다. */
(function () {
  const KEY = 'csfr.v1';
  const CH = 'csfr-sync';
  let cache = null;
  const listeners = new Set();
  let bc = null;
  try { bc = new BroadcastChannel(CH); } catch (e) { bc = null; }

  function readLS() {
    try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  /* localStorage와 메모리 중 더 새 것(rev가 큰 것)을 쓴다.
     BroadcastChannel 메시지가 localStorage 반영보다 먼저 도착할 때가 있어서, 메시지에 상태를 같이 실어 보낸다. */
  function load(incoming) {
    const ls = readLS();
    let best = cache;
    for (const c of [ls, incoming]) { if (c && (!best || (c.rev || 0) >= (best.rev || 0))) best = c; }
    if (!best) { best = DATA.seed(Date.now()); localStorage.setItem(KEY, JSON.stringify(best)); }
    cache = best;
    return cache;
  }

  function get() { return cache || load(); }

  function now() { return Date.now() + (get().clockOffset || 0); }

  /* 항상 최신 값을 다시 읽고 고친 뒤 저장 → 다른 탭에 알림 */
  function write(fn, why) {
    load();
    const out = fn(cache);
    if (out === false) return false;
    cache.rev = (cache.rev || 0) + 1;
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
    } catch (e) {
      cache = readLS() || cache;
      throw new Error('시제품 저장 공간이 가득 찼어요. 사진 수를 줄이거나 관리자 화면에서 데모를 초기화해 주세요.');
    }
    const msg = { type: 'changed', rev: cache.rev, why: why || '', at: Date.now() };
    if (bc) bc.postMessage(Object.assign({ state: cache }, msg));
    emit(msg, true);
    return true;
  }

  function reset() {
    const rev = (load().rev || 0) + 1;
    cache = DATA.seed(Date.now());
    cache.rev = rev; // 다른 탭이 "더 새 것"으로 받아들이게
    localStorage.setItem(KEY, JSON.stringify(cache));
    const msg = { type: 'changed', rev: cache.rev, why: 'reset', at: Date.now() };
    if (bc) bc.postMessage(Object.assign({ state: cache }, msg));
    emit(msg, true);
  }

  function emit(msg, local) {
    listeners.forEach((fn) => { try { fn(msg, local); } catch (e) { console.error(e); } });
  }

  function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  if (bc) {
    bc.onmessage = (ev) => { const d = ev.data || {}; load(d.state); delete d.state; emit(d, false); };
  }
  window.addEventListener('storage', (ev) => {
    if (ev.key !== KEY) return;
    if (bc) return; // BroadcastChannel이 있으면 그쪽으로 이미 받음
    load(); emit({ type: 'changed', why: 'storage' }, false);
  });

  window.Store = { get, load, write, reset, now, onChange, hasBroadcast: !!bc };
})();
