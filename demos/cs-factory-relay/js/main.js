/* 경로: #/ = 세 화면 함께 보기, #/cs, #/factory/<token>, #/admin */
(function () {
  'use strict';
  var App = window.App;
  var el = document.getElementById('app');
  var h = (location.hash || '').replace(/^#/, '');
  var m;
  App.store.get(); // 비어 있으면 예시 데이터로 시작
  if (h === '/cs') { document.body.className = 'route-cs'; App.cs.mount(el); }
  else if ((m = h.match(/^\/factory\/([\w-]+)/))) { document.body.className = 'route-factory'; document.title = '현장 · ' + App.store.deviceName(App.store.get(), m[1]); App.factory.mount(el, m[1]); }
  else if (h === '/admin') { document.body.className = 'route-admin'; document.title = '본사 관리자 · 문의 전달'; App.admin.mount(el); }
  else { document.body.className = 'route-tri'; App.tri.mount(el); }
  if (App.ui.embedded) document.body.classList.add('is-embedded');
  window.addEventListener('hashchange', function () { location.reload(); });
})();
