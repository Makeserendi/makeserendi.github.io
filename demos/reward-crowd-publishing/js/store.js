/* 상태 저장과 포인트·결제 처리.
   - 잔액은 따로 저장하지 않고 원장(적립·차감 기록) 합계로 계산합니다.
   - 돈이 움직이는 요청에는 요청 키를 붙이고, 이미 처리한 키는 다시 반영하지 않습니다. */
(function () {
  'use strict';
  var KEY = 'reward-crowd-demo';
  var VERSION = 2;
  var CONF = window.DEMO.CONF;
  var st = null;
  var S = window.Store = {};

  S.load = function () {
    try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e) { st = null; }
    if (!st || st.v !== VERSION) { st = window.SEED(); S.save(); }
    return st;
  };
  S.get = function () { return st; };
  S.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(st)); }
    catch (e) { console.warn('저장 공간이 부족합니다', e); }
  };
  S.reset = function () { localStorage.removeItem(KEY); st = window.SEED(); S.save(); };
  S.uid = function (p) { return p + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); };

  S.user = function (id) { return st.users.find(function (u) { return u.id === id; }); };
  S.me = function () { return S.user(st.me); };

  S.bal = function (userId, wallet) {
    var u = S.user(userId);
    var b = u ? u.base[wallet] : 0;
    st.ledger.forEach(function (e) { if (e.userId === userId && e.wallet === wallet) b += e.amount; });
    return b;
  };

  function monthStart() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); }
  S.monthExchanged = function (userId) {
    var ms = monthStart();
    return st.ledger.reduce(function (sum, e) {
      return (e.userId === userId && e.kind === 'coupon' && e.at >= ms) ? sum - e.amount : sum;
    }, 0);
  };
  S.taxDoc = function (userId) {
    return st.taxDocs.filter(function (t) { return t.userId === userId; }).sort(function (a, b) { return b.at - a.at; })[0] || null;
  };

  function post(userId, wallet, amount, kind, title, key) {
    st.ledger.unshift({ id: S.uid('L'), at: Date.now(), userId: userId, wallet: wallet, amount: amount, kind: kind, title: title, key: key });
  }

  /* 요청 키 하나로 한 번만 처리. 실제 서비스에서는 DB 고유 제약 + 트랜잭션으로 같은 일을 합니다. */
  function once(key, kind, args, fn) {
    if (st.keys[key]) {
      st.dupBlocked += 1;
      S.save();
      return { dup: true, result: st.keys[key] };
    }
    var r = fn();
    if (r && r.error) return r;
    st.keys[key] = r;
    if (kind) st.lastOp = { key: key, kind: kind, args: args, at: Date.now() };
    S.save();
    return { dup: false, result: r };
  }

  var Ops = S.ops = {};

  Ops.exchange = function (args, key) {
    return once(key, 'exchange', args, function () {
      var c = st.coupons.find(function (x) { return x.id === args.couponId; });
      if (!c || !c.stock) return { error: 'soldout' };
      if (!st.session.phoneVerified) return { error: 'phone' };
      var bal = S.bal(st.me, 'general');
      if (bal < c.price) return { error: 'balance', need: c.price - bal };
      var after = S.monthExchanged(st.me) + c.price;
      var taxable = after > CONF.TAX_MONTHLY_LIMIT;
      var doc = S.taxDoc(st.me);
      if (taxable && !(doc && doc.status === 'approved')) return { error: 'tax', after: after };
      post(st.me, 'general', -c.price, 'coupon', '쿠폰 교환 · ' + c.name, key);
      var code = [0, 0, 0].map(function () { return String(Math.floor(1000 + Math.random() * 9000)); }).join(' ');
      st.myCoupons.unshift({ id: S.uid('MC'), name: c.name, code: code, at: Date.now(), used: false, key: key });
      return { name: c.name, price: c.price, code: code, taxable: taxable, monthTotal: after, withholding: taxable ? Math.round(after * CONF.TAX_RATE) : 0 };
    });
  };

  /* 후원: 출판P → 일반P → 결제(데모) 순서로 나눠 냅니다. */
  S.splitSupport = function (total, usePub, useGen) {
    var pub = usePub ? Math.min(S.bal(st.me, 'publish'), total) : 0;
    var gen = useGen ? Math.min(S.bal(st.me, 'general'), total - pub) : 0;
    return { pub: Math.max(pub, 0), gen: Math.max(gen, 0), pg: total - Math.max(pub, 0) - Math.max(gen, 0) };
  };

  Ops.support = function (args, key) {
    return once(key, 'support', args, function () {
      var p = st.projects.find(function (x) { return x.id === args.projectId; });
      if (!p || p.status !== 'live') return { error: 'closed' };
      var link = args.linkToken ? st.payLinks.find(function (l) { return l.token === args.linkToken; }) : null;
      if (args.linkToken && (!link || link.status !== 'open')) return { error: 'link' };
      var total = args.total;
      var sp = S.splitSupport(total, args.usePub, args.useGen);
      var payId = S.uid('P');
      if (sp.pub) post(st.me, 'publish', -sp.pub, 'support', '후원 · ' + p.title, key + ':pub');
      if (sp.gen) post(st.me, 'general', -sp.gen, 'support', '후원 · ' + p.title, key + ':gen');
      st.payments.unshift({ id: payId, at: Date.now(), userId: st.me, projectId: p.id, tierName: args.tierName, total: total, pub: sp.pub, gen: sp.gen, pg: sp.pg, status: 'paid', via: link ? '전용 링크' : '앱', key: key });
      p.raised += total;
      p.backers += 1;
      if (link) { link.status = 'used'; link.payId = payId; }
      return { payId: payId, total: total, pub: sp.pub, gen: sp.gen, pg: sp.pg, title: p.title };
    });
  };

  Ops.adjust = function (args, key) {
    return once(key, 'adjust', args, function () {
      if (!args.amount) return { error: 'amount' };
      if (S.bal(args.userId, args.wallet) + args.amount < 0) return { error: 'negative' };
      post(args.userId, args.wallet, args.amount, 'adjust', '관리자 조정 · ' + args.reason, key);
      return { userId: args.userId, amount: args.amount, wallet: args.wallet };
    });
  };

  Ops.approve = function (subId, points) {
    return once('approve:' + subId, null, null, function () {
      var s = st.submissions.find(function (x) { return x.id === subId; });
      if (!s) return { error: 'none' };
      var m = window.DEMO.MISSIONS.find(function (x) { return x.id === s.missionId; });
      s.status = 'approved';
      s.points = points;
      post(s.userId, s.wallet, points, 'mission', '미션 적립 · ' + m.title, 'approve:' + subId);
      return { points: points };
    });
  };

  Ops.cancelPayment = function (payId) {
    return once('cancel:' + payId, null, null, function () {
      var p = st.payments.find(function (x) { return x.id === payId; });
      if (!p || p.status !== 'paid') return { error: 'state' };
      p.status = 'canceled';
      p.canceledAt = Date.now();
      var proj = st.projects.find(function (x) { return x.id === p.projectId; });
      if (proj) { proj.raised -= p.total; proj.backers -= 1; }
      if (p.pub) post(p.userId, 'publish', p.pub, 'refund', '후원 취소 환원 · ' + (proj ? proj.title : ''), 'cancel:' + payId + ':pub');
      if (p.gen) post(p.userId, 'general', p.gen, 'refund', '후원 취소 환원 · ' + (proj ? proj.title : ''), 'cancel:' + payId + ':gen');
      return { refundPoints: p.pub + p.gen, refundCard: p.pg };
    });
  };

  Ops.reviewReward = function () {
    return once('mission:m4:' + st.me, null, null, function () {
      post(st.me, 'general', 100, 'mission', '미션 적립 · 참여 후기 남기기', 'mission:m4:' + st.me);
      return { points: 100 };
    });
  };

  /* 마지막 요청을 같은 키로 다시 보냅니다(중복 방지 확인용). */
  S.replayLast = function () {
    var op = st.lastOp;
    if (!op) return null;
    return Ops[op.kind](op.args, op.key);
  };

  /* 영수증 제출: 이미지 지문으로 중복을 막고, AI 판독 결과로 승인·검수·반려를 나눕니다. */
  S.submitReceipt = function (missionId, img, fp, ai) {
    var m = window.DEMO.MISSIONS.find(function (x) { return x.id === missionId; });
    var dupOf = st.submissions.find(function (x) { return x.fp === fp && x.status !== 'blocked'; });
    var sub = { id: S.uid('S'), at: Date.now(), userId: st.me, missionId: missionId, img: img, fp: fp, ai: ai, points: 0, wallet: m.wallet };
    if (dupOf) {
      sub.status = 'blocked';
      sub.reason = '이미 제출된 이미지(' + new Date(dupOf.at).toLocaleDateString('ko-KR') + ' 제출분과 같음)';
      sub.ai = null;
      st.dupBlocked += 1;
    } else if (ai.category && ai.category !== m.category) {
      sub.status = 'rejected'; sub.reason = '미션 업종과 다름(' + ai.category + ')';
    } else if (ai.amount != null && ai.amount < m.minAmount) {
      sub.status = 'rejected'; sub.reason = '금액 미달(' + window.DEMO.won(m.minAmount) + '원 이상)';
    } else if (ai.conf < st.autoApprove || ai.amount == null) {
      sub.status = 'review'; sub.reason = 'AI 신뢰도 낮음(' + ai.conf.toFixed(2) + ') · 담당자 확인';
      sub.points = m.reward;
    } else {
      sub.status = 'approved'; sub.reason = '자동 승인';
      sub.points = m.reward;
      post(st.me, m.wallet, m.reward, 'mission', '미션 적립 · ' + m.title, 'approve:' + sub.id);
      st.keys['approve:' + sub.id] = { points: m.reward };
    }
    st.submissions.unshift(sub);
    S.save();
    return sub;
  };
})();
