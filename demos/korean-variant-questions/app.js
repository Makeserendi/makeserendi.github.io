/* 국어 변형 문제 출제실 — 최종판 (C 「빨간 펜 시험지」 + A 인쇄 · B 감사 기록)
   정적 시제품. 데이터는 data/sample-set.json 하나, 저장은 localStorage. 화면에서 AI를 부르지 않는다. */
(() => {
'use strict';
const KEY = 'kvq-final-v1';
const CIRC = '①②③④⑤';
const REASONS = ['선지가 너무 쉬움', '정답 논란', '학교 출제 방식과 다름', '지문 범위 밖', '기타'];
const ROUTES = ['solve', 'print', 'process', 'make', 'review', 'bank', 'rules', 'material'];
const DIFFS = ['상', '중', '하'];
let D = null; // 데이터 파일
let S = null; // 저장 상태
const M = freshMemory(); // 화면 기억 (새로고침하면 사라짐)

function freshMemory() {
  return {
    solve: { picked: {}, graded: false, mode: 'student', open: new Set(), evi: null },
    printMode: 'student', printLayout: null,
    drawer: false, editing: null, excluding: null, bankEdit: null, bankAdd: false, ruleEdit: false,
    ocr: null, kept: [], gen: null, actual: false, bulk: new Set(), sel: new Set(), mat: { p: 'A', mode: 'teacher' },
    filter: { school: '', grade: '', diff: '', type: '', kind: '', owner: false }, undo: null, genNotice: false,
  };
}

/* ───────── 도우미 ───────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const circ = n => CIRC[n - 1] || '';
function inline(s) {
  const marks = [];
  let h = esc(s).replace(/\{([㉠-㉣])\|([^}]+)\}/g, (m, a, b) => { marks.push([a, b]); return `\u0001${marks.length - 1}\u0001`; });
  h = h.replace(/\[u\](.+?)\[\/u\]/g, '<u class="neg">$1</u>');
  h = h.replace(/[①-⑤㉠-㉣]/g, '<span class="circ">$&</span>');
  return h.replace(/\u0001(\d+)\u0001/g, (m, i) => `<u class="mk"><span class="circ">${marks[i][0]}</span>${marks[i][1]}</u>`);
}
const plain = s => String(s || '').replace(/\{([㉠-㉣])\|([^}]+)\}/g, '$1$2').replace(/\[u\](.+?)\[\/u\]/g, '$1');
const pad = n => String(n).padStart(2, '0');
function now() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
const user = () => D.users.find(u => u.id === S.user) || D.users[1];
const isOwner = () => S.user === 'owner';
const whoLabel = () => (isOwner() ? '원장' : user().label);
const allPassages = () => [...D.passages, ...D.bankPassages];
const passageOf = id => allPassages().find(p => p.id === id);
function sentencesOf(p) { return p.paragraphs ? p.paragraphs.flat() : p.stanzas ? p.stanzas.flat() : []; }

/* ───────── 상태 ───────── */
function reviewItem(it, slot) {
  const r = clone(it);
  r.slot = slot;
  r.st = it.status || 'ai';
  r.flags = { regen: !!it.regen, disagree: !!it.regen, edited: !!it.humanEdit };
  r.edits = it.humanEdit ? [clone(it.humanEdit)] : [];
  r.regenHist = [];
  r.origin = it.id;
  r.recheck = false; // 원장 확인 뒤 다른 사람이 고침 → 원장 다시 확인
  // 감사 기록(B): 누가 · 언제 · 무엇을. 처음 기록은 데이터에서
  r.logs = [];
  if (it.regen) r.logs.push({ who: 'Claude', at: it.regen.at || D.meta.written, what: `처음 판을 풀어 보니 정답이 둘(${it.regen.solved.map(circ).join('·')}) → 다시 씀` });
  if (it.claudeFix) r.logs.push({ who: 'Claude', at: it.claudeFix.at, what: `${it.claudeFix.field} 고침(풀며 찾은 문제)` });
  if (it.verify) r.logs.push({ who: 'Claude', at: it.verify.at, what: `정답을 가리고 풀어 봄 · 고른 답 ${circ(it.verify.picked)} · ${it.verify.match ? '일치' : '다름'}` });
  if (it.humanEdit) r.logs.push({ who: it.humanEdit.who, at: it.humanEdit.at, what: `${it.humanEdit.field} 고침 (가상 시나리오)` });
  r.requests = []; // 선생님 → 원장 요청
  return r;
}
function initialState() {
  const m = D.meta;
  return {
    v: 1, user: 't1',
    review: {
      items: D.items.map((it, i) => reviewItem(it, i)), excluded: [], seen: [], reservesUsed: [], saved: false,
      header: { academy: m.academy, school: m.school, grade: m.grade, subject: m.subject, range: m.range },
    },
    bank: clone(D.bank),
    passages: D.passages.map(p => ({ id: p.id, title: p.title, kind: p.kind, source: p.id === 'A' ? '글자 붙여넣기' : '글자 붙여넣기', figures: p.figure ? 1 : 0, pending: false, example: true })),
    rules: Object.fromEntries(D.rules.schools.map(s => [s.name, { draft: clone(s.draft), extra: [], approved: null, edited: null, applied: [] }])),
    reasons: clone(D.rules.seedReasons),
    make: { school: m.school, grade: m.grade, counts: { A: { 상: 2, 중: 2, 하: 1 }, B: { 상: 2, 중: 2, 하: 1 } }, mix: 0 },
    print: { src: 'set', ids: [] },
    seq: 1,
  };
}
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1 && s.review) return s; } catch (e) { /* 새로 시작 */ } return null; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 실패는 무시 */ } }
const liveItems = () => S.review.items;
const pendingSet = () => S.review.items.some(i => i.st !== 'owner');
const openRequests = it => (it.requests || []).filter(q => !q.done);
const priorityOf = it => { const r = []; if (it.recheck) r.push('수정됨 · 원장 다시 확인'); if (it.flags.regen) r.push('다시 만듦'); if (it.flags.disagree) r.push('풀어 보니 답이 둘이었음'); if (it.flags.edited && !it.recheck) r.push('선생님이 고침'); if (openRequests(it).length) r.push('선생님 요청'); return r; };
const priorityItems = () => S.review.items.filter(i => priorityOf(i).length);
const restItems = () => S.review.items.filter(i => !priorityOf(i).length && i.st !== 'owner');
// 묶어 승인 잠금: 「열기」만으로는 풀리지 않는다. 먼저 볼 문항마다 원장이 결정(원장 확인 · 빼기 · 다시 만들기 뒤 확인)해야 한다.
const decided = it => it.st === 'owner';
const allDecided = () => priorityItems().every(decided);
const dist = items => [1, 2, 3, 4, 5].map(n => items.filter(i => i.answer === n).length);

/* 제작 기록 숫자: 이 예시 세트 데이터에서 센 수만. 시간 · 사용료 · 채택률은 재지 않았으므로 지원서 숫자만 「지원서 기준 예상」으로 쓴다. */
function stats() {
  const generated = D.items.length + D.excluded.length;
  const regenerated = D.items.filter(i => i.regen).length;
  const excluded = D.excluded.length;
  const edited = D.items.filter(i => i.humanEdit).length;
  const final = D.items.length;
  return { generated, regenerated, excluded, edited, final };
}
/* Claude가 직접 풀어 본 기록 요약 */
function solveRecord(list = D.items) {
  const blind = list.filter(i => i.verify.blind), seen = list.filter(i => !i.verify.blind);
  return { n: list.length, blind: blind.length, blindOk: blind.filter(i => i.verify.match).length, seen: seen.length, seenIds: seen.map(i => i.id), ok: list.filter(i => i.verify.match).length, evSame: list.filter(i => i.verify.evidenceSame).length };
}
const PROP = () => D.production.proposal;

/* ───────── 공통 조각 ───────── */
function stChip(st, extra = '') {
  const L = { ai: 'AI 생성', teacher: '선생님 검토', owner: '원장 확인', excluded: '제외' };
  return `<span class="st" data-st="${st}"${extra}>${L[st]}</span>`;
}
const pendingBadge = (tid = true) => `<span class="st" data-st="pending"${tid ? ' data-testid="owner-pending-badge"' : ''}>원장 확인 전</span>`;
function distHTML(items, label = '정답 분포') {
  const d = dist(items);
  return `<div class="dist-wrap"><p class="label">${esc(label)}</p><div class="dist" data-testid="answer-dist" role="img" aria-label="정답 분포 ${d.map((n, i) => `${circ(i + 1)} ${n}개`).join(', ')}">${d.map((n, i) => `<div class="dcol"><span class="dcount num">${n}</span><span class="dbar" data-n="${Math.min(n, 5)}"></span><span class="dlabel">${circ(i + 1)}</span></div>`).join('')}</div></div>`;
}
function figureSVG(f, cls = '') {
  // 묶음 막대: 집단마다 두 계열(진한 = 앞 계열, 옅은 빗금 = 뒤 계열)
  const W = 360, H = cls === 'pr' ? 140 : 176, x0 = 44, y0 = H - 40, top = cls === 'pr' ? 32 : 24, h = y0 - top;
  const gw = (W - x0 - 16) / f.groups.length;
  let s = `<svg class="${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.alt)}"><defs><pattern id="hatch${cls}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hatch-bg" width="6" height="6"/><line class="hatch" x1="0" y1="0" x2="0" y2="6"/></pattern></defs>`;
  s += `<line class="axis" x1="${x0}" y1="${y0}" x2="${W - 8}" y2="${y0}"/><line class="axis" x1="${x0}" y1="${top - 6}" x2="${x0}" y2="${y0}"/>`;
  [0, 50, 100].forEach(v => { const y = y0 - (v / f.max) * h; s += `<text x="${x0 - 6}" y="${y + 4}" text-anchor="end">${v}</text>`; });
  f.groups.forEach((g, gi) => {
    const cx = x0 + gw * gi + gw / 2;
    f.values[gi].forEach((v, si) => {
      const bw = 34, x = cx - bw - 3 + si * (bw + 6), bh = (v / f.max) * h;
      s += `<rect class="${si ? 'bar-hatch' : 'bar'}" x="${x}" y="${y0 - bh}" width="${bw}" height="${bh}" ${si ? `fill="url(#hatch${cls})"` : ''}/>`;
      s += `<text x="${x + bw / 2}" y="${y0 - bh - 5}" text-anchor="middle">${v}</text>`;
    });
    s += `<text x="${cx}" y="${y0 + 18}" text-anchor="middle">${esc(g)}</text>`;
  });
  s += `<rect class="bar" x="${W - 176}" y="4" width="12" height="12"/><text x="${W - 160}" y="15">${esc(f.series[0])}</text>`;
  s += `<rect class="bar-hatch" x="${W - 86}" y="4" width="12" height="12" fill="url(#hatch${cls})"/><text x="${W - 70}" y="15">${esc(f.series[1])}</text>`;
  return s + '</svg>';
}

