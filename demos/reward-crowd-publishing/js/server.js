/* 가짜 서버 — 같은 페이지 안에서 서버 역할을 하는 모듈 하나.
   화면은 이 모듈의 함수로만 포인트 · 결제 · 쿠폰을 바꾼다. 함수는 모두 비동기(지연 있음).
   - 잔액을 저장하지 않는다. 원장 행이 진실이고, 지갑 값(projection)은 같은 "트랜잭션" 안에서 함께 바뀐다.
     대사표는 지갑 값을 원장을 처음부터 다시 더한 값과 대조한다. (실제 시스템은 wallet_balance 뷰로 바로 계산)
   - 멱등 키: 처리한 키는 유일 제약처럼 거절한다(ops 표 + 원장 key 유일).
   - 교환 · 후원의 회원은 세션(S.session)에서, 쿠폰 가격은 이 모듈의 상품 표(COUPONS)에서만 읽는다.
     화면이 보내는 것은 상품 id · 멱등 키 · 후원 금액뿐이다(code/handler.ts 와 같은 규칙).
   - 안전장치 끈 비교는 복사본에서만 돈다. 그동안 저장 · 방송하지 않아, 새로고침하면 진짜 원장이 그대로 있다.
   - 행 잠금 흉내: 회원 · 지갑마다 비동기 잠금(Lock). 잠근 뒤에 키 → 잔액 → 넣기 순서. (code/spend.sql 과 같은 순서)
   - 상대 시스템(쿠폰 공급사(데모) · PG 결제(데모))도 이 안에 있다. 주문번호 = 멱등 키라 상대 쪽도 한 번만 처리한다.
   - 저장: localStorage. 다른 탭 · iframe 에는 BroadcastChannel + storage 이벤트로 알린다. */
