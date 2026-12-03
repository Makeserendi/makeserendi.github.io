/* 학부모 화면 #/a/<코드>… — 3단계 주문(교재 고르기 → 주문서 → 결제) + 하단 고정 합계 띠, 주문 완료, 주문 상세, 주문 내역·찾기 */
(function () {
  'use strict';
  var App = window.App, S = App.store, U = App.ui, esc = U.esc, won = U.won;
  var LEVELS = ['초', '중', '고'];
  var ui = null, uiKey = null, timerId = null;

  function freshUi() {
    return { level: null, course: null, detail: null, form: { student: '', phone: '', receive: 'academy', addr: '', agree: false }, errors: {}, triedSubmit: false,
      method: 'card', paying: false, lookup: { name: '', phone: '', code: '', sent: null, sentAt: 0, sentTo: '', error: '', results: null, fieldErr: {} },
      feedback: { score: null, text: '' } };
  }
  function cartKey(code) { return S.PREFIX + 'cart:' + code; }
  function getCart(code) { try { return JSON.parse(localStorage.getItem(cartKey(code)) || '[]'); } catch (e) { return []; } }
  function setCart(code, c) { localStorage.setItem(cartKey(code), JSON.stringify(c)); }
  function draftKey(code) { return S.PREFIX + 'draft:' + code; }

  function resolveAcademy(code, q) {
    var a = S.academy(code);
    if (a) return a;
    var v = S.virtualAcademy(code, q);
    if (!v) return null;
    S.update(function (s) { if (!s.academies.some(function (x) { return x.code === code; })) s.academies.push(v); });
    return S.academy(code);
  }
  function coursesOf(a, level) { return a.courses.filter(function (c) { return c.level === level; }); }
  function courseOf(a, id) { for (var i = 0; i < a.courses.length; i++) if (a.courses[i].id === id) return a.courses[i]; return null; }
  function cartLines(a) {
    return getCart(a.code).map(function (l) { var b = S.book(l.book), c = courseOf(a, l.course); return b ? { book: b, course: c, courseId: l.course, courseName: c ? c.name : l.courseName || '', qty: l.qty } : null; }).filter(Boolean);
  }
  function totals(a, receive) {
    var lines = cartLines(a), count = 0, sub = 0;
    lines.forEach(function (l) { count += l.qty; sub += l.book.sale * l.qty; });
    var ship = receive === 'home' ? 3000 : 0;
    return { lines: lines, count: count, sub: sub, ship: ship, total: sub + ship };
  }
  function addToCart(a, bookId, courseId) {
    var c = getCart(a.code), hit = c.filter(function (l) { return l.book === bookId && l.course === courseId; })[0];
    if (hit) hit.qty += 1; else c.push({ book: bookId, course: courseId, courseName: (courseOf(a, courseId) || {}).name || '', qty: 1 });
    setCart(a.code, c);
  }

  // ── 머리 · 단계 · 맨 아래 ──
  function head(a, opts) {
    return '<header class="shop-head">' +
      '<div class="head-row"><span class="stamp">✓ 학원 지정 교재</span>' +
      (opts && opts.noOrders ? '' : '<a class="btn btn-secondary btn-sm" href="#/a/' + esc(a.code) + '/orders">주문 내역</a>') + '</div>' +
      '<h1 class="who" data-testid="shop-academy-name" tabindex="-1">' + esc(a.name) + '</h1>' +
      '<div data-testid="shop-designated-note" class="designated"><p class="what">' + esc(a.name) + '이 지정한 교재 주문 페이지</p>' +
      '<p class="seller">판매: ' + esc(App.SELLER) + (a.area ? ' · <span class="area">' + esc(a.area) + '</span>' : '') + '</p></div>' +
      '</header>';
  }
  function steps(now) {
    var names = ['교재 고르기', '주문서', '결제'];
    return '<ol class="steps" aria-label="주문 단계">' + names.map(function (n, i) {
      var st = i + 1 < now ? 'done' : i + 1 === now ? 'now' : '';
      return '<li class="' + st + '"' + (st === 'now' ? ' aria-current="step"' : '') + '><span class="steps-n num">' + (st === 'done' ? '✓' : i + 1) + '</span>' + n + '</li>';
    }).join('') + '</ol>';
  }
  function footer() {
    return '<footer class="shop-footer" data-testid="shop-footer">' +
      '<p class="seller-name">판매자: ' + esc(App.SELLER) + '</p>' +
      '<p class="biz">대표 가상인 · 사업자등록번호 000-00-00000(가상) · 통신판매업 신고 제0000-가상-0000호 · 고객센터 0000-0000(가상)</p>' +
      '<p class="biz">결제·배송·환불은 판매자인 총판이 책임집니다. 학원은 주문 링크만 전달합니다.</p>' +
      '<nav class="links" aria-label="판매자 정보와 약관"><a href="#" data-act="placeholder" data-what="판매자 정보">판매자 정보</a><a href="#" data-act="placeholder" data-what="이용약관">이용약관</a>' +
      '<a href="#" data-act="placeholder" data-what="개인정보처리방침">개인정보처리방침</a><a href="#" data-act="placeholder" data-what="환불 규정">환불 규정</a></nav></footer>';
  }

  // ── 1단계: 교재 고르기 ──
  function viewBooks(a) {
    if (!ui.level) { for (var i = 0; i < LEVELS.length; i++) if (coursesOf(a, LEVELS[i]).length) { ui.level = LEVELS[i]; break; } }
    var cs = ui.level ? coursesOf(a, ui.level) : [];
    if (cs.length === 1) ui.course = cs[0].id;
    if (ui.course && !cs.some(function (c) { return c.id === ui.course; })) ui.course = null;
    var course = ui.course ? courseOf(a, ui.course) : null;
    var cart = getCart(a.code), t = totals(a, 'academy');
    var h = head(a) + steps(1) +
      '<section class="pick" aria-labelledby="h-level"><h2 class="pick-h" id="h-level">학년</h2>' +
      '<div class="seg" role="tablist">' + LEVELS.map(function (l) {
        var n = coursesOf(a, l).length;
        return '<button type="button" role="tab" data-testid="shop-level" data-level="' + l + '" data-act="level" aria-selected="' + (ui.level === l) + '"' + (n ? '' : ' disabled') + '>' + l + '등' + (n ? '' : '<span class="sr-only"> (강좌 없음)</span>') + '</button>';
      }).join('') + '</div></section>';
    if (!a.courses.length) {
      h += '<div class="state"><span class="ico" aria-hidden="true">?</span><b>아직 지정된 교재가 없어요</b><p>총판이 교재를 지정하면 이 화면에 나옵니다.</p></div>';
    } else {
      h += '<section class="pick" aria-labelledby="h-course"><h2 class="pick-h" id="h-course">강좌 <small>' + (cs.length === 1 ? '이 학년 강좌는 하나라 골라 두었어요' : '수강 중인 반을 고르세요') + '</small></h2>' +
        '<div class="course-list">' + cs.map(function (c) {
          var inCart = cart.filter(function (l) { return l.course === c.id; }).reduce(function (s, l) { return s + l.qty; }, 0);
          return '<button type="button" class="chip-btn course" data-testid="shop-course" data-course="' + esc(c.id) + '" data-act="course" aria-pressed="' + (ui.course === c.id) + '">' +
            '<b>' + esc(c.name) + '</b><small>' + esc(c.time) + ' · 교재 ' + c.books.length + '권' + (inCart ? ' · ' + inCart + '권 담음' : '') + '</small></button>';
        }).join('') + '</div></section>';
      if (course) {
        var books = course.books.map(S.book).filter(Boolean);
        var avail = books.filter(function (b) { return b.stock !== 'out'; });
        h += '<section class="books" aria-labelledby="h-books"><div class="books-head"><h2 class="pick-h" id="h-books">' + esc(course.name) + ' 지정 교재 <span class="num">' + books.length + '권</span></h2>' +
          '<p class="hint">선생님이 이 반에 정한 교재만 보입니다.</p></div>' +
          '<button type="button" class="btn btn-secondary btn-major btn-strong" data-testid="book-add-all" data-act="add-all"' + (avail.length ? '' : ' disabled') + (avail.length < books.length ? ' aria-describedby="add-all-note"' : '') + '>이 강좌 교재 모두 담기 <span class="num">' + avail.length + '권 · ' + won(avail.reduce(function (s, b) { return s + b.sale; }, 0)) + '</span></button>' +
          (avail.length < books.length ? '<p class="hint" id="add-all-note">품절 교재는 빼고 담아요.</p>' : '') +
          '<ul class="book-list">' + books.map(function (b) {
            var inCart = cart.filter(function (l) { return l.book === b.id && l.course === course.id; }).reduce(function (s, l) { return s + l.qty; }, 0);
            var out = b.stock === 'out';
            return '<li class="book' + (out ? ' is-soldout' : '') + '" data-testid="shop-book-item" data-book="' + b.id + '">' +
              U.cover(b, ' data-testid="book-detail-open" data-act="detail" data-book="' + b.id + '" aria-label="' + esc(b.title) + ' 자세히 보기"') +
              '<div class="book-main"><p class="book-title">' + esc(b.title) + '</p><p class="book-meta">' + esc(b.publisher) + ' · ' + esc(b.subject) + '</p>' + U.priceBlock(b) + '</div>' +
              '<div class="book-actions">' + U.stockChip(b) +
              '<span class="book-btns"><button type="button" class="btn btn-ghost" data-act="detail" data-book="' + b.id + '">자세히</button>' +
              '<button type="button" class="btn btn-secondary" data-testid="book-add" data-act="add" data-book="' + b.id + '"' + (out ? ' disabled' : '') + '>' + (out ? '품절' : inCart ? '✓ ' + inCart + '권 · 더 담기' : '담기') + '</button></span></div></li>';
          }).join('') + '</ul></section>';
      } else {
        h += '<p class="pick-empty">강좌를 고르면 그 반 지정 교재만 나옵니다.</p>';
      }
    }
    h += bar('<span class="sum"><small>' + (t.count ? '담은 교재 <b class="num">' + t.count + '</b>권' : '아직 담은 교재가 없어요') + '</small><b class="num">' + won(t.sub) + '</b></span>',
      '<button type="button" class="btn btn-bar" data-testid="cart-open" data-act="cart"' + (t.count ? '' : ' disabled') + '>주문서 쓰기</button>');
    if (ui.detail) h += detailSheet(a, S.book(ui.detail));
    return h;
  }
  function bar(left, right) { return '<div class="cartbar" data-surface="dark">' + left + right + '</div>'; }
  function detailSheet(a, b) {
    if (!b) return '';
    var uses = a.courses.filter(function (c) { return c.books.indexOf(b.id) >= 0; }).map(function (c) { return c.name; });
    var out = b.stock === 'out';
    return '<div class="pop" role="dialog" aria-modal="true" aria-labelledby="bd-title"><div class="pop-scrim" data-act="detail-close"></div>' +
      '<div class="pop-body" data-testid="book-detail"><div class="pop-top"><span class="stamp">교재 상세</span><button type="button" class="btn btn-ghost" data-act="detail-close" data-k="detail-close">닫기</button></div>' +
      '<div class="detail-hero">' + U.cover(b, ' tabindex="-1" aria-hidden="true"') + '<div><h2 class="detail-title" id="bd-title">' + esc(b.title) + '</h2><p class="book-meta">출판사 ' + esc(b.publisher) + '</p></div></div>' +
      '<dl class="facts"><div><dt>판매가</dt><dd>' + U.priceBlock(b) + '</dd></div><div><dt>정가</dt><dd class="num">' + won(b.list) + '</dd></div>' +
      '<div><dt>재고</dt><dd>' + U.stockChip(b) + '</dd></div><div><dt>쓰는 강좌</dt><dd>' + esc(uses.join(', ') || '없음') + '</dd></div>' +
      (b.isbn ? '<div><dt>ISBN</dt><dd class="num">' + esc(b.isbn) + '</dd></div>' : '') + '</dl>' +
      '<p class="detail-intro">' + esc(b.intro) + '</p>' +
      '<button type="button" class="btn btn-primary btn-major" data-testid="book-detail-add" data-act="add" data-book="' + b.id + '" data-close="1"' + (out || !ui.course ? ' disabled' : '') + '>' + (out ? '품절이라 담을 수 없어요' : '담기') + '</button></div></div>';
  }

  // ── 2단계: 장바구니 + 주문서 ──
  function validate(f) {
    var e = {};
    if (!f.student.trim()) e.student = '학생 이름을 적어 주세요.';
    if (!U.validPhone(f.phone)) e.phone = f.phone.trim() ? '휴대폰 번호 형식이 아니에요. 010으로 시작하는 11자리를 적어 주세요.' : '보호자 연락처를 적어 주세요.';
    if (f.receive === 'home' && f.addr.trim().length < 5) e.addr = '받을 주소를 적어 주세요.';
    if (!f.agree) e.agree = '확인 체크가 있어야 결제할 수 있어요.';
    return e;
  }
  function err(k) { var m = ui.triedSubmit && ui.errors[k]; return m ? '<p class="err" id="err-' + k + '">' + esc(m) + '</p>' : ''; }
  function viewCart(a) {
    var f = ui.form, t = totals(a, f.receive);
    var h = head(a) + steps(2);
    h += '<section class="block-s" aria-labelledby="h-cart"><div class="sec-head"><h2 id="h-cart" tabindex="-1">담은 교재 <span class="num">' + t.count + '권</span></h2><a class="btn btn-ghost" href="#/a/' + esc(a.code) + '">교재 더 고르기</a></div>';
    if (!t.lines.length) {
      h += '<div class="state"><span class="ico" aria-hidden="true">0</span><b>담은 교재가 없어요</b><p>강좌를 고르고 교재를 담아 주세요.</p><a class="btn btn-secondary" href="#/a/' + esc(a.code) + '">교재 고르러 가기</a></div></section>';
      return h + footer();
    }
    h += '<ul class="cart-list">' + t.lines.map(function (l) {
      var k = l.book.id + '|' + l.courseId;
      return '<li class="cart-item" data-testid="cart-item" data-book="' + l.book.id + '"><div class="ci-main"><span class="tag" data-testid="cart-item-course">' + esc(l.courseName) + '</span>' +
        '<p class="book-title">' + esc(l.book.title) + '</p><p class="book-meta num">' + won(l.book.sale) + ' × ' + l.qty + ' = <b>' + won(l.book.sale * l.qty) + '</b></p></div>' +
        '<div class="ci-ctl"><div class="stepper"><button type="button" data-testid="cart-dec" data-act="dec" data-line="' + esc(k) + '" aria-label="' + esc(l.book.title) + ' 한 권 빼기"' + (l.qty <= 1 ? ' disabled' : '') + '>−</button>' +
        '<output class="num" aria-live="polite">' + l.qty + '</output><button type="button" data-testid="cart-inc" data-act="inc" data-line="' + esc(k) + '" aria-label="' + esc(l.book.title) + ' 한 권 더">+</button></div>' +
        '<button type="button" class="btn btn-ghost" data-testid="cart-remove" data-act="remove" data-line="' + esc(k) + '">빼기</button></div></li>';
    }).join('') + '</ul></section>';
    h += '<section class="block-s form" aria-labelledby="h-who"><h2 id="h-who">받는 학생과 연락처</h2>' +
      '<div class="field"><label for="f-student">학생 이름 <span class="req">필수</span></label><p class="hint" id="h-student">학원에서 교재를 나눠 줄 때 쓰는 이름이에요.</p>' +
      '<input class="input' + (ui.triedSubmit && ui.errors.student ? ' is-error' : '') + '" id="f-student" data-k="student" data-testid="order-student" autocomplete="name" value="' + esc(f.student) + '" aria-describedby="h-student' + (ui.triedSubmit && ui.errors.student ? ' err-student' : '') + '" aria-invalid="' + !!(ui.triedSubmit && ui.errors.student) + '">' + err('student') + '</div>' +
      '<div class="field"><label for="f-phone">보호자 연락처 <span class="req">필수</span></label><p class="hint" id="h-phone">이 번호로 주문 확인 문자를 보내요.</p>' +
      '<input class="input num' + (ui.triedSubmit && ui.errors.phone ? ' is-error' : '') + '" id="f-phone" data-k="phone" data-testid="order-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" value="' + esc(f.phone) + '" aria-describedby="h-phone' + (ui.triedSubmit && ui.errors.phone ? ' err-phone' : '') + '" aria-invalid="' + !!(ui.triedSubmit && ui.errors.phone) + '">' + err('phone') + '</div>' +
      '<fieldset class="field receive"><legend class="label">받는 방법</legend>' +
      '<label class="opt"><input type="radio" name="receive" value="academy" data-k="receive-academy" data-testid="order-receive-academy"' + (f.receive === 'academy' ? ' checked' : '') + '><b>학원에서 받기</b><span>배송비 없음 · 학원으로 한꺼번에 보내 선생님이 나눠 드려요</span></label>' +
      '<label class="opt"><input type="radio" name="receive" value="home" data-k="receive-home" data-testid="order-receive-home"' + (f.receive === 'home' ? ' checked' : '') + '><b>집으로 받기</b><span>배송비 3,000원(가정) · 택배로 보내요</span></label></fieldset>' +
      (f.receive === 'home' ? '<div class="field"><label for="f-addr">받을 주소 <span class="req">필수</span></label><input class="input' + (ui.triedSubmit && ui.errors.addr ? ' is-error' : '') + '" id="f-addr" data-k="addr" data-testid="order-addr" autocomplete="street-address" placeholder="도로명 주소와 동·호수" value="' + esc(f.addr) + '" aria-invalid="' + !!(ui.triedSubmit && ui.errors.addr) + '"' + (ui.triedSubmit && ui.errors.addr ? ' aria-describedby="err-addr"' : '') + '>' + err('addr') + '</div>' : '') +
      '</section>';
    h += '<section class="block-s" aria-labelledby="h-sum"><h2 id="h-sum" class="sr-only">금액</h2>' + summary(t) +
      '<label class="check agree' + (ui.triedSubmit && ui.errors.agree ? ' is-error' : '') + '"><input type="checkbox" data-k="agree" data-testid="order-agree"' + (f.agree ? ' checked' : '') + ' aria-invalid="' + !!(ui.triedSubmit && ui.errors.agree) + '"' + (ui.triedSubmit && ui.errors.agree ? ' aria-describedby="err-agree"' : '') + '><span>보호자이거나 보호자 동의를 받았습니다. 위 연락처로 주문 확인 문자를 받습니다.</span></label>' + err('agree') + '</section>';
    h += bar('<span class="sum"><small>총 결제금액</small><b class="num">' + won(t.total) + '</b></span>', '<button type="button" class="btn btn-bar" data-testid="order-submit" data-act="submit">결제하기</button>');
    return h + footer();
  }
  function summary(t) {
    return '<div class="summary"><div class="line"><span>교재 합계 <span class="num">(' + t.count + '권)</span></span><span class="num">' + won(t.sub) + '</span></div>' +
      '<div class="line"><span>배송비</span><span class="num">' + (t.ship ? won(t.ship) + ' (가정)' : '0원 · 학원에서 받기') + '</span></div>' +
      '<div class="total"><span>총 결제금액</span><b class="num">' + won(t.total) + '</b></div></div>';
  }

  // ── 3단계: 결제(데모) ──
  function viewPay(a) {
    var f = ui.form, t = totals(a, f.receive);
    var h = head(a) + steps(3) +
      '<p class="demo-note" data-testid="pay-demo-note"><b>데모 결제</b> · 실제 결제는 일어나지 않습니다. 계약하면 총판 명의 결제(PG)로 바뀝니다.</p>' +
      '<section class="block-s" aria-labelledby="h-method"><h2 id="h-method" tabindex="-1">결제 수단</h2><div class="paytiles" role="radiogroup" aria-labelledby="h-method">' +
      [['card', '카드'], ['easy', '간편결제'], ['bank', '계좌이체']].map(function (m) {
        return '<label class="paytile"><input type="radio" name="method" value="' + m[0] + '" data-k="method-' + m[0] + '" data-testid="pay-method" data-method="' + m[0] + '"' + (ui.method === m[0] ? ' checked' : '') + '><span>' + m[1] + '</span></label>';
      }).join('') + '</div></section>' +
      '<section class="block-s" aria-labelledby="h-review"><h2 id="h-review">주문 내용</h2><dl class="facts">' +
      '<div><dt>학생</dt><dd>' + esc(f.student) + '</dd></div><div><dt>연락처</dt><dd class="num">' + esc(U.fmtPhone(f.phone)) + '</dd></div>' +
      '<div><dt>받는 방법</dt><dd>' + (f.receive === 'home' ? '집으로 받기 · ' + esc(f.addr) : '학원에서 받기 · ' + esc(a.name)) + '</dd></div>' +
      '<div><dt>교재</dt><dd>' + t.lines.map(function (l) { return esc(l.book.title) + ' × ' + l.qty; }).join('<br>') + '</dd></div></dl>' +
      '<a class="btn btn-ghost" href="#/a/' + esc(a.code) + '/cart">주문서 고치기</a></section>' +
      '<section class="block-s">' + summary(t) + '</section>' +
      bar('<span class="sum"><small>총 결제금액</small><b class="num">' + won(t.total) + '</b></span>',
        '<button type="button" class="btn btn-bar' + (ui.paying ? ' is-loading' : '') + '" data-testid="pay-confirm" data-act="pay"' + (ui.paying ? ' aria-busy="true"' : '') + '>' + (ui.paying ? '승인 중' : '결제 승인(데모)') + '</button>');
    return h + footer();
  }
  function pay(a) {
    if (ui.paying) return;
    ui.paying = true; render();
    setTimeout(function () {
      var f = ui.form, t = totals(a, f.receive), made = null;
      S.update(function (s) {
        made = S.buildOrder(s, { academy: a.code, studentName: f.student.trim(), phone: U.fmtPhone(f.phone), receive: f.receive, addr: f.receive === 'home' ? f.addr.trim() : '', method: ui.method,
          items: t.lines.map(function (l) { return { book: l.book.id, title: l.book.title, course: l.courseId, courseName: l.courseName, qty: l.qty, price: l.book.sale }; }) });
        s.orders.unshift(made);
      });
      S.addMine(made.no);
      setCart(a.code, []); localStorage.removeItem(draftKey(a.code));
      var keepForm = ui.form; ui = freshUi(); ui.form.phone = keepForm.phone; ui.lastOrder = made.no;
      U.tellTop({ type: 'ordered', code: a.code, no: made.no, t: made.token, name: made.studentName, phone: made.phone });
      U.go('#/a/' + a.code + '/done/' + made.no);
    }, 600);
  }

  // ── 주문 완료 ──
  function confirmHash(o) { return '#/a/' + o.academy + '/order/' + o.no + '?t=' + o.token; }
  function sms(to, body) { return '<div class="sms" data-testid="sms-preview" aria-label="가짜 문자 미리보기"><p class="from">가짜 문자 · 보내는 곳 [' + esc(App.SELLER) + '] · 받는 번호 <span class="num nowrap">' + esc(U.maskPhone(to)) + '</span></p>' + body + '</div>'; }
  function viewDone(a, no) {
    var o = S.order(no);
    if (!o || o.academy !== a.code || S.mine().indexOf(no) < 0) return head(a) + notOrder(a);
    var link = confirmHash(o);
    var h = head(a, { noOrders: false }) +
      '<section class="done"><p class="done-kicker" tabindex="-1">주문이 접수됐어요</p><p class="done-label">주문번호</p>' +
      '<div class="done-row"><p class="done-no num" data-testid="done-order-no">' + esc(o.no) + '</p><button type="button" class="btn btn-secondary" data-act="copy-no" data-no="' + esc(o.no) + '">복사</button></div>' +
      sms(o.phone, '<p>' + esc(a.name) + ' 교재 주문이 접수됐습니다. 주문번호 <b class="num">' + esc(o.no) + '</b> · ' + won(o.total) + '</p><p>결제·배송 상태는 아래 링크에서 로그인 없이 볼 수 있어요.</p>' +
        '<a data-testid="done-confirm-link" href="' + esc(link) + '">주문 확인하기 › <span class="link-text num">…/a/' + esc(a.code) + '/order/' + esc(o.no) + '?t=' + esc(o.token) + '</span></a>') +
      '<p class="device-line" data-testid="done-device-note">이 주문은 지금 쓰는 이 휴대폰(브라우저)에만 저장됐어요. 시제품이라 그렇고, 실제 서비스에서는 바로 총판 관리자 화면에 들어갑니다.</p>' +
      '<div class="next">' + nextText(o) + '</div>' +
      '<dl class="facts"><div><dt>학생</dt><dd>' + esc(o.studentName) + '</dd></div><div><dt>받는 방법</dt><dd>' + (o.receive === 'home' ? '집으로 받기' : '학원에서 받기') + '</dd></div>' +
      '<div><dt>교재</dt><dd>' + o.items.map(function (i) { return esc(i.title) + ' × ' + i.qty; }).join('<br>') + '</dd></div><div><dt>결제</dt><dd class="num">' + won(o.total) + ' · ' + U.METHOD[o.method] + '</dd></div></dl></section>' +
      feedbackBox(o) +
      '<div class="done-actions"><a class="btn btn-secondary btn-major" href="' + esc(link) + '">주문 상세 보기</a>' +
      '<a class="btn btn-secondary btn-major" data-testid="done-another-child" href="#/a/' + esc(a.code) + '">다른 자녀 주문하기</a></div>';
    return h + footer();
  }
  function feedbackBox(o) {
    if (o.feedback) return '<section class="feedback is-sent" aria-live="polite"><h2>의견 고마워요</h2><p>“' + esc(scoreLabel(o.feedback.score)) + '”' + (o.feedback.text ? ' · ' + esc(o.feedback.text) : '') + ' — 총판이 화면을 고칠 때 참고합니다.</p></section>';
    var f = ui.feedback;
    return '<section class="feedback" aria-labelledby="h-fb"><h2 id="h-fb">주문하기 어떠셨어요? <small>(선택)</small></h2><div class="fb-scores" role="group" aria-labelledby="h-fb">' +
      [['easy', '쉬웠어요'], ['ok', '보통'], ['hard', '불편했어요']].map(function (s) {
        return '<button type="button" class="chip-btn" data-testid="feedback-score" data-score="' + s[0] + '" data-act="score" aria-pressed="' + (f.score === s[0]) + '"><b>' + s[1] + '</b></button>';
      }).join('') + '</div>' +
      '<div class="inline-input"><label class="sr-only" for="f-fb">한 줄 의견</label><input class="input" id="f-fb" data-k="fbtext" data-testid="feedback-text" placeholder="한 줄 의견 (선택)" value="' + esc(f.text) + '">' +
      '<button type="button" class="btn btn-secondary" data-testid="feedback-send" data-act="fb-send" data-no="' + esc(o.no) + '"' + (f.score ? '' : ' disabled') + '>보내기</button></div></section>';
  }
  function scoreLabel(s) { return { easy: '쉬웠어요', ok: '보통', hard: '불편했어요' }[s] || s; }

  // ── 주문 상세(확인 링크) ──
  function nextText(o) {
    var home = o.receive === 'home';
    switch (o.status) {
      case 'paid': return '<b>다음에 일어날 일</b> 총판이 교재를 챙깁니다. 보통 2~3일 안에 ' + (home ? '택배로' : '학원으로') + ' 보냅니다(가정).';
      case 'preparing': return '<b>다음에 일어날 일</b> 교재를 챙기는 중이에요. 다 챙기면 ' + (home ? '택배로' : '학원으로') + ' 보냅니다(가정: 1~2일).';
      case 'sent': return home ? '<b>택배로 보냈어요</b>' + (o.tracking ? ' 송장번호 <span class="num">' + esc(o.tracking) + '</span>.' : '') + ' 보통 1~2일 안에 도착합니다(가정).' : '<b>학원으로 보냈어요</b> 학원에 도착하면 선생님이 나눠 드려요.';
      case 'arrived': return home ? '<b>배송이 끝났어요</b> 교재를 받지 못하셨다면 판매자에게 문의해 주세요.' : '<b>학원에 도착했어요</b> 학원에서 학생 이름으로 나눠 드려요.';
      case 'refunded': return '<b>전액 환불했어요</b> 결제 수단에 따라 3~5영업일 안에 돌아갑니다(가정).';
    }
    return '';
  }
  function timeline(o) {
    var seq = ['paid', 'preparing', 'sent', 'arrived'], idx = seq.indexOf(o.status);
    var names = o.receive === 'home' ? ['결제', '준비', '발송', '배송 완료'] : ['결제', '준비', '학원으로 발송', '학원 도착'];
    if (o.status === 'refunded') return '<ol class="timeline is-refunded" data-testid="order-timeline" aria-label="진행 단계"><li class="now">결제</li><li>준비</li><li>발송</li><li class="now">환불 완료</li></ol>';
    return '<ol class="timeline" data-testid="order-timeline" aria-label="진행 단계">' + names.map(function (n, i) {
      return '<li class="' + (i < idx ? 'done' : i === idx ? 'now' : '') + '"' + (i === idx ? ' aria-current="step"' : '') + '>' + (i <= idx ? '✓ ' : '') + n + '</li>';
    }).join('') + '</ol>';
  }
  function viewOrder(a, no, tok) {
    var o = S.order(no);
    if (!o || o.academy !== a.code || o.token !== tok) {
      return head(a) + '<div class="state is-error" data-testid="order-denied"><span class="ico" aria-hidden="true">!</span><b>주문을 열 수 없어요</b><p>링크가 잘렸거나 바뀌었어요. 문자로 받은 링크를 다시 열거나, 주문 내역에서 이름·연락처·인증번호로 찾아 주세요.</p>' +
        '<a class="btn btn-secondary" href="#/a/' + esc(a.code) + '/orders">주문 찾기</a></div>' + footer();
    }
    var h = head(a) +
      '<section class="order-top" aria-labelledby="h-st"><p class="order-no">주문번호 <span class="num">' + esc(o.no) + '</span> · ' + U.dt(o.at) + '</p>' +
      '<h2 id="h-st" class="status-big" tabindex="-1"><span class="sr-only">지금 상태: </span><span data-testid="order-status" class="chip status-word" data-s="' + o.status + '">' + esc(U.statusLabel(o)) + '</span></h2>' +
      '<div class="next" data-testid="order-next">' + nextText(o) + '</div>' + timeline(o) + '</section>' +
      '<section class="block-s" aria-labelledby="h-items"><h2 id="h-items">교재와 금액</h2><ul class="order-items">' + o.items.map(function (i) {
        return '<li><span><span class="tag">' + esc(i.courseName) + '</span><b>' + esc(i.title) + '</b></span><span class="num">' + won(i.price) + ' × ' + i.qty + '</span></li>';
      }).join('') + '</ul>' +
      '<div class="summary"><div class="line"><span>교재 합계</span><span class="num">' + won(o.subtotal) + '</span></div><div class="line"><span>배송비</span><span class="num">' + (o.shipFee ? won(o.shipFee) + ' (가정)' : '0원') + '</span></div>' +
      '<div class="total"><span>' + (o.status === 'refunded' ? '환불한 금액' : '결제한 금액') + '</span><b class="num">' + won(o.total) + '</b></div></div></section>' +
      '<section class="block-s" aria-labelledby="h-recv"><h2 id="h-recv">받는 방법</h2><dl class="facts"><div><dt>학생</dt><dd>' + esc(o.studentName) + '</dd></div>' +
      '<div><dt>받는 곳</dt><dd>' + (o.receive === 'home' ? '집 · ' + esc(o.addr) : esc(a.name) + '에서 나눠 받기') + '</dd></div>' +
      '<div><dt>결제</dt><dd>' + U.METHOD[o.method] + ' · 승인번호 <span class="num">' + esc(o.approval) + '</span></dd></div></dl></section>' +
      '<section class="block-s help"><h2>환불·교환 문의</h2><p>판매자인 ' + esc(App.SELLER) + '에 주문번호를 알려 주세요. 학원이 아니라 총판이 처리합니다. 고객센터 0000-0000(가상)</p></section>';
    return h + footer();
  }

  // ── 주문 내역 + 주문 찾기 ──
  function viewOrders(a) {
    var mine = S.mine().map(S.order).filter(function (o) { return o && o.academy === a.code; });
    var L = ui.lookup;
    var h = head(a, { noOrders: true }) + '<div class="back-row"><a class="btn btn-ghost" href="#/a/' + esc(a.code) + '">‹ 교재 주문으로</a></div>' +
      '<section class="block-s" aria-labelledby="h-mine"><h2 id="h-mine" tabindex="-1">이 휴대폰에서 한 주문</h2>' +
      (mine.length ? '<ul class="my-orders">' + mine.map(function (o) {
        return '<li><a class="my-order" data-testid="my-order-item" href="' + esc(confirmHash(o)) + '"><span class="mo-top"><b class="num">' + esc(o.no) + '</b>' + U.chip(o) + '</span>' +
          '<span class="mo-sub">' + esc(o.studentName) + ' · ' + esc(o.items[0].title) + (o.items.length > 1 ? ' 외 ' + (o.items.length - 1) + '권' : '') + ' · <span class="num">' + won(o.total) + '</span></span></a></li>';
      }).join('') + '</ul>' : '<p class="hint">이 휴대폰(브라우저)에서 한 주문이 없어요. 다른 휴대폰에서 주문했다면 아래에서 찾아 주세요.</p>') + '</section>' +
      '<section class="block-s lookup" aria-labelledby="h-lookup"><h2 id="h-lookup">주문 찾기</h2>' +
      '<p class="hint">문자 링크를 잃어버렸거나 다른 휴대폰에서 주문했다면, 주문할 때 쓴 학생 이름과 보호자 연락처로 인증번호를 받아 찾을 수 있어요. 이름·연락처만으로는 주문이 열리지 않습니다.</p>' +
      '<div class="field"><label for="l-name">학생 이름</label><input class="input' + (L.fieldErr.name ? ' is-error' : '') + '" id="l-name" data-k="lname" data-testid="lookup-name" value="' + esc(L.name) + '" autocomplete="name">' + (L.fieldErr.name ? '<p class="err">' + esc(L.fieldErr.name) + '</p>' : '') + '</div>' +
      '<div class="field"><label for="l-phone">보호자 연락처</label><div class="inline-input"><input class="input num' + (L.fieldErr.phone ? ' is-error' : '') + '" id="l-phone" data-k="lphone" data-testid="lookup-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" value="' + esc(L.phone) + '">' +
      '<button type="button" class="btn btn-secondary" data-testid="lookup-send-code" data-act="send-code">' + (L.sent ? '다시 받기' : '인증번호 받기') + '</button></div>' + (L.fieldErr.phone ? '<p class="err">' + esc(L.fieldErr.phone) + '</p>' : '') + '</div>';
    if (L.sent) {
      h += sms(L.sentTo, '<p>[인증번호 <b class="num code-show">' + esc(L.sent) + '</b>] 주문 찾기 인증번호입니다. 3분 안에 입력해 주세요.</p>') +
        '<div class="field"><label for="l-code">인증번호 6자리</label><input class="code num' + (L.error ? ' is-error' : '') + '" id="l-code" data-k="lcode" data-testid="lookup-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" value="' + esc(L.code) + '"' + (L.error ? ' aria-describedby="l-err"' : '') + '>' +
        '<p class="timer" id="l-timer" aria-live="off">' + timerText() + '</p>' +
        (L.error ? '<p class="err" id="l-err" data-testid="lookup-error" role="alert">' + esc(L.error) + '</p>' : '') + '</div>' +
        '<button type="button" class="btn btn-primary btn-major" data-testid="lookup-submit" data-act="lookup">주문 찾기</button>';
    } else {
      h += '<button type="button" class="btn btn-primary btn-major" data-testid="lookup-submit" data-act="lookup">주문 찾기</button>' + (L.error ? '<p class="err" data-testid="lookup-error" role="alert">' + esc(L.error) + '</p>' : '');
    }
    if (L.results) {
      h += L.results.length ? '<ul class="my-orders found" aria-label="찾은 주문">' + L.results.map(function (o) {
        return '<li><a class="my-order" data-testid="lookup-result-item" href="' + esc(confirmHash(o)) + '"><span class="mo-top"><b class="num">' + esc(o.no) + '</b>' + U.chip(o) + '</span><span class="mo-sub">' + esc(o.studentName) + ' · ' + esc(o.items[0].title) + (o.items.length > 1 ? ' 외 ' + (o.items.length - 1) + '권' : '') + ' · <span class="num">' + won(o.total) + '</span></span></a></li>';
      }).join('') + '</ul>' : '<p class="alert info" data-testid="lookup-empty"><b>찾은 주문이 없어요</b><span>이 학원에서 이 이름·번호로 한 주문이 없어요. 주문할 때 쓴 이름인지 확인해 주세요.</span></p>';
    }
    h += '</section>';
    return h + footer();
  }
  function timerText() { var L = ui.lookup; if (!L.sent) return ''; var left = Math.max(0, 180 - Math.floor((Date.now() - L.sentAt) / 1000)); return left ? '남은 시간 ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2) : '시간이 지났어요. 다시 받기를 눌러 주세요.'; }
  function sendCode() {
    var L = ui.lookup; L.fieldErr = {}; L.error = '';
    if (!L.name.trim()) L.fieldErr.name = '학생 이름을 적어 주세요.';
    if (!U.validPhone(L.phone)) L.fieldErr.phone = '010으로 시작하는 휴대폰 번호를 적어 주세요.';
    if (L.fieldErr.name || L.fieldErr.phone) return;
    L.sent = String(Math.floor(100000 + Math.random() * 900000)); L.sentAt = Date.now(); L.sentTo = U.fmtPhone(L.phone); L.code = ''; L.results = null;
  }
  function doLookup(a) {
    var L = ui.lookup; L.error = ''; L.results = null;
    if (!L.sent) { L.error = '먼저 인증번호를 받아 주세요. 이름·연락처만으로는 주문을 열 수 없어요.'; return; }
    if (Date.now() - L.sentAt > 180000) { L.error = '인증 시간이 지났어요. 다시 받기를 눌러 주세요.'; return; }
    if (U.digits(L.code) !== L.sent) { L.error = '인증번호가 맞지 않아요. 문자에 온 6자리를 다시 확인해 주세요.'; return; }
    if (U.digits(L.phone) !== U.digits(L.sentTo)) { L.error = '인증번호를 받은 번호와 달라요. 다시 받아 주세요.'; return; }
    var name = L.name.trim(), ph = U.digits(L.phone);
    L.results = S.get().orders.filter(function (o) { return o.academy === a.code && o.studentName === name && U.digits(o.phone) === ph; });
    if (L.results.length) U.tellTop({ type: 'found', code: a.code });
  }
  function notOrder(a) { return '<div class="state is-error"><span class="ico" aria-hidden="true">!</span><b>이 주문을 이 화면에서 열 수 없어요</b><p>주문 내역에서 찾아 주세요.</p><a class="btn btn-secondary" href="#/a/' + esc(a.code) + '/orders">주문 내역</a></div>' + footer(); }
  function notFound() {
    return '<header class="shop-head"><span class="stamp">교재 주문</span></header><div class="state is-error" data-testid="shop-not-found"><span class="ico" aria-hidden="true">?</span><b>주문 페이지를 찾을 수 없어요</b>' +
      '<p>안내문의 QR을 다시 찍거나, 학원에서 받은 링크를 다시 열어 주세요. 링크가 잘렸을 수 있어요.</p></div>' + footer();
  }

  // ── 그리기 · 이벤트 ──
  var root = null, cur = null;
  function render() {
    var r = U.route(), code = r.parts[1], sub = r.parts[2] || '', arg = r.parts[3] || '';
    var key = code;
    if (uiKey !== key) { ui = freshUi(); uiKey = key; try { var d = JSON.parse(localStorage.getItem(draftKey(code)) || 'null'); if (d) ui.form = d; } catch (e) { /* 무시 */ } }
    var a = code ? resolveAcademy(code, r.q) : null;
    var was = cur ? cur.where : null;
    cur = { a: a, sub: sub, arg: arg, q: r.q, where: code + '/' + sub + '/' + arg };
    var html;
    if (!a) html = notFound();
    else if (sub === '') html = viewBooks(a) + footer();
    else if (sub === 'cart') html = viewCart(a);
    else if (sub === 'pay') { var t = totals(a, ui.form.receive); if (!t.count || Object.keys(validate(ui.form)).length) { U.go('#/a/' + a.code + '/cart'); return; } html = viewPay(a); }
    else if (sub === 'done') html = viewDone(a, arg);
    else if (sub === 'order') html = viewOrder(a, arg, r.q.t);
    else if (sub === 'orders') html = viewOrders(a);
    else html = notFound();
    U.patch(root, '<div class="shop" data-density="touch"><main class="shop-main" id="main">' + html + '</main></div>');
    document.title = (a ? a.name + ' 교재 주문' : '교재 주문');
    // 주문 완료 · 주문 상세로 넘어오면 화면 제목에 포커스(키보드 사용자가 맨 위에서 다시 시작하지 않게)
    // (칸 속 iframe 이 포커스를 갖고 있지 않으면 건드리지 않는다: 바깥 첫 화면의 포커스를 빼앗지 않게)
    if (!document.hasFocus()) { /* 그대로 */ }
    else if (was !== cur.where && (sub === 'done' || sub === 'order')) { var hd = root.querySelector('.done-kicker, #h-st'); if (hd) hd.focus({ preventScroll: true }); }
    // 화면이 바뀌어 누른 단추가 사라졌으면(포커스가 body로 빠짐) 새 화면 제목에서 다시 시작
    else if (was && was !== cur.where && (!document.activeElement || document.activeElement === document.body)) { var hh = root.querySelector('#h-cart, #h-method, #h-mine, [data-testid="shop-academy-name"]'); if (hh) hh.focus({ preventScroll: true }); }
    clearInterval(timerId);
    if (sub === 'orders' && ui.lookup.sent) timerId = setInterval(function () { var el = document.getElementById('l-timer'); if (el) el.textContent = timerText(); }, 1000);
  }
  function saveDraft() { if (cur && cur.a) localStorage.setItem(draftKey(cur.a.code), JSON.stringify(ui.form)); }
  function lineOp(op, key) {
    var a = cur.a, c = getCart(a.code), p = key.split('|');
    c = c.map(function (l) { if (l.book === p[0] && l.course === p[1]) { if (op === 'inc') l.qty += 1; else if (op === 'dec') l.qty = Math.max(1, l.qty - 1); else l.qty = 0; } return l; }).filter(function (l) { return l.qty > 0; });
    setCart(a.code, c);
  }
  function onClick(e) {
    if (!root.querySelector('.shop')) return;
    var t = e.target.closest('[data-act]'); if (!t || !root.contains(t)) return;
    var act = t.getAttribute('data-act'), a = cur && cur.a;
    if (t.tagName === 'A' && act !== 'placeholder') return;
    switch (act) {
      case 'placeholder': e.preventDefault(); U.toast(t.getAttribute('data-what') + ' 자리입니다. 실제 사이트에서는 PG 심사 기준에 맞춘 내용이 들어갑니다(가상).'); return;
      case 'level': ui.level = t.getAttribute('data-level'); ui.course = null; break;
      case 'course': ui.course = t.getAttribute('data-course'); break;
      case 'detail': ui.detail = t.getAttribute('data-book'); render(); var c = root.querySelector('[data-k="detail-close"]'); if (c) c.focus(); return;
      case 'detail-close': var back = ui.detail; ui.detail = null; render(); var o = root.querySelector('[data-testid="book-detail-open"][data-book="' + back + '"]'); if (o) o.focus(); return;
      case 'add': addToCart(a, t.getAttribute('data-book'), ui.course); if (t.getAttribute('data-close')) ui.detail = null; U.toast('장바구니에 담았어요'); break;
      case 'add-all':
        var course = courseOf(a, ui.course); var n = 0;
        course.books.forEach(function (id) { var b = S.book(id); if (b && b.stock !== 'out' && !getCart(a.code).some(function (l) { return l.book === id && l.course === course.id; })) { addToCart(a, id, course.id); n++; } });
        U.toast(n ? course.name + ' 교재 ' + n + '권을 담았어요' : '이미 모두 담겨 있어요'); break;
      case 'cart': U.go('#/a/' + a.code + '/cart'); return;
      case 'inc': case 'dec': case 'remove': lineOp(act, t.getAttribute('data-line')); break;
      case 'submit':
        ui.triedSubmit = true; ui.errors = validate(ui.form); saveDraft();
        if (Object.keys(ui.errors).length) { render(); focusFirstError(); return; }
        U.go('#/a/' + a.code + '/pay'); return;
      case 'pay': pay(a); return;
      case 'copy-no': U.copy(t.getAttribute('data-no')); U.toast('주문번호를 복사했어요'); return;
      case 'score': ui.feedback.score = t.getAttribute('data-score'); break;
      case 'fb-send':
        var no = t.getAttribute('data-no');
        S.update(function (s) { s.orders.forEach(function (o) { if (o.no === no) o.feedback = { score: ui.feedback.score, text: ui.feedback.text.trim(), at: Date.now() }; }); });
        return;
      case 'send-code': sendCode(); break;
      case 'lookup': doLookup(a); render(); var fr = root.querySelector('.found, [data-testid="lookup-empty"]'); if (fr) U.scrollToEl(fr, 'nearest'); return;
      default: return;
    }
    render();
  }
  // 빈 주문서로 결제하기: 첫 오류 칸(이름 → 연락처 → 주소 → 확인 체크)을 칸 묶음째 화면 가운데로 올리고 포커스
  function focusFirstError() {
    var order = [['student', 'order-student'], ['phone', 'order-phone'], ['addr', 'order-addr'], ['agree', 'order-agree']];
    for (var i = 0; i < order.length; i++) {
      if (!ui.errors[order[i][0]]) continue;
      var el = root.querySelector('[data-testid="' + order[i][1] + '"]'); if (!el) continue;
      var box = el.closest('.field') || el.closest('.block-s') || el;
      U.scrollToEl(box, 'center');
      el.focus({ preventScroll: true });
      return;
    }
  }
  function onInput(e) {
    if (!root.querySelector('.shop')) return;
    var k = e.target.getAttribute('data-k'); if (!k) return;
    var v = e.target.value, f = ui.form;
    if (k === 'student') f.student = v;
    else if (k === 'phone') { var fm = U.fmtPhone(v); f.phone = fm; if (fm !== v) { e.target.value = fm; } }
    else if (k === 'addr') f.addr = v;
    else if (k === 'fbtext') { ui.feedback.text = v; return; }
    else if (k === 'lname') { ui.lookup.name = v; return; }
    else if (k === 'lphone') { var p = U.fmtPhone(v); ui.lookup.phone = p; if (p !== v) e.target.value = p; return; }
    else if (k === 'lcode') { var d = U.digits(v).slice(0, 6); ui.lookup.code = d; if (d !== v) e.target.value = d; return; }
    else return;
    saveDraft();
    clearFixed();
  }
  // 오류는 결제하기를 누를 때만 생기고, 고치면 그 자리에서 사라진다
  function clearFixed() {
    if (!ui.triedSubmit) return;
    var now = validate(ui.form), changed = false;
    Object.keys(ui.errors).forEach(function (k) { if (!now[k]) { delete ui.errors[k]; changed = true; } });
    if (changed) render();
  }
  function onChange(e) {
    if (!root.querySelector('.shop')) return;
    var k = e.target.getAttribute('data-k'); if (!k) return;
    if (k === 'receive-academy' || k === 'receive-home') { ui.form.receive = e.target.value; if (ui.form.receive === 'academy') delete ui.errors.addr; saveDraft(); render(); clearFixed(); }
    else if (k === 'agree') { ui.form.agree = e.target.checked; saveDraft(); render(); clearFixed(); }
    else if (k.indexOf('method-') === 0) { ui.method = e.target.value; render(); }
  }
  function onKey(e) {
    if (!cur || !root.querySelector('.shop')) return;
    if (e.key === 'Escape' && ui && ui.detail) { ui.detail = null; render(); }
    if (e.key === 'Enter' && e.target.getAttribute && e.target.getAttribute('data-k') === 'lcode') { doLookup(cur.a); render(); }
  }
  // 둘러보기 자동 채움
  function autofill(last) {
    if (!cur || !cur.a) return;
    var a = cur.a;
    if (cur.sub === '' || cur.sub === 'cart') {
      if (!getCart(a.code).length) {
        var c = ui.course ? courseOf(a, ui.course) : null;
        if (!c) { var lv = coursesOf(a, '중').length ? '중' : (a.courses[0] || {}).level; c = lv ? coursesOf(a, lv)[0] : null; if (c) { ui.level = lv; ui.course = c.id; } }
        if (c) c.books.forEach(function (id) { var b = S.book(id); if (b && b.stock !== 'out') addToCart(a, id, c.id); });
      }
      ui.form.student = ui.form.student || '김하늘(가상)'; ui.form.phone = ui.form.phone || '010-0000-1234'; ui.form.agree = true; saveDraft();
      if (cur.sub === '') U.go('#/a/' + a.code + '/cart'); else render();
      return;
    }
    if (cur.sub === 'orders') {
      var L = ui.lookup;
      if (last) { L.name = last.name; L.phone = U.fmtPhone(last.phone); }
      if (L.sent && !L.code) L.code = L.sent;
      render(); return;
    }
  }
  function mount(el) {
    root = el;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey);
  }
  App.shop = { render: render, mount: mount, autofill: autofill };
})();
