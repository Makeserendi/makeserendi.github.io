/* 라우터와 이벤트 연결 */
(function () {
  'use strict';
  var S = window.Store, UI = window.UI, A = window.Actions;
  var lastUserHash = '#/home';

  function isAdmin() { return /^#\/admin/.test(location.hash); }

  function render() {
    UI.close();
    if (isAdmin()) window.Admin.render();
    else { window.User.render(); lastUserHash = location.hash || '#/home'; }
    document.getElementById('modeUser').classList.toggle('on', !isAdmin());
    document.getElementById('modeAdmin').classList.toggle('on', isAdmin());
    document.title = (isAdmin() ? '관리자 · ' : '') + '리워드·크라우드 출판 플랫폼 시제품';
  }
  window.App = { render: render };

  A.mode = function (el) {
    if (el.dataset.mode === 'admin') { if (!isAdmin()) location.hash = '#/admin/dash'; }
    else if (isAdmin()) location.hash = lastUserHash;
  };
  A.reset = function () {
    if (!confirm('데모 데이터를 처음 상태로 되돌릴까요?')) return;
    S.reset();
    location.hash = '#/home';
    render();
    UI.toast('처음 상태로 돌렸어요');
  };
  A.close = function () {
    UI.close();
    render();
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var fn = A[el.dataset.act];
    if (!fn) return;
    if (el.tagName !== 'A') e.preventDefault();
    fn(el, e);
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.dataset.form === 'review') { e.preventDefault(); window.User.submitReview(f); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.getElementById('overlay')) A.close();
  });

  window.addEventListener('hashchange', render);
  S.load();
  if (!location.hash) history.replaceState(null, '', '#/home');
  render();
})();
