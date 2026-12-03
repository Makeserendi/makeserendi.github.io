-- ledger.sql — 포인트 원장. 잔액 칼럼은 두지 않는다. 잔액 = 원장 합계.
-- PostgreSQL 15 이상에서 실행. 격리 수준은 기본값 READ COMMITTED 를 전제로 한다(spend.sql 이 검사).

-- 회원 지갑: 잔액을 저장하지 않는다. 차감할 때 이 행을 잠가 같은 지갑의 차감을 한 줄로 세운다.
CREATE TABLE member_wallet (
  member_id  bigint NOT NULL,
  wallet     text   NOT NULL CHECK (wallet IN ('general', 'publish')),
  PRIMARY KEY (member_id, wallet)
);

-- 교환 상품: 가격은 서버의 이 표에서만 읽는다. 요청 본문으로 가격을 받지 않는다.
CREATE TABLE product (
  id      text    PRIMARY KEY,
  name    text    NOT NULL,
  price   integer NOT NULL CHECK (price > 0),   -- 차감할 포인트
  active  boolean NOT NULL DEFAULT true
);

-- 원장: 적립 · 차감 · 교환 · 후원 · 조정 · 환원이 모두 한 줄씩 쌓인다.
CREATE TABLE point_ledger (
  id               bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id        bigint      NOT NULL,
  wallet           text        NOT NULL,
  amount           integer     NOT NULL CHECK (amount <> 0),        -- + 적립 / - 차감
  kind             text        NOT NULL CHECK (kind IN ('earn', 'exchange', 'support', 'adjust', 'reversal')),
  state            text        NOT NULL CHECK (state IN ('hold', 'done', 'reversed')),
  idempotency_key  text        NOT NULL,
  reverses_id      bigint      REFERENCES point_ledger (id),        -- 환원 행이 되돌리는 원 행
  reason           text,                                            -- 수동 조정 사유 (필수는 아래 CHECK)
  actor            text,                                            -- 담당자 (수동 조정 · 결제 취소)
  created_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (member_id, wallet) REFERENCES member_wallet (member_id, wallet),
  CONSTRAINT point_ledger_idempotency_key_key UNIQUE (idempotency_key), -- 같은 요청은 한 번만
  CONSTRAINT adjust_needs_reason CHECK (kind <> 'adjust' OR (reason IS NOT NULL AND actor IS NOT NULL)),
  CONSTRAINT reversal_points_back CHECK ((kind = 'reversal') = (reverses_id IS NOT NULL))
);

-- 한 행은 한 번만 되돌린다 (취소 버튼을 두 번 눌러도 환원 행은 하나).
CREATE UNIQUE INDEX point_ledger_one_reversal ON point_ledger (reverses_id) WHERE reverses_id IS NOT NULL;
CREATE INDEX point_ledger_member_wallet ON point_ledger (member_id, wallet);
CREATE INDEX point_ledger_hold ON point_ledger (created_at) WHERE state = 'hold';

-- 원장 행은 지우지 않고, 금액 · 지갑 · 키도 고치지 않는다. 바뀔 수 있는 것은 상태(hold → done | reversed)뿐이다.
CREATE FUNCTION point_ledger_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'point_ledger rows are never deleted; add a reversal row';
  END IF;
  IF NEW.amount <> OLD.amount OR NEW.wallet <> OLD.wallet OR NEW.member_id <> OLD.member_id
     OR NEW.idempotency_key <> OLD.idempotency_key OR NEW.kind <> OLD.kind THEN
    RAISE EXCEPTION 'point_ledger rows are append-only';
  END IF;
  IF OLD.state <> 'hold' AND NEW.state <> OLD.state THEN
    RAISE EXCEPTION 'only hold rows can change state';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER point_ledger_append_only
  BEFORE UPDATE OR DELETE ON point_ledger
  FOR EACH ROW EXECUTE FUNCTION point_ledger_append_only();

-- 잔액은 계산한다. 잡아 둔(hold) 차감은 이미 쓸 수 없는 포인트다.
--   쓸 수 있음 = 모든 행의 합계
--   확인 중    = 잡아 둔 차감의 크기
--   원장 합계  = 확정 · 환원된 행의 합계  →  원장 합계 = 쓸 수 있음 + 확인 중
CREATE VIEW wallet_balance AS
SELECT member_id,
       wallet,
       COALESCE(sum(amount), 0)                                 AS available,
       COALESCE(-sum(amount) FILTER (WHERE state = 'hold'), 0)  AS pending,
       COALESCE(sum(amount) FILTER (WHERE state <> 'hold'), 0)  AS ledger_total
FROM point_ledger
GROUP BY member_id, wallet;
