/* 금액 · 단가 · 견적 설정 객체 (CONTRACT 공통 규칙). 띠 · 제안 요약 · 숫자판 · 계산기 · 견적표 숫자는 모두 여기서 계산한다.
   대표 확인 전 값은 null 로 둔다. 화면에는 "미팅에서 확정" 또는 해당 문장을 뺀다. */
var CONFIG = {
  priceDate: '2026-12-04',
  usdPerGb: 0.015,              // 일반 등급 · GB · 월
  coldUsdPerGb: 0.01,           // 저렴한 보관 등급 · GB · 월
  retrievalUsdPerGb: 0.01,      // 저렴한 등급 꺼내기 · GB
  egressUsdPerGb: 0,            // 내려받기 전송비
  compareEgressUsdPerGb: 0.09,  // 비교용 일반 저장소 전송비 (이름 쓰지 않음)
  krwPerUsd: 1400,              // 환율 가정
  gbPerTb: 1024,
  capacityTb: 50,
  build: { krw: 3000000, vatExcluded: true, weeks: 4, freeFixWeeks: 2, generalPages: null },
  experience: { storageTb: null, monthlyKrw: null },
  maintenanceKrw: null,
  // 비용 화면의 "이번 달" 예시 값 (모두 "예시" 꼬리표)
  sample: { usedTb: 3.2, downloadTb: 1.4, growthTbPerMonth: 0.4, coldTbAt50: 20, dupCount: 120, dupGb: 2.4, budgetKrw: 100000, warnAt: 0.8 },
  migrationMbps: [100, 1000]
};

var Money = {
  won: function (krw) {
    krw = Math.round(krw);
    if (krw <= 0) return '0원';
    if (krw >= 1000000) return '약 ' + Math.round(krw / 10000).toLocaleString('ko-KR') + '만 원';
    if (krw >= 10000) {
      var man = Math.floor(krw / 10000), cheon = Math.round((krw % 10000) / 1000);
      if (cheon === 10) { man += 1; cheon = 0; }
      return '약 ' + man + '만' + (cheon ? ' ' + cheon + '천' : '') + ' 원';
    }
    return '약 ' + (Math.round(krw / 100) * 100).toLocaleString('ko-KR') + '원';
  },
  plainWon: function (krw) { return Math.round(krw).toLocaleString('ko-KR') + '원'; },
  usd: function (v) { return '(' + (Math.round(v * 100) / 100).toLocaleString('en-US') + '달러)'; },
  storageUsd: function (tb, coldPct) {
    var gb = tb * CONFIG.gbPerTb, c = coldPct / 100;
    return gb * ((1 - c) * CONFIG.usdPerGb + c * CONFIG.coldUsdPerGb);
  },
  retrievalUsd: function (dlTb, coldPct) { return dlTb * CONFIG.gbPerTb * (coldPct / 100) * CONFIG.retrievalUsdPerGb; },
  egressUsd: function (dlTb) { return dlTb * CONFIG.gbPerTb * CONFIG.egressUsdPerGb; },
  compareUsd: function (dlTb) { return dlTb * CONFIG.gbPerTb * CONFIG.compareEgressUsdPerGb; },
  days: function (tb, mbps) { return Math.round(tb * Math.pow(1024, 4) * 8 / (mbps * 1e6) / 86400); },
  krw: function (usd) { return usd * CONFIG.krwPerUsd; },
  // 띠 · 제안 요약 · 숫자판 첫 줄의 50TB 답
  answerUsd: function () { return Money.storageUsd(CONFIG.capacityTb, 0); },
  answerKrw: function () { return Money.krw(Money.answerUsd()); },
  monthUsd: function () { return Money.storageUsd(CONFIG.sample.usedTb, 0); },
  fmtTb: function (tb) { return (Math.round(tb * 10) / 10).toLocaleString('ko-KR') + 'TB'; },
  runway: function (tb) {
    var left = CONFIG.capacityTb - tb;
    if (left < 0) return '이미 50TB를 넘음';
    if (left === 0) return '지금 50TB';
    var months = Math.ceil(left / CONFIG.sample.growthTbPerMonth), y = Math.floor(months / 12), m = months % 12;
    return '약 ' + (y ? y + '년' + (m ? ' ' : '') : '') + (m ? m + '개월' : '');
  }
};
