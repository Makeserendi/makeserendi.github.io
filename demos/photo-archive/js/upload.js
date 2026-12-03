/* 관리자 · 사진 올리기: 폴더째 / 여러 장, 폴더 이름 → 키워드 후보, 촬영일은 사진 파일 정보(EXIF), 내용 지문으로 중복 거르기 */
var Upload = (function () {
  var esc = UI.esc, $ = UI.$, $$ = UI.$$;
  var items = [];      // 올릴 목록
  var seedHashes = null;
  var lastDone = null;

  // ── 내용 지문 ──
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  function fnv(buf) { var a = new Uint8Array(buf), h = 0x811c9dc5; for (var i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619) >>> 0; } return 'f' + h.toString(16) + '-' + a.length; }
  function digest(buf) {
    if (window.crypto && crypto.subtle && window.isSecureContext) return crypto.subtle.digest('SHA-256', buf).then(hex, function () { return fnv(buf); });
    return Promise.resolve(fnv(buf));
  }
  // 예시 사진의 내용 지문: SHA-256 을 쓸 수 있으면 manifest 에 적어 둔 값, 아니면 파일을 받아 직접 잰다
  function seeds() {
    if (seedHashes) return seedHashes;
    if (window.crypto && crypto.subtle && window.isSecureContext) {
      var m = {}; SEED_PHOTOS.forEach(function (p) { m[p.sha256] = p.title; });
      seedHashes = Promise.resolve(m); return seedHashes;
    }
    seedHashes = Promise.all(SEED_PHOTOS.map(function (p) {
      return fetch(p.file).then(function (r) { return r.arrayBuffer(); }).then(digest).then(function (h) { return [h, p.title]; }, function () { return null; });
    })).then(function (list) { var m = {}; list.forEach(function (x) { if (x) m[x[0]] = x[1]; }); return m; });
    return seedHashes;
  }

  // ── 촬영일: JPEG EXIF DateTimeOriginal(0x9003) 또는 DateTime(0x0132) ──
  function exifDate(buf) {
    try {
      var v = new DataView(buf); if (v.getUint16(0) !== 0xFFD8) return '';
      var o = 2;
      while (o < v.byteLength - 4) {
        var m = v.getUint16(o), len = v.getUint16(o + 2);
        if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
          var t = o + 10, le = v.getUint16(t) === 0x4949;
          var u16 = function (p) { return v.getUint16(p, le); }, u32 = function (p) { return v.getUint32(p, le); };
          var str = function (p, n) { var s = ''; for (var i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(p + i)); return s; };
          var found = { dt: '', orig: '' };
          var walk = function (ifd) {
            var n = u16(t + ifd);
            for (var i = 0; i < n; i++) {
              var e = t + ifd + 2 + i * 12, tag = u16(e);
              if (tag === 0x0132) found.dt = str(t + u32(e + 8), 20);
              if (tag === 0x9003) found.orig = str(t + u32(e + 8), 20);
              if (tag === 0x8769) walk(u32(e + 8));
            }
          };
          walk(u32(t + 4));
          var d = found.orig || found.dt; var mm = d && d.match(/^(\d{4}):(\d{2}):(\d{2})/);
          return mm ? mm[1] + '-' + mm[2] + '-' + mm[3] : '';
        }
        if ((m & 0xFF00) !== 0xFF00) break;
        o += 2 + len;
      }
    } catch (e) { }
    return '';
  }

  // ── 미리보기(긴 변 800px). 브라우저가 못 여는 파일(HEIC · RAW)은 null ──
  function preview(file) {
    return new Promise(function (res) {
      var u = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var W = img.naturalWidth, H = img.naturalHeight, L = Math.max(W, H), k = L > 800 ? 800 / L : 1;
        var c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) { URL.revokeObjectURL(u); res({ w: W, h: H, blob: b }); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(u); res(null); };
      img.src = u;
    });
  }

  function guessCat(segs) {
    for (var i = 0; i < segs.length; i++) { var c = CATEGORIES.filter(function (x) { return segs[i].indexOf(x.name) >= 0; })[0]; if (c) return c.id; }
    return '';
  }

  function addFiles(list) {
    list = list.filter(function (x) { return x.file && x.file.size >= 0; });
    if (!list.length) return;
    lastDone = null;
    var known = {};
    Store.uploaded().forEach(function (p) { if (p.hash) known[p.hash] = p.title; });
    seeds().then(function (sh) {
      Object.keys(sh).forEach(function (k) { known[k] = sh[k]; });
      var chain = Promise.resolve();
      list.forEach(function (x) {
        chain = chain.then(function () {
          return x.file.arrayBuffer().then(function (buf) {
            return Promise.all([digest(buf), preview(x.file)]).then(function (r) {
              var hash = r[0], pv = r[1];
              var segs = (x.path || '').split('/').filter(Boolean);
              var inBatch = items.filter(function (it) { return it.hash === hash; })[0];
              var it = {
                key: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                file: x.file, name: x.file.name, size: x.file.size, hash: hash,
                ext: (x.file.name.split('.').pop() || '').toLowerCase(),
                pending: !pv, w: pv ? pv.w : 0, h: pv ? pv.h : 0, preview: pv ? pv.blob : null,
                url: pv ? URL.createObjectURL(pv.blob) : '',
                date: exifDate(buf), folder: segs, fromFolder: segs.length > 0,
                keywords: segs.join(', '),
                cat: guessCat(segs) || ($('#up-list') && $('#up-list').dataset.cat) || 'event',
                dup: known[hash] ? '이미 있는 사진 「' + known[hash] + '」' : inBatch ? '이번 목록에 같은 파일이 있어요' : ''
              };
              items.push(it);
            });
          });
        });
      });
      return chain;
    }).then(draw);
  }

  // 끌어 놓은 폴더 읽기
  function readEntry(entry, path) {
    return new Promise(function (res) {
      if (entry.isFile) entry.file(function (f) { res([{ file: f, path: path }]); }, function () { res([]); });
      else if (entry.isDirectory) {
        var r = entry.createReader(), all = [];
        var next = function () {
          r.readEntries(function (ents) {
            if (!ents.length) { Promise.all(all).then(function (x) { res([].concat.apply([], x)); }); return; }
            ents.forEach(function (e) { all.push(readEntry(e, path + entry.name + '/')); }); next();
          }, function () { res([]); });
        };
        next();
      } else res([]);
    });
  }
  function dirOf(f) { var p = f.webkitRelativePath || ''; return p.indexOf('/') >= 0 ? p.slice(0, p.lastIndexOf('/')) : ''; }

  function page(app) {
    items.forEach(function (it) { if (it.url) URL.revokeObjectURL(it.url); });
    items = []; lastDone = null;
    app.innerHTML = UI.adminShell('upload',
      '<div class="cms-head"><div><h1 tabindex="-1">사진 올리기</h1><p class="help">폴더째 올리면 폴더 이름이 카테고리 · 키워드 후보로 채워집니다. 같은 사진은 걸러 냅니다.</p></div></div>' +
      '<div class="stack" data-size="form">' +
        '<div class="drop" data-testid="upload-drop" id="drop"><b>사진이나 폴더를 여기에 끌어 놓으세요</b>' +
          '<p class="sample-note">폴더 이름(예: 2025/봄 행사/본관)이 카테고리 · 키워드 후보가 됩니다. 촬영일은 사진 파일 정보에서 읽습니다.</p>' +
          '<div class="row center"><label class="btn btn-secondary" for="up-files">사진 고르기</label><input class="sr" id="up-files" type="file" multiple accept="image/*,.heic,.heif,.dng,.cr2,.cr3,.nef,.arw" data-testid="upload-input">' +
          '<label class="btn btn-secondary" for="up-folder">폴더 고르기</label><input class="sr" id="up-folder" type="file" webkitdirectory multiple data-testid="upload-folder"></div></div>' +
        '<div id="up-list"></div>' +
        '<p class="sample-note" data-testid="upload-storage-note">원본은 비공개 저장소에, 미리보기(긴 변 800px)는 따로 저장합니다. 이미 있는 많은 사진(수 TB)은 이 화면이 아니라 일괄 전송 도구로 옮기고, 폴더 이름을 키워드로 씁니다.</p>' +
      '</div>');
    var drop = $('#drop');
    $('#up-files').addEventListener('change', function (e) { addFiles(Array.prototype.map.call(e.target.files, function (f) { return { file: f, path: dirOf(f) }; })); e.target.value = ''; });
    $('#up-folder').addEventListener('change', function (e) { addFiles(Array.prototype.map.call(e.target.files, function (f) { return { file: f, path: dirOf(f) }; })); e.target.value = ''; });
    ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function () { drop.classList.remove('is-over'); }); });
    drop.addEventListener('drop', function (e) {
      e.preventDefault();
      var dt = e.dataTransfer, ents = [];
      if (dt.items && dt.items.length && dt.items[0].webkitGetAsEntry) {
        Array.prototype.forEach.call(dt.items, function (i) { var en = i.webkitGetAsEntry && i.webkitGetAsEntry(); if (en) ents.push(en); });
      }
      if (ents.length) Promise.all(ents.map(function (en) { return readEntry(en, ''); })).then(function (x) {
        addFiles([].concat.apply([], x).map(function (o) { return { file: o.file, path: o.path.replace(/\/$/, '') }; }));
      });
      else addFiles(Array.prototype.map.call(dt.files || [], function (f) { return { file: f, path: dirOf(f) }; }));
    });
    draw();
  }

  function catOptions(sel) { return CATEGORIES.map(function (c) { return '<option value="' + c.id + '"' + (c.id === sel ? ' selected' : '') + '>' + c.name + '</option>'; }).join(''); }
  function size(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB'; }

  function draw() {
    var box = $('#up-list'); if (!box) return;
    var ok = items.filter(function (i) { return !i.dup; }), dups = items.length - ok.length;
    var head = lastDone ? '<div class="banner b-success" role="status"><span class="ico" aria-hidden="true">✓</span><div class="body"><b>사진 ' + lastDone.n + '장을 등록했습니다</b>아카이브 첫 화면과 검색에 바로 나옵니다.' + (lastDone.d ? ' 같은 사진 ' + lastDone.d + '장은 걸렀어요.' : '') + '</div><a class="btn btn-secondary" href="#/">아카이브에서 보기</a></div>' : '';
    var all = '<div class="panel up-all"><h2 class="panel-h">모든 사진에 한 번에</h2><div class="pair">' +
      '<div class="field"><label for="up-cat">카테고리</label><select class="select" id="up-cat" data-testid="upload-category-all">' + catOptions(box.dataset.cat || 'event') + '</select><p class="help">바꾸면 목록의 모든 사진이 이 카테고리가 됩니다</p></div>' +
      '<div class="field"><label for="up-kw-all">키워드 더하기</label><input class="input" id="up-kw-all" placeholder="예: 2025, 봄 행사" value="' + esc(box.dataset.kw || '') + '" data-testid="upload-keywords-all"><p class="help">쉼표로 나눕니다. 모든 사진에 더해집니다</p></div>' +
      '</div></div>';
    var rows = items.map(function (it) {
      var th = it.pending ? '<div class="th is-pending">준비 중</div>' : '<div class="th"><img src="' + it.url + '" alt="" style="--ar: ' + (it.w / it.h).toFixed(4) + '"></div>';
      var badges = (it.fromFolder ? ' <span class="badge badge-folder" data-testid="upload-from-folder">폴더에서 온 키워드</span>' : '') +
        (it.pending ? ' <span class="badge badge-pending" data-testid="upload-preview-pending">미리보기 준비 중</span>' : '') +
        (it.dup ? ' <span class="badge badge-dup" data-testid="upload-duplicate">' + esc(it.dup) + ' · 등록 안 함</span>' : '');
      return '<div class="listrow up-row' + (it.dup ? ' is-dup' : '') + '" data-testid="upload-item" data-key="' + it.key + '">' + th +
        '<div class="up-main"><p class="name"><b>' + esc(it.name) + '</b>' + badges + '</p>' +
          '<p class="kw-line"><span class="amt">' + size(it.size) + '</span>' + (it.w ? ' · <span class="amt">' + it.w + '×' + it.h + '</span>' : '') + ' · 촬영일 ' + (it.date ? UI.dot(it.date) : '파일 정보 없음') + (it.fromFolder ? ' · 폴더 ' + esc(it.folder.join(' / ')) : '') + '</p>' +
          (it.pending ? '<p class="kw-line">실제 시스템에서는 서버가 원본에서 미리보기를 만듭니다.</p>' : '') +
          (it.dup ? '' : '<div class="up-fields"><div class="field"><label for="kw-' + it.key + '">키워드</label><input class="input" id="kw-' + it.key + '" value="' + esc(it.keywords) + '" placeholder="쉼표로 나눠 적기" data-testid="upload-keywords"></div>' +
            '<div class="field"><label for="cat-' + it.key + '">카테고리</label><select class="select" id="cat-' + it.key + '" data-testid="upload-category">' + catOptions(it.cat) + '</select></div></div>') +
        '</div>' +
        '<button class="btn btn-quiet" type="button" data-remove="' + it.key + '" aria-label="' + esc(it.name) + ' 목록에서 빼기">빼기</button></div>';
    }).join('');
    box.innerHTML = head + all + (items.length ?
      '<div class="up-list-h"><h2 class="panel-h">올릴 사진 <span class="amt">' + items.length + '장</span></h2>' + (dups ? '<span class="badge badge-dup">중복 ' + dups + '장 · 등록 안 함</span>' : '') + '</div>' +
      '<div class="up-rows">' + rows + '</div>' +
      '<button class="btn btn-primary btn-lg btn-block" type="button" data-testid="upload-submit"' + (ok.length ? '' : ' aria-disabled="true"') + '>' + (ok.length ? ok.length + '장 등록하기' : '등록할 사진이 없어요') + '</button>' : (head ? '' : '<p class="empty-hint">아직 고른 사진이 없습니다.</p>'));
    wire(box);
  }

  function wire(box) {
    var cat = $('#up-cat', box);
    if (cat) cat.addEventListener('change', function () { box.dataset.cat = cat.value; items.forEach(function (it) { it.cat = cat.value; }); $$('[data-testid="upload-category"]', box).forEach(function (s) { s.value = cat.value; }); });
    var kwa = $('#up-kw-all', box); if (kwa) kwa.addEventListener('input', function () { box.dataset.kw = kwa.value; });
    $$('[data-testid="upload-keywords"]', box).forEach(function (inp) { inp.addEventListener('input', function () { find(inp).keywords = inp.value; }); });
    $$('[data-testid="upload-category"]', box).forEach(function (s) { s.addEventListener('change', function () { find(s).cat = s.value; }); });
    $$('[data-remove]', box).forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-remove'); items = items.filter(function (i) { if (i.key === k && i.url) URL.revokeObjectURL(i.url); return i.key !== k; }); draw(); }); });
    var sub = $('[data-testid="upload-submit"]', box); if (sub) sub.addEventListener('click', submit);
  }
  function find(el) { var k = el.closest('[data-key]').getAttribute('data-key'); return items.filter(function (i) { return i.key === k; })[0]; }
  function split(s) { return String(s || '').split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean); }

  function submit() {
    var ok = items.filter(function (i) { return !i.dup; });
    if (!ok.length) return;
    var box = $('#up-list'), extra = split(box.dataset.kw), now = Date.now();
    var btn = $('[data-testid="upload-submit"]', box); btn.setAttribute('aria-busy', 'true'); btn.innerHTML = '<span class="spin" aria-hidden="true"></span>등록하는 중';
    var metas = ok.map(function (it, i) {
      var kws = split(it.keywords).concat(extra).filter(function (k, j, a) { return a.indexOf(k) === j; });
      return {
        id: 'u' + now.toString(36) + i, uploaded: true, name: it.name, title: it.name.replace(/\.[^.]+$/, ''),
        place: '', cat: it.cat || 'event', date: it.date, credit: '관리자 올림', keywords: kws, downloads: 0,
        added: new Date(now - i).toISOString(), w: it.w || 4, h: it.h || 3, size: it.size, type: it.ext, pending: it.pending, hash: it.hash
      };
    });
    var files = ok.map(function (it) { return { orig: it.file, preview: it.preview }; });
    var dups = items.length - ok.length;
    Store.addPhotos(metas, files).then(function () {
      items.forEach(function (it) { if (it.url) URL.revokeObjectURL(it.url); });
      items = []; lastDone = { n: metas.length, d: dups }; delete box.dataset.kw;
      draw();
      UI.toast('사진 <b class="amt">' + metas.length + '장</b>을 등록했어요 · 홈과 검색에 바로 나옵니다');
    }, function (e) {
      btn.removeAttribute('aria-busy'); btn.textContent = '저장하지 못했어요 · 다시 등록';
      UI.toast('브라우저 저장 공간에 넣지 못했어요: ' + esc(e && e.message || ''));
    });
  }

  return { page: page };
})();
