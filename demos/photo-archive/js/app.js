/* 해시 경로 → 화면. 띠 숫자 · 둘러보기 · 제안 서랍 · 처음부터 */
(function () {
  var $ = UI.$, $$ = UI.$$;
  var app = document.getElementById('app');

  // 띠의 50TB 답은 설정 객체에서 계산 (만 원 단위 반올림)
  UI.setCalc(document, 'answer-krw', '월 ' + Money.won(Money.answerKrw()));

  function parse() {
    var h = location.hash.replace(/^#/, '') || '/';
    var qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, qs = {};
    if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); qs[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
    return { path: path, qs: qs };
  }

  var lastPath = null, lastHash = null, firstDraw = true;
  var SUFFIX = ' · 사진 아카이브 시제품';
  function route() {
    var r = parse(), p = r.path;
    if (p.charAt(0) !== '/') { return; } // 서랍 안 차례 같은 # 이동은 무시
    if (Proposal.isOpen()) Proposal.close();
    if (p !== lastPath) $('.toast-region').innerHTML = '';
    var m, title;
    if (p === '/' || p === '') { Public.home(app); title = '아카이브'; }
    else if (p === '/search') { Public.search(app, r.qs.q || '', r.qs.cat || '', r.qs.sort || 'new'); title = (r.qs.q ? '「' + r.qs.q + '」 검색 결과' : r.qs.cat ? UI.catName(r.qs.cat) + ' 사진' : '모든 사진'); }
    else if ((m = p.match(/^\/photo\/(.+)$/))) { Public.detail(app, decodeURIComponent(m[1])); var ph = Store.photo(decodeURIComponent(m[1])); title = ph ? ph.title : '사진 없음'; }
    else if (p === '/request') { Public.request(app, r.qs.place || ''); title = '촬영 요청'; }
    else if (p === '/admin/requests' || p === '/admin') { Admin.requests(app); title = '관리자 · 촬영 요청서'; }
    else if (p === '/admin/upload') { Upload.page(app); title = '관리자 · 사진 올리기'; }
    else if (p === '/admin/storage') { Admin.storage(app, r.qs.focus); title = '관리자 · 저장소 · 월 비용'; }
    else if (p === '/credits') { Public.credits(app); title = '예시 사진 출처'; }
    else { Public.home(app); title = '아카이브'; }
    document.title = title + SUFFIX;
    document.body.classList.toggle('is-admin', p.indexOf('/admin') === 0);
    if (!r.qs.focus && p !== lastPath) window.scrollTo(0, 0);
    // 화면이 바뀌면 새 화면의 제목으로 포커스를 옮긴다(화면 읽기 프로그램이 바뀐 화면을 읽고, Tab이 띠 · 메뉴를 다시 지나지 않게).
    // 처음 열 때는 옮기지 않는다(건너뛰기 링크부터 시작)
    if (!firstDraw && !r.qs.focus && location.hash !== lastHash) {
      var h = app.querySelector('main h1') || app.querySelector('main');
      if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
    firstDraw = false; lastPath = p; lastHash = location.hash;
    wireStubs();
  }

  function wireStubs() {
    $$('[data-stub]').forEach(function (b) {
      b.onclick = function () { UI.toast('「' + UI.esc(b.getAttribute('data-stub')) + '」 같은 일반 페이지는 귀사 자료로 채웁니다. 몇 장을 넣을지는 미팅에서 정합니다.'); };
    });
  }

  // 제안 서랍
  $$('[data-open-proposal]').forEach(function (b) { b.addEventListener('click', function () { Proposal.open(); }); });
  $('.drawer-scrim').addEventListener('click', function () { Proposal.close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && Proposal.isOpen()) Proposal.close(); });

  // 처음부터
  $('[data-testid="demo-reset"]').addEventListener('click', function () {
    Store.reset().then(function () { location.hash = '#/'; location.reload(); });
  });

  // 화면 안 링크는 누르는 즉시 그린다 (주소가 바뀐 순간 화면도 이미 바뀌어 있게). hashchange는 같은 주소면 건너뛴다
  var rendered = null;
  var draw = function () { rendered = location.hash; route(); };
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href^="#/"]'); if (!a || a.target) return;
    e.preventDefault();
    var h = a.getAttribute('href');
    if (location.hash === h) { draw(); return; }
    location.hash = h; draw();
  });
  window.addEventListener('hashchange', function () { if (location.hash !== rendered) draw(); });
  draw();
})();
