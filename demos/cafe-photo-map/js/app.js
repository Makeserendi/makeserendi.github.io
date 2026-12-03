/* 화면과 라우팅 (#/map, #/feed, #/upload, #/me, #/u/:id, #/cafe/:id, #/photo/:id, #/noti, #/admin) */
(function () {
  'use strict';
  const S = window.Store, U = window.UI, I = U.ICON, esc = U.esc;
  const $app = document.getElementById('app');
  const $tab = document.getElementById('tabbar');
  let cleanup = null;
  let onStore = null;

  const mapState = { region: 'seoul', view: null, selected: null };
  const draft = { cafeId: null, src: null, caption: '', visibility: 'public', fileNote: '' };
  let feedSort = 'new';
  const profileTab = {};

  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
  const back = () => { if (history.length > 1) history.back(); else go('#/map'); };
  const areaName = (c) => { const a = S.area(c.region, c.area); return a ? a.name : ''; };
  const regionName = (rid) => S.region(rid).name;

  // ---------- 공통 조각 ----------
  function bell() {
    const n = S.unread();
    return `<a class="icon-btn bell" href="#/noti" aria-label="알림${n ? ' ' + n + '개' : ''}">${I.bell}${n ? `<i class="dot-badge">${n}</i>` : ''}</a>`;
  }
  function topbar(title, opts) {
    const o = opts || {};
    return `<header class="topbar">${o.back ? `<button class="icon-btn" data-act="back" aria-label="뒤로">${I.back}</button>` : ''}<h1>${esc(title)}</h1><div class="topbar-r">${o.right || ''}</div></header>`;
  }
  function likeBtn(p) {
    const on = S.liked(p.id);
    return `<button class="like${on ? ' on' : ''}" data-act="like" data-id="${p.id}" aria-pressed="${on}" aria-label="좋아요">${I.heart}<span data-like-count="${p.id}">${S.likeCount(p)}</span></button>`;
  }
  function photoImg(p, cls) {
    const c = S.cafe(p.cafeId);
    return `<img class="${cls || ''}" src="${U.photoSrc(p)}" alt="${esc((c ? c.name : '') + '에서 찍은 사진')}" loading="lazy" draggable="false">`;
  }
  function grid(photos, empty) {
    if (!photos.length) return `<p class="empty">${empty || '아직 사진이 없어요.'}</p>`;
    return `<div class="grid">${photos.map((p) => `<a href="#/photo/${p.id}" class="grid-item">${photoImg(p)}${p.visibility === 'private' ? `<span class="lock" title="나만 보기">${I.lock}</span>` : ''}</a>`).join('')}</div>`;
  }
  function refreshLikes(pid) {
    const p = S.photo(pid);
    document.querySelectorAll(`[data-like-count="${pid}"]`).forEach((el) => { el.textContent = S.likeCount(p); });
    document.querySelectorAll(`.like[data-id="${pid}"]`).forEach((el) => { el.classList.toggle('on', S.liked(pid)); el.setAttribute('aria-pressed', S.liked(pid)); });
  }
  function burst(target) {
    const b = document.createElement('span');
    b.className = 'burst';
    b.innerHTML = I.heart;
    target.appendChild(b);
    setTimeout(() => b.remove(), 700);
  }
  function updateBadges() {
    document.querySelectorAll('.bell').forEach((el) => { el.outerHTML = bell(); });
  }

  // ---------- 지도 ----------
  function viewMap(q) {
    const sel = q.get('cafe');
    if (sel && S.cafe(sel)) { const c = S.cafe(sel); mapState.region = c.region; mapState.selected = sel; mapState.view = null; }
    $app.innerHTML = `
      <section class="map-page">
        <div class="map-host" id="mapHost"></div>
        <div class="map-top">
          <div class="search-row">
            <label class="search">${I.search}<input id="mapSearch" type="search" placeholder="카페 이름, 동네, 분위기 검색" autocomplete="off" aria-label="카페 검색"></label>
            ${bell()}
          </div>
          <div class="chips" role="tablist" aria-label="지역">
            ${window.SEED.REGIONS.map((r) => `<button class="chip${r.id === mapState.region ? ' on' : ''}" data-region="${r.id}" role="tab">${r.name} <small>${S.visibleCafes(r.id).length}</small></button>`).join('')}
          </div>
          <div class="search-results" id="searchResults" hidden></div>
        </div>
        <div class="map-ctrl">
          <button class="icon-btn" data-zoom="0.7" aria-label="확대">${I.plus}</button>
          <button class="icon-btn" data-zoom="1.4" aria-label="축소"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
          <button class="icon-btn" id="locate" aria-label="내 위치로">${I.locate}</button>
        </div>
        <div class="map-legend" id="legend"><span><i class="lg-photo"></i>사진 있는 카페</span><span><i class="lg-dot"></i>아직 사진 없음</span><span><i class="lg-mine"></i>내가 남긴 곳</span></div>
        <div class="cafe-card" id="cafeCard" hidden></div>
      </section>`;

    const host = document.getElementById('mapHost');
    const card = document.getElementById('cafeCard');
    const map = window.CafeMap.create(host, {
      region: mapState.region,
      view: mapState.view,
      selectedId: mapState.selected,
      onSelect: (cid) => { mapState.selected = cid; map.select(cid, false); showCard(); },
      onView: (v) => { mapState.view = { x: v.x + v.w / 2, y: v.y + (v.w * host.clientHeight / Math.max(1, host.clientWidth)) / 2, w: v.w }; }
    });
    if (sel) map.select(sel, true);

    function showCard() {
      const c = mapState.selected && S.cafe(mapState.selected);
      document.getElementById('legend').hidden = !!c;
      if (!c) { card.hidden = true; return; }
      const photos = S.photosOfCafe(c.id);
      const dist = c.region === window.SEED.HERE.region ? U.walk(c, window.SEED.HERE).text : regionName(c.region);
      card.hidden = false;
      card.innerHTML = `
        <button class="card-x icon-btn" data-act="closecard" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
        <a class="cc-head" href="#/cafe/${c.id}"><b>${esc(c.name)}</b><span>${esc(areaName(c))} · ${esc(dist)}</span></a>
        <p class="cc-addr">${esc(c.addr)}</p>
        ${photos.length ? `<div class="strip">${photos.slice(0, photos.length > 4 ? 3 : 4).map((p) => `<a href="#/photo/${p.id}">${photoImg(p)}</a>`).join('')}${photos.length > 4 ? `<a class="strip-more" href="#/cafe/${c.id}">+${photos.length - 3}</a>` : ''}</div>`
          : '<p class="cc-empty">아직 사진이 없어요. 첫 사진을 남겨 주세요.</p>'}
        <div class="btn-row"><a class="btn ghost" href="#/cafe/${c.id}">카페 보기</a><a class="btn" href="#/upload/${c.id}">${I.camera}여기 사진 남기기</a></div>`;
    }
    showCard();

    $app.querySelectorAll('[data-region]').forEach((b) => b.addEventListener('click', () => {
      mapState.region = b.dataset.region; mapState.selected = null;
      $app.querySelectorAll('[data-region]').forEach((x) => x.classList.toggle('on', x === b));
      map.setRegion(mapState.region); showCard();
    }));
    $app.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => map.zoomBy(parseFloat(b.dataset.zoom))));
    document.getElementById('locate').addEventListener('click', () => {
      const h = window.SEED.HERE;
      if (map.region !== h.region) { mapState.region = h.region; $app.querySelectorAll('[data-region]').forEach((x) => x.classList.toggle('on', x.dataset.region === h.region)); map.setRegion(h.region); }
      map.flyTo(h.x, h.y, 520);
      U.toast('지금 위치(가짜): 서울 망원 근처');
    });
    card.addEventListener('click', (e) => { if (e.target.closest('[data-act="closecard"]')) { mapState.selected = null; map.select(null); showCard(); } });

    const input = document.getElementById('mapSearch');
    const results = document.getElementById('searchResults');
    input.addEventListener('input', () => {
      const t = input.value.trim();
      if (!t) { results.hidden = true; return; }
      const list = searchCafes(t).slice(0, 8);
      results.hidden = false;
      results.innerHTML = list.length ? list.map((c) => `<button data-pick="${c.id}"><b>${esc(c.name)}</b><span>${regionName(c.region)} ${esc(areaName(c))} · 사진 ${S.photosOfCafe(c.id).length}장</span></button>`).join('')
        : `<p class="empty">찾는 카페가 없어요.<br><button class="link" data-act="request">카페 등록 요청하기</button></p>`;
    });
    results.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick]');
      if (!b) return;
      const c = S.cafe(b.dataset.pick);
      input.value = ''; results.hidden = true; input.blur();
      if (map.region !== c.region) { mapState.region = c.region; $app.querySelectorAll('[data-region]').forEach((x) => x.classList.toggle('on', x.dataset.region === c.region)); map.setRegion(c.region); }
      mapState.selected = c.id; map.select(c.id, true); showCard();
    });

    cleanup = () => map.destroy();
    onStore = null;
  }

  function searchCafes(t) {
    const k = t.toLowerCase();
    return S.visibleCafes().filter((c) => (c.name + ' ' + areaName(c) + ' ' + regionName(c.region) + ' ' + c.addr + ' ' + c.tags.join(' ')).toLowerCase().includes(k));
  }

  // ---------- 피드 ----------
  function post(p) {
    const u = S.user(p.userId), c = S.cafe(p.cafeId);
    const n = S.commentsOf(p.id).length;
    return `<article class="post">
      <header class="post-h">
        <a href="#/u/${u.id}" class="who">${U.avatar(u, 34)}</a>
        <div><a href="#/u/${u.id}" class="nick">${esc(u.nick)}</a><a class="place" href="#/cafe/${c.id}">${esc(c.name)} · ${esc(areaName(c))}</a></div>
        <time>${U.ago(p.at)}</time>
      </header>
      <div class="post-img" data-dbl="${p.id}">${photoImg(p)}</div>
      <div class="post-actions">${likeBtn(p)}<a class="act" href="#/photo/${p.id}" aria-label="댓글">${I.chat}<span>${n}</span></a><a class="act right" href="#/map?cafe=${c.id}">${I.pin}지도</a></div>
      <p class="post-cap"><b>${esc(u.nick)}</b> ${esc(p.caption)}</p>
      ${n ? `<a class="post-more" href="#/photo/${p.id}">댓글 ${n}개 보기</a>` : ''}
    </article>`;
  }

  function viewFeed() {
    let list = S.visiblePhotos().filter((p) => p.visibility === 'public');
    if (feedSort === 'hot') list = list.filter((p) => Date.now() - p.at < 7 * 864e5).sort((a, b) => S.likeCount(b) + S.commentsOf(b.id).length * 2 - (S.likeCount(a) + S.commentsOf(a.id).length * 2));
    else if (feedSort === 'near') list = list.filter((p) => { const c = S.cafe(p.cafeId); return c.region === 'seoul' && U.walk(c, window.SEED.HERE).m < 1500; }).sort((a, b) => b.at - a.at);
    else list.sort((a, b) => b.at - a.at);
    $app.innerHTML = `${topbar('피드', { right: bell() })}
      <div class="page">
        <div class="chips" role="tablist">
          <button class="chip${feedSort === 'new' ? ' on' : ''}" data-sort="new">최신</button>
          <button class="chip${feedSort === 'hot' ? ' on' : ''}" data-sort="hot">이번 주 인기</button>
          <button class="chip${feedSort === 'near' ? ' on' : ''}" data-sort="near">내 근처</button>
        </div>
        ${list.length ? list.map(post).join('') : '<p class="empty">사진이 없어요.</p>'}
      </div>`;
    $app.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => { feedSort = b.dataset.sort; viewFeed(); window.scrollTo(0, 0); }));
  }

  // ---------- 사진 상세 ----------
  function viewPhoto(pid) {
    const p = S.photo(pid);
    if (!p) { $app.innerHTML = topbar('사진', { back: true }) + '<p class="empty">지워졌거나 없는 사진이에요.</p>'; return; }
    const u = S.user(p.userId), c = S.cafe(p.cafeId);
    const comments = S.commentsOf(p.id);
    const hidden = p.hidden;
    $app.innerHTML = `${topbar('사진', { back: true, right: `<button class="icon-btn" data-act="more" aria-label="더 보기">${I.more}</button>` })}
      <div class="page photo-page">
        ${hidden ? '<p class="notice">운영자가 숨긴 사진이에요. 다른 사용자에게는 보이지 않아요.</p>' : ''}
        <header class="post-h">
          <a href="#/u/${u.id}" class="who">${U.avatar(u, 36)}</a>
          <div><a href="#/u/${u.id}" class="nick">${esc(u.nick)}</a><a class="place" href="#/cafe/${c.id}">${esc(c.name)} · ${esc(areaName(c))}</a></div>
          <time>${U.ago(p.at)}</time>
        </header>
        <div class="post-img" data-dbl="${p.id}">${photoImg(p)}</div>
        <div class="post-actions">${likeBtn(p)}<span class="act">${I.chat}<span>${comments.length}</span></span>${p.visibility === 'private' ? `<span class="act lockt">${I.lock}나만 보기</span>` : ''}<a class="act right" href="#/map?cafe=${c.id}">${I.pin}지도에서 보기</a></div>
        <p class="post-cap"><b>${esc(u.nick)}</b> ${esc(p.caption)}</p>
        <h2 class="sec">댓글 ${comments.length}</h2>
        <ul class="comments" id="comments">${comments.map(commentLi).join('') || '<li class="empty">첫 댓글을 남겨 보세요.</li>'}</ul>
      </div>
      <form class="comment-bar" id="cform">${U.avatar(S.user('me'), 30)}<input id="cinput" maxlength="200" placeholder="${esc(u.nick)}님에게 댓글 남기기" aria-label="댓글"><button class="btn sm" type="submit">게시</button></form>`;

    document.getElementById('cform').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('cinput');
      const t = inp.value.trim();
      if (!t) return;
      S.addComment(p.id, t);
      inp.value = '';
      viewPhoto(pid);
      window.scrollTo(0, document.body.scrollHeight);
    });
    $app.querySelector('[data-act="more"]').addEventListener('click', () => moreSheet(p));
    onStore = () => {
      const ul = document.getElementById('comments');
      if (!ul || !S.photo(pid)) return;
      const list = S.commentsOf(pid);
      ul.innerHTML = list.map(commentLi).join('') || '<li class="empty">첫 댓글을 남겨 보세요.</li>';
      refreshLikes(pid);
    };
  }

  function commentLi(m) {
    const u = S.user(m.userId);
    return `<li>${U.avatar(u, 30)}<div><p><a href="#/u/${u.id}" class="nick">${esc(u.nick)}</a> ${esc(m.text)}</p><span class="meta">${U.ago(m.at)}${m.userId === 'me' ? ` · <button class="link" data-del-comment="${m.id}">지우기</button>` : ''}</span></div></li>`;
  }

  function moreSheet(p) {
    const mine = p.userId === 'me';
    const sh = U.sheet(`<h3>사진</h3><div class="sheet-list">
      <a href="#/cafe/${p.cafeId}" data-close>이 카페 사진 모두 보기</a>
      ${mine ? '<button data-x="delete" class="bad">내 사진 지우기</button>' : '<button data-x="report">신고하기</button>'}
      <button data-close>닫기</button></div>`);
    sh.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      if (b.dataset.x === 'delete') {
        sh.close();
        S.deletePhoto(p.id);
        U.toast('사진을 지웠어요');
        go('#/me');
      } else {
        sh.el.querySelector('.sheet').innerHTML = `<div class="sheet-grip"></div><h3>신고 사유</h3><div class="sheet-list">
          ${['카페와 상관없는 사진이에요', '다른 사람 얼굴이 보여요', '광고·홍보예요', '불쾌한 내용이에요'].map((r) => `<button data-reason="${esc(r)}">${esc(r)}</button>`).join('')}
          <button data-close>취소</button></div>`;
        sh.el.addEventListener('click', (e2) => {
          const rb = e2.target.closest('[data-reason]');
          if (!rb) return;
          S.report(p.id, rb.dataset.reason);
          sh.close();
          U.toast('신고를 받았어요. 운영 화면에서 처리해 볼 수 있어요.');
        });
      }
    });
  }

  // ---------- 카페 ----------
  function viewCafe(cid) {
    const c = S.cafe(cid);
    if (!c || c.hidden) { $app.innerHTML = topbar('카페', { back: true }) + '<p class="empty">지도에 노출되지 않는 카페예요.</p>'; return; }
    const photos = S.photosOfCafe(c.id);
    const people = new Set(photos.map((p) => p.userId)).size;
    const hero = photos[0] ? U.photoSrc(photos[0]) : window.Art.art('facade', parseInt(c.id.replace(/\D/g, ''), 10) || 1);
    const dist = c.region === window.SEED.HERE.region ? U.walk(c, window.SEED.HERE).text : '';
    $app.innerHTML = `${topbar(c.name, { back: true })}
      <div class="page cafe-page">
        <div class="hero"><img src="${hero}" alt=""><div class="hero-t"><b>${esc(c.name)}</b><span>${regionName(c.region)} ${esc(areaName(c))}${dist ? ' · ' + esc(dist) : ''}</span></div></div>
        <ul class="info">
          <li>${I.pin}<span>${esc(c.addr)}</span></li>
          <li>${I.clock}<span>${esc(c.hours)}</span></li>
        </ul>
        <div class="tags">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
        <div class="btn-row"><a class="btn" href="#/upload/${c.id}">${I.camera}여기 사진 남기기</a><a class="btn ghost" href="#/map?cafe=${c.id}">지도에서 보기</a></div>
        <div class="soon"><b>미리 주문</b><span>카페가 입점하면 여기서 메뉴를 보고 미리 주문할 수 있게 넓혀 갈 자리예요.</span><span class="tag mute">입점 후</span></div>
        <h2 class="sec">사진 ${photos.length}장 <small>${people}명이 남겼어요</small></h2>
        ${grid(photos, '아직 사진이 없어요. 첫 사진을 남겨 주세요.')}
      </div>`;
  }

  // ---------- 사진 올리기 ----------
  function viewUpload(cid) {
    if (cid && S.cafe(cid)) draft.cafeId = cid;
    const c = draft.cafeId && S.cafe(draft.cafeId);
    const here = window.SEED.HERE;
    const near = S.visibleCafes(here.region).map((x) => ({ c: x, d: U.walk(x, here) })).sort((a, b) => a.d.m - b.d.m).slice(0, 5);
    const samples = window.Art.kinds.map((k, i) => ({ kind: k, seed: 500 + i * 7 + (S.s.seq % 50) }));
    const ready = !!(c && draft.src);
    $app.innerHTML = `${topbar('사진 남기기', { back: true })}
      <div class="page upload-page">
        <section class="step">
          <h2><i>1</i>어느 카페인가요?</h2>
          ${c ? `<div class="picked"><div><b>${esc(c.name)}</b><span>${regionName(c.region)} ${esc(areaName(c))} · ${esc(c.addr)}</span></div><button class="btn sm ghost" data-act="unpick">바꾸기</button></div>`
            : `<label class="search">${I.search}<input id="upSearch" type="search" placeholder="카페 이름이나 동네" autocomplete="off" aria-label="카페 찾기"></label>
              <p class="hint">지금 위치 근처 카페 (위치는 데모용 가짜 위치)</p>
              <div class="pick-list" id="pickList">${near.map(({ c: x, d }) => pickRow(x, d.text)).join('')}</div>
              <button class="link" data-act="request">찾는 카페가 없어요 · 등록 요청</button>`}
        </section>
        <section class="step">
          <h2><i>2</i>사진</h2>
          <label class="drop${draft.src ? ' has' : ''}">
            <input type="file" id="file" accept="image/*">
            ${draft.src ? `<img src="${draft.src.data || window.Art.art(draft.src.kind, draft.src.seed)}" alt="고른 사진 미리보기">` : `<span>${I.camera}<b>휴대폰 사진 고르기</b><small>올리기 전에 긴 변 900px로 줄여서 저장해요</small></span>`}
          </label>
          ${draft.fileNote ? `<p class="hint">${esc(draft.fileNote)}</p>` : ''}
          <p class="hint">사진이 없으면 샘플로 해 보세요</p>
          <div class="samples">${samples.map((s) => `<button data-sample="${s.kind}:${s.seed}" aria-label="샘플 사진"><img src="${window.Art.art(s.kind, s.seed)}" alt=""></button>`).join('')}</div>
        </section>
        <section class="step">
          <h2><i>3</i>한 줄 남기기 <small>선택</small></h2>
          <div class="field"><textarea id="cap" maxlength="100" rows="3" placeholder="메뉴, 자리, 분위기처럼 다음 사람에게 도움이 되는 이야기">${esc(draft.caption)}</textarea><span class="count" id="capCount">${draft.caption.length}/100</span></div>
          <div class="seg2" role="radiogroup" aria-label="공개 범위">
            <button data-vis="public" class="${draft.visibility === 'public' ? 'on' : ''}" role="radio" aria-checked="${draft.visibility === 'public'}">모두에게 공개</button>
            <button data-vis="private" class="${draft.visibility === 'private' ? 'on' : ''}" role="radio" aria-checked="${draft.visibility === 'private'}">${I.lock}나만 보기</button>
          </div>
          <p class="hint">${draft.visibility === 'public' ? '피드와 카페 페이지에 보이고, 다른 사람이 좋아요·댓글을 남길 수 있어요.' : '내 지도에만 남고 다른 사람에게는 보이지 않아요.'}</p>
        </section>
      </div>
      <div class="submit-bar"><button class="btn full" id="submit" ${ready ? '' : 'disabled'}>${ready ? '지도에 남기기' : !c ? '카페를 먼저 골라 주세요' : '사진을 골라 주세요'}</button></div>`;

    const rerender = () => { const y = window.scrollY; if (cleanup) { cleanup(); cleanup = null; } viewUpload(); window.scrollTo(0, y); };
    $app.addEventListener('click', uploadClicks);
    function uploadClicks(e) {
      const pick = e.target.closest('[data-pickcafe]');
      if (pick) { draft.cafeId = pick.dataset.pickcafe; return rerender(); }
      if (e.target.closest('[data-act="unpick"]')) { draft.cafeId = null; return rerender(); }
      const s = e.target.closest('[data-sample]');
      if (s) { const [kind, seed] = s.dataset.sample.split(':'); draft.src = { kind, seed: +seed }; draft.fileNote = ''; return rerender(); }
      const v = e.target.closest('[data-vis]');
      if (v) { draft.visibility = v.dataset.vis; return rerender(); }
    }
    cleanup = () => $app.removeEventListener('click', uploadClicks);

    const up = document.getElementById('upSearch');
    if (up) up.addEventListener('input', () => {
      const t = up.value.trim();
      const list = t ? searchCafes(t).slice(0, 8).map((x) => pickRow(x, x.region === here.region ? U.walk(x, here).text : regionName(x.region))) : near.map(({ c: x, d }) => pickRow(x, d.text));
      document.getElementById('pickList').innerHTML = list.join('') || '<p class="empty">찾는 카페가 없어요.</p>';
    });
    document.getElementById('file').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const r = await U.shrinkImage(f, 900);
        draft.src = { data: r.data };
        draft.fileNote = `원본 ${r.kb.toLocaleString()}KB → ${r.w}×${r.h}로 줄였어요. 실제 서비스에서는 위치 정보(EXIF)를 지우고 저장소에 올립니다.`;
        rerender();
      } catch (err) { U.toast(err.message); }
    });
    const cap = document.getElementById('cap');
    cap.addEventListener('input', () => { draft.caption = cap.value; document.getElementById('capCount').textContent = cap.value.length + '/100'; });
    document.getElementById('submit').addEventListener('click', () => {
      const cafe = S.cafe(draft.cafeId);
      if (!cafe || !draft.src) return;
      const { photo, saved } = S.addPhoto({ cafeId: cafe.id, src: draft.src, caption: draft.caption.trim(), visibility: draft.visibility });
      const pub = draft.visibility === 'public';
      Object.assign(draft, { cafeId: null, src: null, caption: '', visibility: 'public', fileNote: '' });
      mapState.region = cafe.region; mapState.selected = cafe.id; mapState.view = null;
      go('#/photo/' + photo.id);
      U.toast(saved ? `${cafe.name}에 사진을 남겼어요. 내 지도에도 핀이 생겼어요.` : '이 브라우저 저장 공간이 꽉 차서, 새로고침하면 이 사진은 사라져요.', 3200);
      if (pub) scheduleReaction(photo.id);
    });
  }

  function pickRow(c, sub) {
    const n = S.photosOfCafe(c.id).length;
    return `<button class="pick" data-pickcafe="${c.id}"><div><b>${esc(c.name)}</b><span>${esc(areaName(c))} · ${esc(sub)}</span></div><small>사진 ${n}</small></button>`;
  }

  function scheduleReaction(pid) {
    const R = window.SEED.REACTIONS;
    const r = R[S.photosOfUser('me').length % R.length];
    setTimeout(() => {
      if (!S.photo(pid)) return;
      S.react(pid, r.userId, r.text);
      U.toast(`${S.user(r.userId).nick}님이 내 사진에 좋아요와 댓글을 남겼어요`, 3000);
    }, 4500);
  }

  function requestSheet() {
    const R = window.SEED.REGIONS;
    const sh = U.sheet(`<h3>카페 등록 요청</h3><p class="hint">기본 데이터에 없는 카페는 운영자가 확인한 뒤 지도에 올려요.</p>
      <form id="reqForm">
        <label class="field"><span>카페 이름</span><input name="name" required maxlength="30" placeholder="예: 창가의 오후"></label>
        <label class="field"><span>동네</span><select name="area">${R.map((r) => `<optgroup label="${r.name}">${r.areas.map((a) => `<option value="${r.id}:${a.id}">${r.name} ${a.name}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="field"><span>주소나 찾아가는 길 <small>선택</small></span><input name="addr" maxlength="60" placeholder="예: 버들길 큰 은행나무 옆 2층"></label>
        <button class="btn full" type="submit">요청 보내기</button>
      </form>`);
    sh.el.querySelector('#reqForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const [region, area] = String(fd.get('area')).split(':');
      const name = String(fd.get('name')).trim();
      if (!name) return;
      S.requestCafe({ name, region, area, addr: String(fd.get('addr') || '').trim() });
      sh.close();
      U.toast('요청을 보냈어요. 운영 화면에서 승인하면 지도에 올라가요.', 3200);
    });
  }

  // ---------- 내 지도 / 다른 사람 지도 ----------
  function viewProfile(uid) {
    const u = S.user(uid);
    if (!u) { $app.innerHTML = topbar('사용자', { back: true }) + '<p class="empty">없는 사용자예요.</p>'; return; }
    const me = uid === 'me';
    const photos = S.photosOfUser(uid);
    const cafeIds = Array.from(new Set(photos.map((p) => p.cafeId)));
    const likes = photos.reduce((n, p) => n + S.likeCount(p), 0);
    const regions = window.SEED.REGIONS.filter((r) => cafeIds.some((cid) => S.cafe(cid).region === r.id));
    const tab = profileTab[uid] || 'map';
    const startRegion = (regions.find((r) => r.id === (profileTab[uid + ':r'])) || regions[0] || { id: 'seoul' }).id;
    $app.innerHTML = `${topbar(me ? '내 지도' : u.nick + '님의 지도', { back: !me, right: me ? bell() : '' })}
      <div class="page profile">
        <div class="prof">${U.avatar(u, 56)}<div><b>${esc(u.nick)}${me ? ' <small>(나)</small>' : ''}</b><span>${esc(u.bio || '')}</span></div></div>
        <div class="stats"><div><b>${cafeIds.length}</b><span>다녀온 카페</span></div><div><b>${photos.length}</b><span>사진</span></div><div><b>${likes}</b><span>받은 좋아요</span></div></div>
        <div class="tabs" role="tablist"><button data-ptab="map" class="${tab === 'map' ? 'on' : ''}">지도</button><button data-ptab="grid" class="${tab === 'grid' ? 'on' : ''}">사진</button></div>
        ${tab === 'map' ? `
          ${regions.length > 1 ? `<div class="chips">${regions.map((r) => `<button class="chip${r.id === startRegion ? ' on' : ''}" data-pregion="${r.id}">${r.name} <small>${cafeIds.filter((cid) => S.cafe(cid).region === r.id).length}</small></button>`).join('')}</div>` : ''}
          ${photos.length ? `<div class="mini-map" id="pmap"></div><div id="pcard"></div>` : ''}
          <h2 class="sec">${me ? '내가 남긴 카페' : '남긴 카페'}</h2>
          ${cafeIds.length ? `<ul class="cafe-list">${cafeIds.map((cid) => { const c = S.cafe(cid); const ps = photos.filter((p) => p.cafeId === cid); return `<li><a href="#/cafe/${c.id}"><img src="${U.photoSrc(ps[0])}" alt=""><div><b>${esc(c.name)}</b><span>${regionName(c.region)} ${esc(areaName(c))} · 사진 ${ps.length}장 · ${U.ago(ps[0].at)}</span></div></a></li>`; }).join('')}</ul>`
            : `<p class="empty">${me ? '아직 남긴 사진이 없어요.<br><a class="btn sm" href="#/upload">첫 사진 남기기</a>' : '공개한 사진이 없어요.'}</p>`}`
          : grid(photos, me ? '아직 남긴 사진이 없어요.' : '공개한 사진이 없어요.')}
      </div>`;

    $app.querySelectorAll('[data-ptab]').forEach((b) => b.addEventListener('click', () => { profileTab[uid] = b.dataset.ptab; viewProfile(uid); }));
    const host = document.getElementById('pmap');
    if (!host) return;
    const pcard = document.getElementById('pcard');
    const map = window.CafeMap.create(host, {
      region: startRegion, mode: uid, showHere: false,
      onSelect: (cid) => {
        map.select(cid);
        if (!cid) { pcard.innerHTML = ''; return; }
        const c = S.cafe(cid);
        const ps = photos.filter((p) => p.cafeId === cid);
        pcard.innerHTML = `<div class="pcard"><a href="#/cafe/${c.id}" class="cc-head"><b>${esc(c.name)}</b><span>${esc(areaName(c))} · ${me ? '내' : esc(u.nick) + '님'} 사진 ${ps.length}장</span></a><div class="strip">${ps.slice(0, 4).map((p) => `<a href="#/photo/${p.id}">${photoImg(p)}</a>`).join('')}</div></div>`;
      }
    });
    map.fitPins();
    $app.querySelectorAll('[data-pregion]').forEach((b) => b.addEventListener('click', () => {
      profileTab[uid + ':r'] = b.dataset.pregion;
      $app.querySelectorAll('[data-pregion]').forEach((x) => x.classList.toggle('on', x === b));
      map.setRegion(b.dataset.pregion); map.fitPins(); pcard.innerHTML = '';
    }));
    cleanup = () => map.destroy();
  }

  // ---------- 알림 ----------
  function viewNoti() {
    const list = S.s.notis.slice().sort((a, b) => b.at - a.at);
    const unreadIds = new Set(list.filter((n) => !n.read).map((n) => n.id));
    $app.innerHTML = `${topbar('알림', { back: true })}
      <div class="page"><ul class="notis">${list.map((n) => {
        if (n.type === 'approve') {
          const c = S.cafe(n.cafeId);
          return c ? `<li class="${unreadIds.has(n.id) ? 'new' : ''}"><a href="#/map?cafe=${c.id}"><span class="avatar sys" aria-hidden="true">${I.pin}</span><p>등록 요청한 <b>${esc(c.name)}</b>이(가) 지도에 올라갔어요.<span class="meta">${U.ago(n.at)}</span></p></a></li>` : '';
        }
        const p = S.photo(n.photoId), u = S.user(n.userId);
        if (!p) return '';
        const c = S.cafe(p.cafeId);
        const txt = n.type === 'like' ? `<b>${esc(u.nick)}</b>님이 ${esc(c.name)} 사진을 좋아해요.` : `<b>${esc(u.nick)}</b>님이 ${esc(c.name)} 사진에 댓글을 남겼어요.`;
        return `<li class="${unreadIds.has(n.id) ? 'new' : ''}"><a href="#/photo/${p.id}">${U.avatar(u, 36)}<p>${txt}<span class="meta">${U.ago(n.at)}</span></p><img src="${U.photoSrc(p)}" alt=""></a></li>`;
      }).join('') || '<li class="empty">알림이 없어요.</li>'}</ul></div>`;
    if (unreadIds.size) S.readAll();
  }

  // ---------- 운영 화면 ----------
  let adminQuery = '';
  function viewAdmin() {
    const st = S.s;
    const cafes = st.cafes;
    const openReq = st.requests.filter((q) => q.status === 'open');
    const openRep = st.reports.filter((r) => r.status === 'open');
    const today = st.photos.filter((p) => Date.now() - p.at < 864e5).length;
    const P = window.SEED.PIPELINE;
    const q = adminQuery.toLowerCase();
    const rows = cafes.filter((c) => !q || (c.name + areaName(c) + c.addr).toLowerCase().includes(q));
    $app.innerHTML = `<header class="topbar admin-top"><h1>운영 화면</h1><div class="topbar-r"><a class="btn sm ghost" href="#/map">서비스 화면으로</a></div></header>
      <div class="page admin">
        <div class="tiles">
          <div><span>지도 노출 카페</span><b>${cafes.filter((c) => !c.hidden).length}</b><small>시제품 데이터</small></div>
          <div><span>사진</span><b>${st.photos.length}</b><small>오늘 ${today}장</small></div>
          <div><span>댓글</span><b>${st.comments.length}</b><small>좋아요 ${st.photos.reduce((n, p) => n + S.likeCount(p), 0)}</small></div>
          <div class="${openReq.length + openRep.length ? 'warn' : ''}"><span>처리 대기</span><b>${openReq.length + openRep.length}</b><small>요청 ${openReq.length} · 신고 ${openRep.length}</small></div>
        </div>

        <section class="card">
          <h2>카페 기본 데이터 적재</h2>
          <p class="hint">전국 기준 예시 수치예요. 공공 인허가 데이터를 받아 영업 중인 곳만 남기고, 프랜차이즈 상호를 빼고, 주소를 좌표로 바꾼 뒤 지도에 올립니다. 시제품에는 그중 ${window.SEED.CAFES.length}곳만 실었어요.</p>
          <ol class="pipe">${P.map((s) => `<li><span>${esc(s.label)}</span><div class="bar"><i style="width:${(s.n / P[0].n * 100).toFixed(1)}%"></i></div><b>${s.n.toLocaleString()}</b></li>`).join('')}</ol>
        </section>

        <section class="card">
          <h2>카페 등록 요청 <small>${openReq.length}건 대기</small></h2>
          ${st.requests.length ? `<ul class="rows">${st.requests.slice().reverse().map((r) => `<li>
            <div><b>${esc(r.name)}</b><span>${regionName(r.region)} ${esc((S.area(r.region, r.area) || {}).name || '')} · ${esc(r.addr || '주소 없음')} · ${esc(S.user(r.userId).nick)} · ${U.ago(r.at)}</span></div>
            ${r.status === 'open' ? `<div class="row-btns"><button class="btn sm" data-req="${r.id}:1">승인하고 지도에 올리기</button><button class="btn sm ghost" data-req="${r.id}:0">반려</button></div>`
              : `<span class="tag ${r.status === 'approved' ? 'ok' : 'mute'}">${r.status === 'approved' ? '지도에 올림' : '반려'}</span>${r.cafeId ? ` <a class="link" href="#/map?cafe=${r.cafeId}">지도에서 보기</a>` : ''}`}
          </li>`).join('')}</ul>` : '<p class="empty">요청이 없어요.</p>'}
        </section>

        <section class="card">
          <h2>신고된 사진 <small>${openRep.length}건 대기</small></h2>
          ${st.reports.length ? `<ul class="rows">${st.reports.slice().reverse().map((r) => { const p = S.photo(r.photoId); if (!p) return ''; const c = S.cafe(p.cafeId); return `<li>
            <a href="#/photo/${p.id}" class="thumb"><img src="${U.photoSrc(p)}" alt=""></a>
            <div><b>${esc(r.reason)}</b><span>${esc(c.name)} · 올린 사람 ${esc(S.user(p.userId).nick)} · 신고 ${esc(S.user(r.userId).nick)} · ${U.ago(r.at)}</span></div>
            ${r.status === 'open' ? `<div class="row-btns"><button class="btn sm bad" data-rep="${r.id}:1">숨기기</button><button class="btn sm ghost" data-rep="${r.id}:0">그대로 두기</button></div>`
              : `<span class="tag ${r.status === 'hidden' ? 'bad' : 'mute'}">${r.status === 'hidden' ? '숨김' : '유지'}</span>`}
          </li>`; }).join('')}</ul>` : '<p class="empty">신고가 없어요.</p>'}
        </section>

        <section class="card">
          <h2>카페 목록 <small>${cafes.length}곳</small></h2>
          <label class="search">${I.search}<input id="adminQ" type="search" value="${esc(adminQuery)}" placeholder="이름, 동네, 주소" aria-label="카페 목록 검색"></label>
          <div class="table-wrap"><table>
            <thead><tr><th>카페</th><th>동네</th><th>사진</th><th>출처</th><th>지도 노출</th></tr></thead>
            <tbody>${rows.map((c) => `<tr class="${c.hidden ? 'off' : ''}"><td><b>${esc(c.name)}</b><small>${esc(c.addr)}</small></td><td>${regionName(c.region)} ${esc(areaName(c))}</td><td>${st.photos.filter((p) => p.cafeId === c.id).length}</td><td>${c.source === 'request' ? '<span class="tag ok">요청</span>' : '<span class="tag mute">기본</span>'}</td>
              <td><label class="switch"><input type="checkbox" data-hide="${c.id}" ${c.hidden ? '' : 'checked'} aria-label="${esc(c.name)} 지도 노출"><i></i></label></td></tr>`).join('')}</tbody>
          </table></div>
        </section>
      </div>`;

    $app.querySelectorAll('[data-req]').forEach((b) => b.addEventListener('click', () => {
      const [id, ok] = b.dataset.req.split(':');
      const cafe = S.resolveRequest(id, ok === '1');
      U.toast(cafe ? `${cafe.name}을(를) 지도에 올렸어요` : '요청을 반려했어요');
      viewAdmin();
    }));
    $app.querySelectorAll('[data-rep]').forEach((b) => b.addEventListener('click', () => {
      const [id, hide] = b.dataset.rep.split(':');
      S.resolveReport(id, hide === '1');
      U.toast(hide === '1' ? '사진을 숨겼어요. 피드와 지도에서 빠져요.' : '그대로 두었어요');
      viewAdmin();
    }));
    $app.querySelectorAll('[data-hide]').forEach((b) => b.addEventListener('change', () => {
      S.setCafeHidden(b.dataset.hide, !b.checked);
      b.closest('tr').classList.toggle('off', !b.checked);
      U.toast(b.checked ? '지도에 다시 보여요' : '지도에서 뺐어요');
    }));
    const aq = document.getElementById('adminQ');
    aq.addEventListener('input', () => {
      adminQuery = aq.value;
      const pos = aq.selectionStart;
      viewAdmin();
      const n = document.getElementById('adminQ');
      n.focus(); n.setSelectionRange(pos, pos);
    });
  }

  // ---------- 전역 이벤트 ----------
  document.addEventListener('click', (e) => {
    const t = e.target;
    const like = t.closest('[data-act="like"]');
    if (like) {
      const on = S.toggleLike(like.dataset.id);
      refreshLikes(like.dataset.id);
      if (on) burst(like);
      return;
    }
    if (t.closest('[data-act="back"]')) return back();
    if (t.closest('[data-act="request"]')) return requestSheet();
    const del = t.closest('[data-del-comment]');
    if (del) { S.deleteComment(del.dataset.delComment); const pid = (location.hash.match(/#\/photo\/(\w+)/) || [])[1]; if (pid) viewPhoto(pid); U.toast('댓글을 지웠어요'); return; }
    if (t.closest('[data-act="reset"]')) {
      if (!confirm('처음 상태로 되돌릴까요? 올린 사진과 댓글이 지워져요.')) return;
      S.reset();
      Object.assign(mapState, { region: 'seoul', view: null, selected: null });
      Object.assign(draft, { cafeId: null, src: null, caption: '', visibility: 'public', fileNote: '' });
      U.toast('처음 상태로 돌렸어요');
      go('#/map');
    }
  });
  // 사진 두 번 누르면 좋아요
  let lastTap = { id: null, t: 0 };
  document.addEventListener('pointerup', (e) => {
    const box = e.target.closest && e.target.closest('[data-dbl]');
    if (!box) return;
    const now = Date.now(), id = box.dataset.dbl;
    if (lastTap.id === id && now - lastTap.t < 320) {
      if (!S.liked(id)) { S.toggleLike(id); refreshLikes(id); }
      burst(box);
      lastTap = { id: null, t: 0 };
    } else lastTap = { id, t: now };
  });

  S.onChange(() => { updateBadges(); if (onStore) onStore(); });

  // ---------- 라우터 ----------
  function route() {
    if (cleanup) { cleanup(); cleanup = null; }
    onStore = null;
    document.querySelectorAll('.sheet-wrap').forEach((x) => x.remove());
    const h = location.hash || '#/map';
    const [path, qs] = h.slice(1).split('?');
    const q = new URLSearchParams(qs || '');
    const parts = path.split('/').filter(Boolean);
    const name = parts[0] || 'map';
    document.body.dataset.view = name;
    let tab = name;
    switch (name) {
      case 'feed': viewFeed(); break;
      case 'upload': viewUpload(parts[1]); break;
      case 'me': viewProfile('me'); break;
      case 'u': if (parts[1] === 'me') { tab = 'me'; viewProfile('me'); } else viewProfile(parts[1]); break;
      case 'cafe': viewCafe(parts[1]); break;
      case 'photo': viewPhoto(parts[1]); break;
      case 'noti': viewNoti(); break;
      case 'admin': viewAdmin(); break;
      default: tab = 'map'; document.body.dataset.view = 'map'; viewMap(q);
    }
    $tab.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
    if (name !== 'map') window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  $tab.innerHTML = `
    <a href="#/map" data-tab="map">${I.map}<span>지도</span></a>
    <a href="#/feed" data-tab="feed">${I.feed}<span>피드</span></a>
    <a href="#/upload" data-tab="upload" class="up"><b>${I.plus}</b><span>남기기</span></a>
    <a href="#/me" data-tab="me">${I.me}<span>내 지도</span></a>`;

  route();
  window.App = { route, go };
})();
