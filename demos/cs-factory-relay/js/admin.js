/* 본사 관리자 (#/admin): 검색이 먼저. 검색창 → 결과 수 · 칩 → 이력표(= CSV) → 접속 관리(발급 · 폐기) */
(function () {
  'use strict';
  var App = (window.App = window.App || {});
  var S = App.store, F = App.fmt, U = App.ui, esc = F.esc;

  var root, query = '', chips = {}, issued = { cs: null, dev: null }, confirmFor = null, msg = null, copiedKey = null;

  var CHIPS = [
    { key: 'defect', label: '불량 판정', test: function (r) { return r.type === 'defect'; }, group: 'type' },
    { key: 'delivery', label: '배송 확인', test: function (r) { return r.type === 'delivery'; }, group: 'type' },
    { key: 'open', label: '대기·확인', test: function (r) { return r.status !== 'done' && !S.isOverdue(r); }, group: 'state' },
    { key: 'delayed', label: '지연', test: function (r) { return S.isOverdue(r); }, group: 'state' },
    { key: 'corrected', label: '정정됨', test: function (r) { return S.stateOf(r) === 'corrected'; }, group: 'state' },
    { key: 'purged', label: '정리됨', test: function (r) { return !!r.purgedAt; }, group: 'state' }
  ];
  function typeName(r) { return r.type === 'defect' ? '불량 판정' : '배송 확인'; }
  function detail(r) { return r.type === 'defect' ? r.symptom : (r.cust && r.cust.inquiry) || ''; }
  function longNum(v) { return /^\d{11,}$/.test(v) ? '="' + v + '"' : v; } // 엑셀이 지수로 바꾸지 않게

  // 표 열 = CSV 열 (같은 순서). 1280에서도 가로 스크롤이 없게 짝이 되는 값은 한 칸 두 줄로 합친다
  function overChip(r) { return '<span class="chip delayed">지연 · <span data-el="' + esc(r.id) + '">' + F.mss(S.elapsed(r)) + '</span> 경과</span>'; }
  function csRevoked(s, r) { var a = S.csAccount(s, r.csId); return !!(a && a.revokedAt); }
  var COLS = [
    { h: '번호 · 유형', csv: function (r) { return r.no + ' · ' + typeName(r); }, td: function (r) { return '<b>' + esc(r.no) + '</b><span class="muted">' + esc(typeName(r)) + '</span>'; } },
    { h: '상태', csv: function (r) { return S.STATE_LABEL[S.stateOf(r)] + (S.isOverdue(r) ? ' (기준 ' + F.mss(S.LIMIT_MS) + ' 넘김 · ' + F.mss(S.elapsed(r)) + ' 경과)' : '') + (r.purgedAt ? ' (정리됨)' : ''); }, td: function (r) { var st = S.stateOf(r); return '<span class="cell-chips">' + (st === 'delayed' ? overChip(r) : U.chip(st)) + (r.purgedAt ? purged() : '') + '</span>'; } },
    { h: '내용', csv: function (r) { var d = detail(r); return r.title + (d ? ' / ' + d : ''); }, td: function (r) { var d = detail(r); return '<span class="cell-title">' + esc(r.title) + '</span>' + (d ? '<span class="muted clamp">' + esc(d) + '</span>' : ''); } },
    { h: '결과', csv: function (r) { return r.result ? r.result.label + (r.result.memo ? ' (메모: ' + r.result.memo + ')' : '') : ''; }, td: function (r) { return r.result ? esc(r.result.label) + (r.result.memo ? '<span class="muted">메모: ' + esc(r.result.memo) + '</span>' : '') : none(); } },
    { h: '상담원 · 현장 기기', csv: function (r, s) { return r.agent + ' (' + r.csId + ') · ' + S.deviceName(s, r.device); }, td: function (r, s) { return esc(r.agent) + ' <span class="sub">' + esc(r.csId) + (csRevoked(s, r) ? ' · 폐기된 ID' : '') + '</span><span class="muted">' + esc(S.deviceName(s, r.device)) + '</span>'; } },
    { h: '등록 · 처리 시각', csv: function (r) { return F.ymdhm(r.createdAt) + ' · ' + (r.result ? F.ymdhm(r.result.at) + (r.corrections.length ? ' (정정)' : '') : r.ackAt ? '확인 ' + F.ymdhm(r.ackAt) : '처리 전'); }, td: function (r) { return '<span class="mono">' + F.ymdhm(r.createdAt) + '</span>' + (r.result ? '<span class="muted mono">→ ' + F.ymdhm(r.result.at) + (r.corrections.length ? ' · 정정 ' + r.corrections.length + '번' : '') + '</span>' : r.ackAt ? '<span class="muted mono">확인 ' + F.hms(r.ackAt) + '</span>' : '<span class="muted">처리 전</span>'); } },
    { h: '고객 성함 · 연락처', csv: function (r) { if (r.purgedAt) return '정리됨'; var c = r.cust || {}; return [c.name, c.phone].filter(Boolean).join(' · '); }, td: function (r) { if (r.purgedAt) return purged(); var c = r.cust || {}; return c.name || c.phone ? esc(c.name || '') + (c.phone ? '<span class="muted mono">' + esc(c.phone) + '</span>' : '') : none(); } },
    { h: '주문번호 · 운송장번호', csv: function (r) { var c = r.cust || {}; return [longNum(c.orderNo || ''), longNum(c.trackingNo || '')].filter(Boolean).join(' · '); }, td: function (r) { var c = r.cust || {}; return c.orderNo || c.trackingNo ? (c.orderNo ? '<span class="mono">' + esc(c.orderNo) + '</span>' : none()) + (c.trackingNo ? '<span class="muted mono">' + esc(c.trackingNo) + '</span>' : '<span class="muted">운송장 없음</span>') : none(); } }
  ];
  function none() { return '<span class="none">없음</span>'; }
  function purged() { return '<span class="chip purged" data-testid="purged-badge">정리됨</span>'; }

  function mount(el) {
    root = el;
    document.documentElement.removeAttribute('data-scale');
    root.innerHTML = '<div class="ad-app">' + U.band() +
      '<header class="appbar ad-bar"><span class="logo" aria-hidden="true"></span><b>문의 전달</b><span class="bar-role">본사 관리자</span>' +
      '<nav aria-label="본사"><button type="button" class="navlink" data-act="goto" data-to="ad-history" aria-current="true">전체 이력</button><button type="button" class="navlink" data-act="goto" data-to="ad-access">접속 관리</button></nav>' +
      '<span class="who">관리자 ID admin · 본사</span></header>' +
      '<main class="ad-main">' +
      '<div id="ad-alert"></div>' +
      '<section class="ad-search" id="ad-history" aria-labelledby="ad-h1"><h1 id="ad-h1" class="visually-hidden">전체 이력</h1>' +
      '<div class="search-row"><div class="search-box"><svg class="ic-md" aria-hidden="true"><use href="#i-search"/></svg>' +
      '<input type="search" class="input input-search" data-testid="admin-search" data-key="q" aria-label="이력 검색" placeholder="상담원 · 고객 성함 · 주문번호 · 운송장번호 · 요청 번호로 검색"></div>' +
      '<button type="button" class="btn btn-secondary" data-testid="admin-csv" data-act="csv"><svg class="ic" aria-hidden="true"><use href="#i-download"/></svg>CSV 내려받기</button></div>' +
      '<div class="chip-row" id="ad-chips"></div></section>' +
      '<div id="ad-table"></div>' +
      '<div class="ad-foot" id="ad-foot"><p class="hint" id="ad-keep"></p><div class="demo-row"><span class="tag">데모</span><button type="button" class="btn btn-secondary" data-testid="admin-time-warp" data-act="warp30"><svg class="ic" aria-hidden="true"><use href="#i-fwd"/></svg>30일 뒤로 앞당기기</button><span class="hint">완료된 건을 30일 지난 것으로 보고 고객 성함·연락처를 지웁니다</span></div><p id="ad-msg" class="ad-msg" role="status"></p></div>' +
      '<section class="ad-access" id="ad-access" aria-labelledby="ad-h2"><h2 id="ad-h2" class="ad-h">접속 관리 <small>업체가 바뀌면 옛 ID를 폐기하고 새 ID를 발급합니다. 이력은 옛 이름 그대로 남습니다.</small></h2>' +
      '<div class="access"><div class="panel"><h3>외주 CS ID</h3><div id="ad-cs"></div>' +
      '<form class="issue" data-form="cs"><div class="field"><label for="ad-vendor">새 업체 이름</label><input id="ad-vendor" class="input" data-key="vendor" autocomplete="off" placeholder="예: B 업체"></div><button type="submit" class="btn btn-secondary" data-testid="admin-issue-cs"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>새 CS ID 발급</button></form><div id="ad-cs-issued"></div></div>' +
      '<div class="panel"><h3>현장 기기 주소</h3><div id="ad-dev"></div>' +
      '<form class="issue" data-form="dev"><div class="field"><label for="ad-devname">새 기기 이름</label><input id="ad-devname" class="input" data-key="devname" autocomplete="off" placeholder="예: 현장 2번 라인"></div><button type="submit" class="btn btn-secondary" data-testid="admin-issue-device"><svg class="ic" aria-hidden="true"><use href="#i-plus"/></svg>새 기기 주소 발급</button></form><div id="ad-dev-issued"></div></div></div></section>' +
      '</main><div id="ad-dialog"></div></div>';
    root.addEventListener('click', onClick);
    root.addEventListener('input', function (e) { if (e.target.getAttribute('data-testid') === 'admin-search') { query = e.target.value; renderTable(S.get()); renderChips(S.get()); } });
    root.addEventListener('submit', onSubmit);
    root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && confirmFor) { closeConfirm(); } });
    S.subscribe(update);
    U.onTick(tick);
    update(S.get());
  }

  function rows(s) {
    var q = query.trim().toLowerCase();
    var active = CHIPS.filter(function (c) { return chips[c.key]; });
    var groups = {};
    active.forEach(function (c) { (groups[c.group] = groups[c.group] || []).push(c); });
    return s.requests.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).filter(function (r) {
      for (var g in groups) if (!groups[g].some(function (c) { return c.test(r); })) return false;
      if (!q) return true;
      var c = r.cust || {};
      var hay = [r.no, r.title, detail(r), r.agent, r.csId, S.deviceName(s, r.device), r.result && r.result.label, r.result && r.result.memo,
        r.purgedAt ? '' : c.name, r.purgedAt ? '' : c.phone, c.orderNo, c.trackingNo].join(' ').toLowerCase();
      return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0 || hay.replace(/[-\s]/g, '').indexOf(w.replace(/-/g, '')) >= 0; });
    });
  }

  function update(s) {
    renderAlert(s); renderChips(s); renderTable(s); renderAccess(s); renderKeep(s);
  }
  function renderAlert(s) {
    var late = s.requests.filter(S.isOverdue).sort(function (a, b) { return a.deadlineAt - b.deadlineAt; });
    var box = root.querySelector('#ad-alert');
    if (!late.length) { box.innerHTML = ''; return; }
    var r = late[0];
    U.render(box, '<div class="banner danger ad-delay" data-testid="admin-delay-alert" role="alert"><svg class="ic-md" aria-hidden="true"><use href="#i-tri"/></svg>' +
      '<div><b>지연 경고 ' + late.length + '건 · ' + esc(r.no) + ' ' + esc(S.deviceName(s, r.device)) + ' · 기준 ' + F.mss(S.LIMIT_MS) + ' 넘김 · <span data-el="' + esc(r.id) + '">' + F.mss(S.elapsed(r)) + '</span> 경과</b>' +
      '<span>현장에 다시 알림 보냄 ' + F.hms(r.overdueAt) + ' · ' + (r.status === 'ack' ? '현장이 확인은 했지만 아직 회신 전' : '현장이 아직 확인 전') + ' · 회신이 오면 이 줄은 사라집니다</span></div>' +
      '<button type="button" class="btn btn-danger" data-act="onlyLate" data-key="onlyLate">' + (chips.delayed ? '모든 건 보기' : '지연 건만 보기') + '</button></div>');
  }
  function renderChips(s) {
    var list = rows(s), total = s.requests.length;
    var q = query.trim();
    var h = '<span class="count" aria-live="polite"><b>' + list.length + '</b>건' + (list.length !== total ? ' <span class="of">/ 전체 ' + total + '건</span>' : '') + '</span>' +
      (q ? '<button type="button" class="fchip is-on" data-act="clearq" data-key="clearq" aria-label="검색어 ' + esc(q) + ' 지우기">“' + esc(q) + '”<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>' : '') +
      CHIPS.map(function (c) {
        return '<button type="button" class="fchip' + (chips[c.key] ? ' is-on' : '') + '" data-act="chip" data-chip="' + c.key + '" data-key="chip-' + c.key + '" aria-pressed="' + !!chips[c.key] + '">' + esc(c.label) +
          (chips[c.key] ? '<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>' : '') + '</button>';
      }).join('');
    U.render(root.querySelector('#ad-chips'), h);
  }
  function renderTable(s) {
    var list = rows(s), box = root.querySelector('#ad-table');
    var head = '<thead><tr>' + COLS.map(function (c) { return '<th scope="col">' + c.h + '</th>'; }).join('') + '</tr></thead>';
    var body;
    if (!s.requests.length) body = '<tr><td colspan="' + COLS.length + '"><div class="table-empty"><b>아직 이력이 없습니다</b><span>외주 CS가 요청을 보내면 여기에 쌓입니다.</span></div></td></tr>';
    else if (!list.length) body = '<tr><td colspan="' + COLS.length + '"><div class="table-empty"><b>검색 조건에 맞는 이력이 없습니다</b><span>검색어를 지우거나 켜 둔 칩을 끄세요.</span><button type="button" class="btn btn-secondary" data-act="reset">조건 모두 지우기</button></div></td></tr>';
    else body = list.map(function (r) {
      return '<tr data-testid="admin-row" class="' + (S.isOverdue(r) ? 'is-delayed' : '') + (r.purgedAt ? ' is-purged' : '') + '">' + COLS.map(function (c) { return '<td data-label="' + esc(c.h) + '">' + c.td(r, s) + '</td>'; }).join('') + '</tr>';
    }).join('');
    U.render(box, '<div class="table-wrap"><table class="ledger-table ad-table">' + head + '<tbody>' + body + '</tbody></table></div>');
  }
  function renderKeep(s) {
    var last = s.exports[s.exports.length - 1];
    root.querySelector('#ad-keep').textContent = '보관: 완료 30일 뒤 고객 성함·연락처를 지우고 「정리됨」으로 남깁니다. CSV는 지금 표에 보이는 열·건만 담기고, 내려받은 기록도 남습니다' +
      (last ? ' (마지막 ' + F.when(last.at) + ' · ' + last.rows + '건)' : '') + '.';
  }
  function accRow(main, sub, right, revoked) {
    return '<div class="acc-row' + (revoked ? ' is-revoked' : '') + '"><div class="acc-main">' + main + '<span class="acc-sub">' + sub + '</span></div>' + right + '</div>';
  }
  function renderAccess(s) {
    U.render(root.querySelector('#ad-cs'), s.csIds.slice().sort(function (a, b) { return (a.revokedAt ? 1 : 0) - (b.revokedAt ? 1 : 0) || b.issuedAt - a.issuedAt; }).map(function (a) {
      var sub = esc(a.vendor) + ' · 발급 ' + F.ymd(a.issuedAt) + ' · 마지막 사용 ' + (a.lastUsedAt ? F.when(a.lastUsedAt) : '없음');
      var right = a.revokedAt ? '<span class="revoked-note"><span class="chip revoked">폐기됨 ' + F.when(a.revokedAt) + '</span><span class="hint">되돌릴 수 없음</span></span>' :
        '<button type="button" class="btn btn-danger" data-testid="admin-revoke" data-cs="' + esc(a.id) + '" data-act="revoke" data-key="rv-' + esc(a.id) + '" aria-label="' + esc(a.id) + ' (' + esc(a.vendor) + ') 폐기">폐기</button>';
      return accRow('<b>' + esc(a.id) + '</b>', sub, right, a.revokedAt);
    }).join(''));
    U.render(root.querySelector('#ad-dev'), s.devices.slice().sort(function (a, b) { return (a.revokedAt ? 1 : 0) - (b.revokedAt ? 1 : 0); }).map(function (d) {
      var href = '#/factory/' + d.token;
      var sub = '<a href="' + esc(href) + '" target="_blank" rel="noopener" class="mono">' + esc(href) + '</a> · 발급 ' + F.ymd(d.issuedAt) + ' · 마지막 사용 ' + (d.lastSeenAt ? F.when(d.lastSeenAt) : '없음');
      var right = d.revokedAt ? '<span class="revoked-note"><span class="chip revoked">폐기됨 ' + F.when(d.revokedAt) + '</span><span class="hint">되돌릴 수 없음</span></span>' :
        '<button type="button" class="btn btn-danger" data-testid="admin-revoke" data-device="' + esc(d.token) + '" data-act="revoke" data-key="rv-' + esc(d.token) + '" aria-label="' + esc(d.name) + ' 주소 폐기">폐기</button>';
      return accRow('<b>' + esc(d.name) + '</b>', sub, right, d.revokedAt);
    }).join(''));
    issuedHtml('cs'); issuedHtml('dev');
  }
  function issuedHtml(kind) {
    var box = root.querySelector(kind === 'cs' ? '#ad-cs-issued' : '#ad-dev-issued'), v = issued[kind];
    if (!v) { box.innerHTML = ''; return; }
    var text = kind === 'cs' ? v : location.href.split('#')[0] + '#/factory/' + v;
    U.render(box, '<p class="issued" role="status"><svg class="ic" aria-hidden="true"><use href="#i-ok"/></svg><span>발급했습니다 <code>' + esc(kind === 'cs' ? v : '#/factory/' + v) + '</code></span>' +
      '<button type="button" class="btn btn-secondary btn-small" data-act="copyIssued" data-kind="' + kind + '" data-text="' + esc(text) + '" data-key="cp-' + kind + '"><svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg>' + (copiedKey === kind ? '복사됨' : '복사') + '</button></p>');
  }

  function tick(now) {
    if (!root) return;
    var s = S.get();
    root.querySelectorAll('[data-el]').forEach(function (b) { var r = S.byId(s, b.getAttribute('data-el')); if (r) b.textContent = F.mss(S.elapsed(r, now)); });
    S.checkDeadlines();
  }

  function csv(s) {
    var list = rows(s);
    var q = function (v) { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var lines = [COLS.map(function (c) { return q(c.h); }).join(',')].concat(list.map(function (r) { return COLS.map(function (c) { return q(c.csv(r, s)); }).join(','); }));
    var blob = new Blob(['﻿' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    var d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = '문의전달_이력_' + F.ymd(d.getTime()) + (query.trim() ? '_검색' : '') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    S.update(function (st) { st.exports.push({ at: Date.now(), rows: list.length, q: query.trim() }); });
  }

  function nextCsId(s) {
    var used = {}; s.csIds.forEach(function (a) { used[a.id] = 1; });
    for (var i = 0; i < 26; i++) { var id = 'cs-' + 'abcdefghijklmnopqrstuvwxyz'[i] + '-01'; if (!used[id]) return id; }
    return 'cs-' + Date.now().toString(36);
  }
  function onSubmit(e) {
    e.preventDefault();
    var kind = e.target.getAttribute('data-form');
    if (kind === 'cs') {
      var inp = root.querySelector('#ad-vendor'), vendor = inp.value.trim();
      var id = S.update(function (s) {
        var nid = nextCsId(s);
        s.csIds.push({ id: nid, vendor: vendor || '새 업체', issuedAt: Date.now(), lastUsedAt: null });
        return nid;
      });
      issued.cs = id; inp.value = ''; issuedHtml('cs');
      var c1 = root.querySelector('[data-key="cp-cs"]'); if (c1) c1.focus();
    }
    if (kind === 'dev') {
      var inp2 = root.querySelector('#ad-devname'), name = inp2.value.trim();
      var tk = S.update(function (s) {
        var t = 'dev-' + (s.devices.length + 1) + '-' + Math.random().toString(36).slice(2, 5);
        s.devices.push({ token: t, name: name || '새 기기 ' + (s.devices.length + 1), place: '현장', issuedAt: Date.now(), lastSeenAt: null });
        return t;
      });
      issued.dev = tk; inp2.value = ''; issuedHtml('dev');
      var c2 = root.querySelector('[data-key="cp-dev"]'); if (c2) c2.focus();
    }
  }
  function onClick(e) {
    var b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
    var act = b.getAttribute('data-act'), s = S.get();
    if (act === 'csv') csv(s);
    if (act === 'chip') { var k = b.getAttribute('data-chip'); chips[k] = !chips[k]; renderChips(s); renderTable(s); renderAlert(s); }
    if (act === 'clearq') { query = ''; root.querySelector('[data-testid="admin-search"]').value = ''; renderChips(s); renderTable(s); root.querySelector('[data-testid="admin-search"]').focus(); }
    if (act === 'reset') { query = ''; chips = {}; root.querySelector('[data-testid="admin-search"]').value = ''; update(s); }
    if (act === 'onlyLate') { chips.delayed = !chips.delayed; update(s); }
    if (act === 'goto') { var t = root.querySelector('#' + b.getAttribute('data-to')); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' }); root.querySelectorAll('.navlink').forEach(function (n) { n.toggleAttribute('aria-current', n === b); }); }
    if (act === 'warp30') {
      var n = S.update(function (st) {
        var now = Date.now(), c = 0;
        st.requests.forEach(function (r) {
          if (r.status === 'done' && !r.purgedAt) {
            r.purgedAt = now; c++;
            if (r.cust) { r.cust.name = ''; r.cust.phone = ''; }
          }
        });
        st.purges.push({ at: now, count: c });
        return c;
      });
      root.querySelector('#ad-msg').textContent = n ? '완료된 ' + n + '건을 30일 지난 것으로 보고 정리했습니다. 고객 성함·연락처는 다시 볼 수 없고, 표에는 「정리됨」으로 남습니다.' : '정리할 건이 없습니다. 회신까지 끝난 건만 정리합니다.';
    }
    if (act === 'revoke') { openConfirm(b.getAttribute('data-cs') ? { kind: 'cs', id: b.getAttribute('data-cs') } : { kind: 'dev', id: b.getAttribute('data-device') }, b); }
    if (act === 'confirmRevoke') doRevoke();
    if (act === 'cancelRevoke') closeConfirm();
    if (act === 'copyIssued') { var kind = b.getAttribute('data-kind'); U.copy(b.getAttribute('data-text')).then(function () { copiedKey = kind; issuedHtml(kind); setTimeout(function () { copiedKey = null; issuedHtml(kind); }, 2500); }); }
  }
  var returnFocus = null;
  function openConfirm(target, from) {
    confirmFor = target; returnFocus = from;
    var s = S.get();
    var name = target.kind === 'cs' ? target.id + ' (' + (S.csAccount(s, target.id) || {}).vendor + ')' : S.deviceName(s, target.id) + ' · #/factory/' + target.id;
    root.querySelector('#ad-dialog').innerHTML = '<div class="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-h" aria-describedby="dlg-p">' +
      '<h2 id="dlg-h">' + esc(name) + ' 폐기</h2>' +
      '<p id="dlg-p">' + (target.kind === 'cs' ? '이 ID로 열린 외주 CS 화면은 1초 안에 막힙니다.' : '이 주소로 열린 현장 화면은 1초 안에 막히고 소리도 멈춥니다.') + ' 되돌릴 수 없습니다. 지난 이력과 이름은 그대로 남습니다.</p>' +
      '<div class="dialog-acts"><button type="button" class="btn btn-danger" data-act="confirmRevoke">폐기</button><button type="button" class="btn btn-secondary" data-act="cancelRevoke">취소</button></div></div></div>';
    root.querySelector('#ad-dialog [data-act="cancelRevoke"]').focus(); // 위험한 쪽이 아닌 「취소」에 먼저
  }
  function closeConfirm() {
    confirmFor = null; root.querySelector('#ad-dialog').innerHTML = '';
    if (returnFocus && returnFocus.isConnected) returnFocus.focus();
  }
  function doRevoke() {
    var t = confirmFor; if (!t) return;
    S.update(function (s) {
      var now = Date.now();
      if (t.kind === 'cs') { var a = S.csAccount(s, t.id); if (a && !a.revokedAt) a.revokedAt = now; }
      else { var d = S.device(s, t.id); if (d && !d.revokedAt) d.revokedAt = now; }
    });
    confirmFor = null; root.querySelector('#ad-dialog').innerHTML = '';
    var h = root.querySelector('#ad-h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
  }

  App.admin = {
    mount: mount, rerender: function () { update(S.get()); },
    scrollTo: function (id) {
      if (id === 'top') { window.scrollTo({ top: 0, left: 0, behavior: 'smooth' }); return; }
      var t = root && root.querySelector('#' + id); if (t) t.scrollIntoView({ behavior: 'smooth', block: id === 'ad-foot' ? 'center' : 'start', inline: 'nearest' });
    }
  };
})();
