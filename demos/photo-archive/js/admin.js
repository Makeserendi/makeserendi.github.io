/* 관리자(CMS): 요청서 일괄 취합 · 저장소 현황(50TB 월 비용) */
var Admin = (function () {
  var esc = UI.esc, $ = UI.$, $$ = UI.$$;
  var st = { tab: 'all', q: '', sel: {}, open: null };

  function stName(id) { var s = STATUSES.filter(function (x) { return x.id === id; })[0]; return s ? s.name : id; }
  function statusChip(id) { return '<span class="status st-' + id + '">' + stName(id) + '</span>'; }
  function shortDate(r) { return (r.date ? r.date.slice(5).replace('-', '.') : '') + ' ' + (r.time || ''); }

  function filtered() {
    var q = UI.norm(st.q);
    return Store.requests().filter(function (r) {
      if (st.tab !== 'all' && r.status !== st.tab) return false;
      if (!q) return true;
      return [r.no, r.name, r.org, r.place, r.contact, r.purpose].some(function (x) { return UI.norm(x).indexOf(q) >= 0; });
    });
  }

  // ── 요청서 ──
  // 검색창 · 상태 바꾸기 칸은 한 번만 그리고, 목록 · 탭 숫자 · 선택 상태만 다시 그린다 (입력 중 칸이 바뀌지 않게)
  function requests(app) {
    st.sel = {};
    app.innerHTML = UI.adminShell('requests',
      '<div class="cms-head"><div><h1 tabindex="-1">촬영 요청서</h1><p class="help">새로 들어온 요청을 골라 상태를 한 번에 바꾸고, 엑셀로 받아 취합합니다.</p></div></div>' +
      '<div class="stack" data-size="form" id="req-root">' +
        '<div class="tabs" role="tablist" aria-label="요청 상태" id="req-tabs"></div>' +
        '<div class="tools"><label class="sr" for="req-q">요청서 찾기</label><input class="input" id="req-q" type="search" placeholder="이름 · 장소 · 접수 번호" value="' + esc(st.q) + '" data-testid="req-search">' +
          '<button class="btn btn-quiet" type="button" data-testid="req-export"></button></div>' +
        '<div class="bulk" data-surface="dark"><span class="sel-n"></span>' +
          '<label class="sr" for="bulk-st">상태 바꾸기</label><select class="select" id="bulk-st" data-testid="req-bulk-status">' + STATUSES.map(function (s) { return '<option value="' + s.id + '"' + (s.id === 'review' ? ' selected' : '') + '>' + s.name + '(으)로</option>'; }).join('') + '</select>' +
          '<button class="btn btn-on-dark" type="button" data-testid="req-bulk-apply">적용</button><span class="spacer"></span>' +
          '<button class="btn btn-ghost-dark" type="button" data-clear>선택 풀기</button></div>' +
        '<div class="req-split" id="req-split"><div class="scroll" tabindex="0" role="region" aria-label="요청서 목록"><table class="tbl"><thead><tr>' +
          '<th><label class="check"><input type="checkbox" data-testid="req-check-all" aria-label="지금 목록 전체 선택"></label></th>' +
          '<th>접수 번호</th><th>희망일</th><th>요청자</th><th>장소</th><th>목적</th><th>상태</th><th>연락처</th></tr></thead><tbody id="req-body"></tbody></table></div>' +
          '<div id="req-detail-slot"></div></div>' +
        '<p class="sample-note">엑셀 파일(CSV)은 한글과 0으로 시작하는 번호가 그대로 열립니다. 행을 누르면 한 건 상세가 열립니다.</p>' +
      '</div>');
    wireStatic();
    draw();
  }
  function draw() {
    var root = $('#req-root'); if (!root) return;
    var all = Store.requests(), list = filtered();
    var count = function (id) { return all.filter(function (r) { return id === 'all' || r.status === id; }).length; };
    $('#req-tabs').innerHTML = '<button class="tab" role="tab" type="button" data-tab="all" aria-selected="' + (st.tab === 'all') + '">전체 <span class="n">' + count('all') + '</span></button>' +
      STATUSES.map(function (s) { return '<button class="tab" role="tab" type="button" data-tab="' + s.id + '" aria-selected="' + (st.tab === s.id) + '" data-testid="req-tab">' + s.name + ' <span class="n">' + count(s.id) + '</span></button>'; }).join('');
    $('#req-body').innerHTML = list.map(function (r) {
      return '<tr data-testid="req-row" data-no="' + esc(r.no) + '"' + (st.open === r.no ? ' class="is-open"' : '') + '>' +
        '<td><label class="check"><input type="checkbox" data-testid="req-check" aria-label="' + esc(r.no) + ' 선택"></label></td>' +
        '<td class="id"><button type="button" class="linkish" data-open="' + esc(r.no) + '">' + esc(r.no) + '</button>' + (r.status === 'received' ? '<span class="new">새</span>' : '') + '</td>' +
        '<td class="num">' + esc(shortDate(r)) + '</td><td>' + esc((r.org ? r.org + ' ' : '') + r.name) + '</td><td>' + esc(r.place) + '</td><td>' + esc(r.purpose) + '</td>' +
        '<td>' + statusChip(r.status) + '</td><td class="num">' + esc(r.contact) + '</td></tr>';
    }).join('') || '<tr><td colspan="8" class="empty-row">조건에 맞는 요청서가 없어요</td></tr>';
    var open = st.open && all.filter(function (r) { return r.no === st.open; })[0];
    $('#req-split').classList.toggle('has-detail', !!open);
    $('#req-detail-slot').innerHTML = open ? '<div class="panel" data-testid="req-detail" tabindex="-1" role="region" aria-label="요청서 ' + esc(open.no) + ' 상세"><div class="detail-head"><h2>' + esc(open.no) + '</h2>' + statusChip(open.status) + '<button class="btn btn-quiet" type="button" data-close-detail aria-label="상세 닫기">✕</button></div>' +
      '<dl class="req-detail"><dt>희망일</dt><dd>' + esc(UI.dot(open.date)) + ' ' + esc(open.time) + '</dd><dt>장소</dt><dd>' + esc(open.place) + '</dd><dt>목적</dt><dd>' + esc(open.purpose) + '</dd><dt>컷 수</dt><dd>' + esc(open.cuts ? open.cuts + '컷' : '적지 않음') + '</dd><dt>메모</dt><dd>' + esc(open.memo || '없음') + '</dd><dt>요청자</dt><dd>' + esc((open.org ? open.org + ' · ' : '') + open.name) + '</dd><dt>연락처</dt><dd>' + esc(open.contact) + '</dd><dt>접수</dt><dd>' + esc(open.created) + '</dd></dl></div>' : '';
    $$('[data-tab]', root).forEach(function (b) { b.onclick = function () { st.tab = b.getAttribute('data-tab'); draw(); var t = $('[data-tab="' + st.tab + '"]'); if (t) t.focus(); }; });
    $$('#req-body [data-testid="req-check"]').forEach(function (c) {
      c.checked = !!st.sel[c.closest('tr').getAttribute('data-no')];
      c.addEventListener('change', function () { var no = c.closest('tr').getAttribute('data-no'); if (c.checked) st.sel[no] = true; else delete st.sel[no]; syncSel(); });
    });
    $$('#req-body tr[data-no]').forEach(function (tr) {
      tr.addEventListener('click', function (e) {
        if (e.target.closest('label.check, input')) return;
        var byKey = !!e.target.closest('[data-open]') && e.detail === 0;
        st.open = tr.getAttribute('data-no'); draw();
        var d = $('[data-testid="req-detail"]'); if (!d) return;
        if (window.innerWidth < 900) d.scrollIntoView({ block: 'nearest' });
        if (byKey) d.focus({ preventScroll: window.innerWidth >= 900 });
      });
    });
    var cl = $('[data-close-detail]'); if (cl) cl.onclick = function () { var no = st.open; st.open = null; draw(); var b = $('[data-open="' + no + '"]'); if (b) b.focus(); };
    syncSel();
  }
  // 선택 상태만 바꾼다 (행 · 체크 칸은 그대로 둔다)
  function syncSel() {
    var list = filtered(), selN = list.filter(function (r) { return st.sel[r.no]; }).length;
    $$('#req-body tr[data-no]').forEach(function (tr) { tr.classList.toggle('sel', !!st.sel[tr.getAttribute('data-no')]); });
    var all = $('[data-testid="req-check-all"]'); all.checked = list.length > 0 && selN === list.length; all.indeterminate = selN > 0 && selN < list.length;
    $('#req-root .sel-n').textContent = selN ? selN + '건 선택됨' : '선택한 요청 없음';
    var ap = $('[data-testid="req-bulk-apply"]'); if (selN) ap.removeAttribute('aria-disabled'); else ap.setAttribute('aria-disabled', 'true');
    $('[data-clear]').hidden = !selN;
    $('[data-testid="req-export"]').textContent = selN ? '선택한 ' + selN + '건 엑셀로 받기' : '지금 목록 ' + list.length + '건 엑셀로 받기';
  }
  function wireStatic() {
    var q = $('#req-q');
    q.addEventListener('input', function () { st.q = q.value; draw(); });
    $('[data-testid="req-check-all"]').addEventListener('change', function (e) {
      var on = e.target.checked; filtered().forEach(function (r) { if (on) st.sel[r.no] = true; else delete st.sel[r.no]; });
      $$('#req-body [data-testid="req-check"]').forEach(function (c) { c.checked = on; });
      syncSel();
    });
    $('[data-clear]').onclick = function () { st.sel = {}; $$('#req-body [data-testid="req-check"]').forEach(function (c) { c.checked = false; }); syncSel(); };
    $('[data-testid="req-bulk-apply"]').onclick = function () {
      var to = $('#bulk-st').value, nos = filtered().filter(function (r) { return st.sel[r.no]; }).map(function (r) { return r.no; });
      if (!nos.length) { UI.toast('먼저 바꿀 요청서를 골라 주세요'); return; }
      var list = Store.requests().map(function (r) { if (nos.indexOf(r.no) >= 0) r.status = to; return r; });
      Store.saveRequests(list); st.sel = {};
      draw(); refreshBadge();
      UI.toast('<b class="amt">' + nos.length + '건</b>을 「' + stName(to) + '」(으)로 바꿨어요');
    };
    $('[data-testid="req-export"]').onclick = exportCsv;
  }
  function refreshBadge() { var n = Store.newCount(); $$('[data-testid="admin-new-count"]').forEach(function (b) { b.textContent = n; b.setAttribute('aria-label', '새 요청 ' + n + '건'); b.classList.toggle('is-zero', !n); }); }

  // UTF-8 BOM CSV. 접수 번호 · 연락처는 ="…" 로 감싸 엑셀이 문자로 읽게(앞자리 0 보존)
  function exportCsv() {
    var list = filtered(), sel = list.filter(function (r) { return st.sel[r.no]; });
    var rows = sel.length ? sel : list;
    var cell = function (v) { v = String(v == null ? '' : v); return '"' + v.replace(/"/g, '""') + '"'; };
    var safe = function (v) { v = String(v == null ? '' : v); return cell(/^[=+\-@\t\r]/.test(v) ? "'" + v : v); };
    var text = function (v) { return cell('="' + String(v || '').replace(/"/g, '') + '"'); };
    var head = ['접수 번호', '희망일', '시간', '요청자', '소속', '장소', '목적', '컷 수', '메모', '상태', '연락처', '접수 일시'];
    var lines = [head.map(cell).join(',')].concat(rows.map(function (r) {
      return [text(r.no), cell(r.date), cell(r.time), safe(r.name), safe(r.org), safe(r.place), safe(r.purpose), safe(r.cuts), safe(r.memo), cell(stName(r.status)), text(r.contact), cell(r.created)].join(',');
    }));
    var blob = new Blob(['﻿' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    var d = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
    a.download = '촬영요청_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + rows.length + '건.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
    UI.toast((sel.length ? '선택한 ' : '지금 목록 ') + '<b class="amt">' + rows.length + '건</b>을 엑셀 파일로 받았어요');
  }

  // ── 저장소 현황 = 50TB 월 비용 ──
  function storage(app, focus) {
    var S = CONFIG.sample, aU = Money.answerUsd(), mU = Money.monthUsd(), mK = Money.krw(mU);
    var pct = Math.round(S.usedTb / CONFIG.capacityTb * 1000) / 10;
    var save1 = Money.answerKrw() - mK;
    var save2 = Money.krw(S.coldTbAt50 * CONFIG.gbPerTb * (CONFIG.usdPerGb - CONFIG.coldUsdPerGb));
    var inner =
      '<div class="cms-head"><div><h1 tabindex="-1">저장소 현황 · 월 비용</h1><p class="help">이번 달 예상 비용과 50TB까지 채웠을 때의 비용을 같은 단가로 계산합니다.</p></div></div>' +
      '<div class="cost-board" data-surface="dark">' +
        '<p class="board-answer"><span class="lead">50TB를 다 채워도</span><span>저장비 <span class="amt">월 ' + Money.won(Money.answerKrw()) + '</span> <span class="usd amt">' + Money.usd(aU) + '</span></span><span aria-hidden="true" class="lead">·</span><span>내려받기 <span class="amt accent">0원</span></span></p>' +
        '<div class="board-now" data-testid="cost-month"><span class="label">이번 달 예상 비용 <span class="badge-sample-dark">예시</span></span>' +
          '<p class="cost-big">' + Money.won(mK).replace('약 ', '') + '</p>' +
          '<p class="cost-sub"><span class="amt">' + Money.usd(mU) + '</span> · 저장 <span class="amt">' + Money.fmtTb(S.usedTb) + '</span> · 내려받기 <span class="amt">' + Money.fmtTb(S.downloadTb) + '</span>(전송비 <span class="amt">0원</span>)</p></div>' +
        '<div class="board-meters">' +
          '<div class="meter"><div class="lab"><span>저장 사용량</span><span><b class="amt">' + Money.fmtTb(S.usedTb) + '</b> <span class="amt">/ 50TB</span></span></div><div class="bar" role="img" aria-label="50TB 중 ' + Money.fmtTb(S.usedTb) + ' 사용, ' + pct + '%" data-testid="capacity-bar"><i style="--v: ' + pct + '%"></i></div><span class="state state-ok">여유 · <span class="amt">' + Money.fmtTb(CONFIG.capacityTb - S.usedTb) + '</span> 남음</span></div>' +
          '<div class="meter" id="budget-meter"></div>' +
        '</div>' +
      '</div>' +
      '<p class="honest-line"><b>경험</b> · ' + esc(Proposal.experienceText()) + '</p>' +
      '<div class="cols cost-cols">' +
        '<div class="panel" id="calc">' +
          '<h2 class="panel-h">계산기 <span class="help">입력을 바꾸면 바로 다시 계산합니다</span></h2>' +
          '<div class="calc">' +
            '<div class="calc-in">' +
              '<div class="field"><label for="c-tb">저장량</label><div class="unit"><input class="input num" id="c-tb" type="number" min="1" max="60" step="1" value="50" data-testid="calc-tb"><span>TB</span></div><p class="help">1~60TB</p></div>' +
              '<div class="field"><label for="c-cold">오래된 원본 비율</label><div class="unit"><input class="input num" id="c-cold" type="number" min="0" max="90" step="5" value="0" data-testid="calc-cold"><span>%</span></div><p class="help">마지막으로 내려받은 지 6개월 넘은 원본 · 0~90%</p></div>' +
              '<div class="field"><label for="c-dl">월 다운로드량</label><div class="unit"><input class="input num" id="c-dl" type="number" min="0" step="1" value="5" data-testid="calc-download"><span>TB</span></div><p class="help">늘려도 전송비는 0원입니다.</p></div>' +
            '</div>' +
            '<dl class="calc-out" aria-live="polite">' +
              '<div><dt>월 저장비</dt><dd data-testid="calc-storage"></dd></div>' +
              '<div><dt>전송비(내려받기)</dt><dd class="zero" data-testid="calc-egress"></dd></div>' +
              '<div><dt>꺼내기 비용 <span class="help">저렴한 등급 원본을 받을 때</span></dt><dd data-testid="calc-retrieval"></dd></div>' +
              '<div class="sum"><dt>합계</dt><dd data-testid="calc-total"></dd></div>' +
            '</dl>' +
          '</div>' +
          '<dl class="calc-extra">' +
            '<div><dt>일반 저장소였다면 더 나오는 전송비</dt><dd data-testid="calc-compare"></dd></div>' +
            '<div><dt>50TB까지 남은 기간 <span class="badge badge-sample">예시</span></dt><dd data-testid="calc-runway"></dd></div>' +
            '<div><dt>처음 옮기기 <span class="help">저장량을 회사 인터넷으로 옮길 때</span></dt><dd data-testid="calc-migration"></dd></div>' +
          '</dl>' +
          '<ul class="assume" data-testid="cost-assumptions">' +
            '<li>가격 기준일 ' + CONFIG.priceDate + ' · 환율 ' + CONFIG.krwPerUsd.toLocaleString('ko-KR') + '원 가정 · 착수 전 공식 가격표로 다시 확인합니다</li>' +
            '<li>일반 등급 GB당 월 ' + CONFIG.usdPerGb + '달러, 저렴한 보관 등급 GB당 월 ' + CONFIG.coldUsdPerGb + '달러 · TB는 1,024GB로 계산</li>' +
            '<li>요청 횟수 요금은 빼고 계산했습니다</li>' +
            '<li>저렴한 등급은 꺼내기 요금(GB당 ' + CONFIG.retrievalUsdPerGb + '달러), 최소 보관 기간(약 30일), 더 비싼 요청 요금이 있습니다 · 꺼내기 비용 = 월 다운로드량 × 오래된 원본 비율 × GB당 ' + CONFIG.retrievalUsdPerGb + '달러로 가정</li>' +
            '<li>백업은 넣지 않았습니다(두 번째 저장소를 두면 저장비가 거의 두 배)</li>' +
            '<li>처음 옮기기는 이론값이며 실제는 더 걸립니다. 많은 양은 일괄 전송 도구로 옮깁니다</li>' +
          '</ul>' +
        '</div>' +
        '<div class="stack">' +
          '<h2 class="panel-h">비용 줄이는 장치</h2>' +
          '<ul class="savers">' +
            '<li class="saver" data-testid="saver-item"><b>쓴 만큼만 <span class="badge badge-sample">예시</span></b><span class="how">50TB를 미리 사지 않고 지금 쓰는 ' + Money.fmtTb(S.usedTb) + '만 냅니다</span><span class="won">월 ' + Money.won(save1) + ' 덜 냄</span></li>' +
            '<li class="saver" data-testid="saver-item"><b>오래된 원본 이동 <span class="badge badge-sample">예시</span></b><span class="how">마지막으로 내려받은 지 6개월 · 50TB 중 ' + S.coldTbAt50 + 'TB를 저렴한 등급으로 옮기면</span><span class="won">월 ' + Money.won(save2) + ' 절약</span></li>' +
            '<li class="saver" data-testid="saver-item"><b>중복 거르기 <span class="badge badge-sample">예시</span></b><span class="how">같은 내용의 파일은 올리지 않습니다 · 이번 달 ' + S.dupGb + 'GB</span><span class="won plain">' + S.dupCount + '장 걸름</span></li>' +
            '<li class="saver" data-testid="saver-item"><b>예산 알림 <span class="badge badge-sample">예시</span></b><span class="how" id="saver-budget"></span><span class="won plain" id="saver-budget-state"></span></li>' +
          '</ul>' +
          '<div class="panel budget">' +
            '<div class="field"><label for="budget">예산 알림 기준</label><div class="unit"><input class="input num" id="budget" type="number" min="0" step="10000" value="' + S.budgetKrw + '" data-testid="budget-input"><span>원</span></div><p class="help">참고: 이번 달 예상 <span class="amt">' + Money.won(mK) + '</span> (예시)</p></div>' +
            '<p class="readback" id="budget-readback"></p>' +
            '<div id="budget-alert-slot"></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<section class="infra" id="infra" aria-labelledby="infra-h"><h2 class="panel-h" id="infra-h">구성도 <span class="help">사진 한 장이 저장되고 내려받아지는 길</span></h2>' +
        '<ol class="flow" data-testid="infra-diagram">' +
          '<li><b>원본</b><span>비공개 저장소(Cloudflare R2) · 주소 없이는 못 엶 · 내려받기 요금 없음</span></li>' +
          '<li><b>미리보기</b><span>긴 변 800px · 목록과 상세에 씀</span></li>' +
          '<li><b>사진 정보 DB</b><span>제목 · 키워드 · 촬영자 · 마지막으로 내려받은 날 (PostgreSQL)</span></li>' +
          '<li><b>홈페이지</b><span>아카이브 검색 · 카테고리 · 촬영 요청서 · 관리자 (Next.js)</span></li>' +
          '<li><b>내려받기 경로</b><span>원본은 10분 동안만 열리는 주소</span></li>' +
        '</ol></section>';
    app.innerHTML = UI.adminShell('storage', inner);
    var calc = function () {
      var tb = Math.min(60, Math.max(0, +$('#c-tb').value || 0)), cold = Math.min(90, Math.max(0, +$('#c-cold').value || 0)), dl = Math.max(0, +$('#c-dl').value || 0);
      var s = Money.storageUsd(tb, cold), r = Money.retrievalUsd(dl, cold), e = Money.egressUsd(dl), total = s + r + e;
      $('[data-testid="calc-storage"]').innerHTML = '<span class="amt">월 ' + Money.won(Money.krw(s)) + '</span><span class="usd amt">' + Money.usd(s) + '</span>';
      $('[data-testid="calc-egress"]').innerHTML = '<span class="amt">' + Money.won(Money.krw(e)) + '</span>';
      $('[data-testid="calc-retrieval"]').innerHTML = '<span class="amt">' + (r > 0 ? '월 ' + Money.won(Money.krw(r)) : '0원') + '</span><span class="usd amt">' + Money.usd(r) + '</span>';
      $('[data-testid="calc-total"]').innerHTML = '<span class="amt">월 ' + Money.won(Money.krw(total)) + '</span><span class="usd amt">' + Money.usd(total) + '</span>';
      $('[data-testid="calc-compare"]').innerHTML = dl > 0 ? '<span class="amt">월 ' + Money.won(Money.krw(Money.compareUsd(dl))) + '</span> 더' : '<span class="amt">0원</span>';
      $('[data-testid="calc-runway"]').innerHTML = '<span class="amt">' + Money.runway(tb) + '</span><span class="help">월 ' + CONFIG.sample.growthTbPerMonth + 'TB씩 늘면</span>';
      $('[data-testid="calc-migration"]').innerHTML = '<span class="amt">100Mbps 약 ' + Money.days(tb, 100) + '일</span> · <span class="amt">1Gbps 약 ' + Money.days(tb, 1000) + '일</span><span class="help">이론값 · 실제는 더 걸립니다</span>';
    };
    var budget = function () {
      var b = Math.max(0, +$('#budget').value || 0), ratio = b ? mK / b : Infinity, p = b ? Math.round(ratio * 100) : 0;
      var cls = ratio > 1 ? 'over' : ratio >= S.warnAt ? 'warn' : '';
      var stTxt = ratio > 1 ? '<span class="state state-over">예산 넘음 · 관리자에게 알립니다</span>' : ratio >= S.warnAt ? '<span class="state state-warn">곧 기준 · <span class="amt">' + Math.round(S.warnAt * 100) + '%</span>에서 알림</span>' : '<span class="state state-ok">여유 · 기준의 <span class="amt">' + p + '%</span></span>';
      $('#budget-meter').innerHTML = '<div class="lab"><span>예산 알림 기준 <span class="amt">' + (b ? Money.won(b).replace('약 ', '') : '없음') + '</span></span><span><b class="amt">' + Money.won(mK).replace('약 ', '') + '</b> · <span class="amt">' + (b ? p + '%' : '—') + '</span></span></div>' +
        '<div class="bar ' + cls + '" role="img" aria-label="예산 중 ' + p + '%, ' + Math.round(S.warnAt * 100) + '%에서 알림"><i style="--v: ' + Math.min(100, p) + '%"></i><span class="mark" style="--at: ' + Math.round(S.warnAt * 100) + '%"></span></div>' + stTxt;
      $('#saver-budget').textContent = '기준 ' + (b ? Money.won(b).replace('약 ', '') : '없음') + ' · 이번 달 ' + (b ? p + '%' : '—') + ' · ' + Math.round(S.warnAt * 100) + '%에서 알림';
      $('#saver-budget-state').innerHTML = !b ? '<span class="state">기준 없음</span>' : ratio > 1 ? '<span class="state state-over">넘음 · 알림</span>' : ratio >= S.warnAt ? '<span class="state state-warn">곧 기준</span>' : '<span class="state state-ok">알림 켬</span>';
      $('#budget-readback').innerHTML = b ? '이번 달 예상 <span class="amt">' + Money.won(mK) + '</span>은 기준의 <span class="amt">' + p + '%</span>입니다. <span class="amt">' + Money.won(b * S.warnAt).replace('약 ', '') + '</span>(' + Math.round(S.warnAt * 100) + '%)을 넘으면 알립니다.' : '기준을 적으면 넘을 때 알립니다.';
      $('#budget-alert-slot').innerHTML = ratio > 1 ? '<div class="banner b-danger" role="alert" data-testid="budget-alert"><span class="ico" aria-hidden="true">■</span><div class="body"><b>이번 달 예상 비용이 예산을 넘었습니다</b>예상 <span class="amt">' + Money.won(mK) + '</span> · 기준 <span class="amt">' + Money.won(b).replace('약 ', '') + '</span>보다 <span class="amt">' + Money.won(mK - b) + '</span> 많음. 실제 시스템은 관리자에게 알림을 보냅니다.</div></div>' : '';
    };
    ['c-tb', 'c-cold', 'c-dl'].forEach(function (id) { $('#' + id).addEventListener('input', calc); });
    $('#budget').addEventListener('input', budget);
    calc(); budget();
    if (focus) { var el = $('#' + focus); if (el) { el.scrollIntoView({ block: 'start' }); var f = el.querySelector('input'); if (f) f.focus({ preventScroll: true }); } }
  }

  return { requests: requests, storage: storage, refreshBadge: refreshBadge };
})();
