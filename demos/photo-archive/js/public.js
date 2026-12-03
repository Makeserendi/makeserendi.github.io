/* 공개 화면: 아카이브(홈) · 검색 · 사진 상세 · 촬영 요청서 — 홈페이지 안의 한 메뉴 */
var Public = (function () {
  var esc = UI.esc, $ = UI.$, $$ = UI.$$;
  var ctx = { list: [] }; // 상세의 이전 · 다음에 쓸 목록

  function searchForm(q, isHome) {
    return '<form class="search" role="search"' + (isHome ? ' data-testid="home-search"' : '') + ' data-search-form>' +
      '<span class="ico" aria-hidden="true">⌕</span><label class="sr" for="q">키워드로 사진 찾기</label>' +
      '<input id="q" name="q" type="search" autocomplete="off" placeholder="키워드로 찾기 · 예: 벚꽃축제, 계단" value="' + esc(q || '') + '" data-testid="search-input" data-demo-keyword="벚꽃|축제">' +
      '<button class="btn btn-primary" type="submit" data-testid="search-submit">찾기</button></form>';
  }
  function wireSearch(root, cat) {
    var f = $('[data-search-form]', root); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('#q', f).value.trim();
      location.hash = '#/search?q=' + encodeURIComponent(q) + (cat ? '&cat=' + cat : '');
    });
  }
  function kwChip(k, testid) { return '<a class="chip kw" href="#/search?q=' + encodeURIComponent(k) + '"' + (testid ? ' data-testid="' + testid + '"' : '') + '>' + esc(k) + '</a>'; }

  // ── 아카이브 첫 화면 ──
  // 순서(PLAN §6): 예시 안내 → 검색창 + 많이 찾는 키워드 → 카테고리 6칸 → 새로 올라온 사진 → 다른 사진 → 촬영 요청.
  // 1분 둘러보기는 홈에서만, 글 흐름 안(검색창 오른쪽)에 둔다. 사진 · 버튼 위에 뜨지 않는다. 닫으면 작은 버튼으로 접힌다.
  var TOUR_STEPS = [
    { href: '#/admin/storage', label: '50TB 월 비용' },
    { href: '#/search?q=' + encodeURIComponent('벚꽃축제'), label: '키워드로 찾아 원본 받기' },
    { href: '#/request', label: '촬영 요청 → 일괄 취합' },
    { href: '#/admin/upload', label: '폴더째 올리기' }
  ];
  function tourHtml() {
    if (Store.tourClosed()) return '<div class="tour-slot"><button class="btn btn-quiet tour-open" type="button" data-tour-open aria-expanded="false">1분 둘러보기 펼치기</button></div>';
    return '<div class="tour-slot"><aside class="tour tour-inline" data-testid="tour" aria-labelledby="tour-h">' +
      '<div class="tour-head"><b id="tour-h">1분 둘러보기</b><button class="btn btn-quiet" type="button" aria-label="둘러보기 접기" data-testid="tour-close">접기</button></div>' +
      '<ol>' + TOUR_STEPS.map(function (t, i) { return '<li data-testid="tour-step" data-step="' + (i + 1) + '"><a href="' + t.href + '">' + esc(t.label) + '</a></li>'; }).join('') + '</ol></aside></div>';
  }
  function wireTour(app) {
    var close = $('[data-testid="tour-close"]', app), open = $('[data-tour-open]', app);
    var swap = function (focusSel) {
      var slot = $('.tour-slot', app), tmp = document.createElement('div'); tmp.innerHTML = tourHtml();
      slot.replaceWith(tmp.firstChild); wireTour(app);
      var f = $(focusSel, app); if (f) f.focus();
    };
    if (close) close.addEventListener('click', function () { Store.closeTour(); swap('[data-tour-open]'); });
    if (open) open.addEventListener('click', function () { Store.openTour(); swap('[data-testid="tour-close"]'); });
  }
  function home(app) {
    var all = Store.photos();
    ctx.list = all.map(function (p) { return p.id; });
    var featured = all.slice(0, 3), rest = all.slice(3);
    var counts = {}; all.forEach(function (p) { counts[p.cat] = (counts[p.cat] || 0) + 1; });
    // 카테고리 대표 사진: 그 카테고리에서 가장 많이 받은 예시 사진
    var covers = {}; SEED_PHOTOS.slice().sort(function (a, b) { return b.downloads - a.downloads; }).forEach(function (p) { if (!covers[p.cat]) covers[p.cat] = p; });
    var inner =
      '<section class="arch-hero" aria-labelledby="arch-h"><div class="wrap hero-grid">' +
        '<div class="hero-main">' +
          '<p class="crumb"><span>홈</span><span aria-hidden="true">›</span><span>아카이브</span></p>' +
          '<p class="sample-note" data-testid="home-sample-note">카테고리와 사진은 예시입니다. 귀사 사진과 분류로 바꿉니다.</p>' +
          '<h1 id="arch-h" tabindex="-1">사진 아카이브 <span class="h-count amt">' + all.length + '장</span></h1>' +
          searchForm('', true) +
          '<div class="kw-row"><span class="kw-label">많이 찾는 키워드</span><div class="chips">' + POPULAR.map(function (k) { return kwChip(k, 'popular-keyword'); }).join('') + '</div></div>' +
        '</div>' +
        '<nav class="cat-strip" aria-label="카테고리">' + CATEGORIES.map(function (c) {
          var cv = covers[c.id];
          var img = cv ? '<img ' + UI.seedImg(cv, '5em') + ' alt="" width="' + cv.tw + '" height="' + cv.th + '" decoding="async">' : '<span class="ph" aria-hidden="true"></span>';
          return '<a class="cat-card" href="#/search?q=&cat=' + c.id + '" data-testid="category-card" data-cat="' + c.id + '">' + img + '<span class="cat-n"><b>' + c.name + '</b><span class="n amt">' + (counts[c.id] || 0) + '장</span></span></a>';
        }).join('') + '</nav>' +
        tourHtml() +
      '</div></section>' +
      '<section class="wrap feature" aria-labelledby="feat-h">' +
        '<div class="sec-row"><h2 id="feat-h">새로 올라온 사진</h2><a class="more" href="#/search?q=">전체 ' + all.length + '장 보기 →</a></div>' +
        '<div class="frow">' + featured.map(function (p, i) { return UI.photoCard(p, { cls: 'fcard', eager: true, high: i === 0, sizes: '(max-width: 30em) 100vw, 40vw' }); }).join('') + '</div>' +
      '</section>' +
      (rest.length ? '<section class="wrap" aria-labelledby="grid-h"><div class="sec-row"><h2 id="grid-h">아카이브의 다른 사진</h2><span class="sample-note">최근 등록 순</span></div>' +
        '<div class="pgrid">' + rest.map(function (p) { return UI.photoCard(p); }).join('') + '</div></section>' : '') +
      '<section class="wrap"><div class="ask"><div><h2>찾는 사진이 없나요?</h2><p>날짜와 장소를 적어 촬영을 요청하면 담당자가 일정을 잡아 연락드립니다.</p></div><a class="btn btn-secondary btn-lg" href="#/request">촬영 요청하기</a></div></section>';
    app.innerHTML = UI.siteShell('archive', inner);
    wireSearch(app); wireTour(app); UI.hydrate(app);
  }

  // ── 검색 결과 ──
  function search(app, q, cat, sort) {
    sort = sort === 'popular' ? 'popular' : 'new';
    var list = UI.search(q, cat, sort);
    ctx.list = list.map(function (p) { return p.id; });
    var base = UI.search(q, '', sort), counts = {};
    base.forEach(function (p) { counts[p.cat] = (counts[p.cat] || 0) + 1; });
    var ws = UI.words(q);
    var link = function (qq, cc, ss) { return '#/search?q=' + encodeURIComponent(qq) + (cc ? '&cat=' + cc : '') + (ss && ss !== 'new' ? '&sort=' + ss : ''); };
    var chipsActive = ws.map(function (w, i) {
      var rest = ws.filter(function (_, j) { return j !== i; }).join(' ');
      return '<a class="chip rm" href="' + link(rest, cat, sort) + '" data-testid="search-chip" aria-label="키워드 ' + esc(w) + ' 빼기">' + esc(w) + '<span class="x" aria-hidden="true">×</span></a>';
    }).join('');
    var catChips = CATEGORIES.map(function (c) {
      var n = counts[c.id] || 0, on = cat === c.id;
      if (!n && !on) return '<button type="button" class="chip" aria-pressed="false" aria-disabled="true" data-testid="category-chip" data-cat="' + c.id + '">' + c.name + ' <span class="n">0</span></button>';
      return '<button type="button" class="chip" data-go="' + link(q, on ? '' : c.id, sort) + '" aria-pressed="' + on + '" data-testid="category-chip" data-cat="' + c.id + '">' + c.name + ' <span class="n">' + n + '</span></button>';
    }).join('');
    var title = ws.length ? '「' + esc(q.trim()) + '」 검색 결과' : (cat ? UI.catName(cat) + ' 사진' : '모든 사진');
    var body;
    if (list.length) body = '<div class="pgrid">' + list.map(function (p) { return UI.photoCard(p); }).join('') + '</div>';
    else body = '<div class="empty" data-testid="search-empty" role="status"><span class="glyph" aria-hidden="true">⌕</span>' +
      '<p class="big">「' + esc(q.trim() || UI.catName(cat)) + '」' + (cat && ws.length ? ' · ' + UI.catName(cat) : '') + ' 사진이 없어요</p>' +
      '<p>띄어쓰기는 상관없어요. 비슷한 키워드로 찾아 보거나, 촬영을 요청해 주세요.</p>' +
      '<div class="chips center">' + UI.similar(q).map(function (k) { return kwChip(k); }).join('') + '</div>' +
      '<a class="btn btn-primary" href="#/request?place=' + encodeURIComponent(q.trim()) + '" data-testid="empty-request">이 사진 촬영 요청하기</a></div>';
    var inner =
      '<section class="arch-hero compact"><div class="wrap">' +
        '<p class="crumb"><a href="#/">아카이브</a><span aria-hidden="true">›</span><span>검색</span></p>' +
        searchForm(q, false) +
      '</div></section>' +
      '<section class="wrap results" aria-labelledby="res-h">' +
        '<h1 id="res-h" class="res-title" tabindex="-1">' + title + '</h1>' +
        (ws.length ? '<div class="chips active-row"><span class="kw-label">적용한 키워드</span>' + chipsActive + (ws.length > 1 ? '<a class="btn btn-quiet" href="' + link('', cat, sort) + '">모두 지우기</a>' : '') + '</div>' : '') +
        '<div class="chips cat-row" role="group" aria-label="카테고리로 좁히기">' + catChips + '</div>' +
        '<div class="result-bar"><p class="count" aria-live="polite"><span class="amt" data-testid="result-count">' + list.length + '장</span>' + (ws.length ? '<span class="count-note"> · 띄어쓰기 없이 찾아도 같은 결과</span>' : '') + '</p>' +
          '<label class="sort"><span>정렬</span><select class="select" data-testid="search-sort"><option value="new"' + (sort === 'new' ? ' selected' : '') + '>최신 등록</option><option value="popular"' + (sort === 'popular' ? ' selected' : '') + '>많이 받은</option></select></label></div>' +
        body +
      '</section>';
    app.innerHTML = UI.siteShell('archive', inner);
    wireSearch(app, cat);
    $$('.cat-row [data-go]', app).forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('aria-disabled') !== 'true') location.hash = b.getAttribute('data-go'); }); });
    $('[data-testid="search-sort"]', app).addEventListener('change', function (e) { location.hash = link(q, cat, e.target.value); });
    UI.hydrate(app);
  }

  // ── 사진 상세 ──
  var blobCache = {};
  // 원본 = 올린 파일 또는 예시 사진의 원본 파일 그대로. 웹용 = 원본에서 긴 변 1600px로 만든 JPEG
  // (처음 받은 예시 8장은 원본이 긴 변 1200px이라 웹용을 그 2/3인 800px로 만든다)
  function dims(p) { return { ow: p.w, oh: p.h }; }
  function webDims(p, d) {
    var long = Math.max(d.ow, d.oh), L = long > 1600 ? 1600 : Math.round(long * 2 / 3);
    return d.ow >= d.oh ? { w: L, h: Math.round(L * d.oh / d.ow) } : { w: Math.round(L * d.ow / d.oh), h: L };
  }
  function mb(bytes) { return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(bytes / 1024)) + 'KB'; }
  function loadImg(src) { return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; }); }
  // maxBytes: 웹용이 원본보다 무거워지지 않게 품질을 낮춰 가며 만든다
  function render(src, w, h, maxBytes) {
    return loadImg(src).then(function (img) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
      var enc = function (q) { return new Promise(function (res) { c.toBlob(function (b) { res(b); }, 'image/jpeg', q); }); };
      var tryQ = function (q) { return enc(q).then(function (b) { return (!maxBytes || !b || b.size < maxBytes || q <= 0.6) ? b : tryQ(Math.round((q - 0.08) * 100) / 100); }); };
      return tryQ(0.86);
    });
  }
  function makeBlob(p, kind) {
    var key = p.id + ':' + kind; if (blobCache[key]) return Promise.resolve(blobCache[key]);
    var wd = webDims(p, dims(p));
    var job;
    if (p.uploaded) {
      job = Store.getFile(p.id).then(function (rec) {
        if (!rec) return null;
        if (kind === 'original') return rec.orig;
        if (p.pending) return null;
        var u = URL.createObjectURL(rec.orig);
        return render(u, wd.w, wd.h, p.size * 0.8).then(function (b) { URL.revokeObjectURL(u); return b; });
      });
    } else if (kind === 'original') job = fetch(p.file).then(function (r) { if (!r.ok) throw new Error('원본 없음'); return r.blob(); });
    else job = render(p.file, wd.w, wd.h, p.origBytes * 0.8);
    return job.then(function (b) { if (b) blobCache[key] = b; return b; });
  }
  function fileName(p, kind) {
    if (kind === 'original' && p.uploaded) return p.name;
    var base = p.name ? p.name.replace(/\.[^.]+$/, '') : p.title.replace(/[\s·]+/g, '_');
    return base + (kind === 'web' ? '_웹용.jpg' : '_원본.jpg');
  }

  function detail(app, id) {
    var p = Store.photo(id);
    if (!p) { app.innerHTML = UI.siteShell('archive', '<section class="wrap"><div class="empty"><h1 class="big" tabindex="-1">사진을 찾지 못했어요</h1><a class="btn btn-secondary" href="#/">아카이브로</a></div></section>'); return; }
    if (ctx.list.indexOf(id) < 0) ctx.list = Store.photos().map(function (x) { return x.id; });
    var list = ctx.list;
    var idx = list.indexOf(id), prev = list[(idx - 1 + list.length) % list.length], next = list[(idx + 1) % list.length];
    var d = dims(p), wd = webDims(p, d);
    var narrow = window.innerWidth < 600;
    var webOk = !p.pending;
    var webChecked = webOk && narrow;
    var origChecked = !webChecked;
    var alt = esc(p.title + ', ' + (p.place || UI.catName(p.cat)));
    // 사진 자리는 원본 비율로 먼저 잡는다(.stage 의 --ar). 사진이 늦게 떠도 아래 받기 묶음이 밀리지 않는다
    var stage = p.pending
      ? '<div class="stage pending-stage" style="--ar: 1.3333"><span class="ph is-pending" data-testid="photo-large" role="img" aria-label="' + esc(p.title) + ' 미리보기 준비 중">미리보기 준비 중 · ' + esc((p.type || '').toUpperCase() || '원본') + '<br>실제 시스템에서는 서버가 원본에서 미리보기를 만듭니다</span></div>'
      : '<div class="stage" style="--ar: ' + UI.ar(p) + '"><img ' + (p.uploaded ? 'data-photo="' + esc(p.id) + '"' : 'src="' + esc(p.preview) + '" srcset="' + esc(p.preview) + ' ' + p.pw + 'w, ' + esc(p.file) + ' ' + p.w + 'w" sizes="(max-width: 56em) 100vw, 60vw"') + ' alt="' + alt + '" width="' + p.w + '" height="' + p.h + '" fetchpriority="high" data-testid="photo-large"></div>';
    var origSize = p.uploaded ? mb(p.size) : mb(p.origBytes);
    var webSize = '<span data-size="web">' + (!webOk ? '미리보기 준비 후' : '용량 계산 중') + '</span>';
    var origNote = p.uploaded ? '' : (Math.max(p.w, p.h) >= 2400 ? ' 시제품의 원본은 예시 사진 파일(긴 변 2400px) 그대로입니다.' : ' 이 예시 사진은 원본이 긴 변 ' + Math.max(p.w, p.h) + 'px이라 웹용을 ' + Math.max(wd.w, wd.h) + 'px로 만듭니다. 실제 시스템의 웹용은 긴 변 1600px입니다.');
    var inner =
      '<section class="wrap detail-wrap">' +
        '<p class="crumb"><a class="crumb-link" href="#/">아카이브</a><span aria-hidden="true">›</span><a class="crumb-link" href="#/search?q=&cat=' + p.cat + '">' + UI.catName(p.cat) + '</a><span aria-hidden="true">›</span><span>사진</span></p>' +
        '<div class="detail">' +
          '<figure class="photo">' + stage + '</figure>' +
          '<div class="info">' +
            '<h1 class="d-title" tabindex="-1">' + esc(p.title) + '</h1>' +
            '<fieldset class="dl"><legend>받을 크기</legend>' +
              '<label class="opt' + (webOk ? '' : ' is-off') + '" data-testid="download-web"><input type="radio" name="dl" value="web"' + (webChecked ? ' checked' : '') + (webOk ? '' : ' disabled') + '><span class="name">웹용</span><span class="use">보도자료 · 게시물 · 휴대폰</span><span class="size"><span class="amt">' + wd.w + '×' + wd.h + '</span> · ' + webSize + '</span></label>' +
              '<label class="opt" data-testid="download-original"><input type="radio" name="dl" value="original"' + (origChecked ? ' checked' : '') + '><span class="name">원본</span><span class="use">인쇄 · 편집용</span><span class="size"><span class="amt">' + d.ow + '×' + d.oh + '</span> · ' + origSize + '</span></label>' +
            '</fieldset>' +
            '<button class="btn btn-primary btn-lg btn-block" type="button" data-testid="download-btn">' + (webChecked ? '웹용 받기' : '원본 받기') + '</button>' +
            '<p class="dl-note" data-testid="download-note"><span aria-hidden="true">ⓘ</span><span>원본은 누를 때마다 10분 동안만 열리는 주소로 받습니다. 휴대폰에서는 웹용이 먼저 골라져 있어요.' + origNote + '</span></p>' +
            '<dl class="meta">' +
              '<dt>촬영일</dt><dd>' + UI.dot(p.date) + (p.uploaded ? '' : ' (예시)') + '</dd>' +
              '<dt>장소</dt><dd>' + esc(p.place || '적지 않음') + (p.uploaded ? '' : ' (예시)') + '</dd>' +
              '<dt>촬영자</dt><dd data-testid="photo-credit">' + esc(p.credit || '적지 않음') + (p.uploaded ? '' : ' (예시)') + '</dd>' +
              '<dt>카테고리</dt><dd><a class="chip" href="#/search?q=&cat=' + p.cat + '">' + UI.catName(p.cat) + '</a></dd>' +
            '</dl>' +
            '<div class="tags" aria-label="키워드">' + (p.keywords || []).map(function (k) { return '<a class="tag" href="#/search?q=' + encodeURIComponent(k) + '" data-testid="photo-tag">' + esc(k) + '</a>'; }).join('') + '</div>' +
            (p.srcUrl ? '<p class="src-note">예시 사진 출처: <a class="link-touch" href="' + esc(p.srcUrl) + '" rel="noopener" target="_blank">' + esc(p.src) + ' · Wikimedia Commons</a> · CC0 · <a class="link-touch" href="#/credits">전체 출처</a></p>' : '') +
          '</div>' +
          '<nav class="pnav" aria-label="이전 · 다음 사진"><a class="btn btn-secondary" href="#/photo/' + esc(prev) + '" data-testid="photo-prev">← 이전</a><span class="sample-note amt">' + (idx + 1) + ' / ' + list.length + '</span><a class="btn btn-secondary" href="#/photo/' + esc(next) + '" data-testid="photo-next">다음 →</a></nav>' +
        '</div>' +
      '</section>';
    app.innerHTML = UI.siteShell('archive', inner);
    UI.hydrate(app);
    var btn = $('[data-testid="download-btn"]', app);
    var kind = function () { var r = $('input[name="dl"]:checked', app); return r ? r.value : 'original'; };
    $$('input[name="dl"]', app).forEach(function (r) { r.addEventListener('change', function () { btn.disabled = false; btn.classList.add('btn-primary'); btn.classList.remove('btn-secondary'); btn.innerHTML = kind() === 'web' ? '웹용 받기' : '원본 받기'; }); });
    // 웹용 용량: 만든 파일의 실제 용량
    if (webOk) makeBlob(p, 'web').then(function (b) { var s = $('[data-size="web"]', app); if (s && b) s.textContent = mb(b.size); }, function () { });
    btn.addEventListener('click', function () {
      var k = kind();
      btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      btn.innerHTML = '<span class="spin" aria-hidden="true"></span>' + (k === 'original' ? '원본 주소 여는 중' : '웹용 파일 만드는 중');
      makeBlob(p, k).then(function (b) {
        if (!b) throw new Error('no file');
        var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName(p, k);
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
        Store.addDownload(p.id);
        btn.disabled = false; btn.removeAttribute('aria-busy'); btn.classList.remove('btn-primary'); btn.classList.add('btn-secondary');
        btn.innerHTML = '✓ ' + (k === 'web' ? '웹용' : '원본') + '을 받았어요 · 다시 받기';
        UI.toast('<b>' + esc(a.download) + '</b> · ' + mb(b.size));
      }).catch(function () {
        btn.disabled = false; btn.removeAttribute('aria-busy');
        btn.innerHTML = '받지 못했어요 · 다시 받기';
      });
    });
  }

  // 숫자만 적은 휴대폰 · 지역 번호는 하이픈을 넣어 저장 (앞자리 0은 그대로)
  function tel(v) {
    var d = v.replace(/\D/g, '');
    if (/^01\d{8,9}$/.test(d)) return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
    if (/^02\d{7,8}$/.test(d)) return '02-' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
    if (/^0\d{9,10}$/.test(d)) return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
    return v;
  }

  // ── 촬영 요청서 ──
  function today() { var d = new Date(), z = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  var CUTS_MAX = 500;
  function request(app, prefill) {
    var inner =
      '<section class="arch-hero compact"><div class="wrap"><p class="crumb"><span>홈</span><span aria-hidden="true">›</span><span>촬영 요청</span></p><h1 tabindex="-1">촬영 요청</h1><p class="lede">한 번에 적어 내면 접수 번호를 드립니다. 일정이 정해지면 적어 주신 연락처로 알려 드려요.</p></div></section>' +
      '<section class="wrap req-wrap" data-size="form">' +
        '<div class="req-main">' +
          '<form class="req-form" novalidate data-req-form>' +
            '<fieldset class="group"><legend><span class="no">1</span>언제</legend><div class="pair">' +
              '<div class="field"><label for="r-date">희망일 <span class="req">필수</span></label><input class="input num" id="r-date" type="date" min="' + today() + '" data-testid="req-date" required></div>' +
              '<div class="field"><label for="r-time">시간 <span class="req">필수</span></label><input class="input num" id="r-time" type="time" data-testid="req-time" required></div>' +
            '</div></fieldset>' +
            '<fieldset class="group"><legend><span class="no">2</span>어디서</legend>' +
              '<div class="field"><label for="r-place">장소 <span class="req">필수</span></label><input class="input" id="r-place" placeholder="예: 본관 1층 로비" value="' + esc(prefill || '') + '" data-testid="req-place" required></div>' +
            '</fieldset>' +
            '<fieldset class="group"><legend><span class="no">3</span>무엇을</legend><div class="pair">' +
              '<div class="field"><label for="r-purpose">목적 <span class="req">필수</span></label><select class="select" id="r-purpose" data-testid="req-purpose" required><option value="">고르세요</option><option>행사 기록</option><option>보도자료</option><option>홈페이지 게시</option><option>기타</option></select></div>' +
              '<div class="field"><label for="r-cuts">필요한 컷 수 <span class="opt-tag">선택</span></label><div class="unit"><input class="input num" id="r-cuts" type="number" min="1" max="' + CUTS_MAX + '" step="1" inputmode="numeric" data-testid="req-cuts"><span>컷</span></div></div>' +
            '</div>' +
              '<div class="field"><label for="r-memo">메모 <span class="opt-tag">선택</span></label><textarea class="input" id="r-memo" placeholder="꼭 찍어야 하는 장면이 있으면 적어 주세요." data-testid="req-memo"></textarea><p class="help">예: 개회사 · 단체 사진 · 부스 전경</p></div>' +
            '</fieldset>' +
            '<fieldset class="group"><legend><span class="no">4</span>누가 <span class="sub">연락드릴 분</span></legend><div class="pair">' +
              '<div class="field"><label for="r-name">이름 <span class="req">필수</span></label><input class="input" id="r-name" autocomplete="name" data-testid="req-name" required></div>' +
              '<div class="field"><label for="r-org">소속 <span class="opt-tag">선택</span></label><input class="input" id="r-org" autocomplete="organization" data-testid="req-org"></div>' +
            '</div>' +
              '<div class="field"><label for="r-contact">연락처 <span class="req">필수</span></label><input class="input tel" id="r-contact" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" data-testid="req-contact" required></div>' +
            '</fieldset>' +
            '<fieldset class="group"><legend><span class="no">5</span>동의</legend>' +
              '<div class="consent" id="consent-box">' +
                '<label class="check" for="r-consent"><input type="checkbox" id="r-consent" data-testid="req-consent"><span class="consent-text"><span><b>개인정보 수집 · 이용에 동의합니다</b> <span class="req">필수</span></span>' +
                '<dl><dt>항목</dt><dd>이름, 소속, 연락처</dd><dt>목적</dt><dd>촬영 일정 연락</dd><dt>보관</dt><dd>촬영 완료 후 1년</dd></dl></span></label>' +
                '<a class="link-touch" href="#/request" data-testid="privacy-link" data-privacy>개인정보처리방침 보기</a>' +
              '</div>' +
            '</fieldset>' +
            '<button class="btn btn-primary btn-lg btn-block" type="submit" data-testid="req-submit">접수하기</button>' +
          '</form>' +
        '</div>' +
        '<aside class="req-side" aria-label="접수 뒤 진행">' +
          '<h2>접수 뒤에는</h2>' +
          '<ol class="steps">' + STATUSES.slice(0, 4).map(function (s) { return '<li><span class="status st-' + s.id + '">' + s.name + '</span></li>'; }).join('') + '</ol>' +
          '<p class="help">담당자가 요청서를 모아 한 번에 검토합니다. 진행 상황은 접수 번호로 문의할 수 있어요.</p>' +
        '</aside>' +
      '</section>';
    app.innerHTML = UI.siteShell('request', inner);
    var form = $('[data-req-form]', app);
    $('[data-privacy]', app).addEventListener('click', function (e) { e.preventDefault(); UI.toast('개인정보처리방침 링크 자리입니다. 본문은 귀사가 정한 방침으로 연결합니다.'); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      $$('.field-error', form).forEach(function (x) { x.remove(); });
      $$('[aria-invalid]', form).forEach(function (x) { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); });
      $('#consent-box').classList.remove('is-invalid');
      var need = [['r-date', '희망일을 골라 주세요.'], ['r-time', '시간을 골라 주세요.'], ['r-place', '장소를 적어 주세요. 건물과 층이면 충분합니다.'], ['r-purpose', '목적을 골라 주세요.'], ['r-name', '이름을 적어 주세요.'], ['r-contact', '연락받을 번호를 적어 주세요.']];
      var first = null;
      var err = function (el, msg, after) {
        var p = document.createElement('p'); p.className = 'field-error'; p.id = 'e-' + el.id; p.setAttribute('data-testid', 'field-error'); p.textContent = msg;
        (after || el.closest('.field')).appendChild(p);
        el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', p.id);
        if (!first) first = el;
      };
      need.forEach(function (n) { var el = $('#' + n[0], form); if (!el.value.trim() && !(el.validity && el.validity.badInput)) err(el, n[1]); });
      // 희망일: 오늘 이후만 (달력의 min 은 직접 입력 · 붙여넣기를 막지 못하므로 여기서 다시 본다)
      var dt = $('#r-date', form);
      if (dt.validity.badInput) err(dt, '날짜를 달력에서 골라 주세요.');
      else if (dt.value && dt.value < today()) err(dt, '지난 날짜예요. 오늘(' + UI.dot(today()) + ') 이후로 골라 주세요.');
      // 컷 수(선택): 적었다면 1~500 사이의 정수
      var cu = $('#r-cuts', form), cv = cu.value.trim();
      if (cu.validity.badInput || (cv && !(/^\d+$/.test(cv) && +cv >= 1 && +cv <= CUTS_MAX))) err(cu, '컷 수는 1에서 ' + CUTS_MAX + ' 사이 숫자로 적어 주세요. 정하지 않았으면 비워 두세요.');
      var c = $('#r-contact', form);
      if (c.value.trim() && c.value.replace(/\D/g, '').length < 9) err(c, '번호를 끝까지 적어 주세요. 예: 010-0000-0000');
      var cs = $('#r-consent', form);
      if (!cs.checked) { $('#consent-box').classList.add('is-invalid'); err(cs, '동의해야 접수할 수 있어요. 위 상자를 눌러 주세요.', $('#consent-box').parentNode); }
      if (first) { ($('[aria-invalid="true"]', form) || first).focus(); return; }
      var r = {
        no: Store.nextReqNo(), status: 'received',
        date: $('#r-date').value, time: $('#r-time').value, place: $('#r-place').value.trim(), purpose: $('#r-purpose').value,
        cuts: $('#r-cuts').value, memo: $('#r-memo').value.trim(), name: $('#r-name').value.trim(), org: $('#r-org').value.trim(), contact: tel(c.value.trim()),
        created: (function (d) { var z = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); })(new Date())
      };
      Store.addRequest(r);
      var main = $('.req-main', app);
      main.innerHTML = '<div class="receipt" role="status" data-testid="req-receipt" tabindex="-1"><span class="label">접수되었습니다</span><span class="no">' + esc(r.no) + '</span>' +
        '<p>이 번호로 진행 상황을 문의할 수 있어요. 일정이 정해지면 ' + esc(r.contact) + '로 알려 드립니다.</p>' +
        '<div class="row center"><button class="btn btn-secondary" type="button" data-copy>번호 복사</button><a class="btn btn-quiet" href="#/" >아카이브로</a><button class="btn btn-quiet" type="button" data-again>새 요청 쓰기</button></div></div>';
      var badge = $('[data-testid="admin-new-count"]', app); var n = Store.newCount();
      if (badge) { badge.textContent = n; badge.setAttribute('aria-label', '새 요청 ' + n + '건'); badge.classList.toggle('is-zero', !n); }
      $('.receipt', main).focus();
      $('[data-copy]', main).onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(r.no) : Promise.reject()).then(function () { UI.toast('접수 번호 <b class="amt">' + esc(r.no) + '</b>를 복사했어요'); }, function () { UI.toast('접수 번호: <b class="amt">' + esc(r.no) + '</b>'); }); };
      $('[data-again]', main).onclick = function () { request(app); };
    });
  }

  // ── 예시 사진 출처 (CREDITS.md 와 같은 내용, photos/manifest.json 에서 만든 SEED_PHOTOS) ──
  function credits(app) {
    var rows = SEED_PHOTOS.slice().sort(function (a, b) { return a.id < b.id ? -1 : 1; }).map(function (p) {
      return '<li class="cred"><a class="cred-thumb" href="#/photo/' + esc(p.id) + '" aria-label="' + esc(p.title) + ' 보기"><img src="' + esc(p.thumb) + '" alt="" width="' + p.tw + '" height="' + p.th + '" loading="lazy" decoding="async" style="--ar: ' + UI.ar(p) + '"></a>' +
        '<div class="cred-body"><b>' + esc(p.file.replace('photos/', '')) + '</b><span>' + esc(p.subject) + '</span>' +
        '<span class="cred-sub">만든 사람 ' + esc(p.src) + ' · ' + esc(p.license) + ' · 시제품 제목(예시) ' + esc(p.title) + '</span>' +
        '<a class="link-touch" href="' + esc(p.srcUrl) + '" rel="noopener" target="_blank">Wikimedia Commons 원본</a></div></li>';
    }).join('');
    var inner =
      '<section class="arch-hero compact"><div class="wrap"><p class="crumb"><a class="crumb-link" href="#/">아카이브</a><span aria-hidden="true">›</span><span>예시 사진 출처</span></p>' +
        '<h1 tabindex="-1">예시 사진 출처 · 라이선스</h1>' +
        '<p class="lede">이 시제품의 사진 ' + SEED_PHOTOS.length + '장은 모두 Wikimedia Commons에서 CC0(퍼블릭 도메인 기증)로 표시된 파일입니다. 화면의 제목 · 장소 · 촬영일 · 촬영자는 예시로 붙인 값이며, 사진의 실제 내용은 아래 「원본 내용」 칸에 적었습니다.</p>' +
        '<p><a class="link-touch" href="CREDITS.md">CREDITS.md 원문</a> · <a class="link-touch" href="photos/manifest.json">manifest.json</a></p>' +
      '</div></section>' +
      '<section class="wrap"><ol class="cred-list">' + rows + '</ol></section>';
    app.innerHTML = UI.siteShell('archive', inner);
  }

  return { home: home, search: search, detail: detail, request: request, credits: credits };
})();
