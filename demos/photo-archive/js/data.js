/* 예시 데이터: 카테고리, 사진 메타데이터, 촬영 요청서. 모두 지어낸 내용이다. */
(function () {
  'use strict';

  var CATEGORIES = [
    { id: 'landscape', name: '풍경', en: 'Landscape', desc: '산, 바다, 들판', scenes: ['mountains', 'sea', 'dunes'], cover: 3 },
    { id: 'city', name: '도시·건축', en: 'City', desc: '야경, 건물, 공간', scenes: ['city', 'architecture'], cover: 1 },
    { id: 'event', name: '행사·현장', en: 'Event', desc: '공연, 시상식, 강연', scenes: ['event'], cover: 0 },
    { id: 'people', name: '인물', en: 'People', desc: '프로필, 현장 인물', scenes: ['portrait'], cover: 1 },
    { id: 'nature', name: '자연·계절', en: 'Season', desc: '숲, 꽃, 계절 풍경', scenes: ['forest', 'flowers'], cover: 2 },
    { id: 'object', name: '사물·제품', en: 'Object', desc: '정물, 제품, 소품', scenes: ['stilllife'], cover: 0 }
  ];

  var SCENE_TEXT = {
    mountains: { titles: ['능선 너머로 해가 걸린 산', '겹겹이 이어진 산줄기', '호수에 비친 먼 산', '구름이 걸린 봉우리'], kw: ['산', '능선', '자연', '하늘'], places: ['강원 설악 일대', '지리산 노고단', '덕유산 향적봉', '소백산 비로봉'] },
    sea: { titles: ['수평선 위 해넘이', '잔잔한 바다와 섬', '물결에 부서지는 햇빛', '바닷가 아침'], kw: ['바다', '수평선', '해안', '하늘'], places: ['강원 동해안', '제주 서쪽 해안', '남해 섬마을', '부산 해안 산책로'] },
    dunes: { titles: ['완만하게 이어진 언덕', '들판 위로 지나는 바람', '계단식 논과 언덕', '구릉지 풍경'], kw: ['들판', '언덕', '농촌', '자연'], places: ['전남 보성', '경북 청송', '충남 서산', '전북 고창'] },
    city: { titles: ['강 건너 도심 불빛', '퇴근길 빌딩 숲', '높은 곳에서 본 도시', '창문마다 켜진 불'], kw: ['도시', '야경', '빌딩', '스카이라인'], places: ['서울 도심', '부산 해운대 일대', '인천 송도', '대전 둔산'] },
    architecture: { titles: ['반복되는 창의 리듬', '곡면 벽에 떨어진 빛', '오후 햇살 아래 건물 외벽', '그림자가 만든 선'], kw: ['건축', '건물', '외벽', '패턴', '디자인'], places: ['본관 외벽', '신관 로비', '연구동 중정', '문화관 진입로'] },
    event: { titles: ['연말 행사 무대', '시상식 객석', '기조 강연 현장', '개막 공연 조명'], kw: ['행사', '무대', '조명', '현장', '관객'], places: ['대강당', '컨벤션홀 A', '야외 공연장', '세미나실 2'] },
    portrait: { titles: ['창가에 선 인물', '역광 속 옆모습', '대표 프로필 촬영', '인터뷰 현장 인물'], kw: ['인물', '프로필', '실루엣', '사람'], places: ['스튜디오 1', '본관 회의실', '옥상 정원', '야외 광장'] },
    forest: { titles: ['안개 낀 침엽수림', '빛이 스며드는 숲', '숲길 사이로 든 햇살', '나무가 겹친 숲'], kw: ['숲', '나무', '자연', '산책'], places: ['국립수목원 인근', '오대산 숲길', '한라산 둘레길', '광릉 숲'] },
    flowers: { titles: ['햇살 아래 핀 꽃', '꽃밭 근접 촬영', '바람에 흔들리는 꽃', '정원의 오후'], kw: ['꽃', '식물', '정원', '근접'], places: ['사옥 정원', '시민 공원 화단', '온실 정원', '야생화 단지'] },
    stilllife: { titles: ['테이블 위 소품', '창가 정물', '제품 연출 컷', '기념품 촬영'], kw: ['정물', '소품', '제품', '연출'], places: ['스튜디오 2', '홍보팀 촬영실', '스튜디오 1', '전시 준비실'] }
  };

  var PHOTOGRAPHERS = ['홍보팀 박지윤', '홍보팀 이도현', '외부 작가 정하람', '외부 작가 최서윤', '디자인팀 김민재'];
  var USAGE = ['외부 공개 가능', '외부 공개 가능', '외부 공개 가능', '출처 표기 필요', '내부 전용'];
  var RATIOS = [
    { r: 3 / 2, o: 'landscape' }, { r: 3 / 2, o: 'landscape' }, { r: 16 / 9, o: 'landscape' }, { r: 4 / 3, o: 'landscape' },
    { r: 2 / 3, o: 'portrait' }, { r: 4 / 5, o: 'portrait' }, { r: 1, o: 'square' }
  ];
  var SEASON = ['봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울', '겨울', '겨울'];

  function build() {
    var r = Art.rng(20261203);
    var list = [];
    var total = 108;
    for (var i = 0; i < total; i++) {
      var cat = CATEGORIES[i % CATEGORIES.length];
      var scene = cat.scenes[Math.floor(r() * cat.scenes.length)];
      if (i < CATEGORIES.length) scene = cat.scenes[cat.cover % cat.scenes.length] || cat.scenes[0];
      var seed = 1000 + i * 7919;
      var pl = Art.plan(scene, seed);
      var t = SCENE_TEXT[scene];
      var ratio = RATIOS[Math.floor(r() * RATIOS.length)];
      if (scene === 'portrait' && r() < 0.7) ratio = RATIOS[4 + Math.floor(r() * 2)];
      var year = 2019 + Math.floor(r() * 8);
      var month = year === 2026 ? 1 + Math.floor(r() * 11) : 1 + Math.floor(r() * 12);
      var day = 1 + Math.floor(r() * 27);
      var date = year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      var longSide = [6000, 6000, 7008, 8192, 5472][Math.floor(r() * 5)];
      var W = ratio.r >= 1 ? longSide : Math.round(longSide * ratio.r);
      var H = ratio.r >= 1 ? Math.round(longSide / ratio.r) : longSide;
      var mp = (W * H) / 1e6;
      var place = t.places[Math.floor(r() * t.places.length)];
      var title = t.titles[Math.floor(r() * t.titles.length)];
      var kw = t.kw.slice();
      kw.push(pl.name);
      kw.push(SEASON[month - 1]);
      kw.push(place.split(' ')[0]);
      if (pl.light === 'dark') kw.push('어두운');
      kw.push(ratio.o === 'landscape' ? '가로' : ratio.o === 'portrait' ? '세로' : '정사각');
      kw = kw.filter(function (v, idx) { return kw.indexOf(v) === idx; });
      list.push({
        id: 'P' + String(24001 + i * 37),
        scene: scene,
        seed: seed,
        cat: cat.id,
        title: title,
        place: place,
        date: date,
        year: year,
        ratio: ratio.r,
        orient: ratio.o,
        tone: pl.tone,
        light: pl.light,
        base: pl.base,
        mood: pl.name,
        w: W, h: H,
        sizeMB: Math.round(mp * range(r, 0.42, 0.58) * 10) / 10,
        by: PHOTOGRAPHERS[Math.floor(r() * PHOTOGRAPHERS.length)],
        usage: USAGE[Math.floor(r() * USAGE.length)],
        keywords: kw,
        views: Math.floor(40 + r() * 1800),
        downloads: Math.floor(r() * 320),
        added: date
      });
    }
    list.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    return list;
  }
  function range(r, a, b) { return a + (b - a) * r(); }

  var PURPOSES = ['행사 기록', '홍보물 제작', '보도자료', '홈페이지 게시', '내부 기록', '기타'];
  var STATUSES = [
    { id: 'new', name: '접수' },
    { id: 'review', name: '검토 중' },
    { id: 'scheduled', name: '일정 확정' },
    { id: 'done', name: '촬영 완료' },
    { id: 'rejected', name: '반려' }
  ];
  var SHOOT_TYPES = ['행사 스케치', '인물 프로필', '단체 사진', '공간·건물', '제품·소품', '항공·전경'];

  function seedRequests() {
    var rows = [
      ['2026-12-01', '2026-12-11', '14:00', '대강당', '행사 기록', 120, ['행사 스케치', '단체 사진'], '김수빈', '대외협력팀', 'scheduled', '시상 순서대로 수상자 단독 컷 꼭 필요합니다.'],
      ['2026-12-01', '2026-12-09', '10:30', '스튜디오 1', '홈페이지 게시', 24, ['인물 프로필'], '이준호', '인사팀', 'review', '신규 입사자 8명, 1인당 3컷.'],
      ['2026-12-02', '2026-12-15', '09:00', '본관 외부 전경', '홍보물 제작', 40, ['공간·건물', '항공·전경'], '박서연', '홍보팀', 'new', '맑은 날 오전 희망. 날씨 나쁘면 다음 주로.'],
      ['2026-12-02', '2026-12-05', '16:00', '세미나실 2', '내부 기록', 30, ['행사 스케치'], '정민우', '연구기획팀', 'done', ''],
      ['2026-12-02', '2026-12-18', '13:00', '전시 준비실', '홍보물 제작', 60, ['제품·소품'], '최유나', '디자인팀', 'new', '흰 배경 누끼용 컷 위주.'],
      ['2026-12-03', '2026-12-12', '18:30', '컨벤션홀 A', '보도자료', 80, ['행사 스케치', '인물 프로필'], '한지훈', '대외협력팀', 'review', '보도자료 배포가 당일 밤이라 20컷은 당일 전달 필요.'],
      ['2026-12-03', '2026-12-20', '11:00', '야외 광장', '행사 기록', 150, ['행사 스케치', '단체 사진', '항공·전경'], '오세린', '총무팀', 'new', ''],
      ['2026-11-27', '2026-12-02', '15:00', '본관 회의실', '내부 기록', 15, ['단체 사진'], '윤도경', '경영지원팀', 'done', ''],
      ['2026-11-26', '2026-12-04', '10:00', '연구동 중정', '홈페이지 게시', 36, ['공간·건물'], '서다은', '홍보팀', 'done', '리뉴얼 홈페이지 메인 배너 후보.'],
      ['2026-11-25', '2026-12-08', '19:00', '외부 행사장', '기타', 200, ['행사 스케치'], '강태윤', '영업팀', 'rejected', '외부 행사장은 대행사 촬영으로 진행하기로 함.'],
      ['2026-11-28', '2026-12-10', '14:30', '스튜디오 2', '홍보물 제작', 45, ['제품·소품', '인물 프로필'], '임하늘', '마케팅팀', 'scheduled', ''],
      ['2026-11-29', '2026-12-16', '09:30', '대강당', '행사 기록', 100, ['행사 스케치', '단체 사진'], '조은채', '교육팀', 'review', '수료식. 단체 사진 반별 6장.']
    ];
    return rows.map(function (x, i) {
      return {
        id: 'REQ-' + x[0].slice(2, 4) + x[0].slice(5, 7) + '-' + String(31 + i).padStart(3, '0'),
        createdAt: x[0], date: x[1], time: x[2], place: x[3], purpose: x[4], cuts: x[5], types: x[6],
        manager: x[7], dept: x[8], status: x[9], note: x[10]
      };
    });
  }

  /* 저장소 예시 수치(데모용). 실제 서비스에서는 저장소 사용량 API에서 읽는다. */
  var STORAGE_BASE = { originalsTB: 18.42, previewsTB: 0.57, photos: 1486200, monthlyGrowthTB: 0.85 };

  window.DATA = {
    CATEGORIES: CATEGORIES, SCENE_TEXT: SCENE_TEXT, PURPOSES: PURPOSES, STATUSES: STATUSES, SHOOT_TYPES: SHOOT_TYPES,
    STORAGE_BASE: STORAGE_BASE, buildPhotos: build, seedRequests: seedRequests
  };
})();
