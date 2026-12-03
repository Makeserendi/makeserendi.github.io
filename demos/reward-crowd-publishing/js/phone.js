/* 사용자 화면 (휴대폰, data-scale="user"). 시험대에서는 보고서 속 그림으로, #/u/* 에서는 화면 전체로 쓴다.
   사용자 말만 쓴다: 키 · 지문 거리 · hold 같은 말은 여기 없다. */
(function () {
  'use strict';
  const { esc, P, W, num, chip, tag, dirChip, md, toast, busy, patch } = window.UI;
  const SV = window.Server, R = window.Receipts;

  const ui = {
    route: 'wallet', standalone: false, el: null,
    coupon: 'coffee', verifyOpen: false, verifyNote: null, shopResult: null,
    receipt: { step: 0, result: null, running: false, uploadThumb: null },
    support: { project: 'p1', amount: '30000', pub: null, gen: '0', touchedPub: false, result: null, error: null },
    tax: { name: '', rrn: '', file: '', result: null, error: null },
    pay: { result: null },
    onNav: null
  };

  const cur = () => SV.current();
  // 휴대폰이 받는 잔액(지갑 값). 대사표가 이 값을 원장 재합산과 대조한다
  const bal = (m, w) => SV.shown(m, w);
  // 이번 그리기에서 사용자에게 보인 말 → 그린 뒤 서버에 알림(관리자 「휴대폰에 보인 말」)
  let saidNow = [];
  const plain = h => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  const sgn = n => (n < 0 ? '−' : '') + UI.fmt(Math.abs(n));
  const S = () => SV.state;

  function go(route) {
    if (ui.standalone) { location.hash = route.startsWith('pay/') ? '#/' + route : '#/u/' + route; return; }
    ui.route = route; render();
    if (ui.el) { const sc = ui.el.querySelector('.u-screen'); if (sc) sc.scrollTop = 0; }
    if (ui.onNav) ui.onNav(route);
  }

  // ── 화면들 ──
  function back() { return '<button class="u-back" type="button" data-act="go" data-to="wallet"><span class="sym" aria-hidden="true">‹</span> 지갑</button>'; }

  function loginScreen() {
    return '<div class="u-login">' +
      '<h2 class="u-h">포인트를 모으고 쓰는 곳</h2>' +
      '<p class="u-p">영수증을 올리면 포인트가 쌓이고, 쿠폰으로 바꾸거나 출판 프로젝트를 후원할 수 있어요.</p>' +
      '<button class="btn btn-primary btn-block" type="button" data-testid="login-demo" data-act="login">소셜 로그인(데모)으로 시작</button>' +
      '<p class="u-small">가상 회원 「김하늘」로 들어갑니다. 실제 로그인 창은 열리지 않아요.</p></div>';
  }

  function pendingGroups(member) {
    const holds = SV.pendingFor(member);
    const groups = {};
    holds.forEach(r => { (groups[r.op] = groups[r.op] || { op: r.op, rows: [], kind: r.kind, memo: r.memo, at: r.at }).rows.push(r); });
    return Object.values(groups).map(g => {
      g.amount = g.rows.reduce((s, r) => s - r.amount, 0);
      if (g.kind === 'exchange') { g.what = g.memo + ' · 발급 확인 중'; g.next = '확인되면 쿠폰을 보여 드리고, 안 되면 ' + P(g.amount) + '를 돌려드려요.'; }
      else { g.what = g.memo.replace('후원 · ', '후원 · ') + ' · 결제 확인 중'; g.next = '결제가 확인되면 후원 완료, 실패하면 ' + P(g.amount) + '를 돌려드려요.'; }
      return g;
    });
  }

  function walletScreen() {
    const m = cur();
    const gen = bal(m, 'general'), pub = bal(m, 'publish');
    const groups = pendingGroups(m);
    const pend = groups.reduce((s, g) => s + g.amount, 0);
    const month = SV.monthExchange(m), th = S().taxThreshold;
    const holds = S().taxHolds.filter(h => h.member === m && h.state === 'waiting');
    const rows = S().rows.filter(r => r.member === m).slice().sort((a, b) => b.at - a.at || b.id - a.id).slice(0, 5);
    const name = SV.memberOf(m).name;
    let h = '<h2 class="u-h">' + esc(name) + ' 님의 포인트</h2>';
    h += '<section class="wallet-hero" aria-label="쓸 수 있는 포인트"><span class="lbl">지금 쓸 수 있어요</span>' +
      '<div class="u-hero-row"><span class="u-hero-name">일반 포인트</span><span class="hero-num num" data-testid="wallet-general">' + sgn(gen) + '<span class="unit">P</span></span></div>' +
      '<div class="u-hero-row u-hero-sub"><span class="u-hero-name">출판 포인트</span><span class="u-hero-pub num" data-testid="wallet-publish">' + sgn(pub) + '<span class="unit">P</span></span></div>' +
      '<p class="u-small">출판 포인트는 출판 프로젝트 후원에 먼저 쓰여요.</p></section>';
    h += '<section class="pending-card" aria-label="확인 중인 포인트"><div class="u-row-between"><span class="what"><b>확인 중</b></span><span class="amt num" data-testid="wallet-pending-total">' + UI.fmt(pend) + ' P</span></div>';
    if (!groups.length) h += '<p class="next">확인 중인 포인트가 없어요.</p>';
    groups.forEach(g => {
      h += '<div class="u-pend-item" data-testid="wallet-pending-item"><div class="u-row-between"><span>' + chip('hold') + ' ' + esc(g.what) + '</span><span class="num u-b">' + UI.fmt(g.amount) + ' P</span></div>' +
        '<p class="next" data-testid="pending-next">' + g.next + '</p></div>';
    });
    h += '<p class="u-small">쓸 수 있는 ' + P(gen + pub) + ' + 확인 중 ' + P(pend) + ' = 모두 ' + P(gen + pub + pend) + '</p></section>';
    holds.forEach(hd => {
      const c = SV.couponOf(hd.coupon);
      h += '<section class="why-box"><b>' + esc(c.name) + ' 교환이 세금 서류를 기다려요</b><span>포인트는 아직 빠지지 않았어요. 서류가 확인되면 교환해 드려요.</span>' +
        '<button class="btn btn-secondary" type="button" data-act="go" data-to="tax">서류 내기</button></section>';
    });
    h += '<section class="month" aria-label="이번 달 교환"><div><span>이번 달 교환</span><b data-testid="wallet-month-exchange">' + P(month) + '</b></div>' +
      '<div><span>세금 서류가 필요한 기준</span><span class="u-inline" data-testid="wallet-tax-threshold"><b>' + P(th) + '</b>' + tag('assume', '가정') + '</span></div>' +
      '<p class="u-small">' + (month >= th ? '이번 달은 기준을 넘었어요. 다음 교환 전에 서류가 필요해요.' : '기준까지 ' + P(th - month) + ' 남았어요. 넘기 전에는 서류를 받지 않아요.') + '</p></section>';
    h += '<section aria-label="최근 내역"><h3 class="u-h3">최근 내역</h3><ul class="mini-ledger">';
    rows.forEach(r => {
      const d = r.state === 'hold' ? 'hold' : r.kind === 'reversal' ? 'back' : r.amount > 0 ? 'in' : r.kind;
      h += '<li>' + dirChip(d) + '<span class="what">' + esc(userMemo(r)) + '<small>' + md(r.at) + '</small></span><span class="amt' + (r.amount > 0 ? ' plus' : '') + '">' + P(r.amount, true) + '</span></li>';
    });
    if (!rows.length) h += '<li><span class="what">아직 내역이 없어요</span></li>';
    h += '</ul></section>';
    return h;
  }
  function userMemo(r) {
    if (r.kind === 'adjust') return '포인트 조정 · ' + (r.reason || '');
    if (r.kind === 'reversal') return r.memo.replace('결제 취소 · 포인트 돌려드림', '후원 취소로 돌려드림');
    return r.memo || '';
  }

  // 영수증
  const SAMPLES = [
    { id: 'new', tpl: 'Y', variant: 'scan', title: '새 영수증', sub: '책방 오늘 · 처음 올리는 영수증' },
    { id: 'reshot', tpl: 'A', variant: 'reshot', title: '같은 영수증, 다시 찍은 사진', sub: '모퉁이 커피 · 11월에 올린 것을 각도 · 밝기를 바꿔 다시 찍음' },
    { id: 'same-approval', tpl: 'A', variant: 'slip', title: '같은 결제의 카드 전표', sub: '모퉁이 커피 · 사진은 다르지만 승인번호가 같음' }
  ];
  function receiptScreen() {
    const rc = ui.receipt;
    let h = back() + '<h2 class="u-h">영수증 올리기</h2>' +
      '<p class="u-p">동네 가게 영수증을 올리면 결제 금액의 10%(최대 ' + P(1500) + ')를 드려요. ' + tag('assume', '미션 조건은 가정') + '</p>' +
      '<h3 class="u-h3">예시 영수증으로 해 보기</h3><div class="u-samples">';
    SAMPLES.forEach(s => {
      const img = R.image(s.tpl, s.variant);
      h += '<button class="u-sample" type="button" data-testid="receipt-sample" data-sample="' + s.id + '" data-act="sample"' + (rc.running ? ' disabled' : '') + '>' +
        '<img src="' + img.url + '" alt="" width="60" height="92"><span><b>' + esc(s.title) + '</b><small>' + esc(s.sub) + '</small></span></button>';
    });
    h += '</div><label class="btn btn-secondary btn-block u-file" for="u-receipt-file">내 사진 올리기<input id="u-receipt-file" class="u-file-input" type="file" accept="image/*" data-testid="receipt-file"' + (rc.running ? ' disabled' : '') + '></label>';
    const steps = ['같은 사진인지 확인', '글자 읽기 · AI 판독(데모)', '같은 결제인지 확인', '미션 조건 확인'];
    h += '<ol class="u-steps" aria-label="진행">';
    steps.forEach((s, i) => {
      const n = i + 1;
      const st = rc.step > n || (rc.result && rc.step >= n) ? 'done' : rc.step === n ? 'now' : 'wait';
      const sym = st === 'done' ? '✓' : st === 'now' ? '…' : String(n);
      h += '<li data-testid="receipt-step" data-step="' + n + '" data-state="' + st + '" class="s-' + st + '"><span class="sym" aria-hidden="true">' + sym + '</span>' + esc(s) + (st === 'now' ? '<span class="sr-only"> 진행 중</span>' : '') + '</li>';
    });
    h += '</ol>';
    if (rc.result) h += receiptResult(rc.result);
    return h;
  }
  function receiptResult(r) {
    let say, why, c, extra = '';
    if (r.result === 'approved') { c = dirChip('in'); say = '+' + UI.fmt(r.points) + ' P 받았어요'; why = esc(r.rec.ocr.store) + ' · ' + W(r.rec.ocr.total) + ' · 일반 포인트로 들어갔어요'; }
    else if (r.result === 'review') { c = chip('hold'); say = '사람이 한 번 더 확인하고 있어요'; why = (r.rec.ocr ? '글자가 흐려 확인 중이에요' : '사진 속 글자를 읽지 못해 확인 중이에요') + ' · 보통 하루 안(가정)'; }
    else {
      c = chip('blocked', '받지 않음');
      const mine = r.prev.member === cur();
      say = r.how === 'approval' ? '같은 결제는 한 번만 적립돼요' : '같은 영수증은 한 번만 적립돼요';
      why = (mine ? '이미 올린 영수증과 같아요 (' : '이미 다른 분이 올린 영수증과 같아요 (') + md(r.prev.at) + ' 제출)';
      extra = r.how === 'approval' ? '사진은 달라도 같은 결제의 종이예요.' : '같은 영수증을 다시 찍은 사진이에요.';
    }
    return '<section class="result-card" data-testid="receipt-result" data-result="' + r.result + '" aria-live="polite">' + c +
      '<p class="say">' + say + '</p><p data-testid="receipt-user-reason">' + why + '</p>' + (extra ? '<p>' + extra + '</p>' : '') + '</section>';
  }

  // 쿠폰 교환
  function shopScreen() {
    const m = cur(), mem = SV.memberOf(m);
    const gen = bal(m, 'general');
    const blocked = mem.verified && SV.blockedAsSamePerson(m);
    const sel = SV.couponOf(ui.coupon) || SV.COUPONS[0];
    let h = back() + '<h2 class="u-h">쿠폰 교환</h2>';
    h += '<div class="have"><span>쓸 수 있는 일반 포인트</span><b class="num">' + UI.fmt(gen) + ' P</b></div>';
    // 본인인증
    h += '<section class="u-verify" aria-label="본인인증">';
    if (!mem.verified) h += '<p class="u-p">교환하려면 처음 한 번 휴대폰 본인인증이 필요해요.</p>';
    else if (blocked) h += '<div class="alert" data-tone="warning" data-testid="exchange-blocked-dup"><span class="ico" aria-hidden="true">⊘</span><div><b>한 분은 한 계정에서만 교환할 수 있어요</b><p>이 본인인증으로 이미 다른 계정에서 교환하고 있어요. 그 계정에서 교환해 주세요.</p></div></div>';
    else h += '<p class="u-p">' + chip('done', '본인인증 끝') + ' ' + esc(mem.name) + ' 님</p>';
    h += '<button class="btn btn-secondary btn-block" type="button" data-testid="phone-verify" data-act="verify-open">' + (mem.verified ? '본인인증 다시 하기(데모)' : '본인인증(데모)') + '</button>';
    if (ui.verifyOpen) {
      h += '<div class="u-sheet" role="group" aria-label="본인인증(데모) 예시 사람 고르기"><p class="u-small">본인인증(데모): 실제로는 휴대폰 본인인증 창이 열려요. 예시 사람을 골라 주세요.</p>' +
        '<button class="btn btn-secondary btn-block u-left" type="button" data-testid="verify-sample" data-sample="new" data-act="verify">처음 인증하는 사람</button>' +
        '<button class="btn btn-secondary btn-block u-left" type="button" data-testid="verify-sample" data-sample="dup-person" data-act="verify">다른 계정에서 이미 인증한 사람</button></div>';
    }
    if (ui.verifyNote) h += '<p class="u-small" role="status">' + esc(ui.verifyNote) + '</p>';
    h += '</section>';
    h += '<ul class="u-coupons" role="radiogroup" aria-label="쿠폰">';
    SV.COUPONS.forEach(c => {
      const short = c.price - gen;
      h += '<li><button type="button" role="radio" class="u-coupon" data-testid="shop-coupon" data-coupon="' + c.id + '" data-act="pick" aria-checked="' + (c.id === sel.id) + '">' +
        '<span class="u-coupon-name"><span>' + (c.id === sel.id ? '<span class="sym" aria-hidden="true">▸</span> ' : '') + esc(c.name) + '</span><small>쿠폰 공급사(데모) · 재고 ' + num(c.stock, '개') + '</small></span>' +
        '<span class="u-coupon-price"><b class="num">' + UI.fmt(c.price) + ' P</b>' + (short > 0 ? '<small class="short">' + P(short) + ' 부족</small>' : '') + '</span></button></li>';
    });
    h += '</ul>';
    const short = sel.price - gen;
    const disabled = short > 0 || blocked || ui.exchanging;
    if (ui.shopResult) h += shopResult(ui.shopResult);
    h += '<div class="u-sticky-act"><button class="btn btn-primary btn-block" type="button" data-testid="shop-exchange" data-act="exchange"' + (disabled ? ' disabled' : '') + '>' +
      (short > 0 ? P(short) + ' 부족해 교환할 수 없어요' : esc(sel.name) + ' 교환 · ' + P(sel.price)) + '</button></div>';
    return h;
  }
  function shopResult(r) {
    const c = SV.couponOf(r.coupon);
    let st = r.status, say, p, ch;
    const op = r.key && S().ops[r.key];
    if (op && (st === 'pending' || st === 'requested')) st = op.status; // 배치가 끝냈으면 그 결과
    if (st === 'done') { const cp = S().coupons.find(x => x.key === r.key); ch = chip('done', '교환 완료'); say = esc(c.name) + ' 쿠폰이 나왔어요'; p = '쿠폰 번호 <span class="mono">' + esc(cp ? cp.no : '') + '</span>'; }
    else if (st === 'pending' || st === 'calling' || st === 'requested') { ch = chip('hold', '발급 확인 중'); say = '발급 확인 중이에요'; p = '쿠폰 회사의 답을 기다리고 있어요. 확인되면 쿠폰을 보여 드리고, 안 되면 ' + P(c.price) + '를 돌려드려요.'; }
    else if (st === 'failed') { ch = chip('reversed', '돌려드림'); say = '쿠폰이 나오지 않았어요'; p = P(c.price) + '를 돌려드렸어요.'; }
    else if (st === 'tax-hold' || st === 'cancelled' && r.hold) {
      const hold = S().taxHolds.find(x => x.key === r.key);
      if (hold && hold.state === 'cancelled') { ch = chip('blocked', '교환 안 함'); say = '교환하지 않았어요'; p = esc(hold.reason || ''); }
      else if (hold && hold.state === 'released') { const cp = S().coupons.find(x => x.key === r.key); ch = cp ? chip('done', '교환 완료') : chip('hold', '발급 확인 중'); say = cp ? esc(c.name) + ' 쿠폰이 나왔어요' : '서류가 확인돼 교환하고 있어요'; p = cp ? '쿠폰 번호 <span class="mono">' + esc(cp.no) + '</span>' : ''; }
      else { ch = chip('hold', '보류: 증빙 필요'); say = '보류: 세금 서류가 필요해요'; p = '이번 달 교환이 기준을 넘어요. 서류가 확인되면 교환해 드려요. 포인트는 아직 빠지지 않았어요.'; }
    }
    else if (st === 'duplicate') { ch = chip('blocked', '이미 받은 요청'); say = '같은 교환 요청을 이미 받았어요'; p = '한 번만 처리했어요.'; }
    else if (st === 'insufficient') { ch = chip('blocked', '교환 못 함'); say = P(r.short) + ' 부족해요'; p = '포인트가 모자라 교환하지 않았어요.'; }
    else if (st === 'blocked-dup') { ch = chip('blocked', '교환 못 함'); say = '한 분은 한 계정에서만 교환할 수 있어요'; p = '다른 계정에서 이미 같은 분이 본인인증을 했어요.'; }
    else if (st === 'need-verify') { ch = chip('blocked', '인증 필요'); say = '먼저 본인인증을 해 주세요'; p = '교환 · 정산 전에 한 번만 해요.'; }
    else { ch = ''; say = ''; p = ''; }
    if (say && r.key) saidNow.push([r.key, plain(say + (st === 'done' && p ? ' · ' + p : ''))]);
    return '<section class="result-card" data-testid="shop-result" data-result="' + esc(st) + '" aria-live="polite">' + ch + '<p class="say">' + say + '</p><p>' + p + '</p></section>';
  }

  // 후원
  function supportScreen(pid) {
    const m = cur();
    const sp = ui.support;
    if (pid && SV.projectOf(pid) && sp.project !== pid && !sp.result) sp.project = pid;
    const pubA = bal(m, 'publish'), genA = bal(m, 'general');
    // 낸 뒤에는 낸 값을 그대로 보인다. 결제를 확인하는 동안에는 고칠 수 없고, 끝난 뒤 고치면 새 후원이 된다
    const resSt = sp.result ? supportState(sp.result) : null;
    const locked = ui.supporting || resSt === 'pending';
    const sent = sp.result && sp.sent ? sp.sent : null;
    if (sent) { sp.amount = sent.amount; sp.pub = sent.pub; sp.gen = sent.gen; }
    const amount = Math.max(0, Math.floor(+sp.amount || 0));
    if (!sp.touchedPub && !sent) sp.pub = String(Math.min(pubA, amount));
    const usePub = Math.max(0, Math.floor(+sp.pub || 0)), useGen = Math.max(0, Math.floor(+sp.gen || 0));
    const card = amount - usePub - useGen;
    let err = null;
    if (!sent) {
      if (usePub > pubA) err = '출판 포인트는 ' + P(pubA) + '까지 쓸 수 있어요';
      else if (useGen > genA) err = '일반 포인트는 ' + P(genA) + '까지 쓸 수 있어요';
      else if (card < 0) err = '포인트가 후원 금액보다 많아요';
    }
    const dis = locked ? ' disabled' : '';
    let h = back() + '<h2 class="u-h">출판 프로젝트 후원</h2>' +
      '<p class="u-tagline" data-testid="scope-later-tag">' + tag('later', '2차 범위') + ' <span>결제가 있는 유일한 흐름이라 보여 드려요</span></p>';
    h += '<ul class="u-projects" role="radiogroup" aria-label="프로젝트">';
    SV.PROJECTS.forEach(p => {
      const raised = SV.raised(p.id), pct = Math.min(100, Math.round(raised / p.goal * 100));
      h += '<li><button type="button" role="radio" class="u-project" data-testid="support-project" data-project="' + p.id + '" data-act="project" aria-checked="' + (p.id === sp.project) + '"' + dis + '>' +
        '<b>' + (p.id === sp.project ? '<span class="sym" aria-hidden="true">▸</span> ' : '') + esc(p.title) + '</b><small>' + esc(p.by) + '</small>' +
        '<span class="u-progress" aria-hidden="true"><i style="width:' + pct + '%"></i></span>' +
        '<small>' + W(raised) + ' 모임 · 목표 ' + W(p.goal) + ' (예시)</small></button></li>';
    });
    h += '</ul>';
    if (sent) h += '<p class="u-small u-sent" role="status">' + (locked ? '보낸 후원이에요. 결제를 확인하는 동안에는 고칠 수 없어요.' : '방금 보낸 후원이에요. 금액을 고치면 새 후원이 돼요.') + '</p>';
    h += '<div class="field"><label for="u-sp-amount">후원 금액</label><div class="input-unit"><input id="u-sp-amount" class="input num" inputmode="numeric" data-testid="support-amount" data-draft="support.amount" value="' + esc(sp.amount) + '"' + dis + '><span>원</span></div></div>';
    h += '<div class="field"><label for="u-sp-pub">출판 포인트 쓰기 <small class="hint">쓸 수 있는 ' + P(pubA) + '</small></label><div class="input-unit"><input id="u-sp-pub" class="input num" inputmode="numeric" data-testid="support-use-publish" data-draft="support.pub" value="' + esc(sp.pub) + '"' + dis + '><span>P</span></div></div>';
    h += '<div class="field"><label for="u-sp-gen">일반 포인트 쓰기 <small class="hint">쓸 수 있는 ' + P(genA) + '</small></label><div class="input-unit"><input id="u-sp-gen" class="input num" inputmode="numeric" data-testid="support-use-general" data-draft="support.gen" value="' + esc(sp.gen) + '"' + dis + '><span>P</span></div></div>';
    h += '<div class="have u-card-line"><span>남은 금액은 카드로 ' + tag('demo', 'PG 결제(데모)') + '</span><b data-testid="support-pg-amount">' + W(Math.max(0, card)) + '</b></div>';
    if (!locked && (err || sp.error)) h += '<p class="error" role="alert">' + esc(err || sp.error) + '</p>';
    // 끝난 결과가 보이는 동안에는 같은 버튼을 다시 두지 않는다(두 번 후원 방지). 새 후원은 따로 연다
    if (sent && !locked) h += '<button class="btn btn-secondary btn-block" type="button" data-act="support-new">새로 후원하기</button>';
    else h += '<button class="btn btn-primary btn-block" type="button" data-testid="support-submit" data-act="support"' + (locked || err || amount < 1000 ? ' disabled' : '') + '>' +
      (resSt === 'pending' ? '결제를 확인하고 있어요' : W(amount) + ' 후원하기') + '</button>';
    if (sp.result) h += supportResult(sp.result);
    return h;
  }
  function supportState(r) {
    let st = r.status;
    const op = r.key && S().ops[r.key];
    if (op && st === 'pending') st = op.status;
    return st === 'done' || st === 'failed' ? st : st === 'pending' || st === 'requested' || st === 'calling' ? 'pending' : st;
  }
  function supportResult(r) {
    const st = supportState(r);
    const pay = S().payments.find(p => p.key === r.key);
    const pts = pay ? pay.points.publish + pay.points.general : 0;
    let ch, say, p, res;
    if (st === 'done') { res = 'done'; ch = chip('done', '후원 완료'); say = '후원했어요. 고마워요!'; p = (pay ? W(pay.amount) : '') + (pay && pay.card ? ' 중 카드 ' + W(pay.card) : '') + (pts ? ' · 포인트 ' + P(pts) : ''); }
    else if (st === 'pending') { res = 'pending'; ch = chip('hold', '결제 확인 중'); say = '결제 확인 중이에요'; p = '카드사 답을 기다리고 있어요. 결제가 확인되면 후원 완료, 실패하면 ' + P(pts) + '를 돌려드려요.'; }
    else if (st === 'failed') { res = 'failed'; ch = chip('reversed', '돌려드림'); say = '결제가 안 됐어요'; p = (pts ? '쓰려던 ' + P(pts) + '를 돌려드렸어요. ' : '') + '카드는 청구되지 않았어요.'; }
    else if (st === 'duplicate') { res = 'pending'; ch = chip('blocked', '이미 받은 요청'); say = '같은 후원 요청을 이미 받았어요'; p = '한 번만 처리했어요.'; }
    else { res = 'failed'; ch = chip('blocked', '후원 못 함'); say = r.message || '후원하지 못했어요'; p = ''; }
    if (say && r.key) saidNow.push([r.key, plain(say)]);
    return '<section class="result-card" data-testid="support-result" data-result="' + res + '" aria-live="polite">' + ch + '<p class="say">' + say + '</p><p>' + p + '</p></section>';
  }

  // 세금 서류
  function taxScreen() {
    const m = cur();
    const month = SV.monthExchange(m), th = S().taxThreshold;
    const holds = S().taxHolds.filter(h => h.member === m && h.state === 'waiting');
    const docs = S().taxDocs.filter(d => d.member === m);
    const last = docs[0];
    let h = back() + '<h2 class="u-h">세금 신고 서류</h2>';
    holds.forEach(hd => { h += shopResult({ status: 'tax-hold', coupon: hd.coupon, key: hd.key }); });
    h += '<p class="why-box" data-testid="tax-why"><b>왜 필요한가요?</b><span>이번 달 교환이 기준액을 넘어 세금 신고를 위해 필요합니다. 기준을 넘지 않으면 받지 않습니다.</span><span>암호화해 보관하고, 담당자 화면에서도 가운데부터 뒷자리는 가려 보입니다(앞 7자리만 보임).</span></p>';
    h += '<div class="month"><div><span>이번 달 교환</span><b>' + P(month) + '</b></div><div><span>기준</span><span class="u-inline"><b>' + P(th) + '</b>' + tag('assume', '가정') + '</span></div></div>';
    if (!holds.length && month <= th) h += '<p class="u-small">지금은 기준을 넘지 않아 내실 필요가 없어요. 아래는 기준을 넘었을 때 여는 칸이에요.</p>';
    if (last && last.state === 'submitted') h += '<section class="result-card" data-result="review">' + chip('hold') + '<p class="say">서류를 받았어요</p><p>담당자가 확인하면 보류한 교환을 진행해요 · 보통 하루 안(가정)</p></section>';
    if (last && last.state === 'approved') h += '<section class="result-card" data-result="approved">' + chip('done', '확인 끝') + '<p class="say">서류가 확인됐어요</p><p>이번 달 교환을 계속할 수 있어요.</p></section>';
    if (last && last.state === 'rejected') h += '<section class="result-card" data-result="blocked">' + chip('blocked', '반려') + '<p class="say">서류를 다시 내 주세요</p><p>' + esc(last.reason || '') + '</p></section>';
    const t = ui.tax;
    h += '<div class="field"><label for="u-tax-name">이름</label><input id="u-tax-name" class="input" autocomplete="name" data-draft="tax.name" value="' + esc(t.name) + '"></div>';
    h += '<div class="field"><label for="u-tax-rrn">주민등록번호</label><input id="u-tax-rrn" class="input key" inputmode="numeric" autocomplete="off" data-testid="tax-rrn" data-rrn value="' + esc(maskRrn(t.rrn)) + '" aria-describedby="u-rrn-hint"><span class="hint" id="u-rrn-hint">입력하는 동안에도 뒤 6자리는 가려져요.</span></div>';
    h += '<div class="field"><span class="flabel">신분증 사본 <small class="hint">선택 · 시제품은 파일 없이도 받아요</small></span><label class="file" for="u-tax-file"><span class="btn btn-secondary">파일 고르기</span><span>' + esc(t.file || '고른 파일 없음') + '</span><input id="u-tax-file" class="u-file-input" type="file" data-testid="tax-file"></label></div>';
    if (t.error) h += '<p class="error" role="alert">' + esc(t.error) + '</p>';
    h += '<button class="btn btn-primary btn-block" type="button" data-testid="tax-submit" data-act="tax">서류 내기</button>';
    return h;
  }
  // 입력 중에도 가림: 앞 7자리(생년월일 + 성별)만 보이고 나머지는 •
  function maskRrn(d) { d = String(d || '').replace(/\D/g, '').slice(0, 13); const a = d.slice(0, 6), b = d.slice(6); return a + (b.length ? '-' + b.slice(0, 1) + '•'.repeat(Math.max(0, b.length - 1)) : ''); }
  function rrnFromInput(v, prev) {
    // 보이는 글자에서 숫자는 새로 친 것, • 는 이전 값의 같은 자리
    const old = String(prev || '').replace(/\D/g, '');
    let out = '', hidden = 0;
    const stripped = v.replace('-', '');
    for (let i = 0; i < stripped.length; i++) {
      const ch = stripped[i];
      if (/\d/.test(ch)) out += ch;
      else if (ch === '•') { out += old[i] || ''; hidden++; }
    }
    return out.slice(0, 13);
  }

  // 전용 결제 링크
  function payScreen(token) {
    const l = S().paylinks.find(x => x.token === token);
    let h = '<h2 class="u-h">전용 결제 링크</h2><p class="u-tagline">' + tag('later', '2차 범위') + '</p>';
    if (!l) return h + '<section class="result-card" data-testid="paylink-closed" data-result="blocked">' + chip('blocked', '없는 링크') + '<p class="say">찾을 수 없는 링크예요</p></section>';
    const p = SV.projectOf(l.project);
    h += '<section class="card" data-testid="paylink-summary"><span class="label">프로젝트</span><b>' + esc(p.title) + '</b><span class="label">결제 금액</span><b class="u-pay-amt">' + W(l.amount) + '</b><p class="u-small">금액과 프로젝트는 이 링크에 고정돼 있어요.</p></section>';
    const pay = l.payment && S().payments.find(x => x.id === l.payment);
    if (l.state === 'open') {
      h += '<button class="btn btn-primary btn-block" type="button" data-testid="paylink-pay" data-act="pay" data-token="' + esc(token) + '">' + W(l.amount) + ' 카드로 결제 · PG 결제(데모)</button>';
      if (pay && pay.state === 'failed') h += '<section class="result-card" data-result="failed">' + chip('reversed', '결제 안 됨') + '<p class="say">결제가 안 됐어요</p><p>카드는 청구되지 않았어요. 다시 해 볼 수 있어요.</p></section>';
    } else if (l.state === 'paying') {
      h += '<section class="result-card" data-result="pending">' + chip('hold', '결제 확인 중') + '<p class="say">결제 확인 중이에요</p><p>카드사 답을 기다리고 있어요. 확인되면 후원이 완료돼요.</p></section>';
    } else {
      const done = l.state === 'used';
      h += '<section class="result-card" data-testid="paylink-closed" data-result="blocked">' + (done ? chip('done', '결제 끝') : chip('blocked', '취소된 링크')) +
        '<p class="say">' + (done ? '이미 결제된 링크예요' : '취소된 링크예요') + '</p><p>' + (done ? '같은 링크로는 한 번만 결제돼요.' : '담당자가 이 링크를 닫았어요.') + '</p></section>';
    }
    return h;
  }

  // ── 그리기 ──
  function screenHtml() {
    const r = ui.route;
    if (r.startsWith('pay/')) return payScreen(r.slice(4));
    if (!cur()) return loginScreen();
    if (r === 'receipt') return receiptScreen();
    if (r === 'shop') return shopScreen();
    if (r.startsWith('support')) return supportScreen(r.split('/')[1]);
    if (r === 'tax') return taxScreen();
    return walletScreen();
  }
  const TITLES = { wallet: '지갑', receipt: '영수증', shop: '쿠폰 교환', support: '후원', tax: '세금 서류', pay: '결제 링크' };
  // 아래 고정 탭: 어느 화면에서든 한 번에 (엄지 쪽, 48px)
  const NAV = [['wallet', '지갑'], ['receipt', '영수증'], ['shop', '교환'], ['support/p1', '후원']];
  function navHtml() {
    const r = ui.route;
    return '<nav class="u-nav" aria-label="사용자 화면 메뉴">' + NAV.map(([k, w]) => {
      const on = r === k || (k.startsWith('support') && r.startsWith('support')) || (k === 'shop' && r === 'tax');
      return '<button type="button" class="u-nav-btn" data-act="go" data-to="' + k + '"' + (on ? ' aria-current="page"' : '') + '>' + w + '</button>';
    }).join('') + '</nav>';
  }
  function render() {
    if (!ui.el) return;
    const key = ui.route.split('/')[0];
    saidNow = [];
    const body = screenHtml();
    const html = '<div class="u-bar"><span class="u-bar-title">' + (TITLES[key] || '') + '</span>' + (cur() ? '<span class="u-bar-who">' + esc(SV.memberOf(cur()).name) + ' 님</span>' : '') + '</div>' +
      '<div class="u-screen" data-keep-scroll="u">' + body + '</div>' + (cur() && !ui.route.startsWith('pay/') ? navHtml() : '');
    patch(ui.el.querySelector('.u-mount'), html);
    const said = saidNow; saidNow = [];
    said.forEach(([k, t]) => SV.noteSaid(k, t));
  }

  // ── 동작 ──
  async function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || !ui.el.contains(b)) return;
    const act = b.getAttribute('data-act');
    if (act === 'go') { go(b.getAttribute('data-to')); return; }
    if (act === 'login') { await busy(b, '들어가는 중', () => SV.login()); return; }
    if (act === 'pick') { ui.coupon = b.getAttribute('data-coupon'); ui.shopResult = null; render(); return; }
    if (act === 'support-new') { ui.support.result = null; ui.support.sent = null; ui.support.error = null; render(); const f = ui.el.querySelector('#u-sp-amount'); if (f) f.focus(); return; }
    if (act === 'project') { if (ui.supporting) return; ui.support.project = b.getAttribute('data-project'); ui.support.result = null; ui.support.sent = null; render(); return; }
    if (act === 'verify-open') { ui.verifyOpen = !ui.verifyOpen; ui.verifyNote = null; render(); return; }
    if (act === 'verify') {
      const sample = b.getAttribute('data-sample');
      await busy(b, '인증 중', async () => {
        const r = await SV.verify(cur(), sample);
        ui.verifyOpen = false; ui.shopResult = null;
        ui.verifyNote = r.ok ? '본인인증이 끝났어요. 이제 교환할 수 있어요.' : null;
      });
      render(); return;
    }
    if (act === 'exchange') {
      const mem = SV.memberOf(cur());
      if (!mem.verified) { ui.verifyOpen = true; ui.shopResult = { status: 'need-verify', coupon: ui.coupon }; render(); return; }
      const key = SV.newKey('ex'); // 이 누름 한 번 = 키 하나
      ui.exchanging = true; ui.shopResult = null; render();
      let res;
      await busy(b, '교환 중', async () => { res = await SV.exchange({ coupon: ui.coupon, key }); }); // 회원은 세션, 가격은 서버 상품 표
      ui.exchanging = false;
      ui.shopResult = Object.assign({ coupon: ui.coupon, key }, res);
      if (res.status === 'need-verify') ui.verifyOpen = true;
      if (res.status === 'tax-hold') { render(); toast('이번 달 교환이 기준을 넘어 서류 화면을 열었어요'); go('tax'); return; }
      render(); showResult(); return;
    }
    if (act === 'support') {
      const sp = ui.support; const key = SV.newKey('sp');
      if (ui.supporting) return;
      const sent = { amount: String(sp.amount), pub: String(sp.pub), gen: String(sp.gen) };
      ui.supporting = true; sp.result = null; sp.error = null; sp.sent = sent; render(); let res;
      try {
        await busy(b, '결제 중', async () => { res = await SV.support({ project: sp.project, amount: sent.amount, usePublish: sent.pub, useGeneral: sent.gen, key }); });
      } finally { ui.supporting = false; }
      if (!res || res.status === 'invalid' || res.status === 'insufficient') { sp.error = (res && res.message) || '포인트가 모자라요'; sp.result = null; sp.sent = null; }
      else { sp.error = null; sp.result = Object.assign({ key }, res); sp.touchedPub = true; }
      render(); showResult(); return;
    }
    if (act === 'tax') {
      const t = ui.tax;
      const d = t.rrn.replace(/\D/g, '');
      let res;
      await busy(b, '보내는 중', async () => { res = await SV.submitTax({ member: cur(), name: t.name, rrnFull: d.length === 13 ? d.slice(0, 6) + '-' + d.slice(6) : '', fileName: t.file }); });
      if (res.status === 'invalid') t.error = res.message;
      else { t.error = null; if (res.status === 'submitted') { t.rrn = ''; toast('서류를 받았어요. 담당자가 확인하면 교환을 진행해요.'); } }
      render(); return;
    }
    if (act === 'pay') {
      const token = b.getAttribute('data-token');
      await busy(b, '결제 중', () => SV.payPaylink(token));
      render(); return;
    }
    if (act === 'sample') { runSample(b.getAttribute('data-sample')); }
  }

  function showResult() {
    if (!ui.el) return;
    const r = ui.el.querySelector('.result-card[data-testid]');
    const sc = ui.el.querySelector('.u-screen');
    if (!r || !sc) return;
    if (sc.scrollHeight > sc.clientHeight + 1) {
      // 휴대폰 화면 안에서만 움직인다 (보고서 쪽은 그대로)
      const top = r.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
      sc.scrollTo({ top: Math.max(0, top - sc.clientHeight / 3), behavior: 'smooth' });
    } else r.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  async function runSample(id) {
    const s = SAMPLES.find(x => x.id === id);
    const img = R.image(s.tpl, s.variant);
    await runReceipt({ img: s.tpl + ':' + s.variant, hash: img.hash, ocr: R.ocrOf(s.tpl) });
  }
  async function runReceipt(o) {
    const rc = ui.receipt;
    if (rc.running) return;
    rc.running = true; rc.result = null; rc.step = 0; render();
    try {
      const res = await SV.submitReceipt(Object.assign({ member: cur() }, o), n => { rc.step = n; render(); });
      rc.result = res; rc.step = res.result === 'blocked' ? (res.how === 'fingerprint' ? 1 : 3) : 4;
    } finally { rc.running = false; render(); showResult(); }
  }

  function onInput(e) {
    const t = e.target;
    if (t.hasAttribute('data-rrn')) {
      ui.tax.rrn = rrnFromInput(t.value, ui.tax.rrn);
      const m = maskRrn(ui.tax.rrn); t.value = m; try { t.setSelectionRange(m.length, m.length); } catch (x) { /* */ }
      return;
    }
    const d = t.getAttribute('data-draft');
    if (!d) return;
    const [grp, k] = d.split('.');
    ui[grp][k] = t.value;
    if (grp === 'support' && k === 'pub') ui.support.touchedPub = true;
    if (grp === 'support') {
      // 낸 뒤 값을 고치면 새 후원: 지난 결과 카드는 접는다
      if (ui.support.result) { ui.support.result = null; ui.support.sent = null; }
      ui.support.error = null; render();
    }
  }
  async function onChange(e) {
    const t = e.target;
    if (t.id === 'u-receipt-file' && t.files && t.files[0]) {
      try {
        const f = await R.hashFile(t.files[0]);
        await runReceipt({ thumb: f.url, hash: f.hash, ocr: null });
      } catch (err) { toast(esc(err.message)); }
    }
    if (t.id === 'u-tax-file') { ui.tax.file = t.files && t.files[0] ? t.files[0].name : ''; render(); }
  }

  function mount(el, opts) {
    ui.el = el; ui.standalone = !!(opts && opts.standalone);
    if (opts && opts.route) ui.route = opts.route;
    if (!el.__wired) {
      el.addEventListener('click', onClick);
      el.addEventListener('input', onInput);
      el.addEventListener('change', onChange);
      el.__wired = true;
    }
    if (!el.querySelector('.u-mount')) el.innerHTML = '<div class="u-mount"></div>';
    render();
  }

  window.Phone = { mount, render, go, ui, get route() { return ui.route; } };
})();
