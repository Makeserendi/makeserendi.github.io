/* 첫 화면 #/ — 맨 위 QR 줄 + 왼쪽 단계 레일(둘러보기) + 학부모 휴대폰 칸 + 총판 관리자 칸 + 끝 카드(이렇게 만듭니다) */
(function () {
  'use strict';
  var App = window.App, S = App.store, U = App.ui, esc = U.esc;
  var TKEY = S.PREFIX + 'tour';
  var STEPS = [
    { n: 1, title: '학원 하나 등록', sub: '링크 · QR 안내문 · 지정 교재 · 집계 줄이 생긴다', pane: 'admin' },
    { n: 2, title: '학부모가 찍고 · 고르고 · 결제', sub: '그 반 교재만 담고 확인 문자를 받는다', pane: 'parent' },
    { n: 3, title: '배부 명단 · 학원으로 발송', sub: '「학원으로 발송」이 휴대폰에 바로 보인다', pane: 'admin' },
    { n: 4, title: '링크를 잃어도 다시 찾기', sub: '이름 · 연락처 · 인증번호로 내 주문만', pane: 'parent' }
  ];
  var tour = null, root = null, narrowPane = 'parent';

  function loadTour() { try { return JSON.parse(localStorage.getItem(TKEY) || 'null') || blank(); } catch (e) { return blank(); } }
  function blank() { return { on: false, step: 0, code: null, url: null, name: null, order: null, scanned: false, picked: false, paid: false, shipped: false, roster: false, found: false }; }
  function save() { localStorage.setItem(TKEY, JSON.stringify(tour)); }
  function frame(which) { return document.querySelector('iframe[name="pane-' + which + '"]'); }
  function post(which, msg) { var f = frame(which); if (f && f.contentWindow) { msg.hb = true; f.contentWindow.postMessage(msg, '*'); } }
  function goPane(which, hash) { post(which, { type: 'go', hash: hash + (hash.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now().toString(36) }); }
  function shopHash() { if (!tour.code) return '#/a/haneul'; var u = tour.url || ''; var i = u.indexOf('#'); return i >= 0 ? u.slice(i) : '#/a/' + tour.code; }

  function heroQr() {
    var url = U.base() + '#/a/haneul';
    return '<section class="hero" data-testid="hero-qr" aria-labelledby="hero-say">' +
      '<figure class="hero-sheet"><figcaption class="sheet-cap">학원이 나눠 줄 QR 안내문 <span>인쇄물 · A4</span></figcaption>' +
      '<div class="qr-card a4"><p class="qr-kicker">교재 주문 안내</p><p class="qr-who">하늘학원(가상)</p>' +
      '<div class="qr-box">' + App.qr.svg(url, '하늘학원(가상) 주문 화면 QR') + '</div>' +
      '<p class="qr-say" id="hero-say">휴대폰 카메라로 찍어 보세요.<br>하늘학원(가상) 주문 화면이 열립니다.</p>' +
      '<p class="qr-url num" data-testid="hero-qr-url">' + esc(url.replace(/^https?:\/\//, '')) + '</p>' +
      '<ol class="a4-steps"><li><b class="num">1</b>학년 · 강좌</li><li><b class="num">2</b>지정 교재 담기</li><li><b class="num">3</b>결제 · 학원 수령</li></ol>' +
      '<p class="qr-seller">판매: ' + esc(App.SELLER) + '</p></div></figure>' +
      '<div class="hero-pitch"><p class="eyebrow">학원별 QR · 링크 교재 주문몰 · 제안용 시제품</p>' +
      '<h1>학원 하나 등록하면 끝.</h1>' +
      '<p class="lead">총판이 학원 이름과 지역만 넣으면 전용 링크, 인쇄할 QR 안내문, 지정 교재, 집계 줄이 한 번에 생깁니다. 학부모는 그 QR로 들어와 그 반 교재만 주문합니다.</p>' +
      '<div class="row"><button type="button" class="btn btn-primary btn-hero" data-testid="tour-start" data-act="tour-start">▶ 1분 둘러보기 · 학원 등록부터</button>' +
      '<a class="btn btn-secondary btn-hero btn-figures" href="#review-map" data-act="to-review"><span class="num">45일 · 480만 원(부가세 별도)</span> 이렇게 만듭니다 ›</a></div>' +
      '<p class="device-note" data-testid="device-note">휴대폰에서 한 주문은 그 휴대폰에만 남습니다(시제품은 서버가 없어서). 실제 서비스에서는 바로 총판 관리자 화면에 들어옵니다.</p></div></section>';
  }
  function rail() {
    var h = '<nav class="rail" aria-label="둘러보기 단계"><p class="rail-kicker">' + (tour.on ? '둘러보기 · 직접 눌러 보세요' : '1분 둘러보기 순서') + '</p><ol class="rail-list">';
    STEPS.forEach(function (s) {
      var active = tour.on && tour.step === s.n, done = doneOf(s.n);
      h += '<li class="rail-item' + (active ? ' is-active' : '') + (done ? ' is-done' : '') + '" data-testid="tour-step" data-step="' + s.n + '">' +
        '<button type="button" class="rail-btn" data-act="step" data-n="' + s.n + '"' + (active ? ' aria-current="step"' : '') + '><span class="rail-n num" aria-hidden="true">' + (done ? '✓' : s.n) + '</span>' +
        '<span class="rail-t"><b>' + s.title + '</b>' + (tour.on && !active ? '' : '<span>' + s.sub + '</span>') + '</span></button>' +
        (active ? detail(s.n) : '') + '</li>';
    });
    h += '</ol>' + (tour.on ? '<button type="button" class="btn btn-ghost rail-end" data-act="tour-stop">둘러보기 그만두기</button>' : '<button type="button" class="btn btn-secondary rail-go" data-act="tour-start">▶ 둘러보기 시작</button>') + '</nav>';
    return h;
  }
  function doneOf(n) { return n === 1 ? !!tour.code : n === 2 ? tour.paid : n === 3 ? tour.shipped : tour.found; }
  function tick(on, text) { return '<li class="' + (on ? 'is-on' : '') + '"><span aria-hidden="true">' + (on ? '✓' : '○') + '</span>' + text + (on ? '<span class="sr-only"> (했음)</span>' : '') + '</li>'; }
  function detail(n) {
    var body = '', next = '';
    if (n === 1) {
      body = tour.code ? '<p><b>' + esc(tour.name) + '</b> 등록 끝. 관리자 칸에 전용 링크 · 인쇄할 QR 안내문 · 지정 교재(하늘학원 복사) · 빈 집계 줄이 생겼고, 휴대폰 칸은 새 학원 화면으로 바뀌었습니다.</p><p class="rail-tip">관리자 칸의 QR을 휴대폰으로 찍어도 같은 화면이 열립니다.</p>'
        : '<p>관리자 칸에서 학원 이름 · 지역을 넣고 <b>「등록하고 QR 만들기」</b>를 누르세요. 지정 교재는 하늘학원 것을 복사합니다.</p>';
      next = tour.code ? 2 : 0;
    } else if (n === 2) {
      body = '<p>휴대폰 칸에서 강좌를 고르고 <b>「모두 담기」</b> → 주문서 → 결제(데모). 「자동 채움」 한 번이면 주문서까지 채워집니다.</p><ul class="ticks">' +
        tick(tour.picked, '그 반 교재 담기 · 주문서') + tick(tour.paid, '결제 · 확인 문자') + '</ul>';
      next = tour.paid ? 3 : 0;
    } else if (n === 3) {
      body = '<p>관리자 칸 배부 명단에 방금 주문이 들어왔습니다. <b>「발송 전 ' + (tour.order ? '1' : 'n') + '건 학원으로 발송」</b>을 누르면 휴대폰 칸 주문 상태가 1초 안에 바뀝니다.</p><ul class="ticks">' +
        tick(tour.roster, '학원별 배부 명단') + tick(tour.shipped, '학원으로 발송') + '</ul>';
      next = tour.shipped ? 4 : 0;
    } else {
      body = '<p>문자 링크를 잃어버렸다고 해 봅시다. 휴대폰 칸에서 이름 · 연락처 → <b>인증번호 받기</b> → 6자리를 넣고 찾기. 이름 · 연락처만으로는 열리지 않습니다.</p>';
      next = tour.found ? 5 : 0;
    }
    return '<div class="rail-detail" aria-live="polite">' + body +
      '<div class="rail-actions"><button type="button" class="btn btn-secondary" data-testid="tour-autofill" data-act="autofill">자동 채움</button>' +
      (next === 5 ? '<button type="button" class="btn btn-primary" data-testid="tour-next" data-act="to-review">끝 · 이렇게 만듭니다 ›</button>' : next ? '<button type="button" class="btn btn-primary" data-testid="tour-next" data-act="step" data-n="' + next + '">다음 ›</button>' : '') + '</div></div>';
  }
  function panes() {
    return '<div class="pane-bar"><p class="pane-now">' + (narrowPane === 'parent' ? '학부모 휴대폰 화면' : '총판 관리자 화면') + '</p><button type="button" class="btn btn-secondary" data-testid="pane-switch" data-act="switch">' + (narrowPane === 'parent' ? '관리자 화면 보기' : '학부모 화면 보기') + '</button></div>' +
      '<div class="pane pane-parent' + (narrowPane === 'parent' ? ' is-shown' : '') + (focusPane() === 'parent' ? ' is-here' : '') + '" data-testid="pane-parent"><p class="pane-label">학부모 휴대폰 <span>QR · 문자 링크로 들어온 화면</span></p>' +
      '<div class="phone-frame"><iframe name="pane-parent" title="학부모 화면" src="' + esc(U.base() + '#/a/haneul') + '"></iframe></div></div>' +
      '<div class="pane pane-admin' + (narrowPane === 'admin' ? ' is-shown' : '') + (focusPane() === 'admin' ? ' is-here' : '') + '" data-testid="pane-admin"><p class="pane-label">총판 관리자 PC <span>' + esc(App.SELLER) + '</span></p>' +
      '<div class="desk-frame"><iframe name="pane-admin" title="총판 관리자 화면" src="' + esc(U.base() + '#/admin') + '"></iframe></div></div>';
  }
  function focusPane() { if (!tour.on) return ''; return STEPS[tour.step - 1] ? STEPS[tour.step - 1].pane : ''; }
  function review() {
    return '<section class="review" id="review-map" data-testid="review-map" tabindex="-1" aria-labelledby="h-review">' +
      '<header class="review-head"><p class="eyebrow">공고 검토 항목 4가지에 대한 답</p><h2 id="h-review">이렇게 만듭니다</h2></header>' +
      '<ol class="review-items">' +
      item('구현할 방식(솔루션 활용 또는 직접 제작)과 그 이유', '직접 제작합니다. 이 몰의 기본 단위는 상품이 아니라 학원입니다. 학원 1곳 등록이 링크 · QR · 강좌별 교재 지정 · 집계를 한꺼번에 만들어야 100곳 넘게 늘어도 손이 덜 갑니다.',
        '<p class="compare" data-testid="solution-compare"><span><b>쇼핑몰 솔루션</b> 학원마다 카테고리 · 페이지를 손으로 만들고, 지정 교재를 따로 묶고, 집계는 엑셀로 다시</span><span><b>직접 제작</b> 학원 1곳 등록이면 링크 · QR · 교재 · 집계가 함께</span></p>', 1) +
      item('학원별 전용 URL·QR 생성과 학원별 지정 교재 노출을 구현하는 방법', '등록하는 순간 <b>/a/학원코드</b> 주소와 QR 안내문이 생깁니다. 교재는 학원 × 학년 × 강좌로 지정하고, 학부모 화면에는 그 학원 이름과 고른 강좌의 지정 교재만 나옵니다. 링크가 퍼져도 주문은 링크의 학원으로 집계됩니다.', '', 2) +
      item('로그인 없이 주문한 수강생·학부모가 주문 내역을 다시 확인하는 방법', '주문하면 확인 문자에 추측할 수 없는 확인 링크가 갑니다. 링크를 잃어버리면 학생 이름 · 보호자 연락처 · 문자 인증번호로 그 사람 주문만 찾습니다. 이름 · 연락처만으로는 열리지 않습니다.', '', 4) +
      item('완료 기준과 일정 계획', '<b>실제 PG 결제·환불 1건 이상과 학원 3곳 이상의 시험 주문이 정상 집계되면 완료</b>로 봅니다. PG 심사(보통 1~2주)는 계약 첫 주에 신청하고, 개발은 테스트 결제로 먼저 진행합니다.',
        '<p class="figures"><span><b class="num">45일</b>기간</span><span><b class="num">480만 원</b>금액 · 부가세 별도</span></p>' +
        '<ol class="schedule" aria-label="45일 일정">' + [['1주차', '주문·결제·배송·환불 정책 확정, PG 신청, 화면 설계 확정(데모를 기준으로 수정)'], ['2~4주차', '관리자·주문 웹 개발, 테스트 결제 연동, 주 1회 화면 공유'], ['5주차', '실제 PG 연동, 학원 2~3곳 시범 운영'], ['6주차', '수정 반영, 운영 가이드·소스코드·디자인 파일 인계']]
          .map(function (w) { return '<li data-testid="schedule-week"><b class="num">' + w[0] + '</b><span>' + w[1] + '</span></li>'; }).join('') +
        '<li class="after" data-testid="schedule-week"><b>오픈 후</b><span>2주간 무상 오류 수정</span></li></ol>', 0) +
      '</ol><div class="review-cols">' +
      '<section aria-labelledby="h-contract"><h3 id="h-contract">시제품에 없고 계약에 들어 있는 것</h3><ul class="plain">' +
      ['실제 PG 결제 · 환불(총판 명의)', '주문 확인 문자 · 인증번호 문자 발송', '추측할 수 없는 확인 링크 토큰 · 인증번호를 서버에서 검증', 'PG 심사에 필요한 화면(이용약관 · 개인정보처리방침 · 환불 규정 · 판매자 정보)', '디자인 파일 · 소스코드 인계와 오픈 후 2주 무상 오류 수정']
        .map(function (t) { return '<li data-testid="contract-item">' + t + '</li>'; }).join('') + '</ul></section>' +
      '<section aria-labelledby="h-guard"><h3 id="h-guard">알아서 막고 줄여 주는 것 <small>누르면 그 화면이 열립니다</small></h3><ul class="plain guards">' +
      [['price', '정가제 위반 가격은 저장되지 않습니다', '교재 수정 · 판매가가 정가의 90% 아래면 막고 하한 금액을 보여 줌'], ['copy', '새 학기 · 새 학원은 지정 복사로 시작합니다', '학원 등록 · 비슷한 학원이나 지난 학기 지정을 그대로 가져옴'], ['roster', '학원별 배부 명단을 상자에 넣습니다', '배부 명단 · 학원 하나를 골라 이름 · 강좌 · 교재 · 받았음 칸(연락처는 가림), 한 번에 학원으로 발송']]
        .map(function (g) { return '<li><button type="button" class="guard" data-testid="guard-item" data-open="' + g[0] + '" data-act="guard"><b>' + g[1] + '</b><span>' + g[2] + '</span><i aria-hidden="true">›</i></button></li>'; }).join('') + '</ul></section></div>' +
      '<p class="closing">데모를 보시고 빠지거나 다른 부분을 짚어 주시면 미팅 전에 데모에 반영해 두겠습니다.</p></section>';
  }
  function item(title, answer, extra, scene) {
    return '<li class="review-item" data-testid="review-item"><h3>' + title + '</h3><p>' + answer + '</p>' + extra +
      (scene ? '<button type="button" class="btn btn-ghost" data-act="step" data-n="' + scene + '">둘러보기 ' + scene + '에서 보기 ›</button>' : '') + '</li>';
  }

  function render() {
    tour = loadTour();
    root.innerHTML = '<div class="home">' + heroQr() + '<section class="stage" id="stage" aria-label="두 화면 함께 보기"><div class="rail-host">' + rail() + '</div>' + panes() + '</section>' + review() + '</div>';
    document.title = '학원 하나 등록하면 끝 · 교재 주문몰 제안용 시제품';
  }
  function refresh() {
    var host = root.querySelector('.rail-host'); if (!host) return;
    var a = document.activeElement, act = a && host.contains(a) ? a.getAttribute('data-act') + '|' + (a.getAttribute('data-n') || '') : null;
    U.patch(host, rail());
    ['parent', 'admin'].forEach(function (p) { var el = root.querySelector('.pane-' + p); el.classList.toggle('is-here', focusPane() === p); el.classList.toggle('is-shown', narrowPane === p); });
    var bar = root.querySelector('.pane-bar'); bar.querySelector('.pane-now').textContent = narrowPane === 'parent' ? '학부모 휴대폰 화면' : '총판 관리자 화면';
    bar.querySelector('[data-testid="pane-switch"]').textContent = narrowPane === 'parent' ? '관리자 화면 보기' : '학부모 화면 보기';
    if (act) { var p = act.split('|'); var n = host.querySelector('[data-act="' + p[0] + '"]' + (p[1] ? '[data-n="' + p[1] + '"]' : '')) || host.querySelector('[data-testid="tour-autofill"]'); if (n) n.focus({ preventScroll: true }); }
  }
  function goStep(n) {
    tour.on = true; tour.step = n; save();
    var s = STEPS[n - 1]; narrowPane = s.pane;
    if (n === 1) goPane('admin', '#/admin/academies');
    if (n === 2) { goPane('parent', shopHash()); if (tour.code) goPane('admin', '#/admin/academies/' + tour.code); }
    if (n === 3) { goPane('admin', '#/admin/roster?academy=' + (tour.order ? tour.order.code : tour.code || 'haneul')); if (tour.order) goPane('parent', '#/a/' + tour.order.code + '/order/' + tour.order.no + '?t=' + tour.order.t); }
    if (n === 4) goPane('parent', '#/a/' + (tour.order ? tour.order.code : tour.code || 'haneul') + '/orders');
    refresh();
    var st = document.getElementById('stage'); if (st) st.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function onMessage(e) {
    var m = e.data; if (!m || !m.hb || !root || !root.querySelector('.home')) return;
    tour = loadTour();
    if (m.type === 'route' && m.pane === 'pane-parent') {
      if (/^#\/a\/[^/?]+(\?|$)/.test(m.hash) && tour.on && tour.step >= 2) tour.scanned = true;
      if (/^#\/a\/[^/]+\/(cart|pay)/.test(m.hash) && tour.on) { tour.scanned = true; tour.picked = true; }
    }
    if (m.type === 'registered') { tour.code = m.code; tour.url = m.url; tour.name = m.name; if (tour.on) { goPane('parent', shopHash()); } }
    if (m.type === 'ordered') { tour.order = { code: m.code, no: m.no, t: m.t, name: m.name, phone: m.phone }; tour.paid = tour.picked = tour.scanned = true; }
    if (m.type === 'shipped') tour.shipped = true;
    if (m.type === 'roster') tour.roster = true;
    if (m.type === 'found') tour.found = true;
    save(); refresh();
  }
  function onClick(e) {
    if (!root.querySelector('.home')) return;
    var t = e.target.closest('[data-act]'); if (!t || !root.contains(t)) return;
    var act = t.getAttribute('data-act');
    if (act === 'tour-start') { e.preventDefault(); goStep(1); }
    else if (act === 'step') goStep(Number(t.getAttribute('data-n')));
    else if (act === 'tour-stop') { tour.on = false; tour.step = 0; save(); refresh(); }
    else if (act === 'autofill') {
      var n = tour.step;
      if (n === 1) post('admin', { type: 'autofill', step: 1 });
      else if (n === 2) post('parent', { type: 'autofill', step: 2 });
      else if (n === 3) post('admin', { type: 'autofill', step: 3, info: tour.order });
      else if (n === 4) post('parent', { type: 'autofill', step: 4, info: tour.order });
    }
    else if (act === 'to-review') { e.preventDefault(); var r = document.getElementById('review-map'); r.scrollIntoView({ block: 'start', behavior: 'smooth' }); r.focus({ preventScroll: true }); }
    else if (act === 'switch') { narrowPane = narrowPane === 'parent' ? 'admin' : 'parent'; refresh(); }
    else if (act === 'guard') {
      var g = t.getAttribute('data-open');
      if (g === 'price') goPane('admin', '#/admin/books?edit=b07&guard=price');
      if (g === 'copy') goPane('admin', '#/admin/academies?guard=copy');
      if (g === 'roster') goPane('admin', '#/admin/roster?academy=haneul');
      narrowPane = 'admin'; refresh();
      var p = root.querySelector('.pane-admin'); p.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }
  function reset() {
    localStorage.removeItem(TKEY); tour = blank(); narrowPane = 'parent';
    post('parent', { type: 'reload', hash: '#/a/haneul' }); post('admin', { type: 'reload', hash: '#/admin' });
    refresh(); window.scrollTo(0, 0);
  }
  function mount(el) { root = el; root.addEventListener('click', onClick); window.addEventListener('message', onMessage); }
  App.home = { render: render, mount: mount, reset: reset };
})();
