/* 홈페이지 쪽 화면: 홈, 검색, 사진 상세, 촬영 요청서 */
(function () {
  'use strict';
  var esc = UI.esc, $ = UI.$, $$ = UI.$$, icon = UI.icon;
  var CATS = DATA.CATEGORIES;
  function catName(id) { var c = CATS.find(function (x) { return x.id === id; }); return c ? c.name : ''; }

  var POPULAR = ['야경', '행사', '프로필', '바다', '노을', '건축', '꽃', '안개'];
  var lastList = null; /* 상세에서 이전·다음으로 넘길 목록 */

  function header(active) {
    return '<header class="site-head" id="sitehead"><div class="head-inner">' +
      '<a class="logo" href="#/"><span class="logo-mark" aria-hidden="true"></span>사진 아카이브</a>' +
      '<nav class="nav" aria-label="주요 메뉴">' +
      '<a href="#/" class="hide-sm' + (active === 'home' ? ' on' : '') + '">홈</a>' +
      '<a href="#/search"' + (active === 'search' ? ' class="on"' : '') + '>아카이브</a>' +
      '<a href="#/request"' + (active === 'request' ? ' class="on"' : '') + '>촬영 요청</a>' +
      '</nav>' +
      (active === 'home' || active === 'search' ? '<span style="margin-left:auto"></span>' :
        '<form class="searchbox head-search" data-search>' + icon('search') + '<input type="search" name="q" placeholder="키워드로 사진 찾기" aria-label="키워드 검색"></form>') +
      '<a class="btn sm head-admin" href="#/admin">관리자</a>' +
      '</div></header>';
  }
  function footer() {
    return '<footer class="site-foot"><div class="wrap"><span>사진 아카이브 · 제안용 시제품</span><span>화면의 사진은 모두 코드로 그린 예시 이미지입니다.</span></div></footer>';
  }

  function bindSearchForms(root) {
    $$('form[data-search]', root).forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = f.q.value.trim();
        location.hash = '#/search' + (q ? '?q=' + encodeURIComponent(q) : '');
      });
    });
  }

  /* ---------- 홈 ---------- */
  function home(app) {
    var photos = Store.photos();
    UI.indexPhotos(photos);
    var pickScenes = ['sea', 'city', 'portrait', 'mountains', 'event', 'flowers', 'architecture', 'forest', 'stilllife', 'dunes'];
    var used = {};
    var mos = [];
    for (var round = 0; round < 3; round++) {
      pickScenes.forEach(function (s) {
        var p = photos.find(function (x) { return x.scene === s && !used[x.id] && !x.src; });
        if (p) { used[p.id] = 1; mos.push(p); }
      });
    }
    var cols = [[], [], []];
    mos.slice(0, 21).forEach(function (p, i) { cols[i % 3].push(p); });
    function mtile(p) {
      return '<a class="mtile" href="#/photo/' + p.id + '" data-pid="' + p.id + '" style="--base:' + p.base + ';aspect-ratio:' + p.ratio.toFixed(3) + '" tabindex="-1"><img alt="" decoding="async"></a>';
    }
    var mosaic = cols.map(function (c) { var h = c.map(mtile).join(''); return '<div class="mcol">' + h + h + '</div>'; }).join('');

    var catCards = CATS.map(function (c) {
      var inCat = photos.filter(function (p) { return p.cat === c.id; });
      var cover = inCat.filter(function (p) { return p.scene === c.scenes[c.cover % c.scenes.length] && p.orient !== 'portrait'; }).sort(function (a, b) { return b.views - a.views; })[0] || inCat[0];
      return '<a class="cat-card" href="#/search?cat=' + c.id + '" data-pid="' + cover.id + '" style="--base:' + cover.base + '"><img alt="" decoding="async">' +
        '<div class="cat-txt"><div class="en">' + c.en + '</div><b>' + c.name + '</b><span class="n">' + inCat.length + '장 · ' + c.desc + '</span></div></a>';
    }).join('');

    var ctaPhoto = photos.find(function (p) { return p.scene === 'event'; });
    var newCount = photos.filter(function (p) { return p.isNew; }).length;

    app.innerHTML = header('home') +
      '<section class="hero"><div class="hero-grid"><div>' +
      '<p class="eyebrow">Photo Archive</p>' +
      '<h1>필요한 장면을<br><span class="soft">키워드 하나로</span> 찾으세요</h1>' +
      '<p class="hero-sub">행사, 인물, 공간, 풍경 사진을 카테고리별로 모았습니다. 찾은 사진은 웹용 크기나 원본으로 바로 내려받을 수 있습니다.</p>' +
      '<form class="searchbox big" data-search role="search">' + icon('search') +
      '<input type="search" name="q" placeholder="예: 야경, 행사 무대, 바다 노을" aria-label="키워드 검색"><button class="btn primary" type="submit">검색</button></form>' +
      '<div class="hero-chips"><span class="label">많이 찾는 키워드</span>' +
      POPULAR.map(function (k) { return '<a class="chip" href="#/search?q=' + encodeURIComponent(k) + '">' + k + '</a>'; }).join('') + '</div>' +
      '<div class="hero-stats"><div><b>' + UI.num(photos.length) + '</b><span>예시 사진' + (newCount ? ' (새로 올림 ' + newCount + ')' : '') + '</span></div><div><b>' + CATS.length + '</b><span>카테고리</span></div><div><b>50TB</b><span>원본 저장 공간</span></div></div>' +
      '</div><div class="mosaic" aria-hidden="true">' + mosaic + '</div></div></section>' +

      '<div class="wrap">' +
      '<section class="sec"><div class="sec-head"><div><h2>카테고리로 둘러보기</h2><p>주제별로 나눠 두어서 키워드가 떠오르지 않아도 찾을 수 있어요.</p></div><a class="more" href="#/search">전체 사진 보기 →</a></div>' +
      '<div class="cat-grid">' + catCards + '</div></section>' +

      '<section class="sec"><div class="sec-head"><div><h2>최근 등록된 사진</h2><p>새로 올라온 사진부터 보여 드려요.</p></div><a class="more" href="#/search?sort=new">더 보기 →</a></div>' +
      '<div class="jgrid" id="recent"></div></section>' +

      '<section class="sec how">' +
      '<div class="how-steps"><h3>이렇게 쓰시면 됩니다</h3>' +
      '<div class="step"><div class="num">1</div><b>키워드로 찾기</b><p>장소, 행사 이름, 분위기를 입력하거나 카테고리를 고르세요.</p></div>' +
      '<div class="step"><div class="num">2</div><b>미리보기 확인</b><p>가볍게 만든 미리보기로 빠르게 훑어보고 촬영 정보를 확인합니다.</p></div>' +
      '<div class="step"><div class="num">3</div><b>크기 골라 받기</b><p>홈페이지·문서용은 웹용 크기, 인쇄·편집용은 원본으로 받으세요.</p></div>' +
      '</div>' +
      '<div class="cta-card" data-pid="' + ctaPhoto.id + '"><img alt="" decoding="async"><div><h3>찾는 사진이 없나요?</h3><p>행사나 인물 촬영이 필요하면 요청서를 남겨 주세요. 담당자가 모아서 일정을 잡아 드립니다.</p></div>' +
      '<a class="btn accent" href="#/request">사진촬영 요청하기</a></div>' +
      '</section></div>' + footer();

    bindSearchForms(app);
    UI.lazy(app);
    var recent = Store.photos().slice().sort(function (a, b) { return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || (a.added < b.added ? 1 : -1); });
    var grid = new UI.Justified($('#recent'), { maxRows: 3, rowH: function (w) { return w < 640 ? 140 : 230; } });
    grid.set(recent.slice(0, 40));
    lastList = recent;
    return function () { grid.destroy(); };
  }

  /* ---------- 검색 ---------- */
  function parseQuery(qs) {
    var o = {};
    (qs || '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      o[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
    });
    return o;
  }
  function tokens(q) { return (q || '').toLowerCase().replace(/#/g, ' ').split(/[\s,]+/).filter(Boolean); }
  function hay(p) { return [p.title, p.place, catName(p.cat), p.mood, p.keywords.join(' '), p.id, p.by].join(' ').toLowerCase(); }
  function filterPhotos(all, f) {
    var tk = tokens(f.q);
    var list = all.filter(function (p) {
      if (f.cat && p.cat !== f.cat) return false;
      if (f.o && p.orient !== f.o) return false;
      if (f.tone === 'warm' || f.tone === 'cool') { if (p.tone !== f.tone) return false; }
      if (f.tone === 'bright' || f.tone === 'dark') { if (p.light !== f.tone) return false; }
      if (f.y && String(p.year) !== f.y) return false;
      if (f.use === 'public' && p.usage === '내부 전용') return false;
      if (tk.length) { var h = hay(p); return tk.every(function (t) { return h.indexOf(t) >= 0; }); }
      return true;
    });
    if (f.sort === 'popular') list.sort(function (a, b) { return b.downloads - a.downloads; });
    else list.sort(function (a, b) { return (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || (a.added < b.added ? 1 : -1); });
    return list;
  }

  function search(app, qs) {
    var all = Store.photos();
    UI.indexPhotos(all);
    var f = Object.assign({ q: '', cat: '', o: '', tone: '', y: '', sort: 'new', use: '' }, parseQuery(qs));
    var years = all.map(function (p) { return p.year; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort().reverse();
    var catCount = {};
    all.forEach(function (p) { catCount[p.cat] = (catCount[p.cat] || 0) + 1; });

    app.innerHTML = header('search') +
      '<div class="wrap"><div class="search-top"><h1 id="s-title"></h1><div class="count" id="s-count"></div>' +
      '<div class="search-bar"><form class="searchbox" id="s-form" role="search">' + icon('search') +
      '<input type="search" name="q" placeholder="키워드를 입력하세요 (여러 단어는 띄어서)" aria-label="키워드 검색" value="' + esc(f.q) + '"></form></div></div>' +
      '<div class="filter-bar"><div class="filter-row" id="f-cats"></div>' +
      '<div class="filter-row">' +
      '<div class="seg" id="f-o" role="group" aria-label="사진 방향">' +
      [['', '전체'], ['landscape', '가로'], ['portrait', '세로'], ['square', '정사각']].map(function (x) { return '<button type="button" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<span class="vsep"></span>' +
      '<div class="swatches" id="f-tone" role="group" aria-label="색감">' +
      [['warm', '따뜻한 색감'], ['cool', '차가운 색감'], ['bright', '밝은 사진'], ['dark', '어두운 사진']].map(function (x) { return '<button type="button" class="swatch" data-v="' + x[0] + '" title="' + x[1] + '" aria-label="' + x[1] + '"></button>'; }).join('') + '</div>' +
      '<span class="vsep"></span>' +
      '<select class="select fsel" id="f-y" aria-label="촬영 연도"><option value="">모든 연도</option>' + years.map(function (y) { return '<option value="' + y + '">' + y + '년</option>'; }).join('') + '</select>' +
      '<select class="select fsel" id="f-use" aria-label="사용 범위"><option value="">모든 사용 범위</option><option value="public">외부 공개 가능만</option></select>' +
      '<span class="spacer"></span>' +
      '<select class="select fsel" id="f-sort" aria-label="정렬"><option value="new">최근 등록순</option><option value="popular">많이 받은 순</option></select>' +
      '</div></div>' +
      '<div class="related" id="s-related"></div>' +
      '<div class="jgrid" id="s-grid"></div><div class="grid-foot" id="s-foot"></div></div>' + footer();

    var grid = new UI.Justified($('#s-grid'));
    var list = [], shown = 0, PAGE = 30;
    var sentinel = $('#s-foot');
    function maybeMore() {
      if (shown >= list.length || !document.body.contains(sentinel)) return;
      if (sentinel.getBoundingClientRect().top < window.innerHeight + 600) {
        grid.add(list.slice(shown, shown + PAGE)); shown = Math.min(shown + PAGE, list.length); foot();
        requestAnimationFrame(maybeMore);
      }
    }
    var more = new IntersectionObserver(function (es) { if (es[0].isIntersecting) maybeMore(); }, { rootMargin: '600px 0px' });
    more.observe(sentinel);

    function foot() {
      sentinel.textContent = !list.length ? '' : shown < list.length ? '사진을 더 불러오는 중…' : '모두 ' + list.length + '장을 봤어요';
    }
    function syncHash() {
      var parts = [];
      ['q', 'cat', 'o', 'tone', 'y', 'use'].forEach(function (k) { if (f[k]) parts.push(k + '=' + encodeURIComponent(f[k])); });
      if (f.sort !== 'new') parts.push('sort=' + f.sort);
      history.replaceState(null, '', '#/search' + (parts.length ? '?' + parts.join('&') : ''));
    }
    function renderCats() {
      $('#f-cats').innerHTML = '<button type="button" class="chip' + (!f.cat ? ' on' : '') + '" data-cat="">전체 <span class="n">' + all.length + '</span></button>' +
        CATS.map(function (c) { return '<button type="button" class="chip' + (f.cat === c.id ? ' on' : '') + '" data-cat="' + c.id + '">' + c.name + ' <span class="n">' + (catCount[c.id] || 0) + '</span></button>'; }).join('');
    }
    function apply() {
      list = filterPhotos(all, f);
      lastList = list;
      var tk = tokens(f.q);
      $('#s-title').innerHTML = f.q ? '<q>' + esc(f.q) + '</q> 검색 결과' : f.cat ? esc(catName(f.cat)) : '전체 사진';
      $('#s-count').textContent = '사진 ' + UI.num(list.length) + '장' + (f.cat && f.q ? ' · ' + catName(f.cat) + ' 안에서' : '');
      renderCats();
      $$('#f-o button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === f.o); });
      $$('#f-tone .swatch').forEach(function (b) { b.classList.toggle('on', b.dataset.v === f.tone); b.setAttribute('aria-pressed', b.dataset.v === f.tone); });
      $('#f-y').value = f.y; $('#f-sort').value = f.sort; $('#f-use').value = f.use;

      var freq = {};
      list.forEach(function (p) { p.keywords.forEach(function (k) { if (tk.indexOf(k.toLowerCase()) < 0 && ['가로', '세로', '정사각'].indexOf(k) < 0) freq[k] = (freq[k] || 0) + 1; }); });
      var rel = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a]; }).slice(0, 9);
      var active = tk.map(function (t) { return '<button type="button" class="chip on" data-rm="' + esc(t) + '">' + esc(t) + ' <span class="x" aria-hidden="true">×</span><span class="sr-only">키워드 빼기</span></button>'; }).join('');
      var hasFilter = f.q || f.cat || f.o || f.tone || f.y || f.use;
      $('#s-related').innerHTML = active +
        (rel.length && list.length ? '<span class="label">' + (tk.length ? '좁혀 보기' : '많이 쓰는 키워드') + '</span>' + rel.map(function (k) { return '<button type="button" class="chip" data-add="' + esc(k) + '">' + esc(k) + ' <span class="n">' + freq[k] + '</span></button>'; }).join('') : '') +
        (hasFilter ? '<button type="button" class="btn ghost sm" data-clear>조건 모두 지우기</button>' : '');

      shown = Math.min(PAGE, list.length);
      grid.set(list.slice(0, shown));
      if (!list.length) {
        $('#s-grid').innerHTML = '<div class="empty"><b>맞는 사진이 없어요</b>키워드를 줄이거나 다른 말로 찾아보세요. 원하는 사진이 없다면 <a href="#/request">촬영 요청</a>을 남겨 주세요.</div>';
      }
      foot();
      syncHash();
      requestAnimationFrame(maybeMore);
    }

    $('#s-form').addEventListener('submit', function (e) { e.preventDefault(); f.q = this.q.value.trim(); apply(); this.q.blur(); });
    app.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t) return;
      if (t.hasAttribute('data-cat')) { f.cat = t.dataset.cat; apply(); }
      else if (t.parentNode.id === 'f-o') { f.o = t.dataset.v; apply(); }
      else if (t.classList.contains('swatch')) { f.tone = f.tone === t.dataset.v ? '' : t.dataset.v; apply(); }
      else if (t.hasAttribute('data-add')) { f.q = (f.q + ' ' + t.dataset.add).trim(); $('#s-form').q.value = f.q; apply(); }
      else if (t.hasAttribute('data-rm')) { f.q = tokens(f.q).filter(function (x) { return x !== t.dataset.rm; }).join(' '); $('#s-form').q.value = f.q; apply(); }
      else if (t.hasAttribute('data-clear')) { f = { q: '', cat: '', o: '', tone: '', y: '', sort: f.sort, use: '' }; $('#s-form').q.value = ''; apply(); }
    });
    $('#f-y').addEventListener('change', function () { f.y = this.value; apply(); });
    $('#f-use').addEventListener('change', function () { f.use = this.value; apply(); });
    $('#f-sort').addEventListener('change', function () { f.sort = this.value; apply(); });
    apply();
    return function () { grid.destroy(); more.disconnect(); };
  }

  /* ---------- 사진 상세 ---------- */
  function webSize(p) {
    var long = 1600;
    var w = p.ratio >= 1 ? long : Math.round(long * p.ratio);
    var h = p.ratio >= 1 ? Math.round(long / p.ratio) : long;
    return { w: w, h: h, kb: Math.round(w * h * 0.26 / 1000) };
  }
  function detail(app, id) {
    var all = Store.photos();
    UI.indexPhotos(all);
    var p = all.find(function (x) { return x.id === id; });
    if (!p) { app.innerHTML = header('') + '<div class="wrap empty"><b>사진을 찾을 수 없어요</b><a href="#/search">아카이브로 돌아가기</a></div>'; return; }
    var seq = (lastList && lastList.some(function (x) { return x.id === id; })) ? lastList : all;
    var idx = seq.findIndex(function (x) { return x.id === id; });
    var prev = seq[(idx - 1 + seq.length) % seq.length], next = seq[(idx + 1) % seq.length];
    var ws = webSize(p);
    var mp = (p.w * p.h / 1e6).toFixed(1);
    var internal = p.usage === '내부 전용';
    var similar = all.filter(function (x) { return x.id !== p.id; }).map(function (x) {
      var s = (x.scene === p.scene ? 3 : 0) + (x.cat === p.cat ? 1 : 0) + x.keywords.filter(function (k) { return p.keywords.indexOf(k) >= 0; }).length;
      return { x: x, s: s };
    }).sort(function (a, b) { return b.s - a.s; }).slice(0, 14).map(function (o) { return o.x; });

    app.innerHTML = header('') + '<div class="wrap"><div class="detail">' +
      '<div class="stage"><a class="nav-btn prev" href="#/photo/' + prev.id + '" aria-label="이전 사진">' + icon('left') + '</a>' +
      '<figure><img id="d-img" class="lo" alt="' + esc(p.title) + '" style="--base:' + p.base + '"></figure>' +
      '<a class="nav-btn next" href="#/photo/' + next.id + '" aria-label="다음 사진">' + icon('right') + '</a>' +
      '<div class="counter">' + (idx + 1) + ' / ' + seq.length + ' · ← → 키로 넘기기</div></div>' +
      '<aside class="info">' +
      '<div class="crumb"><a href="#/search">아카이브</a><span>/</span><a href="#/search?cat=' + p.cat + '">' + catName(p.cat) + '</a></div>' +
      '<h1>' + esc(p.title) + '</h1><p class="where">' + esc(p.place) + ' · ' + UI.fmtDate(p.date) + '</p>' +
      '<div class="tags">' + p.keywords.map(function (k) { return '<a class="tag" href="#/search?q=' + encodeURIComponent(k) + '">' + esc(k) + '</a>'; }).join('') + '</div>' +
      '<dl class="meta">' +
      '<dt>사진 번호</dt><dd>' + p.id + '</dd>' +
      '<dt>촬영</dt><dd>' + esc(p.by) + '</dd>' +
      '<dt>원본 크기</dt><dd>' + UI.num(p.w) + ' × ' + UI.num(p.h) + 'px · ' + mp + 'MP</dd>' +
      '<dt>원본 용량</dt><dd>' + p.sizeMB + 'MB · JPG · sRGB</dd>' +
      '<dt>사용 범위</dt><dd><span class="usage' + (internal ? ' internal' : '') + '">' + (internal ? icon('lock').replace('<svg', '<svg width="15" height="15"') : '') + esc(p.usage) + '</span></dd>' +
      '<dt>내려받기</dt><dd>' + UI.num(p.downloads) + '회 · 조회 ' + UI.num(p.views) + '</dd>' +
      '</dl>' +
      '<div class="dl-box"><h3>크기 고르기</h3>' +
      '<label class="dl-opt"><input type="radio" name="dl" value="web" checked><b>웹용 크기 <small>' + ws.w + '×' + ws.h + ' · 약 ' + ws.kb + 'KB</small></b><span class="d">홈페이지, 문서, SNS에 바로 쓰기 좋은 크기예요.</span></label>' +
      '<label class="dl-opt"><input type="radio" name="dl" value="orig"><b>원본 <small>' + UI.num(p.w) + '×' + UI.num(p.h) + ' · ' + p.sizeMB + 'MB</small></b><span class="d">인쇄, 편집용. 원본 저장소에서 10분 동안만 열리는 주소로 내려받아요.</span></label>' +
      (internal ? '<p class="dl-note warn">내부 전용 사진입니다. 외부 게시물이나 보도자료에는 쓸 수 없어요.</p><label class="dl-agree"><input type="checkbox" id="d-agree">내부 용도로만 쓰겠습니다.</label>' :
        p.usage === '출처 표기 필요' ? '<p class="dl-note">게시할 때 “사진: ' + esc(p.by.replace(/^.*?(팀|작가) /, '')) + '”처럼 출처를 적어 주세요.</p>' : '<p class="dl-note">외부 게시에 쓸 수 있는 사진입니다.</p>') +
      '<button class="btn primary lg" id="d-dl" type="button"' + (internal ? ' disabled' : '') + '>' + icon('down') + '다운로드(데모)</button>' +
      '</div></aside></div>' +
      '<section class="sec" style="padding-bottom:80px"><div class="sec-head"><div><h2>비슷한 사진</h2></div><a class="more" href="#/search?cat=' + p.cat + '">' + catName(p.cat) + ' 더 보기 →</a></div><div class="jgrid" id="d-sim"></div></section>' +
      '</div>' + footer();

    bindSearchForms(app);
    var img = $('#d-img');
    /* 작은 미리보기를 먼저 흐리게 보여 주고, 큰 그림이 준비되면 바꾼다 */
    Art.render(p, 360).then(function (u) { if (img.classList.contains('lo')) img.src = u; });
    Art.render(p, p.ratio >= 1 ? 1600 : Math.round(1600 * p.ratio), true).then(function (u) {
      var big = new Image();
      big.onload = function () { img.src = u; img.classList.remove('lo'); };
      big.src = u;
    });
    var agree = $('#d-agree');
    if (agree) agree.addEventListener('change', function () { $('#d-dl').disabled = !this.checked; });
    $('#d-dl').addEventListener('click', function () {
      var btn = this;
      var kind = $('input[name=dl]:checked').value;
      btn.disabled = true;
      var long = kind === 'web' ? 1600 : 3000;
      var width = p.ratio >= 1 ? long : Math.round(long * p.ratio);
      var job = p.src ? fetch(p.src).then(function (r) { return r.blob(); }) : Art.toBlob(p, width);
      job.then(function (blob) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = p.id + (kind === 'web' ? '_web_1600' : '_original_demo') + '.jpg';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        Store.countDownload(p.id);
        UI.toast(kind === 'web' ? '웹용 크기로 내려받았어요. (데모 파일)' : '원본을 내려받았어요. 데모라 3000px 예시 파일입니다.');
        btn.disabled = false;
      });
    });
    function onKey(e) {
      if (e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft') location.hash = '#/photo/' + prev.id;
      if (e.key === 'ArrowRight') location.hash = '#/photo/' + next.id;
    }
    document.addEventListener('keydown', onKey);
    var grid = new UI.Justified($('#d-sim'), { maxRows: 2, rowH: function (w) { return w < 640 ? 130 : 200; } });
    grid.set(similar);
    return function () { grid.destroy(); document.removeEventListener('keydown', onKey); };
  }

  /* ---------- 촬영 요청서 ---------- */
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function request(app) {
    var bg = Store.photos().find(function (p) { return p.scene === 'portrait'; });
    app.innerHTML = header('request') + '<div class="wrap"><div class="req">' +
      '<div class="req-intro"><p class="eyebrow">Photo Request</p><h1>사진촬영<br>요청서</h1>' +
      '<p>행사 기록, 프로필, 홍보물 촬영이 필요하면 아래 내용을 남겨 주세요. 담당자가 요청서를 한꺼번에 모아 일정을 정하고 결과를 알려 드립니다.</p>' +
      '<ol class="flow">' +
      '<li><b>요청서 접수</b><span>지금 이 화면에서 제출</span></li>' +
      '<li><b>검토</b><span>장소, 컷 수, 다른 요청과 겹치는지 확인</span></li>' +
      '<li><b>일정 확정</b><span>촬영자와 시간이 정해지면 안내</span></li>' +
      '<li><b>촬영 · 아카이브 등록</b><span>촬영한 사진은 키워드와 함께 아카이브에 올라갑니다</span></li>' +
      '</ol></div>' +
      '<div class="form-card" id="req-card">' + formHtml() + '</div>' +
      '</div></div>' + footer();
    bindSearchForms(app);
    bindForm();

    function formHtml() {
      return '<h2>요청 내용</h2><p class="lead"><span style="color:var(--accent)">*</span> 표시는 꼭 적어 주세요.</p>' +
        '<form id="req-form" novalidate><div class="fgrid">' +
        '<div class="fsec">언제, 어디서</div>' +
        '<label class="field" data-f="date"><span>촬영 희망일<em>*</em></span><input class="input" type="date" name="date" min="' + today() + '"><span class="err">촬영 희망일을 골라 주세요.</span></label>' +
        '<label class="field"><span>시작 시간</span><input class="input" type="time" name="time" value="14:00" step="600"></label>' +
        '<label class="field full" data-f="place"><span>촬영 장소<em>*</em></span><input class="input" name="place" placeholder="예: 본관 대강당, 야외 광장" autocomplete="off"><span class="err">촬영 장소를 적어 주세요.</span></label>' +
        '<div class="fsec">무엇을</div>' +
        '<div class="field full" data-f="purpose"><span class="label">촬영 목적<em>*</em></span><div class="optgroup">' +
        DATA.PURPOSES.map(function (x) { return '<label class="opt"><input type="radio" name="purpose" value="' + x + '"><span>' + x + '</span></label>'; }).join('') +
        '</div><span class="err">촬영 목적을 골라 주세요.</span></div>' +
        '<div class="field full"><span class="label">촬영 유형 <span class="hint">(여러 개 고를 수 있어요)</span></span><div class="optgroup">' +
        DATA.SHOOT_TYPES.map(function (x) { return '<label class="opt"><input type="checkbox" name="types" value="' + x + '"><span>' + x + '</span></label>'; }).join('') +
        '</div></div>' +
        '<div class="field full" data-f="cuts"><span class="label">필요한 컷 수<em>*</em></span><div class="stepper">' +
        '<button type="button" data-step="-10" aria-label="10컷 줄이기">−</button><input class="input" type="number" name="cuts" value="30" min="1" max="2000" inputmode="numeric" aria-label="컷 수"><button type="button" data-step="10" aria-label="10컷 늘리기">+</button>' +
        '<div class="presets">' + [20, 50, 100, 200].map(function (n) { return '<button type="button" class="chip" data-cuts="' + n + '">' + n + '컷</button>'; }).join('') + '</div>' +
        '</div><span class="hint">보정을 거쳐 전달하는 최종 컷 수 기준이에요.</span><span class="err">1컷 이상 적어 주세요.</span></div>' +
        '<div class="fsec">요청하는 분</div>' +
        '<label class="field" data-f="manager"><span>담당자<em>*</em></span><input class="input" name="manager" placeholder="이름" autocomplete="off"><span class="err">담당자 이름을 적어 주세요.</span></label>' +
        '<label class="field" data-f="dept"><span>부서<em>*</em></span><input class="input" name="dept" placeholder="예: 홍보팀" autocomplete="off" list="dept-list"><span class="err">부서를 적어 주세요.</span></label>' +
        '<datalist id="dept-list"><option>홍보팀</option><option>대외협력팀</option><option>인사팀</option><option>디자인팀</option><option>총무팀</option><option>교육팀</option></datalist>' +
        '<label class="field full"><span>참고 사항</span><textarea class="textarea" name="note" placeholder="꼭 필요한 장면, 참석자 수, 전달 기한 등을 적어 주세요."></textarea></label>' +
        '</div><div class="form-actions"><span class="hint">제출하면 관리자 화면의 요청서 목록에 바로 올라갑니다.</span><button class="btn primary lg" type="submit">요청서 제출</button></div></form>';
    }
    function bindForm() {
      var form = $('#req-form');
      form.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-step], button[data-cuts]');
        if (!b) return;
        var inp = form.cuts;
        if (b.dataset.cuts) inp.value = b.dataset.cuts;
        else inp.value = Math.max(1, (parseInt(inp.value, 10) || 0) + Number(b.dataset.step));
      });
      form.addEventListener('input', function (e) {
        var fld = e.target.closest('[data-f]');
        if (fld) fld.classList.remove('error');
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = {
          date: form.date.value, time: form.time.value, place: form.place.value.trim(),
          purpose: (form.querySelector('input[name=purpose]:checked') || {}).value || '',
          types: $$('input[name=types]:checked', form).map(function (x) { return x.value; }),
          cuts: parseInt(form.cuts.value, 10) || 0,
          manager: form.manager.value.trim(), dept: form.dept.value.trim(), note: form.note.value.trim()
        };
        var bad = [];
        if (!v.date) bad.push('date');
        if (!v.place) bad.push('place');
        if (!v.purpose) bad.push('purpose');
        if (v.cuts < 1) bad.push('cuts');
        if (!v.manager) bad.push('manager');
        if (!v.dept) bad.push('dept');
        $$('[data-f]', form).forEach(function (x) { x.classList.toggle('error', bad.indexOf(x.dataset.f) >= 0); });
        if (bad.length) {
          var first = $('[data-f="' + bad[0] + '"]', form);
          first.scrollIntoView({ behavior: 'smooth', block: 'center' });
          var fi = first.querySelector('input'); if (fi) setTimeout(function () { fi.focus({ preventScroll: true }); }, 300);
          return;
        }
        var saved = Store.addRequest(v);
        $('#req-card').innerHTML = '<div class="done-card"><div class="check">' + icon('check') + '</div><h2>요청서를 받았어요</h2>' +
          '<p class="no">접수 번호 <b>' + saved.id + '</b></p>' +
          '<dl class="summary"><dt>촬영일</dt><dd>' + UI.fmtDay(saved.date) + ' ' + esc(saved.time || '') + '</dd><dt>장소</dt><dd>' + esc(saved.place) + '</dd>' +
          '<dt>목적</dt><dd>' + esc(saved.purpose) + (saved.types.length ? ' · ' + esc(saved.types.join(', ')) : '') + '</dd><dt>컷 수</dt><dd>' + saved.cuts + '컷</dd>' +
          '<dt>담당자</dt><dd>' + esc(saved.dept) + ' ' + esc(saved.manager) + '</dd></dl>' +
          '<p class="hint" style="margin-bottom:22px">일정이 정해지면 담당자에게 알려 드립니다.</p>' +
          '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button class="btn" type="button" id="req-again">하나 더 쓰기</button><a class="btn primary" href="#/admin/requests">관리자 화면에서 보기</a></div></div>';
        $('#req-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
        $('#req-again').addEventListener('click', function () { $('#req-card').innerHTML = formHtml(); bindForm(); });
      });
    }
  }

  window.Public = { home: home, search: search, detail: detail, request: request, header: header };
})();
