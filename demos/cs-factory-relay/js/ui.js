/* 화면 공용: 시제품 띠, 오프라인 띠, 상태 칩, 포커스를 지키는 다시 그리기, 복사, 1초 시계 */
(function () {
  'use strict';
  var App = (window.App = window.App || {});
  var esc = App.fmt.esc;
  var embedded = false;
  try { embedded = window.parent !== window && !!(window.parent.App && window.parent.App.isTri); } catch (e) { embedded = false; }

  var CHIP = { pending: 'pending', ack: 'ack', done: 'done', corrected: 'corrected', delayed: 'delayed', purged: 'purged', revoked: 'revoked' };
  function chip(state, text) { return '<span class="chip ' + (CHIP[state] || '') + '">' + esc(text || App.store.STATE_LABEL[state] || state) + '</span>'; }

  function band() {
    if (embedded) return '';
    return '<div class="demo-band" role="note" data-surface="dark">제안용 시제품 · 가짜 데이터로 동작합니다 <a href="#/">세 화면 함께 보기</a></div>';
  }
  function offlineBand() {
    return '<div class="offline-band" role="status" hidden><svg class="ic"><use href="#i-wifi-off"/></svg>인터넷이 끊겼습니다. 다시 연결되면 놓친 요청을 받아 옵니다.</div>';
  }
  function watchOnline(root) {
    function set() { root.querySelectorAll('.offline-band').forEach(function (b) { b.hidden = navigator.onLine; }); }
    window.addEventListener('online', set); window.addEventListener('offline', set); set();
    return set;
  }

  // 다시 그리기: 새 HTML과 지금 DOM을 자리별로 맞춰 바뀐 곳만 고친다(노드가 유지되어 포커스·누르던 버튼이 살아 있음)
  function patchAttrs(a, b) {
    var i, n;
    for (i = a.attributes.length - 1; i >= 0; i--) {
      n = a.attributes[i].name;
      if (b.hasAttribute(n)) continue;
      if (n === 'src' && a.tagName === 'IMG' && a.getAttribute('data-photo') === b.getAttribute('data-photo')) continue;
      a.removeAttribute(n);
    }
    for (i = 0; i < b.attributes.length; i++) {
      n = b.attributes[i];
      if (a.getAttribute(n.name) !== n.value) a.setAttribute(n.name, n.value);
    }
  }
  function patchChildren(a, b) {
    var bc = b.childNodes, i;
    for (i = 0; i < bc.length; i++) {
      var bn = bc[i], an = a.childNodes[i];
      if (!an) { a.appendChild(bn.cloneNode(true)); continue; }
      if (an.nodeType !== bn.nodeType || an.nodeName !== bn.nodeName ||
        (an.nodeType === 1 && (an.getAttribute('data-id') !== bn.getAttribute('data-id') || an.getAttribute('data-card') !== bn.getAttribute('data-card')))) {
        a.replaceChild(bn.cloneNode(true), an); continue;
      }
      if (an.nodeType !== 1) { if (an.nodeValue !== bn.nodeValue) an.nodeValue = bn.nodeValue; continue; }
      patchAttrs(an, bn);
      if (an.tagName === 'INPUT') { var v = bn.getAttribute('value') || ''; if (document.activeElement !== an && an.value !== v) an.value = v; continue; }
      if (an.tagName === 'TEXTAREA') { if (document.activeElement !== an) an.value = bn.textContent; continue; }
      patchChildren(an, bn);
    }
    while (a.childNodes.length > bc.length) a.removeChild(a.lastChild);
  }
  function render(el, html) {
    var a = document.activeElement, key = null, selS = null, selE = null;
    if (a && el.contains(a)) {
      key = a.getAttribute('data-key');
      try { selS = a.selectionStart; selE = a.selectionEnd; } catch (e) { /* 선택 없는 요소 */ }
    }
    var tpl = document.createElement(el.tagName);
    tpl.innerHTML = html;
    patchChildren(el, tpl);
    if (key && (!document.activeElement || !el.contains(document.activeElement) || document.activeElement === document.body)) {
      var n = el.querySelector('[data-key="' + key + '"]');
      if (n) { n.focus({ preventScroll: true }); try { if (selS != null) n.setSelectionRange(selS, selE); } catch (e) { /* */ } }
    }
    if (App.photos) App.photos.hydrate(el);
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, fallback);
    return Promise.resolve(fallback());
    function fallback() {
      var t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.className = 'visually-hidden';
      document.body.appendChild(t); t.select(); var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      t.remove(); return ok;
    }
  }

  var tickers = [];
  function onTick(fn) { tickers.push(fn); }
  setInterval(function () {
    tickers.forEach(function (f) { try { f(Date.now()); } catch (e) { console.error(e); } });
  }, 500);

  function thumbs(ids, caption, opts) {
    opts = opts || {};
    if (!ids || !ids.length) return '';
    return '<div class="thumbs">' + ids.map(function (id, i) {
      return '<button type="button" class="thumb' + (opts.big ? ' thumb-big' : '') + '" data-testid="photo-thumb" data-photos="' + esc(ids.join(',')) + '" data-index="' + i + '" data-caption="' + esc(caption || '') + '" aria-label="사진 ' + (i + 1) + ' 크게 보기"><img data-photo="' + esc(id) + '" alt=""></button>';
    }).join('') + '</div>';
  }
  // 썸네일 누르면 확대 뷰어
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-photos]');
    if (!t) return;
    App.photos.openViewer(t.getAttribute('data-photos').split(','), +t.getAttribute('data-index') || 0, t.getAttribute('data-caption'));
  });

  App.ui = { embedded: embedded, chip: chip, band: band, offlineBand: offlineBand, watchOnline: watchOnline, render: render, copy: copy, onTick: onTick, thumbs: thumbs, esc: esc };
})();
