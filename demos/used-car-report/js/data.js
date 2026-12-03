/* 데이터 정의 — 부위·항목·사진 칸·지점·직원·점수 기준(숫자만)·처음 데이터.
   점수 기준은 RULES_V1 숫자 데이터로만 있고, 계산 함수(core.js computeScore)는 기준을 인자로 받는다. */
(function () {
  'use strict';

  // 한 바퀴 입력 순서 = 이 배열 순서 (순서는 여기 한 곳에만 있다)
  // d: 차체 그림 모양(viewBox 320×592, 채택 DS 그림 그대로), n: 그림 속 짧은 이름, tx/ty: 글자 자리
  const PARTS = [
    { id: 'hood', name: '후드', n: '후드', tx: 160, ty: 124, d: 'M90,76 H230 A6,6 0 0 1 236,82 V190 A6,6 0 0 1 230,196 H90 A6,6 0 0 1 84,190 V82 A6,6 0 0 1 90,76 Z' },
    { id: 'front_bumper', name: '앞범퍼', n: '앞범퍼', tx: 160, ty: 32, d: 'M84,8 H236 A44,44 0 0 1 280,52 V66 A6,6 0 0 1 274,72 H46 A6,6 0 0 1 40,66 V52 A44,44 0 0 1 84,8 Z', wide: true },
    { id: 'r_front_fender', name: '조수석 앞 펜더', n: '앞펜더', tx: 272, ty: 122, d: 'M246,76 H268 A36,36 0 0 1 304,112 V190 A6,6 0 0 1 298,196 H246 A6,6 0 0 1 240,190 V82 A6,6 0 0 1 246,76 Z' },
    { id: 'r_front_door', name: '조수석 앞문', n: '앞문', tx: 272, ty: 238, d: 'M246,200 H298 A6,6 0 0 1 304,206 V302 A6,6 0 0 1 298,308 H246 A6,6 0 0 1 240,302 V206 A6,6 0 0 1 246,200 Z' },
    { id: 'r_rear_door', name: '조수석 뒷문', n: '뒷문', tx: 272, ty: 350, d: 'M246,312 H298 A6,6 0 0 1 304,318 V414 A6,6 0 0 1 298,420 H246 A6,6 0 0 1 240,414 V318 A6,6 0 0 1 246,312 Z' },
    { id: 'r_rear_fender', name: '조수석 뒤 펜더', n: '뒤펜더', tx: 272, ty: 448, d: 'M246,424 H298 A6,6 0 0 1 304,430 V480 A36,36 0 0 1 268,516 H246 A6,6 0 0 1 240,510 V430 A6,6 0 0 1 246,424 Z' },
    { id: 'rear_bumper', name: '뒷범퍼', n: '뒷범퍼', tx: 160, ty: 542, d: 'M46,520 H274 A6,6 0 0 1 280,526 V540 A44,44 0 0 1 236,584 H84 A44,44 0 0 1 40,540 V526 A6,6 0 0 1 46,520 Z', wide: true },
    { id: 'trunk', name: '트렁크', n: '트렁크', tx: 160, ty: 470, d: 'M90,448 H230 A6,6 0 0 1 236,454 V510 A6,6 0 0 1 230,516 H90 A6,6 0 0 1 84,510 V454 A6,6 0 0 1 90,448 Z', wide: true },
    { id: 'l_rear_fender', name: '운전석 뒤 펜더', n: '뒤펜더', tx: 48, ty: 448, d: 'M22,424 H74 A6,6 0 0 1 80,430 V510 A6,6 0 0 1 74,516 H52 A36,36 0 0 1 16,480 V430 A6,6 0 0 1 22,424 Z' },
    { id: 'l_rear_door', name: '운전석 뒷문', n: '뒷문', tx: 48, ty: 350, d: 'M22,312 H74 A6,6 0 0 1 80,318 V414 A6,6 0 0 1 74,420 H22 A6,6 0 0 1 16,414 V318 A6,6 0 0 1 22,312 Z' },
    { id: 'l_front_door', name: '운전석 앞문', n: '앞문', tx: 48, ty: 238, d: 'M22,200 H74 A6,6 0 0 1 80,206 V302 A6,6 0 0 1 74,308 H22 A6,6 0 0 1 16,302 V206 A6,6 0 0 1 22,200 Z' },
    { id: 'l_front_fender', name: '운전석 앞 펜더', n: '앞펜더', tx: 48, ty: 122, d: 'M52,76 H74 A6,6 0 0 1 80,82 V190 A6,6 0 0 1 74,196 H22 A6,6 0 0 1 16,190 V112 A36,36 0 0 1 52,76 Z' },
    { id: 'roof', name: '루프', n: '루프', tx: 160, ty: 312, d: 'M90,256 H230 A6,6 0 0 1 236,262 V398 A6,6 0 0 1 230,404 H90 A6,6 0 0 1 84,398 V262 A6,6 0 0 1 90,256 Z', wide: true },
  ];

  const PANEL_ST = [
    { id: 'ok', label: '정상', mean: '변화 없음', mk: 'mk-ok' },
    { id: 'paint', label: '도장', mean: '다시 칠함', long: '다시 칠한 흔적', mk: 'mk-paint' },
    { id: 'sheet', label: '판금', mean: '펴고 칠함', long: '펴고 칠한 흔적', mk: 'mk-sheet' },
    { id: 'replace', label: '교환', mean: '부품 바꿈', long: '부품을 바꾼 흔적', mk: 'mk-replace' },
  ];

  // 골격(프레임) 확인 부위 — 기본은 정상, 손상만 직원이 고른다
  const FRAME = [
    { id: 'front_panel', name: '프론트 패널' },
    { id: 'inside_panel', name: '인사이드 패널' },
    { id: 'side_member', name: '사이드 멤버' },
    { id: 'wheel_house', name: '휠하우스' },
    { id: 'pillar', name: '필러' },
    { id: 'rear_panel', name: '리어 패널 · 트렁크 바닥' },
  ];

  // 점검 항목 18개, 4분야 (실제 목록은 의뢰인 양식으로 바꾼다)
  const GROUPS = [
    { id: 'ext', name: '외관 · 실내', items: [
      { id: 'ext_scratch', name: '외판 긁힘 · 찍힘' },
      { id: 'ext_glass', name: '유리 · 미러' },
      { id: 'ext_lamp', name: '램프류' },
      { id: 'ext_seat', name: '시트 · 내장재' },
      { id: 'ext_wiper', name: '와이퍼 고무' },
    ] },
    { id: 'engine', name: '엔진 · 변속기', items: [
      { id: 'eng_oil', name: '엔진 오일 누유' },
      { id: 'eng_coolant', name: '냉각수 상태' },
      { id: 'eng_idle', name: '시동 · 공회전' },
      { id: 'eng_shift', name: '변속 충격' },
      { id: 'eng_exhaust', name: '배기 연기' },
    ] },
    { id: 'chassis', name: '하체 · 제동', items: [
      { id: 'ch_tire_f', name: '앞 타이어 마모' },
      { id: 'ch_tire_r', name: '뒤 타이어 마모' },
      { id: 'ch_brake', name: '브레이크 패드' },
      { id: 'ch_leak', name: '하체 누유 · 부식' },
    ] },
    { id: 'elec', name: '전장 · 편의', items: [
      { id: 'el_ac', name: '에어컨 · 히터' },
      { id: 'el_warn', name: '계기판 경고등' },
      { id: 'el_audio', name: '오디오 · 내비' },
      { id: 'el_window', name: '창문 · 도어락' },
    ] },
  ];

  // 사진 필수 8칸
  const SLOTS = [
    { id: 'front', name: '앞', hint: '앞 3/4 · 차가 가로 70~85%' },
    { id: 'rear', name: '뒤', hint: '뒤 3/4' },
    { id: 'left', name: '운전석 쪽', hint: '옆면 전체' },
    { id: 'right', name: '조수석 쪽', hint: '옆면 전체' },
    { id: 'interior', name: '실내', hint: '운전석 문 열고' },
    { id: 'engine', name: '엔진룸', hint: '후드 열고 위에서' },
    { id: 'cluster', name: '계기판', hint: '시동 켜고 주행거리' },
    { id: 'under', name: '하부 · 타이어', hint: '앞바퀴 · 하체' },
  ];

  const BRANCHES = [
    { id: 'north', name: '북부지점' },
    { id: 'south', name: '남부지점' },
  ];

  const STAFF = [
    { id: 's1', name: '김도윤', branch: 'north' },
    { id: 's2', name: '정하은', branch: 'north' },
    { id: 's3', name: '박준호', branch: 'south' },
  ];

  // 점수 기준 1판 — 숫자 데이터. 관리자 화면에서 숫자만 바꾼다(항목·수식 편집 없음)
  const RULES_V1 = {
    base: 100,
    panel: { paint: 3, sheet: 8, replace: 12 },          // 부위 한 곳당 감점
    threshold: { paint: 180, sheet: 400 },                // μm 이상이면 그 상태로 자동 선택
    item: {                                               // 분야별 가중치 = 분야마다 다른 감점
      ext: { warn: 1, bad: 2 },
      engine: { warn: 2, bad: 5 },
      chassis: { warn: 1, bad: 3 },
      elec: { warn: 1, bad: 2 },
    },
    frame: { bad: 15, cap: 69 },                          // 골격 손상 부위당 감점, 손상 있으면 점수 상한
    grade: { A: 5, B: 15, C: 30 },                        // 등급별 감점 한도 (D = 그 밖)
  };

  // 사진: 정적 파일(출처는 CREDITS.md). 차 한 대의 사진은 그 차를 찍은 파일만 쓴다.
  // crop = 같은 사진에서 그 칸에 해당하는 부분을 보여 줄 때 [x%, y%, 배율] (사진 속에 실제로 그 부위가 있는 곳만)
  const P = (src, crop) => ({ src: 'photos/' + src, crop: crop || null });
  const C1_PHOTOS = {
    front: P('c1-front.jpg'),                    // 앞 3/4 (운전석 쪽이 보임)
    rear: P('c1-rear.jpg'),                      // 뒤 3/4 (조수석 쪽이 보임)
    left: P('c1-front.jpg', [80, 42, 1.8]),      // 앞 사진 속 운전석 쪽 옆면
    right: P('c1-rear.jpg', [80, 50, 1.7]),      // 뒤 사진 속 조수석 쪽 옆면
    under: P('c1-front.jpg', [56, 72, 2.4]),     // 앞바퀴 · 타이어 · 아래쪽
    // 실내 · 엔진룸 · 계기판: 이 차를 찍은 공개 사진이 없어 비워 둔다(둘러보기 ②에서 직접 올려 볼 수 있음)
  };
  const C1_DEFECTS = [
    Object.assign(P('c1-front.jpg', [36, 84, 2.6]), { part: 'front_bumper', cap: '아래 쓸림' }),
    Object.assign(P('c1-rear.jpg', [55, 55, 2.6]), { part: 'r_rear_fender', cap: '긁힘 · 칠하지 않음' }),
    Object.assign(P('c1-rear.jpg', [73, 57, 2.4]), { part: 'r_rear_door', cap: '긁힘 · 칠하지 않음' }),
  ];
  const C4_PHOTOS = {
    front: P('c4-front.jpg'),
    left: P('c4-front.jpg', [74, 47, 1.9]),
    under: P('c4-front.jpg', [51, 64, 2.4]),
  };

  const okItems = (over) => {
    const o = {};
    GROUPS.forEach(g => g.items.forEach(it => { o[it.id] = { st: 'ok', memo: '' }; }));
    Object.keys(over || {}).forEach(k => { o[k] = Object.assign({ memo: '' }, over[k]); });
    return o;
  };
  const panels = (vals) => {
    const o = {};
    PARTS.forEach((p, i) => {
      const v = vals[i];
      if (v == null) return;
      const um = Array.isArray(v) ? v[0] : v;
      const st = Array.isArray(v) ? v[1] : (um >= RULES_V1.threshold.sheet ? 'sheet' : um >= RULES_V1.threshold.paint ? 'paint' : 'ok');
      o[p.id] = { um: String(um), st };
    });
    return o;
  };
  const okFrame = () => { const o = {}; FRAME.forEach(f => { o[f.id] = 'ok'; }); return o; };

  function seed() {
    const cars = [
      {
        id: 'c1', branch: 'north', inspector: 's1', status: 'submitted',
        reportNo: 'R-2612-0418',
        info: { name: '라온 해치 1.8', plate: '38다 4127', year: '2016', month: '7', km: '68400', fuel: '가솔린', trans: '자동', color: '흰색' },
        inspectedAt: '2026-12-03T14:20', submittedAt: '2026-12-03T14:52',
        items: okItems({
          ext_scratch: { st: 'warn', memo: '조수석 뒤 펜더 · 뒷문 긁힘 (칠하지 않음), 앞범퍼 아래 쓸림' },
          ch_tire_f: { st: 'warn', memo: '홈 깊이 3mm · 교체 권장' },
        }),
        // 후드 → 앞범퍼 → 조수석 … → 루프 (PARTS 순서)
        panels: panels([102, 236, 98, 104, 112, 108, 96, 101, 99, 103, 97, 105, 92]),
        frame: okFrame(),
        photos: C1_PHOTOS, defects: C1_DEFECTS, lapPos: 0,
        report: { token: 'Hq7mW2xLp9rTz4Vb8NcK3d', status: 'live', ruleVersion: 1, issuedAt: '2026-12-03T15:02', closed: [] },
        sends: [
          { id: 'm1', at: '2026-12-03T15:10', name: '최지훈', phone: '010-0000-2231', status: 'delivered' },
          { id: 'm2', at: '2026-12-03T16:02', name: '오세영', phone: '010-0000-1029', status: 'sms-fallback' },
        ],
      },
      {
        id: 'c2', branch: 'north', inspector: 's2', status: 'draft',
        reportNo: 'R-2612-0421',
        info: { name: '미르 하이브리드', plate: '52누 8803', year: '2020', month: '3', km: '41250', fuel: '하이브리드', trans: '자동', color: '회색' },
        inspectedAt: '2026-12-04T09:40',
        items: (() => { const o = {}; GROUPS[0].items.forEach(it => { o[it.id] = { st: 'ok', memo: '' }; }); o.ext_lamp = { st: 'warn', memo: '오른쪽 안개등 습기' }; return o; })(),
        panels: {}, frame: okFrame(), photos: {}, defects: [], lapPos: 0, report: null, sends: [],
      },
      {
        id: 'c3', branch: 'south', inspector: 's3', status: 'draft',
        reportNo: 'R-2612-0422',
        info: { name: '누리 SUV 2.2', plate: '21모 6614', year: '2019', month: '11', km: '92300', fuel: '디젤', trans: '자동', color: '검정' },
        inspectedAt: '2026-12-04T10:05',
        items: {}, panels: {}, frame: okFrame(), photos: {}, defects: [], lapPos: 0, report: null, sends: [],
      },
      {
        id: 'c4', branch: 'south', inspector: 's3', status: 'submitted',
        reportNo: 'R-2612-0420',
        info: { name: '라온 해치 1.8', plate: '46수 2290', year: '2017', month: '4', km: '81200', fuel: '가솔린', trans: '자동', color: '빨강' },
        inspectedAt: '2026-12-03T16:40', submittedAt: '2026-12-03T17:15',
        items: okItems({ ext_wiper: { st: 'bad', memo: '고무 갈라짐 · 출고 전 교체' }, ch_brake: { st: 'warn', memo: '앞 패드 30% 남음' } }),
        panels: panels([118, 104, 212, 99, 101, 97, 102, 95, 100, 98, 103, 101, 94]),
        frame: okFrame(),
        photos: C4_PHOTOS, defects: [], lapPos: 0, report: null, sends: [],
      },
      {
        id: 'c5', branch: 'south', inspector: 's3', status: 'submitted',
        reportNo: 'R-2611-0377',
        info: { name: '소담 1.6', plate: '19오 7731', year: '2018', month: '9', km: '57800', fuel: '가솔린', trans: '자동', color: '은색' },
        inspectedAt: '2026-11-27T11:10', submittedAt: '2026-11-27T11:48', soldAt: '2026-12-01',
        items: okItems({}), panels: panels([96, 101, 99, 97, 100, 98, 102, 95, 99, 101, 96, 100, 93]), frame: okFrame(),
        photos: {}, defects: [], lapPos: 0,
        report: { token: 'Zr4Lm8QpT2wXc6Hn9BvK1s', status: 'stopped', ruleVersion: 1, issuedAt: '2026-11-27T13:00', stoppedAt: '2026-12-01T18:00', closed: [] },
        sends: [
          { id: 'm3', at: '2026-11-27T13:05', name: '한지민', phone: '010-0000-0098', status: 'failed', note: '없는 번호' },
          { id: 'm4', at: '2026-11-27T13:09', name: '한지민', phone: '010-0000-0089', status: 'delivered' },
        ],
      },
    ];
    return {
      v: 2,
      session: 's1',
      rules: { current: 1, versions: [{ id: 1, label: '2026-12', savedAt: '2026-12-01T09:00', note: '처음 기준', rules: RULES_V1 }] },
      cars,
      seq: 6,
    };
  }

  window.APP_DATA = { PARTS, PANEL_ST, FRAME, GROUPS, SLOTS, BRANCHES, STAFF, RULES_V1, seed };
})();
