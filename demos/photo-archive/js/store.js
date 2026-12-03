/* 이 브라우저 localStorage 에만 저장한다. 서버 없음. */
(function () {
  'use strict';
  var KEY = 'photo-archive-demo-v1';
  var base = DATA.buildPhotos();
  var state = load();

  function fresh() {
    return { requests: DATA.seedRequests(), uploads: [], dl: {}, seq: 43 };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return Object.assign(fresh(), JSON.parse(raw));
    } catch (e) { /* 저장 내용이 깨졌으면 새로 시작 */ }
    return fresh();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (e) { return false; }
  }

  var Store = {
    photos: function () {
      var dl = state.dl;
      return state.uploads.concat(base).map(function (p) {
        if (dl[p.id]) { p = Object.assign({}, p, { downloads: p.downloads + dl[p.id] }); }
        return p;
      });
    },
    photo: function (id) { return Store.photos().find(function (p) { return p.id === id; }); },
    countDownload: function (id) { state.dl[id] = (state.dl[id] || 0) + 1; save(); },
    requests: function () { return state.requests.slice(); },
    addRequest: function (req) {
      var d = new Date();
      var ymd = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      req.id = 'REQ-' + ymd.slice(2, 4) + ymd.slice(5, 7) + '-' + String(state.seq++).padStart(3, '0');
      req.createdAt = ymd;
      req.status = 'new';
      state.requests.unshift(req);
      save();
      return req;
    },
    updateRequests: function (ids, patch) {
      state.requests.forEach(function (r) { if (ids.indexOf(r.id) >= 0) Object.assign(r, patch); });
      save();
    },
    uploads: function () { return state.uploads.slice(); },
    addUpload: function (photo) {
      state.uploads.unshift(photo);
      if (!save()) {
        state.uploads.shift();
        return false;
      }
      return true;
    },
    uploadedBytes: function () {
      return state.uploads.reduce(function (s, p) { return s + (p.origBytes || 0) + (p.prevBytes || 0); }, 0);
    },
    reset: function () { localStorage.removeItem(KEY); state = fresh(); }
  };
  window.Store = Store;
})();
