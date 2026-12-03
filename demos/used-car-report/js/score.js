/* 종합 점수 계산기. 기준(rules)은 숫자 데이터로만 받는다.
   기준이 바뀌어도 이 함수는 그대로 두고 rules 값만 바꾸면 된다. */
(function () {
  'use strict';
  var D = window.UCR_DATA;

  var ST_LABEL = { ok: '양호', warn: '주의', bad: '불량' };
  var PANEL_LABEL = { ok: '정상', paint: '도장', sheet: '판금', replace: '교환' };
  var FRAME_LABEL = { ok: '정상', repair: '수리 흔적', replace: '교환' };

  function round1(n) { return Math.round(n * 10) / 10; }

  function gradeOf(score, rules) {
    var gs = rules.grades.slice().sort(function (a, b) { return b.min - a.min; });
    for (var i = 0; i < gs.length; i++) if (score >= gs[i].min) return gs[i];
    return gs[gs.length - 1];
  }

  /* 도막 수치로 상태를 제안한다 (교환은 수치로 알 수 없어 직원이 고른다). */
  function suggest(um, rules) {
    if (um == null || um === '' || isNaN(um)) return 'ok';
    if (um >= rules.thick.sheet) return 'sheet';
    if (um >= rules.thick.paint) return 'paint';
    return 'ok';
  }

  function compute(car, rules) {
    var lines = [];
    var total = rules.base;
    var cats = {};
    var counts = { warn: 0, bad: 0, empty: 0 };

    D.CATEGORIES.forEach(function (c) {
      var its = D.ITEMS.filter(function (i) { return i.cat === c.id; });
      var w = rules.catWeight[c.id] == null ? 1 : rules.catWeight[c.id];
      var pen = 0, warn = 0, bad = 0, empty = 0;
      its.forEach(function (it) {
        var v = car.items[it.id] || {};
        if (v.s === 'warn') { warn++; pen += rules.penalty.warn * w; }
        else if (v.s === 'bad') { bad++; pen += rules.penalty.bad * w; }
        else if (!v.s) empty++;
      });
      var maxPen = its.length * rules.penalty.bad * w || 1;
      cats[c.id] = { name: c.name, warn: warn, bad: bad, empty: empty, total: its.length,
        pct: Math.max(0, Math.round(100 * (1 - pen / maxPen))), pen: round1(pen) };
      counts.warn += warn; counts.bad += bad; counts.empty += empty;
      if (pen > 0) {
        lines.push({ label: c.name + ' 주의 ' + warn + '·불량 ' + bad + ' (가중치 ×' + w + ')', pts: -round1(pen) });
        total -= pen;
      }
    });

    var pc = { paint: 0, sheet: 0, replace: 0, measured: 0, total: 0 };
    var panelPen = 0;
    D.PANELS.forEach(function (p) {
      var v = car.panels[p.id] || {};
      if (!p.bumper) { pc.total++; if (v.um != null && v.um !== '') pc.measured++; }
      if (v.st && v.st !== 'ok') {
        pc[v.st]++;
        panelPen += (rules.panel[v.st] || 0) * (p.bumper ? rules.bumperFactor : 1);
      }
    });
    if (panelPen > 0) {
      lines.push({ label: '외판 교환 ' + pc.replace + '·판금 ' + pc.sheet + '·도장 ' + pc.paint + ' (범퍼 ×' + rules.bumperFactor + ')', pts: -round1(panelPen) });
      total -= panelPen;
    }

    var frameIssues = D.FRAME.filter(function (f) { return car.frame[f.id] && car.frame[f.id] !== 'ok'; });
    if (frameIssues.length) {
      var fp = frameIssues.length * rules.frameIssue;
      lines.push({ label: '골격 부위 이상 ' + frameIssues.length + '곳', pts: -fp });
      total -= fp;
    }

    var capped = false;
    total = Math.max(0, Math.min(100, total));
    if (frameIssues.length && total > rules.frameCap) {
      lines.push({ label: '골격 이상 차량 최대 점수 ' + rules.frameCap + '점 적용', pts: -round1(total - rules.frameCap) });
      total = rules.frameCap; capped = true;
    }
    var score = Math.round(total);
    var g = gradeOf(score, rules);
    return {
      score: score, grade: g.g, gradeText: g.text, lines: lines, cats: cats, counts: counts,
      panels: pc, frameIssues: frameIssues, capped: capped, ruleVersion: rules.version
    };
  }

  function summary(r) {
    var parts = [];
    parts.push(r.frameIssues.length ? '골격 부위 수리 이력 있음' : '골격(사고) 이력 없음');
    var p = r.panels;
    if (p.replace + p.sheet + p.paint === 0) parts.push('외판 수리 흔적 없음');
    else {
      var s = [];
      if (p.replace) s.push('교환 ' + p.replace);
      if (p.sheet) s.push('판금 ' + p.sheet);
      if (p.paint) s.push('도장 ' + p.paint);
      parts.push('외판 ' + s.join('·') + '곳');
    }
    var total = D.ITEMS.length;
    if (r.counts.warn + r.counts.bad === 0) parts.push('점검 ' + total + '개 모두 양호');
    else parts.push('점검 ' + total + '개 중 ' + [r.counts.bad ? '불량 ' + r.counts.bad + '개' : '', r.counts.warn ? '주의 ' + r.counts.warn + '개' : ''].filter(Boolean).join(' · '));
    return parts;
  }

  window.UCR_SCORE = {
    compute: compute, suggest: suggest, summary: summary, gradeOf: gradeOf,
    ST_LABEL: ST_LABEL, PANEL_LABEL: PANEL_LABEL, FRAME_LABEL: FRAME_LABEL
  };
})();
