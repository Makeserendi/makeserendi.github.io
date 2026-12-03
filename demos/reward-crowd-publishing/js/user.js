/* 사용자 웹(모바일 우선) */
(function () {
  'use strict';
  var S = window.Store, UI = window.UI, D = window.DEMO, CONF = D.CONF;
  var esc = UI.esc, won = UI.won, pt = UI.pt;
  var A = window.Actions = window.Actions || {};
  var U = window.User = {};

  var TABS = [
    ['home', '홈', 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z'],
    ['missions', '미션', 'M9 11l3 3 8-8M4 12a8 8 0 1 0 8-8'],
    ['projects', '출판', 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM8 7h6'],
    ['shop', '샵', 'M4 8h16l-1 12H5zM8 8a4 4 0 0 1 8 0'],
    ['my', 'MY', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0']
  ];

  function st() { return S.get(); }
  function mission(id) { return D.MISSIONS.find(function (m) { return m.id === id; }); }
  function project(id) { return st().projects.find(function (p) { return p.id === id; }); }

  function frame(tab, body, title) {
    var me = S.me();
    var head = '<header class="app-head">' +
      (title ? '<button type="button" class="back" data-act="back" aria-label="뒤로">‹</button><h1>' + esc(title) + '</h1>'
        : '<div class="logo">리워드<span>·</span>출판</div>') +
      (st().session.loggedIn ? '<a class="pt-chip" href="#/my"><i class="dot g"></i>' + won(S.bal(me.id, 'general')) + '<i class="dot p"></i>' + won(S.bal(me.id, 'publish')) + '</a>' : '') +
      '</header>';
    var nav = '<nav class="tabbar">' + TABS.map(function (t) {
      return '<a href="#/' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + t[2] + '"/></svg>' + t[1] + '</a>';
    }).join('') + '</nav>';
    return '<div class="phone-wrap"><div class="phone">' + head + '<main class="scroll">' + body + '</main>' + (st().session.loggedIn ? nav : '') + '</div>' + guide() + '</div>';
  }

  /* 데스크톱에서 옆에 보이는 둘러보기 안내 */
  function guide() {
    return '<aside class="guide"><h2>이렇게 눌러 보세요</h2><ol>' +
      '<li><a href="#/missions">미션</a>에서 빵집 영수증을 올려 자동 적립을 봅니다. 같은 영수증을 한 번 더 올리면 중복으로 막힙니다.</li>' +
      '<li><a href="#/projects">출판</a>에서 프로젝트를 골라 출판P·일반P·결제(데모)를 섞어 후원합니다.</li>' +
      '<li><a href="#/shop">샵</a>에서 쿠폰을 교환합니다. 본인인증을 거치고, 이번 달 교환액이 기준을 넘으면 원천세 증빙을 요청합니다.</li>' +
      '<li><a href="#/my">MY</a>에서 일반·출판 포인트 원장과 중복 요청 테스트를 확인합니다.</li>' +
      '<li>위쪽 <b>관리자</b>로 바꿔 검수 대기, 증빙 승인, 결제 취소, 결제 링크 발급을 해 봅니다.</li>' +
      '</ol><p>모든 데이터는 이 브라우저에만 저장됩니다. ‘처음부터’를 누르면 초기 상태로 돌아갑니다.</p></aside>';
  }

  /* ---------- 로그인 ---------- */
  function vLogin() {
    return frame('home',
      '<section class="hero">' +
      '<p class="eyebrow">영수증 한 장이 책 한 권이 되는 곳</p>' +
      '<h2>사고, 인증하고,<br>모은 포인트로<br>책을 함께 만들어요</h2>' +
      '<ul class="hero-list"><li><b>구매 인증</b> 영수증 사진을 올리면 AI가 읽고 적립</li><li><b>리워드 샵</b> 포인트를 모바일 쿠폰으로 바로 교환</li><li><b>크라우드 출판</b> 포인트와 결제로 출판 프로젝트 후원</li></ul>' +
      '<button type="button" class="btn social" data-act="login"><span class="sq" aria-hidden="true">→</span>소셜 계정으로 시작하기(데모)</button>' +
      '<p class="fine">데모에서는 눌러도 외부로 이동하지 않고 가상 회원 ‘김하늘’로 로그인합니다.</p>' +
      '</section>');
  }

  /* ---------- 홈 ---------- */
  function vHome() {
    var me = S.me(), s = st();
    var month = S.monthExchanged(me.id);
    var pct = Math.min(100, Math.round(month / CONF.TAX_MONTHLY_LIMIT * 100));
    var rank = rankFor('week');
    var pending = s.submissions.filter(function (x) { return x.userId === me.id && x.status === 'review'; }).length;
    var live = s.projects.filter(function (p) { return p.status === 'live'; });
    return frame('home',
      '<p class="hello">' + esc(me.nick) + '님, 오늘도 모아 볼까요?</p>' +
      '<a class="wallet-card" href="#/my">' +
      '<div class="wc-row"><div><span>일반 포인트</span><b>' + pt(S.bal(me.id, 'general')) + '</b><em>쿠폰 교환 · 후원</em></div>' +
      '<div><span>출판 포인트</span><b>' + pt(S.bal(me.id, 'publish')) + '</b><em>후원 전용</em></div></div>' +
      '<div class="wc-tax"><span>이번 달 교환 ' + won(month) + ' / 기준 ' + won(CONF.TAX_MONTHLY_LIMIT) + 'P</span><div class="bar sm"><i style="width:' + pct + '%"></i></div></div>' +
      '</a>' +
      (pending ? '<a class="notice-line" href="#/my/subs">검수 중인 인증 ' + pending + '건이 있어요 ›</a>' : '') +
      '<div class="sec-head"><h3>오늘의 미션</h3><a href="#/missions">전체</a></div>' +
      D.MISSIONS.slice(0, 2).map(missionRow).join('') +
      '<a class="rank-card" href="#/rank"><div><span>이번 주 토너먼트</span><b>' + rank.mine.rank + '위</b><em>' + won(rank.mine.score) + 'P 적립 · 1위와 ' + won(Math.max(0, rank.list[0].score - rank.mine.score)) + 'P 차이</em></div><span class="go">랭킹 ›</span></a>' +
      '<div class="sec-head"><h3>후원 중인 출판 프로젝트</h3><a href="#/projects">전체</a></div>' +
      '<div class="hscroll">' + live.map(function (p) {
        return '<a class="mini-proj" href="#/project/' + p.id + '">' + UI.cover(p) + '<div class="mp-meta">' + UI.progress(p) + '</div></a>';
      }).join('') + '</div>' +
      '<div class="sec-head"><h3>공지</h3><a href="#/board">게시판</a></div>' +
      '<ul class="plain-list">' + s.notices.slice(0, 2).map(function (n) { return '<li><a href="#/board">' + esc(n.title) + '</a><span>' + UI.date(n.at) + '</span></li>'; }).join('') + '</ul>'
    );
  }

  /* ---------- 미션 ---------- */
  function missionRow(m) {
    return '<button type="button" class="mission" data-act="openMission" data-id="' + m.id + '">' +
      '<span class="m-badge">' + m.badge + '</span><span class="m-body"><b>' + esc(m.title) + '</b><em>' + esc(m.desc) + '</em></span>' +
      '<span class="m-reward ' + (m.wallet === 'publish' ? 'p' : 'g') + '">+' + won(m.reward) + '<small>' + UI.walletName(m.wallet) + '</small></span></button>';
  }

  function vMissions() {
    var me = S.me();
    var mine = st().submissions.filter(function (x) { return x.userId === me.id; }).slice(0, 5);
    return frame('missions', '<h2 class="page-title">미션</h2><p class="sub">구매를 인증하면 AI가 영수증을 읽고 바로 적립해요. 판독이 애매하면 담당자가 확인합니다.</p>' +
      D.MISSIONS.map(missionRow).join('') +
      '<div class="sec-head"><h3>최근 인증</h3><a href="#/my/subs">전체</a></div>' +
      (mine.length ? mine.map(subRow).join('') : '<p class="empty">아직 인증한 내역이 없어요.</p>'));
  }

  function subRow(x) {
    var m = mission(x.missionId);
    return '<div class="row"><div><b>' + esc(m.title) + '</b><em>' + UI.dateTime(x.at) + ' · ' + esc(x.reason || '') + '</em></div><div class="r">' + UI.status(x.status) +
      (x.status === 'approved' ? '<small>+' + won(x.points) + ' ' + UI.walletName(x.wallet) + '</small>' : '') + '</div></div>';
  }

  A.openMission = function (el) {
    var m = mission(el.dataset.id);
    if (m.type === 'review') { location.hash = '#/board/reviews'; return; }
    var sheet = UI.sheet(
      '<h3>' + esc(m.title) + '</h3><p class="sub">조건: ' + esc(m.category) + ' · ' + won(m.minAmount) + '원 이상 · 적립 ' + won(m.reward) + ' ' + UI.walletName(m.wallet) + '</p>' +
      '<div id="upBody"><p class="label">샘플 영수증으로 해 보기</p><div class="samples">' +
      D.SAMPLES.map(function (s) {
        return '<button type="button" class="sample" data-act="pickSample" data-id="' + s.id + '" data-mission="' + m.id + '"><img src="' + s.img + '" alt="' + s.label + '"><b>' + s.label + '</b><em>' + s.note + '</em></button>';
      }).join('') + '</div>' +
      '<label class="file-btn">내 사진 올리기<input type="file" accept="image/*" id="upFile"></label>' +
      '<p class="fine">같은 이미지를 두 번 올리면 AI 판독 전에 막습니다. 판독 비용도 들지 않아요.</p></div>', { noFocus: true });
    sheet.querySelector('#upFile').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (f) uploadFile(m.id, f);
    });
  };

  A.pickSample = function (el) {
    var s = D.SAMPLES.find(function (x) { return x.id === el.dataset.id; });
    runOcr(el.dataset.mission, s.img, 'sample-' + s.id, Object.assign({}, s.ai));
  };

  function fnv(buf) {
    var h = 0x811c9dc5, a = new Uint8Array(buf);
    for (var i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619) >>> 0; }
    return h.toString(16);
  }

  function uploadFile(missionId, file) {
    var m = mission(missionId);
    file.arrayBuffer().then(function (buf) {
      var hashP = (window.crypto && crypto.subtle) ? crypto.subtle.digest('SHA-256', buf).then(function (d) {
        return Array.from(new Uint8Array(d)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      }) : Promise.resolve(fnv(buf));
      return hashP.then(function (fp) {
        return shrink(file).then(function (img) {
          runOcr(missionId, img, 'file-' + fp, { store: '판독 불확실', date: new Date().toISOString().slice(0, 10), amount: null, category: m.category, conf: 0.62, upload: true });
        });
      });
    }).catch(function () { UI.toast('이미지를 읽지 못했어요', 'bad'); });
  }

  function shrink(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 480 / Math.max(im.width, im.height));
        var c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.7));
      };
      im.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      im.src = url;
    });
  }

  function runOcr(missionId, img, fp, ai) {
    var body = document.getElementById('upBody');
    if (!body) return;
    var isDup = st().submissions.some(function (x) { return x.fp === fp && x.status !== 'blocked'; });
    var steps = ['이미지 올리기', '중복 확인(이미지 지문)', 'AI 판독', '미션 조건 확인'];
    body.innerHTML = '<div class="ocr">' + (img ? '<img src="' + img + '" alt="올린 이미지">' : '<div class="noimg">이미지</div>') +
      '<ol class="steps">' + steps.map(function (s, i) { return '<li id="st' + i + '">' + s + '</li>'; }).join('') + '</ol></div><div id="ocrResult"></div>';
    var i = 0;
    var stopAt = isDup ? 1 : steps.length - 1;
    (function tick() {
      var li = document.getElementById('st' + i);
      if (!li) return;
      li.className = 'doing';
      setTimeout(function () {
        if (!document.getElementById('st' + i)) return;
        li.className = (isDup && i === 1) ? 'fail' : 'done';
        if (i < stopAt) { i += 1; tick(); } else finish();
      }, i === 2 ? 900 : 420);
    })();

    function finish() {
      var sub = S.submitReceipt(missionId, img, fp, ai);
      var m = mission(missionId);
      var r = document.getElementById('ocrResult');
      if (!r) return;
      var aiBox = sub.ai ? '<dl class="ai"><dt>상호</dt><dd>' + esc(sub.ai.store) + '</dd><dt>거래일</dt><dd>' + esc(sub.ai.date) + '</dd><dt>금액</dt><dd>' + (sub.ai.amount == null ? '읽지 못함' : won(sub.ai.amount) + '원') + '</dd><dt>업종</dt><dd>' + esc(sub.ai.category) + '</dd><dt>신뢰도</dt><dd>' + sub.ai.conf.toFixed(2) + '</dd></dl>' : '';
      var msg = {
        approved: '<div class="result ok"><b>+' + won(m.reward) + ' ' + UI.walletName(m.wallet) + ' 적립 완료</b><p>AI가 조건을 확인해 바로 승인했어요.</p></div>',
        review: '<div class="result warn"><b>담당자 확인 중</b><p>' + esc(sub.reason) + '. 승인되면 ' + won(m.reward) + ' ' + UI.walletName(m.wallet) + '가 들어와요.' + (ai.upload ? ' 실제 서비스에서는 이 단계에서 AI 이미지 판독 모델이 상호와 금액을 읽습니다.' : '') + '</p></div>',
        rejected: '<div class="result bad"><b>반려</b><p>' + esc(sub.reason) + '. 조건에 맞는 영수증으로 다시 올려 주세요.</p></div>',
        blocked: '<div class="result bad"><b>이미 제출한 영수증이에요</b><p>' + esc(sub.reason) + '. AI 판독 전에 막아 판독 비용이 들지 않았습니다.</p></div>'
      }[sub.status];
      r.innerHTML = aiBox + msg + '<div class="btn-row"><button type="button" class="btn ghost" data-act="openMission" data-id="' + missionId + '">한 장 더 올리기</button><button type="button" class="btn" data-act="close">확인</button></div>';
      if (sub.status === 'approved') UI.toast('+' + won(m.reward) + ' ' + UI.walletName(m.wallet) + ' 적립');
      U.refreshChrome();
    }
  }

  /* ---------- 출판 ---------- */
  function vProjects() {
    var live = st().projects.filter(function (p) { return p.status === 'live'; });
    return frame('projects', '<h2 class="page-title">크라우드 출판</h2><p class="sub">모은 포인트와 결제를 섞어 책이 나오도록 후원해요. 목표에 닿지 않으면 전액 돌려드립니다.</p>' +
      live.map(function (p) {
        return '<a class="proj" href="#/project/' + p.id + '">' + UI.cover(p) + '<div class="proj-body"><span class="genre">' + esc(p.genre) + '</span><b>' + esc(p.title) + '</b><em>' + esc(p.summary) + '</em>' + UI.progress(p) + '</div></a>';
      }).join(''));
  }

  function vProject(id) {
    var p = project(id);
    if (!p || p.status !== 'live') return frame('projects', '<p class="empty">진행 중인 프로젝트가 아니에요.</p>', '프로젝트');
    return frame('projects', UI.cover(p, true) +
      '<div class="pad"><span class="genre">' + esc(p.genre) + ' · ' + esc(p.author) + '</span><h2 class="proj-title">' + esc(p.title) + '</h2><p>' + esc(p.summary) + '</p>' + UI.progress(p) +
      '<p class="sub">목표 ' + won(p.goal) + '원</p></div>' +
      '<div class="sec-head"><h3>후원 선택</h3></div>' +
      p.tiers.map(function (t) {
        return '<button type="button" class="tier" data-act="openSupport" data-project="' + p.id + '" data-tier="' + t.id + '"><b>' + won(t.price) + '원</b><span>' + esc(t.name) + '</span><em>' + esc(t.desc) + '</em><small>남은 수량 ' + t.left + '</small></button>';
      }).join(''), '프로젝트');
  }

  function supportSheet(opts) {
    var p = project(opts.projectId);
    var key = S.uid('support');
    var state = { usePub: true, useGen: true };
    var sheet = UI.sheet('<div id="supBody"></div>', { noFocus: true });
    function draw() {
      var sp = S.splitSupport(opts.total, state.usePub, state.useGen);
      sheet.querySelector('#supBody').innerHTML =
        '<h3>' + (opts.linkToken ? '전용 링크 결제' : '후원하기') + '</h3><p class="sub">' + esc(p.title) + ' · ' + esc(opts.tierName) + '</p>' +
        '<div class="sum-line big"><span>후원 금액</span><b>' + won(opts.total) + '원</b></div>' +
        '<label class="toggle"><input type="checkbox" data-k="usePub" ' + (state.usePub ? 'checked' : '') + '><span>출판 포인트 사용 <em>보유 ' + pt(S.bal(st().me, 'publish')) + '</em></span><b>−' + won(sp.pub) + '</b></label>' +
        '<label class="toggle"><input type="checkbox" data-k="useGen" ' + (state.useGen ? 'checked' : '') + '><span>일반 포인트 사용 <em>보유 ' + pt(S.bal(st().me, 'general')) + '</em></span><b>−' + won(sp.gen) + '</b></label>' +
        '<div class="sum-line"><span>결제(데모)로 낼 금액</span><b>' + won(sp.pg) + '원</b></div>' +
        (sp.pg > 0 ? '<div class="fake-pay"><span>결제(데모)</span><p>실제 서비스에서는 여기서 PG 결제창이 열립니다. 데모에서는 바로 승인 처리해요.</p></div>' : '<p class="fine">포인트만으로 결제돼요.</p>') +
        '<button type="button" class="btn full" data-act="doSupport">' + (sp.pg > 0 ? won(sp.pg) + '원 결제(데모)하고 후원' : '포인트로 후원') + '</button>' +
        '<p class="fine">요청 키 <code>' + key.slice(-10) + '</code> · 버튼을 여러 번 눌러도 한 번만 처리돼요.</p>';
      sheet.querySelectorAll('input[data-k]').forEach(function (inp) {
        inp.addEventListener('change', function () { state[inp.dataset.k] = inp.checked; draw(); });
      });
    }
    A.doSupport = function () {
      var r = S.ops.support({ projectId: p.id, tierName: opts.tierName, total: opts.total, usePub: state.usePub, useGen: state.useGen, linkToken: opts.linkToken || null }, key);
      if (r.error) { UI.toast(r.error === 'link' ? '이미 사용했거나 만료된 링크예요' : '지금은 후원할 수 없어요', 'bad'); return; }
      if (r.dup) { UI.toast('같은 요청이 한 번 더 들어와 막았어요. 결제·차감은 1회뿐이에요.', 'warn'); return; }
      var x = r.result;
      sheet.querySelector('#supBody').innerHTML = '<div class="result ok"><b>후원 완료</b><p>' + esc(x.title) + '</p></div>' +
        '<dl class="ai"><dt>출판P</dt><dd>−' + won(x.pub) + '</dd><dt>일반P</dt><dd>−' + won(x.gen) + '</dd><dt>결제(데모)</dt><dd>' + won(x.pg) + '원</dd><dt>합계</dt><dd>' + won(x.total) + '원</dd></dl>' +
        '<p class="fine">관리자 화면 ‘결제’에서 이 건을 취소하면 쓴 포인트가 그대로 돌아옵니다.</p>' +
        '<button type="button" class="btn full" data-act="close">확인</button>';
      U.refreshChrome();
    };
    draw();
  }

  A.openSupport = function (el) {
    var p = project(el.dataset.project);
    var t = p.tiers.find(function (x) { return x.id === el.dataset.tier; });
    supportSheet({ projectId: p.id, tierName: t.name, total: t.price });
  };

  /* ---------- 전용 결제 링크 ---------- */
  function vPay(token) {
    var link = st().payLinks.find(function (l) { return l.token === token; });
    if (!link) return frame('projects', '<p class="empty">없는 결제 링크예요.</p>', '전용 결제');
    var p = project(link.projectId);
    var body = '<div class="pay-link">' + UI.cover(p) + '<div class="pad"><span class="genre">전용 결제 링크</span><h2 class="proj-title">' + esc(p.title) + '</h2>' +
      '<div class="sum-line big"><span>' + esc(link.tierName) + '</span><b>' + won(link.amount) + '원</b></div>' +
      (link.memo ? '<p class="sub">안내: ' + esc(link.memo) + '</p>' : '') +
      '<p class="sub">유효기간 ' + UI.dateTime(link.expiresAt) + '까지 · 1회 사용</p>';
    if (link.status !== 'open') body += '<div class="result ok"><b>결제가 끝난 링크예요</b><p>같은 링크로는 다시 결제되지 않아요.</p></div>';
    else body += '<button type="button" class="btn full" data-act="payLink" data-token="' + token + '">결제하기</button>';
    return frame('projects', body + '</div></div>', '전용 결제');
  }
  A.payLink = function (el) {
    var link = st().payLinks.find(function (l) { return l.token === el.dataset.token; });
    supportSheet({ projectId: link.projectId, tierName: link.tierName, total: link.amount, linkToken: link.token });
  };

  /* ---------- 리워드 샵 ---------- */
  var shopCat = '전체';
  function vShop() {
    var cs = st().coupons;
    var cats = ['전체'].concat(cs.map(function (c) { return c.cat; }).filter(function (c, i, a) { return a.indexOf(c) === i; }));
    var list = cs.filter(function (c) { return shopCat === '전체' || c.cat === shopCat; });
    return frame('shop', '<h2 class="page-title">리워드 샵</h2><p class="sub">일반 포인트로 모바일 쿠폰을 바로 바꿔요. 상품은 공급사와 매일 동기화됩니다.</p>' +
      '<div class="chips">' + cats.map(function (c) { return '<button type="button" class="chip' + (c === shopCat ? ' on' : '') + '" data-act="shopCat" data-cat="' + c + '">' + c + '</button>'; }).join('') + '</div>' +
      '<div class="grid">' + list.map(function (c) {
        return '<button type="button" class="coupon' + (c.stock ? '' : ' out') + '" data-act="openExchange" data-id="' + c.id + '"' + (c.stock ? '' : ' disabled') + '>' +
          '<span class="c-img" style="background:' + c.color + '">' + esc(c.cat) + '</span><b>' + esc(c.name) + '</b><span class="c-price">' + pt(c.price) + '</span>' + (c.stock ? '' : '<em>품절</em>') + '</button>';
      }).join('') + '</div>');
  }
  A.shopCat = function (el) { shopCat = el.dataset.cat; U.render(); };

  A.openExchange = function (el) { exchangeSheet(el.dataset.id); };

  function exchangeSheet(couponId) {
    var c = st().coupons.find(function (x) { return x.id === couponId; });
    var key = S.uid('exchange');
    var sheet = UI.sheet('<div id="exBody"></div>', { noFocus: true });
    var box = sheet.querySelector('#exBody');

    function draw() {
      if (!st().session.phoneVerified) return drawPhone();
      var me = st().me;
      var bal = S.bal(me, 'general');
      var month = S.monthExchanged(me);
      var after = month + c.price;
      var taxable = after > CONF.TAX_MONTHLY_LIMIT;
      var doc = S.taxDoc(me);
      var html = '<h3>' + esc(c.name) + '</h3>' +
        '<div class="sum-line"><span>필요 포인트</span><b>' + pt(c.price) + '</b></div>' +
        '<div class="sum-line"><span>일반 포인트</span><b>' + won(bal) + ' → ' + won(bal - c.price) + '</b></div>' +
        '<div class="sum-line"><span>이번 달 교환액</span><b>' + won(month) + ' → ' + won(after) + '</b></div>';
      if (bal < c.price) {
        html += '<div class="result bad"><b>포인트가 ' + won(c.price - bal) + 'P 모자라요</b><p>미션으로 더 모아 보세요.</p></div><a class="btn full" href="#/missions" data-act="close">미션 보러 가기</a>';
      } else if (taxable && !(doc && doc.status === 'approved')) {
        html += '<div class="result warn"><b>원천세 증빙이 필요해요</b><p>이번 달 교환액이 기준액 ' + won(CONF.TAX_MONTHLY_LIMIT) + 'P를 넘어 3.3% 원천세 신고 대상이 됩니다.' +
          (doc && doc.status === 'pending' ? ' 제출한 증빙을 확인하고 있어요. 관리자 화면 ‘회원·정산’에서 승인해 보세요.' : (doc && doc.status === 'rejected' ? ' 이전 증빙이 반려됐어요. 다시 제출해 주세요.' : ' 한 번 제출하면 같은 해에는 다시 내지 않아요.')) + '</p></div>' +
          (doc && doc.status === 'pending' ? '<button type="button" class="btn full ghost" data-act="close">닫기</button>' : '<button type="button" class="btn full" data-act="openTax">증빙 제출하기</button>');
      } else {
        if (taxable) html += '<div class="result warn"><b>원천세 신고 대상 교환</b><p>이번 달 교환액 ' + won(after) + 'P의 3.3%(' + won(Math.round(after * CONF.TAX_RATE)) + '원)가 월 정산에 원천세로 잡힙니다. 증빙은 승인됐어요.</p></div>';
        html += '<button type="button" class="btn full" data-act="doExchange">' + pt(c.price) + ' 교환하기</button>' +
          '<p class="fine">요청 키 <code>' + key.slice(-10) + '</code> · 빠르게 두 번 눌러 보세요. 차감은 한 번만 됩니다.</p>';
      }
      box.innerHTML = html;
    }

    function drawPhone() {
      box.innerHTML = '<h3>휴대폰 본인인증</h3><p class="sub">리워드 교환과 정산을 위해 처음 한 번만 확인해요.</p>' +
        '<label class="field"><span>이름</span><input id="pvName" value="' + esc(S.me().name) + '"></label>' +
        '<label class="field"><span>휴대폰 번호</span><input id="pvPhone" inputmode="numeric" placeholder="숫자만 입력"></label>' +
        '<button type="button" class="btn full ghost" id="pvSend">인증번호 받기(데모)</button>' +
        '<div id="pvCode" hidden><label class="field"><span>인증번호</span><input id="pvNum" inputmode="numeric" maxlength="6" placeholder="데모: 아무 숫자 6자리"></label>' +
        '<button type="button" class="btn full" id="pvOk">확인</button></div>' +
        '<p class="fine">실제 서비스에서는 본인인증 업체 창이 열리고, 결과로 받은 고유값만 저장합니다.</p>';
      box.querySelector('#pvSend').addEventListener('click', function () {
        var ph = box.querySelector('#pvPhone').value.replace(/\D/g, '');
        if (ph.length < 10) { UI.toast('휴대폰 번호를 확인해 주세요', 'bad'); return; }
        box.querySelector('#pvCode').hidden = false;
        box.querySelector('#pvNum').focus();
        UI.toast('인증번호를 보냈어요(데모)');
      });
      box.querySelector('#pvOk').addEventListener('click', function () {
        if (!/^\d{6}$/.test(box.querySelector('#pvNum').value)) { UI.toast('6자리 숫자를 넣어 주세요', 'bad'); return; }
        st().session.phoneVerified = true;
        S.save();
        UI.toast('본인인증 완료');
        draw();
      });
    }

    A.doExchange = function () {
      var r = S.ops.exchange({ couponId: c.id }, key);
      if (r.error) { UI.toast({ balance: '포인트가 모자라요', tax: '원천세 증빙이 필요해요', phone: '본인인증이 필요해요', soldout: '품절된 상품이에요' }[r.error], 'bad'); draw(); return; }
      if (r.dup) { UI.toast('같은 요청이 한 번 더 들어와 막았어요. 차감은 1회뿐이에요.', 'warn'); return; }
      var x = r.result;
      box.innerHTML = '<div class="result ok"><b>교환 완료</b><p>' + esc(x.name) + '</p></div>' +
        '<div class="barcode"><div class="bc"></div><b>' + x.code + '</b><span>유효기간 90일 · MY › 내 쿠폰에 보관</span></div>' +
        (x.taxable ? '<p class="fine">이번 달 교환액 ' + won(x.monthTotal) + 'P · 원천세 3.3% ' + won(x.withholding) + '원 (월 정산 내역에 기록)</p>' : '') +
        '<button type="button" class="btn full" data-act="close">확인</button>';
      U.refreshChrome();
    };
    A.openTax = function () { taxSheet(function () { exchangeSheet(couponId); }); };
    draw();
  }

  function taxSheet(back) {
    var sheet = UI.sheet('<h3>원천세 증빙 제출</h3><p class="sub">한 달 교환액이 기준액을 넘으면 기타소득 3.3% 원천징수 신고를 위해 받습니다.</p>' +
      '<label class="field"><span>실명</span><input id="txName" value="' + esc(S.me().name) + '"></label>' +
      '<label class="field"><span>주민등록번호</span><div class="rrn"><input id="txA" inputmode="numeric" maxlength="6" value="950214"><i>-</i><input id="txB" type="password" inputmode="numeric" maxlength="7" value="2000000"></div></label>' +
      '<label class="field"><span>신분증 사본</span><input type="file" accept="image/*" id="txFile"></label>' +
      '<label class="check"><input type="checkbox" id="txAgree"> 원천세 신고 목적의 고유식별정보 처리에 동의합니다</label>' +
      '<button type="button" class="btn full" id="txSubmit">제출하기</button>' +
      '<p class="fine">데모 입력값은 가짜입니다. 실제 서비스에서는 주민등록번호를 암호화해 별도 저장하고, 관리자 화면에는 가려서 보여줍니다.</p>');
    sheet.querySelector('#txSubmit').addEventListener('click', function () {
      if (!sheet.querySelector('#txAgree').checked) { UI.toast('동의가 필요해요', 'bad'); return; }
      if (sheet.querySelector('#txA').value.length !== 6 || sheet.querySelector('#txB').value.length !== 7) { UI.toast('주민등록번호 13자리를 넣어 주세요', 'bad'); return; }
      st().taxDocs.unshift({ id: S.uid('T'), userId: st().me, at: Date.now(), status: 'pending', monthTotal: S.monthExchanged(st().me), rrn: sheet.querySelector('#txA').value + '-' + sheet.querySelector('#txB').value.slice(0, 1) + '******', file: !!sheet.querySelector('#txFile').files.length });
      S.save();
      UI.toast('증빙을 제출했어요. 관리자 화면에서 승인해 보세요.');
      if (back) back(); else { UI.close(); U.render(); }
    });
  }

  /* ---------- MY ---------- */
  var MY_TABS = [['points', '포인트'], ['coupons', '내 쿠폰'], ['supports', '후원'], ['subs', '인증'], ['tax', '원천세']];
  var ledgerFilter = 'all';

  function vMy(sub) {
    sub = sub || 'points';
    var me = S.me(), s = st();
    var html = '<div class="profile"><div class="avatar">' + esc(me.nick.slice(0, 1)) + '</div><div><b>' + esc(me.nick) + '</b><em>' + esc(me.name) + ' · 본인인증 ' + (s.session.phoneVerified ? '완료' : '전') + '</em></div><button type="button" class="link-btn" data-act="logout">로그아웃</button></div>' +
      '<div class="wallet-split"><div class="g"><span>일반 포인트</span><b>' + pt(S.bal(me.id, 'general')) + '</b></div><div class="p"><span>출판 포인트</span><b>' + pt(S.bal(me.id, 'publish')) + '</b></div></div>' +
      '<div class="subtabs">' + MY_TABS.map(function (t) { return '<a href="#/my/' + t[0] + '" class="' + (t[0] === sub ? 'on' : '') + '">' + t[1] + '</a>'; }).join('') + '</div>';

    if (sub === 'points') {
      var rows = s.ledger.filter(function (e) { return e.userId === me.id && (ledgerFilter === 'all' || e.wallet === ledgerFilter); });
      html += '<div class="chips">' + [['all', '전체'], ['general', '일반'], ['publish', '출판']].map(function (f) { return '<button type="button" class="chip' + (f[0] === ledgerFilter ? ' on' : '') + '" data-act="ledgerFilter" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
        rows.map(function (e) {
          return '<div class="row"><div><b>' + esc(e.title) + '</b><em>' + UI.dateTime(e.at) + ' · ' + UI.walletName(e.wallet) + '</em></div><div class="r amt ' + (e.amount > 0 ? 'plus' : 'minus') + '">' + UI.signed(e.amount) + '</div></div>';
        }).join('') + dupCard();
    } else if (sub === 'coupons') {
      html += s.myCoupons.length ? s.myCoupons.map(function (c) {
        return '<div class="row"><div><b>' + esc(c.name) + '</b><em>' + UI.date(c.at) + ' 교환 · ' + c.code + '</em></div><div class="r">' + (c.used ? '<span class="tag mute">사용함</span>' : '<span class="tag ok">사용 가능</span>') + '</div></div>';
      }).join('') : '<p class="empty">교환한 쿠폰이 없어요.</p>';
    } else if (sub === 'supports') {
      var ps = s.payments.filter(function (p) { return p.userId === me.id; });
      html += ps.length ? ps.map(function (p) {
        var pr = project(p.projectId);
        return '<div class="row"><div><b>' + esc(pr.title) + '</b><em>' + UI.dateTime(p.at) + ' · ' + esc(p.tierName) + ' · 출판P ' + won(p.pub) + ' / 일반P ' + won(p.gen) + ' / 결제 ' + won(p.pg) + '원</em></div><div class="r">' + UI.status(p.status) + '<small>' + won(p.total) + '원</small></div></div>';
      }).join('') : '<p class="empty">아직 후원한 프로젝트가 없어요.</p>';
    } else if (sub === 'subs') {
      var subs = s.submissions.filter(function (x) { return x.userId === me.id; });
      html += subs.length ? subs.map(subRow).join('') : '<p class="empty">인증 내역이 없어요.</p>';
    } else if (sub === 'tax') {
      var doc = S.taxDoc(me.id);
      var month = S.monthExchanged(me.id);
      html += '<div class="card"><div class="sum-line"><span>이번 달 교환액</span><b>' + won(month) + 'P</b></div><div class="sum-line"><span>기준액(데모)</span><b>' + won(CONF.TAX_MONTHLY_LIMIT) + 'P</b></div>' +
        '<div class="bar"><i style="width:' + Math.min(100, Math.round(month / CONF.TAX_MONTHLY_LIMIT * 100)) + '%"></i></div>' +
        '<div class="sum-line"><span>증빙 상태</span><b>' + (doc ? UI.status(doc.status) : '미제출') + '</b></div>' +
        (!doc || doc.status === 'rejected' ? '<button type="button" class="btn full ghost" data-act="openTaxMy">증빙 미리 제출하기</button>' : '') +
        '<p class="fine">기준액을 넘는 달에는 교환액의 3.3%를 원천세로 신고합니다. 실제 기준액과 산식은 정의서에 맞춥니다.</p></div>';
    }
    return frame('my', html);
  }

  function dupCard() {
    var s = st();
    var op = s.lastOp;
    var label = op ? ({ exchange: '쿠폰 교환', support: '출판 후원', adjust: '관리자 포인트 조정' }[op.kind] + ' · ' + UI.ago(op.at)) : '아직 없음';
    return '<div class="card dup"><b>중복 처리 방지 확인</b><p>포인트·결제 요청에는 요청 키가 붙어, 같은 요청이 두 번 와도 한 번만 반영됩니다. 지금까지 막은 중복 요청 <strong>' + s.dupBlocked + '건</strong>.</p>' +
      '<div class="sum-line"><span>마지막 요청</span><b>' + label + '</b></div>' +
      '<button type="button" class="btn full ghost" data-act="replay"' + (op ? '' : ' disabled') + '>마지막 요청 한 번 더 보내기</button></div>';
  }

  A.ledgerFilter = function (el) { ledgerFilter = el.dataset.f; U.render(); };
  A.openTaxMy = function () { taxSheet(null); };
  A.replay = function () {
    var before = S.bal(st().me, 'general') + '/' + S.bal(st().me, 'publish');
    var r = S.replayLast();
    if (!r) return;
    var after = S.bal(st().me, 'general') + '/' + S.bal(st().me, 'publish');
    UI.toast(r.dup && before === after ? '이미 처리된 요청이라 막았어요. 잔액 변동 없음.' : '처리됨', r.dup ? 'warn' : '');
    U.render();
  };
  A.logout = function () { st().session.loggedIn = false; S.save(); location.hash = '#/home'; U.render(); };
  A.login = function () { st().session.loggedIn = true; S.save(); UI.toast('김하늘 님으로 로그인했어요(데모)'); if (!/^#\/pay\//.test(location.hash)) location.hash = '#/home'; U.render(); };

  /* ---------- 랭킹 ---------- */
  var PERIODS = [['day', '일간', 2400], ['week', '주간', 9800], ['month', '월간', 36000], ['quarter', '분기', 98000]];
  function periodStart(p) {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    if (p === 'month') d.setDate(1);
    if (p === 'quarter') { d.setDate(1); d.setMonth(Math.floor(d.getMonth() / 3) * 3); }
    return d;
  }
  function periodEnd(p) {
    var d = periodStart(p);
    if (p === 'day') d.setDate(d.getDate() + 1);
    if (p === 'week') d.setDate(d.getDate() + 7);
    if (p === 'month') d.setMonth(d.getMonth() + 1);
    if (p === 'quarter') d.setMonth(d.getMonth() + 3);
    return d;
  }
  function rankFor(p) {
    var top = PERIODS.find(function (x) { return x[0] === p; })[2];
    var startT = periodStart(p).getTime();
    var me = S.me();
    var mine = st().ledger.reduce(function (sum, e) { return (e.userId === me.id && e.amount > 0 && (e.kind === 'mission' || e.kind === 'event') && e.at >= startT) ? sum + e.amount : sum; }, 0);
    var list = st().rankNames.slice(0, 11).map(function (n, i) { return { nick: n, score: Math.round(top * Math.pow(0.82, i) / 10) * 10 }; });
    list.push({ nick: me.nick, score: mine, me: true });
    list.sort(function (a, b) { return b.score - a.score; });
    list.forEach(function (x, i) { x.rank = i + 1; });
    return { list: list, mine: list.find(function (x) { return x.me; }) };
  }
  var rankP = 'week';
  function vRank() {
    var r = rankFor(rankP);
    var left = periodEnd(rankP) - Date.now();
    var dd = Math.floor(left / 86400000), hh = Math.floor(left % 86400000 / 3600000);
    return frame('home', '<div class="chips">' + PERIODS.map(function (p) { return '<button type="button" class="chip' + (p[0] === rankP ? ' on' : '') + '" data-act="rankP" data-p="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card rank-top"><span>' + PERIODS.find(function (p) { return p[0] === rankP; })[1] + ' 토너먼트 종료까지</span><b>' + (dd ? dd + '일 ' : '') + hh + '시간</b><em>미션 적립 포인트로 순위를 매겨요 · 내 순위 ' + r.mine.rank + '위</em></div>' +
      '<ol class="rank">' + r.list.map(function (x) {
        return '<li class="' + (x.me ? 'me' : '') + '"><span class="no">' + x.rank + '</span><b>' + esc(x.nick) + (x.me ? ' (나)' : '') + '</b><span>' + won(x.score) + 'P</span></li>';
      }).join('') + '</ol><p class="fine">실제 서비스에서는 적립이 생길 때마다 순위 저장소에 반영하고, 기간이 끝나면 배치로 확정·보상합니다.</p>', '랭킹');
  }
  A.rankP = function (el) { rankP = el.dataset.p; U.render(); };

  /* ---------- 게시판 ---------- */
  function vBoard(sub) {
    sub = sub || 'notices';
    var s = st();
    var html = '<div class="subtabs two"><a href="#/board/notices" class="' + (sub === 'notices' ? 'on' : '') + '">공지</a><a href="#/board/reviews" class="' + (sub === 'reviews' ? 'on' : '') + '">참여 후기</a></div>';
    if (sub === 'notices') {
      html += s.notices.map(function (n) { return '<details class="notice"><summary><b>' + esc(n.title) + '</b><span>' + UI.date(n.at) + '</span></summary><p>' + esc(n.body) + '</p></details>'; }).join('');
    } else {
      html += '<form class="review-form" data-form="review"><textarea id="rvText" rows="3" maxlength="300" placeholder="후원·인증·교환해 본 이야기를 남겨 주세요. 첫 후기에는 100P를 드려요."></textarea><button type="submit" class="btn">등록</button></form>' +
        s.reviews.map(function (r) { return '<div class="review"><b>' + esc(r.nick) + '</b><span>' + UI.ago(r.at) + '</span>' + (r.project ? '<em>' + esc(r.project) + '</em>' : '') + '<p>' + esc(r.text) + '</p></div>'; }).join('');
    }
    return frame('home', html, '게시판');
  }

  U.submitReview = function (form) {
    var t = form.querySelector('#rvText').value.trim();
    if (t.length < 2) { UI.toast('한 줄 이상 적어 주세요', 'bad'); return; }
    st().reviews.unshift({ id: S.uid('r'), at: Date.now(), nick: S.me().nick, text: t, project: null });
    S.save();
    var r = S.ops.reviewReward();
    UI.toast(r.dup ? '후기를 등록했어요' : '후기 등록 · +100 일반P 적립');
    U.render();
  };

  /* ---------- 라우팅 ---------- */
  U.render = function () {
    var parts = location.hash.replace(/^#\/?/, '').split('/');
    var app = document.getElementById('app');
    var keepScroll = app.querySelector('.scroll');
    var y = keepScroll && U._last === location.hash ? keepScroll.scrollTop : 0;
    var html;
    if (parts[0] === 'pay' && parts[1] && st().session.loggedIn) html = vPay(parts[1]);
    else if (!st().session.loggedIn) html = vLogin();
    else {
      switch (parts[0]) {
        case 'missions': html = vMissions(); break;
        case 'projects': html = vProjects(); break;
        case 'project': html = vProject(parts[1]); break;
        case 'shop': html = vShop(); break;
        case 'my': html = vMy(parts[1]); break;
        case 'rank': html = vRank(); break;
        case 'board': html = vBoard(parts[1]); break;
        case 'pay': html = vPay(parts[1]); break;
        default: html = vHome();
      }
    }
    app.className = 'mode-user';
    app.innerHTML = html;
    var sc = app.querySelector('.scroll');
    if (sc) sc.scrollTop = y;
    U._last = location.hash;
  };

  /* 시트가 열린 채로 잔액 칩만 갱신 */
  U.refreshChrome = function () {
    var chip = document.querySelector('.pt-chip');
    if (!chip) return;
    var me = S.me();
    chip.innerHTML = '<i class="dot g"></i>' + won(S.bal(me.id, 'general')) + '<i class="dot p"></i>' + won(S.bal(me.id, 'publish'));
  };

  A.back = function () {
    if (history.length > 1) history.back(); else location.hash = '#/home';
  };
})();
