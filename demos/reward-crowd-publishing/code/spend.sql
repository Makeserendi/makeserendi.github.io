-- spend.sql — 차감 트랜잭션. "잔액 확인 → 차감"을 한 트랜잭션 안에서 지갑 행 잠금으로 처리한다.
-- ledger.sql 다음에 실행. exchange_coupon 은 external-call.sql 의 표를 쓰므로 세 파일을 모두 실행한 뒤 부른다.

-- 결과: applied = true 면 이번 호출이 원장에 넣었다. false 면 같은 키의 첫 결과를 돌려준다.
-- 내부용: 금액을 인자로 받으므로 API 역할은 부를 수 없다(아래 REVOKE). API는 상품 id만 넘기는 exchange_coupon 을 부른다.
CREATE FUNCTION spend_points(
  p_member  bigint,
  p_wallet  text,
  p_amount  integer,          -- 차감할 포인트 (양수). 서버가 상품 표에서 읽은 값만 들어온다
  p_kind    text,             -- 'exchange' | 'support' | 'adjust'
  p_key     text,             -- 멱등 키 (화면이 동작마다 만든다)
  p_state   text DEFAULT 'done' -- 외부 호출이 뒤따르면 'hold'
) RETURNS TABLE (ledger_id bigint, applied boolean)
LANGUAGE plpgsql AS $$
DECLARE
  v_available integer;
  v_id        bigint;
  v_owner     bigint;
BEGIN
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'amount must be positive';
  END IF;
  -- 잠근 뒤의 SELECT 가 새 스냅숏을 봐야 한다. REPEATABLE READ 이상이면 다른 키의 초과 차감을 놓친다.
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'spend_points needs READ COMMITTED, got %', current_setting('transaction_isolation');
  END IF;

  -- 1) 지갑 행 잠금: 같은 회원 · 같은 지갑의 차감은 여기서 한 줄로 선다.
  --    NO KEY UPDATE: 차감끼리는 막고, 적립 · 환원 행의 외래 키 검사(KEY SHARE)는 막지 않는다.
  PERFORM 1 FROM member_wallet
   WHERE member_id = p_member AND wallet = p_wallet
   FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'wallet not found';
  END IF;

  -- 2) 잠근 뒤에 키를 본다. 앞선 같은 키가 끝났으면 그 결과를 그대로 돌려준다.
  SELECT l.id, l.member_id INTO v_id, v_owner FROM point_ledger l WHERE l.idempotency_key = p_key;
  IF FOUND THEN
    IF v_owner <> p_member THEN
      RAISE EXCEPTION 'idempotency key belongs to another member' USING ERRCODE = 'RW003';
    END IF;
    RETURN QUERY SELECT v_id, false;
    RETURN;
  END IF;

  -- 3) 잠근 뒤에 잔액을 계산한다 (잡아 둔 차감도 이미 뺀 값).
  SELECT COALESCE(sum(l.amount), 0) INTO v_available
    FROM point_ledger l
   WHERE l.member_id = p_member AND l.wallet = p_wallet;
  IF v_available < p_amount THEN
    RAISE EXCEPTION 'insufficient points: available %, requested %', v_available, p_amount
      USING ERRCODE = 'RW001';
  END IF;

  -- 4) 원장에 한 줄. 잠금을 우회한 경로가 있어도 UNIQUE(idempotency_key)가 둘째 줄을 거절한다.
  INSERT INTO point_ledger (member_id, wallet, amount, kind, state, idempotency_key)
  VALUES (p_member, p_wallet, -p_amount, p_kind, p_state, p_key)
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT l.id INTO v_id FROM point_ledger l WHERE l.idempotency_key = p_key;
    RETURN QUERY SELECT v_id, false;
    RETURN;
  END IF;
  RETURN QUERY SELECT v_id, true;
END $$;
REVOKE EXECUTE ON FUNCTION spend_points(bigint, text, integer, text, text, text) FROM PUBLIC;

-- 쿠폰 교환 1단계(요청 기록): 가격은 product 표에서 읽고, 포인트를 잡아 두고(hold) 호출 행을 만든다. 한 트랜잭션.
-- 회원 번호는 핸들러가 인증 세션에서 꺼낸 값만 넘긴다. 요청 본문에는 상품 id만 있다.
CREATE FUNCTION exchange_coupon(p_member bigint, p_product text, p_key text)
RETURNS TABLE (call_id bigint, applied boolean, call_state text, provider_ref text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_price  integer;
  v_ledger bigint;
  v_new    boolean;
  v_call   bigint;
BEGIN
  SELECT p.price INTO v_price FROM product p WHERE p.id = p_product AND p.active;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'unknown product %', p_product USING ERRCODE = 'RW002';
  END IF;

  SELECT s.ledger_id, s.applied INTO v_ledger, v_new
    FROM spend_points(p_member, 'general', v_price, 'exchange', p_key, 'hold') s;

  IF v_new THEN
    INSERT INTO external_call (idempotency_key, target, member_id, product_id, amount)
    VALUES (p_key, 'coupon', p_member, p_product, v_price)
    RETURNING id INTO v_call;
    INSERT INTO external_call_ledger (call_id, ledger_id) VALUES (v_call, v_ledger);
    RETURN QUERY SELECT v_call, true, 'requested'::text, NULL::text;
    RETURN;
  END IF;

  -- 같은 키의 재시도 · 두 번 누름: 첫 요청의 호출 상태를 그대로 돌려준다.
  RETURN QUERY
    SELECT c.id, false, c.state, c.provider_ref
      FROM external_call c
     WHERE c.idempotency_key = p_key AND c.member_id = p_member;
END $$;

-- 적립도 같은 키 규칙을 따른다 (같은 영수증 승인을 두 번 눌러도 한 줄).
CREATE FUNCTION earn_points(p_member bigint, p_wallet text, p_amount integer, p_key text)
RETURNS TABLE (ledger_id bigint, applied boolean)
LANGUAGE plpgsql AS $$
DECLARE
  v_id bigint;
BEGIN
  INSERT INTO point_ledger (member_id, wallet, amount, kind, state, idempotency_key)
  VALUES (p_member, p_wallet, p_amount, 'earn', 'done', p_key)
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    SELECT l.id INTO v_id FROM point_ledger l WHERE l.idempotency_key = p_key;
    RETURN QUERY SELECT v_id, false;
    RETURN;
  END IF;
  RETURN QUERY SELECT v_id, true;
END $$;
REVOKE EXECUTE ON FUNCTION earn_points(bigint, text, integer, text) FROM PUBLIC;
