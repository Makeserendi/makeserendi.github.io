/* 현장 (#/factory/<token>): 어두운 바탕 위 요청 카드 줄(오래된 것부터), 카드마다 경과 시간이 가장 큰 숫자.
   새 요청 = 경보 띠 + 반복음, 「확인」 한 번에 모두 확인. 판정은 오래된 것부터 한 건씩. */
(function () {
  'use strict';
  var App = (window.App = window.App || {});
  var S = App.store, F = App.fmt, U = App.ui, esc = F.esc;

  var root, token, tabId = 't' + Math.random().toString(36).slice(2, 8);
  var syncOnline = null;
  var drafts = {}, histOpen = null, correcting = null, corr = { key: null, memo: '' }, notice = null, sendErr = '';
  // 상태가 바뀐 뒤 포커스를 둘 곳(앞에서부터 있는 것 하나). 다시 그린 다음에 옮긴다
  var wantFocus = null;
  function focusNext(list) { wantFocus = list; }
  function applyFocus() {
    if (!wantFocus) return;
    for (var i = 0; i < wantFocus.length; i++) {
      var n = root.querySelector(wantFocus[i]);
      if (n) { wantFocus = null; n.focus(); if (n.getAttribute('data-testid') === 'factory-result-btn') revealResults(); return; }
    }
  }
  // 결과 버튼 세 개가 바닥에 붙은 회신 줄에 가리지 않게, 필요한 만큼만 내린다
  function revealResults() {
    var g = root.querySelector('.fx-detail .results'), bar = root.querySelector('.fx-send');
    if (!g) return;
    var gr = g.getBoundingClientRect();
    var limit = bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().top : window.innerHeight;
    var over = gr.bottom - limit + 8;
    if (over > 0) window.scrollBy(0, Math.min(over, Math.max(0, gr.top - 8)));
  }
  function typeName(r) { return r.type === 'defect' ? '불량 판정' : '배송 확인'; }

  function mount(el, tk) {
    root = el; token = tk;
    // 현장 크기(floor). 세 화면 함께 보기의 작은 미리보기 칸일 때만 PC 크기로 줄여 보여 준다
    var mq = window.matchMedia('(min-width: 30em)');
    var setScale = function () { if (!U.embedded || mq.matches) document.documentElement.setAttribute('data-scale', 'floor'); else document.documentElement.removeAttribute('data-scale'); };
    setScale(); if (mq.addEventListener) mq.addEventListener('change', setScale);
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('keydown', onKey);
    S.subscribe(update);
    App.sound.onChange(function () { update(S.get()); });
    U.onTick(tick);
    S.touchDevice(token);
    syncOnline = U.watchOnline(root);
    update(S.get());
  }

  function ageClass(r, now) {
    if (S.isOverdue(r) || r.deadlineAt <= now) return 'age-2';
    return (now - r.createdAt) >= S.LIMIT_MS / 2 ? 'age-1' : 'age-0';
  }
  var soundAsked = false; // 「소리 켜기」를 누른 순간부터 켜진 화면으로 (브라우저가 막으면 되돌림)
  function soundOn() { return App.sound.isOn() || soundAsked; }

  function update(s) {
    s = s || S.get();
    var d = S.device(s, token);
    var html;
    // 다른 화면이 먼저 회신한 건
    Object.keys(drafts).forEach(function (id) {
      var r = S.byId(s, id);
      if (r && r.status === 'done' && r.result && r.result.by !== tabId) {
        notice = { kind: 'warn', text: F.josa(r.no, '은/는') + ' 다른 화면에서 이미 회신됨 (' + F.hms(r.result.at) + ') — 고치려면 지난 이력에서 정정', until: Date.now() + 8000 };
        delete drafts[id];
      }
    });
    if (!d || d.revokedAt) {
      if (!App.soundIsHosted) App.sound.setAlarm(false);
      html = U.band() + '<main class="fx fx-revoked-wrap" data-surface="dark"><div class="blocked-screen fx-revoked" data-testid="revoked-screen" role="alert" data-surface="dark">' +
        '<svg class="ic-lg" aria-hidden="true"><use href="#i-block"/></svg>' +
        '<b>' + (d ? '이 기기 주소는 폐기되었습니다' : '등록되지 않은 기기 주소입니다') + '</b>' +
        '<span>' + (d ? '본사 관리자가 ' + F.when(d.revokedAt) + '에 막았습니다. ' : '') + '새 주소는 본사 관리자에게 받으세요.</span></div></main>';
      U.render(root, html);
      return;
    }
    var open = S.openFor(s, token);
    var ringing = open.some(S.needsAlarm);
    if (!App.soundIsHosted) App.sound.setAlarm(ringing);
    var state = ringing ? (soundOn() ? 'alarm' : 'warn') : (open.length ? 'ack' : 'idle');
    var now = Date.now();
    if (notice && notice.until < now) notice = null;

    html = U.band() + U.offlineBand();
    if (state === 'warn') {
      html += warnHtml(open, now);
    } else {
      html += '<div class="fx is-' + state + '">' + topHtml(s, d, open) + bandHtml(s, open, state, now) +
        '<main class="fx-body" data-surface="dark">' +
        (notice ? '<div class="fx-notice is-' + notice.kind + '" role="status" tabindex="-1">' + esc(notice.text) + '</div>' : '') +
        (open.length ? queueHtml(s, open, state, now) : idleHtml(s)) +
        histHtml(s, open.length) + '</main></div>';
    }
    if (correcting) html += corrHtml(s);
    U.render(root, html);
    if (syncOnline) syncOnline();
    applyFocus();
  }

  function topHtml(s, d, open) {
    var on = soundOn();
    return '<header class="fx-top" data-surface="dark"><div class="fx-name"><b>' + esc(d.name) + '</b><span>' + esc(d.place || '') + ' · 이 기기 주소 #/factory/' + esc(token) + '</span></div>' +
      '<span class="fx-count' + (open.length > 1 ? ' is-many' : '') + '" data-testid="factory-queue-count">대기 <b>' + open.length + '</b>건</span>' +
      '<button type="button" class="btn fx-snd' + (on ? '' : ' off') + '" data-testid="factory-sound-on" data-act="sound" data-key="snd" aria-pressed="' + on + '">' +
      '<svg class="ic-md" aria-hidden="true"><use href="#' + (on ? 'i-snd' : 'i-mute') + '"/></svg>' + (on ? '소리 켜짐' : '소리 꺼짐 · 켜기') + '</button></header>';
  }
  // 경보 띠: 제목에 유형, 큰 숫자는 그 건의 경과 시간(카드와 같은 시계). 기준을 넘긴 건이 있으면 그 건을 적는다
  function bandHtml(s, open, state, now) {
    if (state === 'alarm') {
      var ov = open.filter(function (r) { return S.isOverdue(r) && !r.realarmAckAt; })[0];
      var ringing = open.filter(S.needsAlarm), lead = ov || ringing[0] || open[0];
      var pend = ringing.length;
      var title = ov ? '기준 시간 넘김 · ' + esc(lead.no) + ' ' + typeName(lead) : '새 요청 · ' + typeName(lead) + (pend > 1 ? ' 외 ' + (pend - 1) + '건' : '');
      return '<div class="f-band ' + (ov ? 'lv2' : 'lv1') + '" role="alert" data-testid="alarm-band"' + (ov ? ' data-surface="dark"' : '') + '>' +
        '<svg class="ic-lg" aria-hidden="true"><use href="#' + (ov ? 'i-tri' : 'i-bell') + '"/></svg>' +
        '<div class="msg"><b>' + title + '</b><span>' + (ov ? '다시 알림 · 본사에 지연 경고가 갔습니다. 확인하고 회신해 주세요.' : '「확인」을 누를 때까지 소리가 반복됩니다') + '</span></div>' +
        '<div class="big"><span data-el="' + esc(lead.id) + '" data-testid="alarm-elapsed">' + F.mss(S.elapsed(lead, now)) + '</span><small>' + esc(lead.no) + ' 경과' + (ov ? ' · 기준 ' + F.mss(S.LIMIT_MS) + ' 넘김' : '') + '</small></div>' +
        '<button type="button" class="ack-btn" data-testid="factory-ack" data-act="ack" data-key="ack"><svg class="ic-lg" aria-hidden="true"><use href="#i-check"/></svg>확인 · 소리 끄기' + (open.length > 1 ? ' (' + open.length + '건 모두)' : '') + '</button></div>';
    }
    if (state === 'ack') {
      var last = open.reduce(function (a, r) { var t = Math.max(r.ackAt || 0, r.realarmAckAt || 0); return t > a.t ? { t: t, by: (r.realarmAckAt && r.realarmAckAt >= (r.ackAt || 0)) ? r.realarmAckBy : r.ackBy } : a; }, { t: 0, by: null });
      var other = last.by && last.by !== tabId && last.by !== 'seed';
      return '<div class="f-band lvack fx-ackband" data-surface="dark"><svg class="ic-md" aria-hidden="true"><use href="#i-check"/></svg>' +
        '<div class="msg"><b>' + (other ? '다른 화면에서 확인함 ' : '확인함 ') + (last.t ? F.hms(last.t) : '') + '</b><span>소리 멈춤 · 오래된 것부터 하나씩 판정하세요</span></div><span></span></div>';
    }
    return '';
  }
  function warnHtml(open, now) {
    return '<div class="fx-warn" role="alert"><div class="fx-warn-in" data-surface="dark">' +
      '<svg class="ic-lg" aria-hidden="true"><use href="#i-mute"/></svg>' +
      '<b class="warn-title">새 요청 · ' + typeName(open[0]) + ' — 소리가 꺼져 있습니다</b>' +
      '<p class="warn-sub"><span data-testid="factory-queue-count">대기 <b>' + open.length + '</b>건</span> · ' + esc(open[0].no) + ' <b data-el="' + esc(open[0].id) + '" data-testid="alarm-elapsed">' + F.mss(S.elapsed(open[0], now)) + '</b> 경과' + (S.isOverdue(open[0]) ? ' · 기준 ' + F.mss(S.LIMIT_MS) + ' 넘김' : '') + '</p>' +
      '<div class="warn-acts"><button type="button" class="btn fx-warn-snd" data-testid="factory-sound-on" data-act="sound" data-key="snd"><svg class="ic-md" aria-hidden="true"><use href="#i-snd"/></svg>소리 켜기</button>' +
      '<button type="button" class="ack-btn" data-testid="factory-ack" data-act="ack" data-key="ack"><svg class="ic-lg" aria-hidden="true"><use href="#i-check"/></svg>확인</button></div>' +
      '<ol class="warn-list">' + open.slice(0, 3).map(function (r) {
        return '<li data-testid="factory-request-item"><span class="tag">' + (r.type === 'defect' ? '불량 판정' : '배송 확인') + '</span><b>' + esc(r.title) + '</b><span class="w-el" data-el="' + esc(r.id) + '">' + F.mss(S.elapsed(r, now)) + '</span></li>';
      }).join('') + (open.length > 3 ? '<li class="more">외 ' + (open.length - 3) + '건</li>' : '') + '</ol>' +
      '<p class="warn-note">「확인」을 누르면 소리도 함께 켜져, 다음 요청부터는 소리로 알립니다.</p></div></div>';
  }
  function idleHtml(s) {
    var on = soundOn(), w = App.sound.wakeState();
    var last = s.requests.filter(function (r) { return r.device === token && r.result; }).sort(function (a, b) { return b.result.at - a.result.at; })[0];
    // 화면 꺼짐 방지를 못 해도 평시 화면에 큰 경고를 띄우지 않는다. 작은 안내 한 줄
    var wakeText = w === 'on' ? '화면 꺼짐 방지 켜짐' :
      (w === 'unsupported' || w === 'failed') ? '화면 꺼짐 방지 못 함 · 태블릿 설정에서 화면 꺼짐을 \'안 함\'으로' :
      '화면 꺼짐 방지는 소리를 켜면 함께 켜집니다';
    return '<section class="fx-idle" aria-label="평시"><svg class="ic-lg" aria-hidden="true"><use href="#i-ok"/></svg>' +
      '<b class="idle-title">대기 중</b>' +
      '<ul class="idle-status"><li class="' + (on ? 'is-on' : 'is-off') + '"><svg class="ic-md" aria-hidden="true"><use href="#' + (on ? 'i-snd' : 'i-mute') + '"/></svg>' + (on ? '소리 켜짐' : '소리 꺼짐 — 위의 「소리 꺼짐 · 켜기」를 누르세요') + '</li>' +
      '<li class="' + (w === 'on' ? 'is-on' : 'is-quiet') + '"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>' + esc(wakeText) + '</li></ul>' +
      '<p class="idle-note">요청이 오면 소리와 함께 화면 위가 노랗게 바뀝니다.' + (last ? ' 마지막 회신 ' + F.when(last.result.at) + ' · ' + esc(last.no) : '') + '</p></section>';
  }
  function cdHtml(r, now) {
    if (S.isOverdue(r)) return '<span class="fx-cd is-over"><svg class="ic" aria-hidden="true"><use href="#i-tri"/></svg>기준 ' + F.mss(S.LIMIT_MS) + ' 넘김 · 본사에 지연 경고</span>';
    return '<span class="fx-cd" data-testid="delay-countdown">지연 경고까지 <b data-left="' + esc(r.id) + '">' + F.mss(r.deadlineAt - now) + '</b></span>';
  }
  function kind(r) { return '<span class="tag">' + typeName(r) + '</span>'; }
  function queueHtml(s, open, state, now) {
    var rest = open.slice(1);
    return detailHtml(s, open[0], open.length, now) +
      (rest.length ? '<section class="fx-next" aria-label="다음 차례"><h2 class="fx-h">다음 차례 ' + rest.length + '건 · 오래된 순</h2><ol>' +
        rest.map(function (r) { return cardHtml(s, r, now); }).join('') + '</ol></section>' : '');
  }
  function cardHtml(s, r, now) {
    var unacked = S.needsAlarm(r);
    return '<li data-testid="factory-request-item" class="fx-card ' + ageClass(r, now) + (unacked ? ' is-new' : '') + '" data-card="' + esc(r.id) + '">' +
      (unacked ? '<span class="hazard" aria-hidden="true"></span>' : '') +
      '<div class="fx-card-head"><span class="elapsed"><b data-el="' + esc(r.id) + '">' + F.mss(S.elapsed(r, now)) + '</b><small>경과</small></span>' +
      '<span class="fx-card-meta">' + kind(r) + '<span>' + esc(r.no) + '</span></span></div>' +
      '<div class="fx-card-body"><b class="t">' + esc(r.title) + '</b>' + cdHtml(r, now) + '</div></li>';
  }
  function detailHtml(s, r, total, now) {
    var acked = r.status !== 'pending', unacked = S.needsAlarm(r);
    var dr = drafts[r.id] || (drafts[r.id] = { key: null, memo: '' });
    var h = '<section class="fx-detail ' + ageClass(r, now) + (acked ? ' is-acked' : '') + '" data-testid="factory-request-item" data-card="' + esc(r.id) + '" aria-labelledby="d-title">' +
      (unacked ? '<span class="hazard" aria-hidden="true"></span>' : '') +
      '<div class="fx-d-head"><span class="elapsed"><b data-el="' + esc(r.id) + '">' + F.mss(S.elapsed(r, now)) + '</b><small>경과</small></span>' +
      '<span class="fx-d-meta">' + kind(r) + '<span>' + esc(r.no) + (total > 1 ? ' · 지금 판정 1/' + total : '') + '</span></span>' + cdHtml(r, now) + '</div>' +
      '<div class="fx-d-in"><div class="fx-d-info">' +
      '<h2 class="fx-d-title" id="d-title">' + esc(r.title) + '</h2><p class="fx-d-by">상담원 ' + esc(r.agent) + ' · ' + F.hms(r.createdAt) + ' 등록</p>';
    if (r.type === 'defect') {
      h += (r.symptom ? '<p class="fx-d-text">' + esc(r.symptom) + '</p>' : '') +
        U.thumbs(r.photos, r.no) + (r.photos.length ? '<p class="fx-hint">사진을 누르면 크게 봅니다 · ' + r.photos.length + '장</p>' : '');
    } else {
      var c = r.cust || {};
      h += '<dl class="fx-facts">' +
        fact('주문번호', c.orderNo) + fact('운송장번호', c.trackingNo) + fact('운송장 등록일', c.trackingDate) + fact('안내한 배송일', c.promisedDate) +
        '</dl>' + (c.inquiry ? '<p class="fx-d-text">' + esc(c.inquiry) + '</p>' : '');
    }
    if (acked) h += '<p class="fx-tail">결과 버튼 문구는 요청서의 용어로 바꿉니다</p>';
    h += '</div><div class="fx-d-act">';
    if (!acked) {
      h += '<p class="fx-lock"><svg class="ic-md" aria-hidden="true"><use href="#i-info"/></svg>위의 「확인」을 누르면 결과 버튼이 나옵니다</p>';
    } else {
      h += '<div class="results" role="group" aria-label="결과 하나 고르기">' + S.RESULTS[r.type].map(function (x) {
        return resultBtn(x, dr.key === x.key, 'pick', r.id, true);
      }).join('') + '</div>';
    }
    h += '</div></div>';
    if (acked) {
      var sel = dr.key ? S.resultDef(r.type, dr.key) : null;
      var ph = sel && sel.memoRequired ? '꼭 적기 — ' + sel.memoHint : '한 줄 메모 (선택) — 예: 같은 로트 2건 더 확인함';
      // 결과를 고르기 전(또는 꼭 적을 메모가 비었을 때)에는 회신 버튼을 막고 이유를 한 줄로 적는다
      var blocked = !sel || (sel.memoRequired && !(dr.memo || '').trim());
      var why = !sel ? '결과 하나를 고르면 회신할 수 있습니다' :
        blocked ? '메모를 꼭 적어 주세요 — ' + sel.memoHint :
        '「' + sel.label + '」 → ' + r.agent + ' 상담원에게 회신';
      h += '<div class="fx-send"><label class="visually-hidden" for="memo-' + esc(r.id) + '">한 줄 메모</label>' +
        '<input id="memo-' + esc(r.id) + '" class="input' + (sel && sel.memoRequired ? ' is-need' : '') + '" data-testid="factory-memo" data-key="memo-' + esc(r.id) + '" data-memo="' + esc(r.id) + '" autocomplete="off" placeholder="' + esc(ph) + '" value="' + esc(dr.memo) + '">' +
        '<button type="button" class="btn btn-primary fx-send-btn" data-testid="factory-send" data-act="send" data-id="' + esc(r.id) + '" data-key="send" aria-disabled="' + blocked + '" aria-describedby="why-' + esc(r.id) + '"><svg class="ic-md" aria-hidden="true"><use href="#i-send"/></svg>회신 보내기</button>' +
        '<p class="fx-why' + (sendErr ? ' is-err' : '') + '" id="why-' + esc(r.id) + '" data-testid="factory-send-why"' + (sendErr ? ' role="alert"' : '') + '>' + esc(sendErr || why) + '</p></div>';
    }
    return h + '</section>';
  }
  function fact(k, v) { return '<div><dt>' + k + '</dt><dd>' + (v ? esc(v) : '<i class="none">없음</i>') + '</dd></div>'; }
  function resultBtn(x, pressed, act, id, testid) {
    return '<button type="button" class="result" ' + (testid ? 'data-testid="factory-result-btn" ' : '') + 'data-act="' + act + '" data-id="' + esc(id) + '" data-k="' + x.key + '" data-key="' + act + '-' + x.key + '" aria-pressed="' + pressed + '">' +
      '<span class="mark"><svg aria-hidden="true"><use href="#i-check"/></svg></span>' +
      '<span class="txt"><b><svg class="ic-md" aria-hidden="true"><use href="#' + x.icon + '"/></svg>' + esc(x.label) + '</b><small>' + esc(x.sub) + '</small></span><span class="sel">선택됨</span></button>';
  }
  function histHtml(s, openCount) {
    var done = s.requests.filter(function (r) { return r.device === token && r.status === 'done'; }).sort(function (a, b) { return b.result.at - a.result.at; }).slice(0, 8);
    var isOpen = histOpen == null ? openCount === 0 : histOpen;
    var h = '<section class="fx-hist" data-testid="factory-history" aria-label="지난 이력"><button type="button" class="fx-hist-toggle" data-act="hist" data-key="hist" aria-expanded="' + isOpen + '">' +
      '<span>지난 이력 · 최근 ' + done.length + '건</span><span class="opt">잘못 누른 결과는 「정정」으로 고칩니다</span><svg class="ic-md" aria-hidden="true"><use href="#i-down"/></svg></button>';
    if (isOpen) {
      h += done.length ? '<ul class="fx-hist-list">' + done.map(function (r) {
        var st = S.stateOf(r);
        return '<li>' + U.chip(st) + '<span class="h-main"><b>' + esc(r.no) + ' ' + esc(r.title) + '</b><span>' + esc(r.result.label) + (r.result.memo ? ' · ' + esc(r.result.memo) : '') + '</span></span>' +
          '<time>' + F.when(r.result.at) + '</time><button type="button" class="btn btn-secondary" data-testid="factory-correct" data-act="correct" data-id="' + esc(r.id) + '" data-key="c-' + esc(r.id) + '">정정</button></li>';
      }).join('') + '</ul>' : '<p class="fx-q-empty">아직 회신한 요청이 없습니다.</p>';
    }
    return h + '</section>';
  }
  function corrHtml(s) {
    var r = S.byId(s, correcting);
    if (!r || !r.result) { correcting = null; return ''; }
    var defs = S.RESULTS[r.type], sel = corr.key ? S.resultDef(r.type, corr.key) : null;
    return '<div class="fx-scrim"><div class="fx-dialog" role="dialog" aria-modal="true" aria-labelledby="corr-h">' +
      '<h2 id="corr-h">' + esc(r.no) + ' 결과 고치기</h2>' +
      '<p class="fx-d-text">지금 결과: <b>' + esc(r.result.label) + '</b> (' + F.when(r.result.at) + '). 고치면 상담원에게 다시 알림이 가고, 이력에는 둘 다 남습니다.</p>' +
      '<div class="results" role="group" aria-label="바꿀 결과">' + defs.map(function (x) {
        var cur = x.key === r.result.key;
        return cur ? '<div class="result is-current" aria-disabled="true"><span class="mark"></span><span class="txt"><b><svg class="ic-md" aria-hidden="true"><use href="#' + x.icon + '"/></svg>' + esc(x.label) + '</b><small>지금 결과</small></span></div>' : resultBtn(x, corr.key === x.key, 'cpick', r.id, false);
      }).join('') + '</div>' +
      '<div class="field"><label for="corr-memo">한 줄 메모' + (sel && sel.memoRequired ? ' <em class="req-mark">꼭 적기</em>' : ' <span class="opt">(선택)</span>') + '</label><input id="corr-memo" class="input" data-key="corr-memo" data-cmemo="1" autocomplete="off" placeholder="' + esc(sel && sel.memoHint ? sel.memoHint : '고친 이유') + '" value="' + esc(corr.memo) + '"></div>' +
      (corr.err ? '<p class="err" role="alert">' + esc(corr.err) + '</p>' : '') +
      '<div class="fx-dialog-acts"><button type="button" class="btn btn-primary" data-act="csend" data-key="csend">정정 보내기</button><button type="button" class="btn btn-secondary" data-act="cclose" data-key="cclose">닫기</button></div>' +
      '</div></div>';
  }

  function tick(now) {
    if (!root) return;
    var s = S.get();
    root.querySelectorAll('[data-el]').forEach(function (b) { var r = S.byId(s, b.getAttribute('data-el')); if (r) b.textContent = F.mss(S.elapsed(r, now)); });
    root.querySelectorAll('[data-left]').forEach(function (b) { var r = S.byId(s, b.getAttribute('data-left')); if (r) b.textContent = F.mss(r.deadlineAt - now); });
    root.querySelectorAll('[data-card]').forEach(function (c) {
      var r = S.byId(s, c.getAttribute('data-card')); if (!r) return;
      var a = ageClass(r, now);
      if (!c.classList.contains(a)) { c.classList.remove('age-0', 'age-1', 'age-2'); c.classList.add(a); }
    });
    if (notice && notice.until < now) { notice = null; update(s); }
    S.checkDeadlines();
  }

  function onClick(e) {
    var b = e.target.closest('[data-act]'); if (!b || !root.contains(b)) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (act === 'sound') {
      if (soundOn()) { App.sound.test(); return; }
      soundAsked = true;
      update(S.get());
      App.sound.unlock().then(function (ok) { soundAsked = false; if (ok) App.sound.keepAwake(); update(S.get()); });
    }
    if (act === 'ack') {
      if (!App.sound.isOn()) App.sound.unlock().then(function (ok) { if (ok) App.sound.keepAwake(); }); // 확인을 누른 손으로 소리도 연다
      focusNext(['[data-testid="factory-result-btn"]']);
      S.ackAll(token, tabId);
      window.scrollTo(0, 0);
    }
    if (act === 'warp') S.warp(id);
    if (act === 'pick') {
      var d = drafts[id] || (drafts[id] = { key: null, memo: '' });
      d.key = b.getAttribute('data-k'); sendErr = '';
      if (S.resultDef(S.byId(S.get(), id).type, d.key).memoRequired && !(d.memo || '').trim()) focusNext(['[data-memo="' + id + '"]']);
      update(S.get());
    }
    if (act === 'send') send(id);
    if (act === 'hist') { histOpen = b.getAttribute('aria-expanded') !== 'true'; update(S.get()); }
    if (act === 'correct') { correcting = id; corr = { key: null, memo: '' }; focusNext(['.fx-dialog .result:not(.is-current)']); update(S.get()); }
    if (act === 'cpick') { corr.key = b.getAttribute('data-k'); corr.err = ''; if (S.resultDef(S.byId(S.get(), correcting).type, corr.key).memoRequired) focusNext(['#corr-memo']); update(S.get()); }
    if (act === 'cclose') { focusNext(['[data-key="c-' + correcting + '"]']); correcting = null; update(S.get()); }
    if (act === 'csend') {
      var r = S.byId(S.get(), correcting);
      var def = corr.key && S.resultDef(r.type, corr.key);
      if (!def) { corr.err = '바꿀 결과를 하나 고르세요.'; update(S.get()); return; }
      if (def.memoRequired && !corr.memo.trim()) { corr.err = '메모를 꼭 적어 주세요. (' + def.memoHint + ')'; update(S.get()); return; }
      try { S.correct(correcting, corr.key, corr.memo.trim(), token); }
      catch (x) { corr.err = '저장 공간이 부족해 정정하지 못했습니다. 고른 결과와 메모는 그대로 있습니다.'; update(S.get()); return; }
      notice = { kind: 'ok', text: r.no + ' 정정 보냄 · ' + def.label + ' · 상담원에게 다시 알렸습니다', until: Date.now() + 6000 };
      focusNext(['[data-key="c-' + correcting + '"]', '.fx-notice']);
      correcting = null; histOpen = true;
      update(S.get());
    }
  }
  function send(id) {
    var s = S.get(), r = S.byId(s, id), d = drafts[id] || {};
    var def = d.key && S.resultDef(r.type, d.key);
    if (!def) { sendErr = '결과를 먼저 하나 고르세요'; focusNext(['[data-testid="factory-result-btn"]']); update(s); return; }
    if (def.memoRequired && !(d.memo || '').trim()) { sendErr = '메모를 꼭 적어 주세요 — ' + def.memoHint; focusNext(['[data-memo="' + id + '"]']); update(s); return; }
    sendErr = '';
    var out;
    try { out = S.reply(id, d.key, (d.memo || '').trim(), token, tabId); }
    catch (x) { sendErr = '저장 공간이 부족해 회신하지 못했습니다. 고른 결과와 메모는 그대로 있습니다.'; update(s); return; }
    delete drafts[id];
    window.scrollTo(0, 0);
    if (!out.ok && out.why === 'already') notice = { kind: 'warn', text: '이미 회신됨 — 고치려면 지난 이력에서 정정', until: Date.now() + 8000 };
    else if (out.ok) notice = { kind: 'ok', text: r.no + ' 회신 보냄 · ' + def.label + ' · ' + F.hms(out.req.result.at), until: Date.now() + 5000 };
    // 다음 건이 있으면 그 결과 버튼(또는 확인), 없으면 알림 줄로
    focusNext(['[data-testid="factory-result-btn"]', '[data-testid="factory-ack"]', '.fx-notice']);
    update(S.get());
  }
  function onInput(e) {
    var id = e.target.getAttribute('data-memo');
    if (id) { (drafts[id] || (drafts[id] = { key: null, memo: '' })).memo = e.target.value; sendErr = ''; update(S.get()); return; }
    if (e.target.hasAttribute('data-cmemo')) corr.memo = e.target.value;
  }
  function onKey(e) {
    if (e.key === 'Escape' && correcting && !App.photos.isOpen()) { e.preventDefault(); correcting = null; update(S.get()); }
    if (e.key === 'Enter' && e.target.hasAttribute('data-memo')) { e.preventDefault(); send(e.target.getAttribute('data-memo')); }
  }

  App.factory = { mount: mount, rerender: function () { update(S.get()); } };
})();