(function () {
  'use strict';
  const LS = 'rcp-C-v1';
  const ACTOR = '운영자 한결(데모)';
  const listeners = new Set();
  const bc = ('BroadcastChannel' in window) ? new BroadcastChannel('rcp-C-sync') : null;
  const R = window.Receipts;

  // ── 작은 도구 ──
  const now = () => Date.now();
  const HOUR = 36e5, DAY = 864e5;
  const rnd = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); };
  const newKey = prefix => (prefix || 'ex') + '-' + rnd(4);
  const realWait = ms => new Promise(r => setTimeout(r, ms));
  const monthOf = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const monthStart = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
  const clone = o => JSON.parse(JSON.stringify(o));

  // 매크로 태스크 한 번 양보(마이크로태스크를 모두 끝내게)
  const mc = new MessageChannel(); const mcq = [];
  mc.port1.onmessage = () => { const f = mcq.shift(); if (f) f(); };
  const yieldTask = () => new Promise(r => { mcq.push(r); mc.port2.postMessage(0); });

  // ── 가상 시계: 100건 동시 요청의 끼어들기 순서를 실제 시간과 상관없이 같은 규칙으로 돌린다 ──
  class VClock {
    constructor() { this.t = 0; this.q = []; this.seq = 0; }
    sleep(ms) { return new Promise(res => this.q.push({ at: this.t + ms, seq: this.seq++, res })); }
    async run(promise) {
      let settled = false;
      promise.then(() => { settled = true; }, () => { settled = true; });
      for (let guard = 0; guard < 100000; guard++) {
        await yieldTask();
        if (!this.q.length) { if (settled) break; await yieldTask(); if (!this.q.length && settled) break; if (!this.q.length) continue; }
        this.q.sort((a, b) => a.at - b.at || a.seq - b.seq);
        const e = this.q.shift(); this.t = e.at; e.res();
      }
      return promise;
    }
  }
  const realClock = { sleep: realWait, real: true };

  // ── 행 잠금 흉내 (SELECT … FOR UPDATE) ──
  class Lock {
    constructor() { this.held = false; this.waiters = []; this.waits = 0; }
    async acquire() { if (!this.held) { this.held = true; return; } this.waits++; await new Promise(r => this.waiters.push(r)); }
    release() { const n = this.waiters.shift(); if (n) n(); else this.held = false; }
  }
  const locks = {};
  const lockOf = (member, wallet) => (locks[member + ':' + wallet] = locks[member + ':' + wallet] || new Lock());

  // 시드 고정 난수 (키마다 같은 도착 순서)
  function seeded(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // ── 카탈로그 ──
  const COUPONS = [
    { id: 'coffee', name: '커피 교환권', price: 5000, stock: 120 },
    { id: 'store', name: '편의점 상품권', price: 10000, stock: 80 },
    { id: 'movie', name: '영화 관람권', price: 12000, stock: 40 },
    { id: 'book', name: '도서 상품권', price: 20000, stock: 35 },
    { id: 'dept', name: '백화점 상품권', price: 80000, stock: 6 },
    { id: 'hotel', name: '호텔 숙박권', price: 200000, stock: 2 }
  ];
  const PROJECTS = [
    { id: 'p1', title: '『골목의 서점들』 독립출판', short: '골목의 서점들', by: '작가 윤솔(예시)', goal: 3000000 },
    { id: 'p2', title: '『여름 정원』 그림책', short: '여름 정원', by: '그림 작가 해온(예시)', goal: 1500000 }
  ];
  const couponOf = id => COUPONS.find(c => c.id === id);
  const projectOf = id => PROJECTS.find(p => p.id === id);

  // ── 상태 ──
  let S = null;

  function emptyState() {
    return {
      v: 1, seq: 0, runNo: 0, batchNo: 0,
      members: [], wallets: {}, rows: [], ops: {}, calls: [], coupons: [], receipts: [], payments: [],
      paylinks: [], taxDocs: [], taxHolds: [], taxApproved: {}, taxThreshold: 100000,
      provider: { coupon: {}, pg: {} },
      toggles: { couponDelay: false, couponTruth: 'issued', pgLost: false, pgFail: false },
      stats: { dupBlocked: 0 }, runs: [], lastTest: null, batchLog: [],
      batches: {
        products: { name: '상품 동기화', cycle: '매일 04:00', lastRun: null, note: '쿠폰 공급사(데모) 상품 · 재고 가져오기' },
        ranking: { name: '랭킹 마감', cycle: '매일 00:00 · 주 · 월 · 분기 끝', lastRun: null, note: '2차 범위' },
        settle: { name: '정산 마감', cycle: '매월 1일 03:00', lastRun: null, note: '지난달 정산 확정 · 원천세(가정) 계산' },
        recheck: { name: '미확정 재조회', cycle: '5분마다', lastRun: null, note: '확인 중 5분 넘은 쿠폰 · 결제를 상대 시스템에 다시 조회' },
        balance: { name: '공급사 잔액 확인', cycle: '1시간마다', lastRun: null, note: '선충전이면: 기준 아래로 내려가면 교환 일시 보류 + 운영자 알림' }
      },
      session: { member: null }
    };
  }

  const nextId = () => ++S.seq;
  const memberOf = id => S.members.find(m => m.id === id);
  function wallet(member, w) {
    S.wallets[member] = S.wallets[member] || { general: { available: 0, pending: 0 }, publish: { available: 0, pending: 0 } };
    return S.wallets[member][w];
  }

  // 원장에 한 줄 (유일 제약 흉내) + 같은 트랜잭션에서 지갑 값 반영
  function insertRow(r, opts) {
    if (!(opts && opts.noUnique) && S.rows.some(x => x.key === r.key)) {
      const e = new Error('duplicate key value violates unique constraint "point_ledger_idempotency_key_key"'); e.code = '23505'; throw e;
    }
    const row = Object.assign({ id: nextId(), at: now(), state: 'done', reverses: null, reason: null, actor: null }, r);
    S.rows.push(row);
    if (!(opts && opts.noProjection)) {
      const w = wallet(row.member, row.wallet);
      w.available += row.amount;
      if (row.state === 'hold') w.pending += -row.amount;
    }
    return row;
  }
  function setRowState(row, state) {
    if (row.state !== 'hold') return false; // 확정 · 환원된 행은 다시 바꾸지 않는다 (트리거와 같은 규칙)
    const w = wallet(row.member, row.wallet);
    w.pending -= -row.amount;
    row.state = state;
    return true;
  }
  function reverseRow(row, extra) {
    return insertRow(Object.assign({ member: row.member, wallet: row.wallet, amount: -row.amount, kind: 'reversal', state: 'reversed', key: row.key + ':reversal', reverses: row.id, op: row.op, memo: '돌려드림 · ' + (row.memo || '') }, extra || {}));
  }
  const rowsByOp = op => S.rows.filter(r => r.op === op);

  // ── 계산 (모두 저장된 데이터에서) ──
  const sumRows = (member, w, pred) => S.rows.filter(r => r.member === member && r.wallet === w && (!pred || pred(r))).reduce((s, r) => s + r.amount, 0);
  const available = (member, w) => sumRows(member, w);
  function monthExchange(member, t) {
    const m = monthOf(t || now());
    // 교환한 금액: 환원되지 않은 교환 행 (확인 중 포함)
    return -S.rows.filter(r => r.member === member && r.kind === 'exchange' && r.state !== 'reversed' && monthOf(r.at) === m).reduce((s, r) => s + r.amount, 0);
  }
  function sameAccounts(member) {
    const m = memberOf(member);
    if (!m || !m.ci) return [];
    return S.members.filter(x => x.ci === m.ci);
  }
  function blockedAsSamePerson(member) {
    const m = memberOf(member);
    if (!m || !m.ci) return null;
    return S.members.find(x => x.id !== m.id && x.ci === m.ci && x.verifiedAt < m.verifiedAt) || null;
  }

  function recon() {
    const lines = [];
    const ids = S.members.map(m => m.id);
    ids.forEach(id => ['general', 'publish'].forEach(w => {
      const rows = S.rows.filter(r => r.member === id && r.wallet === w);
      const wv = (S.wallets[id] || {})[w];
      if (!rows.length && !wv) return;
      const ledger = rows.filter(r => r.state !== 'hold').reduce((s, r) => s + r.amount, 0);
      const avail = wv ? wv.available : 0, pend = wv ? wv.pending : 0;
      lines.push({ member: id, name: memberOf(id).name, wallet: w, ledger, available: avail, pending: pend, balance: avail + pend, diff: ledger - (avail + pend), rows: rows.length });
    }));
    const tot = lines.reduce((a, l) => ({ ledger: a.ledger + l.ledger, available: a.available + l.available, pending: a.pending + l.pending, balance: a.balance + l.balance, diff: a.diff + Math.abs(l.diff), rows: a.rows + l.rows }), { ledger: 0, available: 0, pending: 0, balance: 0, diff: 0, rows: 0 });
    return { lines, tot };
  }
  function integrity() {
    const rc = recon();
    const byKey = {};
    S.rows.forEach(r => { byKey[r.key] = (byKey[r.key] || 0) + 1; });
    const dupApplied = Object.values(byKey).reduce((s, n) => s + (n - 1), 0);
    const openCalls = S.calls.filter(c => c.state === 'requested' || c.state === 'calling');
    const negative = rc.lines.filter(l => l.available < 0);
    return {
      ok: rc.lines.every(l => l.diff === 0) && dupApplied === 0,
      ledger: rc.tot.ledger, available: rc.tot.available, pending: rc.tot.pending, balance: rc.tot.balance, diff: rc.tot.diff,
      dupApplied, dupBlocked: S.stats.dupBlocked, pendingCount: openCalls.length, negative, rows: S.rows.length
    };
  }

  // ── 시드 (예시 데이터) ──
  function seed() {
    S = emptyState();
    const t = now(), ms = monthStart(t), span = t - ms;
    const inMonth = f => ms + Math.floor(span * f);
    const prev = d => ms - d * DAY + (9 + (d * 7) % 11) * HOUR + ((d * 13) % 60) * 60000;
    S.members = [
      { id: 'm1', name: '김하늘', joined: prev(40), verified: false, ci: null, verifiedAt: null, demo: true },
      { id: 'm2', name: '이도윤', joined: prev(55), verified: true, ci: 'CI-2041', verifiedAt: prev(50) },
      { id: 'm3', name: '박서연', joined: prev(33), verified: true, ci: 'CI-3307', verifiedAt: prev(30) },
      { id: 'm4', name: '최민준', joined: prev(20), verified: true, ci: 'CI-2041', verifiedAt: prev(18) },
      { id: 'm5', name: '정유나', joined: prev(6), verified: false, ci: null, verifiedAt: null }
    ];
    const add = (o, at) => { const r = insertRow(Object.assign({ state: 'done' }, o)); r.at = at; return r; };
    // 회원 1 (휴대폰 속 사용자)
    add({ member: 'm1', wallet: 'general', amount: 150000, kind: 'earn', key: 'seed-m1-start', op: 'seed-m1-start', memo: '시작 잔액(예시 데이터)' }, prev(30));
    add({ member: 'm1', wallet: 'publish', amount: 20000, kind: 'earn', key: 'seed-m1-pub', op: 'seed-m1-pub', memo: '출판 미션 적립' }, prev(24));
    add({ member: 'm1', wallet: 'general', amount: -5000, kind: 'exchange', key: 'ex-seed0001', op: 'ex-seed0001', memo: '커피 교환권' }, prev(12));
    // 영수증 (이미지 지문은 이 브라우저에서 그린 그림으로 계산)
    const rc = (id, member, tplId, variant, at, state, extra) => {
      const img = R.image(tplId, variant); const ocr = R.ocrOf(tplId);
      const rec = Object.assign({ id, member, at, img: tplId + ':' + variant, hash: img.hash, ocr, confidence: 0.97, lowReason: null, state, key: receiptKey(ocr), points: missionPoints(ocr.total), ledgerId: null, blockedBy: null, dist: null, reason: null }, extra || {});
      S.receipts.push(rec); return rec;
    };
    const r0 = rc('rc-1001', 'm1', 'A', 'scan', prev(6), 'approved');
    r0.ledgerId = add({ member: 'm1', wallet: 'general', amount: r0.points, kind: 'earn', key: r0.key, op: r0.key, memo: '영수증 · ' + r0.ocr.store }, r0.at).id;
    const r1 = rc('rc-1002', 'm1', 'B', 'scan', prev(4), 'approved');
    r1.ledgerId = add({ member: 'm1', wallet: 'general', amount: r1.points, kind: 'earn', key: r1.key, op: r1.key, memo: '영수증 · ' + r1.ocr.store }, r1.at).id;
    add({ member: 'm1', wallet: 'general', amount: -10000, kind: 'exchange', key: 'ex-seed0002', op: 'ex-seed0002', memo: '편의점 상품권' }, inMonth(0.25));
    add({ member: 'm1', wallet: 'general', amount: -20000, kind: 'exchange', key: 'ex-seed0003', op: 'ex-seed0003', memo: '도서 상품권' }, inMonth(0.6));
    [['ex-seed0001', 'coffee', prev(12)], ['ex-seed0002', 'store', inMonth(0.25)], ['ex-seed0003', 'book', inMonth(0.6)]].forEach(([k, c, at]) => { S.ops[k] = { type: 'exchange', status: 'done', at, member: 'm1', coupon: c }; });
    S.coupons.push({ no: 'CPN-4410-2087', key: 'ex-seed0001', member: 'm1', coupon: 'coffee', at: prev(12) });
    S.coupons.push({ no: 'CPN-5521-9034', key: 'ex-seed0002', member: 'm1', coupon: 'store', at: inMonth(0.25) });
    S.coupons.push({ no: 'CPN-6632-1178', key: 'ex-seed0003', member: 'm1', coupon: 'book', at: inMonth(0.6) });
    // 후원 (포인트만)
    const sp = add({ member: 'm1', wallet: 'publish', amount: -5000, kind: 'support', key: 'sp-seed0001#publish', op: 'sp-seed0001', memo: '후원 · 골목의 서점들' }, prev(5));
    S.payments.push({ id: 'pay-7001', key: 'sp-seed0001', member: 'm1', project: 'p1', amount: 5000, card: 0, points: { publish: 5000, general: 0 }, rows: [sp.id], state: 'done', at: prev(5), kind: 'support', txId: null });
    S.ops['sp-seed0001'] = { type: 'support', status: 'done', at: prev(5), member: 'm1', project: 'p1' };
    // 다른 회원
    add({ member: 'm2', wallet: 'general', amount: 8000, kind: 'earn', key: 'seed-m2-start', op: 'seed-m2-start', memo: '시작 잔액(예시 데이터)' }, prev(45));
    add({ member: 'm2', wallet: 'publish', amount: 3000, kind: 'earn', key: 'seed-m2-pub', op: 'seed-m2-pub', memo: '출판 미션 적립' }, prev(40));
    const r2 = rc('rc-1003', 'm2', 'C', 'scan', prev(8), 'approved');
    r2.ledgerId = add({ member: 'm2', wallet: 'general', amount: r2.points, kind: 'earn', key: r2.key, op: r2.key, memo: '영수증 · ' + r2.ocr.store }, r2.at).id;
    add({ member: 'm3', wallet: 'general', amount: 15600, kind: 'earn', key: 'seed-m3-start', op: 'seed-m3-start', memo: '시작 잔액(예시 데이터)' }, prev(28));
    const r3 = rc('rc-1004', 'm4', 'D', 'scan', prev(5), 'approved');
    r3.ledgerId = add({ member: 'm4', wallet: 'general', amount: r3.points, kind: 'earn', key: r3.key, op: r3.key, memo: '영수증 · ' + r3.ocr.store }, r3.at).id;
    // 검수 대기 2건
    rc('rc-1005', 'm2', 'D', 'reshot', inMonth(0.5), 'review', { confidence: 0.48, lowReason: '승인번호 칸이 흐려 판독 신뢰도 0.48', ocr: Object.assign({}, R.ocrOf('D'), { approval: '6337?025' }), key: null });
    rc('rc-1006', 'm3', 'E', 'scan', inMonth(0.8), 'review', { confidence: 0.55, lowReason: '금액 칸에 손글씨로 고친 흔적 · 신뢰도 0.55' });
    // 카드 결제가 있는 후원 (매출)
    S.payments.push({ id: 'pay-7002', key: 'sp-seed0002', member: 'm2', project: 'p1', amount: 20000, card: 20000, points: { publish: 0, general: 0 }, rows: [], state: 'done', at: prev(9), kind: 'support', txId: 'TX-90017' });
    const sp3 = add({ member: 'm2', wallet: 'publish', amount: -3000, kind: 'support', key: 'sp-seed0003#publish', op: 'sp-seed0003', memo: '후원 · 여름 정원' }, inMonth(0.4));
    S.payments.push({ id: 'pay-7003', key: 'sp-seed0003', member: 'm2', project: 'p2', amount: 10000, card: 7000, points: { publish: 3000, general: 0 }, rows: [sp3.id], state: 'done', at: inMonth(0.4), kind: 'support', txId: 'TX-90042' });
    // 카드가 섞인 시드 결제도 외부 호출 3단계 기록을 남긴다 (관리자 결제 상세의 단계 타임라인)
    const seedCall = (id, key, pay, member, amount, at, txId, rows) => S.calls.push({ id, key, target: 'payment', payment: pay, member, rows, state: 'done', attempts: 1, at, calledAt: at + 400, updatedAt: at + 1100, settledAt: at + 1100, ref: txId, amount });
    seedCall('call-seed-1', 'sp-seed0002', 'pay-7002', 'm2', 20000, prev(9), 'TX-90017', []);
    seedCall('call-seed-2', 'sp-seed0003', 'pay-7003', 'm2', 7000, inMonth(0.4), 'TX-90042', [sp3.id]);
    S.ops['sp-seed0002'] = { type: 'support', status: 'done', at: prev(9), member: 'm2', project: 'p1' };
    S.ops['sp-seed0003'] = { type: 'support', status: 'done', at: inMonth(0.4), member: 'm2', project: 'p2' };
    S.provider.pg['sp-seed0002'] = { status: 'approved', amount: 20000, txId: 'TX-90017' };
    S.provider.pg['sp-seed0003'] = { status: 'approved', amount: 7000, txId: 'TX-90042' };
    S.paylinks.push({ token: 'demo-7k2p', project: 'p2', amount: 30000, state: 'open', at: inMonth(0.7), attempts: 0, payment: null });
    S.batches.products.lastRun = t - 5 * HOUR; S.batches.ranking.lastRun = ms; S.batches.settle.lastRun = ms + 3 * HOUR > t ? null : ms + 3 * HOUR; S.batches.balance.lastRun = t - 40 * 60000;
    save('seed');
  }
  // 영수증 키: 승인번호 + 가맹점 + 일시 (가맹점은 이름 대신 코드로, 키에 한글을 넣지 않는다)
  function receiptKey(o) {
    let h = 0; for (let i = 0; i < o.store.length; i++) h = (Math.imul(h, 31) + o.store.charCodeAt(i)) >>> 0;
    return 'receipt:' + o.approval + ':S' + h.toString(16).slice(0, 6) + ':' + o.at.replace(/\D/g, '');
  }
  function missionPoints(total) { return total >= 5000 ? Math.min(1500, Math.floor(total * 0.1 / 100) * 100) : 0; }

  // ── 저장 · 알림 ──
  let quiet = 0, dirty = false;  // 시험 중에는 100번 저장 · 다시 그리기를 하지 않고 끝에 한 번
  let REAL = null;                // 안전장치 끈 비교 중: 진짜 상태는 여기, S 는 버릴 복사본
  function save(reason) {
    if (quiet) { dirty = true; return; }
    if (REAL) { emit(reason); return; } // 복사본은 저장 · 방송하지 않는다(이 탭 화면에만 보임)
    S.rev = (S.rev || 0) + 1;
    try { localStorage.setItem(LS, JSON.stringify(S)); localStorage.setItem(LS + ':rev', String(S.rev)); } catch (e) { /* 용량 초과 등: 메모리에서는 계속 */ }
    if (bc) bc.postMessage({ reason: reason || '', at: now() });
    emit(reason);
  }
  function emit(reason) { listeners.forEach(f => { try { f(reason); } catch (e) { console.error(e); } }); }
  function read() {
    let raw = null; try { raw = localStorage.getItem(LS); } catch (e) { raw = null; }
    let v = null;
    if (raw) { try { v = JSON.parse(raw); if (!v || v.v !== 1) v = null; } catch (e) { v = null; } }
    return v;
  }
  function load() { S = read(); if (!S) seed(); }
  // 쓰기 전에 다른 탭이 저장한 최신 상태를 먼저 읽는다(한 DB를 여러 화면이 같이 쓰는 것처럼). 시험 중 · 비교 중에는 하지 않는다
  function fresh() {
    if (quiet || REAL) return;
    let r = null; try { r = localStorage.getItem(LS + ':rev'); } catch (e) { r = null; }
    if (r != null && +r !== (S.rev || 0)) { const v = read(); if (v) S = v; }
  }
  // 다른 탭에서 바뀜: 비교 중이면 진짜 상태만 갈아 끼우고, 복사본은 그대로 둔다
  function sync() { if (REAL) { REAL = read() || REAL; return; } load(); emit('sync'); }
  if (bc) bc.onmessage = sync;
  window.addEventListener('storage', e => { if (e.key === LS || e.key === null) sync(); });

  // ── 세션 ──
  async function login() { await realWait(250); S.session.member = 'm1'; save('login'); return memberOf('m1'); }
  // 시험대의 휴대폰 그림은 데모 회원으로 들어가 있는 상태로 시작한다(첫 화면에 실시간 잔액). #/u/* 를 바로 열면 로그인부터.
  function loginNow() { if (!S.session.member) { S.session.member = 'm1'; save('login'); } }
  const current = () => S.session.member;

  // ── 본인인증(데모) ──
  async function verify(member, sample) { fresh();
    await realWait(350); fresh();
    const m = memberOf(member);
    m.verified = true; m.verifiedAt = now();
    m.ci = sample === 'dup-person' ? 'CI-3307' : 'CI-' + member.toUpperCase() + '-NEW';
    save('verify');
    const other = blockedAsSamePerson(member);
    return { ok: !other, sameAs: other ? other.id : null };
  }

  // ── 외부 호출: 쿠폰 공급사(데모) ──
  function providerIssue(key, couponId, failed) {
    // 공급사 쪽: 주문번호(= 멱등 키)로 한 번만 처리. 시험대의 「다시 물으면: 발급 안 됨」이면 발급 실패로 남는다
    if (!S.provider.coupon[key]) S.provider.coupon[key] = failed ? { failed: true, coupon: couponId, at: now() } : { couponNo: 'CPN-' + rnd(2).toUpperCase() + '-' + rnd(2).toUpperCase(), coupon: couponId, at: now() };
    return S.provider.coupon[key];
  }
  function settle(call, result, ref) {
    if (call.state === 'done' || call.state === 'failed') return false; // 이미 확정: 한 번만
    call.state = result; call.ref = ref || null; call.updatedAt = now(); call.settledAt = now();
    call.rows.forEach(id => {
      const row = S.rows.find(r => r.id === id);
      if (!row) return;
      if (result === 'done') setRowState(row, 'done');
      else if (setRowState(row, 'reversed')) reverseRow(row);
    });
    if (call.target === 'coupon' && result === 'done') {
      if (!S.coupons.some(c => c.key === call.key)) S.coupons.push({ no: ref, key: call.key, member: call.member, coupon: call.coupon, at: now() });
    }
    if (call.target === 'payment') {
      const p = S.payments.find(x => x.id === call.payment);
      if (p) {
        p.state = result === 'done' ? 'done' : 'failed'; p.txId = ref || p.txId;
        const link = p.paylink && S.paylinks.find(l => l.token === p.paylink);
        if (link) link.state = result === 'done' ? 'used' : 'open';
      }
    }
    return true;
  }
  async function callCoupon(call, clock) {
    call.state = 'calling'; call.attempts += 1; call.updatedAt = now(); call.calledAt = now(); save('call');
    await clock.sleep(clock.real ? 450 : 30);
    const delayed = S.toggles.couponDelay;
    const issued = providerIssue(call.key, call.coupon, delayed && S.toggles.couponTruth === 'failed');
    if (delayed) { call.note = '공급사 응답 없음(시간 초과)'; call.noteAt = now(); save('no-response'); return { status: 'pending', key: call.key }; }
    settle(call, 'done', issued.couponNo); save('settle');
    return { status: 'done', couponNo: issued.couponNo, key: call.key };
  }

  // ── 쿠폰 교환 (code/handler.ts 와 같은 순서) ──
  // 회원은 세션에서, 가격은 상품 표에서. 화면은 상품 id 와 멱등 키만 보낸다.
  async function exchange(opts) { fresh();
    const clock = opts.clock || realClock;
    const member = S.session.member, c = couponOf(opts.coupon), key = opts.key;
    const m = memberOf(member);
    if (!m) return { status: 'login' };
    if (!c) return { status: 'unknown-coupon' };
    if (!m.verified) return { status: 'need-verify' };
    const same = blockedAsSamePerson(member);
    if (same) return { status: 'blocked-dup', sameAs: same.id };
    await clock.sleep(clock.real ? 120 : Math.floor((opts.arrive || 0)));
    fresh();
    const lock = lockOf(member, 'general');
    await lock.acquire();                                  // 1) 지갑 행 잠금
    let call;
    try {
      if (S.ops[key] || S.rows.some(r => r.key === key)) {  // 2) 잠근 뒤 키 확인 → 첫 결과 돌려줌
        S.stats.dupBlocked += 1; save('dup');
        return { status: 'duplicate', first: S.ops[key] ? S.ops[key].status : 'done', key };
      }
      if (monthExchange(member) + c.price > S.taxThreshold && !S.taxApproved[member + '|' + monthOf(now())]) {
        const hold = { id: 'th-' + nextId(), member, coupon: c.id, price: c.price, key, at: now(), state: 'waiting', reason: null };
        S.taxHolds.push(hold);
        S.ops[key] = { type: 'exchange', status: 'tax-hold', at: now(), member, coupon: c.id };
        save('tax-hold');
        return { status: 'tax-hold', key, holdId: hold.id };
      }
      const avail = available(member, 'general');           // 3) 잠근 뒤 잔액
      if (avail < c.price) return { status: 'insufficient', short: c.price - avail, key };
      const row = insertRow({ member, wallet: 'general', amount: -c.price, kind: 'exchange', state: 'hold', key, op: key, memo: c.name }); // 4) 원장 한 줄
      call = { id: 'call-' + nextId(), key, target: 'coupon', coupon: c.id, member, rows: [row.id], state: 'requested', attempts: 0, at: now(), updatedAt: now(), ref: null, amount: c.price };
      S.calls.push(call);
      S.ops[key] = { type: 'exchange', status: 'requested', at: now(), member, coupon: c.id };
      save('exchange');
    } finally { lock.release(); }
    const res = await callCoupon(call, clock);
    S.ops[key].status = res.status; save('exchange-result');
    return res;
  }

  // 세금 서류 승인 뒤 보류했던 교환 진행 (같은 키로 원장에 넣는다: 유일 제약이 두 번을 막는다)
  async function releaseHold(hold) {
    const c = couponOf(hold.coupon);
    const lock = lockOf(hold.member, 'general');
    await lock.acquire();
    let call;
    try {
      if (hold.state !== 'waiting') return;
      if (available(hold.member, 'general') < c.price) { hold.state = 'cancelled'; hold.reason = '포인트가 모자라 교환하지 않았어요'; save('hold'); return; }
      const row = insertRow({ member: hold.member, wallet: 'general', amount: -c.price, kind: 'exchange', state: 'hold', key: hold.key, op: hold.key, memo: c.name });
      call = { id: 'call-' + nextId(), key: hold.key, target: 'coupon', coupon: c.id, member: hold.member, rows: [row.id], state: 'requested', attempts: 0, at: now(), updatedAt: now(), ref: null, amount: c.price };
      S.calls.push(call); hold.state = 'released'; S.ops[hold.key].status = 'requested';
      save('release');
    } finally { lock.release(); }
    const res = await callCoupon(call, realClock);
    S.ops[hold.key].status = res.status; save('release-result');
  }

  // ── 후원 (포인트 + 카드) ──
  async function support(opts) { fresh();
    const clock = opts.clock || realClock;
    const member = S.session.member, project = opts.project, key = opts.key; // 회원은 세션에서
    const amount = Math.floor(+opts.amount || 0), usePub = Math.floor(+opts.usePublish || 0), useGen = Math.floor(+opts.useGeneral || 0);
    if (!memberOf(member)) return { status: 'login' };
    if (!projectOf(project)) return { status: 'invalid', message: '프로젝트를 골라 주세요' };
    if (amount < 1000) return { status: 'invalid', message: '1,000원 이상 후원할 수 있어요' };
    if (usePub < 0 || useGen < 0 || usePub + useGen > amount) return { status: 'invalid', message: '포인트 사용액이 후원 금액보다 많아요' };
    await clock.sleep(clock.real ? 150 : 1);
    const lg = lockOf(member, 'general'), lp = lockOf(member, 'publish');
    await lg.acquire(); await lp.acquire();               // 잠금 순서 고정: 일반 → 출판 (교착 방지)
    let call, payment;
    try {
      if (S.ops[key] || S.rows.some(r => r.op === key)) { S.stats.dupBlocked += 1; save('dup'); return { status: 'duplicate', first: S.ops[key] ? S.ops[key].status : 'done', key }; }
      if (available(member, 'publish') < usePub) return { status: 'insufficient', wallet: 'publish', short: usePub - available(member, 'publish') };
      if (available(member, 'general') < useGen) return { status: 'insufficient', wallet: 'general', short: useGen - available(member, 'general') };
      const card = amount - usePub - useGen;
      const st = card > 0 ? 'hold' : 'done';
      const rows = [];
      const title = projectOf(project).short;
      if (usePub > 0) rows.push(insertRow({ member, wallet: 'publish', amount: -usePub, kind: 'support', state: st, key: key + '#publish', op: key, memo: '후원 · ' + title }).id);
      if (useGen > 0) rows.push(insertRow({ member, wallet: 'general', amount: -useGen, kind: 'support', state: st, key: key + '#general', op: key, memo: '후원 · ' + title }).id);
      payment = { id: 'pay-' + (7000 + nextId()), key, member, project, amount, card, points: { publish: usePub, general: useGen }, rows, state: card > 0 ? 'pending' : 'done', at: now(), kind: 'support', txId: null, paylink: opts.paylink || null };
      S.payments.push(payment);
      S.ops[key] = { type: 'support', status: payment.state, at: now(), member, project };
      if (card > 0) {
        call = { id: 'call-' + nextId(), key, target: 'payment', payment: payment.id, member, rows, state: 'requested', attempts: 0, at: now(), updatedAt: now(), ref: null, amount: card };
        S.calls.push(call);
      }
      save('support');
    } finally { lp.release(); lg.release(); }
    if (!call) return { status: 'done', key, payment: payment.id };
    const res = await callPg(call, clock);
    S.ops[key].status = res.status; save('support-result');
    return Object.assign(res, { payment: payment.id });
  }
  async function callPg(call, clock) {
    call.state = 'calling'; call.attempts += 1; call.updatedAt = now(); call.calledAt = now(); save('call');
    await clock.sleep(clock.real ? 600 : 30);
    // PG 쪽: 주문번호(= 멱등 키)로 한 번만 처리
    if (!S.provider.pg[call.key]) S.provider.pg[call.key] = { status: S.toggles.pgFail ? 'failed' : 'approved', amount: call.amount, txId: 'TX-' + rnd(3).toUpperCase(), at: now() };
    const pg = S.provider.pg[call.key];
    if (S.toggles.pgLost) { call.note = 'PG 응답 유실(연결 끊김)'; call.noteAt = now(); save('no-response'); return { status: 'pending', key: call.key }; }
    settle(call, pg.status === 'approved' ? 'done' : 'failed', pg.txId); save('settle');
    return { status: pg.status === 'approved' ? 'done' : 'failed', key: call.key };
  }

  // ── 전용 결제 링크 ──
  async function issuePaylink(project, amount) { fresh();
    await realWait(200); fresh();
    amount = Math.floor(+amount || 0);
    if (!projectOf(project) || amount < 1000) return { status: 'invalid' };
    const link = { token: 'pl-' + rnd(3), project, amount, state: 'open', at: now(), attempts: 0, payment: null };
    S.paylinks.unshift(link); save('paylink');
    return { status: 'ok', token: link.token };
  }
  async function cancelPaylink(token) { fresh();
    await realWait(150); fresh();
    const l = S.paylinks.find(x => x.token === token);
    if (!l || l.state !== 'open') { S.stats.dupBlocked += l ? 1 : 0; save('dup'); return { status: 'closed' }; }
    l.state = 'cancelled'; save('paylink-cancel'); return { status: 'ok' };
  }
  async function payPaylink(token) { fresh();
    const l = S.paylinks.find(x => x.token === token);
    if (!l) return { status: 'missing' };
    if (l.state !== 'open') { if (l.state === 'paying' || l.state === 'used') { S.stats.dupBlocked += 1; save('dup'); } return { status: 'closed', state: l.state }; }
    l.state = 'paying'; l.attempts += 1;
    const key = 'paylink:' + token + ':' + l.attempts;
    const member = S.session.member || 'guest';
    const payment = { id: 'pay-' + (7000 + nextId()), key, member, project: l.project, amount: l.amount, card: l.amount, points: { publish: 0, general: 0 }, rows: [], state: 'pending', at: now(), kind: 'paylink', txId: null, paylink: token };
    S.payments.push(payment); l.payment = payment.id;
    S.ops[key] = { type: 'paylink', status: 'pending', at: now(), member, project: l.project };
    const call = { id: 'call-' + nextId(), key, target: 'payment', payment: payment.id, member, rows: [], state: 'requested', attempts: 0, at: now(), updatedAt: now(), ref: null, amount: l.amount };
    S.calls.push(call); save('paylink-pay');
    const res = await callPg(call, realClock);
    S.ops[key].status = res.status; save('paylink-result');
    return res;
  }

  // ── 정기 배치: 미확정 재조회 ──
  async function runBatch(source) { fresh();
    await realWait(300); fresh();
    const open = S.calls.filter(c => c.state === 'requested' || c.state === 'calling');
    const items = [];
    open.forEach(c => {
      let result, ref, said;
      if (c.target === 'coupon') {
        const o = S.provider.coupon[c.key];
        if (o && !o.failed) { result = 'done'; ref = o.couponNo; said = '공급사 주문 있음 → 발급 확정'; } else { result = 'failed'; said = o ? '공급사가 발급하지 못함 → 환원' : '공급사에 주문 없음 → 환원'; }
      } else {
        const pg = S.provider.pg[c.key];
        if (pg && pg.status === 'approved') { result = 'done'; ref = pg.txId; said = 'PG 거래 승인 → 결제 확정'; } else { result = 'failed'; ref = pg ? pg.txId : null; said = pg ? 'PG 거래 실패 → 포인트 환원' : 'PG에 거래 없음 → 환원'; }
      }
      settle(c, result, ref);
      c.batchNo = S.batchNo + 1; c.batchAt = now();
      if (S.ops[c.key]) S.ops[c.key].status = result === 'done' ? 'done' : 'failed';
      items.push({ key: c.key, target: c.target, result, said, amount: c.amount });
    });
    S.batchNo += 1;
    S.batchLog.unshift({ no: S.batchNo, at: now(), source: source || '시험대', picked: open.length, done: items.filter(i => i.result === 'done').length, reversed: items.filter(i => i.result === 'failed').length, items });
    S.batchLog = S.batchLog.slice(0, 30);
    S.batches.recheck.lastRun = now();
    save('batch');
    return S.batchLog[0];
  }

  // ── 영수증 ──
  async function submitReceipt(opts, onStep) { fresh();
    const member = opts.member;
    const step = async (n, ms) => { if (onStep) onStep(n); await realWait(ms); };
    const id = 'rc-' + nextId();
    const rec = { id, member, at: now(), img: opts.img || null, thumb: opts.thumb || null, hash: opts.hash, ocr: null, confidence: 0, lowReason: null, state: null, key: null, points: 0, ledgerId: null, blockedBy: null, dist: null, reason: null };
    // 1) 같은 사진인가 (이미지 지문)
    await step(1, 450);
    let best = null;
    S.receipts.forEach(p => { const d = R.distance(p.hash, rec.hash); if (!best || d < best.d) best = { d, p }; });
    if (best && best.d <= R.BLOCK_AT) {
      rec.state = 'blocked'; rec.blockedBy = best.p.id; rec.dist = best.d; rec.how = 'fingerprint';
      S.receipts.push(rec); S.stats.dupBlocked += 1; save('receipt');
      return { result: 'blocked', how: 'fingerprint', prev: best.p, dist: best.d, rec };
    }
    // 2) 판독 (AI 판독(데모))
    await step(2, 550);
    rec.ocr = opts.ocr || null;
    rec.confidence = opts.ocr ? (opts.confidence || 0.97) : 0;
    // 3) 승인번호 + 가맹점 + 일시
    await step(3, 350);
    if (rec.ocr) {
      rec.key = receiptKey(rec.ocr);
      const same = S.receipts.find(p => p.key === rec.key && p.state !== 'rejected');
      if (same) {
        rec.state = 'blocked'; rec.blockedBy = same.id; rec.how = 'approval';
        S.receipts.push(rec); S.stats.dupBlocked += 1; save('receipt');
        return { result: 'blocked', how: 'approval', prev: same, rec };
      }
    }
    // 4) 미션 조건
    await step(4, 300);
    rec.points = rec.ocr ? missionPoints(rec.ocr.total) : 0;
    if (rec.ocr && rec.confidence >= 0.85 && rec.points > 0) {
      const row = insertRow({ member, wallet: 'general', amount: rec.points, kind: 'earn', key: rec.key, op: rec.key, memo: '영수증 · ' + rec.ocr.store });
      rec.ledgerId = row.id; rec.state = 'approved';
      S.receipts.push(rec); save('receipt');
      return { result: 'approved', points: rec.points, rec };
    }
    rec.state = 'review';
    rec.lowReason = rec.ocr ? (rec.points === 0 ? '미션 조건(5,000원 이상)에 맞지 않음' : '판독 신뢰도 ' + rec.confidence) : '판독 결과 없음 · 예시가 아닌 사진이라 AI 판독(데모)가 읽지 못함';
    S.receipts.push(rec); save('receipt');
    return { result: 'review', rec };
  }
  function similarTo(rec) {
    return S.receipts.filter(p => p.id !== rec.id && p.at < rec.at)
      .map(p => ({ p, d: R.distance(p.hash, rec.hash) }))
      .filter(x => x.d <= R.SIMILAR_AT).sort((a, b) => a.d - b.d);
  }
  async function approveReview(id) { fresh();
    await realWait(250); fresh();
    const opKey = 'review:' + id;
    if (S.ops[opKey]) { S.stats.dupBlocked += 1; save('dup'); return { status: 'duplicate' }; }
    const rec = S.receipts.find(r => r.id === id);
    if (!rec || rec.state !== 'review') return { status: 'gone' };
    const key = rec.key || 'receipt:' + rec.id;
    const pts = rec.points || 500;
    try {
      const row = insertRow({ member: rec.member, wallet: 'general', amount: pts, kind: 'earn', key, op: key, memo: '영수증 검수 승인' + (rec.ocr ? ' · ' + rec.ocr.store : ''), actor: ACTOR });
      rec.ledgerId = row.id; rec.points = pts; rec.state = 'approved'; rec.reviewedAt = now(); rec.reviewer = ACTOR;
      S.ops[opKey] = { type: 'review', status: 'approved', at: now() };
      save('approve'); return { status: 'approved', points: pts };
    } catch (e) {
      if (e.code === '23505') { S.stats.dupBlocked += 1; rec.state = 'rejected'; rec.reason = '이미 적립된 영수증과 같아요'; S.ops[opKey] = { type: 'review', status: 'rejected', at: now() }; save('dup'); return { status: 'duplicate-receipt' }; }
      throw e;
    }
  }
  async function rejectReview(id, reason) { fresh();
    await realWait(200); fresh();
    const opKey = 'review:' + id;
    if (S.ops[opKey]) { S.stats.dupBlocked += 1; save('dup'); return { status: 'duplicate' }; }
    const rec = S.receipts.find(r => r.id === id);
    if (!rec || rec.state !== 'review') return { status: 'gone' };
    rec.state = 'rejected'; rec.reason = reason; rec.reviewedAt = now(); rec.reviewer = ACTOR;
    S.ops[opKey] = { type: 'review', status: 'rejected', at: now() };
    save('reject'); return { status: 'rejected' };
  }

  // ── 수동 조정 ──
  async function adjust(o) { fresh();
    await realWait(200); fresh();
    const amount = Math.trunc(+o.amount || 0);
    if (!o.reason || !o.reason.trim()) return { status: 'invalid', message: '사유를 적어 주세요' };
    if (!amount) return { status: 'invalid', message: '0이 아닌 금액을 적어 주세요' };
    const lock = lockOf(o.member, o.wallet); await lock.acquire();
    try {
      if (S.ops[o.key]) { S.stats.dupBlocked += 1; save('dup'); return { status: 'duplicate' }; }
      const avail = available(o.member, o.wallet);
      if (avail + amount < 0) return { status: 'negative', message: '잔액이 음수가 됩니다 (쓸 수 있는 ' + avail.toLocaleString('ko-KR') + ' P)' };
      insertRow({ member: o.member, wallet: o.wallet, amount, kind: 'adjust', key: o.key, op: o.key, memo: '수동 조정', reason: o.reason.trim(), actor: ACTOR });
      S.ops[o.key] = { type: 'adjust', status: 'done', at: now() };
      save('adjust'); return { status: 'done' };
    } finally { lock.release(); }
  }

  // ── 결제 취소 (원 행은 그대로, 역거래 추가) ──
  async function cancelPayment(id) { fresh();
    await realWait(250); fresh();
    const key = 'cancel:' + id;
    if (S.ops[key]) { S.stats.dupBlocked += 1; save('dup'); return { status: 'duplicate' }; }
    const p = S.payments.find(x => x.id === id);
    if (!p || p.state !== 'done') return { status: 'not-done' };
    S.ops[key] = { type: 'cancel', status: 'done', at: now() };
    p.rows.forEach(rid => { const row = S.rows.find(r => r.id === rid); if (row && row.state === 'done') reverseRow(row, { memo: '결제 취소 · 포인트 돌려드림', actor: ACTOR, key: row.key + ':cancel' }); });
    p.state = 'cancelled'; p.cancel = { id: 'pay-' + (7000 + nextId()), at: now(), actor: ACTOR, key, refund: p.card };
    if (S.provider.pg[p.key]) S.provider.pg[p.key].refunded = p.card;
    save('cancel'); return { status: 'cancelled' };
  }

  // ── 원천세 증빙 ──
  async function submitTax(o) { fresh();
    await realWait(300); fresh();
    if (!o.name || !o.name.trim()) return { status: 'invalid', message: '이름을 적어 주세요' };
    if (!/^\d{6}-\d{7}$/.test(o.rrnFull || '')) return { status: 'invalid', message: '주민등록번호 13자리를 적어 주세요' };
    if (S.taxDocs.some(d => d.member === o.member && d.state === 'submitted')) { S.stats.dupBlocked += 1; save('dup'); return { status: 'duplicate' }; }
    // 시제품은 가운데 자리를 저장하지 않는다(가린 값만)
    const masked = o.rrnFull.slice(0, 8) + '******';
    S.taxDocs.unshift({ id: 'tx-' + nextId(), member: o.member, name: o.name.trim(), rrnMasked: masked, file: o.fileName || null, at: now(), state: 'submitted', month: monthOf(now()) });
    save('tax'); return { status: 'submitted' };
  }
  async function approveTax(id) { fresh();
    await realWait(250); fresh();
    const d = S.taxDocs.find(x => x.id === id);
    if (!d || d.state !== 'submitted') { S.stats.dupBlocked += 1; save('dup'); return { status: 'duplicate' }; }
    d.state = 'approved'; d.reviewedAt = now(); S.taxApproved[d.member + '|' + d.month] = true; save('tax-approve');
    const holds = S.taxHolds.filter(h => h.member === d.member && h.state === 'waiting');
    for (const h of holds) await releaseHold(h);
    return { status: 'approved', released: holds.length };
  }
  async function rejectTax(id, reason) { fresh();
    await realWait(200); fresh();
    const d = S.taxDocs.find(x => x.id === id);
    if (!d || d.state !== 'submitted') { S.stats.dupBlocked += 1; save('dup'); return { status: 'duplicate' }; }
    d.state = 'rejected'; d.reason = reason; d.reviewedAt = now();
    S.taxHolds.filter(h => h.member === d.member && h.state === 'waiting').forEach(h => { h.state = 'cancelled'; h.reason = '서류가 반려돼 교환하지 않았어요 · ' + reason; if (S.ops[h.key]) S.ops[h.key].status = 'cancelled'; });
    save('tax-reject'); return { status: 'rejected' };
  }
  async function setTaxThreshold(v) { v = Math.floor(+v || 0); if (v < 0) return; S.taxThreshold = v; save('threshold'); }

  // ── 시험대 ──
  async function prepTestMember() {
    const notes = [];
    if (!S.session.member) { S.session.member = 'm1'; notes.push('데모 로그인'); }
    const m = memberOf('m1');
    if (!m.verified) { m.verified = true; m.verifiedAt = now(); m.ci = 'CI-M1-NEW'; notes.push('본인인증(데모) · 새로 인증'); }
    else if (blockedAsSamePerson('m1')) { m.verifiedAt = now(); m.ci = 'CI-M1-NEW'; notes.push('같은 사람 막힘 상태라 새 사람으로 다시 인증(데모)'); }
    if (notes.length) save('prep');
    return notes;
  }
  function recordRun(run) {
    S.runNo += 1; run.no = S.runNo; run.at = now();
    S.runs.unshift(run); S.runs = S.runs.slice(0, 40);
    S.lastTest = run; save('run');
    return run;
  }
  async function testConcurrent(opts) {
    const notes = await prepTestMember();
    const key = opts.key;
    const clock = new VClock();
    const rng = seeded(key);
    const t0 = performance.now();
    const blockedBefore = S.stats.dupBlocked;
    const all = Promise.all(Array.from({ length: opts.n }, (_, i) => exchange({ coupon: 'coffee', key, clock, arrive: opts.n === 2 ? i * 30 : Math.floor(rng() * 300) })));
    quiet++;
    let results;
    try { results = await clock.run(all); } finally { quiet--; }
    const ms = Math.round(performance.now() - t0);
    const APPLIED = ['requested', 'pending', 'done', 'failed', 'tax-hold'];
    const processed = results.filter(r => APPLIED.includes(r.status)).length;
    const rejected = results.filter(r => r.status === 'duplicate').length;
    const first = results.find(r => r.status !== 'duplicate');
    return recordRun({
      test: opts.n === 2 ? 'double' : 'concurrent', mode: 'safe', key, sent: opts.n, processed, rejected, other: opts.n - processed - rejected, ms, notes,
      outcome: first ? first.status : 'duplicate', short: first && first.short,
      coupons: S.coupons.filter(c => c.key === key).length,
      rows: S.rows.filter(r => r.key === key).length,
      pendingCall: S.calls.some(c => c.key === key && (c.state === 'calling' || c.state === 'requested')),
      blockedAdded: S.stats.dupBlocked - blockedBefore, lockWaits: lockOf('m1', 'general').waits
    });
  }
  // 안전장치 끔: 잠금 없음 · 키 확인 없음 · 유일 제약 없음 · 잔액 칼럼을 읽고-빼고-쓰기.
  // 복사본에서만 돈다. 진짜 상태(REAL)는 손대지 않고, 복사본은 저장 · 방송하지 않는다.
  async function testUnsafe(opts) {
    const notes = await prepTestMember();
    if (REAL) return S.lastTest;                          // 이미 비교 중
    REAL = S; S = clone(S);
    const key = opts.key, price = couponOf('coffee').price;
    let run;
    try {
      const clock = new VClock(); const rng = seeded(key + ':unsafe');
      const before = { col: wallet('m1', 'general').available, ledger: available('m1', 'general') };
      const t0 = performance.now();
      const one = async () => {
        await clock.sleep(Math.floor(rng() * 300));      // 도착: 0~300ms 사이
        const read = wallet('m1', 'general').available;   // SELECT balance (잠금 없음)
        await clock.sleep(8);                             // 읽기 → 쓰기 사이 8ms
        if (read < price) return 'insufficient';
        insertRow({ member: 'm1', wallet: 'general', amount: -price, kind: 'exchange', state: 'done', key, op: key + '#unsafe', memo: '커피 교환권 (안전장치 끔)' }, { noUnique: true, noProjection: true });
        S.coupons.push({ no: 'CPN-' + rnd(2).toUpperCase() + '-' + rnd(2).toUpperCase(), key, member: 'm1', coupon: 'coffee', at: now(), unsafe: true });
        wallet('m1', 'general').available = read - price; // UPDATE balance = 읽은 값 - 5,000 (다른 요청이 쓴 값을 덮음)
        return 'processed';
      };
      quiet++;
      let results;
      try { results = await clock.run(Promise.all(Array.from({ length: 100 }, one))); } finally { quiet--; }
      const ms = Math.round(performance.now() - t0);
      const processed = results.filter(r => r === 'processed').length;
      const after = { col: wallet('m1', 'general').available, ledger: available('m1', 'general') };
      const lost = processed - Math.round((before.col - after.col) / price);
      const coupons = S.coupons.filter(c => c.key === key && c.unsafe).length;
      // 정말 틀어졌을 때만 '불일치': 쿠폰이 두 장 이상 · 잔액 칼럼 ≠ 원장 · 원장 음수
      const diverged = coupons > 1 || after.col !== after.ledger || after.ledger < 0;
      run = recordRun({
        test: 'unsafe', mode: 'unsafe', key, sent: 100, processed, rejected: 100 - processed, ms, notes,
        coupons, rows: S.rows.filter(r => r.op === key + '#unsafe').length,
        before, after, lost, diff: after.col - after.ledger, price, diverged
      });
      const hold = opts.holdMs == null ? 1600 : opts.holdMs;
      await realWait(hold);
    } finally {
      // 복구: 복사본을 버리고 진짜 상태로. 시험 기록만 진짜 상태에 남긴다
      const real = REAL; REAL = null; if (real) S = real;  // 그사이 「처음부터」를 눌렀으면 새 시드를 그대로 둔다
      if (run) {
        const kept = Object.assign({}, run, { restoredAt: now() });
        S.runNo = Math.max(S.runNo, run.no); S.runs.unshift(kept); S.runs = S.runs.slice(0, 40);
        S.lastTest = Object.assign({}, kept, { mode: 'restored' });
      }
      save('restored');
    }
    return S.lastTest;
  }

  // 지난 사건을 같은 키로 100번 다시: 첫 결과만 돌려주고 원장은 그대로여야 한다
  function replayable(member) {
    return Object.entries(S.ops).filter(([, o]) => o.member === member && (o.type === 'exchange' || o.type === 'support') && o.status !== 'cancelled')
      .map(([key, o]) => {
        const pay = o.type === 'support' ? S.payments.find(p => p.key === key) : null;
        const title = o.type === 'exchange' ? (couponOf(o.coupon) || {}).name + ' 교환' : '후원 · ' + ((projectOf(o.project) || {}).short || '') + (pay ? ' ' + pay.amount.toLocaleString('ko-KR') + '원' : '');
        return { key, type: o.type, at: o.at, title, status: o.status };
      }).sort((a, b) => b.at - a.at);
  }
  async function testReplay(opts) {
    const notes = await prepTestMember();
    const key = opts.key, o = S.ops[key];
    if (!o || o.member !== S.session.member) return null;
    const pay = o.type === 'support' ? S.payments.find(p => p.key === key) : null;
    const clock = new VClock(); const rng = seeded(key + ':replay');
    const rowsBefore = S.rows.length, couponsBefore = S.coupons.length;
    const blockedBefore = S.stats.dupBlocked;
    const t0 = performance.now();
    const send = () => o.type === 'exchange'
      ? exchange({ coupon: o.coupon, key, clock, arrive: Math.floor(rng() * 300) })
      : support({ project: o.project, amount: pay ? pay.amount : 0, usePublish: pay ? pay.points.publish : 0, useGeneral: pay ? pay.points.general : 0, key, clock });
    quiet++;
    let results;
    try { results = await clock.run(Promise.all(Array.from({ length: 100 }, send))); } finally { quiet--; }
    const APPLIED = ['requested', 'pending', 'done', 'failed', 'tax-hold'];
    const processed = results.filter(r => APPLIED.includes(r.status)).length;
    const rejected = results.filter(r => r.status === 'duplicate').length;
    const t = replayable(S.session.member).find(x => x.key === key);
    return recordRun({
      test: 'replay', mode: 'safe', key, title: t ? t.title : key, sent: 100, processed, rejected, other: 100 - processed - rejected,
      ms: Math.round(performance.now() - t0), notes, outcome: processed ? 'done' : 'duplicate',
      coupons: S.coupons.length - couponsBefore, rows: S.rows.length - rowsBefore, newCoupons: S.coupons.length - couponsBefore,
      pendingCall: false, blockedAdded: S.stats.dupBlocked - blockedBefore, lockWaits: 0
    });
  }

  // 휴대폰이 보여 준 말 (사용자 화면이 결과를 그릴 때 알려 준다). 분쟁 때 운영자가 그대로 읽는다
  function noteSaid(key, text) {
    const o = key && S.ops[key];
    if (!o || !text || REAL) return;
    o.said = o.said || [];
    if (o.said.length && o.said[o.said.length - 1].text === text) return;
    o.said.push({ at: now(), text }); o.said = o.said.slice(-5);
    save('said');
  }
  // 휴대폰이 받는 잔액: 거래마다 더하고 뺀 지갑 값(projection). 대사표는 이것을 원장 재합산과 대조한다
  function shown(member, w) { const x = (S.wallets[member] || {})[w]; return x ? x.available : 0; }

  async function setToggle(name, on) { S.toggles[name] = !!on; save('toggle'); }
  async function setTruth(v) { S.toggles.couponTruth = v === 'failed' ? 'failed' : 'issued'; save('toggle'); }
  function reset() { REAL = null; try { localStorage.removeItem(LS); } catch (e) { /* */ } seed(); }

  load();

  window.Server = {
    // 읽기
    get state() { return S; }, COUPONS, PROJECTS, couponOf, projectOf, memberOf, current, available, monthExchange, monthOf,
    recon, integrity, sameAccounts, blockedAsSamePerson, similarTo, rowsByOp, newKey,
    pendingFor: member => S.rows.filter(r => r.member === member && r.state === 'hold'),
    raised: pid => S.payments.filter(p => p.project === pid && p.state === 'done').reduce((s, p) => s + p.amount, 0),
    // 쓰기 (모두 비동기)
    login, loginNow, verify, exchange, support, runBatch, submitReceipt, approveReview, rejectReview, adjust, cancelPayment,
    issuePaylink, cancelPaylink, payPaylink, submitTax, approveTax, rejectTax, setTaxThreshold,
    testConcurrent, testUnsafe, testReplay, replayable, noteSaid, shown, setToggle, setTruth, reset,
    get comparing() { return !!REAL; },
    on: f => { listeners.add(f); return () => listeners.delete(f); },
    ACTOR
  };
})();
