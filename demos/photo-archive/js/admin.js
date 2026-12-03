/* 관리자 화면: 요청서 취합, 사진 올리기, 저장소 현황 */
(function () {
  'use strict';
  var esc = UI.esc, $ = UI.$, $$ = UI.$$, icon = UI.icon, num = UI.num;
  var ST = {}; DATA.STATUSES.forEach(function (s) { ST[s.id] = s.name; });
  var CAP_TB = 50, PRICE = 0.015, KRW = 1400;

  function usedTB() {
    var b = DATA.STORAGE_BASE;
    var up = Store.uploads().reduce(function (s, p) { return { o: s.o + (p.origBytes || 0), p: s.p + (p.prevBytes || 0) }; }, { o: 0, p: 0 });
    return { orig: b.originalsTB + up.o / 1e12, prev: b.previewsTB + up.p / 1e12, total: b.originalsTB + b.previewsTB + (up.o + up.p) / 1e12 };
  }
  function cost(tb) { return tb * 1024 * PRICE; }
  function usd(n) { return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }

  function shell(active, inner) {
    var pending = Store.requests().filter(function (r) { return r.status === 'new'; }).length;
    var u = usedTB();
    function item(id, href, ic, label, extra) {
      return '<a href="' + href + '"' + (active === id ? ' class="on" aria-current="page"' : '') + '>' + icon(ic) + '<span class="t">' + label + '</span>' + (extra || '') + '</a>';
    }
    return '<div class="admin"><aside class="side">' +
      '<a class="logo" href="#/admin"><span class="logo-mark" aria-hidden="true"></span><span>아카이브 관리<small>관리자 화면</small></span></a>' +
      '<nav class="side-nav" aria-label="관리 메뉴">' +
      item('requests', '#/admin/requests', 'inbox', '촬영 요청서', pending ? '<span class="cnt">' + pending + '</span>' : '') +
      item('upload', '#/admin/upload', 'upload', '사진 올리기') +
      item('storage', '#/admin/storage', 'db', '저장소 현황') +
      '</nav>' +
      '<div class="side-cap">저장 공간 ' + u.total.toFixed(1) + ' / ' + CAP_TB + 'TB<div class="bar"><i style="width:' + (u.total / CAP_TB * 100).toFixed(1) + '%"></i></div></div>' +
      '<div class="side-foot"><a href="#/">← 홈페이지로</a></div>' +
      '</aside><div class="amain">' + inner + '</div></div>';
  }

  /* ---------- 요청서 취합 ---------- */
  function requests(app) {
    var tab = 'all', q = '', sel = {};
    app.innerHTML = shell('requests',
      '<div class="ahead"><div><h1>촬영 요청서</h1><p>들어온 요청서를 한곳에서 보고, 골라서 한 번에 취합합니다.</p></div>' +
      '<button class="btn" type="button" id="r-all-csv">' + icon('down') + '현재 목록 CSV</button></div>' +
      '<div class="kpis" id="r-kpis"></div>' +
      '<div class="panel"><div class="panel-head"><div class="tabs" id="r-tabs" role="tablist"></div>' +
      '<form class="searchbox" id="r-search" role="search">' + icon('search') + '<input type="search" name="q" placeholder="번호, 장소, 담당자, 부서" aria-label="요청서 검색"></form></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th class="ck"><input type="checkbox" id="r-ckall" aria-label="보이는 요청서 모두 선택"></th><th>요청 번호</th><th>촬영일</th><th>장소 · 유형</th><th>목적</th><th class="num">컷 수</th><th>담당자</th><th>상태</th><th>접수일</th>' +
      '</tr></thead><tbody id="r-body"></tbody></table></div></div>' +
      '<div class="bulk" id="r-bulk" role="region" aria-label="선택한 요청서 처리">' +
      '<span class="what" id="r-what"></span>' +
      '<select class="select" id="r-bulk-st" aria-label="바꿀 상태"><option value="">상태 바꾸기…</option>' + DATA.STATUSES.map(function (s) { return '<option value="' + s.id + '">' + s.name + '</option>'; }).join('') + '</select>' +
      '<button class="btn sm light" type="button" id="r-bulk-apply">적용</button>' +
      '<button class="btn accent" type="button" id="r-bulk-csv">' + icon('down') + 'CSV로 일괄 취합</button>' +
      '<button class="btn ghost sm" type="button" id="r-bulk-clear">선택 해제</button>' +
      '</div>' +
      '<div class="drawer-bg" id="r-dbg"></div><aside class="drawer" id="r-drawer" aria-label="요청서 상세"></aside>');

    function all() { return Store.requests(); }
    function visible() {
      var t = q.toLowerCase();
      return all().filter(function (r) {
        if (tab !== 'all' && r.status !== tab) return false;
        if (!t) return true;
        return [r.id, r.place, r.manager, r.dept, r.purpose, r.note].join(' ').toLowerCase().indexOf(t) >= 0;
      });
    }
    function selected() { return all().filter(function (r) { return sel[r.id]; }); }

    function render() {
      var rs = all();
      var ym = new Date().toISOString().slice(0, 7);
      var active = rs.filter(function (r) { return r.status !== 'rejected'; });
      var kp = [
        ['이번 달 접수', rs.filter(function (r) { return r.createdAt.slice(0, 7) === ym; }).length, '건'],
        ['처리 대기', rs.filter(function (r) { return r.status === 'new' || r.status === 'review'; }).length, '건'],
        ['일정 확정', rs.filter(function (r) { return r.status === 'scheduled'; }).length, '건'],
        ['요청 컷 합계', num(active.reduce(function (s, r) { return s + r.cuts; }, 0)), '컷']
      ];
      $('#r-kpis').innerHTML = kp.map(function (k) { return '<div class="kpi"><span>' + k[0] + '</span><b>' + k[1] + '<small>' + k[2] + '</small></b></div>'; }).join('');
      var counts = { all: rs.length };
      rs.forEach(function (r) { counts[r.status] = (counts[r.status] || 0) + 1; });
      $('#r-tabs').innerHTML = [{ id: 'all', name: '전체' }].concat(DATA.STATUSES).map(function (s) {
        return '<button type="button" role="tab" aria-selected="' + (tab === s.id) + '" class="' + (tab === s.id ? 'on' : '') + '" data-tab="' + s.id + '">' + s.name + '<span class="n">' + (counts[s.id] || 0) + '</span></button>';
      }).join('');
      var list = visible();
      $('#r-body').innerHTML = list.length ? list.map(function (r) {
        return '<tr data-id="' + r.id + '" class="' + (sel[r.id] ? 'sel' : '') + '">' +
          '<td class="ck"><input type="checkbox" data-ck="' + r.id + '"' + (sel[r.id] ? ' checked' : '') + ' aria-label="' + r.id + ' 선택"></td>' +
          '<td class="mono">' + r.id + '</td>' +
          '<td class="when"><b>' + UI.fmtDay(r.date) + '</b><span>' + esc(r.time || '시간 미정') + '</span></td>' +
          '<td><div>' + esc(r.place) + '</div><div class="types">' + esc((r.types || []).join(' · ') || '유형 미선택') + '</div></td>' +
          '<td>' + esc(r.purpose) + '</td>' +
          '<td class="num">' + num(r.cuts) + '</td>' +
          '<td class="who"><b>' + esc(r.manager) + '</b><span>' + esc(r.dept) + '</span></td>' +
          '<td><span class="pill st-' + r.status + '">' + ST[r.status] + '</span></td>' +
          '<td class="mono">' + r.createdAt.slice(5).replace('-', '.') + '</td></tr>';
      }).join('') : '<tr><td colspan="9" style="text-align:center;padding:48px;color:var(--sub)">조건에 맞는 요청서가 없어요.</td></tr>';
      var ck = $('#r-ckall');
      var nSel = list.filter(function (r) { return sel[r.id]; }).length;
      ck.checked = list.length > 0 && nSel === list.length;
      ck.indeterminate = nSel > 0 && nSel < list.length;
      var s = selected();
      $('#r-what').innerHTML = s.length + '건 선택<small>' + num(s.reduce(function (a, r) { return a + r.cuts; }, 0)) + '컷</small>';
      $('#r-bulk').classList.toggle('show', s.length > 0);
    }

    function csv(rows) {
      var head = ['요청번호', '접수일', '촬영일', '시작시간', '장소', '촬영목적', '촬영유형', '컷수', '담당자', '부서', '상태', '참고사항'];
      function cell(v) { v = String(v == null ? '' : v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
      var lines = [head.join(',')].concat(rows.map(function (r) {
        return [r.id, r.createdAt, r.date, r.time, r.place, r.purpose, (r.types || []).join(' / '), r.cuts, r.manager, r.dept, ST[r.status], r.note].map(cell).join(',');
      }));
      var blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var d = new Date();
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '촬영요청서_취합_' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      UI.toast(rows.length + '건을 CSV로 모았어요. 엑셀에서 바로 열 수 있습니다.');
    }

    function openDrawer(id) {
      var r = all().find(function (x) { return x.id === id; });
      if (!r) return;
      $('#r-drawer').innerHTML = '<div class="drawer-head"><div><span class="pill st-' + r.status + '">' + ST[r.status] + '</span><h2>' + esc(r.place) + '</h2><div class="mono">' + r.id + ' · ' + r.createdAt + ' 접수</div></div><button class="x-btn" type="button" data-close aria-label="닫기">×</button></div>' +
        '<div class="drawer-body"><dl>' +
        '<dt>촬영일</dt><dd>' + UI.fmtDay(r.date) + ' ' + esc(r.time || '') + '</dd>' +
        '<dt>장소</dt><dd>' + esc(r.place) + '</dd>' +
        '<dt>목적</dt><dd>' + esc(r.purpose) + '</dd>' +
        '<dt>촬영 유형</dt><dd>' + esc((r.types || []).join(', ') || '—') + '</dd>' +
        '<dt>컷 수</dt><dd>' + num(r.cuts) + '컷</dd>' +
        '<dt>담당자</dt><dd>' + esc(r.manager) + ' · ' + esc(r.dept) + '</dd>' +
        '<dt>참고 사항</dt><dd>' + (r.note ? esc(r.note) : '<span style="color:var(--faint)">없음</span>') + '</dd>' +
        '</dl></div>' +
        '<div class="drawer-foot"><select class="select" id="r-d-st" aria-label="상태">' + DATA.STATUSES.map(function (s) { return '<option value="' + s.id + '"' + (s.id === r.status ? ' selected' : '') + '>' + s.name + '</option>'; }).join('') + '</select>' +
        '<button class="btn primary" type="button" id="r-d-save">상태 저장</button></div>';
      $('#r-drawer').classList.add('open'); $('#r-dbg').classList.add('open');
      $('#r-d-save').addEventListener('click', function () {
        Store.updateRequests([r.id], { status: $('#r-d-st').value });
        UI.toast(r.id + ' 상태를 “' + ST[$('#r-d-st').value] + '”(으)로 바꿨어요.');
        closeDrawer(); render(); refreshSide();
      });
      setTimeout(function () { $('#r-drawer .x-btn').focus(); }, 50);
    }
    function closeDrawer() { $('#r-drawer').classList.remove('open'); $('#r-dbg').classList.remove('open'); }
    function refreshSide() {
      var pending = Store.requests().filter(function (r) { return r.status === 'new'; }).length;
      var a = $('.side-nav a[href="#/admin/requests"]');
      var c = a.querySelector('.cnt');
      if (pending) { if (!c) { c = document.createElement('span'); c.className = 'cnt'; a.appendChild(c); } c.textContent = pending; }
      else if (c) c.remove();
    }

    app.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-tab]')) { tab = t.closest('[data-tab]').dataset.tab; render(); return; }
      if (t.matches('[data-ck]')) { if (t.checked) sel[t.dataset.ck] = 1; else delete sel[t.dataset.ck]; render(); return; }
      if (t.id === 'r-ckall') { var on = t.checked; visible().forEach(function (r) { if (on) sel[r.id] = 1; else delete sel[r.id]; }); render(); return; }
      if (t.closest('[data-close]') || t.id === 'r-dbg') { closeDrawer(); return; }
      var tr = t.closest('tr[data-id]');
      if (tr && !t.closest('.ck')) { openDrawer(tr.dataset.id); return; }
      if (tr && t.closest('.ck') && !t.matches('input')) { var box = tr.querySelector('[data-ck]'); box.click(); }
    });
    $('#r-search').addEventListener('submit', function (e) { e.preventDefault(); });
    $('#r-search').q.addEventListener('input', function () { q = this.value.trim(); render(); });
    $('#r-all-csv').addEventListener('click', function () { var v = visible(); if (v.length) csv(v); });
    $('#r-bulk-csv').addEventListener('click', function () { csv(selected()); });
    $('#r-bulk-clear').addEventListener('click', function () { sel = {}; render(); });
    $('#r-bulk-apply').addEventListener('click', function () {
      var st = $('#r-bulk-st').value;
      if (!st) { UI.toast('바꿀 상태를 먼저 골라 주세요.'); $('#r-bulk-st').focus(); return; }
      var ids = Object.keys(sel);
      Store.updateRequests(ids, { status: st });
      UI.toast(ids.length + '건을 “' + ST[st] + '”(으)로 바꿨어요.');
      $('#r-bulk-st').value = '';
      render(); refreshSide();
    });
    function onKey(e) { if (e.key === 'Escape') closeDrawer(); }
    document.addEventListener('keydown', onKey);
    render();
    return function () { document.removeEventListener('keydown', onKey); };
  }

  /* ---------- 사진 올리기 ---------- */
  var SCENE_CAT = { mountains: 'landscape', sea: 'landscape', dunes: 'landscape', city: 'city', architecture: 'city', event: 'event', portrait: 'people', forest: 'nature', flowers: 'nature', stilllife: 'object' };
  var upSeq = 0;
  function ymPath() { var d = new Date(); return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0'); }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function canvasBlob(source, sw, sh, width, q) {
    var c = document.createElement('canvas');
    var s = Math.min(1, width / sw);
    c.width = Math.round(sw * s); c.height = Math.round(sh * s);
    c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
    return new Promise(function (res) { c.toBlob(function (b) { res({ blob: b, canvas: c }); }, 'image/jpeg', q || 0.82); });
  }
  function avgColor(canvas) {
    var c = document.createElement('canvas'); c.width = c.height = 1;
    var x = c.getContext('2d'); x.drawImage(canvas, 0, 0, 1, 1);
    var d = x.getImageData(0, 0, 1, 1).data;
    return { hex: '#' + [d[0], d[1], d[2]].map(function (v) { return v.toString(16).padStart(2, '0'); }).join(''), warm: d[0] >= d[2], lum: (0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2]) / 255 };
  }
  function loadImage(file) {
    if (window.createImageBitmap) return createImageBitmap(file);
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = URL.createObjectURL(file); });
  }

  function upload(app) {
    var items = [];
    var exOrig = '<span class="dim">  2026/11/P24001.jpg        12.4MB\n  2026/11/P24038.jpg        18.9MB\n  …</span>';
    var exPrev = '<span class="dim">  thumb/P24001_400.jpg      41KB\n  web/P24001_1600.jpg      436KB\n  …</span>';
    app.innerHTML = shell('upload',
      '<div class="ahead"><div><h1>사진 올리기</h1><p>원본은 원본 저장소에 그대로 두고, 화면에 쓰는 작은 미리보기는 따로 만들어 저장합니다.</p></div></div>' +
      '<div class="drop" id="u-drop"><div class="ico">' + icon('image') + '</div><h3>사진 파일을 여기에 끌어다 놓으세요</h3>' +
      '<p>JPG, PNG, HEIC 원본 그대로. 여러 장을 한 번에 올릴 수 있어요. 파일은 이 브라우저 안에서만 처리됩니다.</p>' +
      '<div class="btns"><label class="btn primary">' + icon('upload') + '파일 고르기<input type="file" id="u-file" accept="image/*" multiple hidden></label>' +
      '<button class="btn" type="button" id="u-sample">예시 사진으로 해보기</button></div></div>' +
      '<div class="split2">' +
      '<div class="bucket orig"><div class="bh"><div class="bi">' + icon('lock') + '</div><div><h3>원본 저장소</h3><span>비공개 · 원본 파일만</span></div></div>' +
      '<ul><li>올린 파일을 손대지 않고 그대로 보관</li><li>목록에 바로 노출하지 않고, 원본을 고른 사람에게만 10분짜리 임시 주소 발급</li><li>같은 파일은 한 번만 저장 (파일 지문으로 중복 확인)</li></ul>' +
      '<div class="tree" id="u-tree-o">originals/\n' + exOrig + '</div></div>' +
      '<div class="bucket prev"><div class="bh"><div class="bi">' + icon('image') + '</div><div><h3>미리보기 저장소</h3><span>공개 · 화면 표시용</span></div></div>' +
      '<ul><li>목록용 썸네일(긴 변 400px)과 웹용(1600px)을 자동 생성</li><li>검색·목록 화면은 이 파일만 불러와서 빠름</li><li>원본 용량의 약 3%라 전체 비용에 거의 영향 없음</li></ul>' +
      '<div class="tree" id="u-tree-p">previews/\n' + exPrev + '</div></div>' +
      '</div>' +
      '<div class="up-list" id="u-list"></div>');

    var drop = $('#u-drop');
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { addFiles(e.dataTransfer.files); });
    $('#u-file').addEventListener('change', function () { addFiles(this.files); this.value = ''; });
    $('#u-sample').addEventListener('click', addSample);

    function newId() { upSeq++; return 'P9' + String(Date.now()).slice(-4) + String(upSeq).padStart(2, '0'); }

    function addFiles(fileList) {
      Array.prototype.slice.call(fileList).filter(function (f) { return /^image\//.test(f.type); }).slice(0, 6).forEach(function (file) {
        var it = { id: newId(), name: file.name, origBytes: file.size, kind: 'file', title: file.name.replace(/\.[^.]+$/, ''), cat: 'landscape', kw: [], place: '' };
        items.unshift(it); renderItems();
        loadImage(file).then(function (img) {
          var W = img.width, H = img.height;
          it.w = W; it.h = H;
          return canvasBlob(img, W, H, 400, 0.8).then(function (t) {
            it.thumbBytes = t.blob.size; it.thumbUrl = URL.createObjectURL(t.blob);
            var a = avgColor(t.canvas); it.base = a.hex; it.tone = a.warm ? 'warm' : 'cool'; it.light = a.lum < 0.35 ? 'dark' : 'bright';
            step(it, 'thumb');
            return canvasBlob(img, W, H, 1600, 0.82);
          }).then(function (wv) {
            it.webBytes = wv.blob.size;
            return canvasBlob(img, W, H, 1200, 0.72);
          }).then(function (st) {
            return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { it.src = fr.result; res(); }; fr.readAsDataURL(st.blob); });
          }).then(function () { step(it, 'web'); });
        }).catch(function () {
          it.error = '이 브라우저에서는 열 수 없는 형식이에요. 실제 서비스에서는 서버에서 변환합니다.'; renderItems();
        });
      });
    }

    function addSample() {
      var scenes = Object.keys(SCENE_CAT);
      var scene = scenes[Math.floor(Math.random() * scenes.length)];
      var seed = Math.floor(Math.random() * 1e6);
      var ratio = [1.5, 1.5, 4 / 3, 2 / 3][Math.floor(Math.random() * 4)];
      var pl = Art.plan(scene, seed);
      var t = DATA.SCENE_TEXT[scene];
      var photo = { id: newId(), scene: scene, seed: seed, ratio: ratio };
      var it = { id: photo.id, photo: photo, kind: 'sample', name: 'IMG_' + String(seed).slice(0, 4) + '.jpg', title: t.titles[seed % t.titles.length], place: t.places[seed % t.places.length],
        cat: SCENE_CAT[scene], kw: t.kw.slice(0, 3).concat(t.kw.slice(0, 3).indexOf(pl.name) < 0 ? [pl.name] : []), base: pl.base, tone: pl.tone, light: pl.light };
      /* 예시 원본은 일반 카메라 JPG(긴 변 6000px) 크기로 가정한다. 미리보기 두 개는 실제로 만들어 잰다. */
      var long = 6000;
      it.w = ratio >= 1 ? long : Math.round(long * ratio); it.h = ratio >= 1 ? Math.round(long / ratio) : long;
      it.origBytes = Math.round(it.w * it.h * (0.5 + Math.random() * 0.12));
      it.sampleNote = true;
      items.unshift(it); renderItems();
      setTimeout(function () {
        Art.toBlob(photo, ratio >= 1 ? 400 : Math.round(400 * ratio)).then(function (th) {
          it.thumbBytes = th.size; it.thumbUrl = URL.createObjectURL(th); step(it, 'thumb');
          return Art.toBlob(photo, ratio >= 1 ? 1600 : Math.round(1600 * ratio));
        }).then(function (wb) { it.webBytes = wb.size; step(it, 'web'); });
      }, 60);
    }

    function step(it, what) {
      it[what + 'Done'] = true;
      setTimeout(renderItems, what === 'web' ? 250 : 0);
    }

    function trees() {
      var stored = Store.uploads();
      var rowsO = [], rowsP = [];
      items.concat(stored.filter(function (s) { return !items.some(function (i) { return i.id === s.id; }); })).forEach(function (it) {
        var ob = it.origBytes; if (!ob) return;
        var nm = it.id;
        rowsO.push('<span class="new">  ' + ymPath() + '/' + (nm + '.jpg').padEnd(22) + UI.fmtBytes(ob).padStart(8) + '</span>');
        var tb = it.thumbBytes || (it.prevBytes ? Math.round(it.prevBytes * 0.09) : 0);
        var wb = it.webBytes || (it.prevBytes ? it.prevBytes - tb : 0);
        if (tb) rowsP.push('<span class="new">  thumb/' + (nm + '_400.jpg').padEnd(19) + UI.fmtBytes(tb).padStart(8) + '</span>');
        if (wb) rowsP.push('<span class="new">  web/' + (nm + '_1600.jpg').padEnd(20) + UI.fmtBytes(wb).padStart(8) + '</span>');
      });
      $('#u-tree-o').innerHTML = 'originals/\n' + (rowsO.length ? rowsO.join('\n') + '\n' : '') + exOrig;
      $('#u-tree-p').innerHTML = 'previews/\n' + (rowsP.length ? rowsP.join('\n') + '\n' : '') + exPrev;
    }

    function renderItems() {
      trees();
      var list = $('#u-list');
      /* 입력 중인 값은 다시 그릴 때 보존 */
      $$('.up-item', list).forEach(function (el) {
        var it = items.find(function (x) { return x.id === el.dataset.id; });
        if (!it || it.registered) return;
        var f = el.querySelector('form'); if (!f) return;
        it.title = f.title.value; it.place = f.place.value; it.cat = f.cat.value; it.usage = f.usage.value;
      });
      list.innerHTML = items.map(function (it) {
        var ready = it.thumbDone && it.webDone;
        var prevTotal = (it.thumbBytes || 0) + (it.webBytes || 0);
        var pct = ready && it.origBytes ? (prevTotal / it.origBytes * 100) : 0;
        function cellHtml(cls, label, val, done) { return '<div class="' + cls + (done ? ' ok' : ' wait') + '"><b>' + label + '</b><i>' + (done ? val : '만드는 중…') + '</i></div>'; }
        return '<div class="up-item" data-id="' + it.id + '">' +
          '<div class="up-thumb">' + (it.thumbUrl ? '<img alt="" src="' + it.thumbUrl + '">' : '') + '</div><div>' +
          '<div class="up-head"><b>' + esc(it.name) + '</b><span>' + (it.w ? num(it.w) + '×' + num(it.h) + 'px' : '') + (it.origBytes ? ' · ' + UI.fmtBytes(it.origBytes) : '') + (it.sampleNote ? ' (예시 원본 크기)' : '') + '</span></div>' +
          (it.error ? '<p class="dl-note warn">' + esc(it.error) + '</p>' :
            '<div class="pipe">' +
            cellHtml('orig', '원본 저장소 · 그대로', it.origBytes ? UI.fmtBytes(it.origBytes) : '', !!it.origBytes) +
            cellHtml('p', '썸네일 · 긴 변 400px', it.thumbBytes ? UI.fmtBytes(it.thumbBytes) : '', !!it.thumbDone) +
            cellHtml('p', '웹용 · 긴 변 1600px', it.webBytes ? UI.fmtBytes(it.webBytes) : '', !!it.webDone) +
            '</div>' +
            (it.registered ? '<div class="up-actions"><span class="ok-msg">✓ 아카이브에 등록했어요</span><a class="btn sm" href="#/photo/' + it.id + '">사진 보기</a><a class="btn sm" href="#/search?q=' + encodeURIComponent(it.kw[0] || '') + '">검색에서 보기</a></div>' :
              '<form data-up="' + it.id + '"><div class="up-form">' +
              '<label class="field"><span>제목</span><input class="input" name="title" value="' + esc(it.title) + '"></label>' +
              '<label class="field"><span>장소</span><input class="input" name="place" value="' + esc(it.place || '') + '" placeholder="촬영 장소"></label>' +
              '<label class="field"><span>카테고리</span><select class="select" name="cat">' + DATA.CATEGORIES.map(function (c) { return '<option value="' + c.id + '"' + (c.id === it.cat ? ' selected' : '') + '>' + c.name + '</option>'; }).join('') + '</select></label>' +
              '<div class="field full"><span>키워드 <span class="hint">입력 후 Enter · 검색에 그대로 쓰여요</span></span><div class="kwin">' +
              it.kw.map(function (k, i) { return '<span class="k">' + esc(k) + '<button type="button" data-kwrm="' + i + '" aria-label="' + esc(k) + ' 빼기">×</button></span>'; }).join('') +
              '<input name="kw" placeholder="예: 행사, 무대, 2026" autocomplete="off"></div></div>' +
              '<label class="field"><span>사용 범위</span><select class="select" name="usage">' + ['외부 공개 가능', '출처 표기 필요', '내부 전용'].map(function (u) { return '<option' + (u === (it.usage || '외부 공개 가능') ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></label>' +
              '</div><div class="up-actions">' + (ready ? '<span class="hint" style="margin-right:auto">미리보기 두 개를 합쳐도 원본의 ' + (pct < 1 ? pct.toFixed(1) : Math.round(pct)) + '%예요.</span>' : '<span class="hint" style="margin-right:auto">미리보기를 만드는 중이에요…</span>') +
              '<button class="btn ghost sm" type="button" data-cancel>빼기</button><button class="btn primary sm" type="submit"' + (ready ? '' : ' disabled') + '>아카이브에 등록</button></div></form>')) +
          '</div></div>';
      }).join('');
    }

    var list = $('#u-list');
    list.addEventListener('keydown', function (e) {
      if (e.target.name === 'kw' && (e.key === 'Enter' || e.key === ',')) {
        if (e.isComposing) return;
        e.preventDefault();
        var v = e.target.value.trim().replace(/^#/, '');
        var it = items.find(function (x) { return x.id === e.target.closest('[data-id]').dataset.id; });
        if (v && it.kw.indexOf(v) < 0) it.kw.push(v);
        renderItems();
        var inp = $('.up-item[data-id="' + it.id + '"] input[name=kw]'); if (inp) inp.focus();
      }
    });
    list.addEventListener('click', function (e) {
      var host = e.target.closest('[data-id]'); if (!host) return;
      var it = items.find(function (x) { return x.id === host.dataset.id; });
      var rm = e.target.closest('[data-kwrm]');
      if (rm) { it.kw.splice(Number(rm.dataset.kwrm), 1); renderItems(); }
      if (e.target.closest('[data-cancel]')) { items = items.filter(function (x) { return x !== it; }); renderItems(); }
    });
    list.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, it = items.find(function (x) { return x.id === f.dataset.up; });
      var extra = f.kw.value.trim(); if (extra && it.kw.indexOf(extra) < 0) it.kw.push(extra);
      var ratio = it.w / it.h;
      var now = todayStr();
      var photo = {
        id: it.id, cat: f.cat.value, title: f.title.value.trim() || '제목 없음', place: f.place.value.trim() || '장소 미입력',
        date: now, year: Number(now.slice(0, 4)), added: now, ratio: ratio, orient: Math.abs(ratio - 1) < 0.05 ? 'square' : ratio > 1 ? 'landscape' : 'portrait',
        tone: it.tone, light: it.light, base: it.base || '#cccccc', mood: '', w: it.w, h: it.h, sizeMB: Math.round(it.origBytes / 1e5) / 10,
        by: '관리자 업로드', usage: f.usage.value, views: 0, downloads: 0, isNew: true,
        keywords: it.kw.length ? it.kw.slice() : ['미분류'], origBytes: it.origBytes, prevBytes: (it.thumbBytes || 0) + (it.webBytes || 0)
      };
      if (it.kind === 'sample') { photo.scene = it.photo.scene; photo.seed = it.photo.seed; }
      else photo.src = it.src;
      if (!Store.addUpload(photo)) { UI.toast('브라우저 저장 공간이 모자라요. 더 작은 사진으로 해 보세요.'); return; }
      it.registered = true;
      renderItems();
      UI.toast('등록했어요. 검색에 바로 나옵니다.', { href: '#/photo/' + photo.id, text: '보기' });
    });
  }

  /* ---------- 저장소 현황 ---------- */
  function storage(app) {
    var b = DATA.STORAGE_BASE;
    var u = usedTB();
    var photos = b.photos + Store.uploads().length;
    var avgMB = b.originalsTB * 1e6 / b.photos;
    var monthsLeft = (CAP_TB - u.total) / b.monthlyGrowthTB;
    var c = cost(u.total);
    var mt = Math.round(monthsLeft), leftText = '약 ' + (mt >= 12 ? Math.floor(mt / 12) + '년' + (mt % 12 ? ' ' + (mt % 12) + '개월' : '') : mt + '개월');
    app.innerHTML = shell('storage',
      '<div class="ahead"><div><h1>저장소 현황</h1><p>원본과 미리보기를 나눠 저장하고, 월 비용은 쓰는 만큼만 계산합니다.</p></div><span class="badge-est">수치는 예시 · 비용은 예상치</span></div>' +
      '<div class="cap"><div class="cap-top"><div><div class="hint" style="margin-bottom:8px">사용 중인 저장 공간</div><div class="big">' + u.total.toFixed(2) + '<small> TB / ' + CAP_TB + 'TB</small></div></div>' +
      '<div class="pct"><b>' + (u.total / CAP_TB * 100).toFixed(1) + '%</b>지금 속도(월 +' + b.monthlyGrowthTB + 'TB)면 ' + leftText + ' 뒤 50TB' + '</div></div>' +
      '<div class="capbar" role="img" aria-label="원본 ' + u.orig.toFixed(2) + 'TB, 미리보기 ' + u.prev.toFixed(2) + 'TB, 남은 공간 ' + (CAP_TB - u.total).toFixed(2) + 'TB">' +
      '<i class="o" style="width:' + (u.orig / CAP_TB * 100) + '%"></i><i class="p" style="width:' + Math.max(0.4, u.prev / CAP_TB * 100) + '%"></i></div>' +
      '<div class="legend"><span><i style="background:var(--ink)"></i>원본 <b>' + u.orig.toFixed(2) + 'TB</b></span><span><i style="background:var(--accent)"></i>미리보기 <b>' + u.prev.toFixed(2) + 'TB</b></span><span><i style="background:var(--paper-2);box-shadow:inset 0 0 0 1px var(--line-2)"></i>남은 공간 <b>' + (CAP_TB - u.total).toFixed(2) + 'TB</b></span></div></div>' +
      '<div class="kpis"><div class="kpi"><span>보관 중인 사진</span><b>' + num(photos) + '<small>장</small></b></div>' +
      '<div class="kpi"><span>원본 평균 용량</span><b>' + avgMB.toFixed(1) + '<small>MB</small></b></div>' +
      '<div class="kpi"><span>미리보기 / 원본</span><b>' + (u.prev / u.orig * 100).toFixed(1) + '<small>%</small></b></div>' +
      '<div class="kpi"><span>월 증가량</span><b>+' + b.monthlyGrowthTB + '<small>TB</small></b></div></div>' +
      '<div class="two">' +
      '<div class="cost"><h3>이번 달 저장 비용 <span class="badge-est">예상치</span></h3>' +
      '<div class="amt" id="c-amt">' + usd(c) + '<small> / 월</small></div><div class="krw" id="c-krw">약 ' + num(Math.round(c * KRW / 1000) * 1000) + '원 (환율 1,400원 가정)</div>' +
      '<div class="formula" id="c-formula"></div>' +
      '<div class="sim"><label for="c-range"><span>사용량을 바꿔 보기</span><span id="c-tb"></span></label><input type="range" id="c-range" min="1" max="100" step="0.5" value="' + u.total.toFixed(1) + '"></div>' +
      '<table class="ref-tbl" aria-label="사용량별 월 비용 예상치"><tbody>' + [10, 25, 50, 100].map(function (t) { return '<tr' + (t === 50 ? ' class="hl"' : '') + '><td>' + t + 'TB' + (t === 50 ? ' (요구 용량)' : '') + '</td><td>' + usd(cost(t)) + ' / 월</td></tr>'; }).join('') + '</tbody></table>' +
      '<ul class="notes"><li>내려받기(외부 전송) 요금이 없는 저장소 기준이라, 다운로드가 늘어도 비용은 저장 용량만큼만 늘어요.</li><li>요청 수 과금과 환율은 빠진 단순 계산입니다. 실제 견적은 저장소를 정한 뒤 다시 드립니다.</li></ul></div>' +
      '<div class="chart-card"><h3>앞으로 12개월 사용량 <span class="badge-est">예상치</span></h3><p class="sub">월 +' + b.monthlyGrowthTB + 'TB씩 늘어난다고 가정. 막대에 올리면 그달 비용이 보여요.</p>' +
      '<div class="chart" id="c-chart"></div><div class="tip" id="c-tip"></div>' +
      '<ul class="notes"><li>원본과 미리보기를 나눠서, 자주 쓰는 작은 파일만 빠른 곳에 둡니다.</li><li>같은 파일은 한 번만 저장하고, 지운 사진은 30일 뒤 완전히 삭제합니다.</li><li>80%를 넘으면 관리자에게 알려 드려요.</li></ul></div>' +
      '</div>');

    function formula(tb) {
      var cc = cost(tb);
      $('#c-formula').innerHTML = '<b>' + tb.toFixed(2) + ' TB</b><span class="eq">×</span><b>1,024</b><span class="eq">×</span><b>$0.015</b><span class="eq">=</span><span class="res">' + usd(cc) + ' / 월</span>';
      $('#c-amt').innerHTML = usd(cc) + '<small> / 월</small>';
      $('#c-krw').textContent = '약 ' + num(Math.round(cc * KRW / 1000) * 1000) + '원 (환율 1,400원 가정)';
      $('#c-tb').textContent = tb.toFixed(1) + 'TB';
    }
    var range = $('#c-range');
    range.addEventListener('input', function () { formula(Number(this.value)); });
    formula(u.total);

    /* 12개월 막대 그래프 */
    var months = [];
    var d = new Date();
    for (var i = 0; i < 12; i++) {
      var m = new Date(d.getFullYear(), d.getMonth() + i, 1);
      months.push({ label: (m.getMonth() + 1) + '월', full: m.getFullYear() + '년 ' + (m.getMonth() + 1) + '월', tb: u.total + b.monthlyGrowthTB * i });
    }
    var W = 560, H = 260, padL = 46, padB = 26, padT = 10, maxY = 60;
    var bw = (W - padL) / 12;
    function y(v) { return padT + (H - padT - padB) * (1 - v / maxY); }
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="12개월 저장 사용량 예상, ' + months[0].tb.toFixed(1) + 'TB에서 ' + months[11].tb.toFixed(1) + 'TB로">';
    [0, 20, 40, 60].forEach(function (v) { svg += '<line class="grid" x1="' + padL + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (padL - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + (v ? v + 'TB' : '0') + '</text>'; });
    months.forEach(function (mo, i) {
      var x = padL + i * bw + 3, w = bw - 6, top = y(mo.tb), h = y(0) - top;
      svg += '<rect class="hit" data-i="' + i + '" x="' + (padL + i * bw) + '" y="' + padT + '" width="' + bw + '" height="' + (H - padT - padB) + '" fill="transparent"/>';
      svg += '<path class="bar" d="M' + x + ',' + (top + h) + 'V' + (top + 4) + 'q0,-4 4,-4h' + (w - 8) + 'q4,0 4,4V' + (top + h) + 'z"/>';
      if (i % 2 === 0 || bw > 40) svg += '<text x="' + (x + w / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + mo.label + '</text>';
    });
    svg += '<line class="cap-line" x1="' + padL + '" x2="' + W + '" y1="' + y(CAP_TB) + '" y2="' + y(CAP_TB) + '"/><text class="cap-lbl" x="' + W + '" y="' + (y(CAP_TB) - 6) + '" text-anchor="end">요구 용량 50TB</text>';
    svg += '</svg>';
    var chart = $('#c-chart');
    chart.innerHTML = svg;
    var tip = $('#c-tip');
    chart.addEventListener('mousemove', function (e) {
      var hit = e.target.closest('.hit');
      $$('.bar', chart).forEach(function (bb) { bb.classList.remove('hover'); });
      if (!hit) { tip.classList.remove('show'); return; }
      var i = Number(hit.dataset.i), mo = months[i];
      $$('.bar', chart)[i].classList.add('hover');
      var cr = chart.closest('.chart-card').getBoundingClientRect();
      var br = $$('.bar', chart)[i].getBoundingClientRect();
      tip.innerHTML = '<b>' + mo.full + '</b>' + mo.tb.toFixed(1) + 'TB · ' + usd(cost(mo.tb)) + ' / 월 (예상)';
      tip.style.left = (br.left - cr.left + br.width / 2) + 'px';
      tip.style.top = (br.top - cr.top - 6) + 'px';
      tip.classList.add('show');
    });
    chart.addEventListener('mouseleave', function () { tip.classList.remove('show'); $$('.bar', chart).forEach(function (bb) { bb.classList.remove('hover'); }); });
  }

  window.Admin = { requests: requests, upload: upload, storage: storage };
})();
