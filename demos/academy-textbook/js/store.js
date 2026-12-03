/* 가짜 데이터 + 저장(localStorage) + 같은 브라우저 안 동기화(BroadcastChannel · storage 이벤트 · 0.4초 확인) */
(function () {
  'use strict';
  var App = window.App = window.App || {};
  var KEY = 'acadF:data', REV = 'acadF:rev', MINE = 'acadF:mine', PREFIX = 'acadF:';
  var DAY = 86400000, HOUR = 3600000;

  var SELLER = '가온교재 총판(가상)';
  var PUBS = { hb: '한별출판(가상)', sg: '새길교육(가상)', do: '다온북스(가상)', kt: '꿈틀에듀(가상)', me: SELLER };
  // [id, 교재명, 출판사, 과목, 학년, 정가, 판매가, 재고, ISBN(없으면 ''), 정가제 대상, 소개]
  var BOOKS = [
    ['b01', '개념 꽉 수학 5-2', 'hb', '수학', '초', 14000, 12600, 'ok', '979-11-99001-01-2', true, '분수의 곱셈·나눗셈과 소수 단원을 개념 설명과 기본 문제로 정리합니다.'],
    ['b02', '유형 쏙 수학 5-2', 'sg', '수학', '초', 13000, 13000, 'ok', '979-11-99002-01-9', true, '단원별 대표 유형 42개를 쉬운 순서로 모았습니다.'],
    ['b03', '초등 독해 첫걸음 6', 'do', '국어', '초', 12000, 11400, 'ok', '979-11-99003-01-6', true, '하루 두 지문씩, 설명문·이야기글을 읽고 중심 내용을 찾습니다.'],
    ['b04', '어휘력 키우기 6', 'do', '국어', '초', 9000, 8100, 'low', '979-11-99003-02-3', true, '교과서에 나오는 한자어·관용어를 문장 속에서 익힙니다.'],
    ['b05', '초등 영어 리딩 3', 'kt', '영어', '초', 15000, 13500, 'ok', '979-11-99004-01-3', true, '짧은 글 30편과 낱말 퀴즈. 듣기 파일은 출판사 누리집에서 받습니다.'],
    ['b06', '수학 서술형 연습 6-2', 'hb', '수학', '초', 11000, 11000, 'ok', '', true, '풀이 과정을 쓰는 연습 문제집입니다.'],
    ['b07', '중학 수학 2-2 개념편', 'hb', '수학', '중', 16000, 14400, 'ok', '979-11-99001-11-1', true, '삼각형의 성질, 사각형의 성질, 도형의 닮음, 확률까지 개념을 정리합니다.'],
    ['b08', '중학 수학 2-2 유형편', 'sg', '수학', '중', 17000, 15300, 'ok', '979-11-99002-11-8', true, '개념편과 같은 순서로 유형 문제를 풉니다. 학교 시험 대비 단원 평가 포함.'],
    ['b09', '중2 영문법 콕', 'kt', '영어', '중', 15000, 14250, 'ok', '979-11-99004-11-2', true, 'to부정사·동명사·관계대명사 등 중2 문법을 표와 예문으로 정리합니다.'],
    ['b10', '중2 영어 듣기 20회', 'kt', '영어', '중', 12000, 12000, 'out', '979-11-99004-12-9', true, '시·도 교육청 듣기평가 형식의 모의고사 20회분입니다.'],
    ['b11', '중3 과학 개념노트', 'do', '과학', '중', 15000, 13500, 'ok', '979-11-99003-11-5', true, '화학 반응의 규칙, 기권과 날씨, 운동과 에너지 단원을 그림으로 정리합니다.'],
    ['b12', '중3 과학 기출 문제집', 'sg', '과학', '중', 14000, 13300, 'low', '979-11-99002-12-5', true, '최근 학교 시험에서 고른 문제를 단원별로 모았습니다.'],
    ['b13', '중학 국어 비문학 독해', 'do', '국어', '중', 14000, 12600, 'ok', '979-11-99003-12-2', true, '인문·사회·과학 지문 40편으로 구조 읽기를 연습합니다.'],
    ['b14', '중학 수학 3-2 개념편', 'hb', '수학', '중', 16000, 14400, 'ok', '979-11-99001-12-8', true, '삼각비, 원의 성질, 통계 단원을 정리합니다.'],
    ['b15', '고등 수학(상) 기본편', 'hb', '수학', '고', 19000, 17100, 'ok', '979-11-99001-21-0', true, '다항식, 방정식과 부등식, 도형의 방정식을 기본 개념부터 다룹니다.'],
    ['b16', '고등 수학(상) 실전 문제', 'sg', '수학', '고', 18000, 16200, 'ok', '979-11-99002-21-7', true, '내신 서술형과 모의고사 유형 문제 600개입니다.'],
    ['b17', '고등 국어 문학 읽기', 'do', '국어', '고', 17000, 15300, 'ok', '979-11-99003-21-4', true, '현대시·고전시가·소설 작품을 갈래별로 읽고 문제를 풉니다.'],
    ['b18', '고등 국어 비문학 훈련', 'do', '국어', '고', 16000, 16000, 'ok', '979-11-99003-22-1', true, '하루 3지문, 4주 완성 비문학 훈련서입니다.'],
    ['b19', '고1 영어 구문 독해', 'kt', '영어', '고', 18000, 17100, 'ok', '979-11-99004-21-1', true, '긴 문장을 끊어 읽는 구문 120개를 다룹니다.'],
    ['b20', '고1 모의고사 영어', 'kt', '영어', '고', 9500, 9500, 'ok', '979-11-99004-22-8', true, '전국연합 형식 모의고사 10회분입니다.'],
    ['b21', '통합과학 개념서', 'hb', '과학', '고', 18000, 16200, 'ok', '979-11-99001-22-7', true, '고1 통합과학 전 단원을 개념 중심으로 정리합니다.'],
    ['b22', '고1 수학 주간 워크북', 'me', '수학', '고', 8000, 7200, 'ok', '', false, '학원 수업 진도에 맞춘 총판 자체 제작 워크북입니다. ISBN 없음(정가제 대상 아님).'],
    ['b23', '중학 영어 독해 1', 'kt', '영어', '중', 13000, 11700, 'ok', '979-11-99004-13-6', true, '중학 교과서 수준 지문 36편과 서술형 문제입니다.'],
    ['b24', '초등 과학 탐구 6', 'hb', '과학', '초', 12000, 12000, 'ok', '979-11-99001-02-9', true, '실험 사진과 함께 교과 탐구 활동을 정리합니다.']
  ];

  // 하늘학원 강좌 (다른 학원의 기본 지정 원본)
  var HANEUL_COURSES = [
    ['초', '초5 수학 심화', '월·수 16:00', ['b01', 'b02']],
    ['초', '초6 국어 독해', '화·목 16:00', ['b03', 'b04']],
    ['중', '중2 수학 A반', '월·수·금 18:00', ['b07', 'b08']],
    ['중', '중2 영어', '화·목 18:00', ['b09', 'b10', 'b23']],
    ['중', '중3 과학', '토 10:00', ['b11', 'b12']],
    ['고', '고1 수학(상)', '월·수·금 19:30', ['b15', 'b16', 'b22']],
    ['고', '고1 국어', '화·목 19:30', ['b17', 'b18']]
  ];
  var LAST_TERM = [
    ['초', '초5 수학(1학기)', '월·수 16:00', ['b02', 'b06']],
    ['중', '중2 수학(1학기)', '월·수·금 18:00', ['b07', 'b13']],
    ['중', '중2 영어(1학기)', '화·목 18:00', ['b09', 'b23']],
    ['고', '고1 수학(1학기)', '월·수·금 19:30', ['b15', 'b22']]
  ];
  // [코드, 이름, 지역, 강좌 목록]
  var ACADEMIES = [
    ['haneul', '하늘학원(가상)', '성남시 분당구', HANEUL_COURSES],
    ['barun', '바른수학학원(가상)', '수원시 영통구', [['중', '중2 수학 심화', '화·목 19:00', ['b07', 'b08']], ['중', '중3 수학', '월·수 19:00', ['b14']], ['고', '고1 수학(상)', '토 14:00', ['b15', 'b16']]]],
    ['saebom', '새봄영어학원(가상)', '용인시 수지구', [['초', '초등 리딩 3', '월·수 15:00', ['b05']], ['중', '중2 문법', '화·목 17:00', ['b09', 'b10']], ['중', '중1 독해', '금 17:00', ['b23']]]],
    ['dasom', '다솜국어학원(가상)', '성남시 수정구', [['초', '초6 독해', '화 16:00', ['b03', 'b04']], ['중', '중등 비문학', '목 18:00', ['b13']], ['고', '고1 문학', '토 10:00', ['b17', 'b18']]]],
    ['hangyeol', '한결학원(가상)', '안양시 동안구', [['중', '중2 종합반', '월~금 18:00', ['b07', 'b09', 'b11']], ['고', '고1 종합반', '월~금 20:00', ['b15', 'b17', 'b19']]]],
    ['pureun', '푸른숲학원(가상)', '고양시 일산동구', [['초', '초5 수학', '월·수 15:00', ['b01']], ['초', '초6 과학', '금 15:00', ['b24']]]],
    ['byeolbit', '별빛수학(가상)', '화성시 동탄', [['고', '고1 수학(상) 심화', '화·목 21:00', ['b15', 'b16', 'b22']]]],
    ['onsaemiro', '온새미로학원(가상)', '부천시 원미구', [['중', '중3 과학 내신', '토 13:00', ['b11', 'b12']], ['중', '중3 수학 내신', '일 13:00', ['b14']]]],
    ['garam', '가람학원(가상)', '시흥시 배곧', [['초', '초5 수학', '화·목 15:00', ['b01', 'b02']], ['중', '중2 수학', '화·목 18:00', ['b07']], ['고', '고1 영어', '월·수 20:00', ['b19', 'b20']]]],
    ['mirinae', '미리내학원(가상)', '김포시 구래동', [['고', '고1 국어', '토 15:00', ['b17']], ['고', '고1 통합과학', '일 15:00', ['b21']]]],
    ['nuri', '누리학원(가상)', '광명시 철산동', [['중', '중2 영어', '월·수 18:00', ['b09', 'b23']], ['중', '중2 수학', '화·목 18:00', ['b07', 'b08']]]],
    ['dodam', '도담학원(가상)', '하남시 미사', [['초', '초6 국어', '월 16:00', ['b03']], ['초', '초6 수학', '수 16:00', ['b06']], ['중', '중2 국어', '금 18:00', ['b13']]]]
  ];

  function makeCourses(code, list) {
    return list.map(function (c, i) { return { id: code + '-c' + (i + 1), level: c[0], name: c[1], time: c[2], books: c[3].slice() }; });
  }
  function seedAcademy(code) { for (var i = 0; i < ACADEMIES.length; i++) if (ACADEMIES[i][0] === code) return ACADEMIES[i]; return null; }
  function rand(n, chars) { chars = chars || 'abcdefghjkmnpqrstuvwxyz23456789'; var s = ''; for (var i = 0; i < n; i++) s += chars[Math.floor(Math.random() * chars.length)]; return s; }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function ymd(t) { var d = new Date(t); return String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1, 2) + pad(d.getDate(), 2); }

  function seed() {
    var now = Date.now();
    var books = BOOKS.map(function (b) { return { id: b[0], title: b[1], publisher: PUBS[b[2]], subject: b[3], level: b[4], list: b[5], sale: b[6], stock: b[7], isbn: b[8], fixed: b[9], intro: b[10] }; });
    var academies = ACADEMIES.map(function (a, i) { return { code: a[0], name: a[1], area: a[2], courses: makeCourses(a[0], a[3]), createdAt: now - (40 - i) * DAY, seed: true }; });
    var s = { v: 1, seq: 0, books: books, academies: academies, orders: [], lastTerm: { label: '하늘학원(가상) · 2026 1학기 지정', courses: LAST_TERM } };
    // [학원, 강좌 순번, 학생, 연락처, [[교재, 수량]], 받는 방법, 결제 수단, 상태, 몇 시간 전, 주소, 송장]
    var O = [
      ['haneul', 3, '김서연(가상)', '010-0000-1111', [['b07', 1], ['b08', 1]], 'academy', 'card', 'paid', 1],
      ['haneul', 6, '박지후(가상)', '010-0000-1222', [['b15', 1], ['b16', 1]], 'academy', 'easy', 'preparing', 3],
      ['haneul', 4, '이도윤(가상)', '010-0000-1333', [['b09', 1], ['b23', 1]], 'home', 'card', 'sent', 50, '성남시 분당구 정자로 00 가상아파트 101동 1001호', '6012-3345-8890'],
      ['haneul', 1, '최하린(가상)', '010-0000-1444', [['b01', 1], ['b02', 1]], 'academy', 'bank', 'arrived', 98],
      ['haneul', 5, '정민준(가상)', '010-0000-1555', [['b11', 1]], 'academy', 'card', 'refunded', 74],
      ['haneul', 7, '윤서준(가상)', '010-0000-1666', [['b17', 1], ['b18', 1]], 'academy', 'card', 'paid', 20],
      ['barun', 1, '한지아(가상)', '010-0000-1777', [['b07', 1], ['b08', 1]], 'academy', 'card', 'paid', 2],
      ['saebom', 2, '오유나(가상)', '010-0000-1888', [['b09', 1]], 'academy', 'easy', 'preparing', 26],
      ['dasom', 3, '서건우(가상)', '010-0000-1999', [['b17', 1], ['b18', 1]], 'academy', 'card', 'sent', 52],
      ['hangyeol', 1, '임채원(가상)', '010-0000-2110', [['b07', 1], ['b09', 1], ['b11', 1]], 'academy', 'bank', 'paid', 5],
      ['pureun', 1, '강예준(가상)', '010-0000-2221', [['b01', 2]], 'academy', 'card', 'arrived', 120],
      ['garam', 3, '조수아(가상)', '010-0000-2332', [['b19', 1], ['b20', 1]], 'home', 'easy', 'paid', 7, '시흥시 배곧로 00 가상빌 203호', '']
    ];
    O.forEach(function (o) {
      var ac = academies.filter(function (a) { return a.code === o[0]; })[0];
      var course = ac.courses[o[1] - 1];
      var at = now - o[8] * HOUR;
      var order = buildOrder(s, { academy: o[0], studentName: o[2], phone: o[3], receive: o[5], addr: o[9] || '',
        items: o[4].map(function (it) { var b = books.filter(function (x) { return x.id === it[0]; })[0]; return { book: it[0], title: b.title, course: course.id, courseName: course.name, qty: it[1], price: b.sale }; }),
        method: o[6], at: at });
      setStatusRaw(order, o[7] === 'refunded' ? 'paid' : o[7], at + HOUR);
      if (o[7] === 'refunded') { order.status = 'refunded'; order.refund = { reason: '수강 취소', at: at + 2 * HOUR }; order.history.push({ s: 'refunded', at: at + 2 * HOUR }); }
      if (o[10]) order.tracking = o[10];
      s.orders.push(order);
    });
    s.orders.sort(function (a, b) { return b.at - a.at; });
    return s;
  }

  function buildOrder(s, o) {
    s.seq += 1;
    var subtotal = o.items.reduce(function (t, it) { return t + it.price * it.qty; }, 0);
    var ship = o.receive === 'home' ? 3000 : 0;
    var at = o.at || Date.now();
    return { no: ymd(at) + '-' + pad(s.seq + 100, 4), token: rand(12), academy: o.academy, studentName: o.studentName, phone: o.phone,
      receive: o.receive, addr: o.addr || '', items: o.items, subtotal: subtotal, shipFee: ship, total: subtotal + ship,
      method: o.method, approval: rand(8, '0123456789'), at: at, status: 'paid', tracking: '', refund: null, feedback: null, history: [{ s: 'paid', at: at }] };
  }
  function setStatusRaw(order, st, at) {
    var seq = ['paid', 'preparing', 'sent', 'arrived'], to = seq.indexOf(st);
    for (var i = 1; i <= to; i++) if (!order.history.some(function (h) { return h.s === seq[i]; })) order.history.push({ s: seq[i], at: at + i * 60000 });
    order.status = st;
  }

  // ── 저장 · 동기화 ──
  var state = null, listeners = [], lastRev = null, bc = null;
  function read() {
    try { var raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* 손상되면 새로 */ }
    var s = seed(); write(s); return s;
  }
  function write(s) { localStorage.setItem(KEY, JSON.stringify(s)); lastRev = String(Date.now()) + rand(4); localStorage.setItem(REV, lastRev); }
  function notify(origin) { listeners.forEach(function (fn) { try { fn(origin); } catch (e) { console.error(e); } }); }
  function external() { var r = localStorage.getItem(REV); if (r === lastRev) return; lastRev = r; state = read(); notify('external'); }
  function init() {
    state = read(); lastRev = localStorage.getItem(REV);
    try { bc = new BroadcastChannel('acadF'); bc.onmessage = external; } catch (e) { bc = null; }
    window.addEventListener('storage', function (e) { if (!e.key || e.key === REV || e.key === MINE) external(); });
    setInterval(external, 400);
  }
  function get() { if (!state) init(); return state; }
  function update(fn) { var s = get(); fn(s); write(s); notify('local'); if (bc) try { bc.postMessage({ rev: lastRev }); } catch (e) { /* 무시 */ } }
  function onChange(fn) { listeners.push(fn); }
  function reset() {
    Object.keys(localStorage).forEach(function (k) { if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k); });
    state = seed(); write(state); notify('local'); if (bc) try { bc.postMessage({ rev: lastRev, reset: true }); } catch (e) { /* 무시 */ }
  }

  // ── 조회 도우미 ──
  function academy(code) { var s = get(); for (var i = 0; i < s.academies.length; i++) if (s.academies[i].code === code) return s.academies[i]; return null; }
  function book(id) { var s = get(); for (var i = 0; i < s.books.length; i++) if (s.books[i].id === id) return s.books[i]; return null; }
  function order(no) { var s = get(); for (var i = 0; i < s.orders.length; i++) if (s.orders[i].no === no) return s.orders[i]; return null; }
  function copyCourses(fromCode, toCode) {
    if (fromCode === 'last-term') return makeCourses(toCode, get().lastTerm.courses);
    var src = academy(fromCode) || (seedAcademy(fromCode) ? { courses: makeCourses(fromCode, seedAcademy(fromCode)[3]) } : null);
    if (!src) return [];
    return src.courses.map(function (c, i) { return { id: toCode + '-c' + (i + 1), level: c.level, name: c.name, time: c.time, books: c.books.slice() }; });
  }
  // 주소에 담긴 새 학원(이 브라우저에 없을 때): 이름·지역·복사 원본으로 그 자리에서 만든다
  function virtualAcademy(code, q) {
    if (!q.n) return null;
    var fromSeed = q.from ? seedAcademy(q.from) : null;
    return { code: code, name: q.n, area: q.r || '', courses: fromSeed ? makeCourses(code, fromSeed[3]) : [], createdAt: Date.now(), seed: false, fromLink: true };
  }
  function mine() { try { return JSON.parse(localStorage.getItem(MINE) || '[]'); } catch (e) { return []; } }
  function addMine(no) { var m = mine(); if (m.indexOf(no) < 0) m.unshift(no); localStorage.setItem(MINE, JSON.stringify(m)); }
  function newCode() { var c; do { c = rand(4); } while (academy(c)); return c; }

  App.SELLER = SELLER;
  App.store = { get: get, update: update, onChange: onChange, reset: reset, academy: academy, book: book, order: order, buildOrder: buildOrder,
    setStatusRaw: setStatusRaw, copyCourses: copyCourses, virtualAcademy: virtualAcademy, mine: mine, addMine: addMine, newCode: newCode, rand: rand, PREFIX: PREFIX };
})();
