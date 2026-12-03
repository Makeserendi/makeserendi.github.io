/* 시험대 #/ — 첫 화면: 정합성 식 + 시험 버튼 + 실시간 휴대폰(한 화면, 한 번 누르면 "처리 1 · 거절 99").
   그 아래 「감사 보고서」: 읽는 순서 → 발견 1~5 → 대사표 · 원장 → 검토 항목별 답변 · 부록.
   휴대폰(사용자 화면)은 맨 위 시험대(그림 1) 또는 지금 보는 발견 안의 그림으로 들어간다. */
(function () {
  'use strict';
  const { esc, P, W, num, chip, tag, hms, mdhm, md, time, patch, toast, busy } = window.UI;
  const SV = window.Server;
  const S = () => SV.state;

  const STEPS = [
    { n: 1, title: '쿠폰 교환 100번 동시', sub: '안전장치 끄고 비교까지', say: '맨 위 「같은 요청 100번 동시에 보내기」를 누르고 「실제 코드 보기」로 DB가 막는 곳을 보세요. 이어서 「안전장치 끄고 비교」를 누르세요.', phone: 'wallet' },
    { n: 2, title: '영수증 적립 · 중복 차단', sub: '다시 찍은 사진 · 같은 승인번호', say: '그림 속 휴대폰에서 예시 영수증 3장을 위에서부터 차례로 올려 보세요. 둘째와 셋째는 막혀야 합니다.', phone: 'receipt' },
    { n: 3, title: '쿠폰 공급사 응답 없음', sub: '확인 중 → 정기 배치', say: '「공급사 응답 지연」을 켜고 휴대폰에서 커피 교환권을 교환한 뒤, 「정기 배치 실행」을 누르세요.', phone: 'shop' },
    { n: 4, title: '후원 결제 응답 유실', sub: '2차 범위 · 결제 확인 중 → 배치', say: '「결제 응답 유실」을 켜고 휴대폰에서 후원한 뒤, 「정기 배치 실행」을 누르세요.', phone: 'support/p1' },
    { n: 5, title: '관리자 조정 · 취소 · 정산', sub: '역거래 · 엑셀 합계 = 원장 합계', say: '관리자 화면에서 회원 수동 조정 → 결제 취소 → 정산 엑셀을 차례로 해 보세요. 합계 검증 줄이 「일치」여야 합니다.', admin: true }
  ];
  const FIG = { 1: 'wallet', 2: 'receipt', 3: 'shop', 4: 'support/p1', 5: 'wallet' };
  const FIG_NAME = { wallet: '지갑', receipt: '영수증 올리기', shop: '쿠폰 교환', 'support/p1': '후원', tax: '세금 서류' };

  const st = { root: null, key: SV.newKey('ex'), codeOpen: {}, phoneAt: 1, narrow: false, pane: 'user', seen: new Set(), newAt: {}, running: false };

  // ── 코드 블록 ──
  const CLAIMS = {
    ledger: '포인트는 "잔액"이 아니라 "원장"으로 관리합니다. 적립·차감·교환·후원·취소가 모두 한 줄씩 쌓이고, 잔액은 원장의 합계입니다. 모든 금전성 요청에 고유 키(멱등 키)를 붙이고 DB에 유일 제약을 겁니다.',
    spend: '차감은 "잔액 확인 → 차감"을 한 트랜잭션 안에서 행 잠금으로 처리해, 동시에 두 번 눌러도 잔액이 음수가 되지 않습니다. Redis 잠금은 보조로만 쓰고, 최종 보장은 PostgreSQL 트랜잭션과 유일 제약으로 합니다.',
    external: '외부 호출(결제, 쿠폰 발급)은 "요청 기록 → 외부 호출 → 결과 확정" 3단계로 나누고, 응답이 유실된 건은 정기 배치가 상대 시스템에 거래 상태를 다시 조회해 확정합니다.',
    handler: '서버리스(Lambda)는 같은 요청이 재시도로 두 번 실행될 수 있다는 전제로 위 장치를 모든 금전성 API에 적용합니다.'
  };
  const WHERE = {
    ledger: '→ <code>UNIQUE (idempotency_key)</code> · 지우기 · 고치기를 막는 트리거 · 잔액은 <code>wallet_balance</code> 뷰로 계산',
    spend: '→ <code>FOR NO KEY UPDATE</code>로 지갑 행을 잠근 뒤 키 → 잔액 → 원장 순서 · 가격은 <code>product</code> 표에서 읽음(<code>exchange_coupon</code>은 상품 id만 받음) · Redis 잠금은 이 앞에 두는 보조 장치일 뿐',
    external: '→ <code>requested → calling → done | failed</code> · <code>settle_external_call</code>은 한 번만 · 배치는 짧은 트랜잭션으로 고르고(<code>SKIP LOCKED</code>) 조회는 잠금 밖에서',
    handler: '→ 회원은 인증 세션(authorizer)에서, 가격은 DB 상품 표에서 · 같은 키면 첫 결과 · 잔액 부족은 409 · 응답이 없으면 배치에 맡김'
  };
  const RAN = { ledger: 'PostgreSQL 17.6에서 실행함', spend: 'PostgreSQL 17.6 · psql 세션 100개 동시로 실행함', external: 'PostgreSQL 17.6에서 실행함', handler: 'tsc --strict 타입 검사 통과' };
  const SQLKW = /\b(CREATE|TABLE|FUNCTION|RETURNS|RETURN|QUERY|SELECT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|FROM|WHERE|AND|OR|NOT|IN|IS|NULL|ON|CONFLICT|DO|NOTHING|BEGIN|END|IF|THEN|ELSE|ELSIF|DECLARE|PERFORM|FOR|SKIP|LOCKED|LIMIT|ORDER|BY|GROUP|FILTER|VIEW|AS|UNIQUE|INDEX|PRIMARY|KEY|REFERENCES|CHECK|CONSTRAINT|DEFAULT|TRIGGER|BEFORE|EACH|ROW|EXECUTE|LANGUAGE|RAISE|EXCEPTION|USING|FOUND|GENERATED|ALWAYS|IDENTITY|FOREIGN|TG_OP|COALESCE|sum|now|interval)\b/g;
  const TSKW = /\b(export|interface|type|const|let|async|await|return|function|if|else|for|of|new|readonly|Promise|true|false|null|as|import|from|extends)\b/g;
  function hl(line, ts) {
    const ci = ts ? line.indexOf('//') : line.indexOf('--');
    const code = ci >= 0 ? line.slice(0, ci) : line, com = ci >= 0 ? line.slice(ci) : '';
    // 문자열을 먼저 떼어 낸다
    const parts = code.split(/('(?:[^'\\]|\\.)*')/);
    const out = parts.map((p, i) => i % 2 ? '<span class="ts">' + esc(p) + '</span>' : esc(p).replace(ts ? TSKW : SQLKW, '<span class="tk">$1</span>')).join('');
    return out + (com ? '<span class="tc">' + esc(com) + '</span>' : '');
  }
  function codeBlock(kind) {
    const f = window.CODE_FILES[kind];
    const lines = f.text.replace(/\n$/, '').split('\n');
    const ts = kind === 'handler';
    const pre = lines.map(l => '<span class="l">' + hl(l, ts) + '</span>').join('\n') + (f.text.endsWith('\n') ? '\n' : '');
    return '<div class="code r-code">' +
      '<p class="code-claim" data-testid="real-code-claim"><span class="src">지원서 1번</span>“' + esc(CLAIMS[kind]) + '”<span class="code-where">' + WHERE[kind] + '</span></p>' +
      '<div class="code-bar"><span><span class="mono">' + esc(f.path) + '</span> · ' + num(lines.length, '줄') + ' · ' + RAN[kind] + '</span><button class="btn btn-secondary" type="button" data-act="copy-code" data-code="' + kind + '">코드 복사</button></div>' +
      '<pre tabindex="0" data-testid="real-code" data-code="' + kind + '" aria-label="' + esc(f.path) + '">' + pre + '</pre></div>';
  }
  function runLog() {
    const f = window.CODE_FILES.run;
    const body = f.text.replace(/\n$/, '').split('\n').map(l => /[가-힣]/.test(l) ? '<span class="tc">' + esc(l) + '</span>' : esc(l)).join('\n');
    return '<details class="r-runlog" id="runlog"' + (st.runlogOpen ? ' open' : '') + '><summary>실제 DB에서 돌린 기록 <span class="mono">code/pg-run.txt</span> · PostgreSQL 17.6 · psql 세션 100개</summary><div class="code"><pre tabindex="0" data-run-log aria-label="code/pg-run.txt">' + body + '</pre></div></details>';
  }
  function codeArea(id, kinds, extra) {
    const open = !!st.codeOpen[id];
    const files = kinds.map(k => window.CODE_FILES[k].path.replace('code/', '')).join(' · ');
    return '<div class="r-codewrap"><button class="btn btn-secondary" type="button" data-testid="real-code-toggle" data-act="code" data-id="' + id + '" aria-expanded="' + open + '" aria-controls="code-' + id + '">' +
      '<span class="sym" aria-hidden="true">' + (open ? '▾' : '▸') + '</span>실제 코드 ' + (open ? '접기' : '펼치기') + ' <span class="mono r-files">' + esc(files) + '</span></button>' +
      '<div id="code-' + id + '" class="r-codes"' + (open ? '' : ' hidden') + '>' + (open ? kinds.map(codeBlock).join('') + (extra || '') : '') + '</div></div>';
  }

  // ── 그림 칸 ──
  function figSlot(n) {
    const route = FIG[n];
    return '<div class="fig-slot" data-slot="' + n + '">' +
      '<div class="fig-stub"><span class="fig-no">그림 ' + n + '</span><b>사용자 휴대폰 · ' + FIG_NAME[route] + '</b>' +
      '<p>휴대폰은 지금 발견 <span class="num" data-fig-at></span>에 있습니다.</p>' +
      '<button class="btn btn-secondary" type="button" data-act="bring" data-n="' + n + '">휴대폰을 여기로</button></div></div>';
  }

  // ── 뼈대 ──
  function skeleton() {
    return '' +
      '<div class="r-narrow-user" id="narrow-user"></div>' +
      '<main class="report" data-testid="pane-bench" id="pane-bench">' +
      // 첫 화면: 식 + 시험 + 휴대폰
      '<section class="hero" id="hero" aria-labelledby="hero-h">' +
      '<div class="hero-main">' +
      '<div class="hero-top"><p class="hero-note" data-testid="prototype-note"><b>화면은 귀사 프로토타입에 맞춥니다.</b> 포인트 · 결제가 꼬이는 상황을 직접 만들어 보고, 그것을 막는 실제 DB 코드를 보는 시험대입니다.</p>' +
      '<div class="hero-nav"><button class="btn btn-secondary" type="button" data-testid="tour-start" data-act="tour-start"><span class="sym" aria-hidden="true">▶</span>둘러보기 · 5장면</button><a class="btn btn-secondary" href="#review-map" data-act="to-review">이렇게 만듭니다</a></div></div>' +
      '<div id="b-proof"></div>' +
      '<section class="hero-test" aria-labelledby="hero-h"><h2 id="hero-h" class="hero-h">같은 교환 요청 100번을 동시에 보내 보세요</h2>' +
      '<div class="f-actions" role="group" aria-label="교환 시험">' +
      '<button class="btn btn-primary" type="button" data-testid="test-concurrent-100" data-act="t100">같은 요청 100번 동시에 보내기</button>' +
      '<button class="btn btn-secondary" type="button" data-testid="test-new-key" data-act="tnew">새 키로 다시</button>' +
      '<button class="btn btn-secondary" type="button" data-testid="test-double-click" data-act="tdouble">두 번 빠르게 누르기</button>' +
      '<button class="btn btn-secondary" type="button" data-testid="test-unsafe-compare" data-act="tunsafe"><span class="sym" aria-hidden="true">≠</span>안전장치 끄고 비교</button></div>' +
      '<p class="f-hint hero-hint"><span>다음에 보낼 키 <code class="mono" id="f1-nextkey"></code> · 같은 키로 다시 누르면 모두 거절돼야 합니다.</span>' +
      '<button class="btn btn-tertiary" type="button" data-act="code-jump">실제 코드 보기</button><button class="btn btn-tertiary" type="button" data-act="treset">시험 초기화</button></p>' +
      '<div id="f1-result" aria-live="polite"></div></section>' +
      '</div>' +
      '<aside class="hero-side" aria-label="그림 1 · 사용자 휴대폰">' + figSlot(1) + '</aside>' +
      '</section>' +
      // 보고서 머리
      '<header class="r-head" id="report">' +
      '<div class="r-head-main">' +
      '<p class="r-kicker">정합성 감사 보고서 · 리워드 · 크라우드 출판 플랫폼 제안</p>' +
      '<h1>포인트 · 결제 · 쿠폰이 꼬이는 상황 다섯 가지를 직접 만들어 본 기록</h1>' +
      '<div class="r-verdict-box"><span class="r-verdict-h">판정</span><p class="r-verdict" id="b-verdict" aria-live="polite"></p></div>' +
      '<dl class="r-meta"><div><dt>데이터</dt><dd>가짜 데이터 · 이 브라우저 안</dd></div><div><dt>연동</dt><dd>' + ['소셜 로그인(데모)', '본인인증(데모)', 'PG 결제(데모)', '쿠폰 공급사(데모)', 'AI 판독(데모)'].map(x => tag('demo', x)).join(' ') + '</dd></div><div><dt>기준 시각</dt><dd id="r-clock" class="mono"></dd></div></dl>' +
      '</div>' +
      '<nav class="r-toc" aria-label="읽는 순서"><div class="r-toc-head"><h2>읽는 순서 · 둘러보기 5장면</h2></div>' +
      '<ol class="tour r-tour" id="r-tour"></ol>' +
      '<div class="r-toc-actions"><button class="btn btn-primary" type="button" data-act="tour-start"><span class="sym" aria-hidden="true">▶</span>둘러보기 시작</button>' +
      '<a class="btn btn-secondary" href="#review-map" data-act="to-review">이렇게 만듭니다</a></div></nav>' +
      '</header>' +
      // 요약
      '<section class="r-sec" aria-labelledby="sum-h"><h2 id="sum-h" class="r-sec-h"><span class="r-sec-no">요약</span>발견 다섯 가지</h2><div class="table-scroll"><table class="ledger r-summary"><thead><tr><th scope="col">발견</th><th scope="col">꼬이는 상황</th><th scope="col">막는 장치</th><th scope="col">이 데모에서 본 것</th><th scope="col">판정</th></tr></thead><tbody id="b-summary"></tbody></table></div></section>' +
      finding1() + finding2() + finding3() + finding4() + finding5() + reconSection() + reviewSection() + appendix() +
      '</main>';
  }

  function fHead(n, title, sub) {
    return '<header class="f-head"><span class="f-no">발견 ' + n + '</span><h2 id="f' + n + '-h">' + title + '</h2><span class="f-status" id="f' + n + '-status"></span>' + (sub ? '<p class="f-sub">' + sub + '</p>' : '') + '</header>';
  }
  function fDl(items) { return '<dl class="f-dl">' + items.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('') + '</dl>'; }

  function finding1() {
    return '<section class="finding" id="f1" data-finding="1" aria-labelledby="f1-h">' + fHead(1, '같은 교환 요청이 100번 와도 쿠폰은 1장, 차감은 1줄') +
      '<div class="f-body f-body-wide"><div class="f-main">' +
      fDl([['꼬이는 상황', '사용자가 교환 버튼을 두 번 누르거나, 서버리스 함수가 재시도로 같은 요청을 두 번 실행합니다. 막지 않으면 쿠폰이 두 장 나가고 포인트가 두 번 빠집니다.'],
        ['시험 방법', '맨 위 시험대에서 같은 멱등 키를 단 교환 요청 100건을 한꺼번에 보냅니다(<code>Promise.all</code>). 가짜 서버는 회원 지갑 행을 잠근 뒤 키 → 잔액 → 원장 순서로 처리하고, 처리한 키는 유일 제약처럼 거절합니다.'],
        ['누가 · 얼마', '회원은 로그인 세션에서, 가격은 서버의 상품 표에서 읽습니다. 화면(과 공격자)이 보내는 것은 상품 id와 멱등 키뿐이라, 가격을 1로 바꿔 보내도 5만 원 쿠폰이 나가지 않습니다.'],
        ['준비', '데모 회원 김하늘 · 커피 교환권 ' + P(5000) + '. 로그인 · 본인인증(데모)이 안 돼 있으면 시험이 먼저 해 두고 결과에 적습니다.']]) +
      '<h3 class="f-h3">지난 사건을 같은 키로 다시 보내기</h3><p class="f-hint">이미 끝난 교환 · 후원을 같은 멱등 키로 100번 동시에 다시 보냅니다. 처리 0 · 거절 100이어야 하고, 원장과 쿠폰은 늘지 않아야 합니다.</p>' +
      '<ul class="r-replay" id="f1-replay"></ul><div id="f1-replay-result" aria-live="polite"></div>' +
      '<h3 class="f-h3">실행 기록</h3><div class="table-scroll"><table class="ledger r-runs"><thead><tr><th scope="col">run</th><th scope="col">시험</th><th scope="col">멱등 키</th><th scope="col" class="r">보냄</th><th scope="col" class="r">처리</th><th scope="col" class="r">거절</th><th scope="col" class="r">쿠폰</th><th scope="col" class="r">차감 행</th><th scope="col">판정</th></tr></thead><tbody id="f1-runs"></tbody></table></div>' +
      codeArea('f1', ['spend', 'ledger', 'external', 'handler'], runLog()) +
      '</div></div></section>';
  }
  function finding2() {
    return '<section class="finding" id="f2" data-finding="2" aria-labelledby="f2-h">' + fHead(2, '다시 찍은 영수증도, 같은 결제의 다른 종이도 한 번만 적립') +
      '<div class="f-body"><div class="f-main">' +
      fDl([['꼬이는 상황', '같은 영수증을 각도 · 밝기만 바꿔 다시 찍거나, 같은 결제의 카드 전표를 따로 올립니다. 파일이 달라 파일 지문(SHA-256)으로는 못 잡습니다.'],
        ['막는 장치 두 겹', '① 이미지 지문: 브라우저에서 32×32 흑백으로 줄여 DCT 낮은 주파수 8×8을 가운데값과 비교한 64비트(지각 해시). 다른 비트 수 ' + num(10, '') + ' 이하면 같은 영수증. ② 판독한 「승인번호 + 가맹점 + 일시」를 멱등 키로 써서 원장 유일 제약에 맡김.'],
        ['시험 방법', '그림 2의 휴대폰에서 예시 영수증 3장(새 영수증 / 다시 찍은 사진 / 같은 결제의 카드 전표)을 올리거나 내 사진을 올립니다. 판독 신뢰도가 낮으면 검수 대기로 갑니다.']]) +
      '<h3 class="f-h3">제출 기록 · 관리자 말</h3><div class="table-scroll"><table class="ledger r-receipts"><thead><tr><th scope="col">시각</th><th scope="col">회원</th><th scope="col">사진</th><th scope="col">판독</th><th scope="col" class="r">가장 가까운 지문 거리</th><th scope="col">결과</th></tr></thead><tbody id="f2-rows"></tbody></table></div>' +
      codeArea('f2', ['ledger', 'spend']) +
      '</div><aside class="f-side" aria-label="그림 2">' + figSlot(2) + '</aside></div></section>';
  }
  function finding3() {
    return '<section class="finding" id="f3" data-finding="3" aria-labelledby="f3-h">' + fHead(3, '쿠폰 공급사가 답하지 않아도 포인트는 잡아 둘 뿐, 배치가 확정한다') +
      '<div class="f-body"><div class="f-main">' +
      fDl([['꼬이는 상황', '포인트는 빠졌는데 쿠폰 회사가 시간 안에 답하지 않습니다. 다시 보내면 쿠폰이 두 장 나갈 수 있고, 그냥 두면 사용자는 "포인트가 사라졌다"고 문의합니다.'],
        ['막는 장치', '요청 기록 → 외부 호출 → 결과 확정 3단계. 답이 없으면 포인트를 「확인 중」으로 잡아 두고, 정기 배치가 공급사에 같은 주문번호(= 멱등 키)로 다시 물어 확정하거나 돌려드립니다.'],
        ['시험 방법', '「공급사 응답 지연」을 켜고 「다시 물으면」 답을 고른 뒤 그림 3의 휴대폰에서 교환합니다. 원장 행이 확인 중으로 남는지 보고 「정기 배치 실행」을 누릅니다.']]) +
      '<div class="f-actions"><button class="switch" type="button" data-testid="test-coupon-delay" data-act="toggle" data-name="couponDelay" aria-pressed="false"><span class="track" aria-hidden="true"></span>공급사 응답 지연 <span class="state">꺼짐</span></button>' +
      '<div class="seg" role="group" aria-label="배치가 다시 물었을 때 공급사 답" id="f3-truth"></div>' +
      '<button class="btn btn-primary" type="button" data-testid="batch-run" data-act="batch">정기 배치 실행 · 미확정 재조회</button></div>' +
      '<p class="f-hint">「다시 물으면」은 배치가 공급사에 다시 물었을 때 받을 답입니다. 발급됨이면 확정, 발급 안 됨이면 잡아 둔 포인트를 역거래로 돌려드립니다.</p>' +
      '<div id="f3-calls"></div>' +
      '<h3 class="f-h3">배치 기록</h3><ol class="r-batchlog" data-testid="batch-log" id="batch-log"></ol>' +
      codeArea('f3', ['external', 'handler']) +
      '</div><aside class="f-side" aria-label="그림 3">' + figSlot(3) + '</aside></div></section>';
  }
  function finding4() {
    return '<section class="finding" id="f4" data-finding="4" aria-labelledby="f4-h">' + fHead(4, '카드 결제 응답이 사라져도 후원과 포인트가 어긋나지 않는다', tag('later', '2차 범위') + ' 결제가 있는 유일한 흐름이라 보여 드립니다.') +
      '<div class="f-body"><div class="f-main">' +
      fDl([['꼬이는 상황', '포인트 일부 + 카드로 후원하는데 결제 승인 응답이 유실됩니다. "결제는 실패했는데 포인트만 빠진" 건, 또는 "결제는 됐는데 후원이 안 잡힌" 건이 생깁니다.'],
        ['막는 장치', '포인트는 잡아 두고, 결제가 확정될 때 함께 확정합니다. 응답이 없으면 배치가 PG 거래 조회로 확정합니다. 결제가 실패하면 잡아 둔 포인트를 역거래로 돌려드립니다.'],
        ['시험 방법', '「결제 응답 유실」 또는 「결제 실패」를 켜고 그림 4의 휴대폰에서 후원합니다. 유실이면 「정기 배치 실행」.']]) +
      '<div class="f-actions"><button class="switch" type="button" data-testid="test-pg-lost" data-act="toggle" data-name="pgLost" aria-pressed="false"><span class="track" aria-hidden="true"></span>결제 응답 유실 <span class="state">꺼짐</span></button>' +
      '<button class="switch" type="button" data-testid="test-pg-fail" data-act="toggle" data-name="pgFail" aria-pressed="false"><span class="track" aria-hidden="true"></span>결제 실패 <span class="state">꺼짐</span></button>' +
      '<button class="btn btn-secondary" type="button" data-act="batch">정기 배치 실행</button></div>' +
      '<div id="f4-calls"></div>' +
      codeArea('f4', ['external']) +
      '</div><aside class="f-side" aria-label="그림 4">' + figSlot(4) + '</aside></div></section>';
  }
  function finding5() {
    return '<section class="finding" id="f5" data-finding="5" aria-labelledby="f5-h">' + fHead(5, '운영자의 조정 · 취소도 원장에 한 줄씩, 정산 엑셀 합계는 원장 합계와 같다') +
      '<div class="f-body"><div class="f-main">' +
      fDl([['꼬이는 상황', '수동 조정에 이력이 없거나, 결제 취소 때 원 거래를 지워 버리거나, 정산 엑셀 합계가 원장과 다릅니다.'],
        ['막는 장치', '조정은 지갑 · 금액 · 사유가 필수이고 담당자가 남습니다. 잔액이 음수가 되는 차감은 거절합니다. 취소는 원 행을 남기고 반대 부호의 역거래를 붙입니다. 정산 엑셀은 원장에서 만들고, 만든 파일을 다시 읽어 합계를 대조합니다.'],
        ['시험 방법', '관리자 화면에서 회원 → 수동 조정, 결제 → 취소, 정산 → 엑셀 내려받기.']]) +
      '<div class="f-actions"><a class="btn btn-primary" href="#/admin/members">관리자 화면 열기</a></div>' +
      '<div id="f5-live"></div>' +
      codeArea('f5', ['ledger']) +
      '</div><aside class="f-side" aria-label="그림 5">' + figSlot(5) + '</aside></div></section>';
  }
  function reconSection() {
    return '<section class="r-sec" id="recon" aria-labelledby="recon-h"><h2 id="recon-h" class="r-sec-h"><span class="r-sec-no">대사표</span>원장 · 잔액 · 차이 (실시간 다시 계산)</h2>' +
      '<p class="r-lede">원장 = 행을 처음부터 다시 더한 값(확정 · 환원된 행). 잔액 = 지갑 화면이 받는 값(쓸 수 있음 + 확인 중). 실제 시스템은 잔액을 저장하지 않고 <code>wallet_balance</code> 뷰로 계산하므로 둘이 다를 수 없습니다. 이 표는 안전장치를 끈 비교에서만 차이가 납니다.</p>' +
      '<div class="table-scroll"><table class="ledger r-recon"><thead><tr><th scope="col">회원</th><th scope="col">지갑</th><th scope="col" class="r">원장 행</th><th scope="col" class="r">원장 합계</th><th scope="col" class="r">쓸 수 있음</th><th scope="col" class="r">확인 중</th><th scope="col" class="r">잔액</th><th scope="col" class="r">차이</th><th scope="col">판정</th></tr></thead><tbody id="recon-body"></tbody><tfoot id="recon-foot"></tfoot></table></div>' +
      '<h3 class="f-h3" id="ledger-h">원장 실시간 <span class="r-muted" id="ledger-count"></span></h3>' +
      '<div class="table-scroll r-ledger-scroll" data-keep-scroll="ledger"><table class="ledger r-ledger" aria-labelledby="ledger-h"><thead><tr><th scope="col">시각</th><th scope="col">회원 · 지갑</th><th scope="col">종류</th><th scope="col" class="r">금액</th><th scope="col">상태</th><th scope="col">멱등 키</th></tr></thead><tbody id="ledger-body"></tbody></table></div></section>';
  }

  function reviewSection() {
    return '<section class="r-sec r-review" id="review-map" data-testid="review-map" aria-labelledby="rv-h" tabindex="-1"><h2 id="rv-h" class="r-sec-h"><span class="r-sec-no">맺음</span>공고의 검토 항목별 답변 · 이렇게 만듭니다</h2>' +
      '<article class="rv-item" data-testid="review-item" data-item="serverless"><h3><span class="rv-no">1</span>Next.js, TypeScript, AWS 서버리스 환경 기반의 상용 웹 구축 · 배포 경험</h3>' +
      '<blockquote class="rv-quote" data-testid="experience-line"><p>Next.js·TypeScript로 소비자 웹·사업자 웹·관리자 백오피스를 직접 만들어 운영 중이며, 결제(국내 PG 결제·정기결제·취소), 정산 파일, 소셜 로그인, 메신저 알림, 사진 속 글자·메뉴 인식 AI 기능을 운영 서비스에서 구현했습니다.</p><p><b>AWS Lambda·API Gateway 상용 운영 경험은 많지 않습니다.</b> 대신 같은 Node.js 코드 구조로 만들고, 서버리스에서 생기는 문제(DB 연결 수 초과, 재시도에 의한 중복 실행, 콜드스타트)를 설계 단계에서 위 장치로 막겠습니다.</p><footer>지원서 5번 문장 그대로 · 업체 이름 두 곳만 일반 이름으로 바꿨습니다</footer></blockquote>' +
      '<h4 class="rv-h4">발주사 계정에서 1주차에 할 일</h4><ol class="rv-list" data-testid="account-week1"><li>필요한 권한 목록(함수 · API 게이트웨이 · 저장소 · 로그)을 먼저 드리고, 받은 권한만으로 개발 환경을 엽니다.</li><li>DB 연결은 서버리스용 연결 풀을 거치게 해 동시 실행이 늘어도 연결 수 초과가 나지 않게 합니다.</li><li>테스트 결제 · 테스트 쿠폰 환경에서 실패 시나리오(응답 유실 · 지연 · 중복 요청)부터 검증합니다.</li></ol></article>' +
      '<article class="rv-item" data-testid="review-item" data-item="integrity"><h3><span class="rv-no">2</span>포인트 · 결제 등 금전성 데이터의 트랜잭션 안정성을 설계한 경험과, 이 프로젝트에서 중복 처리 방지와 데이터 정합성을 보장하는 방법</h3>' +
      '<div id="rv-integrity"></div>' +
      '<blockquote class="rv-quote"><p>저희는 운영 중인 결제 서비스에서 실제로 승인 응답이 유실된 결제를 PG 거래 조회로 정산하도록 고친 경험이 있습니다.</p><footer>지원서 1번</footer></blockquote></article>' +
      '<article class="rv-item" data-testid="review-item" data-item="integration"><h3><span class="rv-no">3</span>PG 결제, 소셜 로그인, AI OCR, 외부 커머스 API를 연동한 경험</h3>' +
      '<blockquote class="rv-quote"><p>PG 결제·쿠폰 공급사·소셜 로그인은 다른 PG·소셜 로그인과 같은 구조라 연동 문서 기준으로 진행하며, 테스트 환경에서 실패 시나리오까지 먼저 검증합니다.</p><footer>지원서 5번 · 업체 이름만 일반 이름으로 바꿨습니다</footer></blockquote>' +
      '<p class="rv-p">이 시제품에서 흉내 낸 연동: ' + ['소셜 로그인(데모)', '본인인증(데모)', 'PG 결제(데모)', '쿠폰 공급사(데모)', 'AI 판독(데모)'].map(x => tag('demo', x)).join(' ') + '. 모두 같은 주문번호(= 멱등 키)를 상대에게 보내 상대 쪽 중복도 막는 구조입니다. AI 판독 프롬프트는 비밀유지계약 뒤 받은 것으로 채웁니다.</p></article>' +
      '<article class="rv-item" data-testid="review-item" data-item="scope"><h3><span class="rv-no">4</span>기능별 완료 기준과, 1차 구축에 포함할 기능 범위에 대한 의견</h3>' +
      '<h4 class="rv-h4">완료 기준 (지원서 4번) · 이 시제품에서 지금</h4><div class="table-scroll"><table class="ledger rv-criteria"><thead><tr><th scope="col">기능</th><th scope="col">완료 기준</th><th scope="col">이 시제품에서 지금</th></tr></thead><tbody id="rv-criteria"></tbody></table></div>' +
      '<h4 class="rv-h4" id="scope-h">부록 · 일정과 범위 — 1,150만 원이 쓰이는 곳</h4>' + scopeTable() + '</article>' +
      '</section>';
  }
  function weeks(a, b) { let h = '<span class="wk" aria-hidden="true">'; for (let i = 1; i <= 12; i++) h += '<i' + (i >= a && i <= b ? ' class="on"' : '') + '></i>'; return h + '</span>'; }
  function scopeTable() {
    const rows = [
      ['1~2주', 1, 2, '설계', '원장 · 멱등 구조, 화면정의서 검토, 프로토타입 코드 이관', '<p class="rv-reuse" data-testid="prototype-reuse-note">프로토타입 이관: 화면은 살리고 돈이 움직이는 서버 쪽은 새로 만듭니다. 재사용 범위는 코드를 이관받은 날 정해 알려 드립니다.</p>', '1차', '발견 1 · 대사표'],
      ['3~6주', 3, 6, '1차 개발 · 오픈', '회원 · 본인인증, 포인트 원장, AI 판독 미션 · 검수, 리워드 샵, 원천세 증빙, 대시보드 · 회원 · 정산 엑셀', '<p class="rv-small">6주차에 먼저 열어 실제 사용 데이터로 2차를 조정합니다.</p>', '1차', '발견 1 · 2 · 3 · 5'],
      ['7~11주', 7, 11, '2차', '출판 후원 · 전용 결제 링크, 랭킹 토너먼트, 공지 · 후기 게시판', '', '2차', '발견 4'],
      ['12주', 12, 12, '안정화 · 인계', '설계 산출물, 소스코드, 운영 가이드', '', '공통', '']
    ];
    let h = '<div class="table-scroll"><table class="ledger rv-scope" data-testid="scope-table" aria-labelledby="scope-h"><thead><tr><th scope="col">주차</th><th scope="col">1~12주</th><th scope="col">단계 · 하는 일</th><th scope="col">범위</th><th scope="col">근거</th></tr></thead><tbody>';
    rows.forEach(r => {
      h += '<tr><td class="rv-week" data-testid="scope-week"><b>' + r[0] + '</b></td><td>' + weeks(r[1], r[2]) + '</td><td><b>' + r[3] + '</b><span class="why">' + r[4] + '</span>' + r[5] + '</td><td>' + (r[6] === '2차' ? tag('later', '2차 범위') : r[6] === '1차' ? '<span class="chip" data-tag="demo">1차</span>' : '<span class="chip" data-tag="demo">공통</span>') + '</td><td class="rv-small">' + r[7] + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><td colspan="5"><div class="rv-total"><span class="rv-sum num">1,150만 원</span><span>부가세 별도 · 3개월 · 소스코드 · 산출물 · 지식재산권은 모두 발주사에 귀속 · 발주사 계정 환경에서 개발</span></div><p class="rv-small">기능별로 나눈 금액은 이 표에 적지 않았습니다. 1차만 할 때의 범위 조정은 미팅에서 함께 정합니다.</p></td></tr></tfoot></table></div>';
    return h;
  }
  function appendix() {
    const items = ['프로토타입의 기술 스택과 코드 상태, 정의서의 상태 이름과 포인트 종류 규칙', '일반 포인트와 출판 포인트를 서로 바꿀 수 있는지, 후원에 쓰는 순서(시제품은 출판 포인트 먼저로 가정)', '원천세 월 기준액 · 산식 · 증빙 서류 종류, 기준을 넘으면 막을지 보류할지(시제품은 보류)', '쿠폰 공급사 결제 방식(선충전 여부), 발급 실패 · 취소 규칙', '같은 사람 여러 계정 정책(막기 / 경고만, 시제품은 막기)과 승인 뒤 부정이 드러났을 때 회수 정책', '후원 목표 미달 시 환불 여부, 영수증 이미지 보관 기간 · 국외 이전 고지'];
    return '<section class="r-sec" aria-labelledby="ap-h"><h2 id="ap-h" class="r-sec-h"><span class="r-sec-no">부록</span>감사 범위 밖 · 미팅에서 확인할 것</h2><ol class="rv-list r-cols">' + items.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>' +
      '<p class="r-lede">이 시제품은 비밀유지계약 뒤에 받는 AI 판독 프롬프트 · 내부 정산 산식 · DB 상세 구조를 아는 척하지 않습니다. 원천세 기준액과 미션 조건은 「가정」 값입니다.</p></section>';
  }

  // ── 실시간 부분 ──
  function proofHtml(I) {
    const ok = I.ok;
    const last = S().lastTest;
    const lastName = last ? testName(last) : '아직 없음';
    let h = '<section class="proof r-proof" data-testid="integrity-status" aria-label="정합성 상태">' +
      '<div class="proof-head"><h2 class="proof-title">정합성 판정 ' + (ok ? chip('match', '일치') : chip('mismatch', '불일치')) + '</h2>' +
      '<p class="proof-sub">원장 ' + num(I.rows, '줄') + '을 지금 처음부터 다시 더해, 거래마다 더하고 뺀 지갑 값과 대조합니다 · 갱신 ' + time(Date.now()) + '</p></div>' +
      '<div class="proof-eq" data-testid="integrity-sum" data-ok="' + ok + '">' +
      '<span class="proof-cell"><span class="label">원장 합계 · 행을 다시 더한 값</span><span class="proof-num num">' + UI.fmt(I.ledger) + '<span class="unit">P</span></span></span>' +
      '<span class="proof-rhs"><span class="proof-op" aria-hidden="true">' + (ok ? '=' : '≠') + '</span><span class="proof-cell"><span class="label">지갑 잔액 · 쓸 수 있음 ' + P(I.available) + ' + 확인 중 ' + P(I.pending) + '</span><span class="proof-num num">' + UI.fmt(I.balance) + '<span class="unit">P</span></span></span></span>' +
      '<span class="sr-only">' + (ok ? '일치' : '불일치') + '</span></div>' +
      '<dl class="proof-facts">' +
      '<div><dt>중복 처리</dt><dd data-testid="integrity-dup-applied">' + num(I.dupApplied, '건') + '</dd></div>' +
      '<div><dt>막은 중복</dt><dd data-testid="integrity-dup-blocked">' + num(I.dupBlocked, '건') + '</dd></div>' +
      '<div><dt>확인 중</dt><dd data-testid="integrity-pending">' + num(I.pendingCount, '건') + '</dd></div>' +
      '<div><dt>마지막 시험</dt><dd class="word">' + esc(lastName) + (last ? ' <span class="mono proof-run">#' + last.no + '</span>' : '') + '</dd></div></dl>';
    if (!ok) {
      const rc = SV.recon().lines.filter(l => l.diff !== 0);
      h += '<div class="proof-alt" role="alert"><span class="alt-head">틀어졌습니다 · 안전장치를 끈 복사본 (저장하지 않음, 잠시 뒤 자동 복구)</span>' + rc.map(l => '<span class="alt-eq"><span>' + esc(l.name) + ' ' + (l.wallet === 'general' ? '일반' : '출판') + ' 원장 ' + P(l.ledger) + '</span><span class="op" aria-hidden="true">≠</span><span>지갑 ' + P(l.balance) + '</span>' + chip('mismatch', '차이 ' + UI.fmt(Math.abs(l.diff)) + ' P') + '</span>').join('') +
        (I.dupApplied ? '<span class="alt-eq">같은 키가 ' + num(I.dupApplied, '번') + ' 더 처리됨</span>' : '') + '</div>';
    }
    return h + '</section>';
  }
  function testName(r) { return r.test === 'double' ? '두 번 빠르게 누르기' : r.test === 'unsafe' ? '안전장치 끄고 비교' : r.test === 'replay' ? '지난 사건 같은 키로 다시' : '같은 요청 100번 동시'; }

  function verdictHtml(I) {
    const runs = S().runs.filter(r => r.mode === 'safe');
    if (!I.ok) return chip('mismatch', '불일치', false) + ' <b>안전장치를 끈 복사본을 보는 중입니다.</b> 원장과 지갑이 ' + P(I.diff) + ' 어긋났고, 같은 키가 ' + num(I.dupApplied, '번') + ' 더 처리됐습니다. 저장하지 않으며 잠시 뒤 진짜 원장으로 돌아갑니다.';
    let s = chip('match', '일치') + ' <b>원장 합계와 지갑 잔액이 같고(차이 ' + P(0) + '), 중복 처리는 ' + num(I.dupApplied, '건') + '입니다.</b> ';
    s += '이 데모에서 시험 ' + num(runs.length, '회') + ', 막은 중복 ' + num(I.dupBlocked, '건') + '. ';
    s += I.pendingCount ? '확인 중 ' + num(I.pendingCount, '건') + '은 정기 배치가 확정하거나 돌려드립니다.' : '확인 중으로 남은 건은 없습니다.';
    return s;
  }

  function summaryRows(I) {
    const s = S();
    const safe = s.runs.filter(r => r.mode === 'safe' && r.test === 'concurrent');
    const lastC = safe[0];
    const recs = s.receipts.filter(r => !/^rc-100/.test(r.id));
    const blk = recs.filter(r => r.state === 'blocked');
    const cCalls = s.calls.filter(c => c.target === 'coupon'), pCalls = s.calls.filter(c => c.target === 'payment');
    const open = arr => arr.filter(c => c.state === 'requested' || c.state === 'calling').length;
    const adj = s.rows.filter(r => r.kind === 'adjust').length, canc = s.payments.filter(p => p.state === 'cancelled').length;
    const row = (n, sit, how, seen, verdict) => '<tr><td><a href="#f' + n + '" data-act="jump" data-n="' + n + '">발견 ' + n + '</a></td><td>' + sit + '</td><td>' + how + '</td><td>' + seen + '</td><td>' + verdict + '</td></tr>';
    const none = '<span class="r-muted">아직 시험 전</span>';
    return row(1, '교환 두 번 누름 · 재시도 100번', '멱등 키 + 유일 제약 + 행 잠금', lastC ? 'run #' + lastC.no + ' 처리 ' + num(lastC.processed, '') + ' · 거절 ' + num(lastC.rejected, '') + ' · 쿠폰 ' + num(lastC.coupons, '장') : '시험 ' + num(0, '회'), lastC ? (I.dupApplied === 0 ? chip('match', '중복 0건') : chip('mismatch')) : none) +
      row(2, '다시 찍은 영수증 · 같은 결제 전표', '이미지 지문 + 승인번호 키', '올린 ' + num(recs.length, '장') + ' · 막은 ' + num(blk.length, '장') + ' · 적립 ' + num(recs.filter(r => r.state === 'approved').length, '장'), recs.length ? chip('blocked', '막음 ' + blk.length + '장') : none) +
      row(3, '쿠폰 공급사 응답 없음', '3단계 호출 + 배치 재조회', '쿠폰 호출 ' + num(cCalls.length, '건') + ' · 확인 중 ' + num(open(cCalls), '건'), open(cCalls) ? chip('hold', '확인 중 ' + open(cCalls) + '건') : cCalls.length ? chip('done', '모두 확정') : none) +
      row(4, '후원 결제 응답 유실 · 실패', '잡아 둠 → 확정 / 환원', '결제 호출 ' + num(pCalls.length, '건') + ' · 확인 중 ' + num(open(pCalls), '건') + ' · 환원 ' + num(pCalls.filter(c => c.state === 'failed').length, '건'), open(pCalls) ? chip('hold', '확인 중 ' + open(pCalls) + '건') : pCalls.length ? chip('done', '모두 확정') : none) +
      row(5, '조정 이력 없음 · 취소로 지움 · 엑셀 ≠ 원장', '사유 필수 · 역거래 · 합계 대조', '수동 조정 ' + num(adj, '건') + ' · 결제 취소 ' + num(canc, '건'), (adj || canc) ? chip('match', '역거래로 남음') : none);
  }

  const PG_QUOTE = '같은 함수를 PostgreSQL 17.6에서 psql 세션 100개로 동시에 돌린 기록: 같은 키 <span class="mono">applied t 1 · f 99</span>, 다른 키 100건(쓸 수 있는 ' + '<span class="num">15,000 P</span>)은 적용 <span class="num">3</span> · 잔액 부족 <span class="num">97</span>, 음수 지갑 <span class="num">0</span>.';
  function simNote(extra) {
    return '<p class="sim-note" data-testid="sim-note">브라우저 안 흉내 · 실제 보장은 DB 제약. ' + (extra || PG_QUOTE + ' <button class="btn-link" type="button" data-act="show-run">실행 기록 보기 <span class="mono">code/pg-run.txt</span></button>') + '</p>';
  }
  function resultHtml() {
    const r = S().lastTest;
    const keyLine = k => '<div class="run-key"><span class="label">멱등 키</span><code data-testid="test-key">' + esc(k) + '</code><button class="btn btn-secondary" type="button" data-act="copy" data-text="' + esc(k) + '">키 복사</button></div>';
    if (st.readyKey && st.readyKey === st.key && (!r || r.key !== st.key)) {
      return '<div class="run r-run-ready" data-mode="ready" data-testid="test-result"><div class="run-head"><span class="step-no">새 키 준비됨 · 아직 보내지 않음</span></div>' +
        '<p class="r-explain">새 교환 한 건을 뜻하는 새 멱등 키를 만들었습니다. 「같은 요청 100번 동시에 보내기」를 누르면 이 키로 100건을 보냅니다. 한 건은 처리되고 99건은 거절돼야 합니다.</p>' +
        keyLine(st.key) + simNote('100건을 보내면 결과가 여기에 나옵니다.') + '</div>';
    }
    if (!r) return '<div class="run r-run-empty" data-testid="test-result"><p class="r-muted">아직 돌린 시험이 없습니다. 위 버튼을 누르면 결과가 여기에 나오고, 오른쪽 휴대폰 잔액이 함께 움직입니다.</p>' + simNote(PG_QUOTE) + '</div>';
    const meta = '<p class="run-meta"><span><span class="mono">run #' + r.no + '</span></span><span>' + testName(r) + (r.title ? ' · ' + esc(r.title) : '') + '</span><span>걸린 시간 <span class="mono">' + r.ms + ' ms</span></span><span>시각 ' + time(r.at) + '</span>' + (r.notes && r.notes.length ? '<span>준비: ' + esc(r.notes.join(' · ')) + '</span>' : '') + '</p>';
    if (r.test === 'unsafe') {
      const bad = r.diverged !== false;
      if (r.mode === 'unsafe') {
        return '<div class="run" data-mode="unsafe" data-testid="test-result"><div class="unsafe-band"><span class="sym" aria-hidden="true">⚠</span>안전장치 끔 · 복사본에서 실행 · 저장하지 않음 · 잠금 · 키 확인 · 유일 제약 없이 잔액 칼럼을 읽고-빼고-쓰기</div>' +
          '<div class="run-head"><span class="step-no">1단계 · 끈 채로 같은 100번</span>' + (bad ? chip('mismatch', '틀어짐') : chip('match', '틀어지지 않음')) + '</div>' +
          '<p class="run-say">처리 <span class="num">' + r.processed + '</span> · 거절 <span class="num">' + r.rejected + '</span></p>' +
          '<dl class="counts counts-tight"><div class="count" data-tone="' + (r.coupons > 1 ? 'bad' : 'ok') + '"><dt>나간 쿠폰</dt><dd>' + num(r.coupons, '장') + '</dd></div>' +
          '<div class="count" data-tone="' + (r.after.ledger < 0 ? 'bad' : 'ok') + '"><dt>실제 잔액 = 원장</dt><dd>' + P(r.after.ledger) + '</dd></div>' +
          '<div class="count"><dt>잔액 칼럼(지갑 값)</dt><dd>' + P(r.after.col) + '</dd></div>' +
          '<div class="count" data-tone="' + (r.diff ? 'bad' : 'ok') + '"><dt>둘의 차이</dt><dd>' + P(r.diff) + '</dd></div></dl>' +
          '<p class="r-explain">' + (bad ? '키를 보지 않으니 100번이 모두 새 교환으로 들어왔습니다. 잠금 없이 읽고-빼고-쓰기를 하니 차감 ' + num(r.lost, '건') + '이 다른 요청에 덮여 사라졌고(' + P(r.diff) + '), 잔액 검사가 늦게 멈췄습니다. 김하늘 일반 원장은 ' + P(r.after.ledger) + (r.after.ledger < 0 ? '로 음수입니다.' : '입니다.') : '잔액이 쿠폰 값보다 적어 끈 채로도 차감이 일어나지 않았습니다. 그래서 틀어진 것이 없습니다.') + '</p>' +
          keyLine(r.key) + simNote('도착 시각 0~300ms(키마다 같은 순서), 읽기 → 쓰기 8ms로 흉내 냈습니다.') + meta + '</div>';
      }
      return '<div class="run" data-mode="restored" data-testid="test-result"><div class="alert" data-tone="success" data-testid="unsafe-restored"><span class="ico" aria-hidden="true">↺</span><div><b>복구됨 · 비교 전 원장과 잔액 그대로</b><p>비교는 복사본에서만 돌았고 저장하지 않았습니다. 원장 합계 = 잔액, 중복 처리 0건. 시험 기록(run #' + r.no + ')만 남겼습니다.</p></div></div>' +
        '<div class="run-head"><span class="step-no">2단계 · 복구</span>' + chip('match') + '</div>' +
        '<p class="r-explain">끈 채로 본 것: 쿠폰 ' + num(r.coupons, '장') + ' 발급, 실제 잔액(원장) ' + P(r.after.ledger) + ', 잔액 칼럼 ' + P(r.after.col) + (bad ? ', 차이 ' + P(r.diff) + '.' : ' (틀어지지 않음).') + ' 켠 채로는 같은 100번이 한 건만 처리됩니다.</p>' +
        keyLine(r.key) + simNote() + meta + '</div>';
    }
    if (r.test === 'replay') {
      return '<div class="run" data-mode="safe" data-testid="test-result">' +
        '<div class="run-head"><span class="step-no">지난 사건 같은 키로 다시 · ' + esc(r.title || '') + '</span>' + (r.processed === 0 && r.rows === 0 ? chip('match', '중복 0건') : chip('mismatch')) + '</div>' +
        '<p class="run-say">처리 <span class="num">' + r.processed + '</span> · 거절 <span class="num">' + r.rejected + '</span></p>' +
        '<dl class="counts counts-tight"><div class="count"><dt>보낸 요청</dt><dd>' + num(r.sent, '건') + '</dd></div>' +
        '<div class="count" data-tone="block"><dt>거절 (같은 키)</dt><dd>' + num(r.rejected, '건') + '</dd></div>' +
        '<div class="count"><dt>새로 나간 쿠폰</dt><dd>' + num(r.newCoupons || 0, '장') + '</dd></div>' +
        '<div class="count"><dt>새 원장 행</dt><dd>' + num(r.rows, '줄') + '</dd></div></dl>' +
        '<p class="r-explain">이미 끝난 요청이라 100건 모두 첫 결과만 돌려받았습니다. 원장에는 한 줄도 더해지지 않았습니다.</p>' +
        keyLine(r.key) + simNote() + meta + '</div>';
    }
    const okRun = r.rejected === r.sent - 1 || r.processed === 0;
    const outcomeWord = { done: '쿠폰 발급 확정', pending: '쿠폰 발급 확인 중(공급사 응답 없음)', 'tax-hold': '세금 서류 보류', insufficient: '잔액 부족', duplicate: '이미 처리한 키' }[r.outcome] || r.outcome;
    return '<div class="run" data-mode="safe" data-testid="test-result">' +
      '<div class="run-head"><span class="step-no">' + testName(r) + (r.processed === 0 && r.rejected === r.sent ? ' · 같은 키로 다시' : '') + '</span>' + (okRun ? chip('match', '중복 0건') : chip('mismatch')) + '</div>' +
      '<p class="run-say">처리 <span class="num">' + r.processed + '</span> · 거절 <span class="num">' + r.rejected + '</span><span class="run-say-sub">쿠폰 <span class="num">' + r.coupons + '장</span> · 차감 <span class="num">' + r.rows + '줄</span>' + (r.processed ? ' · ' + esc(outcomeWord) : '') + '</span></p>' +
      '<dl class="counts counts-tight"><div class="count"><dt>보낸 요청</dt><dd>' + num(r.sent, '건') + '</dd></div>' +
      '<div class="count" data-tone="ok"><dt>처리</dt><dd>' + num(r.processed, '건') + '</dd></div>' +
      '<div class="count" data-tone="block"><dt>거절 (같은 키)</dt><dd>' + num(r.rejected, '건') + '</dd></div>' +
      '<div class="count"><dt>이 키의 쿠폰</dt><dd>' + num(r.coupons, '장') + (r.pendingCall ? '<small>확인 중</small>' : '') + '</dd></div>' +
      '<div class="count"><dt>이 키의 차감 행</dt><dd>' + num(r.rows, '줄') + '</dd></div></dl>' +
      (r.other ? '<p class="r-explain">' + num(r.other, '건') + '은 키 때문이 아니라 ' + esc(outcomeWord) + '으로 처리하지 않았습니다.</p>' : '') +
      (r.outcome === 'tax-hold' ? '<p class="r-explain">이번 달 교환이 세금 서류 기준(가정)을 넘어 보류됐습니다. 「시험 초기화」로 예시 데이터로 되돌릴 수 있습니다.</p>' : '') +
      keyLine(r.key) + simNote() + meta + '</div>';
  }
  function replayHtml() {
    const me = SV.current() || 'm1';
    const list = SV.replayable(me).slice(0, 5);
    if (!list.length) return '<li class="r-empty">다시 보낼 지난 교환 · 후원이 없어요</li>';
    return list.map(x => '<li><span class="r-rp-t mono">' + mdhm(x.at) + '</span><span class="r-rp-w"><b>' + esc(x.title) + '</b><code class="mono">' + esc(x.key) + '</code></span>' +
      chip(x.status === 'done' ? 'done' : x.status === 'failed' ? 'reversed' : x.status === 'tax-hold' ? 'blocked' : 'hold', x.status === 'done' ? '확정' : x.status === 'failed' ? '환원' : x.status === 'tax-hold' ? '보류' : '확인 중') +
      '<button class="btn btn-secondary" type="button" data-act="replay" data-key="' + esc(x.key) + '">같은 키로 100번 다시</button></li>').join('');
  }
  function replayResultHtml() {
    const r = S().runs.find(x => x.test === 'replay');
    if (!r) return '';
    return '<p class="r-replay-res">' + (r.processed === 0 && r.rows === 0 ? chip('match', '중복 0건') : chip('mismatch')) + ' <span class="mono">run #' + r.no + '</span> ' + esc(r.title || '') + ' · 처리 ' + num(r.processed, '') + ' · 거절 ' + num(r.rejected, '') + ' · 새 원장 행 ' + num(r.rows, '줄') + ' · 새 쿠폰 ' + num(r.newCoupons || 0, '장') + '</p>';
  }
  function runsRows() {
    const runs = S().runs;
    if (!runs.length) return '<tr><td colspan="9" class="r-muted">기록 없음</td></tr>';
    return runs.slice(0, 12).map(r => {
      const unsafe = r.test === 'unsafe', bad = unsafe && r.diverged !== false;
      return '<tr data-state="' + (unsafe ? 'reversed' : 'done') + '"><td class="t"><span class="mono">#' + r.no + '</span></td><td>' + testName(r) + (unsafe ? ' <span class="why">끈 채로 · 복사본 · 복구함</span>' : '') + (r.title ? ' <span class="why">' + esc(r.title) + '</span>' : '') + '</td><td class="key">' + esc(r.key) + '</td><td class="r">' + num(r.sent, '') + '</td><td class="r">' + num(r.processed, '') + '</td><td class="r">' + num(r.rejected, '') + '</td><td class="r">' + num(r.coupons, '장') + '</td><td class="r">' + num(r.rows, '줄') + '</td><td>' + (bad ? chip('mismatch', '틀어짐 → 복구') : unsafe ? chip('match', '안 틀어짐 · 복구') : chip('match', '중복 0')) + '</td></tr>';
    }).join('');
  }
  function receiptRows() {
    const recs = S().receipts.slice().sort((a, b) => b.at - a.at).slice(0, 10);
    return recs.map(r => {
      const m = SV.memberOf(r.member);
      const src = r.img ? window.Receipts.image(r.img.split(':')[0], r.img.split(':')[1]).url : r.thumb;
      const sim = S().receipts.filter(p => p.id !== r.id && p.at < r.at).map(p => ({ p, d: window.Receipts.distance(p.hash, r.hash) })).sort((a, b) => a.d - b.d)[0];
      const res = r.state === 'approved' ? chip('done', '적립 ' + UI.fmt(r.points) + ' P') : r.state === 'review' ? chip('hold', '검수 대기') : r.state === 'rejected' ? chip('blocked', '반려') : chip('blocked', r.how === 'approval' ? '막음 · 승인번호' : '막음 · 지문');
      return '<tr data-state="' + (r.state === 'approved' ? 'done' : r.state === 'review' ? 'hold' : 'blocked') + '"><td class="t">' + mdhm(r.at) + '</td><td>' + esc(m ? m.name : '') + '</td><td>' + (src ? '<img class="r-thumb" src="' + src + '" alt="영수증 사진">' : '') + '</td>' +
        '<td>' + (r.ocr ? esc(r.ocr.store) + '<span class="why">승인 <span class="mono">' + esc(r.ocr.approval) + '</span> · ' + W(r.ocr.total) + ' · <span class="num">신뢰도 ' + (r.confidence || 0).toFixed(2) + '</span></span>' : '<span class="why">' + (r.state === 'blocked' ? '판독 전에 막음' : '판독 결과 없음') + '</span>') + '</td>' +
        '<td class="r">' + (sim ? num(sim.d, '') + '<span class="why">' + esc(sim.p.id) + '</span>' : '—') + '</td><td>' + res + '</td></tr>';
    }).join('');
  }
  function callsHtml(target) {
    const calls = S().calls.filter(c => c.target === target).slice().sort((a, b) => b.at - a.at);
    const name = target === 'coupon' ? '쿠폰 공급사(데모)' : 'PG 결제(데모)';
    if (!calls.length) return '<div class="state-box"><span class="big">아직 외부 호출이 없어요</span><p>' + (target === 'coupon' ? '휴대폰에서 교환하면 여기에 3단계가 그려집니다.' : '휴대폰에서 카드가 섞인 후원을 하면 여기에 3단계가 그려집니다.') + ' 마지막 배치 ' + (S().batches.recheck.lastRun ? time(S().batches.recheck.lastRun) : '없음') + '</p></div>';
    const c = calls[0];
    const reached = c.state !== 'requested';
    const sett = c.state === 'done' || c.state === 'failed';
    const byBatch = S().batchLog.find(b => b.items.some(i => i.key === c.key));
    const st = c.state === 'done' ? 'done' : c.state === 'failed' ? 'reversed' : 'hold';
    let h = '<h3 class="f-h3">가장 최근 호출 · <span class="mono">' + esc(c.key) + '</span></h3><ol class="timeline r-tl">' +
      '<li class="tl" data-state="done"><span class="tl-dot" aria-hidden="true">✓</span><div class="tl-body"><div class="tl-head"><b>1 요청 기록</b><span class="tl-time">' + hms(c.at) + '</span></div><p>포인트를 잡아 두고(확인 중) 호출 행을 남김 · ' + P(c.amount) + '</p></div></li>' +
      '<li class="tl" data-state="' + (c.note ? 'hold' : reached ? 'done' : 'hold') + '"><span class="tl-dot" aria-hidden="true">' + (c.note || !reached ? '…' : '✓') + '</span><div class="tl-body"><div class="tl-head"><b>2 외부 호출 · ' + name + '</b>' + (c.calledAt ? '<span class="tl-time">' + hms(c.calledAt) + '</span>' : '') + '<span class="tl-note">시도 ' + num(c.attempts, '회') + '</span></div><p>' + (c.note ? esc(c.note) + (c.noteAt ? ' · ' + hms(c.noteAt) : '') + ' · 포인트는 확인 중으로 잡아 둠' : reached ? '응답 받음' : '보내는 중') + '</p></div></li>';
    if (c.note && byBatch) h += '<li class="tl branch" data-state="' + st + '"><span class="tl-dot" aria-hidden="true">↻</span><div class="tl-body"><div class="tl-head"><b>정기 배치 #' + byBatch.no + ' 재조회</b><span class="tl-time">' + hms(byBatch.at) + '</span></div><p>' + esc(byBatch.items.find(i => i.key === c.key).said) + '</p></div></li>';
    h += '<li class="tl" data-state="' + st + '"><span class="tl-dot" aria-hidden="true">' + (st === 'done' ? '✓' : st === 'reversed' ? '↺' : '…') + '</span><div class="tl-body"><div class="tl-head"><b>3 결과 확정</b>' + (c.settledAt && sett ? '<span class="tl-time">' + hms(c.settledAt) + '</span>' : '') + chip(st, st === 'done' ? '확정' : st === 'reversed' ? '환원' : '확인 중') + '</div><p>' +
      (c.state === 'done' ? (target === 'coupon' ? '쿠폰 번호 <span class="mono">' + esc(c.ref || '') + '</span> · 잡아 둔 행을 확정' : '거래 <span class="mono">' + esc(c.ref || '') + '</span> · 후원 반영, 잡아 둔 포인트 확정') : c.state === 'failed' ? '원 행은 남기고 반대 부호의 환원 행을 바로 아래에 붙임' : '확정하지 않고 기다림 · 정기 배치가 같은 주문번호로 다시 물어봄') + '</p></div></li></ol>';
    const op = S().ops[c.key];
    if (op && op.said && op.said.length) h += '<p class="r-said"><span class="label">휴대폰에 보인 말</span>' + op.said.map(x => '<span>' + time(x.at) + ' 「' + esc(x.text) + '」</span>').join('<span class="sym" aria-hidden="true">→</span>') + '</p>';
    if (calls.length > 1) {
      h += '<div class="table-scroll"><table class="ledger r-calls"><thead><tr><th scope="col">시각</th><th scope="col">멱등 키 = 주문번호</th><th scope="col" class="r">금액</th><th scope="col">단계</th><th scope="col">결과</th></tr></thead><tbody>' +
        calls.slice(0, 8).map(x => { const s2 = x.state === 'done' ? 'done' : x.state === 'failed' ? 'reversed' : 'hold'; return '<tr data-state="' + s2 + '"><td class="t">' + time(x.at) + '</td><td class="key">' + esc(x.key) + '</td><td class="r">' + P(x.amount) + '</td><td><span class="mono">' + x.state + '</span></td><td>' + chip(s2) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }
    return h;
  }
  function batchLogHtml() {
    const log = S().batchLog;
    if (!log.length) return '<li class="r-empty">아직 실행하지 않았어요. 확인 중 ' + num(SV.integrity().pendingCount, '건') + '</li>';
    return log.slice(0, 6).map(b => '<li><span class="mono">#' + b.no + '</span> ' + time(b.at) + ' · ' + esc(b.source) + ' · 고른 ' + num(b.picked, '건') + ' → 확정 ' + num(b.done, '건') + ' · 환원 ' + num(b.reversed, '건') +
      (b.items.length ? '<ul>' + b.items.map(i => '<li><span class="mono">' + esc(i.key) + '</span> ' + esc(i.said) + '</li>').join('') + '</ul>' : ' <span class="r-muted">(확인 중인 건이 없었음)</span>') + '</li>').join('');
  }
  function f5Html() {
    const s = S();
    const adj = s.rows.filter(r => r.kind === 'adjust').slice(-3).reverse();
    const canc = s.payments.filter(p => p.state === 'cancelled');
    const m = SV.monthOf(Date.now());
    const monthSum = s.rows.filter(r => r.state !== 'hold' && SV.monthOf(r.at) === m).reduce((a, r) => a + r.amount, 0);
    let h = '<dl class="counts r-f5">' +
      '<div class="count"><dt>수동 조정</dt><dd>' + num(s.rows.filter(r => r.kind === 'adjust').length, '건') + '</dd></div>' +
      '<div class="count"><dt>결제 취소 (역거래)</dt><dd>' + num(canc.length, '건') + '</dd></div>' +
      '<div class="count"><dt>이번 달 원장 합계</dt><dd>' + P(monthSum) + '</dd></div></dl>';
    if (adj.length) h += '<ul class="r-plain">' + adj.map(r => '<li>' + time(r.at) + ' ' + esc(SV.memberOf(r.member).name) + ' ' + P(r.amount, true) + ' · 사유 「' + esc(r.reason) + '」 · ' + esc(r.actor) + '</li>').join('') + '</ul>';
    if (canc.length) h += '<ul class="r-plain">' + canc.slice(-3).map(p => '<li>' + time(p.cancel.at) + ' 결제 <span class="mono">' + esc(p.id) + '</span> 취소 · 원 행은 그대로 · 포인트 ' + P(p.points.publish + p.points.general) + ' 돌려드림 · 카드 ' + W(p.cancel.refund) + ' 취소</li>').join('') + '</ul>';
    return h;
  }
  function reconRows() {
    const rc = SV.recon();
    const body = rc.lines.map(l => '<tr data-state="' + (l.diff ? 'reversed' : 'done') + '"><td>' + esc(l.name) + '</td><td>' + (l.wallet === 'general' ? '일반' : '출판') + '</td><td class="r">' + num(l.rows, '줄') + '</td><td class="r amt">' + P(l.ledger) + '</td><td class="r">' + P(l.available) + '</td><td class="r">' + P(l.pending) + '</td><td class="r amt">' + P(l.balance) + '</td><td class="r">' + P(l.diff) + '</td><td>' + (l.diff ? chip('mismatch') : chip('match')) + '</td></tr>').join('');
    const t = rc.tot;
    const foot = '<tr><td colspan="2">합계</td><td class="r">' + num(t.rows, '줄') + '</td><td class="r">' + P(t.ledger) + '</td><td class="r">' + P(t.available) + '</td><td class="r">' + P(t.pending) + '</td><td class="r">' + P(t.balance) + '</td><td class="r">' + P(t.diff) + '</td><td>' + (t.diff ? chip('mismatch') : chip('match')) + '</td></tr>';
    return { body, foot };
  }
  function ledgerRows() {
    const rows = S().rows.slice().sort((a, b) => b.at - a.at || b.id - a.id);
    const t = Date.now();
    rows.forEach(r => { if (!st.seen.has(r.id)) { if (st.seen.size) st.newAt[r.id] = t; st.seen.add(r.id); } });
    // 새 줄이 위. 단, 역거래(환원 · 취소)는 원 행 바로 아래에 붙인다
    const revOf = {}; rows.forEach(r => { if (r.reverses) (revOf[r.reverses] = revOf[r.reverses] || []).push(r); });
    const ordered = [];
    rows.forEach(r => { if (r.reverses && rows.some(x => x.id === r.reverses)) return; ordered.push(r); (revOf[r.id] || []).forEach(x => ordered.push(x)); });
    const view = ordered.slice(0, 200);
    // 역거래는 원 행 바로 위(시간순으로는 아래)에 붙어 보이게: 새 것이 위인 목록이라 원 행 위에 둔다
    return view.map(r => {
      const isNew = st.newAt[r.id] && t - st.newAt[r.id] < 6000;
      const m = SV.memberOf(r.member);
      const kind = r.kind === 'earn' ? '적립' : r.kind === 'exchange' ? '교환' : r.kind === 'support' ? '후원' : r.kind === 'adjust' ? '수동 조정' : '환원';
      const stW = r.state === 'hold' ? chip('hold') : r.state === 'reversed' ? chip('reversed') : chip('done');
      return '<tr data-testid="ledger-row" data-key="' + esc(r.key) + '" data-wallet="' + r.wallet + '" data-state="' + r.state + '" data-amount="' + r.amount + '" class="' + (isNew ? 'is-new ' : '') + (r.kind === 'reversal' ? 'is-rev' : '') + '">' +
        '<td class="t" data-label="시각">' + (t - r.at < 864e5 ? time(r.at) : '<span class="mono">' + mdhm(r.at) + '</span>') + (isNew ? '<span class="new-mark">새</span>' : '') + '</td>' +
        '<td data-label="회원 · 지갑">' + esc(m ? m.name : r.member) + ' · ' + (r.wallet === 'general' ? '일반' : '출판') + '</td>' +
        '<td data-label="종류"><span class="kind">' + kind + '</span><span class="why">' + esc(r.memo || '') + (r.reason ? ' · 사유 「' + esc(r.reason) + '」' : '') + (r.actor ? ' · ' + esc(r.actor) : '') + (r.reverses ? ' · 원 행 #' + r.reverses : '') + '</span></td>' +
        '<td class="r amt' + (r.amount > 0 ? ' plus' : '') + '" data-label="금액">' + P(r.amount, true) + '</td>' +
        '<td data-label="상태">' + stW + '</td><td class="key" data-label="멱등 키">' + esc(r.key) + '</td></tr>';
    }).join('');
  }
  function criteriaRows(I) {
    const s = S();
    const c100 = s.runs.find(r => r.mode === 'safe' && r.test === 'concurrent' && r.sent === 100 && r.processed === 1 && r.rejected === 99);
    const recBlk = s.receipts.filter(r => !/^rc-100/.test(r.id) && r.state === 'blocked');
    const pCalls = s.calls.filter(c => c.target === 'payment'), cCalls = s.calls.filter(c => c.target === 'coupon');
    const dupCoupons = (() => { const k = {}; s.coupons.forEach(c => { k[c.key] = (k[c.key] || 0) + 1; }); return Object.values(k).filter(n => n > 1).length; })();
    const line = (f, crit, now) => '<tr><td><b>' + f + '</b></td><td>' + crit + '</td><td>' + now + '</td></tr>';
    return line('포인트', '동시 요청 · 재시도 시험(같은 요청 100회 동시 발송)에서 중복 적립 · 차감 0건, 원장 합계 = 잔액', (c100 ? chip('match', '충족') + ' run #' + c100.no + ' 처리 1 · 거절 99' : '<span class="r-muted">100번 시험 전</span>') + ' · 지금 ' + (I.ok ? '원장 = 잔액' : '원장 ≠ 잔액') + ', 중복 처리 ' + num(I.dupApplied, '건')) +
      line('결제', '승인 · 취소 · 웹훅 유실 시나리오에서 결제 상태와 포인트 · 후원 내역이 일치', pCalls.length ? (pCalls.some(c => c.state === 'calling' || c.state === 'requested') ? chip('hold', '확인 중 남음') : chip('match', '모두 확정')) + ' 결제 호출 ' + num(pCalls.length, '건') : '<span class="r-muted">후원 시험 전</span>') +
      line('쿠폰', '발급 실패 · 지연 시 재조회로 확정, 이중 발급 0건', (cCalls.length ? (cCalls.some(c => c.state === 'calling' || c.state === 'requested') ? chip('hold', '확인 중 남음') : chip('match', '모두 확정')) : '<span class="r-muted">교환 시험 전</span>') + ' · 같은 키로 두 장 나간 쿠폰 ' + num(dupCoupons, '건')) +
      line('영수증 판독', '같은 영수증 재제출 차단, 판독 → 검수 → 승인 / 반려 흐름 완료', recBlk.length ? chip('blocked', '막음 ' + recBlk.length + '장') + ' 지문 ' + num(recBlk.filter(r => r.how === 'fingerprint').length, '장') + ' · 승인번호 ' + num(recBlk.filter(r => r.how === 'approval').length, '장') : '<span class="r-muted">재제출 시험 전</span>') +
      line('백오피스', '정산 엑셀이 원장 합계와 일치', '관리자 → 정산에서 내려받은 파일을 다시 읽어 대조 (발견 5)');
  }
  function rvIntegrity(I) {
    const s = S();
    const last = s.runs.find(r => r.mode === 'safe' && r.test === 'concurrent');
    return '<ol class="rv-list">' +
      '<li><a href="#f1" data-act="jump" data-n="1">발견 1</a> 원장 + 멱등 키 + 유일 제약 + 행 잠금 — ' + (last ? '방금 run #' + last.no + ' 처리 ' + last.processed + ' · 거절 ' + last.rejected : '100번 시험을 눌러 보세요') + ' · 「실제 코드」 spend.sql · ledger.sql</li>' +
      '<li><a href="#f2" data-act="jump" data-n="2">발견 2</a> 이미지 지문 + 승인번호 키 — 막은 영수증 ' + num(s.receipts.filter(r => !/^rc-100/.test(r.id) && r.state === 'blocked').length, '장') + '</li>' +
      '<li><a href="#f3" data-act="jump" data-n="3">발견 3</a> 외부 호출 3단계 + 정기 배치 재조회 — 배치 ' + num(s.batchLog.length, '회') + ' · external-call.sql · handler.ts</li>' +
      '<li><a href="#f4" data-act="jump" data-n="4">발견 4</a> 잡아 둠 → 확정 / 환원 — 환원 ' + num(s.rows.filter(r => r.kind === 'reversal').length, '줄') + '</li>' +
      '<li><a href="#recon" data-act="jump" data-n="recon">대사표</a> 지금 원장 ' + P(I.ledger) + ' ' + (I.ok ? '=' : '≠') + ' 잔액 ' + P(I.balance) + '</li></ol>';
  }
  function tourList() {
    const cur = window.App.tour.step;
    return STEPS.map(s => '<li data-testid="tour-step" data-step="' + s.n + '"' + (cur === s.n ? ' aria-current="step"' : '') + (cur > s.n ? ' data-step-state="done"' : '') + '>' +
      '<span class="dot" aria-hidden="true">' + (cur > s.n ? '✓' : s.n) + '</span><button class="r-tour-btn" type="button" data-act="tour-go" data-n="' + s.n + '"><b>' + esc(s.title) + '</b><span>' + esc(s.sub) + '</span></button></li>').join('');
  }

  function update() {
    if (!st.root) return;
    const I = SV.integrity();
    const $ = id => document.getElementById(id);
    patch($('b-verdict'), verdictHtml(I));
    patch($('b-proof'), proofHtml(I));
    patch($('b-summary'), summaryRows(I));
    patch($('r-tour'), tourList());
    { const d = new Date(), z = n => String(n).padStart(2, '0'); $('r-clock').textContent = d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + hms(d.getTime()); }
    $('f1-nextkey').textContent = st.key;
    patch($('f1-result'), resultHtml());
    patch($('f1-replay'), replayHtml());
    patch($('f1-replay-result'), replayResultHtml());
    patch($('f3-truth'), ['issued', 'failed'].map(v => '<button type="button" data-act="truth" data-v="' + v + '" aria-pressed="' + ((S().toggles.couponTruth || 'issued') === v) + '">' + (v === 'issued' ? '다시 물으면: 발급됨' : '발급 안 됨') + '</button>').join(''));
    patch($('f1-runs'), runsRows());
    patch($('f1-status'), (() => { const r = S().runs.find(x => x.mode === 'safe'); return r ? chip('match', '중복 0건') : ''; })());
    patch($('f2-rows'), receiptRows());
    patch($('f3-calls'), callsHtml('coupon'));
    patch($('f4-calls'), callsHtml('payment'));
    patch($('batch-log'), batchLogHtml());
    patch($('f5-live'), f5Html());
    const rc = reconRows(); patch($('recon-body'), rc.body); patch($('recon-foot'), rc.foot);
    patch($('ledger-body'), ledgerRows());
    $('ledger-count').textContent = '· 전체 ' + S().rows.length + '줄 중 최근 ' + Math.min(200, S().rows.length) + '줄, 새 줄이 위 · 역거래는 원 행 바로 아래';
    patch($('rv-integrity'), rvIntegrity(I));
    patch($('rv-criteria'), criteriaRows(I));
    ['couponDelay', 'pgLost', 'pgFail'].forEach(n => {
      const b = st.root.querySelector('[data-name="' + n + '"]');
      if (b) { b.setAttribute('aria-pressed', String(!!S().toggles[n])); b.querySelector('.state').textContent = S().toggles[n] ? '켜짐' : '꺼짐'; }
    });
    const ff = [3, 4].map(n => { const c = S().calls.filter(x => x.target === (n === 3 ? 'coupon' : 'payment')); const open = c.filter(x => x.state === 'requested' || x.state === 'calling').length; return [n, open ? chip('hold', '확인 중 ' + open + '건') : c.length ? chip('done', '모두 확정') : '']; });
    ff.forEach(([n, h]) => patch($('f' + n + '-status'), h));
    const recs = S().receipts.filter(r => !/^rc-100/.test(r.id) && r.state === 'blocked').length;
    patch($('f2-status'), recs ? chip('blocked', '막음 ' + recs + '장') : '');
    patch($('f5-status'), S().rows.some(r => r.kind === 'adjust') || S().payments.some(p => p.state === 'cancelled') ? chip('match', '역거래로 남음') : '');
    st.root.querySelectorAll('[data-fig-at]').forEach(x => { x.textContent = String(st.phoneAt); });
    if (window.Phone) window.Phone.render();
    window.UI.labelCells(st.root);
    window.App.runhead(I);
  }

  // ── 휴대폰 놓기 ──
  function phoneEl() {
    let el = document.getElementById('phone');
    if (!el) {
      el = document.createElement('figure'); el.className = 'phone-fig'; el.id = 'phone';
      el.innerHTML = '<div class="phone" data-scale="user" data-testid="pane-user" aria-label="사용자 화면"></div><figcaption class="fig-cap"><span class="fig-no" id="fig-no"></span> 사용자 휴대폰 · 실시간 <span class="chip" data-tag="demo">화면은 귀사 프로토타입에 맞춤</span></figcaption>';
      window.Phone.mount(el.querySelector('.phone'), { standalone: false, route: 'wallet' });
      window.Phone.ui.onNav = () => {};
    }
    return el;
  }
  function placePhone(n, route) {
    const el = phoneEl();
    st.phoneAt = n;
    if (st.narrow) { document.getElementById('narrow-user').appendChild(el); }
    else {
      const slot = st.root.querySelector('.fig-slot[data-slot="' + n + '"]');
      if (slot && el.parentNode !== slot) slot.appendChild(el);
      st.root.querySelectorAll('.fig-slot').forEach(s => s.classList.toggle('has-phone', s.contains(el)));
    }
    const no = document.getElementById('fig-no'); if (no) no.textContent = st.narrow ? '' : '그림 ' + n + ' ·';
    if (route && window.Phone.route !== route) window.Phone.go(route);
    st.root.querySelectorAll('[data-fig-at]').forEach(x => { x.textContent = String(n); });
  }

  // ── 좁은 화면: 한 칸 + 전환 ──
  const mq = window.matchMedia('(max-width: 68.74rem)');
  function applyNarrow() {
    st.narrow = mq.matches;
    document.body.classList.toggle('is-narrow', st.narrow);
    const sw = document.getElementById('pane-switch');
    if (sw) sw.hidden = !st.narrow;
    const bench = document.getElementById('pane-bench'), nu = document.getElementById('narrow-user');
    if (st.narrow) {
      bench.hidden = st.pane !== 'bench'; nu.hidden = st.pane !== 'user';
    } else { bench.hidden = false; nu.hidden = true; }
    placePhone(st.phoneAt);
    if (sw) sw.querySelectorAll('button[data-pane]').forEach(b => b.setAttribute('aria-pressed', String(b.getAttribute('data-pane') === st.pane)));
  }
  function setPane(p) {
    if (p === 'admin') { location.hash = '#/admin'; return; }
    st.pane = p; applyNarrow(); window.scrollTo(0, 0);
  }

  // ── 동작 ──
  async function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || !st.root.contains(b)) return;
    if (b.closest('.phone')) return; // 휴대폰 안은 Phone 이 처리
    const act = b.getAttribute('data-act');
    if (act === 'to-review' || act === 'jump') {
      e.preventDefault();
      const n = b.getAttribute('data-n');
      const target = act === 'to-review' ? document.getElementById('review-map') : document.getElementById(/^\d$/.test(n) ? 'f' + n : n);
      if (st.narrow && st.pane !== 'bench') setPane('bench');
      if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (act === 'to-review') target.focus({ preventScroll: true }); }
      return;
    }
    if (act === 'tour-start') { window.App.tour.start(); return; }
    if (act === 'code-jump' || act === 'show-run') {
      st.codeOpen.f1 = true; if (act === 'show-run') st.runlogOpen = true;
      const wrap = st.root.querySelector('[data-act="code"][data-id="f1"]').closest('.r-codewrap');
      wrap.outerHTML = codeArea('f1', ['spend', 'ledger', 'external', 'handler'], runLog());
      const target = act === 'show-run' ? document.getElementById('runlog') : st.root.querySelector('[data-act="code"][data-id="f1"]');
      if (st.narrow && st.pane !== 'bench') setPane('bench');
      if (target) { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); const f = act === 'show-run' ? target.querySelector('summary') : target; if (f) f.focus({ preventScroll: true }); }
      return;
    }
    if (act === 'treset') { window.App.resetDemo('시험 초기화 · 예시 데이터로 되돌렸어요 (김하늘 일반 150,000 P)'); return; }
    if (act === 'truth') { await SV.setTruth(b.getAttribute('data-v')); placePhone(3, 'shop'); return; }
    if (act === 'replay') {
      if (st.running) return;
      st.running = true;
      try { await busy(b, '100건 다시 보내는 중', () => SV.testReplay({ key: b.getAttribute('data-key') })); } finally { st.running = false; update(); }
      return;
    }
    if (act === 'tour-go') { window.App.tour.go(+b.getAttribute('data-n')); return; }
    if (act === 'bring') { const n = +b.getAttribute('data-n'); placePhone(n, FIG[n]); return; }
    if (act === 'code') {
      const id = b.getAttribute('data-id');
      st.codeOpen[id] = !st.codeOpen[id];
      const wrap = b.closest('.r-codewrap');
      const kinds = { f1: ['spend', 'ledger', 'external', 'handler'], f2: ['ledger', 'spend'], f3: ['external', 'handler'], f4: ['external'], f5: ['ledger'] }[id];
      if (id === 'f1' && !st.codeOpen.f1) st.runlogOpen = false;
      wrap.outerHTML = codeArea(id, kinds, id === 'f1' ? runLog() : '');
      const nb = st.root.querySelector('[data-act="code"][data-id="' + id + '"]'); if (nb) nb.focus();
      return;
    }
    if (act === 'copy' || act === 'copy-code') {
      const text = act === 'copy' ? b.getAttribute('data-text') : window.CODE_FILES[b.getAttribute('data-code')].text;
      try { await navigator.clipboard.writeText(text); toast('복사했어요'); } catch (err) { toast('복사하지 못했어요. 직접 골라 복사해 주세요.'); }
      return;
    }
    if (act === 'toggle') {
      const name = b.getAttribute('data-name');
      const on = !S().toggles[name];
      b.setAttribute('aria-pressed', String(on)); b.querySelector('.state').textContent = on ? '켜짐' : '꺼짐';
      await SV.setToggle(name, on);
      placePhone(name === 'couponDelay' ? 3 : 4, name === 'couponDelay' ? 'shop' : 'support/p1');
      toast((name === 'couponDelay' ? '공급사 응답 지연' : name === 'pgLost' ? '결제 응답 유실' : '결제 실패') + ' ' + (S().toggles[name] ? '켜짐' : '꺼짐') + ' · 그림 ' + (name === 'couponDelay' ? 3 : 4) + '의 휴대폰에서 ' + (name === 'couponDelay' ? '교환' : '후원') + '해 보세요');
      return;
    }
    if (act === 'batch') { await busy(b, '재조회 중', () => SV.runBatch('시험대')); return; }
    if (['t100', 'tnew', 'tdouble', 'tunsafe'].includes(act)) {
      if (st.running) return;
      st.running = true;
      if (act !== 'tnew') st.readyKey = null;
      if (!st.narrow) placePhone(1, 'wallet');
      const label = { t100: '100건 보내는 중', tnew: '새 키 만드는 중', tdouble: '두 번 보내는 중', tunsafe: '끈 채로 보내는 중' }[act];
      try {
        await busy(b, label, async () => {
          if (act === 't100') await SV.testConcurrent({ key: st.key, n: 100 });
          if (act === 'tnew') { st.key = SV.newKey('ex'); st.readyKey = st.key; }
          if (act === 'tdouble') await SV.testConcurrent({ key: SV.newKey('ex'), n: 2 });
          if (act === 'tunsafe') await SV.testUnsafe({ key: SV.newKey('ex') });
        });
      } finally { st.running = false; update(); }
    }
  }

  function mount(root) {
    SV.loginNow();
    st.root = root;
    root.innerHTML = skeleton();
    root.addEventListener('click', onClick);
    st.seen = new Set(SV.state.rows.map(r => r.id));
    const sw = document.getElementById('pane-switch');
    if (sw && !sw.__wired) { sw.addEventListener('click', e => { const b = e.target.closest('button[data-pane]'); if (b) setPane(b.getAttribute('data-pane')); }); sw.__wired = true; }
    mq.onchange = applyNarrow;
    applyNarrow();
    update();
  }
  function unmount() { if (st.root) st.root.removeEventListener('click', onClick); st.root = null; mq.onchange = null; document.body.classList.remove('is-narrow'); const sw = document.getElementById('pane-switch'); if (sw) sw.hidden = true; }

  function showStep(s) {
    if (!st.root) return;
    if (s.admin) { location.hash = '#/admin/members'; return; }
    if (st.narrow) setPane(s.n === 1 ? 'bench' : 'user');
    placePhone(s.n, s.phone);
    if (s.n === 1 && !st.codeOpen.f1) { /* 1장면: 코드를 펼쳐 보이도록 안내만 (누르는 것은 대표) */ }
    const f = document.getElementById(s.n === 1 ? 'hero' : 'f' + s.n);
    if (f && (!st.narrow || st.pane === 'bench')) { if (s.n === 1) window.scrollTo({ top: 0, behavior: 'smooth' }); else f.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    st.root.querySelectorAll('.finding').forEach(x => x.classList.toggle('is-current', x.id === 'f' + s.n));
  }

  window.Bench = { mount, unmount, update, STEPS, showStep, placePhone, get narrow() { return st.narrow; }, get pane() { return st.pane; } };
})();
