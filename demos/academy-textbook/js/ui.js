/* 공통 도우미: 글자 이스케이프 · 금액 · 연락처 · 상태 이름 · 칩 · 토스트 · 경로 · 칸 사이 메시지 */
(function () {
  'use strict';
  var App = window.App = window.App || {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function fmtPhone(s) {
    var d = digits(s).slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(d.length - 4);
  }
  function validPhone(s) { return /^01[016789]\d{7,8}$/.test(digits(s)); }
  function maskPhone(s) { var d = digits(s); if (d.length < 8) return fmtPhone(s); return d.slice(0, 3) + '-****-' + d.slice(-4); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function dt(t) { var d = new Date(t); return (d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dateOnly(t) { var d = new Date(t); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function isToday(t) { var a = new Date(t), b = new Date(); return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }

  var STATUS = {
    academy: { paid: '결제 완료', preparing: '준비 중', sent: '학원으로 발송', arrived: '학원 도착', refunded: '환불 완료' },
    home: { paid: '결제 완료', preparing: '준비 중', sent: '발송', arrived: '배송 완료', refunded: '환불 완료' }
  };
  function statusLabel(order, s) { return STATUS[order.receive === 'home' ? 'home' : 'academy'][s || order.status]; }
  function chip(order, s) { s = s || order.status; return '<span class="chip" data-s="' + s + '">' + esc(statusLabel(order, s)) + '</span>'; }
  var STOCK = { ok: ['ok', '재고 있음'], low: ['low', '재고 적음'], out: ['soldout', '품절'] };
  function stockChip(b) { var s = STOCK[b.stock] || STOCK.ok; return '<span class="chip" data-s="' + s[0] + '">' + s[1] + '</span>'; }
  var METHOD = { card: '카드', easy: '간편결제', bank: '계좌이체' };
  function rate(b) { return b.list ? Math.round((1 - b.sale / b.list) * 100) : 0; }
  function priceBlock(b) {
    var r = rate(b);
    var law = b.fixed ? '도서정가제 · 정가의 10%까지 할인' : '정가제 대상 아님(자체 제작)';
    if (r <= 0) return '<div class="price"><span class="price-sale num">' + won(b.sale) + '</span><span class="price-law">할인 없음 · 정가 판매</span></div>';
    return '<div class="price"><span class="price-list num"><s>' + won(b.list) + '</s><span class="sr-only"> 정가</span></span><span class="price-rate num">' + r + '%</span>' +
      '<span class="price-sale num">' + won(b.sale) + '</span><span class="price-law">' + law + '</span></div>';
  }
  var COVER = { '수학': 'var(--cover-1)', '국어': 'var(--cover-2)', '영어': 'var(--cover-3)', '과학': 'var(--cover-1)' };
  function cover(b, attrs) { return '<button type="button" class="cover" style="--cv: ' + (COVER[b.subject] || 'var(--cover-2)') + '"' + (attrs || '') + '>' + esc(b.title) + '</button>'; }

  // ── 경로: #/a/haneul/order/123?t=… ──
  function route() {
    var h = decodeSafe(location.hash.replace(/^#/, '')) || '/';
    var qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, qs = qi >= 0 ? h.slice(qi + 1) : '';
    var q = {};
    qs.split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); var k = i >= 0 ? kv.slice(0, i) : kv, v = i >= 0 ? kv.slice(i + 1) : ''; q[k] = decodeSafe(v.replace(/\+/g, ' ')); });
    return { parts: path.split('/').filter(Boolean), q: q, path: path };
  }
  function decodeSafe(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function base() { return location.href.split('#')[0]; }
  function go(hash) { if (location.hash !== hash) location.hash = hash; else window.dispatchEvent(new HashChangeEvent('hashchange')); }

  // ── 칸 사이 메시지 (첫 화면 ↔ 칸 속 iframe) ──
  var inPane = window.self !== window.top;
  function tellTop(msg) { if (inPane) { msg.hb = true; msg.pane = window.name; try { window.top.postMessage(msg, '*'); } catch (e) { /* 무시 */ } } }

  // ── 토스트 ──
  var toastTimer = null;
  function toast(text, action) {
    var el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast-host'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.innerHTML = '<div class="toast" data-surface="dark"><span>' + esc(text) + '</span>' + (action ? '<button type="button" class="btn btn-on-dark" data-toast-act>' + esc(action.label) + '</button>' : '') + '</div>';
    var b = el.querySelector('[data-toast-act]'); if (b) b.onclick = function () { action.run(); el.innerHTML = ''; };
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.innerHTML = ''; }, action ? 7000 : 3200);
  }

  // 다시 그리기 전후로 포커스·커서를 지킨다
  function keepFocus(root, fn) {
    var a = document.activeElement, key = null, s = null, e = null;
    if (a && root.contains(a)) { key = a.getAttribute('data-k') || a.id || null; try { s = a.selectionStart; e = a.selectionEnd; } catch (x) { s = null; } }
    var y = window.scrollY;
    fn();
    if (key) { var n = root.querySelector('[data-k="' + key + '"]') || document.getElementById(key); if (n) { n.focus({ preventScroll: true }); try { if (s != null) n.setSelectionRange(s, e); } catch (x) { /* 무시 */ } } }
    window.scrollTo(0, y);
  }
  // 다시 그리기: 새 HTML을 기존 DOM에 맞춰 고친다(같은 자리의 요소는 그대로 두어 포커스·핸들이 살아남는다)
  var KEYS = ['data-order', 'data-book', 'data-course', 'data-code', 'data-step', 'data-level', 'data-method', 'data-score', 'data-line', 'data-tab', 'data-view'];
  function keyOf(n) {
    if (n.nodeType !== 1) return '';
    var k = n.id || n.getAttribute('data-k') || '';
    var t = n.getAttribute('data-testid'); if (t) k += '|' + t;
    for (var i = 0; i < KEYS.length; i++) { var v = n.getAttribute(KEYS[i]); if (v != null) k += '|' + v; }
    return k;
  }
  function sameNode(a, b) { return a.nodeType === b.nodeType && a.nodeName === b.nodeName && (a.nodeType !== 1 || keyOf(a) === keyOf(b)); }
  function morphEl(f, t) {
    var i, a;
    for (i = f.attributes.length - 1; i >= 0; i--) { a = f.attributes[i].name; if (!t.hasAttribute(a)) f.removeAttribute(a); }
    for (i = 0; i < t.attributes.length; i++) { a = t.attributes[i]; if (f.getAttribute(a.name) !== a.value) f.setAttribute(a.name, a.value); }
    if (f.nodeName === 'INPUT') {
      if (f.type === 'checkbox' || f.type === 'radio') { if (f.checked !== t.hasAttribute('checked')) f.checked = t.hasAttribute('checked'); }
      else { var v = t.getAttribute('value') || ''; if (f.value !== v) f.value = v; }
      return;
    }
    if (f.nodeName === 'TEXTAREA') { if (f.value !== t.value) f.value = t.value; return; }
    if (f.nodeName === 'IFRAME') return;
    morphChildren(f, t);
    if (f.nodeName === 'SELECT') { var sel = t.querySelector('option[selected]'); var want = sel ? (sel.hasAttribute('value') ? sel.getAttribute('value') : sel.textContent) : (f.options[0] ? f.options[0].value : ''); if (f.value !== want) f.value = want; }
  }
  function morphChildren(fp, tp) {
    var f = fp.firstChild, t = tp.firstChild;
    while (t) {
      var tn = t.nextSibling;
      if (!f) { fp.appendChild(t); t = tn; continue; }
      if (sameNode(f, t)) { if (f.nodeType === 1) morphEl(f, t); else if (f.nodeValue !== t.nodeValue) f.nodeValue = t.nodeValue; f = f.nextSibling; }
      else {
        var k = keyOf(t), m = null;
        if (k) for (var s = f.nextSibling; s; s = s.nextSibling) if (s.nodeType === 1 && sameNode(s, t)) { m = s; break; }
        if (m) { fp.insertBefore(m, f); morphEl(m, t); }
        else fp.insertBefore(t, f);
      }
      t = tn;
    }
    while (f) { var n = f.nextSibling; if (f.parentNode === fp) fp.removeChild(f); f = n; }
  }
  // 고치는 도중 blur·change 로 다시 그리기가 겹치면, 끝난 뒤 한 번 더 그린다
  var patching = false, queued = null;
  function patch(root, html) {
    if (patching) { queued = [root, html]; return; }
    patching = true;
    try {
      var tpl = document.createElement('template'); tpl.innerHTML = html;
      var y = window.scrollY;
      morphChildren(root, tpl.content);
      if (window.scrollY !== y) window.scrollTo(0, y);
    } finally { patching = false; }
    if (queued) { var q = queued; queued = null; patch(q[0], q[1]); }
  }
  // 칸(iframe) 안에서는 바깥 첫 화면까지 끌고 가지 않도록 제 창만 굴린다
  function scrollToEl(el, where) {
    if (!el) return;
    var r = el.getBoundingClientRect(), vh = window.innerHeight;
    if (where === 'nearest' && r.top >= 0 && r.bottom <= vh) return;
    var bn = document.getElementById('banner'), top = (bn ? bn.offsetHeight : 0) + 16;
    var y = where === 'center' ? r.top + window.scrollY - vh / 2 + r.height / 2 : r.top + window.scrollY - top;
    window.scrollTo(0, Math.max(0, y));
  }
  function download(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(function () { fallback(); });
    fallback(); return Promise.resolve();
    function fallback() { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (x) { /* 무시 */ } t.remove(); }
  }
  // 인쇄: 고른 부분만 맨 위 인쇄 칸(#print-host)에 복사해 찍는다. 나머지는 인쇄에서 display:none → 빈 쪽이 생기지 않는다
  function printNode(node, kind) {
    if (!node) return;
    var host = document.getElementById('print-host');
    if (!host) { host = document.createElement('div'); host.id = 'print-host'; host.setAttribute('aria-hidden', 'true'); document.body.appendChild(host); }
    var c = node.cloneNode(true);
    [c].concat([].slice.call(c.querySelectorAll('[data-testid], [id]'))).forEach(function (n) { n.removeAttribute('data-testid'); n.removeAttribute('id'); });
    host.innerHTML = ''; host.setAttribute('data-kind', kind || ''); host.appendChild(c);
    document.body.classList.add('printing');
    window.print();
  }
  window.addEventListener('afterprint', function () { document.body.classList.remove('printing'); var h = document.getElementById('print-host'); if (h) h.innerHTML = ''; });
  function token(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  App.ui = { esc: esc, won: won, digits: digits, fmtPhone: fmtPhone, validPhone: validPhone, maskPhone: maskPhone, dt: dt, dateOnly: dateOnly, isToday: isToday,
    statusLabel: statusLabel, chip: chip, stockChip: stockChip, METHOD: METHOD, rate: rate, priceBlock: priceBlock, cover: cover,
    route: route, base: base, patch: patch, scrollToEl: scrollToEl, go: go, inPane: inPane, tellTop: tellTop, toast: toast, keepFocus: keepFocus, download: download, copy: copy, token: token, printNode: printNode };
})();
