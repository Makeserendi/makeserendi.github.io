/* 외주 CS 화면 — 공용 ID 로그인, 요청 등록, 실시간 결과 확인 */
(function () {
  const { esc, fmtClock, fmtTime, fmtDur, device, resultOf, statusOf, photoStrip, Ops } = UI;
  const { TYPES } = DATA;
  const SKEY = 'csfr.session.cs';

  let root = null, kind = 'defect', filter = 'all', draft = [], known = null, err = '';

  function session() {
    const id = sessionStorage.getItem(SKEY);
    return id ? Store.get().csAccounts.find((a) => a.id === id) || null : null;
  }

  function mount(el) {
    root = el; err = '';
    known = snapshot();
    render();
    return () => { document.title = baseTitle; };
  }
  const baseTitle = document.title;

  /* 결과가 새로 오거나 정정됐는지 알아보려고 요청별 상태를 기억 */
  function snapshot() {
    const m = {};
    Store.get().requests.forEach((r) => { m[r.id] = (r.result ? r.result.at : 0) + ':' + (r.escalatedAt ? 1 : 0); });
    return m;
  }

  function render() {
    const acc = session();
    if (!acc || !acc.active) { renderLogin(acc && !acc.active); return; }
    root.innerHTML =
      '<div class="wrap wide">' +
      '<header class="page-head"><div><div class="eyebrow">외주 CS 화면</div><h1>현장에 바로 묻기</h1></div>' +
      '<div class="who"><span class="small sub">' + esc(acc.vendor) + ' · 공용 ID <b class="mono">' + esc(acc.loginId) + '</b></span>' +
      '<button class="btn sm" data-act="cs-notify">바탕화면 알림 받기</button><button class="btn sm" data-act="cs-logout">로그아웃</button></div></header>' +
      '<div class="cols"><section class="card form-card" id="cs-form"></section><section id="cs-list"></section></div>' +
      '<p class="small muted center">외주 CS 계정에는 전체 데이터 다운로드와 관리 메뉴가 없습니다. 본사 관리자만 쓸 수 있어요.</p>' +
      '</div>';
    renderForm();
    update();
  }

  function renderLogin(blocked) {
    root.innerHTML = '<div class="wrap narrow"><form class="card login" id="cs-login" autocomplete="off">' +
      '<div class="eyebrow">외주 CS 화면</div><h1>공용 ID로 로그인</h1>' +
      (blocked ? '<div class="note bad">이 계정은 본사에서 사용을 중지했어요. 새 ID를 받아 주세요.</div>' : '') +
      '<label class="f"><span>CS 공용 ID</span><input class="i" name="uid" value="cs_team_a"></label>' +
      '<label class="f"><span>비밀번호</span><input class="i" type="password" name="pw" value="demo1234"></label>' +
      (err ? '<p class="err">' + esc(err) + '</p>' : '') +
      '<button class="btn pri block">로그인</button>' +
      '<p class="small muted">시제품이라 비밀번호는 확인하지 않아요. 이전 업체 ID <code>cs_old_01</code>로 들어가 보면 차단된 계정이 어떻게 보이는지 볼 수 있어요.</p>' +
      '</form></div>';
    root.querySelector('#cs-login').onsubmit = (e) => {
      e.preventDefault();
      const id = e.target.elements.uid.value.trim();
      const a = Store.get().csAccounts.find((x) => x.loginId === id);
      if (!a) { err = '없는 ID예요.'; renderLogin(false); return; }
      if (!a.active) { err = '사용이 중지된 ID예요. 본사에 새 ID를 요청해 주세요.'; renderLogin(false); return; }
      err = '';
      sessionStorage.setItem(SKEY, a.id);
      known = snapshot();
      render();
    };
  }

  function deviceOptions(type) {
    const devs = Store.get().devices.filter((d) => d.active);
    const pref = type === 'defect' ? '제조 현장' : '물류처';
    const first = (devs.find((d) => d.place === pref) || devs[0] || {}).id;
    return devs.map((d) => '<option value="' + d.id + '"' + (d.id === first ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('');
  }

  function renderForm() {
    const el = root.querySelector('#cs-form');
    if (!el) return;
    const common =
      '<div class="two"><label class="f"><span>상담원 이름 (필수)</span><input class="i" data-k="author" name="author" maxlength="10" placeholder="예: 김서연"></label>' +
      '<label class="f"><span>받을 현장 기기</span><select class="i" data-k="dev-' + kind + '" name="deviceId">' + deviceOptions(kind) + '</select></label></div>';
    let body;
    if (kind === 'defect') {
      body =
        '<label class="f"><span>제목</span><input class="i" data-k="title" name="title" maxlength="40" placeholder="예: 밀폐용기 뚜껑 금 감"></label>' +
        '<label class="f"><span>증상</span><textarea class="i" data-k="symptom" name="symptom" rows="3" placeholder="고객이 말한 증상을 적어 주세요"></textarea></label>' +
        '<div class="f"><span class="lbl">제품 사진 (여러 장)</span>' +
        '<div class="drop" id="cs-drop" tabindex="0" role="button" aria-label="사진 붙여넣기 칸: 누른 뒤 Ctrl+V">' +
        '<b>여기를 누르고 Ctrl+V로 붙여넣기</b><span>카카오톡·게시판에서 복사한 사진을 바로 붙여 넣거나, 끌어다 놓거나, ' +
        '<label class="link inline">파일에서 고르기<input type="file" accept="image/*" multiple hidden id="cs-file"></label></span></div>' +
        '<div id="cs-draft"></div></div>';
    } else {
      body =
        '<div class="two"><label class="f"><span>고객 성함</span><input class="i" data-k="cname" name="cname" maxlength="10" placeholder="예: 강수아"></label>' +
        '<label class="f"><span>연락처</span><input class="i" data-k="cphone" name="cphone" inputmode="tel" placeholder="010-0000-0000"></label></div>' +
        '<div class="two"><label class="f"><span>주문번호</span><input class="i" data-k="orderNo" name="orderNo" placeholder="예: 20261202-0093"></label>' +
        '<label class="f"><span>운송장번호</span><input class="i" data-k="waybill" name="waybill" placeholder="없으면 비워 두기"></label></div>' +
        '<div class="two"><label class="f"><span>운송장 등록일</span><input class="i" type="date" data-k="waybillDate" name="waybillDate"></label>' +
        '<label class="f"><span>고객에게 안내한 배송일</span><input class="i" type="date" data-k="promisedDate" name="promisedDate"></label></div>' +
        '<label class="f"><span>문의 내용</span><textarea class="i" data-k="question" name="question" rows="3" placeholder="고객이 물어본 내용을 적어 주세요"></textarea></label>';
    }
    const html =
      '<nav class="seg"><button type="button" class="' + (kind === 'defect' ? 'on' : '') + '" data-act="cs-kind" data-v="defect">불량 판정 요청</button>' +
      '<button type="button" class="' + (kind === 'shipping' ? 'on' : '') + '" data-act="cs-kind" data-v="shipping">배송 일정 확인 요청</button></nav>' +
      '<form id="cs-req" novalidate>' + common + body +
      '<p class="err" id="cs-err"></p>' +
      '<div class="row-end"><button type="button" class="link" data-act="cs-example">예시로 채우기</button><button class="btn pri lg-w">현장에 보내기</button></div></form>';
    UI.patch(el, html);
    renderDraft();
    const form = el.querySelector('#cs-req');
    form.onsubmit = submit;
    const drop = el.querySelector('#cs-drop');
    if (drop) {
      const file = el.querySelector('#cs-file');
      file.onchange = () => { addFiles([...file.files]); file.value = ''; };
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('over'));
      drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); });
      drop.addEventListener('click', (e) => { if (e.target === drop || e.target.tagName === 'B' || e.target.tagName === 'SPAN') drop.focus(); });
    }
  }

  /* 붙여넣기: 불량 판정 폼이 열려 있으면 어느 칸에 있든 클립보드의 사진을 받는다 */
  function onPaste(e) {
    if (!root || !root.querySelector('#cs-drop')) return;
    // 글자 칸에 글을 붙여 넣는 중이면(엑셀·워드는 글과 함께 그림도 복사함) 글을 그대로 둔다
    const tgt = e.target;
    const typing = tgt && (tgt.tagName === 'TEXTAREA' || (tgt.tagName === 'INPUT' && tgt.type !== 'file'));
    if (typing && e.clipboardData && e.clipboardData.types.includes('text/plain')) return;
    const items = [...(e.clipboardData ? e.clipboardData.items : [])].filter((i) => i.kind === 'file' && i.type.startsWith('image/'));
    if (!items.length) return;
    e.preventDefault();
    addFiles(items.map((i) => i.getAsFile()).filter(Boolean));
    const drop = root.querySelector('#cs-drop');
    drop.classList.add('flash'); setTimeout(() => drop.classList.remove('flash'), 500);
  }
  document.addEventListener('paste', onPaste);

  async function addFiles(files) {
    const imgs = files.filter((f) => f && f.type && f.type.startsWith('image/'));
    if (!imgs.length) { UI.toast('사진 파일만 붙일 수 있어요', 'bad'); return; }
    for (const f of imgs) {
      if (draft.length >= 8) { UI.toast('사진은 한 번에 8장까지 보낼 수 있어요(시제품 기준)', 'bad'); break; }
      try { draft.push(await UI.shrink(f)); } catch (e) { UI.toast(e.message, 'bad'); }
    }
    renderDraft();
    UI.toast('사진 ' + draft.length + '장 붙였어요');
  }

  function renderDraft() {
    const el = root && root.querySelector('#cs-draft');
    if (!el) return;
    el.innerHTML = draft.length ? '<div class="thumbs edit">' + draft.map((p, i) =>
      '<div class="thumb-wrap"><button type="button" class="thumb" data-act="zoom" data-g="draft" data-i="' + i + '"><img src="' + esc(UI.photoSrc(p)) + '" alt="붙인 사진 ' + (i + 1) + '"></button>' +
      '<button type="button" class="thumb-x" data-act="cs-unphoto" data-i="' + i + '" aria-label="사진 빼기">×</button></div>').join('') + '</div>' : '';
  }

  function submit(e) {
    e.preventDefault();
    const f = e.target;
    const el = (n) => f.elements[n];
    const v = (n) => (el(n) ? el(n).value.trim() : '');
    const errEl = root.querySelector('#cs-err');
    const acc = session();
    if (!acc || !acc.active) { render(); return; }
    let fields;
    if (!v('author')) { errEl.textContent = '상담원 이름을 적어 주세요. 공용 ID라서 누가 보냈는지 이름으로 남깁니다.'; el('author').focus(); return; }
    if (!v('deviceId')) { errEl.textContent = '받을 현장 기기가 없어요. 본사에 기기 주소 발급을 요청해 주세요.'; return; }
    if (kind === 'defect') {
      if (!v('title') || !v('symptom')) { errEl.textContent = '제목과 증상을 적어 주세요.'; return; }
      if (!draft.length) { errEl.textContent = '제품 사진을 한 장 이상 붙여 주세요.'; return; }
      fields = { type: 'defect', author: v('author'), deviceId: v('deviceId'), title: v('title'), symptom: v('symptom'), photos: draft.slice() };
    } else {
      const miss = [['cname', '고객 성함'], ['cphone', '연락처'], ['orderNo', '주문번호'], ['question', '문의 내용']].filter(([n]) => !v(n)).map(([, l]) => l);
      if (miss.length) { errEl.textContent = miss.join(', ') + '을(를) 적어 주세요.'; return; }
      fields = { type: 'shipping', author: v('author'), deviceId: v('deviceId'), customer: { name: v('cname'), phone: v('cphone') },
        orderNo: v('orderNo'), waybill: v('waybill'), waybillDate: v('waybillDate'), promisedDate: v('promisedDate'), question: v('question') };
    }
    try {
      const id = Ops.create(fields, acc.id);
      known[id] = '0:0';
    } catch (ex) { errEl.textContent = ex.message; return; }
    errEl.textContent = '';
    // 상담원 이름·기기는 남기고 나머지 칸만 비운다
    ['title', 'symptom', 'cname', 'cphone', 'orderNo', 'waybill', 'waybillDate', 'promisedDate', 'question'].forEach((n) => { if (el(n)) el(n).value = ''; });
    draft = []; renderDraft();
    UI.toast('보냈어요 · 현장 화면에 바로 뜹니다', 'ok');
  }

  function fillExample() {
    const f = root.querySelector('#cs-req');
    const set = (n, val) => { if (f.elements[n]) f.elements[n].value = val; };
    if (!f.elements.author.value) set('author', '김서연');
    if (kind === 'defect') {
      set('title', '보온 텀블러 뚜껑 물샘');
      set('symptom', '뚜껑을 끝까지 닫아도 기울이면 물이 샌다고 하십니다. 받은 지 이틀 됐어요.');
      if (!draft.length) { draft.push('svg:tumbler', 'svg:label'); renderDraft(); }
    } else {
      set('cname', '배윤정'); set('cphone', '010-0000-6631'); set('orderNo', '20261201-0144'); set('waybill', '6402-1215-2208');
      set('waybillDate', DATA.dayStr(Store.now() - DATA.DAY)); set('promisedDate', DATA.dayStr(Store.now() + DATA.DAY));
      set('question', '운송장은 나왔는데 이틀째 조회가 안 된다고 하십니다. 내일 받을 수 있는지 궁금해하세요.');
    }
  }

  function update() {
    const acc = session();
    if (!acc || !acc.active) {
      if (acc && !acc.active) { sessionStorage.removeItem(SKEY); renderLogin(true); }
      else if (!root.querySelector('#cs-login')) render();
      return;
    }
    if (!root.querySelector('#cs-list')) { render(); return; }
    // 기기 목록이 바뀌면(발급·폐기) 선택칸만 새로 그림
    const sel = root.querySelector('select[name=deviceId]');
    if (sel) {
      const ids = Store.get().devices.filter((d) => d.active).map((d) => d.id).join();
      if (sel.dataset.ids !== ids) { const keep = sel.value; sel.innerHTML = deviceOptions(kind); if ([...sel.options].some((o) => o.value === keep)) sel.value = keep; sel.dataset.ids = ids; }
    }
    notifyChanges(acc);
    const all = Store.get().requests.filter((r) => r.csAccountId === acc.id);
    const waiting = all.filter((r) => r.status === 'waiting');
    let list = filter === 'wait' ? waiting : filter === 'done' ? all.filter((r) => r.status === 'done') : all;
    list = list.slice(0, 30);
    const html =
      '<div class="list-head"><h2>보낸 요청</h2><nav class="chips">' +
      [['all', '전체'], ['wait', '답변 기다리는 중 ' + waiting.length], ['done', '회신 완료']].map(([k, l]) =>
        '<button class="chip ' + (filter === k ? 'on' : '') + '" data-act="cs-filter" data-v="' + k + '">' + l + '</button>').join('') + '</nav></div>' +
      (list.length ? list.map(row).join('') : '<div class="empty">아직 보낸 요청이 없어요.</div>');
    UI.patch(root.querySelector('#cs-list'), html);
  }

  function row(r) {
    const st = statusOf(r);
    const t = TYPES[r.type];
    let res = '';
    if (r.result) {
      const x = resultOf(r.type, r.result.code);
      res = '<div class="res ' + x.tone + '"><b>' + esc(x.label) + '</b>' + (r.result.memo ? '<span>' + esc(r.result.memo) + '</span>' : '') + '</div>';
      if (r.corrections.length) {
        const c = r.corrections[r.corrections.length - 1];
        res += '<div class="small fixnote">정정됨 ' + fmtTime(c.at) + ' · 처음 결과 "' + esc(resultOf(r.type, r.corrections[0].from).label) + '"</div>';
      }
    }
    const steps = [];
    steps.push('보냄 ' + fmtClock(r.createdAt));
    if (r.seenAt) { const ms = r.seenAt - r.createdAt; steps.push('현장 화면 도착 ' + (ms < 100 ? '0.1초 안' : (ms / 1000).toFixed(1) + '초')); }
    if (r.ack) steps.push('확인 ' + fmtClock(r.ack.at));
    if (r.escalatedAt) steps.push('<span class="t-bad">기준 시간 넘김 · 본사에 알림</span>');
    if (r.result) steps.push('회신 ' + fmtClock(r.completedAt) + ' · ' + esc(device(r.result.deviceId).name));
    return '<article class="cs-row ' + st.key + '">' +
      '<div class="cs-row-top"><span class="badge ' + (r.type === 'defect' ? 'bad' : 'pri') + '">' + t.label + '</span>' +
      '<span class="mono small">' + esc(r.id) + '</span><span class="small sub">' + esc(r.author) + ' · ' + UI.fmtAgo(r.createdAt) + '</span>' +
      '<span class="pill ' + st.tone + ' grow-r">' + st.label + (r.status === 'waiting' ? ' · <b data-since="' + r.createdAt + '">' + fmtDur(Store.now() - r.createdAt) + '</b>' : '') + '</span></div>' +
      '<div class="cs-row-title">' + esc(UI.summary(r)) + ' <span class="muted small">→ ' + esc(device(r.deviceId).name) + '</span></div>' +
      (r.type === 'defect' && r.photos.length ? photoStrip(r.photos, r.id) : '') +
      res + '<div class="steps small">' + steps.join('<i>›</i>') + '</div></article>';
  }

  function notifyChanges(acc) {
    const next = snapshot();
    const mineIds = new Set(Store.get().requests.filter((r) => r.csAccountId === acc.id).map((r) => r.id));
    let msg = null, tone = 'ok';
    Store.get().requests.forEach((r) => {
      if (!mineIds.has(r.id) || !known || !(r.id in known) || known[r.id] === next[r.id]) return;
      const [pa, pe] = known[r.id].split(':');
      if (r.result && String(r.result.at) !== pa) {
        const x = resultOf(r.type, r.result.code);
        msg = (r.corrections.length ? '결과 정정 · ' : '현장 회신 · ') + r.id + ' ' + x.label;
      } else if (r.escalatedAt && pe === '0') {
        msg = r.id + ' 응답이 늦어 현장에 다시 알리고 본사에 알렸어요'; tone = 'bad';
      }
    });
    known = next;
    if (!msg) return;
    UI.toast(msg, tone);
    Sound.chime();
    flashTitle(msg);
    if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
      try { new Notification('현장 회신', { body: msg }); } catch (e) { /* 일부 브라우저는 페이지에서 직접 못 띄움 */ }
    }
  }

  let flashT = null;
  function flashTitle(msg) {
    clearInterval(flashT);
    let n = 0;
    flashT = setInterval(() => {
      document.title = n % 2 ? baseTitle : '● ' + msg;
      if (++n > 9 || document.visibilityState === 'visible' && n > 3) { clearInterval(flashT); document.title = baseTitle; }
    }, 900);
  }

  function onClick(e, b) {
    const act = b.dataset.act;
    if (act === 'cs-kind') { kind = b.dataset.v; renderForm(); }
    else if (act === 'cs-filter') { filter = b.dataset.v; update(); }
    else if (act === 'cs-logout') { sessionStorage.removeItem(SKEY); render(); }
    else if (act === 'cs-example') { fillExample(); }
    else if (act === 'cs-unphoto') { draft.splice(+b.dataset.i, 1); renderDraft(); }
    else if (act === 'cs-notify') {
      if (!('Notification' in window)) { UI.toast('이 브라우저는 바탕화면 알림을 지원하지 않아요. 화면 안 알림과 소리로 알려 드려요.'); return true; }
      Notification.requestPermission().then((p) => UI.toast(p === 'granted' ? '다른 창을 보고 있어도 바탕화면 알림이 떠요' : '알림이 허용되지 않았어요. 화면 안 알림과 소리로 알려 드려요.'));
      Sound.chime();
    } else return false;
    return true;
  }

  window.CS = { mount, update, onClick, draft: () => draft };
})();
