/* 공통 화면 도구: 아이콘, 토스트, 저스티파이드 격자, 지연 로딩 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function num(n) { return Number(n).toLocaleString('ko-KR'); }
  function fmtBytes(b) {
    if (b >= 1e12) return (b / 1e12).toFixed(2) + 'TB';
    if (b >= 1e9) return (b / 1e9).toFixed(1) + 'GB';
    if (b >= 1e6) return (b / 1e6).toFixed(1) + 'MB';
    if (b >= 1e3) return Math.round(b / 1e3) + 'KB';
    return b + 'B';
  }
  function fmtDate(d) {
    var p = d.split('-');
    return p[0] + '. ' + Number(p[1]) + '. ' + Number(p[2]) + '.';
  }
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  function fmtDay(d) {
    var p = d.split('-');
    var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return Number(p[1]) + '월 ' + Number(p[2]) + '일 (' + DOW[dt.getDay()] + ')';
  }

  var ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    down: '<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>',
    inbox: '<path d="M4 13l2.5-7h11L20 13v6H4z"/><path d="M4 13h5l1 2h4l1-2h5"/>',
    upload: '<path d="M12 16V4M6 9l6-6 6 6M5 20h14"/>',
    db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M4 17l5-5 4 4 2.5-2.5L20 17"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    home: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
    file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
    camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }

  var toastTimer;
  function toast(msg, link) {
    var el = $('#toast');
    el.innerHTML = esc(msg) + (link ? '<a href="' + esc(link.href) + '">' + esc(link.text) + '</a>' : '');
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  /* ---------- 지연 로딩 ---------- */
  var photoIndex = {};
  function indexPhotos(list) { photoIndex = {}; list.forEach(function (p) { photoIndex[p.id] = p; }); }
  function bucket(px) {
    var need = px * Math.min(window.devicePixelRatio || 1, 2);
    var steps = [360, 560, 800, 1100, 1600];
    for (var i = 0; i < steps.length; i++) if (need <= steps[i]) return steps[i];
    return 1600;
  }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      loadInto(e.target);
    });
  }, { rootMargin: '400px 0px' }) : null;

  function loadInto(holder) {
    var img = holder.querySelector('img');
    var p = photoIndex[holder.dataset.pid];
    if (!img || !p) return;
    var w = bucket(holder.getBoundingClientRect().width || 400);
    if (img.dataset.w && Number(img.dataset.w) >= w) return;
    img.dataset.w = w;
    Art.render(p, w).then(function (url) {
      img.onload = function () { holder.classList.add('loaded'); };
      img.src = url;
    });
  }
  function lazy(root) {
    $$('[data-pid]', root).forEach(function (el) {
      if (io) io.observe(el); else loadInto(el);
    });
  }

  /* ---------- 저스티파이드 격자 ---------- */
  function tileEl(p) {
    var a = document.createElement('a');
    a.className = 'tile';
    a.href = '#/photo/' + p.id;
    a.dataset.pid = p.id;
    a.style.setProperty('--base', p.base);
    var badge = p.isNew ? '<span class="tile-badge new">새로 올림</span>' : p.usage === '내부 전용' ? '<span class="tile-badge">내부 전용</span>' : '';
    a.innerHTML = '<img alt="' + esc(p.title) + '" decoding="async">' + badge +
      '<div class="tile-meta"><b>' + esc(p.title) + '</b><span>' + esc(p.place) + ' · ' + p.year + '</span></div>';
    return a;
  }

  function Justified(container, opts) {
    this.el = container;
    this.items = [];
    this.nodes = {};
    this.opts = Object.assign({ gap: 8, maxRows: 0 }, opts || {});
    var self = this;
    this._onResize = function () {
      clearTimeout(self._t);
      self._t = setTimeout(function () { if (document.body.contains(self.el)) self.layout(); }, 120);
    };
    window.addEventListener('resize', this._onResize);
  }
  Justified.prototype.rowH = function () {
    var w = this.el.clientWidth;
    if (this.opts.rowH) return this.opts.rowH(w);
    return w < 640 ? 150 : w < 1000 ? 210 : 260;
  };
  Justified.prototype.set = function (items) { this.items = items.slice(); this.layout(); };
  Justified.prototype.add = function (items) { this.items = this.items.concat(items); this.layout(); };
  Justified.prototype.layout = function () {
    var W = this.el.clientWidth;
    if (!W) return;
    var gap = this.opts.gap, H = this.rowH();
    var rows = [], row = [], sum = 0;
    this.items.forEach(function (p) {
      row.push(p); sum += p.ratio;
      if (sum * H + (row.length - 1) * gap >= W) {
        rows.push({ items: row, h: (W - (row.length - 1) * gap) / sum, full: true });
        row = []; sum = 0;
      }
    });
    if (row.length) rows.push({ items: row, h: H, full: false });
    if (this.opts.maxRows) rows = rows.filter(function (r) { return r.full; }).slice(0, this.opts.maxRows);
    var frag = document.createDocumentFragment();
    var self = this, fresh = [];
    rows.forEach(function (r) {
      var rowEl = document.createElement('div');
      rowEl.className = 'jrow';
      var used = 0;
      r.items.forEach(function (p, i) {
        var node = self.nodes[p.id];
        if (!node) { node = tileEl(p); self.nodes[p.id] = node; fresh.push(node); }
        var w = Math.floor(p.ratio * r.h);
        if (r.full && i === r.items.length - 1) w = W - used - (r.items.length - 1) * gap;
        used += w;
        node.style.width = w + 'px';
        node.style.height = Math.round(r.h) + 'px';
        rowEl.appendChild(node);
      });
      frag.appendChild(rowEl);
    });
    this.el.innerHTML = '';
    this.el.appendChild(frag);
    fresh.forEach(function (n) { if (io) io.observe(n); else loadInto(n); });
    /* 크기가 커진 칸은 더 큰 그림으로 다시 */
    $$('.tile.loaded', this.el).forEach(function (n) {
      var img = n.querySelector('img');
      if (img && Number(img.dataset.w) < bucket(parseFloat(n.style.width))) loadInto(n);
    });
  };
  Justified.prototype.destroy = function () { window.removeEventListener('resize', this._onResize); };

  window.UI = {
    esc: esc, $: $, $$: $$, num: num, fmtBytes: fmtBytes, fmtDate: fmtDate, fmtDay: fmtDay, icon: icon, toast: toast,
    indexPhotos: indexPhotos, lazy: lazy, bucket: bucket, Justified: Justified
  };
})();
