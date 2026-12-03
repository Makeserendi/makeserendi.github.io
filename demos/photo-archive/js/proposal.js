/* 「제안 요약」 오른쪽 서랍: 맨 위 비용 답 · 경험 답 · 구축 한 줄, 그 아래 탭(견적 · 비용 근거 · 일정 · 검토 항목), 맨 아래 첫 미팅 질문.
   견적표는 맨 위 답 바로 다음이라 1366×768 첫 화면에 들어온다. */
var Proposal = (function () {
  var esc = UI.esc, $ = UI.$, $$ = UI.$$;
  var lastFocus = null;

  function experienceText() {
    var e = CONFIG.experience, mid = '';
    if (e.storageTb != null && e.monthlyKrw != null) mid = ' 운영 중인 서비스의 사진 저장은 ' + e.storageTb + 'TB, 월 ' + Money.won(e.monthlyKrw) + ' 수준이고,';
    return '50TB 규모를 운영한 경험은 없습니다.' + (mid ? mid + ' 이 화면의 비용은 저장소 공시 단가로 계산했습니다.' : ' 이 화면의 비용은 저장소 공시 단가로 계산했습니다.');
  }

  function html() {
    var a = Money.answerKrw(), aU = Money.answerUsd();
    var t10 = Money.storageUsd(10, 0);
    var b = CONFIG.build;
    var mig = CONFIG.migrationMbps.map(function (m) { return Money.days(CONFIG.capacityTb, m); });
    var pages = b.generalPages == null ? '일반 페이지 장수는 미팅에서 확정' : '일반 페이지 ' + b.generalPages + '장';
    var maint = CONFIG.maintenanceKrw == null ? '미팅에서 확정' : Money.won(CONFIG.maintenanceKrw);
    var items = [
      { t: '비슷한 프로젝트를 수행한 경험과 포트폴리오', a: '50TB 규모 운영 경험은 없습니다(맨 위 답). 사진 올리기 · 저장, 관리자 화면, 대량 데이터 검색은 운영 중인 서비스에서 직접 만들어 운영하고 있습니다.', href: '#/admin/upload', l: '관리자 · 사진 올리기' },
      { t: '디자인 역량을 보여 줄 수 있는 포트폴리오', a: '지금 보시는 아카이브 화면이 디자인 견본입니다. 사진이 주인공이 되도록 흰 바탕과 원본 비율 격자로 짰습니다.', href: '#/', l: '아카이브 첫 화면' },
      { t: '50TB 이상의 사진을 저장하고 내려받을 수 있는 서버·인프라 구성안', a: '원본은 비공개 객체 저장소(Cloudflare R2), 화면에는 미리보기만, 원본은 10분 동안만 열리는 주소로 내려받습니다.', href: '#/admin/storage?focus=infra', l: '구성도' },
      { t: '구축 비용과 서버·인프라 비용을 나눠 적은 견적서', a: '구축 300만 원(한 번)과 저장비(매달, 쓴 만큼)를 나누고, 정하지 않은 일은 따로 적었습니다.', href: '#quote', l: '견적표', inner: true },
      { t: '적합한 기술과 그 이유, 완료 기준에 대한 의견', a: 'Next.js(홈페이지 · 관리자) + PostgreSQL(사진 정보 · 키워드 검색) + Cloudflare R2(내려받기 요금 없는 저장), 원본 · 미리보기 분리. 완료 기준 4줄은 이 데모의 화면과 1:1로 맞춥니다.', href: '#schedule', l: '일정 · 완료 기준', inner: true },
      { t: '서버 비용이 커질 수 있다는 우려에 대해 저장 비용을 관리하는 방법', a: '쓴 만큼만 · 오래된 원본 이동 · 중복 거르기 · 예산 알림. 저장량과 다운로드량을 직접 움직여 볼 수 있습니다.', href: '#/admin/storage?focus=calc', l: '비용 계산기' }
    ];
    return '<div class="drawer-head"><h2 id="proposal-h">제안 요약</h2><button class="btn btn-secondary" type="button" data-close-proposal aria-label="제안 요약 닫기">닫기 ✕</button></div>' +
      '<div class="drawer-body">' +
        '<div class="proposal-top">' +
          '<p data-testid="proposal-cost"><b>비용</b> · 50TB를 다 채워도 저장비 <span class="amt">월 ' + Money.won(a) + '</span> <span class="amt usd-sm">' + Money.usd(aU) + '</span> · 다운로드가 늘어도 전송비 <span class="amt">0원</span></p>' +
          '<p data-testid="proposal-experience"><b>경험</b> · ' + esc(experienceText()) + '</p>' +
          '<p><b>구축</b> · <span class="amt">' + (b.krw / 10000) + '만 원</span>(부가세 별도, ' + b.weeks + '주) · 저장비는 매달 쓴 만큼 · 오픈 후 ' + b.freeFixWeeks + '주 무상 오류 수정</p>' +
        '</div>' +
        '<nav class="dtabs" aria-label="제안 요약 차례">' +
          ['quote:견적', 'cost:비용 근거', 'schedule:일정', 'review:검토 항목'].map(function (s, i) { var p = s.split(':'); return '<a class="dtab" href="#' + p[0] + '" data-sec="' + p[0] + '"' + (i === 0 ? ' aria-current="true"' : '') + '>' + p[1] + '</a>'; }).join('') +
        '</nav>' +
        '<section class="dsec" id="sec-quote" aria-labelledby="h-quote"><h3 id="h-quote">견적 <span class="sub">구축과 서버 · 인프라를 나눠서</span></h3>' +
          '<div class="quote-wrap"><table class="quote" data-testid="quote-table"><caption class="sr">견적표: 포함 · 별도 · 미팅에서 정함</caption><tbody>' +
            '<tr data-testid="quote-row" data-kind="included"><th scope="row">포함<span class="sub">한 번</span></th><td><ul>' +
              '<li>홈페이지 디자인 · ' + esc(pages.replace('일반 페이지 장수는 미팅에서 확정', '일반 페이지(장수는 미팅에서)')) + '</li><li>아카이브: 카테고리 · 키워드 검색 · 다운로드</li><li>촬영 요청서 · 관리자 일괄 취합(엑셀)</li><li>관리자 여러 장 · 폴더째 올리기, 키워드</li><li>저장소 구성: 원본 비공개 · 미리보기 · 10분 주소</li><li>비용 화면 · 예산 알림</li>' +
            '</ul></td><td class="price"><span class="amt">' + (b.krw / 10000) + '만 원</span><span class="price-sub">부가세 별도 · ' + b.weeks + '주</span></td></tr>' +
            '<tr data-testid="quote-row" data-kind="monthly"><th scope="row">별도<span class="sub">매달 · 쓴 만큼</span></th><td>저장비(전송비 없음) · 서버 · DB 월 수만 원</td><td class="price"><span class="price-line">10TB <span class="amt">' + Money.won(Money.krw(t10)) + '</span></span><span class="price-line">50TB <span class="amt">' + Money.won(a) + '</span></span><span class="price-sub">전송비 0원</span></td></tr>' +
            '<tr data-testid="quote-row" data-kind="meeting"><th scope="row">미팅에서 정함</th><td><ul><li>이미 있는 사진 옮기기 · 키워드 정리</li><li>백업(두 번째 저장소)</li><li>월 유지보수 범위와 금액</li></ul></td><td class="price"><span class="price-sub">' + esc(maint) + '</span></td></tr>' +
          '</tbody></table></div>' +
          '<p class="help">오픈 후 <span class="amt">' + b.freeFixWeeks + '주</span> 무상 오류 수정 · 금액은 지원서와 같습니다.</p>' +
        '</section>' +
        '<section class="dsec" id="sec-cost" aria-labelledby="h-cost"><h3 id="h-cost">비용 근거 <span class="sub">매달 나가는 돈 · 가정</span></h3>' +
          '<dl class="kv">' +
            '<div><dt>저장비 · 50TB를 다 채우면</dt><dd><span class="amt">월 ' + Money.won(a) + '</span> <span class="amt usd-sm">' + Money.usd(aU) + '</span></dd></div>' +
            '<div><dt>저장비 · 10TB일 때</dt><dd><span class="amt">월 ' + Money.won(Money.krw(t10)) + '</span> <span class="amt usd-sm">' + Money.usd(t10) + '</span></dd></div>' +
            '<div><dt>내려받기 전송비 · 서버 · DB</dt><dd><span class="amt zero">0원</span> · 월 수만 원</dd></div>' +
          '</dl>' +
          '<p class="help">처음 옮기기(50TB) 100Mbps 약 <span class="amt">' + mig[0] + '일</span> · 1Gbps 약 <span class="amt">' + mig[1] + '일</span>(이론값, 실제는 더 걸립니다). GB당 월 ' + CONFIG.usdPerGb + '달러, 환율 ' + CONFIG.krwPerUsd.toLocaleString('ko-KR') + '원 가정, 가격 기준일 ' + CONFIG.priceDate + ', 백업 미포함(원하면 저장비가 거의 두 배). <a href="#/admin/storage?focus=calc" data-close-after>계산기에서 직접 움직여 보기 →</a></p>' +
        '</section>' +
        '<section class="dsec" id="sec-schedule" aria-labelledby="h-schedule"><h3 id="h-schedule">일정 <span class="sub">' + b.weeks + '주 · 완료 기준</span></h3>' +
          '<ol class="weeks">' +
            '<li><b>1주</b><span>디자인 확정 · 저장소와 미리보기 구성</span></li>' +
            '<li><b>2주</b><span>아카이브: 카테고리 · 키워드 검색 · 받기</span></li>' +
            '<li><b>3주</b><span>촬영 요청서 · 관리자 취합 · 사진 올리기</span></li>' +
            '<li><b>4주</b><span>비용 화면 · 실제 사진 1,000장으로 속도 확인 · 오픈</span></li>' +
          '</ol>' +
          '<h4>완료 기준</h4><ul class="done-list">' +
            '<li><a href="#/search?q=%EB%B2%9A%EA%BD%83%EC%B6%95%EC%A0%9C" data-close-after>카테고리 · 키워드로 사진을 찾아 원본 / 웹용을 내려받을 수 있음</a></li>' +
            '<li><a href="#/admin/requests" data-close-after>촬영 요청서 접수와 관리자 일괄 취합(엑셀 내려받기)</a></li>' +
            '<li><a href="#/admin/upload" data-close-after>관리자가 사진을 한 번에 여러 장 올리고 키워드를 붙일 수 있음</a></li>' +
            '<li>실제 사진 1,000장 이상을 올려 검색 · 다운로드 속도를 확인</li>' +
          '</ul>' +
        '</section>' +
        '<section class="dsec" id="sec-review" aria-labelledby="h-review"><h3 id="h-review">검토 항목 <span class="sub">공고에 적힌 6가지</span></h3>' +
          '<ol class="review">' + items.map(function (it) {
            return '<li data-testid="proposal-item"><b>' + esc(it.t) + '</b><p>' + esc(it.a) + '</p><a class="link-touch" href="' + it.href + '"' + (it.inner ? ' data-sec-link="' + it.href.slice(1) + '"' : ' data-close-after') + '>' + esc(it.l) + ' 보기 →</a></li>';
          }).join('') + '</ol>' +
        '</section>' +
        '<section class="dsec agenda" aria-labelledby="h-agenda"><h3 id="h-agenda">첫 미팅에서 여쭐 것 3가지</h3><ol>' +
          '<li data-testid="meeting-agenda-item">이미 있는 사진의 양 · 위치 · 형식</li>' +
          '<li data-testid="meeting-agenda-item">아카이브 공개 범위와 원본 다운로드 권한</li>' +
          '<li data-testid="meeting-agenda-item">홈페이지 일반 페이지 목록</li>' +
        '</ol></section>' +
      '</div>';
  }

  function panel() { return document.getElementById('proposal-panel'); }
  function setExpanded(v) { $$('[data-open-proposal]').forEach(function (b) { b.setAttribute('aria-expanded', v ? 'true' : 'false'); }); }

  function open(sec) {
    var p = panel();
    if (!p.firstChild) { p.innerHTML = html(); wire(p); }
    lastFocus = document.activeElement;
    p.hidden = false; $('.drawer-scrim').hidden = false; document.body.classList.add('has-drawer'); setExpanded(true);
    if (sec) goSec(sec); else p.querySelector('.drawer-body').scrollTop = 0;
    p.focus();
  }
  function close() {
    var p = panel(); if (p.hidden) return;
    p.hidden = true; $('.drawer-scrim').hidden = true; document.body.classList.remove('has-drawer'); setExpanded(false);
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }
  function goSec(id) {
    var p = panel(), body = p.querySelector('.drawer-body'), s = p.querySelector('#sec-' + id);
    if (!s) return;
    var nav = p.querySelector('.dtabs');
    body.scrollTop = s.offsetTop - nav.offsetHeight - 12;
    mark(id);
  }
  function mark(id) { $$('.dtab', panel()).forEach(function (t) { if (t.getAttribute('data-sec') === id) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); }); }
  function wire(p) {
    var body = p.querySelector('.drawer-body');
    p.addEventListener('click', function (e) {
      var t = e.target.closest('a, button'); if (!t) return;
      if (t.hasAttribute('data-close-proposal')) { close(); return; }
      if (t.classList.contains('dtab')) { e.preventDefault(); goSec(t.getAttribute('data-sec')); return; }
      if (t.hasAttribute('data-sec-link')) { e.preventDefault(); goSec(t.getAttribute('data-sec-link')); return; }
      if (t.tagName === 'A' && t.getAttribute('href').indexOf('#/') === 0) close();
    });
    body.addEventListener('scroll', function () {
      var nav = p.querySelector('.dtabs'), y = body.scrollTop + nav.offsetHeight + 1, cur = 'quote';
      ['quote', 'cost', 'schedule', 'review'].forEach(function (id) { var s = p.querySelector('#sec-' + id); if (s.offsetTop <= y) cur = id; });
      if (body.scrollTop + body.clientHeight >= body.scrollHeight - 4) cur = 'review';
      mark(cur);
    });
    p.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      var f = $$('a[href], button:not([disabled])', p).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === p)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }
  return { open: open, close: close, isOpen: function () { return !panel().hidden; }, experienceText: experienceText };
})();
