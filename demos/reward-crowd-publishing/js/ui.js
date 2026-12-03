/* 화면 공통 도구: 글자 만들기 · 칩 · 숫자 · 다시 그릴 때 포커스 유지 */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => { const v = Math.round(+n || 0); return (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('ko-KR'); };
  // 금액 · 건수는 늘 .num (한 줄 · 고정 숫자 폭)
  const num = (n, unit, signed) => {
    const v = Math.round(+n || 0);
    const s = signed && v > 0 ? '+' + fmt(v) : (v < 0 ? '−' + fmt(-v) : fmt(v));
    return '<span class="num">' + s + (unit ? (unit === 'P' ? ' ' : '') + unit : '') + '</span>';
  };
  const P = (n, signed) => num(n, 'P', signed);
  const W = n => num(n, '원');

  const STATE = {
    done: ['✓', '확정'], hold: ['…', '확인 중'], reversed: ['↺', '환원'], blocked: ['⊘', '막음'], match: ['=', '일치'], mismatch: ['≠', '불일치']
  };
  const chip = (state, word, big) => {
    const s = STATE[state] || ['', state];
    return '<span class="chip' + (big ? ' chip-lg' : '') + '" data-state="' + state + '"><span class="sym" aria-hidden="true">' + s[0] + '</span>' + esc(word || s[1]) + '</span>';
  };
  const tag = (kind, word) => {
    const sym = kind === 'assume' ? '≈' : kind === 'later' ? '»' : '';
    return '<span class="chip" data-tag="' + kind + '">' + (sym ? '<span class="sym" aria-hidden="true">' + sym + '</span>' : '') + esc(word) + '</span>';
  };
  const dirChip = d => d === 'in' ? '<span class="chip" data-dir="in"><span class="sym" aria-hidden="true">＋</span>적립됨</span>'
    : d === 'back' ? '<span class="chip" data-state="reversed"><span class="sym" aria-hidden="true">↺</span>돌려드림</span>'
      : d === 'hold' ? '<span class="chip" data-state="hold"><span class="sym" aria-hidden="true">…</span>확인 중</span>'
        : '<span class="chip" data-dir="out"><span class="sym" aria-hidden="true">−</span>' + (d === 'support' ? '후원' : d === 'adjust' ? '조정' : '교환') + '</span>';

  const pad = n => String(n).padStart(2, '0');
  const hms = t => { const d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
  const md = t => { const d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; };
  const mdhm = t => { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const time = t => '<span class="mono">' + hms(t) + '</span>';

  // 다시 그리기: 포커스 · 커서 · 스크롤을 지킨다
  function patch(el, html) {
    if (!el) return;
    if (el.__html === html) return;
    const a = document.activeElement;
    const keep = a && el.contains(a) && a.id ? { id: a.id, s: a.selectionStart, e: a.selectionEnd } : null;
    const scrollers = Array.from(el.querySelectorAll('[data-keep-scroll]')).map(x => [x.getAttribute('data-keep-scroll'), x.scrollTop, x.scrollLeft]);
    el.innerHTML = html; el.__html = html;
    scrollers.forEach(([k, t, l]) => { const x = el.querySelector('[data-keep-scroll="' + k + '"]'); if (x) { x.scrollTop = t; x.scrollLeft = l; } });
    if (keep) {
      const n = document.getElementById(keep.id);
      if (n) { n.focus({ preventScroll: true }); try { if (keep.s != null) n.setSelectionRange(keep.s, keep.e); } catch (e) { /* number 입력 등 */ } }
    }
  }

  // 짧은 알림 (화면 아래, 읽기 프로그램에도 알림)
  let toastTimer = null;
  function toast(msg) {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast toast-fixed'; t.setAttribute('role', 'status'); t.setAttribute('data-surface', 'dark'); document.body.appendChild(t); }
    t.innerHTML = '<div class="grow">' + msg + '</div>';
    t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  // 버튼을 처리 중 상태로 (스피너 + 글자, 누르지 못함)
  async function busy(btn, label, fn) {
    if (!btn || btn.getAttribute('aria-busy') === 'true') return;
    const old = btn.innerHTML;
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>' + esc(label);
    try { return await fn(); } finally { if (btn.isConnected) { btn.removeAttribute('aria-busy'); btn.disabled = false; btn.innerHTML = old; } }
  }

  // 좁은 화면에서 표가 카드로 바뀔 때 칸 이름을 보이도록: 머리 칸 글자를 data-label 로 붙인다
  function labelCells(root) {
    (root || document).querySelectorAll('table.ledger').forEach(t => {
      const heads = Array.from(t.querySelectorAll('thead th')).map(th => th.textContent.trim());
      if (!heads.length) return;
      t.querySelectorAll('tbody tr, tfoot tr').forEach(tr => {
        let i = 0;
        Array.from(tr.children).forEach(td => {
          if (!td.hasAttribute('data-label') && heads[i] != null) td.setAttribute('data-label', heads[i]);
          i += +(td.getAttribute('colspan') || 1);
        });
      });
    });
  }

  window.UI = { esc, fmt, num, P, W, chip, tag, dirChip, hms, md, mdhm, time, patch, toast, busy, labelCells, STATE };
})();
