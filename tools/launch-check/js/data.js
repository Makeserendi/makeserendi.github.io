/* 점검표의 사실 데이터: 출처(부록 B) · 카드(부록 A) · 코드 검사 규칙 이름(부록 C).
   문장 안의 **굵게** 와 `고정폭` 은 app.js 가 글자 노드로 바꾼다(innerHTML 을 쓰지 않는다).
   이 파일에는 키 모양 문자열을 두지 않는다. 예시 키는 scan.js 가 실행할 때 이어 붙여 만든다. */
(function () {
  'use strict';

  var CHECKED = '2026-12-04';

  // 부록 B. 출처 37개. links: [문서 이름, 주소]
  var SOURCES = [
    ['S1', 'Supabase RLS 기본값', [['Supabase 문서 · Hardening the Data API', 'https://supabase.com/docs/guides/api/hardening-data-api']]],
    ['S2', 'Security Advisor 경고 (lint 0013)', [['Supabase 문서 · Database Advisors', 'https://supabase.com/docs/guides/database/database-advisors?lint=0013_rls_disabled_in_public']]],
    ['S3', 'RLS를 켜면 규칙 전까지 공개 키로 못 읽음', [['Supabase 문서 · Database Advisors (해결 방법)', 'https://supabase.com/docs/guides/database/database-advisors?lint=0013_rls_disabled_in_public']]],
    ['S4', 'Supabase 키', [['Supabase 문서 · API keys', 'https://supabase.com/docs/guides/api/api-keys']]],
    ['S5', 'Supabase 백업', [['Supabase 문서 · Database Backups', 'https://supabase.com/docs/guides/platform/backups']]],
    ['S6', 'Vercel Hobby 요금제', [['Vercel 약관 · Terms of Service', 'https://vercel.com/legal/terms'], ['Vercel 문서 · Hobby Plan', 'https://vercel.com/docs/plans/hobby']]],
    ['S7', 'OpenAI 키 다루기', [['OpenAI 도움말 · Best Practices for API Key Safety', 'https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety']]],
    ['S8', 'Vite 환경변수', [['Vite 문서 · Env Variables and Modes', 'https://vite.dev/guide/env-and-mode']]],
    ['S9', 'OpenAI SDK 브라우저 사용', [['openai-node README', 'https://github.com/openai/openai-node']]],
    ['S10', 'Anthropic SDK 브라우저 사용', [['anthropic-sdk-typescript README', 'https://github.com/anthropics/anthropic-sdk-typescript']]],
    ['S11', 'Stripe 키', [['Stripe 문서 · API keys', 'https://docs.stripe.com/keys'], ['Stripe 문서 · Webhooks', 'https://docs.stripe.com/webhooks']]],
    ['S12', '토스페이먼츠 키', [['토스페이먼츠 문서 · API 키', 'https://docs.tosspayments.com/reference/using-api/api-keys']]],
    ['S13', 'Next.js 환경변수', [['Next.js 문서 · Environment Variables', 'https://nextjs.org/docs/app/guides/environment-variables']]],
    ['S14', 'Firebase API 키', [['Firebase 문서 · API keys', 'https://firebase.google.com/docs/projects/api-keys']]],
    ['S15', '토스페이먼츠 결제 금액 검증', [['토스페이먼츠 문서 · 결제위젯 연동', 'https://docs.tosspayments.com/guides/v2/payment-widget/integration']]],
    ['S16', '토스페이먼츠 웹훅', [['토스페이먼츠 문서 · 웹훅 이벤트', 'https://docs.tosspayments.com/reference/using-api/webhook-events']]],
    ['S17', 'Supabase 기본 메일', [['Supabase 문서 · Custom SMTP', 'https://supabase.com/docs/guides/auth/auth-smtp']]],
    ['S18', 'Supabase 운영 전환', [['Supabase 문서 · Production Checklist', 'https://supabase.com/docs/guides/deployment/going-into-prod']]],
    ['S19', 'Stripe 웹훅', [['Stripe 문서 · Webhooks', 'https://docs.stripe.com/webhooks']]],
    ['S20', 'Vercel 기본 주소', [['Vercel 문서 · Generated URLs', 'https://vercel.com/docs/deployments/generated-urls']]],
    ['S21', 'Lovable 기본 주소', [['Lovable 문서 · Publish', 'https://docs.lovable.dev/features/publish']]],
    ['S22', 'Firebase Hosting 기본 주소', [['Firebase 문서 · Hosting 시작하기', 'https://firebase.google.com/docs/hosting/quickstart']]],
    ['S23', '통신판매업 신고 (정부24)', [['정부24 · 통신판매업 신고', 'https://www.gov.kr/portal/service/serviceInfo/460000000089']]],
    ['S24', '통신판매업 신고 면제 기준 (원문 확인)', [['국가법령정보센터 · 통신판매업 신고 면제 기준에 대한 고시', 'https://www.law.go.kr/행정규칙/통신판매업신고면제기준에대한고시'], ['고시 본문', 'https://www.law.go.kr/LSW/admRulInfoR.do?admRulSeq=2100000210384']]],
    ['S25', '사업자정보 공개 (정부24)', [['정부24 · 통신판매사업자 정보 공개', 'https://www.gov.kr/portal/service/serviceInfo/113000000007']]],
    ['S26', '카드사 심사 (토스페이먼츠 블로그, 2026-10-06)', [['토스페이먼츠 블로그 · 카드사 심사 안내', 'https://www.tosspayments.com/blog/articles/53711']]],
    ['S27', '개인정보처리방침 (원문 확인)', [['국가법령정보센터 · 개인정보 보호법 제30조', 'https://www.law.go.kr/법령/개인정보보호법/제30조'], ['국가법령정보센터 · 개인정보 보호법 시행령 제31조', 'https://www.law.go.kr/법령/개인정보보호법시행령/제31조']]],
    ['S28', '광고성 정보 규정 (방송미디어통신위원회)', [['방송미디어통신위원회 · 광고성 정보 전송 규정', 'https://www.kmcc.go.kr/user.do?page=A04100207&dc=K04100207']]],
    ['S29', '(광고) 표시 · 명시사항 (별표 6 원문 확인)', [['국가법령정보센터 · 정보통신망법 시행령 제61조', 'https://www.law.go.kr/법령/정보통신망이용촉진및정보보호등에관한법률시행령/제61조'], ['시행령 별표 6 (PDF)', 'https://www.law.go.kr/LSW/flDownload.do?gubun=&flSeq=169802551&bylClsCd=110201'], ['KISA · 불법스팸 방지 안내서', 'https://www.kisa.or.kr/401/form?postSeq=3608']]],
    ['S30', 'CORS', [['MDN · CORS', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS']]],
    ['S31', 'KISA 보도자료 (2026-03-04)', [['KISA 보도자료 · 광고성 정보 전송 안내', 'https://www.kisa.or.kr/402/form?postSeq=2577']]],
    ['S32', 'Gmail 발신자 요건', [['Google Workspace 도움말 · 이메일 발신자 가이드라인', 'https://support.google.com/a/answer/81126']]],
    ['S33', 'Firebase 열린 규칙', [['Firebase 문서 · Insecure rules', 'https://firebase.google.com/docs/rules/insecure-rules']]],
    ['S34', 'Firestore 테스트 모드', [['Firebase 문서 · Firestore 시작하기', 'https://firebase.google.com/docs/firestore/quickstart'], ['Firebase 문서 · 보안 규칙 시작하기', 'https://firebase.google.com/docs/firestore/security/get-started']]],
    ['S35', 'Lovable 보안 점검', [['Lovable 문서 · Security', 'https://docs.lovable.dev/features/security']]],
    ['S36', 'Firebase 출시 체크리스트', [['Firebase 지원 · Launch checklist', 'https://firebase.google.com/support/guides/launch-checklist']]],
    ['S37', '서비스 계정 키', [['Google Cloud 문서 · 서비스 계정 키 관리', 'https://docs.cloud.google.com/iam/docs/best-practices-for-managing-service-account-keys']]]
  ].map(function (r) { return { id: r[0], topic: r[1], links: r[2] }; });

  var SOURCE_BY_ID = {};
  SOURCES.forEach(function (s) { SOURCE_BY_ID[s.id] = s; });

  var GROUPS = [
    { id: 'now', n: '①', title: '지금 막을 것' },
    { id: 'before-pay', n: '②', title: '결제·판매 시작 전' },
    { id: 'ops', n: '③', title: '운영하며 챙길 것' }
  ];

  /* 카드 14장 (부록 A). show(q) 는 PLAN §4-2 표 그대로.
     q = { tools: [...], pay: 'none|toss|stripe|other', sell: 'yes|no', urlHint: 'vercel|lovable|firebase|null' } */
  function has(q, t) { return q.tools.indexOf(t) !== -1; }
  function paying(q) { return !!q.pay && q.pay !== 'none'; }

  var CARDS = [
    {
      id: 'DATA-SB', group: 'now', mode: 'direct',
      show: function (q) { return has(q, 'supabase') || has(q, 'lovable') || has(q, 'unknown'); },
      title: 'Supabase 표가 누구에게나 열려 있지 않나',
      why: 'RLS(누가 어떤 줄을 볼지 정하는 규칙)가 꺼진 표는 프로젝트 주소만 알면 누구나 읽고 고치고 지울 수 있어요.',
      unknownNote: '이 서비스를 쓰는지부터: 코드 검사에서 `supabase.co`가 보이면 쓰는 거예요.',
      steps: function (q) {
        var s = [];
        if (has(q, 'lovable')) s.push('Lovable이라면 먼저 프로젝트 **More → Security**에서 치명 항목을 봐요. Lovable 자동 점검은 기본으로 출시를 막지 않아요.');
        s.push('**Supabase 대시보드**에서 프로젝트를 열어요.');
        s.push('**Security Advisor**를 열어요.');
        s.push('**"Table publicly accessible"** 경고가 있으면 「문제 있음」이에요.');
        return s;
      },
      hint: 'Supabase 대시보드 → Security Advisor에서 "Table publicly accessible" 경고를 보세요.',
      meaning: ['프로젝트 주소만 알면 누구나 그 표를 읽고 고치고 지울 수 있어요.', 'SQL로 만든 표는 RLS를 직접 켜야 해요.'],
      fix: '표마다 규칙을 먼저 정하고 RLS를 켜요. 켜기만 하면 규칙을 만들기 전까지 공개 키로 못 읽어 화면이 비어 보일 수 있어요.',
      sources: function (q) { return has(q, 'lovable') ? ['S2', 'S1', 'S3', 'S35'] : ['S2', 'S1', 'S3']; }
    },
    {
      id: 'DATA-FB', group: 'now', mode: 'direct',
      show: function (q) { return has(q, 'firebase') || has(q, 'unknown'); },
      title: 'Firebase 규칙이 모두에게 열려 있지 않나',
      why: '모두에게 열린 규칙이면 프로젝트 ID를 짐작한 누구나 데이터를 훔치고 고치고 지울 수 있어요.',
      unknownNote: '이 서비스를 쓰는지부터: 코드 검사에서 `firebaseapp.com`이 보이면 쓰는 거예요.',
      steps: function () {
        return [
          '**Firebase 콘솔**에서 **Firestore**(또는 **Realtime Database**)를 열어요.',
          '**Rules** 탭을 열어요. 화면 경로는 Firestore 문서 기준이에요.',
          '`allow read, write: if true`가 있으면 「문제 있음」이에요. 콘솔에서 "데이터가 안전하지 않다"는 알림을 받았어도 「문제 있음」이에요.'
        ];
      },
      hint: 'Firebase 콘솔 → Firestore(또는 Realtime Database) → Rules 탭을 보세요.',
      meaning: ['프로젝트 ID를 짐작한 누구나 데이터를 훔치고 고치고 지울 수 있어요.', '테스트 모드 규칙은 "누구나 읽고 덮어쓸 수 있는" 규칙이에요.'],
      fix: '배포 전에 규칙을 바꾸라는 것이 문서의 안내예요. 출시 체크리스트는 App Check 적용도 권해요.',
      sources: function () { return ['S33', 'S34', 'S36']; }
    },
    {
      id: 'KEY-SECRET', group: 'now', mode: 'direct', scanLink: true,
      show: function () { return true; },
      title: '비밀 키가 브라우저 코드에 들어 있지 않나',
      why: '비밀 키(서버에만 두는 열쇠)가 화면 코드에 있으면, 브라우저에서 막혀도 다른 도구로는 그대로 쓸 수 있어요. 공개 키(화면 코드에 있어도 되는 열쇠)는 괜찮아요.',
      steps: function () {
        return [
          '이 페이지의 **코드 검사**에서 빨강이 나오면 「문제 있음」이에요.',
          '**Vercel·Lovable 등의 환경변수 설정 화면**을 열어요.',
          '`VITE_` 또는 `NEXT_PUBLIC_`으로 시작하는 이름에 **SECRET · SERVICE · PRIVATE**가 들어 있으면 「문제 있음」이에요. 이 접두어가 붙은 값은 빌드할 때 브라우저로 가는 코드에 박혀요.'
        ];
      },
      hint: '코드 검사에서 빨강이 나오는지, 환경변수 이름이 VITE_ · NEXT_PUBLIC_ + SECRET · SERVICE · PRIVATE인지 보세요.',
      meaning: [
        'Supabase secret 키는 모든 RLS를 건너뛰어요. 브라우저에서 쓰면 401이 나지만 다른 도구로는 그대로 쓸 수 있어요. Stripe secret 키는 모든 API 권한을 가져요. 토스페이먼츠 시크릿 키는 클라이언트 코드에 두면 안 돼요.',
        'Vite 문서: "`VITE_*` 변수에는 API 키 같은 민감한 정보를 넣지 말 것". 보여도 되는 키는 Supabase publishable·anon, Stripe `pk_`, 토스 `ck`·`gck`, Firebase API 키예요.'
      ],
      fix: '그 키를 교체하고(Supabase·Stripe 문서 모두 교체를 안내해요), 키를 쓰는 일을 서버(서버 함수)로 옮겨요.',
      sources: function () { return ['S4', 'S8', 'S13', 'S11', 'S12', 'S14']; }
    },
    {
      id: 'KEY-AI', group: 'now', mode: 'direct', scanLink: true,
      gate: '앱에 AI 기능(ChatGPT·Claude·Gemini 등)이 있나요?',
      show: function () { return true; },
      title: 'AI 기능의 키가 브라우저에 있지 않나',
      why: 'AI 키가 드러나면 예상 못 한 요금이 나올 수 있어요.',
      steps: function () {
        return [
          '**코드 검사**에서 `dangerouslyAllowBrowser`가 보이면 「문제 있음」이에요. OpenAI·Anthropic 공식 SDK는 브라우저 사용을 기본으로 막고, 이 옵션을 켜면 비밀 키가 드러난다고 적어 두었어요.',
          '브라우저 코드에 **AI API 주소**가 보이면(노랑) 개발자에게 확인해요.',
          'OpenAI를 쓴다면 **사용 한도**를 정하고 **하드 적용**(한도에 닿으면 요청 차단)을 켰는지 봐요. 알림만으로는 요청이 멈추지 않아요.'
        ];
      },
      hint: '코드 검사에서 dangerouslyAllowBrowser가 보이는지, OpenAI 사용 한도의 하드 적용이 켜졌는지 보세요.',
      meaning: ['키가 노출되면 예상 못 한 요금이 나올 수 있어요.', 'Gemini Developer API 키는 코드나 설정 파일에 절대 넣지 말라고 Firebase 문서가 써요.'],
      fix: '요청은 내 서버를 거치게 하고, 의심되면 키를 교체해요(새 키 적용을 확인한 뒤 옛 키 폐기).',
      sources: function () { return ['S9', 'S10', 'S7', 'S14']; }
    },
    {
      id: 'PLAN-VERCEL', group: 'before-pay', mode: 'direct',
      show: function (q) { return has(q, 'vercel') || q.urlHint === 'vercel'; },
      title: 'Vercel 무료(Hobby) 요금제로 돈 받는 서비스를 돌리고 있지 않나',
      why: 'Vercel 약관은 Hobby 요금제를 개인 또는 비상업 용도로만 쓰라고 해요.',
      steps: function () {
        return [
          '**Vercel 대시보드 → Settings → Billing**을 열어요.',
          '플랜 이름을 봐요. **Hobby**인데 결제·광고·판매가 있으면 「모르겠음」을 골라 확인할 항목으로 남겨요.'
        ];
      },
      hint: 'Vercel 대시보드 → Settings → Billing에서 플랜 이름을 보세요.',
      meaning: ['Vercel 약관 4조는 "Hobby 요금제는 개인 또는 비상업 용도로만" 쓰라고 해요.', '"상업"의 정의는 약관에 없어요. 이 도구는 판정하지 않아요.'],
      fix: 'Vercel에 문의하거나 Pro를 검토해요.',
      sources: function () { return ['S6']; }
    },
    {
      id: 'PAY-AMOUNT', group: 'before-pay', mode: 'ask',
      show: paying,
      title: '결제 금액을 서버에서 확인하나',
      why: '결제 화면이 보낸 금액을 그대로 믿으면 안 돼요. 토스페이먼츠는 승인 전에 서버에서 금액을 비교하라고 해요.',
      ask: '결제 승인 API를 서버에서 부르나요? 결제 요청 전에 orderId와 금액을 서버에 저장하고, 승인 전에 돌아온 금액과 같은지 비교하나요? 시크릿 키는 서버에만 있나요? 각각 예/아니오와 코드 위치를 알려 주세요.',
      meaning: ['토스페이먼츠는 이 비교로 "클라이언트에서 결제 금액을 조작하는 행위"를 막으라고 하고, 금액이 다르면 결제를 취소하고 구매자에게 알리라고 해요.', '승인은 서버에서 하고, 시크릿 키는 밖에 노출하지 않아요.'],
      fix: '문서 순서대로 저장 → 비교 → 서버 승인.',
      sources: function () { return ['S15', 'S12']; }
    },
    {
      id: 'PAY-WEBHOOK', group: 'before-pay', mode: 'ask',
      show: paying,
      title: '결제 알림(웹훅)을 검증하고 한 번만 처리하나',
      why: '웹훅(결제사가 우리 서버로 보내는 "결제됐어요" 알림)은 같은 것이 두 번 올 수 있고, 검증하지 않으면 가짜를 진짜로 받을 수 있어요.',
      ask: '결제 웹훅을 받을 때 서명을 검증하나요? 같은 이벤트가 두 번 와도 한 번만 처리하나요(이벤트 ID 기록)? 각각 예/아니오와 코드 위치를 알려 주세요.',
      stripeSteps: [
        '**테스트 환경**에서 **Workbench → Webhooks**를 열어요.',
        '지난 이벤트 하나를 **Resend**(다시 보내기)해요.',
        '주문·지급이 두 번 생기면 「문제 있음」이에요.'
      ],
      meaning: ['검증이 없으면 누군가 가짜 이벤트로 주문 처리·권한 부여를 일으킬 수 있어요. 같은 이벤트는 두 번 이상 올 수 있어요.', '토스페이먼츠는 재시도·재전송에도 같은 `eventId`로 중복을 거르고, 서명 헤더로 진짜인지 검증하라고 해요.'],
      fix: '서명 검증 + 처리한 이벤트 ID 기록.',
      sources: function () { return ['S19', 'S16']; }
    },
    {
      id: 'PAY-PG', group: 'before-pay', mode: 'direct',
      show: function (q) { return q.pay === 'toss' || q.pay === 'other'; },
      title: '카드사 심사에 필요한 것이 사이트에 보이나',
      why: 'PG 카드사 심사는 사이트에 사업자 정보·통신판매업 신고번호·환불 정책 등이 보여야 해요.',
      steps: function () {
        return [
          '**내 사이트 하단**과 **상품 화면**을 열어요.',
          '아래 목록에서 하나라도 없으면 「문제 있음」이에요.',
          '회원만 살 수 있으면 **테스트 계정**이나 결제 경로 파일을 준비해요.'
        ];
      },
      list: [
        '사업자등록번호',
        '상호·사업장 주소·대표자 이름이 사업자등록증과 같음',
        '고객센터 연락처와 이메일',
        '통신판매업 신고번호(간이과세자·비영리·공공기관은 예외)',
        '지금 살 수 있는 상품 1개 이상',
        '상품 금액과 실제 결제 금액이 같음',
        '배송 안내와 환불 정책'
      ],
      hint: '내 사이트 하단과 상품 화면을 열어 사업자 정보·신고번호·환불 정책이 보이는지 보세요.',
      meaning: ['토스페이먼츠 안내 기준이고, 심사는 계약 완료 후 최대 10~14영업일이에요.', '다른 PG는 그 회사 안내를 확인하세요.'],
      fix: '위 항목을 하단·상품 화면에 채우고, 심사 기간을 출시 일정에 넣어요.',
      sources: function () { return ['S26']; }
    },
    {
      id: 'LAW-TONGPAN', group: 'before-pay', mode: 'direct', law: true,
      show: function (q) { return q.sell === 'yes'; },
      title: '통신판매업 신고와 사이트 표시',
      why: '사이트 첫 화면 등에 사업자 신원정보와 통신판매업 신고번호가 보여야 하는지 확인할 곳을 알려 드려요. 이 도구는 신고 대상인지 판정하지 않아요.',
      steps: function () {
        return [
          '**내 사이트 첫 화면**에 사업자 신원정보와 **통신판매업 신고번호**, 신고기관이 보이나 봐요.',
          '신고했는지는 **공정거래위원회 사이트**에서 사업자번호로 조회할 수 있어요.'
        ];
      },
      hint: '내 사이트 첫 화면에 사업자 신원정보와 통신판매업 신고번호가 보이는지 보세요.',
      meaning: [
        '통신판매업 신고는 관할 시·군·구청이나 정부24로 해요. 선지급식이면 구매안전서비스 이용 확인증이 필요해요.',
        '「통신판매업 신고 면제 기준에 대한 고시」(공정거래위원회고시 제2022-4호, 2022. 4. 5. 시행, 현행) 제2조 ①: "직전년도 동안 통신판매의 거래횟수가 50회 미만인 경우" 또는 "「부가가치세법」 제2조제4호의 간이과세자인 경우" 통신판매업자는 "통신판매업 신고를 아니할 수 있다". ② "청약철회 등의 경우에는 제1항의 통신판매의 거래횟수에 산입하지 아니한다." 금액(규모) 기준은 고시에 없어요. 이 도구는 면제 여부를 판정하지 않아요.'
      ],
      fix: '관할 시·군·구청 또는 정부24에서 확인해요. PG 심사에는 신고번호가 필요해요.',
      sources: function () { return ['S25', 'S23', 'S24', 'S26']; }
    },
    {
      id: 'LAW-PRIVACY', group: 'before-pay', mode: 'direct', law: true,
      gate: '가입·이메일·전화번호 등 개인정보를 받나요?',
      show: function () { return true; },
      title: '개인정보처리방침이 사이트에 계속 걸려 있나',
      why: '개인정보 보호법은 개인정보처리자가 처리방침을 정해 홈페이지에 계속 게재하도록 해요. 해당하는지는 아래 정의로 확인하세요.',
      steps: function () {
        return [
          '**내 사이트 하단**을 봐요.',
          '**"개인정보처리방침"** 링크가 있고 눌렀을 때 열리면 「괜찮음」, 없거나 안 열리면 「문제 있음」이에요.'
        ];
      },
      hint: '내 사이트 하단에 "개인정보처리방침" 링크가 있고 열리는지 보세요.',
      meaning: [
        '누가: "개인정보처리자", 곧 "업무를 목적으로 개인정보파일을 운용하기 위하여 스스로 또는 다른 사람을 통하여 개인정보를 처리하는 공공기관, 법인, 단체 및 개인 등"(법 제2조 제5호).',
        '법 제30조 ① 개인정보처리자는 처리방침을 "정하여야 한다". ② "정보주체가 쉽게 확인할 수 있도록 대통령령으로 정하는 방법에 따라 공개하여야 한다". 시행령 제31조 ②: "개인정보처리자의 인터넷 홈페이지에 지속적으로 게재하여야 한다". "개인정보 처리방침을 정하지 아니하거나 이를 공개하지 아니한 자"는 1천만원 이하 과태료예요(법 제75조 제4항 제8호).'
      ],
      list: [
        '처리 목적',
        '처리 및 보유 기간',
        '처리하는 개인정보의 항목',
        '파기절차 및 파기방법',
        '정보주체와 법정대리인의 권리·의무 및 행사방법',
        '개인정보 보호책임자의 성명 또는 담당 부서의 명칭과 전화번호 등 연락처',
        '안전성 확보 조치',
        '해당될 때만: 제3자 제공, 처리 위탁, 쿠키 등 "개인정보를 자동으로 수집하는 장치의 설치·운영 및 그 거부", 국외 이전(근거와 법 제28조의8 ② 사항), 민감정보 공개 가능성, 가명정보 처리'
      ],
      listTitle: '들어가야 할 것 (법 제30조 ① 각 호 · 시행령 제31조 ①)',
      listInMeaning: true,
      fix: '개인정보보호위원회 작성지침(법 제30조 ④ "작성지침을 정하여 … 준수를 권장할 수 있다")을 참고해 작성·게시해요.',
      sources: function () { return ['S27']; }
    },
    {
      id: 'PLAN-SB-FREE', group: 'ops', mode: 'direct',
      show: function (q) { return has(q, 'supabase'); },
      title: 'Supabase 무료 요금제의 일시정지와 백업',
      why: 'Free 프로젝트는 일일 자동 백업이 없고, 7일 동안 활동이 적으면 일시정지될 수 있어요.',
      steps: function () {
        return [
          '**Supabase 대시보드 → Database → Backups**를 열어요.',
          '일일 백업이 보이는지, 요금제가 **Free**인지 봐요. Free이고 일일 백업이 안 보이면 「문제 있음」을 골라 고치는 방향을 보세요.'
        ];
      },
      hint: 'Supabase 대시보드 → Database → Backups에서 일일 백업과 요금제를 보세요.',
      meaning: ['일일 자동 백업은 Pro·Team·Enterprise 프로젝트만이에요. Free 프로젝트는 백업을 내려받을 수 없어서, 정기적으로 데이터를 내보내 두라고 해요.', '7일 동안 활동이 적은 Free 프로젝트는 일시정지될 수 있어요.'],
      fix: '돈 받는 서비스라면 Pro를 검토해요(일시정지 안 함 보장). 아니면 정기적으로 내보내 둬요.',
      sources: function () { return ['S5', 'S18']; }
    },
    {
      id: 'MAIL-SB', group: 'ops', mode: 'direct',
      gate: '이메일로 가입·로그인하나요?',
      show: function (q) { return has(q, 'supabase'); },
      title: '가입 인증 메일이 실제 손님에게 가나',
      why: '직접 SMTP(메일 보내는 서버)를 연결하지 않으면 Supabase는 팀원이 아닌 주소로 메일을 보내지 않아요.',
      steps: function () {
        return [
          '**팀원이 아닌 메일 주소**로 내 서비스에 가입해 봐요.',
          '인증 메일이 안 오면 「문제 있음」이에요.'
        ];
      },
      hint: '팀원이 아닌 메일 주소로 가입해 인증 메일이 오는지 보세요.',
      meaning: ['직접 SMTP를 설정하지 않으면 Supabase Auth는 프로젝트 팀원이 아닌 주소로 메일을 보내지 않고, 시간당 2통 한도이며, 운영용이 아니에요.'],
      fix: '메일 발송 서비스를 SMTP로 연결해요.',
      sources: function () { return ['S17']; }
    },
    {
      id: 'MSG-AD', group: 'ops', mode: 'direct', law: true,
      gate: '광고(할인·쿠폰·이벤트 안내 포함)를 문자·카톡·메일·앱 알림으로 보내나요?',
      show: function () { return true; },
      title: '광고 문자·카톡·메일·앱 알림 규칙',
      why: '광고성 정보는 사전 동의, 보내는 시간, 표시 방법에 규칙이 있어요(정보통신망법 제50조).',
      steps: function () {
        return [
          '**최근 보낸 광고 하나**를 열어요.',
          '아래 7가지 중 하나라도 아니면 「문제 있음」이에요.'
        ];
      },
      list: [
        '받는 사람의 사전 동의를 받았나',
        '오후 9시~다음 날 오전 8시에 보내면 별도 동의를 받았나(이메일 제외)',
        '수신거부·동의 철회를 무료로 할 수 있나',
        '2년마다 수신 동의를 확인하나',
        '메시지에 시행령 별표 6의 명시사항이 있나. 이메일: "제목이 시작되는 부분에 (광고)", 본문에 "전송자의 명칭·전자우편주소·전화번호 및 주소"와 수신거부·수신동의 철회 안내문 및 간편하게 선택하는 기술적 조치(안내문과 조치는 "한글과 영문으로"). 문자·카톡·앱 알림 등(별표의 "그 밖의 전자적 전송매체", 음성 외 형태): "광고성 정보가 시작되는 부분에 (광고), 전송자의 명칭과 전화번호 또는 주소", "정보가 끝나는 부분에" 수신거부·동의 철회용 전화번호 등 방식과 이용 때 "수신자가 비용을 부담하지 않는다는 것". 공통: (광고) 표시에 "빈칸·부호·문자 등을 삽입하거나 표시방법을 조작"하지 않고, 수신거부 때 연락처 외 정보를 요구하지 않음',
        '동의 문구가 "혜택 알림"·"정보제공"처럼 광고가 아닌 것처럼 보이지 않나',
        '앱 알림 광고에서 바로 수신 거부 화면으로 갈 수 있나'
      ],
      hint: '최근 보낸 광고 하나를 열어 (광고) 표시·전송자 정보·수신거부 방법을 보세요.',
      meaning: ['정보통신망법 제50조. 사전 동의 없는 광고 전송은 과태료 1회 750만 원, 2회 1,500만 원, 3회 3,000만 원이에요(제76조 제1항).', '쿠폰·적립금 소멸 안내도 일방적으로 보내면 광고성 정보로 봐요.'],
      fix: 'KISA 안내서 기준으로 동의 문구·메시지 틀을 고쳐요.',
      sources: function () { return ['S28', 'S29', 'S31']; }
    },
    {
      id: 'MAIL-AUTH', group: 'ops', mode: 'ask',
      gate: '고객에게 메일을 보내나요?',
      show: function () { return true; },
      title: '보내는 메일이 Gmail 받은편지함에 들어가나',
      why: 'Gmail은 모든 발신자에게 SPF 또는 DKIM(보내는 도메인이 진짜인지 밝히는 설정)을 요구해요.',
      ask: '우리 발신 도메인에 SPF 또는 DKIM이 설정돼 있나요? 하루 5,000통 넘게 Gmail로 보내나요? 그렇다면 SPF·DKIM·DMARC와 광고 메일 원클릭 수신거부가 있나요?',
      meaning: ['Gmail은 모든 발신자에게 SPF 또는 DKIM을, 하루 5,000통 넘게 보내는 발신자에게 SPF·DKIM·DMARC와 원클릭 수신거부를 요구해요.'],
      fix: '발송 서비스에서 도메인 인증을 설정해요.',
      sources: function () { return ['S32']; }
    }
  ];

  // 부록 C. 코드 검사 규칙의 화면 문장. 찾는 모양은 scan.js.
  var RULE_TEXT = {
    'sb-secret': { name: 'Supabase secret 키', meaning: '모든 RLS(누가 어떤 줄을 볼지 정하는 규칙)를 건너뛰는 키예요. 브라우저에 두면 안 돼요.', todo: '그 키를 교체하고, 키를 쓰는 일을 서버(서버 함수)로 옮겨요.', sources: ['S4'], card: 'KEY-SECRET' },
    'sb-jwt-service': { name: 'Supabase 옛 secret(service_role) 키', meaning: '가운데 부분을 풀어 보니 role이 service_role이에요. Supabase 문서의 옛 secret 키로, 브라우저에 두면 안 돼요.', todo: '그 키를 교체하고, 키를 쓰는 일을 서버(서버 함수)로 옮겨요.', sources: ['S4'], card: 'KEY-SECRET' },
    'stripe-secret-live': { name: 'Stripe 실제 비밀 키', meaning: 'Stripe 문서는 공개 키(pk_)만 노출해도 된다고 해요. secret 키는 모든 API 권한을 가져요.', todo: '그 키를 교체하고, 키를 쓰는 일을 서버로 옮겨요.', sources: ['S11'], card: 'KEY-SECRET' },
    'stripe-whsec': { name: 'Stripe 웹훅 서명 비밀', meaning: '웹훅(결제사가 우리 서버로 보내는 "결제됐어요" 알림)이 진짜인지 확인할 때 쓰는 서버용 값이에요. Stripe 문서는 공개 키만 노출해도 된다고 해요.', todo: '그 값을 교체하고, 서버에만 둬요.', sources: ['S11', 'S19'], card: 'KEY-SECRET' },
    'toss-secret-live': { name: '토스페이먼츠 실제 시크릿 키', meaning: '토스페이먼츠 문서: "시크릿 키는 외부에 노출되면 안 돼요. GitHub, 클라이언트 코드 등…"', todo: '그 키를 교체하고, 키를 쓰는 일을 서버로 옮겨요.', sources: ['S12'], card: 'KEY-SECRET' },
    'private-key': { name: '개인 키 · 서비스 계정 키', meaning: 'Google Cloud 문서는 클라이언트 쪽 앱에 서비스 계정을 쓰지 말라고 하고, 유출된 키로 환경에 들어올 수 있다고 써요.', todo: '그 키를 폐기·교체하고, 브라우저 코드에서 빼요.', sources: ['S37'], card: 'KEY-SECRET' },
    'ai-browser': { name: 'AI SDK를 브라우저에서 키로 직접 사용', meaning: 'OpenAI·Anthropic 공식 SDK는 비밀 키가 드러나지 않게 브라우저 사용을 기본으로 막아요. 이 옵션은 그 막음을 푼 흔적이에요.', todo: '요청이 내 서버를 거치게 하고, 그 키를 교체해요(새 키 적용을 확인한 뒤 옛 키 폐기).', sources: ['S9', 'S10', 'S7'], card: 'KEY-AI' },
    'stripe-secret-test': { name: 'Stripe 테스트 비밀 키', meaning: '테스트 키라 실제 돈이 오가지는 않아요. 그래도 비밀 키는 브라우저 코드에서 빼요.', todo: '브라우저 코드에서 빼고, 서버로 옮겨요.', sources: ['S11'], card: 'KEY-SECRET' },
    'toss-secret-test': { name: '토스페이먼츠 테스트 시크릿 키', meaning: '테스트 키라 실제 돈이 오가지는 않아요. 시크릿 키는 클라이언트 코드에 두지 않아요.', todo: '브라우저 코드에서 빼고, 서버로 옮겨요.', sources: ['S12'], card: 'KEY-SECRET' },
    'ai-endpoint': { name: '브라우저 코드가 AI API를 직접 부르는 흔적', meaning: 'OpenAI는 키를 브라우저에 두지 말라고 해요. 이 주소와 함께 키가 들어 있는지 개발자에게 확인하세요.', todo: '요청이 내 서버를 거치는지 확인해요.', sources: ['S7', 'S14'], card: 'KEY-AI' },
    'generic-sk': { name: '비밀 키일 수 있는 모양', meaning: '`sk-`로 시작하는 긴 값이에요. 어느 서비스 키인지는 몰라요.', todo: '개발자에게 무슨 키인지 물어보고, 비밀 키라면 빼고 교체해요.', sources: [], card: 'KEY-SECRET' },
    'sb-public': { name: 'Supabase 공개 키 — 보여도 됨', meaning: '화면 코드에 있어도 되는 키예요. 대신 표마다 RLS가 켜져 있는지가 중요해요.', todo: 'DATA-SB 카드에서 RLS를 확인해요.', sources: ['S4'], card: 'DATA-SB' },
    'stripe-public': { name: 'Stripe 공개 키 — 보여도 됨', meaning: 'Stripe 문서: 공개 키만 노출해도 돼요.', todo: '할 일 없음.', sources: ['S11'] },
    'toss-client': { name: '토스페이먼츠 클라이언트 키 — 보여도 됨', meaning: '결제 화면에서 쓰는 키예요.', todo: '할 일 없음.', sources: ['S12'] },
    'uses-supabase': { name: 'Supabase를 씀', meaning: '코드에 Supabase 프로젝트 주소가 있어요.', todo: 'DATA-SB 카드에서 RLS를 확인해요.', sources: ['S2'], card: 'DATA-SB' },
    'uses-firebase': { name: 'Firebase를 씀', meaning: '코드에 Firebase 주소가 있어요.', todo: 'DATA-FB 카드에서 규칙을 확인해요.', sources: ['S22', 'S33'], card: 'DATA-FB' }
  };

  var LEVEL_TEXT = {
    red: { word: '빨강 · 바로 빼고 교체', icon: 'i-problem' },
    yellow: { word: '노랑 · 확인 필요', icon: 'i-warn' },
    blue: { word: '파랑 · 보여도 되는 키 · 쓰는 서비스', icon: 'i-info' }
  };

  window.LC_DATA = {
    CHECKED: CHECKED,
    SOURCES: SOURCES,
    SOURCE_BY_ID: SOURCE_BY_ID,
    GROUPS: GROUPS,
    CARDS: CARDS,
    RULE_TEXT: RULE_TEXT,
    LEVEL_TEXT: LEVEL_TEXT,
    MAKER_URL: 'https://makeserendi.github.io/',
    STORE_KEY: 'launch-check:v2'
  };
})();
