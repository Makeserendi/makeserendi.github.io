/* 라우터 · 이벤트 · 실시간 갱신 */
(function () {
  'use strict';
  const D = window.APP_DATA;
  const C = window.CORE;
  const V = window.VIEWS;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const app = $('#app');
  const tourRoot = $('#tour-root');
  const layer = $('#layer');
  const toastEl = $('#toast');
  const FEATURED = 'c1';
  const pcQuery = matchMedia('(min-width: 56.25em) and (min-height: 37.5em)');
  const isPC = () => pcQuery.matches;

  // 화면에만 있는 상태 (저장하지 않음)
  const ui = {
    homeStep: 'panels', selPart: {}, up: {}, defPart: 'hood', alim: {}, adminFilter: 'all', adminQ: '',
    rulesDraft: null, rulesApply: 'frozen', viewer: null, modal: null, confirm: null, form: {}, formErrs: null,
    prevScore: {}, note: null,
  };
  // 둘러보기 상태는 탭마다 (sessionStorage)
  const TK = 'ucr-final-tour';
  const tour = (() => { try { return JSON.parse(sessionStorage.getItem(TK)) || { step: 1, active: false }; } catch (_) { return { step: 1, active: false }; } })();
  const saveTour = () => { try { sessionStorage.setItem(TK, JSON.stringify(tour)); } catch (_) {} };

  /* ── 경로 ── */
  function route() {
    const h = (location.hash || '#/').replace(/^#\/?/, '');
    const p = h.split('?')[0].split('/').filter(Boolean);
    if (!p.length) return { name: 'home' };
    if (p[0] === 'staff') {
      if (p[1] === 'car' && p[2] === 'new') return { name: 'staff-new' };
      if (p[1] === 'car' && p[2]) return { name: 'staff-car', id: p[2], step: V.STEPS.some(s => s.id === p[3]) ? p[3] : 'info' };
      return { name: 'staff' };
    }
    if (p[0] === 'admin') {
      if (p[1] === 'rules') return { name: 'rules' };
      if (p[1] === 'log') return { name: 'admin-log' };
      if (p[1] === 'people') return { name: 'admin-people' };
      if (p[1] === 'car' && p[2]) return { name: 'admin', carId: p[2] };
      return { name: 'admin' };
    }
    if (p[0] === 'r' && p[1]) return { name: 'report', tok: p[1] };
    if (p[0] === 'alimtalk' && p[1]) return { name: 'alimtalk', tok: p[1] };
    return { name: 'home' };
  }
  const go = h => { if (location.hash !== h) location.hash = h; else render(); };

  /* ── 그리기 ── */
  function focusKey(el) {
    if (!el || el === document.body) return null;
    if (el.id) return '#' + CSS.escape(el.id);
    const attrs = ['data-testid', 'data-act', 'data-item', 'data-st', 'data-group', 'data-part', 'data-step', 'data-slot', 'data-k', 'data-rule', 'data-v', 'data-staff', 'data-frame', 'data-idx'];
    const sel = attrs.filter(a => el.hasAttribute(a)).map(a => `[${a}="${CSS.escape(el.getAttribute(a))}"]`).join('');
    return sel ? el.tagName.toLowerCase() + sel : null;
  }
  function keepState(fn) {
    const ae = document.activeElement;
    const key = focusKey(ae);
    const sel = ae && typeof ae.selectionStart === 'number' ? [ae.selectionStart, ae.selectionEnd] : null;
    const scrolls = {};
    $$('[data-keep-scroll]').forEach(el => { if (el.id) scrolls[el.id] = el.scrollTop; });
    const y = window.scrollY;
    fn();
    Object.keys(scrolls).forEach(id => { const el = document.getElementById(id); if (el) el.scrollTop = scrolls[id]; });
    window.scrollTo(0, y);
    if (key) {
      const el = $(key);
      if (el && el !== document.activeElement) {
        try { el.focus({ preventScroll: true }); if (sel && typeof el.setSelectionRange === 'function') el.setSelectionRange(sel[0], sel[1]); } catch (_) {}
      }
    }
  }
  function hydrate(root) {
    $$('img[data-pid]:not([src])', root || document).forEach(img => {
      C.photoUrl({ idb: img.getAttribute('data-pid') }, url => {
        if (url) $$(`img[data-pid="${CSS.escape(img.getAttribute('data-pid'))}"]`).forEach(i => { if (!i.getAttribute('src')) i.src = url; });
      });
    });
  }
  function bandNav(r) {
    const cur = { home: 'home', staff: 'staff', 'staff-car': 'staff', 'staff-new': 'staff', admin: 'admin', rules: 'admin', 'admin-log': 'admin', 'admin-people': 'admin', report: 'report', alimtalk: 'report' }[r.name];
    $$('.band-nav a').forEach(a => { if (a.dataset.nav === cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const c1 = C.car(FEATURED);
    const rl = $('.band-nav a[data-nav="report"]');
    if (rl) rl.setAttribute('href', c1 && c1.report && c1.report.status === 'live' ? '#/r/' + c1.report.token : '#/');
  }

  function reportPane(c, cap, opts) {
    const note = ui.note && ui.note.carId === c.id && Date.now() - ui.note.at < 12000 ? noteHTML(ui.note) : '';
    return `<section class="pane pane-report"${opts.home ? ' data-testid="split-report"' : ' data-testid="split-report"'} aria-labelledby="pr-h"><div class="pane-cap"><p id="pr-h"><b>고객이 받는 리포트</b> · ${cap}</p><p class="change-note" aria-live="polite" id="change-note">${note}</p></div><div class="report-scroll" id="report-scroll" data-keep-scroll><div class="rp" data-live-report data-car="${c.id}">${V.reportHTML(c, { selPart: ui.selPart[c.id] })}</div></div></section>`;
  }
  function noteHTML(n) {
    const bits = [`점수 ${n.from} → <b>${n.to}</b>`];
    if (n.gFrom !== n.gTo) bits.push(`등급 ${n.gFrom} → <b>${n.gTo}</b>`);
    if (n.part) bits.push(V.esc(n.part));
    return `${V.I('i-refresh')}방금 바뀜 · ${bits.join(' · ')}`;
  }
  function staffPane(c, step, emb, cap) {
    return `<section class="pane pane-staff" data-testid="split-staff" aria-labelledby="ps-h"><div class="pane-cap"><p id="ps-h"><b>직원 휴대폰</b> · ${cap}</p></div><div class="frame" data-staff-frame>${V.staffCar(c, step, { emb, up: ui.up, defPart: ui.defPart, errs: ui.formErrs })}</div></section>`;
  }

  function render() {
    const r = route();
    const pc = isPC();
    const S = C.get();
    document.body.classList.toggle('is-pc', pc);
    document.body.classList.toggle('is-m', !pc);
    bandNav(r);
    let html = '';
    let fit = false;
    let title = '중고차 검수 리포트 · 제안용 시제품';
    const c1 = C.car(FEATURED);

    if (r.name === 'home') {
      if (pc) {
        fit = true;
        html = `<div class="split" data-testid="home-split">${staffPane(c1, ui.homeStep, true, `${V.esc((C.branch(c1.branch) || {}).name)} ${V.esc((C.staff(c1.inspector) || {}).name)} · 입력하면 오른쪽이 바뀝니다`)}${reportPane(c1, '같은 데이터 · 입력하는 즉시 바뀝니다', { home: true })}</div>`;
      } else {
        const tok = c1.report && c1.report.status === 'live' ? c1.report.token : '';
        const last = (c1.sends || [])[0];
        // 휴대폰: 알림 띠 → 값 · 일정 한 줄 → 리포트(점수 카드 바로 아래에 직원 입력 · 관리자로 가는 길)
        html = `<div class="page-narrow m-home"><section class="msg" data-testid="home-alimtalk" aria-label="받은 알림톡"><p class="msg-k">${V.MK('mk-sms')}알림톡 · ${last ? C.dt(last.at) : ''}</p><div class="msg-row"><p class="msg-body">요청하신 차량 검수 리포트를 보내 드립니다.</p><a class="btn btn-secondary msg-open" data-testid="alimtalk-open" href="#/r/${tok}">리포트 보기${V.I('i-right')}</a></div></section>${V.factLine()}<div class="rp" data-live-report data-maker="1" data-car="${c1.id}">${V.reportHTML(c1, { selPart: ui.selPart[c1.id], afterScore: V.makerCard(FEATURED) })}</div></div>`;
      }
    } else if (r.name === 'staff') {
      title = '직원 입력 · 제안용 시제품';
      html = pc ? `<div class="phone-stage"><div class="frame">${V.staffList()}</div>${stageNote('list')}</div>` : V.staffList();
      fit = pc;
    } else if (r.name === 'staff-new') {
      title = '새 차량 검수 · 제안용 시제품';
      const errs = ui.formErrs;
      html = pc ? `<div class="phone-stage"><div class="frame">${V.staffNew(errs)}</div>${stageNote('new')}</div>` : V.staffNew(errs);
      fit = pc;
    } else if (r.name === 'staff-car') {
      const c = C.car(r.id);
      const me = C.staff(S.session) || D.STAFF[0];
      title = '직원 입력 · 제안용 시제품';
      if (!c) html = `<div class="st" data-scope="inspector"><div class="state st-error" role="alert"><p class="state-t">${V.I('i-x')}없는 차량입니다</p><a class="btn btn-secondary" href="#/staff">차량 목록</a></div></div>`;
      else if (c.branch !== me.branch) html = pc ? `<div class="page-narrow">${V.blocked(c)}</div>` : V.blocked(c);
      else if (pc) {
        fit = true;
        html = `<div class="split">${staffPane(c, r.step, false, `${V.esc((C.branch(me.branch) || {}).name)} ${V.esc(me.name)}`)}${reportPane(c, c.report && c.report.status === 'live' ? '보낸 리포트에도 바로 반영됩니다' : '제출 · 발급하면 이 화면이 고객에게 갑니다', {})}</div>`;
      } else html = V.staffCar(c, r.step, { up: ui.up, defPart: ui.defPart, errs: ui.formErrs });
    } else if (r.name === 'admin') {
      title = '관리자 · 제안용 시제품';
      html = V.adminCars({ filter: ui.adminFilter, q: ui.adminQ, carId: r.carId, alim: ui.alim[r.carId] || {} });
    } else if (r.name === 'admin-log') { html = V.adminLog(); title = '발송 내역 · 제안용 시제품'; }
    else if (r.name === 'admin-people') { html = V.adminPeople(); title = '직원 · 지점 · 제안용 시제품'; }
    else if (r.name === 'rules') {
      title = '점수 기준 · 제안용 시제품';
      if (!ui.rulesDraft) ui.rulesDraft = JSON.parse(JSON.stringify(C.currentRules().rules));
      html = V.rulesPage({ draft: ui.rulesDraft, errs: ruleErrors(ui.rulesDraft), apply: ui.rulesApply });
    } else if (r.name === 'report') {
      const f = C.carByToken(r.tok);
      title = '차량 검수 리포트';
      if (!f || f.closed) html = `<div class="page-narrow">${V.closedHTML()}</div>`;
      else html = `<div class="page-narrow"><div class="rp" data-live-report data-car="${f.car.id}">${V.reportHTML(f.car, { selPart: ui.selPart[f.car.id] })}</div>${V.makerCard(FEATURED)}</div>`;
    } else if (r.name === 'alimtalk') {
      const f = C.carByToken(r.tok);
      title = '알림톡 미리보기';
      html = !f || f.closed ? `<div class="page-narrow">${V.closedHTML()}</div>` : V.alimPage(f.car, r.tok);
    }
    if (r.name !== 'rules') ui.rulesDraft = null;
    document.title = title;
    document.body.classList.toggle('fit', fit);

    const showTour = (pc && (r.name === 'home' || tour.active)) || (!pc && tour.active);
    keepState(() => {
      tourRoot.innerHTML = (showTour ? V.tourHTML(tour.step, { closable: r.name !== 'home' || !pc, waitCar: waitCarId(), hideAgenda: ui.modal === 'review', note: !pc ? phoneNote() : '' }) : '') + (pc && r.name === 'home' ? V.answersHTML() : '');
      app.innerHTML = html;
      renderLayer();
    });
    hydrate();
    trackScores();
  }
  // 휴대폰 둘러보기: 리포트가 옆에 없으니 바뀐 결과를 한 줄로 알려 주고 리포트로 가는 길을 둔다
  function phoneNote() {
    const c1 = C.car(FEATURED);
    if (!ui.note || ui.note.carId !== FEATURED || Date.now() - ui.note.at > 120000) return '';
    const tok = c1.report && c1.report.status === 'live' ? c1.report.token : '';
    return `${noteHTML(ui.note)}${tok ? ` <a href="#/r/${tok}">고객 리포트에서 보기</a>` : ''}`;
  }
  function stageNote(kind) {
    const t = kind === 'new'
      ? ['차량명 · 번호판 · 연식 · 주행거리만 넣으면 시작합니다', '나머지(항목 · 도막 · 사진)는 단계마다 큰 버튼으로 넣습니다. 빈 칸으로 저장하면 어느 칸이 비었는지 칸 아래에 적습니다.']
      : ['지점마다 따로 보입니다', '계정을 누르면 그 지점 차량만 보입니다. 다른 지점 차량 주소로 들어오면 막힙니다. 실제 시스템에서는 직원마다 아이디가 있고 지점에 묶입니다.'];
    return `<aside class="stage-note"><h2 class="card-t">${t[0]}</h2><p>${t[1]}</p></aside>`;
  }
  function waitCarId() { const c = C.get().cars.find(x => V.urlStatus(x) === 'wait'); return c ? c.id : FEATURED; }
  function renderLayer() {
    let h = '';
    if (ui.modal === 'review') {
      const c1 = C.car(FEATURED);
      h = V.reviewMap({ token: c1 && c1.report && c1.report.status === 'live' ? c1.report.token : '' });
    } else if (ui.viewer) {
      h = V.viewer(ui.viewer.list, ui.viewer.idx);
    } else if (ui.confirm) {
      h = V.confirmBox(ui.confirm);
    }
    layer.innerHTML = h;
    document.body.classList.toggle('has-layer', !!h);
    if (h) hydrate(layer);
  }
  // 리포트 점수가 바뀌면 "방금 바뀜" 표시
  function trackScores() {
    const ids = new Set($$('[data-live-report], [data-staff-root]').map(el => el.dataset.car));
    ids.forEach(id => {
      const el = $(`[data-live-report][data-car="${id}"]`) || document.createElement('div');
      const c = C.car(id);
      if (!c) return;
      const sc = C.scoreOf(c);
      const prev = ui.prevScore[c.id];
      ui.prevScore[c.id] = { score: sc.score, g: sc.grade.g };
      if (prev && (prev.score !== sc.score || prev.g !== sc.grade.g)) {
        ui.note = { carId: c.id, from: prev.score, to: sc.score, gFrom: prev.g, gTo: sc.grade.g, part: ui.lastEdit && ui.lastEdit.carId === c.id ? ui.lastEdit.text : '', at: Date.now() };
        const n = $('#change-note');
        if (n) n.innerHTML = noteHTML(ui.note);
        const card = $('.score-card', el);
        if (card) { card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash'); }
      }
    });
  }

  /* ── 직원 칸 부분 갱신 (입력 중인 칸 · 테스트가 잡고 있는 칸을 바꾸지 않는다) ── */
  function staffRoot(carId) { return $$('[data-staff-root]').find(el => el.dataset.car === carId) || null; }
  function patchStaff(c) {
    const root = staffRoot(c.id);
    if (!root) return;
    const step = root.dataset.step;
    const emb = root.dataset.emb === '1';
    const sc = C.scoreOf(c);
    const s = $('[data-testid="staff-score"]', root);
    if (s) s.textContent = sc.score;
    const tmp = document.createElement('div');
    tmp.innerHTML = V.staffCar(c, step, { emb, up: ui.up, defPart: ui.defPart });
    const fresh = tmp.firstElementChild;
    const steps = $('.steps', root);
    if (steps) steps.innerHTML = $('.steps', fresh).innerHTML;
    if (step === 'items') {
      $$('[data-testid="item-row"]', root).forEach(row => {
        const v = c.items[row.dataset.item] || {};
        $$('.seg-b', row).forEach(b => b.setAttribute('aria-pressed', String(v.st === b.dataset.st)));
      });
      $$('.group-head .count-note', root).forEach((n, i) => { const nn = $$('.group-head .count-note', fresh)[i]; if (nn) n.textContent = nn.textContent; });
    } else if (step === 'panels') {
      const pos = c.lapPos || 0;
      const b = V.panelBits(c, pos);
      const um = $('#um-input', root);
      $('.lap-count', root).innerHTML = $('.lap-count', fresh).innerHTML;
      $('[data-testid="panel-current"]', root).innerHTML = $('[data-testid="panel-current"]', fresh).innerHTML;
      $('label[for="um-input"]', root).textContent = $('label[for="um-input"]', fresh).textContent;
      if (um) {
        // 부위가 바뀌면 칸을 그 부위 값으로 바로 바꾼다(앞 부위 값이 선택된 채 남지 않게). 같은 부위를 치는 중이면 그대로 둔다.
        const moved = um.dataset.part !== b.p.id;
        um.dataset.part = b.p.id;
        if (moved || document.activeElement !== um) {
          um.value = b.v.um || '';
          if (document.activeElement === um) { const n = um.value.length; try { um.setSelectionRange(n, n); } catch (_) {} }
        }
        if (b.warn.includes('um-warn')) um.setAttribute('aria-describedby', 'um-warn'); else um.removeAttribute('aria-describedby');
      }
      $('.warn-wrap', root).innerHTML = b.warn;
      const rc = $('.recheck', root); const frc = $('.recheck', fresh);
      if (rc && frc) rc.innerHTML = frc.innerHTML; else if (rc) rc.remove(); else if (frc) $('.lap', root).insertAdjacentElement('afterend', frc);
      $('.lap .help', root).innerHTML = $('.lap .help', fresh).innerHTML;
      $('.panel-st', root).innerHTML = b.sts;
      $('.panel-st', root).setAttribute('aria-label', b.p.name + ' 상태');
      patchSvg($('.staff-dia svg', root), $('.staff-dia svg', fresh));
      $$('[data-testid="frame-row"]', root).forEach(row => { const v = (c.frame || {})[row.dataset.frame] || 'ok'; $$('.seg-b', row).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.st === v))); });
      const nb = $('[data-testid="panel-next"]', root);
      if (nb) nb.innerHTML = $('[data-testid="panel-next"]', fresh).innerHTML;
    } else if (step === 'photos') {
      $$('[data-testid="photo-slot"]', root).forEach(slot => {
        const f = $(`[data-testid="photo-slot"][data-slot="${slot.dataset.slot}"]`, fresh);
        if (!f) return;
        slot.className = f.className;
        // 칸 안의 파일 입력은 그대로 두고 나머지만 바꾼다
        const input = $('input[type=file]', slot);
        $$(':scope > :not(input)', slot).forEach(n => n.remove());
        $$(':scope > :not(input)', f).forEach(n => slot.insertBefore(n, input));
      });
      const dl = $('.defects', root);
      const fdl = $('.defects', fresh);
      if (dl && fdl) {
        $('.group-head', dl).innerHTML = $('.group-head', fdl).innerHTML;
        const oldList = $('.def-list', dl); if (oldList) oldList.remove();
        const nl = $('.def-list', fdl); if (nl) dl.appendChild(nl);
        const btn = $('.def-btn', dl); const fbtn = $('.def-btn', fdl);
        if (btn && fbtn) { const inp = $('input', btn); $$(':scope > :not(input)', btn).forEach(n => n.remove()); $$(':scope > :not(input)', fbtn).forEach(n => btn.insertBefore(n, inp)); }
      }
    }
    const note = $('.st-note', root);
    if (note && !$('.st-note', fresh)) note.remove();
    hydrate(root);
  }
  function patchSvg(svg, fresh) {
    if (!svg || !fresh) return;
    $$('g.pt', svg).forEach(g => {
      const f = $(`g.pt[data-part="${g.dataset.part}"]`, fresh);
      if (!f) return;
      ['data-st', 'aria-label', 'data-empty', 'data-recheck'].forEach(a => { if (f.hasAttribute(a)) g.setAttribute(a, f.getAttribute(a)); else g.removeAttribute(a); });
      if (f.hasAttribute('aria-current')) g.setAttribute('aria-current', 'true'); else g.removeAttribute('aria-current');
      g.innerHTML = f.innerHTML;
    });
  }
  function refreshReports(carId) {
    $$('[data-live-report]').forEach(el => {
      if (carId && el.dataset.car !== carId) return;
      const c = C.car(el.dataset.car);
      if (!c) return;
      el.innerHTML = V.reportHTML(c, { selPart: ui.selPart[c.id], afterScore: el.dataset.maker ? V.makerCard(FEATURED) : '' });
    });
    hydrate();
    trackScores();
  }
  function soft(carId) {
    const c = C.car(carId);
    if (!c) return render();
    patchStaff(c);
    refreshReports(carId);
    if (!isPC() && tour.active) { const n = $('.tour-note'); const h = phoneNote(); if (n) n.innerHTML = h; else if (h) { const tb = $('.tour-body .tour-t'); if (tb) tb.insertAdjacentHTML('afterend', `<p class="tour-note">${h}</p>`); } }
  }

  /* ── 변경 알림 ── */
  C.on(ev => {
    if (ev.type === 'storage-error') { toast('저장 공간이 모자라 저장하지 못했습니다. 다시 시도해 주세요.'); return; }
    if (ev.type === 'remote') {
      if (ui.rulesDraft && route().name === 'rules') { /* 초안 유지 */ }
      render();
      return;
    }
    if (ev.silent) return;
    if (ev.soft) soft(ev.carId);
    else render();
  });

  /* ── 동작 ── */
  function editCar(id, fn, meta) { C.update(S => { const c = S.cars.find(x => x.id === id); if (c) fn(c, S); }, Object.assign({ carId: id }, meta || {})); }
  function currentStaffCarId(el) {
    const root = el && el.closest('[data-staff-root]');
    return root ? root.dataset.car : null;
  }
  // 값은 칸이 가리키는 부위(partId)에 넣는다. 지금 부위는 「다음」 · 그림 누르기로만 바뀐다.
  function setUm(carId, partId, raw) {
    const val = String(raw).replace(/[^\d]/g, '').slice(0, 5);
    editCar(carId, c => {
      const p = D.PARTS.find(x => x.id === partId) || D.PARTS[c.lapPos || 0];
      const rules = C.rulesFor(c).rules;
      const prev = c.panels[p.id] || {};
      const keep = prev.manual && prev.st === 'replace';
      const st = keep ? 'replace' : C.autoStatus(val, rules);
      c.panels[p.id] = keep ? { um: val, st, manual: true } : { um: val, st };
      ui.lastEdit = { carId, text: p.name + ' ' + (val || '—') + 'μm · ' + ({ ok: '정상', paint: '도장', sheet: '판금', replace: '교환' }[st]) };
      ui.selPart[carId] = p.id;
    }, { soft: true });
    return val;
  }
  // 「다음」 · 그림 누르기 뒤: 터치 기기는 화면 숫자 패드를 쓰므로 칸에 포커스를 주지 않는다(시스템 자판이 뜨지 않게).
  // PC는 칸에 커서를 둔다(선택하지 않음 — 칸은 이미 새 부위 값으로 바뀌어 있다).
  function focusUm(force) {
    const um = $('#um-input');
    if (!um || (V.touch() && !force)) return;
    if (document.activeElement !== um) um.focus({ preventScroll: true });
    const n = um.value.length; try { um.setSelectionRange(n, n); } catch (_) {}
  }
  function navStep(el, carId, step) {
    if (el && el.closest('[data-staff-root][data-emb="1"]')) { ui.homeStep = step; render(); return; }
    go(`#/staff/car/${carId}/${step}`);
  }

  // 사진: 원본을 먼저 이 기기에 저장(칸에 "저장됨 · 줄이는 중") → 뒤에서 1280px로 줄여 바꿔 넣음 → "올림 완료"
  function markDone(carId, id) {
    editCar(carId, c => {
      Object.keys(c.photos).forEach(k => { if (c.photos[k] && c.photos[k].idb === id) delete c.photos[k].pending; });
      (c.defects || []).forEach(d => { if (d.idb === id) delete d.pending; });
    }, { soft: true });
  }
  async function finish(carId, id) {
    try { if (await C.shrinkStored(id)) markDone(carId, id); } catch (_) { /* 원본은 남아 있다. 다음에 열 때 다시 줄인다 */ }
  }
  async function addPhoto(carId, slot, file) {
    const key = carId + ':' + slot;
    ui.up[key] = 'up';
    const c0 = C.car(carId); if (c0) patchStaff(c0);
    let id;
    try { id = await C.saveOriginal(file, { carId, slot }); } catch (e) {
      ui.up[key] = 'fail';
      const c = C.car(carId); if (c) patchStaff(c);
      toast('사진을 저장하지 못했습니다. 휴대폰 저장 공간을 확인한 뒤 그 칸을 다시 눌러 주세요.');
      return false;
    }
    delete ui.up[key];
    editCar(carId, c => { c.photos[slot] = { idb: id, pending: true }; }, { soft: true });
    await finish(carId, id);
    return true;
  }
  async function addDefects(carId, files, part) {
    const key = carId + ':defect';
    ui.up[key] = 'up';
    const c0 = C.car(carId); if (c0) patchStaff(c0);
    let fails = 0;
    const ids = [];
    for (const f of files) {
      try {
        const id = await C.saveOriginal(f, { carId, slot: 'defect' });
        ids.push(id);
        editCar(carId, c => { c.defects = (c.defects || []).concat([{ idb: id, part, pending: true }]); }, { soft: true });
      } catch (_) { fails++; }
    }
    delete ui.up[key];
    const c = C.car(carId); if (c) patchStaff(c);
    if (fails) toast(`사진 ${fails}장을 저장하지 못했습니다. 다시 골라 주세요.`);
    for (const id of ids) await finish(carId, id);
    return files.length - fails;
  }
  // 줄이다 만 사진(새로고침 · 탭 닫힘)은 다음에 열 때 이어서 줄인다
  async function resumePending() {
    for (const c of C.get().cars) {
      const ids = Object.values(c.photos || {}).filter(p => p && p.pending && p.idb).map(p => p.idb).concat((c.defects || []).filter(d => d.pending && d.idb).map(d => d.idb));
      for (const id of ids) await finish(c.id, id);
    }
  }

  function saveCarForm(btn) {
    const r = route();
    const form = $('.st-form');
    if (!form) return;
    const v = {};
    $$('input, select', form).forEach(i => { v[i.name] = String(i.value || '').trim(); });
    const errs = {};
    if (!v.name) errs.name = '차량명을 적어 주세요.';
    if (!v.plate) errs.plate = '번호판을 적어 주세요.';
    if (!/^\d{4}$/.test(v.year || '') || Number(v.year) < 1980 || Number(v.year) > 2027) errs.year = v.year ? '연식은 네 자리 연도로 적어 주세요 (예: 2021).' : '연식을 적어 주세요.';
    const km = String(v.km || '').replace(/[^\d]/g, '');
    if (!km) errs.km = '주행거리를 숫자로 적어 주세요.';
    if (Object.keys(errs).length) {
      ui.formErrs = errs;
      render();
      const first = $('[aria-invalid="true"]');
      if (first) first.focus();
      return;
    }
    ui.formErrs = null;
    const info = { name: v.name, plate: v.plate, year: v.year, km, fuel: v.fuel || '가솔린', trans: v.trans || '자동' };
    if (r.name === 'staff-new') {
      let newId = '';
      C.update(S => {
        const me = D.STAFF.find(s => s.id === S.session) || D.STAFF[0];
        newId = 'c' + (S.seq++);
        const fr = {}; D.FRAME.forEach(f => { fr[f.id] = 'ok'; });
        const now = C.nowStr();
        S.cars.push({ id: newId, branch: me.branch, inspector: me.id, status: 'draft', reportNo: 'R-' + now.slice(2, 4) + now.slice(5, 7) + '-' + String(500 + S.seq).padStart(4, '0'), info, inspectedAt: now, items: {}, panels: {}, frame: fr, photos: {}, defects: [], lapPos: 0, report: null, sends: [] });
      }, { silent: true });
      toast('저장했습니다 · 점검 항목부터 넣어 주세요');
      go(`#/staff/car/${newId}/items`);
    } else {
      const carId = currentStaffCarId(btn) || r.id;
      editCar(carId, c => { Object.assign(c.info, info); }, { silent: true });
      navStep(btn, carId, 'items');
    }
  }

  // 막는 이유에는 지금 넣은 숫자를 그대로 보인다
  function ruleErrors(d) {
    const e = [];
    const nums = [];
    const walk = (o, p) => Object.keys(o).forEach(k => { const v = o[k]; const path = p ? p + '.' + k : k; if (v && typeof v === 'object') walk(v, path); else nums.push([path, v]); });
    walk(d, '');
    if (nums.some(([, v]) => !/^\d+$/.test(String(v)))) e.push('0 이상의 정수만 넣어 주세요.');
    const n = x => Number(x);
    if (n(d.panel.sheet) <= n(d.panel.paint)) e.push(`판금 감점(${d.panel.sheet}점)은 도장 감점(${d.panel.paint}점)보다 커야 합니다.`);
    if (n(d.panel.replace) < n(d.panel.sheet)) e.push(`교환 감점(${d.panel.replace}점)은 판금 감점(${d.panel.sheet}점)보다 작을 수 없습니다.`);
    if (n(d.threshold.sheet) <= n(d.threshold.paint)) e.push(`판금 기준(${d.threshold.sheet}μm)은 도장 기준(${d.threshold.paint}μm)보다 커야 합니다.`);
    if (!(n(d.grade.A) < n(d.grade.B) && n(d.grade.B) < n(d.grade.C))) e.push(`등급 구간은 A < B < C 순서여야 합니다(지금 A ${d.grade.A}점 · B ${d.grade.B}점 · C ${d.grade.C}점).`);
    if (n(d.frame.cap) > 100) e.push(`점수 상한(${d.frame.cap}점)은 100 이하로 넣어 주세요.`);
    D.GROUPS.forEach(g => { if (n(d.item[g.id].warn) > n(d.item[g.id].bad)) e.push(`${g.name}: 주의 감점(${d.item[g.id].warn}점)이 불량 감점(${d.item[g.id].bad}점)보다 클 수 없습니다.`); });
    return e;
  }
  function refreshRulesSide() {
    const side = $('#rules-side');
    if (!side) return;
    side.innerHTML = V.rulesSide({ draft: ui.rulesDraft, errs: ruleErrors(ui.rulesDraft), apply: ui.rulesApply });
  }
  function setPath(o, p, v) { const ks = p.split('.'); let x = o; ks.slice(0, -1).forEach(k => { x = x[k]; }); x[ks[ks.length - 1]] = v; }
  function versionLabel(S) {
    const now = C.nowStr();
    const ym = now.slice(0, 7);
    const same = S.rules.versions.filter(v => v.label.startsWith(ym)).length;
    return same ? `${ym} 개정 ${same}` : ym;
  }

  function issue(carId) {
    editCar(carId, c => {
      const prev = c.report;
      const closed = prev ? (prev.closed || []).concat(prev.token ? [prev.token] : []) : [];
      c.report = { token: C.token(), status: 'live', ruleVersion: prev && prev.status === 'live' ? prev.ruleVersion : C.get().rules.current, issuedAt: C.nowStr(), closed };
      if (prev && prev.ruleVersion && prev.status !== 'live') c.report.ruleVersion = prev.ruleVersion;
    });
    toast('주소를 발급했습니다 · 이제 알림톡을 보낼 수 있습니다');
  }

  /* ── 사진 뷰어 ── */
  function openViewer(carId, idx) {
    const c = C.car(carId);
    if (!c) return;
    ui.viewer = { carId, list: V.photoList(c), idx: Number(idx) || 0, back: document.activeElement };
    renderLayer();
    const b = $('[data-testid="photo-viewer-close"]'); if (b) b.focus();
  }
  function moveViewer(d) {
    if (!ui.viewer) return;
    const n = ui.viewer.idx + d;
    if (n < 0 || n >= ui.viewer.list.length) return;
    ui.viewer.idx = n;
    renderLayer();
    const b = $(d > 0 ? '[data-testid="photo-viewer-next"]' : '[data-act="viewer-prev"]');
    if (b && !b.disabled) b.focus(); else { const c = $('[data-testid="photo-viewer-close"]'); if (c) c.focus(); }
  }
  function closeLayer() {
    const back = (ui.viewer && ui.viewer.back) || ui.layerBack;
    ui.viewer = null; ui.confirm = null;
    if (ui.modal === 'review') { ui.modal = null; render(); } else renderLayer();
    if (back && document.contains(back)) back.focus();
  }

  /* ── 둘러보기 ── */
  function tourGo(step) {
    tour.step = step; tour.active = true; saveTour();
    const pc = isPC();
    let target = location.hash || '#/';
    if (step === 1) { ui.homeStep = 'panels'; if (pc) target = '#/'; else { setSession(); target = `#/staff/car/${FEATURED}/panels`; } }
    else if (step === 2) { ui.homeStep = 'photos'; if (pc) target = '#/'; else { setSession(); target = `#/staff/car/${FEATURED}/photos`; } }
    else if (step === 3) target = `#/admin/car/${waitCarId()}`;
    else if (step === 4) target = '#/admin/rules';
    else if (step === 5 && pc) target = '#/';
    if ((location.hash || '#/') !== target && !(target === '#/' && location.hash === '')) location.hash = target; else render();
  }
  function setSession() { const c = C.car(FEATURED); if (c && C.get().session !== c.inspector) C.update(S => { S.session = c.inspector; }, { silent: true }); }
  async function autoFill450() {
    const c = C.car(FEATURED);
    c.lapPos = 0;
    editCar(FEATURED, x => { x.lapPos = 0; }, { soft: true });
    const um = $('#um-input');
    const seq = ['4', '45', '450'];
    for (const v of seq) {
      if (um && document.contains(um)) um.value = v;
      setUm(FEATURED, 'hood', v);
      await new Promise(r => setTimeout(r, 110));
    }
  }

  // 가장 가까운 스크롤 칸 안에서만 움직인다(PC 나란히 보기에서 화면 전체가 밀리지 않게)
  function scrollWithin(el, mode) {
    let sc = el.parentElement;
    while (sc && sc !== document.body && sc !== document.documentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight) break;
      sc = sc.parentElement;
    }
    const r = el.getBoundingClientRect();
    const win = !sc || sc === document.body || sc === document.documentElement;
    const band = $('.band');
    const top0 = win ? (band ? band.getBoundingClientRect().bottom : 0) : sc.getBoundingClientRect().top;
    const bot0 = win ? innerHeight : sc.getBoundingClientRect().bottom;
    const pad = 12;
    const d = mode === 'start' ? r.top - top0 - pad : r.bottom > bot0 ? r.bottom - bot0 + pad : r.top < top0 ? r.top - top0 - pad : 0;
    if (!d) return;
    if (win) window.scrollBy(0, d); else sc.scrollTop += d;
  }

  /* ── 토스트 ── */
  let toastT = 0;
  function toast(msg) {
    toastEl.innerHTML = `<p class="toast" data-surface="dark">${V.I('i-check')}<span>${V.esc(msg)}</span></p>`;
    clearTimeout(toastT);
    toastT = setTimeout(() => { toastEl.innerHTML = ''; }, 3600);
  }

  /* ── 이벤트 ── */
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    const r = route();
    const carId = currentStaffCarId(t) || r.id;
    switch (act) {
      case 'login': C.update(S => { S.session = t.dataset.staff; }); break;
      case 'emb-step': e.preventDefault(); ui.homeStep = t.dataset.step; render(); break;
      case 'go-step': e.preventDefault(); navStep(t, carId, t.dataset.step); break;
      case 'part-pick': {
        const idx = D.PARTS.findIndex(p => p.id === t.dataset.part);
        editCar(carId, c => { c.lapPos = idx; }, { soft: true });
        if (t.closest('.recheck')) { const lap = $('.lap', t.closest('[data-staff-root]') || document); if (lap) scrollWithin(lap, 'start'); }
        focusUm();
        break;
      }
      case 'key': {
        const root = t.closest('[data-staff-root]');
        const um = root && $('#um-input', root);
        if (!um) break;
        const cur = um.value || '';
        const k = t.dataset.k;
        const nv = k === 'clear' ? '' : k === 'back' ? cur.slice(0, -1) : (cur === '0' ? '' : cur) + k;
        um.value = setUm(carId, um.dataset.part, nv);
        break;
      }
      case 'go-part': {
        e.preventDefault();
        const idx = D.PARTS.findIndex(p => p.id === t.dataset.part);
        editCar(carId, c => { c.lapPos = idx; }, { silent: true });
        navStep(t, carId, 'panels');
        break;
      }
      case 'part-info': {
        const rep = t.closest('[data-live-report]');
        if (!rep) break;
        ui.selPart[rep.dataset.car] = t.dataset.part;
        const c = C.car(rep.dataset.car);
        $$('[data-act="part-info"]', rep).forEach(g => { if (g === t) g.setAttribute('aria-current', 'true'); else g.removeAttribute('aria-current'); });
        const info = $('[data-testid="report-part-info"]', rep);
        if (info && c) info.outerHTML = V.partInfo(c, t.dataset.part);
        // 설명이 화면 밖이면 보이게 끌어온다(앞쪽 부위를 누르면 그림 아래가 화면 밖일 수 있음)
        const ni = $('[data-testid="report-part-info"]', rep);
        if (ni) scrollWithin(ni, 'nearest');
        break;
      }
      case 'panel-st': {
        editCar(carId, c => {
          const p = D.PARTS[c.lapPos || 0];
          const prev = c.panels[p.id] || { um: '' };
          c.panels[p.id] = { um: prev.um || '', st: t.dataset.st, manual: true };
          ui.lastEdit = { carId, text: p.name + ' · ' + t.textContent.trim() };
          ui.selPart[carId] = p.id;
        }, { soft: true });
        break;
      }
      case 'panel-next': {
        const c = C.car(carId);
        if (!c) break;
        const pos = c.lapPos || 0;
        if (pos >= D.PARTS.length - 1) { navStep(t, carId, 'photos'); break; }
        const wasTyping = document.activeElement && document.activeElement.id === 'um-input';
        editCar(carId, x => { x.lapPos = pos + 1; }, { soft: true });
        focusUm(wasTyping);
        break;
      }
      case 'item-st': {
        const it = t.dataset.item;
        editCar(carId, c => { const prev = c.items[it] || {}; c.items[it] = { st: t.dataset.st, memo: prev.memo || '' }; }, { soft: true });
        break;
      }
      case 'all-ok': {
        const g = D.GROUPS.find(x => x.id === t.dataset.group);
        editCar(carId, c => { g.items.forEach(it => { const prev = c.items[it.id] || {}; c.items[it.id] = { st: 'ok', memo: prev.memo || '' }; }); }, { soft: true });
        break;
      }
      case 'frame-st': editCar(carId, c => { c.frame = c.frame || {}; c.frame[t.dataset.frame] = t.dataset.st; }, { soft: true }); break;
      case 'car-save': e.preventDefault(); saveCarForm(t); break;
      case 'submit': {
        const c = C.car(carId);
        if (!c || !C.checklist(c).every(x => x.ok)) break;
        editCar(carId, x => { x.status = 'submitted'; x.submittedAt = C.nowStr(); }, { silent: true });
        toast('제출했습니다 · 관리자 화면 발급 대기에 올라갔습니다');
        if (t.closest('[data-emb="1"]')) render(); else go('#/staff');
        break;
      }
      case 'issue': issue(r.carId); break;
      case 'reissue':
        ui.layerBack = t;
        ui.confirm = { title: '주소를 다시 발급할까요?', body: '옛 주소는 바로 닫히고, 그 주소로 들어오면 "더 이상 볼 수 없는 리포트"가 보입니다. 점수는 발급 당시 기준을 그대로 씁니다.', yes: '재발급', run: () => { editCar(r.carId, c => { c.report.closed = (c.report.closed || []).concat([c.report.token]); c.report.token = C.token(); c.report.issuedAt = C.nowStr(); }); toast('새 주소를 발급했습니다 · 옛 주소는 닫혔습니다'); } };
        renderLayer(); { const y = $('[data-act="confirm-yes"]'); if (y) y.focus(); }
        break;
      case 'stop':
        ui.layerBack = t;
        ui.confirm = { danger: true, title: '공개를 중지할까요?', body: '이 주소로 들어오는 사람은 리포트를 볼 수 없게 됩니다. 판매가 끝난 차에 씁니다.', yes: '공개 중지', run: () => { editCar(r.carId, c => { c.report.status = 'stopped'; c.report.stoppedAt = C.nowStr(); }); toast('공개를 중지했습니다'); } };
        renderLayer(); { const y = $('[data-act="confirm-yes"]'); if (y) y.focus(); }
        break;
      case 'confirm-yes': { const run = ui.confirm && ui.confirm.run; ui.confirm = null; renderLayer(); if (run) run(); break; }
      case 'confirm-no': closeLayer(); break;
      case 'copy-url': {
        const c = C.car(r.carId);
        const url = `${location.origin}${location.pathname}#/r/${c.report.token}`;
        try { await navigator.clipboard.writeText(url); toast('주소를 복사했습니다'); } catch (_) { toast('주소를 길게 눌러 복사해 주세요'); }
        break;
      }
      case 'send': {
        const a = ui.alim[r.carId] || {};
        if (!(a.name && a.consent && /^01[016789]-?\d{3,4}-?\d{4}$/.test((a.phone || '').trim()))) break;
        const digits = a.phone.replace(/\D/g, '');
        const phone = digits.length === 11 ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}` : `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
        editCar(r.carId, c => { c.sends = (c.sends || []).concat([{ id: 'm' + Date.now(), at: C.nowStr(), name: a.name.trim(), phone, status: 'delivered' }]); });
        ui.alim[r.carId] = {};
        render();
        toast(`${a.name.trim()} 님께 알림톡을 보냈습니다 · 도착`);
        break;
      }
      case 'rule-save': {
        const d = ui.rulesDraft;
        if (!d || ruleErrors(d).length) break;
        const latest = ui.rulesApply === 'latest';
        C.update(S => {
          const id = Math.max(...S.rules.versions.map(v => v.id)) + 1;
          S.rules.versions.push({ id, label: versionLabel(S), savedAt: C.nowStr(), note: latest ? '보낸 리포트도 새 기준' : '보낸 리포트는 발급 당시 유지', rules: JSON.parse(JSON.stringify(d)) });
          S.rules.current = id;
          if (latest) S.cars.forEach(c => { if (c.report) c.report.ruleVersion = id; });
        }, { silent: true });
        ui.rulesDraft = null; ui.rulesApply = 'frozen';
        render();
        toast(latest ? '새 기준을 저장했습니다 · 보낸 리포트도 다시 계산했습니다' : '새 기준을 저장했습니다 · 보낸 리포트는 발급 당시 점수 그대로입니다');
        break;
      }
      case 'rule-restore': {
        const v = Number(t.dataset.v);
        C.update(S => { S.rules.current = v; }, { silent: true });
        ui.rulesDraft = null;
        render();
        toast('그 기준으로 되돌렸습니다 · 새로 계산하는 리포트에 씁니다');
        break;
      }
      case 'tour-go': tourGo(Number(t.dataset.step)); break;
      case 'tour-next': {
        if (tour.step === 1) {
          const c = C.car(FEATURED);
          const hood = c.panels.hood || {};
          tour.step = 2; tour.active = true; saveTour();
          if (!(Number(hood.um) >= C.rulesFor(c).rules.threshold.sheet)) {
            tourRoot.innerHTML = V.tourHTML(2, { closable: !isPC() || route().name !== 'home', waitCar: waitCarId() });
            if (!isPC() && route().name !== 'staff-car') { setSession(); location.hash = `#/staff/car/${FEATURED}/panels`; }
            await autoFill450();
            setTimeout(() => { if (tour.step === 2) tourGo(2); }, 1400);
          } else tourGo(2);
        } else tourGo(Math.min(5, tour.step + 1));
        break;
      }
      case 'tour-try': {
        tour.active = true; saveTour();
        const onHome = route().name === 'home' && isPC();
        if (onHome) {
          if (ui.homeStep !== 'panels') { ui.homeStep = 'panels'; render(); }
          const c = C.car(FEATURED);
          if ((c.lapPos || 0) !== 0) editCar(FEATURED, x => { x.lapPos = 0; }, { soft: true });
        } else if (route().name !== 'staff-car') { setSession(); go(`#/staff/car/${FEATURED}/panels`); }
        focusUm(true);
        break;
      }
      case 'tour-rule': { const i = $('[data-rule="panel.sheet"]'); if (i) { i.focus(); i.select(); } break; }
      case 'tour-restart': tour.step = 1; tour.active = false; saveTour(); ui.homeStep = 'panels'; go('#/'); break;
      case 'tour-close': tour.active = false; saveTour(); render(); break;
      case 'tour-start': tourGo(1); break;
      case 'review-open': ui.layerBack = t; ui.modal = 'review'; render(); { const h = $('#rm-h'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); } } break;
      case 'review-close': closeLayer(); break;
      case 'review-link': ui.modal = null; renderLayer(); render(); break;
      case 'reset': {
        await C.resetAll();
        location.hash = '#/';
        location.reload();
        break;
      }
      case 'view': {
        const rep = t.closest('[data-live-report]');
        if (rep) openViewer(rep.dataset.car, t.dataset.idx);
        break;
      }
      case 'viewer-next': moveViewer(1); break;
      case 'viewer-prev': moveViewer(-1); break;
      case 'viewer-close': closeLayer(); break;
      case 'layer-bg': if (e.target === t) closeLayer(); break;
      case 'to-breakdown': {
        e.preventDefault();
        const rep = t.closest('[data-live-report]') || document;
        const bd = $('[data-testid="report-breakdown"]', rep);
        if (bd) { scrollWithin(bd, 'start'); bd.focus({ preventScroll: true }); }
        break;
      }
      default: break;
    }
  });

  document.addEventListener('input', e => {
    const t = e.target;
    const act = t.dataset && t.dataset.act;
    if (act === 'panel-um') {
      const carId = currentStaffCarId(t);
      if (!carId) return;
      const clean = setUm(carId, t.dataset.part, t.value);
      if (clean !== t.value) { const p = t.selectionStart; t.value = clean; try { t.setSelectionRange(p - 1, p - 1); } catch (_) {} }
    } else if (act === 'item-memo') {
      const carId = currentStaffCarId(t);
      const it = t.dataset.item;
      editCar(carId, c => { const prev = c.items[it] || {}; c.items[it] = { st: prev.st || '', memo: t.value }; }, { silent: true });
      refreshReports(carId);
    } else if (act === 'adm-search') {
      ui.adminQ = t.value;
      patchAdminList();
    } else if (act === 'alim') {
      const id = route().carId;
      ui.alim[id] = Object.assign({}, ui.alim[id], { [t.dataset.k]: t.value });
      patchAlim(id);
    } else if (act === 'rule-in') {
      if (!ui.rulesDraft) ui.rulesDraft = JSON.parse(JSON.stringify(C.currentRules().rules));
      const v = t.value.trim();
      setPath(ui.rulesDraft, t.dataset.rule, /^\d+$/.test(v) ? Number(v) : v);
      refreshRulesSide();
    }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    const act = t.dataset && t.dataset.act;
    if (act === 'adm-filter') { ui.adminFilter = t.value; patchAdminList(); }
    else if (act === 'alim-consent') { const id = route().carId; ui.alim[id] = Object.assign({}, ui.alim[id], { consent: t.checked }); patchAlim(id); }
    else if (act === 'rule-apply') { ui.rulesApply = t.value; refreshRulesSide(); }
    else if (act === 'def-part') ui.defPart = t.value;
    else if (act === 'photo' && t.files && t.files[0]) { const carId = currentStaffCarId(t); const f = t.files[0]; t.value = ''; addPhoto(carId, t.dataset.slot, f); }
    else if (act === 'photo-defect' && t.files && t.files.length) { const carId = currentStaffCarId(t); const fs = Array.from(t.files); t.value = ''; addDefects(carId, fs, ui.defPart); }
    else if (act === 'tour-photo' && t.files && t.files[0]) {
      const f = t.files[0]; t.value = '';
      const c1 = C.car(FEATURED);
      const empty = D.SLOTS.find(sl => !c1.photos[sl.id]);
      (empty ? addPhoto(FEATURED, empty.id, f) : addDefects(FEATURED, [f], 'front_bumper')).then(n => {
        if (!n) return;
        toast('사진을 올렸습니다 · 고객 리포트 사진에 붙었습니다');
        const rep = $('[data-live-report]');
        const ph = rep && $$('[data-testid="report-photo"]', rep).pop();
        if (ph) { scrollWithin(ph, 'nearest'); ph.classList.add('flash'); }
      });
    }
  });
  function patchAdminList() {
    const r = route();
    const tmp = document.createElement('div');
    tmp.innerHTML = V.adminCars({ filter: ui.adminFilter, q: ui.adminQ, carId: r.carId, alim: ui.alim[r.carId] || {} });
    const a = $('.tbody'); const b = $('.tbody', tmp);
    if (a && b) a.innerHTML = b.innerHTML;
  }
  function patchAlim(id) {
    const c = C.car(id);
    if (!c) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = V.adminCars({ filter: ui.adminFilter, q: ui.adminQ, carId: id, alim: ui.alim[id] || {} });
    // 미리보기 · 보내기 버튼 · 이유 · 번호 오류만 바꾼다 (입력 칸은 그대로)
    const sendWrap = $('[data-testid="alim-send"]') && $('[data-testid="alim-send"]').parentElement;
    const fSend = $('[data-testid="alim-send"]', tmp);
    if (sendWrap && fSend) sendWrap.innerHTML = fSend.parentElement.innerHTML;
    const phone = $('#al-phone');
    const fPhone = $('#al-phone', tmp);
    if (phone && fPhone) {
      const inv = fPhone.getAttribute('aria-invalid');
      if (inv) { phone.setAttribute('aria-invalid', inv); phone.setAttribute('aria-describedby', 'al-phone-e'); } else { phone.removeAttribute('aria-invalid'); phone.removeAttribute('aria-describedby'); }
      const err = $('#al-phone-e'); const fErr = $('#al-phone-e', tmp);
      if (err && !fErr) err.remove();
      if (!err && fErr) phone.insertAdjacentElement('afterend', fErr);
    }
  }

  document.addEventListener('keydown', e => {
    const t = e.target;
    if (e.key === 'Escape' && (ui.viewer || ui.modal || ui.confirm)) { e.preventDefault(); closeLayer(); return; }
    if (ui.viewer && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); moveViewer(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (t.dataset && t.dataset.act === 'panel-um' && e.key === 'Enter') {
      e.preventDefault();
      const root = t.closest('[data-staff-root]');
      const nb = root && $('[data-testid="panel-next"]', root);
      if (nb) nb.click();
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('g[role="button"]')) { e.preventDefault(); t.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    // 대화 상자 안에서 Tab 돌리기
    if (e.key === 'Tab' && (ui.viewer || ui.modal || ui.confirm)) {
      const box = $('#layer [role="dialog"]');
      if (!box) return;
      const f = $$('a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])', box);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  // 뷰어 밀어 넘기기
  let sx = null;
  document.addEventListener('pointerdown', e => { if (e.target.closest('[data-act="viewer-swipe"]')) sx = e.clientX; });
  document.addEventListener('pointerup', e => { if (sx == null) return; const d = e.clientX - sx; sx = null; if (Math.abs(d) > 40) moveViewer(d < 0 ? 1 : -1); });
  // 폼 제출(엔터) 막기
  document.addEventListener('submit', e => { e.preventDefault(); const b = $('[data-testid="staff-car-save"]'); if (b) b.click(); });

  window.addEventListener('hashchange', () => { ui.formErrs = null; ui.viewer = null; ui.confirm = null; if (ui.modal) ui.modal = null; render(); const r = route(); if (r.name !== 'home' && !document.body.classList.contains('fit')) window.scrollTo(0, 0); });
  pcQuery.addEventListener('change', render);
  // 사진 저장 실패 알림 등
  window.addEventListener('unhandledrejection', ev => { ev.preventDefault(); toast('저장하지 못했습니다. 다시 시도해 주세요.'); });

  C.load();
  render();
  resumePending();
})();
