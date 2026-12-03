/* 디자인 시스템 시트 채우기 */
(function () {
  const $ = (s) => document.querySelector(s);
  const SW = {
    'sw-navy': [
      ['navy-950', '#0B1422', '눌린 주 버튼 · 관리자 사이드바', 1],
      ['navy-900', '#111D30', '주 색 · 본문 글자 · 주 버튼', 1],
      ['navy-800', '#1B2A42', '마우스 올림 · 진행 막대', 1],
      ['navy-700', '#2B3B55', '포커스 테두리 · 오늘 표시', 1],
      ['navy-600', '#46566F', '보조 글자 · 아이콘', 1],
      ['navy-500', '#65738A', '설명 글자 · 날짜', 1]
    ],
    'sw-gray': [
      ['gray-400', '#9AA2AE', '비활성 글자 · 자리표시', 0],
      ['gray-300', '#C6CBD3', '테두리 버튼 · 체크 원', 0],
      ['gray-200', '#DFE2E7', '구분선 · 비활성 버튼', 0],
      ['gray-150', '#E9EBEF', '카드 눌림 · 옅은 선', 0],
      ['gray-100', '#F1F2F4', '카드 · 입력창 · 세그먼트', 0],
      ['gray-50', '#F7F8F9', '빈 상태 면 · 패널 바탕', 0]
    ],
    'sw-status': [
      ['ok', '#3E6A5B', '확정 · 완료 글자', 1],
      ['ok-bg', '#E8EFEB', '확정 배지 바탕', 0],
      ['warn', '#86683A', '납부 대기 글자', 1],
      ['warn-bg', '#F3EEE3', '대기 배지 바탕', 0],
      ['err', '#974343', '오류 글자 · 테두리', 1],
      ['err-bg', '#F5E9E8', '오류 배지 · 겹침 표시', 0]
    ]
  };
  function fill() {
    Object.entries(SW).forEach(([id, list]) => {
      const el = document.getElementById(id); if (!el) return;
      el.innerHTML = list.map(([n, hex, use, dark]) => `<div class="swatch"><div class="swatch__chip" style="background:${hex};color:${dark ? '#fff' : '#111D30'}">Aa</div><div class="swatch__meta"><b>${n}</b><code>${hex}</code><span>${use}</span></div></div>`).join('');
    });
    const sp = [[4, 's-1', '아이콘과 글자'], [8, 's-2', '칩 사이'], [12, 's-3', '목록 안쪽'], [16, 's-4', '카드 안쪽'], [20, 's-5', '화면 좌우'], [24, 's-6', '묶음 사이'], [32, 's-8', '섹션 사이'], [40, 's-10', '큰 여백']];
    $('#spaces').innerHTML = sp.map(([px, n, use]) => `<div class="space-row"><b>${n}</b><div style="display:flex;align-items:center;gap:10px"><i style="width:${px * 2.2}px"></i><span style="text-align:left;font-family:inherit;color:var(--ink-3);font-size:12px">${use}</span></div><span>${px}</span></div>`).join('');
    const kinds = [['primary', '주 버튼', '예약하기'], ['secondary', '보조', '예약 취소'], ['outline', '테두리', '문의하기'], ['text', '텍스트', '더 보기']];
    const states = [['', '기본'], ['is-pressed', '눌림'], ['is-focus', '포커스'], ['is-disabled', '비활성'], ['is-loading', '로딩']];
    $('#btn-matrix').innerHTML = '<span></span>' + states.map(([, l]) => `<span class="hd">${l}</span>`).join('') +
      kinds.map(([k, l, txt]) => `<span class="hd">${l}</span>` + states.map(([s]) => `<button type="button" class="btn btn--${k} ${s}"${s === 'is-disabled' ? ' disabled' : ''}>${txt}</button>`).join('')).join('');
    $('#icon-grid').innerHTML = Object.keys(window.ICONS).map((k) => `<div title="${k}">${window.icon(k, 24)}<span>${k}</span></div>`).join('');
    window.hydrateIcons();
  }
  function wire() {
    const seg = $('#seg-demo');
    seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('is-on', x === b)); });
    const r = $('#retry-demo');
    r.addEventListener('click', () => { r.classList.add('is-loading'); setTimeout(() => r.classList.remove('is-loading'), 1200); });
    const links = [...document.querySelectorAll('.topnav a')];
    const secs = links.map((a) => document.querySelector(a.getAttribute('href')));
    const io = new IntersectionObserver((ents) => {
      ents.forEach((en) => { if (en.isIntersecting) links.forEach((a, i) => a.classList.toggle('is-on', secs[i] === en.target)); });
    }, { rootMargin: '-40% 0px -55% 0px' });
    secs.forEach((s) => s && io.observe(s));
  }
  document.addEventListener('DOMContentLoaded', () => { fill(); wire(); });
})();
