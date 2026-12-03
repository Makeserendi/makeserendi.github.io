/* 사진: 받는 즉시 긴 변 1280px JPEG(품질 0.8)로 줄여 IndexedDB에 둔다. 확대 뷰어도 여기. */
(function () {
  'use strict';
  var App = (window.App = window.App || {});
  var DB_NAME = 'csfr-photos', STORE = 'p', MAX_SIDE = 1280, QUALITY = 0.8;
  var dbp = null;
  var urls = {}, ready = {};

  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), st = t.objectStore(STORE), out;
        var q = fn(st);
        if (q) q.onsuccess = function () { out = q.result; };
        t.oncomplete = function () { res(out); };
        t.onerror = function () { rej(t.error); };
        t.onabort = function () { rej(t.error || new Error('abort')); };
      });
    });
  }
  function put(rec) { return tx('readwrite', function (st) { return st.put(rec); }); }
  function get(id) { return tx('readonly', function (st) { return st.get(id); }); }
  function del(id) { if (urls[id]) { urls[id].then(function (u) { if (u) URL.revokeObjectURL(u); }); delete urls[id]; } return tx('readwrite', function (st) { return st.delete(id); }); }
  function clear() { return tx('readwrite', function (st) { return st.clear(); }); }
  function url(id) {
    if (!urls[id]) urls[id] = get(id).then(function (rec) { var u = rec ? URL.createObjectURL(rec.blob) : null; if (u) ready[id] = u; return u; }).catch(function () { return null; });
    return urls[id];
  }
  function meta(id) { return get(id).then(function (rec) { return rec ? { w: rec.w, h: rec.h, size: rec.size, orig: rec.orig } : null; }); }
  function forget() { urls = {}; ready = {}; }
  function newId() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function loadBitmap(file) {
    if (window.createImageBitmap) return createImageBitmap(file);
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () { URL.revokeObjectURL(u); res(img); };
      img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('decode')); };
      img.src = u;
    });
  }
  function toBlob(canvas, type, q) {
    return new Promise(function (res, rej) { canvas.toBlob(function (b) { b ? res(b) : rej(new Error('encode')); }, type, q); });
  }
  // 파일 하나 → 줄여서 저장 → { id, w, h, size, orig }
  function shrinkAndStore(file) {
    return loadBitmap(file).then(function (bmp) {
      var w = bmp.width, h = bmp.height, k = Math.min(1, MAX_SIDE / Math.max(w, h));
      var cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
      var c = document.createElement('canvas'); c.width = cw; c.height = ch;
      var g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch);
      g.drawImage(bmp, 0, 0, cw, ch);
      if (bmp.close) bmp.close();
      return toBlob(c, 'image/jpeg', QUALITY).then(function (blob) {
        var rec = { id: newId(), blob: blob, w: cw, h: ch, size: blob.size, orig: file.size, name: file.name || '붙여 넣은 사진', at: Date.now() };
        return put(rec).then(function () { return { id: rec.id, w: cw, h: ch, size: rec.size, orig: rec.orig }; });
      });
    });
  }

  // ── 예시 사진 (토큰 색으로 그린 제품 사진, 센서 잡음을 얹어 실제 사진 크기와 비슷하게) ──
  function tok(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#888'; }
  function drawProduct(c, kind) {
    var g = c.getContext('2d'), W = c.width, H = c.height, u = W / 200;
    var grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, tok('--color-surface-sunken')); grad.addColorStop(1, tok('--color-border'));
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.fillStyle = tok('--color-border-strong'); g.globalAlpha = 0.35;
    g.beginPath(); g.ellipse(100 * u, 128 * u, 62 * u, 9 * u, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.lineWidth = 2.5 * u; g.lineJoin = 'round'; g.lineCap = 'round';
    if (kind === 2) { // 상자
      g.fillStyle = tok('--color-surface'); g.strokeStyle = tok('--color-text-3');
      g.beginPath(); g.moveTo(44 * u, 52 * u); g.lineTo(100 * u, 32 * u); g.lineTo(156 * u, 52 * u); g.lineTo(156 * u, 112 * u); g.lineTo(100 * u, 132 * u); g.lineTo(44 * u, 112 * u); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(44 * u, 52 * u); g.lineTo(100 * u, 72 * u); g.lineTo(156 * u, 52 * u); g.moveTo(100 * u, 72 * u); g.lineTo(100 * u, 132 * u); g.stroke();
      g.strokeStyle = tok('--color-danger-fg'); g.lineWidth = 3.5 * u;
      g.beginPath(); g.moveTo(128 * u, 64 * u); g.quadraticCurveTo(138 * u, 80 * u, 126 * u, 96 * u); g.stroke();
    } else { // 병 · 뚜껑
      g.fillStyle = tok('--color-surface'); g.strokeStyle = tok('--color-text-3');
      g.beginPath(); g.roundRect ? g.roundRect(62 * u, 50 * u, 76 * u, 80 * u, 8 * u) : g.rect(62 * u, 50 * u, 76 * u, 80 * u); g.fill(); g.stroke();
      g.fillStyle = tok('--color-primary-soft'); g.fillRect(72 * u, 74 * u, 56 * u, 30 * u);
      g.fillStyle = tok('--color-text-2');
      g.beginPath(); g.roundRect ? g.roundRect(56 * u, 30 * u, 88 * u, 22 * u, 5 * u) : g.rect(56 * u, 30 * u, 88 * u, 22 * u); g.fill();
      g.strokeStyle = tok('--color-danger-fg'); g.lineWidth = 3.5 * u;
      g.beginPath();
      if (kind === 3) { g.moveTo(112 * u, 84 * u); g.lineTo(102 * u, 94 * u); g.lineTo(110 * u, 98 * u); g.lineTo(104 * u, 110 * u); }
      else { g.moveTo(104 * u, 30 * u); g.lineTo(96 * u, 42 * u); g.lineTo(105 * u, 45 * u); g.lineTo(98 * u, 54 * u); }
      g.stroke();
    }
    // 센서 잡음
    var img = g.getImageData(0, 0, W, H), d = img.data, seed = 7;
    for (var i = 0; i < d.length; i += 4) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      var n = (seed % 13) - 6;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
  }
  function exampleBlob(kind, w, h, type) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    drawProduct(c, kind);
    return toBlob(c, type || 'image/png', 0.92);
  }
  // 예시 데이터용 사진: IndexedDB를 비우고 다시 만든다
  function reset(ids) {
    return clear().catch(function () {}).then(function () {
      forget();
      var jobs = (ids || []).map(function (id, i) {
        return exampleBlob(i + 1, 1280, 960, 'image/jpeg').then(function (blob) {
          return put({ id: id, blob: blob, w: 1280, h: 960, size: blob.size, orig: Math.round(blob.size * 13.5), name: '예시', at: Date.now() });
        });
      });
      return Promise.all(jobs).then(function () { if (App.store) App.store.ping('photos'); forget(); });
    }).catch(function (e) { console.warn('예시 사진 만들기 실패', e); });
  }

  // ── 확대 뷰어 (닫기 · 이전 · 다음 · 확대 · 축소 모두 72px, 두 손가락 확대) ──
  var viewer = null;
  function openViewer(ids, index, caption) {
    closeViewer();
    var prevFocus = document.activeElement;
    var i = index || 0, zoom = 1, tx0 = 0, ty0 = 0;
    var el = document.createElement('div');
    el.className = 'viewer-layer';
    el.setAttribute('data-surface', 'dark');
    el.setAttribute('data-testid', 'photo-viewer');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '사진 크게 보기');
    el.innerHTML =
      '<div class="viewer">' +
      '<div class="viewer-top"><span class="meta" aria-live="polite"></span>' +
      '<button type="button" class="vbtn" data-v="close" aria-label="닫기"><svg class="ic-md"><use href="#i-x"/></svg></button></div>' +
      '<div class="viewer-stage">' +
      '<button type="button" class="vbtn prev" data-v="prev" aria-label="이전 사진"><svg class="ic-md"><use href="#i-left"/></svg></button>' +
      '<div class="viewer-photo"><img alt=""></div>' +
      '<button type="button" class="vbtn next" data-v="next" aria-label="다음 사진"><svg class="ic-md"><use href="#i-right"/></svg></button>' +
      '</div>' +
      '<div class="viewer-bar"><span class="pct"></span><span class="hint">두 손가락으로 벌려도 커집니다</span>' +
      '<span class="zoom"><button type="button" class="vbtn" data-v="out" aria-label="축소"><svg class="ic-md"><use href="#i-minus"/></svg></button>' +
      '<button type="button" class="vbtn" data-v="in" aria-label="확대"><svg class="ic-md"><use href="#i-plus"/></svg></button></span></div>' +
      '</div>';
    document.body.appendChild(el);
    var img = el.querySelector('img'), metaEl = el.querySelector('.meta'), pct = el.querySelector('.pct');
    function apply() {
      img.style.transform = 'translate(' + tx0 + 'px,' + ty0 + 'px) scale(' + zoom + ')';
      pct.textContent = Math.round(zoom * 100) + '%';
    }
    function show() {
      zoom = 1; tx0 = ty0 = 0; apply();
      img.removeAttribute('src');
      url(ids[i]).then(function (u) { if (u) img.src = u; });
      meta(ids[i]).then(function (m) {
        metaEl.textContent = (caption ? caption + ' · ' : '') + '사진 ' + (i + 1) + ' / ' + ids.length + (m ? ' · ' + m.w + '×' + m.h + ' · ' + App.fmt.mb(m.size) : '');
      });
      el.querySelector('[data-v=prev]').disabled = ids.length < 2;
      el.querySelector('[data-v=next]').disabled = ids.length < 2;
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-v]');
      if (!b) { if (e.target === el) closeViewer(); return; }
      var v = b.getAttribute('data-v');
      if (v === 'close') closeViewer();
      if (v === 'prev') { i = (i - 1 + ids.length) % ids.length; show(); }
      if (v === 'next') { i = (i + 1) % ids.length; show(); }
      if (v === 'in') { zoom = Math.min(4, zoom + 0.5); apply(); }
      if (v === 'out') { zoom = Math.max(1, zoom - 0.5); if (zoom === 1) tx0 = ty0 = 0; apply(); }
    });
    // 두 손가락 확대 · 한 손가락 이동
    var pts = {}, startDist = 0, startZoom = 1, last = null;
    var stage = el.querySelector('.viewer-photo');
    stage.addEventListener('pointerdown', function (e) { stage.setPointerCapture(e.pointerId); pts[e.pointerId] = { x: e.clientX, y: e.clientY }; var k = Object.keys(pts); if (k.length === 2) { startDist = dist(); startZoom = zoom; } last = { x: e.clientX, y: e.clientY }; });
    stage.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var k = Object.keys(pts);
      if (k.length === 2 && startDist) { zoom = Math.max(1, Math.min(4, startZoom * dist() / startDist)); apply(); }
      else if (k.length === 1 && zoom > 1 && last) { tx0 += e.clientX - last.x; ty0 += e.clientY - last.y; apply(); }
      last = { x: e.clientX, y: e.clientY };
    });
    function up(e) { delete pts[e.pointerId]; if (Object.keys(pts).length < 2) startDist = 0; last = null; }
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    function dist() { var k = Object.keys(pts); var a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); closeViewer(); }
      if (e.key === 'ArrowLeft') { i = (i - 1 + ids.length) % ids.length; show(); }
      if (e.key === 'ArrowRight') { i = (i + 1) % ids.length; show(); }
      if (e.key === 'Tab') { // 뷰어 안에서만 돈다
        var f = [].slice.call(el.querySelectorAll('button:not([disabled])'));
        if (!f.length) return;
        var at = f.indexOf(document.activeElement);
        if (e.shiftKey && at <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && at === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    }
    document.addEventListener('keydown', onKey, true);
    viewer = { el: el, onKey: onKey, prevFocus: prevFocus };
    show();
    el.querySelector('[data-v=close]').focus();
  }
  function closeViewer() {
    if (!viewer) return;
    document.removeEventListener('keydown', viewer.onKey, true);
    viewer.el.remove();
    var pf = viewer.prevFocus; viewer = null;
    if (pf && pf.isConnected && pf.focus) pf.focus();
  }
  // 썸네일 이미지 채우기: data-photo="id" 인 img
  function hydrate(root) {
    (root || document).querySelectorAll('img[data-photo]').forEach(function (im) {
      if (im.getAttribute('src')) return;
      var id = im.getAttribute('data-photo');
      if (ready[id]) { im.src = ready[id]; return; }
      url(im.getAttribute('data-photo')).then(function (u) { if (u) im.src = u; else im.classList.add('is-missing'); });
    });
  }

  App.photos = {
    MAX: 8, put: put, get: get, del: del, clear: clear, url: url, meta: meta, forget: forget, reset: reset,
    shrinkAndStore: shrinkAndStore, exampleBlob: exampleBlob, openViewer: openViewer, closeViewer: closeViewer, hydrate: hydrate,
    isOpen: function () { return !!viewer; }
  };
})();
