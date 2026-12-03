/* 관리자 백오피스(PC 기준) */
(function () {
  'use strict';
  var S = window.Store, UI = window.UI, D = window.DEMO, CONF = D.CONF;
  var esc = UI.esc, won = UI.won;
  var A = window.Actions = window.Actions || {};
  var AD = window.Admin = {};

  function st() { return S.get(); }
  function userName(id) { var u = S.user(id); return u ? u.name + ' (' + u.nick + ')' : id; }
  function mission(id) { return D.MISSIONS.find(function (m) { return m.id === id; }); }
  function project(id) { return st().projects.find(function (p) { return p.id === id; }); }
  function monthStart() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); }
  function monthLabel() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function monthEx(u) { return S.monthExchanged(u.id) + (u.monthMock || 0); }

  function counts() {
    var s = st();
    return {
      review: s.submissions.filter(function (x) { return x.status === 'review'; }).length,
      tax: s.taxDocs.filter(function (x) { return x.status === 'pending'; }).length,
      proj: s.projects.filter(function (x) { return x.status === 'review'; }).length
    };
  }

  var NAV = [
    ['dash', '대시보드'], ['review', '미션 검수', 'review'], ['members', '회원·정산', 'tax'],
    ['projects', '출판 심사', 'proj'], ['payments', '결제·링크'], ['products', '쿠폰 상품']
  ];

  function shell(sec, title, body) {
    var c = counts();
    return '<div class="admin"><aside class="a-side"><div class="a-logo">운영 백오피스</div><nav>' +
      NAV.map(function (n) {
        var badge = n[2] && c[n[2]] ? '<i>' + c[n[2]] + '</i>' : '';
        return '<a href="#/admin/' + n[0] + '" class="' + (n[0] === sec ? 'on' : '') + '">' + n[1] + badge + '</a>';
      }).join('') + '</nav><p class="a-who">운영자 데모 계정</p></aside>' +
      '<section class="a-main"><header class="a-head"><h1>' + title + '</h1><span>' + new Date().toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) + ' 기준</span></header>' + body + '</section></div>';
  }

  function table(head, rows, empty) {
    if (!rows.length) return '<p class="empty">' + (empty || '내역이 없어요.') + '</p>';
    return '<div class="t-wrap"><table><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }

  /* ---------- 대시보드 ---------- */
  function vDash() {
    var s = st(), c = counts(), ms = monthStart();
    var issued = s.stats.monthIssuedBase, used = s.stats.monthUsedBase;
    s.ledger.forEach(function (e) { if (e.at >= ms && e.key.indexOf('seed') !== 0) { if (e.amount > 0) issued += e.amount; else used -= e.amount; } });
    var genSum = 0, pubSum = 0;
    s.users.forEach(function (u) { genSum += S.bal(u.id, 'general'); pubSum += S.bal(u.id, 'publish'); });
    var revenue = s.stats.monthRevenueBase;
    s.payments.forEach(function (p) { if (p.at >= ms && p.status === 'paid' && p.id.indexOf('P_seed') !== 0) revenue += p.pg; });
    function tile(label, val, sub, href) {
      return '<a class="tile" ' + (href ? 'href="' + href + '"' : '') + '><span>' + label + '</span><b>' + val + '</b><em>' + sub + '</em></a>';
    }
    var recent = s.ledger.slice(0, 8);
    return shell('dash', '통합 대시보드',
      '<div class="tiles">' +
      tile('가입자', won(s.stats.members) + '명', '오늘 +' + s.stats.todayJoin) +
      tile('이번 달 결제 매출', won(revenue) + '원', '카드 결제분(데모) 기준', '#/admin/payments') +
      tile('포인트 발행 / 사용', won(issued) + ' / ' + won(used), '이번 달 · P') +
      tile('보유 포인트(표본 회원)', won(genSum) + ' / ' + won(pubSum), '일반P / 출판P') +
      '</div><div class="tiles">' +
      tile('미션 검수 대기', c.review + '건', 'AI 신뢰도 기준 미달분', '#/admin/review') +
      tile('원천세 증빙 대기', c.tax + '건', '월 기준액 초과 회원', '#/admin/members') +
      tile('출판 심사 대기', c.proj + '건', '신규 프로젝트', '#/admin/projects') +
      tile('막은 중복 요청', won(s.dupBlocked + 14) + '건', '이번 달 · 요청 키·이미지 지문') +
      '</div>' +
      '<div class="a-cols"><div class="a-card"><h2>정기 배치</h2>' +
      table(['작업', '주기', '마지막 실행', '상태'], s.batches.map(function (b) { return [esc(b.name), b.cycle, UI.dateTime(b.last), '<span class="tag ok">정상</span>']; })) +
      '</div><div class="a-card"><h2>최근 포인트 변동</h2>' +
      table(['시각', '회원', '내용', '포인트'], recent.map(function (e) {
        return [UI.dateTime(e.at), esc(userName(e.userId)), esc(e.title), '<b class="amt ' + (e.amount > 0 ? 'plus' : 'minus') + '">' + UI.signed(e.amount) + ' ' + UI.walletName(e.wallet) + '</b>'];
      })) + '</div></div>');
  }

  /* ---------- 미션 검수 ---------- */
  var reviewFilter = 'review';
  function vReview() {
    var s = st();
    var list = s.submissions.filter(function (x) { return reviewFilter === 'all' || x.status === reviewFilter; });
    var active = s.prompts.find(function (p) { return p.active; });
    return shell('review', '미션 검수',
      '<div class="a-card"><div class="a-tabs">' + [['review', '검수 대기'], ['approved', '승인'], ['rejected', '반려'], ['blocked', '중복 차단'], ['all', '전체']].map(function (f) {
        return '<button type="button" class="chip' + (f[0] === reviewFilter ? ' on' : '') + '" data-act="revFilter" data-f="' + f[0] + '">' + f[1] + '</button>';
      }).join('') + '</div>' +
      table(['제출', '회원', '미션', 'AI 판독 금액', '신뢰도', '상태', ''], list.map(function (x) {
        var m = mission(x.missionId);
        return [UI.dateTime(x.at), esc(userName(x.userId)), esc(m.title), x.ai && x.ai.amount != null ? won(x.ai.amount) + '원' : '-', x.ai ? x.ai.conf.toFixed(2) : '-', UI.status(x.status) + '<small class="why">' + esc(x.reason || '') + '</small>', '<button type="button" class="btn sm" data-act="openSub" data-id="' + x.id + '">' + (x.status === 'review' ? '검수' : '보기') + '</button>'];
      }), '검수할 건이 없어요.') + '</div>' +
      '<div class="a-card"><h2>AI 판독 프롬프트 · 자동 승인 기준</h2>' +
      '<div class="prompt-grid"><div><label class="field"><span>적용 중인 프롬프트 (v' + active.v + ')</span><textarea id="promptText" rows="8">' + esc(active.text) + '</textarea></label>' +
      '<button type="button" class="btn" data-act="savePrompt">새 버전으로 저장·적용</button></div>' +
      '<div><label class="field"><span>자동 승인 신뢰도 기준</span><input id="autoTh" type="number" min="0.5" max="0.99" step="0.01" value="' + s.autoApprove + '"></label>' +
      '<button type="button" class="btn ghost" data-act="saveTh">기준 저장</button><p class="fine">이 값보다 낮으면 사람 검수로 넘깁니다.</p>' +
      '<h3>버전 기록</h3>' + table(['버전', '저장', ''], s.prompts.slice().reverse().map(function (p) {
        return ['v' + p.v, UI.dateTime(p.at), p.active ? '<span class="tag ok">적용 중</span>' : '<button type="button" class="btn sm ghost" data-act="usePrompt" data-v="' + p.v + '">되돌리기</button>'];
      })) + '</div></div></div>');
  }
  A.revFilter = function (el) { reviewFilter = el.dataset.f; AD.render(); };
  A.savePrompt = function () {
    var t = document.getElementById('promptText').value.trim();
    var s = st();
    var cur = s.prompts.find(function (p) { return p.active; });
    if (t === cur.text) { UI.toast('바뀐 내용이 없어요'); return; }
    s.prompts.forEach(function (p) { p.active = false; });
    s.prompts.push({ v: s.prompts.length + 1, at: Date.now(), text: t, active: true });
    S.save(); UI.toast('v' + s.prompts.length + ' 저장·적용'); AD.render();
  };
  A.usePrompt = function (el) {
    st().prompts.forEach(function (p) { p.active = String(p.v) === el.dataset.v; });
    S.save(); UI.toast('v' + el.dataset.v + '로 되돌렸어요'); AD.render();
  };
  A.saveTh = function () {
    var v = parseFloat(document.getElementById('autoTh').value);
    if (!(v >= 0.5 && v <= 0.99)) { UI.toast('0.50~0.99 사이로 넣어 주세요', 'bad'); return; }
    st().autoApprove = v; S.save(); UI.toast('자동 승인 기준 ' + v.toFixed(2));
  };

  A.openSub = function (el) {
    var x = st().submissions.find(function (s) { return s.id === el.dataset.id; });
    var m = mission(x.missionId);
    var sheet = UI.sheet('<div class="sub-detail"><div class="sd-img">' + (x.img ? '<img src="' + x.img + '" alt="제출 이미지">' : '<div class="noimg">이미지 없음</div>') + '</div><div>' +
      '<h3>' + esc(m.title) + '</h3><p class="sub">' + esc(userName(x.userId)) + ' · ' + UI.dateTime(x.at) + '</p>' + UI.status(x.status) + ' <small class="why">' + esc(x.reason || '') + '</small>' +
      (x.ai ? '<dl class="ai"><dt>상호</dt><dd>' + esc(x.ai.store) + '</dd><dt>거래일</dt><dd>' + esc(x.ai.date) + '</dd><dt>금액</dt><dd>' + (x.ai.amount == null ? '읽지 못함' : won(x.ai.amount) + '원') + '</dd><dt>업종</dt><dd>' + esc(x.ai.category) + '</dd><dt>신뢰도</dt><dd>' + x.ai.conf.toFixed(2) + '</dd></dl>' : '<p class="fine">중복 이미지라 AI 판독을 하지 않았습니다.</p>') +
      '<p class="fine">미션 조건: ' + esc(m.category) + ' · ' + won(m.minAmount) + '원 이상</p>' +
      (x.status === 'review' ? '<label class="field"><span>적립 포인트 (' + UI.walletName(x.wallet) + ')</span><input id="apPts" type="number" value="' + m.reward + '"></label>' +
        '<div class="btn-row"><button type="button" class="btn" data-act="approveSub" data-id="' + x.id + '">승인·적립</button></div>' +
        '<label class="field"><span>반려 사유</span><select id="rjWhy"><option>금액이 보이지 않음</option><option>미션 기간 밖의 영수증</option><option>미션 업종과 다름</option><option>이미지 편집 흔적</option></select></label>' +
        '<button type="button" class="btn ghost bad" data-act="rejectSub" data-id="' + x.id + '">반려</button>' : '') +
      '</div></div>', { center: true, noFocus: true });
    sheet.classList.add('wide');
  };
  A.approveSub = function (el) {
    var pts = parseInt(document.getElementById('apPts').value, 10);
    if (!(pts > 0)) { UI.toast('적립 포인트를 넣어 주세요', 'bad'); return; }
    var r = S.ops.approve(el.dataset.id, pts);
    UI.toast(r.dup ? '이미 승인된 건이라 다시 적립하지 않았어요' : '승인 · +' + won(pts) + 'P 적립', r.dup ? 'warn' : '');
    UI.close(); AD.render();
  };
  A.rejectSub = function (el) {
    var x = st().submissions.find(function (s) { return s.id === el.dataset.id; });
    x.status = 'rejected'; x.reason = '담당자 반려 · ' + document.getElementById('rjWhy').value; x.points = 0;
    S.save(); UI.toast('반려했어요'); UI.close(); AD.render();
  };

  /* ---------- 회원·정산 ---------- */
  function vMembers() {
    var s = st();
    var docs = s.taxDocs.slice().sort(function (a, b) { return (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || b.at - a.at; });
    return shell('members', '회원·정산',
      '<div class="a-card"><h2>회원</h2>' +
      table(['회원', '가입', '일반P', '출판P', '이번 달 교환', '원천세 증빙', ''], s.users.map(function (u) {
        var doc = S.taxDoc(u.id), mx = monthEx(u);
        return [esc(u.name) + ' <small>' + esc(u.nick) + (u.me ? ' · 데모 사용자' : '') + '</small>', UI.date(u.joined), won(S.bal(u.id, 'general')), won(S.bal(u.id, 'publish')),
          won(mx) + (mx > CONF.TAX_MONTHLY_LIMIT ? ' <span class="tag warn">기준 초과</span>' : ''), doc ? UI.status(doc.status) : '-',
          '<button type="button" class="btn sm ghost" data-act="openAdjust" data-id="' + u.id + '">포인트 조정</button>'];
      })) + '</div>' +
      '<div class="a-cols"><div class="a-card"><h2>원천세 증빙 검수</h2>' +
      table(['제출', '회원', '주민등록번호', '월 교환액', '상태', ''], docs.map(function (t) {
        return [UI.dateTime(t.at), esc(userName(t.userId)), '<code>' + esc(t.rrn || '******-*******') + '</code>', won(t.monthTotal), UI.status(t.status),
          t.status === 'pending' ? '<button type="button" class="btn sm" data-act="taxOk" data-id="' + t.id + '">승인</button> <button type="button" class="btn sm ghost bad" data-act="taxNo" data-id="' + t.id + '">반려</button>' : ''];
      }), '제출된 증빙이 없어요.') + '</div>' +
      '<div class="a-card"><h2>정산 내역 내려받기</h2><p class="sub">' + monthLabel() + ' 기준. 엑셀에서 바로 열리는 CSV(UTF-8)로 내려받습니다.</p>' +
      '<div class="btn-col"><button type="button" class="btn" data-act="csvMonthly">회원별 월 정산 · 원천세</button><button type="button" class="btn ghost" data-act="csvLedger">포인트 원장 전체</button></div>' +
      '<p class="fine">월 정산 마감은 매월 1일 배치로 돌고, 원천세 대상(월 교환액 ' + won(CONF.TAX_MONTHLY_LIMIT) + 'P 초과)을 따로 뽑습니다. 실제 산식은 비밀유지계약 후 받아 맞춥니다.</p></div></div>');
  }

  A.openAdjust = function (el) {
    var u = S.user(el.dataset.id);
    var key = S.uid('adjust');
    var sheet = UI.sheet('<h3>포인트 수동 조정</h3><p class="sub">' + esc(u.name) + ' · 일반 ' + won(S.bal(u.id, 'general')) + 'P / 출판 ' + won(S.bal(u.id, 'publish')) + 'P</p>' +
      '<label class="field"><span>지갑</span><select id="adW"><option value="general">일반 포인트</option><option value="publish">출판 포인트</option></select></label>' +
      '<label class="field"><span>조정 포인트 (차감은 − 입력)</span><input id="adAmt" type="number" step="100" placeholder="예: 500 또는 -300"></label>' +
      '<label class="field"><span>사유 (회원 내역에 그대로 보입니다)</span><input id="adWhy" maxlength="40" placeholder="예: 영수증 판독 오류 보정"></label>' +
      '<button type="button" class="btn full" id="adGo">조정하기</button><p class="fine">요청 키 <code>' + key.slice(-10) + '</code> · 원장에 관리자 조정으로 남고, 잔액이 0 아래로 내려가는 차감은 막습니다.</p>', { center: true });
    sheet.querySelector('#adGo').addEventListener('click', function () {
      var amt = parseInt(sheet.querySelector('#adAmt').value, 10);
      var why = sheet.querySelector('#adWhy').value.trim();
      if (!amt) { UI.toast('조정 포인트를 넣어 주세요', 'bad'); return; }
      if (!why) { UI.toast('사유를 적어 주세요', 'bad'); return; }
      var r = S.ops.adjust({ userId: u.id, wallet: sheet.querySelector('#adW').value, amount: amt, reason: why }, key);
      if (r.error) { UI.toast(r.error === 'negative' ? '잔액보다 많이 차감할 수 없어요' : '처리하지 못했어요', 'bad'); return; }
      if (r.dup) { UI.toast('같은 조정 요청이 다시 들어와 막았어요', 'warn'); return; }
      UI.toast(u.name + ' ' + UI.signed(amt) + 'P 조정'); UI.close(); AD.render();
    });
  };

  function setTax(id, status) {
    var t = st().taxDocs.find(function (x) { return x.id === id; });
    t.status = status; t.checkedAt = Date.now(); S.save();
    UI.toast(status === 'approved' ? '증빙 승인 · 사용자 화면에서 교환이 열립니다' : '증빙 반려'); AD.render();
  }
  A.taxOk = function (el) { setTax(el.dataset.id, 'approved'); };
  A.taxNo = function (el) { setTax(el.dataset.id, 'rejected'); };

  function download(name, rows) {
    var csv = '﻿' + rows.map(function (r) {
      return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(',');
    }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    UI.toast(name + ' 내려받기');
  }
  A.csvMonthly = function () {
    var rows = [['정산월', '회원', '닉네임', '월 교환액(P)', '원천세 대상', '원천세 3.3%(원)', '증빙 상태', '일반P 잔액', '출판P 잔액']];
    st().users.forEach(function (u) {
      var mx = monthEx(u), over = mx > CONF.TAX_MONTHLY_LIMIT, doc = S.taxDoc(u.id);
      rows.push([monthLabel(), u.name, u.nick, mx, over ? 'Y' : 'N', over ? Math.round(mx * CONF.TAX_RATE) : 0, doc ? { pending: '확인 중', approved: '승인', rejected: '반려' }[doc.status] : '미제출', S.bal(u.id, 'general'), S.bal(u.id, 'publish')]);
    });
    download('정산내역_' + monthLabel() + '.csv', rows);
  };
  A.csvLedger = function () {
    var rows = [['일시', '회원', '지갑', '포인트', '구분', '내용', '요청 키']];
    var kinds = { mission: '미션 적립', coupon: '쿠폰 교환', support: '후원', refund: '취소 환원', adjust: '관리자 조정', event: '이벤트' };
    st().ledger.forEach(function (e) {
      rows.push([new Date(e.at).toLocaleString('ko-KR'), S.user(e.userId).name, UI.walletName(e.wallet), e.amount, kinds[e.kind] || e.kind, e.title, e.key]);
    });
    download('포인트원장_' + monthLabel() + '.csv', rows);
  };

  /* ---------- 출판 심사 ---------- */
  function vProjects() {
    var s = st();
    var wait = s.projects.filter(function (p) { return p.status === 'review'; });
    var others = s.projects.filter(function (p) { return p.status !== 'review'; });
    return shell('projects', '출판 프로젝트 심사',
      '<div class="a-card"><h2>심사 대기</h2>' + (wait.length ? '<div class="review-grid">' + wait.map(function (p) {
        return '<div class="rv-item">' + UI.cover(p) + '<div><b>' + esc(p.title) + '</b><p class="sub">' + esc(p.author) + ' · ' + esc(p.genre) + ' · 목표 ' + won(p.goal) + '원 · ' + p.daysLeft + '일</p><p>' + esc(p.summary) + '</p>' +
          '<p class="fine">리워드: ' + p.tiers.map(function (t) { return won(t.price) + '원 ' + esc(t.name); }).join(' / ') + '</p>' +
          '<div class="btn-row"><button type="button" class="btn" data-act="projOk" data-id="' + p.id + '">승인·공개</button><button type="button" class="btn ghost bad" data-act="projNo" data-id="' + p.id + '">반려</button></div></div></div>';
      }).join('') + '</div>' : '<p class="empty">심사할 프로젝트가 없어요.</p>') + '</div>' +
      '<div class="a-card"><h2>전체 프로젝트</h2>' + table(['프로젝트', '저자', '상태', '모금', '달성률', '후원자'], others.map(function (p) {
        return [esc(p.title), esc(p.author), p.status === 'rejected' ? '<span class="tag bad">반려</span>' : UI.status(p.status), won(p.raised) + '원', Math.round(p.raised / p.goal * 100) + '%', p.backers + '명'];
      })) + '</div>');
  }
  A.projOk = function (el) { var p = project(el.dataset.id); p.status = 'live'; S.save(); UI.toast('‘' + p.title + '’ 공개 · 사용자 출판 목록에 나타납니다'); AD.render(); };
  A.projNo = function (el) { var p = project(el.dataset.id); p.status = 'rejected'; S.save(); UI.toast('반려했어요'); AD.render(); };

  /* ---------- 결제·링크 ---------- */
  function vPayments() {
    var s = st();
    var live = s.projects.filter(function (p) { return p.status === 'live'; });
    return shell('payments', '결제 · 임시 결제 링크',
      '<div class="a-card"><h2>결제 내역</h2>' + table(['시각', '회원', '프로젝트', '리워드', '출판P', '일반P', '결제(데모)', '경로', '상태', ''], s.payments.map(function (p) {
        return [UI.dateTime(p.at), esc(userName(p.userId)), esc(project(p.projectId).title), esc(p.tierName), won(p.pub), won(p.gen), won(p.pg) + '원', p.via, UI.status(p.status),
          p.status === 'paid' ? '<button type="button" class="btn sm ghost bad" data-act="cancelPay" data-id="' + p.id + '">취소</button>' : ''];
      })) + '</div>' +
      '<div class="a-cols"><div class="a-card"><h2>임시 결제 링크 발급</h2>' +
      '<label class="field"><span>프로젝트</span><select id="lkP">' + live.map(function (p) { return '<option value="' + p.id + '">' + esc(p.title) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>결제 항목</span><input id="lkName" value="단체 후원(20권)"></label>' +
      '<label class="field"><span>금액(원)</span><input id="lkAmt" type="number" step="1000" value="450000"></label>' +
      '<label class="field"><span>안내 문구</span><input id="lkMemo" maxlength="60" value="도서관 단체 구매 건입니다."></label>' +
      '<label class="field"><span>유효기간</span><select id="lkExp"><option value="24">24시간</option><option value="72" selected>3일</option><option value="168">7일</option></select></label>' +
      '<button type="button" class="btn" data-act="makeLink">링크 발급</button></div>' +
      '<div class="a-card"><h2>발급한 링크</h2>' + table(['발급', '프로젝트', '금액', '만료', '상태', ''], s.payLinks.map(function (l) {
        var expired = l.status === 'open' && l.expiresAt < Date.now();
        return [UI.dateTime(l.at), esc(project(l.projectId).title), won(l.amount) + '원', UI.dateTime(l.expiresAt), UI.status(expired ? 'expired' : l.status),
          '<button type="button" class="btn sm ghost" data-act="copyLink" data-t="' + l.token + '">주소 복사</button> <button type="button" class="btn sm" data-act="openLink" data-t="' + l.token + '">사용자 화면에서 열기</button>'];
      }), '아직 발급한 링크가 없어요. 왼쪽에서 발급해 보세요.') + '<p class="fine">링크는 한 번만 결제되고, 결제가 끝나면 다시 열어도 결제되지 않습니다.</p></div></div>');
  }

  A.cancelPay = function (el) {
    var p = st().payments.find(function (x) { return x.id === el.dataset.id; });
    var sheet = UI.sheet('<h3>결제 취소</h3><p class="sub">' + esc(userName(p.userId)) + ' · ' + esc(project(p.projectId).title) + '</p>' +
      '<div class="sum-line"><span>출판P 환원</span><b>' + won(p.pub) + 'P</b></div><div class="sum-line"><span>일반P 환원</span><b>' + won(p.gen) + 'P</b></div><div class="sum-line"><span>결제(데모) 취소</span><b>' + won(p.pg) + '원</b></div>' +
      '<p class="fine">원 거래는 지우지 않고 환원 기록을 새로 남깁니다. 같은 취소가 두 번 들어와도 한 번만 처리돼요.</p>' +
      '<button type="button" class="btn full bad" id="cpGo">취소하기</button>', { center: true, noFocus: true });
    sheet.querySelector('#cpGo').addEventListener('click', function () {
      var r = S.ops.cancelPayment(p.id);
      if (r.error) { UI.toast('이미 취소된 결제예요', 'warn'); return; }
      UI.toast(r.dup ? '이미 처리된 취소예요' : '취소 완료 · 포인트 ' + won(r.result.refundPoints) + 'P 환원');
      UI.close(); AD.render();
    });
  };

  A.makeLink = function () {
    var amt = parseInt(document.getElementById('lkAmt').value, 10);
    var name = document.getElementById('lkName').value.trim();
    if (!(amt >= 1000)) { UI.toast('금액은 1,000원 이상', 'bad'); return; }
    if (!name) { UI.toast('결제 항목을 적어 주세요', 'bad'); return; }
    var token = Math.random().toString(36).slice(2, 10);
    st().payLinks.unshift({ token: token, at: Date.now(), projectId: document.getElementById('lkP').value, tierName: name, amount: amt, memo: document.getElementById('lkMemo').value.trim(), expiresAt: Date.now() + parseInt(document.getElementById('lkExp').value, 10) * 3600000, status: 'open' });
    S.save(); UI.toast('링크를 발급했어요'); AD.render();
  };
  A.copyLink = function (el) {
    var url = location.href.split('#')[0] + '#/pay/' + el.dataset.t;
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { UI.toast('주소를 복사했어요'); }, function () { UI.toast(url); });
    else UI.toast(url);
  };
  A.openLink = function (el) { location.hash = '#/pay/' + el.dataset.t; };

  /* ---------- 쿠폰 상품 ---------- */
  function vProducts() {
    var s = st();
    return shell('products', '쿠폰 상품 · 공급사 동기화',
      '<div class="a-card"><div class="a-row"><div><h2>전시 중인 상품</h2><p class="sub">공급사 상품 목록과 매일 04:00 배치로 맞춥니다. 바로 맞추려면 동기화를 누르세요.</p></div><button type="button" class="btn" data-act="syncNow">지금 동기화</button></div>' +
      table(['상품', '분류', '교환 포인트', '상태'], s.coupons.map(function (c) { return [esc(c.name), esc(c.cat), won(c.price) + 'P', c.stock ? '<span class="tag ok">전시</span>' : '<span class="tag mute">품절</span>']; })) + '</div>' +
      '<div class="a-card"><h2>동기화 기록</h2>' + table(['시각', '결과'], s.syncLog.slice().reverse().map(function (l) { return [UI.dateTime(l.at), esc(l.text)]; })) + '</div>');
  }
  A.syncNow = function () {
    var s = st(), nx = s.syncNext, notes = [];
    if (nx) {
      nx.add.forEach(function (c) { s.coupons.push(c); notes.push('추가 ‘' + c.name + '’'); });
      nx.price.forEach(function (ch) { var c = s.coupons.find(function (x) { return x.id === ch.id; }); c.price = ch.to; notes.push('가격 ‘' + c.name + '’ ' + won(ch.from) + '→' + won(ch.to) + 'P'); });
      nx.soldout.forEach(function (id) { var c = s.coupons.find(function (x) { return x.id === id; }); c.stock = false; notes.push('품절 ‘' + c.name + '’'); });
      s.syncNext = null;
    }
    var text = notes.length ? '수동 동기화 · ' + notes.join(', ') : '수동 동기화 · 변경 없음';
    s.syncLog.push({ at: Date.now(), text: text });
    s.batches[0].last = Date.now();
    S.save();
    UI.toast(notes.length ? '변경 ' + notes.length + '건 반영' : '변경 없음');
    AD.render();
  };

  AD.render = function () {
    var sec = location.hash.replace(/^#\/admin\/?/, '').split('/')[0] || 'dash';
    var app = document.getElementById('app');
    app.className = 'mode-admin';
    app.innerHTML = ({ review: vReview, members: vMembers, projects: vProjects, payments: vPayments, products: vProducts }[sec] || vDash)();
  };
})();
