/* 시드 데이터: 지어낸 지점·직원·차량. 실존 브랜드 없음. */
(function () {
  'use strict';

  var BRANCHES = [
    { id: 'c', name: '중앙지점' },
    { id: 'e', name: '동부지점' },
    { id: 'w', name: '서부지점' }
  ];

  var USERS = [
    { id: 'u1', loginId: 'kim.doyun', name: '김도윤', role: 'staff', branch: 'c' },
    { id: 'u2', loginId: 'lee.haeun', name: '이하은', role: 'staff', branch: 'e' },
    { id: 'u3', loginId: 'park.junseo', name: '박준서', role: 'staff', branch: 'w' },
    { id: 'u4', loginId: 'jung.admin', name: '정현우', role: 'admin', branch: null }
  ];

  /* 검수 항목 틀. 항목을 늘리거나 줄여도 점수 계산은 그대로 동작한다. */
  var CATEGORIES = [
    { id: 'ext', name: '외관·실내' },
    { id: 'eng', name: '엔진·변속기' },
    { id: 'chs', name: '하체·제동' },
    { id: 'ele', name: '전장·편의' }
  ];
  var ITEMS = [
    { id: 'ext1', cat: 'ext', name: '앞유리 상태', hint: '금·돌 튐 자국' },
    { id: 'ext2', cat: 'ext', name: '램프류 작동', hint: '전조등·후미등·방향지시등' },
    { id: 'ext3', cat: 'ext', name: '휠·타이어 마모', hint: '트레드 깊이, 휠 긁힘' },
    { id: 'ext4', cat: 'ext', name: '실내 오염·냄새', hint: '천장·바닥·흡연 흔적' },
    { id: 'ext5', cat: 'ext', name: '시트 상태', hint: '찢어짐·꺼짐' },
    { id: 'eng1', cat: 'eng', name: '시동·공회전', hint: '떨림·잡소리' },
    { id: 'eng2', cat: 'eng', name: '엔진 오일 누유', hint: '헤드 커버·오일팬' },
    { id: 'eng3', cat: 'eng', name: '냉각수 누수', hint: '라디에이터·호스' },
    { id: 'eng4', cat: 'eng', name: '변속 충격', hint: '주행 중 변속 느낌' },
    { id: 'eng5', cat: 'eng', name: '배기가스 색', hint: '흰 연기·검은 연기' },
    { id: 'chs1', cat: 'chs', name: '조향 유격', hint: '핸들 쏠림·떨림' },
    { id: 'chs2', cat: 'chs', name: '브레이크 패드 잔량', hint: '앞·뒤 패드' },
    { id: 'chs3', cat: 'chs', name: '쇼크업소버 누유', hint: '앞·뒤 쇼바' },
    { id: 'chs4', cat: 'chs', name: '하부 부식', hint: '머플러·서브프레임' },
    { id: 'ele1', cat: 'ele', name: '에어컨·히터', hint: '냉방·난방 세기' },
    { id: 'ele2', cat: 'ele', name: '계기판 경고등', hint: '엔진·에어백·ABS' },
    { id: 'ele3', cat: 'ele', name: '전동 창문·미러', hint: '4개 창문, 접이 미러' },
    { id: 'ele4', cat: 'ele', name: '오디오·후방 카메라', hint: '화면·스피커' }
  ];

  /* 골격(사고 판단) 부위 */
  var FRAME = [
    { id: 'f1', name: '프론트 패널' },
    { id: 'f2', name: '앞 사이드멤버' },
    { id: 'f3', name: '앞 휠하우스' },
    { id: 'f4', name: '필러(A·B·C)' },
    { id: 'f5', name: '리어 패널' },
    { id: 'f6', name: '트렁크 바닥' }
  ];

  /* 외판(판금·도막 측정 부위). bumper=true 는 볼트 체결 부품이라 감점 비율을 따로 둔다. */
  var PANELS = [
    { id: 'fb', name: '앞범퍼', short: '앞범퍼', bumper: true },
    { id: 'hd', name: '후드(보닛)', short: '후드' },
    { id: 'rf', name: '루프', short: '루프' },
    { id: 'tk', name: '트렁크', short: '트렁크' },
    { id: 'rb', name: '뒷범퍼', short: '뒷범퍼', bumper: true },
    { id: 'lff', name: '왼쪽 앞펜더', short: '앞펜더' },
    { id: 'lfd', name: '왼쪽 앞도어', short: '앞도어' },
    { id: 'lrd', name: '왼쪽 뒷도어', short: '뒷도어' },
    { id: 'lq', name: '왼쪽 뒷펜더', short: '뒷펜더' },
    { id: 'rff', name: '오른쪽 앞펜더', short: '앞펜더' },
    { id: 'rfd', name: '오른쪽 앞도어', short: '앞도어' },
    { id: 'rrd', name: '오른쪽 뒷도어', short: '뒷도어' },
    { id: 'rq', name: '오른쪽 뒷펜더', short: '뒷펜더' }
  ];

  var PHOTO_SLOTS = [
    { id: 'front', name: '앞' },
    { id: 'rear', name: '뒤' },
    { id: 'left', name: '왼쪽' },
    { id: 'right', name: '오른쪽' },
    { id: 'interior', name: '실내' },
    { id: 'engine', name: '엔진룸' },
    { id: 'cluster', name: '계기판' },
    { id: 'under', name: '하부' },
    { id: 'defect', name: '결함 부위', multi: true }
  ];

  /* 점수 기준 v1 (예시). 실제 기준은 관리자 화면에서 숫자만 바꿔 반영한다. */
  var RULES_V1 = {
    version: 1,
    label: '임시 기준(예시)',
    savedAt: '2026-11-24T10:00:00',
    savedBy: '정현우',
    base: 100,
    penalty: { warn: 3, bad: 8 },
    catWeight: { ext: 0.8, eng: 1.5, chs: 1.2, ele: 0.8 },
    panel: { paint: 2, sheet: 4, replace: 6 },
    bumperFactor: 0.5,
    frameCap: 69,
    frameIssue: 3,
    thick: { paint: 180, sheet: 400 },
    grades: [
      { min: 90, g: 'A', text: '아주 좋음' },
      { min: 80, g: 'B', text: '좋음' },
      { min: 70, g: 'C', text: '보통' },
      { min: 0, g: 'D', text: '꼼꼼히 확인 필요' }
    ]
  };

  function items(over) {
    var o = {};
    ITEMS.forEach(function (it) { o[it.id] = { s: 'ok', memo: '' }; });
    Object.keys(over || {}).forEach(function (k) { o[k] = over[k]; });
    return o;
  }
  function frame(over) {
    var o = {};
    FRAME.forEach(function (f) { o[f.id] = 'ok'; });
    Object.keys(over || {}).forEach(function (k) { o[k] = over[k]; });
    return o;
  }
  /* base: 출고 도막 근처 수치, over: { id: [um, status] } */
  function panels(base, over) {
    var o = {};
    PANELS.forEach(function (p, i) {
      var um = p.bumper ? null : base[i % base.length];
      o[p.id] = { um: um, st: 'ok' };
    });
    Object.keys(over || {}).forEach(function (k) { o[k] = { um: over[k][0], st: over[k][1] }; });
    return o;
  }
  function photos(slots) {
    return slots.map(function (s, i) { return { id: 'p' + i + s, slot: s, src: 'mock:' + s, note: '' }; });
  }
  var ALL = ['front', 'rear', 'left', 'right', 'interior', 'engine', 'cluster', 'under'];

  var CARS = [
    {
      id: 'car1', branch: 'c', inspector: 'u1', status: 'done',
      model: '누리 G 2.0 프리미엄', kind: '중형 세단', plate: '12가 3456', year: 2020, km: 58200,
      fuel: '가솔린', gear: '자동', color: '진주 흰색', inspectedAt: '2026-12-01T14:20:00',
      items: items({
        ext1: { s: 'warn', memo: '앞유리 아래쪽 작은 돌 튐 자국 1곳' },
        ext3: { s: 'warn', memo: '앞 타이어 트레드 3mm, 교체 권장' },
        chs2: { s: 'warn', memo: '뒤 패드 잔량 30%' }
      }),
      frame: frame(),
      panels: panels([112, 118, 124, 109, 121], { lfd: [214, 'paint'], rb: [236, 'paint'] }),
      photos: photos(ALL.concat(['defect'])).map(function (p) {
        if (p.slot === 'defect') p.note = '왼쪽 앞도어 재도장 흔적(색 차이 없음)';
        return p;
      }),
      report: { token: 'n7kq2mx9', issuedAt: '2026-12-01T16:02:00', active: true, ruleVersion: 1, views: 3, lastView: '2026-12-02T21:14:00' },
      sends: [{ at: '2026-12-01T16:05:00', name: '홍길동', phone: '010-0000-1234', by: '정현우', ok: true }]
    },
    {
      id: 'car2', branch: 'c', inspector: 'u1', status: 'done',
      model: '한별 X 2.2 디젤 4WD', kind: '중형 SUV', plate: '123나 4567', year: 2018, km: 112400,
      fuel: '디젤', gear: '자동', color: '짙은 회색', inspectedAt: '2026-12-02T11:05:00',
      items: items({
        eng2: { s: 'warn', memo: '오일팬 주변 미세 비침' },
        eng4: { s: 'ok', memo: '' },
        chs3: { s: 'bad', memo: '앞 왼쪽 쇼크업소버 누유, 교체 필요' },
        ele1: { s: 'warn', memo: '에어컨 냉기 약함, 가스 보충 권장' }
      }),
      frame: frame(),
      panels: panels([131, 126, 138, 122, 129], { hd: [128, 'replace'], rq: [452, 'sheet'], rrd: [205, 'paint'] }),
      photos: photos(ALL.concat(['defect', 'defect'])).map(function (p, i) {
        if (p.slot === 'defect') p.note = i === 8 ? '오른쪽 뒷펜더 판금 수리 부위' : '앞 왼쪽 쇼크업소버 누유';
        return p;
      }),
      report: null,
      sends: []
    },
    {
      id: 'car3', branch: 'e', inspector: 'u2', status: 'done',
      model: '소담 1.0 스마트', kind: '경차', plate: '45다 6789', year: 2021, km: 23900,
      fuel: '가솔린', gear: '자동', color: '하늘색', inspectedAt: '2026-11-30T10:40:00',
      items: items({ ext1: { s: 'warn', memo: '조수석 쪽 돌 튐 자국 1곳(시야 영향 없음)' } }),
      frame: frame(),
      panels: panels([102, 98, 107, 101, 104]),
      photos: photos(ALL),
      report: { token: 'b3fz8wq1', issuedAt: '2026-11-30T13:00:00', active: true, ruleVersion: 1, views: 0, lastView: null },
      sends: []
    },
    {
      id: 'car4', branch: 'e', inspector: 'u2', status: 'draft',
      model: '다온 EV 롱레인지', kind: '전기 SUV', plate: '301라 2468', year: 2022, km: 31000,
      fuel: '전기', gear: '자동', color: '검정', inspectedAt: null,
      items: (function () {
        var o = items();
        ['chs1', 'chs2', 'chs3', 'chs4', 'ele1', 'ele2', 'ele3', 'ele4'].forEach(function (k) { o[k] = { s: null, memo: '' }; });
        return o;
      })(),
      frame: frame(),
      panels: (function () {
        var o = panels([115, 119, 121]);
        ['rff', 'rfd', 'rrd', 'rq', 'tk', 'rb'].forEach(function (k) { o[k] = { um: null, st: 'ok' }; });
        return o;
      })(),
      photos: photos(['front', 'left']),
      report: null,
      sends: []
    },
    {
      id: 'car5', branch: 'w', inspector: 'u3', status: 'done',
      model: '누리 G 1.6 하이브리드', kind: '준중형 세단', plate: '67마 1357', year: 2017, km: 141000,
      fuel: '하이브리드', gear: '자동', color: '은색', inspectedAt: '2026-11-28T15:30:00',
      items: items({
        ext3: { s: 'warn', memo: '뒤 타이어 편마모' },
        ext5: { s: 'warn', memo: '운전석 옆 볼스터 해짐' },
        eng1: { s: 'ok', memo: '' },
        chs2: { s: 'warn', memo: '앞 패드 잔량 25%' }
      }),
      frame: frame({ f5: 'replace', f6: 'repair' }),
      panels: panels([118, 125, 121, 116], { tk: [126, 'replace'], rb: [310, 'paint'], lq: [520, 'sheet'], rq: [233, 'paint'] }),
      photos: photos(ALL.concat(['defect'])).map(function (p) {
        if (p.slot === 'defect') p.note = '리어 패널 교환, 트렁크 바닥 수리 흔적';
        return p;
      }),
      report: { token: 'h5tp4rc6', issuedAt: '2026-11-28T17:10:00', active: true, ruleVersion: 1, views: 5, lastView: '2026-12-01T09:42:00' },
      sends: [{ at: '2026-11-28T17:12:00', name: '김영희', phone: '010-0000-5678', by: '정현우', ok: true }]
    },
    {
      id: 'car6', branch: 'w', inspector: 'u3', status: 'draft',
      model: '한별 V 3.5 가솔린 9인승', kind: '미니밴', plate: '88바 9024', year: 2019, km: 97500,
      fuel: '가솔린', gear: '자동', color: '흰색', inspectedAt: null,
      items: (function () {
        var o = {};
        ITEMS.forEach(function (it) { o[it.id] = { s: null, memo: '' }; });
        return o;
      })(),
      frame: frame(),
      panels: (function () {
        var o = {};
        PANELS.forEach(function (p) { o[p.id] = { um: null, st: 'ok' }; });
        return o;
      })(),
      photos: [],
      report: null,
      sends: []
    }
  ];

  window.UCR_DATA = {
    BRANCHES: BRANCHES, USERS: USERS, CATEGORIES: CATEGORIES, ITEMS: ITEMS, FRAME: FRAME,
    PANELS: PANELS, PHOTO_SLOTS: PHOTO_SLOTS, RULES_V1: RULES_V1, CARS: CARS
  };
})();
