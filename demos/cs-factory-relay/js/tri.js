/* 세 화면 함께 보기 (#/): 왼쪽 = 5단계 둘러보기, 오른쪽 = 세 칸. 지금 단계의 칸을 크게, 나머지는 작게 살아 있는 미리보기.
   소리는 이 바깥 화면 하나가 낸다(칸들은 빌려 쓴다). */
(function () {
  'use strict';
  var App = (window.App = window.App || {});
  var S = App.store, F = App.fmt, U = App.ui, esc = F.esc;
  var DEV = 'dev-line-1';

  var STEPS = [
    { n: 1, pane: 'cs', title: '상담원이 보낸다', short: '보낸다' },
    { n: 2, pane: 'factory', title: '현장이 울린다', short: '울린다' },
    { n: 3, pane: 'factory', title: '현장이 판정한다', short: '판정한다' },
    { n: 4, pane: 'cs', title: '상담원이 받는다', short: '받는다' },
    { n: 5, pane: 'admin', title: '본사가 관리한다', short: '관리한다' }
  ];
  var PANES = {
    cs: { label: '상담원 PC', sub: '외주 CS', href: '#/cs' },
    factory: { label: '공장 태블릿', sub: '현장 1번 라인', href: '#/factory/' + DEV },
    admin: { label: '본사 PC', sub: '관리자', href: '#/admin' }
  };
  var root, step = 1, view = null, started = false, base = null, tourReq = null, seenStamps = null, done5 = {}, copyMsg = '', helperMsg = {};

  function frameWin(p) { var f = root.querySelector('iframe[data-pane="' + p + '"]'); try { return f && f.contentWindow; } catch (e) { return null; } }

  function mount(el) {
    root = el;
    App.isTri = true;
    try { step = +sessionStorage.getItem('csfr.step') || 1; started = sessionStorage.getItem('csfr.started') === '1'; } catch (e) { step = 1; }
    var s = S.get();
    base = { n: s.requests.length, ids: s.requests.map(function (r) { return r.id; }) };
    var src = location.href.split('#')[0];
    root.innerHTML = '<div class="tri-app">' +
      '<div class="demo-band" role="note" data-surface="dark">제안용 시제품 · 가짜 데이터로 동작합니다</div>' +
      '<header class="tri-head"><div class="tri-title"><b>외주 CS ↔ 제조 현장 회신</b><span>상담원 · 현장 · 본사 세 화면을 한 PC에서 함께 봅니다</span></div>' +
      '<p class="tri-offer" data-testid="price-line"><b>380만 원(부가세 별도)</b><span aria-hidden="true">·</span><b>착수 후 4주</b><span aria-hidden="true">·</span><b>검수 완료 후 6개월 무상 하자보수</b></p>' +
      '<div class="pane-switch" role="group" aria-label="크게 볼 칸">' + Object.keys(PANES).map(function (p) { return '<button type="button" class="btn btn-secondary" data-act="view" data-pane="' + p + '">' + PANES[p].label + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="btn btn-primary tri-start" data-testid="demo-start" data-act="start"><svg class="ic-md" aria-hidden="true"><use href="#i-snd"/></svg><span>데모 시작 · 소리 켜기</span></button>' +
      '<button type="button" class="btn btn-secondary" data-act="how"><svg class="ic" aria-hidden="true"><use href="#i-doc"/></svg>이렇게 만듭니다</button></header>' +
      '<main class="tri" data-testid="tri-view">' +
      '<nav class="rail" aria-label="둘러보기 5단계"><ol class="steps" id="tri-steps"></ol><div class="rail-foot" id="tri-foot"></div></nav>' +
      Object.keys(PANES).map(function (p) {
        return '<section class="pane pane-' + p + '" data-pane="' + p + '" aria-label="' + PANES[p].label + ' · ' + PANES[p].sub + '">' +
          '<div class="pane-cap"><span class="pane-name"><b>' + PANES[p].label + '</b> ' + PANES[p].sub + '</span><span class="pane-live" id="live-' + p + '"></span>' +
          '<button type="button" class="btn btn-secondary btn-small pane-grow" data-act="view" data-pane="' + p + '" aria-label="' + PANES[p].label + ' 크게 보기" title="크게 보기"><svg class="ic" aria-hidden="true"><use href="#i-expand"/></svg></button>' +
          '<a class="btn btn-secondary btn-small" href="' + PANES[p].href + '" target="_blank" rel="noopener" title="새 탭에서 이 칸만 엽니다. 시제품은 같은 PC 안의 화면끼리만 연결됩니다."><svg class="ic" aria-hidden="true"><use href="#i-ext"/></svg>따로 열기</a></div>' +
          '<iframe data-pane="' + p + '" src="' + esc(src + PANES[p].href) + '" title="' + PANES[p].label + ' 화면"></iframe></section>';
      }).join('') +
      '<p class="tri-note">「따로 열기」는 새 탭에서 한 칸만 엽니다. 시제품은 같은 PC 안의 화면끼리만 연결됩니다. 실제 시스템은 서버를 거쳐 공장 태블릿과 물류처 PC로 갑니다.</p>' +
      '</main><div id="tri-how"></div>' +
      '<div class="callout" id="tri-callout" aria-hidden="true" hidden><span class="co-ring"></span><span class="co-tip"><span class="co-num"></span><span class="co-text"></span></span></div></div>';
    root.addEventListener('click', onClick);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && root.querySelector('.how-layer')) closeHow(); });
    App.sound.onChange(function () { renderHead(); ['factory'].forEach(function (p) { var w = frameWin(p); try { if (w && w.App && w.App.factory) w.App.factory.rerender(); } catch (x) { /* */ } }); });
    S.subscribe(onState);
    U.onTick(function () { S.checkDeadlines(); renderLive(S.get()); placeCallout(); });
    watchFrames();
    renderSteps(); renderHead(); onState(S.get());
  }

  function setStep(n, auto) {
    if (n < 1 || n > 5) return;
    if (auto && n <= step) return;
    step = n; view = null;
    try { sessionStorage.setItem('csfr.step', String(step)); } catch (e) { /* */ }
    renderSteps();
    if (n === 5) { var w = frameWin('admin'); try { if (w && w.App.admin) w.App.admin.scrollTo('top'); } catch (e) { /* */ } }
  }
  function activePane() { return view || STEPS[step - 1].pane; }

  function stepBody(n, s) {
    var b = '';
    if (n === 1) {
      b = '<p>고객이 카톡으로 보낸 사진을 상담원이 붙여 넣고 현장에 보냅니다.</p>' +
        '<ol class="todo-list"><li>아래 버튼으로 예시 문의를 넣고 예시 사진을 복사합니다.</li><li>상담원 칸의 사진 칸을 누르고 <kbd class="kbd">Ctrl</kbd>+<kbd class="kbd">V</kbd>.</li><li>「현장에 보내기」.</li></ol>' +
        '<button type="button" class="btn btn-secondary btn-block" data-act="example"><svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg>예시 문의 넣고 사진 복사</button>' +
        (copyMsg ? '<p class="helper-msg" role="status">' + esc(copyMsg) + '</p>' : '');
    }
    if (n === 2) b = '<p>1초 안에 현장 칸 위가 노랗게 바뀌고 소리가 반복됩니다. 카드의 가장 큰 숫자는 <b>경과 시간</b>, 아래는 <b>지연 경고까지 남은 시간</b>입니다.</p><p>현장 칸의 「확인 · 소리 끄기」를 누르세요.</p>';
    if (n === 3) b = '<p>사진을 눌러 크게 보고, 결과 하나와 한 줄 메모를 고른 뒤 「회신 보내기」.</p><p class="small">결과는 확인을 누른 뒤에만 나옵니다. 잘못 누르면 「지난 이력」에서 정정합니다.</p>';
    if (n === 4) b = '<p>상담원 칸에 알림 · 차임 · 안 읽음 숫자가 뜹니다. 카드 맨 위 <b>고객에게 보낼 문장</b>을 「복사」하면 끝입니다.</p><p class="small">상담원은 판정을 해석하지 않고 문장을 그대로 전합니다.</p>';
    if (n === 5) {
      var items = [
        { k: 'delay', t: '미응답 → 지연 경고', d: '요청 하나를 더 보내고 3분을 앞당깁니다. 현장이 다시 울리고 본사 맨 위에 경고가 뜹니다.', btn: '지연 상황 만들기', act: 'delay' },
        { k: 'revoke', t: '옛 업체 CS ID 폐기', d: '본사 칸 「접속 관리」에서 지금 ID의 「폐기」. 상담원 칸이 1초 안에 막힙니다.', btn: '그 자리 보기', act: 'goAccess' },
        { k: 'issue', t: '새 업체 CS ID 발급', d: '「새 CS ID 발급」 뒤 상담원 칸을 새 ID로 엽니다. 이력은 옛 상담원 이름 그대로입니다.', btn: '새 ID로 상담원 칸 열기', act: 'relogin' },
        { k: 'purge', t: '30일 정리', d: '표 아래 「30일 뒤로 앞당기기」. 고객 성함·연락처가 「정리됨」으로 바뀝니다.', btn: '그 자리 보기', act: 'goHistory' },
        { k: 'csv', t: 'CSV 내려받기', d: '검색 결과 그대로, 한글 열 이름으로 내려받습니다.', btn: null }
      ];
      b = '<ul class="check5">' + items.map(function (it) {
        var ok = !!done5[it.k];
        return '<li class="' + (ok ? 'is-done' : '') + '"><span class="ck" aria-hidden="true">' + (ok ? '<svg class="ic"><use href="#i-check"/></svg>' : '') + '</span><div><b>' + it.t + (ok ? ' <span class="visually-hidden">완료</span>' : '') + '</b><span>' + it.d + '</span>' +
          (it.btn ? '<button type="button" class="linklike" data-act="' + it.act + '">' + it.btn + '</button>' : '') +
          (helperMsg[it.k] ? '<em class="helper-msg">' + esc(helperMsg[it.k]) + '</em>' : '') + '</div></li>';
      }).join('') + '</ul>';
    }
    return b;
  }
  function renderSteps() {
    var s = S.get();
    root.querySelector('.tri').setAttribute('data-active', activePane());
    root.querySelectorAll('.pane').forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-pane') === activePane()); p.classList.toggle('is-step', p.getAttribute('data-pane') === STEPS[step - 1].pane); });
    root.querySelector('#tri-steps').innerHTML = STEPS.map(function (st) {
      var cur = st.n === step, past = st.n < step;
      return '<li class="step' + (cur ? ' is-current' : '') + (past ? ' is-past' : '') + '" data-testid="tour-step" data-step="' + st.n + '"' + (cur ? ' aria-current="step"' : '') + '>' +
        '<button type="button" class="step-btn" data-act="step" data-n="' + st.n + '"><span class="num">' + (past ? '<svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>' : st.n) + '</span><span class="st-title">' + st.title + '</span><span class="st-pane">' + PANES[st.pane].label + '</span></button>' +
        (cur ? '<div class="step-body">' + stepBody(st.n, s) + '</div>' : '') + '</li>';
    }).join('');
    root.querySelector('#tri-foot').innerHTML =
      '<button type="button" class="btn btn-secondary" data-act="prev"' + (step === 1 ? ' disabled' : '') + '><svg class="ic" aria-hidden="true"><use href="#i-left"/></svg>이전</button>' +
      (step < 5 ? '<button type="button" class="btn btn-secondary" data-act="next">다음<svg class="ic" aria-hidden="true"><use href="#i-right"/></svg></button>' :
        '<button type="button" class="btn btn-primary" data-act="how">이렇게 만듭니다</button>');
    renderLive(s);
    placeCallout();
  }
  function renderHead() {
    var b = root.querySelector('[data-testid="demo-start"]');
    var on = App.sound.isOn();
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('span').textContent = on ? '소리 켜짐 · 데모 진행 중' : '데모 시작 · 소리 켜기';
  }
  function renderLive(s) {
    var open = S.openFor(s, DEV), ringing = S.alarmNeeded(s, DEV), d = S.device(s, DEV);
    var unread = s.requests.filter(function (r) { return r.csUnread; }).length;
    var late = s.requests.filter(S.isOverdue).length;
    var set = function (p, html) { var el = root.querySelector('#live-' + p); if (el && el.innerHTML !== html) el.innerHTML = html; };
    set('cs', unread ? '<span class="chip done">새 회신 ' + unread + '</span>' : '<span class="live-txt">보낸 요청 ' + s.requests.length + '건</span>');
    set('factory', !d || d.revokedAt ? '<span class="chip revoked">폐기됨</span>' : ringing ? '<span class="chip delayed">경보 중 · 대기 ' + open.length + '건</span>' : open.length ? '<span class="chip ack">확인 · 대기 ' + open.length + '건</span>' : '<span class="live-txt">대기 중</span>');
    set('admin', late ? '<span class="chip delayed">지연 경고 ' + late + '건</span>' : '<span class="live-txt">이력 ' + s.requests.length + '건</span>');
    document.title = (unread ? '(' + unread + ') ' : '') + '외주 CS ↔ 제조 현장 회신 · 시제품';
  }

  function stampOf(r) { return r.result ? r.result.at + ':' + r.corrections.length : ''; }
  function onState(s) {
    // 소리: 현장 1번 라인 경보 + 상담원 차임
    App.sound.setAlarm(S.alarmNeeded(s, DEV));
    if (!seenStamps) { seenStamps = {}; s.requests.forEach(function (r) { seenStamps[r.id] = stampOf(r); }); }
    else s.requests.forEach(function (r) { var st = stampOf(r); if (r.id in seenStamps && st && st !== seenStamps[r.id] && r.csUnread) App.sound.chime(); seenStamps[r.id] = st; });
    // 둘러보기 자동 진행
    var fresh = s.requests.filter(function (r) { return base.ids.indexOf(r.id) < 0 && r.device === DEV && !r.demoDelay; });
    if (fresh.length) {
      var r = tourReq ? S.byId(s, tourReq) : null;
      if (!r) { r = fresh[fresh.length - 1]; tourReq = r.id; }
      if (step === 1) setStep(2, true);
      if (step === 2 && r.status !== 'pending') setStep(3, true);
      if (step === 3 && r.status === 'done') setStep(4, true);
      if (step === 4 && r.csReadAt) setStep(5, true);
    }
    var prev = JSON.stringify(done5);
    if (s.requests.some(function (x) { return x.overdueAt && x.createdAt > s.createdAt; }) || s.requests.some(function (x) { return x.demoDelay && x.overdueAt; })) done5.delay = true;
    if (s.csIds.some(function (a) { return a.revokedAt && a.revokedAt > (s.createdAt + 1000); })) done5.revoke = true;
    if (s.csIds.some(function (a) { return a.issuedAt > s.createdAt; })) done5.issue = true;
    if (s.purges.length) done5.purge = true;
    if (s.exports.length) done5.csv = true;
    if (step === 5 && JSON.stringify(done5) !== prev) renderSteps();
    renderLive(s);
    setTimeout(placeCallout, 60);
  }

  // ── 말풍선: 다음에 누를 버튼을 고리로 감싸고, 옆(가리지 않는 쪽)에 할 일을 적는다 ──
  var placing = false, lastKey = null;
  function coTarget() {
    if (!started || root.querySelector('.how-layer')) return null;
    var w, doc, el;
    if (step === 1) {
      w = frameWin('cs'); doc = w && w.document; if (!doc) return null;
      var ready = doc.querySelector('.photo-item:not(.is-busy)'), busy = doc.querySelector('.photo-item.is-busy');
      if (busy) return null;
      if (ready) return { pane: 'cs', el: doc.querySelector('[data-testid="cs-submit"]'), text: '「현장에 보내기」를 누르세요' };
      return { pane: 'cs', el: doc.querySelector('#cs-paste'), text: copyMsg ? '여기를 누르고 Ctrl+V' : '왼쪽 「예시 문의 넣고 사진 복사」 다음, 여기에 Ctrl+V' };
    }
    if (step === 2) { w = frameWin('factory'); doc = w && w.document; return doc ? { pane: 'factory', el: doc.querySelector('[data-testid="factory-ack"]'), text: '「확인」으로 소리를 끕니다' } : null; }
    if (step === 3) {
      w = frameWin('factory'); doc = w && w.document; if (!doc) return null;
      if (doc.querySelector('[data-testid="factory-ack"]')) return { pane: 'factory', el: doc.querySelector('[data-testid="factory-ack"]'), text: '먼저 「확인」' };
      var picked = doc.querySelector('[data-testid="factory-result-btn"][aria-pressed="true"]');
      if (!picked) return { pane: 'factory', el: doc.querySelector('.fx-detail .results') || doc.querySelector('[data-testid="factory-result-btn"]'), text: '결과 하나를 고르세요' };
      return { pane: 'factory', el: doc.querySelector('[data-testid="factory-send"]'), text: '메모를 적고 「회신 보내기」' };
    }
    if (step === 4 && tourReq) {
      w = frameWin('cs'); doc = w && w.document; if (!doc) return null;
      var card = doc.querySelector('[data-testid="cs-request-item"][data-id="' + tourReq + '"]');
      if (!card) return null;
      el = card.querySelector('[data-act="copy"]');
      return el ? { pane: 'cs', el: el, text: '「복사」해서 고객에게 그대로 보냅니다' } : { pane: 'cs', el: card.querySelector('.req-line'), text: '눌러서 회신을 펼칩니다' };
    }
    return null;
  }
  function placeCallout() {
    if (placing) return; placing = true;
    requestAnimationFrame(function () { placing = false; doPlace(); });
  }
  function doPlace() {
    var co = root.querySelector('#tri-callout'); if (!co) return;
    var t = null;
    try { t = coTarget(); } catch (e) { t = null; }
    var frame = t && root.querySelector('iframe[data-pane="' + t.pane + '"]');
    var fr = frame && frame.getBoundingClientRect();
    var er = t && t.el && t.el.getBoundingClientRect();
    if (!t || !fr || !fr.width || !er || !er.width) { co.hidden = true; return; }
    // 가리킬 버튼이 바뀌었는데 칸 밖(아래)에 있으면 한 번만 칸 안으로 데려온다(사용자가 스크롤하는 것과 다투지 않게)
    var key = step + ':' + (t.el.getAttribute('data-testid') || t.el.id || t.el.className);
    if (key !== lastKey) {
      lastKey = key;
      if (er.top < 0 || er.bottom > fr.height) { t.el.scrollIntoView({ block: 'center', inline: 'nearest' }); placeCallout(); return; }
    }
    // 칸 안 좌표 → 바깥 화면 좌표. 칸 밖으로 잘린 부분은 버린다
    var x1 = Math.max(fr.left, fr.left + er.left), y1 = Math.max(fr.top, fr.top + er.top);
    var x2 = Math.min(fr.right, fr.left + er.right), y2 = Math.min(fr.bottom, fr.top + er.bottom);
    if (x2 - x1 < 8 || y2 - y1 < 8) { co.hidden = true; return; }
    co.hidden = false;
    var pad = 4, gap = 12, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var ring = co.querySelector('.co-ring'), tip = co.querySelector('.co-tip');
    ring.style.left = (x1 - pad) + 'px'; ring.style.top = (y1 - pad) + 'px';
    ring.style.width = (x2 - x1 + pad * 2) + 'px'; ring.style.height = (y2 - y1 + pad * 2) + 'px';
    co.querySelector('.co-num').textContent = String(step);
    co.querySelector('.co-text').textContent = t.text;
    tip.style.maxWidth = Math.max(160, Math.min(320, vw - 16)) + 'px';
    var tw = tip.offsetWidth, th = tip.offsetHeight, tx, ty, side;
    // 오른쪽 → 왼쪽 → 위 → 아래 순서로, 대상과 겹치지 않고 화면 안에 들어가는 자리
    if (x2 + pad + gap + tw <= vw - 8) { side = 'right'; tx = x2 + pad + gap; ty = (y1 + y2) / 2 - th / 2; }
    else if (x1 - pad - gap - tw >= 8) { side = 'left'; tx = x1 - pad - gap - tw; ty = (y1 + y2) / 2 - th / 2; }
    else if (y2 + pad + gap + th <= Math.min(vh, fr.bottom) - 8) { side = 'bottom'; ty = y2 + pad + gap; tx = x1; }
    else { side = 'top'; ty = y1 - pad - gap - th; tx = x1; }
    tx = Math.max(8, Math.min(tx, vw - tw - 8)); ty = Math.max(8, Math.min(ty, vh - th - 8));
    tip.style.left = tx + 'px'; tip.style.top = ty + 'px';
    tip.setAttribute('data-side', side);
  }
  function watchFrames() {
    root.querySelectorAll('iframe').forEach(function (f) {
      f.addEventListener('load', function () {
        try {
          f.contentWindow.addEventListener('scroll', placeCallout, true);
          f.contentWindow.addEventListener('resize', placeCallout);
          f.contentDocument.addEventListener('click', function () { setTimeout(placeCallout, 50); }, true);
          f.contentDocument.addEventListener('input', placeCallout, true);
        } catch (e) { /* 같은 출처가 아니면 말풍선 없이 */ }
      });
    });
    window.addEventListener('resize', placeCallout);
  }

  // ── 도우미 ──
  function example() {
    var w = frameWin('cs');
    try { if (w && w.App && w.App.cs) w.App.cs.fillExample(); } catch (e) { /* */ }
    view = 'cs'; renderSteps();
    App.photos.exampleBlob(1, 2400, 1800, 'image/png').then(function (blob) {
      var done = function (m) { copyMsg = m; renderSteps(); };
      if (navigator.clipboard && window.ClipboardItem && window.isSecureContext) {
        navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(function () {
          done('복사했습니다 (' + F.mb(blob.size) + '). 상담원 칸의 사진 칸을 누르고 Ctrl+V 하세요.');
        }, function () { direct(blob, w, done); });
      } else direct(blob, w, done);
    });
  }
  function direct(blob, w, done) {
    try {
      var file = new File([blob], '예시사진.png', { type: 'image/png' });
      w.App.cs.addFiles([file]);
      done('이 브라우저가 사진 복사를 막아 예시 사진을 바로 넣었습니다. 「현장에 보내기」를 누르세요.');
    } catch (e) { done('사진을 복사하지 못했습니다. 상담원 칸의 「파일 선택」을 쓰세요.'); }
  }
  function makeDelay() {
    var s = S.get();
    var d = S.device(s, DEV);
    if (!d || d.revokedAt) { helperMsg.delay = '현장 1번 라인 주소가 폐기되어 만들 수 없습니다.'; renderSteps(); return; }
    var acc = s.csIds.filter(function (a) { return !a.revokedAt; })[0];
    var r = S.createRequest({ type: 'delivery', device: DEV, csId: acc ? acc.id : 'cs-a-01', agent: '오세린', title: '주문 20261203-00417 배송 일정',
      cust: { name: '정하윤', phone: '010-0000-1175', orderNo: '20261203-00417', trackingNo: '', trackingDate: '', promisedDate: F.ymd(Date.now()), inquiry: '오늘 도착 안내를 받았는데 출고 문자가 없다고 합니다.' } });
    S.update(function (st) { var x = S.byId(st, r.id); if (x) x.demoDelay = true; });
    S.warp(r.id);
    helperMsg.delay = F.josa(r.no, '을/를') + ' 보내고 3분을 앞당겼습니다. 현장 칸의 「확인」을 누르면 소리가 멈춥니다.';
    view = 'admin'; renderSteps();
    var aw = frameWin('admin'); try { aw.App.admin.scrollTo('top'); } catch (e) { /* */ }
  }
  function relogin() {
    var s = S.get();
    var fresh = s.csIds.filter(function (a) { return !a.revokedAt && a.issuedAt > s.createdAt; }).sort(function (a, b) { return b.issuedAt - a.issuedAt; })[0];
    if (!fresh) { helperMsg.issue = '먼저 본사 칸에서 「새 CS ID 발급」을 누르세요.'; goAdmin('ad-access'); renderSteps(); return; }
    var w = frameWin('cs');
    try { w.sessionStorage.setItem('csfr.csId', fresh.id); w.App.cs.login(fresh.id); } catch (e) { /* */ }
    helperMsg.issue = '상담원 칸을 ' + fresh.id + '로 열었습니다.';
    view = 'cs'; renderSteps();
  }
  function goAdmin(id) { view = 'admin'; renderSteps(); var w = frameWin('admin'); try { w.App.admin.scrollTo(id); } catch (e) { /* */ } }

  function onClick(e) {
    var b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
    var act = b.getAttribute('data-act');
    if (act === 'start') {
      started = true;
      try { sessionStorage.setItem('csfr.started', '1'); } catch (x) { /* */ }
      App.sound.unlock().then(function () { App.sound.keepAwake(); renderHead(); });
      setStep(1); renderHead();
    }
    if (act === 'step') setStep(+b.getAttribute('data-n'));
    if (act === 'next') setStep(step + 1);
    if (act === 'prev') setStep(step - 1);
    if (act === 'view') { view = b.getAttribute('data-pane'); renderSteps(); }
    if (act === 'example') example();
    if (act === 'delay') makeDelay();
    if (act === 'goAccess') goAdmin('ad-access');
    if (act === 'goHistory') goAdmin('ad-foot');
    if (act === 'relogin') relogin();
    if (act === 'how') openHow();
    if (act === 'closeHow') closeHow();
  }

  // ── 이렇게 만듭니다 ──
  var howFrom = null;
  function openHow() {
    howFrom = document.activeElement;
    var rows = [
      ['총 제안 금액과 개발 일정', '380만 원(부가세 별도), 착수 후 4주. 1주차 화면·데이터 확정 / 2~3주차 개발 / 4주차 현장 시범 운영·수정·인계.', '①~⑤ 전체'],
      ['실시간 알림과 반복 소리 — 방법과 이유', 'WebSocket으로 1초 안에 현장 기기로 보내고, Web Audio로 소리 파일 없이 「확인」까지 반복합니다.', '② 현장이 울린다'],
      ['완료 기준', '실제 현장 기기 2대 이상과 외주 CS 계정으로 하루 시범 운영해 요청이 모두 전달·회신되면 검수 완료로 봅니다.', '①~④ 한 바퀴'],
      ['무상 하자보수 의견', '검수 완료 후 6개월 무상 하자보수(납품 기능이 설명과 다르게 동작하거나 오류가 나는 경우). 소리·실시간 알림은 브라우저 업데이트 영향을 받을 수 있어 짧은 기간보다 6개월이 안전합니다.', '② 소리 · ⑤ 지연 경고'],
      ['비용을 낮추면서 필수 과업을 모두 만드는 방법', '앱 대신 웹 하나로 세 화면을 만들고 로그인·권한·실시간 전송을 같이 씁니다. 사진은 올리기 전에 줄여 저장 비용을 낮추고(방금 본 사진 옆 「원래 크기 → 줄인 크기」), 서버는 소규모 클라우드 1대로 시작합니다(월 수만 원 수준). 공고 밖 기능은 「고객에게 보낼 문장」 하나뿐이며 380만 원에 포함됩니다. 시스템과 데이터는 귀사 명의 계정에 두어, 외주 CS 업체가 바뀌어도 계정 권한만 바꾸면 됩니다.', '① 사진 줄이기 · ④ 고객 문장 · ⑤ 업체 교체'],
      ['비슷한 시스템 경험', '매장용 주문 접수 프로그램(실시간 주문 표시, 반복 소리 알림, 처리 상태 회신)과 운영자 관리 화면을 직접 만들어 운영 중입니다.', '②·③ 현장 화면']
    ];
    root.querySelector('#tri-how').innerHTML = '<div class="how-layer" data-act="closeHowBg"><aside class="how" role="dialog" aria-modal="true" aria-labelledby="how-h">' +
      '<div class="how-head"><h2 id="how-h">이렇게 만듭니다</h2><button type="button" class="btn btn-secondary" data-act="closeHow"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>닫기</button></div>' +
      '<p class="how-lead"><b>시제품은 같은 PC 안의 화면끼리만 연결됩니다.</b> 실제 시스템은 서버를 거쳐 공장 태블릿과 물류처 PC로 갑니다.</p>' +
      '<dl class="how-list">' +
      '<div><dt>실시간</dt><dd>WebSocket으로 새 요청을 1초 안에 현장 기기로 보냅니다. 서버는 소규모 클라우드 1대로 시작합니다(월 수만 원 수준). 시스템과 데이터는 귀사 명의 계정에 둡니다.</dd></div>' +
      '<div><dt>끊겼을 때</dt><dd>연결이 끊기면 자동으로 다시 연결하고, 다시 붙은 순간 놓친 요청을 한꺼번에 받아 빠지는 건이 없게 합니다. 등록·회신도 서버가 받았다고 답할 때까지 기기에 잡아 두고 다시 보냅니다.</dd></div>' +
      '<div><dt>왜 WebSocket인가</dt><dd>1초 안 표시를 지키려면 서버가 먼저 밀어 줘야 합니다. 몇 초마다 묻는 방식은 늦거나 서버 부담이 큽니다. 휴대폰 푸시는 앱 설치가 필요해 공고 범위 밖입니다. 별도 앱 없이 웹만으로 태블릿과 PC를 모두 지원해 개발비를 줄였습니다.</dd></div>' +
      '<div><dt>반복 소리</dt><dd>Web Audio로 소리 파일 없이 경보음을 만들어 「확인」까지 반복합니다. 근무 시작 때 「소리 켜기」 한 번, 화면 꺼짐 방지(Wake Lock)를 켭니다.</dd></div>' +
      '</dl>' +
      '<h3>공고 검토 항목 6개</h3><ol class="how-six">' + rows.map(function (r) { return '<li><b>' + r[0] + '</b><span>' + r[1] + '</span><em>방금 본 곳: ' + r[2] + '</em></li>'; }).join('') + '</ol>' +
      '<p class="how-end">고객에게 보낼 문장과 결과 버튼 문구는 1주차에 귀사와 확정합니다. 요청서의 현장 화면 캡처를 받으면 1주차에 이 시제품을 거기에 맞춥니다.</p>' +
      '<h3>미팅에서 확인할 것</h3><ul class="how-ask">' +
      '<li>기준 시간 값, 그리고 \'응답\'이 「확인」인지 회신인지</li>' +
      '<li>여러 건이 몰렸을 때 「확인」 한 번으로 모두 확인해도 되는지</li>' +
      '<li>결과 버튼의 실제 용어, 고객에게 보낼 문장을 누가 승인하는지</li>' +
      '<li>송장·라벨 사진 속 개인정보를 30일 정리 때 함께 지울지</li>' +
      '<li>현장 기기 수와 장소, 근무 시간 밖 요청 처리</li></ul>' +
      '</aside></div>';
    root.querySelector('.how [data-act="closeHow"]').focus();
    placeCallout();
  }
  function closeHow() { root.querySelector('#tri-how').innerHTML = ''; if (howFrom && howFrom.focus) howFrom.focus(); placeCallout(); }
  document.addEventListener('click', function (e) { if (e.target.classList && e.target.classList.contains('how-layer')) closeHow(); });

  App.tri = { mount: mount };
})();
