/* 총판 관리자 #/admin — 주문 집계 / 결제 내역 / 학원(등록하면 링크·QR 안내문·지정 교재·집계 줄이 한 번에) / 교재 */
(function () {
  'use strict';
  var App = window.App, S = App.store, U = App.ui, esc = U.esc, won = U.won;
  var TABS = [['orders', '주문 집계', ''], ['roster', '배부 명단', '/roster'], ['pay', '결제 내역', '/pay'], ['academies', '학원', '/academies'], ['books', '교재', '/books']];
  var SUBJECTS = ['국어', '수학', '영어', '과학', '사회'];
  var ui = {
    tab: 'orders', f: { academy: '', ship: '', q: '' }, view: 'orders', sel: {}, bulk: 'sent', drawer: null, refund: false, reason: '', roster: false, payFilter: '',
    rosterCode: 'haneul', justSent: null,
    acad: { name: '', area: '', copyFrom: 'haneul', err: {}, selected: null, justCreated: null, search: '', match: '', course: { level: '중', name: '', time: '' }, courseErr: '', guard: false },
    books: { editing: null, form: null, tried: false, level: '', subject: '', q: '', guard: false }
  };
  var root = null;

  function academies() { return S.get().academies; }
  function acName(code) { var a = S.academy(code); return a ? a.name : code; }
  function courseName(a, id) { var c = a && a.courses.filter(function (x) { return x.id === id; })[0]; return c ? c.name : ''; }
  function shopUrl(a) {
    var h = '#/a/' + a.code;
    if (!a.seed) {
      var enc = function (s) { return String(s).replace(/[%&#?=+]/g, encodeURIComponent).replace(/\s+/g, '+'); };
      h += '?n=' + enc(a.name) + (a.area ? '&r=' + enc(a.area) : '') + (a.copyFrom ? '&from=' + a.copyFrom : '');
    }
    return U.base() + h;
  }
  function pending(o) { return o.status === 'paid' || o.status === 'preparing'; }
  // 학원 상자에 넣을 것 = 그 학원 · 학원에서 받기 · 발송 전(결제 완료 · 준비 중)
  function boxOrders(code) { return S.get().orders.filter(function (o) { return o.academy === code && o.receive !== 'home' && pending(o); }); }
  function sendBox(code, nos) {
    var n = setStatus(nos, 'sent');
    if (!n) { U.toast('보낼 주문이 없어요 · 이미 모두 보냈거나 환불한 주문이에요'); return 0; }
    ui.justSent = { code: code, nos: nos.slice() };
    U.toast(acName(code) + ' ' + n + '건을 학원으로 보냈어요 · 학부모 화면에 바로 보입니다');
    U.tellTop({ type: 'shipped', n: n });
    return n;
  }
  function sendBtn(code, nos) {
    var n = nos.length;
    return '<button type="button" class="btn btn-primary btn-send" data-testid="admin-roster-send" data-act="roster-send" data-code="' + esc(code) + '"' + (n ? '' : ' disabled aria-describedby="send-why-' + esc(code) + '"') + '>' +
      '<span>' + (n ? '발송 전 <b class="num">' + n + '</b>건 학원으로 발송' : '학원으로 보낼 주문 0건') + '</span></button>' +
      (n ? '' : '<span class="hint" id="send-why-' + esc(code) + '">발송 전(결제 완료 · 준비 중)이면서 학원에서 받는 주문이 없어요.</span>');
  }

  // ── 머리 ──
  function head() {
    return '<header class="admin-head"><div class="admin-brand"><span class="stamp">총판 관리자</span><b>' + esc(App.SELLER) + '</b></div>' +
      '<nav class="tabs" role="tablist" aria-label="관리자 메뉴">' + TABS.map(function (t) {
        return '<button type="button" role="tab" class="tab" data-act="tab" data-tab="' + t[0] + '" aria-selected="' + (ui.tab === t[0]) + '">' + t[1] + '</button>';
      }).join('') + '</nav></header>';
  }

  // ── 주문 집계 ──
  function filtered(opts) {
    opts = opts || {};
    var q = ui.f.q.trim(), qd = U.digits(q);
    return S.get().orders.filter(function (o) {
      if (ui.f.academy && o.academy !== ui.f.academy) return false;
      if (!opts.noShip && ui.f.ship) {
        var sp = ui.f.ship.split(':');
        if (sp[0] === 'pending' ? !pending(o) : (o.status !== sp[0] || (sp[1] && o.receive !== sp[1]))) return false;
      }
      if (!opts.noSearch && q) {
        var hit = o.studentName.indexOf(q) >= 0 || o.no.indexOf(q) >= 0 || (qd.length >= 4 && U.digits(o.phone).slice(-qd.length) === qd);
        if (!hit) return false;
      }
      return true;
    });
  }
  function todo() {
    var all = S.get().orders, scoped = ui.f.academy ? all.filter(function (o) { return o.academy === ui.f.academy; }) : all;
    function stat(list) { var p = list.filter(pending), ac = {}; p.forEach(function (o) { ac[o.academy] = 1; }); return { p: p.length, m: Object.keys(ac).length, today: list.filter(function (o) { return U.isToday(o.at); }).length }; }
    var s = stat(scoped), t = stat(all);
    return '<div class="todo" data-testid="admin-todo" aria-live="polite"><span class="scope">' + esc(ui.f.academy ? acName(ui.f.academy) : '전체 학원') + '</span>' +
      '<span class="count">발송 전 <b class="num">' + s.p + '</b>건 · 학원 <b class="num">' + s.m + '</b>곳</span>' +
      '<span class="count">오늘 주문 <b class="num">' + s.today + '</b>건</span>' +
      (ui.f.ship === 'pending' ? '<button type="button" class="btn btn-secondary btn-sm" data-act="show-all" data-k="todo-all">전체 상태 보기</button>' : '<button type="button" class="btn btn-secondary btn-sm" data-testid="admin-todo-pending" data-act="only-pending" data-k="todo-pending"' + (s.p ? '' : ' disabled') + '>발송 전만 보기</button>') +
      (ui.f.academy ? '<a class="btn btn-ghost btn-sm" href="#/admin/roster?academy=' + esc(ui.f.academy) + '">배부 명단 · 학원으로 발송 ›</a>' : '') +
      (ui.f.academy ? '<span class="all">전체: 발송 전 <span class="num">' + t.p + '</span>건 · 학원 <span class="num">' + t.m + '</span>곳 · 오늘 <span class="num">' + t.today + '</span>건</span>' : '<span class="all">발송 전 = 결제 완료 + 준비 중</span>') + '</div>';
  }
  function academyOptions(sel, allLabel) {
    return (allLabel ? '<option value="">' + allLabel + '</option>' : '') + academies().map(function (a) { return '<option value="' + esc(a.code) + '"' + (sel === a.code ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('');
  }
  function shipOptions(o, cur) {
    var keys = ['paid', 'preparing', 'sent', 'arrived'];
    return keys.map(function (k) { return '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + esc(U.statusLabel(o, k)) + '</option>'; }).join('');
  }
  function viewOrders() {
    var list = filtered(), selCount = Object.keys(ui.sel).filter(function (k) { return ui.sel[k]; }).length;
    var h = '<section class="admin-sec" aria-labelledby="h-orders"><div class="sec-title"><h1 id="h-orders">주문 집계</h1><p class="hint">학원명 · 교재명 · 수량 · 수강생 · 연락처를 한 표에서 봅니다.</p></div>' + todo() +
      '<div class="filters"><div class="field"><label for="fa">학원</label><select class="select" id="fa" data-k="f-academy" data-testid="admin-filter-academy">' + academyOptions(ui.f.academy, '전체 학원') + '</select></div>' +
      '<div class="field"><label for="fs">배송 상태</label><select class="select" id="fs" data-k="f-ship" data-testid="admin-filter-ship">' +
      [['', '전체 상태'], ['pending', '발송 전 (결제 완료 · 준비 중)'], ['paid', '결제 완료'], ['preparing', '준비 중'], ['sent:academy', '학원으로 발송'], ['arrived:academy', '학원 도착'], ['sent:home', '택배 발송'], ['arrived:home', '택배 배송 완료'], ['refunded', '환불 완료']].map(function (o) {
        return '<option value="' + o[0] + '"' + (ui.f.ship === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label for="fq">찾기</label><input class="input" id="fq" type="search" data-k="f-q" data-testid="admin-search" placeholder="이름 일부 · 연락처 뒤 4자리 · 주문번호" value="' + esc(ui.f.q) + '"></div>' +
      '<button type="button" class="btn btn-secondary" data-testid="admin-csv" data-act="csv">엑셀(CSV) 내려받기</button></div>' +
      '<div class="view-row"><div class="seg inline" role="tablist" aria-label="보기">' +
      '<button type="button" role="tab" data-testid="admin-view-orders" data-act="view" data-view="orders" aria-selected="' + (ui.view === 'orders') + '">주문별</button>' +
      '<button type="button" role="tab" data-testid="admin-view-totals" data-act="view" data-view="totals" aria-selected="' + (ui.view === 'totals') + '">학원×교재 합계</button></div>' +
      '<div class="roster-ctl"><button type="button" class="btn btn-secondary" data-testid="admin-roster-print" data-act="roster"' + (ui.f.academy ? '' : ' disabled aria-describedby="roster-hint"') + '>배부 명단 인쇄</button>' +
      (ui.f.academy ? '' : '<span class="hint" id="roster-hint">학원을 하나 고르면 켜집니다</span>') + '</div></div>';
    if (ui.view === 'orders') {
      if (selCount) {
        var BULK = [['preparing', '준비 중'], ['sent', '학원으로 발송 · 발송'], ['arrived', '학원 도착 · 배송 완료']];
        var selOs = Object.keys(ui.sel).filter(function (k) { return ui.sel[k]; }).map(S.order).filter(Boolean);
        var change = selOs.filter(function (o) { return o.status !== 'refunded' && o.status !== ui.bulk; }).length, same = selCount - change;
        var toName = BULK.filter(function (b) { return b[0] === ui.bulk; })[0][1];
        h += '<div class="bulk" data-k="bulk" role="region" aria-label="선택한 주문 일괄 변경"><b>선택 <span class="num">' + selCount + '</span>건</b>' +
          '<label class="sr-only" for="bulk-to">바꿀 배송 상태</label><select class="select" id="bulk-to" data-k="bulk-to" data-testid="admin-bulk-ship">' +
          BULK.map(function (o) { return '<option value="' + o[0] + '"' + (ui.bulk === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
          '</select><button type="button" class="btn btn-primary" data-testid="admin-bulk-apply" data-act="bulk" data-k="bulk-apply"' + (change ? '' : ' disabled aria-describedby="bulk-why"') + '><span>일괄 변경 · <b class="num">' + change + '</b>건</span></button>' +
          '<button type="button" class="btn btn-ghost" data-act="unselect" data-k="bulk-unselect">선택 해제</button>' +
          (same ? '<p class="bulk-why" id="bulk-why" data-testid="admin-bulk-why" role="status">' + (change ? '이미 「' + esc(toName) + '」인 <span class="num">' + same + '</span>건은 그대로 둡니다.' : '고른 <span class="num">' + selCount + '</span>건이 모두 이미 「' + esc(toName) + '」라 바꿀 주문이 없어요. 바꿀 상태를 다르게 고르세요.') + '</p>' : '') + '</div>';
      }
      h += '<div class="table-wrap" data-k="orders-table" tabindex="0" role="region" aria-label="주문 표"><table class="agg agg-orders"><thead><tr>' +
        '<th scope="col"><label class="cell-check"><input type="checkbox" data-k="check-all" data-testid="admin-check-all" aria-label="보이는 주문 모두 선택"' + (list.length && list.filter(function (o) { return o.status !== 'refunded'; }).every(function (o) { return ui.sel[o.no]; }) ? ' checked' : '') + '></label></th>' +
        '<th scope="col">주문번호 · 주문일</th><th scope="col">학원 · 강좌</th><th scope="col">수강생 · 연락처</th><th scope="col">교재 × 수량</th><th scope="col" class="r">금액 · 결제</th><th scope="col">배송 상태</th></tr></thead><tbody>' +
        (list.length ? list.map(rowHtml).join('') : '<tr><td colspan="7" class="empty-cell">조건에 맞는 주문이 없어요.' + (ui.f.academy ? ' ' + esc(acName(ui.f.academy)) + '에 주문이 들어오면 여기에 쌓입니다.' : '') + '</td></tr>') +
        '</tbody></table></div>';
    } else h += totalsTable();
    return h + '</section>';
  }
  function rowHtml(o) {
    var a = S.academy(o.academy), ref = o.status === 'refunded', courses = {};
    o.items.forEach(function (i) { courses[i.courseName || courseName(a, i.course)] = 1; });
    return '<tr data-testid="admin-order-row" data-order="' + esc(o.no) + '" data-act="open" class="clickable' + (ref ? ' is-refunded' : '') + (ui.sel[o.no] ? ' is-selected' : '') + '">' +
      '<td><label class="cell-check"><input type="checkbox" data-k="row-check" data-testid="admin-row-check" data-order="' + esc(o.no) + '" aria-label="' + esc(o.no) + ' 선택"' + (ui.sel[o.no] ? ' checked' : '') + (ref ? ' disabled' : '') + '></label></td>' +
      '<td class="two"><button type="button" class="linkish ono" data-act="open" data-order="' + esc(o.no) + '"><b class="num">' + esc(o.no) + '</b><span class="num">' + U.dt(o.at) + '</span></button></td>' +
      '<td class="two"><b>' + esc(a ? a.name : o.academy) + '</b><span>' + esc(Object.keys(courses).join(', ')) + '</span></td>' +
      '<td class="two"><b>' + esc(o.studentName) + '</b><span class="num">' + esc(o.phone) + '</span></td>' +
      '<td class="two">' + o.items.map(function (i, k) { return k < 2 ? '<span class="item-line">' + esc(i.title) + ' <i class="num">× ' + i.qty + '</i></span>' : ''; }).join('') + (o.items.length > 2 ? '<span>외 ' + (o.items.length - 2) + '종</span>' : '') + '</td>' +
      '<td class="two r"><b class="num">' + (ref ? '<s>' + won(o.total) + '</s>' : won(o.total)) + '</b><span>' + U.METHOD[o.method] + ' · ' + (ref ? '환불' : '승인') + '</span></td>' +
      '<td><div class="ship">' + U.chip(o) + (ref ? '<span class="hint">집계 제외</span>' :
        '<label class="sr-only" for="ship-' + esc(o.no) + '">' + esc(o.no) + ' 배송 상태 바꾸기</label><select class="select" id="ship-' + esc(o.no) + '" data-k="ship-' + esc(o.no) + '" data-testid="admin-ship-select" data-order="' + esc(o.no) + '">' + shipOptions(o, o.status) + '</select>') + '</div></td></tr>';
  }
  function totalsRows() {
    var map = {}, rows = [];
    filtered({ noSearch: true }).forEach(function (o) {
      if (o.status === 'refunded') return;
      o.items.forEach(function (i) {
        var k = o.academy + '|' + i.book;
        if (!map[k]) { map[k] = { academy: o.academy, book: i.book, title: i.title, qty: 0, amount: 0, orders: 0, pend: 0 }; rows.push(map[k]); }
        map[k].qty += i.qty; map[k].amount += i.qty * i.price; map[k].orders += 1; if (pending(o)) map[k].pend += i.qty;
      });
    });
    rows.sort(function (x, y) { return acName(x.academy).localeCompare(acName(y.academy), 'ko') || x.title.localeCompare(y.title, 'ko'); });
    return rows;
  }
  function totalsTable() {
    var rows = totalsRows(), q = 0, amt = 0;
    rows.forEach(function (r) { q += r.qty; amt += r.amount; });
    return '<div class="table-wrap" tabindex="0" role="region" aria-label="학원×교재 합계 표"><table class="agg agg-totals"><thead><tr><th scope="col">학원</th><th scope="col">교재</th><th scope="col">출판사</th><th scope="col" class="r">주문 건수</th><th scope="col" class="r">수량</th><th scope="col" class="r">발송 전 수량</th><th scope="col" class="r">금액</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (r) { var b = S.book(r.book); return '<tr data-testid="admin-total-row" data-academy="' + esc(r.academy) + '" data-book="' + esc(r.book) + '"><td>' + esc(acName(r.academy)) + '</td><td><b>' + esc(r.title) + '</b></td><td>' + esc(b ? b.publisher : '') + '</td><td class="r num">' + r.orders + '</td><td class="r num"><b>' + r.qty + '</b></td><td class="r num">' + r.pend + '</td><td class="r num">' + won(r.amount) + '</td></tr>'; }).join('') +
        '<tr class="sum-row"><td colspan="4"><b>합계</b> <span class="hint">환불 건 제외</span></td><td class="r num"><b>' + q + '</b></td><td></td><td class="r num"><b>' + won(amt) + '</b></td></tr>'
        : '<tr><td colspan="7" class="empty-cell">합계에 넣을 주문이 없어요.</td></tr>') + '</tbody></table></div>';
  }
  function csv() {
    var lines = [['주문일', '주문번호', '학원', '강좌', '수강생', '연락처', '교재 × 수량', '총 수량', '금액', '결제수단', '승인번호', '받는 방법', '배송 상태']];
    filtered().forEach(function (o) {
      var cs = {}, q = 0; o.items.forEach(function (i) { cs[i.courseName] = 1; q += i.qty; });
      lines.push([U.dateOnly(o.at), '="' + o.no + '"', acName(o.academy), Object.keys(cs).join(' / '), o.studentName, '="' + o.phone + '"', o.items.map(function (i) { return i.title + ' × ' + i.qty; }).join(' / '), q, o.total, U.METHOD[o.method], '="' + o.approval + '"', o.receive === 'home' ? '집' : '학원', U.statusLabel(o)]);
    });
    var text = lines.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) && c.indexOf('="') !== 0 ? '"' + c.replace(/"/g, '""') + '"' : (c.indexOf('="') === 0 ? '"' + c.replace(/"/g, '""') + '"' : c); }).join(','); }).join('\r\n');
    U.download('주문집계_' + U.dateOnly(Date.now()).replace(/\./g, '') + (ui.f.academy ? '_' + acName(ui.f.academy) : '') + '.csv', new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  }
  function setStatus(nos, st) {
    var n = 0;
    S.update(function (s) { s.orders.forEach(function (o) { if (nos.indexOf(o.no) >= 0 && o.status !== 'refunded' && o.status !== st) { o.status = st; o.history.push({ s: st, at: Date.now() }); n++; } }); });
    return n;
  }

  // ── 주문 상세 서랍 ──
  function drawer() {
    var o = S.order(ui.drawer); if (!o) return '';
    var a = S.academy(o.academy), ref = o.status === 'refunded';
    return '<div class="drawer-host"><div class="scrim" data-act="close-drawer"></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-title" data-testid="admin-order-detail">' +
      '<div class="drawer-top"><h2 id="dr-title">주문 <span class="num">' + esc(o.no) + '</span></h2><button type="button" class="btn btn-ghost" data-act="close-drawer" data-k="drawer-close">닫기</button></div>' +
      '<section class="dr-sec"><h3>결제</h3><dl class="facts"><div><dt>상태</dt><dd>' + (ref ? '<span class="chip" data-s="refunded">환불 완료</span>' : '<span class="chip" data-s="paid">결제 완료</span>') + '</dd></div>' +
      '<div><dt>수단</dt><dd>' + U.METHOD[o.method] + '</dd></div><div><dt>승인번호</dt><dd class="num">' + esc(o.approval) + '</dd></div><div><dt>승인 일시</dt><dd class="num">' + U.dateOnly(o.at) + ' ' + U.dt(o.at).split(' ')[1] + '</dd></div>' +
      '<div><dt>금액</dt><dd class="num"><b>' + won(o.total) + '</b>' + (o.shipFee ? ' (배송비 ' + won(o.shipFee) + ' 포함)' : '') + '</dd></div>' +
      (ref ? '<div><dt>환불</dt><dd>' + esc(o.refund.reason) + ' · ' + U.dt(o.refund.at) + '</dd></div>' : '') + '</dl>' +
      (ref ? '' : ui.refund ? '<div class="refund-box" role="group" aria-label="환불"><div class="field"><label for="rf">환불 사유</label><select class="select" id="rf" data-k="refund-reason" data-testid="admin-refund-reason"><option value="">사유를 고르세요</option>' +
        ['수강 취소', '중복 주문', '다른 교재 주문', '교재 파손·오배송', '기타'].map(function (r) { return '<option' + (ui.reason === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') + '</select></div>' +
        '<p class="hint">전액 ' + won(o.total) + '을 되돌립니다. 데모라 실제 환불은 일어나지 않습니다. 부분 환불은 계약 범위 밖입니다.</p>' +
        '<div class="row"><button type="button" class="btn btn-danger" data-testid="admin-refund-confirm" data-act="refund-confirm"' + (ui.reason ? '' : ' disabled') + '>전액 환불 확정</button><button type="button" class="btn btn-ghost" data-act="refund-cancel">그만두기</button></div></div>'
        : '<button type="button" class="btn btn-danger" data-testid="admin-refund" data-act="refund">전액 환불</button>') + '</section>' +
      '<section class="dr-sec"><h3>배송</h3><dl class="facts"><div><dt>받는 방법</dt><dd>' + (o.receive === 'home' ? '집으로 받기 · ' + esc(o.addr) : '학원에서 받기 · ' + esc(a ? a.name : '')) + '</dd></div>' +
      '<div><dt>지금 상태</dt><dd>' + U.chip(o) + '</dd></div></dl>' +
      (o.receive === 'home' && !ref ? '<div class="field"><label for="trk">송장번호</label><div class="inline-input"><input class="input num" id="trk" data-k="tracking" data-testid="admin-tracking" data-order="' + esc(o.no) + '" value="' + esc(o.tracking) + '" placeholder="택배 송장번호"><button type="button" class="btn btn-secondary" data-act="save-tracking" data-order="' + esc(o.no) + '">저장</button></div><p class="hint">저장하면 학부모 주문 상세에 송장번호가 보입니다.</p></div>' : '') +
      '</section>' +
      '<section class="dr-sec"><h3>주문자</h3><dl class="facts"><div><dt>수강생</dt><dd>' + esc(o.studentName) + '</dd></div><div><dt>보호자 연락처</dt><dd class="num">' + esc(o.phone) + '</dd></div>' +
      '<div><dt>학원</dt><dd>' + esc(a ? a.name : o.academy) + '</dd></div><div><dt>교재</dt><dd>' + o.items.map(function (i) { return esc(i.courseName) + ' · ' + esc(i.title) + ' × ' + i.qty; }).join('<br>') + '</dd></div></dl></section>' +
      '<section class="dr-sec"><h3>피드백</h3><p data-testid="admin-feedback" class="fb-line">' + (o.feedback ? '<b>' + esc({ easy: '쉬웠어요', ok: '보통', hard: '불편했어요' }[o.feedback.score] || '') + '</b>' + (o.feedback.text ? ' · “' + esc(o.feedback.text) + '”' : '') : '<span class="hint">아직 남긴 피드백이 없어요.</span>') + '</p></section>' +
      '</aside></div>';
  }

  // ── 배부 명단 ──
  function roster() {
    var a = S.academy(ui.f.academy); if (!a) return '';
    var list = filtered({ noSearch: true }).filter(function (o) { return o.status !== 'refunded'; });
    var homeN = list.filter(function (o) { return o.receive === 'home'; }).length;
    var books = 0; list.forEach(function (o) { o.items.forEach(function (i) { books += i.qty; }); });
    list = list.slice().sort(function (x, y) { return x.studentName.localeCompare(y.studentName, 'ko'); });
    return '<div class="modal-host print-target"><div class="scrim" data-act="close-roster"></div><div class="modal" role="dialog" aria-modal="true" aria-labelledby="rs-title">' +
      '<div class="modal-bar no-print"><b>배부 명단 미리보기</b><span class="row"><button type="button" class="btn btn-secondary" data-act="print">인쇄</button><button type="button" class="btn btn-ghost" data-act="close-roster" data-k="roster-close">닫기</button></span></div>' +
      '<div class="modal-send no-print">' + sendBtn(a.code, list.filter(function (o) { return o.receive !== 'home' && pending(o); }).map(function (o) { return o.no; })) + '</div>' +
      '<article class="sheet" data-testid="roster-sheet"><header class="sheet-head"><p class="qr-kicker">교재 배부 명단 · 상자에 함께 넣어 주세요</p><h3 id="rs-title">' + esc(a.name) + '</h3>' +
      '<p class="meta">출고일 <span class="num">' + U.dateOnly(Date.now()) + '</span> · 학생 <span class="num">' + list.length + '</span>명 · 교재 <span class="num">' + books + '</span>권' + (ui.f.ship ? ' · 상태 필터 적용' : '') + '</p></header>' +
      '<div class="scroll"><table><thead><tr><th scope="col">학생 이름</th><th scope="col">강좌</th><th scope="col">교재 × 수량</th><th scope="col">보호자 연락처</th><th scope="col">받았음</th></tr></thead><tbody>' +
      (list.length ? list.map(function (o) {
        var cs = {}; o.items.forEach(function (i) { cs[i.courseName] = 1; });
        var home = o.receive === 'home';
        return '<tr data-testid="roster-row" data-order="' + esc(o.no) + '"' + (home ? ' class="is-home"' : '') + '><td><b>' + esc(o.studentName) + '</b></td><td>' + esc(Object.keys(cs).join(', ')) + '</td><td>' + o.items.map(function (i) { return esc(i.title) + ' × ' + i.qty; }).join('<br>') + (home ? '<br><small>집으로 택배 · 상자에 없음</small>' : '') + '</td><td class="num">' + esc(U.maskPhone(o.phone)) + '</td><td><span class="tick check-cell" role="img" aria-label="받았음 체크칸"></span></td></tr>';
      }).join('') : '<tr><td colspan="5">이 학원에 나눠 줄 주문이 없어요.</td></tr>') + '</tbody></table></div>' +
      '<footer class="foot"><span>판매: ' + esc(App.SELLER) + ' · 환불 건 제외' + (homeN ? ' · 집으로 받는 ' + homeN + '건은 택배로 따로 보냄' : '') + '</span><span>연락처는 가운데를 가렸습니다</span></footer></article></div></div>';
  }

  // ── 배부 명단 탭: 학원 하나 → 이번 상자 명단 → 인쇄 · 「발송 전 n건 학원으로 발송」 ──
  function viewRoster() {
    var code = ui.rosterCode && S.academy(ui.rosterCode) ? ui.rosterCode : 'haneul', a = S.academy(code);
    var box = boxOrders(code), js = ui.justSent && ui.justSent.code === code ? ui.justSent.nos.map(S.order).filter(function (o) { return o && o.status !== 'refunded'; }) : [];
    var showing = box.length ? box : js, sentView = !box.length && js.length;
    var homeP = S.get().orders.filter(function (o) { return o.academy === code && o.receive === 'home' && pending(o); }).length;
    var today = S.get().orders.filter(function (o) { return o.academy === code && U.isToday(o.at); }).length;
    var books = 0; showing.forEach(function (o) { o.items.forEach(function (i) { books += i.qty; }); });
    var list = showing.slice().sort(function (x, y) { return x.studentName.localeCompare(y.studentName, 'ko'); });
    var h = '<section class="admin-sec" aria-labelledby="h-roster"><div class="sec-title"><h1 id="h-roster">배부 명단</h1><p class="hint">학원 하나를 고르면 이번 상자에 넣을 명단이 나옵니다. 인쇄해 상자에 넣고, 한 번에 「학원으로 발송」합니다.</p></div>' +
      '<div class="roster-tools"><div class="field"><label for="ra">학원</label><select class="select" id="ra" data-k="roster-academy" data-testid="admin-roster-academy">' + academyOptions(code) + '</select></div>' +
      '<p class="roster-count"><span>발송 전 · 학원에서 받기 <b class="num">' + box.length + '</b>건</span><span>오늘 주문 <b class="num">' + today + '</b>건</span>' + (homeP ? '<span class="hint">집으로 받는 발송 전 ' + homeP + '건은 주문 집계에서 송장과 함께 처리</span>' : '') + '</p>' +
      '<div class="row roster-acts"><button type="button" class="btn btn-secondary" data-act="print-tab"' + (list.length ? '' : ' disabled') + '>명단 인쇄</button>' + sendBtn(code, box.map(function (o) { return o.no; })) + '</div></div>' +
      (sentView ? '<p class="alert success" role="status"><b>방금 학원으로 보낸 상자</b><span>아래 ' + js.length + '명은 「학원으로 발송」으로 바뀌었고, 학부모 주문 화면에도 바로 보입니다.</span></p>' : '') +
      '<article class="sheet" data-testid="roster-sheet"><header class="sheet-head"><p class="qr-kicker">교재 배부 명단 · 상자에 함께 넣어 주세요</p><h2 class="sheet-title">' + esc(a.name) + '</h2>' +
      '<p class="meta">출고일 <span class="num">' + U.dateOnly(Date.now()) + '</span> · 학생 <span class="num">' + list.length + '</span>명 · 교재 <span class="num">' + books + '</span>권</p></header>' +
      '<div class="scroll"><table><thead><tr><th scope="col">학생 이름</th><th scope="col">강좌</th><th scope="col">교재 × 수량</th><th scope="col">보호자 연락처</th><th scope="col">받았음</th></tr></thead><tbody>' +
      (list.length ? list.map(function (o) {
        var cs = {}; o.items.forEach(function (i) { cs[i.courseName] = 1; });
        return '<tr data-testid="roster-row" data-order="' + esc(o.no) + '"><td><b>' + esc(o.studentName) + '</b></td><td>' + esc(Object.keys(cs).join(', ')) + '</td><td>' + o.items.map(function (i) { return esc(i.title) + ' × ' + i.qty; }).join('<br>') + '</td><td class="num">' + esc(U.maskPhone(o.phone)) + '</td><td><span class="tick check-cell" role="img" aria-label="받았음 체크칸"></span></td></tr>';
      }).join('') : '<tr><td colspan="5">이 학원에 지금 보낼 주문이 없어요. 새 주문이 들어오면 여기에 쌓입니다.</td></tr>') + '</tbody></table></div>' +
      '<footer class="foot"><span>판매: ' + esc(App.SELLER) + ' · 환불 건 제외 · 학원에서 받는 주문만</span><span>연락처는 가운데를 가렸습니다</span></footer></article></section>';
    return h;
  }

  // ── 결제 내역 ──
  function viewPay() {
    var list = S.get().orders.filter(function (o) { return !ui.payFilter || (ui.payFilter === 'refunded' ? o.status === 'refunded' : o.status !== 'refunded'); });
    var sum = 0; list.forEach(function (o) { if (o.status !== 'refunded') sum += o.total; });
    return '<section class="admin-sec" aria-labelledby="h-pay"><div class="sec-title"><h1 id="h-pay">결제 내역</h1><p class="hint">학부모 전화가 오면 주문번호나 이름으로 찾아 승인번호·금액을 확인합니다.</p></div>' +
      '<div class="filters filters-pay"><div class="field"><label for="pf">결제 상태</label><select class="select" id="pf" data-k="pay-filter" data-testid="admin-pay-filter">' +
      [['', '전체'], ['paid', '결제'], ['refunded', '환불']].map(function (o) { return '<option value="' + o[0] + '"' + (ui.payFilter === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<p class="pay-sum">' + list.length + '건 · 결제 금액 <b class="num">' + won(sum) + '</b> <span class="hint">(환불 제외)</span></p></div>' +
      '<div class="table-wrap" tabindex="0" role="region" aria-label="결제 내역 표"><table class="agg"><thead><tr><th scope="col">승인 일시</th><th scope="col">주문번호</th><th scope="col">학원</th><th scope="col">학생</th><th scope="col">연락처</th><th scope="col">수단</th><th scope="col">승인번호</th><th scope="col" class="r">금액</th><th scope="col">상태</th></tr></thead><tbody>' +
      list.map(function (o) {
        var ref = o.status === 'refunded';
        return '<tr data-testid="admin-pay-row" data-order="' + esc(o.no) + '" class="' + (ref ? 'is-refunded' : '') + '"><td class="num">' + U.dt(o.at) + '</td><td><button type="button" class="linkish num" data-act="open" data-order="' + esc(o.no) + '">' + esc(o.no) + '</button></td><td>' + esc(acName(o.academy)) + '</td><td>' + esc(o.studentName) + '</td><td class="num">' + esc(o.phone) + '</td><td>' + U.METHOD[o.method] + '</td><td class="num">' + esc(o.approval) + '</td><td class="r num">' + (ref ? '<s>' + won(o.total) + '</s>' : won(o.total)) + '</td><td>' + (ref ? '<span class="chip" data-s="refunded">환불 완료</span>' : '<span class="chip" data-s="paid">결제 완료</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
  }

  // ── 학원: 등록 → 만들어진 것 ──
  function viewAcademies() {
    var A = ui.acad, q = A.search.trim();
    var list = academies().filter(function (a) { return !q || a.name.indexOf(q) >= 0 || a.area.indexOf(q) >= 0; });
    var orders = S.get().orders;
    var h = '<section class="admin-sec" aria-labelledby="h-reg"><div class="sec-title"><h1 id="h-reg">학원</h1><p class="hint">학원 하나를 등록하면 전용 링크 · QR 안내문 · 지정 교재 · 집계 줄이 한 번에 생깁니다.</p></div>' +
      '<form class="reg' + (A.guard ? ' is-guard' : '') + '" data-act-form="register" novalidate aria-labelledby="h-reg2"><h2 id="h-reg2" class="reg-title"><span class="reg-n">1</span>학원 하나 등록</h2>' +
      '<div class="reg-fields"><div class="field"><label for="an">학원 이름 <span class="req">필수</span></label><input class="input" id="an" data-k="ac-name" data-testid="admin-academy-name" placeholder="예: 새봄수학학원(가상)" value="' + esc(A.name) + '"' + (A.err.name ? ' aria-invalid="true" aria-describedby="an-err"' : '') + '>' + (A.err.name ? '<p class="err" id="an-err">' + esc(A.err.name) + '</p>' : '') + '</div>' +
      '<div class="field"><label for="aa">지역</label><input class="input" id="aa" data-k="ac-area" data-testid="admin-academy-area" placeholder="예: 성남시 분당구" value="' + esc(A.area) + '"></div>' +
      '<div class="field"><label for="acf">지정 교재 복사 원본</label><select class="select" id="acf" data-k="ac-copy" data-testid="admin-academy-copy-from">' +
      academies().map(function (a) { return '<option value="' + esc(a.code) + '"' + (A.copyFrom === a.code ? ' selected' : '') + '>' + esc(a.name) + ' (강좌 ' + a.courses.length + ')</option>'; }).join('') +
      '<option value=""' + (A.copyFrom === '' ? ' selected' : '') + '>복사 안 함 (빈 학원)</option></select></div>' +
      '<button type="submit" class="btn btn-primary btn-reg" data-testid="admin-academy-submit">등록하고 QR 만들기</button></div>' +
      (A.guard ? '<p class="guard-note">새 학기·새 학원은 비슷한 학원의 지정을 그대로 복사해 시작합니다. 강좌 이름·교재만 고치면 됩니다.</p>' : '') + '</form>';
    var sel = A.selected && S.academy(A.selected);
    if (sel) h += made(sel, orders);
    h += '<section class="ac-list" aria-labelledby="h-aclist"><div class="list-head"><h2 id="h-aclist">거래 학원 <span class="num">' + academies().length + '</span>곳</h2>' +
      '<div class="field search"><label class="sr-only" for="as">학원 찾기</label><input class="input" id="as" type="search" data-k="ac-search" data-testid="admin-academy-search" placeholder="학원 이름 · 지역으로 찾기" value="' + esc(A.search) + '"></div></div>' +
      '<div class="table-wrap" tabindex="0" role="region" aria-label="학원 표"><table class="agg"><thead><tr><th scope="col">학원</th><th scope="col">지역</th><th scope="col" class="r">강좌</th><th scope="col" class="r">지정 교재</th><th scope="col" class="r">주문</th><th scope="col" class="r">발송 전</th><th scope="col">전용 주소</th><th scope="col"><span class="sr-only">열기</span></th></tr></thead><tbody>' +
      (list.length ? list.map(function (a) {
        var os = orders.filter(function (o) { return o.academy === a.code; }), books = {};
        a.courses.forEach(function (c) { c.books.forEach(function (b) { books[b] = 1; }); });
        return '<tr data-testid="admin-academy-row" data-code="' + esc(a.code) + '" data-act="select-ac" class="clickable' + (A.selected === a.code ? ' is-selected' : '') + '"><td><b>' + esc(a.name) + '</b>' + (a.seed ? '' : ' <span class="tag-new">새로 등록</span>') + '</td><td>' + esc(a.area) + '</td><td class="r num">' + a.courses.length + '</td><td class="r num">' + Object.keys(books).length + '</td><td class="r num">' + os.length + '</td><td class="r num">' + os.filter(pending).length + '</td><td class="num">/a/' + esc(a.code) + '</td>' +
          '<td><button type="button" class="btn btn-secondary btn-sm" data-act="select-ac" data-code="' + esc(a.code) + '">QR · 교재 지정</button></td></tr>';
      }).join('') : '<tr><td colspan="8" class="empty-cell">“' + esc(q) + '”에 맞는 학원이 없어요.</td></tr>') + '</tbody></table></div></section></section>';
    return h;
  }
  function made(a, orders) {
    var A = ui.acad, url = shopUrl(a), fresh = A.justCreated === a.code;
    var os = orders.filter(function (o) { return o.academy === a.code; }), pend = os.filter(pending).length, sum = 0, qty = 0;
    os.forEach(function (o) { if (o.status !== 'refunded') { sum += o.total; o.items.forEach(function (i) { qty += i.qty; }); } });
    var bookSet = {}; a.courses.forEach(function (c) { c.books.forEach(function (b) { bookSet[b] = 1; }); });
    return '<section class="made" id="made" aria-labelledby="h-made">' +
      '<div class="made-head"><h2 id="h-made">' + (fresh ? '<span class="reg-n">2</span>방금 만들어진 것 · ' : '') + esc(a.name) + '</h2>' +
      '<p class="hint">' + (fresh ? '등록 한 번으로 아래 네 가지가 생겼습니다. 학원에는 QR 안내문이나 링크만 보내면 됩니다.' : '이 학원의 링크 · QR 안내문 · 지정 교재 · 집계 줄') + '</p>' +
      '<button type="button" class="btn btn-ghost" data-act="close-made">접기</button></div>' +
      '<div class="made-grid">' +
      // ① 링크
      '<article class="made-card made-link"><h3><span class="mk">①</span>전용 주문 링크</h3><p class="url-big num" data-testid="admin-academy-url">/a/' + esc(a.code) + '</p>' +
      '<p class="url-full" title="' + esc(url) + '">' + esc(url) + '</p>' +
      '<div class="row"><button type="button" class="btn btn-secondary" data-testid="admin-link-copy" data-act="copy-link" data-code="' + esc(a.code) + '">링크 복사</button>' +
      '<a class="btn btn-ghost" href="' + esc(url) + '" target="_blank" rel="noopener">새 창에서 열기</a></div>' +
      '<p class="note-line" data-testid="admin-url-note">' + (a.seed ? '실제 서비스 주소는 <b>/a/' + esc(a.code) + '</b>처럼 짧고, 학원 정보는 서버에 있습니다.' : '시제품은 서버가 없어 학원 이름·지역·복사 원본을 주소에 함께 담았습니다. 등록 뒤 바꾼 강좌·교재는 휴대폰에 넘어가지 않습니다. 실제 주소는 <b>/a/' + esc(a.code) + '</b>입니다.') + '</p>' +
      // ④ 집계 줄
      '<h3 class="mt"><span class="mk">④</span>주문 집계 줄</h3><div class="table-wrap"><table class="agg agg-mini"><thead><tr><th scope="col">학원</th><th scope="col" class="r">주문</th><th scope="col" class="r">발송 전</th><th scope="col" class="r">금액</th></tr></thead><tbody>' +
      '<tr data-testid="admin-made-row"><td class="wrap"><b>' + esc(a.name) + '</b></td><td class="r num">' + os.length + '건</td><td class="r num">' + pend + '건</td><td class="r num">' + won(sum) + '<span class="sub">교재 ' + qty + '권</span></td></tr></tbody></table></div>' +
      '<p class="hint">' + (os.length ? '주문 집계에서 학원을 골라 출고·배부 명단을 처리합니다.' : '아직 0건입니다. 학부모가 QR로 주문하면 여기와 주문 집계에 바로 쌓입니다.') + '</p>' +
      '<button type="button" class="btn btn-secondary" data-act="goto-orders" data-code="' + esc(a.code) + '">주문 집계에서 보기</button></article>' +
      // ② QR 안내문
      '<article class="made-card made-qr"><h3><span class="mk">②</span>QR 안내문 <small>인쇄해서 학원에 전달</small></h3>' +
      '<div class="qr-card poster" data-testid="admin-qr-poster"><p class="qr-kicker">교재 주문 안내</p><p class="qr-who">' + esc(a.name) + '</p>' +
      '<div class="qr-box" data-testid="admin-academy-qr">' + App.qr.svg(url, a.name + ' 교재 주문 화면 QR') + '</div>' +
      '<p class="qr-say">휴대폰 카메라로 찍으면<br>지정 교재 주문 화면이 열립니다.</p><p class="qr-url num">…/a/' + esc(a.code) + '</p>' +
      '<p class="qr-seller">판매: ' + esc(App.SELLER) + ' · 결제 · 배송 · 환불 문의는 총판이 받습니다.</p></div>' +
      '<div class="row"><button type="button" class="btn btn-secondary" data-testid="admin-qr-download" data-act="qr-png" data-code="' + esc(a.code) + '">QR 이미지 저장</button>' +
      '<button type="button" class="btn btn-ghost" data-act="print-poster">안내문 인쇄</button></div></article>' +
      '</div>' +
      // ③ 지정 교재
      '<article class="made-card made-match"><div class="match-head"><h3><span class="mk">③</span>지정 교재 <small>강좌 <span class="num">' + a.courses.length + '</span>개 · 교재 <span class="num">' + Object.keys(bookSet).length + '</span>권' + (a.copyFrom && fresh ? ' · ' + esc(acName(a.copyFrom)) + '에서 복사' : '') + '</small></h3>' +
      '<div class="field"><label for="cpf">복사해 오기</label><select class="select" id="cpf" data-k="copy-from" data-testid="admin-copy-from" data-code="' + esc(a.code) + '"><option value="">다른 학원 · 지난 학기에서 가져오기…</option>' +
      academies().filter(function (x) { return x.code !== a.code; }).map(function (x) { return '<option value="' + esc(x.code) + '">' + esc(x.name) + ' (강좌 ' + x.courses.length + ')</option>'; }).join('') + '<option value="last-term">지난 학기 지정 · ' + esc(S.get().lastTerm.label) + '</option></select></div></div>' +
      '<p class="hint">체크하면 바로 학부모 화면에 반영됩니다. 학부모는 학년 → 강좌를 고르면 여기서 체크한 교재만 봅니다.</p>' +
      '<div class="field match-search"><label for="ms">교재 찾기</label><input class="input" id="ms" type="search" data-k="match-search" data-testid="admin-match-search" placeholder="교재명 · 출판사 (비우면 학년 교재만)" value="' + esc(A.match) + '"></div>' +
      matrix(a) +
      '<div class="course-add"><h4>강좌 추가</h4><div class="ca-fields"><div class="field"><label for="cl">학년</label><select class="select" id="cl" data-k="course-level" data-testid="admin-course-level">' + ['초', '중', '고'].map(function (l) { return '<option' + (A.course.level === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="cn">강좌 이름</label><input class="input" id="cn" data-k="course-name" data-testid="admin-course-name" placeholder="예: 중2 수학 B반" value="' + esc(A.course.name) + '"></div>' +
      '<div class="field"><label for="ct">수업 시간</label><input class="input" id="ct" data-k="course-time" data-testid="admin-course-time" placeholder="예: 화·목 18:00" value="' + esc(A.course.time) + '"></div>' +
      '<button type="button" class="btn btn-secondary" data-testid="admin-course-add" data-act="course-add" data-code="' + esc(a.code) + '">강좌 추가</button></div>' + (A.courseErr ? '<p class="err">' + esc(A.courseErr) + '</p>' : '') + '</div>' +
      '</article></section>';
  }
  function matrix(a) {
    var q = ui.acad.match.trim(), books = S.get().books;
    var out = ['초', '중', '고'].map(function (lv) {
      var cs = a.courses.filter(function (c) { return c.level === lv; });
      if (!cs.length) return '';
      var rows = books.filter(function (b) { return q ? (b.title.indexOf(q) >= 0 || b.publisher.indexOf(q) >= 0) : (b.level === lv || cs.some(function (c) { return c.books.indexOf(b.id) >= 0; })); });
      return '<div class="table-wrap"><table class="agg matrix"><caption>' + lv + (lv === '초' ? '등' : lv === '중' ? '학교' : '등학교') + ' 강좌 <span class="num">' + cs.length + '</span>개</caption><thead><tr><th scope="col">교재</th>' +
        cs.map(function (c) { return '<th scope="col" class="mc"><b>' + esc(c.name) + '</b><span>' + esc(c.time) + ' · ' + c.books.length + '권</span></th>'; }).join('') + '</tr></thead><tbody>' +
        (rows.length ? rows.map(function (b) {
          return '<tr><th scope="row" class="mb"><b>' + esc(b.title) + '</b><span>' + esc(b.publisher) + ' · ' + b.level + ' · ' + won(b.sale) + (b.stock === 'out' ? ' · 품절' : '') + '</span></th>' + cs.map(function (c) {
            var on = c.books.indexOf(b.id) >= 0;
            return '<td class="mc"><label class="cell-check"><input type="checkbox" data-k="match" data-testid="admin-match" data-course="' + esc(c.id) + '" data-book="' + b.id + '"' + (on ? ' checked' : '') + '><span class="sr-only">' + esc(c.name) + ' · ' + esc(b.title) + ' 지정</span></label></td>';
          }).join('') + '</tr>';
        }).join('') : '<tr><td colspan="' + (cs.length + 1) + '" class="empty-cell">“' + esc(q) + '”에 맞는 교재가 없어요.</td></tr>') + '</tbody></table></div>';
    }).join('');
    return out || '<div class="state"><span class="ico" aria-hidden="true">0</span><b>아직 강좌가 없어요</b><p>아래에서 강좌를 추가하거나, 위 「복사해 오기」로 다른 학원 지정을 가져오세요.</p></div>';
  }
  function register() {
    var A = ui.acad; A.err = {};
    var name = A.name.trim(), area = A.area.trim();
    if (!name) A.err.name = '학원 이름을 적어 주세요.';
    else if (academies().some(function (a) { return a.name === name; })) A.err.name = '같은 이름의 학원이 이미 있어요.';
    if (A.err.name) { render(); var el = root.querySelector('[data-k="ac-name"]'); if (el) el.focus(); return; }
    var code = S.newCode(), from = A.copyFrom;
    S.update(function (s) { s.academies.unshift({ code: code, name: name, area: area, courses: from ? S.copyCourses(from, code) : [], createdAt: Date.now(), seed: false, copyFrom: from || '' }); });
    A.selected = code; A.justCreated = code; A.name = ''; A.area = ''; A.guard = false; A.match = '';
    render();
    var a = S.academy(code);
    U.tellTop({ type: 'registered', code: code, url: shopUrl(a), name: name });
    U.toast(name + ' 등록 완료 · 링크와 QR 안내문이 생겼어요');
    var m = document.getElementById('made'); if (m) U.scrollToEl(m, 'start');
  }

  // ── 교재 ──
  function blankBook() { return { id: null, title: '', publisher: '', level: '중', subject: '수학', isbn: '', fixed: true, list: '', sale: '', stock: 'ok', intro: '' }; }
  function bookErr(f) {
    var e = {};
    if (!String(f.title).trim()) e.title = '교재명을 적어 주세요.';
    if (!String(f.publisher).trim()) e.publisher = '출판사를 적어 주세요.';
    var list = Number(f.list), sale = Number(f.sale);
    if (!list || list < 100) e.list = '정가를 원 단위로 적어 주세요.';
    if (!sale || sale < 100) e.sale = '판매가를 원 단위로 적어 주세요.';
    else if (list && sale > list) e.sale = '판매가가 정가보다 높아요.';
    if (f.fixed && list && sale && sale < Math.ceil(list * 0.9)) e.price = '도서정가제 대상이라 판매가는 정가의 90%인 ' + won(Math.ceil(list * 0.9 / 10) * 10) + ' 이상이어야 해요. 지금은 ' + Math.round((1 - sale / list) * 100) + '% 할인이라 저장할 수 없습니다.';
    return e;
  }
  function viewBooks() {
    var B = ui.books, q = B.q.trim(), all = S.get().books, acs = academies();
    var list = all.filter(function (b) { return (!B.level || b.level === B.level) && (!B.subject || b.subject === B.subject) && (!q || b.title.indexOf(q) >= 0 || b.publisher.indexOf(q) >= 0 || (b.isbn || '').indexOf(q) >= 0); });
    var h = '<section class="admin-sec" aria-labelledby="h-books"><div class="sec-title"><h1 id="h-books">교재</h1><p class="hint">정가제 대상 교재는 정가의 90% 아래로 판매가를 저장할 수 없습니다.</p></div>';
    if (B.editing) h += editor();
    h += '<div class="filters filters-books"><div class="field"><label for="bl">학년</label><select class="select" id="bl" data-k="b-level"><option value="">전체 학년</option>' + ['초', '중', '고'].map(function (l) { return '<option' + (B.level === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="bs">과목</label><select class="select" id="bs" data-k="b-subject"><option value="">전체 과목</option>' + SUBJECTS.map(function (s) { return '<option' + (B.subject === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="bq">찾기</label><input class="input" id="bq" type="search" data-k="b-q" placeholder="교재명 · 출판사 · ISBN" value="' + esc(B.q) + '"></div>' +
      '<button type="button" class="btn btn-secondary" data-testid="admin-book-new" data-act="book-new">교재 등록</button></div>' +
      '<div class="table-wrap" tabindex="0" role="region" aria-label="교재 표"><table class="agg"><thead><tr><th scope="col">교재명</th><th scope="col">과목</th><th scope="col">학년</th><th scope="col" class="r">정가</th><th scope="col" class="r">판매가</th><th scope="col" class="r">할인율</th><th scope="col">정가제</th><th scope="col">재고</th><th scope="col" class="r">쓰는 학원</th><th scope="col"><span class="sr-only">수정</span></th></tr></thead><tbody>' +
      list.map(function (b) {
        var used = acs.filter(function (a) { return a.courses.some(function (c) { return c.books.indexOf(b.id) >= 0; }); }).length;
        return '<tr data-testid="admin-book-row" data-book="' + b.id + '" data-act="book-edit" class="clickable' + (B.editing === b.id ? ' is-selected' : '') + '"><td class="two"><b>' + esc(b.title) + '</b><span>' + esc(b.publisher) + (b.isbn ? ' · ISBN ' + esc(b.isbn) : '') + '</span></td><td>' + esc(b.subject) + '</td><td>' + b.level + '</td>' +
          '<td class="r num">' + won(b.list) + '</td><td class="r num"><b>' + won(b.sale) + '</b></td><td class="r num">' + U.rate(b) + '%</td><td>' + (b.fixed ? '대상' : '아님') + '</td><td>' + U.stockChip(b) + '</td><td class="r num">' + used + '곳</td>' +
          '<td><button type="button" class="btn btn-secondary btn-sm" data-act="book-edit" data-book="' + b.id + '">수정</button></td></tr>';
      }).join('') + '</tbody></table></div></section>';
    return h;
  }
  function editor() {
    var B = ui.books, f = B.form, e = bookErr(f), show = function (k) { return (B.tried || k === 'price') && e[k]; };
    var floor = f.fixed && Number(f.list) ? Math.ceil(Number(f.list) * 0.9 / 10) * 10 : 0;
    function inp(k, label, attrs, req) { return '<div class="field"><label for="bk-' + k + '">' + label + (req ? ' <span class="req">필수</span>' : '') + '</label><input class="input' + (show(k) ? ' is-error' : '') + '" id="bk-' + k + '" data-k="bk-' + k + '" data-testid="book-' + ({ list: 'list-price', sale: 'sale-price' }[k] || k) + '" value="' + esc(f[k]) + '"' + (attrs || '') + '>' + (show(k) ? '<p class="err">' + esc(e[k]) + '</p>' : '') + '</div>'; }
    return '<form class="editor' + (B.guard ? ' is-guard' : '') + '" data-act-form="book-save" novalidate aria-labelledby="h-ed"><div class="ed-head"><h2 id="h-ed">' + (f.id ? '교재 수정 · ' + esc(f.title) : '교재 등록') + '</h2><button type="button" class="btn btn-ghost" data-act="book-cancel">닫기</button></div>' +
      (B.guard ? '<p class="guard-note">판매가에 정가의 80%를 넣어 두었습니다. 「저장」을 눌러 보세요. 정가제 위반이라 저장되지 않고 하한 금액이 나옵니다.</p>' : '') +
      '<div class="ed-grid">' + inp('title', '교재명', '', true) + inp('publisher', '출판사', '', true) +
      '<div class="field"><label for="bk-level">학년</label><select class="select" id="bk-level" data-k="bk-level" data-testid="book-level">' + ['초', '중', '고'].map(function (l) { return '<option' + (f.level === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="bk-subject">과목</label><select class="select" id="bk-subject" data-k="bk-subject" data-testid="book-subject">' + SUBJECTS.map(function (s) { return '<option' + (f.subject === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
      inp('isbn', 'ISBN <small>(선택)</small>', ' inputmode="numeric" placeholder="979-11-…"') +
      '<div class="field"><span class="label">도서정가제</span><label class="check"><input type="checkbox" data-k="bk-fixed" data-testid="book-fixed-price"' + (f.fixed ? ' checked' : '') + '><span>정가제 대상 (할인은 정가의 10%까지)</span></label></div>' +
      inp('list', '정가(원)', ' inputmode="numeric"', true) + inp('sale', '판매가(원)', ' inputmode="numeric"' + (show('price') ? ' aria-describedby="price-err"' : ''), true) +
      '<div class="field"><label for="bk-stock">재고</label><select class="select" id="bk-stock" data-k="bk-stock" data-testid="book-stock">' + [['ok', '있음'], ['low', '적음'], ['out', '품절']].map(function (s) { return '<option value="' + s[0] + '"' + (f.stock === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="price-rule">' + (f.fixed ? (floor ? '판매가 하한 <b class="num">' + won(floor) + '</b> (정가 ' + won(Number(f.list)) + '의 90%)' : '정가를 넣으면 판매가 하한이 나옵니다.') : '정가제 대상이 아니면 하한이 없습니다(자체 제작 교재 등).') + ' 적립금은 범위 밖이라 15% 합산 검사는 적립을 들일 때 붙입니다.</div>' +
      (show('price') ? '<p class="err err-block" id="price-err" data-testid="book-price-error" role="alert">' + esc(e.price) + '</p>' : '') +
      '<div class="row ed-actions"><button type="submit" class="btn btn-primary btn-save" data-testid="book-save">저장</button><button type="button" class="btn btn-ghost" data-act="book-cancel">취소</button></div></form>';
  }
  function saveBook() {
    var B = ui.books, f = B.form; B.tried = true;
    var e = bookErr(f);
    if (Object.keys(e).length) { render(); var el = root.querySelector('.editor .is-error, [data-testid="book-price-error"]'); if (el && el.focus) el.focus(); return; }
    var rec = { title: f.title.trim(), publisher: f.publisher.trim(), level: f.level, subject: f.subject, isbn: f.isbn.trim(), fixed: !!f.fixed, list: Number(f.list), sale: Number(f.sale), stock: f.stock };
    var id = f.id;
    S.update(function (s) {
      if (id) s.books.forEach(function (b) { if (b.id === id) Object.keys(rec).forEach(function (k) { b[k] = rec[k]; }); });
      else { id = 'b' + (100 + s.books.length + 1); rec.id = id; rec.intro = '총판이 등록한 교재입니다.'; s.books.unshift(rec); }
    });
    U.toast(rec.title + ' 저장했어요' + (rec.stock === 'out' ? ' · 학부모 화면에서 담기가 막힙니다' : ''));
    B.editing = null; B.form = null; B.tried = false; B.guard = false;
    render();
  }

  // ── 그리기 · 경로 ──
  function render() {
    var body = ui.tab === 'orders' ? viewOrders() : ui.tab === 'roster' ? viewRoster() : ui.tab === 'pay' ? viewPay() : ui.tab === 'academies' ? viewAcademies() : viewBooks();
    var over = (ui.drawer ? drawer() : '') + (ui.roster && ui.tab === 'orders' ? roster() : '');
    U.patch(root, '<div class="admin">' + head() + '<main class="admin-main" id="main">' + body + '</main>' + over + '</div>');
    document.body.classList.toggle('has-overlay', !!over);
    document.title = '총판 관리자 · ' + TABS.filter(function (t) { return t[0] === ui.tab; })[0][1];
  }
  function fromRoute() {
    var r = U.route(), t = r.parts[1] || 'orders';
    ui.tab = { pay: 'pay', academies: 'academies', books: 'books', roster: 'roster' }[t] || 'orders';
    var q = r.q;
    if (ui.tab === 'roster') { if (q.academy && S.academy(q.academy)) ui.rosterCode = q.academy; else if (ui.f.academy) ui.rosterCode = ui.f.academy; U.tellTop({ type: 'roster' }); }
    if (q.academy !== undefined && ui.tab === 'orders') { ui.f.academy = q.academy; ui.f.ship = ''; ui.f.q = ''; ui.sel = {}; ui.view = 'orders'; }
    if (q.roster && ui.f.academy) ui.roster = true;
    if (ui.tab === 'academies') {
      ui.acad.guard = q.guard === 'copy';
      if (r.parts[2]) { ui.acad.selected = r.parts[2]; setTimeout(function () { var m = document.getElementById('made'); if (m) U.scrollToEl(m, 'start'); }, 30); }
    }
    if (ui.tab === 'books' && q.edit) { var b = S.book(q.edit); if (b) { ui.books.editing = b.id; ui.books.form = JSON.parse(JSON.stringify(b)); ui.books.tried = false; ui.books.guard = q.guard === 'price'; if (ui.books.guard && b.fixed) ui.books.form.sale = String(Math.floor(b.list * 0.8 / 100) * 100); } }
    if (q.order) ui.drawer = q.order;
  }
  function tabHash(t) { return '#/admin' + TABS.filter(function (x) { return x[0] === t; })[0][2]; }

  function onClick(e) {
    if (!root.querySelector('.admin')) return;
    var t = e.target.closest('[data-act]'); if (!t || !root.contains(t)) return;
    var act = t.getAttribute('data-act');
    if (t.tagName === 'TR' && e.target.closest('button, a, input, select, label')) return;
    switch (act) {
      case 'tab': ui.drawer = null; ui.roster = false; U.go(tabHash(t.getAttribute('data-tab'))); return;
      case 'view': ui.view = t.getAttribute('data-view'); break;
      case 'csv': csv(); U.toast('CSV를 내려받았어요 · 엑셀에서 열면 연락처 0이 그대로입니다'); return;
      case 'roster': ui.roster = true; render(); U.tellTop({ type: 'roster' }); var rc = root.querySelector('[data-k="roster-close"]'); if (rc) rc.focus(); return;
      case 'close-roster': closeRoster(); return;
      case 'print': U.printNode(root.querySelector('.modal [data-testid="roster-sheet"]'), 'roster'); return;
      case 'print-tab': U.printNode(root.querySelector('.admin-main [data-testid="roster-sheet"]'), 'roster'); return;
      case 'roster-send':
        var rc2 = t.getAttribute('data-code'), inModal = !!t.closest('.modal');
        var rnos = inModal ? [].slice.call(root.querySelectorAll('.modal [data-testid="roster-row"]')).map(function (r) { return r.getAttribute('data-order'); }).filter(function (no) { var o = S.order(no); return o && o.receive !== 'home' && pending(o); }) : boxOrders(rc2).map(function (o) { return o.no; });
        sendBox(rc2, rnos); render();
        var after = root.querySelector('[data-act="print-tab"]') || root.querySelector('[data-k="roster-close"]'); if (after) after.focus();
        return;
      case 'only-pending': ui.f.ship = 'pending'; ui.sel = {}; render(); var ta = root.querySelector('[data-k="todo-all"]'); if (ta) ta.focus(); return;
      case 'show-all': ui.f.ship = ''; ui.sel = {}; render(); var tp = root.querySelector('[data-k="todo-pending"]'); if (tp) tp.focus(); return;
      case 'bulk':
        var nos = Object.keys(ui.sel).filter(function (k) { return ui.sel[k]; });
        var willChange = nos.map(S.order).filter(function (o) { return o && o.status !== 'refunded' && o.status !== ui.bulk; }).map(function (o) { return o.no; });
        if (!willChange.length) { render(); return; }
        var n = setStatus(willChange, ui.bulk); ui.sel = {};
        var sample = S.order(willChange[0]);
        U.toast(n + '건을 「' + (sample ? U.statusLabel(sample, ui.bulk) : ui.bulk) + '」로 바꿨어요 · 학부모 화면에 바로 보입니다');
        if (ui.bulk === 'sent') U.tellTop({ type: 'shipped', n: n });
        render();
        var fc = root.querySelector('[data-testid="admin-row-check"][data-order="' + willChange[0] + '"]') || root.querySelector('[data-k="orders-table"]'); if (fc) fc.focus();
        return;
      case 'unselect': ui.sel = {}; render(); var tw = root.querySelector('[data-k="orders-table"]'); if (tw) tw.focus(); return;
      case 'open': ui.drawer = t.getAttribute('data-order'); ui.refund = false; ui.reason = ''; render(); var dc = root.querySelector('[data-k="drawer-close"]'); if (dc) dc.focus(); return;
      case 'close-drawer': closeDrawer(); return;
      case 'refund': ui.refund = true; render(); var rr = root.querySelector('[data-k="refund-reason"]'); if (rr) rr.focus(); return;
      case 'refund-cancel': ui.refund = false; ui.reason = ''; break;
      case 'refund-confirm':
        if (!ui.reason) return;
        var no = ui.drawer;
        S.update(function (s) { s.orders.forEach(function (o) { if (o.no === no && o.status !== 'refunded') { o.status = 'refunded'; o.refund = { reason: ui.reason, at: Date.now() }; o.history.push({ s: 'refunded', at: Date.now() }); } }); });
        delete ui.sel[no]; ui.refund = false; ui.reason = '';
        U.toast(no + ' 전액 환불했어요 · 집계·합계·배부 명단에서 빠집니다'); break;
      case 'save-tracking': saveTracking(t.getAttribute('data-order')); return;
      case 'select-ac':
        var code = t.getAttribute('data-code') || (t.closest('tr') && t.closest('tr').getAttribute('data-code'));
        ui.acad.selected = code; ui.acad.justCreated = null; ui.acad.match = ''; render();
        var m = document.getElementById('made'); if (m) U.scrollToEl(m, 'start'); return;
      case 'close-made': ui.acad.selected = null; ui.acad.justCreated = null; break;
      case 'goto-orders': U.go('#/admin?academy=' + t.getAttribute('data-code')); return;
      case 'copy-link': var a = S.academy(t.getAttribute('data-code')); U.copy(shopUrl(a)); U.toast('링크를 복사했어요 · 문자나 메신저로 학원에 보내면 됩니다'); return;
      case 'qr-png':
        var ac = S.academy(t.getAttribute('data-code')); var cv = App.qr.canvas(shopUrl(ac), 960, U.token('--color-qr-ink'), U.token('--color-qr-bg'));
        cv.toBlob(function (b) { U.download('QR_' + ac.name.replace(/[()\s]/g, '') + '.png', b); }); U.toast('QR 이미지를 저장했어요'); return;
      case 'print-poster': U.printNode(root.querySelector('[data-testid="admin-qr-poster"]'), 'poster'); return;
      case 'course-add': addCourse(t.getAttribute('data-code')); return;
      case 'book-new': ui.books.editing = 'new'; ui.books.form = blankBook(); ui.books.tried = false; ui.books.guard = false; render(); focusSel('[data-k="bk-title"]'); return;
      case 'book-edit': var id = t.getAttribute('data-book'), bk = S.book(id); ui.books.editing = id; ui.books.form = JSON.parse(JSON.stringify(bk)); ui.books.tried = false; ui.books.guard = false; render(); focusSel('[data-k="bk-sale"]'); return;
      case 'book-cancel': ui.books.editing = null; ui.books.form = null; ui.books.guard = false; break;
      default: return;
    }
    render();
  }
  function closeDrawer() { var back = ui.drawer; ui.drawer = null; ui.refund = false; render(); var ob = root.querySelector('button[data-act="open"][data-order="' + back + '"]'); if (ob) ob.focus(); }
  function closeRoster() { ui.roster = false; render(); var rb = root.querySelector('[data-testid="admin-roster-print"]'); if (rb) rb.focus(); }
  function focusSel(sel) { var el = root.querySelector(sel); if (el) { U.scrollToEl(el, 'center'); el.focus({ preventScroll: true }); } }
  function saveTracking(no) {
    var el = root.querySelector('[data-k="tracking"]'); var v = el ? el.value.trim() : '';
    S.update(function (s) { s.orders.forEach(function (o) { if (o.no === no) o.tracking = v; }); });
    U.toast('송장번호를 저장했어요');
  }
  function addCourse(code) {
    var A = ui.acad, c = A.course;
    if (!c.name.trim()) { A.courseErr = '강좌 이름을 적어 주세요.'; render(); focusSel('[data-k="course-name"]'); return; }
    A.courseErr = '';
    S.update(function (s) { s.academies.forEach(function (a) { if (a.code === code) { var n = a.courses.length + 1, id; do { id = code + '-c' + n++; } while (a.courses.some(function (x) { return x.id === id; })); a.courses.push({ id: id, level: c.level, name: c.name.trim(), time: c.time.trim() || '시간 미정', books: [] }); } }); });
    U.toast(c.level + ' · ' + c.name.trim() + ' 강좌를 추가했어요 · 아래 표에서 교재를 체크하세요');
    A.course = { level: c.level, name: '', time: '' };
    render();
  }
  function onInput(e) {
    if (!root.querySelector('.admin')) return;
    var k = e.target.getAttribute('data-k'); if (!k) return;
    var v = e.target.value;
    if (k === 'f-q') { ui.f.q = v; render(); return; }
    if (k === 'ac-name') { ui.acad.name = v; if (ui.acad.err.name) { ui.acad.err = {}; render(); } return; }
    if (k === 'ac-area') { ui.acad.area = v; return; }
    if (k === 'ac-search') { ui.acad.search = v; render(); return; }
    if (k === 'match-search') { ui.acad.match = v; render(); return; }
    if (k === 'course-name') { ui.acad.course.name = v; return; }
    if (k === 'course-time') { ui.acad.course.time = v; return; }
    if (k === 'b-q') { ui.books.q = v; render(); return; }
    if (k.indexOf('bk-') === 0 && ui.books.form) {
      var f = k.slice(3);
      if (f === 'list' || f === 'sale') { var d = U.digits(v); ui.books.form[f] = d; if (d !== v) e.target.value = d; render(); return; }
      if (f === 'title' || f === 'publisher' || f === 'isbn') { ui.books.form[f] = v; if (ui.books.tried) render(); return; }
    }
  }
  function onChange(e) {
    if (!root.querySelector('.admin')) return;
    var el = e.target, k = el.getAttribute('data-k'); if (!k) return;
    var v = el.value;
    if (k === 'f-academy') { ui.f.academy = v; ui.sel = {}; ui.roster = false; }
    else if (k === 'f-ship') { ui.f.ship = v; ui.sel = {}; }
    else if (k === 'bulk-to') { ui.bulk = v; }
    else if (k === 'roster-academy') { ui.rosterCode = v; ui.justSent = null; U.tellTop({ type: 'roster' }); }
    else if (k === 'check-all') { var on = el.checked; ui.sel = {}; if (on) filtered().forEach(function (o) { if (o.status !== 'refunded') ui.sel[o.no] = true; }); }
    else if (k === 'row-check') { ui.sel[el.getAttribute('data-order')] = el.checked; }
    else if (k.indexOf('ship-') === 0) {
      var no = el.getAttribute('data-order'); setStatus([no], v);
      var o = S.order(no); U.toast(no + ' → 「' + U.statusLabel(o, v) + '」 · 학부모 화면에 바로 보입니다');
      if (v === 'sent') U.tellTop({ type: 'shipped', n: 1 });
      return;
    }
    else if (k === 'refund-reason') { ui.reason = v; }
    else if (k === 'tracking') { saveTracking(el.getAttribute('data-order')); return; }
    else if (k === 'pay-filter') { ui.payFilter = v; }
    else if (k === 'ac-copy') { ui.acad.copyFrom = v; return; }
    else if (k === 'match') {
      var cid = el.getAttribute('data-course'), bid = el.getAttribute('data-book'), chk = el.checked;
      S.update(function (s) { s.academies.forEach(function (a) { a.courses.forEach(function (c) { if (c.id === cid) { var i = c.books.indexOf(bid); if (chk && i < 0) c.books.push(bid); if (!chk && i >= 0) c.books.splice(i, 1); } }); }); });
      return;
    }
    else if (k === 'copy-from') { copyFrom(el.getAttribute('data-code'), v); return; }
    else if (k === 'course-level') { ui.acad.course.level = v; return; }
    else if (k === 'b-level') { ui.books.level = v; }
    else if (k === 'b-subject') { ui.books.subject = v; }
    else if (k.indexOf('bk-') === 0 && ui.books.form) {
      var f = k.slice(3);
      if (f === 'fixed') ui.books.form.fixed = el.checked; else if (f === 'level' || f === 'subject' || f === 'stock') ui.books.form[f] = v; else return;
    }
    else return;
    render();
  }
  function copyFrom(code, from) {
    if (!from) return;
    var before = JSON.parse(JSON.stringify(S.academy(code).courses)), added = 0, books = 0;
    S.update(function (s) {
      s.academies.forEach(function (a) {
        if (a.code !== code) return;
        var src = S.copyCourses(from, code), n = a.courses.length;
        src.forEach(function (c) {
          var same = a.courses.filter(function (x) { return x.name === c.name && x.level === c.level; })[0];
          if (same) { c.books.forEach(function (b) { if (same.books.indexOf(b) < 0) { same.books.push(b); books++; } }); }
          else { var id; do { id = code + '-c' + (++n); } while (a.courses.some(function (x) { return x.id === id; })); c.id = id; a.courses.push(c); added++; books += c.books.length; }
        });
      });
    });
    var label = from === 'last-term' ? '지난 학기 지정' : acName(from);
    U.toast(label + '에서 강좌 ' + added + '개 · 교재 ' + books + '권을 가져왔어요', { label: '되돌리기', run: function () { S.update(function (s) { s.academies.forEach(function (a) { if (a.code === code) a.courses = before; }); }); } });
    render();
  }
  function onSubmit(e) {
    if (!root.querySelector('.admin')) return;
    var f = e.target.getAttribute('data-act-form'); if (!f) return;
    e.preventDefault();
    if (f === 'register') register(); else if (f === 'book-save') saveBook();
  }
  function onKey(e) {
    if (!root.querySelector('.admin')) return;
    if (e.key === 'Escape') { if (ui.roster) closeRoster(); else if (ui.drawer) closeDrawer(); }
    if (e.key === 'Enter' && e.target.getAttribute('data-k') === 'tracking') { e.preventDefault(); saveTracking(e.target.getAttribute('data-order')); }
  }
  function autofill(step, info) {
    if (step === 1) {
      if (ui.tab !== 'academies') { U.go('#/admin/academies'); }
      ui.acad.name = ui.acad.name || '새봄수학학원(가상)'; ui.acad.area = ui.acad.area || '성남시 분당구'; ui.acad.copyFrom = 'haneul'; render();
      focusSel('[data-testid="admin-academy-submit"]'); return;
    }
    if (step === 3) {
      if (ui.tab !== 'roster') { U.go('#/admin/roster?academy=' + (info && info.code ? info.code : ui.rosterCode)); }
      setTimeout(function () { focusSel('[data-testid="admin-roster-send"]'); }, 30);
    }
  }
  function mount(el) {
    root = el;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    root.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKey);
  }
  App.admin = { render: render, mount: mount, fromRoute: fromRoute, autofill: autofill, shopUrl: shopUrl };
})();
