/* 예시 데이터 — 모두 지어낸 값입니다. */
(function () {
  const MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;

  const TYPES = {
    defect: {
      label: '불량 판정',
      results: [
        { code: 'defect', label: '불량 맞음 · 교환 발송', tone: 'bad' },
        { code: 'normal', label: '정상 제품 · 사용 안내', tone: 'ok' },
        { code: 'return', label: '회수해서 다시 확인', tone: 'warn' }
      ]
    },
    shipping: {
      label: '배송 일정 확인',
      results: [
        { code: 'shipped', label: '이미 출고 · 배송 중', tone: 'ok' },
        { code: 'today', label: '오늘 출고 예정', tone: 'pri' },
        { code: 'delay', label: '출고 지연 · 메모 확인', tone: 'warn' }
      ]
    }
  };

  /* 예시 사진: 고객이 보낸 사진처럼 보이게 그린 SVG. 빨간 동그라미는 고객이 표시한 부분. */
  const ART = {
    lid: { bg: ['#d9d4cb', '#b9b2a6'], body:
      '<rect x="70" y="120" width="260" height="130" rx="18" fill="#eef1f3" stroke="#a9b1b8" stroke-width="3"/>' +
      '<rect x="58" y="96" width="284" height="36" rx="12" fill="#5d8aa8"/>' +
      '<rect x="78" y="104" width="40" height="20" rx="6" fill="#4a7390"/><rect x="282" y="104" width="40" height="20" rx="6" fill="#4a7390"/>' +
      '<path d="M190 98 l8 12 -6 6 9 14" stroke="#1d2a33" stroke-width="2.5" fill="none"/>' +
      '<ellipse cx="196" cy="114" rx="30" ry="26" fill="none" stroke="#e0342b" stroke-width="4"/>' },
    board: { bg: ['#e6dccd', '#cbbca5'], body:
      '<rect x="60" y="80" width="280" height="160" rx="20" fill="#c08a52" stroke="#8f6131" stroke-width="3"/>' +
      '<circle cx="306" cy="112" r="10" fill="#e6dccd" stroke="#8f6131" stroke-width="3"/>' +
      '<path d="M90 120 q60 -6 120 4 M95 160 q70 6 150 -2 M100 200 q80 -4 170 4" stroke="#a8743f" stroke-width="2" fill="none"/>' +
      '<path d="M140 240 l10 -26 -6 -14 12 -22" stroke="#3a2412" stroke-width="3" fill="none"/>' +
      '<ellipse cx="148" cy="214" rx="34" ry="36" fill="none" stroke="#e0342b" stroke-width="4"/>' },
    box: { bg: ['#d7dbe0', '#b5bcc6'], body:
      '<path d="M80 110 L200 70 L320 110 L320 240 L200 280 L80 240 Z" fill="#c9a777" stroke="#8b6a3e" stroke-width="3"/>' +
      '<path d="M80 110 L200 150 L320 110 M200 150 L200 280" stroke="#8b6a3e" stroke-width="3" fill="none"/>' +
      '<path d="M250 170 q20 20 6 44 q-18 10 -30 -8" fill="#a98656" stroke="#6e5230" stroke-width="2"/>' +
      '<ellipse cx="248" cy="192" rx="42" ry="38" fill="none" stroke="#e0342b" stroke-width="4"/>' },
    tumbler: { bg: ['#d3d8de', '#aeb6bf'], body:
      '<path d="M150 70 h100 l-10 200 h-80 z" fill="#d7dde2" stroke="#8d969e" stroke-width="3"/>' +
      '<rect x="142" y="56" width="116" height="24" rx="8" fill="#3f4a55"/>' +
      '<path d="M186 150 q8 6 2 14 q-6 6 0 12" stroke="#5b646c" stroke-width="2.5" fill="none"/>' +
      '<ellipse cx="188" cy="164" rx="26" ry="28" fill="none" stroke="#e0342b" stroke-width="4"/>' },
    label: { bg: ['#e3e5e8', '#c4c8ce'], body:
      '<rect x="80" y="90" width="240" height="150" rx="10" fill="#fff" stroke="#9aa1a9" stroke-width="2"/>' +
      '<rect x="100" y="110" width="120" height="12" rx="3" fill="#59616b"/>' +
      '<rect x="100" y="134" width="180" height="8" rx="3" fill="#9aa1a9"/><rect x="100" y="150" width="160" height="8" rx="3" fill="#9aa1a9"/>' +
      '<text x="100" y="190" font-family="monospace" font-size="17" fill="#2b3036">LOT 2611-B07</text>' +
      '<g fill="#2b3036"><rect x="100" y="202" width="3" height="24"/><rect x="106" y="202" width="1.5" height="24"/><rect x="110" y="202" width="4" height="24"/><rect x="117" y="202" width="2" height="24"/><rect x="122" y="202" width="3" height="24"/><rect x="128" y="202" width="1.5" height="24"/><rect x="133" y="202" width="4" height="24"/><rect x="140" y="202" width="2" height="24"/><rect x="145" y="202" width="3" height="24"/></g>' +
      '<ellipse cx="160" cy="184" rx="70" ry="22" fill="none" stroke="#e0342b" stroke-width="4"/>' }
  };

  function artUrl(key) {
    const a = ART[key] || ART.label;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a.bg[0] + '"/><stop offset="1" stop-color="' + a.bg[1] + '"/></linearGradient></defs>' +
      '<rect width="400" height="320" fill="url(#g)"/>' + a.body + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function seed(now) {
    const devices = [
      { id: 'dv1', name: '1공장 검수실 태블릿', place: '제조 현장', token: 'qc7k3p', active: true, createdAt: now - 60 * DAY },
      { id: 'dv2', name: '물류센터 출고 PC', place: '물류처', token: 'lg4m8w', active: true, createdAt: now - 60 * DAY },
      { id: 'dv3', name: '2공장 포장 라인 태블릿', place: '제조 현장', token: 'pk2r9t', active: true, createdAt: now - 20 * DAY }
    ];
    const csAccounts = [
      { id: 'ca1', loginId: 'cs_team_a', vendor: '외주 CS A사', active: true, createdAt: now - 90 * DAY },
      { id: 'ca0', loginId: 'cs_old_01', vendor: '이전 외주 CS', active: false, createdAt: now - 400 * DAY, revokedAt: now - 92 * DAY }
    ];

    const R = [];
    let seq = 0;
    function idFor(t) {
      const d = new Date(t);
      seq += 1;
      return 'R' + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + String(seq).padStart(3, '0');
    }
    function done(base, o) {
      const created = now - base;
      const ans = created + (o.answerAfter || 6 * MIN);
      const dev = o.deviceId;
      const r = Object.assign({
        id: idFor(created), createdAt: created, csAccountId: 'ca1', deviceId: dev, photos: [],
        seenAt: created + 400, status: 'done', ack: { at: ans - 30 * 1000, deviceId: dev },
        result: { code: o.code, memo: o.memo || '', at: ans, deviceId: dev }, completedAt: ans,
        escalatedAt: null, corrections: [], purgedAt: null
      }, o.fields);
      r.events = [
        { at: created, text: 'CS 등록 · ' + r.author },
        { at: created + 400, text: '현장 화면 도착', deviceId: dev },
        { at: ans, text: '회신: ' + resultLabel(r.type, o.code) + (o.memo ? ' · ' + o.memo : ''), deviceId: dev }
      ];
      if (o.escalate) {
        r.escalatedAt = created + 30 * 1000; r.adminSeen = true;
        r.events.splice(2, 0, { at: r.escalatedAt, text: '기준 시간 넘김 · 현장 다시 알림, 관리자 경고' });
      }
      if (o.correct) {
        const c = o.correct;
        r.corrections.push({ at: ans + c.after, from: o.code, to: c.code, memo: c.memo, deviceId: dev });
        r.result = { code: c.code, memo: c.memo, at: ans + c.after, deviceId: dev };
        r.events.push({ at: ans + c.after, text: '정정: ' + resultLabel(r.type, o.code) + ' → ' + resultLabel(r.type, c.code) + ' · ' + c.memo, deviceId: dev });
      }
      R.push(r);
      return r;
    }

    // 30일 넘은 완료 건 — 이미 정리됨
    const old1 = done(41 * DAY, { deviceId: 'dv2', code: 'shipped', memo: '어제 오후 출고, 내일 도착 예정',
      fields: { type: 'shipping', author: '박지훈', customer: { name: '윤미경', phone: '010-0000-4417' }, orderNo: '20261022-0031', waybill: '6402-1187-3391', waybillDate: dayStr(now - 42 * DAY), promisedDate: dayStr(now - 40 * DAY), question: '안내받은 날짜가 지났는데 아직 못 받았다고 하십니다.' } });
    const old2 = done(36 * DAY, { deviceId: 'dv1', code: 'defect', memo: '뚜껑 패킹 불량 맞음, 새 제품 발송',
      fields: { type: 'defect', author: '이하은', title: '밀폐용기 뚜껑 물샘', symptom: '뚜껑을 닫아도 물이 샌다고 하십니다. 패킹이 들떠 있음.', photos: ['svg:lid'] } });
    for (const r of [old1, old2]) { purge(r, r.completedAt + 30 * DAY); }

    // 정리 직전(완료 22~28일) — "시간 앞당기기"로 정리되는 건
    done(28 * DAY, { deviceId: 'dv2', code: 'delay', memo: '원목 자재 입고 지연, 금요일 출고 예정',
      fields: { type: 'shipping', author: '김서연', customer: { name: '오세진', phone: '010-0000-2381' }, orderNo: '20261105-0118', waybill: '', waybillDate: '', promisedDate: dayStr(now - 26 * DAY), question: '주문 후 일주일째 운송장이 안 나왔다고 문의 주셨어요.' } });
    done(25 * DAY + 3 * HOUR, { deviceId: 'dv1', code: 'normal', memo: '건조 후 사용 시 정상, 사용 안내문 링크 전달 부탁드려요',
      fields: { type: 'defect', author: '정민재', title: '원목 도마 표면 갈라짐', symptom: '세척 후 하루 말렸더니 모서리 쪽이 갈라졌다고 하십니다.', photos: ['svg:board'] } });
    done(23 * DAY, { deviceId: 'dv2', code: 'shipped', memo: '오전 출고 완료',
      fields: { type: 'shipping', author: '이하은', customer: { name: '장동훈', phone: '010-0000-7720' }, orderNo: '20261109-0042', waybill: '6402-1190-5528', waybillDate: dayStr(now - 23 * DAY), promisedDate: dayStr(now - 21 * DAY), question: '운송장 조회가 안 된다고 하십니다.' } });

    // 최근 건
    done(9 * DAY, { deviceId: 'dv1', code: 'defect', memo: '같은 LOT 3건째, 교환 발송하고 라인 점검 요청함', escalate: true, answerAfter: 14 * MIN,
      fields: { type: 'defect', author: '김서연', title: '텀블러 보온 안 됨', symptom: '뜨거운 물을 넣어도 한 시간이면 식는다고 하십니다. 제조번호 사진 같이 보냅니다.', photos: ['svg:tumbler', 'svg:label'] } });
    done(6 * DAY, { deviceId: 'dv2', code: 'today', memo: '오후 4시 마감 전 출고',
      fields: { type: 'shipping', author: '박지훈', customer: { name: '서은비', phone: '010-0000-3054' }, orderNo: '20261127-0207', waybill: '', waybillDate: '', promisedDate: dayStr(now - 5 * DAY), question: '선물용이라 주말 전에 받을 수 있는지 물어보셨어요.' } });
    done(3 * DAY, { deviceId: 'dv1', code: 'normal', memo: '', correct: { after: 20 * MIN, code: 'return', memo: '사진만으로 판단 어려움, 회수 요청' },
      fields: { type: 'defect', author: '정민재', title: '수납함 박스 찌그러짐', symptom: '받았을 때 박스 모서리가 눌려 있었고 안쪽 프레임도 휘었다고 하십니다.', photos: ['svg:box'] } });
    done(1 * DAY + 2 * HOUR, { deviceId: 'dv2', code: 'shipped', memo: '어제 출고, 오늘 도착 예정',
      fields: { type: 'shipping', author: '이하은', customer: { name: '임재현', phone: '010-0000-9183' }, orderNo: '20261201-0015', waybill: '6402-1214-0076', waybillDate: dayStr(now - 1 * DAY), promisedDate: dayStr(now), question: '오늘 받을 수 있는지 확인 부탁드립니다.' } });
    done(3 * HOUR, { deviceId: 'dv1', code: 'defect', memo: '코팅 벗겨짐 확인, 교환 발송', answerAfter: 4 * MIN,
      fields: { type: 'defect', author: '김서연', title: '냄비받침 코팅 벗겨짐', symptom: '두 번 썼는데 가장자리 코팅이 일어났다고 하십니다.', photos: ['svg:label'] } });

    R.sort((a, b) => b.createdAt - a.createdAt);

    return {
      v: 1, clockOffset: 0, seq: seq, rev: 1,
      settings: { timeoutSec: 30, retentionDays: 30 },
      devices: devices, csAccounts: csAccounts, requests: R,
      notices: []
    };
  }

  function purge(r, at) {
    if (r.customer) r.customer = null;
    r.purgedAt = at;
    r.events.push({ at: at, text: '완료 30일 지나 고객 성함·연락처 삭제 (정리됨)' });
  }

  function resultLabel(type, code) {
    const t = TYPES[type];
    const f = t && t.results.find((x) => x.code === code);
    return f ? f.label : code;
  }

  function dayStr(t) {
    const d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* 예시 요청(현장 한 탭만 열었을 때 시험용) */
  const SAMPLES = [
    { type: 'defect', author: '박지훈', title: '밀폐용기 뚜껑 금 감', symptom: '처음 열 때부터 뚜껑 가운데 금이 가 있었다고 하십니다. 사진 두 장 보냅니다.', photos: ['svg:lid', 'svg:label'] },
    { type: 'shipping', author: '이하은', customer: { name: '강수아', phone: '010-0000-5562' }, orderNo: '20261202-0093', waybill: '6402-1216-4410', waybillDate: '', promisedDate: '', question: '모레 이사라 그 전에 받을 수 있는지 궁금해하십니다.' },
    { type: 'defect', author: '정민재', title: '도마 손잡이 구멍 쪽 갈라짐', symptom: '구멍 주변에 잔금이 보인다고 하십니다.', photos: ['svg:board'] }
  ];

  window.DATA = { TYPES, MIN, HOUR, DAY, seed, purge, resultLabel, dayStr, artUrl, SAMPLES };
})();