/* ───────── 풀어 보기 ───────── */
function sentenceHTML(x) { return `<mark class="evi" data-sid="${x.id}">${inline(x.text)}</mark>`; }
function passageScreenHTML(p, from, to) {
  const range = from === to ? `[${from}]` : `[${from}~${to}]`;
  let body = '';
  if (p.paragraphs) {
    body = p.paragraphs.map(par => `<p class="psg-par" data-lines>${par.map(sentenceHTML).join(' ')}</p>`).join('');
    if (p.figure) body += `<figure class="fig" data-testid="passage-figure" data-sid-fig="${p.figure.id}"><div class="fig-frame">${figureSVG(p.figure, 'scr')}</div><figcaption>${sentenceHTML({ id: p.figure.id, text: p.figure.caption })}</figcaption></figure>`;
  } else {
    body = `<div class="psg-poem">${p.stanzas.map(st => `<div class="stanza">${st.map(l => `<p data-lines>${sentenceHTML(l)}</p>`).join('')}</div>`).join('')}<p class="psg-src">- ${esc(p.author)}, 「${esc(p.title)}」 -</p></div>`;
  }
  const foot = p.paragraphs ? esc(p.source) : `${esc(p.published)} · ${esc(p.copyright)}`;
  return `<div class="psg-paper" data-testid="passage" data-passage="${p.id}" id="psg-${p.id}">
    <p class="psg-inst">${range} ${esc(p.inst)}</p>
    <div class="psg-box">${body}</div>
    <p class="psg-foot">${foot}</p></div>`;
}
/* 줄 번호: 글이 실제로 흐른 줄을 세어 5줄마다 번호를 단다(화면 교사용 · 교사용 인쇄). 원문 줄로 끊지 않으므로 낱말 사이가 벌어지지 않는다. */
function lineTops(el) {
  const r = document.createRange(); r.selectNodeContents(el);
  const rects = [...r.getClientRects()].filter(q => q.width > 0.5 && q.height > 0.5).sort((a, b) => a.top - b.top);
  const lh = parseFloat(getComputedStyle(el).lineHeight) * ((el.getBoundingClientRect().height / el.offsetHeight) || 1);
  const tops = [];
  rects.forEach(q => { const mid = (q.top + q.bottom) / 2; if (!tops.length || mid - tops[tops.length - 1] > lh * 0.6) tops.push(mid); });
  return tops;
}
function numberLines(box) {
  if (!box) return [];
  $$('.ln', box).forEach(n => n.remove());
  let n = 0; const map = [];
  $$('[data-lines]', box).forEach(b => {
    const tops = lineTops(b);
    tops.forEach((t, k) => {
      n++; map.push({ block: b, k, n, mid: t });
      if (n % 5 === 0) b.insertAdjacentHTML('beforeend', `<span class="ln" data-testid="psg-lineno" style="--ln:${k}" aria-hidden="true"><i>${n}</i></span>`);
    });
  });
  box.dataset.lines = String(n);
  return map;
}
/* 근거 문장이 걸친 줄 (교사용 인쇄 해설에 「n행」으로 씀) */
function linesOfSentence(box, map, sid) {
  const s = box && $(`[data-sid="${sid}"]`, box); if (!s) return null;
  const rs = [...s.getClientRects()].filter(q => q.width > 0.5);
  if (!rs.length) return null;
  const hit = rs.map(q => { const mid = (q.top + q.bottom) / 2; let best = null; map.forEach(m => { if (s.closest('[data-lines]') === m.block && (!best || Math.abs(m.mid - mid) < Math.abs(best.mid - mid))) best = m; }); return best ? best.n : null; }).filter(Boolean);
  return hit.length ? [Math.min(...hit), Math.max(...hit)] : null;
}
function choiceRowHTML(it, n, txt) {
  return `<button type="button" class="choice" role="radio" aria-checked="false" tabindex="${n === 1 ? 0 : -1}" data-testid="solve-choice" data-choice="${n}" data-act="choose" data-item="${it.id}"><span class="choice-no" aria-hidden="true"><span class="d">${n}</span></span><span class="choice-tx">${inline(txt)}</span><span class="choice-tag"></span><span class="vh">${n}번</span></button>`;
}
function bogiHTML(lines) { return `<div class="bogi"><span class="bogi-label">&lt;보 기&gt;</span>${lines.map(l => `<p>${inline(l)}</p>`).join('')}</div>`; }
function diffPanes(before, after, bMark, aMark, stamp, why, labels = ['AI가 처음 쓴 글', '사람이 고친 글']) {
  const mk = (t, m, tag) => { const i = m ? t.indexOf(m) : -1; return i < 0 ? inline(t) : inline(t.slice(0, i)) + `<${tag}>${inline(m)}</${tag}>` + inline(t.slice(i + m.length)); };
  return `<div class="diff">
    <div class="diff-pane"><p class="label">${esc(labels[0])}</p><p class="diff-text">${mk(before, bMark, 'del')}</p></div>
    <div class="diff-pane is-after"><p class="label">${esc(labels[1])} · ${esc(stamp)}</p><p class="diff-text">${mk(after, aMark, 'ins')}</p></div>
    ${why ? `<p class="legend">이유: ${inline(why)}</p>` : ''}</div>`;
}
/* 문항 통째 전후 비교(B에서 가져옴): 발문 + 선지 5개를 두 칸에 나란히, 바뀐 선지만 지움/넣음 표시 */
function wholeItemHTML(it, changed, tag) {
  return `<p class="diff-stem">${inline(it.stem)}</p>${it.bogi ? `<div class="diff-bogi">${it.bogi.map(l => `<p>${inline(l)}</p>`).join('')}</div>` : ''}<ol class="diff-ch">${it.choices.map((c, i) => `<li${changed.includes(i + 1) ? ' class="is-changed"' : ''}><span class="circ">${circ(i + 1)}</span> ${changed.includes(i + 1) ? `<${tag}>${inline(c)}</${tag}>` : inline(c)}</li>`).join('')}</ol>`;
}
function wholeDiffHTML(before, after, changed, labels, why) {
  return `<div class="diff diff-whole">
    <div class="diff-pane"><p class="label">${esc(labels[0])}</p>${wholeItemHTML(before, changed, 'del')}</div>
    <div class="diff-pane is-after"><p class="label">${esc(labels[1])}</p>${wholeItemHTML(after, changed, 'ins')}</div>
    ${why ? `<p class="legend">${inline(why)}</p>` : ''}</div>`;
}
function verifyLogHTML(it, fold = true) {
  const v = it.verify, p = passageOf(it.passage);
  const evS = sentencesOf(p).find(x => x.id === v.evidence);
  const evText = evS ? plain(evS.text) : (p.figure && p.figure.id === v.evidence ? p.figure.caption : '');
  const rows = v.reasons.map((r, i) => {
    const n = i + 1, key = n === it.answer, picked = n === v.picked;
    return `<tr data-testid="verify-choice-reason"${key ? ' class="is-key"' : ''}><td class="no circ">${circ(n)}</td><td class="judge">${picked ? '고른 답' : '고르지 않음'}</td><td>${inline(r)}</td></tr>`;
  }).join('');
  const table = `<table class="ledger"><caption class="vh">선지별 판단</caption><colgroup><col class="c-s"><col class="c-m"><col></colgroup>
    <thead><tr><th scope="col">선지</th><th scope="col">판단</th><th scope="col">이유</th></tr></thead><tbody>${rows}</tbody></table>`;
  return `<div class="note-blk" data-testid="verify-log">
    <p class="note-k">Claude가 직접 풀어 본 기록 (${esc(v.at)})</p>
    <p class="vline">${v.blind ? '정답을 가린 채 지문만 보고' : '저장된 답을 먼저 본 뒤'} 고른 답 <b class="circ">${circ(v.picked)}</b> · 근거 문장 <b>${esc(v.evidence)}</b> · 저장된 정답 <b class="circ">${circ(it.answer)}</b> · <b>${v.match ? '일치 ✓' : '다름 ✕'}</b>${v.blind ? '' : ' · 첫 시도 집계에서 뺌'}</p>
    <p class="note-sub">${evText ? `근거로 짚은 문장: 「${esc(evText)}」${v.evidenceSame ? '' : ' (저장된 근거 문장과 다름)'} · ` : ''}${inline(v.summary)}</p>
    <p class="note-sub">지원서에 적은 생성·검증 AI 조합의 결과가 아닙니다. 미팅 때 원장님 지문으로 그 조합을 실제로 돌려 보여 드립니다.</p>
    ${fold ? `<details class="fold"><summary>선지별 판단 5줄 펼치기</summary>${table}</details>` : table}</div>`;
}
function regenBefore(it) {
  const g = it.regen; const b = clone(it); b.choices = it.choices.slice(); b.choices[g.beforeChoice - 1] = g.before; return b;
}
function regenHTML(it) {
  const g = it.regen; if (!g) return '';
  return `<details class="fold note-fold" data-testid="regen-history"><summary>다시 만든 전후 · 처음 판은 정답이 둘(${g.solved.map(circ).join('·')})</summary>
    <p class="note-tx"><span class="note-k">풀어 보니</span> ${inline(g.critique)} 이 검증 결과를 보고 다시 썼습니다.</p>
    ${wholeDiffHTML(regenBefore(it), it, [g.beforeChoice], ['처음 판 (문항 전체)', `다시 쓴 판 · Claude · ${g.at}`], g.change)}</details>`;
}
function claudeFixHTML(it) {
  const f = it.claudeFix; if (!f) return '';
  return `<details class="fold note-fold" data-testid="claude-fix"><summary>Claude가 풀며 고친 곳 · ${inline(f.field)} · ${esc(f.at)}</summary>
    ${diffPanes(f.before, f.after, f.beforeMark, f.afterMark, f.at, f.reason, ['처음 쓴 글', 'Claude가 고친 글'])}</details>`;
}
function humanEditHTML(it) {
  const h = it.humanEdit; if (!h) return '';
  const stamp = `${h.who} · ${h.at}`;
  return `<details class="fold note-fold" data-testid="human-edit-mark"><summary>사람이 고친 곳 · ${inline(h.field)} · ${esc(stamp)} <span class="tag">가상 시나리오</span></summary>
    ${diffPanes(h.before, h.after, h.beforeMark, h.afterMark, stamp, h.reason)}</details>`;
}
function noteHTML(it, no) {
  const p = passageOf(it.passage);
  const evText = it.evidence.map(sid => { const s = sentencesOf(p).find(x => x.id === sid); return s ? plain(s.text) : (p.figure && p.figure.id === sid ? p.figure.caption : ''); }).join(' ');
  return `<aside class="note" data-testid="item-explain" id="note-${it.id}" aria-label="${no}번 교사용 여백" hidden>
    <p class="note-ans"><span class="note-no">${no}번</span> <span class="note-k-big">정답</span> <b class="circ big">${circ(it.answer)}</b> <span class="meta">${esc(it.skill)} · ${esc(it.diff)} · ${it.points}점</span></p>
    <div class="note-blk"><p class="note-k">근거 문장 · ${esc(it.para)}</p>
      <p class="quote">${esc(evText)}</p>
      <button type="button" class="btn btn-secondary btn-sm" data-testid="item-evidence" data-act="evidence" data-item="${it.id}" aria-pressed="false">지문에서 근거 짚기</button></div>
    <div class="note-blk"><p class="note-k">해설</p><p class="solution">${inline(it.explanation)}</p></div>
    <div class="note-blk"><p class="note-k">정답 위치를 먼저 정한 이유</p><p class="note-tx">출제 계획에서 <b class="circ">${circ(it.plan.pos)}</b> 자리를 생성 전에 정했습니다. ${inline(it.plan.why)}</p></div>
    ${verifyLogHTML(it)}${claudeFixHTML(it)}${regenHTML(it)}${humanEditHTML(it)}
  </aside>`;
}
function itemSolveHTML(it, no) {
  return `<div class="irow" id="row-${it.id}">
    <article class="qitem" data-testid="solve-item" data-item="${it.id}" data-combo="${it.combo ? 'true' : 'false'}" aria-labelledby="stem-${it.id}">
      <p class="q-stem" id="stem-${it.id}"><span class="q-no" data-no="${no}">${no}.</span> <span class="q-tx">${inline(it.stem)}${it.points === 3 ? ' <span class="pts">[3점]</span>' : ''}</span></p>
      ${it.bogi ? bogiHTML(it.bogi) : ''}
      <div class="choices${it.combo ? ' choices-grid' : ''}" role="radiogroup" aria-labelledby="stem-${it.id}">${it.choices.map((c, i) => choiceRowHTML(it, i + 1, c)).join('')}</div>
      <div class="q-foot"><button type="button" class="linkbtn" data-testid="solve-item-reveal" data-act="item-reveal" data-item="${it.id}">이 문항 정답 보기</button><span class="q-result" aria-live="polite"></span></div>
    </article>
    ${noteHTML(it, no)}
  </div>`;
}
/* 첫 화면 위쪽: 가격 · 12주 일정 (지원서 문장 그대로) */
function proposalBandHTML() {
  const P = PROP();
  return `<section class="prop-band" data-testid="proposal-summary" aria-labelledby="prop-h">
    <h2 id="prop-h" class="prop-h">제안 요약 <span class="prop-tag">지원서 기준</span></h2>
    <p class="prop-price"><b>개발 ${esc(P.price)}</b> · <b>${esc(P.weeks)}</b> · ${esc(P.finish)}</p>
    <ol class="prop-phases">${P.phases.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
    <p class="prop-run">AI 사용료 세트당 ${esc(P.perSet)}(${esc(P.perSetBasis)}) · 서버 ${esc(P.server)} · <span class="prop-tag">지원서 기준 예상</span> <a class="linkbtn" href="#endcard" data-act="to-endcard">공고 검토 항목 다섯 가지 답 보기</a></p>
  </section>`;
}
function vSolve() {
  const m = D.meta, st = stats(), rec = solveRecord();
  let no = 0;
  const secs = D.passages.map(p => {
    const its = D.items.filter(i => i.passage === p.id);
    const from = no + 1, to = no + its.length;
    const rows = its.map(it => itemSolveHTML(it, ++no)).join('');
    return `<section class="sec" data-sec="${p.id}" aria-label="지문 ${p.id}와 문항 ${from}~${to}">
      <div class="sec-psg">${passageScreenHTML(p, from, to)}</div>
      <div class="sec-items">${rows}</div></section>`;
  }).join('');
  const ex = D.excluded.map(x => `<li class="hx" data-testid="human-excluded">${stChip('excluded')} <span class="tag">이유: ${esc(x.reason)}</span> <span class="hx-stem">${inline(x.stem)}</span> <span class="meta">${inline(x.note)} · ${esc(x.who)} · ${esc(x.at)} · 가상 시나리오</span></li>`).join('');
  return `<div class="desk">${proposalBandHTML()}<article class="paper solve-paper" id="solve-paper" data-mode="student" data-margin="closed">
    <div class="s-head-screen" aria-label="시험지 머리"><div><b>학원</b>${esc(m.academy)}</div><div><b>학교</b>${esc(m.school)}</div><div><b>학년</b>${esc(m.grade)}</div><div><b>과목</b>${esc(m.subject)}</div><div><b>범위</b>${esc(m.range)}</div><div class="name-cell"><b>이름</b>&nbsp;</div></div>
    <header class="solve-top">
      <div class="solve-id" data-testid="solve-header">
        <h1>${esc(m.school)} ${esc(m.grade)} ${esc(m.subject)} · ${esc(m.title)}</h1>
        <p class="solve-meta">지문 2개 · ${D.items.length}문항 · 오지선다 ${pendingSet() ? pendingBadge(false) : stChip('owner')}</p>
        <p class="ai-note" data-testid="real-ai-note"><b>실제 서비스 결과가 아닌 예시</b> · 문항은 이 데모를 위해 Claude가 썼고, 「Claude가 직접 풀어 본 기록」은 Claude가 ${esc(m.written)}에 정답을 가린 채 푼 결과입니다. 이 화면은 실시간으로 AI를 부르지 않습니다. 먼저 풀어 보세요.</p>
      </div>
      <div class="solve-side"><button type="button" class="btn btn-secondary" data-act="enter-owner">원장님 화면으로 보기</button><span class="hint">원장 승인함 · 먼저 볼 문항부터</span></div>
    </header>
    <div class="solvebar" id="solvebar">
      <div class="act-row"><button type="button" class="btn btn-primary btn-lg" data-testid="solve-grade" data-act="grade">채점하기</button><button type="button" class="btn btn-secondary btn-lg" data-testid="solve-pdf" data-act="solve-pdf">시험지 PDF로 보기</button></div>
      <div class="seg" role="group" aria-label="보기 방식"><button type="button" class="seg-btn" aria-pressed="true" data-act="mode-student">학생용</button><button type="button" class="seg-btn" aria-pressed="false" data-testid="solve-reveal" data-act="mode-teacher">교사용 · 정답·근거 바로 보기</button></div>
      <p class="score" data-testid="solve-score" hidden></p>
    </div>
    <div class="teacher-strip" id="teacher-strip" hidden>
      <div class="strip-tx"><p><b>교사용 여백</b> 문항마다 오른쪽 여백에 근거 문장 · 해설 · 정답 위치를 먼저 정한 이유 · Claude가 직접 풀어 본 기록 · 다시 만든 전후 · 사람이 고친 곳(가상 시나리오)을 적었습니다. 지문 왼쪽 숫자는 5줄마다 매긴 줄 번호입니다. 정답 번호의 빨간 동그라미가 채점 표시입니다.</p>
        <p class="solve-rec" data-testid="solve-record"><b>Claude가 직접 풀어 본 기록 (${esc(m.written)})</b> 실린 ${rec.n}문항 중 ${rec.blind}문항은 정답을 가린 채 지문만 보고 풀어 <b>${rec.blindOk}문항이 저장된 정답과 일치</b>했습니다. ${rec.seen ? `${rec.seenIds.map(id => `${D.items.findIndex(i => i.id === id) + 1}번`).join('·')}은 풀기 전에 저장된 답이 먼저 보여 첫 시도 집계에서 뺐습니다(풀이는 일치). ` : ''}근거 문장은 ${rec.evSame}/${rec.n}문항에서 저장본과 같았습니다. 풀다가 8번 &lt;보기&gt; ㄷ을 고쳤습니다.</p></div>
      ${distHTML(D.items, '정답 분포 · 출제 계획에서 먼저 배정')}
    </div>
    ${secs}
    <section class="excl-strip" id="excl-strip" hidden aria-labelledby="excl-h"><h2 id="excl-h">사람 검토에서 뺀 문항 ${D.excluded.length}개 <span class="meta">처음 쓴 ${st.generated}문항 중 · 선생님 이름은 가상 시나리오</span></h2><ul class="hx-list">${ex}</ul></section>
    ${endCardHTML()}
  </article></div>`;
}
function endCardHTML() {
  const P = D.production, R = PROP();
  return `<section class="endcard" id="endcard" tabindex="-1" data-testid="review-map" aria-labelledby="endcard-h">
    <h2 id="endcard-h">공고의 검토 항목 다섯 가지와 이 시제품</h2>
    <ol class="end-list">
      <li data-testid="review-item"><b class="end-k">AI 모델과 기술, 선택 이유</b><span>${esc(P.models)}</span></li>
      <li data-testid="review-item"><b class="end-k">품질을 높이고 확인하는 방법</b><span>정답을 모르는 다른 AI가 풀고 선지마다 이유를 씀(이 예시는 Claude가 직접 푼 기록) · 학교별 출제 규칙(둘러보기 4) · 원장님이 수정 없이 채택한 비율을 시범 운영 2주 동안 학교별로 보여 드림(목표 ${esc(R.adoptTarget)} 이상은 시범 운영 결과를 보고 함께 정함, <span class="prop-tag">지원서 기준 예상</span>) · 원장 승인함에서 다시 만든·고친 문항부터 확인.</span></li>
      <li data-testid="review-item"><b class="end-k">기능별 완료 기준</b><span>${esc(R.done)} 나오면 완료(<span class="prop-tag">지원서 기준 예상</span>). 이 예시 세트의 실제 걸린 시간: <b data-testid="real-duration">아직 재지 않음</b> — 미팅 때 원장님 지문으로 재서 보여 드립니다.</span></li>
      <li data-testid="review-item"><b class="end-k">범위와 AI 사용료</b><span>필수 과업 전체 ${esc(R.price)} · ${esc(R.weeks)} · 2주마다 써 보실 수 있는 버전. AI 사용료: 세트당 ${esc(R.perSet)} × 월 ${esc(R.sets)} = 월 ${esc(R.monthly)}, 서버 ${esc(R.server)} (<span class="prop-tag">지원서 기준 예상</span>). 실제 사용량은 매달 화면에서 보여 드립니다.</span></li>
      <li data-testid="review-item"><b class="end-k">영어 과목 확장</b><span>지문 입력 → 학교별 규칙 → 생성 → 다른 AI 검증 → 원장 검수 구조를 과목과 무관하게 만들어, 영어는 규칙과 문항 유형만 더합니다. 영어는 정답이 하나뿐인지 판정을 더 엄격하게 잡습니다.</span></li>
    </ol>
    <p class="end-last">미팅 때 원장님이 고르신 지문 하나로 실제 생성·검증 결과를 보여 드립니다.</p>
  </section>`;
}
function applySolve() {
  const paper = $('#solve-paper'); if (!paper) return;
  const sv = M.solve, teacher = sv.mode === 'teacher';
  const anyOpen = teacher || sv.open.size > 0;
  paper.dataset.mode = sv.mode;
  paper.dataset.margin = anyOpen ? 'open' : 'closed';
  $('#teacher-strip').hidden = !teacher;
  $('#excl-strip').hidden = !teacher;
  $$('[data-act="mode-student"]').forEach(b => b.setAttribute('aria-pressed', String(!teacher)));
  $$('[data-act="mode-teacher"]').forEach(b => b.setAttribute('aria-pressed', String(teacher)));
  let right = 0;
  D.items.forEach(it => {
    const art = $(`[data-testid="solve-item"][data-item="${it.id}"]`); if (!art) return;
    const revealed = teacher || sv.open.has(it.id);
    const picked = sv.picked[it.id] || 0;
    $(`#note-${it.id}`).hidden = !revealed;
    art.classList.toggle('is-revealed', revealed);
    const lock = revealed || sv.graded;
    $$('[data-testid="solve-choice"]', art).forEach(c => {
      const n = +c.dataset.choice;
      c.setAttribute('aria-checked', String(n === picked));
      if (lock) c.setAttribute('aria-disabled', 'true'); else c.removeAttribute('aria-disabled');
      const showKey = revealed || sv.graded;
      c.classList.toggle('is-correct', showKey && n === it.answer);
      c.classList.toggle('is-wrong-mine', showKey && picked === n && n !== it.answer);
      const tag = $('.choice-tag', c);
      tag.textContent = showKey && n === it.answer ? (picked === n ? '정답 · 내 답' : '정답') : showKey && picked === n ? '내 답 · 틀림' : '';
    });
    const rb = $('[data-testid="solve-item-reveal"]', art);
    if (revealed) { rb.setAttribute('aria-disabled', 'true'); rb.textContent = '정답을 보였습니다'; } else { rb.removeAttribute('aria-disabled'); rb.textContent = '이 문항 정답 보기'; }
    const res = $('.q-result', art), no = $('.q-no', art);
    no.classList.remove('is-right', 'is-wrong');
    if (sv.graded) {
      const ok = picked === it.answer; if (ok) right++;
      no.classList.add(ok ? 'is-right' : 'is-wrong');
      res.innerHTML = !picked ? '채점: 안 풂' : ok ? '채점: 맞음' : `채점: 틀림 · 내 답 <span class="circ">${circ(picked)}</span>`;
    } else res.textContent = '';
  });
  const sc = $('[data-testid="solve-score"]');
  if (sv.graded) { sc.hidden = false; sc.innerHTML = `<span class="pen-score num">${right}</span> <span>/ ${D.items.length}문항 맞힘</span>`; } else sc.hidden = true;
  // 근거 강조
  $$('.psg-paper').forEach(p => p.classList.remove('evi-on'));
  $$('mark.evi').forEach(mk => { mk.classList.remove('on'); mk.removeAttribute('data-testid'); mk.removeAttribute('data-first'); });
  $$('.fig').forEach(f => f.classList.remove('is-evi'));
  $$('[data-act="evidence"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.item === sv.evi)));
  if (sv.evi) {
    const it = D.items.find(i => i.id === sv.evi);
    const box = $(`#psg-${it.passage}`); box.classList.add('evi-on');
    it.evidence.forEach((sid, k) => { const mk = $(`mark.evi[data-sid="${sid}"]`, box); if (mk) { mk.classList.add('on'); mk.setAttribute('data-testid', 'evidence-highlight'); if (k === 0) mk.setAttribute('data-first', ''); } });
    if (it.evidence.some(s => /F$/.test(s))) { const f = $('.fig', box); if (f) f.classList.add('is-evi'); }
  }
  screenLines();
}
/* 화면 교사용: 지문 줄 번호 (학생용에서는 지움) */
function screenLines() {
  const paper = $('#solve-paper'); if (!paper) return;
  const teacher = paper.dataset.mode === 'teacher';
  $$('.psg-box', paper).forEach(b => { if (teacher) numberLines(b); else $$('.ln', b).forEach(n => n.remove()); });
}
function scrollEvidence() {
  const mk = $('mark.evi.on'); if (!mk) return;
  const scroller = mk.closest('.sec-psg');
  const narrow = matchMedia('(max-width: 37.5em)').matches;
  if (scroller && !narrow && scroller.scrollHeight > scroller.clientHeight + 2) {
    const off = mk.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    scroller.scrollTop = Math.max(0, off - scroller.clientHeight / 3);
  }
  const r = mk.getBoundingClientRect();
  if (r.bottom <= 0 || r.top >= innerHeight || narrow) mk.scrollIntoView({ block: 'center' });
}

/* ───────── 시험지 (화면 미리보기 = 인쇄) ─────────
   A의 인쇄 규칙: 본문 10pt · 줄 간격 1.65 · 여백 15mm. 글자를 줄이지 않는다.
   학생용 = 문제 쪽만 A4 최대 2쪽(정답 없음). 교사용 = 같은 문제 쪽(5줄마다 줄 번호) + 정답표·해설 쪽.
   쪽 나누기: 1쪽부터 채우고 넘치는 문항은 다음 쪽으로 넘긴다. 문제 쪽 2장에 다 들어가지 않는 문항은 이번 시험지에서 빠지고(다음 세트로),
   화면에 경고를 띄우며 정답표 · 해설 · 번호도 실린 문항만으로 맞춘다. */
const MAX_Q_SHEETS = 2;
function sheetPassage(p) {
  const sent = x => `<span class="s-sent" data-sid="${x.id}">${inline(x.text)}</span>`;
  if (p.paragraphs) {
    let h = p.paragraphs.map(par => `<p class="s-par" data-lines>${par.map(sent).join(' ')}</p>`).join('');
    if (p.figure) h += `<figure class="s-fig">${figureSVG(p.figure, 'pr')}<figcaption>${esc(p.figure.caption)}</figcaption></figure>`;
    return `<div class="s-psg" data-psg="${p.id}">${h}</div>`;
  }
  return `<div class="s-psg s-poem" data-psg="${p.id}">${p.stanzas.map(st => `<div class="stanza">${st.map(l => `<p data-lines>${sent(l)}</p>`).join('')}</div>`).join('')}<p class="s-src">- ${esc(p.author)}, 「${esc(p.title)}」 -</p></div>`;
}
function sheetItem(it, no) {
  const short = it.choices.every(c => plain(c).length <= 9);
  const chs = it.choices.map((c, i) => `<p class="s-ch"><span class="circ">${circ(i + 1)}</span> ${inline(c)}</p>`).join('');
  return `<div class="s-item" data-no="${no}" data-id="${esc(it.id)}"><p class="s-stem"><span class="s-no">${no}.</span> ${inline(it.stem)}${it.points === 3 ? ' <span class="s-pt">[3점]</span>' : ''}</p>${it.bogi ? `<div class="s-bogi"><span class="s-bogi-label">&lt;보 기&gt;</span>${it.bogi.map(l => `<p>${inline(l)}</p>`).join('')}</div>` : ''}${short ? `<div class="s-ch-grid">${chs}</div>` : chs}</div>`;
}
function sheetHeadHTML(h, tid) {
  return `<div class="s-head"${tid ? ' data-testid="print-header"' : ''}><div><b>학원</b>${esc(h.academy)}</div><div><b>학교</b>${esc(h.school)}</div><div><b>학년</b>${esc(h.grade)}</div><div><b>과목</b>${esc(h.subject)}</div><div><b>범위</b>${esc(h.range)}</div><div><b>이름</b>&nbsp;</div></div>`;
}
function groupsOf(items) {
  const groups = [];
  items.forEach((it, i) => { const g = groups[groups.length - 1]; if (g && g.p === it.passage) g.items.push([it, i + 1]); else groups.push({ p: it.passage, items: [[it, i + 1]] }); });
  return groups;
}
function instText(p, a, b) { return `${a === b ? `[${a}]` : `[${a}~${b}]`} ${p ? p.inst : '다음 물음에 답하시오.'}`; }
function qSheetsHTML(items, h, title) {
  const body = groupsOf(items).map((g, gi) => {
    const p = passageOf(g.p), a = g.items[0][1], b = g.items[g.items.length - 1][1];
    return `<p class="s-inst" data-grp="${gi}">${esc(instText(p, a, b))}</p>${p ? sheetPassage(p) : ''}${g.items.map(([it, n]) => sheetItem(it, n).replace('class="s-item"', `class="s-item" data-grp="${gi}"`)).join('')}`;
  }).join('');
  const sheets = [];
  for (let k = 0; k < MAX_Q_SHEETS; k++) sheets.push(`<div class="sheet sheet-q" data-sheet="q${k}">${sheetHeadHTML(h, k === 0)}${k === 0 ? `<div class="s-title"><h4>${esc(title)}</h4><span class="s-meta"><span class="s-count">${items.length}</span>문항</span></div>` : ''}<div class="s-cols">${k === 0 ? body : ''}</div><p class="s-foot"></p></div>`);
  return sheets.join('<p class="s-break no-print" aria-hidden="true">쪽 나눔</p>');
}
/* 화면 · 인쇄 공통 쪽 나누기. 교사용 모양(줄 번호 칸 있음)으로 재서 학생용 · 교사용이 같은 문항을 싣게 한다. */
function paginate(fit) {
  const sheets = $$('.sheet-q', fit);
  const outside = (b, box) => { const r = b.getBoundingClientRect(); return r.left >= box.right - 2 || r.bottom > box.bottom + 1 || r.right > box.right + 2; };
  const dropped = [];
  sheets.forEach((sh, k) => {
    const cols = $('.s-cols', sh); const box = cols.getBoundingClientRect();
    const blocks = [...cols.children];
    let cut = blocks.findIndex(b => outside(b, box));
    if (cut < 0) return;
    // 지시문 · 지문은 뒤따르는 문항과 함께 넘긴다
    while (cut > 0 && (blocks[cut - 1].classList.contains('s-inst') || blocks[cut - 1].classList.contains('s-psg'))) cut--;
    const move = blocks.slice(cut);
    if (k + 1 < sheets.length) { const next = $('.s-cols', sheets[k + 1]); move.forEach(b => next.appendChild(b)); }
    else move.forEach(b => { if (b.classList.contains('s-item')) dropped.push(+b.dataset.no); b.remove(); });
  });
  return dropped;
}
function printLayout() {
  const fit = $('#sheet-fit'); if (!fit) return;
  const src = printSource();
  const stack = $('.sheet-stack', fit);
  const mode = M.printMode;
  if (!src.items.length) { stack.innerHTML = '<p class="state">고른 문항이 없습니다.</p>'; return; }
  stack.innerHTML = qSheetsHTML(src.items, src.header, src.title);
  fit.dataset.lineno = 'on'; // 넓은 모양으로 잰다
  const dropped = paginate(fit);
  // 빈 문제 쪽은 없앤다
  $$('.sheet-q', fit).forEach((sh, k) => { if (k > 0 && !$('.s-cols', sh).children.length) { const br = sh.previousElementSibling; if (br && br.classList.contains('s-break')) br.remove(); sh.remove(); } });
  const printed = src.items.filter((it, i) => !dropped.includes(i + 1));
  // 지시문 범위를 실린 문항으로 다시 쓴다
  groupsOf(src.items).forEach((g, gi) => {
    const nos = g.items.map(([, n]) => n).filter(n => !dropped.includes(n));
    const inst = $(`.s-inst[data-grp="${gi}"]`, fit);
    if (!inst) return;
    if (!nos.length) { const ps = inst.nextElementSibling; if (ps && ps.classList.contains('s-psg')) ps.remove(); inst.remove(); return; }
    inst.textContent = instText(passageOf(g.p), nos[0], nos[nos.length - 1]);
  });
  $$('.s-count', fit).forEach(c => { c.textContent = printed.length; });
  if (mode === 'teacher') stack.insertAdjacentHTML('beforeend', `<p class="s-break no-print" data-testid="page-break" aria-hidden="true">쪽 나눔 · 다음 장부터 정답과 해설</p>${answerSheetHTML(printed, src)}`);
  fit.dataset.lineno = mode === 'teacher' ? 'on' : 'off';
  // 교사용: 5줄마다 줄 번호 + 해설에 근거 줄
  if (mode === 'teacher') {
    const maps = {};
    $$('.s-psg', fit).forEach(ps => { maps[ps.dataset.psg] = { box: ps, map: numberLines(ps) }; });
    printed.forEach((it, i) => {
      const slot = $(`.s-sol [data-sol="${i + 1}"] .s-evline`, fit); if (!slot || !it.evidence || !it.evidence.length) return;
      const pm = maps[it.passage]; if (!pm) return;
      const sid = it.evidence.find(s => !/F$/.test(s));
      const ln = sid ? linesOfSentence(pm.box, pm.map, sid) : null;
      slot.textContent = ln ? `근거 ${ln[0] === ln[1] ? ln[0] : `${ln[0]}~${ln[1]}`}행 · ` : it.evidence.some(s => /F$/.test(s)) ? '근거 [그림] · ' : '';
    });
    paginateAnswers(fit);
  }
  const all = $$('.sheet', fit);
  all.forEach((sh, k) => { const f = $('.s-foot', sh); if (f) f.textContent = `${k + 1} / ${all.length}`; });
  M.printLayout = { total: src.items.length, printed: printed.length, dropped, droppedItems: dropped.map(n => src.items[n - 1]), sheets: all.length, mode };
  renderPrintWarn(src);
  fitSheets();
}
function answerSheetHTML(items, src) {
  // KICE식 가로 정답 격자: 한 줄에 10문항씩
  const cells = (from, to) => items.slice(from, to).map((it, k) => `<td>${from + k + 1}</td>`).join('');
  const ans = (from, to) => items.slice(from, to).map(it => `<td><span class="circ">${circ(it.answer)}</span></td>`).join('');
  let rows = '';
  for (let f = 0; f < items.length; f += 10) { const t = Math.min(items.length, f + 10); rows += `<tr><th scope="row">문항</th>${cells(f, t)}</tr><tr><th scope="row">정답</th>${ans(f, t)}</tr>`; }
  const sols = items.map((it, i) => `<p data-sol="${i + 1}"><span class="s-no">${i + 1}.</span> <span class="circ">${circ(it.answer)}</span> <span class="s-evline"></span>${inline(it.explanation)}</p>`).join('');
  return `<div class="sheet sheet-a" data-sheet="a0">${sheetHeadHTML(src.header, false)}<div class="s-title"><h4>정답과 해설 · 교사용</h4><span class="s-meta">${esc(src.title)} · ${items.length}문항</span></div>
    <table class="s-ans" data-testid="print-answer-table"><caption class="vh">빠른 정답</caption><tbody>${rows}</tbody></table>
    <div class="s-cols s-sol">${sols}</div><p class="s-foot"></p></div>`;
}
/* 해설이 한 장에 넘치면 다음 장으로 이어 싣는다(정답 쪽은 늘어날 수 있다. 글자는 줄이지 않는다) */
function paginateAnswers(fit) {
  let sh = $('.sheet-a', fit), guard = 0;
  while (sh && guard++ < 6) {
    const cols = $('.s-sol', sh); const box = cols.getBoundingClientRect();
    const blocks = [...cols.children];
    const cut = blocks.findIndex(b => { const r = b.getBoundingClientRect(); return r.left >= box.right - 2 || r.bottom > box.bottom + 1; });
    if (cut < 0) break;
    const next = document.createElement('div');
    next.className = 'sheet sheet-a'; next.dataset.sheet = `a${guard}`;
    next.innerHTML = `${$('.s-head', sh).outerHTML.replace(' data-testid="print-header"', '')}<div class="s-title"><h4>정답과 해설 · 교사용 (이어서)</h4></div><div class="s-cols s-sol"></div><p class="s-foot"></p>`;
    blocks.slice(cut).forEach(b => $('.s-sol', next).appendChild(b));
    sh.after(next); sh = next;
  }
}
function renderPrintWarn(src) {
  const w = $('#print-warn'); if (!w) return;
  const L = M.printLayout;
  if (!L || !L.dropped.length) { w.hidden = true; w.innerHTML = ''; return; }
  w.hidden = false;
  w.innerHTML = `<span class="ico" aria-hidden="true">▲</span><div><b>A4 ${MAX_Q_SHEETS}쪽에 다 들어가지 않아 이번 시험지에서 빠진 문항 ${L.dropped.length}개</b>
    <ul class="warn-list">${L.droppedItems.map((it, k) => `<li data-testid="print-dropped-item">원래 ${L.dropped[k]}번 · ${esc(plain(it.stem))}</li>`).join('')}</ul>
    <p>글자를 줄이지 않고 다음 세트로 넘깁니다. 인쇄물 · 정답표 · 해설에는 실린 ${L.printed}문항만 1번부터 들어갑니다. 빠진 문항을 넣으려면 검수에서 선지를 줄이거나 다른 문항을 빼세요.${src.bank ? '' : ' <a class="linkbtn" href="#/review">검수·출력으로 가기</a>'}</p></div>`;
}
function printSource() {
  if (S.print.src === 'bank') {
    const its = S.print.ids.map(id => S.bank.find(b => b.id === id)).filter(Boolean);
    const schools = [...new Set(its.map(i => i.school))].join(', ');
    return { items: its, header: { academy: S.review.header.academy, school: schools || '-', grade: its[0] ? its[0].grade : '-', subject: '국어', range: `문제 은행 ${its.length}문항` }, title: '문제 은행에서 고른 문항', bank: true };
  }
  return { items: liveItems(), header: S.review.header, title: D.meta.title, bank: false };
}
function vPrint() {
  const src = printSource();
  const pend = !src.bank && pendingSet();
  const teacher = M.printMode === 'teacher';
  return `<div class="desk print-wrap">
    <div class="print-tools no-print">
      <div class="pt-main"><h1>시험지 PDF</h1>
        <p class="pt-sub">${teacher ? '교사용: 문제 쪽(지문 5줄마다 줄 번호) + 정답표 · 해설 쪽' : '학생용: A4 최대 2쪽 · 지문과 문제 2단 · 정답 없음'} · 본문 10pt · 줄 간격 1.65 · 여백 15mm</p>
        ${src.bank ? `<p class="pt-sub">문제 은행에서 고른 문항을 묶었습니다. <button type="button" class="linkbtn" data-act="print-set">예시 세트 시험지로 돌아가기</button></p>` : ''}
        ${pend ? `<p class="pt-sub">${pendingBadge(false)} 화면에만 보이고 인쇄물에는 나오지 않습니다. 선생님도 인쇄할 수 있습니다.</p>` : ''}
      </div>
      <div class="pt-actions">
        <div class="seg" role="group" aria-label="인쇄 종류"><button type="button" class="seg-btn" data-testid="print-mode-student" data-act="print-mode" data-mode="student" aria-pressed="${!teacher}">학생용 시험지</button><button type="button" class="seg-btn" data-testid="print-mode-teacher" data-act="print-mode" data-mode="teacher" aria-pressed="${teacher}">교사용 · 정답표 · 해설</button></div>
        <button type="button" class="btn btn-secondary" data-act="print-actual" aria-pressed="${M.actual}">실제 크기로 보기</button><button type="button" class="btn btn-primary" data-testid="pdf-print" data-act="do-print">인쇄 · PDF로 저장</button></div>
    </div>
    <div class="alert alert-warning print-warn no-print" id="print-warn" data-testid="print-overflow" role="status" hidden></div>
    <div class="sheet-fit" data-print data-lineno="${teacher ? 'on' : 'off'}" data-testid="print-sheet" id="sheet-fit"${M.actual ? ' data-zoom="actual"' : ''}><div class="sheet-probe" aria-hidden="true"></div><div class="sheet-scaler"><div class="sheet-stack"></div></div></div>
  </div>`;
}
function fitSheets() {
  const fit = $('#sheet-fit'); if (!fit) return;
  const px = $('.sheet-probe', fit).getBoundingClientRect().width; const cs = getComputedStyle(fit);
  const avail = fit.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  if (!(px > 0)) return;
  const z = fit.dataset.zoom === 'actual' ? 1 : Math.min(1, avail / px);
  const stack = $('.sheet-stack', fit);
  fit.style.setProperty('--sheet-zoom', z.toFixed(4));
  fit.style.setProperty('--sheet-shift', `${Math.max(0, (avail - px * z) / 2).toFixed(1)}px`);
  fit.style.setProperty('--stack-h-scaled', `${Math.ceil((stack ? stack.offsetHeight : 0) * z)}px`);
}

/* ───────── 만들어진 과정 ───────── */
function vProcess() {
  const st = stats(), P = D.production, R = PROP(), rec = solveRecord();
  const planRows = [];
  D.items.forEach(it => {
    planRows.push({ it, ex: false });
    D.excluded.filter(x => x.after === it.id).forEach(x => planRows.push({ it: x, ex: true }));
  });
  const pd = [1, 2, 3, 4, 5].map(n => planRows.filter(r => r.it.plan.pos === n).length);
  let fno = 0;
  const rows = planRows.map((r, k) => {
    const it = r.it; if (!r.ex) fno++;
    return `<tr class="${r.ex ? 'is-ex' : ''}"><td data-label="계획 순서" class="num">${k + 1}</td><td data-label="지문">${it.passage === 'A' ? 'A 간격을 둔 학습' : 'B 절정'}</td><td data-label="유형">${esc(it.type)}</td><td data-label="난이도">${esc(it.diff)}</td><td data-label="평가 요소">${esc(it.skill)}</td><td data-label="근거 문단">${esc(it.para)}</td><td data-label="정답 위치" class="pos"><span class="circ" data-testid="plan-answer-pos">${circ(it.plan.pos)}</span></td><td data-label="결과">${r.ex ? `${stChip('excluded')} ${esc(it.reason)}` : `실음 · ${fno}번${it.regen ? ' · 다시 씀' : ''}${it.humanEdit ? ' · 사람이 고침' : ''}${it.claudeFix ? ' · Claude가 고침' : ''}`}</td></tr>`;
  }).join('');
  const steps = P.steps.map(s => `<li class="tl-step${s.human ? ' is-human' : ''}"><span class="tl-name">${esc(s.name)}</span><span class="tl-dur" data-testid="step-duration">미측정</span><span class="tl-note">${esc(s.note)}</span></li>`).join('');
  // Claude가 직접 풀어 본 기록 표 (실린 문항 + 예비 + 처음 판 + 뺀 문항)
  const ln = (it, kind, no) => { const v = it.verify; return `<tr${v.blind ? '' : ' class="is-seen"'}><td>${esc(kind)}</td><td class="num">${no}</td><td>${v.blind ? '가린 채 풂' : '답을 먼저 봄'}</td><td class="circ">${circ(v.picked)}</td><td>${esc(v.evidence)}${v.evidenceSame ? '' : ' (저장본과 다름)'}</td><td>${v.match ? '일치 ✓' : '다름 ✕'}</td></tr>`; };
  const solveRows = D.items.map((it, i) => ln(it, '실린 문항', `${i + 1}번`)).join('')
    + D.reserves.map(it => ln(it, '예비 문항', esc(it.id))).join('')
    + D.items.filter(i => i.regen).map(it => `<tr><td>다시 쓰기 전 처음 판</td><td class="num">${D.items.indexOf(it) + 1}번</td><td>가린 채 풂</td><td class="circ">${it.regen.solved.map(circ).join('·')}</td><td>—</td><td>답이 둘 ✕ → 다시 씀</td></tr>`).join('')
    + D.excluded.map(x => `<tr><td>뺀 문항</td><td class="num">${esc(x.id)}</td><td>${x.solve.blind ? '가린 채 풂' : '답을 먼저 봄'}</td><td class="circ">${x.solve.picked.map(circ).join('·')}</td><td>—</td><td>${x.solve.picked.length > 1 ? '답이 둘 ✕' : '일치'} · ${esc(x.reason)}</td></tr>`).join('');
  const q5 = D.items.find(i => i.id === 'q5');
  return `<div class="desk"><article class="paper doc-paper">
    <header class="page-head"><h1>이 세트가 만들어진 과정</h1>
      <p class="ai-note"><b>예시 기록</b> · ${esc(P.note)} ${esc(D.meta.honesty)}</p></header>
    <section class="stats" data-testid="production-stats" aria-label="이 예시 세트 기록에서 센 수">
      <div class="stat"><span class="ledger-num" data-testid="stat-generated">${st.generated}</span><span>처음 쓴 문항</span></div>
      <span class="stat-arrow" aria-hidden="true">→</span>
      <div class="stat"><span class="ledger-num" data-testid="stat-regenerated">${st.regenerated}</span><span>풀어 보니 답이 둘 → 다시 씀</span></div>
      <span class="stat-arrow" aria-hidden="true">→</span>
      <div class="stat"><span class="ledger-num" data-testid="stat-excluded">${st.excluded}</span><span>사람이 뺌 (가상)</span></div>
      <div class="stat"><span class="ledger-num" data-testid="stat-edited">${st.edited}</span><span>사람이 고침 (가상)</span></div>
      <span class="stat-arrow" aria-hidden="true">→</span>
      <div class="stat"><span class="ledger-num" data-testid="stat-final">${st.final}</span><span>시험지에 실음</span></div>
      <div class="stat stat-rate"><span class="ledger-num" data-testid="stat-adopt-rate">목표 ${esc(R.adoptTarget)} 이상</span><span>수정 없이 채택한 비율 · <span class="prop-tag">지원서 기준 예상</span> · 이 예시로는 재지 않음</span></div>
    </section>
    <p class="hint">위 숫자는 이 예시 세트의 기록을 센 것입니다. 수정 없이 채택한 비율은 ${esc(R.adoptNote)}(지원서 2번).</p>
    <section class="doc-sec" aria-labelledby="sr-h"><h2 id="sr-h">Claude가 직접 풀어 본 기록 (${esc(D.meta.written)})</h2>
      <p class="doc-tx">이 화면을 만든 Claude가 정답 · 해설을 가린 채 지문만 보고 문항을 풀었습니다. 실린 ${rec.n}문항 중 정답을 가리고 푼 ${rec.blind}문항은 ${rec.blindOk}문항 모두 저장된 정답과 같았고, ${rec.seen}문항은 풀기 전에 저장된 답이 먼저 보여 첫 시도 집계에서 뺐습니다. 처음 판 2문항과 뺀 문항 하나(무지개의 의미)는 정답이 둘로 읽혔고, 8번 &lt;보기&gt; ㄷ은 해석이 갈리는 시어에 기대 있어 고쳤습니다. 지원서의 생성·검증 AI 조합으로 만든 결과는 아닙니다.</p>
      <table class="ledger solve-table" data-testid="solve-ledger"><caption class="vh">직접 풀어 본 기록</caption><thead><tr><th scope="col">구분</th><th scope="col">문항</th><th scope="col">푼 방법</th><th scope="col">고른 답</th><th scope="col">짚은 근거 문장</th><th scope="col">결과</th></tr></thead><tbody>${solveRows}</tbody></table></section>
    <section class="doc-sec" aria-labelledby="tl-h"><h2 id="tl-h">단계 · 걸린 시간은 미팅 때 잽니다</h2>
      <ol class="timeline" data-testid="process-timeline">${steps}</ol>
      <p class="hint">이 예시는 단계별 시간을 재지 않았습니다. 완료 기준: ${esc(R.done)} 나오는 것(<span class="prop-tag">지원서 기준 예상</span>). 미팅 때 원장님 지문으로 단계별 시간을 재서 보여 드립니다.</p></section>
    <section class="doc-sec" aria-labelledby="plan-h"><h2 id="plan-h">출제 계획 표 · 정답 위치를 생성 전에 정함</h2>
      <p class="doc-tx">계획한 ${planRows.length}문항의 정답 위치: ${pd.map((n, i) => `${circ(i + 1)} ${n}개`).join(' · ')} (최대 1개 차이). 2문항을 빼서 실은 ${st.final}문항은 ${dist(D.items).map((n, i) => `${circ(i + 1)} ${n}개`).join(' · ')}입니다. 조합형(ㄱ·ㄴ·ㄷ) 선지는 순서를 고정하고 정답 자리만 계획에서 고릅니다.</p>
      <table class="plan-table" data-testid="plan-table"><caption class="vh">출제 계획</caption><thead><tr><th>계획 순서</th><th>지문</th><th>유형</th><th>난이도</th><th>평가 요소</th><th>근거 문단</th><th>정답 위치</th><th>결과</th></tr></thead><tbody>${rows}</tbody></table></section>
    <section class="doc-sec" aria-labelledby="rg-h"><h2 id="rg-h">다시 쓴 문항 하나 · 5번 (문항 전체 전후)</h2>
      <p class="doc-tx">${inline(q5.regen.critique)}</p>
      ${wholeDiffHTML(regenBefore(q5), q5, [q5.regen.beforeChoice], ['처음 판 (문항 전체)', `다시 쓴 판 · Claude · ${q5.regen.at}`], q5.regen.change)}</section>
    <section class="doc-sec cost" data-testid="cost-calc" aria-labelledby="cost-h"><h2 id="cost-h">AI 사용료 · <span class="prop-tag">지원서 기준 예상</span></h2>
      <p class="cost-line">세트당 ${esc(R.perSet)} × 월 ${esc(R.sets)} = <b>월 ${esc(R.monthly)}</b></p>
      <p class="fine">세트 = ${esc(R.perSetBasis)}. 월 세트 수 = ${esc(R.setsBasis)}. 서버·저장소 ${esc(R.server)} 별도. 이 예시로는 사용량을 재지 않았고, 실제 사용량은 매달 화면에서 보여 드립니다. ${esc(P.models)}</p></section>
  </article></div>`;
}

/* ───────── 만들기 ───────── */
const CAP_W = 1000, CAP_H = 600;
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
async function drawCapture() {
  try { await Promise.all([document.fonts.load('19px "Noto Serif KR"'), document.fonts.load('700 18px "Pretendard Variable"')]); } catch (e) { /* 글꼴 없으면 대체 글꼴 */ }
  const c = document.createElement('canvas'); c.width = CAP_W; c.height = CAP_H;
  const g = c.getContext('2d');
  const ink = cssVar('--color-text-1') || 'black', paper = cssVar('--color-paper') || 'white', mark = cssVar('--color-evidence-bg') || 'yellow', gray = cssVar('--color-text-3') || 'gray';
  const serif = '"Noto Serif KR", serif', sans = '"Pretendard Variable", Pretendard, sans-serif';
  g.fillStyle = paper; g.fillRect(0, 0, CAP_W, CAP_H);
  g.fillStyle = ink; g.fillRect(4, 4, 8, 8); g.fillStyle = mark; g.fillRect(14, 4, 8, 8); // 예시 캡처 표식
  const C = D.capture;
  g.fillStyle = ink; g.font = `700 18px ${sans}`; g.fillText(`${C.exam.replace('(가상)', '')} 국어 · ${C.school}`, 30, 40);
  g.fillRect(30, 52, 940, 2);
  g.font = `700 17px ${sans}`; g.fillText('[11~12] 다음 글을 읽고 물음에 답하시오.', 30, 84);
  g.strokeStyle = ink; g.lineWidth = 1; g.strokeRect(30, 98, 940, 206);
  g.font = `19px ${serif}`;
  const L = [['도시 공원의 소음을 재 보면 ', '㉠자동차 소리가'], ['', '새소리를 덮는 시간대', '가 뚜렷이 나타난다.'], ['새들은 이 시간대를 피해 더 이른 새벽에'], ['노래하거나 더 높은 음으로 운다.']];
  L.forEach((parts, li) => {
    let x = 50; const y = 140 + li * 38;
    parts.forEach((t, k) => { g.fillText(t, x, y); const w = g.measureText(t).width; const under = (li === 0 && k === 1) || (li === 1 && k === 1); if (under) g.fillRect(x, y + 6, w, 1.5); x += w; });
  });
  // 그림: 시간대별 소음 막대
  const F = C.figure, fx = 650, fy = 112, fw = 300, fh = 178;
  g.lineWidth = 1; g.beginPath(); g.moveTo(fx + 30, fy + 10); g.lineTo(fx + 30, fy + 140); g.lineTo(fx + fw - 6, fy + 140); g.stroke();
  F.values.forEach((v, i) => { const bh = v * 1.6, x = fx + 48 + i * 62; g.fillStyle = i % 2 ? gray : ink; g.fillRect(x, fy + 140 - bh, 30, bh); g.fillStyle = ink; g.font = `13px ${sans}`; g.fillText(String(v), x + 6, fy + 136 - bh); g.fillText(F.labels[i], x + 2, fy + 158); });
  g.font = `13px ${sans}`; g.fillText(F.caption, fx + 24, fy + fh);
  g.font = `19px ${serif}`; g.fillStyle = ink;
  g.fillText(`${C.no}. ㉠의 결과로 볼 수 있는 것만을 <보기>에서 있는 대로 고른 것은?`, 30, 344);
  g.strokeRect(60, 370, 880, 132); g.fillStyle = paper; g.fillRect(452, 360, 96, 22); g.fillStyle = ink; g.fillText('<보 기>', 466, 377);
  C.item.bogi.forEach((b, i) => g.fillText(b, 82, 408 + i * 32));
  g.fillText('① ㄱ        ② ㄷ        ③ ㄱ, ㄴ        ④ ㄴ, ㄷ        ⑤ ㄱ, ㄴ, ㄷ', 60, 548);
  return c;
}
function isSampleImage(bmp) {
  if (bmp.width !== CAP_W || bmp.height !== CAP_H) return false;
  const c = document.createElement('canvas'); c.width = 24; c.height = 12; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
  const a = g.getImageData(7, 7, 1, 1).data, b = g.getImageData(17, 7, 1, 1).data;
  const hex = h => { const m = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(m.slice(i, i + 2), 16)); };
  const near = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 30;
  return near([...a], hex(cssVar('--color-text-1'))) && near([...b], hex(cssVar('--color-evidence-bg')));
}
async function handleImage(file) {
  let bmp = null;
  try { bmp = await createImageBitmap(file); } catch (e) { bmp = null; }
  if (bmp && isSampleImage(bmp)) {
    const url = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
    M.ocr = { state: 'sample', url, box: { x: 640, y: 104, w: 316, h: 190 } };
  } else {
    M.kept.push({ name: file.name || '붙여 넣은 이미지', w: bmp ? bmp.width : 0, h: bmp ? bmp.height : 0, at: now() });
    M.ocr = { state: 'unsupported', w: bmp ? bmp.width : 0, h: bmp ? bmp.height : 0 };
  }
  rerender();
  if (M.ocr.state === 'sample') { const t = $('[data-testid="ocr-result"]'); if (t) t.scrollIntoView({ block: 'nearest' }); }
}
function ocrTextHTML() {
  const C = D.capture, p = passageOf(C.passage);
  return `<p>[11~12] 다음 글을 읽고 물음에 답하시오.</p>
    <p>도시 공원의 소음을 재 보면 <u class="mk" data-testid="ocr-underline"><span class="circ" data-testid="ocr-marker">㉠</span>자동차 소리가 새소리를 덮는 시간대</u>가 뚜렷이 나타난다. ${esc(plain(p.paragraphs[0][1].text))}</p>
    <p class="ocr-figline">[그림 1 · 왼쪽 캡처의 그림 영역을 원본 그대로 붙입니다] ${esc(C.figure.caption)}</p>
    <p>${C.no}. <span class="circ" data-testid="ocr-marker">㉠</span>의 결과로 볼 수 있는 것만을 &lt;보기&gt;에서 있는 대로 고른 것은?</p>
    <div class="bogi" data-testid="ocr-bogi-box"><span class="bogi-label" contenteditable="false">&lt;보 기&gt;</span>${C.item.bogi.map(b => `<p>${esc(b)}</p>`).join('')}</div>
    <p>${C.item.choices.map((c, i) => `${circ(i + 1)} ${esc(c)}`).join('　')}</p>`;
}
function ocrPanelHTML(mode) {
  const o = M.ocr;
  const kept = M.kept.length ? `<p class="hint">보관한 다른 캡처 ${M.kept.length}장 · 미팅 때 이 캡처로 실제 인식을 보여 드립니다.</p>` : '';
  if (!o) return kept;
  if (o.state === 'unsupported') {
    return `<div class="alert alert-warning" data-testid="ocr-unsupported" role="status"><span class="ico" aria-hidden="true">▲</span><div><b>이 캡처는 시제품에서 읽지 않습니다</b><p>시제품은 「예시 캡처 복사」로 넣은 예시만 읽습니다. 다른 지문으로 채우지 않았습니다. 붙여 넣으신 이미지(${o.w}×${o.h})는 이 화면에 보관했고, 미팅 때 이 캡처로 실제 인식을 보여 드립니다.</p></div></div>${kept}`;
  }
  const b = o.box, pct = (v, t) => `${((100 * v) / t).toFixed(2)}%`;
  const C = D.capture;
  return `<div class="ocr" data-testid="ocr-result">
    <p class="ocr-ok">예시 캡처를 읽었습니다 · 보존한 기호: ㉠ 2곳 · 밑줄 1곳 · &lt;보기&gt; 상자 1개 · 그림 1개</p>
    <div class="ocr-grid">
      <div class="ocr-col"><p class="label">붙여 넣은 캡처 · 그림 영역은 끌어서 고칩니다</p>
        <div class="ocr-img" id="ocr-img"><img src="${o.url}" alt="예시 캡처: ${esc(C.exam)} ${esc(C.school)} 국어 ${C.no}번 문항과 지문, 막대 그림">
          <div class="ocr-fig" data-testid="ocr-figure" style="left:${pct(b.x, CAP_W)};top:${pct(b.y, CAP_H)};width:${pct(b.w, CAP_W)};height:${pct(b.h, CAP_H)}">
            <span class="ocr-fig-label">그림 1</span>
            <button type="button" class="ocr-handle" data-testid="ocr-figure-handle" data-drag="size" aria-label="그림 영역 크기 고치기. 방향키로 넓히고 줄입니다"><span aria-hidden="true">◢</span></button>
            <button type="button" class="ocr-move" data-drag="move" aria-label="그림 영역 옮기기. 방향키로 옮깁니다"><span aria-hidden="true">✥</span></button>
          </div></div>
        <p class="hint">그림 영역 ${Math.round(b.w)}×${Math.round(b.h)} · 손잡이를 끌거나, 누른 뒤 방향키로 고칩니다.</p></div>
      <div class="ocr-col"><p class="label" id="ocr-text-l">인식한 글자 · 바로 고칠 수 있습니다</p>
        <div class="ocr-text" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="ocr-text-l" data-testid="ocr-text">${ocrTextHTML()}</div></div>
    </div>
    ${mode === 'bank' ? `<div class="row-flex"><label class="field-inline">학교 <select class="select" id="past-school">${D.rules.schools.map(s => `<option${s.name === C.school ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label><label class="field-inline">시험 <select class="select" id="past-exam"><option>${esc(C.exam)}</option><option>2026 1학기 기말(가상)</option></select></label></div>` : ''}
    <div class="row-flex"><button type="button" class="btn btn-primary" data-testid="ocr-add" data-act="ocr-add" data-mode="${mode}">${mode === 'bank' ? '기출 문항으로 등록' : '지문 목록에 추가'}</button><button type="button" class="btn btn-secondary" data-act="ocr-clear">인식 결과 닫기</button></div>
  </div>${kept}`;
}
function captureInputHTML(mode) {
  return `<div class="cap">
    <div class="paste-zone" data-testid="input-paste-zone" tabindex="0" role="button" aria-describedby="paste-hint-${mode}"><b>여기를 누르고 Ctrl+V</b><span id="paste-hint-${mode}">시험지 캡처를 붙여 넣습니다. ㉠·밑줄·&lt;보기&gt; 상자는 그대로 두고, 그림은 잘라 둡니다.</span></div>
    <div class="row-flex"><button type="button" class="btn btn-secondary" data-testid="input-copy-sample" data-act="copy-sample">예시 캡처 복사</button><span class="hint" id="copy-msg-${mode}" aria-live="polite"></span></div>
    <div id="ocr-slot">${ocrPanelHTML(mode)}</div></div>`;
}
function stepper(p, d, v) {
  return `<div class="count-cell"><label class="flabel" for="cnt-${p}-${d}">${d}</label><div class="stepper"><button type="button" data-act="step" data-target="cnt-${p}-${d}" data-step="-1" aria-label="${p} ${d} 한 문항 빼기">−</button><input id="cnt-${p}-${d}" type="number" min="0" max="9" inputmode="numeric" value="${v}" data-testid="set-count" data-passage="${p}" data-diff="${d}" data-k="count"><button type="button" data-act="step" data-target="cnt-${p}-${d}" data-step="1" aria-label="${p} ${d} 한 문항 더하기">+</button></div></div>`;
}
function vMake() {
  const mk = S.make;
  const list = S.passages.map(p => `<li class="row" data-testid="input-passage-item">
      <span class="tag">${p.example ? '예시' : esc(p.source)}</span>
      <div class="row-main"><span class="row-stem">${esc(p.title)}</span><span class="meta">${esc(p.kind)} · 그림 ${p.figures}개 · ${esc(p.source)}</span></div>
      <div class="row-side">${p.pending ? `<span class="pending-tag" data-testid="passage-pending">미팅 때 실제 생성</span> <button type="button" class="btn btn-secondary btn-sm" data-act="passage-remove" data-id="${p.id}">빼기</button>` : '<span class="meta">미리 만든 예시 세트 있음</span>'}</div></li>`).join('');
  const total = ['A', 'B'].reduce((a, p) => a + DIFFS.reduce((b, d) => b + (+mk.counts[p][d] || 0), 0), 0);
  const gen = M.gen;
  const steps = D.production.steps.filter(s => !s.human).map((s, i) => {
    const state = !gen ? 'wait' : i < gen.i ? 'done' : i === gen.i ? 'doing' : 'wait';
    return `<li data-testid="gen-step" data-state="${state}"${state === 'doing' ? ' aria-current="step"' : ''}${state === 'done' ? ' data-done' : ''}>${esc(s.name)}</li>`;
  }).join('');
  const pend = S.passages.filter(p => p.pending);
  return `<div class="desk"><article class="paper doc-paper">
    <header class="page-head"><h1>만들기</h1><p class="lead">시험 범위의 새 지문을 넣고 학교·학년·문항 수를 정합니다. 시제품은 예시 지문 A·B로 미리 만든 세트를 다시 불러오고, 새로 넣은 지문은 미팅 때 실제로 만들어 보여 드립니다.</p></header>
    <section class="doc-sec" aria-labelledby="mk1"><h2 id="mk1">① 넣은 지문 <span class="meta">${S.passages.length}개</span></h2><ul class="rows">${list}</ul></section>
    <div class="mk-two">
      <section class="doc-sec" aria-labelledby="mk2"><h2 id="mk2">② 글자로 넣기</h2>
        <label class="field"><span class="flabel">지문 글자</span><textarea class="textarea" data-testid="input-text" id="input-text" placeholder="지문을 붙여 넣으세요. 여러 개면 줄에 --- 만 써서 나눕니다."></textarea></label>
        <p class="hint">줄에 <b>---</b> 만 쓰면 지문이 나뉩니다. 세 개를 붙이면 목록에 세 개가 들어갑니다.</p>
        <button type="button" class="btn btn-primary" data-testid="input-text-add" data-act="text-add">목록에 넣기</button></section>
      <section class="doc-sec" aria-labelledby="mk3"><h2 id="mk3">③ 캡처로 넣기</h2>${captureInputHTML('make')}</section>
    </div>
    <section class="doc-sec" aria-labelledby="mk4"><h2 id="mk4">④ 학교 · 학년 · 문항 수</h2>
      <div class="row-flex"><label class="field-inline">학교 <select class="select" data-testid="set-school" data-k="make-school">${D.rules.schools.map(s => `<option${s.name === mk.school ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <label class="field-inline">학년 <select class="select" data-testid="set-grade" data-k="make-grade">${['1학년', '2학년', '3학년'].map(g => `<option${g === mk.grade ? ' selected' : ''}>${g}</option>`).join('')}</select></label></div>
      <div class="counts">${['A', 'B'].map(p => { const ps = D.passages.find(x => x.id === p); return `<div class="count-psg"><p class="flabel">지문 ${p} · ${esc(ps.title)}</p><div class="count-row">${DIFFS.map(d => stepper(p, d, mk.counts[p][d])).join('')}</div></div>`; }).join('')}
      ${pend.length ? `<p class="hint">새로 넣은 지문 ${pend.length}개는 미팅 때 실제 생성으로 보여 드리므로 이번 만들기에서 빠집니다.</p>` : ''}</div>
      <div class="row-flex total-row"><p>합계 <output class="ledger-num" data-testid="set-total" id="set-total">${total}</output>문항</p>
        <div class="count-cell"><label class="flabel" for="bank-mix">문제 은행 문항 섞기</label><div class="stepper"><button type="button" data-act="step" data-target="bank-mix" data-step="-1" aria-label="은행 문항 하나 빼기">−</button><input id="bank-mix" type="number" min="0" max="9" value="${mk.mix}" data-testid="set-bank-mix" data-k="mix"><button type="button" data-act="step" data-target="bank-mix" data-step="1" aria-label="은행 문항 하나 더하기">+</button></div></div>
        <p class="hint" id="est-cost">AI 사용료: 지문 3개·문항 15개 한 세트에 ${esc(PROP().perSet)} (<span class="prop-tag">지원서 기준 예상</span>)</p></div></section>
    <section class="doc-sec" aria-labelledby="mk5"><h2 id="mk5">⑤ 만들기</h2>
      <p class="hint">출제 계획(정답 위치 먼저) → 생성 → 정답을 모르는 다른 AI의 검증 → 다시 만들기 순서입니다. 시제품은 예시 세트의 기록을 차례로 보여 준 뒤 검수 화면으로 갑니다.</p>
      <button type="button" class="btn btn-primary btn-lg" data-testid="set-generate" data-act="generate"${gen ? ' aria-disabled="true"' : ''}>이 조건으로 만들기</button>
      <ol class="steps gen-steps" aria-live="polite">${steps}</ol></section>
  </article></div>`;
}

/* ───────── 검수 · 출력 ───────── */
function editFormHTML(it) {
  return `<div class="edit-form"><label class="field"><span class="flabel">발문</span><textarea class="textarea textarea-sm" id="ed-stem">${esc(plain(it.stem))}</textarea></label>
    ${it.choices.map((c, i) => `<label class="field field-row"><span class="flabel circ">${circ(i + 1)}</span><input class="input" type="text" id="ed-c${i + 1}" value="${esc(plain(c))}"></label>`).join('')}
    <label class="field"><span class="flabel">해설</span><textarea class="textarea textarea-sm" id="ed-exp">${esc(plain(it.explanation))}</textarea></label>
    <p class="hint">정답 위치 ${circ(it.answer)}는 출제 계획대로 둡니다. 정답을 바꾸려면 다시 만들기를 씁니다.</p>
    <div class="row-flex"><button type="button" class="btn btn-primary" data-testid="review-edit-save" data-act="edit-save" data-item="${it.id}">저장</button><button type="button" class="btn btn-secondary" data-act="edit-cancel">취소</button></div></div>`;
}
function excludePanelHTML(it) {
  return `<div class="reasons"><p class="flabel" id="rs-${it.id}">뺄 이유를 고르세요 (학교별 규칙에 쌓입니다)</p>
    <div class="row-flex" role="radiogroup" aria-labelledby="rs-${it.id}">${REASONS.map((r, i) => `<button type="button" class="chip-btn" role="radio" aria-checked="false" tabindex="${i ? -1 : 0}" data-testid="exclude-reason" data-reason="${r}" data-act="exclude-reason">${r}</button>`).join('')}</div>
    <div class="row-flex"><button type="button" class="btn btn-danger" data-act="exclude-confirm" data-item="${it.id}" aria-disabled="true" aria-describedby="ex-why-${it.id}">이 이유로 제외</button><button type="button" class="btn btn-secondary" data-act="exclude-cancel">취소</button><span class="why" id="ex-why-${it.id}">이유를 하나 고르면 켜집니다</span></div></div>`;
}
function statusHTML(it) {
  // 원장 확인 뒤 다른 사람이 고치면 「선생님 검토」로 돌아가고 「수정됨 · 원장 다시 확인」을 함께 적는다(RULES 8: 새 색 상태를 만들지 않는다)
  const L = { ai: 'AI 생성', teacher: '선생님 검토', owner: '원장 확인', excluded: '제외' };
  return `<span class="st" data-st="${it.st}" data-testid="review-status">${L[it.st]}${it.recheck ? ' · 수정됨 · 원장 다시 확인' : ''}</span>`;
}
function reviewCardHTML(it, no) {
  const pri = priorityOf(it), owner = isOwner();
  const p = passageOf(it.passage);
  const ev = it.evidence.map(sid => { const s = sentencesOf(p).find(x => x.id === sid); return s ? plain(s.text) : (p.figure ? p.figure.caption : ''); }).join(' ');
  const editing = M.editing === it.id, excluding = M.excluding === it.id;
  const lastEdit = it.edits[it.edits.length - 1];
  const rg = it.regenHist[it.regenHist.length - 1];
  const reqs = it.requests || [];
  const fromQueue = M.openedFrom === it.id;
  return `<li class="rcard" data-st="${it.st}"${it.recheck ? ' data-recheck' : ''} data-testid="review-item" data-item="${it.id}" id="card-${it.id}" tabindex="-1" aria-labelledby="card-h-${it.id}">
    <div class="item-top"><div class="row-flex"><span class="item-no num" data-testid="item-no" id="card-h-${it.id}">${no}</span>${statusHTML(it)}<span class="tag">지문 ${esc(it.passage)}</span><span class="tag">${esc(it.type)}</span><span class="tag">난이도 ${esc(it.diff)}</span>${pri.map(t => `<span class="tag tag-pri">▲ ${t}</span>`).join('')}</div>
      <label class="check"><input type="checkbox" data-k="bulk" data-id="${it.id}"${M.bulk.has(it.id) ? ' checked' : ''}><span>고르기</span></label></div>
    ${fromQueue ? `<p class="from-queue"><span>원장 승인함에서 열었습니다.</span> <button type="button" class="linkbtn" data-act="back-to-queue" data-item="${it.id}">승인함 목록으로 돌아가기</button></p>` : ''}
    <p class="item-stem">${inline(it.stem)}${it.points === 3 ? ' [3점]' : ''}</p>
    ${it.bogi ? bogiHTML(it.bogi) : ''}
    <ol class="mini-ch">${it.choices.map((c, i) => `<li${i + 1 === it.answer ? ' class="ok"' : ''}><span class="circ">${circ(i + 1)}</span> ${inline(c)}${i + 1 === it.answer ? ' <span class="ans-mark">◀ 정답</span>' : ''}</li>`).join('')}</ol>
    <p class="quote"><span class="note-k">근거</span> ${esc(ev)}</p>
    ${reqs.length ? `<div class="reqs"><p class="label">원장님께 남긴 요청</p><ul class="hist">${reqs.map(q => `<li>${esc(q.who)} · ${esc(q.at)} · ${esc(q.text)}${q.done ? ` · 처리됨(${esc(q.done)})` : ''}</li>`).join('')}</ul></div>` : ''}
    ${lastEdit ? `<details class="fold"><summary>사람이 고친 곳 · ${esc(lastEdit.who)} · ${esc(lastEdit.at)}${lastEdit.scenario ? ' · 가상 시나리오' : ''}</summary>${diffPanes(lastEdit.before, lastEdit.after, lastEdit.beforeMark, lastEdit.afterMark, `${lastEdit.who} · ${lastEdit.at}`, lastEdit.reason)}</details>` : ''}
    ${it.regen ? `<details class="fold"><summary>다시 만든 전후 · 처음 판은 정답이 둘(${it.regen.solved.map(circ).join('·')})</summary>${wholeDiffHTML(regenBefore(it), it, [it.regen.beforeChoice], ['처음 판 (문항 전체)', `다시 쓴 판 · Claude · ${it.regen.at}`], it.regen.critique)}</details>` : ''}
    ${rg ? `<details class="fold"><summary>다시 만든 전후 · ${esc(rg.who)} · ${esc(rg.at)}</summary>${wholeDiffHTML(rg.before, it, [1, 2, 3, 4, 5], ['바꾸기 전 문항 (전체)', '예비 문항 (전체)'], rg.note)}</details>` : ''}
    <details class="fold"><summary>해설 · Claude가 직접 풀어 본 기록</summary><p class="solution">${inline(it.explanation)}</p>${verifyLogHTML(it, false)}</details>
    <details class="fold"><summary>이 문항 기록 ${it.logs.length}줄</summary><ul class="hist" data-testid="item-log">${it.logs.map(l => `<li>${esc(l.who)} · <span class="num">${esc(l.at)}</span> · ${esc(l.what)}</li>`).join('')}</ul></details>
    ${editing ? editFormHTML(it) : ''}${excluding ? excludePanelHTML(it) : ''}
    ${M.requesting === it.id ? `<div class="edit-form"><label class="field"><span class="flabel">원장님께 남길 요청</span><input class="input" type="text" id="req-text" value="" placeholder="예: 3번 선지가 학교 방식과 다른지 봐 주세요"></label><div class="row-flex"><button type="button" class="btn btn-primary" data-act="request-save" data-item="${it.id}">요청 남기기</button><button type="button" class="btn btn-secondary" data-act="request-cancel">취소</button></div></div>` : ''}
    <div class="actions">
      <button type="button" class="btn btn-secondary" data-testid="review-approve" data-act="approve" data-item="${it.id}">검토 완료</button>
      <button type="button" class="btn btn-secondary" data-testid="review-edit" data-act="edit" data-item="${it.id}">수정</button>
      <button type="button" class="btn btn-secondary" data-testid="review-regen" data-act="regen" data-item="${it.id}">다시 만들기</button>
      <button type="button" class="btn btn-secondary" data-testid="review-exclude" data-act="exclude" data-item="${it.id}">제외…</button>
      ${owner ? '' : `<button type="button" class="btn btn-secondary" data-testid="review-request" data-act="request" data-item="${it.id}">원장님께 요청</button>`}
      <button type="button" class="btn ${owner ? 'btn-primary' : 'btn-secondary'}" data-testid="review-owner-approve" data-act="owner-approve" data-item="${it.id}"${owner && it.st !== 'owner' ? '' : ' aria-disabled="true"'} aria-describedby="owner-why">${it.st === 'owner' ? '원장 확인함 ✓' : '원장 확인'}</button>
    </div></li>`;
}
function vReview() {
  const items = liveItems(), owner = isOwner(), h = S.review.header;
  const cards = items.map((it, i) => reviewCardHTML(it, i + 1)).join('');
  const ex = S.review.excluded.map(x => `<li class="row" data-testid="excluded-item">${stChip('excluded')}<div class="row-main"><span class="row-stem">${inline(x.item.stem)}</span><span class="meta">이유: ${esc(x.reason)} · ${esc(x.who)} · ${esc(x.at)}</span></div><button type="button" class="btn btn-secondary" data-testid="review-restore" data-act="restore" data-item="${x.item.id}">되살리기</button></li>`).join('');
  const pend = pendingSet();
  const whyTx = owner ? (pend ? '원장님 · 문항마다 「원장 확인」을 누르거나, 원장 승인함에서 먼저 볼 문항을 하나씩 확인한 뒤 나머지를 한꺼번에 확인합니다.' : '원장님 · 이 세트는 모두 확인했습니다.') : `「원장 확인」은 원장님만 누를 수 있습니다 · 지금 사용자: ${user().label}`;
  return `<div class="desk"><article class="paper doc-paper review-paper">
    <header class="page-head"><h1>검수·출력</h1>
      <p class="lead">${esc(h.school)} ${esc(h.grade)} · ${esc(D.meta.title)} · 지문 2개</p>
      <div class="row-flex">${pend ? pendingBadge() : stChip('owner')}<span class="meta">남은 문항 ${items.length} · 뺀 문항 ${S.review.excluded.length}</span><span class="meta">${esc(D.meta.label)}</span></div>
      ${M.genNotice ? `<p class="alert alert-info"><span class="ico" aria-hidden="true">ⓘ</span><span>예시 지문 A·B로 미리 만든 세트를 다시 불러왔습니다. 요청한 문항 수와 관계없이 예시 ${D.items.length}문항을 보여 드립니다.</span></p>` : ''}
    </header>
    <div class="rv-top">${distHTML(items, '정답 분포 · 빼면 바로 바뀝니다')}
      <div class="legend-states"><p class="label">문항 상태</p><div class="row-flex">${stChip('ai')}${stChip('teacher')}${stChip('owner')}${stChip('excluded')}${pendingBadge(false)}</div></div></div>
    <section class="pdf-panel" aria-labelledby="pdf-h"><h2 id="pdf-h">시험지 머리글과 출력</h2>
      <div class="pdf-fields">
        <label class="field"><span class="flabel">학원명</span><input class="input" type="text" data-testid="pdf-academy" data-k="hdr" data-f="academy" value="${esc(h.academy)}"></label>
        <label class="field"><span class="flabel">학교</span><input class="input" type="text" data-testid="pdf-school" data-k="hdr" data-f="school" value="${esc(h.school)}"></label>
        <label class="field"><span class="flabel">학년</span><input class="input" type="text" data-testid="pdf-grade" data-k="hdr" data-f="grade" value="${esc(h.grade)}"></label>
        <label class="field"><span class="flabel">과목</span><input class="input" type="text" data-testid="pdf-subject" data-k="hdr" data-f="subject" value="${esc(h.subject)}"></label>
      </div>
      <div class="row-flex"><button type="button" class="btn btn-primary" data-testid="pdf-print" data-act="review-print">시험지 PDF 인쇄</button><button type="button" class="btn btn-secondary" data-testid="review-save-bank" data-act="save-bank">문제 은행에 저장</button>
      <span class="hint">원장 확인 전이어도 누구나 인쇄할 수 있습니다. 「원장 확인 전」은 인쇄물에 나오지 않고, 뺀 문항은 빠진 채 번호가 다시 매겨집니다. A4 2쪽에 다 들어가지 않으면 인쇄 전에 알려 드립니다.</span></div></section>
    <p class="why owner-why" id="owner-why">${esc(whyTx)}</p>
    <div class="bulkbar"><span><b class="num" id="bulk-n">${M.bulk.size}</b>문항 고름</span><div class="row-flex"><button type="button" class="btn btn-secondary" data-act="bulk-approve"${M.bulk.size ? '' : ' aria-disabled="true"'}>고른 문항 검토 완료</button><button type="button" class="btn btn-secondary" data-act="bulk-clear">고르기 풀기</button></div></div>
    <ol class="cards">${cards}</ol>
    <section class="doc-sec" aria-labelledby="ex-h"><h2 id="ex-h">뺀 문항 <span class="meta">${S.review.excluded.length}개</span></h2>${ex ? `<ul class="rows">${ex}</ul>` : '<p class="hint">아직 뺀 문항이 없습니다. 「제외…」를 누르면 이유를 고른 뒤 뺍니다.</p>'}</section>
  </article></div>`;
}

/* ───────── 원장 승인함 (띠의 버튼 + 서랍) ───────── */
function renderDrawer() {
  const dr = $('#drawer'), tab = $('#side-tab');
  const pend = pendingSet();
  $('#side-count').textContent = pend ? '1' : '0';
  tab.setAttribute('aria-expanded', String(M.drawer));
  document.body.classList.toggle('drawer-open', M.drawer);
  dr.hidden = !M.drawer;
  if (!M.drawer) { dr.innerHTML = ''; return; }
  placeDrawer();
  const owner = isOwner(), pri = priorityItems(), rest = restItems();
  const nDone = pri.filter(decided).length;
  const items = liveItems();
  const unseenAI = rest.filter(i => i.st === 'ai').length;
  const blockedRest = !owner || !allDecided() || !rest.length || !pend;
  const blockedSet = !owner || !allDecided() || !pend;
  const why = !owner ? `원장님만 누를 수 있습니다 · 지금 사용자: ${user().label}` : !allDecided() ? `먼저 볼 문항 ${pri.length}개를 하나씩 열어 「원장 확인」하거나 빼야 켜집니다. 열어 보기만으로는 켜지지 않습니다 (${nDone} / ${pri.length})` : !pend ? '이 세트는 모두 확인했습니다' : `먼저 볼 문항 ${pri.length}개를 모두 확인했습니다`;
  const rows = pri.map(it => { const no = items.indexOf(it) + 1; const s = S.review.seen.includes(it.id); return `<li class="qrow" data-testid="owner-priority-item" data-item="${it.id}"${s ? ' data-seen' : ''}${decided(it) ? ' data-decided' : ''}><span class="item-no num">${no}</span><div class="row-main"><span class="row-stem">${esc(plain(it.stem))}</span>${priorityOf(it).map(t => `<span class="tag tag-pri">▲ ${t}</span>`).join('')}${statusHTML(it).replace(' data-testid="review-status"', '')}</div><button type="button" class="btn btn-secondary" data-act="open-priority" data-item="${it.id}" id="qopen-${it.id}">${decided(it) ? '다시 보기' : s ? '다시 열기' : '열어 보기'}</button></li>`; }).join('');
  dr.innerHTML = `<div class="drawer-head"><h2 id="drawer-title" tabindex="-1">원장 승인함</h2><button type="button" class="btn btn-secondary" data-act="drawer-close">닫기</button></div>
    <div class="queue" data-testid="owner-queue">
      <p class="q-count"><b>확인 기다리는 세트 <span class="num">${pend ? 1 : 0}</span>개</b></p>
      ${!owner ? `<p class="hint">지금 사용자는 ${esc(user().label)}입니다. <button type="button" class="linkbtn" data-act="enter-owner">원장님으로 바꿔서 확인하기</button></p>` : ''}
      ${pend ? `<div class="qset"><p><b>${esc(S.review.header.school)} ${esc(S.review.header.grade)} · ${esc(D.meta.title)}</b></p><p class="meta">${items.length}문항 · 선생님 검토 ${items.filter(i => i.st === 'teacher').length} · 원장 확인 ${items.filter(i => i.st === 'owner').length}</p>${pendingBadge()}</div>
      <p class="label">먼저 볼 문항 — 다시 만든 · 풀어 보니 답이 둘이었던 · 고친 · 요청이 있는 문항 (${nDone}/${pri.length} 확인)</p>
      <ol class="q-list">${rows}</ol>
      <div class="q-actions">
        <button type="button" class="btn btn-secondary btn-wide" data-testid="owner-approve-rest" data-act="approve-rest"${blockedRest ? ' aria-disabled="true"' : ''} aria-describedby="q-why q-rest">나머지 ${rest.length}문항 한꺼번에 확인</button>
        <p class="hint" id="q-rest">${unseenAI ? `▲ 이 중 선생님 검토를 거치지 않은 AI 생성 문항 ${unseenAI}개 포함` : '나머지는 모두 선생님 검토를 거쳤습니다'}</p>
        <button type="button" class="btn btn-primary btn-wide" data-testid="review-owner-approve" data-act="approve-set"${blockedSet ? ' aria-disabled="true"' : ''} aria-describedby="q-why">세트 전체 원장 확인</button>
        <p class="why" id="q-why">${esc(why)}</p></div>` : '<p class="state">확인 기다리는 세트가 없습니다. 모두 확인했습니다.</p>'}
      ${location.hash.indexOf('review') < 0 ? '<p><a class="linkbtn" href="#/review">검수 화면에서 문항 카드 보기</a></p>' : ''}
    </div>`;
}
/* 서랍은 위쪽 막대 · 둘러보기 아래에서 시작한다(위쪽 막대를 밀거나 덮지 않는다) */
function placeDrawer() {
  const tb = $('.tourbar'); const bh = $('.demo-banner').getBoundingClientRect().bottom;
  const top = Math.max(bh, tb ? tb.getBoundingClientRect().bottom : bh);
  document.documentElement.style.setProperty('--drawer-top', `${Math.round(top)}px`);
}

/* ───────── 문제 은행 ───────── */
function bankRowHTML(b) {
  const p = passageOf(b.passage);
  const pend = b.kind === '변형' && b.st !== 'owner';
  const editing = M.bankEdit === b.id;
  return `<li class="brow" data-testid="bank-item" data-item="${b.id}">
    <label class="check"><input type="checkbox" data-testid="bank-select" data-k="sel" data-id="${b.id}"${M.sel.has(b.id) ? ' checked' : ''}><span class="vh">고르기</span></label>
    <div class="brow-main"><p class="row-stem">${inline(b.stem)}</p>
      <p class="row-flex btags"><span class="tag tag-kind">${esc(b.kind)}</span><span class="tag">${esc(b.school)}</span><span class="tag">${esc(b.grade)}</span><span class="tag">${esc(b.exam)}</span><span class="tag">난이도 ${esc(b.diff)}</span><span class="tag">${esc(b.type)}</span><span class="meta">지문: ${esc(p ? p.title : b.passage)} · 만든 사람 ${esc(b.author)}</span>${pend ? pendingBadge() : b.kind === '변형' ? stChip('owner') : ''}</p>
      <ul class="hist">${b.history.map(h => `<li data-testid="bank-history">${esc(h.who)} · <span class="num">${esc(h.at)}</span> · ${esc(h.what)}</li>`).join('')}</ul>
      ${editing ? `<div class="edit-form"><label class="field"><span class="flabel">발문</span><textarea class="textarea textarea-sm" id="bed-stem">${esc(plain(b.stem))}</textarea></label><label class="field"><span class="flabel">해설</span><textarea class="textarea textarea-sm" id="bed-exp">${esc(plain(b.explanation))}</textarea></label><div class="row-flex"><button type="button" class="btn btn-primary" data-act="bank-edit-save" data-id="${b.id}">저장</button><button type="button" class="btn btn-secondary" data-act="bank-edit-cancel">취소</button></div></div>` : ''}
    </div>
    <button type="button" class="btn btn-secondary" data-testid="bank-edit" data-act="bank-edit" data-id="${b.id}">고치기</button></li>`;
}
function vBank() {
  const f = M.filter;
  const types = [...new Set(S.bank.map(b => b.type))];
  const shown = S.bank.filter(b => (!f.school || b.school === f.school) && (!f.grade || b.grade === f.grade) && (!f.diff || b.diff === f.diff) && (!f.type || b.type === f.type) && (!f.kind || b.kind === f.kind) && (!f.owner || !(b.kind === '변형' && b.st !== 'owner')));
  const sel = (tid, k, label, opts) => `<label class="field"><span class="flabel">${label}</span><select class="select" data-testid="${tid}" data-k="filter" data-f="${k}"><option value="">전체</option>${opts.map(o => `<option${f[k] === o ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
  return `<div class="desk"><article class="paper doc-paper">
    <header class="page-head"><h1>문제 은행</h1><p class="lead">선생님 6명이 만든 변형 문항과 원장님 기출을 함께 쌓습니다. 누가 언제 고쳤는지 한 줄씩 남습니다.</p></header>
    <div class="filters">${sel('bank-filter-school', 'school', '학교', D.rules.schools.map(s => s.name))}${sel('bank-filter-grade', 'grade', '학년', ['1학년', '2학년', '3학년'])}${sel('bank-filter-diff', 'diff', '난이도', DIFFS)}${sel('bank-filter-type', 'type', '유형', types)}${sel('bank-filter-kind', 'kind', '구분', ['변형', '기출'])}
      <label class="check owner-filter"><input type="checkbox" data-testid="bank-filter-owner" data-k="filter-owner"${f.owner ? ' checked' : ''}><span>원장 확인을 거친 문항만 (기출 포함)</span></label></div>
    <div class="bulkbar"><span><b class="num">${shown.length}</b>문항 · 고른 문항 <b class="num" id="sel-n">${M.sel.size}</b>개</span><div class="row-flex"><button type="button" class="btn btn-primary" data-testid="bank-print" data-act="bank-print"${M.sel.size ? '' : ' aria-disabled="true"'}>고른 문항 PDF로 묶기</button><button type="button" class="btn btn-secondary" data-testid="bank-add-past" data-act="add-past" aria-expanded="${M.bankAdd}">기출 넣기 (캡처)</button></div></div>
    ${M.bankAdd ? `<section class="doc-sec add-past" aria-labelledby="ap-h"><h2 id="ap-h">기출 넣기 · 시험지 캡처에서 문항을 읽어 학교·시험 태그와 함께 등록</h2>${captureInputHTML('bank')}</section>` : ''}
    <ul class="bank-list">${shown.map(bankRowHTML).join('') || '<li class="state">조건에 맞는 문항이 없습니다.</li>'}</ul>
  </article></div>`;
}

/* ───────── 학교별 규칙 ───────── */
function reasonCounts(school) { const c = {}; S.reasons.filter(r => r.school === school).forEach(r => { c[r.reason] = (c[r.reason] || 0) + 1; }); return c; }
function vRules() {
  const school = M.rulesSchool || D.meta.school;
  const sd = D.rules.schools.find(s => s.name === school), R = S.rules[school], owner = isOwner();
  const d = R.draft, st = stats();
  const counts = reasonCounts(school);
  const sugg = Object.entries(counts).filter(([r, n]) => n >= 3 && !R.applied.includes(r));
  const why = owner ? '원장님 · 누르면 바로 반영됩니다' : `원장님만 누를 수 있습니다 · 지금 사용자: ${user().label}`;
  const exams = sd.exams.map(e => `<li data-testid="rules-source-exam" data-old-curriculum="${e.old ? 'true' : 'false'}">${esc(e.name)} · ${e.items}문항${e.old ? ' <span class="tag tag-old">옛 교육과정</span> <span class="meta">교과서가 바뀌기 전 시험이라 발문·선지 방식만 참고</span>' : ''}</li>`).join('');
  const field = (k, label) => M.ruleEdit ? `<div class="rule-row"><dt><label for="rule-${k}">${label}</label></dt><dd><textarea class="textarea textarea-sm" id="rule-${k}">${esc(d[k])}</textarea></dd></div>` : `<div class="rule-row"><dt>${label}</dt><dd>${inline(d[k])}</dd></div>`;
  const reasonRows = REASONS.map(r => `<tr${(counts[r] || 0) >= 3 ? ' class="is-key"' : ''}><td>${esc(r)}</td><td class="num">${counts[r] || 0}</td></tr>`).join('');
  const recent = S.reasons.filter(r => r.school === school).slice(-6).reverse().map(r => `<li>${esc(r.reason)} · ${inline(r.stem || '')} <span class="meta">${esc(r.who)} · ${esc(r.at)}${r.from ? ` · ${esc(r.from)}` : ''}</span></li>`).join('');
  const isSet = school === D.meta.school;
  return `<div class="desk"><article class="paper doc-paper">
    <header class="page-head"><h1>학교별 출제 규칙</h1><p class="lead">원장님이 가진 학교별 기출에서 뽑은 규칙 초안입니다. 원장님이 고치고 승인하면 그때부터 그 규칙대로 만듭니다. 학교와 기출은 모두 가상입니다.</p></header>
    <label class="field-inline">학교 <select class="select" data-testid="rules-school" data-k="rules-school">${D.rules.schools.map(s => `<option${s.name === school ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
    <section class="doc-sec rules-draft" data-testid="rules-draft" aria-labelledby="rd-h"><h2 id="rd-h">${esc(school)} 규칙 초안</h2>
      <dl class="rule-list">${field('types', '유형 분포')}${field('stem', '발문 형식')}${field('distractor', '오답 선지 만드는 방식')}${field('bogi', '&lt;보기&gt; 비율')}
      ${R.extra.map(x => `<div class="rule-row is-new"><dt>반영한 규칙</dt><dd>${inline(x.text)} <span class="meta">${esc(x.who)} · ${esc(x.at)} 반영</span></dd></div>`).join('')}</dl>
      <h3 class="sub-h">근거 기출 시험 ${sd.exams.length}회</h3><ul class="exam-list">${exams}</ul>
      <p class="meta">${R.approved ? `원장 승인 · ${esc(R.approved.at)}` : '원장 승인 전'}${R.edited ? ` · 고친 사람 ${esc(R.edited.who)} · ${esc(R.edited.at)}` : ''}</p>
      <div class="row-flex">${M.ruleEdit ? '<button type="button" class="btn btn-primary" data-act="rules-save">고친 내용 저장</button><button type="button" class="btn btn-secondary" data-act="rules-cancel">취소</button>' : '<button type="button" class="btn btn-secondary" data-testid="rules-edit" data-act="rules-edit">고치기</button>'}
        <button type="button" class="btn btn-primary" data-testid="rules-approve" data-act="rules-approve"${owner ? '' : ' aria-disabled="true"'} aria-describedby="rules-why">원장 승인</button><span class="why" id="rules-why">${esc(why)}</span></div></section>
    <section class="doc-sec" data-testid="rules-reasons" aria-labelledby="rr-h"><h2 id="rr-h">검수에서 쌓인 제외 이유</h2>
      <p class="hint">같은 학교에서 같은 이유가 3번 쌓이면 규칙 바꾸기를 제안합니다. 예시 세트와 지난 세트(예시) 기록이 들어 있습니다.</p>
      <table class="ledger reasons-table"><caption class="vh">이유별 횟수</caption><colgroup><col><col class="c-s"></colgroup><thead><tr><th scope="col">이유</th><th scope="col">횟수</th></tr></thead><tbody>${reasonRows}</tbody></table>
      <ul class="hist">${recent}</ul></section>
    ${sugg.map(([r, n]) => `<div class="alert alert-warning sugg" data-testid="rules-suggestion" role="status"><span class="ico" aria-hidden="true">▲</span><div><b>규칙 바꾸기 제안 · 「${esc(r)}」 ${n}번</b><p>${esc(D.rules.suggestions[r])}</p><p><b>원장님이 반영을 눌러야 바뀝니다.</b> 원장님 모르게 규칙이 바뀌지 않습니다.</p>
      <div class="row-flex"><button type="button" class="btn btn-primary" data-testid="rules-apply" data-act="rules-apply" data-reason="${esc(r)}"${owner ? '' : ' aria-disabled="true"'} aria-describedby="apply-why-${REASONS.indexOf(r)}">반영</button><span class="why" id="apply-why-${REASONS.indexOf(r)}">${esc(why)}</span></div></div></div>`).join('')}
    <section class="doc-sec" aria-labelledby="ad-h"><h2 id="ad-h">수정 없이 채택한 비율</h2>
      <p data-testid="rules-adopt-rate" class="adopt"><span class="ledger-num">목표 ${esc(PROP().adoptTarget)} 이상</span> <span><span class="prop-tag">지원서 기준 예상</span> · ${isSet ? '이 예시 세트로는 재지 않았습니다(검수 표시가 가상 시나리오라서).' : '아직 이 학교로 만든 세트가 없습니다.'} ${esc(PROP().adoptNote)}.</span></p>
      <p class="hint">지원서 2번: 시범 운영 2주 동안 학교별로 이 비율을 보여 드리고 품질을 판단합니다.</p></section>
  </article></div>`;
}

/* ───────── 수업 자료 ───────── */
function matContent(pid, mode) {
  const p = D.passages.find(x => x.id === pid), m = D.materials[pid];
  const title = p.author ? `${p.author}, 「${p.title}」` : `${p.title}`;
  if (mode === 'teacher') {
    const t = m.teacher;
    return { title, sections: [['해설', [t.summary]], ['핵심 개념', t.concepts], ['예상 질문', t.questions]] };
  }
  const s = m.student;
  return { title, sections: [['빈칸 채우기', s.blanks.map(b => b.text)], ['확인 문제', s.checks]], answers: s.blanks.map(b => b.answer) };
}
function vMaterial() {
  const { p, mode } = M.mat;
  const c = matContent(p, mode), ps = D.passages.find(x => x.id === p);
  const body = c.sections.map(([h, lines]) => `<section class="mat-sec"><h3>${esc(h)}</h3>${lines.length > 1 || h !== '해설' ? `<ol>${lines.map(l => `<li>${inline(l)}</li>`).join('')}</ol>` : `<p>${inline(lines[0])}</p>`}</section>`).join('');
  return `<div class="desk"><article class="paper doc-paper">
    <header class="page-head no-print"><h1>수업 자료</h1><p class="lead">지문을 고르면 교사용(해설·핵심 개념·예상 질문)과 학생용(빈칸·확인 문제) 학습지를 PDF와 워드(.docx)로 뽑습니다.</p></header>
    <div class="mat-tools no-print">
      <label class="field-inline">지문 <select class="select" data-testid="mat-passage" data-k="mat-passage">${D.passages.map(x => `<option value="${x.id}"${x.id === p ? ' selected' : ''}>${esc(x.listLabel)}</option>`).join('')}</select></label>
      <div class="seg" role="group" aria-label="학습지 종류"><button type="button" class="seg-btn" data-testid="mat-teacher" data-act="mat-mode" data-mode="teacher" aria-pressed="${mode === 'teacher'}">교사용</button><button type="button" class="seg-btn" data-testid="mat-student" data-act="mat-mode" data-mode="student" aria-pressed="${mode === 'student'}">학생용</button></div>
      <div class="row-flex"><button type="button" class="btn btn-primary" data-testid="mat-pdf" data-act="mat-pdf">PDF로 인쇄</button><button type="button" class="btn btn-secondary" data-testid="mat-docx" data-act="mat-docx">워드(.docx) 받기</button></div>
    </div>
    <div class="mat-paper" data-testid="mat-preview">
      <div class="mat-head"><span>${esc(D.meta.academy)}</span><span>${esc(D.meta.school)} ${esc(D.meta.grade)}</span><span>${mode === 'teacher' ? '교사용' : '학생용'} 학습지</span><span>이름: ________</span></div>
      <h2 class="mat-title">${esc(c.title)} · ${mode === 'teacher' ? '교사용' : '학생용'} 학습지</h2>
      <p class="mat-src">${esc(ps.paragraphs ? ps.source : `${ps.published} · 저작권 보호기간이 끝난 작품`)}</p>
      ${body}
      ${mode === 'student' ? '' : ''}
    </div>
  </article></div>`;
}
/* 최소 OOXML(.docx) — 외부 라이브러리 없이 zip(저장 방식) */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files) {
  const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
  files.forEach(([name, text]) => {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nb.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), nb, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), nb);
    off += 30 + nb.length + data.length;
  });
  const csize = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
function docx(pid, mode) {
  const c = matContent(pid, mode);
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const run = (t, b, sz) => `<w:r><w:rPr><w:rFonts w:ascii="Batang" w:hAnsi="Batang" w:eastAsia="바탕"/>${b ? '<w:b/>' : ''}<w:sz w:val="${sz || 22}"/></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
  const para = (t, b, sz) => `<w:p>${run(t, b, sz)}</w:p>`;
  let body = para(`${D.meta.academy} · ${D.meta.school} ${D.meta.grade} · ${mode === 'teacher' ? '교사용' : '학생용'} 학습지 · 이름: ________`, false, 18);
  body += para(`${c.title} · ${mode === 'teacher' ? '교사용' : '학생용'} 학습지`, true, 32);
  c.sections.forEach(([h, lines]) => { body += para(h, true, 26); lines.forEach((l, i) => { body += para(`${lines.length > 1 || h !== '해설' ? `${i + 1}. ` : ''}${plain(l)}`); }); });
  if (c.answers) body += para(`빈칸 정답(선생님 확인용): ${c.answers.join(' / ')}`, false, 18);
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  return zip([['[Content_Types].xml', ct], ['_rels/.rels', rels], ['word/document.xml', doc]]);
}

/* ───────── 렌더 ───────── */
const VIEWS = { solve: vSolve, print: vPrint, process: vProcess, make: vMake, review: vReview, bank: vBank, rules: vRules, material: vMaterial };
function route() { const r = location.hash.replace(/^#\/?/, '').split(/[?/]/)[0]; return ROUTES.includes(r) ? r : 'solve'; }
function render() {
  const r = route();
  document.body.dataset.route = r;
  $$('[data-route-link]').forEach(a => { if (a.dataset.routeLink === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const step = { solve: '1', print: '2', process: '3', rules: '4' }[r];
  $$('[data-testid="tour-step"]').forEach(a => { if (a.dataset.step === step) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
  $('#view').innerHTML = VIEWS[r]();
  if (r === 'solve') applySolve();
  if (r === 'print') printLayout();
  renderDrawer();
  const sw = $('#user-switch'); sw.value = S.user;
  measureBars();
}
/* 고정 머리줄(띠 + 풀어 보기 막대) 높이를 scroll-padding에 넣어 포커스가 가려지지 않게 한다(RULES 17) */
function measureBars() {
  const sb = $('#solvebar');
  const h = sb && getComputedStyle(sb).position === 'sticky' ? sb.getBoundingClientRect().height : 0;
  document.documentElement.style.setProperty('--solvebar-h', `${Math.round(h)}px`);
}
function rerender() {
  const a = document.activeElement;
  const key = a && a !== document.body ? (a.id ? `#${a.id}` : a.dataset.testid ? `[data-testid="${a.dataset.testid}"]${a.dataset.item ? `[data-item="${a.dataset.item}"]` : ''}${a.dataset.id ? `[data-id="${a.dataset.id}"]` : ''}${a.dataset.reason ? `[data-reason="${a.dataset.reason}"]` : ''}` : a.dataset.act ? `[data-act="${a.dataset.act}"]${a.dataset.item ? `[data-item="${a.dataset.item}"]` : ''}${a.dataset.id ? `[data-id="${a.dataset.id}"]` : ''}` : null) : null;
  const y = scrollY;
  render();
  scrollTo(0, y);
  if (key) { const el = document.querySelector(key); if (el) el.focus({ preventScroll: true }); }
}
function toast(msg, undo) {
  const box = $('#toasts');
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('data-surface', 'dark');
  t.innerHTML = `<p>${esc(msg)}</p>${undo ? '<button type="button" class="btn btn-inverse">되돌리기</button>' : ''}<button type="button" class="btn btn-inverse" aria-label="알림 닫기">닫기</button>`;
  const setH = () => document.documentElement.style.setProperty('--toast-h', `${Math.round(box.getBoundingClientRect().height ? innerHeight - box.getBoundingClientRect().top : 0)}px`);
  const close = () => { t.remove(); setH(); };
  const bs = $$('button', t); if (undo) bs[0].addEventListener('click', () => { undo(); close(); });
  bs[bs.length - 1].addEventListener('click', close);
  box.innerHTML = ''; box.appendChild(t); setH(); // 토스트가 포커스를 가리지 않게 scroll-padding-bottom
  setTimeout(close, 6000);
}

/* ───────── 동작 ───────── */
function findLive(id) { return S.review.items.find(i => i.id === id); }
function logItem(it, what) { (it.logs = it.logs || []).push({ who: whoLabel(), at: now(), what }); }
function syncBankStatus() {
  S.review.items.forEach(it => { S.bank.filter(b => b.origin === (it.origin || it.id)).forEach(b => { if (b.st !== it.st && (it.st === 'owner' || b.st === 'owner')) { b.st = it.st; b.history.push({ who: whoLabel(), at: now(), what: it.st === 'owner' ? '원장 확인' : it.recheck ? '수정됨 · 원장 다시 확인' : '원장 확인 되돌림' }); } }); });
}
function setOwnerStatus(ids, label = '원장 확인') {
  const before = S.review.items.map(i => [i.id, i.st, i.recheck, (i.requests || []).map(q => q.done)]);
  ids.forEach(id => { const it = findLive(id); if (!it) return; it.st = 'owner'; it.recheck = false; (it.requests || []).forEach(q => { if (!q.done) q.done = `원장 · ${now()}`; }); logItem(it, label); });
  syncBankStatus(); save(); rerender();
  toast(`${ids.length}문항을 원장 확인했습니다.`, () => { before.forEach(([id, st, rc, dn]) => { const it = findLive(id); if (!it) return; it.st = st; it.recheck = rc; (it.requests || []).forEach((q, k) => { q.done = dn[k]; }); logItem(it, '원장 확인 되돌림'); }); syncBankStatus(); save(); rerender(); });
}
/* 원장 확인 뒤 다른 사람이 고치면 상태를 되돌린다 */
function markChanged(it, what) {
  logItem(it, what);
  if (isOwner()) return; // 원장이 직접 고친 것은 원장 확인 그대로
  if (it.st === 'owner') { it.st = 'teacher'; it.recheck = true; logItem(it, '수정됨 · 원장 다시 확인'); }
  else it.st = 'teacher';
  S.review.seen = S.review.seen.filter(x => x !== it.id);
}
function regenItem(it) {
  const used = S.review.reservesUsed;
  const pool = D.reserves.filter(r => !used.includes(r.id) && r.passage === it.passage);
  const pick = pool.find(r => r.answer === it.answer) || pool[0];
  if (!pick) { toast('예비 문항을 다 썼습니다. 실제 시스템에서는 이 자리에서 새로 만들고 다시 검증합니다.'); return; }
  used.push(pick.id);
  const idx = S.review.items.indexOf(it);
  const n = reviewItem(pick, it.slot);
  n.id = `${pick.id}`; n.st = 'ai'; n.flags = { regen: true, disagree: false, edited: false }; n.plan = it.plan;
  n.regenHist = [{ who: whoLabel(), at: now(), before: { stem: it.stem, bogi: it.bogi, choices: it.choices.slice() }, note: `예시 데이터에 미리 만들어 둔 예비 문항으로 바꿨습니다(정답 위치 ${circ(it.answer)}${pick.answer === it.answer ? ' 유지' : ` → ${circ(pick.answer)}`}). Claude가 직접 풀어 본 기록이 함께 붙습니다. 실제 시스템은 이 자리에서 새로 만들고 다시 검증합니다.` }];
  n.logs = [...(it.logs || []), { who: whoLabel(), at: now(), what: `다시 만들기 → 예비 문항으로 바꿈 (바꾸기 전: ${plain(it.stem).slice(0, 24)})` }, ...n.logs];
  n.replaced = clone(it);
  S.review.items[idx] = n;
  save(); rerender();
  toast(`${idx + 1}번을 예비 문항으로 바꿨습니다${pick.answer === it.answer ? ` · 정답 위치 ${circ(it.answer)} 유지` : ''}.`);
}
const ACT = {
  skip(t, e) { e.preventDefault(); const v = $('#view'); const tgt = $('.solve-top h1, .page-head h1, .pt-main h1', v); if (tgt) { tgt.setAttribute('tabindex', '-1'); tgt.focus({ preventScroll: true }); tgt.scrollIntoView({ block: 'start' }); } else v.focus(); },
  'demo-reset'() { S = initialState(); Object.assign(M, freshMemory()); save(); render(); scrollTo(0, 0); toast('예시 데이터로 처음부터 다시 시작합니다.'); },
  'drawer-toggle'() { M.drawer = !M.drawer; renderDrawer(); if (M.drawer) { const h = $('#drawer h2'); if (h) h.focus(); } },
  'drawer-close'() { M.drawer = false; renderDrawer(); $('#side-tab').focus(); },
  choose(t) {
    const id = t.dataset.item, n = +t.dataset.choice;
    M.solve.picked[id] = n;
    $$(`[data-testid="solve-choice"][data-item="${id}"]`).forEach(c => { c.tabIndex = +c.dataset.choice === n ? 0 : -1; });
    applySolve(); t.focus();
  },
  'item-reveal'(t) { M.solve.open.add(t.dataset.item); applySolve(); const b = $(`#note-${t.dataset.item} [data-act="evidence"]`); if (b) b.focus({ preventScroll: true }); },
  'mode-teacher'() { M.solve.mode = 'teacher'; applySolve(); },
  'mode-student'() { M.solve.mode = 'student'; M.solve.evi = null; applySolve(); },
  grade() { M.solve.graded = true; M.solve.mode = 'teacher'; applySolve(); const sc = $('[data-testid="solve-score"]'); if (sc) sc.scrollIntoView({ block: 'nearest' }); },
  'solve-pdf'() { S.print = { src: 'set', ids: [] }; save(); location.hash = '#/print'; },
  'print-set'(t) { S.print = { src: 'set', ids: [] }; save(); if (route() === 'print') rerender(); else if (t.tagName !== 'A') location.hash = '#/print'; },
  evidence(t) { const id = t.dataset.item; M.solve.evi = M.solve.evi === id ? null : id; applySolve(); scrollEvidence(); },
  'do-print'() { window.print(); },
  'print-actual'() { M.actual = !M.actual; rerender(); },
  approve(t) { const it = findLive(t.dataset.item); if (it.st !== 'owner') { it.st = 'teacher'; logItem(it, '검토 완료'); } save(); rerender(); },
  edit(t) { M.editing = M.editing === t.dataset.item ? null : t.dataset.item; M.excluding = null; rerender(); const f = $('#ed-stem'); if (f) f.focus(); },
  'edit-cancel'() { M.editing = null; rerender(); },
  'edit-save'(t) {
    const it = findLive(t.dataset.item); const before = plain(it.stem);
    const stem = $('#ed-stem').value.trim() || it.stem;
    const ch = it.choices.map((c, i) => ($(`#ed-c${i + 1}`).value.trim() || c));
    const changedStem = stem !== before; const changedCh = ch.findIndex((c, i) => c !== plain(it.choices[i]));
    const exp = $('#ed-exp').value.trim() || it.explanation;
    const field = changedStem ? '발문' : changedCh >= 0 ? `${circ(changedCh + 1)} 선지` : '해설';
    const b4 = changedStem ? before : changedCh >= 0 ? plain(it.choices[changedCh]) : plain(it.explanation);
    const af = changedStem ? stem : changedCh >= 0 ? ch[changedCh] : exp;
    if (changedStem) it.stem = stem;
    it.choices = it.choices.map((c, i) => (ch[i] === plain(c) ? c : ch[i]));
    if (exp !== plain(it.explanation)) it.explanation = exp;
    it.edits.push({ field, before: b4, after: af, who: whoLabel(), at: now(), reason: '검수 화면에서 고침' });
    it.flags.edited = true;
    const wasOwner = it.st === 'owner';
    markChanged(it, `${field} 고침`);
    syncBankStatus();
    M.editing = null; save(); rerender();
    const card = $(`#card-${it.id}`); if (card) card.focus({ preventScroll: true });
    toast(`${S.review.items.indexOf(it) + 1}번을 고쳤습니다. ${wasOwner && !isOwner() ? '원장 확인이 풀려 「수정됨 · 원장 다시 확인」으로 바뀌었습니다.' : '원장 승인함의 먼저 볼 문항에 올라갑니다.'}`);
  },
  regen(t) { regenItem(findLive(t.dataset.item)); },
  exclude(t) { M.excluding = M.excluding === t.dataset.item ? null : t.dataset.item; M.editing = null; rerender(); const c = $('[data-testid="exclude-reason"]'); if (c) c.focus(); },
  'exclude-cancel'() { M.excluding = null; rerender(); },
  'exclude-reason'(t) {
    const g = t.closest('[role="radiogroup"]');
    $$('[role="radio"]', g).forEach(r => { r.setAttribute('aria-checked', String(r === t)); r.tabIndex = r === t ? 0 : -1; });
    const card = t.closest('.rcard'); const b = $('[data-act="exclude-confirm"]', card); b.removeAttribute('aria-disabled'); $(`#ex-why-${card.dataset.item}`).textContent = `이유: ${t.dataset.reason}`;
    t.focus();
  },
  'exclude-confirm'(t) {
    const card = t.closest('.rcard'); const pick = $('[data-testid="exclude-reason"][aria-checked="true"]', card); if (!pick) return;
    const it = findLive(t.dataset.item); const idx = S.review.items.indexOf(it);
    S.review.items.splice(idx, 1);
    const rec = { item: it, reason: pick.dataset.reason, who: whoLabel(), at: now(), idx };
    logItem(it, `제외 · ${rec.reason}`);
    S.review.excluded.push(rec);
    S.reasons.push({ school: S.rules[S.review.header.school] ? S.review.header.school : D.meta.school, reason: rec.reason, who: rec.who, at: rec.at, stem: it.stem, from: '이 세트' });
    M.excluding = null; M.bulk.delete(it.id); save(); rerender();
    toast(`${idx + 1}번을 뺐습니다 (${rec.reason}). 번호와 정답 분포를 다시 맞췄습니다.`, () => ACT.restore({ dataset: { item: it.id } }));
  },
  restore(t) {
    const k = S.review.excluded.findIndex(x => x.item.id === t.dataset.item); if (k < 0) return;
    const rec = S.review.excluded.splice(k, 1)[0];
    S.review.items.push(rec.item);
    S.review.items.sort((a, b) => a.slot - b.slot);
    logItem(rec.item, '되살림');
    const ri = S.reasons.findIndex(r => r.at === rec.at && r.reason === rec.reason && r.from === '이 세트'); if (ri >= 0) S.reasons.splice(ri, 1);
    save(); rerender(); toast('되살렸습니다. 번호를 다시 맞췄습니다.');
  },
  'owner-approve'(t) { setOwnerStatus([t.dataset.item]); },
  'approve-set'() { setOwnerStatus(S.review.items.filter(i => i.st !== 'owner').map(i => i.id)); },
  'approve-rest'() { setOwnerStatus(restItems().map(i => i.id)); },
  'open-priority'(t) {
    const id = t.dataset.item; if (!S.review.seen.includes(id)) S.review.seen.push(id); save();
    M.openedFrom = id;
    const show = () => {
      const card = $(`#card-${id}`); if (!card) return;
      $$('details', card).forEach(d => { d.open = true; });
      if (matchMedia('(max-width: 37.5em)').matches) { M.drawer = false; renderDrawer(); }
      card.scrollIntoView({ block: 'start' });
      card.focus({ preventScroll: true }); // 연 카드로 포커스를 옮긴다(키보드 사용자가 자리를 잃지 않게)
    };
    if (route() !== 'review') { M.afterRoute = show; location.hash = '#/review'; return; }
    render(); show();
  },
  'back-to-queue'(t) { M.drawer = true; M.openedFrom = null; rerender(); const b = $(`#qopen-${t.dataset.item}`) || $('#drawer-title'); if (b) b.focus(); },
  request(t) { M.requesting = M.requesting === t.dataset.item ? null : t.dataset.item; M.editing = null; M.excluding = null; rerender(); const f = $('#req-text'); if (f) f.focus(); },
  'request-cancel'() { M.requesting = null; rerender(); },
  'request-save'(t) {
    const it = findLive(t.dataset.item); const v = ($('#req-text').value || '').trim() || '이 문항을 한 번 봐 주세요';
    (it.requests = it.requests || []).push({ who: whoLabel(), at: now(), text: v, done: null });
    logItem(it, `원장님께 요청 · ${v}`);
    if (it.st === 'owner') { it.st = 'teacher'; it.recheck = true; }
    M.requesting = null; save(); rerender(); toast(`${S.review.items.indexOf(it) + 1}번 요청을 남겼습니다. 원장 승인함의 먼저 볼 문항에 올라갑니다.`);
  },
  'enter-owner'() {
    S.user = 'owner'; save(); M.drawer = true;
    const focusQ = () => { const h = $('#drawer-title'); if (h) h.focus(); };
    if (route() !== 'review') { M.afterRoute = focusQ; location.hash = '#/review'; } else { rerender(); focusQ(); }
    toast('지금 사용자: 원장 (최종 확인) · 원장 승인함을 열었습니다');
  },
  'to-endcard'(t, e) { e.preventDefault(); const c = $('#endcard'); if (c) { c.scrollIntoView({ block: 'start' }); c.focus({ preventScroll: true }); } },
  'print-mode'(t) { M.printMode = t.dataset.mode; rerender(); },
  'bulk-approve'() { M.bulk.forEach(id => { const it = findLive(id); if (it && it.st !== 'owner') it.st = 'teacher'; }); const n = M.bulk.size; M.bulk.clear(); save(); rerender(); toast(`${n}문항을 검토 완료했습니다.`); },
  'bulk-clear'() { M.bulk.clear(); rerender(); },
  'review-print'() {
    S.print = { src: 'set', ids: [] }; M.printMode = 'student'; save();
    // 쪽 나누기를 마친 뒤 인쇄한다. 넘쳐서 빠지는 문항이 있으면 인쇄하지 않고 경고로 먼저 알린다
    M.afterRoute = () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { printLayout(); if (M.printLayout && M.printLayout.dropped.length) { const w = $('#print-warn'); if (w) { w.setAttribute('tabindex', '-1'); w.focus(); } } else window.print(); });
    location.hash = '#/print';
  },
  'save-bank'() {
    const h = S.review.header; let added = 0;
    S.review.items.forEach(it => {
      let b = S.bank.find(x => x.origin === (it.origin || it.id) && x.kind === '변형');
      if (!b) { b = { id: `s${S.seq++}`, origin: it.origin || it.id, kind: '변형', history: [] }; S.bank.unshift(b); added++; }
      Object.assign(b, { school: h.school, grade: h.grade, exam: `${D.meta.title}(예시)`, year: '2026', diff: it.diff, type: it.type, passage: it.passage, st: it.st, stem: it.stem, choices: it.choices, answer: it.answer, explanation: it.explanation, points: it.points, bogi: it.bogi, author: user().name });
      b.history.push({ who: whoLabel(), at: now(), what: '은행에 저장' });
    });
    S.review.saved = true; save(); rerender(); toast(`문제 은행에 ${S.review.items.length}문항을 저장했습니다${added ? ` (새로 ${added}문항)` : ''}.`);
  },
  'text-add'() {
    const ta = $('#input-text'); const parts = ta.value.split(/^\s*-{3,}\s*$/m).map(s => s.trim()).filter(Boolean);
    if (!parts.length) { ta.setAttribute('aria-invalid', 'true'); toast('지문 글자를 먼저 붙여 넣으세요.'); ta.focus(); return; }
    parts.forEach(t => { S.passages.push({ id: `u${S.seq++}`, title: t.replace(/\s+/g, ' ').slice(0, 18) + (t.length > 18 ? '…' : ''), kind: '새 지문', source: '글자', figures: 0, pending: true }); });
    ta.value = ''; save(); rerender(); toast(`지문 ${parts.length}개를 목록에 넣었습니다. 미팅 때 실제 생성으로 보여 드립니다.`);
  },
  async 'copy-sample'(t) {
    const mode = route() === 'bank' ? 'bank' : 'make';
    const msg = $(`#copy-msg-${mode}`);
    const c = await drawCapture();
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    let copied = false;
    try { if (navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); copied = true; } } catch (e) { copied = false; }
    if (copied) { if (msg) msg.textContent = '복사했습니다. 위 칸을 누르고 Ctrl+V 하세요.'; const z = $('[data-testid="input-paste-zone"]'); if (z) z.focus(); }
    else { if (msg) msg.textContent = '이 브라우저는 복사를 막아 예시 캡처를 바로 넣었습니다.'; await handleImage(new File([blob], 'sample.png', { type: 'image/png' })); }
  },
  'ocr-clear'() { M.ocr = null; rerender(); },
  'ocr-add'(t) {
    const C = D.capture;
    if (t.dataset.mode === 'bank') {
      const school = ($('#past-school') || {}).value || C.school, exam = ($('#past-exam') || {}).value || C.exam;
      const ed = $('[data-testid="ocr-text"]');
      S.bank.unshift({ id: `p${S.seq++}`, kind: '기출', school, grade: '2학년', exam, year: (exam.match(/20\d\d/) || [C.year])[0], diff: C.item.diff, type: C.item.type, passage: C.passage, st: 'past', stem: C.item.stem, bogi: C.item.bogi, choices: C.item.choices, answer: C.item.answer, explanation: C.item.explanation, author: user().name, history: [{ who: whoLabel(), at: now(), what: `기출 등록 · 캡처 인식${ed && ed.textContent.length ? '' : ''}` }] });
      M.ocr = null; M.bankAdd = false; save(); rerender(); toast(`기출 ${C.no}번을 ${school} · ${exam} 태그로 등록했습니다.`);
    } else {
      S.passages.push({ id: `c${S.seq++}`, title: C.title, kind: '비문학', source: '캡처', figures: 1, pending: true });
      M.ocr = null; save(); rerender(); toast('캡처에서 읽은 지문을 목록에 넣었습니다. 미팅 때 실제 생성으로 보여 드립니다.');
    }
  },
  'passage-remove'(t) { S.passages = S.passages.filter(p => p.id !== t.dataset.id); save(); rerender(); },
  step(t) { const i = $(`#${t.dataset.target}`); i.value = Math.max(0, Math.min(9, (+i.value || 0) + (+t.dataset.step))); i.dispatchEvent(new Event('input', { bubbles: true })); },
  generate() {
    const mk = S.make; const total = ['A', 'B'].reduce((a, p) => a + DIFFS.reduce((b, d) => b + (+mk.counts[p][d] || 0), 0), 0);
    if (!total) { toast('문항 수를 1개 이상 정하세요.'); return; }
    M.gen = { i: 0 }; rerender();
    const n = D.production.steps.filter(s => !s.human).length;
    const tick = () => {
      if (!M.gen) return;
      M.gen.i++;
      if (route() === 'make') { const lis = $$('[data-testid="gen-step"]'); lis.forEach((li, k) => { const st = k < M.gen.i ? 'done' : k === M.gen.i ? 'doing' : 'wait'; li.dataset.state = st; li.toggleAttribute('data-done', st === 'done'); if (st === 'doing') li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); }); }
      if (M.gen.i >= n) {
        setTimeout(() => {
          M.gen = null;
          S.review.items = D.items.map((it, i) => reviewItem(it, i)); S.review.excluded = []; S.review.seen = []; S.review.reservesUsed = [];
          S.review.header.school = mk.school; S.review.header.grade = mk.grade;
          M.genNotice = true; save(); location.hash = '#/review'; toast('예시 세트를 검수 화면에 불러왔습니다.');
        }, 400);
      } else setTimeout(tick, 450);
    };
    setTimeout(tick, 450);
  },
  'bank-print'() { S.print = { src: 'bank', ids: [...M.sel] }; save(); location.hash = '#/print'; },
  'bank-edit'(t) { M.bankEdit = M.bankEdit === t.dataset.id ? null : t.dataset.id; rerender(); const f = $('#bed-stem'); if (f) f.focus(); },
  'bank-edit-cancel'() { M.bankEdit = null; rerender(); },
  'bank-edit-save'(t) {
    const b = S.bank.find(x => x.id === t.dataset.id);
    const stem = $('#bed-stem').value.trim(), exp = $('#bed-exp').value.trim();
    const what = [stem && stem !== plain(b.stem) ? '발문 고침' : '', exp && exp !== plain(b.explanation) ? '해설 고침' : ''].filter(Boolean).join(', ') || '내용 확인';
    if (stem) b.stem = stem; if (exp) b.explanation = exp;
    b.history.push({ who: whoLabel(), at: now(), what });
    if (b.kind === '변형' && b.st === 'owner' && !isOwner()) { b.st = 'teacher'; b.history.push({ who: whoLabel(), at: now(), what: '수정됨 · 원장 다시 확인' }); }
    M.bankEdit = null; save(); rerender(); toast(`고친 기록을 남겼습니다: ${whoLabel()} · ${now()}`);
  },
  'add-past'() { M.bankAdd = !M.bankAdd; if (!M.bankAdd) M.ocr = null; rerender(); },
  'rules-edit'() { M.ruleEdit = true; rerender(); const f = $('#rule-types'); if (f) f.focus(); },
  'rules-cancel'() { M.ruleEdit = false; rerender(); },
  'rules-save'() {
    const school = M.rulesSchool || D.meta.school, R = S.rules[school];
    ['types', 'stem', 'distractor', 'bogi'].forEach(k => { const v = $(`#rule-${k}`).value.trim(); if (v) R.draft[k] = v; });
    R.edited = { who: whoLabel(), at: now() }; R.approved = null; M.ruleEdit = false; save(); rerender(); toast('규칙 초안을 고쳤습니다. 원장님 승인 전입니다.');
  },
  'rules-approve'() { const school = M.rulesSchool || D.meta.school; S.rules[school].approved = { who: '원장', at: now() }; save(); rerender(); toast(`${school} 규칙을 승인했습니다. 다음 세트부터 이 규칙으로 만듭니다.`); },
  'rules-apply'(t) {
    const school = M.rulesSchool || D.meta.school, R = S.rules[school], r = t.dataset.reason;
    R.extra.push({ text: D.rules.suggestions[r], who: '원장', at: now(), reason: r }); R.applied.push(r);
    save(); rerender(); toast(`「${r}」 제안을 규칙에 반영했습니다.`);
  },
  'mat-mode'(t) { M.mat.mode = t.dataset.mode; rerender(); },
  'mat-pdf'() { window.print(); },
  'mat-docx'() {
    const { p, mode } = M.mat; const ps = D.passages.find(x => x.id === p);
    const name = `${ps.author ? `${ps.author}_` : ''}${ps.title.replace(/\s+/g, '_')}_${mode === 'teacher' ? '교사용' : '학생용'}.docx`;
    const url = URL.createObjectURL(docx(p, mode)); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast(`${name} 파일을 내려받았습니다.`);
  },
};

/* ───────── 이벤트 ───────── */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  if (t.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
  const fn = ACT[t.dataset.act]; if (fn) fn(t, e);
});
document.addEventListener('keydown', e => {
  const r = e.target.closest && e.target.closest('[role="radio"]');
  if (r && ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(e.key)) {
    const g = r.closest('[role="radiogroup"]');
    const opts = $$('[role="radio"]', g).filter(o => o.getAttribute('aria-disabled') !== 'true');
    if (!opts.length) return;
    e.preventDefault();
    const i = opts.indexOf(r), d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
    const nx = opts[(i + d + opts.length) % opts.length]; nx.click(); nx.focus();
    return;
  }
  if (e.key === 'Escape' && M.drawer) { M.drawer = false; renderDrawer(); $('#side-tab').focus(); return; }
  const h = e.target.closest && e.target.closest('[data-drag]');
  if (h && M.ocr && M.ocr.box && /^Arrow/.test(e.key)) {
    e.preventDefault();
    const b = M.ocr.box, s = e.shiftKey ? 30 : 10, dx = e.key === 'ArrowRight' ? s : e.key === 'ArrowLeft' ? -s : 0, dy = e.key === 'ArrowDown' ? s : e.key === 'ArrowUp' ? -s : 0;
    if (h.dataset.drag === 'size') { b.w += dx; b.h += dy; } else { b.x += dx; b.y += dy; }
    clampBox(b); placeBox();
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-testid="input-paste-zone"]')) { e.preventDefault(); toast('시험지 캡처를 복사한 뒤 이 칸에서 Ctrl+V 하세요. 예시가 필요하면 「예시 캡처 복사」를 누르세요.'); }
});
function clampBox(b) { b.w = Math.max(40, Math.min(CAP_W, b.w)); b.h = Math.max(40, Math.min(CAP_H, b.h)); b.x = Math.max(0, Math.min(CAP_W - b.w, b.x)); b.y = Math.max(0, Math.min(CAP_H - b.h, b.y)); }
function placeBox() {
  const f = $('[data-testid="ocr-figure"]'); if (!f || !M.ocr) return; const b = M.ocr.box;
  f.style.left = `${(100 * b.x) / CAP_W}%`; f.style.top = `${(100 * b.y) / CAP_H}%`; f.style.width = `${(100 * b.w) / CAP_W}%`; f.style.height = `${(100 * b.h) / CAP_H}%`;
  const hint = f.closest('.ocr-col').querySelector('.hint'); if (hint) hint.textContent = `그림 영역 ${Math.round(b.w)}×${Math.round(b.h)} · 손잡이를 끌거나, 누른 뒤 방향키로 고칩니다.`;
}
document.addEventListener('pointerdown', e => {
  const h = e.target.closest('[data-drag]'); if (!h || !M.ocr || !M.ocr.box) return;
  e.preventDefault();
  const img = $('#ocr-img'); const scale = img.getBoundingClientRect().width / CAP_W;
  const sx = e.clientX, sy = e.clientY, b0 = { ...M.ocr.box }, mode = h.dataset.drag;
  h.setPointerCapture && h.setPointerCapture(e.pointerId);
  const mv = ev => { const dx = (ev.clientX - sx) / scale, dy = (ev.clientY - sy) / scale; const b = M.ocr.box; if (mode === 'size') { b.w = b0.w + dx; b.h = b0.h + dy; } else { b.x = b0.x + dx; b.y = b0.y + dy; } clampBox(b); placeBox(); };
  const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); h.focus({ preventScroll: true }); };
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
});
document.addEventListener('paste', e => {
  const r = route(); if (r !== 'make' && !(r === 'bank' && M.bankAdd)) return;
  if (e.target.closest && e.target.closest('textarea, input, [contenteditable="true"]')) return;
  const dt = e.clipboardData; if (!dt) return;
  const file = [...(dt.files || [])].find(f => /^image\//.test(f.type)) || [...(dt.items || [])].filter(i => i.kind === 'file' && /^image\//.test(i.type)).map(i => i.getAsFile())[0];
  if (!file) { if (dt.getData('text')) toast('글자는 왼쪽 「글자로 넣기」 칸에 붙여 넣으세요.'); return; }
  e.preventDefault(); handleImage(file);
});
document.addEventListener('input', e => {
  const t = e.target; const k = t.dataset && t.dataset.k;
  if (k === 'count') {
    S.make.counts[t.dataset.passage][t.dataset.diff] = Math.max(0, Math.min(9, +t.value || 0));
    const total = ['A', 'B'].reduce((a, p) => a + DIFFS.reduce((b, d) => b + (+S.make.counts[p][d] || 0), 0), 0);
    $('#set-total').textContent = total;
    save();
  } else if (k === 'mix') { S.make.mix = Math.max(0, Math.min(9, +t.value || 0)); save(); }
  else if (k === 'hdr') { S.review.header[t.dataset.f] = t.value; save(); }
  else if (t.id === 'input-text') t.removeAttribute('aria-invalid');
});
document.addEventListener('change', e => {
  const t = e.target; const k = t.dataset && t.dataset.k;
  if (t.id === 'user-switch') {
    S.user = t.value; save(); M.openedFrom = null; M.requesting = null;
    // 넓은 화면은 승인함을 옆에 연다(위쪽 막대는 그대로). 390에서는 화면을 덮으므로 저절로 열지 않는다
    const narrow = matchMedia('(max-width: 37.5em)').matches;
    if (isOwner() && !narrow) M.drawer = true;
    rerender(); toast(`지금 사용자: ${user().label}${isOwner() ? (narrow ? ' · 위 띠의 「원장 승인함」에서 확인할 문항을 봅니다' : ' · 원장 승인함을 열었습니다') : ''}`);
  } else if (k === 'filter') { M.filter[t.dataset.f] = t.value; rerender(); }
  else if (k === 'filter-owner') { M.filter.owner = t.checked; rerender(); }
  else if (k === 'sel') {
    if (t.checked) M.sel.add(t.dataset.id); else M.sel.delete(t.dataset.id);
    const n = $('#sel-n'); if (n) n.textContent = M.sel.size;
    const bp = $('[data-testid="bank-print"]'); if (bp) { if (M.sel.size) bp.removeAttribute('aria-disabled'); else bp.setAttribute('aria-disabled', 'true'); }
  } else if (k === 'bulk') {
    if (t.checked) M.bulk.add(t.dataset.id); else M.bulk.delete(t.dataset.id);
    const n = $('#bulk-n'); if (n) n.textContent = M.bulk.size;
    const ba = $('[data-act="bulk-approve"]'); if (ba) { if (M.bulk.size) ba.removeAttribute('aria-disabled'); else ba.setAttribute('aria-disabled', 'true'); }
  }
  else if (k === 'rules-school') { M.rulesSchool = t.value; M.ruleEdit = false; rerender(); }
  else if (k === 'make-school') { S.make.school = t.value; save(); }
  else if (k === 'make-grade') { S.make.grade = t.value; save(); }
  else if (k === 'mat-passage') { M.mat.p = t.value; rerender(); }
  else if (k === 'count' || k === 'mix') t.dispatchEvent(new Event('input', { bubbles: true }));
});
window.addEventListener('hashchange', () => {
  M.editing = null; M.excluding = null; M.bankEdit = null; M.ruleEdit = false; M.requesting = null;
  if (route() !== 'review') { M.genNotice = false; M.openedFrom = null; }
  if (route() !== 'make' && route() !== 'bank') M.ocr = null;
  if (route() !== 'bank') M.bankAdd = false;
  render(); scrollTo(0, 0);
  const after = M.afterRoute; M.afterRoute = null;
  if (after) after(); else { const v = $('#view'); v.focus({ preventScroll: true }); }
});
const setVH = () => document.documentElement.style.setProperty('--viewport-h', `${innerHeight}px`);
let resizeT = 0;
window.addEventListener('resize', () => {
  setVH(); fitSheets(); measureBars(); if (M.drawer) placeDrawer();
  clearTimeout(resizeT); resizeT = setTimeout(() => { if (route() === 'solve') screenLines(); }, 150);
});
window.addEventListener('scroll', () => { if (M.drawer) placeDrawer(); }, { passive: true });
if (window.ResizeObserver) new ResizeObserver(() => { fitSheets(); measureBars(); }).observe(document.body);
// 인쇄로 바뀔 때 쪽 나누기 · 줄 번호를 인쇄 모양으로 다시 잰다
const relayoutPrint = () => { if (route() === 'print') printLayout(); };
window.addEventListener('beforeprint', relayoutPrint);
if (window.matchMedia) matchMedia('print').addEventListener('change', relayoutPrint);

/* ───────── 시작 ───────── */
fetch('data/sample-set.json').then(r => r.json()).then(data => {
  D = data;
  S = load() || initialState();
  save();
  const sw = $('#user-switch');
  sw.innerHTML = D.users.map(u => `<option value="${u.id}">${esc(u.label)}</option>`).join('');
  setVH();
  render();
  // 웹 글꼴이 늦게 오면 줄 · 쪽을 다시 잰다
  if (document.fonts) document.fonts.ready.then(() => { if (route() === 'print') printLayout(); if (route() === 'solve') screenLines(); });
}).catch(() => { $('#view').innerHTML = '<p class="state">예시 데이터를 읽지 못했습니다. 폴더를 웹 서버로 열어 주세요.</p>'; });
})();
