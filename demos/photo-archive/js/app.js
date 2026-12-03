/* 해시 라우터 */
(function () {
  'use strict';
  var main = document.getElementById('app');
  var cleanup = null;
  var lastPath = '';

  function route() {
    var hash = location.hash.replace(/^#/, '') || '/';
    var qi = hash.indexOf('?');
    var path = qi >= 0 ? hash.slice(0, qi) : hash;
    var qs = qi >= 0 ? hash.slice(qi + 1) : '';
    var parts = path.split('/').filter(Boolean);

    if (cleanup) { try { cleanup(); } catch (e) { /* 무시 */ } cleanup = null; }
    var view = document.createElement('div');
    view.className = 'view';
    main.innerHTML = '';
    main.appendChild(view);

    var title = '사진 아카이브';
    if (!parts.length) { cleanup = Public.home(view); }
    else if (parts[0] === 'search') { cleanup = Public.search(view, qs); title = '사진 검색 · ' + title; }
    else if (parts[0] === 'photo') { cleanup = Public.detail(view, parts[1]); title = '사진 상세 · ' + title; }
    else if (parts[0] === 'request') { cleanup = Public.request(view); title = '사진촬영 요청서 · ' + title; }
    else if (parts[0] === 'admin') {
      var sub = parts[1] || 'requests';
      title = '관리자 · ' + title;
      if (sub === 'upload') cleanup = Admin.upload(view);
      else if (sub === 'storage') cleanup = Admin.storage(view);
      else cleanup = Admin.requests(view);
    } else { cleanup = Public.home(view); }
    document.title = title;
    if (path !== lastPath || parts[0] === 'photo') window.scrollTo(0, 0);
    lastPath = path;
    onScroll();
  }

  function onScroll() {
    var h = document.getElementById('sitehead');
    if (h) h.classList.toggle('scrolled', window.scrollY > 8);
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('scroll', onScroll, { passive: true });
  document.querySelector('[data-act="reset"]').addEventListener('click', function () {
    if (!confirm('이 브라우저에 저장된 요청서·올린 사진을 지우고 처음 상태로 돌릴까요?')) return;
    Store.reset();
    location.hash = '#/';
    location.reload();
  });
  route();
})();
