/* 멤버 앱 시안: 폰 프레임 안에서 화면끼리 이동한다. */
(function () {
  const D = window.D;
  const ic = (n, s) => window.icon(n, s || 20);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r) => (r || document).querySelector(s);

  const S = {
    stack: [{ name: 'login', p: {} }],
    calY: 2026, calM: 11,
    selDay: D.todayKey,
    draft: { date: D.todayKey, start: 15 * 60 + 30, dur: 60, room: null, title: '' },
    infoTab: 'notice',
    invLoaded: false,
    preview: false
  };

  /* ---------- 공용 조각 ---------- */
  const STATUS = (dark) => `<div class="status${dark ? ' is-dark' : ''}"><span class="num">10:12</span><span class="status__r">
<svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx=".8"/><rect x="5" y="5.5" width="3" height="6.5" rx=".8"/><rect x="10" y="3" width="3" height="9" rx=".8"/><rect x="15" y="0" width="3" height="12" rx=".8"/></svg>
<svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M1.5 4.2a9.5 9.5 0 0 1 13 0M4 6.9a6 6 0 0 1 8 0"/><circle cx="8" cy="9.6" r="1.2" fill="currentColor" stroke="none"/></svg>
<svg width="27" height="13" viewBox="0 0 27 13" fill="none"><rect x=".5" y=".5" width="23" height="12" rx="3.5" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="16" height="9" rx="2" fill="currentColor"/><path d="M25 4.5v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".4"/></svg></span></div>`;
  const TABS = [['home', '홈', 'home', 'home'], ['book', '예약', 'calendar', 'book'], ['bill', '청구서', 'receipt', 'invoices'], ['park', '주차', 'car', 'parking'], ['info', '안내', 'notice', 'info']];
  const tabbar = (on) => `<nav class="tabbar${on ? '' : ' is-hidden'}">${TABS.map(([k, l, i]) => `<button type="button" data-tab="${k}" class="${on === k ? 'is-on' : ''}">${ic(i, 24)}<span>${l}</span></button>`).join('')}</nav>`;
  const appbar = (title, right) => `<header class="appbar"><button class="icon-btn" type="button" data-back aria-label="뒤로">${ic('left', 22)}</button><div class="appbar__t">${title}</div><div class="appbar__r">${right || ''}</div></header>`;
  const steps = (n) => `<div class="steps">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'is-on' : ''}"></i>`).join('')}</div>`;
  const art = (r, cls) => `<div class="room__ph ${cls || ''}">${D.roomArt(r)}</div>`;
  const timeRange = (b) => `${D.hm(b.s)} – ${D.hm(b.e)}`;
  const coinsLeft = () => D.MONTHLY_COINS - D.coinsUsed();
  const shortDate = (k) => { const d = D.fromKey(k); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${D.DOW[d.getDay()]})`; };
  function bkState(b) {
    if (b.date < D.todayKey || (b.date === D.todayKey && b.e <= D.NOW)) return ['지난 예약', ''];
    if (b.date === D.todayKey && b.s <= D.NOW) return ['이용 중', 'badge--navy'];
    return ['예약 확정', 'badge--ok'];
  }
  function bkCard(b) {
    const r = D.room(b.room);
    const d = D.fromKey(b.date);
    const today = b.date === D.todayKey;
    return `<div class="card card--press bk-card" data-go="detail" data-id="${b.id}">
      <div class="bk-card__time"><b class="num">${today ? D.hm(b.s) : d.getDate()}</b><span>${today ? '오늘' : (d.getMonth() + 1) + '월 ' + D.DOW[d.getDay()]}</span></div>
      <div><div class="bk-card__room">${esc(b.title || r.name)}</div><div class="bk-card__sub num">${r.name} · ${r.floor} · ${timeRange(b)}</div></div>
      <span class="ink-3">${ic('right', 18)}</span></div>`;
  }
  const upcoming = () => D.mine().filter((b) => b.date > D.todayKey || (b.date === D.todayKey && b.e > D.NOW));

  /* ---------- 화면 ---------- */
  const SCREENS = {};

  SCREENS.login = {
    dark: true,
    render: () => `<div class="login">
      <div class="login__mark">OFFICE</div>
      <h1>어서 오세요.</h1>
      <p>회의실 예약부터 청구서, 주차까지<br>한곳에서 챙기세요.</p>
      <form class="login__form" data-form="login" novalidate>
        <input class="input" type="email" name="email" placeholder="회사 이메일" value="seoyun.kim@example.com" autocomplete="off" aria-label="이메일">
        <input class="input" type="password" name="pw" placeholder="비밀번호" aria-label="비밀번호">
        <div class="login__err" data-err>시안에서는 아무 비밀번호나 넣으면 들어가요.</div>
        <button class="btn btn--primary btn--block" type="submit">로그인</button>
        <div class="login__links"><button type="button" data-act="forgot">비밀번호 찾기</button><button type="button" data-act="lang">${ic('globe', 16)} 한국어</button></div>
      </form></div>`
  };

  SCREENS.home = {
    tab: 'home',
    render: () => {
      const used = D.coinsUsed();
      const left = D.MONTHLY_COINS - used;
      const todays = D.mine().filter((b) => b.date === D.todayKey);
      const inv = D.invoices[0];
      const carsN = D.cars.length;
      return `<div class="scroll">
        <div class="hello"><div><small>12월 4일 금요일 · 하늘결 파트너스</small><b>서윤 님, 좋은 아침이에요</b></div>
          <button class="icon-btn" type="button" data-tab="info" aria-label="알림">${ic('bell', 22)}</button></div>
        <div class="card card--navy card--press coin-card" data-tab="book">
          <div class="card__head"><span class="card__title">${ic('coin', 16)} 이번 달 회의실 코인</span><span class="t-cap" style="color:rgba(255,255,255,.5)">12월 31일까지</span></div>
          <div class="coin-card__n num">${left}<small>/ ${D.MONTHLY_COINS}</small></div>
          <div class="meter"><i style="width:${Math.max(0, left / D.MONTHLY_COINS * 100)}%"></i></div>
          <div class="coin-card__foot"><span class="num">${used}코인 사용</span><span style="display:inline-flex;align-items:center;gap:2px">회의실 예약 ${ic('right', 14)}</span></div>
        </div>
        <div class="sec-t"><h4>오늘 예약</h4><button type="button" data-tab="book">전체 ${ic('right', 14)}</button></div>
        <div class="stack">${todays.length ? todays.map(bkCard).join('') : `<div class="day-empty">오늘은 예약이 없어요.</div>`}</div>
        <div class="duo" style="margin-top:10px">
          <div class="card card--press mini-stat" data-go="invoice" data-id="${inv.id}"><span class="t-cap">${ic('receipt', 15)} 12월 청구서</span><b class="num">${D.won(inv.total)}</b><span>${inv.when}까지</span></div>
          <div class="card card--press mini-stat" data-tab="park"><span class="t-cap">${ic('car', 15)} 오늘 방문 주차</span><b class="num">${carsN}대 등록</b><span>하루 2대까지</span></div>
        </div>
        <div class="sec-t"><h4>예약 달력</h4></div>
        ${calendar()}
        <div class="day-list">${dayList()}</div>
        <div class="sec-t"><h4>공지</h4><button type="button" data-tab="info">더 보기 ${ic('right', 14)}</button></div>
        <div class="list">${D.notices.slice(0, 2).map(noticeRow).join('')}</div>
      </div>`;
    }
  };

  function calendar() {
    const y = S.calY, m = S.calM;
    const first = new Date(y, m, 1);
    const startDow = first.getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const mineDays = new Set(D.mine().map((b) => b.date));
    let cells = '';
    for (let i = 0; i < startDow; i++) { const d = new Date(y, m, i - startDow + 1); cells += `<button type="button" class="cal__d is-out" disabled><span>${d.getDate()}</span></button>`; }
    for (let d = 1; d <= days; d++) {
      const k = D.key(new Date(y, m, d));
      const cls = ['cal__d', k === D.todayKey ? 'is-today' : '', k === S.selDay ? 'is-sel' : '', k < D.todayKey ? 'is-past' : ''].join(' ');
      cells += `<button type="button" class="${cls}" data-act="day" data-k="${k}"><span>${d}</span>${mineDays.has(k) ? '<i></i>' : ''}</button>`;
    }
    return `<div class="cal"><div class="cal__head"><button class="icon-btn" type="button" data-act="calPrev" aria-label="이전 달">${ic('left', 18)}</button><b class="num">${y}년 ${m + 1}월</b><button class="icon-btn" type="button" data-act="calNext" aria-label="다음 달">${ic('right', 18)}</button></div>
      <div class="cal__grid">${D.DOW.map((w) => `<div class="cal__dow">${w}</div>`).join('')}${cells}</div></div>`;
  }
  function dayList() {
    const list = D.mine().filter((b) => b.date === S.selDay);
    const label = S.selDay === D.todayKey ? '오늘' : shortDate(S.selDay);
    if (!list.length) return `<div class="day-empty">${label}은 예약이 없어요. <button class="btn btn--text btn--sm" type="button" data-act="bookOn" data-k="${S.selDay}" style="height:28px;padding:0 6px;color:var(--ink)">이날 예약하기</button></div>`;
    return `<div class="stack">${list.map(bkCard).join('')}</div>`;
  }
  const noticeRow = (n) => `<div class="row notice-row" data-go="notice" data-id="${n.id}"><div class="row__main"><div class="row__title">${n.pin ? '<span class="pin">고정</span>' : ''}${esc(n.title)}</div><div class="row__sub">${n.date}</div></div><span class="row__end">${ic('right', 18)}</span></div>`;

  SCREENS.book = {
    tab: 'book',
    render: () => {
      const up = upcoming();
      const past = D.mine().filter((b) => !up.includes(b)).reverse();
      return `<div class="scroll">
        <div class="page-title">예약</div>
        <div class="card" style="padding:20px">
          <div class="t-head">회의실 예약하기</div>
          <p class="t-small ink-3" style="margin:4px 0 16px">시간을 먼저 고르면 그 시간에 비어 있는 방만 보여 드려요.</p>
          <button class="btn btn--primary btn--block" type="button" data-act="newBooking">${ic('plus', 18)} 시간 고르기</button>
          <div class="t-cap ink-3 num" style="margin-top:12px;text-align:center">이번 달 남은 코인 ${coinsLeft()}개</div>
        </div>
        <div class="sec-t"><h4>다가오는 예약</h4><span class="t-cap ink-3">${up.length}건</span></div>
        <div class="stack">${up.length ? up.map(bkCard).join('') : `<div class="day-empty">다가오는 예약이 없어요.</div>`}</div>
        <div class="sec-t"><h4>지난 예약</h4></div>
        <div class="list">${past.map((b) => { const r = D.room(b.room); return `<div class="row" data-go="detail" data-id="${b.id}"><div class="row__icon">${ic('door', 18)}</div><div class="row__main"><div class="row__title">${esc(b.title)}</div><div class="row__sub num">${shortDate(b.date)} · ${r.name} · ${timeRange(b)}</div></div><span class="row__end">${ic('right', 18)}</span></div>`; }).join('') || '<div class="day-empty">지난 예약이 없어요.</div>'}</div>
      </div>`;
    }
  };

  function freeRooms(k, s, e, except) { return D.ROOMS.filter((r) => !D.overlaps(k, r.id, s, e, except)); }

  SCREENS.bookTime = {
    render: () => {
      const dr = S.draft;
      const end = dr.start + dr.dur;
      const tooLate = end > D.CLOSE;
      const free = tooLate ? [] : freeRooms(dr.date, dr.start, end);
      let dates = '';
      for (let i = 0; i < 14; i++) {
        const k = D.addDays(D.todayKey, i); const d = D.fromKey(k); const wk = d.getDay() === 0 || d.getDay() === 6;
        dates += `<button type="button" class="dpill${k === dr.date ? ' is-on' : ''}${wk ? ' is-wk' : ''}" data-act="pickDate" data-k="${k}"><small>${i === 0 ? '오늘' : D.DOW[d.getDay()]}</small><b>${d.getDate()}</b></button>`;
      }
      let slots = '';
      for (let t = D.OPEN; t < D.CLOSE; t += 30) {
        const past = dr.date === D.todayKey && t < D.NOW;
        const cls = t === dr.start ? 'is-on' : (t > dr.start && t < end ? 'is-range' : '');
        slots += `<button type="button" class="chip ${cls}" data-act="pickStart" data-t="${t}"${past ? ' disabled' : ''}>${D.hm(t)}</button>`;
      }
      const durs = [30, 60, 90, 120, 180];
      return `${appbar('회의실 예약')}<div class="scroll">${steps(1)}
        <div class="t-title" style="margin-bottom:4px">언제 쓰실 건가요?</div>
        <p class="t-small ink-3">시간을 고르면 비어 있는 회의실을 찾아 드려요.</p>
        <div class="lbl">날짜 <span>${D.dlabel(dr.date)}</span></div>
        <div class="datestrip">${dates}</div>
        <div class="lbl">이용 시간</div>
        <div class="seg">${durs.map((m) => `<button type="button" data-act="pickDur" data-m="${m}" class="${dr.dur === m ? 'is-on' : ''}">${m < 60 ? '30분' : (m / 60) + '시간'}</button>`).join('')}</div>
        <div class="lbl">시작 시각 <span>운영 09:00 – 21:00</span></div>
        <div class="slots">${slots}</div>
      </div>
      <div class="cta">
        <div class="cta__sum"><span class="num">${shortDate(dr.date)} <b>${D.hm(dr.start)} – ${D.hm(end)}</b></span><span>${tooLate ? '운영 시간을 넘어요' : `비어 있는 방 ${free.length}곳`}</span></div>
        <button class="btn btn--primary btn--block" type="button" data-go="bookRoom"${tooLate || !free.length ? ' disabled' : ''}>${tooLate ? '21시 전에 끝나도록 골라 주세요' : free.length ? '회의실 고르기' : '이 시간엔 빈 방이 없어요'}</button>
      </div>`;
    },
    after: (v) => { const on = $('.dpill.is-on', v); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  };

  SCREENS.bookRoom = {
    render: () => {
      const dr = S.draft; const end = dr.start + dr.dur;
      const left = coinsLeft();
      if (S.preview && !dr.room) dr.room = (freeRooms(dr.date, dr.start, end)[0] || {}).id || null;
      const rooms = D.ROOMS.map((r) => ({ r, ok: !D.overlaps(dr.date, r.id, dr.start, end), c: D.cost(r.id, dr.start, end) }))
        .sort((a, b) => (b.ok - a.ok));
      const sel = rooms.find((x) => x.r.id === dr.room && x.ok);
      const over = sel && sel.c > left;
      return `${appbar('회의실 선택')}<div class="scroll">${steps(2)}
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
          <div><div class="t-cap ink-3">고른 시간</div><div class="t-head num">${shortDate(dr.date)} · ${D.hm(dr.start)} – ${D.hm(end)}</div></div>
          <button class="btn btn--secondary btn--sm" type="button" data-back>바꾸기</button></div>
        <div class="stack">${rooms.map(({ r, ok, c }) => `
          <div class="room${ok ? '' : ' is-off'}${ok && dr.room === r.id ? ' is-on' : ''}" ${ok ? `data-act="pickRoom" data-r="${r.id}"` : 'aria-disabled="true"'}>
            ${art(r)}
            <div><div class="room__name">${r.name}</div>
              <div class="room__meta"><span>${ic('pin', 14)}${r.floor}</span><span>${ic('users', 14)}최대 ${r.cap}명</span></div>
              <div class="room__feat">${ok ? r.feat.join(' · ') : '이 시간엔 다른 예약이 있어요'}</div></div>
            <span class="room__cost num">${ok ? c + '코인' : '예약 불가'}</span>
            ${ok ? `<span class="room__check">${ic('check', 14)}</span>` : ''}
          </div>`).join('')}</div>
        ${over ? `<div class="hint">${ic('info', 16)}<span>남은 코인보다 ${sel.c - left}개 많아요. 모자란 만큼은 다음 달 청구서에 1코인당 5,000원으로 더해져요.</span></div>` : ''}
      </div>
      <div class="cta"><div class="cta__sum"><span>남은 코인</span><b class="num">${left}개</b></div>
        <button class="btn btn--primary btn--block" type="button" data-go="bookConfirm"${sel ? '' : ' disabled'}>${sel ? `${sel.r.name} · ${sel.c}코인으로 계속` : '회의실을 골라 주세요'}</button></div>`;
    }
  };

  SCREENS.bookConfirm = {
    render: () => {
      const dr = S.draft; const end = dr.start + dr.dur;
      if (!dr.room) dr.room = (freeRooms(dr.date, dr.start, end)[0] || D.ROOMS[0]).id;
      const r = D.room(dr.room); const c = D.cost(r.id, dr.start, end); const left = coinsLeft();
      const after = left - c;
      return `${appbar('예약 확인')}<div class="scroll">${steps(3)}
        <div class="t-title" style="margin-bottom:18px">예약 내용을 확인해 주세요</div>
        <div class="summary">
          <div class="sum-row"><span>회의실</span><b>${r.name} · ${r.floor}</b></div>
          <div class="sum-row"><span>날짜</span><b>${D.dlabel(dr.date)}</b></div>
          <div class="sum-row"><span>시간</span><b class="num">${D.hm(dr.start)} – ${D.hm(end)} (${D.durLabel(dr.dur)})</b></div>
          <div class="sum-row"><span>인원</span><b>최대 ${r.cap}명</b></div>
        </div>
        <div class="field" style="margin-top:18px"><label class="field__label" for="mtitle">회의 이름 <span class="ink-3" style="font-weight:400">· 선택</span></label>
          <input class="input" id="mtitle" data-bind="title" placeholder="예: 주간 제품 회의" value="${esc(dr.title)}" maxlength="24"></div>
        <div class="ledger num">
          <div><span>남은 코인</span><b>${left}개</b></div>
          <div><span>이번 예약</span><b>− ${c}개</b></div>
          <div class="total"><span>예약 후 남는 코인</span><b>${after >= 0 ? after + '개' : '0개 (' + -after + '개 추가 청구)'}</b></div>
        </div>
        <div class="hint">${ic('info', 16)}<span>시작 1시간 전까지 취소하면 코인이 모두 돌아와요. 예약 10분 전에 알림을 보내 드려요.</span></div>
      </div>
      <div class="cta"><button class="btn btn--primary btn--block" type="button" data-act="confirm">${c}코인 쓰고 예약하기</button></div>`;
    }
  };

  SCREENS.bookDone = {
    render: (p) => {
      const b = D.bookings.find((x) => x.id === p.id) || upcoming()[0];
      const r = D.room(b.room);
      return `<div class="done">
        <div class="done__mark"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div>
        <h2>예약했어요</h2>
        <p>예약 10분 전에 알림을 보내 드릴게요.</p>
        <div class="summary"><div class="sum-row"><span>회의실</span><b>${r.name} · ${r.floor}</b></div><div class="sum-row"><span>일시</span><b class="num">${shortDate(b.date)} ${timeRange(b)}</b></div><div class="sum-row"><span>사용 코인</span><b class="num">${D.cost(b.room, b.s, b.e)}개</b></div></div>
      </div>
      <div class="cta"><button class="btn btn--primary btn--block" type="button" data-act="toDetail" data-id="${b.id}">예약 상세 보기</button><button class="btn btn--text btn--block" type="button" data-tab="home">홈으로</button></div>`;
    }
  };

  SCREENS.detail = {
    render: (p) => {
      const b = D.bookings.find((x) => x.id === p.id);
      if (!b) return `${appbar('예약 상세')}<div class="scroll">${stateHTML('empty', '예약을 찾을 수 없어요', '취소되었거나 매니저가 옮긴 예약일 수 있어요.', '홈으로', 'data-tab="home"')}</div>`;
      const r = D.room(b.room); const [st, sc] = bkState(b); const past = st === '지난 예약';
      return `${appbar('예약 상세')}<div class="scroll">
        <div class="detail-hero">${art(r)}<span class="badge ${sc}">${st}</span><h2>${esc(b.title || r.name)}</h2><p>${r.name} · ${r.floor} · 최대 ${r.cap}명</p></div>
        <div class="summary">
          <div class="sum-row"><span>날짜</span><b>${D.dlabel(b.date)}</b></div>
          <div class="sum-row"><span>시간</span><b class="num">${timeRange(b)} (${D.durLabel(b.e - b.s)})</b></div>
          <div class="sum-row"><span>예약한 사람</span><b>${b.who}</b></div>
          <div class="sum-row"><span>사용 코인</span><b class="num">${D.cost(b.room, b.s, b.e)}개</b></div>
          <div class="sum-row"><span>시설</span><b>${r.feat.join(' · ')}</b></div>
        </div>
        ${past ? '' : `<div class="hint">${ic('info', 16)}<span>시작 1시간 전(${D.hm(b.s - 60)})까지 바꾸거나 취소하면 코인이 그대로 돌아와요.</span></div>`}
      </div>
      ${past ? '' : `<div class="cta" style="grid-template-columns:1fr 1.4fr"><button class="btn btn--secondary" type="button" data-act="cancelAsk" data-id="${b.id}">예약 취소</button><button class="btn btn--primary" type="button" data-act="changeAsk" data-id="${b.id}">시간 변경</button></div>`}`;
    }
  };

  SCREENS.invoices = {
    tab: 'bill',
    render: () => {
      if (!S.invLoaded && !S.preview) {
        return `<div class="scroll"><div class="page-title">청구서</div>
          <div class="skel" style="height:150px;border-radius:18px"></div>
          <div class="skel" style="height:14px;width:30%;margin:30px 0 16px"></div>
          ${[1, 2, 3].map(() => `<div style="display:flex;gap:12px;align-items:center;padding:12px 0"><div class="skel" style="width:36px;height:36px;border-radius:10px"></div><div style="flex:1;display:grid;gap:6px"><div class="skel" style="height:13px;width:50%"></div><div class="skel" style="height:11px;width:32%"></div></div></div>`).join('')}</div>`;
      }
      const cur = D.invoices[0];
      return `<div class="scroll"><div class="page-title">청구서</div>
        <div class="inv-head" data-go="invoice" data-id="${cur.id}" style="cursor:pointer">
          <div style="display:flex;justify-content:space-between;align-items:center"><small>${cur.month} 청구서</small><span class="badge" style="background:rgba(255,255,255,.12);color:#fff">납부 대기</span></div>
          <b class="num">${D.won(cur.total)}</b>
          <div class="row-l"><span>${cur.when}까지 자동이체</span><span style="display:inline-flex;align-items:center;gap:2px">자세히 ${ic('right', 14)}</span></div>
        </div>
        <div class="sec-t"><h4>지난 청구서</h4></div>
        <div class="list">${D.invoices.slice(1).map((v) => `<div class="row" data-go="invoice" data-id="${v.id}"><div class="row__icon">${ic('receipt', 18)}</div><div class="row__main"><div class="row__title">${v.month} 청구서</div><div class="row__sub">${v.when} 납부</div></div><span class="row__end num">${D.won(v.total)}</span></div>`).join('')}</div>
      </div>`;
    },
    after: (v) => {
      if (S.invLoaded || S.preview) return;
      setTimeout(() => { S.invLoaded = true; if (cur().name === 'invoices') refresh(); }, 650);
    }
  };

  SCREENS.invoice = {
    render: (p) => {
      const v = D.invoices.find((x) => x.id === p.id) || D.invoices[0];
      const due = v.status === 'due';
      return `${appbar(`${v.month} 청구서`, `<button class="icon-btn" type="button" data-act="pdf" aria-label="PDF 저장">${ic('download', 20)}</button>`)}<div class="scroll">
        <div style="padding:6px 0 18px"><span class="badge ${due ? 'badge--warn' : 'badge--ok'}">${due ? '납부 대기' : '납부 완료'}</span>
          <div class="t-display num" style="margin:10px 0 4px">${D.won(v.total)}</div>
          <div class="t-small ink-3">${v.period} · 하늘결 파트너스 702호</div></div>
        <div class="card"><div class="lines num">
          ${v.lines.map((l) => `<div><span>${l[0]}<small>${l[1]}</small></span><b style="font-weight:500">${D.won(l[2])}</b></div>`).join('')}
          <div><span>공급가액</span><b style="font-weight:500">${D.won(v.supply)}</b></div>
          <div><span>부가세 (10%)</span><b style="font-weight:500">${D.won(v.vat)}</b></div>
          <div class="total"><span>합계</span><b>${D.won(v.total)}</b></div>
        </div></div>
        <div class="card card--white account"><div class="t-cap ink-3" style="margin-bottom:6px">납부 방법</div><div class="t-small">${due ? `${v.when} 등록된 계좌에서 자동이체돼요.` : `${v.when} 자동이체로 납부했어요.`} 세금계산서는 담당자 이메일로 함께 보내 드려요.</div></div>
      </div>
      <div class="cta"><button class="btn btn--primary btn--block" type="button" data-act="pdf">${ic('download', 18)} PDF로 저장</button></div>`;
    }
  };

  SCREENS.info = {
    tab: 'info',
    render: () => `<div class="scroll"><div class="page-title">안내</div>
      <div class="seg" style="margin-bottom:12px"><button type="button" data-act="infoTab" data-v="notice" class="${S.infoTab === 'notice' ? 'is-on' : ''}">공지</button><button type="button" data-act="infoTab" data-v="ask" class="${S.infoTab === 'ask' ? 'is-on' : ''}">문의</button></div>
      ${S.infoTab === 'notice'
        ? `<div class="list">${D.notices.map(noticeRow).join('')}</div>
           <div class="sec-t"><h4>생활 안내</h4></div>
           <div class="list">${[['clock', '건물 출입', '24시간 · 카드키'], ['door', '회의실 이용 규칙', '최대 3시간 · 정리 후 퇴실'], ['inbox', '택배·우편', '1층 엘리베이터 홀 왼쪽']].map(([i, t, s]) => `<div class="row" data-act="soon"><div class="row__icon">${ic(i, 18)}</div><div class="row__main"><div class="row__title">${t}</div><div class="row__sub">${s}</div></div><span class="row__end">${ic('right', 18)}</span></div>`).join('')}</div>`
        : `<button class="btn btn--outline btn--block" type="button" data-act="askOpen" style="margin:6px 0 16px">${ic('edit', 18)} 문의하기</button>
           ${D.inquiries.length ? D.inquiries.map((q) => `<div class="qa"><div style="display:flex;justify-content:space-between"><span class="t-cap ink-3">${q.cat} · ${q.date}</span><span class="badge ${q.status === 'done' ? 'badge--ok' : ''}">${q.status === 'done' ? '답변 완료' : '확인 중'}</span></div>
             <div class="qa__q">${esc(q.text)}</div>${q.answer ? `<div class="qa__a"><b>매니저 답변</b>${esc(q.answer)}</div>` : `<div class="qa__meta">매니저가 확인하면 알림으로 알려 드려요.</div>`}</div>`).join('') : stateHTML('empty', '보낸 문의가 없어요', '시설·청구·회의실 무엇이든 편하게 남겨 주세요.')}`}
    </div>`
  };

  SCREENS.notice = {
    render: (p) => {
      const n = D.notices.find((x) => x.id === p.id) || D.notices[0];
      return `${appbar('공지')}<div class="scroll article">${n.pin ? '<span class="badge badge--line badge--plain">고정 공지</span>' : ''}<h2>${esc(n.title)}</h2><div class="meta">${n.date} · 오피스 매니저</div>
        <div class="body">${n.body.map((t) => `<p>${esc(t)}</p>`).join('')}${n.box ? `<div class="box">${esc(n.box)}</div>` : ''}</div></div>`;
    }
  };

  SCREENS.parking = {
    tab: 'park',
    render: () => {
      const n = D.cars.length; const full = n >= 2;
      let opts = '';
      for (let t = 10 * 60 + 30; t <= 18 * 60; t += 30) opts += `<option value="${t}"${t === 11 * 60 ? ' selected' : ''}>${D.hm(t)} 입차 · ${D.hm(t + 240)}까지 무료</option>`;
      return `<div class="scroll"><div class="page-title">주차</div>
        <div class="card"><div class="card__head"><span class="card__title">${ic('car', 16)} 오늘 방문 차량</span><span class="t-small num"><b>${n}</b> / 2대</span></div>
          <div class="quota"><i class="${n >= 1 ? 'is-on' : ''}"></i><i class="${n >= 2 ? 'is-on' : ''}"></i></div>
          <p class="t-small ink-3" style="margin-top:10px">입주사마다 하루 2대, 한 대당 4시간까지 무료예요.</p></div>
        <div class="sec-t"><h4>방문 차량 등록</h4></div>
        <form class="stack" data-form="car" novalidate style="gap:14px">
          <div class="field"><label class="field__label" for="plate">차량 번호</label><input class="input num" id="plate" name="plate" placeholder="예: 12가 3456" autocomplete="off"${full ? ' disabled' : ''}>
            <div class="field__msg" data-msg>숫자와 한글을 띄어 쓰지 않아도 돼요.</div></div>
          <div class="field"><label class="field__label" for="arrive">입차 예정</label><select class="input" id="arrive" name="arrive"${full ? ' disabled' : ''}>${opts}</select></div>
          <div class="field"><label class="field__label" for="guest">방문하시는 분 <span class="ink-3" style="font-weight:400">· 선택</span></label><input class="input" id="guest" name="guest" placeholder="예: 협력사 미팅" maxlength="20"${full ? ' disabled' : ''}></div>
          <button class="btn btn--primary btn--block" type="submit"${full ? ' disabled' : ''}>${full ? '오늘 등록 한도를 모두 썼어요' : '등록하기'}</button>
        </form>
        <div class="sec-t"><h4>오늘 등록한 차량</h4></div>
        ${n ? `<div class="list">${D.cars.map((c) => `<div class="row" style="cursor:default"><span class="plate">${esc(c.plate)}</span><div class="row__main"><div class="row__sub num" style="margin:0">${D.hm(c.from)} – ${D.hm(c.to)}${c.guest ? ' · ' + esc(c.guest) : ''}</div></div><button class="btn btn--text btn--sm" type="button" data-act="carDel" data-id="${c.id}">취소</button></div>`).join('')}</div>`
          : `<div class="card" style="padding:4px">${stateHTML('car', '오늘 등록한 차량이 없어요', '손님이 오기 전에 차량 번호를 등록해 두면 입구에서 바로 열려요.')}</div>`}
        <div class="card card--white" style="margin-top:16px;display:flex;justify-content:space-between;align-items:center"><div><div class="t-cap ink-3">정기 주차</div><div class="t-small" style="margin-top:2px">지하 2층 · 1대</div></div><span class="plate">34나 7781</span></div>
      </div>`;
    }
  };

  function stateHTML(kind, title, text, btn, attr) {
    const icn = { empty: 'inbox', error: 'alert', car: 'car' }[kind] || 'inbox';
    return `<div class="state"><div class="state__art${kind === 'error' ? ' state__art--err' : ''}">${ic(icn, 28)}</div><div class="state__title">${title}</div><div class="state__text">${text}</div>${btn ? `<button class="btn btn--secondary btn--sm" type="button" ${attr || ''}>${btn}</button>` : ''}</div>`;
  }

  /* ---------- 라우터 ---------- */
  const phone = () => $('#phone-main');
  const vp = () => $('#vp');
  const cur = () => S.stack[S.stack.length - 1];

  function mount(anim) {
    const { name, p } = cur();
    const scr = SCREENS[name];
    const host = vp();
    const old = host.querySelector('.view:not(.leaving)');
    const v = document.createElement('div');
    v.className = 'view' + (scr.tab ? ' has-tab' : '') + (scr.dark ? ' is-dark' : '');
    v.innerHTML = scr.render(p || {});
    if (old) {
      if (anim) { old.classList.add('leaving', 'leave-' + anim); setTimeout(() => old.remove(), 300); }
      else old.remove();
    }
    if (anim) v.classList.add('enter-' + anim);
    host.appendChild(v);
    const ph = phone();
    const tb = ph.querySelector('.tabbar');
    tb.classList.toggle('is-hidden', !scr.tab);
    if (scr.tab) tb.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('is-on', b.dataset.tab === scr.tab));
    ph.querySelector('.status').classList.toggle('is-dark', !!scr.dark);
    ph.querySelector('.home-ind').classList.toggle('is-light', !!scr.dark);
    if (scr.after) scr.after(v, p || {});
    document.querySelectorAll('[data-flow]').forEach((b) => b.classList.toggle('is-on', b.dataset.flow === flowKey()));
  }
  function refresh() {
    const v = vp().querySelector('.view:not(.leaving)');
    const sc = v && v.querySelector('.scroll');
    const top = sc ? sc.scrollTop : 0;
    mount(null);
    const nsc = vp().querySelector('.view .scroll');
    if (nsc) nsc.scrollTop = top;
  }
  function go(name, p) { closeSheet(); S.stack.push({ name, p: p || {} }); mount('fwd'); }
  function back() { closeSheet(); if (S.stack.length > 1) { S.stack.pop(); mount('back'); } }
  function setStack(list, anim) { closeSheet(); S.stack = list.map((x) => (typeof x === 'string' ? { name: x, p: {} } : x)); mount(anim || 'fade'); }
  function tab(k) {
    const t = TABS.find((x) => x[0] === k);
    if (k === 'home') { S.selDay = D.todayKey; S.calY = 2026; S.calM = 11; }
    setStack([t[3]], 'fade');
  }
  function flowKey() {
    const n = cur().name;
    return { invoice: 'invoices', notice: 'info', bookDone: 'bookConfirm', book: 'bookTime' }[n] || n;
  }

  /* 시트·토스트 */
  function openSheet(html, onMount) {
    const layer = phone().querySelector('.layer');
    layer.innerHTML = `<div class="scrim" data-act="closeSheet"></div><div class="bsheet" role="dialog"><div class="bsheet__grab"></div>${html}</div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => { layer.querySelector('.scrim').classList.add('is-on'); layer.querySelector('.bsheet').classList.add('is-on'); }));
    if (onMount) onMount(layer.querySelector('.bsheet'));
  }
  function closeSheet() {
    const layer = phone() && phone().querySelector('.layer');
    if (!layer || !layer.firstChild) return;
    const s = layer.querySelector('.bsheet'), sc = layer.querySelector('.scrim');
    s.classList.remove('is-on'); sc.classList.remove('is-on');
    setTimeout(() => { if (!s.classList.contains('is-on')) layer.innerHTML = ''; }, 320);
  }
  let tt;
  function toast(msg) {
    const t = phone().querySelector('.ptoast');
    t.innerHTML = `${ic('check', 18)}<span>${msg}</span>`;
    t.classList.add('is-on');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('is-on'), 2600);
  }
  function busy(btn, ms, fn) { btn.classList.add('is-loading'); setTimeout(() => { btn.classList.remove('is-loading'); fn(); }, ms); }
  function syncBoard() { if (window.Board) window.Board.refresh(); }

  /* ---------- 동작 ---------- */
  const ACT = {
    forgot: () => openSheet(`<h3>비밀번호 찾기</h3><p class="sub">가입한 회사 이메일로 재설정 링크를 보내 드려요.</p>
      <div class="field"><input class="input" placeholder="회사 이메일" value="seoyun.kim@example.com"></div>
      <div class="btns"><button class="btn btn--secondary" type="button" data-act="closeSheet">닫기</button><button class="btn btn--primary" type="button" data-act="sendReset">링크 보내기</button></div>`),
    sendReset: (el) => busy(el, 700, () => { closeSheet(); toast('재설정 링크를 보냈어요'); }),
    lang: () => toast('영어 화면도 같은 디자인으로 맞춰요'),
    calPrev: () => { S.calM--; if (S.calM < 0) { S.calM = 11; S.calY--; } refresh(); },
    calNext: () => { S.calM++; if (S.calM > 11) { S.calM = 0; S.calY++; } refresh(); },
    day: (el) => { S.selDay = el.dataset.k; refresh(); },
    bookOn: (el) => { startDraft(el.dataset.k); setStack(['book', 'bookTime'], 'fwd'); },
    newBooking: () => { startDraft(D.todayKey); go('bookTime'); },
    pickDate: (el) => { S.draft.date = el.dataset.k; S.draft.room = null; if (S.draft.date === D.todayKey && S.draft.start < D.NOW) S.draft.start = Math.ceil(D.NOW / 30) * 30; refresh(); },
    pickStart: (el) => { S.draft.start = +el.dataset.t; S.draft.room = null; refresh(); },
    pickDur: (el) => { S.draft.dur = +el.dataset.m; S.draft.room = null; refresh(); },
    pickRoom: (el) => { S.draft.room = el.dataset.r; refresh(); },
    confirm: (el) => {
      const dr = S.draft; const end = dr.start + dr.dur;
      busy(el, 800, () => {
        if (D.overlaps(dr.date, dr.room, dr.start, end)) { toast('방금 다른 예약이 들어왔어요. 다른 방을 골라 주세요'); back(); return; }
        const b = { id: D.newId(), date: dr.date, room: dr.room, s: dr.start, e: end, title: dr.title.trim() || '회의', co: D.ME.co, who: D.ME.name, kind: 'member' };
        D.bookings.push(b);
        D.changeLog.unshift({ t: '10:12', text: `${D.room(b.room).name} ${D.hm(b.s)} – ${D.hm(b.e)} · 하늘결 파트너스가 앱에서 예약했어요`, fresh: true });
        S.selDay = b.date;
        syncBoard();
        setStack(['book', { name: 'bookDone', p: { id: b.id } }], 'fwd');
      });
    },
    toDetail: (el) => setStack(['book', { name: 'detail', p: { id: el.dataset.id } }], 'fwd'),
    cancelAsk: (el) => {
      const b = D.bookings.find((x) => x.id === el.dataset.id); const r = D.room(b.room); const c = D.cost(b.room, b.s, b.e);
      openSheet(`<h3>예약을 취소할까요?</h3><p class="sub num">${r.name} · ${shortDate(b.date)} ${timeRange(b)}</p>
        <div class="ledger num" style="margin:0"><div><span>돌아오는 코인</span><b>${c}개</b></div><div><span>취소 후 남는 코인</span><b>${coinsLeft() + c}개</b></div></div>
        <div class="btns"><button class="btn btn--secondary" type="button" data-act="closeSheet">그대로 두기</button><button class="btn btn--primary" type="button" data-act="cancelDo" data-id="${b.id}">예약 취소</button></div>`);
    },
    cancelDo: (el) => busy(el, 600, () => {
      const i = D.bookings.findIndex((x) => x.id === el.dataset.id); const b = D.bookings[i]; const c = D.cost(b.room, b.s, b.e);
      D.bookings.splice(i, 1);
      D.changeLog.unshift({ t: '10:12', text: `${D.room(b.room).name} ${D.hm(b.s)} – ${D.hm(b.e)} · 하늘결 파트너스가 예약을 취소했어요`, fresh: true });
      syncBoard(); closeSheet();
      setStack(['home'], 'back'); toast(`예약을 취소했어요. 코인 ${c}개가 돌아왔어요`);
    }),
    changeAsk: (el) => { S.change = { id: el.dataset.id }; const b = D.bookings.find((x) => x.id === el.dataset.id); S.change.s = b.s; S.change.dur = b.e - b.s; openSheet(changeSheet(), null); },
    chStart: (el) => { S.change.s = +el.dataset.t; redrawSheet(changeSheet()); },
    chDur: (el) => { S.change.dur = +el.dataset.m; redrawSheet(changeSheet()); },
    changeDo: (el) => busy(el, 600, () => {
      const b = D.bookings.find((x) => x.id === S.change.id); const before = `${D.hm(b.s)} – ${D.hm(b.e)}`;
      b.s = S.change.s; b.e = S.change.s + S.change.dur;
      D.changeLog.unshift({ t: '10:12', text: `${D.room(b.room).name} ${before} → ${D.hm(b.s)} – ${D.hm(b.e)} · 하늘결 파트너스가 시간을 바꿨어요`, fresh: true });
      syncBoard(); closeSheet(); refresh(); toast('예약 시간을 바꿨어요');
    }),
    pdf: (el) => { if (el.classList.contains('btn')) busy(el, 700, () => toast('PDF를 저장했어요 (시안이라 파일은 없어요)')); else toast('PDF를 저장했어요 (시안이라 파일은 없어요)'); },
    infoTab: (el) => { S.infoTab = el.dataset.v; refresh(); },
    askOpen: () => openSheet(`<h3>문의하기</h3><p class="sub">매니저가 확인하면 알림으로 답을 드려요.</p>
      <form class="stack" data-form="ask" novalidate style="gap:14px">
        <div class="field"><label class="field__label">분류</label><select class="input" name="cat"><option>시설</option><option>회의실</option><option>청구·결제</option><option>주차</option><option>기타</option></select></div>
        <div class="field"><label class="field__label">내용</label><textarea class="input" name="text" placeholder="어떤 점이 불편하셨나요?" maxlength="300"></textarea><div class="field__msg" data-msg>사진이 필요하면 다음 단계에서 붙일 수 있어요.</div></div>
        <div class="btns" style="margin-top:4px"><button class="btn btn--secondary" type="button" data-act="closeSheet">닫기</button><button class="btn btn--primary" type="submit">보내기</button></div></form>`),
    carDel: (el) => { const i = D.cars.findIndex((c) => c.id === el.dataset.id); D.cars.splice(i, 1); refresh(); toast('등록을 취소했어요'); },
    closeSheet: () => closeSheet(),
    soon: () => toast('생활 안내도 같은 목록 디자인을 써요')
  };
  function startDraft(k) {
    S.draft = { date: k, start: k === D.todayKey ? 15 * 60 + 30 : 10 * 60, dur: 60, room: null, title: '' };
  }
  function changeSheet() {
    const c = S.change; const b = D.bookings.find((x) => x.id === c.id); const r = D.room(b.room);
    const e = c.s + c.dur; const clash = D.overlaps(b.date, b.room, c.s, e, b.id) || e > D.CLOSE;
    const diff = D.cost(b.room, c.s, e) - D.cost(b.room, b.s, b.e);
    let chips = '';
    for (let t = D.OPEN; t < D.CLOSE; t += 30) {
      const bad = (b.date === D.todayKey && t < D.NOW) || D.overlaps(b.date, b.room, t, t + 30, b.id);
      chips += `<button type="button" class="chip ${t === c.s ? 'is-on' : t > c.s && t < e ? 'is-range' : ''}" data-act="chStart" data-t="${t}"${bad ? ' disabled' : ''}>${D.hm(t)}</button>`;
    }
    return `<h3>시간 변경</h3><p class="sub">${r.name}이 비어 있는 시간만 고를 수 있어요.</p>
      <div class="seg" style="margin-bottom:14px">${[30, 60, 90, 120].map((m) => `<button type="button" data-act="chDur" data-m="${m}" class="${c.dur === m ? 'is-on' : ''}">${m < 60 ? '30분' : m / 60 + '시간'}</button>`).join('')}</div>
      <div class="slots">${chips}</div>
      <div class="ledger num" style="margin-top:16px"><div><span>바꾼 시간</span><b>${D.hm(c.s)} – ${D.hm(e)}</b></div><div><span>코인 차이</span><b>${diff === 0 ? '없음' : diff > 0 ? `${diff}개 더 써요` : `${-diff}개 돌아와요`}</b></div></div>
      ${clash ? `<div class="field__msg is-error" style="margin-top:10px">${ic('alert', 14)} 이 길이로는 다음 예약과 겹쳐요. 시간을 줄여 주세요.</div>` : ''}
      <div class="btns"><button class="btn btn--secondary" type="button" data-act="closeSheet">닫기</button><button class="btn btn--primary" type="button" data-act="changeDo"${clash || (c.s === b.s && e === b.e) ? ' disabled' : ''}>변경하기</button></div>`;
  }
  function redrawSheet(html) {
    const s = phone().querySelector('.bsheet'); if (!s) return;
    const top = s.scrollTop;
    s.innerHTML = '<div class="bsheet__grab"></div>' + html;
    s.scrollTop = top;
  }

  const PLATE = /^\d{2,3}\s?[가-힣]\s?\d{4}$/;
  const FORMS = {
    login: (f) => {
      const pw = f.pw.value.trim(); const em = f.email.value.trim();
      const err = f.querySelector('[data-err]');
      f.email.classList.toggle('is-error', !em.includes('@'));
      f.pw.classList.toggle('is-error', !pw);
      if (!em.includes('@') || !pw) { err.classList.add('is-error'); err.innerHTML = `${ic('alert', 14)} ${!em.includes('@') ? '이메일 형식을 확인해 주세요.' : '비밀번호를 입력해 주세요.'}`; return; }
      busy(f.querySelector('[type=submit]'), 800, () => setStack(['home'], 'fade'));
    },
    car: (f) => {
      const v = f.plate.value.trim(); const msg = f.querySelector('[data-msg]');
      if (!PLATE.test(v)) { f.plate.classList.add('is-error'); msg.classList.add('is-error'); msg.innerHTML = `${ic('alert', 14)} 차량 번호를 확인해 주세요. 예: 12가 3456`; f.plate.focus(); return; }
      const m = v.replace(/\s/g, '').match(/^(\d{2,3})([가-힣])(\d{4})$/);
      const from = +f.arrive.value;
      busy(f.querySelector('[type=submit]'), 600, () => {
        D.cars.push({ id: 'v' + Date.now(), plate: `${m[1]}${m[2]} ${m[3]}`, from, to: from + 240, guest: f.guest.value.trim() });
        refresh(); toast('차량을 등록했어요. 입구에서 바로 열려요');
      });
    },
    ask: (f) => {
      const ta = f.elements.namedItem('text'); const t = ta.value.trim(); const msg = f.querySelector('[data-msg]');
      if (!t) { ta.classList.add('is-error'); msg.classList.add('is-error'); msg.innerHTML = `${ic('alert', 14)} 내용을 적어 주세요.`; return; }
      busy(f.querySelector('[type=submit]'), 700, () => {
        D.inquiries.unshift({ id: 'q' + Date.now(), cat: f.elements.namedItem('cat').value, text: t, date: '12월 4일', status: 'open' });
        closeSheet(); S.infoTab = 'ask'; refresh(); toast('문의를 보냈어요');
      });
    }
  };

  /* ---------- 시안 페이지 연결 ---------- */
  const FLOW = [
    ['login', '로그인', '비밀번호 찾기 · 언어'],
    ['home', '홈', '달력 · 오늘 예약 · 코인 · 청구서 · 공지'],
    ['bookTime', '예약 ① 시간', '날짜 → 길이 → 시작 시각'],
    ['bookRoom', '예약 ② 회의실', '그 시간에 빈 방만'],
    ['bookConfirm', '예약 ③ 코인 확인', '차감 전후 코인'],
    ['detail', '예약 상세', '시간 변경 · 취소'],
    ['invoices', '청구서', '로딩 → 목록 → 상세 · PDF'],
    ['info', '공지·문의', '공지 상세 · 문의하기'],
    ['parking', '주차 등록', '번호 검사 · 하루 한도']
  ];
  function firstMine() { return (upcoming()[0] || D.mine()[0] || {}).id; }
  function stackFor(k) {
    switch (k) {
      case 'login': return ['login'];
      case 'bookTime': return ['book', 'bookTime'];
      case 'bookRoom': return ['book', 'bookTime', 'bookRoom'];
      case 'bookConfirm': return ['book', 'bookTime', 'bookRoom', 'bookConfirm'];
      case 'detail': return ['home', { name: 'detail', p: { id: firstMine() } }];
      case 'invoice': return ['invoices', { name: 'invoice', p: { id: D.invoices[0].id } }];
      case 'notice': return ['info', { name: 'notice', p: { id: D.notices[0].id } }];
      default: return [k];
    }
  }
  function openFlow(k) {
    if (k === 'bookRoom' || k === 'bookConfirm') {
      const dr = S.draft; if (!dr.room || D.overlaps(dr.date, dr.room, dr.start, dr.start + dr.dur)) dr.room = (freeRooms(dr.date, dr.start, dr.start + dr.dur)[0] || {}).id || null;
    }
    setStack(stackFor(k), 'fade');
  }

  const frame = (inner, scr, id) => `<div class="phone"${id ? ` id="${id}"` : ''}><div class="phone__screen"><div class="phone__island"></div>${STATUS(scr.dark)}<div class="viewport"${id ? ' id="vp"' : ''}>${inner}</div>${tabbar(scr.tab)}<div class="layer"></div><div class="ptoast" role="status" aria-live="polite"></div><div class="home-ind${scr.dark ? ' is-light' : ''}"></div></div></div>`;

  const GALLERY = [['login', '로그인'], ['home', '홈'], ['book', '내 예약'], ['bookTime', '예약 ① 시간 고르기'], ['bookRoom', '예약 ② 회의실 고르기'], ['bookConfirm', '예약 ③ 코인 확인'], ['detail', '예약 상세'], ['invoices', '청구서'], ['invoice', '청구서 상세'], ['info', '공지·문의'], ['notice', '공지 상세'], ['parking', '주차 등록']];
  function renderGallery() {
    const g = $('#gallery'); if (!g) return;
    const saved = JSON.stringify(S.draft); const savedTab = S.infoTab;
    S.preview = true;
    const p = { detail: { id: firstMine() }, invoice: { id: D.invoices[0].id }, notice: { id: D.notices[0].id } };
    g.innerHTML = GALLERY.map(([k, label]) => {
      const scr = SCREENS[k];
      const html = scr.render(p[k] || {});
      return `<div class="mini" data-open="${k}" role="button" tabindex="0" aria-label="${label} 화면 열기"><div class="mini__box">${frame(`<div class="view${scr.tab ? ' has-tab' : ''}${scr.dark ? ' is-dark' : ''}">${html}</div>`, scr)}</div><div class="mini__cap">${label}</div></div>`;
    }).join('');
    S.preview = false; S.draft = JSON.parse(saved); S.infoTab = savedTab;
  }

  function init() {
    const holder = $('#phone-holder');
    holder.innerHTML = frame('', SCREENS.login, 'phone-main');
    $('#flow').innerHTML = '<div class="t-label">화면 흐름</div>' + FLOW.map(([k, t, s], i) => `<button type="button" data-flow="${k}"><em>${String(i + 1).padStart(2, '0')}</em><span>${t}<small>${s}</small></span></button>`).join('') + '<p class="flow-tip">폰 화면 안의 버튼을 눌러도 이동해요. 예약·취소·주차 등록은 실제로 반영되고, 아래 매니저 예약판에도 같이 나타나요.</p>';
    mount(null);

    const ph = phone();
    ph.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act],[data-go],[data-back],[data-tab]');
      if (!t || t.disabled || !ph.contains(t)) return;
      if (t.hasAttribute('data-back')) return back();
      if (t.dataset.tab) return tab(t.dataset.tab);
      if (t.dataset.go) {
        if (t.dataset.go === 'bookConfirm' || t.dataset.go === 'bookRoom') { if (t.disabled) return; }
        return go(t.dataset.go, t.dataset.id ? { id: t.dataset.id } : {});
      }
      const fn = ACT[t.dataset.act]; if (fn) fn(t, e);
    });
    ph.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; const fn = FORMS[f.dataset.form]; if (fn) fn(f); });
    ph.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.bind === 'title') S.draft.title = el.value;
      if (el.classList.contains('is-error')) {
        el.classList.remove('is-error');
        const m = el.closest('.field') && el.closest('.field').querySelector('[data-msg]');
        if (m) { m.classList.remove('is-error'); m.textContent = el.name === 'plate' ? '숫자와 한글을 띄어 쓰지 않아도 돼요.' : ''; }
      }
    });
    $('#flow').addEventListener('click', (e) => { const b = e.target.closest('[data-flow]'); if (b) openFlow(b.dataset.flow); });
    const g = $('#gallery');
    if (g) {
      const open = (el) => { const k = el.dataset.open; openFlow(k); $('#app').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      g.addEventListener('click', (e) => { const m = e.target.closest('[data-open]'); if (m) open(m); });
      g.addEventListener('keydown', (e) => { const m = e.target.closest('[data-open]'); if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(m); } });
    }
    renderGallery();
  }

  window.App = { refresh: () => { if (cur()) refresh(); renderGallery(); }, init };
  document.addEventListener('DOMContentLoaded', init);
})();
