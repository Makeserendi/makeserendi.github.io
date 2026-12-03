/* 저장소: 이 브라우저의 localStorage 하나. 실제 서비스에서는 서버 API가 이 자리에 온다. */
(function () {
  'use strict';
  const KEY = 'cafe-photo-map-demo-v1';
  const MIN = 60000;
  let state = null;
  let memoryOnly = false;
  const listeners = new Set();

  function fresh() {
    const now = Date.now();
    const S = window.SEED;
    const at = (o) => { const c = Object.assign({}, o, { at: now - o.agoMin * MIN }); delete c.agoMin; return c; };
    const photos = S.PHOTOS.map(at);
    return {
      v: 1,
      seq: 100,
      cafes: S.CAFES.map((c) => Object.assign({}, c)),
      photos,
      likes: Object.fromEntries(photos.filter((p) => p.liked).map((p) => [p.id, true])),
      comments: S.COMMENTS.map(at),
      reports: S.REPORTS.map(at),
      requests: S.REQUESTS.map(at),
      notis: [
        { id: 'n1', type: 'comment', photoId: 'p35', userId: 'u3', at: now - 60 * 19 * MIN, read: true },
        { id: 'n2', type: 'like', photoId: 'p39', userId: 'u7', at: now - 60 * 24 * 8 * MIN, read: true }
      ]
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return s; }
    } catch (e) { /* 저장소를 못 쓰면 새로 만든다 */ }
    return fresh();
  }

  function save() {
    if (memoryOnly) return true;
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { memoryOnly = true; return false; }
  }

  function emit() { save(); listeners.forEach((fn) => fn()); }
  const id = (p) => p + (++state.seq);

  state = load();

  const Store = {
    get s() { return state; },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    reset() { state = fresh(); memoryOnly = false; try { localStorage.removeItem(KEY); } catch (e) {} emit(); },
    isMemoryOnly: () => memoryOnly,

    user: (uid) => window.SEED.USERS.find((u) => u.id === uid),
    cafe: (cid) => state.cafes.find((c) => c.id === cid),
    photo: (pid) => state.photos.find((p) => p.id === pid),
    region: (rid) => window.SEED.REGIONS.find((r) => r.id === rid),
    area: (rid, aid) => { const r = Store.region(rid); return r && r.areas.find((a) => a.id === aid); },

    // 다른 사람에게 보이는 사진: 숨김·비공개 제외. 내 사진은 비공개여도 나에게는 보인다.
    visiblePhotos() {
      return state.photos.filter((p) => !p.hidden && (p.visibility === 'public' || p.userId === 'me') && !(Store.cafe(p.cafeId) || {}).hidden);
    },
    photosOfCafe(cid) { return Store.visiblePhotos().filter((p) => p.cafeId === cid).sort((a, b) => b.at - a.at); },
    photosOfUser(uid) {
      return Store.visiblePhotos().filter((p) => p.userId === uid && (uid === 'me' || p.visibility === 'public')).sort((a, b) => b.at - a.at);
    },
    visibleCafes(region) { return state.cafes.filter((c) => !c.hidden && (!region || c.region === region)); },

    likeCount(p) { return p.likeBase + (state.likes[p.id] ? 1 : 0); },
    liked: (pid) => !!state.likes[pid],
    toggleLike(pid) {
      if (state.likes[pid]) delete state.likes[pid]; else state.likes[pid] = true;
      emit();
      return !!state.likes[pid];
    },

    commentsOf(pid) { return state.comments.filter((m) => m.photoId === pid).sort((a, b) => a.at - b.at); },
    addComment(pid, text, userId) {
      const m = { id: id('m'), photoId: pid, userId: userId || 'me', text, at: Date.now() };
      state.comments.push(m);
      emit();
      return m;
    },
    deleteComment(mid) { state.comments = state.comments.filter((m) => m.id !== mid); emit(); },

    addPhoto({ cafeId, src, caption, visibility }) {
      const p = { id: id('p'), cafeId, userId: 'me', src, caption, visibility, likeBase: 0, at: Date.now(), hidden: false };
      state.photos.push(p);
      const ok = save();
      listeners.forEach((fn) => fn());
      return { photo: p, saved: ok };
    },
    deletePhoto(pid) {
      state.photos = state.photos.filter((p) => p.id !== pid);
      state.comments = state.comments.filter((m) => m.photoId !== pid);
      delete state.likes[pid];
      emit();
    },

    // 다른 사용자가 내 사진에 반응(데모용)
    react(pid, userId, text) {
      const p = Store.photo(pid);
      if (!p) return;
      p.likeBase += 1;
      state.notis.unshift({ id: id('n'), type: 'like', photoId: pid, userId, at: Date.now(), read: false });
      if (text) {
        state.comments.push({ id: id('m'), photoId: pid, userId, text, at: Date.now() + 1 });
        state.notis.unshift({ id: id('n'), type: 'comment', photoId: pid, userId, at: Date.now() + 1, read: false });
      }
      emit();
    },
    unread() { return state.notis.filter((n) => !n.read).length; },
    readAll() { state.notis.forEach((n) => { n.read = true; }); emit(); },

    report(pid, reason) {
      state.reports.push({ id: id('r'), photoId: pid, userId: 'me', reason, at: Date.now(), status: 'open' });
      emit();
    },
    resolveReport(rid, hide) {
      const r = state.reports.find((x) => x.id === rid);
      if (!r) return;
      r.status = hide ? 'hidden' : 'kept';
      const p = Store.photo(r.photoId);
      if (p && hide) p.hidden = true;
      emit();
    },

    requestCafe({ name, region, area, addr }) {
      const q = { id: id('q'), name, region, area, addr, userId: 'me', at: Date.now(), status: 'open' };
      state.requests.push(q);
      emit();
      return q;
    },
    resolveRequest(qid, approve) {
      const q = state.requests.find((x) => x.id === qid);
      if (!q) return null;
      q.status = approve ? 'approved' : 'rejected';
      let cafe = null;
      if (approve) {
        const a = Store.area(q.region, q.area);
        const r = window.Art.rng(state.seq + 7);
        cafe = {
          id: id('c'), name: q.name, region: q.region, area: q.area,
          x: Math.round(a.x - 60 + r() * 120), y: Math.round(a.y - 60 + r() * 120),
          addr: q.addr || (Store.region(q.region).name + ' ' + a.name + ' 일대'),
          hours: '영업시간 확인 중', tags: ['새로 등록'], hidden: false, source: 'request'
        };
        state.cafes.push(cafe);
        q.cafeId = cafe.id;
        if (q.userId === 'me') state.notis.unshift({ id: id('n'), type: 'approve', cafeId: cafe.id, at: Date.now(), read: false });
      }
      emit();
      return cafe;
    },
    setCafeHidden(cid, hidden) { const c = Store.cafe(cid); if (c) { c.hidden = hidden; emit(); } }
  };

  window.Store = Store;
})();
