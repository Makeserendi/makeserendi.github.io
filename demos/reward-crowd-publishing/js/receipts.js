/* 예시 영수증 그리기 + 이미지 지문(지각 해시).
   예시 영수증은 브라우저에서 캔버스로 그린 실제 이미지다. 지문은 그 픽셀에서 계산한다(파일 이름 · 메타데이터를 보지 않는다).
   두 지문의 다른 비트 수 = 지문 거리. 10 이하 = 같은 영수증(차단), 11~18 = 비슷함(검수 화면에 표시). */
(function () {
  'use strict';
  const W = 300, H = 460;

  // 판독 결과로 쓰는 값(AI 판독(데모)는 예시 이미지에 그린 값을 그대로 돌려준다)
  const TPL = {
    A: { store: '모퉁이 커피', at: '2026-11-28 08:42', items: [['아메리카노', 2, 4500], ['스콘', 1, 3000]], approval: '30418827', style: 'bar-top' },
    B: { store: '밀가루 공방', at: '2026-11-30 17:05', items: [['식빵', 1, 4800], ['크림빵', 2, 1600]], approval: '51190342', style: 'double' },
    Y: { store: '책방 오늘', at: '2026-12-03 19:12', items: [['소설', 1, 16000], ['엽서 세트', 1, 7500]], approval: '77203516', style: 'logo' },
    C: { store: '골목 분식', at: '2026-11-26 12:31', items: [['떡볶이', 2, 4000], ['김밥', 1, 3000]], approval: '42008871', style: 'stripe' },
    D: { store: '동네 약국', at: '2026-11-29 10:14', items: [['감기약', 1, 9000], ['파스', 2, 3000]], approval: '63371025', style: 'box' },
    D2: { store: '동네 약국', at: '2026-12-02 18:40', items: [['비타민', 1, 12000], ['밴드', 1, 2500]], approval: '63399410', style: 'box' },
    E: { store: '꽃집 바람', at: '2026-12-01 15:22', items: [['꽃다발', 1, 18000]], approval: '18855230', style: 'side' }
  };
  Object.keys(TPL).forEach(k => { const t = TPL[k]; t.total = t.items.reduce((s, it) => s + it[1] * it[2], 0); });

  const won = n => n.toLocaleString('ko-KR');

  function line(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
  function text(ctx, s, x, y, size, color, align, weight) {
    ctx.fillStyle = color; ctx.textAlign = align || 'left';
    ctx.font = (weight || 400) + ' ' + size + 'px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText(s, x, y);
  }

  // 종이 한 장 (영수증)
  function drawPaper(ctx, t) {
    const ink = '#1d1d1f', soft = '#6b6b70';
    line(ctx, 0, 0, W, H, '#fbfaf6');
    let y = 40;
    if (t.style === 'bar-top') { line(ctx, 0, 0, W, 70, ink); text(ctx, t.store, W / 2, 45, 24, '#fff', 'center', 700); y = 100; }
    if (t.style === 'double') { text(ctx, t.store, W / 2, 50, 26, ink, 'center', 700); line(ctx, 20, 66, W - 40, 3, ink); line(ctx, 20, 73, W - 40, 3, ink); y = 105; }
    if (t.style === 'logo') { ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(60, 62, 42, 0, Math.PI * 2); ctx.fill(); text(ctx, '책', 60, 72, 30, '#fff', 'center', 700); text(ctx, t.store, 118, 70, 24, ink, 'left', 700); y = 130; }
    if (t.style === 'stripe') { text(ctx, t.store, 20, 48, 24, ink, 'left', 700); line(ctx, 0, 210, W, 46, ink); text(ctx, '오늘도 감사합니다', W / 2, 240, 16, '#fff', 'center', 500); y = 80; }
    if (t.style === 'box') { text(ctx, t.store, W / 2, 46, 24, ink, 'center', 700); y = 78; }
    if (t.style === 'side') { line(ctx, 0, 0, 46, H, ink); text(ctx, t.store, 66, 50, 24, ink, 'left', 700); y = 84; }
    const x0 = t.style === 'side' ? 66 : 20;
    text(ctx, '사업자 000-00-00000 (예시)', x0, y, 13, soft); y += 22;
    text(ctx, t.at, x0, y, 14, ink); y += 26;
    if (t.style === 'stripe' && y < 270 && y + 70 > 210) y = 280;
    t.items.forEach(it => {
      text(ctx, it[0] + ' × ' + it[1], x0, y, 15, ink);
      text(ctx, won(it[1] * it[2]), W - 20, y, 15, ink, 'right'); y += 24;
    });
    y += 6; line(ctx, x0, y, W - 20 - x0, 1, soft); y += 26;
    text(ctx, '합계', x0, y, 18, ink, 'left', 700); text(ctx, won(t.total) + '원', W - 20, y, 18, ink, 'right', 700); y += 28;
    text(ctx, '승인번호 ' + t.approval, x0, y, 14, ink); y += 22;
    text(ctx, '카드 ****-****-****-1234', x0, y, 13, soft);
    if (t.style === 'box') { line(ctx, 20, 350, W - 40, 90, ink); text(ctx, '처방전 없이 사는 약', W / 2, 402, 15, '#fff', 'center', 500); }
    if (t.style === 'bar-top') { for (let i = 0; i < 46; i++) line(ctx, 40 + i * 5, 392, (i * 7) % 3 + 1, 46, ink); }
    if (t.style === 'logo') { line(ctx, W - 120, 300, 100, 120, ink); text(ctx, '도서', W - 70, 352, 22, '#fff', 'center', 700); text(ctx, '정가제', W - 70, 380, 16, '#fff', 'center', 500); }
    if (t.style === 'double') { line(ctx, W - 96, H - 104, 76, 76, ink); line(ctx, W - 84, H - 92, 52, 52, '#fbfaf6'); line(ctx, W - 72, H - 80, 28, 28, ink); }
  }

  // 카드 매출전표 (같은 거래를 다른 종이로 찍은 사진: 모양은 전혀 다르지만 판독 값이 같다)
  function drawSlip(ctx, t) {
    line(ctx, 0, 0, W, H, '#3b3f47');
    ctx.save(); ctx.translate(26, 120); ctx.rotate(-0.04);
    line(ctx, 0, 0, 250, 250, '#f2f2ee');
    line(ctx, 0, 0, 250, 36, '#9aa0a8');
    text(ctx, '카드 매출전표', 125, 25, 16, '#111', 'center', 700);
    let y = 64;
    [['가맹점', t.store], ['거래일시', t.at], ['승인번호', t.approval], ['금액', won(t.total) + '원']].forEach(r => {
      text(ctx, r[0], 14, y, 13, '#555'); text(ctx, r[1], 236, y, 14, '#111', 'right', 700); y += 30;
    });
    text(ctx, '서명', 14, y + 18, 12, '#555'); line(ctx, 50, y + 22, 180, 1, '#555');
    ctx.restore();
  }

  // 사진처럼 놓기. scan = 반듯하게 / reshot = 다시 찍은 사진(각도 · 밝기 · 잘림이 다름) / far = 멀리서 비스듬히
  function render(id, variant) {
    const t = TPL[id];
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    if (variant === 'slip') { drawSlip(ctx, t); return c; }
    const paper = document.createElement('canvas'); paper.width = W; paper.height = H;
    drawPaper(paper.getContext('2d'), t);
    const place = (bg, dx, dy, rot, sc, filter) => {
      line(ctx, 0, 0, W, H, bg);
      ctx.save(); if (filter) ctx.filter = filter;
      ctx.translate(W / 2 + dx, H / 2 + dy); ctx.rotate(rot); ctx.scale(sc, sc);
      ctx.drawImage(paper, -W / 2, -H / 2); ctx.restore();
    };
    if (variant === 'reshot') place('#d3c8b4', 5, -4, -0.03, 0.9, 'brightness(1.08) contrast(0.94)');
    else if (variant === 'far') place('#bdb2a0', 16, 22, 0.1, 0.74, 'brightness(0.95)');
    else place('#d9d6cf', 0, 0, 0, 0.92, '');
    return c;
  }

  // 지문(지각 해시): ① 32×32 흑백으로 줄임 ② 2차원 DCT로 낮은 주파수 8×8 만 남김
  //   ③ 가운데값보다 크면 1 → 64비트. 각도 · 밝기 · 잘림이 조금 달라도 값이 거의 같다.
  const S = 32, K = 8;
  const COS = [];
  for (let u = 0; u < K; u++) { COS.push([]); for (let x = 0; x < S; x++) COS[u].push(Math.cos((2 * x + 1) * u * Math.PI / (2 * S))); }
  function fingerprint(source) {
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, S, S);
    const px = ctx.getImageData(0, 0, S, S).data;
    const g = new Float64Array(S * S);
    for (let i = 0; i < S * S; i++) g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    const coef = [];
    for (let u = 0; u < K; u++) for (let v = 0; v < K; v++) {
      let sum = 0;
      for (let y = 0; y < S; y++) { const cy = COS[u][y]; for (let x = 0; x < S; x++) sum += g[y * S + x] * COS[v][x] * cy; }
      coef.push(sum);
    }
    const ac = coef.slice(1).sort((p, q) => p - q);
    const med = ac[Math.floor(ac.length / 2)];
    let hex = '';
    for (let i = 0; i < 64; i += 4) {
      let nib = 0;
      for (let j = 0; j < 4; j++) nib = (nib << 1) | (coef[i + j] > med ? 1 : 0);
      hex += nib.toString(16);
    }
    return hex;
  }

  function distance(a, b) {
    if (!a || !b || a.length !== b.length) return 64;
    let d = 0;
    for (let i = 0; i < a.length; i += 2) {
      let x = parseInt(a.substr(i, 2), 16) ^ parseInt(b.substr(i, 2), 16);
      while (x) { d += x & 1; x >>= 1; }
    }
    return d;
  }

  // 판독 결과(데모): 예시 이미지는 그린 값을 돌려준다. 사용자가 올린 파일은 읽지 못해 신뢰도 0 → 검수.
  function ocrOf(id) {
    const t = TPL[id];
    return t ? { store: t.store, at: t.at, total: t.total, approval: t.approval } : null;
  }

  const cache = {};
  function image(id, variant) {
    const k = id + ':' + variant;
    if (!cache[k]) { const c = render(id, variant); cache[k] = { url: c.toDataURL('image/png'), hash: fingerprint(c) }; }
    return cache[k];
  }

  // 올린 파일에서 지문 계산
  function hashFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        c.getContext('2d').drawImage(img, 0, 0, W, H);
        URL.revokeObjectURL(url);
        resolve({ hash: fingerprint(c), url: c.toDataURL('image/jpeg', 0.7) });
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽지 못했어요')); };
      img.src = url;
    });
  }

  window.Receipts = { TPL, image, fingerprint, distance, ocrOf, hashFile, BLOCK_AT: 10, SIMILAR_AT: 18 };
})();
