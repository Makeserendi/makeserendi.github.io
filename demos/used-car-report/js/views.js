/* 화면 그리기 — 문자열만 만든다. 이벤트는 app.js 가 data-act 로 받는다. */
(function () {
  'use strict';
  const D = window.APP_DATA;
  const C = window.CORE;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const I = (id, cls) => `<svg class="${cls || 'ic'}" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;
  const MK = id => I(id, 'mk');
  const stOf = id => D.PANEL_ST.find(s => s.id === id) || D.PANEL_ST[0];
  const fmt = n => Number(n).toLocaleString('ko-KR');
  const carTitle = c => `${esc(c.info.name)} <span class="nowrap">${esc(c.info.plate)}</span>`;
  const CY = { hood: 136, front_bumper: 40, r_front_fender: 136, r_front_door: 254, r_rear_door: 366, r_rear_fender: 470, rear_bumper: 552, trunk: 482, l_rear_fender: 470, l_rear_door: 366, l_front_door: 254, l_front_fender: 136, roof: 330 };

  /* ── 차체 그림 (채택 DS 마크업: viewBox 320×592, 1:1) ── */
  function carSvg(c, mode, current, label) {
    const rules = C.rulesFor(c).rules;
    const re = mode === 'staff' ? new Set(C.recheckList(c).map(x => x.part)) : new Set();
    const parts = D.PARTS.map(p => {
      const v = c.panels[p.id] || null;
      const st0 = C.partSt(c, p.id, rules);
      const st = st0 || 'ok';
      const S = stOf(st);
      const has = C.measured(v);
      const isCur = current === p.id;
      const chk = re.has(p.id);
      const lines = [];
      lines.push(`<tspan class="pt-n">${p.n}</tspan>`);
      if (mode === 'staff') lines.push(`<tspan class="pt-v${chk ? ' pt-chk' : ''}">${has ? esc(v.um) : '—'}${chk ? '▲' : ''}</tspan>`);
      let mark = '';
      if (mode === 'staff' && isCur) mark = 'now';
      else if (st !== 'ok') mark = st;
      const n = lines.length + (mark ? 1 : 0);
      const y0 = CY[p.id] - ((n - 1) * 17) / 2 + 5;
      let txt = lines.map((t, i) => `<text x="${p.tx}" y="${y0 + i * 17}" text-anchor="middle">${t}</text>`).join('');
      if (mark) {
        const word = mark === 'now' ? '지금' : S.label;
        const mkId = mark === 'now' ? 'mk-now' : S.mk;
        const yy = y0 + lines.length * 17;
        txt += `<use class="pt-mk" href="#${mkId}" x="${p.tx - 24}" y="${yy - 12}" width="14" height="14"/><text class="pt-w" x="${p.tx - 7}" y="${yy}">${word}</text>`;
      }
      const aria = `${p.name} · ${st0 ? S.label : '아직 안 잼'}${has ? ' · ' + esc(v.um) + 'μm' : ''}${chk ? ' · 수치 다시 확인' : ''}${isCur && mode === 'staff' ? ' · 지금 부위' : ''}`;
      return `<g class="pt" data-testid="panel-part" data-part="${p.id}" data-st="${st}"${st0 ? '' : ' data-empty="1"'}${chk ? ' data-recheck="1"' : ''} tabindex="0" role="button" aria-label="${aria}"${isCur ? ' aria-current="true"' : ''} data-act="${mode === 'staff' ? 'part-pick' : 'part-info'}"><path class="pt-shape" d="${p.d}"/>${txt}</g>`;
    }).join('');
    return `<div class="car-wrap"${mode === 'report' ? ' data-testid="report-diagram"' : ''}><p class="car-axis" aria-hidden="true"><span>운전석</span><span>앞</span><span>조수석</span></p><svg class="car" viewBox="0 0 320 592" role="group" aria-label="${esc(label)}"><path class="car-glass" d="M88,200 H232 L222,252 H98 Z"/><path class="car-glass" d="M98,408 H222 L232,444 H88 Z"/><rect class="car-tyre" x="4" y="100" width="10" height="72" rx="4"/><rect class="car-tyre" x="306" y="100" width="10" height="72" rx="4"/><rect class="car-tyre" x="4" y="436" width="10" height="72" rx="4"/><rect class="car-tyre" x="306" y="436" width="10" height="72" rx="4"/><rect class="car-tyre" x="2" y="206" width="14" height="10" rx="4"/><rect class="car-tyre" x="304" y="206" width="14" height="10" rx="4"/>${parts}</svg><p class="car-axis" aria-hidden="true"><span></span><span>뒤</span><span></span></p></div>`;
  }

  /* ── 사진 ── */
  function photoList(c) {
    const out = [];
    D.SLOTS.forEach(s => { if (c.photos[s.id]) out.push({ ph: c.photos[s.id], cap: s.name, slot: s.id }); });
    (c.defects || []).forEach((d, i) => out.push({ ph: d, cap: ((d.part && (D.PARTS.find(p => p.id === d.part) || {}).name) || '결함 부위') + ' · ' + (d.cap || '결함 ' + (i + 1)) }));
    return out;
  }
  function imgTag(ph, alt, lazy, extra) {
    const url = C.photoUrl(ph);
    // crop = [칸 안 x%, y%, 배율]: 그 점이 칸 가운데 오도록 확대 기준점을 계산한다
    const org = (v, k) => Math.max(0, Math.min(100, (k * v - 50) / (k - 1))).toFixed(1);
    const crop = ph.crop ? ` class="is-crop" style="--crop-x:${org(ph.crop[0], ph.crop[2])}%;--crop-y:${org(ph.crop[1], ph.crop[2])}%;--crop-s:${ph.crop[2]}"` : '';
    const key = ph.idb ? ` data-pid="${esc(ph.idb)}"` : '';
    return `<img${url ? ` src="${esc(url)}"` : ''}${key} alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async"${crop}${extra || ''}>`;
  }

  /* ── 고객 리포트 ── */
  function counts(c) {
    const n = { paint: 0, sheet: 0, replace: 0 };
    const rules = C.rulesFor(c).rules;
    D.PARTS.forEach(p => { const st = C.partSt(c, p.id, rules); if (st && n[st] != null) n[st]++; });
    return n;
  }
  function verdict(c, sc) {
    const n = counts(c);
    const bits = [];
    if (n.replace) bits.push(`교환 ${n.replace}곳`);
    if (n.sheet) bits.push(`판금 ${n.sheet}곳`);
    if (n.paint) bits.push(`도장 ${n.paint}곳`);
    if (sc.frameBad) return `<b>골격 손상이 확인된</b> 차입니다${bits.length ? ' · ' + bits.join(' · ') : ''}.`;
    if (!D.PARTS.some(p => C.measured(c.panels[p.id]))) return `<b>도막 측정 전</b>입니다. 판금 · 도장 판정은 측정 뒤에 나옵니다.`;
    if (!bits.length) return `<b>골격 손상 없이</b> 교환 · 판금 · 도장 흔적이 확인되지 않은 차입니다.`;
    return `<b>골격 손상 없이</b> ${bits.join(' · ')}이 확인된 차입니다.`;
  }
  function partInfo(c, partId) {
    const p = D.PARTS.find(x => x.id === partId);
    if (!p) return `<p class="part-info" role="status" data-testid="report-part-info"><span>그림에서 부위를 누르면 수치와 뜻이 나옵니다.</span></p>`;
    const v = c.panels[p.id];
    if (!C.measured(v)) return `<p class="part-info" role="status" data-testid="report-part-info"><b>${p.name}</b> · 측정 전</p>`;
    const S = stOf(C.partSt(c, p.id, C.rulesFor(c).rules));
    return `<p class="part-info" role="status" data-testid="report-part-info"><b>${p.name}</b> · ${esc(fmt(v.um))}μm · ${S.label} <span>(${S.long || S.mean})</span></p>`;
  }
  function reportHTML(c, o) {
    o = o || {};
    const sc = C.scoreOf(c);
    const rv = C.rulesFor(c);
    const br = C.branch(c.branch) || { name: '' };
    const insp = C.staff(c.inspector) || { name: '' };
    const n = counts(c);
    const list = photoList(c);
    const front = c.photos.front;
    const sel = o.selPart !== undefined ? o.selPart : (D.PARTS.find(p => { const st = C.partSt(c, p.id, rv.rules); return st && st !== 'ok'; }) || {}).id;
    const i = c.info;
    const allItems = [].concat(...D.GROUPS.map(g => g.items));
    const issues = [];
    D.GROUPS.forEach(g => g.items.forEach(it => { const v = c.items[it.id]; if (v && (v.st === 'warn' || v.st === 'bad')) issues.push({ it, v, g }); }));
    const frameBad = D.FRAME.filter(f => c.frame && c.frame[f.id] === 'bad');
    const measured = D.PARTS.filter(p => C.measured(c.panels[p.id])).length;
    const hero = front
      ? `<button type="button" class="photo ph-hero" data-act="view" data-idx="${list.findIndex(x => x.slot === 'front')}" aria-label="대표 사진 크게 보기">${imgTag(front, `${i.name} 앞 사진 (번호판 · 엠블럼 가림)`, false)}</button>`
      : `<div class="photo ph-hero" data-state="guide" role="img" aria-label="대표 사진 자리"><span class="ph-label"><b>${I('i-camera')}대표 사진 준비 중</b><span>앞 3/4 · 16:9</span></span></div>`;
    const thumbs = list.map((x, k) => `<li><button type="button" class="thumb" data-testid="report-photo" data-act="view" data-idx="${k}" aria-label="${esc(x.cap)} 사진 크게 보기"><span class="thumb-frame">${imgTag(x.ph, x.cap + ' 사진', true)}</span></button><span class="thumb-cap">${esc(x.cap)}</span></li>`).join('');
    const bdRows = sc.lines.map(l => `<tr><th scope="row">${esc(l.label)}</th><td>−${l.d}</td></tr>`).join('');
    return `
      <div class="rp-a"><div class="disc" data-testid="report-disclaimer"><p><b>자체 검수 결과입니다</b> · 법정 성능·상태점검기록부가 아닙니다</p><p>법정 기록부는 계약할 때 따로 드립니다</p></div>
      <header class="rp-head"><h1 class="rp-title">차량 검수 리포트</h1><p class="issue"><span class="nowrap">${esc(c.reportNo)}</span> · <span class="nowrap">${esc(br.name)}</span> · <span class="nowrap">검수일 ${C.dateOf(c.inspectedAt)}</span></p></header>
      <figure class="hero" data-testid="report-hero">${hero}</figure>
      <div class="car-id" data-testid="report-car"><p class="car-name">${esc(i.name)} <span class="plate">${esc(i.plate)}</span></p><p class="car-meta">${esc(i.year)}년${i.month ? ' ' + esc(i.month) + '월' : ''} · ${esc(fmt(i.km || 0))}km · ${esc(i.fuel || '')} · ${esc(i.trans || '')}${i.color ? ' · ' + esc(i.color) : ''}</p></div>
      <section class="score-card" aria-label="검수 판정과 종합 점수" data-flash="score">
        <p class="verdict">${verdict(c, sc)}</p>
        <div class="score-row"><p class="score-num"><span data-testid="report-score">${sc.score}</span><span class="score-of">/ 100</span></p><p class="grade" data-testid="report-grade"><b>${sc.grade.g} 등급 · ${sc.grade.range}</b><span>100점에서 ${sc.eff}점 감점</span></p></div>
        <p class="inspector-line" data-testid="report-inspector">검수 ${esc(br.name)} · ${esc(insp.name)} · <span class="nowrap">${C.dt(c.inspectedAt)}</span></p>
        <a class="rule-tag" href="#bd" data-act="to-breakdown" data-testid="report-rule-tag">점수 기준 ${esc(rv.label)} · 계산 내역 보기${I('i-right')}</a>
      </section></div>${o.afterScore || ''}
      <div class="rp-b"><section class="rp-sec rp-frame" aria-labelledby="rp-frame-h" data-testid="report-frame"><h2 id="rp-frame-h">사고 이력 (검수 확인)</h2>
        <p>${frameBad.length ? `<span class="chip c-bad">${MK('mk-x')}골격 손상 있음 · ${frameBad.map(f => f.name).join(' · ')}</span>` : `<span class="chip c-ok">${MK('mk-check')}골격 손상 없음</span>`}</p>
        <dl class="counts"><div><dt>${MK('mk-replace')}교환</dt><dd>${n.replace}</dd></div><div><dt>${MK('mk-sheet')}판금</dt><dd>${n.sheet}</dd></div><div><dt>${MK('mk-paint')}도장</dt><dd>${n.paint}</dd></div></dl>
        <p class="fine">직원이 차량을 직접 보고 확인한 교환·판금·골격 상태입니다. 보험 사고 이력 조회 결과가 아닙니다.</p></section>
      <section class="rp-sec rp-dia" aria-labelledby="rp-dia-h"><h2 id="rp-dia-h">판금 · 도막 <span class="count-note">측정 ${measured}곳</span></h2>
        ${carSvg(c, 'report', sel, '위에서 본 차체. 부위를 누르면 수치와 뜻')}
        <ul class="legend" data-testid="report-legend" aria-label="범례">${D.PANEL_ST.map(s => `<li><span class="chip c-p-${s.id}">${MK(s.mk)}${s.label}</span><span>${s.mean}</span></li>`).join('')}<li class="legend-note">숫자는 페인트 두께(μm) · 도장 ${fmt(rv.rules.threshold.paint)}μm · 판금 ${fmt(rv.rules.threshold.sheet)}μm 이상</li></ul>
        ${partInfo(c, sel)}
        <details class="fold"><summary>부위별 수치 ${D.PARTS.length}곳 보기${I('i-down', 'ic fold-ic')}</summary><dl class="kv">${D.PARTS.map(p => { const v = c.panels[p.id]; return `<div><dt>${p.name}</dt><dd>${C.measured(v) ? esc(fmt(v.um)) + 'μm · ' + stOf(C.partSt(c, p.id, rv.rules)).label : '측정 전'}</dd></div>`; }).join('')}</dl></details>
      </section></div>
      <section class="rp-sec" aria-labelledby="rp-iss-h" data-testid="report-issues"><h2 id="rp-iss-h">확인이 필요한 항목 <span class="count-note">${allItems.length}개 중 ${issues.length + frameBad.length}개</span></h2>
        ${issues.length || frameBad.length ? `<ul class="issues">${frameBad.map(f => `<li><span class="iss-n">골격 · ${f.name}</span><span class="chip c-bad">${MK('mk-x')}손상</span></li>`).join('')}${issues.map(x => `<li><span class="iss-n">${esc(x.it.name)}</span><span class="chip ${x.v.st === 'bad' ? 'c-bad' : 'c-warn'}">${MK(x.v.st === 'bad' ? 'mk-x' : 'mk-tri')}${x.v.st === 'bad' ? '불량' : '주의'}</span>${x.v.memo ? `<p class="iss-m">${esc(x.v.memo)}</p>` : ''}</li>`).join('')}</ul>` : `<p class="fine">${allItems.length}개 항목이 모두 양호합니다.</p>`}
      </section>
      <section class="rp-sec" aria-labelledby="rp-ph-h"><h2 id="rp-ph-h">사진 <span class="count-note">${list.length}장</span></h2>${list.length ? `<ul class="thumbs">${thumbs}</ul>` : '<p class="fine">사진을 올리는 중입니다.</p>'}</section>
      <section class="rp-sec" id="bd" aria-labelledby="rp-bd-h" data-testid="report-breakdown" tabindex="-1"><h2 id="rp-bd-h">점수 계산 내역</h2>
        <table class="bd"><tbody><tr><th scope="row">기본 점수</th><td>${sc.base}</td></tr>${bdRows}${sc.capped ? `<tr><th scope="row">골격 손상 · 점수 상한 ${rv.rules.frame.cap}점 적용</th><td>상한</td></tr>` : ''}<tr class="bd-sum"><th scope="row">합계 · 종합 점수</th><td>${sc.score}</td></tr></tbody></table>
        <p class="fine">점수 기준 ${esc(rv.label)} · 감점 합계 ${sc.eff}점 → ${sc.grade.g} 등급 (${sc.grade.range})</p></section>
      <footer class="rp-foot"><p>리포트 번호 ${esc(c.reportNo)} · 점검 항목 ${allItems.length} · 측정 부위 ${measured} · 사진 ${list.length}장</p><p>계약 전에 차량을 직접 확인해 주세요.</p></footer>`;
  }

  function closedHTML() {
    return `<div class="state st-closed" data-testid="report-closed"><p class="state-t">${I('i-lock')}더 이상 볼 수 없는 리포트입니다</p><p class="state-d">주소가 바뀌었거나 공개가 중지되었습니다. 받으신 곳에 새 주소를 요청해 주세요.</p></div>`;
  }

  function makerCard(c1) {
    return `<aside class="maker" aria-labelledby="mk-h"><h2 id="mk-h">이 리포트는 이렇게 만들어집니다</h2><p>직원이 휴대폰으로 점검 항목 · 도막 수치 · 사진을 넣으면 리포트가 저절로 만들어지고, 관리자가 주소를 발급해 알림톡으로 보냅니다.</p><div class="maker-acts"><a class="btn btn-secondary" href="#/staff/car/${c1}/panels">직원 입력 보기</a><a class="btn btn-secondary" href="#/admin">관리자 보기</a><button type="button" class="btn btn-ghost" data-act="tour-start">1분 둘러보기${I('i-right')}</button></div></aside>`;
  }

  /* ── 알림톡 문구 (점수 · 등급 · 가격 없음) ── */
  function alimText(c) {
    const br = C.branch(c.branch) || { name: '' };
    return `요청하신 차량 검수 리포트를 보내 드립니다.<br>차량: ${esc(c.info.name)} ${esc(c.info.plate)}<br>검수일: ${C.dateOf(c.inspectedAt)}<br>지점: ${esc(br.name)}`;
  }
  function alimPage(c, tok) {
    return `<div class="page-narrow"><div class="alim"><p class="alim-k">${MK('mk-sms')} 알림톡 미리보기 · 정보성 메시지</p><div class="bubble"><p>${alimText(c)}</p><a class="btn btn-secondary btn-block" data-testid="alimtalk-open" href="#/r/${esc(tok)}">리포트 보기</a></div><p class="fine">알림톡을 받을 수 없는 분께는 같은 문장이 문자로 갑니다: ${alimText(c).replace(/<br>/g, ' · ')} · 리포트 보기 (주소)</p></div></div>`;
  }

  /* ── 직원 ── */
  const STEPS = [
    { id: 'info', name: '정보' }, { id: 'items', name: '항목' }, { id: 'panels', name: '도막' }, { id: 'photos', name: '사진' }, { id: 'submit', name: '제출' },
  ];
  function stepState(c, id) {
    const ck = C.checklist(c);
    if (id === 'submit') return c.status === 'submitted' ? 'done' : 'todo';
    const r = ck.find(x => x.step === id);
    return r && r.ok ? 'done' : 'miss';
  }
  function stepsNav(c, cur, emb) {
    return `<ol class="steps" aria-label="입력 단계">${STEPS.map(s => {
      const now = s.id === cur;
      const st = stepState(c, s.id);
      const icon = now ? MK('mk-now') : st === 'done' ? I('i-check') : '';
      const dot = !now && st === 'miss' ? '<span class="dot" aria-hidden="true"></span><span class="vh">미완료</span>' : '';
      const attrs = emb ? `href="#" data-act="emb-step" data-step="${s.id}"` : `href="#/staff/car/${c.id}/${s.id}"`;
      return `<li${now ? ' class="now"' : ''}><a ${attrs}${now ? ' aria-current="step"' : ''}>${icon}${s.name}${dot}</a></li>`;
    }).join('')}</ol>`;
  }
  function staffTop(c, emb) {
    const sc = C.scoreOf(c);
    const back = emb ? '' : `<a class="btn btn-secondary btn-icon st-back" href="#/staff" aria-label="차량 목록">${I('i-left')}</a>`;
    return `<div class="st-top">${back}<p class="st-car">${carTitle(c)}</p><span class="score-chip">지금 점수 <b data-testid="staff-score">${sc.score}</b></span></div>`;
  }
  function infoStep(c, errs) {
    const i = (c && c.info) || {};
    errs = errs || {};
    const f = (id, label, val, extra, req) => `<div class="field"><label class="label" for="f-${id}">${label}${req ? '<span class="req">필수</span>' : ''}</label><input class="input" id="f-${id}" name="${id}" value="${esc(val || '')}" ${extra || ''}${errs[id] ? ' aria-invalid="true" aria-describedby="e-' + id + '"' : ''}>${errs[id] ? `<p class="err" id="e-${id}">${I('i-x')}${errs[id]}</p>` : ''}</div>`;
    const sel = (id, label, val, opts) => `<div class="field"><label class="label" for="f-${id}">${label}</label><div class="select-wrap"><select class="input select" id="f-${id}" name="${id}">${opts.map(o => `<option${o === val ? ' selected' : ''}>${o}</option>`).join('')}</select>${I('i-down', 'ic sel-ic')}</div></div>`;
    return `<form class="form-grid st-form" data-act-submit="car-save" novalidate>
      ${f('name', '차량명', i.name, 'autocomplete="off" required placeholder="예: 라온 해치 1.8"', true)}
      ${f('plate', '번호판', i.plate, 'autocomplete="off" required placeholder="예: 12가 3456"', true)}
      ${f('year', '연식 (년)', i.year, 'inputmode="numeric" autocomplete="off" required placeholder="예: 2021"', true)}
      ${f('km', '주행거리 (km)', i.km, 'inputmode="numeric" autocomplete="off" required placeholder="예: 45000"', true)}
      ${sel('fuel', '연료', i.fuel || '가솔린', ['가솔린', '디젤', '하이브리드', '전기', 'LPG'])}
      ${sel('trans', '변속기', i.trans || '자동', ['자동', '수동'])}
    </form>`;
  }
  function itemsStep(c) {
    return D.GROUPS.map(g => {
      const left = g.items.filter(it => !c.items[it.id] || !c.items[it.id].st).length;
      return `<section class="group" aria-labelledby="g-${g.id}"><div class="group-head"><h2 class="group-t" id="g-${g.id}">${g.name} <span class="count-note">${g.items.length}개${left ? ' · ' + left + '개 남음' : ' · 끝'}</span></h2><button type="button" class="btn btn-secondary" data-testid="item-all-ok" data-group="${g.id}" data-act="all-ok">${I('i-check')}이 분야 모두 양호</button></div>
        <ul class="items">${g.items.map(it => {
          const v = c.items[it.id] || {};
          const b = (st, cls, mk, word) => `<button type="button" class="seg-b ${cls}" data-testid="item-${st}" data-act="item-st" data-item="${it.id}" data-st="${st}" aria-pressed="${v.st === st}">${MK(mk)}${word}${I('i-check', 'ic sel-ck')}</button>`;
          return `<li class="item" data-testid="item-row" data-item="${it.id}"><p class="item-n">${it.name}</p><div class="seg" role="group" aria-label="${it.name} 상태">${b('ok', 's-ok', 'mk-check', '양호')}${b('warn', 's-warn', 'mk-tri', '주의')}${b('bad', 's-bad', 'mk-x', '불량')}</div><label class="vh" for="memo-${it.id}">${it.name} 메모</label><input class="input memo" id="memo-${it.id}" data-testid="item-memo" data-act="item-memo" data-item="${it.id}" value="${esc(v.memo || '')}" placeholder="메모 · 주의 · 불량일 때" autocomplete="off"></li>`;
        }).join('')}</ul></section>`;
    }).join('');
  }
  // 터치 기기에서는 시스템 자판을 띄우지 않고 화면 숫자 패드 하나로 넣는다(iPhone 숫자 자판에는 Enter가 없다)
  const touch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const KEYS = ['1', '2', '3', 'back', '4', '5', '6', 'clear', '7', '8', '9', '0'];
  function panelBits(c, pos) {
    const p = D.PARTS[pos];
    const v = c.panels[p.id] || { um: '' };
    const st = C.partSt(c, p.id, C.rulesFor(c).rules);
    const warn = C.umWarning(c, p.id, v.um);
    return {
      p, v,
      warn: warn ? `<p class="warnline" id="um-warn" data-testid="panel-um-warning" role="status">${I('i-warn')}<span>${warn}</span></p>` : '<span class="warn-slot" hidden></span>',
      // 아직 안 잰 부위는 아무것도 눌려 있지 않다
      sts: D.PANEL_ST.map(s => `<button type="button" class="pst" data-testid="panel-st" data-act="panel-st" data-st="${s.id}" aria-pressed="${st === s.id}">${MK(s.mk)}${s.label}${I('i-check', 'ic sel-ck')}</button>`).join(''),
    };
  }
  function recheckLine(c, cur) {
    const re = C.recheckList(c).filter(x => x.part !== cur); // 지금 부위는 칸 바로 아래 경고로 보인다
    if (!re.length) return '';
    return `<div class="recheck" data-testid="panel-recheck"><p class="recheck-t">${I('i-warn')}수치 다시 확인 ${re.length}곳 · 저장은 됐습니다</p><ul class="recheck-l">${re.map(x => `<li><button type="button" class="btn btn-secondary" data-act="part-pick" data-part="${x.part}">${esc(x.name)} ${esc(fmt(x.um))}μm${I('i-right')}</button></li>`).join('')}</ul></div>`;
  }
  function panelsStep(c) {
    const pos = Math.max(0, Math.min(D.PARTS.length - 1, c.lapPos || 0));
    const b = panelBits(c, pos);
    const r = C.rulesFor(c).rules;
    const keyLabel = k => (k === 'clear' ? '지움' : k === 'back' ? `${I('i-left')}<span class="vh">한 자리 지우기</span>` : k);
    return `<div class="lap">
        <p class="lap-count"><span class="now-tag">${MK('mk-now')}지금</span><span>한 바퀴 입력 · ${pos + 1} / ${D.PARTS.length}</span></p>
        <p class="lap-name" data-testid="panel-current">${b.p.name}</p>
        <label class="vh" for="um-input">${b.p.name} 도막 두께 (μm)</label>
        <div class="unit-wrap"><input class="input input-big" id="um-input" data-testid="panel-um" data-act="panel-um" data-part="${b.p.id}" inputmode="${touch() ? 'none' : 'numeric'}" pattern="[0-9]*" enterkeyhint="next" autocomplete="off" value="${esc(b.v.um || '')}" placeholder="측정값"${b.warn.includes('um-warn') ? ' aria-describedby="um-warn"' : ''}><span class="unit unit-big">μm</span></div>
        <div class="warn-wrap">${b.warn}</div>
        <div class="panel-st" role="group" aria-label="${b.p.name} 상태">${b.sts}</div>
        <div class="keypad" role="group" aria-label="숫자 패드">${KEYS.map(k => `<button type="button" class="key${k === 'clear' || k === 'back' ? ' key-fn' : ''}" data-testid="panel-key" data-act="key" data-k="${k}">${keyLabel(k)}</button>`).join('')}</div>
        <p class="help">도장 ${fmt(r.threshold.paint)}μm · 판금 ${fmt(r.threshold.sheet)}μm 이상이면 자동으로 골라 둡니다. 교환은 수치로 알 수 없어 직접 고릅니다.</p>
      </div>
      ${recheckLine(c, b.p.id)}
      <p class="dia-cap">진행 표시 · 고칠 부위만 누르세요 · <span class="nowrap">밑줄 ▲ = 수치 다시 확인</span></p>
      <div class="staff-dia">${carSvg(c, 'staff', b.p.id, '한 바퀴 진행 표시. 누르면 그 부위로')}</div>
      <section class="group" aria-labelledby="fr-h"><div class="group-head"><h2 class="group-t" id="fr-h">골격 (검수 확인)</h2><span class="count-note">손상이 있을 때만 바꾸세요</span></div>
        <ul class="items">${D.FRAME.map(f => { const v = (c.frame && c.frame[f.id]) || 'ok'; return `<li class="item frame-row" data-testid="frame-row" data-frame="${f.id}"><p class="item-n">${f.name}</p><div class="seg seg-2" role="group" aria-label="${f.name}"><button type="button" class="seg-b s-ok" data-act="frame-st" data-frame="${f.id}" data-st="ok" aria-pressed="${v === 'ok'}">${MK('mk-check')}정상${I('i-check', 'ic sel-ck')}</button><button type="button" class="seg-b s-bad" data-act="frame-st" data-frame="${f.id}" data-st="bad" aria-pressed="${v === 'bad'}">${MK('mk-x')}손상${I('i-check', 'ic sel-ck')}</button></div></li>`; }).join('')}</ul></section>`;
  }
  function slotHTML(c, s, up) {
    const ph = c.photos[s.id];
    const u = up && up[c.id + ':' + s.id];
    let cls = 's-empty', st = `${I('i-camera')}찍기`, img = '';
    if (u === 'up') { cls = 's-up'; st = '<span class="spin" aria-hidden="true"></span>올리는 중'; }
    else if (u === 'fail') { cls = 's-fail'; st = `${I('i-x')}실패 · 다시 시도`; }
    else if (ph) { cls = 's-saved'; st = `<span data-testid="photo-saved" class="saved-mk">${I('i-check')}${ph.pending ? '저장됨 · 줄이는 중' : '올림 완료'}</span>`; img = `<span class="slot-img">${imgTag(ph, s.name + ' 사진', true)}</span>`; }
    return `<li><label class="slot ${cls}" data-testid="photo-slot" data-slot="${s.id}">${img}<span class="slot-n">${s.name}</span><span class="slot-st">${st}</span><span class="slot-h">${ph ? '다시 찍기' : s.hint}</span><input type="file" class="vh" data-testid="photo-input" data-act="photo" data-slot="${s.id}" accept="image/*" capture="environment" aria-label="${s.name} 사진 찍기"></label></li>`;
  }
  function photosStep(c, up, defPart) {
    const defs = (c.defects || []);
    const upDef = up && up[c.id + ':defect'];
    return `<p class="help">찍는 즉시 이 휴대폰에 저장하고 뒤에서 한 장씩 올립니다. 긴 변 1280px로 줄여 올립니다. PC에서는 파일을 고릅니다.</p>
      <ul class="slots">${D.SLOTS.map(s => slotHTML(c, s, up)).join('')}</ul>
      <section class="group defects" aria-labelledby="df-h"><div class="group-head"><h2 class="group-t" id="df-h">결함 부위 사진 <span class="count-note">${defs.length}장</span></h2></div>
        <div class="def-row"><div class="field"><label class="label" for="def-part">어느 부위인가요</label><div class="select-wrap"><select class="input select" id="def-part" data-act="def-part">${D.PARTS.map(p => `<option value="${p.id}"${p.id === defPart ? ' selected' : ''}>${p.name}</option>`).join('')}<option value="etc"${defPart === 'etc' ? ' selected' : ''}>그 밖의 부위</option></select>${I('i-down', 'ic sel-ic')}</div></div>
        <label class="btn btn-secondary def-btn">${upDef === 'up' ? '<span class="spin" aria-hidden="true"></span>올리는 중' : I('i-camera') + '결함 사진 여러 장'}<input type="file" class="vh" data-testid="photo-input-defect" data-act="photo-defect" accept="image/*" multiple aria-label="결함 부위 사진 여러 장 고르기"></label></div>
        ${defs.length ? `<ul class="slots def-list">${defs.map((d, k) => `<li><span class="slot s-saved"><span class="slot-img">${imgTag(d, '결함 사진', true)}</span><span class="slot-n">${esc(((D.PARTS.find(p => p.id === d.part) || {}).name) || '결함 부위')}</span><span class="slot-st">${I('i-check')}${d.pending ? '저장됨 · 줄이는 중' : '올림 완료'}</span></span></li>`).join('')}</ul>` : ''}
      </section>`;
  }
  function submitStep(c) {
    const ck = C.checklist(c);
    const ok = ck.every(x => x.ok);
    return `<ul class="checklist" data-testid="submit-checklist">${ck.map(x => x.ok
      ? `<li class="ck ok">${I('i-check')}${x.label}</li>`
      : `<li class="ck miss"><span>${I('i-warn')}${x.label} · ${esc(x.miss)}</span><a class="btn btn-secondary" href="#/staff/car/${c.id}/${x.step}" data-act="go-step" data-step="${x.step}">가기</a></li>`).join('')}${C.recheckList(c).map(x => `<li class="ck recheck-ck" data-testid="submit-recheck"><span>${I('i-warn')}<span>수치 다시 확인 · ${esc(x.name)} ${esc(fmt(x.um))}μm · 제출은 됩니다</span></span><a class="btn btn-secondary" href="#/staff/car/${c.id}/panels" data-act="go-part" data-part="${x.part}">가기</a></li>`).join('')}</ul>
      ${c.status === 'submitted' ? `<p class="banner b-info">${I('i-info')}<span><b class="b-title">제출한 차량입니다 · ${C.dt(c.submittedAt)}</b><br>고치면 고객 리포트에도 바로 반영됩니다.</span></p>` : ok ? `<p class="help">제출하면 관리자 화면의 발급 대기에 올라갑니다.</p>` : ''}`;
  }
  function nextBar(c, step, emb) {
    if (step === 'info') return `<div class="next-bar"><button type="button" class="btn btn-primary btn-major" data-testid="staff-car-save" data-act="car-save">${c ? '저장하고 다음 · 항목' : '저장하고 검수 시작'}${I('i-right')}</button></div>`;
    if (step === 'items') return `<div class="next-bar"><button type="button" class="btn btn-primary btn-major" data-act="${emb ? 'emb-step' : 'go-step'}" data-step="panels">다음 · 도막${I('i-right')}</button></div>`;
    if (step === 'panels') {
      const pos = c.lapPos || 0;
      const nx = D.PARTS[pos + 1];
      return `<div class="next-bar"><button type="button" class="btn btn-primary btn-major" data-testid="panel-next" data-act="panel-next">${nx ? '다음 부위 · ' + nx.name : '도막 끝 · 사진으로'}${I('i-right')}</button></div>`;
    }
    if (step === 'photos') return `<div class="next-bar"><button type="button" class="btn btn-primary btn-major" data-act="${emb ? 'emb-step' : 'go-step'}" data-step="submit">다음 · 제출 전 확인${I('i-right')}</button></div>`;
    const ok = C.checklist(c).every(x => x.ok);
    const done = c.status === 'submitted';
    return `<div class="next-bar"><button type="button" class="btn btn-primary btn-major" data-testid="staff-submit" data-act="submit"${ok && !done ? '' : ' disabled aria-describedby="sub-why"'}>${done ? '제출함' : '제출'}</button>${ok && !done ? '' : `<p class="why" id="sub-why">${I('i-info')}${done ? '이미 제출한 차량입니다.' : '빠진 항목을 채우면 제출할 수 있습니다.'}</p>`}</div>`;
  }
  function staffCar(c, step, o) {
    o = o || {};
    const emb = !!o.emb;
    let body = '';
    if (step === 'info') body = infoStep(c, o.errs);
    else if (step === 'items') body = itemsStep(c);
    else if (step === 'panels') body = panelsStep(c);
    else if (step === 'photos') body = photosStep(c, o.up, o.defPart);
    else body = submitStep(c);
    const status = c.status === 'submitted' && step !== 'submit' && step !== 'panels' ? `<p class="st-note">${I('i-check')}제출함 · 고치면 고객 리포트에도 바로 반영</p>` : '';
    return `<div class="st" id="st-scroll" data-scope="inspector" data-keep-scroll data-staff-root data-car="${c.id}" data-step="${step}" data-emb="${emb ? 1 : 0}">${staffTop(c, emb)}${stepsNav(c, step, emb)}${status}<div class="st-body">${body}</div>${nextBar(c, step, emb)}</div>`;
  }
  function staffNew(errs) {
    return `<div class="st" id="st-scroll" data-scope="inspector"><div class="st-top"><a class="btn btn-secondary btn-icon st-back" href="#/staff" aria-label="차량 목록">${I('i-left')}</a><p class="st-car">새 차량 검수</p></div><div class="st-body">${infoStep(null, errs)}</div>${nextBar(null, 'info')}</div>`;
  }
  function accounts(session) {
    return `<div class="accounts" role="group" aria-label="계정 (누르면 바로 바뀝니다)">${D.STAFF.map(s => `<button type="button" class="acct" data-testid="login-account" data-branch="${s.branch}" data-act="login" data-staff="${s.id}" aria-pressed="${s.id === session}"><b>${s.name}</b> <span>${(C.branch(s.branch) || {}).name}</span></button>`).join('')}</div>`;
  }
  function staffList() {
    const S = C.get();
    const me = C.staff(S.session) || D.STAFF[0];
    const mine = S.cars.filter(c => c.branch === me.branch);
    const drafts = mine.filter(c => c.status !== 'submitted');
    const done = mine.filter(c => c.status === 'submitted');
    const row = c => {
      const ck = C.checklist(c);
      const step = c.status === 'submitted' ? 'submit' : (ck.find(x => !x.ok) || { step: 'submit' }).step;
      const left = ck.filter(x => !x.ok).map(x => x.label.split(' ')[0]).join(' · ');
      return `<li><a class="list-row" data-testid="staff-car-item" href="#/staff/car/${c.id}/${step}"><span class="lr-main"><b>${esc(c.info.name)}</b><span class="lr-sub">${esc(c.info.plate)} · ${c.status === 'submitted' ? '제출 ' + C.dt(c.submittedAt) : '남은 것: ' + (left || '제출')}</span></span>${c.status === 'submitted' ? `<span class="chip c-ok">${MK('mk-check')}제출함</span>` : `<span class="chip c-draft">${MK('mk-draft')}입력 중</span>`}${I('i-right')}</a></li>`;
    };
    return `<div class="st st-list" id="st-scroll" data-scope="inspector">
      <div class="st-head"><h1 class="st-h">직원 입력 · ${(C.branch(me.branch) || {}).name}</h1><p class="help">계정을 누르면 바로 바뀝니다. 내 지점 차량만 보입니다.</p></div>
      ${accounts(S.session)}
      <a class="btn btn-primary btn-major" data-testid="staff-new-car" href="#/staff/car/new/info">${I('i-plus')}새 차량 검수</a>
      <h2 class="sub">입력 중 <span class="count-note">${drafts.length}대</span></h2>
      ${drafts.length ? `<ul class="list">${drafts.map(row).join('')}</ul>` : '<p class="help">입력 중인 차량이 없습니다.</p>'}
      <h2 class="sub">제출함 <span class="count-note">${done.length}대</span></h2>
      ${done.length ? `<ul class="list">${done.map(row).join('')}</ul>` : '<p class="help">아직 제출한 차량이 없습니다.</p>'}
    </div>`;
  }
  function blocked(c) {
    const me = C.staff(C.get().session) || {};
    return `<div class="st" data-scope="inspector"><div class="state st-error" data-testid="branch-blocked" role="alert"><p class="state-t">${I('i-lock')}다른 지점 차량입니다</p><p class="state-d">${esc((C.branch(me.branch) || {}).name)} 계정으로는 ${esc((C.branch(c.branch) || {}).name)} 차량을 열 수 없습니다. 지점별로 검수 데이터를 나눠 관리합니다.</p><a class="btn btn-secondary" href="#/staff">내 지점 차량 목록</a></div></div>`;
  }

  /* ── 관리자 ── */
  function urlStatus(c) {
    if (!c.report) return c.status === 'submitted' ? 'wait' : 'draft';
    return c.report.status === 'live' ? 'live' : 'stop';
  }
  const URL_CHIP = {
    wait: `<span class="chip c-wait">${MK('mk-wait')}발급 대기</span>`,
    live: `<span class="chip c-live">${MK('mk-live')}공개 중</span>`,
    stop: `<span class="chip c-stop">${MK('mk-stop')}공개 중지</span>`,
    draft: `<span class="chip c-idle">${MK('mk-draft')}입력 중</span>`,
  };
  const SEND = {
    delivered: `<span class="chip c-sent">${MK('mk-check')}알림톡 도착</span>`,
    'sms-fallback': `<span class="chip c-sms">${MK('mk-sms')}문자로 대체 발송</span>`,
    failed: `<span class="chip c-fail">${MK('mk-x')}실패</span>`,
  };
  const reportLink = tok => `${location.origin}${location.pathname}#/r/${tok}`;
  function adminTabs(cur) {
    const t = (id, href, name) => `<a class="adm-tab" href="${href}"${cur === id ? ' aria-current="page"' : ''}>${name}</a>`;
    return `<nav class="adm-tabs" aria-label="관리자 메뉴">${t('cars', '#/admin', '차량')}${t('rules', '#/admin/rules', '점수 기준')}${t('log', '#/admin/log', '발송 내역')}${t('people', '#/admin/people', '직원 · 지점')}</nav>`;
  }
  function sortCars(cars) {
    const rank = c => ({ wait: 0, live: 1, draft: 2, stop: 3 }[urlStatus(c)]);
    return cars.slice().sort((a, b) => rank(a) - rank(b) || String(b.inspectedAt).localeCompare(String(a.inspectedAt)));
  }
  function carRows(cars, selId) {
    return cars.map(c => {
      const sc = C.scoreOf(c);
      const last = (c.sends || [])[c.sends.length - 1];
      return `<li class="tr${c.id === selId ? ' is-sel' : ''}" data-testid="admin-car-row" data-car="${c.id}"><a class="tr-link" href="#/admin/car/${c.id}"${c.id === selId ? ' aria-current="true"' : ''}><span class="td td-car"><b>${esc(c.info.name)}</b><span class="lr-sub">${esc(c.info.plate)}</span></span><span class="td"><span class="td-k">지점</span>${esc((C.branch(c.branch) || {}).name)}</span><span class="td"><span class="td-k">점수</span>${c.status === 'submitted' ? sc.score + ' · ' + sc.grade.g : '—'}</span><span class="td"><span class="td-k">주소</span>${URL_CHIP[urlStatus(c)]}</span><span class="td"><span class="td-k">알림톡</span>${last ? SEND[last.status] : '—'}</span></a></li>`;
    }).join('');
  }
  function logRows(rows) {
    return rows.map(r => `<li data-testid="alim-log-row" data-status="${r.status}"><span class="log-main"><b>${esc(r.name)}</b> ${esc(maskPhone(r.phone))}${r.car ? ` · ${esc(r.car.info.name)} ${esc(r.car.info.plate)}` : ''}</span>${SEND[r.status]}<span class="log-at">${C.dt(r.at)}${r.note ? ' · ' + esc(r.note) : ''}</span></li>`).join('');
  }
  const maskPhone = p => String(p || '').replace(/^(\d{3})-?(\d{2})\d{2}-?(\d{4})$/, '$1-$2**-$3');
  function allSends() {
    const out = [];
    C.get().cars.forEach(c => (c.sends || []).forEach(s => out.push(Object.assign({ car: c }, s))));
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }
  function adminCars(o) {
    const S = C.get();
    const f = o.filter || 'all';
    const q = (o.q || '').trim();
    let cars = sortCars(S.cars);
    if (f !== 'all') cars = cars.filter(c => c.branch === f);
    if (q) cars = cars.filter(c => (c.info.name + ' ' + c.info.plate).includes(q));
    const ready = S.cars.filter(c => urlStatus(c) === 'wait').length;
    const sel = o.carId ? C.car(o.carId) : null;
    const list = `<section class="adm-list" aria-label="차량 목록">
      <div class="adm-top"><p class="ready" data-testid="admin-ready-count"><span class="ready-n">${ready}</span>대가 발급을 기다립니다</p>
        <div class="adm-filters"><div class="field"><label class="label" for="adm-br">지점</label><div class="select-wrap"><select class="input select" id="adm-br" data-testid="admin-branch-filter" data-act="adm-filter"><option value="all"${f === 'all' ? ' selected' : ''}>전체 지점</option>${D.BRANCHES.map(b => `<option value="${b.id}"${f === b.id ? ' selected' : ''}>${b.name}</option>`).join('')}</select>${I('i-down', 'ic sel-ic')}</div></div>
        <div class="field"><label class="label" for="adm-q">검색</label><div class="search-wrap">${I('i-search', 'ic search-ic')}<input class="input search" id="adm-q" type="search" data-testid="admin-search" data-act="adm-search" placeholder="차량명 · 번호판" value="${esc(q)}" autocomplete="off"></div></div></div></div>
      <div class="tbl"><div class="thead" aria-hidden="true"><span>차량</span><span>지점</span><span>점수</span><span>주소</span><span>알림톡</span></div><ul class="tbody">${cars.length ? carRows(cars, o.carId) : '<li class="tr-empty">맞는 차량이 없습니다.</li>'}</ul></div>
    </section>`;
    const right = sel ? adminDetail(sel, o) : `<section class="card adm-recent" aria-labelledby="rc-h"><h2 class="card-t" id="rc-h">최근 발송 내역</h2><ul class="log">${logRows(allSends().slice(0, 8))}</ul><p class="fine">차량을 고르면 주소 발급 · 알림톡 보내기가 열립니다.</p></section>`;
    return `<div class="admin page-wide" data-density="desk">${adminTabs('cars')}<div class="adm-main${sel ? ' has-sel' : ''}">${list}${right}</div></div>`;
  }
  function adminDetail(c, o) {
    const sc = C.scoreOf(c);
    const rv = C.rulesFor(c);
    const br = C.branch(c.branch) || {};
    const insp = C.staff(c.inspector) || {};
    const us = urlStatus(c);
    const a = o.alim || {};
    const phoneOk = /^01[016789]-?\d{3,4}-?\d{4}$/.test((a.phone || '').trim());
    const phoneErr = a.phone && !phoneOk;
    const canSend = !!(a.name && a.name.trim()) && phoneOk && !!a.consent;
    // 지금 실제로 막고 있는 첫 번째 이유 (이름 → 번호 → 요청 확인 순서)
    const why = !(a.name && a.name.trim()) ? '고객 이름을 적어야 보낼 수 있습니다.'
      : !(a.phone && a.phone.trim()) ? '휴대폰 번호를 적어야 보낼 수 있습니다.'
        : !phoneOk ? '휴대폰 번호 형식이 맞지 않아 보낼 수 없습니다. 010으로 시작하는 10~11자리로 적어 주세요.'
          : !a.consent ? '고객이 리포트를 요청했는지 확인해야 보낼 수 있습니다. 요청하지 않은 분께 보내면 광고성 메시지가 됩니다.' : '';
    let urlCard = '';
    if (us === 'draft') urlCard = `<p class="state-d">직원이 아직 입력 중입니다. 제출하면 주소를 발급할 수 있습니다.</p>`;
    else if (us === 'wait') urlCard = `<p class="state-d">검수가 끝났습니다. 주소를 발급하면 고객에게 보낼 수 있습니다.</p><div class="row"><button type="button" class="btn btn-primary" data-testid="admin-issue" data-act="issue">주소 발급</button></div><p class="fine">주소는 추측할 수 없는 22자리 문자로 만듭니다.</p>`;
    else if (us === 'live') urlCard = `<p class="url"><a data-testid="admin-report-url" href="#/r/${c.report.token}" target="_blank" rel="noopener">${esc(reportLink(c.report.token))}</a></p><p class="fine">발급 ${C.dt(c.report.issuedAt)} · 점수 기준 ${esc(rv.label)}로 고정</p><div class="row"><button type="button" class="btn btn-secondary" data-act="copy-url">${I('i-copy')}주소 복사</button><button type="button" class="btn btn-secondary" data-testid="admin-reissue" data-act="reissue">${I('i-refresh')}재발급</button><button type="button" class="btn btn-danger" data-testid="admin-stop" data-act="stop">공개 중지</button></div><p class="fine">재발급하면 옛 주소는 바로 닫힙니다. 판매가 끝난 차는 공개 중지를 누르세요.</p>`;
    else urlCard = `<p class="state-d">공개 중지 ${C.dt(c.report.stoppedAt)} · 옛 주소로 들어오면 "더 이상 볼 수 없는 리포트"가 보입니다.</p><div class="row"><button type="button" class="btn btn-secondary" data-testid="admin-issue" data-act="issue">새 주소로 다시 공개</button></div>`;
    const closedN = c.report ? (c.report.closed || []).length + (us === 'stop' ? 1 : 0) : 0;
    const alim = us === 'live' ? `<section class="card" aria-labelledby="al-h"><h2 class="card-t" id="al-h">알림톡 보내기</h2>
        <div class="form-grid"><div class="field"><label class="label" for="al-name">고객 이름</label><input class="input" id="al-name" data-testid="alim-name" data-act="alim" data-k="name" value="${esc(a.name || '')}" autocomplete="off"></div>
        <div class="field"><label class="label" for="al-phone">휴대폰 번호</label><input class="input" id="al-phone" data-testid="alim-phone" data-act="alim" data-k="phone" inputmode="tel" placeholder="예: 010-0000-0000" value="${esc(a.phone || '')}" autocomplete="off"${phoneErr ? ' aria-invalid="true" aria-describedby="al-phone-e"' : ''}>${phoneErr ? `<p class="err" id="al-phone-e">${I('i-x')}010으로 시작하는 휴대폰 번호 10~11자리로 적어 주세요.</p>` : ''}</div></div>
        <label class="check"><input type="checkbox" data-testid="alim-consent" data-act="alim-consent"${a.consent ? ' checked' : ''}><span><b>고객이 리포트를 요청했습니다</b><br><span class="help">문의 · 방문 때 받기로 한 분께만 보냅니다 (정보성 메시지 조건)</span></span></label>
        <div class="alim" data-testid="alim-preview"><p class="alim-k">${MK('mk-sms')} 미리보기 · 알림톡을 못 받으면 같은 문장을 문자로</p><div class="bubble"><p>${alimText(c)}</p><a class="btn btn-secondary btn-block" href="#/r/${c.report.token}" target="_blank" rel="noopener">리포트 보기</a></div><p class="sms-k">문자로 대체될 때</p><p class="sms">${alimText(c).replace(/<br>/g, ' · ')} · 리포트 보기 <span class="url-inline">${esc(reportLink(c.report.token))}</span></p></div>
        <div class="disabled-why"><button type="button" class="btn btn-primary" data-testid="alim-send" data-act="send"${canSend ? '' : ' disabled aria-describedby="send-why"'}>알림톡 보내기</button>${canSend ? '' : `<p class="why" id="send-why">${I('i-info')}${why}</p>`}</div>
      </section>` : '';
    return `<section class="adm-detail" aria-labelledby="ad-h">
      <div class="card ad-sum"><div class="ad-head"><h2 class="card-t" id="ad-h">${esc(c.info.name)} <span class="plate">${esc(c.info.plate)}</span></h2>${URL_CHIP[us]}</div>
        <p class="fine">${esc(br.name)} · 검수자 ${esc(insp.name)} · 검수 ${C.dt(c.inspectedAt)}${c.soldAt ? ' · 판매 완료 ' + esc(c.soldAt) : ''}</p>
        ${c.status === 'submitted' ? `<p class="ad-score"><b>${sc.score}점</b> · ${sc.grade.g} 등급 (${sc.grade.range}) · 점수 기준 ${esc(rv.label)}</p>` : ''}
        <a class="btn btn-ghost ad-close" href="#/admin">${I('i-left')}목록으로</a></div>
      <section class="card" aria-labelledby="url-h"><h2 class="card-t" id="url-h">리포트 주소</h2>${urlCard}${closedN ? `<p class="fine">닫힌 주소 ${closedN}개</p>` : ''}</section>
      ${alim}
      <section class="card" aria-labelledby="lg-h"><h2 class="card-t" id="lg-h">발송 내역 <span class="count-note">${(c.sends || []).length}건</span></h2>${(c.sends || []).length ? `<ul class="log">${logRows(c.sends.slice().reverse())}</ul>` : '<p class="fine">아직 보낸 적이 없습니다.</p>'}</section>
    </section>`;
  }
  function adminLog() {
    return `<div class="admin page-wide" data-density="desk">${adminTabs('log')}<section class="card" aria-labelledby="lg2-h"><h1 class="card-t" id="lg2-h">발송 내역</h1><p class="fine">알림톡 도착 · 문자로 대체 발송(알림톡을 받을 수 없는 분) · 실패(번호 오류) 세 가지로 나눕니다.</p><ul class="log">${logRows(allSends())}</ul></section></div>`;
  }
  function adminPeople() {
    return `<div class="admin page-wide" data-density="desk">${adminTabs('people')}<section class="card"><h1 class="card-t">직원 · 지점</h1><p class="fine">실제 시스템에서는 직원마다 아이디가 있고 지점에 묶입니다. 계정 관리는 만들기 · 비활성화 · 비밀번호 초기화 세 가지입니다.</p><ul class="log">${D.STAFF.map(s => `<li><span class="log-main"><b>${s.name}</b> · ${(C.branch(s.branch) || {}).name}</span><span class="chip c-live">${MK('mk-live')}사용 중</span></li>`).join('')}</ul></section></div>`;
  }

  /* ── 점수 기준 ── */
  const RULE_FIELDS = [
    { h: '판금 · 도막 (부위 한 곳당 감점)', f: [['panel.paint', '도장', '점'], ['panel.sheet', '판금', '점'], ['panel.replace', '교환', '점']] },
    { h: '도막 기준값 (이 수치 이상이면 자동 선택)', f: [['threshold.paint', '도장', 'μm'], ['threshold.sheet', '판금', 'μm']] },
    { h: '점검 항목 (분야별 감점)', grid: true },
    { h: '골격', f: [['frame.bad', '손상 부위당 감점', '점'], ['frame.cap', '손상 있으면 점수 상한', '점']] },
    { h: '등급 구간 (감점 합계)', f: [['grade.A', 'A 등급 · 감점', '점 이하'], ['grade.B', 'B 등급 · 감점', '점 이하'], ['grade.C', 'C 등급 · 감점', '점 이하']] },
  ];
  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  function ruleInput(path, label, unit, rules) {
    const id = 'r-' + path.replace(/\./g, '-');
    return `<div class="field rule-f"><label class="label" for="${id}">${label}</label><div class="unit-wrap"><input class="input rule-in" id="${id}" data-testid="rule-input" data-rule="${path}" data-act="rule-in" inputmode="numeric" value="${esc(getPath(rules, path))}" autocomplete="off"><span class="unit">${unit}</span></div></div>`;
  }
  function rulesForm(rules) {
    return RULE_FIELDS.map(g => {
      if (g.grid) {
        return `<fieldset class="rule-g"><legend class="mini-t">${g.h}</legend><div class="rule-grid">${D.GROUPS.map(gr => `<div class="rule-pair"><p class="rule-pair-t">${gr.name}</p>${ruleInput('item.' + gr.id + '.warn', '주의', '점', rules)}${ruleInput('item.' + gr.id + '.bad', '불량', '점', rules)}</div>`).join('')}</div></fieldset>`;
      }
      return `<fieldset class="rule-g"><legend class="mini-t">${g.h}</legend><div class="rule-grid">${g.f.map(x => ruleInput(x[0], x[1], x[2], rules)).join('')}</div></fieldset>`;
    }).join('');
  }
  function rulesSide(o) {
    const S = C.get();
    const cur = C.currentRules();
    const draft = o.draft;
    const errs = o.errs || [];
    const changed = JSON.stringify(draft) !== JSON.stringify(cur.rules);
    const rows = sortCars(S.cars).filter(c => c.status === 'submitted').map(c => {
      const now = C.scoreOf(c);
      const nx = C.computeScore(c, errs.length ? C.rulesFor(c).rules : draft);
      const issued = !!c.report;
      const diff = nx.score !== now.score || nx.grade.g !== now.grade.g;
      const keep = issued && o.apply !== 'latest';
      return `<tr data-testid="rule-preview-row"${diff ? ' class="is-diff"' : ''}><th scope="row">${esc(c.info.name)}<span class="lr-sub">${esc(c.info.plate)}</span></th><td>${now.score} · ${now.grade.g}</td><td><b>${nx.score} · ${nx.grade.g}</b>${diff ? ` <span class="delta">(${nx.score - now.score > 0 ? '+' : ''}${nx.score - now.score})</span>` : ''}</td><td>${issued ? (keep ? `보낸 리포트 ${now.score} 유지` : `보낸 리포트도 ${nx.score}로`) : '새 기준 적용'}</td></tr>`;
    }).join('');
    const canSave = changed && !errs.length;
    return `<section class="card" aria-labelledby="pv-h"><h2 class="card-t" id="pv-h">저장하기 전에 · 차량별 지금 → 바꾸면</h2>
        <div class="tbl-wrap"><table class="pv-t" data-testid="rule-preview"><thead><tr><th scope="col">차량</th><th scope="col">지금</th><th scope="col">바꾸면</th><th scope="col">고객 리포트</th></tr></thead><tbody>${rows}</tbody></table></div>
        <fieldset class="radios"><legend class="mini-t">이미 보낸 리포트는</legend>
          <label class="radio"><input type="radio" name="apply" value="frozen" data-testid="rule-apply-frozen" data-act="rule-apply"${o.apply !== 'latest' ? ' checked' : ''}><span><b>발급 당시 점수 유지</b> (기본)<br><span class="help">고객이 본 점수가 나중에 바뀌지 않습니다</span></span></label>
          <label class="radio"><input type="radio" name="apply" value="latest" data-testid="rule-apply-latest" data-act="rule-apply"${o.apply === 'latest' ? ' checked' : ''}><span><b>새 기준으로 다시 계산</b><br><span class="help">보낸 리포트 점수도 바뀝니다</span></span></label>
        </fieldset>
        ${errs.length ? `<div class="err-box" data-testid="rule-error" role="alert">${errs.map(e => `<p class="err">${I('i-x')}${e}</p>`).join('')}</div>` : ''}
        <div class="disabled-why"><button type="button" class="btn btn-primary" data-testid="rule-save" data-act="rule-save"${canSave ? '' : ' disabled aria-describedby="rs-why"'}>새 버전으로 저장</button>${canSave ? '' : `<p class="why" id="rs-why">${I('i-info')}${errs.length ? '빨간 줄을 고치면 저장할 수 있습니다.' : '숫자를 바꾸면 저장할 수 있습니다.'}</p>`}</div>
      </section>
      <section class="card" aria-labelledby="vh-h"><h2 class="card-t" id="vh-h">버전 기록</h2><ul class="versions">${S.rules.versions.slice().reverse().map(v => `<li data-testid="rule-version-row"><span><b>점수 기준 ${esc(v.label)}</b> · ${C.dt(v.savedAt)}${v.note ? ' · ' + esc(v.note) : ''}</span>${v.id === S.rules.current ? `<span class="chip c-live">${MK('mk-live')}지금 사용 중</span>` : `<button type="button" class="btn btn-secondary" data-testid="rule-restore" data-act="rule-restore" data-v="${v.id}">이 기준으로 되돌리기</button>`}</li>`).join('')}</ul></section>`;
  }
  function rulesPage(o) {
    return `<div class="admin page-wide" data-density="desk">${adminTabs('rules')}
      <header class="rules-head"><h1 class="card-t">점수 기준</h1><p class="banner b-info" data-testid="rules-example-note">${I('i-info')}<span><b class="b-title">지금 기준은 예시입니다.</b> 회의에서 정하신 숫자로 바꿉니다. 숫자만 바꾸고, 항목과 계산 방식은 그대로입니다. 100점에서 감점하고, 골격 손상이 있으면 점수 상한을 둡니다.</span></p></header>
      <div class="rules-main"><section class="card" aria-label="기준 숫자"><form class="rules-form" novalidate>${rulesForm(o.draft)}</form></section><div class="rules-side" id="rules-side">${rulesSide(o)}</div></div></div>`;
  }

  /* ── 안내: 둘러보기 · 검토 항목 ── */
  const AGENDA = [
    '보내 주실 참고 리포트 캡처를 함께 보며 정보 순서와 용어를 맞춥니다. 구성은 참고하고, 그림과 문구는 새로 만듭니다.',
    '지금 화면의 감점표를 출발점으로 점수 기준 초안을 잡습니다. 정해지면 숫자만 넣습니다.',
    '알림톡 발신용 비즈니스 채널 · 발송 대행사가 있는지, 리포트 주소에 쓸 도메인을 정합니다. 알림톡 템플릿은 1주차에 신청합니다.',
  ];
  function agenda(title) {
    return `<section class="agenda" data-testid="meeting-agenda" aria-labelledby="ag-${title ? 't' : 'r'}"><h3 class="agenda-t" id="ag-${title ? 't' : 'r'}">첫 미팅에서 정할 3가지</h3><ol class="agenda-l">${AGENDA.map(a => `<li data-testid="meeting-agenda-item">${a}</li>`).join('')}</ol></section>`;
  }
  const TOUR = [
    { t: '후드에 450 넣기', d: '직원이 넣은 도막 수치가 오른쪽 고객 리포트의 색 · 점수 · 등급을 바로 바꿉니다. 숫자를 안 넣고 「다음」을 눌러도 450이 들어갑니다.' },
    { t: '사진 한 장 올리기', d: '비어 있는 사진 칸(실내 · 엔진룸 · 계기판)에 한 장 올려 보세요. PC에서는 파일을, 휴대폰에서는 카메라를 엽니다. 올린 사진은 고객 리포트 사진에 바로 붙습니다.' },
    { t: '주소 발급 · 알림톡', d: '검수가 끝난 차에 주소를 발급하고, 요청한 고객 이름 · 번호 → 요청 확인 → 미리보기 → 보내기 → 발송 내역 순서로 봅니다.' },
    { t: '점수 기준 바꾸기', d: '감점 숫자 하나를 바꾸면 저장 전에 차량별 지금 → 바꾸면이 보입니다. 이미 보낸 리포트는 발급 당시 점수를 유지합니다.' },
    { t: '다음 단계', d: '기준이 아직 없어도 지금 시작할 수 있습니다. 첫 미팅에서는 아래 세 가지만 정하면 됩니다.' },
  ];
  const NUM = ['①', '②', '③', '④', '⑤'];
  function tourHTML(step, o) {
    o = o || {};
    const s = TOUR[step - 1];
    let acts = '';
    if (step === 1) acts = `<button type="button" class="btn btn-secondary" data-testid="tour-try" data-act="tour-try">값 넣어 보기</button>`;
    if (step === 2) acts = `<label class="btn btn-secondary">${I('i-camera')}사진 고르기<input type="file" class="vh" accept="image/*" data-act="tour-photo" aria-label="결함 부위 사진 한 장 고르기"></label>`;
    if (step === 3) acts = `<a class="btn btn-secondary" href="#/admin/car/${o.waitCar || 'c4'}">발급 대기 차 열기</a>`;
    if (step === 4) acts = `<button type="button" class="btn btn-secondary" data-act="tour-rule">판금 감점 칸으로</button>`;
    const next = step < 5 ? `<button type="button" class="btn btn-primary" data-testid="tour-next" data-act="tour-next">다음${I('i-right')}</button>` : `<button type="button" class="btn btn-secondary" data-act="review-open">검토 항목 카드 열기</button><button type="button" class="btn btn-ghost" data-act="tour-restart">처음부터 다시</button>`;
    return `<section class="tour${step === 5 ? ' tour-end' : ''}" data-testid="tour" aria-label="1분 둘러보기">
      <div class="tour-bar"><p class="tour-k">1분 둘러보기</p><ol class="tour-steps">${TOUR.map((x, k) => `<li><button type="button" class="tour-step" data-testid="tour-step" data-step="${k + 1}" data-act="tour-go"${k + 1 === step ? ' aria-current="step"' : ''}><span class="tour-n">${NUM[k]}</span><span class="tour-sn">${x.t}</span></button></li>`).join('')}</ol><div class="tour-acts">${acts}${next}</div>${o.closable ? `<button type="button" class="btn btn-ghost tour-x" data-act="tour-close">닫기</button>` : ''}</div>
      <div class="tour-body"><p class="tour-t"><b>${NUM[step - 1]} ${s.t}</b> <span>${s.d}</span></p>${o.note ? `<p class="tour-note">${o.note}</p>` : ''}</div>
      ${step === 5 && !o.hideAgenda ? agenda(true) : ''}
    </section>`;
  }
  function reviewMap(o) {
    const tok = o.token;
    const item = (n, q, body, links) => `<li class="rm-item" data-testid="review-map-item"><p class="rm-q"><span class="rm-n">${n}</span>${q}</p>${body}<p class="rm-links">${links.map(l => `<a href="${l[0]}" data-act="review-link">${l[1]}${I('i-right')}</a>`).join('')}</p></li>`;
    return `<div class="layer" data-act="layer-bg"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="rm-h" data-testid="review-map">
      <div class="modal-head"><h2 id="rm-h">검토 항목 · 공고에서 물으신 4가지</h2><button type="button" class="btn btn-secondary" data-act="review-close">닫기</button></div>
      <ol class="rm-list">
        ${item(1, '사용할 기술과 그 이유', `<p>웹 하나로 직원 입력 · 관리자 · 고객 리포트를 만듭니다. 앱 설치가 없고, 휴대폰 브라우저의 카메라와 숫자 키패드를 그대로 씁니다.</p><p class="rm-fact"><b>490만 원</b>(부가세 별도) · <b>30일</b> · 오픈 후 <b>2주</b> 무상 오류 수정</p><p>일정: 1주차 화면 · 데이터 설계 확정(데모 기준으로 수정), 알림톡 채널 · 템플릿 신청 → 2~3주차 직원 · 관리자 · 리포트 개발 → 4주차 실제 지점 시범 사용 · 수정 · 인계</p><p class="fine">매달 나가는 돈(서버 · 사진 저장 · 알림톡 건당 · 문자 대체 건당)은 지점 수와 월 검수 대수를 듣고 첫 미팅에서 숫자로 드립니다.</p>`, [['#/', '함께 보기 화면']])}
        ${item(2, '직원 입력 · 관리자 · 고객 리포트 각각의 완료 기준', `<ul class="rm-ul"><li>직원: 휴대폰에서 항목 · 도막 · 사진 10장 이상을 5분 안에 입력 · 제출, 다른 지점 데이터는 안 보임</li><li>관리자: 주소 발급 · 재발급 · 공개 중지, 알림톡 발송 결과(도착 · 문자 대체 · 실패) 확인</li><li>고객: 추측할 수 없는 주소, 휴대폰 첫 화면에 점수 · 사고 흔적</li></ul><p>실제 지점 1곳에서 차량 3대 → 알림톡 → 리포트가 열리면 완료입니다.</p>`, [['#/staff', '직원 입력'], ['#/admin', '관리자'], [tok ? '#/r/' + tok : '#/', '고객 리포트']])}
        ${item(3, '점수 산정 방식과 기능 우선순위', `<p>100점에서 감점하고, 분야마다 감점 크기를 다르게 두며, 골격 손상이 있으면 점수 상한을 둡니다. 리포트 안에 계산 내역을 그대로 보여 줍니다.</p><p>우선순위: ① 직원 입력 · 사진 · 도막 ② 고객 리포트 · 고유 주소 ③ 알림톡 ④ 점수 기준 편집. 점수 기준이 정해지기 전에도 ①②로 운영을 시작할 수 있습니다.</p>`, [[tok ? '#/r/' + tok : '#/', '리포트의 점수 계산 내역']])}
        ${item(4, '점수 기준이 나중에 바뀌어도 반영하는 방법', `<p>지금 화면의 기준은 예시입니다. 기준은 숫자 데이터로만 있어서 숫자를 바꾸면 저장 전에 차량별 전 · 후가 보이고, 버전으로 남아 되돌릴 수 있습니다. 이미 보낸 리포트는 발급 당시 점수를 유지합니다.</p>`, [['#/admin/rules', '점수 기준 화면']])}
      </ol>
      <p class="fine rm-note">구성은 참고하시는 리포트에 맞추고, 그림과 문구는 새로 만듭니다.</p>
      ${agenda(false)}
      <div class="modal-foot"><button type="button" class="btn btn-secondary" data-testid="demo-reset" data-act="reset">${I('i-refresh')}데모 처음부터 (입력한 값 지우기)</button></div>
    </div></div>`;
  }
  // 첫 화면 답 카드: 공고가 물은 것 중 대표가 먼저 찾는 4가지(점수 방식 · 기준 변경 · 일정 · 비용)
  function answersHTML() {
    const a = (attrs, q, ans) => `<li><a class="ans" ${attrs}><span class="ans-q">${q}</span><span class="ans-a">${ans}</span></a></li>`;
    return `<nav class="answers" aria-label="공고 검토 항목에 대한 답"><ul class="ans-l">
      ${a('href="#bd" data-act="to-breakdown"', '점수 방식', '100점에서 감점 · 감점 내역 공개')}
      ${a('href="#/admin/rules"', '기준이 바뀌어도', '관리자 화면에서 숫자만 바꿈')}
      ${a('href="#" data-act="review-open"', '일정 30일', '1주차 설계 → 2~3주차 개발 → 4주차 시범')}
      ${a('href="#" data-act="review-open"', '비용 490만 원', '부가세 별도 · 오픈 후 2주 무상 수정')}
    </ul></nav>`;
  }
  function factLine() {
    return `<button type="button" class="facts" data-act="review-open"><span><b>490만 원</b>(부가세 별도) · <b>30일</b><span class="facts-more"> · 오픈 후 2주 무상 오류 수정</span></span>${I('i-right')}</button>`;
  }
  function viewer(list, idx) {
    const x = list[idx];
    if (!x) return '';
    return `<div class="layer layer-dark" data-act="layer-bg"><div class="viewer" role="dialog" aria-modal="true" aria-label="사진 크게 보기" data-testid="photo-viewer" data-surface="dark">
      <div class="viewer-top"><p class="viewer-cap">${esc(x.cap)} <span>${idx + 1} / ${list.length}</span></p><button type="button" class="vbtn" data-testid="photo-viewer-close" data-act="viewer-close" aria-label="닫기">${I('i-x', 'ic ic-md')}</button></div>
      <div class="viewer-img" data-act="viewer-swipe"><div class="viewer-frame">${imgTag(x.ph, x.cap + ' 사진', false, ' draggable="false"')}</div></div>
      <div class="viewer-nav"><button type="button" class="vbtn" data-act="viewer-prev" aria-label="이전 사진"${idx === 0 ? ' disabled' : ''}>${I('i-left', 'ic ic-md')}</button><p class="viewer-hint">옆으로 밀어 넘기기</p><button type="button" class="vbtn" data-testid="photo-viewer-next" data-act="viewer-next" aria-label="다음 사진"${idx >= list.length - 1 ? ' disabled' : ''}>${I('i-right', 'ic ic-md')}</button></div>
    </div></div>`;
  }
  function confirmBox(o) {
    return `<div class="layer" data-act="layer-bg"><div class="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="cf-h"><h2 id="cf-h" class="card-t">${o.title}</h2><p>${o.body}</p><div class="row modal-acts"><button type="button" class="btn btn-secondary" data-act="confirm-no">취소</button><button type="button" class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" data-act="confirm-yes">${o.yes}</button></div></div></div>`;
  }

  window.VIEWS = {
    esc, I, MK, reportHTML, closedHTML, makerCard, alimText, alimPage, staffCar, staffNew, staffList, blocked,
    adminCars, adminLog, adminPeople, rulesPage, rulesSide, reviewMap, tourHTML, agenda, viewer, confirmBox,
    photoList, carSvg, panelBits, partInfo, STEPS, urlStatus, answersHTML, factLine, recheckLine, touch,
  };
})();
