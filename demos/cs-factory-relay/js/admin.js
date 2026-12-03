/* 본사 관리자 화면 — 전체 이력·CSV, 지연 경고, 계정·기기 주소, 개인정보 정리 */
(function () {
  const { esc, fmtDate, fmtTime, fmtDur, device, account, resultOf, statusOf, photoStrip } = UI;
  const { TYPES, DAY } = DATA;
  const SKEY = 'csfr.session.admin';

  let root = null, tab = 'history', q = { type: '', status: '', text: '' }, detail = null, knownLate = null;

  function mount(el, sub) {
    root = el;
    if (sub) tab = sub;
    detail = null;
    knownLate = lateIds();
    render();
    return () => {};
  }

  function lateIds() { return new Set(Store.get().requests.filter((r) => r.escalatedAt).map((r) => r.id)); }

  function render() {
    if (!sessionStorage.getItem(SKEY)) { renderLogin(); return; }
    root.innerHTML = '<div class="wrap wide">' +
      '<header class="page-head"><div><div class="eyebrow">본사 관리자 화면</div><h1>요청 관리</h1></div>' +
      '<div class="who"><span class="small sub">관리자 ID <b class="mono">hq_admin</b></span><button class="btn sm" data-act="ad-logout">로그아웃</button></div></header>' +
      '<div id="ad-kpi"></div><nav class="tabs" id="ad-tabs"></nav><div id="ad-body"></div></div><div id="ad-modal"></div>';
    update();
  }

  function renderLogin() {
    root.innerHTML = '<div class="wrap narrow"><form class="card login" id="ad-login">' +
      '<div class="eyebrow">본사 관리자 화면</div><h1>관리자 로그인</h1>' +
      '<label class="f"><span>관리자 ID</span><input class="i" name="uid" value="hq_admin"></label>' +
      '<label class="f"><span>비밀번호</span><input class="i" type="password" name="pw" value="demo1234"></label>' +
      '<button class="btn pri block">로그인</button><p class="small muted">시제품이라 비밀번호는 확인하지 않아요.</p></form></div>';
    root.querySelector('#ad-login').onsubmit = (e) => { e.preventDefault(); sessionStorage.setItem(SKEY, '1'); render(); };
  }

  function update() {
    if (!sessionStorage.getItem(SKEY)) return;
    if (!root.querySelector('#ad-body')) { render(); return; }
    const s = Store.get(), now = Store.now();
    // 새 지연 경고 알림
    const late = lateIds();
    const fresh = [...late].filter((id) => !knownLate.has(id));
    knownLate = late;
    if (fresh.length) { UI.toast('지연 경고 · ' + fresh.join(', ') + ' 기준 시간 안에 회신이 없어요', 'bad'); Sound.chime(); }

    const today = s.requests.filter((r) => fmtDate(r.createdAt) === fmtDate(now));
    const waiting = s.requests.filter((r) => r.status === 'waiting');
    const wk = s.requests.filter((r) => r.status === 'done' && now - r.createdAt < 7 * DAY);
    const avg = wk.length ? wk.reduce((a, r) => a + (r.completedAt - r.createdAt), 0) / wk.length : 0;
    const unseenLate = s.requests.filter((r) => r.escalatedAt && !r.adminSeen);
    root.querySelector('#ad-kpi').innerHTML = '<div class="kpis">' +
      kpi('오늘 들어온 요청', today.length + '건') +
      kpi('회신 기다리는 중', waiting.length + '건', waiting.some((r) => r.escalatedAt) ? 'bad' : '') +
      kpi('최근 7일 평균 회신', wk.length ? fmtDur(avg) : '-') +
      kpi('확인 안 한 지연 경고', unseenLate.length + '건', unseenLate.length ? 'bad' : '') + '</div>';

    root.querySelector('#ad-tabs').innerHTML = [['history', '전체 이력'], ['late', '지연 경고' + (unseenLate.length ? ' <b class="dot">' + unseenLate.length + '</b>' : '')], ['accounts', 'CS ID · 기기 주소'], ['privacy', '개인정보 정리']]
      .map(([k, l]) => '<a class="tab ' + (tab === k ? 'on' : '') + '" href="#/admin/' + k + '">' + l + '</a>').join('');

    const body = { history: history, late: lateTab, accounts: accounts, privacy: privacy }[tab] || history;
    UI.patch(root.querySelector('#ad-body'), body());
    renderModal();
  }

  function kpi(l, v, tone) { return '<div class="kpi ' + (tone || '') + '"><span>' + l + '</span><b>' + v + '</b></div>'; }

  /* ===== 전체 이력 ===== */
  function filtered() {
    const t = q.text.trim().toLowerCase();
    return Store.get().requests.filter((r) => {
      if (q.type && r.type !== q.type) return false;
      if (q.status) {
        const k = statusOf(r).key;
        if (q.status === 'wait' && r.status !== 'waiting') return false;
        if (q.status === 'done' && r.status !== 'done') return false;
        if (q.status === 'late' && !r.escalatedAt) return false;
        if (q.status === 'fixed' && k !== 'fixed') return false;
        if (q.status === 'purged' && !r.purgedAt) return false;
      }
      if (t) {
        const hay = [r.id, r.author, r.title, r.symptom, r.orderNo, r.waybill, r.question, r.customer && r.customer.name, r.customer && r.customer.phone, device(r.deviceId).name].join(' ').toLowerCase();
        if (!hay.includes(t)) return false;
      }
      return true;
    });
  }

  function history() {
    const list = filtered();
    return '<div class="toolbar">' +
      '<select class="i w-auto" data-k="q-type" data-q="type"><option value="">모든 유형</option><option value="defect">불량 판정</option><option value="shipping">배송 일정 확인</option></select>' +
      '<select class="i w-auto" data-k="q-status" data-q="status"><option value="">모든 상태</option><option value="wait">회신 기다리는 중</option><option value="done">회신 완료</option><option value="late">지연 경고 있었음</option><option value="fixed">정정된 건</option><option value="purged">정리됨</option></select>' +
      '<input class="i grow" data-k="q-text" data-q="text" placeholder="접수번호·상담원·주문번호·고객 성함 검색">' +
      '<button class="btn pri" data-act="ad-csv">CSV 내려받기 (' + list.length + '건)</button></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>접수번호</th><th>유형</th><th>접수 일시</th><th>상담원</th><th>받은 기기</th><th>내용</th><th>고객</th><th>결과</th><th>처리 일시 · 기기</th><th>비고</th></tr></thead><tbody>' +
      (list.length ? list.map((r) => {
        const st = statusOf(r);
        const res = r.result ? resultOf(r.type, r.result.code) : null;
        const notes = [];
        if (r.escalatedAt) notes.push('<span class="badge bad">지연</span>');
        if (r.corrections.length) notes.push('<span class="badge pri">정정 ' + r.corrections.length + '</span>');
        if (r.purgedAt) notes.push('<span class="badge">정리됨</span>');
        return '<tr data-act="ad-open" data-id="' + r.id + '" tabindex="0"><td class="mono">' + esc(r.id) + '</td><td>' + TYPES[r.type].label + '</td><td class="nw">' + fmtTime(r.createdAt) + '</td>' +
          '<td class="nw">' + esc(r.author) + '<div class="small muted">' + esc(account(r.csAccountId).loginId) + '</div></td><td>' + esc(device(r.deviceId).name) + '</td>' +
          '<td class="clip">' + esc(r.type === 'defect' ? r.title : r.question) + '</td>' +
          '<td class="nw">' + (r.type === 'shipping' ? (r.customer ? esc(r.customer.name) + '<div class="small muted">' + esc(r.customer.phone) + '</div>' : '<span class="badge">정리됨</span>') : '<span class="muted">-</span>') + '</td>' +
          '<td>' + (res ? '<span class="badge ' + res.tone + '">' + esc(res.label) + '</span>' : '<span class="pill ' + st.tone + '">' + st.label + '</span>') + '</td>' +
          '<td class="nw">' + (r.result ? fmtTime(r.result.at) + '<div class="small muted">' + esc(device(r.result.deviceId).name) + '</div>' : '-') + '</td>' +
          '<td class="nw">' + notes.join(' ') + '</td></tr>';
      }).join('') : '<tr><td colspan="10" class="empty">조건에 맞는 요청이 없어요.</td></tr>') +
      '</tbody></table></div><p class="small muted">줄을 누르면 사진, 처리 기록(일시·기기)을 모두 볼 수 있어요. 처리 일시와 기기는 현장에서 버튼을 누를 때 자동으로 남습니다.</p>';
  }

  function csv() {
    const full = (t) => fmtDate(t) + ' ' + UI.fmtClock(t);
    const head = ['접수번호', '유형', '접수 일시', '상담원', 'CS ID', '받은 기기', '제목', '증상·문의 내용', '사진 수', '고객 성함', '연락처', '주문번호', '운송장번호', '운송장 등록일', '안내한 배송일', '현장 확인 일시', '결과', '메모', '처리 일시', '처리 기기', '정정 횟수', '지연 경고 일시', '개인정보 정리'];
    const rows = filtered().map((r) => {
      const res = r.result ? resultOf(r.type, r.result.code).label : '회신 대기';
      const c = r.customer;
      return [r.id, TYPES[r.type].label, full(r.createdAt), r.author, account(r.csAccountId).loginId, device(r.deviceId).name,
        r.title || '', r.type === 'defect' ? r.symptom : r.question, (r.photos || []).length,
        r.type === 'shipping' ? (c ? c.name : '정리됨') : '', r.type === 'shipping' ? (c ? c.phone : '정리됨') : '',
        r.orderNo || '', r.waybill || '', r.waybillDate || '', r.promisedDate || '',
        r.ack ? full(r.ack.at) : '', res, r.result ? r.result.memo : '', r.result ? full(r.result.at) : '',
        r.result ? device(r.result.deviceId).name : '', r.corrections.length, r.escalatedAt ? full(r.escalatedAt) : '', r.purgedAt ? '정리됨 ' + fmtDate(r.purgedAt) : ''];
    });
    const cell = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const text = '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    a.download = '요청이력_' + fmtDate(Store.now()).replace(/-/g, '') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    UI.toast('CSV를 내려받았어요 · 엑셀에서 바로 열립니다', 'ok');
  }

  /* ===== 요청 상세 ===== */
  function renderModal() {
    const el = root.querySelector('#ad-modal');
    if (!el) return;
    const r = detail && Store.get().requests.find((x) => x.id === detail);
    if (!r) { el.innerHTML = ''; return; }
    const c = r.customer;
    const kv = (k, v) => '<dt>' + k + '</dt><dd>' + v + '</dd>';
    el.innerHTML = '<div class="modal-bg" data-act="ad-close"></div><div class="modal" role="dialog" aria-label="요청 상세">' +
      '<div class="modal-head"><div><span class="mono">' + esc(r.id) + '</span> · ' + TYPES[r.type].label + ' <span class="pill ' + statusOf(r).tone + '">' + statusOf(r).label + '</span></div><button class="btn sm" data-act="ad-close">닫기</button></div>' +
      '<dl class="kv">' + kv('상담원', esc(r.author) + ' <span class="muted">(' + esc(account(r.csAccountId).loginId) + ' · ' + esc(account(r.csAccountId).vendor) + ')</span>') +
      kv('받은 기기', esc(device(r.deviceId).name)) +
      (r.type === 'defect' ? kv('제목', esc(r.title)) + kv('증상', esc(r.symptom)) :
        kv('고객', c ? esc(c.name) + ' · ' + esc(c.phone) : '<span class="badge">정리됨</span> <span class="small muted">' + fmtDate(r.purgedAt) + ' 삭제</span>') + kv('주문번호', esc(r.orderNo)) +
        kv('운송장', esc(r.waybill || '없음') + (r.waybillDate ? ' (' + esc(r.waybillDate) + ' 등록)' : '')) + kv('안내한 배송일', esc(r.promisedDate || '-')) + kv('문의 내용', esc(r.question))) +
      (r.result ? kv('결과', '<b>' + esc(resultOf(r.type, r.result.code).label) + '</b>' + (r.result.memo ? ' · ' + esc(r.result.memo) : '')) : '') +
      '</dl>' + photoStrip(r.photos, r.id) +
      '<h3 class="mt">처리 기록</h3><ol class="timeline">' + r.events.map((ev) =>
        '<li><span class="nw mono small">' + fmtTime(ev.at, true) + '</span><span>' + esc(ev.text) + (ev.deviceId ? ' <span class="muted">· ' + esc(device(ev.deviceId).name) + '</span>' : '') + '</span></li>').join('') + '</ol></div>';
  }

  /* ===== 지연 경고 ===== */
  function lateTab() {
    const s = Store.get(), now = Store.now();
    const list = s.requests.filter((r) => r.escalatedAt).sort((a, b) => (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) || b.escalatedAt - a.escalatedAt);
    const opts = [[30, '30초 (데모)'], [180, '3분'], [300, '5분'], [600, '10분'], [1800, '30분']];
    return '<div class="card"><div class="row-between"><div><b>응답 기준 시간</b><div class="small sub">요청을 보낸 뒤 이 시간 안에 회신이 없으면 현장 기기에 경보를 다시 울리고, 이 화면에 지연 경고를 띄웁니다.</div></div>' +
      '<select class="i w-auto" data-act-change="ad-timeout">' + opts.map(([v, l]) => '<option value="' + v + '"' + (s.settings.timeoutSec === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div></div>' +
      (list.length ? list.map((r) => {
        const open = r.status === 'waiting';
        return '<article class="late-row ' + (open ? 'open' : '') + '"><div><div><span class="mono">' + esc(r.id) + '</span> · ' + TYPES[r.type].label + ' · ' + esc(UI.summary(r)) + '</div>' +
          '<div class="small sub">받은 기기 ' + esc(device(r.deviceId).name) + ' · 상담원 ' + esc(r.author) + ' · 경고 ' + fmtTime(r.escalatedAt, true) + '</div>' +
          '<div class="small">' + (open ? '<b class="t-bad">아직 회신 없음 · 보낸 지 <span data-since="' + r.createdAt + '">' + fmtDur(now - r.createdAt) + '</span></b>' :
            '경고 뒤 ' + fmtDur(r.completedAt - r.escalatedAt) + ' 만에 회신 · ' + esc(resultOf(r.type, r.result.code).label)) + '</div></div>' +
          (r.adminSeen ? '<span class="small muted">확인함</span>' : '<button class="btn sm" data-act="ad-seen" data-id="' + r.id + '">확인함</button>') + '</article>';
      }).join('') : '<div class="empty">지연 경고가 없어요.</div>');
  }

  /* ===== CS ID · 기기 주소 ===== */
  function deviceUrl(d) { return location.href.split('#')[0] + '#/d/' + d.token; }

  function accounts() {
    const s = Store.get();
    const cnt = (f) => s.requests.filter(f).length;
    return '<div class="grid2">' +
      '<section class="card"><h2>외주 CS 공용 ID</h2>' +
      '<p class="small sub">외주 업체가 바뀌면 새 업체 ID를 발급하고 기존 ID를 폐기하세요. 폐기하는 순간 로그인돼 있던 화면도 막히고, 지난 요청과 이력은 회사 데이터로 그대로 남습니다.</p>' +
      '<table class="tbl compact"><thead><tr><th>ID</th><th>업체</th><th>상태</th><th>요청</th><th></th></tr></thead><tbody>' +
      s.csAccounts.map((a) => '<tr><td class="mono">' + esc(a.loginId) + '</td><td>' + esc(a.vendor) + '<div class="small muted">발급 ' + fmtDate(a.createdAt) + (a.revokedAt ? ' · 폐기 ' + fmtDate(a.revokedAt) : '') + '</div></td>' +
        '<td>' + (a.active ? '<span class="badge ok">사용 중</span>' : '<span class="badge">폐기됨</span>') + '</td><td>' + cnt((r) => r.csAccountId === a.id) + '건</td>' +
        '<td>' + (a.active ? '<button class="btn sm bad" data-act="ad-revoke-cs" data-id="' + a.id + '">폐기</button>' : '') + '</td></tr>').join('') +
      '</tbody></table>' +
      '<form class="inline-form" id="ad-new-cs"><input class="i" data-k="ncs-vendor" name="vendor" placeholder="업체 이름 (예: 외주 CS B사)"><input class="i" data-k="ncs-id" name="loginId" placeholder="새 ID (예: cs_team_b)"><button class="btn pri">ID 발급</button></form>' +
      '<p class="small muted">발급하면 첫 비밀번호가 화면에 한 번만 보여요(시제품은 생략).</p></section>' +

      '<section class="card"><h2>현장 기기 주소</h2>' +
      '<p class="small sub">현장 태블릿·PC는 로그인 대신 기기마다 다른 주소로 엽니다. 누가 처리했는지 주소로 자동 구분돼요. 기기를 잃어버리면 그 주소만 폐기하세요.</p>' +
      s.devices.map((d) => {
        const last = s.requests.filter((r) => r.result && r.result.deviceId === d.id).sort((a, b) => b.result.at - a.result.at)[0];
        return '<div class="dev ' + (d.active ? '' : 'off') + '"><div class="dev-l"><b>' + esc(d.name) + '</b> <span class="small muted">' + esc(d.place) + '</span>' +
          '<div class="mono small url">' + esc(d.active ? '…/#/d/' + d.token : '폐기된 주소') + '</div>' +
          '<div class="small muted">' + (last ? '마지막 처리 ' + fmtTime(last.result.at) : '처리 기록 없음') + '</div></div>' +
          (d.active ? '<div class="dev-r"><a class="btn sm" href="#/d/' + esc(d.token) + '" target="_blank" rel="noopener">새 탭에서 열기</a>' +
            '<button class="btn sm" data-act="ad-copy" data-id="' + d.id + '">주소 복사</button>' +
            '<button class="btn sm bad" data-act="ad-revoke-dev" data-id="' + d.id + '">폐기</button></div>' : '<span class="badge">폐기됨</span>') + '</div>';
      }).join('') +
      '<form class="inline-form" id="ad-new-dev"><input class="i" data-k="ndev-name" name="devname" placeholder="기기 이름 (예: 3공장 검수 태블릿)"><select class="i w-auto" name="place" data-k="ndev-place"><option>제조 현장</option><option>물류처</option></select><button class="btn pri">주소 발급</button></form>' +
      '</section></div>';
  }

  /* ===== 개인정보 정리 ===== */
  function privacy() {
    const s = Store.get(), now = Store.now();
    const keep = s.settings.retentionDays * DAY;
    const ship = s.requests.filter((r) => r.type === 'shipping' && r.status === 'done').sort((a, b) => a.completedAt - b.completedAt);
    const off = s.clockOffset || 0;
    return '<div class="card"><div class="row-between"><div><b>완료 ' + s.settings.retentionDays + '일 뒤 고객 성함·연락처 영구 삭제</b>' +
      '<div class="small sub">회신이 끝나고 30일이 지나면 고객 성함과 연락처를 지우고 「정리됨」으로 표시합니다. 주문번호·결과·처리 기록은 남아서 통계와 이력 조회에는 지장이 없어요.</div>' +
      '<div class="small mt-s">시제품 시계 <b>' + fmtTime(now) + '</b>' + (off ? ' <span class="badge warn">실제보다 ' + Math.round(off / DAY) + '일 뒤</span>' : '') + '</div></div>' +
      '<div class="btn-col"><button class="btn pri" data-act="ad-ff">시간 앞당기기(데모) +10일</button>' + (off ? '<button class="link" data-act="ad-ff-reset">시계 되돌리기</button>' : '') + '</div></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>접수번호</th><th>회신 완료</th><th>고객 성함</th><th>연락처</th><th>주문번호</th><th>정리</th></tr></thead><tbody>' +
      ship.map((r) => {
        const left = r.completedAt + keep - now;
        return '<tr class="' + (r.purgedAt ? 'purged' : '') + '"><td class="mono">' + esc(r.id) + '</td><td class="nw">' + fmtTime(r.completedAt) + '</td>' +
          '<td>' + (r.customer ? esc(r.customer.name) : '<span class="badge">정리됨</span>') + '</td><td>' + (r.customer ? esc(r.customer.phone) : '<span class="badge">정리됨</span>') + '</td>' +
          '<td class="mono">' + esc(r.orderNo) + '</td>' +
          '<td class="nw">' + (r.purgedAt ? '「정리됨」 ' + fmtDate(r.purgedAt) : left <= 0 ? '곧 정리' : '<span class="' + (left < 7 * DAY ? 't-warn' : 'sub') + '">' + Math.ceil(left / DAY) + '일 뒤 삭제</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="small muted">실서비스에서는 서버가 매일 한 번 지울 대상을 찾아 지우고, 지운 건수를 기록으로 남깁니다. 시제품은 열려 있는 화면이 1초마다 확인해요.</p>';
  }

  function onClick(e, b) {
    const act = b.dataset.act;
    if (act === 'ad-logout') { sessionStorage.removeItem(SKEY); render(); }
    else if (act === 'ad-csv') csv();
    else if (act === 'ad-open') { detail = b.dataset.id; renderModal(); }
    else if (act === 'ad-close') { detail = null; renderModal(); }
    else if (act === 'ad-seen') Store.write((s) => { const r = s.requests.find((x) => x.id === b.dataset.id); if (r) r.adminSeen = true; }, 'seen-admin');
    else if (act === 'ad-revoke-cs') {
      const a = Store.get().csAccounts.find((x) => x.id === b.dataset.id);
      if (!confirm(a.loginId + ' ID를 폐기할까요? 로그인돼 있는 화면도 바로 막힙니다.')) return true;
      Store.write((s) => { const x = s.csAccounts.find((y) => y.id === a.id); x.active = false; x.revokedAt = Store.now(); }, 'revoke-cs');
      UI.toast(a.loginId + ' 폐기 · 열려 있던 CS 화면도 막혔어요', 'ok');
    } else if (act === 'ad-revoke-dev') {
      const d = Store.get().devices.find((x) => x.id === b.dataset.id);
      if (!confirm(d.name + ' 주소를 폐기할까요? 그 기기에 열린 화면이 바로 막힙니다.')) return true;
      Store.write((s) => { const x = s.devices.find((y) => y.id === d.id); x.active = false; x.revokedAt = Store.now(); }, 'revoke-dev');
      UI.toast(d.name + ' 주소를 폐기했어요', 'ok');
    } else if (act === 'ad-copy') {
      const d = Store.get().devices.find((x) => x.id === b.dataset.id);
      const url = deviceUrl(d);
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => UI.toast('주소를 복사했어요'), () => prompt('주소를 복사하세요', url));
    } else if (act === 'ad-ff') {
      Store.write((s) => { s.clockOffset = (s.clockOffset || 0) + 10 * DAY; }, 'clock');
      UI.Ops.tick();
      UI.toast('10일 앞당겼어요 · 완료 30일 지난 건은 「정리됨」으로 바뀝니다', 'ok');
    } else if (act === 'ad-ff-reset') {
      Store.write((s) => { s.clockOffset = 0; }, 'clock');
      UI.toast('시계를 되돌렸어요 · 이미 지운 정보는 돌아오지 않아요');
    } else return false;
    return true;
  }

  function onChange(e) {
    const t = e.target;
    if (t.dataset.q) { q[t.dataset.q] = t.value; update(); return true; }
    if (t.dataset.actChange === 'ad-timeout') {
      Store.write((s) => { s.settings.timeoutSec = +t.value; }, 'settings');
      UI.toast('응답 기준 시간을 바꿨어요');
      return true;
    }
    return false;
  }

  function onSubmit(e) {
    const f = e.target;
    if (f.id === 'ad-new-cs') {
      e.preventDefault();
      const vendor = f.elements.vendor.value.trim(), loginId = f.elements.loginId.value.trim();
      if (!vendor || !/^[a-z0-9_]{4,20}$/.test(loginId)) { UI.toast('업체 이름과 ID(영문 소문자·숫자·_ 4~20자)를 적어 주세요', 'bad'); return true; }
      if (Store.get().csAccounts.some((a) => a.loginId === loginId)) { UI.toast('이미 있는 ID예요', 'bad'); return true; }
      f.elements.vendor.value = ''; f.elements.loginId.value = ''; // 다시 그릴 때 입력값이 복원되지 않게 먼저 비움
      Store.write((s) => { s.csAccounts.unshift({ id: 'ca' + Date.now().toString(36), loginId, vendor, active: true, createdAt: Store.now() }); }, 'issue-cs');
      UI.toast(loginId + ' 발급 · 외주 CS 화면에서 이 ID로 로그인해 보세요', 'ok');
      return true;
    }
    if (f.id === 'ad-new-dev') {
      e.preventDefault();
      const name = f.elements.devname.value.trim();
      if (!name) { UI.toast('기기 이름을 적어 주세요', 'bad'); return true; }
      const token = Math.random().toString(36).slice(2, 8);
      const place = f.elements.place.value;
      f.elements.devname.value = '';
      Store.write((s) => { s.devices.push({ id: 'dv' + Date.now().toString(36), name, place, token, active: true, createdAt: Store.now() }); }, 'issue-dev');
      UI.toast(name + ' 주소 발급 · 새 탭에서 열어 보세요', 'ok');
      return true;
    }
    return false;
  }

  window.Admin = { mount, update, onClick, onChange, onSubmit };
})();
