/* 국어 변형 문제 출제 시제품 — 서버 없이 브라우저 안에서만 동작합니다. */
(function () {
  'use strict';

  var D = window.DEMO;
  var KEY = 'kvq-demo-v1';
  var CIRC = ['①', '②', '③', '④', '⑤'];
  var LABELS = ['가', '나', '다', '라', '마', '바', '사', '아'];
  var DIFFS = ['상', '중', '하'];

  /* ---------- 작은 도구 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function decode(s) {
    if (s == null) return s;
    var t = document.createElement('textarea');
    t.innerHTML = s;
    return t.value;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function today() {
    var d = new Date();
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function sum(o) { return DIFFS.reduce(function (a, d) { return a + (Number(o && o[d]) || 0); }, 0); }
  function $(sel) { return document.querySelector(sel); }

  // 데이터 원문(HTML 엔터티 포함)을 일반 글자로 바꿔 둡니다. 화면에 낼 때는 늘 esc()를 거칩니다.
  function plainItem(src) {
    return {
      src: src.src, pid: src.pid, type: decode(src.type), diff: src.diff,
      stem: decode(src.stem), box: src.box ? decode(src.box) : '',
      choices: src.choices.map(function (c) { return { t: decode(c.t), why: decode(c.why) }; }),
      ans: src.ans
    };
  }

  /* ---------- 상태 ---------- */
  function fresh() {
    return {
      user: '원장',
      view: 'input',
      academy: '○○국어학원',
      school: D.schools[0],
      grade: '고2',
      exam: '1학기 중간고사 대비 변형 문제',
      passages: [{ id: 'p-A', ref: 'A' }],
      counts: { 'p-A': { 상: 1, 중: 3, 하: 2 }, 'p-B': { 상: 2, 중: 2, 하: 0 } },
      mix: true,
      set: null,
      solve: false,
      picks: {},
      editing: null,
      rejecting: null,
      altUsed: { A: 0, B: 0 },
      bank: D.seedBank.map(function (s) {
        var it = plainItem(s);
        it.bid = 'b-' + s.src;
        it.kind = s.kind; it.school = s.school; it.grade = s.grade; it.by = s.by; it.at = s.at;
        return it;
      }),
      bankSel: [],
      bankOpen: null,
      filt: { school: '', grade: '', diff: '', type: '', pid: '', kind: '', q: '' },
      printSrc: 'set',
      withAnswers: true,
      mat: { ref: 'A', ver: 'student' }
    };
  }

  var S;
  try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch (e) { S = fresh(); }
  var ocr = { state: 'idle', img: '' }; // 저장하지 않는 화면 상태
  var generating = false;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간이 없으면 화면만 유지 */ }
  }

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* ---------- 지문 ---------- */
  function passageLabel(pid) {
    var i = S.passages.findIndex(function (p) { return p.ref === pid || p.id === pid; });
    return i >= 0 ? LABELS[i] || String(i + 1) : '–';
  }
  function passageInfo(p) {
    if (p.ref) {
      var d = D.passages[p.ref];
      return { title: d.title, genre: d.genre, source: d.source, html: d.html, figure: d.figure, demo: true };
    }
    return {
      title: p.title, genre: p.genre, source: '글자로 붙여 넣음',
      html: p.text.split(/\n{2,}/).map(function (para) { return '<p>' + esc(para).replace(/\n/g, '<br>') + '</p>'; }).join(''),
      figure: '', demo: false
    };
  }
  function passageHTML(ref) {
    var d = D.passages[ref];
    return d.html + (d.figure || '');
  }

  /* ---------- 정답 번호 고르게 배정 ---------- */
  function moveAns(it, t) {
    if (it.ans === t) return;
    var c = it.choices, tmp = c[t];
    c[t] = c[it.ans];
    c[it.ans] = tmp;
    it.ans = t;
  }
  function balance(items, seed) {
    var rnd = mulberry32(seed || 7), targets = [];
    while (targets.length < items.length) {
      var p = [0, 1, 2, 3, 4];
      for (var i = 4; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = p[i]; p[i] = p[j]; p[j] = tmp; }
      if (targets.length && p[0] === targets[targets.length - 1]) { var x = p[0]; p[0] = p[1]; p[1] = x; }
      targets = targets.concat(p);
    }
    items.forEach(function (it, k) { moveAns(it, targets[k]); });
  }
  function dist(items) {
    var d = [0, 0, 0, 0, 0];
    items.forEach(function (it) { d[it.ans]++; });
    return d;
  }
  function distText(items) {
    return dist(items).map(function (n, i) { return CIRC[i] + ' ' + n; }).join(' · ');
  }

  /* ---------- 문항 만들기 (예시 출력) ---------- */
  function makeInst(src, origin) {
    var it = plainItem(src);
    it.iid = uid('q');
    it.origin = origin;
    it.status = 'pending';
    if (origin === 'ai') it.verify = { ok: src.verify.ok, note: decode(src.verify.note) };
    return it;
  }
  function instFromBank(b) {
    var it = clone(b);
    it.iid = uid('q');
    it.origin = 'bank';
    it.status = 'pending';
    it.verify = { ok: true, note: '문제 은행에 저장된 문항 (' + b.kind + ' · ' + b.school + ')' };
    return it;
  }

  function buildSet() {
    var items = [], notes = [], plan = [];
    S.passages.forEach(function (p, idx) {
      var cnt = S.counts[p.id] || { 상: 0, 중: 0, 하: 0 };
      var label = LABELS[idx];
      if (!p.ref) {
        if (sum(cnt) > 0) notes.push('지문 ' + label + '(' + p.title + ')는 직접 넣은 지문이라 데모에서는 문항을 만들지 않았습니다. 실제 시스템에서는 이 지문으로도 문항이 만들어집니다.');
        return;
      }
      var pool = D.items.filter(function (i) { return i.pid === p.ref; });
      var chosen = [];
      DIFFS.forEach(function (d) {
        var want = Number(cnt[d]) || 0;
        var have = pool.filter(function (i) { return i.diff === d; });
        if (want > have.length) notes.push('데모에는 지문 ' + label + '의 난이도 \'' + d + '\' 예시 문항이 ' + have.length + '개뿐이라 ' + have.length + '개만 넣었습니다.');
        chosen = chosen.concat(have.slice(0, want));
      });
      var picked = pool.filter(function (i) { return chosen.indexOf(i) >= 0; }).map(function (i) { return makeInst(i, 'ai'); });
      var mixed = 0;
      if (S.mix) {
        var b = S.bank.filter(function (x) { return x.pid === p.ref; })[0];
        if (b) { picked.push(instFromBank(b)); mixed = 1; }
      }
      items = items.concat(picked);
      plan.push({
        label: label,
        title: D.passages[p.ref].title,
        rows: picked.map(function (i) { return { type: i.type, diff: i.diff, origin: i.origin }; }),
        mixed: mixed
      });
    });
    balance(items, items.length * 31 + 5);
    var fixed = items.filter(function (i) { return i.verify && !i.verify.ok; }).length;
    return {
      items: items, notes: notes, plan: plan, fixed: fixed,
      at: today(), school: S.school, grade: S.grade, by: S.user
    };
  }

  /* ---------- 화면: 왼쪽 메뉴 ---------- */
  function renderNav() {
    var set = S.set;
    var live = set ? set.items.filter(function (i) { return i.status !== 'rejected'; }).length : 0;
    var pend = set ? set.items.filter(function (i) { return i.status === 'pending'; }).length : 0;
    var links = [
      { g: '변형 문제 만들기' },
      { v: 'input', n: '1', t: '지문 넣기', b: S.passages.length + '개' },
      { v: 'settings', n: '2', t: '출제 설정' },
      { v: 'review', n: '3', t: '검수', b: set ? (pend ? '대기 ' + pend : '완료') : '', off: !set },
      { v: 'output', n: '4', t: '시험지 출력', b: set ? live + '문항' : '' },
      { g: '쌓아 두고 다시 쓰기' },
      { v: 'bank', n: '', t: '문제 은행', b: S.bank.length + '문항' },
      { v: 'material', n: '', t: '수업 자료' }
    ];
    $('#nav').innerHTML = links.map(function (l) {
      if (l.g) return '<div class="nav-group">' + l.g + '</div>';
      var on = S.view === l.v || (S.view === 'generate' && l.v === 'settings');
      return '<button type="button" class="nav-item' + (on ? ' on' : '') + (l.off ? ' off' : '') + '" data-act="go" data-v="' + l.v + '">' +
        (l.n ? '<span class="nav-no">' + l.n + '</span>' : '<span class="nav-no ico">' + (l.v === 'bank' ? '▤' : '✎') + '</span>') +
        '<span class="nav-t">' + l.t + '</span>' + (l.b ? '<span class="nav-b">' + l.b + '</span>' : '') + '</button>';
    }).join('');
    $('#userSel').innerHTML = D.users.map(function (u) {
      return '<option' + (u === S.user ? ' selected' : '') + '>' + u + '</option>';
    }).join('');
  }

  function head(title, desc, right) {
    return '<header class="page-head"><div><h1>' + title + '</h1>' + (desc ? '<p>' + desc + '</p>' : '') + '</div>' + (right || '') + '</header>';
  }

  /* ---------- 1. 지문 넣기 ---------- */
  function fakeCaptureSVG() {
    var lines = ['[18~21] 다음 글을 읽고 물음에 답하시오.', '', '        빈 의자', '골목 끝 수선집 앞에', '다리 하나 짧은 의자가 놓여 있다', '누가 앉았다 갔는지', '방석엔 아직 둥근 자리가 남아', '', '해 질 녘이면 그림자가 먼저 와서', '의자에 앉는다', '나는 한참을 서서', '그 그림자가 일어나기를 기다린다', '', '짧은 다리 밑에 접어 넣은', '낡은 신문지 한 장', '기울어진 것을 바로 세우는 일은', '늘 이렇게 작은 것들의 몫이었다'];
    var y = 34, txt = lines.map(function (l) { var s = '<text x="22" y="' + y + '">' + esc(l) + '</text>'; y += 19; return s; }).join('');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="380" viewBox="0 0 360 380"><rect width="360" height="380" fill="#fdfcf8"/><g transform="rotate(-1.2 180 190)" font-family="serif" font-size="13" fill="#2b2b2b">' + txt + '</g><rect x="0.5" y="0.5" width="359" height="379" fill="none" stroke="#d9d6cc"/></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function viewInput() {
    var hasB = S.passages.some(function (p) { return p.ref === 'B'; });
    var cards = S.passages.map(function (p, i) {
      var info = passageInfo(p);
      return '<article class="p-card">' +
        '<header><span class="p-label">지문 ' + LABELS[i] + '</span><b>' + esc(info.title) + '</b>' +
        '<span class="tag">' + esc(info.genre) + '</span>' +
        (info.figure ? '<span class="tag tag-fig">도표 1개 · 그림 그대로 사용</span>' : '') +
        '<span class="p-src">' + esc(info.source) + '</span>' +
        '<button type="button" class="icon-btn" data-act="del-passage" data-id="' + p.id + '" title="지문 빼기" aria-label="지문 빼기">✕</button></header>' +
        '<details' + (i === S.passages.length - 1 ? ' open' : '') + '><summary>지문 펼쳐 보기</summary><div class="passage">' + info.html + (info.figure || '') + '</div></details>' +
        (info.demo ? '' : '<p class="hint">직접 넣은 지문입니다. 데모에서는 목록에만 들어가고 문항은 예시 지문 2개로만 만들어집니다.</p>') +
        '</article>';
    }).join('');

    var ocrBox;
    if (ocr.state === 'idle') {
      ocrBox = '<div class="paste-zone" tabindex="0" id="pasteZone">' +
        '<b>시험지 캡처를 여기에 붙여 넣으세요</b><span>이 칸을 한 번 누르고 <kbd>Ctrl</kbd>+<kbd>V</kbd></span>' +
        '<button type="button" class="btn ghost sm" data-act="ocr-sample">예시 캡처로 해 보기</button></div>';
    } else if (ocr.state === 'reading') {
      ocrBox = '<div class="ocr-run"><img src="' + ocr.img + '" alt="붙여 넣은 캡처"><div><div class="spinner"></div><b>글자를 읽고 있습니다…</b><p class="hint">문단 나눔, 행 바꿈, 그림 위치까지 함께 정리합니다.</p></div></div>';
    } else {
      ocrBox = '<div class="ocr-run done"><img src="' + ocr.img + '" alt="붙여 넣은 캡처">' +
        '<div class="ocr-result"><div class="demo-chip">예시 출력(데모)</div>' +
        '<p class="hint">데모에서는 붙여 넣은 이미지를 실제로 읽지 않고, 준비해 둔 예시 지문으로 채웁니다.</p>' +
        '<pre>' + esc(D.passages.B.plain) + '</pre>' +
        '<div class="row gap"><button type="button" class="btn" data-act="ocr-add"' + (hasB ? ' disabled' : '') + '>' + (hasB ? '이미 추가된 지문입니다' : '이 지문 추가') + '</button>' +
        '<button type="button" class="btn ghost" data-act="ocr-clear">다시 붙여 넣기</button></div></div></div>';
    }

    return head('지문 넣기', '시험 범위에 새로 들어온 지문을 넣습니다. 글자로 붙여 넣거나, 시험지 캡처를 그대로 붙여 넣으면 글자를 읽어 지문으로 정리합니다.') +
      '<section class="stack">' + cards + '</section>' +
      '<section class="add-grid">' +
      '<div class="panel"><h2>글자로 붙여 넣기</h2>' +
      '<div class="row gap"><input id="newTitle" placeholder="제목 (예: 수능 특강 3강 지문)" class="grow"><select id="newGenre"><option>비문학</option><option>현대시</option><option>현대 소설</option><option>고전 시가</option><option>고전 산문</option><option>수필·극</option></select></div>' +
      '<textarea id="newText" rows="7" placeholder="지문을 붙여 넣으세요.\n여러 지문은 줄에 --- 만 적어 나누면 한 번에 들어갑니다."></textarea>' +
      '<div class="row between"><span class="hint">여러 개를 한 번에: 지문 사이에 <code>---</code> 한 줄</span><button type="button" class="btn" data-act="add-text">지문 추가</button></div></div>' +
      '<div class="panel"><h2>캡처 이미지로 넣기</h2>' + ocrBox + '</div>' +
      '</section>' +
      '<footer class="page-foot">' + (hasB ? '' : '<span class="hint">문학 문항도 보려면 오른쪽 "예시 캡처로 해 보기"로 시 지문을 추가해 보세요.</span>') +
      '<button type="button" class="btn primary" data-act="go" data-v="settings">다음: 출제 설정 →</button></footer>';
  }

  function runOCR(img) {
    ocr = { state: 'reading', img: img };
    render();
    setTimeout(function () {
      if (ocr.state !== 'reading') return;
      ocr.state = 'done';
      if (S.view === 'input') render();
    }, 1500);
  }

  /* ---------- 2. 출제 설정 ---------- */
  function viewSettings() {
    var total = 0;
    var rows = S.passages.map(function (p, i) {
      var info = passageInfo(p);
      var c = S.counts[p.id] || (S.counts[p.id] = { 상: 0, 중: 0, 하: 0 });
      total += p.ref ? sum(c) : 0;
      return '<tr><td><span class="p-label">지문 ' + LABELS[i] + '</span> ' + esc(info.title) + '<div class="hint">' + esc(info.genre) + (info.demo ? '' : ' · 데모에서는 문항을 만들지 않음') + '</div></td>' +
        DIFFS.map(function (d) {
          return '<td><input type="number" min="0" max="5" class="num" data-count="' + p.id + '|' + d + '" value="' + (Number(c[d]) || 0) + '" aria-label="지문 ' + LABELS[i] + ' 난이도 ' + d + ' 문항 수"></td>';
        }).join('') + '<td class="sum">' + sum(c) + '</td></tr>';
    }).join('');
    var mixN = S.mix ? S.passages.filter(function (p) { return p.ref && S.bank.some(function (b) { return b.pid === p.ref; }); }).length : 0;

    return head('출제 설정', '학교와 학년을 고르고, 지문마다 난이도별 문항 수를 정합니다. AI가 출제 계획을 먼저 세운 뒤 문항을 만듭니다.') +
      '<section class="panel"><h2>시험지 머리글</h2><div class="form-grid">' +
      '<label>학원명<input data-bind="academy" value="' + esc(S.academy) + '"></label>' +
      '<label>학교<select data-bind="school">' + D.schools.map(function (s) { return '<option' + (s === S.school ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
      '<label>학년<select data-bind="grade">' + D.grades.map(function (s) { return '<option' + (s === S.grade ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
      '<label class="wide">시험지 제목<input data-bind="exam" value="' + esc(S.exam) + '"></label>' +
      '</div></section>' +
      '<section class="panel"><h2>지문별 문항 수</h2>' +
      '<table class="count-table"><thead><tr><th>지문</th><th>상</th><th>중</th><th>하</th><th>합계</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="opts">' +
      '<label class="check"><input type="checkbox" data-bind-check="mix"' + (S.mix ? ' checked' : '') + '> 문제 은행의 기존 문항 섞기 <span class="hint">같은 지문으로 저장된 문항을 지문마다 1개씩 함께 넣습니다</span></label>' +
      '<label class="check fixed"><input type="checkbox" checked disabled> 다른 AI가 정답·선지 오류 검증 <span class="hint">오류가 나온 문항은 다시 만듭니다</span></label>' +
      '<label class="check fixed"><input type="checkbox" checked disabled> 정답 번호 고르게 배정 <span class="hint">①~⑤가 한쪽으로 몰리지 않게</span></label>' +
      '</div>' +
      '<p class="total">새로 만들 문항 <b>' + total + '</b>개' + (mixN ? ' + 문제 은행 <b>' + mixN + '</b>개' : '') + '</p>' +
      '</section>' +
      '<footer class="page-foot"><button type="button" class="btn ghost" data-act="go" data-v="input">← 지문 넣기</button>' +
      '<button type="button" class="btn primary" data-act="generate"' + (total + mixN ? '' : ' disabled') + '>출제 시작</button></footer>';
  }

  /* ---------- 생성·검증 진행 ---------- */
  function viewGenerate() {
    return head('문항 만드는 중', '<span class="demo-chip">예시 출력(데모)</span> 실제 AI를 부르지 않고, 미리 만들어 둔 예시 문항으로 진행 과정을 보여 줍니다.') +
      '<section class="panel"><ol class="progress" id="progress"></ol></section>';
  }

  function startGenerate() {
    if (generating) return;
    if (S.set && !confirm('검수 중인 문항이 있습니다. 새로 만든 문항으로 바꿀까요?')) return;
    var set = buildSet();
    if (!set.items.length) {
      toast(set.notes[0] || '만들 문항이 없습니다. 문항 수를 정해 주세요.');
      return;
    }
    generating = true;
    S.view = 'generate';
    render();
    var demoPs = S.passages.filter(function (p) { return p.ref; });
    var figs = demoPs.filter(function (p) { return D.passages[p.ref].figure; }).length;
    var ai = set.items.filter(function (i) { return i.origin === 'ai'; }).length;
    var steps = [
      ['지문 정리', '지문 ' + demoPs.length + '개' + (figs ? ', 도표 ' + figs + '개(그림 그대로)' : '') + ' 확인'],
      ['출제 계획', set.plan.map(function (p) { return '지문 ' + p.label + ' ' + p.rows.length + '문항'; }).join(' / ') + ' — 유형과 난이도 배분'],
      ['문항 작성', ai + '문항 초안 작성 · 정답과 해설 포함'],
      ['검증 AI 확인', set.fixed ? set.fixed + '문항에서 정답·선지 오류 발견' : '오류 없음'],
      ['오류 문항 다시 만들기', set.fixed ? set.fixed + '문항 다시 만들어 재검증 통과' : '다시 만들 문항 없음'],
      ['정답 번호 배정', distText(set.items)]
    ];
    var k = 0;
    function tick() {
      var el = $('#progress');
      if (el) {
        el.innerHTML = steps.map(function (s, i) {
          var st = i < k ? 'done' : i === k ? 'now' : '';
          return '<li class="' + st + '"><b>' + s[0] + '</b><span>' + (i <= k ? s[1] : '') + '</span></li>';
        }).join('');
      }
      if (k < steps.length) { k++; setTimeout(tick, 650); return; }
      setTimeout(finish, 500);
    }
    function finish() {
      generating = false;
      S.set = set;
      S.picks = {}; S.editing = null; S.rejecting = null; S.solve = false;
      S.altUsed = { A: 0, B: 0 };
      S.printSrc = 'set';
      S.view = 'review';
      save();
      render();
      toast(set.items.length + '문항을 만들었습니다. 검수해 주세요.');
    }
    tick();
  }

  /* ---------- 3. 검수 ---------- */
  function liveItems() { return S.set ? S.set.items.filter(function (i) { return i.status !== 'rejected'; }) : []; }

  function distBars(items) {
    var d = dist(items), max = Math.max.apply(null, d.concat([1]));
    return '<div class="dist" title="정답 번호 분포">' + d.map(function (n, i) {
      return '<div class="dist-col"><em>' + n + '</em><div class="dist-bar" style="height:' + Math.round(n / max * 22) + 'px"></div><span>' + CIRC[i] + '</span></div>';
    }).join('') + '</div>';
  }

  function itemTags(it, withPassage) {
    var t = '';
    if (withPassage) t += '<span class="tag">지문 ' + passageLabel(it.pid) + '</span>';
    t += '<span class="tag">' + esc(it.type) + '</span><span class="tag diff d-' + it.diff + '">난이도 ' + it.diff + '</span>';
    return t;
  }

  function choiceList(it, mode) {
    // mode: 'show' 정답 표시, 'solve' 풀어 보기
    var pick = S.picks[it.iid];
    var answered = pick != null;
    return '<ol class="choices">' + it.choices.map(function (c, i) {
      var cls = '';
      if (mode === 'show' && i === it.ans) cls = 'correct';
      if (mode === 'solve' && answered) {
        if (i === it.ans) cls = 'correct';
        else if (i === pick) cls = 'wrong';
      }
      var inner = '<span class="cn">' + CIRC[i] + '</span><span>' + esc(c.t) + '</span>';
      if (mode === 'solve' && !answered) {
        return '<li><button type="button" class="choice-btn" data-act="pick" data-id="' + it.iid + '" data-i="' + i + '">' + inner + '</button></li>';
      }
      return '<li class="' + cls + '">' + inner + '</li>';
    }).join('') + '</ol>';
  }

  function explain(it) {
    return '<div class="explain"><p><b>정답 ' + CIRC[it.ans] + '</b> ' + esc(it.choices[it.ans].why) + '</p>' +
      '<p class="wrongs">' + it.choices.map(function (c, i) { return i === it.ans ? '' : '<span>' + CIRC[i] + ' ' + esc(c.why) + '</span>'; }).join('') + '</p></div>';
  }

  function editor(it, ctx) {
    var tagRow = ctx === 'bank'
      ? '<div class="row gap"><label>유형<input name="type" value="' + esc(it.type) + '"></label><label>난이도<select name="diff">' + DIFFS.map(function (d) { return '<option' + (d === it.diff ? ' selected' : '') + '>' + d + '</option>'; }).join('') + '</select></label></div>'
      : '';
    return '<form class="editor" data-form="' + ctx + '" data-id="' + (it.iid || it.bid) + '">' + tagRow +
      '<label>발문<textarea name="stem" rows="2">' + esc(it.stem) + '</textarea></label>' +
      '<label>&lt;보기&gt; (없으면 비워 두세요)<textarea name="box" rows="2">' + esc(it.box || '') + '</textarea></label>' +
      '<div class="ed-choices"><div class="hint">선지 · 정답에 표시하고, 오른쪽 칸에 해설을 적습니다</div>' +
      it.choices.map(function (c, i) {
        return '<div class="ed-choice"><label class="ed-ans" title="정답"><input type="radio" name="ans" value="' + i + '"' + (i === it.ans ? ' checked' : '') + '>' + CIRC[i] + '</label>' +
          '<input name="t' + i + '" value="' + esc(c.t) + '" aria-label="선지 ' + (i + 1) + '">' +
          '<input name="w' + i + '" value="' + esc(c.why) + '" class="why" aria-label="선지 ' + (i + 1) + ' 해설"></div>';
      }).join('') + '</div>' +
      '<div class="row gap end"><button type="button" class="btn ghost" data-act="edit-cancel">취소</button><button type="submit" class="btn">수정 저장</button></div></form>';
  }

  var REASONS = ['정답이 틀림', '정답이 2개 이상', '선지가 애매함', '난이도가 안 맞음', '학교 출제 경향과 다름'];

  function statusPill(it) {
    var m = { pending: ['대기', 'st-pending'], approved: ['승인', 'st-ok'], edited: ['수정 후 승인', 'st-ok'], rejected: ['제외', 'st-no'] }[it.status];
    return '<span class="pill ' + m[1] + '">' + m[0] + '</span>';
  }

  function qCard(it, no) {
    var rejected = it.status === 'rejected';
    var mode = S.solve ? 'solve' : 'show';
    var originTag = it.origin === 'bank'
      ? '<span class="tag tag-bank">문제 은행 · ' + esc(it.kind || '') + '</span>'
      : '<span class="demo-chip">예시 출력(데모)</span>';
    var verifyTag = it.verify
      ? '<span class="tag ' + (it.verify.ok ? 'v-ok' : 'v-fix') + '" title="' + esc(it.verify.note) + '">' + (it.verify.ok ? '검증 통과' : '오류 발견 → 다시 만듦') + '</span>'
      : '';
    var body;
    if (S.editing === it.iid) {
      body = editor(it, 'set');
    } else {
      body = '<p class="stem">' + esc(it.stem) + '</p>' +
        (it.box ? '<div class="box"><span>&lt;보기&gt;</span>' + esc(it.box) + '</div>' : '') +
        choiceList(it, rejected ? 'show' : mode) +
        (S.solve && S.picks[it.iid] == null && !rejected
          ? '<p class="hint">선지를 골라 보세요. 고르면 정답과 해설이 나옵니다.</p>'
          : '<details class="ex"' + (S.solve ? ' open' : '') + '><summary>해설 보기</summary>' + explain(it) + '</details>') +
        (it.verify ? '<p class="vnote">검증 기록 · ' + esc(it.verify.note) + '</p>' : '');
    }
    var actions = '';
    if (S.editing !== it.iid) {
      if (rejected) {
        actions = '<span class="hint">제외 사유: ' + esc(it.reason) + '</span><button type="button" class="btn ghost sm" data-act="restore" data-id="' + it.iid + '">되살리기</button>';
      } else if (S.rejecting === it.iid) {
        actions = '<span class="hint">왜 빼나요?</span>' + REASONS.map(function (r) {
          return '<button type="button" class="btn ghost sm" data-act="reject" data-id="' + it.iid + '" data-r="' + esc(r) + '">' + r + '</button>';
        }).join('') + '<button type="button" class="link-btn" data-act="reject-cancel">취소</button>';
      } else {
        actions =
          '<button type="button" class="btn sm' + (it.status === 'approved' || it.status === 'edited' ? ' on' : '') + '" data-act="approve" data-id="' + it.iid + '">✓ 승인</button>' +
          '<button type="button" class="btn ghost sm" data-act="edit" data-id="' + it.iid + '">수정</button>' +
          '<button type="button" class="btn ghost sm" data-act="reject-ask" data-id="' + it.iid + '">제외</button>' +
          (it.origin === 'ai' ? '<button type="button" class="btn ghost sm" data-act="regen" data-id="' + it.iid + '">↻ 다시 만들기</button>' : '');
      }
    }
    return '<article class="q-card' + (rejected ? ' is-rejected' : '') + '" id="' + it.iid + '">' +
      '<header><span class="qno">' + (rejected ? '–' : no) + '</span>' + itemTags(it, false) + originTag + verifyTag + statusPill(it) +
      (it.editedBy ? '<span class="hint">수정: ' + esc(it.editedBy) + '</span>' : '') + '</header>' +
      body + '<footer class="q-actions">' + actions + '</footer></article>';
  }

  function viewReview() {
    if (!S.set) {
      return head('검수', '') + '<section class="empty"><p>아직 만든 문항이 없습니다.</p><button type="button" class="btn primary" data-act="go" data-v="settings">출제 설정으로</button></section>';
    }
    var set = S.set, live = liveItems();
    var c = { pending: 0, ok: 0, rej: 0 };
    set.items.forEach(function (i) { if (i.status === 'pending') c.pending++; else if (i.status === 'rejected') c.rej++; else c.ok++; });
    var solved = Object.keys(S.picks).filter(function (k) { return set.items.some(function (i) { return i.iid === k; }); });
    var right = solved.filter(function (k) { var it = set.items.find(function (i) { return i.iid === k; }); return it && it.ans === S.picks[k]; }).length;
    var unsaved = set.items.filter(function (i) { return (i.status === 'approved' || i.status === 'edited') && !i.savedBid; }).length;

    var planHTML = '<details class="panel plan"><summary><b>출제 계획 · 검증 기록</b> <span class="hint">' + set.at + ' · ' + esc(set.school) + ' ' + esc(set.grade) + ' · ' + esc(set.by) + '</span></summary>' +
      '<div class="plan-grid">' + set.plan.map(function (p) {
        return '<div><h3>지문 ' + p.label + ' · ' + esc(p.title) + '</h3><ul>' + p.rows.map(function (r) {
          return '<li><span class="tag diff d-' + r.diff + '">' + r.diff + '</span> ' + esc(r.type) + (r.origin === 'bank' ? ' <span class="hint">(문제 은행)</span>' : '') + '</li>';
        }).join('') + '</ul></div>';
      }).join('') + '</div>' +
      '<h3>검증 AI 기록</h3><ul class="vlog">' + set.items.filter(function (i) { return i.verify && !i.verify.ok; }).map(function (i) {
        return '<li>' + esc(i.type) + ' (지문 ' + passageLabel(i.pid) + ') — ' + esc(i.verify.note) + '</li>';
      }).join('') + '<li>정답 번호 배정 — ' + distText(set.items) + '</li></ul>' +
      (set.notes.length ? '<ul class="notes">' + set.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '') +
      '</details>';

    var no = 0, html = '', lastPid = null;
    set.items.forEach(function (it) {
      if (it.pid !== lastPid) {
        if (lastPid) html += '</section>';
        lastPid = it.pid;
        var d = D.passages[it.pid];
        html += '<section class="group"><details class="passage-peek"><summary><span class="p-label">지문 ' + passageLabel(it.pid) + '</span> ' + esc(d.title) + ' <span class="hint">펼쳐서 지문 보며 검수</span></summary><div class="passage">' + passageHTML(it.pid) + '</div></details>';
      }
      if (it.status !== 'rejected') no++;
      html += qCard(it, no);
    });
    if (lastPid) html += '</section>';

    var bar = '<div class="review-bar">' +
      '<div class="counts"><span><b>' + set.items.length + '</b> 전체</span><span class="c-ok"><b>' + c.ok + '</b> 승인</span><span class="c-pend"><b>' + c.pending + '</b> 대기</span><span class="c-no"><b>' + c.rej + '</b> 제외</span></div>' +
      '<div class="dist-wrap"><span class="hint">정답 분포</span>' + distBars(live) + '</div>' +
      '<label class="switch"><input type="checkbox" data-act="solve-toggle"' + (S.solve ? ' checked' : '') + '><span>직접 풀어 보기</span></label>' +
      (S.solve ? '<span class="score">' + solved.length + '문항 풀이 · ' + right + '개 맞힘 <button type="button" class="link-btn" data-act="picks-clear">기록 지우기</button></span>' : '') +
      '</div>' +
      '<div class="row gap wrap tools">' +
      '<button type="button" class="btn ghost sm" data-act="approve-all">대기 문항 모두 승인</button>' +
      '<button type="button" class="btn ghost sm" data-act="rebalance">정답 번호 다시 고르게</button>' +
      '<button type="button" class="btn sm" data-act="save-bank"' + (unsaved ? '' : ' disabled') + '>승인 문항 문제 은행에 저장' + (unsaved ? ' (' + unsaved + ')' : '') + '</button>' +
      '<button type="button" class="btn primary sm" data-act="go" data-v="output">시험지로 →</button></div>';

    return head('검수', '선생님이 문항을 직접 풀어 보고 승인·수정·제외합니다. 뺀 문항은 번호가 다시 매겨지고, 정답 분포도 바로 바뀝니다.') +
      bar + planHTML + html;
  }

  /* ---------- 4. 시험지 출력 ---------- */
  function outputItems() {
    if (S.printSrc === 'bank') {
      return S.bankSel.map(function (id) { return S.bank.find(function (b) { return b.bid === id; }); }).filter(Boolean)
        .sort(function (a, b) { return a.pid < b.pid ? -1 : a.pid > b.pid ? 1 : 0; });
    }
    return liveItems();
  }

  function paperHeader(sub) {
    return '<div class="ph"><div class="ph-l">' + esc(S.academy) + '</div><div class="ph-c">' + esc(sub) + '</div>' +
      '<div class="ph-r">' + esc(S.school) + ' ' + esc(S.grade) + '<span class="name-box">이름 ________</span></div></div>';
  }

  function paperHTML(items) {
    if (!items.length) return '';
    var groups = [], cur = null;
    items.forEach(function (it) {
      if (!cur || cur.pid !== it.pid) { cur = { pid: it.pid, items: [] }; groups.push(cur); }
      cur.items.push(it);
    });
    var n = 0;
    var body = groups.map(function (g) {
      var from = n + 1, to = n + g.items.length;
      var qs = g.items.map(function (it) {
        n++;
        return '<div class="pq"><p class="pq-stem"><b>' + n + '.</b> ' + esc(it.stem) + '</p>' +
          (it.box ? '<div class="pq-box"><span>&lt;보기&gt;</span>' + esc(it.box) + '</div>' : '') +
          '<ol class="pq-ch">' + it.choices.map(function (c, i) { return '<li><span>' + CIRC[i] + '</span> ' + esc(c.t) + '</li>'; }).join('') + '</ol></div>';
      }).join('');
      return '<div class="pg"><p class="pg-range">[' + from + (to > from ? '～' + to : '') + '] 다음 글을 읽고 물음에 답하시오.</p><div class="pg-passage">' + passageHTML(g.pid) + '</div>' + qs + '</div>';
    }).join('');
    var paper1 = '<div class="paper">' + paperHeader(S.exam) + '<div class="paper-body">' + body + '</div></div>';
    if (!S.withAnswers) return paper1;
    var table = '<table class="ans-table"><tr><th>번호</th>' + items.map(function (_, i) { return '<td>' + (i + 1) + '</td>'; }).join('') + '</tr>' +
      '<tr><th>정답</th>' + items.map(function (it) { return '<td>' + CIRC[it.ans] + '</td>'; }).join('') + '</tr></table>';
    var exps = items.map(function (it, i) {
      return '<div class="pe"><p><b>' + (i + 1) + '. 정답 ' + CIRC[it.ans] + '</b> <span class="pe-tag">' + esc(it.type) + ' · ' + it.diff + '</span></p>' +
        '<p>' + esc(it.choices[it.ans].why) + '</p>' +
        '<p class="pe-w">' + it.choices.map(function (c, k) { return k === it.ans ? '' : CIRC[k] + ' ' + esc(c.why) + ' '; }).join('') + '</p></div>';
    }).join('');
    return paper1 + '<div class="paper answers">' + paperHeader('정답과 해설') + table + '<div class="paper-body">' + exps + '</div></div>';
  }

  function viewOutput() {
    var setN = liveItems().length, bankN = S.bankSel.length;
    if (S.printSrc === 'set' && !S.set && bankN) S.printSrc = 'bank';
    var items = outputItems();
    var pend = S.printSrc === 'set' ? items.filter(function (i) { return i.status === 'pending'; }).length : 0;
    return head('시험지 출력', '지문과 문제를 먼저 싣고, 다음 장에 정답과 해설을 싣습니다. 머리글에는 학원명·학교·학년이 들어갑니다.') +
      '<section class="panel out-ctl">' +
      '<div class="seg" role="tablist">' +
      '<button type="button" role="tab" class="' + (S.printSrc === 'set' ? 'on' : '') + '" data-act="src" data-v="set">이번에 만든 문항 (' + setN + ')</button>' +
      '<button type="button" role="tab" class="' + (S.printSrc === 'bank' ? 'on' : '') + '" data-act="src" data-v="bank">문제 은행에서 고른 문항 (' + bankN + ')</button></div>' +
      '<div class="form-grid">' +
      '<label>학원명<input data-bind="academy" value="' + esc(S.academy) + '"></label>' +
      '<label>학교<select data-bind="school">' + D.schools.map(function (s) { return '<option' + (s === S.school ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
      '<label>학년<select data-bind="grade">' + D.grades.map(function (s) { return '<option' + (s === S.grade ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
      '<label class="wide">시험지 제목<input data-bind="exam" value="' + esc(S.exam) + '"></label></div>' +
      '<div class="row between wrap">' +
      '<label class="check"><input type="checkbox" data-bind-check="withAnswers"' + (S.withAnswers ? ' checked' : '') + '> 다음 장에 정답과 해설 싣기</label>' +
      '<div class="row gap">' + (items.length ? '<span class="hint">정답 분포 ' + distText(items) + '</span>' : '') +
      '<button type="button" class="btn primary" data-act="print-paper"' + (items.length ? '' : ' disabled') + '>인쇄 · PDF로 저장</button></div></div>' +
      (pend ? '<p class="warn">검수 대기 문항 ' + pend + '개가 포함돼 있습니다. <button type="button" class="link-btn" data-act="go" data-v="review">검수로 돌아가기</button></p>' : '') +
      '<p class="hint">인쇄 창에서 대상을 "PDF로 저장"으로 고르면 PDF 파일이 됩니다.</p>' +
      '</section>' +
      (items.length
        ? '<section class="preview">' + paperHTML(items) + '</section>'
        : '<section class="empty"><p>' + (S.printSrc === 'bank' ? '문제 은행에서 문항을 골라 주세요.' : '이번에 만든 문항이 없습니다.') + '</p><button type="button" class="btn" data-act="go" data-v="' + (S.printSrc === 'bank' ? 'bank' : 'settings') + '">' + (S.printSrc === 'bank' ? '문제 은행 열기' : '출제 설정으로') + '</button></section>');
  }

  /* ---------- 문제 은행 ---------- */
  function bankFiltered() {
    var f = S.filt, q = f.q.trim();
    return S.bank.filter(function (b) {
      return (!f.school || b.school === f.school) && (!f.grade || b.grade === f.grade) && (!f.diff || b.diff === f.diff) &&
        (!f.type || b.type === f.type) && (!f.pid || b.pid === f.pid) && (!f.kind || b.kind === f.kind) &&
        (!q || (b.stem + ' ' + b.choices.map(function (c) { return c.t; }).join(' ')).indexOf(q) >= 0);
    });
  }

  function sel(name, label, opts) {
    return '<label>' + label + '<select data-filt="' + name + '"><option value="">전체</option>' + opts.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '"' + (S.filt[name] === v ? ' selected' : '') + '>' + esc(t) + '</option>';
    }).join('') + '</select></label>';
  }

  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

  function bankList() {
    var list = bankFiltered();
    if (!list.length) return '<p class="empty">조건에 맞는 문항이 없습니다.</p>';
    return list.map(function (b) {
      var on = S.bankSel.indexOf(b.bid) >= 0, open = S.bankOpen === b.bid, editing = S.editing === b.bid;
      return '<article class="b-row' + (on ? ' sel' : '') + '">' +
        '<div class="b-main"><label class="b-check"><input type="checkbox" data-act="bank-pick" data-id="' + b.bid + '"' + (on ? ' checked' : '') + ' aria-label="선택"></label>' +
        '<button type="button" class="b-stem" data-act="bank-open" data-id="' + b.bid + '">' + esc(b.stem) + '</button>' +
        '<div class="b-tags"><span class="tag">' + esc(b.school) + ' ' + esc(b.grade) + '</span><span class="tag">지문 · ' + esc(D.passages[b.pid].title) + '</span>' +
        '<span class="tag">' + esc(b.type) + '</span><span class="tag diff d-' + b.diff + '">' + b.diff + '</span>' +
        '<span class="tag ' + (b.kind === '기출' ? 'tag-bank' : 'tag-var') + '">' + esc(b.kind) + '</span></div>' +
        '<div class="b-meta">' + esc(b.by) + ' · ' + esc(b.at) + (b.editedBy ? '<br>수정 ' + esc(b.editedBy) + ' · ' + esc(b.editedAt) : '') + '</div></div>' +
        (open || editing ? '<div class="b-detail">' + (editing ? editor(b, 'bank') :
          (b.box ? '<div class="box"><span>&lt;보기&gt;</span>' + esc(b.box) + '</div>' : '') +
          '<ol class="choices">' + b.choices.map(function (c, i) { return '<li class="' + (i === b.ans ? 'correct' : '') + '"><span class="cn">' + CIRC[i] + '</span><span>' + esc(c.t) + '</span></li>'; }).join('') + '</ol>' +
          '<details class="ex"><summary>해설 보기</summary><div class="explain"><p><b>정답 ' + CIRC[b.ans] + '</b> ' + esc(b.choices[b.ans].why) + '</p></div></details>' +
          '<div class="row gap end"><button type="button" class="btn ghost sm" data-act="bank-del" data-id="' + b.bid + '">삭제</button><button type="button" class="btn ghost sm" data-act="bank-edit" data-id="' + b.bid + '">수정</button></div>') + '</div>' : '') +
        '</article>';
    }).join('');
  }

  function viewBank() {
    var types = uniq(S.bank.map(function (b) { return b.type; }));
    var refs = uniq(S.bank.map(function (b) { return b.pid; })).map(function (r) { return [r, D.passages[r].title]; });
    var n = bankFiltered().length;
    return head('문제 은행', '만든 문항과 기출을 학교·학년·난이도·유형으로 골라 시험지로 묶습니다. 여섯 분 모두 보고 고칠 수 있고, 누가 고쳤는지 남습니다.') +
      '<section class="panel filters"><div class="filter-grid">' +
      sel('school', '학교', D.schools) + sel('grade', '학년', D.grades) + sel('diff', '난이도', DIFFS) +
      sel('type', '유형', types) + sel('pid', '출처 지문', refs) + sel('kind', '구분', ['변형', '기출']) +
      '<label class="wide">검색<input id="bankQ" value="' + esc(S.filt.q) + '" placeholder="발문이나 선지 글자"></label></div></section>' +
      '<div class="row between wrap bank-bar"><span><b>' + n + '</b>문항 · 선택 <b>' + S.bankSel.length + '</b></span>' +
      '<div class="row gap"><button type="button" class="btn ghost sm" data-act="bank-all">보이는 문항 모두 선택</button>' +
      '<button type="button" class="btn ghost sm" data-act="bank-none">선택 해제</button>' +
      '<button type="button" class="btn primary sm" data-act="bank-print"' + (S.bankSel.length ? '' : ' disabled') + '>선택 문항으로 시험지 만들기</button></div></div>' +
      '<section class="b-list" id="bankList">' + bankList() + '</section>' +
      '<p class="hint">변형 문제를 만들 때 "문제 은행의 기존 문항 섞기"를 켜면 여기 문항이 함께 들어갑니다. 지금 쓰는 문제 은행과는 따로 운영됩니다.</p>';
  }

  /* ---------- 수업 자료 ---------- */
  function materialHTML(ref, ver) {
    var m = D.materials[ref], teacher = ver === 'teacher';
    var secs = m.sections.map(function (s) {
      return '<h3>' + esc(s.h) + '</h3><table class="ws"><tbody>' + s.rows.map(function (r) {
        return '<tr><th>' + esc(r.q) + '</th><td>' + (teacher ? '<span class="ans">' + esc(r.a) + '</span>' : '<span class="blank"></span>') + '</td></tr>';
      }).join('') + '</tbody></table>';
    }).join('');
    var notes = teacher ? '<div class="t-notes"><h3>수업 포인트 (교사용)</h3><ul>' + m.teacher.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' : '';
    return '<div class="paper ws-paper">' + paperHeader(m.title + ' · 분석 학습지 (' + (teacher ? '교사용' : '학생용') + ')') +
      '<div class="pg-passage ws-passage">' + passageHTML(ref) + '</div>' + secs + notes + '</div>';
  }

  function viewMaterial() {
    var refs = S.passages.filter(function (p) { return p.ref; }).map(function (p) { return p.ref; });
    if (refs.indexOf(S.mat.ref) < 0) S.mat.ref = refs[0] || 'A';
    var ref = S.mat.ref;
    return head('수업 자료', '지문을 넣으면 작품·지문 분석을 학습지로 만듭니다. 학생용은 빈칸으로, 교사용은 답과 수업 포인트까지 담습니다.') +
      '<section class="panel out-ctl"><div class="row between wrap">' +
      '<div class="row gap wrap"><div class="seg">' + (refs.length ? refs : ['A']).map(function (r) {
        return '<button type="button" class="' + (r === ref ? 'on' : '') + '" data-act="mat-ref" data-v="' + r + '">지문 ' + passageLabel(r) + ' · ' + esc(D.passages[r].title) + '</button>';
      }).join('') + '</div>' +
      '<div class="seg"><button type="button" class="' + (S.mat.ver === 'student' ? 'on' : '') + '" data-act="mat-ver" data-v="student">학생용</button>' +
      '<button type="button" class="' + (S.mat.ver === 'teacher' ? 'on' : '') + '" data-act="mat-ver" data-v="teacher">교사용</button></div></div>' +
      '<div class="row gap"><button type="button" class="btn ghost" data-act="mat-doc">워드 파일로 받기</button><button type="button" class="btn primary" data-act="mat-print">인쇄 · PDF로 저장</button></div></div>' +
      '<p class="hint"><span class="demo-chip">예시 출력(데모)</span> 분석 내용은 미리 써 둔 예시입니다. 워드 파일은 데모용 간이 형식(.doc)으로 내려받습니다.</p></section>' +
      '<section class="preview">' + materialHTML(ref, S.mat.ver) + '</section>';
  }

  function downloadDoc(ref, ver) {
    var css = 'body{font-family:"Malgun Gothic",sans-serif;font-size:11pt;line-height:1.6}h3{font-size:12pt;margin:14pt 0 4pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:4pt 6pt;vertical-align:top;text-align:left}th{width:32%;background:#f2f2f2}.blank{display:inline-block;height:28pt}.ph{border-bottom:2px solid #000;margin-bottom:10pt;font-weight:bold}.name-box{margin-left:16pt;font-weight:normal}.fig table{width:auto}.poem p{margin:0 0 8pt}.ans{color:#1d4ed8}';
    var html = '<html><head><meta charset="utf-8"><title>수업 자료</title><style>' + css + '</style></head><body>' + materialHTML(ref, ver) + '<p style="color:#888;font-size:9pt">예시 출력(데모)</p></body></html>';
    var blob = new Blob(['﻿' + html], { type: 'application/msword' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '수업자료_' + D.passages[ref].title.replace(/\s+/g, '') + '_' + (ver === 'teacher' ? '교사용' : '학생용') + '.doc';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- 인쇄 ---------- */
  function doPrint(html) {
    $('#print-root').innerHTML = html + '<div class="print-foot">예시 출력(데모) · 제안용 시제품에서 만든 인쇄물</div>';
    window.print();
  }

  /* ---------- 그리기 ---------- */
  var VIEWS = { input: viewInput, settings: viewSettings, generate: viewGenerate, review: viewReview, output: viewOutput, bank: viewBank, material: viewMaterial };

  function render() {
    if (!VIEWS[S.view] || (S.view === 'generate' && !generating)) S.view = S.set ? 'review' : 'input';
    renderNav();
    $('#main').innerHTML = VIEWS[S.view]();
  }

  function go(v) {
    if (generating) return;
    S.view = v;
    S.editing = null; S.rejecting = null;
    save();
    render();
    $('#main').scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function findInst(id) { return S.set && S.set.items.find(function (i) { return i.iid === id; }); }

  function saveToBank() {
    var n = 0, upd = 0;
    S.set.items.forEach(function (it) {
      if ((it.status !== 'approved' && it.status !== 'edited') || it.savedBid) return;
      if (it.origin === 'bank' && it.bid) {
        var b = S.bank.find(function (x) { return x.bid === it.bid; });
        if (b && it.status === 'edited') {
          b.stem = it.stem; b.box = it.box; b.choices = clone(it.choices); b.ans = it.ans;
          b.editedBy = S.user; b.editedAt = today(); upd++;
        }
        it.savedBid = it.bid;
        return;
      }
      var nb = {
        bid: uid('b'), src: it.src, pid: it.pid, type: it.type, diff: it.diff, stem: it.stem, box: it.box,
        choices: clone(it.choices), ans: it.ans, kind: '변형', school: S.set.school, grade: S.set.grade,
        by: it.editedBy || S.user, at: today()
      };
      S.bank.unshift(nb);
      it.savedBid = nb.bid;
      n++;
    });
    toast(n ? n + '문항을 문제 은행에 저장했습니다' + (upd ? ' (기존 문항 ' + upd + '개 수정 반영)' : '') + '.' : upd ? '기존 문항 ' + upd + '개에 수정 내용을 반영했습니다.' : '저장할 승인 문항이 없습니다.');
  }

  /* ---------- 이벤트 ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var act = el.getAttribute('data-act'), id = el.getAttribute('data-id'), v = el.getAttribute('data-v');
    var it;
    switch (act) {
      case 'go': go(v); return;
      case 'reset':
        if (!confirm('예시 데이터를 처음 상태로 되돌릴까요? 이 브라우저에 저장된 내용이 지워집니다.')) return;
        localStorage.removeItem(KEY);
        S = fresh(); ocr = { state: 'idle', img: '' }; generating = false;
        render(); toast('처음 상태로 되돌렸습니다.');
        return;

      // 지문
      case 'del-passage':
        if (!confirm('이 지문을 목록에서 뺄까요?')) return;
        S.passages = S.passages.filter(function (p) { return p.id !== id; });
        break;
      case 'add-text': {
        var text = $('#newText').value.trim();
        if (!text) { toast('지문을 붙여 넣어 주세요.'); return; }
        var parts = text.split(/\n\s*-{3,}\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        var base = $('#newTitle').value.trim(), genre = $('#newGenre').value;
        parts.forEach(function (t, k) {
          var pid = uid('p');
          var firstLine = t.split('\n')[0].slice(0, 18);
          S.passages.push({ id: pid, ref: null, title: base ? base + (parts.length > 1 ? ' (' + (k + 1) + ')' : '') : firstLine, genre: genre, text: t });
          S.counts[pid] = { 상: 1, 중: 1, 하: 1 };
        });
        toast('지문 ' + parts.length + '개를 추가했습니다.');
        break;
      }
      case 'ocr-sample': runOCR(fakeCaptureSVG()); return;
      case 'ocr-clear': ocr = { state: 'idle', img: '' }; break;
      case 'ocr-add':
        if (!S.passages.some(function (p) { return p.ref === 'B'; })) {
          S.passages.push({ id: 'p-B', ref: 'B' });
          if (!S.counts['p-B']) S.counts['p-B'] = { 상: 2, 중: 2, 하: 0 };
          toast('지문 나(빈 의자)를 추가했습니다.');
        }
        ocr = { state: 'idle', img: '' };
        break;

      // 생성
      case 'generate': startGenerate(); return;

      // 검수
      case 'approve':
        it = findInst(id); if (!it) return;
        it.status = it.status === 'approved' || it.status === 'edited' ? 'pending' : (it.editedBy ? 'edited' : 'approved');
        break;
      case 'approve-all':
        S.set.items.forEach(function (i) { if (i.status === 'pending') i.status = i.editedBy ? 'edited' : 'approved'; });
        toast('대기 문항을 모두 승인했습니다.');
        break;
      case 'edit': S.editing = id; S.rejecting = null; break;
      case 'edit-cancel': S.editing = null; break;
      case 'reject-ask': S.rejecting = id; S.editing = null; break;
      case 'reject-cancel': S.rejecting = null; break;
      case 'reject':
        it = findInst(id); if (!it) return;
        it.status = 'rejected'; it.reason = el.getAttribute('data-r'); S.rejecting = null;
        toast('문항을 뺐습니다. 번호를 다시 매겼습니다.');
        break;
      case 'restore':
        it = findInst(id); if (!it) return;
        it.status = 'pending'; it.reason = '';
        break;
      case 'regen': {
        it = findInst(id); if (!it) return;
        var pool = D.alternates[it.pid] || [], k = S.altUsed[it.pid] || 0;
        if (k >= pool.length) {
          toast('데모에는 이 지문의 예비 문항이 더 없습니다. 실제 시스템에서는 원하는 만큼 다시 만듭니다.');
          return;
        }
        var nu = makeInst(pool[k], 'ai');
        moveAns(nu, it.ans); // 정답 번호 분포를 유지
        nu.regenerated = true;
        S.altUsed[it.pid] = k + 1;
        var idx = S.set.items.indexOf(it);
        S.set.items[idx] = nu;
        delete S.picks[it.iid];
        toast('새 문항으로 바꿨습니다. (예시 출력)');
        break;
      }
      case 'rebalance':
        balance(liveItems(), Date.now() % 9973);
        S.picks = {};
        toast('정답 번호를 다시 배정했습니다: ' + distText(liveItems()));
        break;
      case 'solve-toggle': S.solve = el.checked; break;
      case 'pick': S.picks[id] = Number(el.getAttribute('data-i')); break;
      case 'picks-clear': S.picks = {}; break;
      case 'save-bank': saveToBank(); break;

      // 출력
      case 'src': S.printSrc = v; break;
      case 'print-paper': doPrint(paperHTML(outputItems())); return;

      // 문제 은행
      case 'bank-pick':
        if (el.checked) { if (S.bankSel.indexOf(id) < 0) S.bankSel.push(id); }
        else S.bankSel = S.bankSel.filter(function (x) { return x !== id; });
        break;
      case 'bank-open': S.bankOpen = S.bankOpen === id ? null : id; S.editing = null; break;
      case 'bank-edit': S.editing = id; S.bankOpen = id; break;
      case 'bank-del':
        if (!confirm('이 문항을 문제 은행에서 삭제할까요?')) return;
        S.bank = S.bank.filter(function (b) { return b.bid !== id; });
        S.bankSel = S.bankSel.filter(function (x) { return x !== id; });
        toast('삭제했습니다.');
        break;
      case 'bank-all':
        bankFiltered().forEach(function (b) { if (S.bankSel.indexOf(b.bid) < 0) S.bankSel.push(b.bid); });
        break;
      case 'bank-none': S.bankSel = []; break;
      case 'bank-print': S.printSrc = 'bank'; go('output'); return;

      // 수업 자료
      case 'mat-ref': S.mat.ref = v; break;
      case 'mat-ver': S.mat.ver = v; break;
      case 'mat-print': doPrint(materialHTML(S.mat.ref, S.mat.ver)); return;
      case 'mat-doc': downloadDoc(S.mat.ref, S.mat.ver); toast('워드 파일을 내려받았습니다. (예시 출력)'); return;
      default: return;
    }
    save();
    render();
  });

  document.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    var ctx = f.getAttribute('data-form'), id = f.getAttribute('data-id');
    var target = ctx === 'bank' ? S.bank.find(function (b) { return b.bid === id; }) : findInst(id);
    if (!target) return;
    var fd = new FormData(f);
    target.stem = String(fd.get('stem') || '').trim();
    target.box = String(fd.get('box') || '').trim();
    target.choices = [0, 1, 2, 3, 4].map(function (i) { return { t: String(fd.get('t' + i) || '').trim(), why: String(fd.get('w' + i) || '').trim() }; });
    target.ans = Number(fd.get('ans'));
    target.editedBy = S.user;
    if (ctx === 'bank') {
      target.type = String(fd.get('type') || target.type).trim();
      target.diff = String(fd.get('diff') || target.diff);
      target.editedAt = today();
    } else {
      target.status = 'edited';
      target.savedBid = target.origin === 'bank' ? null : target.savedBid;
      if (target.savedBid) {
        var b = S.bank.find(function (x) { return x.bid === target.savedBid; });
        if (b) { b.stem = target.stem; b.box = target.box; b.choices = clone(target.choices); b.ans = target.ans; b.editedBy = S.user; b.editedAt = today(); }
      }
      delete S.picks[id];
    }
    S.editing = null;
    save();
    render();
    toast('수정했습니다. (' + S.user + ')');
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'userSel') { S.user = t.value; save(); toast('지금 사용하는 사람: ' + t.value + ' — 수정하면 이 이름이 남습니다.'); return; }
    var bind = t.getAttribute('data-bind');
    if (bind) { S[bind] = t.value; save(); if (S.view === 'output') render(); return; }
    var bc = t.getAttribute('data-bind-check');
    if (bc) { S[bc] = t.checked; save(); render(); return; }
    var cnt = t.getAttribute('data-count');
    if (cnt) {
      var p = cnt.split('|'), n = Math.max(0, Math.min(5, Math.round(Number(t.value) || 0)));
      (S.counts[p[0]] = S.counts[p[0]] || { 상: 0, 중: 0, 하: 0 })[p[1]] = n;
      save(); render();
      return;
    }
    var fl = t.getAttribute('data-filt');
    if (fl) { S.filt[fl] = t.value; save(); render(); }
  });

  document.addEventListener('input', function (e) {
    if (e.target.id === 'bankQ') {
      S.filt.q = e.target.value;
      save();
      $('#bankList').innerHTML = bankList();
    }
  });

  // 캡처 이미지 붙여 넣기 (Ctrl+V)
  document.addEventListener('paste', function (e) {
    if (S.view !== 'input' || !e.clipboardData) return;
    var items = e.clipboardData.items || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image/') === 0) {
        var file = items[i].getAsFile();
        if (!file) continue;
        e.preventDefault();
        var r = new FileReader();
        r.onload = function () { runOCR(r.result); };
        r.readAsDataURL(file);
        return;
      }
    }
  });

  render();
})();
