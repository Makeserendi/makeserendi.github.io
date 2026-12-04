/* 변형 A — "질문 셋, 한 장씩". 화면 상태와 그리기.
   저장: localStorage 'launch-check:v2' 에 질문 답 · 카드 답만. 주소 원문 · 붙여 넣은 코드 · 파일 내용은 메모리에만.
   요청 없음: fetch · XMLHttpRequest · sendBeacon · WebSocket · EventSource · form 을 쓰지 않는다. */
(function () {
  'use strict';
  var D = window.LC_DATA, S = window.LC_SCAN;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ───────── 작은 DOM 도우미 (innerHTML 을 쓰지 않는다) ─────────
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function icon(id, cls) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('class', cls || 'icon');
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS(SVGNS, 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }
  // **굵게** · `고정폭` 만 바꾼다
  function rich(str) {
    var out = [], re = /\*\*([^*]+)\*\*|`([^`]+)`/g, last = 0, m;
    while ((m = re.exec(str))) {
      if (m.index > last) out.push(str.slice(last, m.index));
      out.push(m[1] != null ? h('b', { text: m[1] }) : h('code', { text: m[2] }));
      last = re.lastIndex;
    }
    if (last < str.length) out.push(str.slice(last));
    return out;
  }
  function plain(str) { return str.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1'); }

  // ───────── 저장 ─────────
  var ANSWERS = ['ok', 'problem', 'unknown', 'na'];
  var WORD = { ok: '괜찮음', problem: '문제 있음', unknown: '모르겠음', na: '해당 없음', none: '답 안 함' };
  var ICON = { ok: 'i-ok', problem: 'i-problem', unknown: 'i-unknown', na: 'i-na', none: 'i-none' };
  function blank() { return { tools: [], pay: null, sell: null, urlHint: null, cards: {} }; }
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(D.STORE_KEY) || 'null');
      if (!o || typeof o !== 'object') return blank();
      var b = blank();
      if (Array.isArray(o.tools)) b.tools = o.tools.filter(function (t) { return /^(supabase|firebase|lovable|vercel|codegen|unknown)$/.test(t); });
      if (/^(none|toss|stripe|other)$/.test(o.pay)) b.pay = o.pay;
      if (/^(yes|no)$/.test(o.sell)) b.sell = o.sell;
      if (/^(vercel|lovable|firebase)$/.test(o.urlHint)) b.urlHint = o.urlHint;
      if (o.cards && typeof o.cards === 'object') Object.keys(o.cards).forEach(function (id) {
        var c = o.cards[id] || {};
        b.cards[id] = { a: ANSWERS.indexOf(c.a) !== -1 ? c.a : null, gate: /^(yes|no)$/.test(c.gate) ? c.gate : null };
      });
      return b;
    } catch (e) { return blank(); }
  }
  var state = load();
  function save() {
    try { localStorage.setItem(D.STORE_KEY, JSON.stringify({ v: 2, tools: state.tools, pay: state.pay, sell: state.sell, urlHint: state.urlHint, cards: state.cards })); } catch (e) { /* 저장 못 해도 화면은 돈다 */ }
  }
  function cardState(id) { return state.cards[id] || (state.cards[id] = { a: null, gate: null }); }

  // ───────── 화면 전환 ─────────
  var VIEWS = ['home', 'q', 'cards', 'result', 'scan'];
  var view = 'home', prevView = 'home', qStep = 1;
  var mqMobile = window.matchMedia('(max-width: 47.99em)');
  function showView(name, opts) {
    opts = opts || {};
    if (name !== 'scan') prevView = name;
    view = name;
    VIEWS.forEach(function (v) { $('#view-' + v).hidden = v !== name; });
    if (name === 'scan') placeScan($('#scan-slot'));
    if (name === 'cards') placeScan($('#opt-scan-body'));
    if (!opts.keepScroll) window.scrollTo(0, 0);
    var focusEl = opts.focus || $('#view-' + name + ' [tabindex="-1"]');
    if (focusEl && opts.focusHeading !== false) focusEl.focus({ preventScroll: true });
  }

  // ───────── 첫 화면 ─────────
  function renderPreview() {
    var box = $('#preview-list');
    D.GROUPS.forEach(function (g) {
      box.appendChild(h('h3', { text: g.n + ' ' + g.title }));
      box.appendChild(h('ul', null, D.CARDS.filter(function (c) { return c.group === g.id; }).map(function (c) { return h('li', { text: c.title }); })));
    });
  }
  function renderSources() {
    var ol = $('#sources-list');
    D.SOURCES.forEach(function (s) {
      ol.appendChild(h('li', { 'data-source': s.id },
        h('span', { class: 'sid', text: s.id }), s.topic + ' · ',
        s.links.map(function (l) { return h('a', { href: l[1], target: '_blank', rel: 'noopener noreferrer', text: l[0] }); }),
        h('span', { class: 'muted', text: '확인일 ' + D.CHECKED })));
    });
  }

  // ───────── 질문 ─────────
  function syncQInputs() {
    $$('input[name="tool"]').forEach(function (i) { i.checked = state.tools.indexOf(i.value) !== -1; });
    $$('input[name="pay"]').forEach(function (i) { i.checked = state.pay === i.value; });
    $$('input[name="sell"]').forEach(function (i) { i.checked = state.sell === i.value; });
  }
  function renderQ(focus) {
    [1, 2, 3].forEach(function (n) { $('#q' + n).hidden = n !== qStep; });
    $('#q-progress').textContent = qStep + '/3';
    $('#q-bar').setAttribute('aria-valuenow', String(qStep));
    $('#q-bar-fill').className = 'w' + qStep;
    $('#q-back').textContent = qStep === 1 ? '처음으로' : '이전';
    $('#q-next').textContent = qStep === 3 ? '내 카드 보기' : '다음';
    $('#q-err').textContent = '';
    if (focus) $('#q' + qStep + ' legend').focus({ preventScroll: true });
  }
  function startQuestions() {
    syncQInputs(); qStep = 1;
    $('#url-input').value = '';
    $('#url-result').textContent = '';
    showView('q', { focusHeading: false });
    renderQ(true);
  }
  function onToolChange(e) {
    var v = e.target.value;
    if (e.target.checked && v === 'unknown') state.tools = ['unknown'];
    else if (e.target.checked) state.tools = state.tools.filter(function (t) { return t !== 'unknown'; }).concat(v);
    else state.tools = state.tools.filter(function (t) { return t !== v; });
    syncQInputs(); save(); $('#q-err').textContent = '';
  }
  function qNext() {
    var err = '';
    if (qStep === 1 && !state.tools.length) err = '하나 이상 골라 주세요. 모르면 "모름"을 고르세요.';
    if (qStep === 2 && !state.pay) err = '하나를 골라 주세요.';
    if (qStep === 3 && !state.sell) err = '하나를 골라 주세요.';
    if (err) { $('#q-err').textContent = err; return; }
    if (qStep < 3) { qStep += 1; renderQ(true); window.scrollTo(0, 0); return; }
    openCards();
  }
  function qBack() {
    if (qStep === 1) { showView('home'); return; }
    qStep -= 1; renderQ(true);
  }

  // 주소 글자만 읽는다(요청 없음, 저장 없음)
  var urlMem = ''; // 스크립트 목록 링크용, 메모리에만
  var HOST_HINT = [
    [/\.vercel\.app$/, 'vercel', 'vercel.app', 'Vercel에 올림'],
    [/\.lovable\.app$/, 'lovable', 'lovable.app', 'Lovable'],
    [/\.(web\.app|firebaseapp\.com)$/, 'firebase', 'Firebase Hosting', 'Firebase']
  ];
  function readUrl() {
    var raw = $('#url-input').value.trim(), out = $('#url-result');
    out.textContent = '';
    if (!raw) { out.appendChild(h('span', { text: '주소를 적어 주세요.' })); return; }
    var host = '';
    try { host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : 'https://' + raw).hostname.toLowerCase(); } catch (e) { host = ''; }
    if (!host) { out.appendChild(h('span', { text: '주소 모양이 아니에요. 예: my-app.lovable.app' })); return; }
    try { urlMem = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : 'https://' + raw).origin; } catch (e) { urlMem = ''; }
    var hit = HOST_HINT.filter(function (x) { return x[0].test(host); })[0];
    if (!hit) { out.appendChild(h('span', { text: '주소만으로는 알 수 없어요. 위에서 직접 골라 주세요.' })); return; }
    state.urlHint = hit[1]; save();
    if (state.tools.indexOf(hit[1]) !== -1) { out.appendChild(h('span', null, h('b', { text: hit[2] }), ' 주소예요. 「' + hit[3] + '」은 이미 골라 두었어요.')); return; }
    out.appendChild(h('span', null, h('b', { text: hit[2] }), ' 주소예요. 「' + hit[3] + '」을 체크해 둘까요?'));
    out.appendChild(h('button', { type: 'button', class: 'btn btn-quiet', text: '체크하기', onclick: function () {
      state.tools = state.tools.filter(function (t) { return t !== 'unknown'; });
      if (state.tools.indexOf(hit[1]) === -1) state.tools.push(hit[1]);
      syncQInputs(); save();
      out.textContent = ''; out.appendChild(h('span', { text: '「' + hit[3] + '」을 체크했어요.' }));
    } }));
  }

  // ───────── 카드 ─────────
  function q() { return { tools: state.tools, pay: state.pay, sell: state.sell, urlHint: state.urlHint }; }
  function visibleCards() { var qq = q(); return D.CARDS.filter(function (c) { return c.show(qq); }); }
  function groupOf(id) { return D.GROUPS.filter(function (g) { return g.id === id; })[0]; }
  function hasQAnswers() { return state.tools.length && state.pay && state.sell; }
  var openId = null;
  var cardEls = {};

  function sourceLine(ids) {
    var p = h('p', { class: 'source', 'data-testid': 'lc-card-source' });
    ids.forEach(function (sid) {
      var s = D.SOURCE_BY_ID[sid];
      p.appendChild(h('span', { class: 'src-item' }, h('span', { class: 'sid', text: sid }),
        s.links.map(function (l) { return h('a', { href: l[1], target: '_blank', rel: 'noopener noreferrer', text: l[0] }); })));
    });
    p.appendChild(h('span', { class: 'date', text: '확인일 ' + D.CHECKED }));
    return p;
  }
  function statusChip(a) {
    var k = a || 'none';
    return h('span', { class: 'chip chip-state ' + k }, icon(ICON[k], 'icon-sm'), WORD[k]);
  }

  function buildCard(c) {
    var qq = q(), cs = cardState(c.id), g = groupOf(c.group);
    var bodyId = 'body-' + c.id, titleId = 'title-' + c.id;
    var toggle = h('button', { type: 'button', class: 'card-toggle', 'aria-expanded': 'false', 'aria-controls': bodyId, onclick: function () { setOpen(c.id, openId !== c.id); } },
      h('span', { text: c.title }), icon('i-chev', 'icon chev'));
    var body = h('div', { class: 'card-body', id: bodyId, hidden: true });

    if (c.unknownNote && qq.tools.indexOf('unknown') !== -1) body.appendChild(h('p', { class: 'unknown-note' }, rich(c.unknownNote)));

    if (c.gate) {
      var name = 'gate-' + c.id;
      var gate = h('fieldset', { class: 'gate', 'data-testid': 'lc-card-gate' },
        h('legend', { text: c.gate }),
        h('div', { class: 'seg' },
          h('label', { class: 'opt' }, h('input', { type: 'radio', name: name, value: 'yes', onchange: function () { setGate(c.id, 'yes'); } }), h('span', { text: '예' })),
          h('label', { class: 'opt' }, h('input', { type: 'radio', name: name, value: 'no', onchange: function () { setGate(c.id, 'no'); } }), h('span', { text: '아니오 — 해당 없음' }))));
      body.appendChild(gate);
      body.appendChild(h('p', { class: 'gate-off', hidden: true, text: '해당 없음으로 넣었어요. 바뀌면 "예"를 고르세요.' }));
    }

    var check = h('div', { class: 'check' });
    if (c.mode === 'direct') {
      check.appendChild(h('p', { class: 'minute-h' }, icon('i-clock', 'icon-sm'), '1분 확인'));
      check.appendChild(h('ol', { class: 'steps', 'data-testid': 'lc-card-how' }, c.steps(qq).map(function (s) { return h('li', null, h('span', null, rich(s))); })));
      if (c.list && !c.listInMeaning) check.appendChild(h('ul', { class: 'checklist' }, c.list.map(function (s) { return h('li', { text: s }); })));
    } else {
      var copied = h('p', { class: 'copied', role: 'status' });
      check.appendChild(h('div', { class: 'ask' },
        h('div', { class: 'ask-h' }, h('span', { text: '개발자 · AI에게 그대로 보내세요' }),
          h('button', { type: 'button', class: 'btn btn-primary', 'data-testid': 'lc-card-ask-copy', onclick: function () {
            copyText(c.ask).then(function (ok) {
              copied.textContent = '';
              if (ok) { copied.appendChild(icon('i-ok', 'icon-sm')); copied.appendChild(document.createTextNode('복사했어요. 받은 답으로 아래 버튼을 골라 주세요.')); }
              else copied.appendChild(document.createTextNode('복사하지 못했어요. 위 문장을 직접 골라 복사해 주세요.'));
            });
          } }, icon('i-copy', 'icon-sm'), '질문 복사')),
        h('blockquote', { text: c.ask })));
      check.appendChild(copied);
      if (c.stripeSteps && qq.pay === 'stripe') {
        check.appendChild(h('p', { class: 'minute-h' }, icon('i-clock', 'icon-sm'), 'Stripe라면 직접 1분 확인'));
        check.appendChild(h('ol', { class: 'steps' }, c.stripeSteps.map(function (s) { return h('li', null, h('span', null, rich(s))); })));
      }
    }
    if (c.scanLink) check.appendChild(h('p', { class: 'scan-link' }, h('button', { type: 'button', class: 'btn btn-quiet', text: '아래 코드 검사 열기', onclick: openScanHere })));
    body.appendChild(check);

    var answers = h('div', { class: 'answers', role: 'group', 'aria-label': '이 카드 답' }, ANSWERS.map(function (a) {
      return h('button', { type: 'button', class: 'ans', 'data-a': a, 'data-testid': 'lc-answer-' + a, 'aria-pressed': 'false', onclick: function () { setAnswer(c.id, a); } },
        icon(ICON[a]), h('span', { class: 't' }, WORD[a], h('span', { class: 'sel', text: '✓ 선택됨' })));
    }));
    body.appendChild(answers);
    body.appendChild(h('div', { class: 'meaning-slot' }));
    body.appendChild(h('div', { class: 'next-row', hidden: true }, h('button', { type: 'button', class: 'btn btn-secondary', text: '다음 카드', onclick: function () { advance(c.id); } })));
    body.appendChild(sourceLine(c.sources(qq)));

    var el = h('article', { class: 'card', 'data-testid': 'lc-card', 'data-card': c.id, 'data-group': c.group, 'data-mode': c.mode, 'aria-labelledby': titleId },
      h('div', { class: 'tags' },
        c.mode === 'direct' ? h('span', { class: 'chip chip-direct' }, icon('i-clock', 'icon-sm'), '직접 확인') : h('span', { class: 'chip chip-ask' }, icon('i-copy', 'icon-sm'), '물어서 확인'),
        h('span', { class: 'state-slot' })),
      h('h3', { id: titleId }, toggle),
      h('p', { class: 'lede', text: plain(c.why) }),
      body);
    cardEls[c.id] = el;
    updateCard(c);
    return el;
  }

  function meaningEl(c) {
    var m = h('div', { class: 'meaning', 'data-testid': 'lc-card-meaning' });
    m.appendChild(h('p', null, h('b', { text: c.law ? '해당할 수 있어요 ' : '무슨 뜻이냐면 ' }), rich(c.meaning[0])));
    c.meaning.slice(1).forEach(function (t) { m.appendChild(h('p', null, rich(t))); });
    if (c.list && c.listInMeaning) {
      m.appendChild(h('p', { class: 'checklist-h', text: c.listTitle }));
      m.appendChild(h('ul', { class: 'checklist' }, c.list.map(function (s) { return h('li', { text: s }); })));
    }
    m.appendChild(h('p', null, h('b', { text: c.law ? '확인할 곳 ' : '고치는 방향 ' }), rich(c.fix)));
    return m;
  }

  // 카드 한 장의 표시만 고친다(요소를 바꿔 끼우지 않는다)
  function updateCard(c) {
    var el = cardEls[c.id]; if (!el) return;
    var cs = cardState(c.id);
    var slot = $('.state-slot', el); slot.textContent = ''; slot.appendChild(statusChip(cs.a));
    $$('.ans', el).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-a') === cs.a)); });
    $$('.gate input', el).forEach(function (i) { i.checked = cs.gate === i.value; });
    var off = cs.gate === 'no';
    var gateOff = $('.gate-off', el); if (gateOff) gateOff.hidden = !off;
    $('.check', el).hidden = off;
    var ms = $('.meaning-slot', el); ms.textContent = '';
    if (cs.a === 'problem') ms.appendChild(meaningEl(c));
    $('.next-row', el).hidden = cs.a !== 'problem' || !nextUnanswered(c.id);
    el.classList.toggle('is-open', openId === c.id);
    $('.card-body', el).hidden = openId !== c.id;
    $('.card-toggle', el).setAttribute('aria-expanded', String(openId === c.id));
  }

  function setOpen(id, open) {
    var prev = openId;
    openId = open ? id : null;
    [prev, id].forEach(function (x) { var c = x && D.CARDS.filter(function (k) { return k.id === x; })[0]; if (c) updateCard(c); });
  }
  function nextUnanswered(afterId) {
    var list = visibleCards(), i = list.findIndex(function (c) { return c.id === afterId; });
    var rest = list.slice(i + 1).concat(list.slice(0, i));
    return rest.filter(function (c) { return !cardState(c.id).a; })[0] || null;
  }
  function advance(fromId) {
    var n = nextUnanswered(fromId);
    setOpen(fromId, false);
    if (n) {
      setOpen(n.id, true);
      var t = $('.card-toggle', cardEls[n.id]);
      cardEls[n.id].scrollIntoView({ block: 'start', behavior: mqReduce.matches ? 'auto' : 'smooth' });
      t.focus({ preventScroll: true });
    } else {
      var r = $('[data-testid="lc-show-result"]');
      r.scrollIntoView({ block: 'center' }); r.focus({ preventScroll: true });
    }
  }
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function setAnswer(id, a) {
    var c = D.CARDS.filter(function (k) { return k.id === id; })[0], cs = cardState(id);
    cs.a = cs.a === a ? null : a;
    if (cs.a !== 'na' && cs.gate === 'no') cs.gate = null;
    save(); updateCard(c); updateProgress();
    if (cs.a && cs.a !== 'problem' && openId === id) advance(id);
  }
  function setGate(id, v) {
    var c = D.CARDS.filter(function (k) { return k.id === id; })[0], cs = cardState(id);
    cs.gate = v;
    if (v === 'no') cs.a = 'na';
    else if (cs.a === 'na') cs.a = null;
    save(); updateCard(c); updateProgress();
  }
  function updateProgress() {
    var list = visibleCards();
    var done = list.filter(function (c) { return cardState(c.id).a; }).length;
    $('#cards-progress-text').textContent = '남은 카드 ' + (list.length - done) + '장 · 답한 카드 ' + done + '장';
    var f = $('#cards-progress-fill');
    f.style.width = (list.length ? done / list.length * 100 : 0) + '%';
  }

  function renderCards() {
    var box = $('#card-groups'); box.textContent = ''; cardEls = {};
    var list = visibleCards();
    $('#h-cards').textContent = '해당하는 카드 ' + list.length + '장';
    D.GROUPS.forEach(function (g) {
      var cs = list.filter(function (c) { return c.group === g.id; });
      if (!cs.length) return;
      box.appendChild(h('div', { class: 'group-title' }, h('h3', { text: g.n + ' ' + g.title }), h('span', { text: cs.length + '장' })));
      box.appendChild(h('div', { class: 'card-list' }, cs.map(buildCard)));
    });
    updateProgress();
    if (scanMem.findings) renderFindings(); // 카드로 가는 버튼을 다시 단다
  }
  function openCards() {
    var list = visibleCards();
    if (!openId || !list.some(function (c) { return c.id === openId; })) {
      var first = list.filter(function (c) { return !cardState(c.id).a; })[0];
      openId = first ? first.id : null;
    }
    renderCards();
    showView('cards');
  }
  function goToCard(id) {
    if (!hasQAnswers()) return;
    if (view !== 'cards') openCards();
    if (!cardEls[id]) return;
    setOpen(id, true);
    cardEls[id].scrollIntoView({ block: 'start' });
    $('.card-toggle', cardEls[id]).focus({ preventScroll: true });
  }

  // ───────── 결과 ─────────
  function renderResult() {
    var box = $('#result'); box.textContent = '';
    var list = visibleCards();
    var stateOf = function (c) { return cardState(c.id).a || 'none'; };
    var live = list.filter(function (c) { return stateOf(c) !== 'na'; });
    var nNone = live.filter(function (c) { return stateOf(c) === 'none'; }).length;
    var nUnk = live.filter(function (c) { return stateOf(c) === 'unknown'; }).length;
    box.appendChild(h('h2', { class: 'result-h', id: 'h-result', tabindex: '-1', text: '결과' }));
    box.appendChild(h('div', { class: 'result-top', 'data-testid': 'lc-result-unknown' }, icon('i-unknown', 'icon-lg'),
      h('p', null, h('span', { class: 'why', text: '답하신 내용 기준' }), h('span', { class: 'sr', text: ' · ' }),
        h('span', { class: 'big', text: '확인 못 한 항목 ' + (nNone + nUnk) + '개' }),
        h('span', { class: 'why', text: '답 안 함 ' + nNone + ' + 모르겠음 ' + nUnk + '. 판정이 아니라, 답하신 내용을 모아 보여 드려요.' }))));
    var order = { problem: 0, unknown: 1, none: 2, ok: 3 };
    D.GROUPS.forEach(function (g) {
      var cs = live.filter(function (c) { return c.group === g.id; }).sort(function (a, b) { return order[stateOf(a)] - order[stateOf(b)]; });
      var gEl = h('div', { 'data-testid': 'lc-result-group-' + g.id },
        h('div', { class: 'group-h' }, h('h3', { text: g.n + ' ' + g.title }), h('span', { text: cs.length + '장' })));
      if (!cs.length) gEl.appendChild(h('p', { class: 'empty', text: '이 묶음에 남은 카드가 없어요.' }));
      cs.forEach(function (c) {
        var a = stateOf(c), lines = [];
        if (a === 'problem') lines.push(h('p', null, (c.law ? '확인할 곳: ' : '고치는 방향: ') + plain(c.fix)));
        else if (a === 'ok') lines.push(h('p', { text: '답하신 대로라면 이 항목은 넘어가도 됩니다.' }));
        if ((a === 'problem' || a === 'unknown' || a === 'none') && c.ask) lines.push(h('p', { class: 'q' }, h('b', { text: '물어볼 질문: ' }), c.ask));
        else if ((a === 'unknown' || a === 'none') && c.hint) lines.push(h('p', { text: '1분 확인: ' + c.hint }));
        gEl.appendChild(h('div', { class: 'rcard ' + a }, icon(ICON[a], 'icon-lg'),
          h('div', null, h('span', { class: 'lvl', text: WORD[a] }), h('h4', { text: c.title }), lines)));
      });
      box.appendChild(gEl);
    });
    var na = list.filter(function (c) { return stateOf(c) === 'na'; });
    box.appendChild(h('p', { class: 'na-line', 'data-testid': 'lc-result-na', text: '해당 없음으로 뺀 카드: ' + (na.length ? na.map(function (c) { return c.title; }).join(' · ') : '없음') }));
    var toast = h('div', { class: 'toast-wrap', role: 'status' });
    box.appendChild(h('div', { class: 'result-actions' },
      h('button', { type: 'button', class: 'btn btn-primary', 'data-testid': 'lc-result-copy', onclick: function () {
        copyText(summaryText()).then(function (ok) {
          toast.textContent = '';
          toast.appendChild(h('span', { class: 'toast' }, icon(ok ? 'i-ok' : 'i-warn', 'icon-sm'), ok ? '요약을 복사했어요' : '복사하지 못했어요'));
        });
      } }, icon('i-copy', 'icon-sm'), '요약 복사'),
      h('button', { type: 'button', class: 'btn btn-secondary', 'data-testid': 'lc-result-print', onclick: function () { window.print(); } }, icon('i-print', 'icon-sm'), '인쇄'),
      h('button', { type: 'button', class: 'btn btn-quiet', text: '카드로 돌아가기', onclick: openCards })));
    box.appendChild(toast);
    box.appendChild(h('p', { class: 'maker', 'data-testid': 'lc-maker' }, '만든 곳: 메이크세렌디 — 결제·알림 연동을 만들고 운영합니다. ',
      h('a', { href: D.MAKER_URL, target: '_blank', rel: 'noopener noreferrer', text: '작업물 보기' })));
  }
  function showResult() { renderResult(); showView('result'); }

  function summaryText() {
    var list = visibleCards(), out = [];
    var stateOf = function (c) { return cardState(c.id).a || 'none'; };
    var live = list.filter(function (c) { return stateOf(c) !== 'na'; });
    var nNone = live.filter(function (c) { return stateOf(c) === 'none'; }).length;
    var nUnk = live.filter(function (c) { return stateOf(c) === 'unknown'; }).length;
    out.push('AI로 만든 앱, 출시·결제 전 셀프 점검표 — 결과 요약');
    out.push('답하신 내용 기준 · 확인 못 한 항목 ' + (nNone + nUnk) + '개 (답 안 함 ' + nNone + ' + 모르겠음 ' + nUnk + ')');
    D.GROUPS.forEach(function (g) {
      var cs = live.filter(function (c) { return c.group === g.id && stateOf(c) !== 'ok'; });
      out.push(''); out.push(g.n + ' ' + g.title);
      if (!cs.length) { out.push('- 문제·모름 항목 없음'); return; }
      cs.forEach(function (c) {
        var a = stateOf(c);
        out.push('- [' + WORD[a] + '] ' + c.title);
        if (a === 'problem') out.push('  ' + (c.law ? '확인할 곳: ' : '고치는 방향: ') + plain(c.fix));
        if (c.ask) out.push('  물어볼 질문: ' + c.ask);
        else if (c.hint) out.push('  1분 확인: ' + c.hint);
        c.sources(q()).forEach(function (sid) { D.SOURCE_BY_ID[sid].links.forEach(function (l) { out.push('  출처 ' + sid + ': ' + l[1]); }); });
      });
    });
    var na = list.filter(function (c) { return stateOf(c) === 'na'; });
    if (na.length) { out.push(''); out.push('해당 없음: ' + na.map(function (c) { return c.title; }).join(' · ')); }
    out.push(''); out.push('확인일 ' + D.CHECKED + ' · 법률 자문이 아닙니다.');
    return out.join('\n');
  }

  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return fallbackCopy(t); });
    }
    return Promise.resolve(fallbackCopy(t));
  }
  function fallbackCopy(t) {
    var ta = h('textarea', { class: 'sr', 'aria-hidden': 'true', tabindex: '-1' });
    ta.value = t; document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove(); return ok;
  }

  // ───────── 코드 검사 ─────────
  var MAX_BYTES = 30 * 1024 * 1024;
  var EXT = /\.(js|mjs|cjs|html?|map|json|txt)$/i;
  var scanMem = { files: [], demo: false, findings: null, scripts: [], base: '' }; // 메모리에만
  var panel = $('#scan-panel');
  function placeScan(slot) { if (panel.parentNode !== slot) slot.appendChild(panel); }
  function openScanHere() {
    if (view === 'cards') {
      var t = $('#opt-scan-toggle'), b = $('#opt-scan-body');
      b.hidden = false; t.setAttribute('aria-expanded', 'true');
      $('#opt-scan').scrollIntoView({ block: 'start' });
      t.focus({ preventScroll: true });
    } else {
      showView('scan');
    }
  }
  function setStatus(busy, text) {
    var s = $('#scan-status'); s.textContent = '';
    if (!text) return;
    if (busy) s.appendChild(h('span', { class: 'spinner', 'aria-hidden': 'true' }));
    s.appendChild(document.createTextNode(text));
  }

  function runScan() {
    var text = $('#scan-text').value;
    var files = [];
    if (text.trim()) files.push({ name: '붙여 넣은 코드', text: text });
    scanMem.files.forEach(function (f) { files.push(f); });
    // 스크립트 목록: 붙여 넣은 HTML · 넣은 .html 파일에서
    files.forEach(function (f) {
      if (/<script\b/i.test(f.text) && (/\.html?$/i.test(f.name) || f.name === '붙여 넣은 코드' || /index\.html$/.test(f.name))) {
        var base = S.pageBase(f.text); if (base && !scanMem.base) scanMem.base = base;
        S.scriptSrcs(f.text).forEach(function (src) { if (!scanMem.scripts.some(function (x) { return x.src === src; })) scanMem.scripts.push({ src: src, done: false }); });
      }
    });
    if (!files.length) { scanMem.findings = null; renderFindings(); setStatus(false, '검사할 코드가 없어요. 붙여 넣거나 파일을 끌어 놓아 주세요.'); return Promise.resolve(); }
    var btn = $('[data-testid="lc-scan-run"]'); btn.disabled = true;
    setStatus(true, '검사하는 중 · 파일 0/' + files.length);
    return S.scanFiles(files, function (i, n) { setStatus(true, '검사하는 중 · 파일 ' + i + '/' + n); }).then(function (found) {
      // 스크립트 목록 "넣음": 넣은 파일 이름이나 붙여 넣은 코드의 sourceMappingURL 이 주소의 파일 이름과 같으면
      var names = files.map(function (f) { return f.name.split('/').pop(); });
      var maps = (text.match(/sourceMappingURL=([^\s'"]+)\.map/g) || []).map(function (m) { return m.replace(/^sourceMappingURL=/, '').replace(/\.map$/, '').split('/').pop(); });
      scanMem.scripts.forEach(function (s) { var b = s.src.split('?')[0].split('/').pop(); if (names.indexOf(b) !== -1 || maps.indexOf(b) !== -1) s.done = true; });
      scanMem.findings = found;
      btn.disabled = false;
      setStatus(false, '');
      renderFindings();
    });
  }

  function clearScan() {
    $('#scan-text').value = '';
    scanMem.files = []; scanMem.demo = false; scanMem.findings = null; scanMem.scripts = []; scanMem.base = '';
    $('#drop-msg').textContent = '';
    setStatus(false, '');
    renderFindings();
  }

  function findingEl(f) {
    var R = D.RULE_TEXT[f.rule], L = D.LEVEL_TEXT[f.level];
    var where = h('p', { class: 'where' }, h('span', { class: 'kv', text: f.shown }), ' ' + f.length + '자 · ' + f.file + ' ' + f.line + '째 줄' + (f.more ? ' · 같은 값 ' + f.more + '곳 더' : ''));
    var kids = [h('span', { class: 'lvl', text: L.word }), h('h4', { text: R.name }), where];
    if (f.role) kids.push(h('p', null, '가운데 부분을 풀어 본 role: ', h('span', { class: 'kv', text: f.role }), ' (서명 검증 · 외부 조회 없음)'));
    kids.push(h('p', null, h('b', { text: '무슨 뜻이냐면 ' }), rich(R.meaning)));
    kids.push(h('p', null, h('b', { text: '할 일 ' }), R.todo));
    var target = R.card;
    if (target && hasQAnswers() && visibleCards().some(function (c) { return c.id === target; })) {
      kids.push(h('p', null, h('button', { type: 'button', class: 'btn btn-quiet', text: target + ' 카드에서 답하기', onclick: function () { goToCard(target); } })));
    }
    if (R.sources.length) kids.push(sourceLineScan(R.sources));
    else kids.push(h('p', { class: 'source' }, h('span', { text: '공식 형식 문서가 없어 업체 이름을 붙이지 않았어요' }), h('span', { class: 'date', text: '확인일 ' + D.CHECKED })));
    return h('div', { class: 'finding ' + f.level, 'data-testid': 'lc-scan-finding', 'data-rule': f.rule, 'data-level': f.level }, icon(L.icon, 'icon-lg'), h('div', null, kids));
  }
  function sourceLineScan(ids) { var p = sourceLine(ids); p.removeAttribute('data-testid'); return p; }

  function renderFindings() {
    var box = $('#scan-results'); box.textContent = '';
    renderScripts();
    var fs = scanMem.findings;
    if (!fs) return;
    var by = { red: [], yellow: [], blue: [] };
    fs.forEach(function (f) { by[f.level].push(f); });
    box.appendChild(h('p', { class: 'scan-sum' }, fs.length ? '찾은 항목 ' + fs.length + '개 · 빨강 ' + by.red.length + ' · 노랑 ' + by.yellow.length + ' · 파랑 ' + by.blue.length : '찾은 항목이 없어요.',
      scanMem.demo ? h('span', { class: 'demo', text: '예시 코드 결과예요. 키는 모두 가짜이고, 값은 앞 8자와 길이만 보여 드려요.' }) : h('span', { class: 'demo', text: '값은 앞 8자와 길이만 보여 드려요. 전체 값은 복사할 수 없어요.' })));
    // 질문 1번 제안 (자동으로 바꾸지 않는다)
    var want = [];
    if (fs.some(function (f) { return f.rule === 'uses-supabase'; }) && state.tools.indexOf('supabase') === -1) want.push(['supabase', 'Supabase']);
    if (fs.some(function (f) { return f.rule === 'uses-firebase'; }) && state.tools.indexOf('firebase') === -1) want.push(['firebase', 'Firebase']);
    if (want.length) {
      var msg = h('p', null, (scanMem.demo ? '예시 코드에서 ' : '') + want.map(function (w) { return w[1]; }).join(' · ') + '를 쓰는 것 같아요. 질문 1번에 추가할까요? 자동으로 바꾸지 않아요.');
      var btns = h('div', { class: 'suggest-btns' }, want.map(function (w) {
        return h('button', { type: 'button', class: 'btn btn-secondary btn-sm', text: w[1] + ' 추가', onclick: function () {
          state.tools = state.tools.filter(function (t) { return t !== 'unknown'; });
          if (state.tools.indexOf(w[0]) === -1) state.tools.push(w[0]);
          save(); syncQInputs();
          if (view === 'cards') renderCards(); else renderFindings();
        } });
      }));
      box.appendChild(h('div', { class: 'banner warn', 'data-testid': 'lc-scan-suggest-tool' }, icon('i-warn'), h('div', null, msg, btns)));
    }
    ['red', 'yellow', 'blue'].forEach(function (lv) {
      var arr = by[lv]; if (!arr.length) return;
      var L = D.LEVEL_TEXT[lv];
      var g = h('div', { class: 'lvl-group' }, h('h3', null, icon(L.icon, 'icon-sm'), L.word + ' ' + arr.length + '개'), findingEl(arr[0]));
      if (arr.length > 1) g.appendChild(h('details', null, h('summary', { text: L.word.split(' · ')[0] + ' ' + (arr.length - 1) + '개 더 보기' }), arr.slice(1).map(findingEl)));
      box.appendChild(g);
    });
  }

  function renderScripts() {
    var box = $('#scan-scripts'); box.textContent = '';
    if (!scanMem.scripts.length) return;
    var baseInput = h('input', { id: 'site-base', class: 'input', inputmode: 'url', autocomplete: 'off', spellcheck: 'false', placeholder: 'https://my-app.lovable.app', value: scanMem.base || (scanMem.demo ? '' : urlMem) || '' });
    var ul = h('ul', { class: 'scripts', 'aria-label': '붙여 넣은 HTML의 스크립트 파일' });
    function draw() {
      ul.textContent = '';
      var base = baseInput.value.trim();
      scanMem.scripts.forEach(function (s) {
        var href = null;
        try { href = new URL(s.src, base ? (/^https?:\/\//i.test(base) ? base : 'https://' + base) : undefined).href; } catch (e) { href = null; }
        if (href && !/^https?:/i.test(href)) href = null;
        var link = href ? h('a', { href: href, target: '_blank', rel: 'noopener noreferrer', text: s.src }) : h('span', { class: 'path', text: s.src });
        var st = s.done ? h('span', { class: 'st done' }, icon('i-ok', 'icon-sm'), '넣음') : h('span', { class: 'st todo' }, icon('i-none', 'icon-sm'), '아직');
        var tog = h('button', { type: 'button', class: 'btn btn-quiet btn-sm', text: s.done ? '아직으로' : '넣음으로 표시', onclick: function () { s.done = !s.done; draw(); } });
        ul.appendChild(h('li', { 'data-testid': 'lc-scan-script-row' }, link, st, tog));
      });
    }
    baseInput.addEventListener('input', function () { scanMem.base = baseInput.value.trim(); draw(); });
    draw();
    box.appendChild(h('div', { class: 'scripts-box', 'data-testid': 'lc-scan-scripts' },
      h('h3', { text: '스크립트 파일 ' + scanMem.scripts.length + '개' }),
      h('p', { class: 'note', text: '붙여 넣은 HTML이 불러오는 파일이에요. 이 페이지는 내용을 받아 오지 않아요. 직접 새 탭으로 열어 전체 복사한 뒤, 위 칸 맨 아래에 이어 붙이고 다시 검사하세요.' }),
      h('div', { class: 'field' }, h('label', { for: 'site-base', text: '내 사이트 주소 (링크를 만들 때만 써요 · 저장하지 않음)' }), baseInput),
      ul));
  }

  // 파일 · 폴더 넣기
  function readEntries(entry, path, out) {
    return new Promise(function (resolve) {
      if (entry.isFile) { entry.file(function (f) { out.push({ file: f, path: path + f.name }); resolve(); }, function () { resolve(); }); return; }
      if (!entry.isDirectory) { resolve(); return; }
      if (/^(node_modules|\.git)$/.test(entry.name)) { out.skippedDirs = (out.skippedDirs || 0) + 1; resolve(); return; }
      var reader = entry.createReader(), all = [];
      (function more() {
        reader.readEntries(function (batch) {
          if (!batch.length) { Promise.all(all.map(function (e) { return readEntries(e, path + entry.name + '/', out); })).then(function () { resolve(); }); return; }
          all = all.concat(Array.prototype.slice.call(batch)); more();
        }, function () { resolve(); });
      })();
    });
  }
  function takeFiles(list, skippedDirs) {
    var msg = $('#drop-msg'); msg.textContent = '';
    var ok = [], skippedExt = [], over = 0, total = scanMem.files.reduce(function (a, f) { return a + f.size; }, 0);
    list.forEach(function (x) {
      var name = x.path || x.file.webkitRelativePath || x.file.name;
      if (/(^|\/)(node_modules|\.git)\//.test(name)) { skippedDirs = (skippedDirs || 0) + 1; return; }
      if (!EXT.test(x.file.name)) { skippedExt.push(x.file.name); return; }
      if (total + x.file.size > MAX_BYTES) { over += 1; return; }
      total += x.file.size; ok.push({ file: x.file, name: name });
    });
    if (scanMem.demo) { scanMem.files = []; scanMem.demo = false; }
    if (over) msg.appendChild(h('p', { class: 'err', text: '합계 30MB를 넘어서 마지막 파일 ' + over + '개는 읽지 않았어요. dist · build 폴더만 넣어 보세요.' }));
    if (skippedExt.length) msg.appendChild(h('p', { text: '글자 파일이 아니라 건너뛴 파일 ' + skippedExt.length + '개 (예: ' + skippedExt.slice(0, 3).join(', ') + '). .js .html 같은 글자 파일만 검사해요.' }));
    if (skippedDirs) msg.appendChild(h('p', { text: 'node_modules · .git 폴더는 건너뛰었어요.' }));
    if (!ok.length) return Promise.resolve();
    setStatus(true, '파일 읽는 중 · ' + ok.length + '개');
    return Promise.all(ok.map(function (x) { return x.file.text().then(function (t) { return { name: x.name, text: t, size: x.file.size }; }, function () { return null; }); })).then(function (read) {
      read.filter(Boolean).forEach(function (f) { scanMem.files.push(f); });
      msg.appendChild(h('p', { text: '넣은 파일 ' + scanMem.files.length + '개 · ' + (scanMem.files.reduce(function (a, f) { return a + f.size; }, 0) / 1048576).toFixed(1) + 'MB. 메모리에만 있고, 새로고침하면 사라져요.' }));
      return runScan();
    });
  }
  function onDrop(e) {
    e.preventDefault(); $('#scan-drop').classList.remove('is-over');
    var dt = e.dataTransfer; if (!dt) return;
    var items = dt.items ? Array.prototype.slice.call(dt.items) : [];
    var entries = items.map(function (it) { return it.kind === 'file' && it.webkitGetAsEntry ? it.webkitGetAsEntry() : null; });
    if (entries.length && entries.every(Boolean)) {
      var out = [];
      Promise.all(entries.map(function (en) { return readEntries(en, '', out); })).then(function () { takeFiles(out, out.skippedDirs); });
    } else {
      takeFiles(Array.prototype.slice.call(dt.files || []).map(function (f) { return { file: f, path: f.name }; }));
    }
  }

  function runDemo() {
    clearScan();
    scanMem.files = S.buildDemo().map(function (f) { return { name: f.name, text: f.text, size: f.text.length }; });
    scanMem.demo = true;
    $('#drop-msg').appendChild(h('p', { text: '예시 파일 2개(가짜 키)를 넣었어요. 내 코드를 붙여 넣으면 예시는 빠져요.' }));
    return runScan();
  }

  // ───────── 모두 지우기 ─────────
  function resetAll() {
    try { localStorage.removeItem(D.STORE_KEY); } catch (e) { /* 무시 */ }
    state = blank(); openId = null; urlMem = '';
    clearScan(); syncQInputs();
    $('#url-input').value = ''; $('#url-result').textContent = '';
    $('#card-groups').textContent = ''; $('#result').textContent = '';
    showView('home');
  }

  // ───────── 연결 ─────────
  function init() {
    renderPreview(); renderSources(); syncQInputs();
    placeScan($('#scan-slot'));
    $('#scan-fold').open = !mqMobile.matches;
    $('[data-testid="lc-start"]').addEventListener('click', startQuestions);
    $('[data-testid="lc-demo-scan"]').addEventListener('click', function () { showView('scan'); runDemo(); });
    $('[data-testid="lc-scan-open"]').addEventListener('click', openScanHere);
    $('#go-home').addEventListener('click', function () { showView('home'); });
    $$('input[name="tool"]').forEach(function (i) { i.addEventListener('change', onToolChange); });
    $$('input[name="pay"]').forEach(function (i) { i.addEventListener('change', function () { state.pay = i.value; save(); $('#q-err').textContent = ''; }); });
    $$('input[name="sell"]').forEach(function (i) { i.addEventListener('change', function () { state.sell = i.value; save(); $('#q-err').textContent = ''; }); });
    $('#q-next').addEventListener('click', qNext);
    $('#q-back').addEventListener('click', qBack);
    $('[data-testid="lc-url-read"]').addEventListener('click', readUrl);
    $('#url-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); readUrl(); } });
    $('#cards-requestion').addEventListener('click', startQuestions);
    $('[data-testid="lc-show-result"]').addEventListener('click', showResult);
    $('#opt-scan-toggle').addEventListener('click', function () {
      var b = $('#opt-scan-body'), open = b.hidden; b.hidden = !open; this.setAttribute('aria-expanded', String(open));
    });
    $('#scan-back').addEventListener('click', function () { if (prevView === 'cards') openCards(); else if (prevView === 'result') showResult(); else showView(prevView); });
    $('[data-testid="lc-scan-run"]').addEventListener('click', runScan);
    $('[data-testid="lc-scan-clear"]').addEventListener('click', clearScan);
    $('#scan-text').addEventListener('input', function () { if (scanMem.demo) { scanMem.files = []; scanMem.demo = false; $('#drop-msg').textContent = ''; } });
    var drop = $('#scan-drop');
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('is-over'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('is-over'); });
    drop.addEventListener('drop', onDrop);
    $('#pick-files').addEventListener('click', function () { $('#file-input').click(); });
    $('#pick-folder').addEventListener('click', function () { $('#folder-input').click(); });
    ['#file-input', '#folder-input'].forEach(function (s) {
      $(s).addEventListener('change', function () {
        var files = Array.prototype.slice.call(this.files || []).map(function (f) { return { file: f, path: f.webkitRelativePath || f.name }; });
        this.value = '';
        takeFiles(files);
      });
    });
    $('[data-testid="lc-reset"]').addEventListener('click', resetAll);
    showView('home', { focusHeading: false });
  }
  init();
})();
