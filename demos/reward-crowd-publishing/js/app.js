/* 경로 · 둘러보기 · 위 띠 · 다른 탭 동기화 */
(function () {
  'use strict';
  const SV = window.Server;
  const { esc, P, chip, num, time, patch } = window.UI;
  const app = document.getElementById('app');
  let view = null; // 'bench' | 'user' | 'admin'
  let proofVisible = true, io = null;

  // ── 둘러보기 ──
  const tour = {
    step: +(sessionStorage.getItem('rcp-C-tour') || 0),
    save() { sessionStorage.setItem('rcp-C-tour', String(this.step)); },
    start() { this.go(1); },
    go(n) {
      const s = window.Bench.STEPS[n - 1];
      if (!s) return;
      this.step = n; this.save();
      if (s.admin) { if (!location.hash.startsWith('#/admin')) location.hash = '#/admin/members'; else { window.Admin.setTab('members'); App.runhead(SV.integrity()); } return; }
      if (view !== 'bench') { pendingStep = n; location.hash = '#/'; return; }
      window.Bench.update(); window.Bench.showStep(s);
    },
    next() { if (this.step < 5) this.go(this.step + 1); else this.finish(); },
    prev() { if (this.step > 1) this.go(this.step - 1); },
    finish() { this.step = 0; this.save(); pendingReview = true; if (view !== 'bench') location.hash = '#/'; else { window.Bench.update(); toReview(); } },
    stop() { this.step = 0; this.save(); if (view === 'bench') { window.Bench.update(); document.querySelectorAll('.finding.is-current').forEach(x => x.classList.remove('is-current')); } else App.runhead(SV.integrity()); }
  };
  let pendingStep = 0, pendingReview = false;
  function toReview() { pendingReview = false; const r = document.getElementById('review-map'); if (r) { r.scrollIntoView({ behavior: 'smooth', block: 'start' }); r.focus({ preventScroll: true }); } }

  // ── 위 띠 (둘러보기) · 아래 고정 띠 (정합성 식) ──
  function runhead(I) {
    band(I);
    const el = document.getElementById('runhead');
    if (!el) return;
    let h = '';
    if (tour.step) {
      const s = window.Bench.STEPS[tour.step - 1];
      h += '<div class="rh-tour" role="region" aria-label="둘러보기"><span class="rh-step"><span class="mono">' + tour.step + '/5</span> ' + esc(s.title) + '</span><span class="rh-say">' + esc(s.say) + '</span>' +
        '<span class="rh-btns"><button class="btn-inv" type="button" data-tour="prev"' + (tour.step === 1 ? ' disabled' : '') + '>이전</button><button class="btn-inv rh-next" type="button" data-tour="next">' + (tour.step === 5 ? '끝 카드 보기' : '다음 장면') + '</button><button class="btn-inv" type="button" data-tour="stop">그만 보기</button></span></div>';
    }
    patch(el, h);
    el.hidden = !h;
  }
  // 아래 고정 띠: 맨 위 정합성 식이 화면 밖으로 나가면 늘 보인다. 원장을 다시 더한 값 = 지갑 값(실제 대조)
  function band(I) {
    const el = document.getElementById('intband');
    if (!el) return;
    const show = view === 'bench' && !proofVisible && !(window.Bench.narrow && window.Bench.pane !== 'bench');
    if (show) {
      const me = SV.current() || 'm1';
      const mine = SV.recon().lines.filter(l => l.member === me);
      const ml = mine.reduce((a, l) => a + l.ledger, 0), mb = mine.reduce((a, l) => a + l.balance, 0);
      const meName = (SV.memberOf(me) || {}).name || '';
      const h = '<div class="ib" data-ok="' + I.ok + '">' +
        '<span class="ib-eq"><span class="ib-k">원장 합계</span>' + P(I.ledger) + '<span class="ib-op sym" aria-hidden="true">' + (I.ok ? '=' : '≠') + '</span><span class="ib-k">지갑 잔액</span>' + P(I.balance) + '</span>' +
        (I.ok ? chip('match') : chip('mismatch')) +
        '<span class="ib-me">' + esc(meName) + ' 원장 ' + P(ml) + ' ' + (ml === mb ? '=' : '≠') + ' 휴대폰 ' + P(mb) + '</span>' +
        '<span class="ib-f">중복 처리 ' + num(I.dupApplied, '건') + '</span><span class="ib-f">막은 중복 ' + num(I.dupBlocked, '건') + '</span><span class="ib-f">확인 중 ' + num(I.pendingCount, '건') + '</span>' +
        '<button class="btn btn-secondary ib-top" type="button" data-band="top" title="맨 위 시험대로"><span class="sym" aria-hidden="true">▲</span>시험대</button></div>';
      patch(el, h);
    }
    el.hidden = !show;
    document.body.classList.toggle('has-band', show);
  }

  // ── 경로 ──
  function unmountAll() { if (view === 'bench') window.Bench.unmount(); if (view === 'admin') window.Admin.unmount(); if (io) { io.disconnect(); io = null; } view = null; }
  function route() {
    const hash = location.hash || '#/';
    if (!hash.startsWith('#/')) { // 쪽 안 이동(#review-map 등)
      if (view !== 'bench') { unmountAll(); mountBench(); }
      const t = document.getElementById(hash.slice(1)); if (t) t.scrollIntoView({ block: 'start' });
      return;
    }
    const parts = hash.slice(2).split('/');
    document.body.setAttribute('data-route', parts[0] || 'bench');
    if (parts[0] === 'admin') { unmountAll(); view = 'admin'; app.className = 'v-admin'; window.Admin.mount(app, parts[1] || (tour.step === 5 ? 'members' : 'dashboard')); runhead(SV.integrity()); document.title = '관리자 · 정합성 시험대(시제품)'; window.scrollTo(0, 0); return; }
    if (parts[0] === 'u' || parts[0] === 'pay') {
      unmountAll(); view = 'user'; app.className = 'v-user';
      const r = parts[0] === 'pay' ? 'pay/' + (parts[1] || '') : (parts.slice(1).join('/') || 'wallet');
      app.innerHTML = '<div class="u-standalone" data-scale="user"><p class="u-note" data-testid="prototype-note"><b>화면은 귀사 프로토타입에 맞춥니다.</b> 흐름만 보여 드리는 사용자 화면입니다. <a href="#/">정합성 보고서(시험대)로</a></p><div class="phone u-full" data-scale="user" data-testid="pane-user" aria-label="사용자 화면"></div></div>';
      window.Phone.mount(app.querySelector('.phone'), { standalone: true, route: r });
      runhead(SV.integrity()); document.title = '사용자 화면 · 정합성 시험대(시제품)'; window.scrollTo(0, 0);
      return;
    }
    unmountAll(); mountBench();
  }
  function mountBench() {
    view = 'bench'; app.className = 'v-bench';
    document.body.setAttribute('data-route', 'bench');
    window.Bench.mount(app);
    document.title = '정합성 시험대 · 리워드 · 크라우드 출판 (제안용 시제품)';
    const proof = document.getElementById('b-proof');
    if ('IntersectionObserver' in window && proof) {
      proofVisible = true;
      io = new IntersectionObserver(es => { proofVisible = es[0].isIntersecting; runhead(SV.integrity()); }, { rootMargin: '-60px 0px 0px 0px' });
      io.observe(proof);
    }
    if (pendingStep) { const n = pendingStep; pendingStep = 0; setTimeout(() => tour.go(n), 50); }
    else if (tour.step && tour.step < 5) setTimeout(() => window.Bench.showStep(window.Bench.STEPS[tour.step - 1]), 50);
    if (pendingReview) setTimeout(toReview, 80);
  }

  // ── 버튼 (띠) ──
  document.addEventListener('click', e => {
    if (e.target.closest('[data-band="top"]')) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const t = e.target.closest('[data-tour]');
    if (t) { const a = t.getAttribute('data-tour'); if (a === 'next') tour.next(); if (a === 'prev') tour.prev(); if (a === 'stop') tour.stop(); return; }
    const r = e.target.closest('[data-testid="demo-reset"]');
    if (r) resetDemo('처음 상태로 되돌렸어요 · 예시 데이터로 다시 시작합니다');
  });
  function resetDemo(msg) {
    SV.reset();
    const ui = window.Phone.ui;
    ui.shopResult = null; ui.verifyOpen = false; ui.verifyNote = null; ui.coupon = 'coffee'; ui.exchanging = false; ui.supporting = false;
    ui.receipt = { step: 0, result: null, running: false }; ui.support = { project: 'p1', amount: '30000', pub: null, gen: '0', touchedPub: false, result: null, error: null, sent: null };
    ui.tax = { name: '', rrn: '', file: '', result: null, error: null }; ui.route = 'wallet';
    tour.step = 0; tour.save();
    if (location.hash && location.hash !== '#/') location.hash = '#/'; else { unmountAll(); mountBench(); }
    window.scrollTo(0, 0);
    window.UI.toast(msg);
  }

  // ── 바뀌면 다시 그리기 (이 탭 · 다른 탭) ──
  let raf = 0;
  SV.on(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; refresh(); }); });
  function refresh() {
    if (view === 'bench') window.Bench.update();
    else if (view === 'admin') window.Admin.update();
    else if (view === 'user') window.Phone.render();
  }
  setInterval(() => { if (!document.hidden) refresh(); }, 2000);

  window.addEventListener('hashchange', route);
  window.App = { tour, runhead, route, resetDemo };
  route();
})();
