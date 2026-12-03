/* 가짜 데이터. 실제 서비스에서는 DB·외부 API가 이 자리를 채웁니다. */
(function () {
  'use strict';

  var CONF = {
    TAX_MONTHLY_LIMIT: 50000, // 데모 기준액(월 교환액). 실제 기준액은 정의서에 맞춥니다.
    TAX_RATE: 0.033,
    AUTO_APPROVE: 0.9
  };

  function won(n) { return Number(n).toLocaleString('ko-KR'); }

  /* 영수증 이미지를 SVG로 그립니다. */
  function receipt(o) {
    var h = 210 + o.items.length * 22;
    var rows = o.items.map(function (it, i) {
      var y = 120 + i * 22;
      return '<text x="18" y="' + y + '">' + it[0] + '</text>' +
        '<text x="222" y="' + y + '" text-anchor="end">' + won(it[1]) + '</text>';
    }).join('');
    var ty = 120 + o.items.length * 22 + 18;
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="' + h + '" viewBox="0 0 240 ' + h + '">' +
      '<defs><filter id="b"><feGaussianBlur stdDeviation="' + (o.blur || 0) + '"/></filter></defs>' +
      '<rect width="240" height="' + h + '" fill="#efece6"/>' +
      '<g filter="url(#b)" transform="rotate(' + (o.tilt || 0) + ' 120 ' + h / 2 + ')">' +
      '<rect x="6" y="6" width="228" height="' + (h - 12) + '" fill="#fffdf8" stroke="#ddd6c8"/>' +
      '<g font-family="monospace, sans-serif" font-size="12" fill="#2b2b2b">' +
      '<text x="120" y="36" text-anchor="middle" font-size="15" font-weight="700">' + o.store + '</text>' +
      '<text x="120" y="56" text-anchor="middle" fill="#666">' + o.addr + '</text>' +
      '<text x="18" y="84" fill="#666">' + o.date + '</text>' +
      '<line x1="18" y1="96" x2="222" y2="96" stroke="#999" stroke-dasharray="3 3"/>' + rows +
      '<line x1="18" y1="' + (ty - 14) + '" x2="222" y2="' + (ty - 14) + '" stroke="#999" stroke-dasharray="3 3"/>' +
      '<text x="18" y="' + (ty + 4) + '" font-weight="700">합계</text>' +
      '<text x="222" y="' + (ty + 4) + '" text-anchor="end" font-weight="700">' + won(o.total) + '원</text>' +
      '<text x="120" y="' + (ty + 36) + '" text-anchor="middle" fill="#888" font-size="10">카드 승인 ****-' + o.card + '</text>' +
      '</g></g></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  var SAMPLES = [
    {
      id: 's1', label: '빵집 영수증', note: '선명함 · 1만원 이상',
      img: receipt({ store: '해오름 베이커리', addr: '마포구 성미산로점', date: '2026-12-02 08:41', items: [['우유식빵', 5800], ['소금빵 x2', 5000], ['아메리카노', 2000]], total: 12800, card: '1029', tilt: -1 }),
      ai: { store: '해오름 베이커리', date: '2026-12-02', amount: 12800, category: '베이커리', conf: 0.97 }
    },
    {
      id: 's2', label: '서점 영수증', note: '흐릿함 · 사람 검수로',
      img: receipt({ store: '책방 오늘의문장', addr: '마포구 연남로', date: '2026-12-01 19:12', items: [['에세이 「느린 하루」', 14400], ['책갈피', 1800]], total: 16200, card: '5512', tilt: 2.5, blur: 1.3 }),
      ai: { store: '책방 오늘의문장', date: '2026-12-01', amount: 16200, category: '도서', conf: 0.78 }
    },
    {
      id: 's3', label: '빵집 영수증', note: '금액 미달',
      img: receipt({ store: '해오름 베이커리', addr: '마포구 성미산로점', date: '2026-11-29 15:03', items: [['크루아상', 3500], ['라떼', 3000]], total: 6500, card: '1029', tilt: 1 }),
      ai: { store: '해오름 베이커리', date: '2026-11-29', amount: 6500, category: '베이커리', conf: 0.95 }
    }
  ];

  var MISSIONS = [
    { id: 'm1', title: '동네 빵집 1만원 이상 구매', desc: '영수증 사진을 올리면 AI가 상호·금액을 읽어요.', reward: 300, wallet: 'general', category: '베이커리', minAmount: 10000, type: 'receipt', badge: '영수증' },
    { id: 'm2', title: '서점에서 책 1권 구매', desc: '출판 포인트로 적립돼요. 후원에 쓸 수 있어요.', reward: 1000, wallet: 'publish', category: '도서', minAmount: 8000, type: 'receipt', badge: '영수증' },
    { id: 'm3', title: '온라인 구매 내역 캡처', desc: '주문 완료 화면을 캡처해 올려 주세요.', reward: 500, wallet: 'general', category: '온라인', minAmount: 20000, type: 'receipt', badge: '구매 내역' },
    { id: 'm4', title: '참여 후기 남기기', desc: '후기 게시판에 한 줄 이상 남기면 적립돼요.', reward: 100, wallet: 'general', type: 'review', badge: '후기' }
  ];

  function tiers(base) {
    return [
      { id: 't1', price: 10000, name: '전자책 + 후원자 명단', desc: '출간 즉시 전자책을 보내 드리고 책 뒤에 이름을 싣습니다.' },
      { id: 't2', price: 25000, name: '종이책 1권', desc: '초판 1쇄 종이책과 전자책을 함께 드려요.' },
      { id: 't3', price: 50000, name: '사인본 + 엽서 세트', desc: '저자 사인본, 엽서 6종, 후원자 명단 수록.' }
    ].map(function (t) { return Object.assign({}, t, { left: base }); });
  }

  var PROJECTS = [
    { id: 'p1', status: 'live', title: '골목 책방 사장님들의 10년 기록', author: '정서윤', genre: '에세이', goal: 3000000, raised: 2340000, backers: 186, daysLeft: 12, color: '#f3d9c7', summary: '문을 닫거나 버텨 온 동네 책방 열두 곳의 이야기를 인터뷰로 엮습니다.', tiers: tiers(80) },
    { id: 'p2', status: 'live', title: '할머니의 부엌, 그림 레시피', author: '한도윤', genre: '그림책', goal: 5000000, raised: 5620000, backers: 402, daysLeft: 3, color: '#d8e8d0', summary: '여든 넘은 할머니가 손으로 적어 둔 레시피 40편을 그림책으로 만듭니다.', tiers: tiers(40) },
    { id: 'p3', status: 'live', title: '밤 산책자를 위한 시집', author: '윤채원', genre: '시', goal: 1500000, raised: 410000, backers: 37, daysLeft: 25, color: '#d6dcf2', summary: '자정 넘어 걷는 사람들을 위한 짧은 시 52편.', tiers: tiers(120) },
    { id: 'p4', status: 'review', title: '신입 마케터의 리워드 설계 노트', author: '오민재', genre: '실용', goal: 2000000, raised: 0, backers: 0, daysLeft: 30, color: '#f1e3b8', summary: '포인트 정책을 처음 짜는 사람을 위한 사례 노트.', tiers: tiers(100), submittedDaysAgo: 1 },
    { id: 'p5', status: 'review', title: '작은 섬 학교 아이들의 동시집', author: '서지안', genre: '동시', goal: 1200000, raised: 0, backers: 0, daysLeft: 40, color: '#cfe6ea', summary: '전교생 9명 섬 학교 아이들이 1년 동안 쓴 동시 모음.', tiers: tiers(100), submittedDaysAgo: 2 }
  ];

  var COUPONS = [
    { id: 'c1', name: '아메리카노(톨) 모바일 교환권', cat: '카페', price: 4500, stock: true, color: '#e9dccb' },
    { id: 'c2', name: '편의점 상품권 5천원권', cat: '편의점', price: 5000, stock: true, color: '#d7e7f5' },
    { id: 'c3', name: '베이커리 1만원 교환권', cat: '베이커리', price: 10000, stock: true, color: '#f4e4c9' },
    { id: 'c4', name: '영화 관람권 1매', cat: '문화', price: 13000, stock: true, color: '#e3d8f0' },
    { id: 'c5', name: '도서 상품권 1만원권', cat: '문화', price: 10000, stock: true, color: '#d9eedf' },
    { id: 'c6', name: '치킨 한 마리 세트 교환권', cat: '외식', price: 21000, stock: true, color: '#f5dccf' }
  ];

  /* 다음 동기화 때 공급사가 보내올 변경분 */
  var SYNC_NEXT = {
    add: [{ id: 'c7', name: '아이스크림 파인트 교환권', cat: '디저트', price: 9800, stock: true, color: '#f6dbe6' }],
    price: [{ id: 'c1', from: 4500, to: 4700 }],
    soldout: ['c4']
  };

  var OTHER_USERS = [
    ['u2', '박지호', '책읽는지호', 41200, 8200, 'pending', 52000],
    ['u3', '이수아', '수아의하루', 23400, 1500, 'approved', 55700],
    ['u4', '최민준', '빵지순례', 61900, 0, 'pending', 59400],
    ['u5', '정예린', '예린', 8700, 12300, null, 12000],
    ['u6', '강도현', '도현이네', 15600, 3000, null, 31500],
    ['u7', '조하은', '하은책장', 30100, 22000, 'approved', 63100],
    ['u8', '윤서준', '서준', 2300, 0, null, 0],
    ['u9', '임채아', '채아맘', 47800, 4100, null, 22000]
  ];

  var RANK_NAMES = ['빵지순례', '하은책장', '책읽는지호', '채아맘', '수아의하루', '도현이네', '산책하는곰', '오늘도인증', '모으는중', '연남동주민', '예린', '서준'];

  var PROMPT_V1 =
    '너는 영수증·구매 내역 판독기다.\n' +
    '1) 상호, 거래 일시, 합계 금액, 업종을 JSON으로 돌려준다.\n' +
    '2) 글자가 흐리거나 잘린 항목은 null로 두고 confidence를 낮춘다.\n' +
    '3) 금액은 숫자만, 날짜는 YYYY-MM-DD.\n' +
    '(실제 프롬프트는 비밀유지계약 후 받아 이관합니다)';

  window.DEMO = { CONF: CONF, SAMPLES: SAMPLES, MISSIONS: MISSIONS, won: won, receipt: receipt };

  window.SEED = function () {
    var now = Date.now();
    var d = new Date();
    var monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    function inMonth(f) { return Math.round(monthStart + (now - monthStart) * f); }
    function daysAgo(n, h) { return now - n * 86400000 - (h || 0) * 3600000; }
    var n = 0;
    function L(at, wallet, amount, kind, title, userId) {
      n += 1;
      return { id: 'L_seed' + n, at: at, userId: userId || 'u1', wallet: wallet, amount: amount, kind: kind, title: title, key: 'seed-' + n };
    }

    var ledger = [
      L(inMonth(0.92), 'general', -5000, 'coupon', '쿠폰 교환 · 편의점 상품권 5천원권'),
      L(inMonth(0.85), 'general', -4500, 'coupon', '쿠폰 교환 · 아메리카노(톨)'),
      L(inMonth(0.7), 'general', 300, 'mission', '미션 적립 · 동네 빵집 구매'),
      L(inMonth(0.6), 'general', -4500, 'coupon', '쿠폰 교환 · 아메리카노(톨)'),
      L(inMonth(0.45), 'general', -10000, 'coupon', '쿠폰 교환 · 베이커리 1만원 교환권'),
      L(inMonth(0.3), 'publish', 1000, 'mission', '미션 적립 · 서점 도서 구매'),
      L(inMonth(0.2), 'general', -20000, 'coupon', '쿠폰 교환 · 도서 상품권 2만원권'),
      L(daysAgo(6, 3), 'general', 500, 'mission', '미션 적립 · 온라인 구매 내역'),
      L(daysAgo(9, 2), 'general', 5000, 'event', '이벤트 · 11월 주간 토너먼트 2위'),
      L(daysAgo(12), 'publish', 2000, 'mission', '미션 적립 · 서점 도서 구매 x2'),
      L(daysAgo(15), 'general', 54400, 'mission', '미션 적립 · 11월 누적(요약)'),
      L(daysAgo(40), 'general', 1000, 'event', '가입 축하 포인트')
    ];

    var users = [{ id: 'u1', name: '김하늘', nick: '하늘책방', joined: daysAgo(40), base: { general: 0, publish: 0 }, me: true }]
      .concat(OTHER_USERS.map(function (o, i) {
        return { id: o[0], name: o[1], nick: o[2], joined: daysAgo(5 + i * 9), base: { general: o[3], publish: o[4] }, monthMock: o[6] };
      }));

    var taxDocs = OTHER_USERS.filter(function (o) { return o[5]; }).map(function (o, i) {
      return { id: 'T_seed' + i, userId: o[0], at: daysAgo(i + 1, 4), status: o[5], monthTotal: o[6], rrn: ['880521-1', '920913-2', '850302-1', '990117-2'][i % 4] + '******' };
    });

    var submissions = [
      { id: 'S_seed1', at: daysAgo(0, 2), userId: 'u4', missionId: 'm1', img: receipt({ store: '밀알 제과', addr: '서대문구 연희로', date: '2026-12-02 17:20', items: [['단팥빵 x3', 6600], ['카스텔라', 7000]], total: 13600, card: '7731', tilt: -4, blur: 1.1 }), fp: 'seed-fp-1', ai: { store: '밀알 제과', date: '2026-12-02', amount: 13600, category: '베이커리', conf: 0.74 }, status: 'review', reason: 'AI 신뢰도 낮음(0.74)', points: 300, wallet: 'general' },
      { id: 'S_seed2', at: daysAgo(0, 5), userId: 'u2', missionId: 'm2', img: receipt({ store: '동네서점 책숲', addr: '은평구 진관동', date: '2026-12-02 11:05', items: [['소설 「겨울 정원」', 15300]], total: 15300, card: '2290', tilt: 3, blur: 0.9 }), fp: 'seed-fp-2', ai: { store: '동네서점 책숲', date: '2026-12-02', amount: 15300, category: '도서', conf: 0.81 }, status: 'review', reason: 'AI 신뢰도 낮음(0.81)', points: 1000, wallet: 'publish' },
      { id: 'S_seed3', at: daysAgo(1, 1), userId: 'u9', missionId: 'm3', img: receipt({ store: '온라인 주문 내역', addr: '주문번호 2026120112', date: '2026-12-01 22:47', items: [['유아 내의 세트', 23900], ['배송비', 0]], total: 23900, card: '8812', tilt: 0 }), fp: 'seed-fp-3', ai: { store: '온라인 주문 내역', date: '2026-12-01', amount: 23900, category: '온라인', conf: 0.86 }, status: 'review', reason: 'AI 신뢰도 낮음(0.86)', points: 500, wallet: 'general' },
      { id: 'S_seed4', at: daysAgo(1, 6), userId: 'u3', missionId: 'm1', img: SAMPLES[0].img, fp: 'seed-fp-4', ai: { store: '해오름 베이커리', date: '2026-12-01', amount: 11200, category: '베이커리', conf: 0.96 }, status: 'approved', reason: '자동 승인', points: 300, wallet: 'general' },
      { id: 'S_seed5', at: daysAgo(1, 8), userId: 'u6', missionId: 'm1', img: SAMPLES[2].img, fp: 'seed-fp-5', ai: { store: '해오름 베이커리', date: '2026-11-30', amount: 6500, category: '베이커리', conf: 0.95 }, status: 'rejected', reason: '금액 미달(1만원 이상)', points: 0, wallet: 'general' }
    ];

    var payments = [
      { id: 'P_seed1', at: daysAgo(0, 3), userId: 'u7', projectId: 'p2', tierName: '종이책 1권', total: 25000, pub: 15000, gen: 0, pg: 10000, status: 'paid', via: '앱' },
      { id: 'P_seed2', at: daysAgo(0, 9), userId: 'u2', projectId: 'p1', tierName: '사인본 + 엽서 세트', total: 50000, pub: 8200, gen: 0, pg: 41800, status: 'paid', via: '앱' },
      { id: 'P_seed3', at: daysAgo(1, 2), userId: 'u5', projectId: 'p3', tierName: '전자책 + 후원자 명단', total: 10000, pub: 10000, gen: 0, pg: 0, status: 'paid', via: '앱' },
      { id: 'P_seed4', at: daysAgo(2, 4), userId: 'u9', projectId: 'p1', tierName: '종이책 1권', total: 25000, pub: 0, gen: 0, pg: 25000, status: 'paid', via: '전용 링크' },
      { id: 'P_seed5', at: daysAgo(3, 1), userId: 'u4', projectId: 'p2', tierName: '종이책 1권', total: 25000, pub: 0, gen: 0, pg: 25000, status: 'canceled', via: '앱' }
    ];

    return {
      v: 2,
      session: { loggedIn: false, phoneVerified: false },
      me: 'u1',
      users: users,
      ledger: ledger,
      keys: {},
      lastOp: null,
      dupBlocked: 0,
      submissions: submissions,
      projects: JSON.parse(JSON.stringify(PROJECTS)),
      payments: payments,
      payLinks: [],
      coupons: JSON.parse(JSON.stringify(COUPONS)),
      syncNext: JSON.parse(JSON.stringify(SYNC_NEXT)),
      syncLog: [{ at: daysAgo(0, 16), text: '정기 동기화 · 변경 없음' }],
      myCoupons: [
        { id: 'MC_seed1', name: '편의점 상품권 5천원권', code: '4417 2093 8810', at: inMonth(0.92), used: false },
        { id: 'MC_seed2', name: '아메리카노(톨) 모바일 교환권', code: '9031 5528 0147', at: inMonth(0.85), used: true }
      ],
      taxDocs: taxDocs,
      prompts: [{ v: 1, at: daysAgo(20), text: PROMPT_V1, active: true }],
      autoApprove: CONF.AUTO_APPROVE,
      notices: [
        { id: 'n1', at: daysAgo(1), title: '12월 주간 토너먼트 보상 안내', body: '매주 월요일 0시에 순위를 확정하고, 1~3위에게 5,000P · 3,000P · 1,000P를 드립니다.' },
        { id: 'n2', at: daysAgo(4), title: '원천세 증빙 제출 안내', body: '한 달 교환액이 기준액을 넘으면 3.3% 원천세 신고를 위해 증빙을 받습니다. 제출 후 1영업일 안에 확인해 드려요.' },
        { id: 'n3', at: daysAgo(10), title: '출판 프로젝트 후원에 일반 포인트도 쓸 수 있어요', body: '출판 포인트가 모자라면 일반 포인트와 카드 결제를 함께 쓸 수 있습니다.' }
      ],
      reviews: [
        { id: 'r1', at: daysAgo(0, 4), nick: '하은책장', text: '그림 레시피 책 후원했는데 진행 소식이 자주 올라와서 좋아요.', project: '할머니의 부엌, 그림 레시피' },
        { id: 'r2', at: daysAgo(1, 2), nick: '빵지순례', text: '빵집 영수증 찍는 게 습관이 됐어요. 커피 쿠폰으로 잘 바꿔 먹는 중.', project: null },
        { id: 'r3', at: daysAgo(3), nick: '책읽는지호', text: '출판 포인트만으로 전자책 후원이 돼서 신기했어요.', project: '골목 책방 사장님들의 10년 기록' }
      ],
      rankNames: RANK_NAMES,
      batches: [
        { name: '쿠폰 상품 동기화', cycle: '매일 04:00', last: daysAgo(0, 16), ok: true },
        { name: '토너먼트 랭킹 집계', cycle: '매시 정각', last: now - 1800000, ok: true },
        { name: '월 정산 마감 · 원천세 대상 추출', cycle: '매월 1일 02:00', last: monthStart + 7200000, ok: true }
      ],
      stats: { members: 12480, todayJoin: 38, monthRevenueBase: 18420000, monthIssuedBase: 4120000, monthUsedBase: 3384500 }
    };
  };
})();
