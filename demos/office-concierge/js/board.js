/* 매니저 통합 예약판: 회의실 × 시간 격자. 끌어서 옮기기·길이 바꾸기·새 예약. */
(function () {
  const D = window.D;
  const ic = (n, s) => window.icon(n, s || 18);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r) => (r || document).querySelector(s);
  const ROOM_COL = 136, ROW_H = 76, SLOTS = (D.CLOSE - D.OPEN) / 30;
  const B = { date: D.todayKey, sel: null, mode: null, draft: null, confirmCancel: false, slot: 34 };
  let root, drag = null;

  const isPast = (b) => b.date < D.todayKey || (b.date === D.todayKey && b.s < D.NOW);
  const coName = (b) => (b.co ? D.company(b.co).name : b.who);
  const x = (min) => ((min - D.OPEN) / 30) * B.slot;
  const nowStamp = () => D.hm(D.NOW);

  function shell() {
    const nav = [['grid', '통합 예약판', '', true], ['file', '외부 대관', '2'], ['building', '입주사·계정'], ['inbox', '요청함', '3'], ['receipt', '청구서'], ['car', '주차 관리'], ['notice', '공지·제휴·사진'], ['history', '변경 기록']];
    root.innerHTML = `<div class="desk-scroll"><div class="desk">
      <aside class="side"><div class="wordmark">OFFICE <small>매니저</small></div>
        ${nav.map(([i, t, n, on]) => `<a href="#board" class="${on ? 'is-on' : ''}" data-nav="${on ? '' : t}">${ic(i)}<span>${t}</span>${n ? `<em>${n}</em>` : ''}</a>`).join('')}
        <div class="me"><span class="avatar">윤</span><div>윤하린<div style="font-size:11.5px;color:rgba(255,255,255,.4)">오피스 매니저</div></div></div>
      </aside>
      <div class="main">
        <div class="mhead"><h2>통합 예약판</h2>
          <div class="datenav"><button class="icon-btn" type="button" data-b="prev" aria-label="전날">${ic('left')}</button><b data-date></b><button class="icon-btn" type="button" data-b="next" aria-label="다음 날">${ic('right')}</button>
            <button class="btn btn--secondary btn--sm" type="button" data-b="today" style="margin-left:6px">오늘</button></div>
          <div class="right"><button class="btn btn--primary btn--sm" type="button" data-b="new">${ic('plus', 16)} 새 예약</button></div></div>
        <div class="stats" data-stats></div>
        <div class="bwrap"><div class="board" data-board></div><aside class="dpanel" data-panel></aside></div>
      </div></div></div>
      <div class="dtoast" data-toast role="status" aria-live="polite"></div>`;
  }

  function measure() {
    const board = $('[data-board]', root);
    const avail = board.clientWidth - 48 - ROOM_COL;
    B.slot = Math.max(28, Math.floor(avail / SLOTS));
  }

  function renderStats() {
    const list = D.dayBookings(B.date);
    const mem = list.filter((b) => b.kind === 'member');
    const ext = list.filter((b) => b.kind === 'ext');
    const used = list.filter((b) => b.kind !== 'block').reduce((n, b) => n + (b.e - b.s), 0);
    const pct = Math.round(used / (D.ROOMS.length * (D.CLOSE - D.OPEN)) * 100);
    const freeNow = B.date === D.todayKey ? D.ROOMS.filter((r) => !list.some((b) => b.room === r.id && b.s <= D.NOW && D.NOW < b.e)).length + '곳' : '—';
    $('[data-stats]', root).innerHTML = `<div><small>입주사 예약</small><b>${mem.length}건</b></div><div><small>이용률</small><b>${pct}%</b></div><div><small>외부 대관</small><b>${ext.length}건</b></div><div><small>지금 빈 회의실</small><b>${freeNow}</b></div>
      <div class="legend"><span><i class="lg-a"></i>입주사 예약</span><span><i class="lg-b"></i>외부 대관</span><span><i class="lg-c"></i>막아 둔 시간</span><span><i class="lg-d"></i>선택</span></div>`;
    $('[data-date]', root).textContent = D.dlabel(B.date, true);
  }

  function blockHTML(b) {
    const w = x(b.e) - x(b.s) - 3;
    const cls = ['bk', w < 60 ? 'is-short' : '', b.kind === 'ext' ? 'is-ext' : '', b.kind === 'block' ? 'is-block' : '', b.id === B.sel ? 'is-sel' : '', isPast(b) && b.kind === 'member' ? 'is-past' : '', b.who === D.ME.name ? 'is-mine' : ''].join(' ');
    const label = b.kind === 'member' ? coName(b) : b.title;
    return `<div class="${cls}" data-id="${b.id}" style="left:${x(b.s) + 1.5}px;width:${w}px" title="${esc(label)} · ${D.hm(b.s)} – ${D.hm(b.e)}">
      <b>${esc(label)}</b><span>${w > 70 ? `${D.hm(b.s)} – ${D.hm(b.e)}` : D.hm(b.s)}</span>${b.kind === 'member' && !isPast(b) ? '<i class="bk__h"></i>' : ''}</div>`;
  }

  function renderBoard() {
    measure();
    const list = D.dayBookings(B.date);
    const W = B.slot * SLOTS;
    let hours = '';
    for (let m = D.OPEN; m <= D.CLOSE; m += 60) hours += `<span style="left:${x(m)}px">${D.hm(m)}</span>`;
    const rows = D.ROOMS.map((r) => `<div class="brow"><div class="broom"><b>${r.name}</b><span>${r.floor} · ${r.cap}인 · ${r.rate}코인/30분</span></div>
      <div class="lane" data-room="${r.id}" style="width:${W}px">${list.filter((b) => b.room === r.id).map(blockHTML).join('')}</div></div>`).join('');
    const now = B.date === D.todayKey ? `<div class="now" data-t="${nowStamp()}" style="left:${ROOM_COL + x(D.NOW)}px"></div>` : '';
    const ghost = B.mode === 'new' && B.draft && B.draft.date === B.date ? B.draft : null;
    $('[data-board]', root).innerHTML = `<div class="bgrid" style="--slot:${B.slot}px;width:${ROOM_COL + W}px;position:relative">
      <div class="bhours" style="width:${W}px">${hours}</div>
      <div class="brows">${rows}${now}</div><div class="drag-tip" data-tip></div></div>
      <div class="board-hint"><span>${ic('grid', 15)} 빈칸을 끌면 새 예약</span><span>블록을 끌면 시간·회의실 옮기기</span><span>오른쪽 끝을 끌면 길이 바꾸기</span><span>30분 단위로 맞춰져요</span></div>`;
    if (ghost) {
      const lane = $(`.lane[data-room="${ghost.room}"]`, root);
      lane.insertAdjacentHTML('beforeend', `<div class="bk is-ghost" style="left:${x(ghost.s) + 1.5}px;width:${x(ghost.e) - x(ghost.s) - 3}px"><b>새 예약</b><span>${D.hm(ghost.s)} – ${D.hm(ghost.e)}</span></div>`);
    }
  }

  function timeOptions(from, to, val) { let o = ''; for (let t = from; t <= to; t += 30) o += `<option value="${t}"${t === val ? ' selected' : ''}>${D.hm(t)}</option>`; return o; }

  function renderPanel() {
    const p = $('[data-panel]', root);
    let card = '';
    const b = B.sel && D.bookings.find((v) => v.id === B.sel);
    if (B.mode === 'new' && B.draft) {
      const d = B.draft;
      card = `<div class="dp-card"><div style="display:flex;justify-content:space-between;align-items:center"><h3>새 예약</h3><button class="icon-btn" type="button" data-b="close" aria-label="닫기">${ic('close')}</button></div>
        <div class="field"><label class="field__label">회의실</label><select class="input" data-f="room">${D.ROOMS.map((r) => `<option value="${r.id}"${r.id === d.room ? ' selected' : ''}>${r.name} · ${r.floor}</option>`).join('')}</select></div>
        <div class="row2"><div class="field"><label class="field__label">시작</label><select class="input" data-f="s">${timeOptions(D.OPEN, D.CLOSE - 30, d.s)}</select></div><div class="field"><label class="field__label">끝</label><select class="input" data-f="e">${timeOptions(D.OPEN + 30, D.CLOSE, d.e)}</select></div></div>
        <div class="field"><label class="field__label">입주사</label><select class="input" data-f="co">${D.COMPANIES.map((c) => `<option value="${c.id}"${c.id === d.co ? ' selected' : ''}>${c.name} · ${c.unit}</option>`).join('')}</select></div>
        <div class="field"><label class="field__label">회의 이름</label><input class="input" data-f="title" placeholder="예: 고객 미팅" value="${esc(d.title || '')}"></div>
        <div class="field__msg" data-err></div>
        <div class="row2"><button class="btn btn--secondary" type="button" data-b="close">닫기</button><button class="btn btn--primary" type="button" data-b="saveNew">예약 만들기</button></div></div>`;
    } else if (b) {
      const r = D.room(b.room);
      const badge = b.kind === 'ext' ? '<span class="badge badge--line">외부 대관 · 확정</span>' : b.kind === 'block' ? '<span class="badge">막아 둔 시간</span>' : isPast(b) ? '<span class="badge">지난 예약</span>' : '<span class="badge badge--ok">예약 확정</span>';
      const editable = b.kind === 'member' && !isPast(b);
      card = `<div class="dp-card"><div style="display:flex;justify-content:space-between;align-items:center">${badge}<button class="icon-btn" type="button" data-b="close" aria-label="닫기">${ic('close')}</button></div>
        <h3>${esc(b.title)}</h3>
        <div class="kv"><span>${b.kind === 'member' ? '입주사' : '구분'}</span><b>${b.co ? `${D.company(b.co).name} · ${D.company(b.co).unit}` : b.kind === 'ext' ? '외부 고객' : '시설 점검'}</b>
          <span>${b.kind === 'member' ? '예약자' : '담당'}</span><b>${esc(b.who)}</b><span>회의실</span><b>${r.name} · ${r.floor}</b>
          <span>시간</span><b class="num">${D.hm(b.s)} – ${D.hm(b.e)}</b>${b.kind === 'member' ? `<span>코인</span><b class="num">${D.cost(b.room, b.s, b.e)}개</b>` : ''}</div>
        ${editable ? (B.confirmCancel
          ? `<div class="card" style="padding:14px;font-size:13.5px;line-height:20px">예약을 취소하면 코인이 돌아가고, 예약자에게 취소 알림이 가요.</div>
             <div class="row2"><button class="btn btn--secondary" type="button" data-b="keep">그대로 두기</button><button class="btn btn--primary" type="button" data-b="cancelDo">취소하기</button></div>`
          : `<div class="row2"><div class="field"><label class="field__label">시작</label><select class="input" data-f="s">${timeOptions(D.OPEN, D.CLOSE - 30, b.s)}</select></div><div class="field"><label class="field__label">끝</label><select class="input" data-f="e">${timeOptions(D.OPEN + 30, D.CLOSE, b.e)}</select></div></div>
             <div class="field__msg" data-err></div>
             <button class="btn btn--primary btn--block" type="button" data-b="saveTime">시간 저장</button>
             <button class="btn btn--text btn--block" type="button" data-b="cancelAsk" style="color:var(--err)">예약 취소</button>`)
          : b.kind === 'ext' ? `<div class="t-small ink-3" style="line-height:20px">외부 대관은 문의 → 견적 → 계약 → 확정 순서로 ‘외부 대관’ 메뉴에서 관리해요. 대관 시간에는 이 방에 입주사 예약이 들어오지 않아요.</div>
             <div style="display:flex;gap:6px;flex-wrap:wrap">${['문의', '견적', '계약', '확정'].map((s, i) => `<span class="badge badge--plain ${i === 3 ? 'badge--navy' : ''}">${s}</span>`).join('')}</div>`
          : b.kind === 'block' ? '<div class="t-small ink-3" style="line-height:20px">점검 시간에는 멤버 앱에서 이 방이 ‘예약 불가’로 보여요.</div>' : '<div class="t-small ink-3">지난 예약은 바꿀 수 없어요.</div>'}
      </div>`;
    } else {
      card = `<div class="dp-empty"><b style="color:var(--ink);display:block;margin-bottom:6px;font-size:14px">예약을 골라 보세요</b>블록을 누르면 내용이 여기 나와요. 끌어서 옮기거나, 오른쪽 끝을 끌어 길이를 바꿀 수 있어요. 다른 예약과 겹치면 원래 자리로 돌아가요.</div>`;
    }
    p.innerHTML = `<div class="t-label">${B.mode === 'new' ? '새 예약' : '예약 내용'}</div>${card}
      <div class="t-label" style="margin-top:6px">오늘 변경 기록</div>
      <div class="log">${D.changeLog.slice(0, 5).map((l) => `<div class="${l.fresh ? 'is-new' : ''}"><time>${l.t}</time><span>${esc(l.text)}</span></div>`).join('')}</div>`;
    D.changeLog.forEach((l) => { l.fresh = false; });
  }

  function render() { renderStats(); renderBoard(); renderPanel(); }
  function refresh() { if (!drag) render(); }

  let tt;
  function toast(msg) { const t = $('[data-toast]', root); t.innerHTML = `${ic('check', 16)}<span>${msg}</span>`; t.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('is-on'), 2800); }
  function log(text) { D.changeLog.unshift({ t: nowStamp(), text, fresh: true }); }
  function changed(b, before) {
    log(`${before} → ${D.room(b.room).name} ${D.hm(b.s)} – ${D.hm(b.e)} · ${coName(b)}`);
    if (window.App) window.App.refresh();
  }
  const where = (b) => `${D.room(b.room).name} ${D.hm(b.s)} – ${D.hm(b.e)}`;

  /* ---------- 끌기 ---------- */
  function onDown(e) {
    if (e.button !== 0) return;
    const lane = e.target.closest('.lane'); if (!lane) return;
    const el = e.target.closest('.bk');
    const rows = [...root.querySelectorAll('.lane')];
    if (el && !el.classList.contains('is-ghost')) {
      const b = D.bookings.find((v) => v.id === el.dataset.id);
      if (b.kind !== 'member' || isPast(b)) { B.sel = b.id; B.mode = null; B.confirmCancel = false; render(); return; }
      drag = { mode: e.target.closest('.bk__h') ? 'resize' : 'move', b, el, x0: e.clientX, y0: e.clientY, row0: rows.indexOf(lane), moved: false, s: b.s, e: b.e, room: b.room };
    } else {
      const r = lane.getBoundingClientRect();
      const slot = Math.floor((e.clientX - r.left) / B.slot);
      const s0 = D.OPEN + Math.max(0, Math.min(SLOTS - 1, slot)) * 30;
      B.mode = null; B.draft = null;
      const g = document.createElement('div'); g.className = 'bk is-ghost'; lane.appendChild(g);
      drag = { mode: 'create', lane, room: lane.dataset.room, s0, el: g, x0: e.clientX, y0: e.clientY, moved: false, s: s0, e: s0 + 30 };
      place(g, s0, s0 + 30); g.innerHTML = `<b>새 예약</b><span>${D.hm(s0)}</span>`;
    }
    root.querySelector('.brows').setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function place(el, s, e) { el.style.left = x(s) + 1.5 + 'px'; el.style.width = x(e) - x(s) - 3 + 'px'; }
  function tip(text, el) {
    const t = $('[data-tip]', root); const g = root.querySelector('.bgrid').getBoundingClientRect(); const r = el.getBoundingClientRect();
    t.textContent = text; t.style.left = r.left - g.left + r.width / 2 + 'px'; t.style.top = r.top - g.top + 'px'; t.classList.add('is-on');
  }
  function onMove(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    drag.moved = true;
    const dS = Math.round(dx / B.slot) * 30;
    if (drag.mode === 'move') {
      const len = drag.b.e - drag.b.s;
      const row = Math.max(0, Math.min(D.ROOMS.length - 1, drag.row0 + Math.round(dy / ROW_H)));
      drag.room = D.ROOMS[row].id;
      drag.s = Math.max(D.OPEN, Math.min(D.CLOSE - len, drag.b.s + dS)); drag.e = drag.s + len;
      drag.el.classList.add('is-drag');
      drag.el.style.transform = `translateY(${(row - drag.row0) * ROW_H}px) scale(1.02)`;
    } else if (drag.mode === 'resize') {
      drag.e = Math.max(drag.b.s + 30, Math.min(D.CLOSE, drag.b.e + dS));
      drag.el.classList.add('is-drag'); drag.el.style.transform = 'none';
    } else {
      const r = drag.lane.getBoundingClientRect();
      const cur = D.OPEN + Math.max(0, Math.min(SLOTS - 1, Math.floor((e.clientX - r.left) / B.slot))) * 30;
      drag.s = Math.min(drag.s0, cur); drag.e = Math.max(drag.s0, cur) + 30;
    }
    place(drag.el, drag.s, drag.e);
    const bad = bad_(drag);
    drag.el.classList.toggle('is-bad', !!bad);
    const span = drag.el.querySelector('span'); if (span) span.textContent = `${D.hm(drag.s)} – ${D.hm(drag.e)}`;
    tip(bad ? bad : `${D.room(drag.room).name} · ${D.hm(drag.s)} – ${D.hm(drag.e)}`, drag.el);
  }
  function bad_(d) {
    if (B.date < D.todayKey || (B.date === D.todayKey && d.s < D.NOW)) return '지난 시간이에요';
    if (D.overlaps(B.date, d.room, d.s, d.e, d.b && d.b.id)) return '다른 예약과 겹쳐요';
    return '';
  }
  function onUp() {
    if (!drag) return;
    const d = drag; drag = null;
    $('[data-tip]', root).classList.remove('is-on');
    if (d.mode === 'create') {
      const bad = bad_(d);
      if (bad) { d.el.classList.add('is-shake'); setTimeout(render, 360); toast(bad === '지난 시간이에요' ? '지난 시간에는 예약할 수 없어요' : '다른 예약과 겹쳐서 만들 수 없어요'); return; }
      B.sel = null; B.mode = 'new'; B.draft = { date: B.date, room: d.room, s: d.s, e: d.moved ? d.e : d.s + 60 > D.CLOSE ? d.s + 30 : d.s + 60, co: 'c2', title: '' };
      if (D.overlaps(B.date, d.room, B.draft.s, B.draft.e)) B.draft.e = B.draft.s + 30;
      render(); const t = $('[data-f="title"]', root); if (t) t.focus();
      return;
    }
    if (!d.moved) { B.sel = d.b.id; B.mode = null; B.confirmCancel = false; render(); return; }
    const bad = bad_(d);
    if (bad || (d.s === d.b.s && d.e === d.b.e && d.room === d.b.room)) {
      if (bad) { d.el.classList.add('is-shake'); toast('다른 예약과 겹쳐서 원래 자리로 돌려놨어요'); }
      setTimeout(render, bad ? 360 : 0); return;
    }
    const before = where(d.b);
    d.b.s = d.s; d.b.e = d.e; d.b.room = d.room; B.sel = d.b.id; B.mode = null;
    changed(d.b, before);
    render();
    toast(`${where(d.b)}(으)로 바꿨어요 · 예약자에게 변경 알림을 보냈어요`);
  }

  /* ---------- 버튼 ---------- */
  function onClick(e) {
    const nav = e.target.closest('[data-nav]');
    if (nav && nav.dataset.nav) { e.preventDefault(); toast(`‘${nav.dataset.nav}’ 화면도 같은 디자인 시스템으로 그려요`); return; }
    const t = e.target.closest('[data-b]'); if (!t) return;
    const a = t.dataset.b;
    const val = (f) => { const el = $(`[data-f="${f}"]`, root); return el ? el.value : null; };
    const err = (m) => { const el = $('[data-err]', root); if (el) { el.className = 'field__msg is-error'; el.innerHTML = `${ic('alert', 14)} ${m}`; } };
    if (a === 'prev' || a === 'next') { B.date = D.addDays(B.date, a === 'prev' ? -1 : 1); B.sel = null; B.mode = null; render(); }
    else if (a === 'today') { B.date = D.todayKey; B.sel = null; B.mode = null; render(); }
    else if (a === 'close') { B.sel = null; B.mode = null; B.draft = null; B.confirmCancel = false; render(); }
    else if (a === 'new') {
      let s = B.date === D.todayKey ? Math.ceil(D.NOW / 30) * 30 : 10 * 60; let found = null;
      for (; s + 60 <= D.CLOSE && !found; s += 30) { const r = D.ROOMS.find((rm) => !D.overlaps(B.date, rm.id, s, s + 60)); if (r) found = { room: r.id, s }; }
      if (!found) { toast('이날은 빈 시간이 없어요'); return; }
      B.sel = null; B.mode = 'new'; B.draft = { date: B.date, room: found.room, s: found.s, e: found.s + 60, co: 'c2', title: '' }; render();
    } else if (a === 'saveNew') {
      const d = { room: val('room'), s: +val('s'), e: +val('e'), co: val('co'), title: val('title').trim() || '회의' };
      if (d.e <= d.s) return err('끝나는 시각이 시작보다 늦어야 해요.');
      if (B.date === D.todayKey && d.s < D.NOW) return err('지난 시간에는 예약할 수 없어요.');
      if (D.overlaps(B.date, d.room, d.s, d.e)) return err('이 시간엔 다른 예약이 있어요.');
      const PEOPLE = { c1: '오태윤', c2: '박도현', c3: '이하준', c4: '최유나', c5: '정민지', c6: '한지우' };
      const b = { id: D.newId(), date: B.date, room: d.room, s: d.s, e: d.e, title: d.title, co: d.co, who: PEOPLE[d.co], kind: 'member' };
      D.bookings.push(b); log(`${where(b)} · ${coName(b)} 예약을 매니저가 만들었어요`);
      B.mode = null; B.draft = null; B.sel = b.id; render(); if (window.App) window.App.refresh();
      toast(`${where(b)} 예약을 만들었어요`);
    } else if (a === 'saveTime') {
      const b = D.bookings.find((v) => v.id === B.sel); const s = +val('s'), en = +val('e');
      if (en <= s) return err('끝나는 시각이 시작보다 늦어야 해요.');
      if (B.date === D.todayKey && s < D.NOW) return err('지난 시간으로는 옮길 수 없어요.');
      if (D.overlaps(B.date, b.room, s, en, b.id)) return err('이 시간엔 다른 예약이 있어요.');
      if (s === b.s && en === b.e) return err('바뀐 내용이 없어요.');
      const before = where(b); b.s = s; b.e = en; changed(b, before); render(); toast('시간을 바꾸고 예약자에게 알렸어요');
    } else if (a === 'cancelAsk') { B.confirmCancel = true; renderPanel(); }
    else if (a === 'keep') { B.confirmCancel = false; renderPanel(); }
    else if (a === 'cancelDo') {
      const i = D.bookings.findIndex((v) => v.id === B.sel); const b = D.bookings[i];
      D.bookings.splice(i, 1); log(`${where(b)} · ${coName(b)} 예약을 매니저가 취소했어요`);
      B.sel = null; B.confirmCancel = false; render(); if (window.App) window.App.refresh();
      toast('예약을 취소하고 코인을 돌려줬어요');
    }
  }
  function onChange(e) {
    const f = e.target.dataset.f; if (!f || B.mode !== 'new' || !B.draft) return;
    if (f === 'room') B.draft.room = e.target.value;
    else if (f === 's' || f === 'e') B.draft[f] = +e.target.value;
    else if (f === 'co') B.draft.co = e.target.value;
    else return;
    if (B.draft.e > B.draft.s) renderBoard();
  }

  function init() {
    root = document.getElementById('board-root'); if (!root) return;
    shell(); render();
    const brd = $('[data-board]', root);
    brd.addEventListener('pointerdown', onDown);
    brd.addEventListener('pointermove', onMove);
    brd.addEventListener('pointerup', onUp);
    brd.addEventListener('pointercancel', () => { drag = null; render(); });
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', (e) => { if (e.target.dataset.f === 'title' && B.draft) B.draft.title = e.target.value; });
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!drag) renderBoard(); }, 120); });
  }
  window.Board = { refresh, init };
  document.addEventListener('DOMContentLoaded', init);
})();
