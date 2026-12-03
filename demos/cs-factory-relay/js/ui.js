/* 공통 도구: 글자 처리, 시간 표시, 알림 띠, 사진 확대, 업무 동작(Ops) */
(function () {
  const { TYPES, DAY } = DATA;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const p2 = (n) => String(n).padStart(2, '0');
  function fmtDate(t) { const d = new Date(t); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function fmtTime(t, sec) {
    const d = new Date(t);
    return p2(d.getMonth() + 1) + '/' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + (sec ? ':' + p2(d.getSeconds()) : '');
  }
  function fmtClock(t) { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); }
  function fmtDur(ms) {
    ms = Math.max(0, ms);
    const s = Math.floor(ms / 1000);
    if (s < 60) return s + '초';
    const m = Math.floor(s / 60);
    if (m < 60) return m + '분 ' + p2(s % 60) + '초';
    const h = Math.floor(m / 60);
    if (h < 24) return h + '시간 ' + (m % 60) + '분';
    return Math.floor(h / 24) + '일 ' + (h % 24) + '시간';
  }
  function fmtAgo(t) {
    const ms = Store.now() - t;
    if (ms < 60000) return '방금';
    if (ms < 3600000) return Math.floor(ms / 60000) + '분 전';
    if (ms < DAY) return Math.floor(ms / 3600000) + '시간 전';
    return Math.floor(ms / DAY) + '일 전';
  }

  function device(id) { return Store.get().devices.find((d) => d.id === id) || { name: '삭제된 기기', id }; }
  function account(id) { return Store.get().csAccounts.find((a) => a.id === id) || { loginId: '?', vendor: '?' }; }
  function resultOf(type, code) { return (TYPES[type].results.find((x) => x.code === code)) || { label: code, tone: '' }; }
  function photoSrc(p) { return p && p.startsWith('svg:') ? DATA.artUrl(p.slice(4)) : p; }

  /* 요청 상태 한 가지로 정리 */
  function statusOf(r) {
    if (r.status === 'done') {
      return r.corrections && r.corrections.length ? { key: 'fixed', label: '회신 완료 · 정정됨', tone: 'pri' } : { key: 'done', label: '회신 완료', tone: 'ok' };
    }
    if (r.escalatedAt) return { key: 'late', label: '지연 · 현장 다시 알림', tone: 'bad' };
    if (r.ack) return { key: 'ack', label: '현장 확인 · 처리 중', tone: 'warn' };
    if (r.seenAt) return { key: 'seen', label: '현장 화면 도착', tone: 'warn' };
    return { key: 'sent', label: '보냄', tone: '' };
  }

  function summary(r) {
    if (r.type === 'defect') return r.title;
    return '주문 ' + r.orderNo + (r.customer ? ' · ' + r.customer.name : ' · 정리됨');
  }

  /* 다시 그릴 때 입력 중인 값·포커스를 지킨다(data-k가 붙은 입력칸) */
  function patch(el, html) {
    if (!el) return;
    const keep = {};
    let focusK = null, selS = null, selE = null;
    el.querySelectorAll('[data-k]').forEach((i) => { keep[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value; });
    const a = document.activeElement;
    if (a && el.contains(a) && a.dataset && a.dataset.k) {
      focusK = a.dataset.k;
      try { selS = a.selectionStart; selE = a.selectionEnd; } catch (e) { /* 일부 입력칸은 선택 범위 없음 */ }
    }
    el.innerHTML = html;
    el.querySelectorAll('[data-k]').forEach((i) => {
      if (!(i.dataset.k in keep)) return;
      if (i.type === 'checkbox') i.checked = keep[i.dataset.k]; else if (i.type !== 'file') i.value = keep[i.dataset.k];
    });
    if (focusK) {
      const f = el.querySelector('[data-k="' + CSS.escape(focusK) + '"]');
      if (f) { f.focus(); try { if (selS != null) f.setSelectionRange(selS, selE); } catch (e) { /* 무시 */ } }
    }
  }

  let toastTimer = null;
  function toast(msg, tone) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.className = 'toast ' + (tone || '');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 3600);
  }

  /* ===== 사진 확대: 눌러서 열고, 두 손가락·휠·두 번 탭으로 확대, 끌어서 이동 ===== */
  function lightbox(list, start) {
    let idx = start || 0, scale = 1, tx = 0, ty = 0;
    const box = document.createElement('div');
    box.className = 'lb';
    box.innerHTML =
      '<div class="lb-top"><span class="lb-n"></span><span class="lb-hint">두 손가락·휠·두 번 탭으로 확대</span><button class="lb-x" aria-label="닫기">닫기</button></div>' +
      '<div class="lb-stage"><img alt="첨부 사진 크게 보기" draggable="false"></div>' +
      (list.length > 1 ? '<button class="lb-nav prev" aria-label="이전 사진">‹</button><button class="lb-nav next" aria-label="다음 사진">›</button>' : '');
    document.body.appendChild(box);
    const img = box.querySelector('img'), stage = box.querySelector('.lb-stage');
    function apply() { img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')'; }
    function show() { img.src = photoSrc(list[idx]); scale = 1; tx = ty = 0; apply(); box.querySelector('.lb-n').textContent = (idx + 1) + ' / ' + list.length; }
    function close() { box.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }
    function go(d) { idx = (idx + d + list.length) % list.length; show(); }
    function zoomAt(ns, cx, cy) {
      ns = Math.min(6, Math.max(1, ns));
      const r = stage.getBoundingClientRect();
      const ox = cx - r.left - r.width / 2, oy = cy - r.top - r.height / 2;
      tx = ox - (ox - tx) * (ns / scale); ty = oy - (oy - ty) * (ns / scale);
      scale = ns; if (scale === 1) { tx = ty = 0; }
      apply();
    }
    box.querySelector('.lb-x').onclick = close;
    box.querySelectorAll('.lb-nav').forEach((b) => { b.onclick = () => go(b.classList.contains('next') ? 1 : -1); });
    document.addEventListener('keydown', onKey);
    stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });

    const pts = new Map();
    let pinch = null, lastTap = 0, drag = null;
    stage.addEventListener('pointerdown', (e) => {
      stage.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: scale };
        drag = null;
      } else if (pts.size === 1) {
        const t = Date.now();
        if (t - lastTap < 300) { zoomAt(scale > 1 ? 1 : 2.5, e.clientX, e.clientY); lastTap = 0; return; }
        lastTap = t;
        drag = { x: e.clientX, y: e.clientY, tx, ty };
      }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) {
        const [a, b] = [...pts.values()];
        zoomAt(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (drag && scale > 1) {
        tx = drag.tx + e.clientX - drag.x; ty = drag.ty + e.clientY - drag.y; apply();
      }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('click', (e) => { if (e.target === stage && scale === 1) close(); });
    show();
  }

  function photoStrip(photos, group) {
    if (!photos || !photos.length) return '';
    return '<div class="thumbs">' + photos.map((p, i) =>
      '<button class="thumb" data-act="zoom" data-g="' + esc(group) + '" data-i="' + i + '" aria-label="사진 ' + (i + 1) + ' 크게 보기"><img src="' + esc(photoSrc(p)) + '" alt=""></button>').join('') + '</div>';
  }

  /* 사진 줄이기(브라우저 안에서): 긴 변 1200px JPEG */
  function shrink(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1200 / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.72));
      };
      im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('이미지를 읽지 못했어요')); };
      im.src = url;
    });
  }

  /* ===== 업무 동작 ===== */
  const Ops = {
    create(fields, csAccountId) {
      let id = null;
      Store.write((s) => {
        const t = Store.now();
        const d = new Date(t);
        s.seq += 1;
        id = 'R' + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + String(s.seq).padStart(3, '0');
        const r = Object.assign({
          id, createdAt: t, csAccountId, photos: [], status: 'waiting', seenAt: null, ack: null,
          result: null, completedAt: null, escalatedAt: null, corrections: [], purgedAt: null,
          events: [{ at: t, text: 'CS 등록 · ' + fields.author }]
        }, fields);
        s.requests.unshift(r);
      }, 'create');
      return id;
    },
    markSeen(ids, deviceId) {
      Store.write((s) => {
        let n = 0;
        s.requests.forEach((r) => {
          if (ids.includes(r.id) && !r.seenAt) { r.seenAt = Store.now(); r.events.push({ at: r.seenAt, text: '현장 화면 도착', deviceId }); n++; }
        });
        return n ? true : false;
      }, 'seen');
    },
    ack(ids, deviceId) {
      Store.write((s) => {
        let n = 0;
        s.requests.forEach((r) => {
          if (ids.includes(r.id) && r.status === 'waiting' && !r.ack) {
            r.ack = { at: Store.now(), deviceId };
            r.events.push({ at: r.ack.at, text: '현장 확인(소리 끔)', deviceId }); n++;
          }
        });
        return n ? true : false;
      }, 'ack');
    },
    answer(id, code, memo, deviceId) {
      Store.write((s) => {
        const r = s.requests.find((x) => x.id === id);
        if (!r || r.status !== 'waiting') return false;
        const t = Store.now();
        if (!r.ack) r.ack = { at: t, deviceId };
        r.result = { code, memo, at: t, deviceId };
        r.status = 'done'; r.completedAt = t;
        r.events.push({ at: t, text: '회신: ' + resultOf(r.type, code).label + (memo ? ' · ' + memo : ''), deviceId });
      }, 'answer');
    },
    correct(id, code, memo, deviceId) {
      Store.write((s) => {
        const r = s.requests.find((x) => x.id === id);
        if (!r || r.status !== 'done') return false;
        const t = Store.now();
        r.corrections.push({ at: t, from: r.result.code, to: code, memo, deviceId });
        r.events.push({ at: t, text: '정정: ' + resultOf(r.type, r.result.code).label + ' → ' + resultOf(r.type, code).label + (memo ? ' · ' + memo : ''), deviceId });
        r.result = { code, memo, at: t, deviceId };
      }, 'correct');
    },
    /* 1초마다: 기준 시간 넘긴 요청 → 현장 다시 알림 + 관리자 경고 / 완료 30일 넘은 건 → 개인정보 삭제 */
    tick() {
      const s = Store.get(), t = Store.now();
      const limit = s.settings.timeoutSec * 1000, keep = s.settings.retentionDays * DAY;
      const late = s.requests.some((r) => r.status === 'waiting' && !r.escalatedAt && t - r.createdAt > limit);
      const old = s.requests.some((r) => r.status === 'done' && !r.purgedAt && r.customer && t - r.completedAt >= keep);
      if (!late && !old) return;
      Store.write((st) => {
        const n = Store.now();
        let ch = 0;
        st.requests.forEach((r) => {
          if (r.status === 'waiting' && !r.escalatedAt && n - r.createdAt > limit) {
            r.escalatedAt = n; r.ack = null; r.adminSeen = false; ch++;
            r.events.push({ at: n, text: '기준 시간(' + fmtDur(limit) + ') 넘김 · 현장 다시 알림, 관리자 경고' });
          }
          if (r.status === 'done' && !r.purgedAt && r.customer && n - r.completedAt >= keep) { DATA.purge(r, n); ch++; }
        });
        return ch ? true : false;
      }, 'tick');
    }
  };

  window.UI = { esc, fmtDate, fmtTime, fmtClock, fmtDur, fmtAgo, device, account, resultOf, photoSrc, statusOf, summary, patch, toast, lightbox, photoStrip, shrink, Ops };
})();
