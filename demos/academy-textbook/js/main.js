/* 경로 나누기 + 상단 고정 띠 + 칸(iframe) 안에서 받는 메시지 */
(function () {
  'use strict';
  var App = window.App, S = App.store, U = App.ui;
  var app = document.getElementById('app'), banner = document.getElementById('banner');
  var kind = null;

  function kindOf() { var p = U.route().parts; return p[0] === 'a' ? 'shop' : p[0] === 'admin' ? 'admin' : 'home'; }
  function renderBanner() {
    if (U.inPane) { banner.innerHTML = ''; return; }
    banner.innerHTML = '<div class="demo-banner" data-testid="demo-banner" data-surface="dark"><p><b>제안용 시제품</b> · 가짜 데이터로 동작합니다</p>' +
      '<span class="banner-acts">' + (kind === 'home' ? '<a class="btn btn-on-dark btn-sm" href="#review-map" data-act="to-review">이렇게 만듭니다</a>' : kind === 'admin' ? '<a class="btn btn-on-dark btn-sm" href="#/">두 화면 함께 보기</a>' : '') +
      '<button type="button" class="btn btn-on-dark btn-sm" data-testid="demo-reset" data-act="reset">데모 처음 상태로</button></span></div>';
  }
  function route() {
    var k = kindOf();
    var host = document.getElementById('toast'); if (host) host.innerHTML = '';
    if (k !== kind) { kind = k; app.innerHTML = ''; app.className = 'view-' + k; document.documentElement.setAttribute('data-view', k); renderBanner(); if (k === 'home') App.home.render(); }
    if (k === 'shop') App.shop.render();
    if (k === 'admin') { App.admin.fromRoute(); App.admin.render(); }
    if (U.inPane) U.tellTop({ type: 'route', hash: location.hash });
  }
  App.shop.mount(app); App.admin.mount(app); App.home.mount(app);
  S.onChange(function () { if (kind === 'shop') App.shop.render(); else if (kind === 'admin') App.admin.render(); });
  window.addEventListener('hashchange', function () {
    if (location.hash === '#review-map') { history.replaceState(null, '', '#/'); var r = document.getElementById('review-map'); if (r) { r.scrollIntoView({ block: 'start' }); r.focus({ preventScroll: true }); } return; }
    route(); if (kind !== 'home') window.scrollTo(0, 0);
  });
  banner.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]'); if (!t) return;
    if (t.getAttribute('data-act') === 'reset') { S.reset(); if (kind === 'home') App.home.reset(); U.toast('데모를 처음 상태로 돌렸어요'); }
    if (t.getAttribute('data-act') === 'to-review' && kind === 'home') { e.preventDefault(); var r = document.getElementById('review-map'); if (r) { r.scrollIntoView({ block: 'start', behavior: 'smooth' }); r.focus({ preventScroll: true }); } }
  });
  // 첫 화면(위 칸)에서 오는 메시지: 이동 · 자동 채움 · 새로 읽기
  window.addEventListener('message', function (e) {
    var m = e.data; if (!m || !m.hb || !U.inPane || e.source !== window.parent) return;
    if (m.type === 'go') U.go(m.hash);
    if (m.type === 'reload') { location.hash = m.hash; location.reload(); }
    if (m.type === 'autofill') { if (kind === 'shop') { if (m.step === 4 && U.route().parts[2] !== 'orders') { var c = U.route().parts[1]; U.go('#/a/' + c + '/orders'); setTimeout(function () { App.shop.autofill(m.info && { name: m.info.name, phone: m.info.phone }); }, 50); } else App.shop.autofill(m.info && { name: m.info.name, phone: m.info.phone }); } else if (kind === 'admin') App.admin.autofill(m.step, m.info); }
  });
  if (U.inPane) document.documentElement.classList.add('in-pane');
  if (!location.hash) history.replaceState(null, '', '#/');
  route();
})();
