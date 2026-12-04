/* 코드 검사 엔진 (부록 C). 브라우저 안에서 정규식만 돌린다. 요청 · 저장 · Worker 없음.
   찾은 값은 앞 8자 + 길이만 밖으로 내보낸다. 전체 값은 이 함수 안에서만 잠깐 쓴다.
   예시 코드의 가짜 키는 buildDemo() 가 실행할 때 조각을 이어 붙여 만든다. */
(function () {
  'use strict';

  var LONG = 20; // 앞머리 뒤 최소 길이. 공개 SDK 파일의 안내 문구(앞머리만 있음)를 피한다.

  // 규칙 순서 = 화면 순서(빨강 → 노랑 → 파랑)
  var RULES = [
    { id: 'sb-secret', level: 'red', re: /sb_secret_[A-Za-z0-9_-]{20,}/g, secret: true },
    { id: 'stripe-secret-live', level: 'red', re: /(?<![A-Za-z0-9_])[sr]k_live_[A-Za-z0-9]{20,}/g, secret: true },
    { id: 'stripe-whsec', level: 'red', re: /whsec_[A-Za-z0-9+/=]{20,}/g, secret: true },
    { id: 'toss-secret-live', level: 'red', re: /(?<![A-Za-z0-9])live_g?sk_[A-Za-z0-9]{16,}/g, secret: true },
    { id: 'private-key', level: 'red', re: /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----(?:\\[rn]|\s)*[A-Za-z0-9+/=]{40,}/g, secret: true },
    { id: 'ai-browser', level: 'red', re: /dangerouslyAllowBrowser["']?\s*:\s*(?:true|!0)\b/g, secret: false,
      // OpenAI·Anthropic SDK 의 오류 안내문 안 예시("e.g., new OpenAI({ apiKey, dangerouslyAllowBrowser: true })")는 건너뛴다.
      skip: function (text, i) { var before = text.slice(Math.max(0, i - 60), i); return /e\.g\.,/.test(before) || /new (?:OpenAI|Anthropic)\(\{ apiKey, $/.test(before); } },
    { id: 'stripe-secret-test', level: 'yellow', re: /(?<![A-Za-z0-9_])[sr]k_test_[A-Za-z0-9]{20,}/g, secret: true },
    { id: 'toss-secret-test', level: 'yellow', re: /(?<![A-Za-z0-9])test_g?sk_[A-Za-z0-9]{16,}/g, secret: true },
    { id: 'ai-endpoint', level: 'yellow', re: /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/g, secret: false },
    { id: 'generic-sk', level: 'yellow', re: /(?<![A-Za-z0-9_-])sk-[A-Za-z0-9_-]{20,}/g, secret: true },
    { id: 'sb-public', level: 'blue', re: /sb_publishable_[A-Za-z0-9_-]{16,}/g, secret: true },
    { id: 'stripe-public', level: 'blue', re: /(?<![A-Za-z0-9_])pk_(?:live|test)_[A-Za-z0-9]{20,}/g, secret: true },
    { id: 'toss-client', level: 'blue', re: /(?<![A-Za-z0-9])(?:live|test)_g?ck_[A-Za-z0-9]{16,}/g, secret: true },
    { id: 'uses-supabase', level: 'blue', re: /(?<![A-Za-z0-9-])[a-z0-9]{20}\.supabase\.co(?![A-Za-z0-9-])/g, secret: true },
    { id: 'uses-firebase', level: 'blue', re: /[a-z0-9-]+\.firebaseapp\.com|[a-z0-9-]+\.firebaseio\.com|firestore\.googleapis\.com/g, secret: false }
  ];
  var JWT_RE = /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g;
  var LEVEL_ORDER = { red: 0, yellow: 1, blue: 2 };

  function mask(v) { return v.slice(0, 8) + '…'; }

  function lineStarts(text) {
    var a = [0];
    for (var i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) a.push(i + 1);
    return a;
  }
  function lineOf(starts, idx) {
    var lo = 0, hi = starts.length - 1;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (starts[mid] <= idx) lo = mid; else hi = mid - 1; }
    return lo + 1;
  }

  function b64urlDecode(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    try {
      var bin = atob(s);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch (e) { return null; }
  }
  function jwtRole(token) {
    var mid = token.split('.')[1];
    var json = mid && b64urlDecode(mid);
    if (!json) return null;
    try { var o = JSON.parse(json); return typeof o.role === 'string' ? o.role : null; } catch (e) { return null; }
  }

  /* 글자 하나(파일 하나)를 검사한다. 돌려주는 항목에는 전체 값이 없다.
     add(key, finding) 로 같은 값은 한 항목으로 묶는다. */
  function scanText(text, fileName, add) {
    var starts = null;
    function where(i) { if (!starts) starts = lineStarts(text); return lineOf(starts, i); }
    RULES.forEach(function (r) {
      r.re.lastIndex = 0;
      var m, guard = 0;
      while ((m = r.re.exec(text)) && guard++ < 500) {
        if (r.skip && r.skip(text, m.index)) continue;
        var v = m[0];
        add(r.id + '|' + v, {
          rule: r.id, level: r.level,
          shown: r.secret ? mask(v) : v.slice(0, 40),
          masked: r.secret, length: v.length,
          file: fileName, line: where(m.index)
        });
      }
    });
    // JWT: 가운데 부분만 풀어 role 을 본다(서명 검증 · 외부 조회 없음)
    JWT_RE.lastIndex = 0;
    var j, g2 = 0;
    while ((j = JWT_RE.exec(text)) && g2++ < 500) {
      var role = jwtRole(j[0]);
      if (role === 'service_role' || role === 'anon') {
        add('jwt|' + j[0], {
          rule: role === 'service_role' ? 'sb-jwt-service' : 'sb-public',
          level: role === 'service_role' ? 'red' : 'blue',
          shown: mask(j[0]), masked: true, length: j[0].length,
          file: fileName, line: where(j.index), role: role
        });
      }
    }
    // 서비스 계정 JSON: "private_key" 와 "client_email" 이 함께 있으면
    if (/"private_key"\s*:/.test(text) && /"client_email"\s*:/.test(text)) {
      var k = text.search(/"private_key"\s*:/);
      var val = (text.slice(k).match(/"private_key"\s*:\s*"([^"]{0,4000})"/) || [])[1];
      if (val && val.length >= 40 && val.indexOf('-----BEGIN') === -1) { // PEM 이면 위 규칙이 이미 잡았다
        add('pkjson|' + val, { rule: 'private-key', level: 'red', shown: mask(val), masked: true, length: val.length, file: fileName, line: where(k) });
      }
    }
  }

  /* 여러 파일을 조각내 검사한다(화면 스레드에서 파일마다 쉬어 감).
     files: [{ name, text }], onProgress(i, n). 돌려주는 값: Promise<findings[]> */
  function scanFiles(files, onProgress) {
    var map = new Map();
    function add(key, f) {
      var cur = map.get(key);
      if (cur) { cur.more += 1; return; }
      f.more = 0; map.set(key, f);
    }
    var i = 0;
    return new Promise(function (resolve) {
      function step() {
        if (i >= files.length) {
          var out = Array.from(map.values());
          out.sort(function (a, b) { return LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || RULES_INDEX[a.rule] - RULES_INDEX[b.rule]; });
          map.clear();
          resolve(out);
          return;
        }
        if (onProgress) onProgress(i + 1, files.length);
        scanText(files[i].text, files[i].name, add);
        i += 1;
        setTimeout(step, 0);
      }
      setTimeout(step, 0);
    });
  }
  var RULES_INDEX = { 'sb-jwt-service': 0.5 };
  RULES.forEach(function (r, n) { RULES_INDEX[r.id] = n; });

  /* 붙여 넣은 HTML 에서 <script src> 주소만 뽑는다. 내용은 받아 오지 않는다. */
  function scriptSrcs(html) {
    var out = [];
    var re = /<script\b[^>]*?\bsrc\s*=\s*["']?([^"'\s>]+)/gi, m;
    while ((m = re.exec(html)) && out.length < 100) { if (out.indexOf(m[1]) === -1) out.push(m[1]); }
    return out;
  }
  function pageBase(html) {
    var m = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i) || html.match(/<meta\b[^>]*property=["']og:url["'][^>]*content=["']([^"']+)/i);
    return m ? m[1] : null;
  }

  /* 예시 코드: 키 모양 문자열이 이 파일에 통째로 있지 않도록 조각을 이어 붙인다. */
  function buildDemo() {
    function tail(seed, n) {
      var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', s = '', x = seed;
      for (var i = 0; i < n; i++) { x = (x * 1103515245 + 12345) % 2147483648; s += abc[x % abc.length]; }
      return 'EXAMPLE' + s;
    }
    function b64u(o) { return btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
    function jwt(role) { return [b64u({ alg: 'HS256', typ: 'JWT' }), b64u({ iss: 'supabase', ref: 'exampleprojectref00', role: role, iat: 1700000000 }), tail(role.length, 28)].join('.'); }
    var u = '_';
    var keys = {
      sbSecret: 'sb' + u + 'secret' + u + tail(1, 32),
      sbPub: 'sb' + u + 'publishable' + u + tail(2, 28),
      service: jwt('service' + u + 'role'),
      anon: jwt('anon'),
      skLive: 'sk' + u + 'live' + u + tail(3, 30),
      skTest: 'sk' + u + 'test' + u + tail(4, 30),
      pkLive: 'pk' + u + 'live' + u + tail(5, 30),
      whsec: 'whsec' + u + tail(6, 32),
      tossLive: 'live' + u + 'gsk' + u + tail(7, 24),
      tossTest: 'test' + u + 'sk' + u + tail(8, 24),
      tossCk: 'test' + u + 'gck' + u + tail(9, 24),
      genericSk: 'sk' + '-' + 'proj' + '-' + tail(10, 40),
      pem: '-----BEGIN ' + 'PRIVATE KEY-----\\n' + tail(11, 60) + '\\n' + tail(12, 60) + '\\n-----END ' + 'PRIVATE KEY-----\\n'
    };
    var proj = 'exampleprojectref00' + 'x';
    var html = [
      '<!doctype html>',
      '<html><head>',
      '  <title>my-app</title>',
      '  <script type="module" src="/assets/index-4f2a.js"></' + 'script>',
      '  <script src="/assets/vendor-91c0.js"></' + 'script>',
      '</head><body><div id="root"></div></body></html>'
    ].join('\n');
    var js = [
      '// 예시 코드입니다. 아래 키는 모두 가짜입니다.',
      'const supabaseUrl = "https://' + proj + '.supabase.co";',
      'const supabaseKey = "' + keys.anon + '";',
      'const supabasePublishable = "' + keys.sbPub + '";',
      'const SUPABASE_SECRET = "' + keys.sbSecret + '";',
      'const SERVICE_ROLE_KEY = "' + keys.service + '";',
      'const stripe = Stripe("' + keys.pkLive + '");',
      'const STRIPE_SECRET = "' + keys.skLive + '";',
      'const STRIPE_TEST_SECRET = "' + keys.skTest + '";',
      'const WEBHOOK_SECRET = "' + keys.whsec + '";',
      'const tossClientKey = "' + keys.tossCk + '";',
      'const TOSS_SECRET = "' + keys.tossLive + '";',
      'const TOSS_TEST_SECRET = "' + keys.tossTest + '";',
      'const openai = new OpenAI({ apiKey: import.meta.env.VITE_OPENAI_KEY, dangerouslyAllowBrowser' + ': true });',
      'fetch("https://api.openai.com/v1/chat/completions");',
      'const AI_KEY = "' + keys.genericSk + '";',
      'const firebaseConfig = { authDomain: "example-app.firebaseapp.com" };',
      'const serviceAccount = { "client_email": "bot@example.iam.gserviceaccount.com", "private_key": "' + keys.pem + '" };',
      '//# sourceMappingURL=index-4f2a.js.map'
    ].join('\n');
    return [{ name: '예시 index.html', text: html }, { name: 'index-4f2a.js', text: js }];
  }

  window.LC_SCAN = { scanFiles: scanFiles, scriptSrcs: scriptSrcs, pageBase: pageBase, buildDemo: buildDemo, LONG: LONG };
})();
