/* 학원별 교재 주문몰 — 제안용 시제품. 서버 없이 localStorage에만 저장한다. */
(function () {
  'use strict';

  var KEY = 'atb-demo-v1';
  var MINE_KEY = 'atb-demo-mine';
  var CART_KEY = 'atb-demo-cart';
  var app = document.getElementById('app');

  /* ---------- 가짜 데이터 ---------- */
  var LEVELS = ['초', '중', '고'];
  var LEVEL_NAME = { 초: '초등', 중: '중등', 고: '고등' };
  var SUBJECTS = ['수학', '영어', '국어', '과학'];
  var SUBJECT_COLOR = { 수학: '#3563c9', 영어: '#c9731f', 국어: '#2f8a5f', 과학: '#7a52c2' };
  var STOCK = { ok: '재고 있음', low: '재고 적음', out: '품절' };
  var METHOD = { card: '신용·체크카드', easy: '간편결제', bank: '계좌이체' };

  function book(id, title, pub, subject, level, list, pages, desc, stock) {
    return { id: id, title: title, pub: pub, subject: subject, level: level, list: list,
      price: Math.round(list * 0.9 / 100) * 100, pages: pages, desc: desc, stock: stock || 'ok' };
  }

  function seedBooks() {
    return [
      book('b01', '초등 연산 하루 10분 6-1', '가온북스', '수학', '초', 9000, 96, '하루 두 쪽씩 연산을 익히는 교재예요. 분수·소수 계산을 단계별로 반복합니다.'),
      book('b02', '초등 사고력 수학 심화 6', '다온출판', '수학', '초', 12000, 152, '문장제와 도형 문제를 생각하는 순서대로 풀어 보게 구성했어요.'),
      book('b03', '개념 다지기 수학 중1-2', '한결교육', '수학', '중', 15000, 224, '교과서 단원 순서대로 개념을 설명하고 단원마다 확인 문제를 붙였어요.'),
      book('b04', '유형 한 권 수학 중1-2', '새솔학습', '수학', '중', 17000, 280, '학교 시험에 자주 나오는 유형을 쉬운 것부터 어려운 것까지 모았어요.'),
      book('b05', '개념 다지기 수학 중2-2', '한결교육', '수학', '중', 15000, 232, '교과서 단원 순서대로 개념을 설명하고 단원마다 확인 문제를 붙였어요.'),
      book('b06', '유형 한 권 수학 중2-2', '새솔학습', '수학', '중', 17000, 296, '학교 시험에 자주 나오는 유형을 쉬운 것부터 어려운 것까지 모았어요.'),
      book('b07', '내신 기출 문제집 중2-2 수학', '늘봄에듀', '수학', '중', 14000, 184, '지난 학교 시험 문제를 단원별로 정리했어요. 시험 4주 전에 쓰기 좋아요.', 'low'),
      book('b08', '개념 다지기 수학 중3-1', '한결교육', '수학', '중', 15000, 240, '중3 1학기 개념을 미리 익히는 선행용으로 많이 써요.'),
      book('b09', '고등 수학(상) 개념 정리', '한결교육', '수학', '고', 18000, 312, '고1 수학(상) 개념을 한 권으로 정리하고 예제마다 풀이를 달았어요.'),
      book('b10', '고등 수학(상) 유형 1000제', '새솔학습', '수학', '고', 19000, 368, '유형별로 1,000문제를 담았어요. 내신과 모의고사를 함께 대비합니다.'),
      book('b11', '초등 영문법 첫걸음 2', '다온출판', '영어', '초', 11000, 128, '초등 고학년이 꼭 알아야 할 문법을 그림과 짧은 문장으로 익혀요.'),
      book('b12', '중학 영어 독해 열쇠 2', '가온북스', '영어', '중', 14000, 176, '지문 하나에 문제 다섯 개. 주제 찾기와 빈칸 추론을 꾸준히 연습해요.'),
      book('b13', '중학 영문법 탄탄 2', '다온출판', '영어', '중', 13000, 200, '중2 교과서 문법을 표로 정리하고 서술형 문제를 많이 넣었어요.'),
      book('b14', '수능 영어 듣기 모의고사 20회', '늘봄에듀', '영어', '고', 13000, 160, '실제 시험과 같은 형식의 듣기 20회분. 음원은 책에 안내된 방법으로 받아요.'),
      book('b15', '고2 영어 독해 기본', '가온북스', '영어', '고', 15000, 216, '고2 모의고사 수준 지문으로 구문과 독해를 함께 연습해요.', 'out'),
      book('b16', '초등 독서논술 4단계', '새솔학습', '국어', '초', 12000, 144, '짧은 글을 읽고 생각을 한 문단으로 써 보는 활동 교재예요.'),
      book('b17', '중학 국어 문법 한 권', '한결교육', '국어', '중', 14000, 192, '품사부터 문장 성분까지 중학 문법을 한 권에 담았어요.'),
      book('b18', '고등 국어 문학 기출 300', '늘봄에듀', '국어', '고', 17000, 344, '자주 나오는 문학 작품과 기출 문제 300개를 갈래별로 정리했어요.'),
      book('b19', '중학 과학 개념노트 2', '가온북스', '과학', '중', 15000, 208, '중2 과학 개념을 그림 위주로 정리하고 실험 문제를 따로 모았어요.'),
      book('b20', '고등 통합과학 기본서', '다온출판', '과학', '고', 18000, 328, '고1 통합과학 전 단원을 개념과 탐구 문제로 나눠 정리했어요.')
    ];
  }

  function course(id, level, name, when, books) {
    return { id: id, level: level, name: name, when: when, books: books };
  }

  function seedAcademies() {
    return [
      { id: 'haneul', name: '하늘수학학원', area: '대치동', courses: [
        course('h1', '초', '초6 심화반', '화·목 4시', ['b01', 'b02']),
        course('h2', '중', '중1 내신반', '월·수 6시', ['b03', 'b04']),
        course('h3', '중', '중2 내신 A반', '월·수·금 7시', ['b05', 'b06', 'b07']),
        course('h4', '중', '중2 내신 B반', '화·목 7시', ['b05', 'b07']),
        course('h5', '중', '중3 선행반', '토 10시', ['b08']),
        course('h6', '고', '고1 수학(상) 정규반', '화·목·토 8시', ['b09', 'b10'])
      ] },
      { id: 'bareun', name: '바른영어교습소', area: '도곡동', courses: [
        course('r1', '초', '초5·6 문법반', '월·수 4시', ['b11']),
        course('r2', '중', '중2 독해·문법반', '화·목 6시', ['b12', 'b13']),
        course('r3', '고', '고2 수능 영어반', '월·수 8시', ['b14', 'b15'])
      ] },
      { id: 'saebom', name: '새봄국어논술', area: '개포동', courses: [
        course('s1', '초', '초4 독서논술', '금 4시', ['b16']),
        course('s2', '중', '중1 국어 내신', '화 6시', ['b17']),
        course('s3', '고', '고1 국어 정규', '토 2시', ['b18'])
      ] },
      { id: 'onnuri', name: '온누리종합학원', area: '역삼동', courses: [
        course('o1', '중', '중2 수학', '월·수 7시', ['b05', 'b06']),
        course('o2', '중', '중2 영어', '화·목 7시', ['b12', 'b13']),
        course('o3', '중', '중2 과학', '금 7시', ['b19']),
        course('o4', '고', '고1 통합과학', '토 1시', ['b20'])
      ] }
    ];
  }

  function seed() {
    var db = { academies: seedAcademies(), books: seedBooks(), orders: [], seq: 0 };
    var rows = [
      // 학원, 강좌, 학생, 연락처 끝 4자리, 교재, 며칠 전, 시각, 결제, 받는 곳, 배송, 결제 상태, 의견
      ['haneul', 'h3', '김서준', '4821', ['b05', 'b06'], 7, '19:12', 'card', 'academy', 'delivered', 'paid', ['easy', '']],
      ['haneul', 'h3', '이하윤', '1375', ['b05', 'b06', 'b07'], 6, '20:40', 'easy', 'academy', 'delivered', 'paid'],
      ['haneul', 'h3', '박도윤', '9042', ['b05', 'b06'], 6, '21:05', 'card', 'home', 'shipped', 'paid'],
      ['haneul', 'h4', '최지우', '2210', ['b05', 'b07'], 5, '18:22', 'bank', 'academy', 'shipped', 'paid'],
      ['bareun', 'r2', '장은우', '8803', ['b12', 'b13'], 5, '13:47', 'card', 'academy', 'delivered', 'paid'],
      ['haneul', 'h2', '정시우', '6638', ['b03', 'b04'], 4, '17:30', 'card', 'academy', 'ready', 'paid'],
      ['bareun', 'r2', '임수아', '4467', ['b12'], 4, '22:15', 'easy', 'academy', 'canceled', 'refunded'],
      ['saebom', 's1', '서민준', '2048', ['b16'], 4, '10:02', 'card', 'academy', 'shipped', 'paid'],
      ['haneul', 'h6', '강서연', '7710', ['b09', 'b10'], 3, '23:01', 'easy', 'home', 'ready', 'paid'],
      ['bareun', 'r3', '한예준', '1952', ['b14'], 3, '16:40', 'card', 'home', 'shipped', 'paid'],
      ['onnuri', 'o1', '권유나', '3857', ['b05', 'b06'], 3, '19:55', 'card', 'academy', 'shipped', 'paid'],
      ['haneul', 'h1', '조하준', '3389', ['b01', 'b02'], 2, '15:18', 'card', 'academy', 'ready', 'paid'],
      ['bareun', 'r1', '오채원', '7314', [['b11', 2]], 2, '20:33', 'bank', 'academy', 'ready', 'paid', ['ok', '쌍둥이라 두 권 주문했어요. 수량 고르는 곳을 처음에 못 찾았어요.']],
      ['onnuri', 'o2', '황준서', '9921', ['b12', 'b13'], 2, '21:48', 'easy', 'academy', 'ready', 'paid'],
      ['haneul', 'h3', '윤지아', '5126', ['b05', 'b06', 'b07'], 1, '08:41', 'card', 'academy', 'ready', 'paid', ['easy', '학원 이름이 보여서 안심하고 주문했어요.']],
      ['saebom', 's3', '신다은', '6190', ['b18'], 1, '22:27', 'easy', 'home', 'ready', 'paid'],
      ['onnuri', 'o3', '김민재', '4410', ['b19'], 0, '09:20', 'card', 'academy', 'ready', 'paid'],
      ['onnuri', 'o1', '이서아', '5582', ['b05', 'b06'], 0, '10:05', 'card', 'academy', 'ready', 'paid']
    ];
    var addrs = ['서울 강남구 대치동 한빛아파트 3동 502호', '서울 강남구 도곡동 솔빛빌라 201호', '서울 강남구 개포동 새솔아파트 12동 803호', '서울 서초구 양재동 늘봄빌 4층'];
    rows.forEach(function (r, i) {
      var at = new Date();
      at.setDate(at.getDate() - r[5]);
      var hm = r[6].split(':');
      at.setHours(+hm[0], +hm[1], 0, 0);
      if (at > new Date()) at = new Date(Date.now() - 20 * 60000);
      var items = r[4].map(function (x) {
        var id = Array.isArray(x) ? x[0] : x, qty = Array.isArray(x) ? x[1] : 1, b = findBook(db, id);
        return { book: id, title: b.title, pub: b.pub, price: b.price, qty: qty, course: r[1] };
      });
      var o = makeOrder(db, {
        acad: r[0], student: r[2], phone: '010-0000-' + r[3], receive: r[8],
        addr: r[8] === 'home' ? addrs[i % addrs.length] : '', memo: '', items: items
      }, r[7], at);
      o.pay.approval = 'DEMO-' + String(100000 + ((i * 7919 + 4243) % 900000));
      o.ship.status = r[9];
      if (r[9] === 'shipped' || r[9] === 'delivered') {
        o.ship.at = new Date(at.getTime() + 20 * 3600000).toISOString();
        if (r[8] === 'home') o.ship.tracking = '6012-' + String(3000 + i * 17) + '-' + String(7000 + i * 31);
      }
      if (r[10] === 'refunded') {
        o.pay.status = 'refunded';
        o.pay.refundAt = new Date(at.getTime() + 3 * 3600000).toISOString();
        o.pay.refundReason = '같은 교재를 두 번 주문함';
      }
      if (r[11]) o.feedback = { score: r[11][0], text: r[11][1], at: at.toISOString() };
      db.orders.push(o);
    });
    return db;
  }

  /* ---------- 저장소 ---------- */
  var db;
  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.academies) { db = seed(); save(); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* 저장 실패해도 화면은 계속 */ } }
  function getJSON(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
  function setJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* noop */ } }
  function mine() { return getJSON(MINE_KEY, []); }
  function cartOf(aid) { return (getJSON(CART_KEY, {})[aid]) || {}; }
  function setCart(aid, c) { var all = getJSON(CART_KEY, {}); all[aid] = c; setJSON(CART_KEY, all); }

  function findBook(d, id) { return (d || db).books.filter(function (b) { return b.id === id; })[0]; }
  function findAcad(id) { return db.academies.filter(function (a) { return a.id === id; })[0]; }
  function findOrder(id) { return db.orders.filter(function (o) { return o.id === id; })[0]; }
  function findCourse(a, cid) { return a ? a.courses.filter(function (c) { return c.id === cid; })[0] : null; }

  function shipFee(goods, receive) { return receive === 'home' && goods < 30000 ? 3000 : 0; }

  function makeOrder(d, f, method, at) {
    at = at || new Date();
    d.seq += 1;
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var id = String(at.getFullYear()).slice(2) + p2(at.getMonth() + 1) + p2(at.getDate()) + '-' + String(d.seq).padStart(3, '0');
    var goods = f.items.reduce(function (s, it) { return s + it.price * it.qty; }, 0);
    var fee = shipFee(goods, f.receive);
    return {
      id: id, acad: f.acad, at: at.toISOString(), student: f.student, phone: f.phone,
      receive: f.receive, addr: f.addr, memo: f.memo, items: f.items,
      goods: goods, fee: fee, total: goods + fee,
      pay: { method: method, status: 'paid', at: at.toISOString(), approval: 'DEMO-' + String(Math.floor(100000 + Math.random() * 900000)) },
      ship: { status: 'ready', at: null, tracking: '' },
      feedback: null
    };
  }

  /* ---------- 도우미 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function won(n) { return Number(n).toLocaleString('ko-KR') + '원'; }
  function dt(iso, short) {
    if (!iso) return '';
    var d = new Date(iso), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var hm = p2(d.getHours()) + ':' + p2(d.getMinutes());
    if (short) return p2(d.getMonth() + 1) + '.' + p2(d.getDate()) + ' ' + hm;
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
  }
  function digits(s) { return String(s || '').replace(/\D/g, ''); }
  function fmtPhone(s) {
    var d = digits(s).slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4);
  }
  function rate(b) { return Math.round((1 - b.price / b.list) * 100); }
  function baseUrl() { return location.href.split('#')[0]; }
  function shopUrl(aid) { return baseUrl() + '#/a/' + aid; }
  function qrSvg(aid) { try { return QR.toSvg(shopUrl(aid)); } catch (e) { return ''; } }
  function cover(b, big, href) {
    var tag = href ? 'a href="' + href + '"' : 'div';
    return '<' + tag + ' class="cover' + (big ? ' big' : '') + '" style="background:' + (SUBJECT_COLOR[b.subject] || '#555') + '" aria-hidden="true">' + esc(b.title) + '</' + (href ? 'a' : 'div') + '>';
  }
  function shipLabel(o, st) {
    st = st || o.ship.status;
    var acad = o.receive === 'academy';
    return { ready: '준비 중', shipped: acad ? '학원으로 발송' : '발송', delivered: acad ? '학원 도착' : '배송 완료', canceled: '주문 취소' }[st];
  }
  function shipBadge(o) {
    var cls = { ready: 'warn', shipped: 'pri', delivered: 'ok', canceled: 'bad' }[o.ship.status];
    return '<span class="badge ' + cls + '">' + shipLabel(o) + '</span>';
  }
  function payBadge(o) {
    return o.pay.status === 'refunded' ? '<span class="badge bad">환불 완료</span>' : '<span class="badge ok">결제 완료</span>';
  }
  function itemsText(o) {
    var first = o.items[0].title, more = o.items.length - 1;
    return first + (more > 0 ? ' 외 ' + more + '권' : '');
  }
  function qtySum(o) { return o.items.reduce(function (s, it) { return s + it.qty; }, 0); }

  var toastTimer;
  function toast(msg) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2600);
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  /* ---------- 화면 상태 (메모리) ---------- */
  var ui = {
    pick: {},           // 학원별 고른 학년·강좌
    draft: {},          // 학원별 주문서 입력값
    lookup: null,       // 주문 조회 결과
    lookupForm: { name: '', phone: '' },
    paying: false,
    adm: { acad: '', ship: '', q: '', view: 'orders', sel: {}, open: null, refund: false, payStatus: '', payMethod: '', modal: null, bLevel: '', bSubject: '', bq: '' }
  };
  var lastShop = 'haneul';

  /* ===================================================================
     학부모 주문 화면
     =================================================================== */
  function cartCount(aid) {
    var c = cartOf(aid), n = 0;
    Object.keys(c).forEach(function (k) { n += c[k].qty; });
    return n;
  }
  function cartItems(aid) {
    var c = cartOf(aid);
    return Object.keys(c).map(function (k) {
      var b = findBook(null, k);
      return b ? { b: b, qty: c[k].qty, course: c[k].course } : null;
    }).filter(Boolean);
  }
  function cartGoods(aid) { return cartItems(aid).reduce(function (s, x) { return s + x.b.price * x.qty; }, 0); }

  function shopHead(a, title, back) {
    var n = cartCount(a.id);
    return '<header class="s-head">' +
      (back ? '<a class="back" href="' + back + '" aria-label="뒤로">‹</a>' : '') +
      '<h1>' + esc(title || a.name) + '</h1>' +
      '<a class="icon" href="#/a/' + a.id + '/orders">주문 내역</a>' +
      '<a class="icon" href="#/a/' + a.id + '/cart">장바구니' + (n ? '<span class="dot">' + n + '</span>' : '') + '</a>' +
      '</header>';
  }
  function cartBar(a) {
    var n = cartCount(a.id);
    if (!n) return '';
    return '<div class="cartbar"><a class="btn pri" href="#/a/' + a.id + '/cart"><span>장바구니 ' + n + '권</span><span class="won">' + won(cartGoods(a.id)) + ' · 주문하기</span></a></div>';
  }
  function stepper(a, b) {
    var c = cartOf(a.id)[b.id];
    if (b.stock === 'out') return '<button class="btn sm" disabled>품절</button>';
    if (!c) return '<button class="btn sm pri" data-act="add" data-a="' + a.id + '" data-b="' + b.id + '">담기</button>';
    return '<span class="step"><button data-act="dec" data-a="' + a.id + '" data-b="' + b.id + '" aria-label="한 권 빼기">−</button><span>' + c.qty + '</span><button data-act="inc" data-a="' + a.id + '" data-b="' + b.id + '" aria-label="한 권 더">+</button></span>';
  }
  function stockBadge(b) {
    if (b.stock === 'low') return ' <span class="badge warn">재고 적음</span>';
    if (b.stock === 'out') return ' <span class="badge bad">품절</span>';
    return '';
  }

  function viewShop(a) {
    var pick = ui.pick[a.id] || (ui.pick[a.id] = {});
    var levels = LEVELS.filter(function (l) { return a.courses.some(function (c) { return c.level === l; }); });
    if (!pick.level || levels.indexOf(pick.level) < 0) pick.level = levels[0];
    var courses = a.courses.filter(function (c) { return c.level === pick.level; });
    if (courses.length === 1) pick.course = courses[0].id;
    var cur = courses.filter(function (c) { return c.id === pick.course; })[0];

    var h = '<div class="shop">' + shopHead(a) +
      '<div class="s-hero"><div class="tag">' + esc(a.name) + ' 지정 교재 주문</div>' +
      '<h2>학년과 강좌를 골라 주세요</h2>' +
      '<p>선생님이 정한 교재만 보여 드려요. 앱 설치나 로그인 없이 바로 주문할 수 있어요.</p></div>';

    if (!levels.length) {
      return h + '<div class="empty">아직 등록된 강좌가 없어요. 학원에 문의해 주세요.</div></div>';
    }
    h += '<div class="s-sec"><div class="seg" role="tablist">' + LEVELS.map(function (l) {
      var on = l === pick.level, dis = levels.indexOf(l) < 0;
      return '<button role="tab" aria-selected="' + on + '" class="' + (on ? 'on' : '') + '"' + (dis ? ' disabled' : '') + ' data-act="level" data-a="' + a.id + '" data-l="' + l + '">' + LEVEL_NAME[l] + '</button>';
    }).join('') + '</div></div>';

    h += '<div class="s-sec" style="padding-top:2px"><h3>강좌</h3><div class="chips">' + courses.map(function (c) {
      return '<button class="chip' + (c.id === pick.course ? ' on' : '') + '" data-act="course" data-a="' + a.id + '" data-c="' + c.id + '">' + esc(c.name) + (c.when ? '<small>' + esc(c.when) + '</small>' : '') + '</button>';
    }).join('') + '</div></div>';

    if (!cur) {
      h += '<div class="empty">우리 아이가 듣는 강좌를 골라 주세요.<br>그 강좌의 지정 교재만 보여 드려요.</div>';
    } else {
      var books = cur.books.map(function (id) { return findBook(null, id); }).filter(Boolean);
      var buyable = books.filter(function (b) { return b.stock !== 'out'; });
      h += '<div class="bulk"><span><b style="color:var(--ink)">' + esc(cur.name) + '</b> 지정 교재 ' + books.length + '권</span>' +
        (buyable.length > 1 ? '<button class="btn sm" data-act="addall" data-a="' + a.id + '" data-c="' + cur.id + '">모두 1권씩 담기</button>' : '') + '</div>';
      h += '<div class="books">' + (books.length ? books.map(function (b) {
        var href = '#/a/' + a.id + '/book/' + b.id;
        return '<div class="book">' + cover(b, false, href) +
          '<div class="info"><a class="t" href="' + href + '">' + esc(b.title) + '</a>' +
          '<div class="p">' + esc(b.pub) + ' · ' + esc(b.subject) + stockBadge(b) + '</div>' +
          '<div class="price"><span class="rate">' + rate(b) + '%</span><b class="won">' + won(b.price) + '</b><s>' + won(b.list) + '</s></div>' +
          '<div class="act">' + stepper(a, b) + '<a class="btn sm" href="' + href + '">자세히</a></div></div></div>';
      }).join('') : '<div class="empty">이 강좌에는 아직 지정 교재가 없어요.</div>') + '</div>';
    }
    return h + cartBar(a) + '</div>';
  }

  function viewBook(a, b) {
    var using = a.courses.filter(function (c) { return c.books.indexOf(b.id) >= 0; });
    return '<div class="shop">' + shopHead(a, '교재 정보', '#/a/' + a.id) +
      '<div class="s-sec" style="display:flex;gap:16px;align-items:flex-end">' + cover(b, true) +
      '<div><div class="p muted" style="font-size:13px">' + esc(b.pub) + '</div><h2 style="margin:2px 0 6px;font-size:19px;letter-spacing:-.02em">' + esc(b.title) + '</h2>' +
      '<div class="price"><span class="rate">' + rate(b) + '%</span><b class="won" style="font-size:20px">' + won(b.price) + '</b><s>' + won(b.list) + '</s></div>' +
      '<div style="margin-top:6px">' + (b.stock === 'ok' ? '<span class="badge ok">재고 있음</span>' : stockBadge(b)) + '</div></div></div>' +
      '<div class="s-sec"><dl class="kv"><dt>출판사</dt><dd>' + esc(b.pub) + '</dd><dt>과목</dt><dd>' + esc(b.subject) + '</dd>' +
      '<dt>대상</dt><dd>' + LEVEL_NAME[b.level] + '</dd><dt>쪽수</dt><dd>' + b.pages + '쪽</dd>' +
      '<dt>정가</dt><dd class="won">' + won(b.list) + '</dd><dt>판매가</dt><dd class="won">' + won(b.price) + ' (정가에서 ' + rate(b) + '% 할인)</dd>' +
      '<dt>쓰는 강좌</dt><dd>' + (using.map(function (c) { return esc(c.name); }).join(', ') || '-') + '</dd></dl></div>' +
      '<div class="s-sec"><h3>교재 소개</h3><p style="margin:0;font-size:14.5px;color:var(--sub)">' + esc(b.desc) + '</p></div>' +
      '<div class="cartbar" style="display:flex;gap:8px;align-items:center">' + stepper(a, b).replace('btn sm pri', 'btn pri') +
      '<a class="btn' + (cartCount(a.id) ? ' pri' : '') + '" style="flex:1;justify-content:center" href="#/a/' + a.id + '/cart">장바구니 ' + cartCount(a.id) + '권 보기</a></div>' +
      '</div>';
  }

  function draftOf(aid) {
    return ui.draft[aid] || (ui.draft[aid] = { student: '', phone: '', receive: 'academy', addr: '', memo: '', agree: false, errors: {} });
  }

  function viewCart(a) {
    var items = cartItems(a.id), d = draftOf(a.id);
    var h = '<div class="shop">' + shopHead(a, '장바구니', '#/a/' + a.id);
    if (!items.length) {
      return h + '<div class="empty" style="padding-top:60px">장바구니가 비어 있어요.<br><br><a class="btn pri" href="#/a/' + a.id + '">교재 고르러 가기</a></div></div>';
    }
    var goods = cartGoods(a.id), fee = shipFee(goods, d.receive), e = d.errors || {};
    h += '<div class="books">' + items.map(function (x) {
      return '<div class="book">' + cover(x.b) + '<div class="info"><div class="t">' + esc(x.b.title) + '</div>' +
        '<div class="p">' + esc(x.b.pub) + ' · ' + won(x.b.price) + '</div>' +
        '<div class="act">' + stepper(a, x.b) + '<button class="btn sm" data-act="remove" data-a="' + a.id + '" data-b="' + x.b.id + '">빼기</button>' +
        '<b class="won" style="margin-left:auto">' + won(x.b.price * x.qty) + '</b></div></div></div>';
    }).join('') + '</div>';

    h += '<form class="s-sec" data-form="order" data-a="' + a.id + '" novalidate style="border-top:8px solid #f3f4f6">' +
      '<h3 style="margin-top:6px">주문하는 분</h3>' +
      '<label class="f"><span>학생 이름</span><input class="i" id="f-student" name="student" autocomplete="off" value="' + esc(d.student) + '" placeholder="예: 김하늘">' + (e.student ? '<div class="err">' + e.student + '</div>' : '') + '</label>' +
      '<label class="f"><span>보호자 연락처</span><input class="i" id="f-phone" name="phone" inputmode="numeric" autocomplete="off" value="' + esc(d.phone) + '" placeholder="숫자만 넣어 주세요">' + (e.phone ? '<div class="err">' + e.phone + '</div>' : '<div class="muted" style="font-size:12.5px;margin-top:4px">주문 확인과 배송 안내를 이 번호로 보내요. 주문 내역을 찾을 때도 써요.</div>') + '</label>' +
      '<h3 style="margin-top:20px">받는 방법</h3>' +
      '<label class="opt' + (d.receive === 'academy' ? ' on' : '') + '"><input type="radio" name="receive" value="academy"' + (d.receive === 'academy' ? ' checked' : '') + '><span><b>학원에서 받기 · 배송비 없음</b><small>교재가 학원으로 한꺼번에 가고, 수업 시간에 나눠 줘요.</small></span></label>' +
      '<label class="opt' + (d.receive === 'home' ? ' on' : '') + '"><input type="radio" name="receive" value="home"' + (d.receive === 'home' ? ' checked' : '') + '><span><b>집으로 받기 · 배송비 3,000원</b><small>3만 원 이상이면 배송비 없어요.</small></span></label>' +
      (d.receive === 'home' ? '<label class="f" style="margin-top:10px"><span>받을 주소</span><input class="i" id="f-addr" name="addr" value="' + esc(d.addr) + '" placeholder="도로명 주소와 동·호수">' + (e.addr ? '<div class="err">' + e.addr + '</div>' : '') + '</label>' : '') +
      '<label class="f" style="margin-top:12px"><span>요청 사항 (선택)</span><input class="i" id="f-memo" name="memo" value="' + esc(d.memo) + '" placeholder="예: 형제가 같은 반이에요"></label>' +
      '<div class="card" style="margin-top:18px">' +
      '<div class="line"><span>교재 ' + cartCount(a.id) + '권</span><span class="won">' + won(goods) + '</span></div>' +
      '<div class="line"><span>배송비</span><span class="won">' + (fee ? won(fee) : '없음') + '</span></div>' +
      '<div class="line total"><span>결제할 금액</span><span class="won">' + won(goods + fee) + '</span></div></div>' +
      '<label style="display:flex;gap:8px;align-items:center;margin:16px 0 6px;font-size:14.5px"><input type="checkbox" name="agree"' + (d.agree ? ' checked' : '') + ' style="width:18px;height:18px;accent-color:var(--pri)"> 주문 내용을 확인했어요</label>' +
      (e.agree ? '<div class="err" style="margin-bottom:6px">주문 내용을 확인했다고 표시해 주세요.</div>' : '') +
      '<button class="btn pri lg" type="submit" style="margin-top:10px">결제하기 · <span class="won">' + won(goods + fee) + '</span></button>' +
      '</form></div>';
    return h;
  }

  function viewPay(a) {
    var d = ui.draft[a.id], items = cartItems(a.id);
    if (!d || !d.ready || !items.length) { setTimeout(function () { go('#/a/' + a.id + '/cart'); }, 0); return ''; }
    var goods = cartGoods(a.id), fee = shipFee(goods, d.receive);
    d.method = d.method || 'card';
    if (ui.paying) {
      return '<div class="shop">' + shopHead(a, '결제(데모)') + '<div class="empty" style="padding-top:90px"><div class="spinner"></div>결제 승인 중이에요 (데모)</div></div>';
    }
    return '<div class="shop">' + shopHead(a, '결제(데모)', '#/a/' + a.id + '/cart') +
      '<div class="s-sec"><div class="demo-pay"><strong>결제(데모)</strong> 실제 결제는 일어나지 않아요. 실제 서비스에서는 이 단계에서 전자결제 창이 열리고, 카드·간편결제·계좌이체 중에서 고를 수 있어요.</div>' +
      '<div class="card"><dl class="kv"><dt>학원</dt><dd>' + esc(a.name) + '</dd><dt>학생</dt><dd>' + esc(d.student) + '</dd>' +
      '<dt>교재</dt><dd>' + esc(items[0].b.title) + (items.length > 1 ? ' 외 ' + (items.length - 1) + '권' : '') + '</dd>' +
      '<dt>받는 방법</dt><dd>' + (d.receive === 'home' ? '집으로 받기' : '학원에서 받기') + '</dd>' +
      '<dt>결제 금액</dt><dd><b class="won">' + won(goods + fee) + '</b></dd></dl></div>' +
      '<h3 style="margin:20px 0 10px">결제 수단</h3>' +
      Object.keys(METHOD).map(function (k) {
        return '<label class="opt' + (d.method === k ? ' on' : '') + '"><input type="radio" name="method" value="' + k + '"' + (d.method === k ? ' checked' : '') + ' data-chg="method" data-a="' + a.id + '"><span><b>' + METHOD[k] + '</b></span></label>';
      }).join('') +
      '<button class="btn pri lg" style="margin-top:14px" data-act="pay" data-a="' + a.id + '">결제(데모) 승인하기 · <span class="won">' + won(goods + fee) + '</span></button>' +
      '</div></div>';
  }

  function viewDone(a, o) {
    var fb = o.feedback;
    return '<div class="shop">' + shopHead(a, '주문 완료') +
      '<div class="s-sec" style="text-align:center;padding-top:26px"><div class="big-check">✓</div>' +
      '<h2 style="margin:0 0 4px;font-size:21px">주문이 접수됐어요</h2>' +
      '<div class="sub" style="font-size:14px">주문번호 <b>' + esc(o.id) + '</b></div></div>' +
      '<div class="s-sec"><div class="card">' +
      o.items.map(function (it) { return '<div class="line"><span>' + esc(it.title) + ' × ' + it.qty + '</span><span class="won">' + won(it.price * it.qty) + '</span></div>'; }).join('') +
      (o.fee ? '<div class="line"><span>배송비</span><span class="won">' + won(o.fee) + '</span></div>' : '') +
      '<div class="line total"><span>' + METHOD[o.pay.method] + ' (데모)</span><span class="won">' + won(o.total) + '</span></div></div>' +
      '<p class="sub" style="font-size:13.5px;margin:12px 2px 0">' + (o.receive === 'home' ? '교재는 적어 주신 주소로 보내 드려요.' : '교재는 학원으로 한꺼번에 보내고, 수업 시간에 나눠 줘요.') +
      ' 주문 확인 문자가 보호자 연락처로 가요(데모라서 실제로 보내지는 않아요).</p>' +
      '<p class="sub" style="font-size:13.5px;margin:8px 2px 0">이 휴대폰에서는 위쪽 ‘주문 내역’에서 언제든 다시 볼 수 있어요. 다른 기기에서는 학생 이름과 연락처로 찾을 수 있어요.</p></div>' +
      '<div class="s-sec"><div class="card">' +
      (fb ? '<b>의견 고마워요.</b><p class="sub" style="margin:4px 0 0;font-size:14px">남겨 주신 의견은 관리자 화면에서 바로 볼 수 있어요.</p>' :
        '<h3 style="margin:0 0 10px">주문하기 편하셨나요?</h3><div class="fb">' +
        [['easy', '쉬웠어요'], ['ok', '보통이에요'], ['hard', '불편했어요']].map(function (x) {
          return '<button data-act="fbpick" data-o="' + o.id + '" data-s="' + x[0] + '" class="' + (ui.fbPick === x[0] ? 'on' : '') + '">' + x[1] + '</button>';
        }).join('') + '</div>' +
        '<textarea class="i" id="f-fb" rows="2" placeholder="더 하고 싶은 말이 있으면 적어 주세요 (선택)"></textarea>' +
        '<button class="btn pri" style="margin-top:10px;width:100%" data-act="fbsend" data-o="' + o.id + '"' + (ui.fbPick ? '' : ' disabled') + '>의견 보내기</button>') +
      '</div></div>' +
      '<div class="s-sec" style="display:flex;gap:8px"><a class="btn" style="flex:1" href="#/a/' + a.id + '/order/' + o.id + '">주문 상세 보기</a><a class="btn" style="flex:1" href="#/a/' + a.id + '">처음으로</a></div>' +
      '</div>';
  }

  function orderRow(a, o) {
    var ac = findAcad(o.acad);
    return '<a href="#/a/' + a.id + '/order/' + o.id + '"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
      '<span class="muted" style="font-size:13px">' + dt(o.at) + ' · ' + esc(ac ? ac.name : '') + '</span>' + (o.pay.status === 'refunded' ? payBadge(o) : shipBadge(o)) + '</div>' +
      '<div style="font-weight:700;margin-top:4px">' + esc(itemsText(o)) + '</div>' +
      '<div class="sub" style="font-size:13.5px">' + esc(o.student) + ' · <span class="won">' + won(o.total) + '</span></div></a>';
  }

  function viewOrders(a) {
    var ids = mine(), list = ids.map(findOrder).filter(Boolean).sort(function (x, y) { return x.at < y.at ? 1 : -1; });
    var lf = ui.lookupForm;
    var h = '<div class="shop">' + shopHead(a, '주문 내역', '#/a/' + a.id) +
      '<div class="s-sec"><h3>이 휴대폰에서 한 주문</h3>' +
      (list.length ? '<div class="card olist" style="padding:0">' + list.map(function (o) { return orderRow(a, o); }).join('') + '</div>' :
        '<div class="card muted" style="font-size:14px">아직 이 휴대폰에서 한 주문이 없어요.</div>') + '</div>' +
      '<form class="s-sec" data-form="lookup" data-a="' + a.id + '" novalidate style="border-top:8px solid #f3f4f6">' +
      '<h3 style="margin-top:6px">다른 기기에서 주문하셨나요?</h3>' +
      '<p class="sub" style="font-size:13.5px;margin:-4px 0 12px">로그인 대신 학생 이름과 보호자 연락처로 찾아요.</p>' +
      '<label class="f"><span>학생 이름</span><input class="i" id="l-name" name="name" value="' + esc(lf.name) + '" placeholder="예: 김서준"></label>' +
      '<label class="f"><span>보호자 연락처</span><input class="i" id="l-phone" name="phone" inputmode="numeric" value="' + esc(lf.phone) + '" placeholder="예: 010-0000-4821"></label>' +
      '<button class="btn pri" style="width:100%" type="submit">주문 찾기</button>' +
      '<p class="muted" style="font-size:12.5px;margin:8px 0 0">데모에서는 ‘김서준 / 010-0000-4821’로 찾아 보세요.</p>';
    if (ui.lookup) {
      h += '<div style="margin-top:14px">' + (ui.lookup.length ? '<div class="card olist" style="padding:0">' + ui.lookup.map(function (o) { return orderRow(a, o); }).join('') + '</div>' :
        '<div class="card muted" style="font-size:14px">맞는 주문이 없어요. 이름과 번호를 다시 확인해 주세요.</div>') + '</div>';
    }
    return h + '</form></div>';
  }

  function viewOrder(a, o) {
    var steps, refunded = o.pay.status === 'refunded';
    var order = ['ready', 'shipped', 'delivered'], idx = order.indexOf(o.ship.status);
    if (refunded) {
      steps = '<li class="done">주문·결제 완료<small>' + dt(o.pay.at) + '</small></li><li class="done" style="color:var(--bad)">환불 완료<small>' + dt(o.pay.refundAt) + (o.pay.refundReason ? ' · ' + esc(o.pay.refundReason) : '') + '</small></li>';
    } else {
      steps = '<li class="done">주문·결제 완료<small>' + dt(o.pay.at) + '</small></li>' +
        order.map(function (st, i) {
          var sub = '';
          if (st === 'ready') sub = '교재를 챙기고 있어요';
          if (st === 'shipped') sub = idx >= 1 ? dt(o.ship.at) + (o.ship.tracking ? ' · 송장번호 ' + esc(o.ship.tracking) : '') : (o.receive === 'academy' ? '학원으로 한꺼번에 보내요' : '택배로 보내요');
          if (st === 'delivered') sub = o.receive === 'academy' ? '수업 시간에 받아 가세요' : '';
          return '<li class="' + (i <= idx ? 'done' : '') + '">' + shipLabel(o, st) + (sub ? '<small>' + sub + '</small>' : '') + '</li>';
        }).join('');
    }
    return '<div class="shop">' + shopHead(a, '주문 상세', '#/a/' + a.id + '/orders') +
      '<div class="s-sec"><div class="sub" style="font-size:13px">주문번호 ' + esc(o.id) + '</div><h2 style="margin:2px 0 14px;font-size:19px">' + (refunded ? '환불이 끝났어요' : { ready: '교재를 준비하고 있어요', shipped: o.receive === 'academy' ? '학원으로 보냈어요' : '택배로 보냈어요', delivered: o.receive === 'academy' ? '학원에 도착했어요' : '배송이 끝났어요', canceled: '주문이 취소됐어요' }[o.ship.status]) + '</h2>' +
      '<ul class="timeline">' + steps + '</ul></div>' +
      '<div class="s-sec"><h3>주문한 교재</h3><div class="card">' +
      o.items.map(function (it) { return '<div class="line"><span>' + esc(it.title) + ' × ' + it.qty + '</span><span class="won">' + won(it.price * it.qty) + '</span></div>'; }).join('') +
      (o.fee ? '<div class="line"><span>배송비</span><span class="won">' + won(o.fee) + '</span></div>' : '') +
      '<div class="line total"><span>결제 금액</span><span class="won">' + won(o.total) + '</span></div></div></div>' +
      '<div class="s-sec"><dl class="kv"><dt>학생</dt><dd>' + esc(o.student) + '</dd><dt>연락처</dt><dd>' + esc(o.phone) + '</dd>' +
      '<dt>받는 방법</dt><dd>' + (o.receive === 'home' ? '집으로 받기<br><span class="sub">' + esc(o.addr) + '</span>' : '학원에서 받기') + '</dd>' +
      '<dt>결제</dt><dd>' + METHOD[o.pay.method] + ' (데모) ' + payBadge(o) + '</dd></dl>' +
      '<p class="muted" style="font-size:12.5px;margin:16px 0 0">환불이나 교환이 필요하면 학원 선생님께 말씀해 주세요.</p></div>' +
      '</div>';
  }

  function viewNoAcad() {
    return '<div class="shop"><div class="empty" style="padding-top:80px"><b style="color:var(--ink);font-size:17px">주문 링크를 찾을 수 없어요</b><br><br>학원에서 받은 링크나 QR을 다시 확인해 주세요.<br><br><a class="btn" href="#/">처음 화면으로</a></div></div>';
  }

  /* ===================================================================
     소개 화면
     =================================================================== */
  function viewIntro() {
    return '<div class="intro"><h1>학원별 QR·링크 교재 주문몰</h1>' +
      '<p>학부모가 보는 주문 화면과 총판이 쓰는 관리자 화면을 직접 눌러 볼 수 있는 시제품이에요. 이 브라우저 안에서만 움직이고, 결제도 실제로 일어나지 않아요.</p>' +
      '<div class="grid"><div class="card"><h2>학부모 화면: 학원 링크로 들어가기</h2>' +
      '<p class="sub" style="font-size:14px;margin:0 0 6px">학원마다 주소와 QR이 따로 있어요. 휴대폰 카메라로 QR을 찍으면 같은 화면이 휴대폰에서 열려요.</p>' +
      db.academies.map(function (a) {
        var nb = {};
        a.courses.forEach(function (c) { c.books.forEach(function (b) { nb[b] = 1; }); });
        return '<div class="acad-pick"><div class="qr">' + qrSvg(a.id) + '</div><div class="nm"><b>' + esc(a.name) + '</b><span class="muted" style="font-size:13px">' + esc(a.area) + ' · 강좌 ' + a.courses.length + '개 · 지정 교재 ' + Object.keys(nb).length + '권</span></div><a class="btn sm pri" href="#/a/' + a.id + '">열기</a></div>';
      }).join('') + '</div>' +
      '<div class="card"><h2>이렇게 눌러 보세요</h2><ol class="try" style="margin-top:10px">' +
      '<li>하늘수학학원 → 중등 → ‘중2 내신 A반’을 고르면 그 반 교재만 나와요.</li>' +
      '<li>교재를 담고 이름·연락처를 넣은 뒤 ‘결제(데모)’로 주문을 마쳐요. 끝에 한 줄 의견도 남겨 보세요.</li>' +
      '<li>위쪽 ‘관리자’로 넘어가 방금 주문을 집계표에서 찾고 배송 상태를 ‘학원으로 발송’으로 바꿔요.</li>' +
      '<li>다시 ‘학부모’로 돌아와 ‘주문 내역’을 열면 바뀐 상태가 바로 보여요.</li>' +
      '<li>관리자 ‘학원 관리’에서 새 학원을 등록하면 전용 주소와 QR이 바로 생겨요.</li></ol>' +
      '<div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap"><a class="btn pri" href="#/admin">관리자 화면 보기</a><button class="btn" data-act="reset">데모 처음 상태로</button></div></div></div></div>';
  }

  /* ===================================================================
     관리자 화면
     =================================================================== */
  function admShell(tab, body) {
    var tabs = [['orders', '주문 집계', '#/admin'], ['pay', '결제 내역', '#/admin/pay'], ['academies', '학원 관리', '#/admin/academies'], ['books', '교재 관리', '#/admin/books']];
    return '<div class="adm"><div class="a-top"><div class="in"><div class="brand">교재 주문 관리</div><nav>' +
      tabs.map(function (t) { return '<a href="' + t[2] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</a>'; }).join('') +
      '</nav></div></div><div class="a-main">' + body + '</div>' + drawer() + modal() + '</div>';
  }

  function acadOptions(sel, allLabel) {
    return '<option value="">' + (allLabel || '전체 학원') + '</option>' + db.academies.map(function (a) {
      return '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.name) + '</option>';
    }).join('');
  }

  function filteredOrders() {
    var f = ui.adm, q = f.q.trim(), qd = digits(q);
    return db.orders.filter(function (o) {
      if (f.acad && o.acad !== f.acad) return false;
      if (f.ship && o.ship.status !== f.ship) return false;
      if (q) {
        var hay = o.student + ' ' + o.id;
        if (hay.indexOf(q) < 0 && !(qd.length >= 3 && digits(o.phone).indexOf(qd) >= 0)) return false;
      }
      return true;
    }).sort(function (x, y) { return x.at < y.at ? 1 : -1; });
  }

  function shipSelect(o) {
    if (o.pay.status === 'refunded') return '<span class="badge bad">주문 취소</span>';
    return '<select data-chg="ship" data-o="' + o.id + '" aria-label="배송 상태">' + ['ready', 'shipped', 'delivered'].map(function (s) {
      return '<option value="' + s + '"' + (o.ship.status === s ? ' selected' : '') + '>' + shipLabel(o, s) + '</option>';
    }).join('') + '</select>';
  }

  function courseName(o) {
    var a = findAcad(o.acad), names = {};
    o.items.forEach(function (it) { var c = findCourse(a, it.course); if (c) names[c.name] = 1; });
    return Object.keys(names).join(', ');
  }

  function bookTotals(list) {
    var map = {};
    list.forEach(function (o) {
      if (o.pay.status === 'refunded') return;
      o.items.forEach(function (it) {
        var k = o.acad + '|' + it.book;
        var r = map[k] || (map[k] = { acad: o.acad, book: it.book, title: it.title, pub: it.pub, qty: 0, orders: 0, students: [] });
        r.qty += it.qty; r.orders += 1;
        r.students.push(o.student + (it.qty > 1 ? '(' + it.qty + ')' : '') + ' ' + o.phone.slice(-4));
      });
    });
    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (x, y) {
      var ax = findAcad(x.acad), ay = findAcad(y.acad);
      return (ax ? ax.name : '').localeCompare(ay ? ay.name : '') || y.qty - x.qty;
    });
  }

  function viewAdmOrders() {
    var f = ui.adm, list = filteredOrders(), all = db.orders;
    var paid = all.filter(function (o) { return o.pay.status === 'paid'; });
    var todo = paid.filter(function (o) { return o.ship.status === 'ready'; }).length;
    var h = '<h1>주문 집계</h1><p class="lead">학원별로 들어온 주문을 한곳에서 보고, 배송 상태를 바로 바꿔요. 바꾼 상태는 학부모 주문 내역에 그대로 보여요.</p>' +
      '<div class="stats"><div class="stat"><span>전체 주문</span><b>' + all.length + '건</b></div>' +
      '<div class="stat"><span>결제 금액</span><b class="won">' + won(paid.reduce(function (s, o) { return s + o.total; }, 0)) + '</b></div>' +
      '<div class="stat"><span>발송 전</span><b>' + todo + '건</b></div>' +
      '<div class="stat"><span>환불</span><b>' + (all.length - paid.length) + '건</b></div></div>' +
      '<div class="toolbar"><select class="i" data-chg="f-acad">' + acadOptions(f.acad) + '</select>' +
      '<select class="i" data-chg="f-ship"><option value="">전체 배송 상태</option>' +
      [['ready', '준비 중'], ['shipped', '발송'], ['delivered', '도착·배송 완료'], ['canceled', '취소(환불)']].map(function (s) {
        return '<option value="' + s[0] + '"' + (f.ship === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
      }).join('') + '</select>' +
      '<form data-form="q" data-k="q" class="grow" style="display:flex;gap:6px;min-width:220px"><input class="i" style="flex:1" name="q" value="' + esc(f.q) + '" placeholder="학생 이름, 연락처, 주문번호"><button class="btn sm" type="submit">찾기</button></form>' +
      '<div class="tabs2"><button data-act="view" data-v="orders" class="' + (f.view === 'orders' ? 'on' : '') + '">주문별</button><button data-act="view" data-v="books" class="' + (f.view === 'books' ? 'on' : '') + '">교재별 합계</button></div>' +
      '<button class="btn sm" data-act="csv">엑셀로 내려받기</button></div>';

    if (f.view === 'books') {
      var rows = bookTotals(list), lastA = null, out = '';
      rows.forEach(function (r) {
        if (r.acad !== lastA) {
          lastA = r.acad;
          var sum = rows.filter(function (x) { return x.acad === r.acad; }).reduce(function (s, x) { return s + x.qty; }, 0);
          var ac = findAcad(r.acad);
          out += '<tr class="grp"><td colspan="4">' + esc(ac ? ac.name : r.acad) + '</td><td class="n">' + sum + '권</td><td></td></tr>';
        }
        out += '<tr><td></td><td>' + esc(r.title) + '</td><td>' + esc(r.pub) + '</td><td class="n">' + r.orders + '건</td><td class="n"><b>' + r.qty + '권</b></td><td style="font-size:12.5px;color:var(--sub)">' + esc(r.students.join(', ')) + '</td></tr>';
      });
      h += '<p class="muted" style="font-size:13px;margin:0 0 8px">학원으로 보낼 교재를 챙길 때 쓰는 표예요. 환불된 주문은 빠져요. 학생 옆 숫자는 연락처 끝 4자리예요.</p>' +
        '<div class="tbl-wrap"><table class="t"><thead><tr><th>학원</th><th>교재</th><th>출판사</th><th class="n">주문</th><th class="n">수량</th><th>학생 (연락처 끝자리)</th></tr></thead><tbody>' +
        (out || '<tr><td colspan="6" class="muted" style="text-align:center;padding:30px">조건에 맞는 주문이 없어요.</td></tr>') + '</tbody></table></div>';
      return admShell('orders', h);
    }

    var selIds = Object.keys(f.sel).filter(function (k) { return f.sel[k]; });
    if (selIds.length) {
      h += '<div class="bulkbar"><b>' + selIds.length + '건 선택</b><span>배송 상태를</span><select class="i" id="bulk-st" style="width:auto;padding:6px 8px;font-size:14px"><option value="shipped">발송</option><option value="delivered">도착·배송 완료</option><option value="ready">준비 중</option></select><span>(으)로</span><button class="btn sm pri" data-act="bulk">한꺼번에 바꾸기</button><button class="btn sm" data-act="unsel">선택 풀기</button></div>';
    }
    var allSel = list.length && list.every(function (o) { return f.sel[o.id] || o.pay.status === 'refunded'; });
    h += '<div class="tbl-wrap"><table class="t"><thead><tr><th><input type="checkbox" data-chg="selall"' + (allSel ? ' checked' : '') + ' aria-label="모두 선택"></th><th>주문일시</th><th>주문번호</th><th>학원</th><th>강좌</th><th>학생</th><th>연락처</th><th>교재 × 수량</th><th class="n">수량</th><th class="n">금액</th><th>결제</th><th>배송 상태</th></tr></thead><tbody>' +
      (list.length ? list.map(function (o) {
        var ac = findAcad(o.acad);
        return '<tr class="' + (f.sel[o.id] ? 'sel' : '') + '"><td>' + (o.pay.status === 'refunded' ? '' : '<input type="checkbox" data-chg="sel" data-o="' + o.id + '"' + (f.sel[o.id] ? ' checked' : '') + ' aria-label="선택">') + '</td>' +
          '<td style="white-space:nowrap">' + dt(o.at, true) + '</td>' +
          '<td><button class="link" data-act="open" data-o="' + o.id + '">' + esc(o.id) + '</button></td>' +
          '<td style="white-space:nowrap">' + esc(ac ? ac.name : '') + '</td><td>' + esc(courseName(o)) + '</td>' +
          '<td style="white-space:nowrap">' + esc(o.student) + (o.feedback ? ' <span class="badge pri" title="학부모 의견 있음">의견</span>' : '') + '</td>' +
          '<td style="white-space:nowrap">' + esc(o.phone) + '</td>' +
          '<td>' + o.items.map(function (it) { return esc(it.title) + ' × ' + it.qty; }).join('<br>') + '</td>' +
          '<td class="n">' + qtySum(o) + '</td><td class="n">' + won(o.total) + '</td><td>' + payBadge(o) + '</td><td>' + shipSelect(o) + '</td></tr>';
      }).join('') : '<tr><td colspan="12" class="muted" style="text-align:center;padding:30px">조건에 맞는 주문이 없어요.</td></tr>') +
      '</tbody></table></div><p class="muted" style="font-size:12.5px">주문번호를 누르면 결제·배송 상세와 환불 처리를 볼 수 있어요.</p>';
    return admShell('orders', h);
  }

  function drawer() {
    var o = ui.adm.open && findOrder(ui.adm.open);
    if (!o) return '';
    var a = findAcad(o.acad), refunded = o.pay.status === 'refunded';
    var fbText = o.feedback ? ({ easy: '쉬웠어요', ok: '보통이에요', hard: '불편했어요' }[o.feedback.score] + (o.feedback.text ? ' · “' + esc(o.feedback.text) + '”' : '')) : '';
    return '<div class="scrim" data-act="close" data-self="1"><aside class="drawer" role="dialog" aria-label="주문 상세">' +
      '<div class="dh"><b>주문 ' + esc(o.id) + '</b>' + payBadge(o) + '<button class="x" data-act="close" aria-label="닫기">×</button></div>' +
      '<div class="ds"><h4>주문 정보</h4><dl class="kv"><dt>주문일시</dt><dd>' + dt(o.at) + '</dd><dt>학원</dt><dd>' + esc(a ? a.name : '') + '</dd><dt>강좌</dt><dd>' + esc(courseName(o)) + '</dd>' +
      '<dt>학생</dt><dd>' + esc(o.student) + '</dd><dt>보호자 연락처</dt><dd>' + esc(o.phone) + '</dd>' +
      '<dt>받는 방법</dt><dd>' + (o.receive === 'home' ? '집으로 받기<br><span class="sub">' + esc(o.addr) + '</span>' : '학원에서 받기') + '</dd>' +
      (o.memo ? '<dt>요청 사항</dt><dd>' + esc(o.memo) + '</dd>' : '') + '</dl></div>' +
      '<div class="ds"><h4>교재</h4>' + o.items.map(function (it) { return '<div class="line"><span>' + esc(it.title) + ' × ' + it.qty + '</span><span class="won">' + won(it.price * it.qty) + '</span></div>'; }).join('') +
      (o.fee ? '<div class="line"><span>배송비</span><span class="won">' + won(o.fee) + '</span></div>' : '') +
      '<div class="line total"><span>합계</span><span class="won">' + won(o.total) + '</span></div></div>' +
      '<div class="ds"><h4>결제 (데모)</h4><dl class="kv"><dt>결제 수단</dt><dd>' + METHOD[o.pay.method] + '</dd><dt>승인번호</dt><dd>' + esc(o.pay.approval) + '</dd><dt>승인 일시</dt><dd>' + dt(o.pay.at) + '</dd><dt>금액</dt><dd class="won">' + won(o.total) + '</dd>' +
      (refunded ? '<dt>환불 일시</dt><dd>' + dt(o.pay.refundAt) + '</dd><dt>환불 사유</dt><dd>' + esc(o.pay.refundReason) + '</dd>' : '') + '</dl>' +
      (refunded ? '' : (ui.adm.refund ?
        '<div class="card" style="margin-top:12px;background:var(--bad-soft);border-color:#f2cdc9"><label class="f"><span>환불 사유</span><select class="i" id="refund-reason"><option>같은 교재를 두 번 주문함</option><option>수강 취소</option><option>교재 변경</option><option>품절로 보낼 수 없음</option></select></label>' +
        '<p style="font-size:13px;margin:0 0 10px">' + won(o.total) + ' 전액을 환불해요. 실제 서비스에서는 결제 취소가 PG사로 함께 요청돼요.</p>' +
        '<div style="display:flex;gap:8px"><button class="btn bad" data-act="refund-ok" data-o="' + o.id + '">환불(데모) 확정</button><button class="btn" data-act="refund-cancel">그만두기</button></div></div>' :
        '<button class="btn bad sm" style="margin-top:12px" data-act="refund" data-o="' + o.id + '">환불하기</button>')) + '</div>' +
      '<div class="ds"><h4>배송</h4>' + (refunded ? '<span class="badge bad">주문 취소</span>' :
        '<div class="form-row"><label class="f"><span>배송 상태</span>' + shipSelect(o).replace('<select', '<select class="i"') + '</label>' +
        (o.receive === 'home' ? '<label class="f"><span>송장번호</span><input class="i" id="trk" value="' + esc(o.ship.tracking) + '" placeholder="송장번호"></label><button class="btn" data-act="trk" data-o="' + o.id + '">저장</button>' : '') + '</div>' +
        (o.ship.at ? '<p class="muted" style="font-size:13px;margin:10px 0 0">발송 처리: ' + dt(o.ship.at) + '</p>' : '')) + '</div>' +
      '<div class="ds"><h4>학부모 의견</h4>' + (o.feedback ? '<p style="margin:0;font-size:14px">' + fbText + '</p>' : '<p class="muted" style="margin:0;font-size:14px">남긴 의견이 없어요.</p>') + '</div>' +
      '</aside></div>';
  }

  function viewAdmPay() {
    var f = ui.adm;
    var list = db.orders.filter(function (o) {
      if (f.acad && o.acad !== f.acad) return false;
      if (f.payStatus && o.pay.status !== f.payStatus) return false;
      if (f.payMethod && o.pay.method !== f.payMethod) return false;
      return true;
    }).sort(function (x, y) { return x.pay.at < y.pay.at ? 1 : -1; });
    var paidSum = 0, refSum = 0;
    list.forEach(function (o) { if (o.pay.status === 'refunded') refSum += o.total; else paidSum += o.total; });
    var today = new Date().toDateString(), todaySum = 0;
    list.forEach(function (o) { if (o.pay.status === 'paid' && new Date(o.pay.at).toDateString() === today) todaySum += o.total; });
    var h = '<h1>결제 내역</h1><p class="lead">학부모 문의가 오면 이름이나 주문번호로 결제 수단·승인번호·환불 여부를 바로 확인해요.</p>' +
      '<div class="stats"><div class="stat"><span>결제 건수</span><b>' + list.length + '건</b></div><div class="stat"><span>결제 완료 금액</span><b class="won">' + won(paidSum) + '</b></div>' +
      '<div class="stat"><span>환불 금액</span><b class="won">' + won(refSum) + '</b></div><div class="stat"><span>오늘 결제</span><b class="won">' + won(todaySum) + '</b></div></div>' +
      '<div class="toolbar"><select class="i" data-chg="f-acad">' + acadOptions(f.acad) + '</select>' +
      '<select class="i" data-chg="f-pst"><option value="">전체 상태</option><option value="paid"' + (f.payStatus === 'paid' ? ' selected' : '') + '>결제 완료</option><option value="refunded"' + (f.payStatus === 'refunded' ? ' selected' : '') + '>환불 완료</option></select>' +
      '<select class="i" data-chg="f-pm"><option value="">전체 결제 수단</option>' + Object.keys(METHOD).map(function (k) { return '<option value="' + k + '"' + (f.payMethod === k ? ' selected' : '') + '>' + METHOD[k] + '</option>'; }).join('') + '</select></div>' +
      '<div class="tbl-wrap"><table class="t"><thead><tr><th>승인 일시</th><th>주문번호</th><th>학원</th><th>학생</th><th>연락처</th><th>결제 수단</th><th>승인번호</th><th class="n">금액</th><th>상태</th><th>환불</th></tr></thead><tbody>' +
      (list.length ? list.map(function (o) {
        var ac = findAcad(o.acad);
        return '<tr><td style="white-space:nowrap">' + dt(o.pay.at, true) + '</td><td><button class="link" data-act="open" data-o="' + o.id + '">' + esc(o.id) + '</button></td><td style="white-space:nowrap">' + esc(ac ? ac.name : '') + '</td><td>' + esc(o.student) + '</td><td style="white-space:nowrap">' + esc(o.phone) + '</td>' +
          '<td>' + METHOD[o.pay.method] + '</td><td style="font-size:12.5px">' + esc(o.pay.approval) + '</td><td class="n">' + won(o.total) + '</td><td>' + payBadge(o) + '</td>' +
          '<td style="font-size:12.5px;color:var(--sub)">' + (o.pay.status === 'refunded' ? dt(o.pay.refundAt, true) + ' · ' + esc(o.pay.refundReason) : '-') + '</td></tr>';
      }).join('') : '<tr><td colspan="10" class="muted" style="text-align:center;padding:30px">조건에 맞는 결제가 없어요.</td></tr>') +
      '</tbody></table></div><p class="muted" style="font-size:12.5px">시제품이라 승인번호는 모두 가짜예요. 실제 서비스에서는 PG사 결제 기록과 맞춰 보여 줘요.</p>';
    return admShell('pay', h);
  }

  function acadStats(a) {
    var nb = {};
    a.courses.forEach(function (c) { c.books.forEach(function (b) { nb[b] = 1; }); });
    var n = db.orders.filter(function (o) { return o.acad === a.id; }).length;
    return { books: Object.keys(nb).length, orders: n };
  }

  function viewAdmAcademies() {
    var e = ui.adm.acadErr || '';
    var h = '<h1>학원 관리</h1><p class="lead">학원을 등록하면 그 학원 전용 주문 주소와 QR이 바로 만들어져요. 학원은 QR 안내문을 붙이거나 링크를 학원 단톡방이나 문자로 보내기만 하면 돼요.</p>' +
      '<form class="card" data-form="acad" novalidate style="margin-bottom:16px"><div class="form-row">' +
      '<label class="f"><span>학원 이름</span><input class="i" id="n-name" name="name" placeholder="예: 별빛과학학원"></label>' +
      '<label class="f"><span>지역</span><input class="i" id="n-area" name="area" placeholder="예: 역삼동"></label>' +
      '<label class="f"><span>주소 끝 이름 (선택, 영문)</span><input class="i" id="n-code" name="code" placeholder="비우면 자동으로 만들어요"></label>' +
      '<button class="btn pri" type="submit" style="height:46px">등록하고 QR 만들기</button></div>' + (e ? '<div class="err">' + esc(e) + '</div>' : '') + '</form>' +
      '<div class="acards">' + db.academies.map(function (a) {
        var s = acadStats(a);
        return '<div class="card acard"><div class="qr">' + qrSvg(a.id) + '</div><div style="min-width:0;flex:1"><h3>' + esc(a.name) + '</h3>' +
          '<div class="muted" style="font-size:13px">' + esc(a.area) + ' · 강좌 ' + a.courses.length + '개 · 지정 교재 ' + s.books + '권 · 주문 ' + s.orders + '건</div>' +
          '<div class="path" title="전용 주문 주소의 끝부분">…/#/a/' + esc(a.id) + '</div>' +
          '<div class="btns"><a class="btn sm pri" href="#/admin/academies/' + a.id + '">교재 매칭</a><button class="btn sm" data-act="poster" data-a="' + a.id + '">QR 안내문</button><button class="btn sm" data-act="copy" data-a="' + a.id + '">링크 복사</button><a class="btn sm" href="#/a/' + a.id + '">주문 화면</a></div></div></div>';
      }).join('') + '</div>';
    return admShell('academies', h);
  }

  function viewAdmAcademy(a) {
    var h = '<p style="margin:0 0 6px"><a href="#/admin/academies" class="sub" style="text-decoration:none;font-size:14px">‹ 학원 목록</a></p>' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap"><div><h1>' + esc(a.name) + ' · 강좌별 지정 교재</h1>' +
      '<p class="lead">학년·강좌마다 교재를 고르면 학부모 화면에는 고른 교재만 보여요. 체크하는 즉시 반영돼요.</p></div>' +
      '<div style="display:flex;gap:6px"><button class="btn sm" data-act="poster" data-a="' + a.id + '">QR 안내문</button><a class="btn sm pri" href="#/a/' + a.id + '">학부모 화면으로 보기</a></div></div>';
    LEVELS.forEach(function (l) {
      var cs = a.courses.filter(function (c) { return c.level === l; });
      if (!cs.length) return;
      var books = db.books.filter(function (b) { return b.level === l; });
      h += '<h3 style="margin:18px 0 8px;font-size:15px">' + LEVEL_NAME[l] + '</h3>';
      cs.forEach(function (c) {
        h += '<div class="course"><div class="course-h"><span class="badge pri">' + LEVEL_NAME[l] + '</span><b>' + esc(c.name) + (c.when ? ' <span class="muted" style="font-weight:400;font-size:13px">' + esc(c.when) + '</span>' : '') + '</b>' +
          '<span class="muted" style="font-size:13px">' + c.books.length + '권 지정</span><button class="btn sm" data-act="delcourse" data-a="' + a.id + '" data-c="' + c.id + '">강좌 삭제</button></div>' +
          '<div class="course-b">' + books.map(function (b) {
            return '<label class="' + (b.stock === 'out' ? 'stockout' : '') + '"><input type="checkbox" data-chg="match" data-a="' + a.id + '" data-c="' + c.id + '" data-b="' + b.id + '"' + (c.books.indexOf(b.id) >= 0 ? ' checked' : '') + '>' +
              '<span>' + esc(b.title) + ' <span class="muted" style="font-size:12.5px">' + esc(b.pub) + ' · ' + won(b.price) + '</span>' + stockBadge(b) + '</span></label>';
          }).join('') + '</div></div>';
      });
    });
    h += '<form class="card" data-form="course" data-a="' + a.id + '" novalidate style="margin-top:18px"><h3 style="margin:0 0 12px;font-size:15px">강좌 추가</h3><div class="form-row">' +
      '<label class="f" style="max-width:140px;min-width:110px"><span>학년</span><select class="i" name="level">' + LEVELS.map(function (l) { return '<option value="' + l + '">' + LEVEL_NAME[l] + '</option>'; }).join('') + '</select></label>' +
      '<label class="f"><span>강좌 이름</span><input class="i" id="c-name" name="name" placeholder="예: 중2 내신 C반"></label>' +
      '<label class="f"><span>수업 시간 (선택)</span><input class="i" name="when" placeholder="예: 화·목 7시"></label>' +
      '<button class="btn pri" type="submit" style="height:46px">추가</button></div></form>';
    return admShell('academies', h);
  }

  function viewAdmBooks() {
    var f = ui.adm, q = f.bq.trim();
    var list = db.books.filter(function (b) {
      if (f.bLevel && b.level !== f.bLevel) return false;
      if (f.bSubject && b.subject !== f.bSubject) return false;
      if (q && (b.title + ' ' + b.pub).indexOf(q) < 0) return false;
      return true;
    });
    var used = {};
    db.academies.forEach(function (a) { a.courses.forEach(function (c) { c.books.forEach(function (b) { (used[b] = used[b] || {})[a.id] = 1; }); }); });
    var h = '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap"><div><h1>교재 관리</h1><p class="lead">출판사, 정가, 판매가, 재고 상태를 관리해요. 품절로 바꾸면 학부모 화면에서 바로 담을 수 없게 돼요.</p></div>' +
      '<button class="btn pri" data-act="bookform">교재 등록</button></div>' +
      '<div class="toolbar"><select class="i" data-chg="f-blevel"><option value="">전체 학년</option>' + LEVELS.map(function (l) { return '<option value="' + l + '"' + (f.bLevel === l ? ' selected' : '') + '>' + LEVEL_NAME[l] + '</option>'; }).join('') + '</select>' +
      '<select class="i" data-chg="f-bsubject"><option value="">전체 과목</option>' + SUBJECTS.map(function (s) { return '<option' + (f.bSubject === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
      '<form data-form="q" data-k="bq" class="grow" style="display:flex;gap:6px;min-width:220px"><input class="i" style="flex:1" name="q" value="' + esc(f.bq) + '" placeholder="교재명이나 출판사"><button class="btn sm" type="submit">찾기</button></form></div>' +
      '<div class="tbl-wrap"><table class="t"><thead><tr><th>교재명</th><th>출판사</th><th>과목</th><th>학년</th><th class="n">정가</th><th class="n">판매가</th><th class="n">할인</th><th>재고</th><th class="n">쓰는 학원</th><th></th></tr></thead><tbody>' +
      (list.length ? list.map(function (b) {
        return '<tr><td><b>' + esc(b.title) + '</b></td><td>' + esc(b.pub) + '</td><td>' + esc(b.subject) + '</td><td>' + LEVEL_NAME[b.level] + '</td>' +
          '<td class="n">' + won(b.list) + '</td><td class="n">' + won(b.price) + '</td><td class="n">' + rate(b) + '%</td>' +
          '<td><select data-chg="stock" data-b="' + b.id + '" aria-label="재고 상태">' + Object.keys(STOCK).map(function (k) { return '<option value="' + k + '"' + (b.stock === k ? ' selected' : '') + '>' + STOCK[k] + '</option>'; }).join('') + '</select></td>' +
          '<td class="n">' + Object.keys(used[b.id] || {}).length + '곳</td><td><button class="link" data-act="bookform" data-b="' + b.id + '">수정</button></td></tr>';
      }).join('') : '<tr><td colspan="10" class="muted" style="text-align:center;padding:30px">조건에 맞는 교재가 없어요.</td></tr>') +
      '</tbody></table></div>';
    return admShell('books', h);
  }

  function modal() {
    var m = ui.adm.modal;
    if (!m) return '';
    if (m.type === 'poster') {
      var a = findAcad(m.a);
      if (!a) return '';
      return '<div class="scrim center" data-act="close" data-self="1"><div class="modal" role="dialog" aria-label="QR 안내문">' +
        '<h3>' + (m.isNew ? '전용 주문 링크와 QR이 만들어졌어요' : 'QR 안내문') + '</h3>' +
        '<p class="sub" style="margin:0;font-size:14px">' + (m.isNew ? '이제 강좌를 만들고 교재를 지정하면 바로 주문을 받을 수 있어요.' : '인쇄해서 학원 안내판이나 교재 안내문에 붙여 쓰면 돼요.') + '</p>' +
        '<div class="poster"><h4>' + esc(a.name) + '</h4><p>교재 주문</p><div class="qr">' + qrSvg(a.id) + '</div>' +
        '<p>휴대폰 카메라로 찍으면 우리 학원 교재 주문 화면이 열려요.<br>앱 설치나 로그인은 필요 없어요.</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (m.isNew ? '<a class="btn pri" href="#/admin/academies/' + a.id + '">강좌·교재 지정하기</a>' : '<button class="btn pri" data-act="print">인쇄하기</button>') +
        '<button class="btn" data-act="svg" data-a="' + a.id + '">QR 이미지 저장</button><button class="btn" data-act="copy" data-a="' + a.id + '">링크 복사</button><button class="btn" data-act="close">닫기</button></div></div></div>';
    }
    if (m.type === 'book') {
      var b = m.b ? findBook(null, m.b) : null, v = m.v || (b ? { title: b.title, pub: b.pub, subject: b.subject, level: b.level, list: b.list, price: b.price, pages: b.pages, desc: b.desc, stock: b.stock } : { title: '', pub: '', subject: '수학', level: '중', list: '', price: '', pages: '', desc: '', stock: 'ok' });
      var err = m.err || {};
      var field = function (name, label, ph, extra) {
        return '<label class="f"><span>' + label + '</span><input class="i" name="' + name + '" value="' + esc(v[name]) + '" placeholder="' + (ph || '') + '"' + (extra || '') + '>' + (err[name] ? '<div class="err">' + err[name] + '</div>' : '') + '</label>';
      };
      return '<div class="scrim center" data-act="close" data-self="1"><form class="modal" data-form="book" novalidate role="dialog" aria-label="교재 정보">' +
        '<h3 style="margin-bottom:14px">' + (b ? '교재 수정' : '교재 등록') + '</h3>' +
        field('title', '교재명', '예: 개념 다지기 수학 중2-1') + field('pub', '출판사', '예: 한결교육') +
        '<div class="form-row"><label class="f"><span>과목</span><select class="i" name="subject">' + SUBJECTS.map(function (s) { return '<option' + (v.subject === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
        '<label class="f"><span>학년</span><select class="i" name="level">' + LEVELS.map(function (l) { return '<option value="' + l + '"' + (v.level === l ? ' selected' : '') + '>' + LEVEL_NAME[l] + '</option>'; }).join('') + '</select></label>' +
        '<label class="f"><span>재고</span><select class="i" name="stock">' + Object.keys(STOCK).map(function (k) { return '<option value="' + k + '"' + (v.stock === k ? ' selected' : '') + '>' + STOCK[k] + '</option>'; }).join('') + '</select></label></div>' +
        '<div class="form-row">' + field('list', '정가 (원)', '15000', ' inputmode="numeric"') + field('price', '판매가 (원)', '13500', ' inputmode="numeric"') + field('pages', '쪽수', '220', ' inputmode="numeric"') + '</div>' +
        '<p class="muted" style="font-size:12.5px;margin:-6px 0 12px">도서정가제 때문에 판매가는 정가의 90% 아래로 내릴 수 없어요.</p>' +
        '<label class="f"><span>소개 (학부모 화면에 보여요)</span><textarea class="i" name="desc" rows="2">' + esc(v.desc) + '</textarea></label>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" type="button" data-act="close">취소</button><button class="btn pri" type="submit">저장</button></div></form></div>';
    }
    return '';
  }

  /* ---------- CSV ---------- */
  function downloadCsv() {
    var list = filteredOrders(), rows, name;
    var cell = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    if (ui.adm.view === 'books') {
      rows = [['학원', '교재', '출판사', '주문 건수', '수량', '학생']];
      bookTotals(list).forEach(function (r) { var ac = findAcad(r.acad); rows.push([ac ? ac.name : '', r.title, r.pub, r.orders, r.qty, r.students.join(', ')]); });
      name = '교재별_합계';
    } else {
      rows = [['주문일시', '주문번호', '학원', '강좌', '학생', '연락처', '교재', '출판사', '수량', '판매가', '금액', '결제', '배송 상태', '받는 방법', '주소']];
      list.forEach(function (o) {
        var ac = findAcad(o.acad);
        o.items.forEach(function (it) {
          var c = findCourse(ac, it.course);
          rows.push([new Date(o.at).getFullYear() + '.' + dt(o.at, true), o.id, ac ? ac.name : '', c ? c.name : '', o.student, o.phone, it.title, it.pub, it.qty, it.price, it.price * it.qty,
            o.pay.status === 'refunded' ? '환불 완료' : '결제 완료', shipLabel(o), o.receive === 'home' ? '집으로' : '학원에서', o.addr]);
        });
      });
      name = '주문_집계';
    }
    var csv = '﻿' + rows.map(function (r) { return r.map(cell).join(','); }).join('\r\n');
    saveFile(new Blob([csv], { type: 'text/csv;charset=utf-8' }), name + '_' + new Date().toISOString().slice(0, 10) + '.csv');
    toast('엑셀에서 열 수 있는 파일로 내려받았어요.');
  }
  function saveFile(blob, filename) {
    var url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = filename;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* ===================================================================
     라우팅과 렌더
     =================================================================== */
  var lastRoute = null;
  function route() { return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); }

  function render() {
    var p = route(), html, role = 'intro', key = p.join('/');
    var act = document.activeElement, focusId = act && act.id, s0 = null, s1 = null;
    try { s0 = act.selectionStart; s1 = act.selectionEnd; } catch (e) { /* 선택 범위 없음 */ }
    if (key !== lastRoute) { ui.adm.open = null; ui.adm.refund = false; ui.adm.modal = null; ui.lookup = ui.lookup && p[2] === 'orders' ? ui.lookup : null; }

    if (p[0] === 'a') {
      role = 'shop';
      var a = findAcad(p[1]);
      if (!a) html = viewNoAcad();
      else {
        lastShop = a.id;
        if (!p[2]) html = viewShop(a);
        else if (p[2] === 'book' && findBook(null, p[3])) html = viewBook(a, findBook(null, p[3]));
        else if (p[2] === 'cart') html = viewCart(a);
        else if (p[2] === 'pay') html = viewPay(a);
        else if (p[2] === 'done' && findOrder(p[3])) html = viewDone(a, findOrder(p[3]));
        else if (p[2] === 'orders') html = viewOrders(a);
        else if (p[2] === 'order' && findOrder(p[3])) html = viewOrder(a, findOrder(p[3]));
        else html = viewShop(a);
      }
    } else if (p[0] === 'admin') {
      role = 'admin';
      if (p[1] === 'pay') html = viewAdmPay();
      else if (p[1] === 'academies' && p[2] && findAcad(p[2])) html = viewAdmAcademy(findAcad(p[2]));
      else if (p[1] === 'academies') html = viewAdmAcademies();
      else if (p[1] === 'books') html = viewAdmBooks();
      else html = viewAdmOrders();
    } else {
      html = viewIntro();
    }
    app.innerHTML = html;

    document.querySelectorAll('#role-switch a').forEach(function (el) {
      el.classList.toggle('on', el.dataset.role === role);
      if (el.dataset.role === 'shop') el.setAttribute('href', '#/a/' + lastShop);
    });
    document.title = (role === 'admin' ? '관리자 · ' : role === 'shop' && findAcad(p[1]) ? findAcad(p[1]).name + ' · ' : '') + '학원별 교재 주문몰 · 제안용 시제품';

    if (key !== lastRoute) { window.scrollTo(0, 0); lastRoute = key; }
    else if (focusId) {
      var el = document.getElementById(focusId);
      if (el) { el.focus(); try { if (s0 != null) el.setSelectionRange(s0, s1); } catch (e) { /* noop */ } }
    }
  }

  /* ---------- 동작 ---------- */
  function changeCart(aid, bid, delta, courseId) {
    var c = cartOf(aid), b = findBook(null, bid);
    if (!b) return;
    if (!c[bid]) {
      if (delta <= 0 || b.stock === 'out') return;
      c[bid] = { qty: 0, course: courseId || (ui.pick[aid] || {}).course || '' };
    }
    c[bid].qty = Math.min(20, c[bid].qty + delta);
    if (c[bid].qty <= 0) delete c[bid];
    setCart(aid, c);
  }

  var actions = {
    level: function (el) { var p = ui.pick[el.dataset.a]; p.level = el.dataset.l; p.course = null; render(); },
    course: function (el) { ui.pick[el.dataset.a].course = el.dataset.c; render(); },
    add: function (el) { changeCart(el.dataset.a, el.dataset.b, 1); toast('장바구니에 담았어요.'); render(); },
    inc: function (el) { changeCart(el.dataset.a, el.dataset.b, 1); render(); },
    dec: function (el) { changeCart(el.dataset.a, el.dataset.b, -1); render(); },
    remove: function (el) { changeCart(el.dataset.a, el.dataset.b, -99); render(); },
    addall: function (el) {
      var a = findAcad(el.dataset.a), c = findCourse(a, el.dataset.c), cart = cartOf(a.id), n = 0;
      c.books.forEach(function (bid) {
        var b = findBook(null, bid);
        if (b && b.stock !== 'out' && !cart[bid]) { changeCart(a.id, bid, 1, c.id); n++; }
      });
      toast(n ? n + '권을 담았어요.' : '이미 모두 담겨 있어요.');
      render();
    },
    pay: function (el) {
      var aid = el.dataset.a, a = findAcad(aid), d = ui.draft[aid];
      if (ui.paying || !d) return;
      ui.paying = true; render();
      setTimeout(function () {
        var items = cartItems(aid).map(function (x) { return { book: x.b.id, title: x.b.title, pub: x.b.pub, price: x.b.price, qty: x.qty, course: x.course }; });
        var o = makeOrder(db, { acad: a.id, student: d.student.trim(), phone: fmtPhone(d.phone), receive: d.receive, addr: d.receive === 'home' ? d.addr.trim() : '', memo: d.memo.trim(), items: items }, d.method || 'card');
        db.orders.push(o); save();
        var m = mine(); m.push(o.id); setJSON(MINE_KEY, m);
        setCart(aid, {});
        ui.draft[aid] = null; ui.paying = false; ui.fbPick = null;
        go('#/a/' + aid + '/done/' + o.id);
      }, 900);
    },
    fbpick: function (el) { ui.fbPick = el.dataset.s; var t = document.getElementById('f-fb'); ui.fbText = t ? t.value : ''; render(); var t2 = document.getElementById('f-fb'); if (t2) t2.value = ui.fbText || ''; },
    fbsend: function (el) {
      var o = findOrder(el.dataset.o), t = document.getElementById('f-fb');
      if (!o || !ui.fbPick) return;
      o.feedback = { score: ui.fbPick, text: t ? t.value.trim().slice(0, 300) : '', at: new Date().toISOString() };
      save(); ui.fbPick = null; render();
    },
    reset: function () {
      if (!confirm('주문과 학원·교재를 처음 상태로 되돌릴까요?')) return;
      localStorage.removeItem(KEY); localStorage.removeItem(MINE_KEY); localStorage.removeItem(CART_KEY);
      ui.draft = {}; ui.pick = {}; ui.lookup = null;
      load(); toast('처음 상태로 되돌렸어요.'); render();
    },
    view: function (el) { ui.adm.view = el.dataset.v; render(); },
    csv: downloadCsv,
    open: function (el) { ui.adm.open = el.dataset.o; ui.adm.refund = false; render(); },
    close: function () {
      ui.adm.open = null; ui.adm.modal = null; ui.adm.refund = false; render();
    },
    refund: function () { ui.adm.refund = true; render(); },
    'refund-cancel': function () { ui.adm.refund = false; render(); },
    'refund-ok': function (el) {
      var o = findOrder(el.dataset.o), r = document.getElementById('refund-reason');
      o.pay.status = 'refunded'; o.pay.refundAt = new Date().toISOString(); o.pay.refundReason = r ? r.value : '';
      o.ship.status = 'canceled'; delete ui.adm.sel[o.id];
      save(); ui.adm.refund = false; toast('환불했어요(데모). 학부모 주문 내역에도 바로 보여요.'); render();
    },
    trk: function (el) {
      var o = findOrder(el.dataset.o), t = document.getElementById('trk');
      o.ship.tracking = t ? t.value.trim() : '';
      if (o.ship.tracking && o.ship.status === 'ready') { o.ship.status = 'shipped'; o.ship.at = new Date().toISOString(); }
      save(); toast('송장번호를 저장했어요.'); render();
    },
    bulk: function () {
      var st = document.getElementById('bulk-st').value, n = 0;
      Object.keys(ui.adm.sel).forEach(function (id) {
        var o = findOrder(id);
        if (o && ui.adm.sel[id] && o.pay.status === 'paid') { setShip(o, st); n++; }
      });
      ui.adm.sel = {}; save(); toast(n + '건의 배송 상태를 바꿨어요.'); render();
    },
    unsel: function () { ui.adm.sel = {}; render(); },
    poster: function (el) { ui.adm.modal = { type: 'poster', a: el.dataset.a }; render(); },
    print: function () {
      document.body.classList.add('printing');
      window.print();
      setTimeout(function () { document.body.classList.remove('printing'); }, 500);
    },
    svg: function (el) {
      var a = findAcad(el.dataset.a);
      saveFile(new Blob([QR.toSvg(shopUrl(a.id), 600)], { type: 'image/svg+xml' }), a.name + '_주문QR.svg');
    },
    copy: function (el) {
      var url = shopUrl(el.dataset.a);
      var ok = function () { toast('주문 링크를 복사했어요. 문자나 단톡방에 붙여 넣으면 돼요.'); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(ok, function () { toast('복사하지 못했어요. 브라우저 권한을 확인해 주세요.'); });
      else {
        var ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); ok(); } catch (e) { toast('복사하지 못했어요.'); }
        ta.remove();
      }
    },
    delcourse: function (el) {
      var a = findAcad(el.dataset.a), c = findCourse(a, el.dataset.c);
      if (!c || !confirm('‘' + c.name + '’ 강좌를 지울까요? 이미 들어온 주문은 그대로 남아요.')) return;
      a.courses = a.courses.filter(function (x) { return x.id !== c.id; });
      save(); render();
    },
    bookform: function (el) { ui.adm.modal = { type: 'book', b: el.dataset.b || null }; render(); }
  };

  function setShip(o, st) {
    o.ship.status = st;
    if (st === 'shipped' && !o.ship.at) o.ship.at = new Date().toISOString();
    if (st === 'ready') o.ship.at = null;
  }

  var changes = {
    method: function (el) { ui.draft[el.dataset.a].method = el.value; render(); },
    ship: function (el) {
      var o = findOrder(el.dataset.o);
      setShip(o, el.value); save();
      toast('‘' + shipLabel(o) + '’(으)로 바꿨어요. 학부모 주문 내역에 바로 보여요.');
      render();
    },
    'f-acad': function (el) { ui.adm.acad = el.value; ui.adm.sel = {}; render(); },
    'f-ship': function (el) { ui.adm.ship = el.value; ui.adm.sel = {}; render(); },
    'f-pst': function (el) { ui.adm.payStatus = el.value; render(); },
    'f-pm': function (el) { ui.adm.payMethod = el.value; render(); },
    'f-blevel': function (el) { ui.adm.bLevel = el.value; render(); },
    'f-bsubject': function (el) { ui.adm.bSubject = el.value; render(); },
    sel: function (el) { ui.adm.sel[el.dataset.o] = el.checked; render(); },
    selall: function (el) {
      filteredOrders().forEach(function (o) { if (o.pay.status === 'paid') ui.adm.sel[o.id] = el.checked; });
      render();
    },
    match: function (el) {
      var a = findAcad(el.dataset.a), c = findCourse(a, el.dataset.c), bid = el.dataset.b;
      if (el.checked) { if (c.books.indexOf(bid) < 0) c.books.push(bid); }
      else c.books = c.books.filter(function (x) { return x !== bid; });
      save(); toast('‘' + c.name + '’ 교재를 저장했어요.'); render();
    },
    stock: function (el) {
      var b = findBook(null, el.dataset.b); b.stock = el.value; save();
      toast('‘' + b.title + '’ 재고를 ‘' + STOCK[b.stock] + '’(으)로 바꿨어요.'); render();
    }
  };

  var forms = {
    q: function (form) { ui.adm[form.dataset.k] = form.elements.q.value.trim(); ui.adm.sel = {}; render(); },
    order: function (form) {
      var aid = form.dataset.a, d = draftOf(aid), e = {};
      if (!d.student.trim()) e.student = '학생 이름을 넣어 주세요.';
      var ph = digits(d.phone);
      if (!/^01\d{8,9}$/.test(ph)) e.phone = '휴대폰 번호를 숫자 10~11자리로 넣어 주세요.';
      if (d.receive === 'home' && d.addr.trim().length < 6) e.addr = '받을 주소를 넣어 주세요.';
      if (!d.agree) e.agree = true;
      d.errors = e;
      if (Object.keys(e).length) { render(); return; }
      d.phone = fmtPhone(ph); d.ready = true;
      go('#/a/' + aid + '/pay');
    },
    lookup: function (form) {
      var lf = ui.lookupForm, name = lf.name.trim(), ph = digits(lf.phone);
      ui.lookup = name && ph.length >= 10 ? db.orders.filter(function (o) { return o.student === name && digits(o.phone) === ph; })
        .sort(function (x, y) { return x.at < y.at ? 1 : -1; }) : [];
      render();
    },
    acad: function (form) {
      var fe = form.elements, name = fe.name.value.trim(), area = fe.area.value.trim(), code = fe.code.value.trim().toLowerCase();
      ui.adm.acadErr = '';
      if (!name) ui.adm.acadErr = '학원 이름을 넣어 주세요.';
      else if (code && !/^[a-z0-9-]{3,20}$/.test(code)) ui.adm.acadErr = '주소 끝 이름은 영문 소문자·숫자·하이픈으로 3~20자까지 쓸 수 있어요.';
      else if (code && findAcad(code)) ui.adm.acadErr = '이미 쓰고 있는 주소 끝 이름이에요.';
      if (ui.adm.acadErr) { render(); return; }
      if (!code) { do { code = 'ac' + Math.random().toString(36).slice(2, 6); } while (findAcad(code)); }
      db.academies.push({ id: code, name: name, area: area || '-', courses: [] });
      save();
      ui.adm.modal = { type: 'poster', a: code, isNew: true };
      render();
    },
    course: function (form) {
      var fe = form.elements, a = findAcad(form.dataset.a), name = fe.name.value.trim();
      if (!name) { toast('강좌 이름을 넣어 주세요.'); return; }
      a.courses.push({ id: 'c' + Date.now().toString(36), level: fe.level.value, name: name, when: fe.when.value.trim(), books: [] });
      save(); toast('강좌를 추가했어요. 아래에서 교재를 골라 주세요.'); render();
    },
    book: function (form) {
      var m = ui.adm.modal, v = {}, err = {};
      ['title', 'pub', 'subject', 'level', 'list', 'price', 'pages', 'desc', 'stock'].forEach(function (k) { v[k] = form.elements[k].value.trim(); });
      var list = +digits(v.list), price = +digits(v.price);
      if (!v.title) err.title = '교재명을 넣어 주세요.';
      if (!v.pub) err.pub = '출판사를 넣어 주세요.';
      if (!list) err.list = '정가를 넣어 주세요.';
      if (!price) err.price = '판매가를 넣어 주세요.';
      else if (list && price < Math.ceil(list * 0.9)) err.price = '정가의 90%(' + won(Math.ceil(list * 0.9)) + ')보다 낮출 수 없어요.';
      else if (list && price > list) err.price = '판매가가 정가보다 높아요.';
      if (Object.keys(err).length) { m.v = v; m.err = err; render(); return; }
      var data = { title: v.title, pub: v.pub, subject: v.subject, level: v.level, list: list, price: price, pages: +digits(v.pages) || 0, desc: v.desc, stock: v.stock };
      if (m.b) { var b = findBook(null, m.b); Object.keys(data).forEach(function (k) { b[k] = data[k]; }); }
      else {
        var n = db.books.length + 1, id;
        do { id = 'b' + String(n++).padStart(2, '0'); } while (findBook(null, id));
        data.id = id; db.books.push(data);
      }
      save(); ui.adm.modal = null; toast(m.b ? '교재 정보를 고쳤어요.' : '교재를 등록했어요. 학원 관리에서 강좌에 지정해 주세요.'); render();
    }
  };

  app.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]');
    if (!el || !actions[el.dataset.act]) return;
    if (el.dataset.self && ev.target !== el) return;
    if (el.tagName === 'BUTTON' || el.dataset.self) ev.preventDefault();
    actions[el.dataset.act](el, ev);
  });
  app.addEventListener('change', function (ev) {
    var el = ev.target;
    if (el.dataset && el.dataset.chg && changes[el.dataset.chg]) changes[el.dataset.chg](el);
    // 주문서 라디오·체크박스
    var form = el.closest && el.closest('form[data-form="order"]');
    if (form && (el.name === 'receive' || el.name === 'agree')) {
      var d = draftOf(form.dataset.a);
      if (el.name === 'receive') d.receive = el.value; else d.agree = el.checked;
      if (d.errors) delete d.errors[el.name];
      render();
    }
  });
  app.addEventListener('input', function (ev) {
    var el = ev.target;
    var form = el.closest && el.closest('form[data-form]');
    if (!form) return;
    if (form.dataset.form === 'q' && !el.value && ui.adm[form.dataset.k]) { ui.adm[form.dataset.k] = ''; render(); return; }
    if (form.dataset.form === 'order' && ['student', 'phone', 'addr', 'memo'].indexOf(el.name) >= 0) {
      if (el.name === 'phone') el.value = fmtPhone(el.value);
      draftOf(form.dataset.a)[el.name] = el.value;
    }
    if (form.dataset.form === 'lookup') {
      if (el.name === 'phone') el.value = fmtPhone(el.value);
      ui.lookupForm[el.name] = el.value;
    }
  });
  app.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (!form.dataset.form || !forms[form.dataset.form]) return;
    ev.preventDefault();
    forms[form.dataset.form](form);
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && (ui.adm.open || ui.adm.modal)) { ui.adm.open = null; ui.adm.modal = null; ui.adm.refund = false; render(); }
  });
  window.addEventListener('hashchange', render);
  window.addEventListener('storage', function (ev) { if (ev.key === KEY) { load(); render(); } });

  load();
  render();
})();
