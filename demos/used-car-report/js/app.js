/* 중고차 검수 리포트 — 제안용 시제품. 서버 없이 localStorage에만 저장한다. */
(function () {
  'use strict';
  var D = window.UCR_DATA, S = window.UCR_STORE, SC = window.UCR_SCORE, ART = window.UCR_ART;
  var app = document.getElementById('app');
  var ui = { sel: 'hd', af: { branch: 'all', status: 'all', q: '' }, sf: 'all', draft: null, rpSel: null, counted: {} };

  /* ---------- 도우미 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nowIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function fmt(iso) { if (!iso) return '-'; var d = new Date(iso); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fmtDay(iso) { if (!iso) return '-'; var d = new Date(iso); return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function km(n) { return (n || 0).toLocaleString('ko-KR') + 'km'; }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function save() {
    if (!S.save()) toast('시제품 저장 공간이 가득 찼어요. 사진을 몇 장 지우거나 "데모 초기화"를 눌러 주세요.');
  }
  var toastT;
  function toast(msg) {
    var t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add('hidden'); }, 2600);
  }
  function token() {
    var a = 'abcdefghjkmnpqrstuvwxyz23456789', s = '';
    for (var i = 0; i < 8; i++) s += a[Math.floor(Math.random() * a.length)];
    return s;
  }
  function reportUrl(t) { return location.href.split('#')[0] + '#/r/' + t; }
  function gradeCls(g) { return { A: 'ga', B: 'gb', C: 'gc', D: 'gd' }[g] || 'gd'; }
  function scoreOf(car) { return SC.compute(car, S.rulesFor(car)); }
  function liveScore(car) { return SC.compute(car, S.rules()); }
  var ICON = {
    cam: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>'
  };

  function carStatusBadge(c) { return c.status === 'done' ? '<span class="badge ok">검수 완료</span>' : '<span class="badge warn">입력 중</span>'; }
  function reportBadge(c) {
    if (!c.report) return '<span class="badge">미발급</span>';
    return c.report.active ? '<span class="badge pri">발급됨</span>' : '<span class="badge bad">공개 중지</span>';
  }
  function progress(c) {
    var items = D.ITEMS.filter(function (i) { return c.items[i.id] && c.items[i.id].s; }).length;
    var meas = D.PANELS.filter(function (p) { return !p.bumper && c.panels[p.id] && c.panels[p.id].um != null && c.panels[p.id].um !== ''; }).length;
    var req = ['front', 'rear', 'left', 'right', 'cluster'];
    var reqDone = req.filter(function (s) { return c.photos.some(function (p) { return p.slot === s; }); }).length;
    return { items: items, itemsT: D.ITEMS.length, meas: meas, measT: D.PANELS.filter(function (p) { return !p.bumper; }).length, photos: c.photos.length, req: req, reqDone: reqDone };
  }

  /* ---------- 사진 줄이기 (휴대폰 원본 → 긴 변 960px JPEG) ---------- */
  function shrink(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onerror = rej;
      fr.onload = function () {
        var img = new Image();
        img.onerror = rej;
        img.onload = function () {
          var m = 960, w = img.width, h = img.height, k = Math.min(1, m / Math.max(w, h));
          var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          res(cv.toDataURL('image/jpeg', 0.72));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  /* =====================================================================
     처음 화면
     ===================================================================== */
  function viewIntro() {
    var st = S.get();
    var first = st.cars.filter(function (c) { return c.report && c.report.active; })[0];
    return '<div class="intro">' +
      '<p class="eyebrow">중고차 검수 리포트 웹 시스템</p>' +
      '<h1>직원이 휴대폰으로 입력하면<br>고객용 리포트가 바로 만들어져요</h1>' +
      '<p class="lead">검수 항목·사진·부위별 도막 수치를 입력하면 종합 점수가 자동으로 계산되고, 관리자가 차량별 주소를 발급해 알림톡으로 보냅니다. 세 화면을 차례로 눌러 보세요.</p>' +
      '<div class="intro-cards">' +
      card('1', '직원 입력 화면', '지점 직원 계정으로 들어가 차량을 등록하고 검수 항목, 판금·도막 수치, 사진을 입력합니다. 휴대폰 카메라로 바로 찍어 올릴 수 있어요.', '#/login?role=staff', '직원으로 들어가기') +
      card('2', '관리자 페이지', '지점별 검수 현황을 보고, 검수가 끝난 차량에 리포트 주소를 발급하고 알림톡을 보냅니다. 점수 기준도 여기서 바꿔요.', '#/login?role=admin', '관리자로 들어가기') +
      card('3', '고객용 모바일 리포트', '고객이 알림톡 버튼을 눌렀을 때 보는 화면입니다. 종합 점수, 사고 이력, 도막 수치, 사진을 한 화면에서 봅니다.', first ? '#/r/' + first.report.token : '#/customer', '리포트 열어 보기') +
      '</div>' +
      '<div class="intro-note"><b>이 시제품에서 꼭 눌러 볼 것</b><ul>' +
      '<li>직원 화면 → 차량 그림에서 부위를 눌러 도막 수치를 넣으면 색과 점수가 바로 바뀌어요.</li>' +
      '<li>관리자 → 점수 기준에서 감점 숫자를 바꾸면, 저장하기 전에 차량별 점수 변화가 먼저 보여요.</li>' +
      '<li>관리자 → 차량 관리에서 주소를 발급하고 알림톡 미리보기를 확인해 보세요.</li>' +
      '</ul><p class="muted">모든 데이터는 이 브라우저에만 저장됩니다. 실제 알림톡은 나가지 않아요.</p>' +
      '<button class="btn sm" data-act="reset">데모 초기화</button></div>' +
      '</div>';
    function card(n, t, d, href, cta) {
      return '<a class="icard" href="' + href + '"><span class="num">' + n + '</span><h2>' + t + '</h2><p>' + d + '</p><span class="cta">' + cta + ' →</span></a>';
    }
  }

  /* =====================================================================
     로그인
     ===================================================================== */
  function viewLogin(q) {
    var st = S.get();
    var role = q.role === 'admin' ? 'admin' : 'staff';
    var list = st.users.filter(function (u) { return u.role === role; });
    var pre = list[0];
    return '<div class="login">' +
      '<h1>' + (role === 'admin' ? '관리자 로그인' : '직원 로그인') + '</h1>' +
      '<p class="sub">직원마다 계정이 따로 있고, 직원은 자기 지점 차량만 봅니다.</p>' +
      '<form data-form="login">' +
      '<label class="f"><span>아이디</span><input class="i" name="id" autocomplete="username" value="' + esc(pre ? pre.loginId : '') + '"></label>' +
      '<label class="f"><span>비밀번호</span><input class="i" name="pw" type="password" autocomplete="current-password" value="demo1234"></label>' +
      '<button class="btn pri lg">로그인</button>' +
      '<p class="muted small">시제품이라 비밀번호는 확인하지 않아요.</p>' +
      '</form>' +
      '<div class="acc"><p class="sub small">시제품 계정 바로 넣기</p>' +
      st.users.map(function (u) {
        return '<button class="acc-b" data-act="fill-login" data-id="' + esc(u.loginId) + '"><b>' + esc(u.name) + '</b><span>' + (u.role === 'admin' ? '본사 관리자 · 전 지점' : S.branch(u.branch).name + ' 직원') + '</span></button>';
      }).join('') + '</div></div>';
  }

  /* =====================================================================
     직원 화면 (모바일)
     ===================================================================== */
  function staffGuard() {
    var me = S.me();
    if (!me || me.role !== 'staff') { go('#/login?role=staff'); return null; }
    return me;
  }
  function myCars(me) {
    return S.get().cars.filter(function (c) { return c.branch === me.branch; });
  }

  function viewStaffList() {
    var me = staffGuard(); if (!me) return '';
    var cars = myCars(me);
    var cnt = { all: cars.length, draft: 0, done: 0 };
    cars.forEach(function (c) { cnt[c.status]++; });
    var shown = cars.filter(function (c) { return ui.sf === 'all' || c.status === ui.sf; })
      .sort(function (a, b) { return (a.status === 'draft' ? 0 : 1) - (b.status === 'draft' ? 0 : 1); });
    return '<div class="m">' +
      '<header class="m-head"><div class="ttl"><b>검수 입력</b><span>' + esc(me.role === 'admin' ? '전 지점' : S.branch(me.branch).name) + ' · ' + esc(me.name) + '</span></div>' +
      '<button class="link" data-act="logout">로그아웃</button></header>' +
      '<div class="m-body">' +
      '<a class="btn pri lg" href="#/staff/new">+ 새 차량 검수 시작</a>' +
      '<div class="chips">' + [['all', '전체'], ['draft', '입력 중'], ['done', '검수 완료']].map(function (f) {
        return '<button class="chip' + (ui.sf === f[0] ? ' on' : '') + '" data-act="sf" data-v="' + f[0] + '">' + f[1] + ' ' + cnt[f[0]] + '</button>';
      }).join('') + '</div>' +
      (shown.length ? shown.map(function (c) {
        var p = progress(c), r = liveScore(c);
        return '<a class="car-row" href="#/staff/car/' + c.id + '/' + (c.status === 'done' ? 'submit' : 'items') + '">' +
          '<div class="cr-top"><b>' + esc(c.plate) + '</b>' + carStatusBadge(c) + '</div>' +
          '<div class="cr-model">' + esc(c.model) + ' · ' + c.year + '년 · ' + km(c.km) + '</div>' +
          (c.status === 'draft'
            ? '<div class="cr-prog"><span>점검 ' + p.items + '/' + p.itemsT + '</span><span>도막 ' + p.meas + '/' + p.measT + '</span><span>사진 ' + p.photos + '장</span></div>'
            : '<div class="cr-prog"><span class="sc ' + gradeCls(r.grade) + '">' + r.score + '점 · ' + r.grade + '</span><span>' + fmt(c.inspectedAt) + ' 제출</span></div>') +
          '</a>';
      }).join('') : '<p class="empty">해당하는 차량이 없어요.</p>') +
      '</div></div>';
  }

  function carForm(c) {
    c = c || {};
    var kinds = ['경차', '소형 세단', '준중형 세단', '중형 세단', '대형 세단', '소형 SUV', '중형 SUV', '대형 SUV', '전기 SUV', '미니밴', '화물'];
    var fuels = ['가솔린', '디젤', '하이브리드', '전기', 'LPG'];
    function sel(name, opts, v) { return '<select class="i" name="' + name + '">' + opts.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'; }
    return '<label class="f"><span>차량 번호</span><input class="i" name="plate" required placeholder="예: 12가 3456" value="' + esc(c.plate) + '"></label>' +
      '<label class="f"><span>모델명</span><input class="i" name="model" required placeholder="예: 누리 G 2.0 프리미엄" value="' + esc(c.model) + '"></label>' +
      '<div class="two"><label class="f"><span>차종</span>' + sel('kind', kinds, c.kind || '중형 세단') + '</label>' +
      '<label class="f"><span>연식</span><input class="i" name="year" type="number" inputmode="numeric" min="1990" max="2027" value="' + esc(c.year || 2020) + '"></label></div>' +
      '<div class="two"><label class="f"><span>주행거리(km)</span><input class="i" name="km" type="number" inputmode="numeric" min="0" value="' + esc(c.km || '') + '" placeholder="58200"></label>' +
      '<label class="f"><span>연료</span>' + sel('fuel', fuels, c.fuel || '가솔린') + '</label></div>' +
      '<div class="two"><label class="f"><span>변속기</span>' + sel('gear', ['자동', '수동'], c.gear || '자동') + '</label>' +
      '<label class="f"><span>색상</span>' + sel('color', ['흰색', '진주 흰색', '은색', '짙은 회색', '검정', '하늘색', '파랑', '빨강'], c.color || '흰색') + '</label></div>';
  }
  function readCarForm(form, c) {
    var f = new FormData(form);
    c.plate = String(f.get('plate') || '').trim();
    c.model = String(f.get('model') || '').trim();
    c.kind = f.get('kind'); c.fuel = f.get('fuel'); c.gear = f.get('gear'); c.color = f.get('color');
    c.year = parseInt(f.get('year'), 10) || c.year;
    c.km = parseInt(f.get('km'), 10) || 0;
    return c;
  }

  function viewStaffNew() {
    var me = staffGuard(); if (!me) return '';
    return '<div class="m"><header class="m-head"><a class="ic" href="#/staff" aria-label="뒤로">' + ICON.back + '</a><div class="ttl"><b>새 차량 검수</b><span>' + esc(S.branch(me.branch).name) + '</span></div></header>' +
      '<form class="m-body" data-form="new-car">' + carForm() +
      '<button class="btn pri lg">등록하고 검수 시작</button></form></div>';
  }

  var STEPS = [['info', '차량'], ['items', '점검 항목'], ['panels', '판금·도막'], ['photos', '사진'], ['submit', '확인·제출']];

  function viewStaffCar(id, step) {
    var me = staffGuard(); if (!me) return '';
    var c = S.car(id);
    if (!c) return '<div class="m"><div class="m-body"><p class="empty">차량을 찾을 수 없어요.</p><a class="btn" href="#/staff">목록으로</a></div></div>';
    if (c.branch !== me.branch) return '<div class="m"><div class="m-body"><p class="empty">다른 지점 차량은 볼 수 없어요.<br>(' + esc(S.branch(c.branch).name) + ' 차량)</p><a class="btn" href="#/staff">내 지점 목록으로</a></div></div>';
    step = STEPS.some(function (s) { return s[0] === step; }) ? step : 'items';
    var idx = STEPS.map(function (s) { return s[0]; }).indexOf(step);
    var p = progress(c);
    var doneMap = { info: !!(c.plate && c.model), items: p.items === p.itemsT, panels: p.meas === p.measT, photos: p.reqDone === p.req.length, submit: c.status === 'done' };
    var body = { info: stepInfo, items: stepItems, panels: stepPanels, photos: stepPhotos, submit: stepSubmit }[step](c);
    return '<div class="m" data-car="' + c.id + '">' +
      '<header class="m-head"><a class="ic" href="#/staff" aria-label="목록으로">' + ICON.back + '</a>' +
      '<div class="ttl"><b>' + esc(c.plate) + '</b><span>' + esc(c.model) + '</span></div>' + scorePill(c) + '</header>' +
      '<nav class="steps">' + STEPS.map(function (s, i) {
        return '<a href="#/staff/car/' + c.id + '/' + s[0] + '" class="' + (s[0] === step ? 'on' : '') + (doneMap[s[0]] ? ' done' : '') + '"><i>' + (doneMap[s[0]] ? ICON.check : i + 1) + '</i>' + s[1] + '</a>';
      }).join('') + '</nav>' +
      (c.status === 'done' && step !== 'submit' ? '<div class="note-bar">검수 완료된 차량이에요. 고치면 고객 리포트에도 바로 반영돼요.</div>' : '') +
      '<div class="m-body">' + body + '</div>' +
      (step !== 'submit' ? '<footer class="m-foot">' +
        (idx > 0 ? '<a class="btn" href="#/staff/car/' + c.id + '/' + STEPS[idx - 1][0] + '">이전</a>' : '<span></span>') +
        '<a class="btn pri" href="#/staff/car/' + c.id + '/' + STEPS[idx + 1][0] + '">다음: ' + STEPS[idx + 1][1] + '</a></footer>' : '') +
      '</div>';
  }

  function scorePill(c) {
    var r = liveScore(c);
    return '<div class="pill ' + gradeCls(r.grade) + '" id="score-pill" title="현재 기준으로 계산한 종합 점수"><small>' + (c.status === 'done' ? '종합' : '예상') + '</small><b>' + r.score + '</b><span>' + r.grade + '</span></div>';
  }
  function refreshPill(c) { var el = $('#score-pill'); if (el) el.outerHTML = scorePill(c); }

  function stepInfo(c) {
    return '<form data-form="edit-car" data-id="' + c.id + '">' + carForm(c) +
      '<p class="muted small">입력한 내용은 바로 저장돼요.</p></form>';
  }

  function stepItems(c) {
    return D.CATEGORIES.map(function (cat) {
      var its = D.ITEMS.filter(function (i) { return i.cat === cat.id; });
      var left = its.filter(function (i) { return !c.items[i.id].s; }).length;
      return '<section class="sec"><div class="sec-h"><h3>' + cat.name + '</h3>' +
        (left ? '<button class="link" data-act="all-ok" data-cat="' + cat.id + '">남은 ' + left + '개 양호로</button>' : '<span class="muted small">완료</span>') + '</div>' +
        its.map(function (it) {
          var v = c.items[it.id];
          return '<div class="item' + (v.s ? '' : ' empty') + '"><div class="it-name"><b>' + it.name + '</b><span>' + it.hint + '</span></div>' +
            '<div class="seg s3">' + ['ok', 'warn', 'bad'].map(function (s) {
              return '<button class="' + s + (v.s === s ? ' on' : '') + '" data-act="item" data-id="' + it.id + '" data-v="' + s + '">' + SC.ST_LABEL[s] + '</button>';
            }).join('') + '</div>' +
            (v.s === 'warn' || v.s === 'bad' ? '<input class="i memo" data-memo="' + it.id + '" placeholder="고객에게 보일 설명 (예: 뒤 패드 잔량 30%)" value="' + esc(v.memo) + '">' : '') +
            '</div>';
        }).join('') + '</section>';
    }).join('');
  }

  var PANEL_ORDER = ['hd', 'rf', 'tk', 'lff', 'lfd', 'lrd', 'lq', 'rff', 'rfd', 'rrd', 'rq', 'fb', 'rb'];
  function stepPanels(c) {
    var rules = S.rules();
    return '<section class="sec"><div class="sec-h"><h3>외판 도막 측정</h3><span class="muted small">부위를 눌러 입력</span></div>' +
      '<div class="dia-wrap" id="dia">' + ART.diagram(c.panels, { interactive: true, selected: ui.sel }) + '</div>' + ART.legend() +
      '<div id="panel-ed">' + panelEditor(c) + '</div>' +
      '<p class="muted small">현재 기준: ' + rules.thick.paint + 'μm 이상이면 도장, ' + rules.thick.sheet + 'μm 이상이면 판금으로 자동 제안해요. 교환은 볼트 풀림·실링 흔적을 보고 직접 골라 주세요.</p></section>' +
      '<section class="sec"><div class="sec-h"><h3>골격(사고) 부위</h3><span class="muted small">하나라도 이상이면 사고 차량</span></div>' +
      D.FRAME.map(function (f) {
        var v = c.frame[f.id];
        return '<div class="item"><div class="it-name"><b>' + f.name + '</b></div><div class="seg s3">' +
          ['ok', 'repair', 'replace'].map(function (s) {
            return '<button class="' + (s === 'ok' ? 'ok' : 'bad') + (v === s ? ' on' : '') + '" data-act="frame" data-id="' + f.id + '" data-v="' + s + '">' + SC.FRAME_LABEL[s] + '</button>';
          }).join('') + '</div></div>';
      }).join('') + '</section>';
  }
  function panelEditor(c) {
    var p = D.PANELS.filter(function (x) { return x.id === ui.sel; })[0] || D.PANELS[1];
    var v = c.panels[p.id];
    var sug = SC.suggest(v.um, S.rules());
    return '<div class="ped"><div class="ped-h"><b>' + p.name + '</b>' + (p.bumper ? '<span class="muted small">범퍼는 수지 재질이라 도막 측정 생략 가능</span>' : '') + '</div>' +
      (p.bumper ? '' : '<label class="um"><input class="i" id="um-in" type="number" inputmode="numeric" min="0" max="3000" placeholder="도막 두께" value="' + (v.um == null ? '' : v.um) + '"><span>μm</span></label>' +
        '<p class="sug" id="um-sug">' + (v.um != null && v.um !== '' ? '수치로 보면 <b>' + SC.PANEL_LABEL[sug] + '</b>' : '수치를 넣으면 상태를 자동으로 골라요') + '</p>') +
      '<div class="seg s4" id="pst">' + ['ok', 'paint', 'sheet', 'replace'].map(function (s) {
        return '<button class="p-' + s + (v.st === s ? ' on' : '') + '" data-act="pst" data-v="' + s + '">' + SC.PANEL_LABEL[s] + '</button>';
      }).join('') + '</div>' +
      '<button class="btn block" data-act="next-panel">다음 부위 →</button></div>';
  }

  function stepPhotos(c) {
    return '<section class="sec"><div class="sec-h"><h3>부위별 사진</h3><span class="muted small">칸을 누르면 카메라가 열려요</span></div>' +
      '<div class="ph-grid">' + D.PHOTO_SLOTS.filter(function (s) { return !s.multi; }).map(function (s) {
        var ph = c.photos.filter(function (p) { return p.slot === s.id; })[0];
        var req = ['front', 'rear', 'left', 'right', 'cluster'].indexOf(s.id) >= 0;
        if (ph) {
          return '<div class="ph has"><img src="' + esc(ART.photoSrc(ph, c)) + '" alt="' + s.name + ' 사진"><span class="ph-n">' + s.name + '</span>' +
            '<div class="ph-act"><label class="mini">다시 찍기<input type="file" accept="image/*" capture="environment" data-shot="' + s.id + '" data-replace="' + ph.id + '" hidden></label>' +
            '<button class="mini" data-act="del-photo" data-id="' + ph.id + '">삭제</button></div></div>';
        }
        return '<label class="ph shot">' + ICON.cam + '<span>' + s.name + (req ? ' <em>필수</em>' : '') + '</span><input type="file" accept="image/*" capture="environment" data-shot="' + s.id + '" hidden></label>';
      }).join('') + '</div></section>' +
      '<section class="sec"><div class="sec-h"><h3>결함 부위</h3><span class="muted small">여러 장 · 설명을 붙여 주세요</span></div>' +
      c.photos.filter(function (p) { return p.slot === 'defect'; }).map(function (ph) {
        return '<div class="def"><img src="' + esc(ART.photoSrc(ph, c)) + '" alt="결함 부위 사진"><div><input class="i" data-pnote="' + ph.id + '" placeholder="예: 왼쪽 앞도어 문콕 2곳" value="' + esc(ph.note) + '">' +
          '<button class="mini" data-act="del-photo" data-id="' + ph.id + '">삭제</button></div></div>';
      }).join('') +
      '<label class="btn block">' + ICON.cam + ' 결함 부위 사진 추가<input type="file" accept="image/*" capture="environment" data-shot="defect" multiple hidden></label>' +
      '<p class="muted small">휴대폰 원본 사진은 올리기 전에 긴 변 960px로 줄여요. 실서비스에서는 사진 저장소에 올라갑니다.</p></section>';
  }

  function checks(c) {
    var p = progress(c);
    return [
      { ok: c.plate && c.model, t: '차량 번호·모델명', d: c.plate ? c.plate : '입력 필요', step: 'info', must: true },
      { ok: p.items === p.itemsT, t: '점검 항목 ' + p.items + '/' + p.itemsT, d: p.items === p.itemsT ? '모두 입력' : (p.itemsT - p.items) + '개 남음', step: 'items', must: true },
      { ok: p.reqDone === p.req.length, t: '필수 사진 ' + p.reqDone + '/' + p.req.length, d: '앞·뒤·왼쪽·오른쪽·계기판', step: 'photos', must: true },
      { ok: p.meas === p.measT, t: '도막 측정 ' + p.meas + '/' + p.measT, d: p.meas === p.measT ? '모두 측정' : '미측정 부위는 리포트에 "측정 안 함"으로 보여요', step: 'panels', must: false }
    ];
  }

  function stepSubmit(c) {
    var r = liveScore(c);
    var ck = checks(c);
    var blocked = ck.some(function (x) { return x.must && !x.ok; });
    return '<section class="sec"><h3>제출 전 확인</h3>' +
      ck.map(function (x) {
        return '<a class="ck ' + (x.ok ? 'ok' : (x.must ? 'bad' : 'warn')) + '" href="#/staff/car/' + c.id + '/' + x.step + '"><i>' + (x.ok ? ICON.check : '!') + '</i><div><b>' + x.t + '</b><span>' + x.d + '</span></div></a>';
      }).join('') + '</section>' +
      '<section class="sec"><h3>종합 점수 (자동 계산)</h3>' + breakdown(r, S.rules()) + '</section>' +
      '<div class="stack">' +
      (c.status === 'done'
        ? '<div class="done-box">' + ICON.check + ' ' + fmt(c.inspectedAt) + '에 제출했어요. 관리자가 리포트 주소를 발급하면 고객에게 보낼 수 있어요.</div>'
        : '<button class="btn pri lg" data-act="submit" ' + (blocked ? 'disabled' : '') + '>검수 완료로 제출</button>' + (blocked ? '<p class="muted small center">빨간 항목을 채우면 제출할 수 있어요.</p>' : '')) +
      '<a class="btn lg" href="#/preview/' + c.id + '">고객 리포트 미리보기</a></div>';
  }

  function breakdown(r, rules) {
    return '<div class="bd"><div class="bd-row"><span>기본 점수</span><b>' + rules.base + '</b></div>' +
      r.lines.map(function (l) { return '<div class="bd-row"><span>' + esc(l.label) + '</span><b class="neg">' + l.pts + '</b></div>'; }).join('') +
      '<div class="bd-row tot"><span>종합 점수 · ' + r.grade + ' ' + esc(r.gradeText) + '</span><b>' + r.score + '점</b></div>' +
      '<p class="muted small">점수 기준 v' + rules.version + ' · ' + esc(rules.label) + '</p></div>';
  }

  /* =====================================================================
     관리자 페이지
     ===================================================================== */
  function adminGuard() {
    var me = S.me();
    if (!me || me.role !== 'admin') { go('#/login?role=admin'); return null; }
    return me;
  }
  function adminShell(me, tab, inner) {
    var tabs = [['cars', '차량 관리', '#/admin'], ['rules', '점수 기준', '#/admin/rules'], ['staff', '직원·지점', '#/admin/staff'], ['sends', '알림톡 발송 내역', '#/admin/sends']];
    return '<div class="adm"><header class="a-head"><b>검수 리포트 관리</b><nav>' +
      tabs.map(function (t) { return '<a href="' + t[2] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</a>'; }).join('') +
      '</nav><span class="who">' + esc(me.name) + ' · 본사 관리자 <button class="link" data-act="logout">로그아웃</button></span></header>' +
      '<main class="a-main">' + inner + '</main></div>';
  }

  function viewAdminCars() {
    var me = adminGuard(); if (!me) return '';
    var st = S.get(), af = ui.af;
    var cars = st.cars.filter(function (c) {
      if (af.branch !== 'all' && c.branch !== af.branch) return false;
      if (af.status === 'draft' && c.status !== 'draft') return false;
      if (af.status === 'ready' && !(c.status === 'done' && !c.report)) return false;
      if (af.status === 'issued' && !c.report) return false;
      if (af.q && (c.plate + c.model).replace(/\s/g, '').indexOf(af.q.replace(/\s/g, '')) < 0) return false;
      return true;
    });
    var scope = st.cars.filter(function (c) { return af.branch === 'all' || c.branch === af.branch; });
    var k = {
      draft: scope.filter(function (c) { return c.status === 'draft'; }).length,
      ready: scope.filter(function (c) { return c.status === 'done' && !c.report; }).length,
      sent: scope.filter(function (c) { return c.sends.length; }).length,
      views: scope.reduce(function (a, c) { return a + (c.report ? c.report.views : 0); }, 0)
    };
    var inner = '<div class="a-top"><h1>차량 관리</h1>' +
      '<select class="i w-auto" data-af="branch"><option value="all">전체 지점</option>' + D.BRANCHES.map(function (b) {
        return '<option value="' + b.id + '"' + (af.branch === b.id ? ' selected' : '') + '>' + b.name + '</option>';
      }).join('') + '</select></div>' +
      '<div class="kpis">' +
      kpi('입력 중', k.draft, 'draft') + kpi('발급 대기', k.ready, 'ready', k.ready ? 'hl' : '') + kpi('발급됨', scope.filter(function (c) { return c.report; }).length, 'issued') + kpi('고객 열람(누적)', k.views) +
      '</div>' +
      '<div class="a-filter"><div class="chips">' + [['all', '전체'], ['draft', '입력 중'], ['ready', '발급 대기'], ['issued', '발급됨']].map(function (f) {
        return '<button class="chip' + (af.status === f[0] ? ' on' : '') + '" data-act="af-status" data-v="' + f[0] + '">' + f[1] + '</button>';
      }).join('') + '</div><input class="i w-auto" data-af="q" placeholder="차량 번호·모델 검색" value="' + esc(af.q) + '"></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>차량</th><th>지점</th><th>검수자</th><th>상태</th><th>종합 점수</th><th>리포트</th><th>알림톡</th><th>고객 열람</th><th></th></tr></thead><tbody>' +
      (cars.length ? cars.map(function (c) {
        var r = scoreOf(c), u = S.user(c.inspector);
        return '<tr><td><b>' + esc(c.plate) + '</b><div class="muted small">' + esc(c.model) + '</div></td>' +
          '<td>' + S.branch(c.branch).name + '</td><td>' + esc(u ? u.name : '-') + '</td>' +
          '<td>' + carStatusBadge(c) + '<div class="muted small">' + (c.inspectedAt ? fmt(c.inspectedAt) : '') + '</div></td>' +
          '<td>' + (c.status === 'done' ? '<span class="sc ' + gradeCls(r.grade) + '">' + r.score + '점 · ' + r.grade + '</span>' : '<span class="muted">-</span>') + '</td>' +
          '<td>' + reportBadge(c) + '</td>' +
          '<td>' + (c.sends.length ? '발송 ' + c.sends.length + '건' : '<span class="muted">-</span>') + '</td>' +
          '<td>' + (c.report ? c.report.views + '회' : '<span class="muted">-</span>') + '</td>' +
          '<td><a class="btn sm' + (c.status === 'done' && !c.report ? ' pri' : '') + '" href="#/admin/car/' + c.id + '">' + (c.status === 'done' && !c.report ? '주소 발급' : '관리') + '</a></td></tr>';
      }).join('') : '<tr><td colspan="9" class="empty">조건에 맞는 차량이 없어요.</td></tr>') +
      '</tbody></table></div>';
    return adminShell(me, 'cars', inner);
    function kpi(t, n, f, cls) {
      return '<button class="kpi ' + (cls || '') + '"' + (f ? ' data-act="af-status" data-v="' + f + '"' : ' disabled') + '><span>' + t + '</span><b>' + n + '</b></button>';
    }
  }

  function alimText(c, name) {
    var r = scoreOf(c);
    return '[' + S.branch(c.branch).name + '] 차량 검수 리포트 안내\n\n' +
      (name || '고객') + '님, 문의하신 차량의 검수 리포트가 준비됐어요.\n\n' +
      '■ 차량: ' + c.model + ' (' + c.plate + ')\n' +
      '■ 종합 점수: ' + r.score + '점 (' + r.grade + ' 등급)\n' +
      '■ 검수일: ' + fmtDay(c.inspectedAt) + '\n\n' +
      '아래 버튼을 누르면 사진과 부위별 판금·도막 수치까지 모두 볼 수 있어요.';
  }

  function viewAdminCar(id) {
    var me = adminGuard(); if (!me) return '';
    var c = S.car(id);
    if (!c) return adminShell(me, 'cars', '<p class="empty">차량을 찾을 수 없어요.</p>');
    var r = scoreOf(c), u = S.user(c.inspector), rp = c.report;
    var lastName = c.sends.length ? c.sends[c.sends.length - 1].name : '';
    var canSend = rp && rp.active;
    var inner = '<a class="crumb" href="#/admin">← 차량 목록</a>' +
      '<div class="a-top"><h1>' + esc(c.plate) + ' <small>' + esc(c.model) + '</small></h1>' + carStatusBadge(c) + '</div>' +
      '<div class="a-grid">' +
      /* 왼쪽: 검수 내용 */
      '<div class="col"><section class="card"><h2>검수 요약</h2>' +
      '<dl class="kv"><dt>지점</dt><dd>' + S.branch(c.branch).name + '</dd><dt>검수자</dt><dd>' + esc(u ? u.name : '-') + '</dd><dt>검수 제출</dt><dd>' + (c.inspectedAt ? fmt(c.inspectedAt) : '아직 입력 중') + '</dd>' +
      '<dt>차량</dt><dd>' + c.year + '년 · ' + km(c.km) + ' · ' + esc(c.fuel) + ' · ' + esc(c.color) + '</dd></dl>' +
      '<div class="mini-score"><div class="ring-sm ' + gradeCls(r.grade) + '">' + r.score + '<small>' + r.grade + '</small></div><ul>' + SC.summary(r).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
      '<details><summary>점수 계산 내역</summary>' + breakdown(r, S.rulesFor(c)) + '</details>' +
      '<div class="row-btns"><a class="btn sm" href="#/preview/' + c.id + '">고객 화면 미리보기</a></div></section>' +
      '<section class="card"><h2>판금·도막</h2><div class="dia-sm">' + ART.diagram(c.panels, {}) + '</div>' + ART.legend() + '</section></div>' +
      /* 오른쪽: 주소 발급 · 알림톡 */
      '<div class="col"><section class="card"><h2>1. 리포트 주소 발급</h2>' +
      (c.status !== 'done'
        ? '<p class="muted">직원이 검수를 제출해야 발급할 수 있어요.</p><button class="btn" disabled>주소 발급</button>'
        : !rp
          ? '<p class="sub">이 차량만의 고유 주소를 만듭니다. 주소를 아는 사람만 볼 수 있고, 언제든 막을 수 있어요.</p><button class="btn pri" data-act="issue" data-id="' + c.id + '">주소 발급</button>'
          : '<div class="url-box' + (rp.active ? '' : ' off') + '"><code>…/r/' + esc(rp.token) + '</code><button class="btn sm" data-act="copy" data-id="' + c.id + '">복사</button></div>' +
            '<p class="muted small">' + fmt(rp.issuedAt) + ' 발급 · 고객 열람 ' + rp.views + '회' + (rp.lastView ? ' · 마지막 ' + fmt(rp.lastView) : '') + (S.get().applyMode === 'frozen' ? ' · 점수 기준 v' + rp.ruleVersion + ' 고정' : '') + '</p>' +
            '<div class="row-btns"><a class="btn sm" href="#/r/' + esc(rp.token) + '" target="_blank" rel="noopener">고객 주소로 열기</a>' +
            '<button class="btn sm" data-act="toggle-report" data-id="' + c.id + '">' + (rp.active ? '공개 중지' : '다시 공개') + '</button>' +
            '<button class="btn sm bad" data-act="reissue" data-id="' + c.id + '">새 주소로 다시 발급</button></div>' +
            (rp.active ? '' : '<p class="err">공개 중지 상태예요. 고객이 열면 "볼 수 없는 리포트"로 나와요.</p>')) +
      '</section>' +
      '<section class="card"><h2>2. 카카오 알림톡 보내기</h2>' +
      '<form data-form="send" data-id="' + c.id + '"' + (canSend ? '' : ' class="dis"') + '>' +
      '<div class="two"><label class="f"><span>고객 이름</span><input class="i" name="name" data-alim-name required value="' + esc(lastName) + '" placeholder="홍길동"></label>' +
      '<label class="f"><span>휴대폰 번호</span><input class="i" name="phone" inputmode="tel" required placeholder="010-0000-0000"></label></div>' +
      '<div class="kakao"><div class="k-head">알림톡 미리보기</div><div class="k-bubble"><div class="k-title">검수 리포트 안내</div><pre id="alim-pre">' + esc(alimText(c, lastName)) + '</pre>' +
      '<span class="k-btn">리포트 보기</span></div></div>' +
      '<button class="btn pri block"' + (canSend ? '' : ' disabled') + '>알림톡 보내기</button>' +
      (canSend ? '<p class="muted small">시제품이라 실제로 발송하지 않고 발송 내역에만 남겨요. 실서비스는 승인된 템플릿으로 알림톡 대행사를 통해 보냅니다.</p>' : '<p class="muted small">주소를 먼저 발급하면 보낼 수 있어요.</p>') +
      '</form>' +
      (c.sends.length ? '<h3 class="h3">발송 내역</h3><ul class="log">' + c.sends.slice().reverse().map(function (s) {
        return '<li><b>' + esc(s.name) + '</b> ' + esc(maskPhone(s.phone)) + '<span>' + fmt(s.at) + ' · ' + esc(s.by) + ' · <em class="ok">발송 성공</em></span></li>';
      }).join('') + '</ul>' : '') +
      '</section></div></div>';
    return adminShell(me, 'cars', inner);
  }
  function maskPhone(p) { return String(p).replace(/^(\d{3})-?(\d{3,4})-?(\d{2})(\d{2})$/, '$1-****-**$4'); }

  /* ---- 점수 기준 ---- */
  var RULE_FIELDS = [
    ['기본·항목 감점', [['base', '기본 점수', ''], ['penalty.warn', '주의 1개당 감점', '점'], ['penalty.bad', '불량 1개당 감점', '점']]],
    ['분야별 가중치 (감점에 곱함)', D.CATEGORIES.map(function (c) { return ['catWeight.' + c.id, c.name, '배']; })],
    ['외판·골격', [['panel.paint', '도장 1곳당 감점', '점'], ['panel.sheet', '판금 1곳당 감점', '점'], ['panel.replace', '교환 1곳당 감점', '점'], ['bumperFactor', '범퍼 감점 비율', '배'], ['frameIssue', '골격 이상 1곳당 감점', '점'], ['frameCap', '골격 이상 차량 최대 점수', '점']]],
    ['도막 자동 판정 (μm)', [['thick.paint', '이 수치 이상이면 도장', 'μm'], ['thick.sheet', '이 수치 이상이면 판금', 'μm']]],
    ['등급 구간', [['grades.0.min', 'A 등급 최소', '점'], ['grades.1.min', 'B 등급 최소', '점'], ['grades.2.min', 'C 등급 최소', '점']]]
  ];
  function getPath(o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function setPath(o, p, v) { var ks = p.split('.'), last = ks.pop(); ks.reduce(function (a, k) { return a[k]; }, o)[last] = v; }

  function viewAdminRules() {
    var me = adminGuard(); if (!me) return '';
    var st = S.get(), cur = S.rules();
    if (!ui.draft) ui.draft = JSON.parse(JSON.stringify(cur));
    var d = ui.draft;
    var inner = '<div class="a-top"><h1>종합 점수 기준</h1><span class="badge pri">현재 v' + cur.version + ' · ' + esc(cur.label) + '</span></div>' +
      '<p class="sub">점수 기준은 코드가 아니라 이 표의 숫자로 저장돼요. 회의에서 기준이 정해지면 숫자만 바꾸고 저장하면 됩니다. 저장할 때마다 버전이 남아 언제든 되돌릴 수 있어요.</p>' +
      '<div class="a-grid rules">' +
      '<div class="col"><section class="card"><h2>기준 고치기</h2>' +
      '<label class="f"><span>기준 이름</span><input class="i" data-rule-label value="' + esc(d.label) + '"></label>' +
      RULE_FIELDS.map(function (g) {
        return '<fieldset><legend>' + g[0] + '</legend>' + g[1].map(function (f) {
          var changed = getPath(d, f[0]) !== getPath(cur, f[0]);
          return '<label class="rf' + (changed ? ' ch' : '') + '"><span>' + f[1] + '</span><input class="i" type="number" step="' + (f[2] === '배' ? '0.1' : '1') + '" data-rule="' + f[0] + '" value="' + getPath(d, f[0]) + '"><em>' + f[2] + '</em></label>';
        }).join('') + '</fieldset>';
      }).join('') +
      '<div class="row-btns"><button class="btn pri" data-act="rules-save">새 버전으로 저장</button><button class="btn" data-act="rules-discard">고친 것 되돌리기</button></div>' +
      '</section></div>' +
      '<div class="col"><section class="card"><h2>저장 전 미리보기</h2><div id="rule-preview">' + rulePreview() + '</div></section>' +
      '<section class="card"><h2>이미 보낸 리포트에는?</h2>' +
      '<label class="radio"><input type="radio" name="am" value="latest" data-act="apply-mode"' + (st.applyMode === 'latest' ? ' checked' : '') + '><div><b>최신 기준으로 다시 계산</b><span>기준을 바꾸면 이미 보낸 리포트 점수도 바뀌어요.</span></div></label>' +
      '<label class="radio"><input type="radio" name="am" value="frozen" data-act="apply-mode"' + (st.applyMode === 'frozen' ? ' checked' : '') + '><div><b>발급 당시 기준 유지</b><span>고객이 이미 본 점수는 그대로 두고, 새로 발급하는 리포트부터 새 기준을 써요.</span></div></label>' +
      '</section>' +
      '<section class="card"><h2>버전 기록</h2><table class="tbl sm"><thead><tr><th>버전</th><th>이름</th><th>저장</th><th></th></tr></thead><tbody>' +
      st.rules.slice().reverse().map(function (r) {
        return '<tr><td>v' + r.version + '</td><td>' + esc(r.label) + '</td><td class="small">' + fmt(r.savedAt) + '<br>' + esc(r.savedBy) + '</td><td>' +
          (r.version === cur.version ? '<span class="badge ok">사용 중</span>' : '<button class="btn sm" data-act="rules-restore" data-v="' + r.version + '">이 버전으로</button>') + '</td></tr>';
      }).join('') + '</tbody></table></section></div></div>';
    return adminShell(me, 'rules', inner);
  }
  function rulePreview() {
    var st = S.get(), cur = S.rules(), d = ui.draft;
    var done = st.cars.filter(function (c) { return c.status === 'done'; });
    var changed = 0;
    var rows = done.map(function (c) {
      var a = SC.compute(c, cur), b = SC.compute(c, d);
      var diff = b.score - a.score;
      if (diff || a.grade !== b.grade) changed++;
      return '<tr><td><b>' + esc(c.plate) + '</b><div class="muted small">' + esc(c.model) + '</div></td>' +
        '<td><span class="sc ' + gradeCls(a.grade) + '">' + a.score + ' · ' + a.grade + '</span></td>' +
        '<td><span class="sc ' + gradeCls(b.grade) + '">' + b.score + ' · ' + b.grade + '</span></td>' +
        '<td class="' + (diff > 0 ? 'up' : diff < 0 ? 'down' : 'muted') + '">' + (diff > 0 ? '+' : '') + diff + (a.grade !== b.grade ? ' <small>등급 변경</small>' : '') + '</td></tr>';
    }).join('');
    var gs = d.grades.map(function (g) { return g.min; });
    var bad = !(gs[0] > gs[1] && gs[1] > gs[2] && gs[2] > 0) ? '<p class="err">등급 구간은 A &gt; B &gt; C 순으로 커야 해요.</p>' :
      (d.thick.sheet <= d.thick.paint ? '<p class="err">판금 기준 수치가 도장 기준보다 커야 해요.</p>' : '');
    return bad + '<p class="sub small">검수 완료 차량 ' + done.length + '대 중 <b>' + changed + '대</b>의 점수가 바뀌어요.</p>' +
      '<div class="tbl-wrap"><table class="tbl sm"><thead><tr><th>차량</th><th>지금</th><th>바꾸면</th><th>차이</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function rulesValid(d) {
    var gs = d.grades.map(function (g) { return g.min; });
    return gs[0] > gs[1] && gs[1] > gs[2] && gs[2] > 0 && d.thick.sheet > d.thick.paint;
  }

  /* ---- 직원·지점 ---- */
  function viewAdminStaff() {
    var me = adminGuard(); if (!me) return '';
    var st = S.get();
    var inner = '<div class="a-top"><h1>직원·지점</h1></div>' +
      '<div class="kpis">' + D.BRANCHES.map(function (b) {
        var n = st.users.filter(function (u) { return u.branch === b.id; }).length;
        var cars = st.cars.filter(function (c) { return c.branch === b.id; }).length;
        return '<div class="kpi"><span>' + b.name + '</span><b>' + n + '<small>명</small></b><em>검수 차량 ' + cars + '대</em></div>';
      }).join('') + '</div>' +
      '<div class="a-grid"><div class="col"><section class="card"><h2>계정</h2><div class="tbl-wrap"><table class="tbl"><thead><tr><th>이름</th><th>아이디</th><th>지점</th><th>권한</th><th>검수</th></tr></thead><tbody>' +
      st.users.map(function (u) {
        var n = st.cars.filter(function (c) { return c.inspector === u.id; }).length;
        return '<tr><td><b>' + esc(u.name) + '</b></td><td><code>' + esc(u.loginId) + '</code></td><td>' + (u.branch ? S.branch(u.branch).name : '전 지점') + '</td><td>' + (u.role === 'admin' ? '<span class="badge pri">관리자</span>' : '<span class="badge">직원</span>') + '</td><td>' + n + '대</td></tr>';
      }).join('') + '</tbody></table></div><p class="muted small">직원은 로그인하면 자기 지점 차량만 보고 입력합니다. 관리자는 전 지점을 봅니다.</p></section></div>' +
      '<div class="col"><section class="card"><h2>직원 추가</h2><form data-form="add-user">' +
      '<label class="f"><span>이름</span><input class="i" name="name" required placeholder="예: 최서준"></label>' +
      '<label class="f"><span>아이디</span><input class="i" name="loginId" required placeholder="예: choi.seojun" pattern="[a-z0-9._]+"></label>' +
      '<label class="f"><span>지점</span><select class="i" name="branch">' + D.BRANCHES.map(function (b) { return '<option value="' + b.id + '">' + b.name + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn pri block">추가</button><p class="muted small">추가한 계정으로 바로 로그인해 볼 수 있어요.</p></form></section></div></div>';
    return adminShell(me, 'staff', inner);
  }

  function viewAdminSends() {
    var me = adminGuard(); if (!me) return '';
    var rows = [];
    S.get().cars.forEach(function (c) { c.sends.forEach(function (s) { rows.push({ c: c, s: s }); }); });
    rows.sort(function (a, b) { return a.s.at < b.s.at ? 1 : -1; });
    var inner = '<div class="a-top"><h1>알림톡 발송 내역</h1></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>보낸 시각</th><th>고객</th><th>번호</th><th>차량</th><th>지점</th><th>보낸 사람</th><th>결과</th><th>열람</th></tr></thead><tbody>' +
      (rows.length ? rows.map(function (x) {
        return '<tr><td>' + fmt(x.s.at) + '</td><td>' + esc(x.s.name) + '</td><td>' + esc(maskPhone(x.s.phone)) + '</td><td><a href="#/admin/car/' + x.c.id + '">' + esc(x.c.plate) + '</a></td><td>' + S.branch(x.c.branch).name + '</td><td>' + esc(x.s.by) + '</td><td><span class="badge ok">발송 성공</span></td><td>' + (x.c.report ? x.c.report.views + '회' : '-') + '</td></tr>';
      }).join('') : '<tr><td colspan="8" class="empty">아직 보낸 알림톡이 없어요.</td></tr>') +
      '</tbody></table></div><p class="muted small">실서비스에서는 대행사의 발송 결과(성공·실패·문자 대체)를 받아 여기에 표시합니다.</p>';
    return adminShell(me, 'sends', inner);
  }

  /* =====================================================================
     고객용 리포트 (모바일)
     ===================================================================== */
  function viewReport(c, preview) {
    var rules = S.rulesFor(c);
    var r = SC.compute(c, rules);
    var u = S.user(c.inspector);
    var hero = c.photos.filter(function (p) { return p.slot === 'front'; })[0] || c.photos.filter(function (p) { return p.slot === 'left'; })[0] || c.photos[0];
    var circ = 2 * Math.PI * 52, off = circ * (1 - r.score / 100);
    var pc = r.panels;
    var probs = D.ITEMS.filter(function (i) { var s = c.items[i.id].s; return s === 'warn' || s === 'bad'; })
      .sort(function (a, b) { return (c.items[a.id].s === 'bad' ? 0 : 1) - (c.items[b.id].s === 'bad' ? 0 : 1); });
    var oks = D.ITEMS.filter(function (i) { return c.items[i.id].s === 'ok'; });
    var empties = D.ITEMS.filter(function (i) { return !c.items[i.id].s; });
    var photos = orderedPhotos(c);
    return '<div class="rp">' +
      (preview ? '<div class="pv-bar"><button class="link" data-act="back">← 돌아가기</button><span>미리보기 · 고객에게 보이는 화면이에요 (열람 횟수에 안 들어가요)</span></div>' : '') +
      '<header class="rp-head"><span>차량 검수 리포트</span><b>' + S.branch(c.branch).name + '</b></header>' +
      (hero ? '<button class="rp-hero" data-act="lb" data-i="' + photos.indexOf(hero) + '"><img src="' + esc(ART.photoSrc(hero, c)) + '" alt="' + esc(c.model) + ' 사진"><span class="plate">' + esc(c.plate) + '</span></button>' : '') +
      '<section class="rp-title"><h1>' + esc(c.model) + '</h1><div class="specs">' +
      [c.year + '년식', km(c.km), c.fuel, c.gear, c.color].map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div></section>' +
      '<section class="rp-score"><div class="ring ' + gradeCls(r.grade) + '"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="bg"/><circle cx="60" cy="60" r="52" class="fg" stroke-dasharray="' + circ.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>' +
      '<div class="ring-t"><b>' + r.score + '</b><span>/ 100</span></div></div>' +
      '<div class="rs-side"><span class="grade ' + gradeCls(r.grade) + '">' + r.grade + ' 등급 · ' + esc(r.gradeText) + '</span>' +
      '<ul>' + SC.summary(r).map(function (s, i) { return '<li class="' + (i === 0 && r.frameIssues.length ? 'bad' : '') + '">' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
      (c.status !== 'done' ? '<p class="err full">아직 검수 중인 차량이라 점수가 바뀔 수 있어요.</p>' : '') + '</section>' +
      '<nav class="rp-nav"><a href="#rp-acc" data-jump>사고 이력</a><a href="#rp-paint" data-jump>판금·도막</a><a href="#rp-items" data-jump>점검 결과</a><a href="#rp-photos" data-jump>사진 ' + photos.length + '</a></nav>' +
      /* 사고·수리 */
      '<section class="rp-sec" id="rp-acc"><h2>사고·수리 이력</h2>' +
      '<div class="acc-box ' + (r.frameIssues.length ? 'bad' : 'ok') + '"><b>' + (r.frameIssues.length ? '골격 부위 수리 이력이 있어요' : '골격(뼈대) 손상 없음') + '</b><span>' +
      (r.frameIssues.length ? r.frameIssues.map(function (f) { return f.name + ' ' + SC.FRAME_LABEL[c.frame[f.id]]; }).join(', ') : '차체 뼈대 ' + D.FRAME.length + '곳을 확인했어요.') + '</span></div>' +
      '<div class="tiles"><div><b>' + pc.replace + '</b><span>교환</span></div><div><b>' + pc.sheet + '</b><span>판금</span></div><div><b>' + pc.paint + '</b><span>도장</span></div></div>' +
      '<p class="muted small">교환·판금·도장은 문짝, 후드 같은 바깥 패널 기준이에요. 범퍼 수리는 사고로 보지 않는 경우가 많아요.</p></section>' +
      /* 판금·도막 */
      '<section class="rp-sec" id="rp-paint"><h2>판금·도막 측정</h2><p class="sub small">부위를 누르면 자세히 보여요. 공장 출고 도막은 보통 80~160μm, ' + rules.thick.paint + 'μm를 넘으면 다시 칠한 것으로 봐요.</p>' +
      '<div class="dia-wrap" id="rp-dia">' + ART.diagram(c.panels, { interactive: true, selected: ui.rpSel }) + '</div>' + ART.legend() +
      '<div id="rp-pinfo" class="pinfo">' + panelInfo(c) + '</div>' +
      '<details class="more"><summary>부위별 수치 표</summary><table class="tbl sm"><tbody>' + D.PANELS.map(function (p) {
        var v = c.panels[p.id];
        return '<tr><td>' + p.name + '</td><td class="num">' + (p.bumper ? '-' : v.um == null || v.um === '' ? '측정 안 함' : v.um + 'μm') + '</td><td><span class="pst p-' + v.st + '">' + SC.PANEL_LABEL[v.st] + '</span></td></tr>';
      }).join('') + '</tbody></table></details></section>' +
      /* 점검 결과 */
      '<section class="rp-sec" id="rp-items"><h2>항목별 점검 결과</h2>' +
      '<div class="bars">' + D.CATEGORIES.map(function (cat) {
        var x = r.cats[cat.id];
        return '<div class="bar"><span>' + cat.name + '</span><div class="track"><i style="width:' + x.pct + '%" class="' + (x.bad ? 'bad' : x.warn ? 'warn' : 'ok') + '"></i></div><em>' + (x.bad + x.warn ? (x.bad ? '불량 ' + x.bad + ' ' : '') + (x.warn ? '주의 ' + x.warn : '') : '모두 양호') + '</em></div>';
      }).join('') + '</div>' +
      (probs.length ? '<h3 class="h3">확인이 필요한 항목</h3><ul class="probs">' + probs.map(function (i) {
        var v = c.items[i.id];
        return '<li class="' + v.s + '"><span class="st">' + SC.ST_LABEL[v.s] + '</span><div><b>' + i.name + '</b>' + (v.memo ? '<p>' + esc(v.memo) + '</p>' : '') + '</div></li>';
      }).join('') + '</ul>' : '<p class="okline">' + ICON.check + ' 점검한 항목이 모두 양호해요.</p>') +
      '<details class="more"><summary>양호 항목 ' + oks.length + '개 보기</summary><ul class="oks">' + oks.map(function (i) {
        return '<li>' + ICON.check + i.name + '</li>';
      }).join('') + '</ul></details>' +
      (empties.length ? '<p class="muted small">아직 확인하지 않은 항목 ' + empties.length + '개</p>' : '') + '</section>' +
      /* 사진 */
      '<section class="rp-sec" id="rp-photos"><h2>사진</h2>' +
      (photos.length ? '<div class="gal">' + photos.map(function (p, i) {
        return '<button data-act="lb" data-i="' + i + '"><img loading="lazy" src="' + esc(ART.photoSrc(p, c)) + '" alt="' + esc(slotName(p.slot)) + ' 사진"><span>' + esc(slotName(p.slot)) + '</span></button>';
      }).join('') + '</div>' : '<p class="muted">등록된 사진이 없어요.</p>') + '</section>' +
      /* 점수 계산 */
      '<section class="rp-sec"><h2>점수는 이렇게 계산했어요</h2>' + breakdown(r, rules) + '</section>' +
      '<footer class="rp-foot"><dl class="kv"><dt>검수</dt><dd>' + S.branch(c.branch).name + ' · ' + esc(u ? u.name : '-') + '</dd>' +
      '<dt>검수 일시</dt><dd>' + (c.inspectedAt ? fmtDay(c.inspectedAt) + ' ' + fmt(c.inspectedAt).split(' ').pop() : '진행 중') + '</dd>' +
      '<dt>리포트 번호</dt><dd>' + esc(c.report ? c.report.token.toUpperCase() : '미리보기') + '</dd></dl>' +
      '<p>이 리포트는 검수 시점의 차량 상태를 기록한 것이에요. 계약 전에 차량을 직접 보시고 궁금한 점은 담당 직원에게 물어봐 주세요.</p></footer>' +
      '</div>';
  }
  function slotName(s) { var x = D.PHOTO_SLOTS.filter(function (p) { return p.id === s; })[0]; return x ? x.name : s; }
  function orderedPhotos(c) {
    var order = D.PHOTO_SLOTS.map(function (s) { return s.id; });
    return c.photos.slice().sort(function (a, b) { return order.indexOf(a.slot) - order.indexOf(b.slot); });
  }
  function panelInfo(c) {
    if (!ui.rpSel) return '<span class="muted">그림에서 부위를 눌러 보세요.</span>';
    var p = D.PANELS.filter(function (x) { return x.id === ui.rpSel; })[0], v = c.panels[p.id];
    var txt = { ok: '출고 상태로 보여요.', paint: '다시 칠한 흔적이 있어요.', sheet: '두드려 펴거나 퍼티로 메운 뒤 칠한 흔적이 있어요.', replace: '부품을 새것으로 바꿨어요.' }[v.st];
    return '<b>' + p.name + '</b> · ' + (p.bumper ? '' : (v.um == null || v.um === '' ? '측정 안 함 · ' : v.um + 'μm · ')) + '<span class="pst p-' + v.st + '">' + SC.PANEL_LABEL[v.st] + '</span><p>' + txt + '</p>';
  }

  function viewReportRoute(t, preview) {
    var st = S.get();
    var c = preview ? S.car(t) : S.carByToken(t);
    if (!c) {
      var old = st.cars.some(function (x) { return x.report && (x.report.old || []).indexOf(t) >= 0; });
      return '<div class="rp"><div class="rp-gone"><h1>' + (old ? '지금은 쓰지 않는 주소예요' : '리포트를 찾을 수 없어요') + '</h1><p>' + (old ? '새 주소가 발급됐어요. 담당 직원에게 새 알림톡을 받아 주세요.' : '주소가 맞는지 확인해 주세요.') + '</p></div></div>';
    }
    if (!preview && !c.report.active) return '<div class="rp"><div class="rp-gone"><h1>지금은 볼 수 없는 리포트예요</h1><p>판매가 끝났거나 담당자가 공개를 멈췄어요.</p></div></div>';
    if (!preview && !ui.counted[t]) {
      ui.counted[t] = true;
      c.report.views += 1; c.report.lastView = nowIso(); save();
    }
    return viewReport(c, preview);
  }

  /* ---------- 사진 크게 보기 ---------- */
  var lb = { list: [], i: 0, car: null };
  function openLb(c, i) {
    lb.list = orderedPhotos(c); lb.i = i; lb.car = c;
    var el = $('#lb');
    if (!el) {
      el = document.createElement('div'); el.id = 'lb'; el.className = 'lb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      document.body.appendChild(el);
    }
    drawLb(); el.classList.remove('hidden');
  }
  function drawLb() {
    var p = lb.list[lb.i]; if (!p) return;
    $('#lb').innerHTML = '<button class="lb-x" data-act="lb-close" aria-label="닫기">닫기</button>' +
      '<img src="' + esc(ART.photoSrc(p, lb.car)) + '" alt="' + esc(slotName(p.slot)) + ' 사진">' +
      '<div class="lb-cap"><b>' + esc(slotName(p.slot)) + '</b> ' + (lb.i + 1) + ' / ' + lb.list.length + (p.note ? '<p>' + esc(p.note) + '</p>' : '') + '</div>' +
      '<button class="lb-prev" data-act="lb-prev" aria-label="이전 사진">‹</button><button class="lb-next" data-act="lb-next" aria-label="다음 사진">›</button>';
  }
  function closeLb() { var el = $('#lb'); if (el) el.classList.add('hidden'); }

  /* =====================================================================
     라우터
     ===================================================================== */
  function parse() {
    var h = location.hash.replace(/^#/, '') || '/';
    var q = {}, qi = h.indexOf('?');
    if (qi >= 0) { h.slice(qi + 1).split('&').forEach(function (kv) { var a = kv.split('='); q[a[0]] = decodeURIComponent(a[1] || ''); }); h = h.slice(0, qi); }
    return { parts: h.split('/').filter(Boolean), q: q };
  }

  function render() {
    closeLb();
    var r = parse(), p = r.parts, html, mode = 'intro';
    if (!p.length) html = viewIntro();
    else if (p[0] === 'login') { html = viewLogin(r.q); mode = r.q.role === 'admin' ? 'admin' : 'staff'; }
    else if (p[0] === 'staff') {
      mode = 'staff';
      html = p[1] === 'new' ? viewStaffNew() : p[1] === 'car' ? viewStaffCar(p[2], p[3]) : viewStaffList();
    } else if (p[0] === 'admin') {
      mode = 'admin';
      html = p[1] === 'car' ? viewAdminCar(p[2]) : p[1] === 'rules' ? viewAdminRules() : p[1] === 'staff' ? viewAdminStaff() : p[1] === 'sends' ? viewAdminSends() : viewAdminCars();
    } else if (p[0] === 'customer') {
      var f = S.get().cars.filter(function (c) { return c.report && c.report.active; })[0];
      if (f) { location.replace('#/r/' + f.report.token); return; }
      html = '<div class="rp"><div class="rp-gone"><h1>발급된 리포트가 없어요</h1><p>관리자 페이지에서 주소를 먼저 발급해 주세요.</p></div></div>';
      mode = 'customer';
    } else if (p[0] === 'r') { mode = 'customer'; html = viewReportRoute(p[1], false); }
    else if (p[0] === 'preview') { mode = 'customer'; html = viewReportRoute(p[1], true); }
    else html = viewIntro();
    if (html === '' && location.hash !== '') return; /* guard가 이동시킴 */
    app.innerHTML = html;
    app.className = 'mode-' + mode;
    $$('#role-switch a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-role') === mode); });
    if (p[0] !== 'staff' || p[1] !== 'car') window.scrollTo(0, 0);
    document.title = { intro: '', staff: '직원 입력 · ', admin: '관리자 · ', customer: '고객 리포트 · ' }[mode] + '중고차 검수 리포트 · 제안용 시제품';
  }
  window.addEventListener('hashchange', function () { ui.rpSel = null; render(); });

  /* ---------- 이벤트 ---------- */
  function curCar() { var el = $('[data-car]'); return el ? S.car(el.getAttribute('data-car')) : null; }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act], [data-panel], [data-jump]');
    if (!t) return;
    if (t.hasAttribute('data-jump')) {
      e.preventDefault();
      var dest = document.getElementById(t.getAttribute('href').slice(1));
      if (dest) window.scrollTo({ top: dest.getBoundingClientRect().top + window.scrollY - 96, behavior: 'smooth' });
      return;
    }
    if (t.hasAttribute('data-panel') && !t.hasAttribute('data-act')) {
      var pid = t.getAttribute('data-panel');
      if ($('#rp-dia')) {
        var rc = location.hash.indexOf('#/preview/') === 0 ? S.car(parse().parts[1]) : S.carByToken(parse().parts[1]);
        ui.rpSel = pid; $('#rp-dia').innerHTML = ART.diagram(rc.panels, { interactive: true, selected: pid }); $('#rp-pinfo').innerHTML = panelInfo(rc);
        return;
      }
      var c0 = curCar(); if (!c0) return;
      ui.sel = pid; refreshPanels(c0);
      var um = $('#um-in'); if (um && window.matchMedia('(pointer:fine)').matches) um.focus();
      return;
    }
    var act = t.getAttribute('data-act'), c = curCar(), st = S.get();
    switch (act) {
      case 'reset':
        if (confirm('입력한 내용을 모두 지우고 처음 상태로 돌릴까요?')) { S.reset(); ui.draft = null; toast('처음 상태로 돌렸어요.'); go('#/'); }
        break;
      case 'fill-login':
        $('[name=id]').value = t.getAttribute('data-id');
        $('[data-form=login]').requestSubmit ? $('[data-form=login]').requestSubmit() : doLogin($('[data-form=login]'));
        break;
      case 'logout': st.session = null; save(); go('#/'); break;
      case 'sf': ui.sf = t.getAttribute('data-v'); render(); break;
      case 'item':
        var it = c.items[t.getAttribute('data-id')];
        it.s = t.getAttribute('data-v'); if (it.s === 'ok') it.memo = '';
        save(); keepScroll(render);
        break;
      case 'all-ok':
        D.ITEMS.filter(function (i) { return i.cat === t.getAttribute('data-cat') && !c.items[i.id].s; }).forEach(function (i) { c.items[i.id].s = 'ok'; });
        save(); keepScroll(render);
        break;
      case 'frame': c.frame[t.getAttribute('data-id')] = t.getAttribute('data-v'); save(); keepScroll(render); break;
      case 'pst': c.panels[ui.sel].st = t.getAttribute('data-v'); save(); refreshPanels(c); break;
      case 'next-panel':
        var i = PANEL_ORDER.indexOf(ui.sel);
        ui.sel = PANEL_ORDER[(i + 1) % PANEL_ORDER.length]; refreshPanels(c);
        var u2 = $('#um-in'); if (u2) u2.focus();
        break;
      case 'del-photo':
        if (!confirm('이 사진을 지울까요?')) break;
        c.photos = c.photos.filter(function (p) { return p.id !== t.getAttribute('data-id'); });
        save(); keepScroll(render);
        break;
      case 'submit':
        c.status = 'done'; c.inspectedAt = nowIso(); save();
        toast('제출했어요. 관리자 화면 "발급 대기"에 올라갔어요.'); render();
        break;
      case 'issue':
        var ac = S.car(t.getAttribute('data-id'));
        ac.report = { token: token(), issuedAt: nowIso(), active: true, ruleVersion: S.rules().version, views: 0, lastView: null, old: [] };
        save(); toast('리포트 주소를 발급했어요.'); render();
        break;
      case 'reissue':
        var rc2 = S.car(t.getAttribute('data-id'));
        if (!confirm('새 주소를 만들면 지금 주소는 더 이상 열리지 않아요. 계속할까요?')) break;
        var old = (rc2.report.old || []).concat([rc2.report.token]);
        rc2.report = { token: token(), issuedAt: nowIso(), active: true, ruleVersion: S.rules().version, views: 0, lastView: null, old: old };
        save(); toast('새 주소로 다시 발급했어요. 고객에게 알림톡을 다시 보내 주세요.'); render();
        break;
      case 'toggle-report':
        var tc = S.car(t.getAttribute('data-id'));
        tc.report.active = !tc.report.active; save(); toast(tc.report.active ? '다시 공개했어요.' : '공개를 멈췄어요.'); render();
        break;
      case 'copy':
        var cc = S.car(t.getAttribute('data-id')), url = reportUrl(cc.report.token);
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast('주소를 복사했어요.'); }, function () { prompt('주소를 복사해 주세요', url); });
        break;
      case 'af-status': ui.af.status = t.getAttribute('data-v'); render(); break;
      case 'rules-save':
        if (!rulesValid(ui.draft)) { toast('빨간 안내를 먼저 고쳐 주세요.'); break; }
        var nv = JSON.parse(JSON.stringify(ui.draft));
        nv.version = S.rules().version + 1; nv.savedAt = nowIso(); nv.savedBy = S.me().name;
        if (nv.label === S.rules().label) nv.label = nv.label + ' (수정)';
        st.rules.push(nv); ui.draft = null; save(); toast('v' + nv.version + '로 저장했어요.'); render();
        break;
      case 'rules-discard': ui.draft = null; render(); break;
      case 'rules-restore':
        var src = S.rulesById(parseInt(t.getAttribute('data-v'), 10));
        var rv = JSON.parse(JSON.stringify(src));
        rv.version = S.rules().version + 1; rv.savedAt = nowIso(); rv.savedBy = S.me().name; rv.label = 'v' + src.version + ' 되살림';
        st.rules.push(rv); ui.draft = null; save(); toast('v' + src.version + ' 기준으로 되돌렸어요 (v' + rv.version + ').'); render();
        break;
      case 'apply-mode': st.applyMode = t.value; save(); toast(t.value === 'frozen' ? '보낸 리포트는 발급 당시 기준을 유지해요.' : '모든 리포트를 최신 기준으로 계산해요.'); break;
      case 'back': history.length > 1 ? history.back() : go('#/'); break;
      case 'lb':
        var lc = location.hash.indexOf('#/preview/') === 0 ? S.car(parse().parts[1]) : S.carByToken(parse().parts[1]);
        openLb(lc, parseInt(t.getAttribute('data-i'), 10) || 0);
        break;
      case 'lb-close': closeLb(); break;
      case 'lb-prev': lb.i = (lb.i - 1 + lb.list.length) % lb.list.length; drawLb(); break;
      case 'lb-next': lb.i = (lb.i + 1) % lb.list.length; drawLb(); break;
    }
  });

  document.addEventListener('keydown', function (e) {
    if ($('#lb') && !$('#lb').classList.contains('hidden')) {
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') { lb.i = (lb.i - 1 + lb.list.length) % lb.list.length; drawLb(); }
      if (e.key === 'ArrowRight') { lb.i = (lb.i + 1) % lb.list.length; drawLb(); }
      return;
    }
    var g = e.target.closest && e.target.closest('g[data-panel]');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
  });
  /* 사진 넘기기 (밀기) */
  var tx = null;
  document.addEventListener('touchstart', function (e) { if (e.target.closest('#lb')) tx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (tx == null) return;
    var dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) { lb.i = (lb.i + (dx < 0 ? 1 : -1) + lb.list.length) % lb.list.length; drawLb(); }
  });

  function keepScroll(fn) { var y = window.scrollY; fn(); window.scrollTo(0, y); }
  function refreshPanels(c) {
    $('#dia').innerHTML = ART.diagram(c.panels, { interactive: true, selected: ui.sel });
    $('#panel-ed').innerHTML = panelEditor(c);
    refreshPill(c);
  }

  document.addEventListener('input', function (e) {
    var t = e.target, c = curCar();
    if (t.id === 'um-in' && c) {
      var v = c.panels[ui.sel], n = parseInt(t.value, 10);
      v.um = isNaN(n) ? null : n;
      if (v.st !== 'replace') v.st = SC.suggest(v.um, S.rules());
      save();
      $('#dia').innerHTML = ART.diagram(c.panels, { interactive: true, selected: ui.sel });
      var sug = SC.suggest(v.um, S.rules());
      $('#um-sug').innerHTML = v.um != null ? '수치로 보면 <b>' + SC.PANEL_LABEL[sug] + '</b>' : '수치를 넣으면 상태를 자동으로 골라요';
      $$('#pst button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === v.st); });
      refreshPill(c);
      return;
    }
    if (t.hasAttribute('data-memo') && c) { c.items[t.getAttribute('data-memo')].memo = t.value; save(); return; }
    if (t.hasAttribute('data-pnote') && c) {
      c.photos.forEach(function (p) { if (p.id === t.getAttribute('data-pnote')) p.note = t.value; }); save(); return;
    }
    if (t.closest('[data-form=edit-car]') && c) { readCarForm(t.closest('form'), c); save(); var tt = $('.m-head .ttl'); if (tt) tt.innerHTML = '<b>' + esc(c.plate) + '</b><span>' + esc(c.model) + '</span>'; return; }
    if (t.hasAttribute('data-af')) {
      ui.af[t.getAttribute('data-af')] = t.value;
      if (t.getAttribute('data-af') === 'q') {
        var pos = t.selectionStart; render(); var q = $('[data-af=q]'); q.focus(); q.setSelectionRange(pos, pos);
      } else render();
      return;
    }
    if (t.hasAttribute('data-rule')) {
      var val = parseFloat(t.value);
      if (!isNaN(val)) setPath(ui.draft, t.getAttribute('data-rule'), val);
      t.closest('.rf').classList.toggle('ch', getPath(ui.draft, t.getAttribute('data-rule')) !== getPath(S.rules(), t.getAttribute('data-rule')));
      $('#rule-preview').innerHTML = rulePreview();
      return;
    }
    if (t.hasAttribute('data-rule-label')) { ui.draft.label = t.value; return; }
    if (t.hasAttribute('data-alim-name')) {
      var ac = S.car(t.closest('form').getAttribute('data-id'));
      $('#alim-pre').textContent = alimText(ac, t.value.trim());
    }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('input[type=file][data-shot]')) {
      var c = curCar(), slot = t.getAttribute('data-shot'), rep = t.getAttribute('data-replace');
      var files = Array.prototype.slice.call(t.files || []);
      if (!files.length || !c) return;
      toast('사진을 줄여서 올리는 중…');
      Promise.all(files.map(shrink)).then(function (srcs) {
        srcs.forEach(function (src) {
          if (rep) c.photos.forEach(function (p) { if (p.id === rep) p.src = src; });
          else if (slot !== 'defect') {
            c.photos = c.photos.filter(function (p) { return p.slot !== slot; });
            c.photos.push({ id: S.nextId('ph'), slot: slot, src: src, note: '' });
          } else c.photos.push({ id: S.nextId('ph'), slot: slot, src: src, note: '' });
        });
        if (!S.save()) {
          c.photos = c.photos.filter(function (p) { return srcs.indexOf(p.src) < 0; });
          S.save();
          toast('시제품 저장 공간이 부족해요. 다른 사진을 지우고 다시 올려 주세요.');
        } else toast(srcs.length + '장 올렸어요.');
        keepScroll(render);
      }, function () { toast('사진을 읽지 못했어요. 다른 사진으로 해 주세요.'); });
    }
  });

  function doLogin(form) {
    var id = String(new FormData(form).get('id') || '').trim();
    var u = S.get().users.filter(function (x) { return x.loginId === id; })[0];
    if (!u) { toast('없는 아이디예요. 아래 시제품 계정을 눌러 보세요.'); return; }
    S.get().session = u.id; save();
    toast(u.name + '님, 반가워요.');
    go(u.role === 'admin' ? '#/admin' : '#/staff');
  }

  document.addEventListener('submit', function (e) {
    var f = e.target, kind = f.getAttribute('data-form');
    if (!kind) return;
    e.preventDefault();
    var st = S.get(), me = S.me();
    if (kind === 'login') return doLogin(f);
    if (kind === 'new-car') {
      var ids = {}; D.ITEMS.forEach(function (i) { ids[i.id] = { s: null, memo: '' }; });
      var fr = {}; D.FRAME.forEach(function (x) { fr[x.id] = 'ok'; });
      var pn = {}; D.PANELS.forEach(function (x) { pn[x.id] = { um: null, st: 'ok' }; });
      var c = readCarForm(f, { id: S.nextId('car'), branch: me.branch, inspector: me.id, status: 'draft', inspectedAt: null, items: ids, frame: fr, panels: pn, photos: [], report: null, sends: [] });
      if (!c.plate || !c.model) { toast('차량 번호와 모델명을 넣어 주세요.'); return; }
      st.cars.unshift(c); save(); ui.sel = 'hd';
      go('#/staff/car/' + c.id + '/items');
      return;
    }
    if (kind === 'send') {
      var car = S.car(f.getAttribute('data-id'));
      var fd = new FormData(f), name = String(fd.get('name') || '').trim(), phone = String(fd.get('phone') || '').trim();
      if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(phone)) { toast('휴대폰 번호를 확인해 주세요. 예: 010-0000-0000'); return; }
      car.sends.push({ at: nowIso(), name: name, phone: phone.replace(/^(\d{3})-?(\d{3,4})-?(\d{4})$/, '$1-$2-$3'), by: me.name, ok: true });
      save(); toast(name + '님께 알림톡을 보냈어요 (시제품: 실제 발송 없음).'); render();
      return;
    }
    if (kind === 'add-user') {
      var d2 = new FormData(f), lid = String(d2.get('loginId')).trim();
      if (st.users.some(function (u) { return u.loginId === lid; })) { toast('이미 있는 아이디예요.'); return; }
      st.users.push({ id: S.nextId('u'), loginId: lid, name: String(d2.get('name')).trim(), role: 'staff', branch: d2.get('branch') });
      save(); toast('직원 계정을 추가했어요.'); render();
    }
  });

  render();
})();
