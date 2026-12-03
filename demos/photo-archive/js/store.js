/* 저장: localStorage(요청서 · 사진 정보 · 받은 횟수) + IndexedDB(올린 사진 파일) */
var Store = (function () {
  var K = { photos: 'pa-c.photos', dl: 'pa-c.downloads', req: 'pa-c.requests', seq: 'pa-c.seq', tour: 'pa-c.tourClosed' };
  var DB_NAME = 'pa-c-files';
  var urlCache = {};

  function read(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function write(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  function uploaded() { return read(K.photos, []); }
  function downloads() { return read(K.dl, {}); }

  function photos() {
    var dl = downloads();
    var seeds = SEED_PHOTOS.map(function (p) { var c = Object.assign({}, p); c.downloads = p.downloads + (dl[p.id] || 0); return c; });
    var ups = uploaded().map(function (p) { var c = Object.assign({}, p); c.downloads = (p.downloads || 0) + (dl[p.id] || 0); return c; });
    return ups.concat(seeds).sort(function (a, b) { return a.added < b.added ? 1 : a.added > b.added ? -1 : 0; });
  }
  function photo(id) { return photos().filter(function (p) { return p.id === id; })[0] || null; }
  function addDownload(id) { var d = downloads(); d[id] = (d[id] || 0) + 1; write(K.dl, d); }

  function requests() {
    var r = read(K.req, null);
    if (!r) { r = SEED_REQUESTS.map(function (x) { return Object.assign({}, x); }); write(K.req, r); }
    return r;
  }
  function saveRequests(list) { write(K.req, list); }
  function nextReqNo() {
    var n = read(K.seq, 412) + 1; write(K.seq, n);
    return 'R-' + String(n).padStart(4, '0');
  }
  function addRequest(r) { var list = requests(); list.unshift(r); saveRequests(list); }
  function newCount() { return requests().filter(function (r) { return r.status === 'received'; }).length; }

  // IndexedDB
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var q = indexedDB.open(DB_NAME, 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('files'); };
      q.onsuccess = function () { res(q.result); };
      q.onerror = function () { rej(q.error); };
    });
    return dbp;
  }
  function putFile(id, rec) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction('files', 'readwrite'); tx.objectStore('files').put(rec, id);
        tx.oncomplete = function () { res(); }; tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function getFile(id) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var q = d.transaction('files').objectStore('files').get(id);
        q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { rej(q.error); };
      });
    });
  }
  // 목록 · 상세에 쓸 주소. 올린 사진은 미리보기(긴 변 800px) Blob
  function previewUrl(p) {
    if (!p.uploaded) return Promise.resolve(p.file);
    if (urlCache[p.id]) return Promise.resolve(urlCache[p.id]);
    return getFile(p.id).then(function (rec) {
      if (!rec || !rec.preview) return null;
      urlCache[p.id] = URL.createObjectURL(rec.preview); return urlCache[p.id];
    });
  }
  function addPhotos(metas, files) {
    var chain = Promise.resolve();
    files.forEach(function (f, i) { chain = chain.then(function () { return putFile(metas[i].id, f); }); });
    return chain.then(function () { write(K.photos, metas.concat(uploaded())); });
  }

  function reset() {
    Object.keys(localStorage).forEach(function (k) { if (k.indexOf('pa-c.') === 0) localStorage.removeItem(k); });
    return new Promise(function (res) {
      var done = function () { res(); };
      var go = function () { var q = indexedDB.deleteDatabase(DB_NAME); q.onsuccess = done; q.onerror = done; q.onblocked = done; };
      if (dbp) dbp.then(function (d) { d.close(); go(); }, go); else go();
    });
  }

  return {
    photos: photos, photo: photo, uploaded: uploaded, addDownload: addDownload,
    requests: requests, saveRequests: saveRequests, nextReqNo: nextReqNo, addRequest: addRequest, newCount: newCount,
    getFile: getFile, previewUrl: previewUrl, addPhotos: addPhotos, reset: reset,
    tourClosed: function () { return !!read(K.tour, false); }, closeTour: function () { write(K.tour, true); }, openTour: function () { localStorage.removeItem(K.tour); }
  };
})();
