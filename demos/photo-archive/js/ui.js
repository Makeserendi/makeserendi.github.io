/* 공통: 글자 이스케이프 · 셸(홈페이지 머리 / 관리자 CMS) · 사진 칸 · 검색 규칙 · 알림 */
var UI = (function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function catName(id) { var c = CATEGORIES.filter(function (x) { return x.id === id; })[0]; return c ? c.name : '분류 없음'; }
  function dot(d) { return d ? d.slice(0, 10).replace(/-/g, '.') : '촬영일 없음'; }
  function ar(p) { return p.w && p.h ? (p.w / p.h).toFixed(4) : '1.3333'; }

  function toast(msg) {
    var r = $('.toast-region'); r.innerHTML = '';
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('data-surface', 'dark'); t.setAttribute('role', 'status');
    t.innerHTML = '<p>' + msg + '</p><button class="vbtn" type="button" aria-label="알림 닫기">✕</button>';
    t.querySelector('button').onclick = function () { t.remove(); };
    r.appendChild(t);
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.remove(); }, 4200);
  }

  function setCalc(root, key, text) { $$('[data-calc="' + key + '"]', root).forEach(function (el) { el.textContent = text; }); }

  // ── 홈페이지 셸: 중립 머리 + 메뉴(아카이브 강조) ──
  var SITE_MENU = [
    { label: '회사 소개' }, { label: '사업' }, { label: '소식' },
    { label: '아카이브', href: '#/', key: 'archive' },
    { label: '촬영 요청', href: '#/request', key: 'request' },
    { label: '문의' }
  ];
  function siteShell(active, inner) {
    var menu = SITE_MENU.map(function (m) {
      if (!m.href) return '<li class="is-stub-item"><button type="button" class="site-menu-item is-stub" data-stub="' + esc(m.label) + '">' + esc(m.label) + '</button></li>';
      return '<li><a class="site-menu-item" href="' + m.href + '"' + (m.key === active ? ' aria-current="page"' : '') + '>' + esc(m.label) + '</a></li>';
    }).join('') +
      // 휴대폰 폭: 다른 메뉴(회사 소개 · 사업 · 소식 · 문의)는 「전체 메뉴」 하나로 접는다 (실제 사이트의 메뉴 버튼 자리)
      '<li class="is-menu-item"><button type="button" class="site-menu-item is-stub" data-stub="전체 메뉴">전체 메뉴</button></li>';
    var n = Store.newCount();
    return '<div class="site">' +
      '<header class="site-head"><div class="site-head-in">' +
        '<a class="site-logo" href="#/" aria-label="홈페이지 처음 (로고 자리)"><span class="logo-slot" aria-hidden="true">로고</span><span class="logo-name">회사 이름</span></a>' +
        '<nav class="site-menu" aria-label="홈페이지 메뉴"><ul>' + menu + '</ul></nav>' +
        '<a class="site-admin" href="#/admin/requests">관리자' + (n ? ' <span class="badge badge-new" data-testid="admin-new-count" aria-label="새 요청 ' + n + '건">' + n + '</span>' : ' <span class="badge badge-new is-zero" data-testid="admin-new-count" aria-label="새 요청 0건">0</span>') + '</a>' +
      '</div></header>' +
      '<main id="main" tabindex="-1">' + inner + '</main>' +
      '<footer class="site-foot"><div class="site-foot-in"><span>회사 이름 · 주소 · 대표 연락처 자리</span><span>하단 정보와 다른 메뉴의 내용은 귀사 자료로 채웁니다.</span><a class="link-touch" href="#/credits">예시 사진 출처 · CC0 (26장)</a></div></footer>' +
    '</div>';
  }

  // ── 관리자 셸: CMS 화면 (office 영역) ──
  function adminShell(active, inner) {
    var n = Store.newCount();
    var items = [
      { key: 'requests', href: '#/admin/requests', label: '요청서', extra: ' <span class="badge badge-new' + (n ? '' : ' is-zero') + '" data-testid="admin-new-count" aria-label="새 요청 ' + n + '건">' + n + '</span>' },
      { key: 'upload', href: '#/admin/upload', label: '사진 올리기', extra: '' },
      { key: 'storage', href: '#/admin/storage', label: '저장소 · 비용', extra: '' }
    ];
    return '<div class="cms" data-zone="office">' +
      '<header class="cms-top"><div class="cms-brand"><span class="logo-slot sm" aria-hidden="true">로고</span><b>홈페이지 관리</b><span class="cms-sub">아카이브 · 촬영 요청</span></div>' +
        '<a class="btn btn-secondary" href="#/">홈페이지 보기</a></header>' +
      '<div class="cms-body">' +
        '<nav class="cms-nav" aria-label="관리자 메뉴"><p class="cms-nav-h">아카이브 관리</p><ul>' +
          items.map(function (it) { return '<li><a href="' + it.href + '"' + (it.key === active ? ' aria-current="page"' : '') + '>' + it.label + it.extra + '</a></li>'; }).join('') +
        '</ul><p class="cms-nav-note">데모라 로그인 없이 엽니다. 실제 시스템은 관리자 계정으로만 엽니다.</p></nav>' +
        '<main id="main" class="cms-main" tabindex="-1">' + inner + '</main>' +
      '</div></div>';
  }

  // ── 사진 칸 ──
  // 격자 칸 사진: 작은 미리보기(긴 변 400px)와 미리보기(800px) 중 칸 폭에 맞는 것을 브라우저가 고른다
  var CARD_SIZES = '(max-width: 30em) 50vw, (max-width: 56em) 33vw, 25vw';
  function seedImg(p, sizes) {
    return 'src="' + esc(p.thumb) + '" srcset="' + esc(p.thumb) + ' ' + p.tw + 'w, ' + esc(p.preview) + ' ' + p.pw + 'w" sizes="' + sizes + '"';
  }
  function photoCard(p, opt) {
    opt = opt || {};
    var media = p.pending
      ? '<span class="ph is-pending" style="--ar: ' + ar(p) + '">미리보기 준비 중</span>'
      : '<img ' + (p.uploaded ? 'data-photo="' + esc(p.id) + '"' : seedImg(p, opt.sizes || CARD_SIZES)) + ' alt="' + esc(p.title + ', ' + (p.place || catName(p.cat))) + '" width="' + p.w + '" height="' + p.h + '" style="--ar: ' + ar(p) + '"' + (opt.eager ? (opt.high ? ' fetchpriority="high"' : '') : ' loading="lazy"') + ' decoding="async">';
    return '<a class="pcard' + (opt.cls ? ' ' + opt.cls : '') + '" href="#/photo/' + esc(p.id) + '" style="--ar: ' + ar(p) + '" data-testid="photo-card">' + media +
      '<span class="t" title="' + esc(p.title) + '">' + esc(p.title) + '</span>' +
      '<span class="m">' + esc(catName(p.cat)) + ' · ' + esc(p.place || '장소 없음') + ' · ' + dot(p.date) + '</span></a>';
  }
  function hydrate(root) {
    $$('img[data-photo]', root).forEach(function (img) {
      var p = Store.photo(img.getAttribute('data-photo')); if (!p) return;
      Store.previewUrl(p).then(function (u) { if (u) img.src = u; });
    });
  }

  // ── 검색 규칙: 검색어 · 대상 모두 띄어쓰기를 빼고 부분 일치. 여러 단어는 모두 포함 ──
  function norm(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
  function words(q) { return String(q || '').trim().split(/\s+/).filter(Boolean); }
  function fields(p) { return [p.title, p.place].concat(p.keywords || []).map(norm); }
  function matches(p, q) {
    var ws = words(q).map(norm); if (!ws.length) return true;
    var f = fields(p), whole = norm(q);
    var hit = function (w) { return f.some(function (x) { return x.indexOf(w) >= 0; }); };
    return ws.every(hit) || hit(whole);
  }
  function search(q, cat, sort) {
    var list = Store.photos().filter(function (p) { return matches(p, q) && (!cat || p.cat === cat); });
    if (sort === 'popular') list.sort(function (a, b) { return b.downloads - a.downloads; });
    return list;
  }
  function similar(q) {
    var all = {}; Store.photos().forEach(function (p) { (p.keywords || []).forEach(function (k) { all[k] = 1; }); });
    var n = norm(q), out = Object.keys(all).filter(function (k) {
      var kn = norm(k); for (var i = 0; i < n.length; i++) if (kn.indexOf(n[i]) >= 0 && /[가-힣a-z0-9]/.test(n[i])) return true; return false;
    });
    if (out.length < 3) out = out.concat(POPULAR.filter(function (k) { return out.indexOf(k) < 0; }));
    return out.slice(0, 5);
  }

  return { esc: esc, $: $, $$: $$, catName: catName, dot: dot, ar: ar, toast: toast, setCalc: setCalc,
    siteShell: siteShell, adminShell: adminShell, photoCard: photoCard, seedImg: seedImg, hydrate: hydrate,
    norm: norm, words: words, matches: matches, search: search, similar: similar };
})();
