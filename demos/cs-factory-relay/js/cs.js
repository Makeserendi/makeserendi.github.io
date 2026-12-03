/* 외주 CS (#/cs): 왼쪽 = 보낼 요청 쓰기, 오른쪽 = 보낸 요청(결과 + 고객에게 보낼 문장) */
(function () {
  'use strict';
  var App = (window.App = window.App || {});
  var S = App.store, F = App.fmt, U = App.ui, esc = F.esc;

  var root, csId, type = 'defect', photos = [], expanded = {}, seen = null, copied = {}, toasts = [], tried = false, sentMsg = '', saveErr = '';
  var draft = { agent: '', device: 'dev-line-1', title: '', symptom: '', custName: '', custPhone: '', orderNo: '', trackingNo: '', trackingDate: '', promisedDate: '', inquiry: '' };
  var SS_ID = 'csfr.csId', SS_AGENT = 'csfr.agent';

  function account(s) { return csId ? S.csAccount(s, csId) : null; }
  function pickId(s) {
    var saved = null;
    try { saved = sessionStorage.getItem(SS_ID); } catch (e) { saved = null; }
    if (saved) return saved;
    var a = s.csIds.filter(function (x) { return !x.revokedAt; })[0];
    return a ? a.id : null;
  }
  function blocked(s) { var a = account(s); return !csId || (a && a.revokedAt); }

  function mount(el) {
    root = el;
    var s = S.get();
    csId = pickId(s);
    try { draft.agent = sessionStorage.getItem(SS_AGENT) || ''; } catch (e) { /* */ }
    document.documentElement.removeAttribute('data-scale');
    root.innerHTML = '<div class="cs-app">' + U.band() + U.offlineBand() +
      '<header class="appbar cs-bar"><span class="logo" aria-hidden="true"></span><b>문의 전달</b><span class="bar-role">외주 CS</span><span class="who" id="cs-who"></span></header>' +
      '<div id="cs-body" class="cs-body"></div>' +
      '<div class="toast-host" id="cs-toasts"></div></div>';
    U.watchOnline(root);
    if (!U.embedded) {
      var unlock = function () { App.sound.unlock(); document.removeEventListener('pointerdown', unlock, true); document.removeEventListener('keydown', unlock, true); };
      document.addEventListener('pointerdown', unlock, true); document.addEventListener('keydown', unlock, true);
    }
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('keydown', onKey);
    root.addEventListener('submit', onSubmit);
    document.addEventListener('paste', onPaste);
    S.subscribe(update);
    U.onTick(tick);
    full();
  }

  // ── 그리기 ──
  var mode = null;
  function full() {
    var s = S.get();
    mode = blocked(s) ? 'blocked' : 'work';
    var body = root.querySelector('#cs-body');
    if (mode === 'blocked') {
      body.innerHTML = blockedHtml(s);
      // 막힌 화면 위에 지난 알림이 남아 로그인 버튼을 가리지 않게
      toasts.forEach(function (t) { t.remove(); }); toasts = [];
    }
    else {
      body.innerHTML = '<main class="cs-main">' +
        '<section class="panel cs-compose" aria-labelledby="h-compose">' + composeHtml(s) + '</section>' +
        '<section class="cs-list" aria-labelledby="h-list"><div class="sec-head"><h2 id="h-list">보낸 요청</h2><span id="cs-unread"></span><span class="hint">회신이 오면 소리와 함께 맨 위 카드가 열립니다</span></div><div id="cs-items" class="req-list"></div></section>' +
        '</main>';
      renderFields(); renderPhotos(); renderCheck();
    }
    update(s);
  }
  function update(s) {
    s = s || S.get();
    var want = blocked(s) ? 'blocked' : 'work';
    if (want !== mode) { full(); return; }
    var a = account(s);
    var who = root.querySelector('#cs-who');
    if (who) who.innerHTML = csId ? '공용 ID <b>' + esc(csId) + '</b>' + (a ? ' · ' + esc(a.vendor) : '') + ' · 내려받기·관리 메뉴 없음' : '';
    if (mode === 'blocked') return;
    detectReplies(s);
    var dev = root.querySelector('[data-testid="cs-device"]');
    if (dev) {
      var html = deviceOptions(s);
      if (dev.innerHTML !== html) { dev.innerHTML = html; dev.value = draft.device; if (dev.value !== draft.device) { draft.device = dev.value; renderCheck(); } }
    }
    renderList(s);
  }

  function composeHtml(s) {
    return '<div class="sec-head"><h2 id="h-compose">현장에 보낼 요청</h2><span class="hint"><em class="req-mark">*</em> 표시는 꼭 넣어야 합니다</span></div>' +
      '<div class="field"><span class="label" id="l-type">요청 유형</span><div class="seg" role="group" aria-labelledby="l-type">' +
      '<button type="button" data-testid="cs-type-defect" data-act="type" data-type="defect" aria-pressed="' + (type === 'defect') + '"><b>불량 판정</b><small>사진 + 증상</small></button>' +
      '<button type="button" data-testid="cs-type-delivery" data-act="type" data-type="delivery" aria-pressed="' + (type === 'delivery') + '"><b>배송 일정 확인</b><small>주문 + 운송장</small></button></div></div>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="f-device">받을 현장 기기 <em class="req-mark">*</em></label><select id="f-device" class="select" data-testid="cs-device" data-f="device">' + deviceOptions(s) + '</select></div>' +
      '<div class="field"><label for="f-agent">상담원 이름 <em class="req-mark">*</em></label><input id="f-agent" class="input" data-testid="cs-agent-name" data-f="agent" autocomplete="off" placeholder="예: 한지우" value="' + esc(draft.agent) + '"></div>' +
      '</div>' +
      '<div class="form-grid" id="cs-fields"></div>' +
      '<div class="send-check" id="cs-check"></div>';
  }
  function deviceOptions(s) {
    return s.devices.filter(function (d) { return !d.revokedAt; }).map(function (d) {
      return '<option value="' + esc(d.token) + '"' + (d.token === draft.device ? ' selected' : '') + '>' + esc(d.name) + ' · ' + esc(d.place || '') + '</option>';
    }).join('');
  }
  function input(id, f, label, req, attrs) {
    return '<div class="field"><label for="' + id + '">' + label + (req ? ' <em class="req-mark">*</em>' : '') + '</label><input id="' + id + '" class="input" data-f="' + f + '" ' + (attrs || '') + ' value="' + esc(draft[f]) + '"></div>';
  }
  function renderFields() {
    var box = root.querySelector('#cs-fields'); if (!box) return;
    var h;
    if (type === 'defect') {
      h = '<div class="field full"><label for="f-title">제목 <em class="req-mark">*</em></label><input id="f-title" class="input input-title" data-testid="cs-title" data-f="title" placeholder="예: 뚜껑 이음새 갈라짐" value="' + esc(draft.title) + '"></div>' +
        '<div class="field full"><span class="label" id="l-photo">제품 사진 <em class="req-mark">*</em> <span class="hint">최대 8장 · 받는 즉시 줄여 저장</span></span>' +
        '<div class="paste" id="cs-paste" data-testid="cs-paste-zone" tabindex="0" role="group" aria-labelledby="l-photo" aria-describedby="paste-how">' +
        '<svg class="ic-md" aria-hidden="true"><use href="#i-cam"/></svg><b>여기를 누르고 <kbd class="kbd">Ctrl</kbd> + <kbd class="kbd">V</kbd></b>' +
        '<span id="paste-how">카톡에서 복사한 사진을 붙여 넣거나, 끌어 놓거나, <button type="button" class="linklike" data-act="pick">파일 선택</button></span></div>' +
        '<input type="file" id="f-photo" class="visually-hidden" accept="image/*" multiple data-testid="cs-photo-input" tabindex="-1" aria-hidden="true">' +
        '<div id="cs-photos" class="photo-list"></div><p class="err" id="e-photo" role="alert"></p></div>' +
        '<div class="field full"><label for="f-symptom">증상</label><textarea id="f-symptom" class="textarea" data-testid="cs-symptom" data-f="symptom" rows="3" placeholder="고객이 말한 그대로 적어 주세요">' + esc(draft.symptom) + '</textarea></div>';
    } else {
      h = input('f-cname', 'custName', '고객 성함', true, 'data-testid="cs-customer-name" autocomplete="off"') +
        input('f-cphone', 'custPhone', '연락처', false, 'data-testid="cs-customer-phone" inputmode="tel" placeholder="010-0000-0000"') +
        input('f-order', 'orderNo', '주문번호', true, 'data-testid="cs-order-no"') +
        input('f-track', 'trackingNo', '운송장번호', false, 'data-testid="cs-tracking-no" inputmode="numeric"') +
        input('f-tdate', 'trackingDate', '운송장 등록일', false, 'type="date" data-testid="cs-tracking-date"') +
        input('f-pdate', 'promisedDate', '안내한 배송일', false, 'type="date" data-testid="cs-promised-date"') +
        '<div class="field full"><label for="f-inq">문의 내용 <em class="req-mark">*</em></label><textarea id="f-inq" class="textarea" data-testid="cs-inquiry" data-f="inquiry" rows="3" placeholder="고객이 말한 그대로 적어 주세요">' + esc(draft.inquiry) + '</textarea></div>' +
        '<p class="hint full">고객 성함·연락처는 완료 30일 뒤 지워지고 「정리됨」으로 남습니다.</p>';
    }
    box.innerHTML = h;
    var pz = box.querySelector('#cs-paste');
    if (pz) {
      pz.addEventListener('dragover', function (e) { e.preventDefault(); pz.classList.add('is-drag'); });
      pz.addEventListener('dragleave', function () { pz.classList.remove('is-drag'); });
      pz.addEventListener('drop', function (e) { e.preventDefault(); pz.classList.remove('is-drag'); addFiles([].slice.call(e.dataTransfer.files || [])); });
      pz.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickFiles(); } });
      box.querySelector('#f-photo').addEventListener('change', function (e) { addFiles([].slice.call(e.target.files || [])); e.target.value = ''; });
    }
  }
  function missing() {
    var m = [];
    if (!draft.device) m.push(['device', '받을 현장 기기']);
    if (!draft.agent.trim()) m.push(['agent', '상담원 이름']);
    if (type === 'defect') {
      if (!draft.title.trim()) m.push(['title', '제목']);
      if (!photos.filter(function (p) { return !p.tmp; }).length) m.push(['photo', '제품 사진']);
    } else {
      if (!draft.custName.trim()) m.push(['custName', '고객 성함']);
      if (!draft.orderNo.trim()) m.push(['orderNo', '주문번호']);
      if (!draft.inquiry.trim()) m.push(['inquiry', '문의 내용']);
    }
    return m;
  }
  function renderCheck() {
    var box = root.querySelector('#cs-check'); if (!box) return;
    var s = S.get(), m = missing(), busy = photos.some(function (p) { return p.tmp; });
    var n = photos.filter(function (p) { return !p.tmp; }).length;
    var devName = draft.device ? S.deviceName(s, draft.device) : '';
    var dd = function (v, miss) { return '<dd' + (miss ? ' class="missing"' : '') + '>' + esc(v) + '</dd>'; };
    var why = busy ? '사진을 줄이는 중입니다. 잠시 뒤 보낼 수 있습니다.' :
      m.length ? '보내려면 채워야 할 칸: ' + m.map(function (x) { return x[1]; }).join(' · ') : '';
    box.innerHTML = '<dl>' +
      '<div><dt>받는 곳</dt>' + dd(devName || '없음', !devName) + '</div>' +
      (type === 'defect' ? '<div><dt>사진</dt>' + dd(n + '장', !n) + '</div>' : '<div><dt>주문</dt>' + dd(draft.orderNo || '없음', !draft.orderNo.trim()) + '</div>') +
      '<div><dt>작성자</dt>' + dd(draft.agent.trim() || '없음', !draft.agent.trim()) + '</div></dl>' +
      '<button type="button" class="btn btn-primary" data-testid="cs-submit" data-act="submit" aria-disabled="' + (!!(m.length || busy)) + '" aria-describedby="cs-why"><svg class="ic" aria-hidden="true"><use href="#i-send"/></svg>현장에 보내기 <kbd class="kbd">Ctrl+Enter</kbd></button>' +
      '<p class="why' + (tried && why ? ' err' : ' hint') + '" id="cs-why">' + esc(why) + '</p>' +
      (saveErr ? '<p class="err save-err" role="alert" data-testid="cs-save-error">' + esc(saveErr) + '</p>' : '') +
      (sentMsg ? '<p class="sent" role="status"><svg class="ic" aria-hidden="true"><use href="#i-ok"/></svg>' + esc(sentMsg) + '</p>' : '');
    // 빠진 칸 표시 (보내기를 한 번 눌렀을 때부터)
    root.querySelectorAll('.cs-compose [data-f]').forEach(function (inp) {
      var f = inp.getAttribute('data-f');
      inp.classList.toggle('is-error', tried && m.some(function (x) { return x[0] === f; }));
    });
    var pz = root.querySelector('#cs-paste');
    if (pz) pz.classList.toggle('is-error', tried && m.some(function (x) { return x[0] === 'photo'; }));
  }
  function renderPhotos() {
    var box = root.querySelector('#cs-photos'); if (!box) return;
    box.innerHTML = photos.map(function (p, i) {
      if (p.tmp) return '<div class="photo-item is-busy"><span class="thumb thumb-wait" aria-hidden="true"></span><span class="size">줄이는 중</span></div>';
      var ready = photos.filter(function (x) { return !x.tmp; }).map(function (x) { return x.id; });
      return '<div class="photo-item"><button type="button" class="thumb" data-testid="photo-thumb" data-photos="' + esc(ready.join(',')) + '" data-index="' + ready.indexOf(p.id) + '" data-caption="보낼 사진" aria-label="사진 ' + (i + 1) + ' 크게 보기"><img data-photo="' + esc(p.id) + '" alt=""></button>' +
        '<span class="size">' + F.mb(p.orig) + ' → ' + F.mb(p.size) + '</span>' +
        '<button type="button" class="btn btn-secondary btn-small" data-act="remove" data-id="' + esc(p.id) + '" aria-label="사진 ' + (i + 1) + ' 빼기">빼기</button></div>';
    }).join('');
    App.photos.hydrate(box);
  }
  function photoError(msg) { var e = root.querySelector('#e-photo'); if (e) e.textContent = msg || ''; }

  function stamp(r) { return r.result ? r.result.at + ':' + (r.corrections ? r.corrections.length : 0) : ''; }
  function detectReplies(s) {
    if (!seen) { seen = {}; s.requests.forEach(function (r) { seen[r.id] = stamp(r); }); return; }
    s.requests.forEach(function (r) {
      var st = stamp(r);
      if (r.id in seen && st && seen[r.id] !== st && r.csUnread) {
        expanded[r.id] = true;
        showToast(s, r);
        if (!U.embedded) App.sound.chime();
      }
      seen[r.id] = st;
    });
  }
  function showToast(s, r) {
    var host = root.querySelector('#cs-toasts'); if (!host) return;
    var corrected = r.corrections && r.corrections.length && r.result.corrected;
    var el = document.createElement('div');
    el.className = 'toast'; el.setAttribute('data-testid', 'cs-notify-toast'); el.setAttribute('role', 'status'); el.setAttribute('data-surface', 'dark');
    el.innerHTML = '<svg class="ic-md" aria-hidden="true"><use href="#i-bell"/></svg><div><b>' + esc(r.no) + ' ' + (corrected ? '정정됨' : '회신') + ' · ' + esc(r.result.label) + '</b><small>' + esc(S.deviceName(s, r.result.device || r.device)) + ' · ' + F.hms(r.result.at) + ' · ' + esc(r.title) + '</small></div>' +
      '<span class="toast-acts"><button type="button" class="btn" data-act="show" data-id="' + esc(r.id) + '">문장 보기</button><button type="button" class="btn btn-icon" data-act="dismiss" aria-label="알림 닫기"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></span>';
    host.appendChild(el);
    toasts.push(el);
    var keep = window.matchMedia('(max-width: 30em)').matches ? 1 : 3; // 좁은 화면은 가장 새 알림 하나만
    while (toasts.length > keep) toasts.shift().remove();
    setTimeout(function () { el.remove(); toasts = toasts.filter(function (t) { return t !== el; }); }, 12000);
  }

  function renderList(s) {
    var box = root.querySelector('#cs-items'); if (!box) return;
    var list = s.requests.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
    var unread = list.filter(function (r) { return r.csUnread; }).length;
    var badge = root.querySelector('#cs-unread');
    if (badge) badge.innerHTML = unread ? '<span class="count-badge" aria-label="안 읽은 회신 ' + unread + '건">' + unread + '</span><span class="unread-word">안 읽음</span>' : '';
    document.title = (unread ? '(' + unread + ') ' : '') + '외주 CS · 문의 전달';
    // 맨 처음에는 가장 최근 회신 하나를 펼쳐 둔다
    if (!Object.keys(expanded).length) { var firstDone = list.filter(function (r) { return r.status === 'done'; })[0]; if (firstDone) expanded[firstDone.id] = true; }
    U.render(box, list.length ? list.map(function (r) { return itemHtml(s, r); }).join('') : '<div class="state-box"><b>아직 보낸 요청이 없습니다</b><span>왼쪽에서 요청을 보내면 여기에 상태와 회신이 뜹니다.</span></div>');
  }
  // 한 줄 목록: 상태 · 결과가 맨 앞, 그다음 제목, 끝에 번호 · 유형 · 시각. 회신된 건은 줄을 눌러 펼친다
  function itemHtml(s, r) {
    var st = S.stateOf(r), done = r.status === 'done', open = !!expanded[r.id] && done;
    var line = '<span class="req-status" data-testid="cs-request-status">' + U.chip(st) + (r.result ? '<b class="req-result">' + esc(r.result.label) + '</b>' : '') + '</span>' +
      (r.csUnread ? '<span class="new-tag">새 회신</span>' : '') +
      '<span class="req-name">' + esc(r.title) + '</span>' +
      '<span class="req-meta">' + esc(r.no) + ' · ' + (r.type === 'defect' ? '불량 판정' : '배송 확인') + ' · ' + F.when(r.createdAt) + '</span>';
    var ledger = '<span>등록 <b>' + F.when(r.createdAt) + '</b> ' + esc(r.agent) + '</span><span>→ ' + esc(S.deviceName(s, r.device)) + '</span>' +
      (r.ackAt ? '<span>확인 <b>' + F.hms(r.ackAt) + '</b></span>' : '') +
      (r.result ? '<span>' + (r.corrections.length ? '정정' : '회신') + ' <b>' + F.when(r.result.at) + '</b></span>' : '');
    var h = '<article class="req' + (open ? ' is-open' : '') + (r.csUnread ? ' is-unread' : '') + (r.id === flash ? ' is-fresh' : '') + (st === 'delayed' ? ' is-delayed' : '') + '" data-testid="cs-request-item" data-id="' + esc(r.id) + '">';
    if (done) h += '<button type="button" class="req-line" data-act="toggle" data-id="' + esc(r.id) + '" data-key="t-' + esc(r.id) + '" aria-expanded="' + open + '">' + line + '<svg class="ic req-chev" aria-hidden="true"><use href="#i-down"/></svg></button>';
    else h += '<div class="req-line">' + line + '</div>';
    if (!done || open) h += '<div class="ledger">' + ledger + '</div>';
    if (!done) h += countdownHtml(r);
    if (open) h += replyHtml(s, r);
    return h + '</article>';
  }
  function countdownHtml(r) {
    if (S.isOverdue(r)) {
      return '<div class="countdown is-over"><svg class="ic" aria-hidden="true"><use href="#i-tri"/></svg><span>기준 ' + F.mss(S.LIMIT_MS) + ' 넘김 · <b class="num" data-el="' + esc(r.id) + '">' + F.mss(S.elapsed(r)) + '</b> 경과 · 현장에 다시 알리고 본사에 지연 경고를 보냈습니다</span></div>';
    }
    return '<div class="countdown" data-testid="delay-countdown"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg><span>지연 경고까지 <b class="num" data-left="' + esc(r.id) + '">' + F.mss(r.deadlineAt - Date.now()) + '</b></span>' +
      '<button type="button" class="btn btn-secondary btn-small" data-act="warp" data-id="' + esc(r.id) + '" title="데모: 기준 시간 3분을 바로 넘깁니다"><svg class="ic" aria-hidden="true"><use href="#i-fwd"/></svg>시간 앞당기기</button></div>';
  }
  function replyHtml(s, r) {
    var say = S.sentenceOf(r) || {};
    var trail = '<li><time>' + F.hms(r.createdAt) + '</time><i></i><span>등록 · ' + esc(r.agent) + ' (' + esc(r.csId) + ')</span></li>' +
      (r.ackAt ? '<li><time>' + F.hms(r.ackAt) + '</time><i></i><span>확인 · ' + esc(S.deviceName(s, r.ackDevice || r.device)) + '</span></li>' : '');
    var first = r.corrections.length ? r.corrections[0].fromLabel : r.result.label;
    var firstAt = r.corrections.length ? null : r.result.at;
    trail += '<li><time>' + (firstAt ? F.hms(firstAt) : '') + '</time><i></i><span>회신 · ' + esc(first) + '</span></li>';
    r.corrections.forEach(function (c) { trail += '<li class="fix"><time>' + F.hms(c.at) + '</time><i></i><span>정정 · ' + esc(c.fromLabel) + ' → ' + esc(c.toLabel) + '</span></li>'; });
    return '<div class="reply">' +
      (say.todo ? '<p class="todo"><svg class="ic" aria-hidden="true"><use href="#i-info"/></svg><span><b>할 일</b> ' + esc(say.todo) + '</span></p>' : '') +
      '<div class="say"><p class="say-label" id="sl-' + esc(r.id) + '">고객에게 보낼 문장 <span class="incl">그대로 복사해 보내세요</span><span class="incl-price" data-testid="say-price">공고 밖 기능 · 380만 원에 포함</span></p>' +
      '<p class="say-text" id="st-' + esc(r.id) + '">' + esc(say.text || '') + '</p>' +
      '<button type="button" class="btn btn-secondary" data-act="copy" data-id="' + esc(r.id) + '" aria-describedby="sl-' + esc(r.id) + '"><svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg><span>' + (copied[r.id] ? '복사됨' : '복사') + '</span></button></div>' +
      '<div class="verdict' + (r.corrections.length ? ' is-fix' : '') + '"><b>' + esc(r.result.label) + '</b><span>현장 메모: ' + (r.result.memo ? esc(r.result.memo) : '<i class="none">없음</i>') + '</span></div>' +
      '<ol class="trail">' + trail + '</ol>' +
      '</div>';
  }

  function tick(now) {
    if (!root) return;
    root.querySelectorAll('[data-left]').forEach(function (b) {
      var r = S.byId(S.get(), b.getAttribute('data-left'));
      if (r) b.textContent = F.mss(r.deadlineAt - now);
    });
    root.querySelectorAll('[data-el]').forEach(function (b) {
      var r = S.byId(S.get(), b.getAttribute('data-el'));
      if (r) b.textContent = F.mss(S.elapsed(r, now));
    });
    S.checkDeadlines();
  }

  // ── 사진 받기 ──
  function pickFiles() { var f = root.querySelector('#f-photo'); if (f) f.click(); }
  function addFiles(files) {
    if (!files.length) return;
    photoError('');
    var imgs = files.filter(function (f) { return /^image\//.test(f.type); });
    var bad = files.length - imgs.length;
    var room = App.photos.MAX - photos.length;
    var msgs = [];
    if (bad) msgs.push('이미지가 아닙니다' + (files.length > 1 ? ' (' + bad + '개 뺌)' : '') + '.');
    if (room <= 0 && imgs.length) { msgs.push('한 요청에 사진은 8장까지입니다.'); photoError(msgs.join(' ')); return; }
    if (imgs.length > room) msgs.push('한 요청에 사진은 8장까지입니다. ' + (imgs.length - room) + '장은 넣지 않았습니다.');
    imgs.slice(0, room).forEach(function (file) {
      var ph = { tmp: true, key: Math.random() };
      photos.push(ph);
      App.photos.shrinkAndStore(file).then(function (rec) {
        var i = photos.indexOf(ph); if (i >= 0) photos[i] = rec; else App.photos.del(rec.id);
        renderPhotos(); renderCheck();
      }, function () {
        photos = photos.filter(function (p) { return p !== ph; });
        photoError('사진을 저장하지 못했습니다. 저장 공간을 확인해 주세요. 쓴 내용은 그대로 있습니다.');
        renderPhotos(); renderCheck();
      });
    });
    photoError(msgs.join(' '));
    renderPhotos(); renderCheck();
  }
  function onPaste(e) {
    if (mode !== 'work' || type !== 'defect') return;
    var cd = e.clipboardData; if (!cd) return;
    var files = [].slice.call(cd.files || []);
    if (!files.length && cd.items) [].slice.call(cd.items).forEach(function (it) { if (it.kind === 'file') { var f = it.getAsFile(); if (f) files.push(f); } });
    if (files.length) { e.preventDefault(); addFiles(files); return; }
    if (e.target && e.target.id === 'cs-paste') photoError('붙여 넣은 내용에 사진이 없습니다. 카톡에서 사진을 「복사」한 뒤 다시 Ctrl+V 하세요.');
  }

  // ── 보내기 ──
  function submit() {
    var m = missing(), busy = photos.some(function (p) { return p.tmp; });
    tried = true; sentMsg = '';
    if (m.length || busy) {
      renderCheck();
      var first = m[0] && m[0][0];
      var target = first === 'photo' ? root.querySelector('#cs-paste') : root.querySelector('[data-f="' + first + '"]');
      if (target) target.focus();
      return;
    }
    var s = S.get();
    if (blocked(s)) { full(); return; }
    var data = { type: type, device: draft.device, csId: csId, agent: draft.agent.trim() };
    if (type === 'defect') {
      data.title = draft.title.trim(); data.symptom = draft.symptom.trim();
      data.photos = photos.map(function (p) { return p.id; });
    } else {
      data.title = '주문 ' + draft.orderNo.trim() + ' 배송 일정';
      data.cust = { name: draft.custName.trim(), phone: draft.custPhone.trim(), orderNo: draft.orderNo.trim(), trackingNo: draft.trackingNo.trim(), trackingDate: draft.trackingDate, promisedDate: draft.promisedDate, inquiry: draft.inquiry.trim() };
    }
    var r;
    try { r = S.createRequest(data); }
    catch (e) {
      // 저장 공간이 차면 보내지 않고 이유를 쓴다. 쓴 내용과 사진은 그대로 둔다
      saveErr = '저장 공간이 부족해 보내지 못했습니다. 입력한 내용은 그대로 있습니다. 브라우저의 오래된 데이터를 지운 뒤 다시 보내 주세요.';
      tried = false; renderCheck();
      var sb = root.querySelector('[data-testid="cs-submit"]'); if (sb) sb.focus();
      return;
    }
    saveErr = '';
    seen[r.id] = '';
    try { sessionStorage.setItem(SS_AGENT, data.agent); } catch (e) { /* */ }
    sentMsg = F.josa(r.no, '을/를') + ' ' + S.deviceName(S.get(), r.device) + '에 보냈습니다 · ' + F.hms(r.createdAt);
    tried = false;
    ['title', 'symptom', 'custName', 'custPhone', 'orderNo', 'trackingNo', 'trackingDate', 'promisedDate', 'inquiry'].forEach(function (k) { draft[k] = ''; });
    photos = [];
    renderFields(); renderPhotos(); renderCheck();
    var focusEl = root.querySelector(type === 'defect' ? '#f-title' : '#f-cname'); if (focusEl) focusEl.focus();
    flash = r.id;
  }
  var flash = null;

  // ── 이벤트 ──
  function onClick(e) {
    var b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (act === 'type') { type = b.getAttribute('data-type'); root.querySelectorAll('[data-act="type"]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); tried = false; renderFields(); renderPhotos(); renderCheck(); }
    if (act === 'pick') pickFiles();
    if (act === 'remove') { photos = photos.filter(function (p) { return p.id !== id; }); App.photos.del(id); photoError(''); renderPhotos(); renderCheck(); var pz = root.querySelector('#cs-paste'); if (pz) pz.focus(); }
    if (act === 'submit') submit();
    if (act === 'warp') S.warp(id);
    if (act === 'toggle') { expanded[id] = !expanded[id]; S.markRead(id); renderList(S.get()); }
    if (act === 'copy') {
      var r = S.byId(S.get(), id), say = r && S.sentenceOf(r);
      if (say) U.copy(say.text).then(function () { copied[id] = true; S.markRead(id); renderList(S.get()); setTimeout(function () { copied[id] = false; renderList(S.get()); }, 2500); });
    }
    if (act === 'show') {
      expanded[id] = true; S.markRead(id); renderList(S.get());
      var card = root.querySelector('[data-testid="cs-request-item"][data-id="' + id + '"]');
      if (card) { card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); var c = card.querySelector('[data-act="copy"]'); if (c) c.focus({ preventScroll: true }); }
      var t = b.closest('.toast'); if (t) t.remove();
    }
    if (act === 'dismiss') { var t2 = b.closest('.toast'); if (t2) t2.remove(); }
    if (act === 'login') login(root.querySelector('#f-login').value);
  }
  function onInput(e) {
    var f = e.target.getAttribute('data-f'); if (!f) return;
    draft[f] = e.target.value;
    saveErr = '';
    if (f === 'agent') { try { sessionStorage.setItem(SS_AGENT, draft.agent); } catch (x) { /* */ } }
    sentMsg = '';
    renderCheck();
  }
  function onChange(e) { if (e.target.getAttribute('data-f') === 'device') { draft.device = e.target.value; renderCheck(); } }
  function onKey(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && mode === 'work' && e.target.closest('.cs-compose')) { e.preventDefault(); submit(); }
  }
  function onSubmit(e) { e.preventDefault(); if (e.target.id === 'cs-login') login(root.querySelector('#f-login').value); }

  // ── 폐기된 ID ──
  function blockedHtml(s) {
    var a = account(s);
    return '<main class="cs-blocked"><div class="blocked-screen" role="alert" data-surface="dark"><svg class="ic-lg" aria-hidden="true"><use href="#i-block"/></svg>' +
      '<b>이 CS ID는 폐기되었습니다</b><span>' + (a && a.revokedAt ? '본사 관리자가 ' + F.when(a.revokedAt) + '에 막았습니다. ' : '') + '보낸 요청과 이력은 회사 시스템에 그대로 남아 있습니다.</span></div>' +
      '<form class="panel cs-login" id="cs-login"><h2>새 CS ID로 로그인</h2><p class="hint">본사 관리자에게 받은 공용 ID를 넣으세요.</p>' +
      '<div class="field"><label for="f-login">공용 ID</label><input id="f-login" class="input" data-key="login" autocomplete="off" placeholder="예: cs-b-01"></div>' +
      '<p class="err" id="e-login" role="alert"></p><button type="submit" class="btn btn-primary">로그인</button></form></main>';
  }
  function login(v) {
    v = (v || '').trim();
    var e = root.querySelector('#e-login');
    if (!v) { if (e) e.textContent = '공용 ID를 넣어 주세요.'; return false; }
    var a = S.csAccount(S.get(), v);
    if (a && a.revokedAt) { if (e) e.textContent = '폐기된 ID입니다. 본사 관리자에게 새 ID를 받으세요.'; return false; }
    csId = v; try { sessionStorage.setItem(SS_ID, v); } catch (x) { /* */ }
    draft.agent = ''; try { sessionStorage.removeItem(SS_AGENT); } catch (x) { /* */ }
    full();
    return true;
  }

  // 둘러보기 도우미가 쓰는 것
  function fillExample() {
    if (mode !== 'work') return false;
    if (type !== 'defect') { var b = root.querySelector('[data-type="defect"]'); if (b) b.click(); }
    if (!draft.agent.trim()) draft.agent = '한지우';
    if (!draft.title.trim()) draft.title = '뚜껑 이음새 갈라짐 — 사용 전';
    if (!draft.symptom.trim()) draft.symptom = '받자마자 뚜껑 이음새가 갈라져 있었다고 합니다. 고객이 카톡으로 사진을 보냈습니다.';
    var dev = S.device(S.get(), 'dev-line-1'); if (dev && !dev.revokedAt) draft.device = 'dev-line-1';
    full();
    var pz = root.querySelector('#cs-paste'); if (pz) { pz.focus(); pz.classList.add('is-ready'); }
    return true;
  }

  App.cs = { mount: mount, fillExample: fillExample, addFiles: function (f) { addFiles(f); }, login: login, rerender: function () { update(S.get()); } };
})();
