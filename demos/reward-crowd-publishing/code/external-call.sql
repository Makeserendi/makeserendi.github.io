-- external-call.sql — 외부 호출(쿠폰 발급 · 카드 결제) 3단계: 요청 기록 → 외부 호출 → 결과 확정.
-- ledger.sql, spend.sql 다음에 실행.

CREATE TABLE external_call (
  id               bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idempotency_key  text        NOT NULL UNIQUE,                   -- 상대 시스템에도 주문번호로 보낸다
  target           text        NOT NULL CHECK (target IN ('coupon', 'payment')),
  member_id        bigint      NOT NULL,
  product_id       text        REFERENCES product (id),           -- 쿠폰이면 상품, 결제면 비움
  amount           integer     NOT NULL CHECK (amount > 0),        -- 서버가 정한 금액 (상품 표 · 결제 주문)
  state            text        NOT NULL DEFAULT 'requested'
                               CHECK (state IN ('requested', 'calling', 'done', 'failed')),
  attempts         integer     NOT NULL DEFAULT 0,
  provider_ref     text,                                           -- 쿠폰 번호 · 거래 번호
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX external_call_open ON external_call (updated_at) WHERE state IN ('requested', 'calling');

-- 호출 하나가 잡아 둔 원장 행들 (후원은 출판 포인트 + 일반 포인트 두 줄을 함께 잡는다).
CREATE TABLE external_call_ledger (
  call_id    bigint NOT NULL REFERENCES external_call (id),
  ledger_id  bigint NOT NULL UNIQUE REFERENCES point_ledger (id),
  PRIMARY KEY (call_id, ledger_id)
);

-- 2단계: 외부 호출 직전에 시도 횟수를 남긴다. 이미 확정된 호출이면 false (다시 부르지 않는다).
CREATE FUNCTION start_external_call(p_call_id bigint)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE external_call
     SET state = 'calling', attempts = attempts + 1, updated_at = now()
   WHERE id = p_call_id AND state IN ('requested', 'calling')
  RETURNING true;
$$;

-- 3단계: 결과 확정. 한 번만 일어난다(이미 끝난 호출이면 아무것도 바꾸지 않는다).
--   done   → 잡아 둔 원장 행을 확정
--   failed → 원 행은 남기고, 반대 부호의 환원 행을 바로 아래에 추가
CREATE FUNCTION settle_external_call(p_call_id bigint, p_result text, p_ref text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_call external_call%ROWTYPE;
  v_row  point_ledger%ROWTYPE;
BEGIN
  IF p_result IS NULL OR p_result NOT IN ('done', 'failed') THEN
    RAISE EXCEPTION 'result must be done or failed, got %', p_result;
  END IF;
  SELECT * INTO v_call FROM external_call WHERE id = p_call_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'external call % not found', p_call_id;
  END IF;
  IF v_call.state IN ('done', 'failed') THEN
    RETURN v_call.state;                      -- 이미 확정됨: 재시도 · 배치가 겹쳐도 한 번
  END IF;

  UPDATE external_call
     SET state = p_result, provider_ref = p_ref, updated_at = now()
   WHERE id = p_call_id;

  FOR v_row IN
    SELECT l.* FROM point_ledger l
      JOIN external_call_ledger x ON x.ledger_id = l.id
     WHERE x.call_id = p_call_id
     ORDER BY l.id
       FOR UPDATE OF l
  LOOP
    IF p_result = 'done' THEN
      UPDATE point_ledger SET state = 'done' WHERE id = v_row.id;
    ELSE
      UPDATE point_ledger SET state = 'reversed' WHERE id = v_row.id;
      INSERT INTO point_ledger (member_id, wallet, amount, kind, state, idempotency_key, reverses_id)
      VALUES (v_row.member_id, v_row.wallet, -v_row.amount, 'reversal', 'reversed',
              v_row.idempotency_key || ':reversal', v_row.id);
    END IF;
  END LOOP;
  RETURN p_result;
END $$;

-- 정기 배치: 확인 중으로 n분 넘게 남은 호출을 골라 "지금 보는 중"으로 표시하고(updated_at) 바로 끝낸다.
-- 짧은 트랜잭션 하나라 상대 시스템 조회 동안 잠금을 쥐지 않는다. 배치 두 개가 겹쳐도 SKIP LOCKED 와
-- 갱신된 updated_at 때문에 한 호출을 두 배치가 같이 고르지 않는다. 조회 뒤 확정은 호출마다 settle_external_call.
CREATE FUNCTION claim_stale_calls(p_target text, p_older_than interval, p_limit integer)
RETURNS TABLE (id bigint, idempotency_key text)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE external_call c
     SET updated_at = now(), attempts = c.attempts + 1
   WHERE c.id IN (
           SELECT o.id
             FROM external_call o
            WHERE o.target = p_target
              AND o.state IN ('requested', 'calling')
              AND o.updated_at < now() - p_older_than
            ORDER BY o.updated_at
            LIMIT p_limit
              FOR UPDATE SKIP LOCKED)
  RETURNING c.id, c.idempotency_key;
$$;
