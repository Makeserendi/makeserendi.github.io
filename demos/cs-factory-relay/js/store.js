/* 상태 저장소: 요청 글자·상태는 localStorage, 탭 사이 알림은 BroadcastChannel + storage 이벤트.
   사진은 IndexedDB(photos.js)에 두고 여기에는 사진 id만 둔다. */
(function () {
  'use strict';
  var App = (window.App = window.App || {});

  var KEY = 'csfr.v2.state';
  var LIMIT_MS = 3 * 60 * 1000; // 데모 기준 시간 3분
  var DAY = 24 * 60 * 60 * 1000;
  var bc = 'BroadcastChannel' in window ? new BroadcastChannel('csfr.v2') : null;
  var cache = null;
  var subs = [];
  var emitTimer = null;

  var RESULTS = {
    defect: [
      { key: 'defect', label: '불량 맞음', sub: '제품 불량으로 판정', icon: 'i-tri' },
      { key: 'normal', label: '정상 제품', sub: '불량 아님', icon: 'i-ok' },
      { key: 'unclear', label: '판정 어려움 · 사진 더 필요', sub: '필요한 사진을 메모에', icon: 'i-cam', memoRequired: true, memoHint: '예: 바닥면 라벨, 금 간 부분 가까이' }
    ],
    delivery: [
      { key: 'shipped', label: '출고 완료 — 운송장 정상', sub: '택배사로 넘어감', icon: 'i-ok' },
      { key: 'today', label: '오늘 출고 예정', sub: '오늘 안에 출고', icon: 'i-clock' },
      { key: 'late', label: '지연 — 예상일 메모', sub: '예상 출고일을 메모에', icon: 'i-tri', memoRequired: true, memoHint: '예: 12월 9일(화)' }
    ]
  };

  function resultDef(type, key) {
    var list = RESULTS[type] || [];
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }

  // 고객에게 보낼 문장 (결과별 고정 문장 + 메모). 처리 방식은 약속하지 않는다.
  function sentenceOf(req) {
    if (!req.result) return null;
    var memo = (req.result.memo || '').trim();
    switch (req.result.key) {
      case 'defect':
        return { text: '보내 주신 사진을 제조 현장에서 확인한 결과, 제품 불량이 맞습니다. 처리 방법은 담당 부서에서 곧 안내드리겠습니다.' };
      case 'normal':
        return { text: '보내 주신 사진을 제조 현장에서 확인한 결과, 제품 자체의 불량은 아닌 것으로 확인되었습니다. 더 궁금하신 점은 담당 부서에서 안내드리겠습니다.' };
      case 'unclear':
        return {
          todo: '고객님께 ' + (memo || '다른 각도의') + ' 사진을 더 받아 새 요청으로 보내 주세요.',
          text: '정확히 확인하려면 ' + (memo || '다른 각도에서 찍은') + ' 사진이 더 필요합니다. 사진을 보내 주시면 바로 다시 확인해 드리겠습니다.'
        };
      case 'shipped':
        return { text: '주문하신 상품은 출고되었고 운송장도 정상 등록되어 있습니다. 택배사 배송 조회로 위치를 확인하실 수 있습니다.' };
      case 'today':
        return { text: '주문하신 상품은 오늘 출고될 예정입니다. 출고되면 운송장 번호로 배송 조회가 가능합니다.' };
      case 'late':
        return { text: '배송이 늦어져 죄송합니다. 현재 예상 출고일은 ' + (memo || '확인 중') + '입니다. 변동이 생기면 다시 안내드리겠습니다.' };
    }
    return null;
  }

  // ── 시각 표시 ──
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hms(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function hm(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function ymdhm(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function ymd(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function md(t) { var d = new Date(t); return pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function isToday(t) { return ymd(t) === ymd(Date.now()); }
  function when(t) { return isToday(t) ? hm(t) : md(t) + ' ' + hm(t); }
  function mss(ms) { ms = Math.max(0, ms); var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ':' + pad(s % 60); }
  function mb(bytes) { return (bytes / 1048576).toFixed(bytes < 104858 ? 2 : 1) + 'MB'; }
  // 받침에 맞는 조사: josa('R-0413', '을/를') → 'R-0413을'. 숫자는 읽는 소리(영·일·이·삼…)로 본다
  var DIGIT_JONG = { 0: 21, 1: 8, 2: 0, 3: 16, 4: 0, 5: 0, 6: 1, 7: 8, 8: 8, 9: 0 };
  function josa(word, pair) {
    var w = String(word == null ? '' : word), c = w.charAt(w.length - 1), code = c.charCodeAt(0), jong = 0;
    if (code >= 0xAC00 && code <= 0xD7A3) jong = (code - 0xAC00) % 28;
    else if (/[0-9]/.test(c)) jong = DIGIT_JONG[c];
    else if (/[lmn]/i.test(c)) jong = /l/i.test(c) ? 8 : 4;
    var two = pair.split('/');
    if (two[0] === '으로') return w + (jong === 0 || jong === 8 ? '로' : '으로');
    return w + (jong ? two[0] : two[1]);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ── 예시 데이터 ──
  function seed() {
    var now = Date.now();
    var s = {
      v: 2,
      seq: 412,
      createdAt: now,
      devices: [
        { token: 'dev-line-1', name: '현장 1번 라인', place: '공장', issuedAt: now - 41 * DAY, lastSeenAt: now - 2 * 60 * 1000 },
        { token: 'dev-ship-1', name: '물류처 출고대', place: '물류처', issuedAt: now - 41 * DAY, lastSeenAt: now - 50 * 60 * 1000 }
      ],
      csIds: [
        { id: 'cs-old-01', vendor: '이전 업체', issuedAt: now - 120 * DAY, lastUsedAt: now - 22 * DAY, revokedAt: now - 21 * DAY },
        { id: 'cs-a-01', vendor: 'A 업체', issuedAt: now - 21 * DAY, lastUsedAt: now - 60 * 60 * 1000 }
      ],
      requests: [],
      exports: [],
      purges: [],
      seedPhotos: ['seed-1', 'seed-2', 'seed-3']
    };
    function req(o) {
      var r = {
        id: 'r' + o.no, no: 'R-0' + o.no, type: o.type, device: o.device, csId: o.csId, agent: o.agent,
        title: o.title || '', symptom: o.symptom || '', photos: o.photos || [],
        cust: o.cust || null, createdAt: o.at, deadlineAt: o.at + LIMIT_MS,
        status: 'done', ackAt: o.at + 40 * 1000, ackBy: 'seed', ackDevice: o.device,
        result: { key: o.result, label: resultDef(o.type, o.result).label, memo: o.memo || '', at: o.at + 95 * 1000, by: 'seed', device: o.device },
        corrections: o.corrections || [], overdueAt: null, realarmAckAt: null,
        csUnread: false, csReadAt: o.at + 120 * 1000, purgedAt: null
      };
      return r;
    }
    s.requests.push(req({
      no: 405, type: 'delivery', device: 'dev-ship-1', csId: 'cs-old-01', agent: '박소윤', at: now - 34 * DAY - 3 * 3600 * 1000,
      title: '주문 20261031-00172 배송 일정',
      cust: { name: '김민서', phone: '010-0000-0384', orderNo: '20261031-00172', trackingNo: '608211459930', trackingDate: ymd(now - 36 * DAY), promisedDate: ymd(now - 34 * DAY), inquiry: '안내받은 날짜가 지났는데 배송 조회가 안 된다고 합니다.' },
      result: 'shipped'
    }));
    s.requests.push(req({
      no: 408, type: 'defect', device: 'dev-line-1', csId: 'cs-a-01', agent: '한지우', at: now - 5 * DAY - 5 * 3600 * 1000,
      title: '뚜껑 이음새 갈라짐', symptom: '받자마자 뚜껑 이음새가 갈라져 있었다고 합니다. 사용 전입니다.', photos: ['seed-1'],
      result: 'defect', memo: '같은 로트 2건 더 확인함',
      corrections: [{ fromKey: 'normal', fromLabel: '정상 제품', toKey: 'defect', toLabel: '불량 맞음', memo: '같은 로트 2건 더 확인함', at: now - 5 * DAY - 5 * 3600 * 1000 + 6 * 60 * 1000, device: 'dev-line-1' }]
    }));
    s.requests.push(req({
      no: 410, type: 'delivery', device: 'dev-ship-1', csId: 'cs-a-01', agent: '오세린', at: now - 2 * DAY - 2 * 3600 * 1000,
      title: '주문 20261128-00931 배송 일정',
      cust: { name: '이도현', phone: '010-0000-2093', orderNo: '20261128-00931', trackingNo: '', trackingDate: '', promisedDate: ymd(now - 2 * DAY), inquiry: '오늘 받기로 했는데 아직 출고 문자가 없다고 합니다.' },
      result: 'late', memo: '12월 6일(토)'
    }));
    s.requests.push(req({
      no: 412, type: 'defect', device: 'dev-line-1', csId: 'cs-a-01', agent: '한지우', at: now - 1 * DAY - 4 * 3600 * 1000,
      title: '손잡이 흠집', symptom: '손잡이 옆면에 긁힌 자국이 있다고 사진을 보냈습니다.', photos: ['seed-2', 'seed-3'],
      result: 'normal', memo: '표면 코팅 자국, 사용에 문제 없음'
    }));
    return s;
  }

  function read() {
    try { var raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function ensure() {
    var s = read();
    if (!s) {
      s = seed();
      localStorage.setItem(KEY, JSON.stringify(s));
      // localStorage가 비어 있으면 IndexedDB 사진도 비우고 예시 사진을 다시 만든다
      if (App.photos) App.photos.reset(s.seedPhotos);
    }
    return s;
  }
  function get() { if (!cache) cache = ensure(); return cache; }
  function emit() {
    if (emitTimer) return;
    emitTimer = setTimeout(function () {
      emitTimer = null;
      var s = get();
      subs.slice().forEach(function (f) { try { f(s); } catch (e) { console.error(e); } });
    }, 0);
  }
  // 저장 공간이 차면 바꾼 것을 버리고 'quota' 오류를 던진다. 부르는 쪽이 이유를 쓰고 입력은 그대로 둔다
  function update(fn) {
    var s = read() || ensure();
    var out = fn(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); }
    catch (e) { cache = null; var err = new Error('저장 공간이 부족합니다'); err.code = 'quota'; throw err; }
    cache = s;
    if (bc) bc.postMessage({ t: 'changed' });
    emit();
    return out;
  }
  function subscribe(fn) { subs.push(fn); }
  function ping(t) { if (bc) bc.postMessage({ t: t }); }

  window.addEventListener('storage', function (e) {
    if (e.key === KEY || e.key === null) { cache = null; emit(); }
  });
  if (bc) bc.onmessage = function (e) {
    if (!e.data) return;
    if (e.data.t === 'changed') { cache = null; emit(); }
    if (e.data.t === 'photos' && App.photos) App.photos.forget();
    if (e.data.t === 'photos') emit();
  };

  // ── 조회 ──
  function byId(s, id) { for (var i = 0; i < s.requests.length; i++) if (s.requests[i].id === id) return s.requests[i]; return null; }
  function device(s, token) { for (var i = 0; i < s.devices.length; i++) if (s.devices[i].token === token) return s.devices[i]; return null; }
  function csAccount(s, id) { for (var i = 0; i < s.csIds.length; i++) if (s.csIds[i].id === id) return s.csIds[i]; return null; }
  function deviceName(s, token) { var d = device(s, token); return d ? d.name : token; }
  function isOpen(r) { return r.status !== 'done'; }
  function isOverdue(r) { return !!r.overdueAt && r.status !== 'done'; }
  function needsAlarm(r) { return r.status === 'pending' || (isOverdue(r) && !r.realarmAckAt); }
  // 판정 순서: 기준 시간이 먼저 오는 것부터(= 오래된 것부터). 「시간 앞당기기」로 넘긴 건은 맨 앞
  function openFor(s, token) {
    return s.requests.filter(function (r) { return r.device === token && isOpen(r); })
      .sort(function (a, b) { return (a.deadlineAt - b.deadlineAt) || (a.createdAt - b.createdAt); });
  }
  function alarmNeeded(s, token) {
    var d = device(s, token);
    if (!d || d.revokedAt) return false;
    return openFor(s, token).some(needsAlarm);
  }
  // 상태 이름 (세 화면 공통): 대기 · 확인 · 회신 · 정정됨 · 지연
  function stateOf(r) {
    if (r.status === 'done') return r.corrections && r.corrections.length ? 'corrected' : 'done';
    if (isOverdue(r)) return 'delayed';
    return r.status === 'ack' ? 'ack' : 'pending';
  }
  var STATE_LABEL = { pending: '대기', ack: '확인', done: '회신', corrected: '정정됨', delayed: '지연' };

  // ── 동작 ──
  function nextNo(s) { s.seq += 1; return s.seq; }
  function createRequest(data) {
    return update(function (s) {
      var n = nextNo(s), now = Date.now();
      var r = {
        id: 'r' + n + '-' + now.toString(36), no: 'R-0' + n, type: data.type, device: data.device, csId: data.csId, agent: data.agent,
        title: data.title, symptom: data.symptom || '', photos: data.photos || [], cust: data.cust || null,
        createdAt: now, deadlineAt: now + LIMIT_MS, status: 'pending', ackAt: null, ackBy: null, ackDevice: null,
        result: null, corrections: [], overdueAt: null, realarmAckAt: null, csUnread: false, csReadAt: null, purgedAt: null
      };
      s.requests.push(r);
      var acc = csAccount(s, data.csId); if (acc) acc.lastUsedAt = now;
      return r;
    });
  }
  // 확인 한 번 = 지금 와 있는 건 모두 확인, 소리 멈춤
  function ackAll(token, tabId) {
    return update(function (s) {
      var now = Date.now(), n = 0;
      openFor(s, token).forEach(function (r) {
        if (r.status === 'pending') { r.status = 'ack'; r.ackAt = now; r.ackBy = tabId; r.ackDevice = token; n++; }
        if (isOverdue(r) && !r.realarmAckAt) { r.realarmAckAt = now; r.realarmAckBy = tabId; n++; }
      });
      var d = device(s, token); if (d) d.lastSeenAt = now;
      return n;
    });
  }
  // 회신: 먼저 온 것만 받는다
  function reply(id, key, memo, token, tabId) {
    return update(function (s) {
      var r = byId(s, id);
      if (!r) return { ok: false, why: 'gone' };
      if (r.status === 'done') return { ok: false, why: 'already', at: r.result && r.result.at };
      var now = Date.now();
      if (!r.ackAt) { r.ackAt = now; r.ackBy = tabId; r.ackDevice = token; }
      r.status = 'done';
      r.result = { key: key, label: resultDef(r.type, key).label, memo: memo || '', at: now, by: tabId, device: token };
      r.csUnread = true; r.csReadAt = null;
      var d = device(s, token); if (d) d.lastSeenAt = now;
      return { ok: true, req: r };
    });
  }
  function correct(id, key, memo, token) {
    return update(function (s) {
      var r = byId(s, id);
      if (!r || !r.result) return { ok: false };
      var now = Date.now();
      var to = resultDef(r.type, key);
      r.corrections.push({ fromKey: r.result.key, fromLabel: r.result.label, toKey: key, toLabel: to.label, memo: memo || '', at: now, device: token });
      r.result = { key: key, label: to.label, memo: memo || '', at: now, by: r.result.by, device: token, corrected: true };
      r.csUnread = true; r.csReadAt = null;
      return { ok: true, req: r };
    });
  }
  function markRead(id) {
    var s = get(), r = byId(s, id);
    if (!r || !r.csUnread) return;
    update(function (s2) { var x = byId(s2, id); if (x) { x.csUnread = false; x.csReadAt = Date.now(); } });
  }
  // 기준 시간 넘김: 현장 재경보 한 번 + 관리자 지연 경고 한 번
  function markOverdue(id) {
    return update(function (s) {
      var r = byId(s, id);
      if (!r || r.status === 'done' || r.overdueAt) return false;
      r.overdueAt = Date.now();
      r.realarmAckAt = null;
      return true;
    });
  }
  function warp(id) {
    return update(function (s) {
      var r = byId(s, id);
      if (!r || r.status === 'done' || r.overdueAt) return false;
      var now = Date.now();
      r.deadlineAt = now; r.overdueAt = now; r.realarmAckAt = null; r.warped = true;
      return true;
    });
  }
  // 경과 시간. 「시간 앞당기기」를 쓴 건은 기준 시간 3분이 이미 지난 것으로 센다
  function elapsed(r, now) { now = now || Date.now(); return r.warped ? LIMIT_MS + (now - r.deadlineAt) : now - r.createdAt; }
  function checkDeadlines() {
    var s = get(), now = Date.now();
    s.requests.forEach(function (r) {
      if (r.status !== 'done' && !r.overdueAt && r.deadlineAt <= now) markOverdue(r.id);
    });
  }
  function touchDevice(token) {
    var s = get(), d = device(s, token);
    if (!d || d.revokedAt) return;
    if (d.lastSeenAt && Date.now() - d.lastSeenAt < 60 * 1000) return;
    update(function (s2) { var x = device(s2, token); if (x) x.lastSeenAt = Date.now(); });
  }

  App.store = {
    KEY: KEY, LIMIT_MS: LIMIT_MS, RESULTS: RESULTS, STATE_LABEL: STATE_LABEL,
    get: get, update: update, subscribe: subscribe, ping: ping,
    byId: byId, device: device, csAccount: csAccount, deviceName: deviceName,
    isOpen: isOpen, isOverdue: isOverdue, needsAlarm: needsAlarm, openFor: openFor, alarmNeeded: alarmNeeded, stateOf: stateOf,
    resultDef: resultDef, sentenceOf: sentenceOf,
    createRequest: createRequest, ackAll: ackAll, reply: reply, correct: correct, markRead: markRead,
    markOverdue: markOverdue, warp: warp, elapsed: elapsed, checkDeadlines: checkDeadlines, touchDevice: touchDevice
  };
  App.fmt = { josa: josa, hms: hms, hm: hm, ymdhm: ymdhm, ymd: ymd, md: md, when: when, mss: mss, mb: mb, esc: esc, isToday: isToday };
})();
