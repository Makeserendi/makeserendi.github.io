/* 가짜 데이터. 멤버 앱과 매니저 예약판이 같은 배열을 함께 쓴다. */
(function () {
  const OPEN = 9 * 60;
  const CLOSE = 21 * 60;
  const NOW = 10 * 60 + 12; // 화면 속 현재 시각 10:12
  const TODAY = new Date(2026, 11, 4); // 2026-12-04 (금)
  const DOW = ['일', '월', '화', '수', '목', '금', '토'];

  const pad = (n) => String(n).padStart(2, '0');
  const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return key(d); };
  const hm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const won = (n) => n.toLocaleString('ko-KR') + '원';
  const dlabel = (k, withYear) => { const d = fromKey(k); return `${withYear ? d.getFullYear() + '년 ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`; };
  const durLabel = (m) => (m % 60 === 0 ? `${m / 60}시간` : m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간 ${m % 60}분`);
  const todayKey = key(TODAY);

  const ROOMS = [
    { id: 'sonamu', name: '소나무', floor: '7층', cap: 4, rate: 1, feat: ['모니터', '화이트보드'], tone: 0 },
    { id: 'neuti', name: '느티', floor: '7층', cap: 6, rate: 2, feat: ['모니터', '화상회의'], tone: 1 },
    { id: 'jajak', name: '자작', floor: '8층', cap: 8, rate: 2, feat: ['모니터', '화상회의', '화이트보드'], tone: 2 },
    { id: 'eunhaeng', name: '은행', floor: '8층', cap: 12, rate: 3, feat: ['프로젝터', '화상회의'], tone: 3 },
    { id: 'hall', name: '세미나홀', floor: '9층', cap: 30, rate: 6, feat: ['음향', '프로젝터', '단상'], tone: 4 }
  ];
  const room = (id) => ROOMS.find((r) => r.id === id);
  const cost = (roomId, s, e) => room(roomId).rate * ((e - s) / 30);

  const COMPANIES = [
    { id: 'c1', name: '하늘결 파트너스', unit: '702호' },
    { id: 'c2', name: '온새 컴퍼니', unit: '705호' },
    { id: 'c3', name: '루미노 랩', unit: '801호' },
    { id: 'c4', name: '새벽숲 스튜디오', unit: '803호' },
    { id: 'c5', name: '다솜 세무회계', unit: '806호' },
    { id: 'c6', name: '결 디자인', unit: '808호' }
  ];
  const company = (id) => COMPANIES.find((c) => c.id === id);
  const ME = { name: '김서윤', short: '서윤', co: 'c1' };

  let seq = 100;
  const B = (date, roomId, s, e, title, co, who, kind) => ({ id: 'b' + (++seq), date, room: roomId, s, e, title, co, who, kind: kind || 'member' });
  const T = todayKey;
  const h = (x) => Math.round(x * 60);

  const bookings = [
    // 오늘
    B(T, 'sonamu', h(9), h(10), '고객 미팅', 'c2', '박도현'),
    B(T, 'sonamu', h(13), h(14), '디자인 리뷰', 'c3', '이하준'),
    B(T, 'sonamu', h(16.5), h(17.5), '세무 상담', 'c5', '정민지'),
    B(T, 'neuti', h(10), h(11.5), '촬영 기획', 'c4', '최유나'),
    B(T, 'neuti', h(14), h(15), '클라이언트 통화', 'c6', '한지우'),
    B(T, 'jajak', h(9.5), h(10.5), '아침 스탠드업', 'c3', '이하준'),
    B(T, 'jajak', h(14), h(15), '주간 제품 회의', 'c1', '김서윤'),
    B(T, 'jajak', h(17), h(18), '주간 회고', 'c2', '박도현'),
    B(T, 'eunhaeng', h(9), h(10), '냉난방 설비 점검', null, '시설팀', 'block'),
    B(T, 'eunhaeng', h(11), h(12.5), '월말 정산 회의', 'c5', '정민지'),
    B(T, 'eunhaeng', h(15), h(17), '투자사 미팅', 'c4', '최유나'),
    B(T, 'hall', h(13), h(18), '브랜드 세미나', null, '외부 주최사', 'ext'),
    // 내 다른 예약
    B('2026-12-02', 'neuti', h(15), h(16), '파트너 미팅', 'c1', '김서윤'),
    B('2026-12-09', 'sonamu', h(10), h(11), '채용 면접', 'c1', '김서윤'),
    B('2026-12-11', 'eunhaeng', h(16), h(17.5), '분기 리뷰', 'c1', '김서윤'),
    B('2026-12-16', 'sonamu', h(9.5), h(10.5), '1:1 미팅', 'c1', '김서윤')
  ];

  // 다른 날짜는 날짜로 정해지는 의사 난수로 채운다 (같은 날은 늘 같은 결과).
  const TITLES = ['주간 회의', '고객 미팅', '면접', '기획 회의', '화상 회의', '팀 점심 회의', '외부 미팅', '교육'];
  const PEOPLE = { c1: '오태윤', c2: '박도현', c3: '이하준', c4: '최유나', c5: '정민지', c6: '한지우' };
  function seeded(n) { let x = n * 9301 + 49297; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }
  const filled = new Set([T]);
  function ensureDay(k) {
    if (filled.has(k)) return;
    filled.add(k);
    const d = fromKey(k);
    if (d.getDay() === 0 || d.getDay() === 6) return; // 주말은 비워 둔다
    const rnd = seeded(d.getDate() + d.getMonth() * 31);
    ROOMS.forEach((r) => {
      if (r.id === 'hall' && rnd() < .7) return;
      let t = OPEN + Math.floor(rnd() * 4) * 30;
      while (t < CLOSE - 60) {
        const len = [60, 60, 90, 120][Math.floor(rnd() * 4)];
        const e = Math.min(t + len, CLOSE);
        const co = COMPANIES[Math.floor(rnd() * COMPANIES.length)].id;
        const clash = bookings.some((b) => b.date === k && b.room === r.id && b.s < e && t < b.e);
        if (!clash && co !== 'c1') bookings.push(B(k, r.id, t, e, TITLES[Math.floor(rnd() * TITLES.length)], co, PEOPLE[co]));
        t = e + (1 + Math.floor(rnd() * 5)) * 30;
      }
    });
  }
  for (let i = -7; i <= 21; i++) ensureDay(addDays(T, i));

  function dayBookings(k) { ensureDay(k); return bookings.filter((b) => b.date === k); }
  function overlaps(k, roomId, s, e, exceptId) {
    ensureDay(k);
    return bookings.some((b) => b.date === k && b.room === roomId && b.id !== exceptId && b.s < e && s < b.e);
  }
  function mine() { return bookings.filter((b) => b.co === ME.co && b.who === ME.name).sort((a, b) => (a.date + hm(a.s)).localeCompare(b.date + hm(b.s))); }
  const MONTHLY_COINS = 40;
  function coinsUsed() { return mine().filter((b) => b.date.startsWith('2026-12')).reduce((n, b) => n + cost(b.room, b.s, b.e), 0); }

  const invoices = [
    { id: 'i12', month: '12월', period: '12월 1일 – 12월 31일', status: 'due', when: '12월 10일 (목)', lines: [['사무실 이용료', '702호 · 4인실', 1100000], ['관리비', '공용 공간·청소·냉난방', 80000], ['추가 회의실 코인', '11월 초과분 6코인 × 5,000원', 30000], ['방문 주차', '무료 시간 안에서 이용', 0]] },
    { id: 'i11', month: '11월', period: '11월 1일 – 11월 30일', status: 'paid', when: '11월 9일', lines: [['사무실 이용료', '702호 · 4인실', 1100000], ['관리비', '공용 공간·청소·냉난방', 80000], ['방문 주차', '무료 시간 안에서 이용', 0]] },
    { id: 'i10', month: '10월', period: '10월 1일 – 10월 31일', status: 'paid', when: '10월 8일', lines: [['사무실 이용료', '702호 · 4인실', 1100000], ['관리비', '공용 공간·청소·냉난방', 80000], ['추가 회의실 코인', '9월 초과분 10코인 × 5,000원', 50000]] },
    { id: 'i09', month: '9월', period: '9월 1일 – 9월 30일', status: 'paid', when: '9월 9일', lines: [['사무실 이용료', '702호 · 4인실', 1100000], ['관리비', '공용 공간·청소·냉난방', 80000]] }
  ];
  invoices.forEach((v) => { v.supply = v.lines.reduce((n, l) => n + l[2], 0); v.vat = Math.round(v.supply * .1); v.total = v.supply + v.vat; });

  const notices = [
    { id: 'n1', pin: true, title: '12월 11일 오전 소방 설비 점검', date: '12월 3일', body: ['12월 11일 (금) 오전 9시부터 11시까지 건물 전체 소방 설비를 점검합니다.', '점검 중에는 경보음이 두세 차례 울릴 수 있습니다. 대피하실 필요는 없으며, 실제 화재일 때는 안내 방송을 따로 드립니다.'], box: '같은 시간 9층 세미나홀은 예약을 받지 않습니다.' },
    { id: 'n2', title: '연말 라운지 운영 시간 안내', date: '12월 1일', body: ['12월 24일부터 1월 2일까지 1층 라운지는 오전 9시부터 오후 6시까지 운영합니다.', '회의실과 개인 사무실은 평소처럼 24시간 이용하실 수 있습니다.'] },
    { id: 'n3', title: '8층 커피 원두를 바꿨습니다', date: '11월 28일', body: ['입주사 설문 결과를 반영해 8층 라운지 원두를 산미가 적은 원두로 바꿨습니다.', '디카페인은 7층 라운지에 있습니다.'] },
    { id: 'n4', title: '택배 보관함 위치가 바뀌었습니다', date: '11월 24일', body: ['택배 보관함이 1층 안내 데스크 옆에서 엘리베이터 홀 왼쪽으로 옮겨졌습니다.', '보관 기간은 그대로 3일입니다.'] }
  ];
  const inquiries = [
    { id: 'q2', cat: '청구·결제', text: '세금계산서 받을 이메일을 바꾸고 싶어요.', date: '12월 3일', status: 'open' },
    { id: 'q1', cat: '시설', text: '소나무 회의실 모니터에 노트북을 연결해도 화면이 안 나와요.', date: '11월 26일', status: 'done', answer: '케이블을 새것으로 바꿔 두었습니다. 같은 문제가 다시 생기면 테이블 아래 전원 버튼을 한 번 껐다 켜 주세요.' }
  ];
  const cars = [{ id: 'v1', plate: '128가 4521', from: h(10), to: h(14), guest: '외부 미팅 손님' }];
  const changeLog = [
    { t: '09:41', text: '느티 10:00 – 11:30 · 새벽숲 스튜디오 예약을 30분 늘렸어요' },
    { t: '09:05', text: '은행 09:00 – 10:00 · 냉난방 설비 점검으로 막아 두었어요' }
  ];

  window.D = {
    OPEN, CLOSE, NOW, TODAY, todayKey, DOW, ROOMS, COMPANIES, ME, MONTHLY_COINS,
    bookings, invoices, notices, inquiries, cars, changeLog,
    pad, key, fromKey, addDays, hm, won, dlabel, durLabel, room, company, cost,
    dayBookings, overlaps, mine, coinsUsed, ensureDay,
    newId: () => 'b' + (++seq),
    roomArt
  };

  // 공간 사진이 들어갈 자리. 실제 납품 때는 클라이언트가 주는 사진으로 바꾼다.
  function roomArt(r) {
    const T = [
      ['#E4E7EC', '#D3D8E0', '#C3C9D2', '#1B2A42'],
      ['#DDE3E9', '#C9D1DB', '#B9C2CD', '#22324B'],
      ['#E6E4E0', '#D6D3CD', '#C4BFB6', '#2B3B55'],
      ['#D9DEE5', '#C2C9D3', '#AEB7C3', '#111D30'],
      ['#E3E5E9', '#CDD1D8', '#9EA6B2', '#1B2A42']
    ][r.tone];
    const g = 'g' + r.id;
    const chairs = Array.from({ length: Math.min(r.cap, 6) }, (_, i) => `<rect x="${46 + i * 13}" y="56" width="10" height="11" rx="3.5" fill="${T[3]}" opacity=".28"/>`).join('');
    return `<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true">
<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T[0]}"/><stop offset="1" stop-color="${T[1]}"/></linearGradient>
<linearGradient id="${g}l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient></defs>
<rect width="160" height="100" fill="url(#${g})"/><rect y="72" width="160" height="28" fill="${T[2]}"/>
<rect x="12" y="12" width="40" height="50" rx="2" fill="url(#${g}l)"/><path d="M32 12v50M12 37h40" stroke="${T[1]}" stroke-width="1.4"/>
<path d="M12 72 4 100M52 72l10 28" stroke="#fff" stroke-opacity=".18" stroke-width="8"/>
<rect x="98" y="22" width="44" height="26" rx="2" fill="${T[3]}" opacity=".92"/><rect x="101" y="25" width="38" height="20" rx="1" fill="#fff" opacity=".06"/>
<path d="M88 0v15" stroke="${T[3]}" stroke-width="1" opacity=".6"/><path d="M80 20a8 4.5 0 0 1 16 0z" fill="${T[3]}" opacity=".85"/>
${chairs}<rect x="40" y="64" width="${Math.min(r.cap, 6) * 13 + 12}" height="5" rx="2.5" fill="${T[3]}" opacity=".9"/>
<path d="M48 69v16M${40 + Math.min(r.cap, 6) * 13 + 4} 69v16" stroke="${T[3]}" stroke-width="2" opacity=".7"/>
<circle cx="146" cy="62" r="7" fill="${T[3]}" opacity=".18"/><rect x="143" y="66" width="6" height="7" rx="1.5" fill="${T[3]}" opacity=".35"/></svg>`;
  }
})();
