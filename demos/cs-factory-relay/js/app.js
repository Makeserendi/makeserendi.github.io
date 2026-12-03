/* 화면 고르기(#/ 주소), 탭 간 동기화 연결, 1초 타이머 */
(function () {
  const app = document.getElementById('app');
  let view = null, cleanup = null;

  function firstDevice() {
    const d = Store.get().devices.find((x) => x.active && x.place === '제조 현장') || Store.get().devices.find((x) => x.active);
    return d ? d.token : 'none';
  }

  function route() {
    const h = location.hash.replace(/^#/, '') || '/';
    const parts = h.split('/').filter(Boolean);
    if (cleanup) { cleanup(); cleanup = null; }
    window.scrollTo(0, 0);
    let role = 'intro';
    if (parts[0] === 'cs') { view = CS; role = 'cs'; cleanup = CS.mount(app); }
    else if (parts[0] === 'd') { view = Factory; role = 'factory'; cleanup = Factory.mount(app, parts[1] || ''); }
    else if (parts[0] === 'admin') { view = Admin; role = 'admin'; cleanup = Admin.mount(app, parts[1]); }
    else { view = Intro; cleanup = Intro.mount(app); }
    document.querySelectorAll('#role-switch a').forEach((a) => a.classList.toggle('on', a.dataset.role === role));
    const fa = document.querySelector('#role-switch a[data-role=factory]');
    if (fa) fa.href = '#/d/' + firstDevice();
  }

  /* ===== 처음 화면 ===== */
  const Intro = {
    mount(el) {
      const tok = firstDevice();
      const ship = (Store.get().devices.find((d) => d.active && d.place === '물류처') || {}).token;
      el.innerHTML = '<div class="wrap">' +
        '<section class="hero"><div class="eyebrow">제조사 외주 CS ↔ 제조 현장</div>' +
        '<h1>사진 보내면 현장이 버튼 한 번으로 회신합니다</h1>' +
        '<p class="lead">외주 CS가 불량 사진과 주문 정보를 현장 기기로 바로 보내고, 현장은 결과 버튼 하나와 한 줄 메모로 답합니다. 본사 사무실을 거치지 않아요.</p></section>' +
        '<section class="card try"><h2>탭 두 개로 실시간 회신 시험하기</h2><ol>' +
        '<li><a class="btn pri sm" href="#/d/' + tok + '" target="_blank" rel="noopener">현장 태블릿 화면 새 탭으로 열기</a> → 그 탭에서 <b>소리 켜기</b>를 누릅니다.</li>' +
        '<li><a class="btn sm" href="#/cs">이 탭에서 외주 CS 화면 열기</a> → 로그인 후 <b>예시로 채우기</b> → <b>현장에 보내기</b>.</li>' +
        '<li>현장 탭에 1초 안에 요청이 뜨고, <b>확인</b>을 누를 때까지 경보음이 반복됩니다. 결과 버튼을 누르면 CS 탭에 바로 결과가 바뀝니다.</li>' +
        '<li>30초 동안 회신하지 않으면 현장에 더 급한 경보가 다시 울리고 <a href="#/admin/late">관리자 화면</a>에 지연 경고가 뜹니다.</li></ol>' +
        '<p class="small muted">시제품은 같은 브라우저의 탭끼리만 이어집니다(BroadcastChannel + localStorage). 실서비스에서는 서버를 거쳐 다른 기기로 같은 방식의 알림이 갑니다.</p></section>' +
        '<div class="roles">' +
        role('외주 CS', '공용 ID로 로그인하고 상담원 이름을 적어 요청을 보냅니다. 불량 판정은 사진 여러 장(Ctrl+V 붙여넣기), 배송 일정 확인은 주문·운송장 정보.', '#/cs') +
        role('제조 현장 · 물류처', '로그인 없이 기기마다 받은 주소로 엽니다. 새 요청이 오면 소리가 반복되고, 결과 버튼 3개 중 하나로 회신합니다. 잘못 누른 건은 이력에서 고칩니다.', '#/d/' + tok, ship ? '<a class="small" href="#/d/' + ship + '" target="_blank" rel="noopener">물류센터 PC 화면도 열기</a>' : '') +
        role('본사 관리자', '전체 이력과 CSV, 외주 CS ID·기기 주소 발급과 폐기, 지연 경고, 완료 30일 뒤 고객 정보 정리.', '#/admin') +
        '</div>' +
        '<p class="small muted center"><button class="link" data-act="reset">데모 데이터 처음으로 되돌리기</button></p></div>';
      return null;
    },
    update() {},
    onClick(e, b) {
      if (b.dataset.act === 'reset') {
        if (confirm('보낸 요청과 발급한 ID를 모두 지우고 처음 예시 데이터로 되돌릴까요? 열려 있는 다른 탭도 같이 바뀝니다.')) { Store.reset(); UI.toast('처음 상태로 되돌렸어요'); }
        return true;
      }
      return false;
    }
  };
  function role(t, d, href, extra) {
    return '<article class="card role"><h3>' + t + '</h3><p class="sub">' + d + '</p><div class="role-a"><a class="btn sm" href="' + href + '">이 탭에서 보기</a>' +
      '<a class="btn sm" href="' + href + '" target="_blank" rel="noopener">새 탭에서 열기</a></div>' + (extra ? '<div class="mt-s">' + extra + '</div>' : '') + '</article>';
  }

  /* ===== 공통 이벤트(한 곳에서 받아 각 화면에 넘김) ===== */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'zoom') {
      const g = b.dataset.g;
      const list = g === 'draft' ? CS.draft() : ((Store.get().requests.find((r) => r.id === g) || {}).photos || []);
      if (list.length) UI.lightbox(list, +b.dataset.i);
      return;
    }
    if (view && view.onClick) {
      try { if (view.onClick(e, b)) e.preventDefault(); } catch (ex) { UI.toast(ex.message, 'bad'); console.error(ex); }
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('tr[data-act]')) e.target.click();
  });
  document.addEventListener('change', (e) => { if (view && view.onChange) view.onChange(e); });
  document.addEventListener('input', (e) => { if (view && view.onChange && e.target.matches('input[data-q]')) view.onChange(e); });
  document.addEventListener('submit', (e) => {
    if (view && view.onSubmit) { try { view.onSubmit(e); } catch (ex) { e.preventDefault(); UI.toast(ex.message, 'bad'); } }
  });

  /* 다른 탭(또는 이 탭)이 데이터를 바꾸면 지금 화면만 다시 그림 */
  Store.onChange((msg) => {
    if (msg && msg.why === 'reset') { route(); return; }
    if (view && view.update) view.update();
  });

  /* 1초마다: 지연·정리 확인 + 경과 시간 글자만 갱신 */
  setInterval(() => {
    UI.Ops.tick();
    const n = Store.now();
    document.querySelectorAll('[data-since]').forEach((el) => { el.textContent = UI.fmtDur(n - +el.dataset.since); });
  }, 1000);

  window.addEventListener('hashchange', route);
  Store.load();
  route();
})();
