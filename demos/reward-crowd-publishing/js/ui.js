/* 공통 화면 도구 */
(function () {
  'use strict';
  var UI = window.UI = {};
  var toastTimer = null;

  UI.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  UI.won = window.DEMO.won;
  UI.pt = function (n) { return UI.won(n) + 'P'; };
  UI.signed = function (n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + UI.won(Math.abs(n)); };

  UI.date = function (t) {
    var d = new Date(t);
    return (d.getMonth() + 1) + '.' + String(d.getDate()).padStart(2, '0');
  };
  UI.dateTime = function (t) {
    var d = new Date(t);
    return UI.date(t) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  UI.ago = function (t) {
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return '방금';
    if (m < 60) return m + '분 전';
    var h = Math.round(m / 60);
    if (h < 24) return h + '시간 전';
    return Math.round(h / 24) + '일 전';
  };

  UI.toast = function (msg, kind) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2600);
  };

  /* 바텀 시트(사용자) / 가운데 창(관리자) */
  UI.sheet = function (html, opts) {
    UI.close();
    var wrap = document.createElement('div');
    wrap.className = 'overlay' + (opts && opts.center ? ' center' : '');
    wrap.id = 'overlay';
    wrap.innerHTML = '<div class="sheet" role="dialog" aria-modal="true">' +
      '<button type="button" class="sheet-x" data-act="close" aria-label="닫기">×</button>' + html + '</div>';
    wrap.addEventListener('click', function (e) { if (e.target === wrap) (window.Actions && window.Actions.close ? window.Actions.close : UI.close)(); });
    var host = document.querySelector('.phone') || document.body;
    if (opts && opts.center) host = document.body;
    host.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('open'); });
    var first = wrap.querySelector('input, textarea, select');
    if (first && !(opts && opts.noFocus)) first.focus({ preventScroll: true });
    return wrap.querySelector('.sheet');
  };
  UI.close = function () {
    var o = document.getElementById('overlay');
    if (o) o.remove();
  };

  UI.status = function (s) {
    var map = {
      approved: ['승인', 'ok'], review: ['검수 대기', 'warn'], rejected: ['반려', 'bad'], blocked: ['중복 차단', 'bad'],
      pending: ['확인 중', 'warn'], paid: ['결제 완료', 'ok'], canceled: ['취소', 'mute'], open: ['사용 전', 'warn'], used: ['사용됨', 'ok'],
      live: ['진행 중', 'ok'], expired: ['만료', 'mute']
    };
    var m = map[s] || [s, 'mute'];
    return '<span class="tag ' + m[1] + '">' + m[0] + '</span>';
  };

  UI.walletName = function (w) { return w === 'publish' ? '출판P' : '일반P'; };

  UI.progress = function (p) {
    var pct = Math.round(p.raised / p.goal * 100);
    return '<div class="bar"><i style="width:' + Math.min(pct, 100) + '%"></i></div>' +
      '<div class="bar-meta"><b>' + pct + '%</b><span>' + UI.won(p.raised) + '원 · ' + p.backers + '명</span><span>' +
      (p.status === 'live' ? 'D-' + p.daysLeft : '') + '</span></div>';
  };

  UI.cover = function (p, big) {
    return '<div class="cover' + (big ? ' big' : '') + '" style="background:' + p.color + '"><span>' + UI.esc(p.genre) + '</span><b>' + UI.esc(p.title) + '</b><em>' + UI.esc(p.author) + ' 지음</em></div>';
  };
})();
