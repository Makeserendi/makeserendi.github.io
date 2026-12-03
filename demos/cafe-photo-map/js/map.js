/* 지도: 지도 API 대신 직접 그린 SVG 동네 지도. 끌기·휠·두 손가락 확대, 핀 선택. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const C = { land: '#ece5d9', road: '#fbf8f3', main: '#ffffff', casing: '#ddd2c2', park: '#d3e2c1', water: '#bcd5e6', sand: '#efe2c4', label: '#9c8f7e' };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function grid(r, a, R, step) {
    const ang = -22 + r() * 44;
    let d = '';
    for (let o = -R; o <= R; o += step * (0.75 + r() * 0.5)) {
      const half = Math.sqrt(Math.max(0, R * R - o * o)) * (0.8 + r() * 0.2);
      d += `M${-half.toFixed(0)} ${o.toFixed(0)}H${half.toFixed(0)}`;
    }
    for (let o = -R; o <= R; o += step * (0.75 + r() * 0.5)) {
      const half = Math.sqrt(Math.max(0, R * R - o * o)) * (0.8 + r() * 0.2);
      d += `M${o.toFixed(0)} ${-half.toFixed(0)}V${half.toFixed(0)}`;
    }
    return `<path d="${d}" transform="translate(${a.x} ${a.y}) rotate(${ang.toFixed(1)})" stroke="${C.road}" stroke-width="9" fill="none" stroke-linecap="round"/>`;
  }
  const mainRoad = (d) => `<path d="${d}" stroke="${C.casing}" stroke-width="22" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" stroke="${C.main}" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const labels = (reg) => reg.areas.map((a) => `<text x="${a.x}" y="${a.y - 110}" class="area-label">${esc(a.name)}</text>`).join('');

  const DRAW = {
    seoul(reg, r) {
      const river = 'M-50 860 C 200 820, 420 900, 700 880 S 1150 960, 1650 900';
      return `<rect width="${reg.w}" height="${reg.h}" fill="${C.land}"/>
        ${reg.areas.map((a) => grid(r, a, 250, 48)).join('')}
        ${grid(r, { x: 500, y: 1080 }, 260, 60)}${grid(r, { x: 1150, y: 1100 }, 260, 60)}
        <ellipse cx="830" cy="40" rx="330" ry="120" fill="${C.park}"/>
        <path d="M150 150 L 330 330 L 520 470" stroke="${C.park}" stroke-width="30" fill="none" stroke-linecap="round"/>
        <ellipse cx="1480" cy="830" rx="130" ry="55" fill="${C.park}"/>
        <path d="${river}" stroke="${C.park}" stroke-width="190" fill="none"/>
        <path d="${river}" stroke="${C.water}" stroke-width="130" fill="none"/>
        ${mainRoad('M-20 470 C 300 450, 700 500, 1000 450 S 1400 420, 1620 470')}
        ${mainRoad('M600 -20 C 620 300, 560 600, 600 1220')}
        ${mainRoad('M1150 -20 C 1130 300, 1200 600, 1180 1220')}
        ${mainRoad('M380 -20 C 390 300, 360 700, 380 1220')}
        ${mainRoad('M-20 760 C 400 740, 900 790, 1620 780')}
        ${labels(reg)}
        <text x="1000" y="905" class="water-label">강</text>`;
    },
    busan(reg, r) {
      const land = 'M0 0 H1200 V200 C1080 230 1000 300 960 380 C930 450 900 520 820 560 C700 610 560 600 420 620 C300 640 200 600 0 640 Z';
      return `<rect width="${reg.w}" height="${reg.h}" fill="${C.water}"/>
        <defs><clipPath id="land-busan"><path d="${land}"/><ellipse cx="440" cy="770" rx="160" ry="95"/></clipPath></defs>
        <path d="${land}" fill="${C.land}" stroke="${C.sand}" stroke-width="26"/>
        <ellipse cx="440" cy="770" rx="160" ry="95" fill="${C.land}" stroke="${C.sand}" stroke-width="16"/>
        <g clip-path="url(#land-busan)">
          ${reg.areas.map((a) => grid(r, a, 230, 46)).join('')}
          <ellipse cx="620" cy="120" rx="200" ry="90" fill="${C.park}"/>
          <ellipse cx="520" cy="820" rx="70" ry="40" fill="${C.park}"/>
          ${mainRoad('M-20 420 C 300 400, 600 460, 980 330')}
          ${mainRoad('M300 -20 C 320 200, 280 400, 300 640')}
        </g>
        ${mainRoad('M440 600 L440 690')}
        ${mainRoad('M700 560 C 820 520, 1000 600, 1150 520')}
        ${labels(reg)}
        <text x="1060" y="760" class="water-label">바다</text>`;
    },
    jeju(reg, r) {
      return `<rect width="${reg.w}" height="${reg.h}" fill="${C.water}"/>
        <defs><clipPath id="land-jeju"><ellipse cx="720" cy="450" rx="640" ry="330"/></clipPath>
        <radialGradient id="mt"><stop offset="0" stop-color="#9fbf8a"/><stop offset=".6" stop-color="${C.park}"/><stop offset="1" stop-color="${C.park}" stop-opacity="0"/></radialGradient></defs>
        <ellipse cx="720" cy="450" rx="640" ry="330" fill="${C.land}" stroke="${C.sand}" stroke-width="22"/>
        <g clip-path="url(#land-jeju)">
          <ellipse cx="720" cy="450" rx="300" ry="160" fill="url(#mt)"/>
          ${reg.areas.map((a) => grid(r, a, 170, 50)).join('')}
          <ellipse cx="720" cy="450" rx="595" ry="292" fill="none" stroke="${C.casing}" stroke-width="20"/>
          <ellipse cx="720" cy="450" rx="595" ry="292" fill="none" stroke="${C.main}" stroke-width="14"/>
          ${mainRoad('M700 160 C 650 350, 760 550, 720 750')}
          ${mainRoad('M330 380 C 500 420, 900 300, 1110 320')}
        </g>
        ${labels(reg)}
        <text x="1240" y="840" class="water-label">바다</text>`;
    }
  };

  const drawCache = {};
  function regionSVG(reg) {
    if (!drawCache[reg.id]) drawCache[reg.id] = DRAW[reg.id](reg, window.Art.rng(reg.w + reg.h));
    return drawCache[reg.id];
  }

  let uid = 0;

  function create(host, opts) {
    const myId = ++uid;
    const o = Object.assign({ mode: 'all', selectedId: null, showHere: true, onSelect() {}, onView() {} }, opts);
    let reg = window.Store.region(o.region || 'seoul');
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'map-svg');
    svg.setAttribute('role', 'application');
    svg.setAttribute('aria-label', '카페 지도. 끌어서 이동, 확대 버튼으로 크기 조절');
    host.appendChild(svg);

    let vb = { x: 0, y: 0, w: 800 };
    let aspect = 1;
    let pinEls = [];
    let anim = null;

    function size() {
      const r = host.getBoundingClientRect();
      const w = r.width || 360, h = r.height || 480;
      aspect = h / w;
      return { w, h };
    }

    function clamp() {
      const maxW = Math.max(reg.w, reg.h / aspect) * 1.15;
      vb.w = Math.min(Math.max(vb.w, 160), maxW);
      const h = vb.w * aspect;
      const cx = Math.min(Math.max(vb.x + vb.w / 2, 0), reg.w);
      const cy = Math.min(Math.max(vb.y + h / 2, 0), reg.h);
      vb.x = cx - vb.w / 2; vb.y = cy - h / 2;
    }

    function apply() {
      clamp();
      const h = vb.w * aspect;
      svg.setAttribute('viewBox', `${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${h.toFixed(1)}`);
      const k = vb.w / size().w;
      for (const el of pinEls) el.setAttribute('transform', `translate(${el.dataset.x} ${el.dataset.y}) scale(${k.toFixed(4)})`);
      svg.classList.toggle('near', 1 / k >= 0.62);
      o.onView(vb);
    }

    function pinsFor() {
      const S = window.Store;
      const cafes = S.visibleCafes(reg.id);
      const out = [];
      for (const c of cafes) {
        let photos;
        if (o.mode === 'all') photos = S.photosOfCafe(c.id);
        else photos = S.photosOfUser(o.mode).filter((p) => p.cafeId === c.id);
        if (o.mode !== 'all' && !photos.length) continue;
        out.push({ c, photos });
      }
      return out.sort((a, b) => a.c.y - b.c.y);
    }

    function render() {
      const pins = pinsFor();
      const S = window.Store;
      let html = `<g class="world">${regionSVG(reg)}</g><g class="pins"><defs><clipPath id="pc${myId}"><circle cx="0" cy="-34" r="19"/></clipPath></defs>`;
      const one = ({ c, photos }) => {
        const sel = c.id === o.selectedId ? ' sel' : '';
        const mine = o.mode === 'all' && photos.some((p) => p.userId === 'me') ? ' mine' : '';
        const label = `<text class="pin-label" y="${photos.length ? 16 : 22}">${esc(c.name)}</text>`;
        if (!photos.length) {
          return `<g class="pin dot${sel}" data-id="${c.id}" data-x="${c.x}" data-y="${c.y}" tabindex="0" role="button" aria-label="${esc(c.name)}, 사진 없음">
            <circle r="18" fill="transparent"/><circle class="ring" r="7"/>${label}</g>`;
        }
        const src = window.UI.photoSrc(photos[0]);
        const n = photos.length;
        return `<g class="pin photo${sel}${mine}" data-id="${c.id}" data-x="${c.x}" data-y="${c.y}" tabindex="0" role="button" aria-label="${esc(c.name)}, 사진 ${n}장">
          <path class="ring" d="M0 0 L-9 -15 A23 23 0 1 1 9 -15 Z"/>
          <image href="${src}" x="-19" y="-53" width="38" height="38" preserveAspectRatio="xMidYMid slice" clip-path="url(#pc${myId})"/>
          ${n > 1 ? `<circle class="badge" cx="18" cy="-52" r="10"/><text class="badge-t" x="18" y="-48">${n > 99 ? '99+' : n}</text>` : ''}
          ${label}</g>`;
      };
      const list = pins.filter((p) => p.c.id !== o.selectedId);
      const selected = pins.find((p) => p.c.id === o.selectedId);
      html += list.map(one).join('');
      if (o.showHere && window.SEED.HERE.region === reg.id) {
        const h = window.SEED.HERE;
        html += `<g class="pin here" data-x="${h.x}" data-y="${h.y}"><circle class="pulse" r="22"/><circle r="8" class="here-dot"/></g>`;
      }
      if (selected) html += one(selected);
      html += '</g>';
      svg.innerHTML = html;
      pinEls = Array.from(svg.querySelectorAll('.pin'));
      apply();
    }

    // ---- 조작 ----
    const pts = new Map();
    let downAt = null, moved = 0, downPin = null, lastPinch = null;

    function toWorld(px, py) {
      const r = svg.getBoundingClientRect();
      const k = vb.w / r.width;
      return { x: vb.x + (px - r.left) * k, y: vb.y + (py - r.top) * k };
    }
    function zoomAt(f, px, py) {
      const before = toWorld(px, py);
      vb.w *= f;
      clamp();
      const r = svg.getBoundingClientRect();
      const k = vb.w / r.width;
      vb.x = before.x - (px - r.left) * k;
      vb.y = before.y - (py - r.top) * k;
      apply();
    }

    svg.addEventListener('pointerdown', (e) => {
      stopAnim();
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* jsdom 등 */ }
      if (pts.size === 1) { downAt = { x: e.clientX, y: e.clientY }; moved = 0; const p = e.target.closest && e.target.closest('.pin[data-id]'); downPin = p ? p.dataset.id : null; }
      lastPinch = null;
    });
    svg.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        const r = svg.getBoundingClientRect();
        const k = vb.w / r.width;
        vb.x -= (e.clientX - prev.x) * k; vb.y -= (e.clientY - prev.y) * k;
        moved += Math.abs(e.clientX - prev.x) + Math.abs(e.clientY - prev.y);
        apply();
      } else if (pts.size === 2) {
        const [a, b] = Array.from(pts.values());
        const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (lastPinch) zoomAt(lastPinch / d, mx, my);
        lastPinch = d; moved = 99;
      }
    });
    function up(e) {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size === 0 && downAt) {
        if (moved < 8) o.onSelect(downPin);
        downAt = null;
      }
      lastPinch = null;
    }
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); downAt = null; });
    svg.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(Math.pow(1.0018, e.deltaY), e.clientX, e.clientY); }, { passive: false });
    svg.addEventListener('keydown', (e) => {
      const p = e.target.closest && e.target.closest('.pin[data-id]');
      if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); o.onSelect(p.dataset.id); }
    });

    function stopAnim() { if (anim) { cancelAnimationFrame(anim); anim = null; } }
    function flyTo(x, y, w, ms) {
      stopAnim();
      size();
      const from = { cx: vb.x + vb.w / 2, cy: vb.y + (vb.w * aspect) / 2, w: vb.w };
      const to = { cx: x, cy: y, w: w || vb.w };
      const t0 = performance.now(), dur = ms == null ? 380 : ms;
      const step = (t) => {
        const p = dur ? Math.min(1, (t - t0) / dur) : 1;
        const e = 1 - Math.pow(1 - p, 3);
        const w2 = from.w + (to.w - from.w) * e;
        vb.w = w2;
        vb.x = from.cx + (to.cx - from.cx) * e - w2 / 2;
        vb.y = from.cy + (to.cy - from.cy) * e - (w2 * aspect) / 2;
        apply();
        if (p < 1) anim = requestAnimationFrame(step); else anim = null;
      };
      if (!dur) step(t0); else anim = requestAnimationFrame(step);
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { size(); apply(); }) : null;
    if (ro) ro.observe(host);

    const api = {
      get region() { return reg.id; },
      get view() { return Object.assign({}, vb); },
      setRegion(rid, view) {
        reg = window.Store.region(rid);
        size();
        render();
        const v = view || defaultView(reg);
        flyTo(v.x, v.y, v.w, 0);
      },
      select(cid, center) {
        o.selectedId = cid;
        render();
        const c = cid && window.Store.cafe(cid);
        if (c && center) flyTo(c.x, c.y + vb.w * aspect * 0.12, Math.min(vb.w, 620));
      },
      refresh: render,
      flyTo,
      zoomBy(f) { const r = svg.getBoundingClientRect(); zoomAt(f, r.left + r.width / 2, r.top + r.height / 2); },
      fitPins() {
        const pins = pinsFor();
        if (!pins.length) return flyTo(reg.w / 2, reg.h / 2, reg.w, 0);
        const xs = pins.map((p) => p.c.x), ys = pins.map((p) => p.c.y);
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
        const w = Math.max(maxX - minX + 260, (maxY - minY + 300) / aspect, 420);
        flyTo((minX + maxX) / 2, (minY + maxY) / 2 - 20, w, 0);
      },
      destroy() { stopAnim(); if (ro) ro.disconnect(); svg.remove(); }
    };

    size();
    render();
    const v = o.view || defaultView(reg);
    flyTo(v.x, v.y, v.w, 0);
    return api;
  }

  function defaultView(reg) {
    if (reg.id === 'seoul') return { x: 330, y: 470, w: 760 };
    return { x: reg.w / 2, y: reg.h / 2, w: reg.w * 0.95 };
  }

  window.CafeMap = { create, defaultView };
})();
