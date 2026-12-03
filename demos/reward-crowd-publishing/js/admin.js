/* 관리자 백오피스 #/admin (data-scale="admin"). 8탭 + 2차 메뉴 이름. 시스템 말(지문 거리 · 키)은 여기서 쓴다. */
(function () {
  'use strict';
  const { esc, P, W, num, chip, tag, hms, mdhm, md, time, patch, toast, busy } = window.UI;
  const SV = window.Server, R = window.Receipts;
  const S = () => SV.state;

  const TABS = [
    ['dashboard', '대시보드'], ['review', '검수'], ['members', '회원'], ['tax', '원천세'], ['payments', '결제'], ['settle', '정산'], ['batch', '배치'], ['prompt', '판독 프롬프트']
  ];
  const REJECTS = ['영수증이 잘려 금액이 안 보여요', '미션 대상 가게가 아니에요', '이미 적립된 영수증과 같아요'];
  const TAX_REJECTS = ['이름과 서류의 이름이 달라요', '서류 글자가 흐려 확인할 수 없어요'];
  const st = { root: null, tab: 'dashboard', member: 'm1', q: '', adjust: null, rejectWhy: {}, taxWhy: {}, month: null, lastCsv: null, issued: null, plProject: 'p1', plAmount: '30000', viewer: null, paySel: null, confirmCancel: null, cancelling: false };

  function shell() {
    return '<div class="admin" data-scale="admin">' +
      '<header class="a-head"><div><p class="r-kicker">관리자 백오피스 · 데모 · PC 기준</p><h1 class="a-h1">운영</h1></div>' +
      '<div class="a-head-side"><span class="a-who">담당자 ' + esc(SV.ACTOR) + '</span><a class="btn btn-secondary" href="#/">보고서(시험대)로</a></div></header>' +
      '<div class="tabs" role="tablist" aria-label="관리자 메뉴" id="a-tabs"></div>' +
      '<div class="a-later" data-testid="scope-later"><span class="a-later-h">2차 메뉴</span>' + ['랭킹 토너먼트', '공지 · 후기 게시판', '출판 프로젝트 심사'].map(n => '<span class="a-later-item">' + esc(n) + ' ' + tag('later', '2차 범위') + '</span>').join('') + '</div>' +
      '<section class="a-kpi" id="a-kpi" aria-label="운영 숫자"></section>' +
      '<section class="a-panel" role="tabpanel" id="a-panel" aria-labelledby="a-tab-current"></section>' +
      '<div id="a-viewer"></div></div>';
  }
  function tabsHtml() {
    const wait = S().receipts.filter(r => r.state === 'review').length;
    const taxWait = S().taxDocs.filter(d => d.state === 'submitted').length;
    return TABS.map(([id, name]) => '<button class="tab" type="button" role="tab" data-act="tab" data-tab="' + id + '"' + (id === st.tab ? ' aria-selected="true" id="a-tab-current"' : ' aria-selected="false"') + '>' + name +
      (id === 'review' && wait ? '<span class="count-badge">' + wait + '</span>' : '') + (id === 'tax' && taxWait ? '<span class="count-badge">' + taxWait + '</span>' : '') + '</button>').join('');
  }

  // ── 대시보드 ──
  function dashboard() {
    return '<h2 class="a-h2">대시보드 · 정합성과 처리할 일</h2>' + dashBody(S(), SV.integrity());
  }
  function kpi() {
    const s = S(), I = SV.integrity();
    const gen = s.members.reduce((a, m) => a + SV.available(m.id, 'general'), 0);
    const pub = s.members.reduce((a, m) => a + SV.available(m.id, 'publish'), 0);
    const sales = s.payments.filter(p => p.state === 'done').reduce((a, p) => a + p.card, 0);
    const wait = s.receipts.filter(r => r.state === 'review').length + s.taxDocs.filter(d => d.state === 'submitted').length;
    return '<dl class="counts a-dash">' +
      '<div class="count"><dt>가입자</dt><dd data-testid="dash-members">' + num(s.members.length, '명') + '</dd></div>' +
      '<div class="count"><dt>포인트 현황 (쓸 수 있음)</dt><dd data-testid="dash-points">' + P(gen + pub) + '<small>일반 ' + P(gen) + ' · 출판 ' + P(pub) + ' · 확인 중 ' + P(I.pending) + '</small></dd></div>' +
      '<div class="count" data-tone="hold"><dt>검수 대기 (미션 · 증빙)</dt><dd data-testid="dash-review-wait">' + num(wait, '건') + '<small>영수증 ' + num(s.receipts.filter(r => r.state === 'review').length, '건') + ' · 원천세 증빙 ' + num(s.taxDocs.filter(d => d.state === 'submitted').length, '건') + '</small></dd></div>' +
      '<div class="count"><dt>매출 (카드 결제, 취소 뺌)</dt><dd data-testid="dash-sales">' + W(sales) + '</dd></div></dl>';
  }
  function dashBody(s, I) {
    let h = '<h3 class="a-h3">정합성</h3><div class="consistency" data-testid="integrity-status" data-ok="' + I.ok + '"><span class="eq" data-testid="integrity-sum" data-ok="' + I.ok + '">원장 합계 ' + P(I.ledger) + ' ' + (I.ok ? '=' : '≠') + ' 잔액 ' + P(I.balance) + '</span>' + (I.ok ? chip('match') : chip('mismatch')) +
      '<span>중복 처리 <b data-testid="integrity-dup-applied">' + num(I.dupApplied, '건') + '</b></span><span>막은 중복 <b data-testid="integrity-dup-blocked">' + num(I.dupBlocked, '건') + '</b></span><span>확인 중 <b data-testid="integrity-pending">' + num(I.pendingCount, '건') + '</b></span><span class="meta">갱신 ' + time(Date.now()) + '</span></div>';
    const rw = s.receipts.filter(r => r.state === 'review').length, tw = s.taxDocs.filter(d => d.state === 'submitted').length;
    const todo = (tone, text, tab, btn) => '<li data-tone="' + tone + '"><span>' + text + '</span>' + (tab ? '<button class="btn btn-secondary" type="button" data-act="tab" data-tab="' + tab + '">' + btn + '</button>' : '') + '</li>';
    h += '<h3 class="a-h3">처리할 일</h3><ul class="a-todo">' +
      todo(rw ? 'hold' : 'done', '영수증 검수 대기 ' + num(rw, '건'), 'review', '검수로') +
      todo(tw ? 'hold' : 'done', '원천세 증빙 검수 대기 ' + num(tw, '건'), 'tax', '원천세로') +
      todo(I.pendingCount ? 'hold' : 'done', '확인 중인 쿠폰 · 결제 ' + num(I.pendingCount, '건') + (I.pendingCount ? ' · 미확정 재조회 배치가 확정합니다' : ''), 'batch', '배치로') +
      todo('done', '같은 사람 계정 묶음 ' + num(new Set(s.members.filter(m => m.ci && SV.sameAccounts(m.id).length > 1).map(m => m.ci)).size, '개') + ' · 먼저 인증한 계정만 교환', 'members', '회원으로') + '</ul>';
    h += '<p class="a-note">숫자는 모두 이 브라우저에 저장된 데이터에서 계산합니다. 매출은 카드로 결제한 금액만 셉니다(포인트로 낸 후원은 매출이 아님).</p>';
    return h;
  }

  // ── 검수 ──
  function imgOf(r) { return r.img ? R.image(r.img.split(':')[0], r.img.split(':')[1]).url : r.thumb; }
  function review() {
    const list = S().receipts.filter(r => r.state === 'review').sort((a, b) => a.at - b.at);
    const done = S().receipts.filter(r => (r.state === 'approved' || r.state === 'rejected') && r.reviewedAt).sort((a, b) => b.reviewedAt - a.reviewedAt).slice(0, 6);
    let h = '<h2 class="a-h2">검수 대기 <span class="num">' + list.length + '건</span></h2><p class="a-note">AI 판독(데모) 신뢰도가 0.85보다 낮거나 판독하지 못한 영수증입니다. 승인은 같은 건을 두 번 눌러도 원장 1줄입니다(키 <code>review:rc-…</code>와 영수증 키 유일 제약).</p>';
    if (!list.length) h += '<div class="state-box"><span class="big">검수할 영수증이 없어요</span><p>휴대폰에서 예시가 아닌 사진을 올리면 여기로 옵니다.</p></div>';
    h += '<ul class="a-reviews">';
    list.forEach(r => {
      const m = SV.memberOf(r.member), same = SV.sameAccounts(r.member).length;
      const sim = SV.similarTo(r);
      const why = st.rejectWhy[r.id] || REJECTS[0];
      h += '<li class="a-review" data-testid="review-row" data-id="' + r.id + '">' +
        '<button class="a-review-img" type="button" data-act="view" data-id="' + r.id + '" aria-label="영수증 크게 보기"><img src="' + imgOf(r) + '" alt=""></button>' +
        '<div class="a-review-main"><div class="a-review-top"><b>' + esc(m.name) + '</b>' + (same > 1 ? chip('blocked', '같은 사람 계정 ' + same + '개') : '') + '<span class="mono a-muted">' + esc(r.id) + ' · ' + mdhm(r.at) + '</span></div>' +
        '<dl class="kv">' + (r.ocr ? '<dt>가맹점</dt><dd>' + esc(r.ocr.store) + '</dd><dt>일시</dt><dd class="mono">' + esc(r.ocr.at) + '</dd><dt>금액</dt><dd>' + W(r.ocr.total) + '</dd><dt>승인번호</dt><dd class="mono">' + esc(r.ocr.approval) + '</dd>' : '<dt>판독</dt><dd>결과 없음</dd>') +
        '<dt>신뢰도</dt><dd class="num">' + (r.confidence || 0).toFixed(2) + '</dd></dl>' +
        '<p class="a-low" data-testid="review-low-reason"><span class="sym" aria-hidden="true">≈</span> 신뢰도가 낮은 이유: ' + esc(r.lowReason || '') + '</p>' +
        '<div class="a-similar" data-testid="review-similar"><span>비슷한 이전 제출 <b class="num">' + sim.length + '건</b> <span class="a-muted">(이미지 지문 거리 18 이하)</span></span><div class="similar">' +
        (sim.length ? sim.slice(0, 4).map(x => '<span class="thumb"><img src="' + imgOf(x.p) + '" alt=""><span>' + esc(SV.memberOf(x.p.member).name) + ' · 거리 ' + x.d + '<br>' + md(x.p.at) + ' ' + (x.p.state === 'approved' ? '적립됨' : x.p.state === 'blocked' ? '막음' : x.p.state === 'review' ? '검수 대기' : '반려') + '</span></span>').join('') : '<span class="a-muted">없음</span>') + '</div></div>' +
        '<div class="a-review-act"><button class="btn btn-primary" type="button" data-testid="review-approve" data-act="approve" data-id="' + r.id + '">승인 · ' + P(r.points || 500) + (r.points ? '' : ' (기본, 가정)') + '</button>' +
        (st.rejecting === r.id
          ? '<div class="a-reject-box"><label for="rj-' + r.id + '">반려 사유 <small class="hint">사용자 화면에 그대로 보입니다</small></label><input class="input" type="text" id="rj-' + r.id + '" data-reject-for="' + r.id + '" value="' + esc(why) + '">' +
            '<div class="a-presets">' + REJECTS.map(x => '<button class="btn btn-secondary" type="button" data-act="reject-preset" data-id="' + r.id + '" data-text="' + esc(x) + '">' + esc(x) + '</button>').join('') + '</div>' +
            '<div class="row"><button class="btn btn-danger" type="button" data-testid="review-reject" data-act="reject" data-id="' + r.id + '">반려 확정</button><button class="btn btn-secondary" type="button" data-act="reject-cancel">그만두기</button></div></div>'
          : '<button class="btn btn-danger" type="button" data-testid="review-reject" data-act="reject" data-id="' + r.id + '">반려…</button>') +
        '</div></div></li>';
    });
    h += '</ul>';
    if (done.length) {
      h += '<h3 class="a-h3">방금 처리한 건</h3><ul class="list">' + done.map(r => '<li class="list-row"><span class="grow"><span class="title">' + esc(SV.memberOf(r.member).name) + ' · ' + esc(r.id) + '</span><span class="sub">' + (r.state === 'approved' ? '승인 · ' + P(r.points) + ' 원장 1줄' : '반려 · 사용자에게 「' + esc(r.reason) + '」') + ' · ' + esc(r.reviewer || '') + '</span></span>' + (r.state === 'approved' ? chip('done', '승인') : chip('blocked', '반려')) + '</li>').join('') + '</ul>';
    }
    return h;
  }
  function viewerHtml() {
    if (st.confirmCancel) {
      const p = S().payments.find(x => x.id === st.confirmCancel);
      if (p) return '<div class="a-scrim" data-act="cancel-no"></div><div class="a-confirm" role="dialog" aria-modal="true" aria-labelledby="a-cc-h" aria-describedby="a-cc-p">' +
        '<h3 id="a-cc-h"><span class="mono">' + esc(p.id) + '</span> 결제를 취소할까요?</h3><p id="a-cc-p">카드 ' + W(p.card) + '은 PG 결제(데모)에서 취소하고, 포인트 ' + P(p.points.publish + p.points.general) + '는 역거래로 돌려드립니다. 원 결제 행은 지우지 않습니다.</p>' +
        '<div class="row"><button class="btn btn-secondary" type="button" data-act="cancel-no">그만두기</button><button class="btn btn-danger" type="button" data-act="cancel-go"' + (st.cancelling ? ' disabled aria-busy="true"' : '') + '>' + (st.cancelling ? '<span class="spinner" aria-hidden="true"></span>취소하는 중' : '결제 취소하기') + '</button></div></div>';
    }
    const r = st.viewer && S().receipts.find(x => x.id === st.viewer);
    if (!r) return '';
    return '<div class="a-scrim" data-act="close-view"></div><div class="viewer-demo a-viewer" role="dialog" aria-modal="true" aria-label="영수증 크게 보기" data-surface="dark"><div class="viewer"><div class="viewer-bar"><span>' + esc(r.id) + ' · ' + esc(SV.memberOf(r.member).name) + '</span><span class="tools"><button class="btn-inv" type="button" data-act="close-view">닫기</button></span></div>' +
      '<div class="viewer-img"><img class="a-big" src="' + imgOf(r) + '" alt="영수증 사진"></div><div class="viewer-side" data-surface="light"><b>판독 결과 · AI 판독(데모)</b>' +
      (r.ocr ? '<dl class="kv"><dt>가맹점</dt><dd>' + esc(r.ocr.store) + '</dd><dt>일시</dt><dd class="mono">' + esc(r.ocr.at) + '</dd><dt>금액</dt><dd>' + W(r.ocr.total) + '</dd><dt>승인번호</dt><dd class="mono">' + esc(r.ocr.approval) + '</dd></dl>' : '<p>판독 결과 없음</p>') +
      '<p class="hint">지문 <span class="mono">' + esc(r.hash) + '</span></p></div></div></div>';
  }

  // ── 회원 ──
  function members() {
    const q = st.q.trim();
    const list = S().members.filter(m => !q || m.name.includes(q) || m.id.includes(q));
    const sel = SV.memberOf(st.member) || list[0];
    let h = '<h2 class="a-h2">회원</h2><div class="a-md"><div class="stack">' +
      '<div class="toolbar"><div class="field"><label for="a-q">회원 찾기</label><input id="a-q" class="input" data-testid="member-search" placeholder="이름 또는 회원 번호" value="' + esc(st.q) + '" data-a-draft="q"></div></div>' +
      '<div class="table-scroll"><table class="ledger a-members"><thead><tr><th scope="col">회원 · 본인인증</th><th scope="col">같은 사람 계정</th><th scope="col" class="r">쓸 수 있음 · 확인 중</th></tr></thead><tbody>';
    list.forEach(m => {
      const same = SV.sameAccounts(m.id).length;
      const pend = SV.pendingFor(m.id).reduce((a, r) => a - r.amount, 0);
      const isSel = sel && sel.id === m.id;
      h += '<tr data-act="pick-member" data-id="' + m.id + '"' + (isSel ? ' aria-selected="true"' : '') + '><td><span class="a-mname"><button class="a-linkbtn" type="button" data-act="pick-member" data-id="' + m.id + '">' + (isSel ? '<span class="sel-mark" aria-hidden="true">▸</span>' : '') + esc(m.name) + '</button>' + (m.verified ? chip('done', '인증') : '<span class="a-muted">인증 안 함</span>') + '</span><span class="why"><span class="mono">' + m.id + '</span> · 가입 ' + md(m.joined) + '</span></td>' +
        '<td data-testid="member-same-person">' + (same > 1 ? chip('blocked', '같은 사람 ' + same + '개') : '<span class="num">' + (m.verified ? 1 : 0) + '개</span>') + '</td>' +
        '<td class="r"><span class="a-pts">일반 ' + P(SV.available(m.id, 'general')) + '</span><span class="a-pts">출판 ' + P(SV.available(m.id, 'publish')) + '</span><span class="a-pts why">확인 중 ' + P(pend) + '</span></td></tr>';
    });
    if (!list.length) h += '<tr><td colspan="3">「' + esc(q) + '」에 맞는 회원이 없어요</td></tr>';
    h += '</tbody></table></div></div>';
    // 상세
    if (sel) {
      // 최신 거래가 위, 역거래(환원 · 취소)는 원 거래 바로 아래에 들여 붙인다
      const mine = S().rows.filter(r => r.member === sel.id);
      const byId = {}; mine.forEach(r => { byId[r.id] = r; });
      const revOf = {}; mine.forEach(r => { if (r.reverses && byId[r.reverses]) (revOf[r.reverses] = revOf[r.reverses] || []).push(r); });
      const rows = [];
      mine.filter(r => !(r.reverses && byId[r.reverses])).sort((a, b) => b.at - a.at || b.id - a.id).forEach(r => { rows.push(r); (revOf[r.id] || []).forEach(x => rows.push(x)); });
      const same = SV.sameAccounts(sel.id);
      h += '<div class="stack a-detail"><div class="card"><div class="card-head"><b>' + esc(sel.name) + ' <span class="mono a-muted">' + sel.id + '</span></b><button class="btn btn-secondary" type="button" data-testid="adjust-open" data-act="adjust-open">수동 조정</button></div>' +
        (same.length > 1 ? '<p class="a-note">같은 사람 계정: ' + same.map(x => esc(x.name) + '(' + x.id + ')').join(', ') + ' · 본인인증 연계 값이 같음. 먼저 인증한 계정만 교환할 수 있습니다(정책은 미팅에서 확정).</p>' : '') +
        '<p class="a-note">쓸 수 있는 일반 ' + P(SV.available(sel.id, 'general')) + ' · 출판 ' + P(SV.available(sel.id, 'publish')) + '</p>';
      if (st.adjust) {
        const a = st.adjust;
        h += '<form class="a-adjust" data-act-form="adjust" novalidate><div class="form-row">' +
          '<div class="field"><label for="a-adj-w">지갑</label><select id="a-adj-w" class="select" data-testid="adjust-wallet" data-a-draft="adjust.wallet"><option value="general"' + (a.wallet === 'general' ? ' selected' : '') + '>일반 포인트</option><option value="publish"' + (a.wallet === 'publish' ? ' selected' : '') + '>출판 포인트</option></select></div>' +
          '<div class="field"><label for="a-adj-a">금액 <small class="hint">빼려면 −</small></label><input id="a-adj-a" class="input num" inputmode="numeric" data-testid="adjust-amount" data-a-draft="adjust.amount" value="' + esc(a.amount) + '" placeholder="예: -2000"></div></div>' +
          '<div class="field"' + (a.error && /사유/.test(a.error) ? ' data-invalid' : '') + '><label for="a-adj-r">사유<span class="req">필수</span></label><input id="a-adj-r" class="input" data-testid="adjust-reason" data-a-draft="adjust.reason" value="' + esc(a.reason) + '" placeholder="예: 중복 적립 회수"></div>' +
          (a.error ? '<p class="error" role="alert">' + esc(a.error) + '</p>' : '') +
          '<div class="row"><button class="btn btn-primary" type="submit" data-testid="adjust-save" data-act="adjust-save">원장에 저장</button><button class="btn btn-secondary" type="button" data-act="adjust-cancel">닫기</button><span class="hint">키 <span class="mono">' + esc(a.key) + '</span></span></div></form>';
      }
      h += '</div><div class="table-scroll" data-testid="member-ledger"><table class="ledger a-mledger"><caption>원장 ' + num(rows.length, '줄') + ' · 새 줄이 위 · 역거래는 원 거래 바로 아래</caption><thead><tr><th scope="col">시각</th><th scope="col">지갑 · 종류</th><th scope="col" class="r">금액</th><th scope="col">상태</th></tr></thead><tbody>' +
        (() => { const saidShown = new Set(); return rows.slice(0, 30).map(r => {
          const op = S().ops[r.op] || S().ops[r.key];
          const first = op && !saidShown.has(r.op || r.key); if (op) saidShown.add(r.op || r.key);
          const said = first && op.said && op.said.length && r.kind !== 'reversal' ? '<span class="why a-said">휴대폰에 보인 말 ' + op.said.map(x => '「' + esc(x.text) + '」').join(' → ') + '</span>' : '';
          return '<tr data-state="' + r.state + '"' + (r.kind === 'reversal' ? ' class="is-rev"' : '') + '><td class="t">' + mdhm(r.at) + '</td><td><span class="kind">' + (r.wallet === 'general' ? '일반' : '출판') + ' · ' + esc(r.memo || r.kind) + '</span>' + (r.reason ? '<span class="why">사유 「' + esc(r.reason) + '」 · ' + esc(r.actor) + '</span>' : '') + said + '<span class="why mono">' + esc(r.key) + '</span></td><td class="r amt' + (r.amount > 0 ? ' plus' : '') + '">' + P(r.amount, true) + '</td><td class="st">' + chip(r.state) + '</td></tr>';
        }).join(''); })() +
        '</tbody></table></div><p class="a-note">승인 뒤 부정이 드러났을 때 회수하는 방법은 정책이 정해진 뒤 만듭니다. 지금은 수동 조정(사유 필수)으로만 뺍니다.</p></div>';
    }
    return h + '</div>';
  }

  // ── 원천세 ──
  function tax() {
    const docs = S().taxDocs;
    const holds = S().taxHolds;
    let h = '<h2 class="a-h2">원천세 증빙</h2><div class="toolbar"><div class="field"><label for="a-th">월 기준액 ' + tag('assume', '가정') + '</label><div class="input-unit"><input id="a-th" class="input num" inputmode="numeric" data-testid="tax-threshold-input" value="' + S().taxThreshold + '"><span>P</span></div></div><button class="btn btn-secondary" type="button" data-act="th-save">기준 저장</button></div>' +
      '<p class="a-note">이번 달 교환액이 기준을 넘는 교환만 보류하고 증빙을 받습니다. 산식(3.3%의 대상 금액)은 비밀유지계약 뒤 받은 정산 산식으로 바꿉니다. 실제 시스템은 주민등록번호를 암호화해 저장하고, 이 화면은 뒷자리를 가리며, 열람 기록을 남깁니다. 시제품은 가린 값만 저장합니다.</p>';
    if (!docs.length) h += '<div class="state-box"><span class="big">받은 서류가 없어요</span><p>휴대폰에서 기준을 넘는 교환(예: 백화점 상품권)을 하면 서류 화면이 열립니다.</p></div>';
    else {
      h += '<div class="table-scroll"><table class="ledger a-tax"><thead><tr><th scope="col">제출</th><th scope="col">회원 · 이름</th><th scope="col">주민등록번호</th><th scope="col">파일</th><th scope="col">보류한 교환</th><th scope="col">상태</th><th scope="col" class="act">처리</th></tr></thead><tbody>';
      docs.forEach(d => {
        const hs = holds.filter(x => x.member === d.member);
        const why = st.taxWhy[d.id] || TAX_REJECTS[0];
        h += '<tr data-testid="tax-row" data-state="' + (d.state === 'approved' ? 'done' : d.state === 'rejected' ? 'blocked' : 'hold') + '"><td class="t">' + mdhm(d.at) + '</td><td>' + esc(SV.memberOf(d.member).name) + ' · ' + esc(d.name) + '</td><td class="mono">' + esc(d.rrnMasked) + '</td><td>' + esc(d.file || '없음') + '</td>' +
          '<td>' + (hs.length ? hs.map(x => esc(SV.couponOf(x.coupon).name) + ' ' + P(x.price) + ' · ' + (x.state === 'waiting' ? '기다림' : x.state === 'released' ? '진행함' : '안 함')).join('<br>') : '—') + '</td>' +
          '<td>' + (d.state === 'submitted' ? chip('hold', '검수 대기') : d.state === 'approved' ? chip('done', '승인') : chip('blocked', '반려')) + '</td><td class="act">' +
          (d.state === 'submitted' ? '<button class="btn btn-primary" type="button" data-testid="tax-approve" data-act="tax-approve" data-id="' + d.id + '">승인</button> <label class="sr-only" for="tj-' + d.id + '">반려 사유</label><select class="select a-reason" id="tj-' + d.id + '" data-taxwhy-for="' + d.id + '">' + TAX_REJECTS.map(x => '<option' + (x === why ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select> <button class="btn btn-danger" type="button" data-testid="tax-reject" data-act="tax-reject" data-id="' + d.id + '">반려</button>' : esc(d.reason || '')) + '</td></tr>';
      });
      h += '</tbody></table></div>';
    }
    return h;
  }

  // ── 결제 (목록 | 상세) ──
  const payChip = p => ({ done: chip('done', '결제 완료'), pending: chip('hold', '결제 확인 중'), failed: chip('reversed', '실패 · 환원'), cancelled: chip('reversed', '취소됨') }[p.state] || '');
  function payDetail(p) {
    if (!p) return '<div class="card a-paydetail"><p class="a-note">왼쪽에서 결제를 고르면 단계 기록이 보입니다.</p></div>';
    const m = SV.memberOf(p.member), pr = SV.projectOf(p.project);
    const call = S().calls.find(c => c.payment === p.id);
    const op = S().ops[p.key];
    const rowKeys = p.rows.map(id => (S().rows.find(r => r.id === id) || {}).key).filter(Boolean);
    let h = '<div class="card a-paydetail" aria-label="결제 상세"><div class="card-head"><b class="mono">' + esc(p.id) + '</b>' + payChip(p) + '</div>' +
      '<p class="a-note">' + esc(m ? m.name : '비회원') + ' · ' + esc(pr.title) + (p.kind === 'paylink' ? ' · 전용 링크' : '') + '</p>' +
      '<dl class="kv"><dt>금액</dt><dd>' + W(p.amount) + ' = 카드 ' + W(p.card) + ' + 포인트 ' + P(p.points.publish + p.points.general) + '</dd>' +
      '<dt>멱등 키</dt><dd><code class="mono">' + esc(p.key) + '</code> <button class="btn btn-secondary" type="button" data-act="copy" data-text="' + esc(p.key) + '">복사</button></dd>' +
      '<dt>PG 거래</dt><dd class="mono">' + esc(p.txId || '—') + '</dd>' +
      '<dt>포인트 행</dt><dd>' + (rowKeys.length ? rowKeys.map(k => '<code class="mono">' + esc(k) + '</code>').join(' ') : '없음 · 카드만') + '</dd></dl>';
    if (call) {
      const ico = s2 => s2 === 'done' ? '✓' : s2 === 'reversed' ? '↺' : '…';
      const fin = call.state === 'done' ? 'done' : call.state === 'failed' ? 'reversed' : 'hold';
      h += '<ol class="timeline tl-compact" aria-label="결제 단계">' +
        '<li class="tl" data-state="done"><span class="tl-dot" aria-hidden="true">✓</span><div class="tl-body"><div class="tl-head"><b>1 요청 기록</b><span class="tl-time">' + hms(call.at) + '</span></div></div></li>' +
        '<li class="tl" data-state="' + (call.note ? 'hold' : 'done') + '"><span class="tl-dot" aria-hidden="true">' + (call.note ? '…' : '✓') + '</span><div class="tl-body"><div class="tl-head"><b>2 PG 승인 요청</b>' + (call.calledAt ? '<span class="tl-time">' + hms(call.calledAt) + '</span>' : '') + '</div>' + (call.note ? '<p>' + esc(call.note) + '</p>' : '') + '</div></li>' +
        (call.batchNo ? '<li class="tl branch" data-state="' + fin + '"><span class="tl-dot" aria-hidden="true">↻</span><div class="tl-body"><div class="tl-head"><b>정기 배치 #' + call.batchNo + ' 재조회</b><span class="tl-time">' + hms(call.batchAt) + '</span></div></div></li>' : '') +
        '<li class="tl" data-state="' + fin + '"><span class="tl-dot" aria-hidden="true">' + ico(fin) + '</span><div class="tl-body"><div class="tl-head"><b>3 결과 확정</b>' + (call.settledAt && fin !== 'hold' ? '<span class="tl-time">' + hms(call.settledAt) + '</span>' : '') + '</div><p>' + (fin === 'done' ? '결제 확정 · 잡아 둔 포인트 확정' : fin === 'reversed' ? '결제 실패 · 잡아 둔 포인트를 역거래로 돌려드림' : '확인 중 · 배치가 PG에 다시 물어봄') + '</p></div></li>' +
        (p.cancel ? '<li class="tl" data-state="reversed"><span class="tl-dot" aria-hidden="true">↺</span><div class="tl-body"><div class="tl-head"><b>취소 <span class="mono">' + esc(p.cancel.id || '') + '</span></b><span class="tl-time">' + hms(p.cancel.at) + '</span></div><p>' + esc(p.cancel.actor) + ' · 카드 ' + W(p.cancel.refund) + ' 취소 · 포인트 역거래</p></div></li>' : '') + '</ol>';
    } else h += '<p class="a-note">카드 결제가 없어 외부 호출 단계가 없습니다(포인트로만 낸 후원).</p>';
    if (op && op.said && op.said.length) h += '<p class="a-note a-said">휴대폰에 보인 말 ' + op.said.map(x => '「' + esc(x.text) + '」').join(' → ') + '</p>';
    return h + '</div>';
  }
  function payments() {
    const list = S().payments.slice().sort((a, b) => b.at - a.at);
    if (!st.paySel || !list.some(p => p.id === st.paySel)) st.paySel = list[0] ? list[0].id : null;
    let h = '<h2 class="a-h2">결제</h2><p class="a-note">취소는 원 결제 행을 지우지 않고, 바로 아래에 취소 역거래와 포인트 환원을 붙입니다. 확인을 한 번 거치고, 같은 결제를 두 번 눌러도 한 번만 취소됩니다(키 <code>cancel:pay-…</code>). ' + tag('later', '후원 · 전용 결제 링크는 2차 범위') + '</p>';
    h += '<div class="master-detail a-paymd"><div class="table-scroll"><table class="ledger a-pay"><thead><tr><th scope="col">결제</th><th scope="col">회원 · 프로젝트</th><th scope="col" class="r">금액</th><th scope="col">상태</th><th scope="col">멱등 키</th><th scope="col" class="act">처리</th></tr></thead><tbody>';
    list.forEach(p => {
      const m = SV.memberOf(p.member), pr = SV.projectOf(p.project);
      const sel = p.id === st.paySel;
      const ds = p.state === 'done' ? 'done' : p.state === 'pending' ? 'hold' : 'reversed';
      h += '<tr data-testid="payment-row" data-state="' + p.state + '" data-row-state="' + ds + '" data-id="' + p.id + '"' + (sel ? ' aria-selected="true"' : '') + '><td><button class="a-linkbtn mono" type="button" data-act="pay-sel" data-id="' + p.id + '">' + (sel ? '<span class="sel-mark" aria-hidden="true">▸</span>' : '') + esc(p.id) + '</button><span class="why mono">' + mdhm(p.at) + '</span></td>' +
        '<td>' + esc(m ? m.name : '비회원') + '<span class="why">' + esc(pr.short || pr.title) + (p.kind === 'paylink' ? ' · 전용 링크' : '') + '</span></td>' +
        '<td class="r amt">' + W(p.amount) + '<span class="why">카드 ' + W(p.card) + ' + ' + P(p.points.publish + p.points.general) + '</span></td><td>' + payChip(p) + '</td><td class="key">' + esc(p.key) + '</td><td class="act">' +
        (p.state === 'done' ? '<button class="btn btn-danger" type="button" data-testid="payment-cancel" data-act="cancel" data-id="' + p.id + '">결제 취소</button>' : '') + '</td></tr>';
      if (p.state === 'cancelled') {
        h += '<tr class="is-rev" data-state="reversed"><td><span class="mono">' + esc(p.cancel.id || '') + '</span> <span class="sym" aria-hidden="true">↳</span> <span class="mono">' + esc(p.id) + '</span><span class="why mono">' + mdhm(p.cancel.at) + '</span></td><td><span class="kind">취소 역거래</span><span class="why">' + esc(p.cancel.actor) + '</span></td><td class="r amt">' + W(-p.amount) + '<span class="why">카드 ' + W(-p.card) + ' · 포인트 ' + P(p.points.publish + p.points.general, true) + ' 환원</span></td><td>' + chip('reversed') + '</td><td class="key">' + esc(p.cancel.key) + '</td><td></td></tr>';
      }
    });
    h += '</tbody></table></div>' + payDetail(list.find(p => p.id === st.paySel)) + '</div>';
    // 임시 결제 링크
    h += '<h3 class="a-h3">임시 결제 링크 발급</h3><div class="toolbar"><div class="field"><label for="a-pl-p">프로젝트</label><select id="a-pl-p" class="select" data-a-draft="plProject">' + SV.PROJECTS.map(p => '<option value="' + p.id + '"' + (p.id === st.plProject ? ' selected' : '') + '>' + esc(p.title) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="a-pl-a">금액</label><div class="input-unit"><input id="a-pl-a" class="input num" inputmode="numeric" data-a-draft="plAmount" value="' + esc(st.plAmount) + '"><span>원</span></div></div>' +
      '<button class="btn btn-primary" type="button" data-testid="paylink-issue" data-act="paylink-issue">링크 발급</button></div>';
    if (st.issued) h += '<p class="a-issued">발급한 링크: <a data-testid="paylink-url" class="mono" href="#/pay/' + esc(st.issued) + '">' + esc(location.origin + location.pathname + '#/pay/' + st.issued) + '</a> <button class="btn btn-secondary" type="button" data-act="copy-link">복사</button></p>';
    h += '<ul class="list a-links">' + S().paylinks.map(l => '<li class="list-row"><span class="grow"><span class="title mono">#/pay/' + esc(l.token) + '</span><span class="sub">' + esc(SV.projectOf(l.project).title) + ' · ' + W(l.amount) + ' · ' + mdhm(l.at) + '</span></span>' +
      ({ open: chip('hold', '열림'), paying: chip('hold', '결제 확인 중'), used: chip('done', '결제됨 · 닫힘'), cancelled: chip('blocked', '취소됨 · 닫힘') }[l.state]) +
      (l.state === 'open' ? '<a class="btn btn-secondary" href="#/pay/' + esc(l.token) + '">열기</a><button class="btn btn-danger" type="button" data-act="paylink-cancel" data-token="' + esc(l.token) + '">링크 취소</button>' : '') + '</li>').join('') + '</ul>';
    return h;
  }

  // ── 정산 ──
  function months() { const set = new Set(S().rows.map(r => SV.monthOf(r.at))); return Array.from(set).sort().reverse(); }
  function settleData(month) {
    const s = S();
    const rows = s.rows.filter(r => r.state !== 'hold' && SV.monthOf(r.at) === month);
    const by = {};
    rows.forEach(r => {
      const b = by[r.member] = by[r.member] || { earn: 0, spend: 0, exch: 0 };
      if (r.amount > 0) b.earn += r.amount; else b.spend += r.amount;
      if (r.kind === 'exchange' && r.state === 'done') b.exch += -r.amount;
    });
    const lines = s.members.filter(m => by[m.id]).map(m => {
      const b = by[m.id];
      const tax = b.exch > s.taxThreshold ? Math.round(b.exch * 0.033) : 0;
      return { id: m.id, name: m.name, earn: b.earn, spend: b.spend, net: b.earn + b.spend, exch: b.exch, tax };
    });
    return { lines, ledgerSum: rows.reduce((a, r) => a + r.amount, 0), rowCount: rows.length };
  }
  function csvOf(month, d) {
    const q = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
    const head = ['회원번호', '이름', '적립', '차감', '순액', '교환액', '원천세(가정 3.3%)'];
    const body = d.lines.map(l => [l.id, l.name, l.earn, l.spend, l.net, l.exch, l.tax]);
    const tot = d.lines.reduce((a, l) => [a[0] + l.earn, a[1] + l.spend, a[2] + l.net, a[3] + l.exch, a[4] + l.tax], [0, 0, 0, 0, 0]);
    const all = [head].concat(body, [['합계', month + ' (' + d.rowCount + '줄)'].concat(tot)]);
    return '﻿' + all.map(r => r.map(q).join(',')).join('\r\n') + '\r\n';
  }
  function checkCsv(csv) {
    // 만든 파일을 다시 읽어 회원 줄의 순액을 더한다
    const lines = csv.replace(/^﻿/, '').trim().split(/\r?\n/).slice(1);
    const members = lines.filter(l => !l.startsWith('합계'));
    const sum = members.reduce((a, l) => a + (+l.split(',')[4] || 0), 0);
    const totLine = lines.find(l => l.startsWith('합계'));
    const tot = totLine ? +totLine.split(',')[4] : NaN;
    return { sum, tot };
  }
  function settle() {
    const ms = months();
    if (!st.month || !ms.includes(st.month)) st.month = ms[0];
    const d = settleData(st.month);
    const csv = csvOf(st.month, d);
    const chk = checkCsv(csv);
    const ok = chk.sum === d.ledgerSum && chk.tot === d.ledgerSum;
    let h = '<h2 class="a-h2">정산</h2><div class="toolbar"><div class="field"><label for="a-month">월</label><select id="a-month" class="select" data-testid="settle-month" data-a-draft="month">' + ms.map(m => '<option' + (m === st.month ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></div>' +
      '<button class="btn btn-primary" type="button" data-testid="settle-csv" data-act="csv">엑셀(CSV) 내려받기</button></div>';
    h += '<div class="consistency" data-testid="settle-check" data-ok="' + ok + '"><span class="eq">엑셀 합계 ' + P(chk.tot) + ' ' + (ok ? '=' : '≠') + ' 원장 합계 ' + P(d.ledgerSum) + '</span>' + (ok ? chip('match') : chip('mismatch')) +
      '<span>적립 ' + P(d.lines.reduce((a, l) => a + l.earn, 0)) + ' · 차감 ' + P(d.lines.reduce((a, l) => a + l.spend, 0)) + ' · 원천세(가정) ' + W(d.lines.reduce((a, l) => a + l.tax, 0)) + '</span><span class="meta">' + st.month + ' 확정 · 환원 행 ' + num(d.rowCount, '줄') + ' · 확인 중 행은 뺌 · 파일을 다시 읽어 대조' + (st.lastCsv ? ' · 마지막 내려받기 ' + time(st.lastCsv) : '') + '</span></div>';
    h += '<div class="table-scroll"><table class="ledger a-settle"><thead><tr><th scope="col">회원</th><th scope="col" class="r">적립</th><th scope="col" class="r">차감</th><th scope="col" class="r">순액</th><th scope="col" class="r">교환액</th><th scope="col" class="r">원천세 ' + tag('assume', '가정') + '</th></tr></thead><tbody>' +
      d.lines.map(l => '<tr><td>' + esc(l.name) + ' <span class="mono a-muted">' + l.id + '</span></td><td class="r">' + P(l.earn) + '</td><td class="r">' + P(l.spend) + '</td><td class="r amt">' + P(l.net) + '</td><td class="r">' + P(l.exch) + '</td><td class="r">' + W(l.tax) + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td>합계</td><td class="r">' + P(d.lines.reduce((a, l) => a + l.earn, 0)) + '</td><td class="r">' + P(d.lines.reduce((a, l) => a + l.spend, 0)) + '</td><td class="r">' + P(chk.tot) + '</td><td class="r">' + P(d.lines.reduce((a, l) => a + l.exch, 0)) + '</td><td class="r">' + W(d.lines.reduce((a, l) => a + l.tax, 0)) + '</td></tr></tfoot></table></div>' +
      '<p class="a-note">원천세(가정): 그 달 교환액이 기준을 넘은 회원의 교환액 × 3.3%. 실제 산식은 비밀유지계약 뒤 받은 정산 산식으로 바꿉니다. 파일은 UTF-8 BOM이라 엑셀에서 한글이 깨지지 않습니다.</p>';
    return h;
  }

  // ── 배치 ──
  function batch() {
    const b = S().batches;
    let h = '<h2 class="a-h2">정기 배치</h2><p class="a-note">시제품의 「지금 실행」은 미확정 재조회만 실제로 합니다. 나머지는 주기와 할 일만 적었습니다.</p>' +
      '<div class="table-scroll"><table class="ledger a-batch" data-testid="batch-list"><thead><tr><th scope="col">배치</th><th scope="col">주기</th><th scope="col">마지막 실행</th><th scope="col">하는 일</th><th scope="col" class="act">실행</th></tr></thead><tbody>';
    Object.entries(b).forEach(([id, x]) => {
      h += '<tr><td><b>' + esc(x.name) + '</b></td><td>' + esc(x.cycle) + '</td><td class="t">' + (x.lastRun ? mdhm(x.lastRun) : '—') + '</td><td>' + esc(x.note) + (id === 'ranking' ? ' ' + tag('later', '2차 범위') : '') + (id === 'products' ? '<span class="why">모바일 쿠폰 상품 동기화 화면은 1차에 메뉴 이름과 이 배치만 둡니다</span>' : '') + '</td><td class="act">' +
        (id === 'recheck' ? '<button class="btn btn-primary" type="button" data-testid="batch-run" data-act="batch">지금 실행</button>' : '<span class="a-muted">시제품은 실행 안 함</span>') + '</td></tr>';
    });
    h += '</tbody></table></div><h3 class="a-h3">미확정 재조회 기록</h3><ol class="r-batchlog" data-testid="batch-log">' +
      (S().batchLog.length ? S().batchLog.slice(0, 8).map(x => '<li><span class="mono">#' + x.no + '</span> ' + time(x.at) + ' · ' + esc(x.source) + ' · 고른 ' + num(x.picked, '건') + ' → 확정 ' + num(x.done, '건') + ' · 환원 ' + num(x.reversed, '건') + (x.items.length ? '<ul>' + x.items.map(i => '<li><span class="mono">' + esc(i.key) + '</span> ' + esc(i.said) + '</li>').join('') + '</ul>' : '') + '</li>').join('') : '<li class="a-muted">아직 실행하지 않았어요 · 확인 중 ' + num(SV.integrity().pendingCount, '건') + '</li>') + '</ol>';
    return h;
  }

  // ── 판독 프롬프트 ──
  function prompt() {
    const vers = [['v3', '사용 중', '2026-11-20', '승인번호 칸 위치 힌트 추가'], ['v2', '이전', '2026-11-02', '금액 · 부가세 칸 구분'], ['v1', '이전', '2026-10-15', '처음 판']];
    let h = '<h2 class="a-h2">AI 판독 프롬프트</h2><div data-testid="prompt-version" class="stack"><p class="a-note">프롬프트 본문은 <b>비밀유지계약 뒤 받은 프롬프트로 채웁니다.</b> 여기에는 버전 목록과 「바꾸기 전후 판독 결과 비교」 틀만 둡니다.</p>' +
      '<div class="table-scroll"><table class="ledger"><thead><tr><th scope="col">버전</th><th scope="col">상태</th><th scope="col">바꾼 날</th><th scope="col">바꾼 점(예시)</th><th scope="col">본문</th></tr></thead><tbody>' +
      vers.map(v => '<tr><td class="mono">' + v[0] + '</td><td>' + (v[1] === '사용 중' ? chip('done', '사용 중') : '<span class="a-muted">이전</span>') + '</td><td class="t">' + v[2] + '</td><td>' + esc(v[3]) + '</td><td class="a-muted">비밀유지계약 뒤 채움</td></tr>').join('') + '</tbody></table></div>' +
      '<h3 class="a-h3">전후 비교 (틀)</h3><div class="table-scroll"><table class="ledger"><thead><tr><th scope="col">검수 끝난 영수증</th><th scope="col">v2 판독</th><th scope="col">v3 판독</th><th scope="col">사람이 고른 답</th></tr></thead><tbody>' +
      S().receipts.filter(r => r.state === 'approved').slice(0, 3).map(r => '<tr><td>' + esc(r.ocr ? r.ocr.store : r.id) + ' <span class="mono a-muted">' + r.id + '</span></td><td class="a-muted">프롬프트를 받으면 채움</td><td class="a-muted">프롬프트를 받으면 채움</td><td>' + (r.ocr ? '<span class="mono">' + esc(r.ocr.approval) + '</span> · ' + W(r.ocr.total) : '') + '</td></tr>').join('') +
      '</tbody></table></div><p class="a-note">비교 방법: 검수 끝난 영수증을 두 버전으로 다시 판독해 승인번호 · 금액 · 가맹점 · 일시가 사람이 고른 답과 몇 건 같은지 셉니다.</p></div>';
    return h;
  }

  const PANELS = { dashboard, review, members, tax, payments, settle, batch, prompt };

  function update() {
    if (!st.root) return;
    patch(document.getElementById('a-tabs'), tabsHtml());
    patch(document.getElementById('a-kpi'), kpi());
    patch(document.getElementById('a-panel'), PANELS[st.tab]());
    patch(document.getElementById('a-viewer'), viewerHtml());
    window.UI.labelCells(st.root);
    window.App.runhead(SV.integrity());
  }

  async function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || !st.root.contains(b)) return;
    const act = b.getAttribute('data-act');
    const id = b.getAttribute('data-id');
    if (act === 'tab') { const t = b.getAttribute('data-tab'); history.replaceState(null, '', '#/admin/' + t); st.tab = t; update(); const nb = st.root.querySelector('[data-tab="' + t + '"]'); if (nb) nb.focus(); return; }
    if (act === 'view') { st.viewer = id; update(); const c = st.root.querySelector('.a-viewer .btn-inv'); if (c) c.focus(); return; }
    if (act === 'close-view') { st.viewer = null; update(); return; }
    if (act === 'approve') { const r = await busy(b, '승인 중', () => SV.approveReview(id)); if (r && r.status === 'approved') toast('승인 · ' + P(r.points) + ' 원장 1줄'); else if (r && r.status === 'duplicate-receipt') toast('이미 적립된 영수증과 같아 반려했어요'); return; }
    if (act === 'reject') {
      if (st.rejecting !== id) { st.rejecting = id; update(); const f = document.getElementById('rj-' + id); if (f) f.focus(); return; }
      const inp = st.root.querySelector('[data-reject-for="' + id + '"]');
      const why = (inp && inp.value.trim()) || '';
      if (!why) { toast('반려 사유를 적어 주세요'); if (inp) inp.focus(); return; }
      st.rejecting = null;
      await busy(b, '반려 중', () => SV.rejectReview(id, why)); return;
    }
    if (act === 'reject-preset') { st.rejectWhy[id] = b.getAttribute('data-text'); const inp = document.getElementById('rj-' + id); if (inp) inp.value = st.rejectWhy[id]; return; }
    if (act === 'reject-cancel') { st.rejecting = null; update(); return; }
    if (act === 'pick-member') { st.member = id; st.adjust = null; update(); return; }
    if (act === 'adjust-open') { st.adjust = { wallet: 'general', amount: '', reason: '', key: SV.newKey('adj'), error: null }; update(); const f = document.getElementById('a-adj-a'); if (f) f.focus(); return; }
    if (act === 'adjust-cancel') { st.adjust = null; update(); return; }
    if (act === 'adjust-save') {
      e.preventDefault();
      const a = st.adjust; if (!a) return;
      const r = await busy(b, '저장 중', () => SV.adjust({ member: st.member, wallet: a.wallet, amount: a.amount, reason: a.reason, key: a.key }));
      if (r.status === 'done') { st.adjust = null; toast('원장에 저장했어요 · 사유와 담당자가 남았어요'); }
      else if (r.status === 'duplicate') { st.adjust = null; toast('같은 조정이 이미 저장돼 한 번만 반영했어요'); }
      else { a.error = r.message; }
      update(); return;
    }
    if (act === 'th-save') { const v = document.getElementById('a-th').value.replace(/\D/g, ''); await SV.setTaxThreshold(v); toast('월 기준액(가정)을 ' + UI.fmt(v) + ' P로 바꿨어요'); return; }
    if (act === 'tax-approve') { const r = await busy(b, '승인 중', () => SV.approveTax(id)); if (r.status === 'approved') toast('승인 · 보류한 교환 ' + r.released + '건 진행'); return; }
    if (act === 'tax-reject') { const sel = st.root.querySelector('[data-taxwhy-for="' + id + '"]'); await busy(b, '반려 중', () => SV.rejectTax(id, sel ? sel.value : TAX_REJECTS[0])); return; }
    if (act === 'pay-sel') { st.paySel = id; update(); const nb = st.root.querySelector('[data-act="pay-sel"][data-id="' + id + '"]'); if (nb) nb.focus(); return; }
    if (act === 'cancel') { if (st.confirmCancel) return; st.confirmCancel = id; st.paySel = id; update(); const c = st.root.querySelector('[data-act="cancel-go"]'); if (c) c.focus(); return; }
    if (act === 'cancel-no') { const pid = st.confirmCancel; st.confirmCancel = null; update(); const n = st.root.querySelector('[data-act="cancel"][data-id="' + pid + '"]'); if (n) n.focus(); return; }
    if (act === 'cancel-go') {
      // 두 번 눌러도 한 번: 화면은 누르자마자 막고, 서버는 키 cancel:pay-… 로 한 번만 처리
      if (st.cancelling || !st.confirmCancel) return;
      const pid = st.confirmCancel; st.cancelling = true; update();
      let r;
      try { r = await SV.cancelPayment(pid); } finally { st.cancelling = false; st.confirmCancel = null; }
      update();
      toast(r && r.status === 'cancelled' ? '결제 취소 · 카드 취소(데모)와 포인트 역거래를 붙였어요 · 원 결제 행은 그대로' : r && r.status === 'duplicate' ? '이미 취소한 결제라 막았어요' : '취소할 수 없는 상태예요');
      const n = st.root && st.root.querySelector('[data-act="pay-sel"][data-id="' + pid + '"]'); if (n) n.focus();
      return;
    }
    if (act === 'copy') { try { await navigator.clipboard.writeText(b.getAttribute('data-text')); toast('복사했어요'); } catch (x) { toast('복사하지 못했어요'); } return; }
    if (act === 'paylink-issue') { const r = await busy(b, '발급 중', () => SV.issuePaylink(st.plProject, st.plAmount.replace(/\D/g, ''))); if (r.status === 'ok') { st.issued = r.token; update(); } else toast('1,000원 이상으로 적어 주세요'); return; }
    if (act === 'paylink-cancel') { await SV.cancelPaylink(b.getAttribute('data-token')); return; }
    if (act === 'copy-link') { try { await navigator.clipboard.writeText(location.origin + location.pathname + '#/pay/' + st.issued); toast('복사했어요'); } catch (x) { toast('복사하지 못했어요'); } return; }
    if (act === 'batch') { await busy(b, '재조회 중', () => SV.runBatch('관리자')); return; }
    if (act === 'csv') {
      const d = settleData(st.month); const csv = csvOf(st.month, d);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '정산-' + st.month + '.csv';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      st.lastCsv = Date.now(); update(); return;
    }
  }
  function onInput(e) {
    const t = e.target; const d = t.getAttribute('data-a-draft');
    if (!d) return;
    if (d.startsWith('adjust.')) { if (st.adjust) { st.adjust[d.slice(7)] = t.value; st.adjust.error = null; } return; }
    st[d] = t.value;
    if (d === 'q' || d === 'month') update();
  }
  function onChange(e) {
    const t = e.target;
    if (t.matches('[data-reject-for]')) st.rejectWhy[t.getAttribute('data-reject-for')] = t.value;
    if (t.matches('[data-taxwhy-for]')) st.taxWhy[t.getAttribute('data-taxwhy-for')] = t.value;
    if (t.id === 'a-th') SV.setTaxThreshold(t.value.replace(/\D/g, ''));
    onInput(e);
  }
  function onSubmit(e) { e.preventDefault(); const b = st.root.querySelector('[data-testid="adjust-save"]'); if (b) b.click(); }
  function onKey(e) {
    if (e.key !== 'Escape') return;
    if (st.confirmCancel && !st.cancelling) { const pid = st.confirmCancel; st.confirmCancel = null; update(); const n = st.root && st.root.querySelector('[data-act="cancel"][data-id="' + pid + '"]'); if (n) n.focus(); return; }
    if (st.viewer) { st.viewer = null; update(); }
  }

  function mount(root, tab) {
    st.root = root;
    st.tab = TABS.some(t => t[0] === tab) ? tab : 'dashboard';
    root.innerHTML = shell();
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKey);
    update();
  }
  function unmount() { if (!st.root) return; st.root.removeEventListener('click', onClick); st.root.removeEventListener('input', onInput); st.root.removeEventListener('change', onChange); st.root.removeEventListener('submit', onSubmit); document.removeEventListener('keydown', onKey); st.root = null; }
  function setTab(tab) { if (TABS.some(t => t[0] === tab)) { st.tab = tab; update(); } }

  window.Admin = { mount, unmount, update, setTab, csvOf, settleData };
})();
