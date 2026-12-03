/* 제조 현장·물류처 화면 — 로그인 없이 기기별 고유 주소(#/d/토큰)로 연다 */
(function () {
  const { esc, fmtClock, fmtTime, fmtDur, device, account, resultOf, statusOf, photoStrip, Ops } = UI;
  const { TYPES } = DATA;

  let dev = null, tab = 'todo', editing = null, root = null, unsubSound = null;

  function mount(el, token) {
    root = el;
    tab = 'todo'; editing = null;
    dev = Store.get().devices.find((d) => d.token === token) || null;
    unsubSound = Sound.subscribe(() => renderStatus());
    render();
    return () => { Sound.stopAlarm(); if (unsubSound) unsubSound(); document.title = baseTitle; };
  }
  const baseTitle = document.title;

  function current() {
    if (!dev) return null;
    return Store.get().devices.find((d) => d.id === dev.id) || null;
  }

  function mine() {
    const d = current();
    return Store.get().requests.filter((r) => r.deviceId === d.id);
  }

  function render() {
    const d = current();
    if (!d || !d.active) {
      Sound.stopAlarm();
      root.innerHTML = '<div class="wrap narrow"><div class="card blocked"><h2>사용이 중지된 주소예요</h2>' +
        '<p class="sub">이 기기 주소는 본사에서 폐기했어요. 새 주소를 받아 다시 열어 주세요.</p>' +
        '<p class="small muted">기기 주소를 폐기하면 열려 있던 화면도 바로 막힙니다.</p></div></div>';
      document.title = baseTitle;
      return;
    }
    root.innerHTML =
      '<div class="fx">' +
      '<header class="fx-head"><div><div class="fx-place">' + esc(d.place) + ' · 로그인 없이 기기 주소로 접속</div><h1>' + esc(d.name) + '</h1></div>' +
      '<div class="fx-status" id="fx-status"></div></header>' +
      '<div id="fx-gate"></div>' +
      '<div id="fx-alert"></div>' +
      '<nav class="tabs" id="fx-tabs"></nav>' +
      '<div id="fx-body"></div>' +
      '<div class="fx-foot"><button class="link" data-act="fx-sample">데모: 예시 요청 하나 받기</button>' +
      '<span class="small muted">다른 탭에서 외주 CS 화면을 열고 요청을 보내면 이 화면에 1초 안에 뜹니다.</span></div>' +
      '</div>';
    update();
  }

  function renderStatus() {
    const el = root && root.querySelector('#fx-status');
    if (!el) return;
    const st = Sound.state;
    const wake = { on: '켜짐', off: '꺼짐', paused: '탭 돌아오면 다시 켬', unsupported: '이 브라우저는 지원 안 함', denied: '브라우저가 막음' }[st.wake] || st.wake;
    el.innerHTML =
      '<span class="pill ' + (st.unlocked ? 'ok' : 'bad') + '">소리 ' + (st.unlocked ? '켜짐' : '꺼짐') + '</span>' +
      '<span class="pill ' + (st.wake === 'on' ? 'ok' : '') + '">화면 꺼짐 방지 ' + esc(wake) + '</span>' +
      '<span class="pill ok">실시간 연결 ' + (Store.hasBroadcast ? '켜짐' : '켜짐(대체 방식)') + '</span>';
    const gate = root.querySelector('#fx-gate');
    if (gate) {
      gate.innerHTML = st.unlocked ? '' :
        '<div class="gate"><button class="btn xl pri" data-act="fx-unlock">소리 켜기</button>' +
        '<p>브라우저는 화면을 한 번 누르기 전에는 소리를 막아 두어서, 근무를 시작할 때 한 번만 눌러 주세요.</p></div>';
    }
  }

  function update() {
    const d = current();
    if (!d || !d.active) { render(); return; }
    if (!root.querySelector('#fx-body')) { render(); return; }
    const list = mine();
    const todo = list.filter((r) => r.status === 'waiting').sort((a, b) => a.createdAt - b.createdAt);
    const hist = list.filter((r) => r.status === 'done').sort((a, b) => b.completedAt - a.completedAt).slice(0, 40);

    // 처음 보이는 요청은 "현장 도착"으로 기록 → CS 화면에 도착 시간이 찍힘
    const unseen = todo.filter((r) => !r.seenAt).map((r) => r.id);
    if (unseen.length) { Ops.markSeen(unseen, d.id); return; }

    const ring = todo.filter((r) => !r.ack);
    const urgent = ring.some((r) => r.escalatedAt);
    if (ring.length) Sound.startAlarm(urgent); else Sound.stopAlarm();
    document.title = ring.length ? '● 새 요청 ' + ring.length + '건 · ' + d.name : baseTitle;

    renderStatus();
    root.querySelector('#fx-alert').innerHTML = ring.length ?
      '<div class="alarm ' + (urgent ? 'urgent' : '') + '" role="alert"><div><b>' + (urgent ? '응답이 늦어지고 있어요 · ' : '새 요청 ') + ring.length + '건</b>' +
      '<span>확인을 누를 때까지 소리가 반복됩니다' + (Sound.state.unlocked ? '' : ' (지금은 소리가 꺼져 있어요)') + '</span></div>' +
      '<button class="btn lg-w" data-act="fx-ack-all">확인</button></div>' : '';

    root.querySelector('#fx-tabs').innerHTML =
      '<button class="tab ' + (tab === 'todo' ? 'on' : '') + '" data-act="fx-tab" data-v="todo">처리할 요청 <b>' + todo.length + '</b></button>' +
      '<button class="tab ' + (tab === 'hist' ? 'on' : '') + '" data-act="fx-tab" data-v="hist">지난 이력</button>';

    let html = '';
    if (tab === 'todo') {
      html = todo.length ? todo.map(card).join('') : '<div class="empty big">처리할 요청이 없어요.<br><span class="small">새 요청이 오면 소리와 함께 여기에 뜹니다.</span></div>';
    } else {
      html = hist.length ? '<p class="small muted">잘못 누른 결과는 "고치기"로 바꿀 수 있어요. 바꾼 기록은 CS 화면과 본사 기록에 남습니다.</p>' + hist.map(histRow).join('') : '<div class="empty">지난 이력이 없어요.</div>';
    }
    UI.patch(root.querySelector('#fx-body'), html);
  }

  function fields(r) {
    if (r.type === 'defect') {
      return '<h3>' + esc(r.title) + '</h3><p class="sym">' + esc(r.symptom) + '</p>' + photoStrip(r.photos, r.id);
    }
    const c = r.customer;
    return '<dl class="kv">' +
      '<dt>고객</dt><dd>' + (c ? esc(c.name) + ' · ' + esc(c.phone) : '<span class="badge">정리됨</span>') + '</dd>' +
      '<dt>주문번호</dt><dd class="mono">' + esc(r.orderNo) + '</dd>' +
      '<dt>운송장</dt><dd class="mono">' + (r.waybill ? esc(r.waybill) + (r.waybillDate ? ' <span class="muted">(' + esc(r.waybillDate) + ' 등록)</span>' : '') : '<span class="muted">아직 없음</span>') + '</dd>' +
      '<dt>안내한 배송일</dt><dd>' + (r.promisedDate ? esc(r.promisedDate) : '<span class="muted">안내 전</span>') + '</dd>' +
      '</dl><p class="sym">' + esc(r.question) + '</p>';
  }

  function card(r) {
    const t = TYPES[r.type];
    const late = !!r.escalatedAt;
    return '<article class="req ' + (r.ack ? '' : 'ringing ') + (late ? 'late' : '') + '">' +
      '<div class="req-top"><span class="badge ' + (r.type === 'defect' ? 'bad' : 'pri') + '">' + t.label + '</span>' +
      '<span class="mono small">' + esc(r.id) + '</span>' +
      '<span class="small sub">받은 지 <b data-since="' + r.createdAt + '">' + fmtDur(Store.now() - r.createdAt) + '</b></span>' +
      (late ? '<span class="badge bad">지연 · 본사에 알림 감</span>' : '') +
      '<span class="small muted grow-r">상담원 ' + esc(r.author) + ' · ' + esc(account(r.csAccountId).vendor) + '</span></div>' +
      fields(r) +
      (r.ack ? '' : '<button class="btn ack" data-act="fx-ack" data-id="' + r.id + '">확인 (소리 끄기)</button>') +
      '<div class="answer"><input class="i" data-k="memo-' + r.id + '" maxlength="60" placeholder="한 줄 메모 (선택) · 예: ' + (r.type === 'defect' ? '패킹 불량, 새 제품 발송' : '오후 4시 마감 전 출고') + '">' +
      '<div class="rbtns">' + t.results.map((x) =>
        '<button class="rbtn ' + x.tone + '" data-act="fx-answer" data-id="' + r.id + '" data-code="' + x.code + '">' + esc(x.label) + '</button>').join('') + '</div></div>' +
      '</article>';
  }

  function histRow(r) {
    const t = TYPES[r.type];
    const res = resultOf(r.type, r.result.code);
    const isEdit = editing === r.id;
    return '<article class="hrow">' +
      '<div class="hrow-main"><div class="hrow-l">' +
      '<div class="small sub"><span class="mono">' + esc(r.id) + '</span> · ' + t.label + ' · 받음 ' + fmtTime(r.createdAt) + '</div>' +
      '<div class="hrow-title">' + esc(UI.summary(r)) + '</div>' +
      '<div class="hrow-res"><span class="badge ' + res.tone + '">' + esc(res.label) + '</span>' + (r.result.memo ? ' <span class="sub">' + esc(r.result.memo) + '</span>' : '') +
      (r.corrections.length ? ' <span class="badge pri">정정 ' + r.corrections.length + '회</span>' : '') + '</div>' +
      '<div class="small muted">처리 ' + fmtTime(r.result.at) + ' · ' + esc(device(r.result.deviceId).name) + '</div>' +
      '</div>' + (r.photos && r.photos.length ? photoStrip(r.photos.slice(0, 2), r.id) : '') +
      (isEdit ? '' : '<button class="btn sm" data-act="fx-edit" data-id="' + r.id + '">고치기</button>') + '</div>' +
      (isEdit ? '<div class="edit"><div class="small sub">바꿀 결과를 고르고 메모를 남겨 주세요</div>' +
        '<input class="i" data-k="fix-' + r.id + '" maxlength="60" value="' + esc(r.result.memo) + '" placeholder="정정 이유 (예: 사진 다시 보니 회수 필요)">' +
        '<div class="rbtns">' + t.results.map((x) =>
          '<button class="rbtn ' + x.tone + (x.code === r.result.code ? ' cur' : '') + '" data-act="fx-fix" data-id="' + r.id + '" data-code="' + x.code + '"' + (x.code === r.result.code ? ' disabled' : '') + '>' + esc(x.label) + (x.code === r.result.code ? ' (지금)' : '') + '</button>').join('') +
        '</div><button class="link" data-act="fx-edit" data-id="">취소</button></div>' : '') +
      '</article>';
  }

  function onClick(e, b) {
    const act = b.dataset.act;
    const d = current();
    if (!d) return false;
    if (act === 'fx-unlock') {
      if (!Sound.unlock()) UI.toast('이 브라우저는 소리 재생을 지원하지 않아요', 'bad');
      Sound.requestWake();
      update();
    } else if (act === 'fx-ack') {
      Ops.ack([b.dataset.id], d.id);
    } else if (act === 'fx-ack-all') {
      Ops.ack(mine().filter((r) => r.status === 'waiting' && !r.ack).map((r) => r.id), d.id);
    } else if (act === 'fx-answer') {
      const memoEl = root.querySelector('[data-k="memo-' + b.dataset.id + '"]');
      Ops.answer(b.dataset.id, b.dataset.code, memoEl ? memoEl.value.trim() : '', d.id);
      UI.toast('회신을 보냈어요 · CS 화면에 바로 표시됩니다', 'ok');
    } else if (act === 'fx-tab') {
      tab = b.dataset.v; editing = null; update();
    } else if (act === 'fx-edit') {
      editing = b.dataset.id || null; update();
    } else if (act === 'fx-fix') {
      const memoEl = root.querySelector('[data-k="fix-' + b.dataset.id + '"]');
      Ops.correct(b.dataset.id, b.dataset.code, memoEl ? memoEl.value.trim() : '', d.id);
      editing = null;
      UI.toast('결과를 고쳤어요 · CS 화면에 "정정됨"으로 보입니다', 'ok');
    } else if (act === 'fx-sample') {
      const s = DATA.SAMPLES[Math.floor(Math.random() * DATA.SAMPLES.length)];
      const ca = Store.get().csAccounts.find((a) => a.active);
      Ops.create(JSON.parse(JSON.stringify(Object.assign({}, s, { deviceId: d.id }))), ca ? ca.id : 'ca1');
    } else return false;
    return true;
  }

  window.Factory = { mount, update, onClick };
})();
