#!/bin/sh
# 컨테이너 안에서 실행. psql 세션을 xargs -P 100 으로 한꺼번에 띄운다.
set -u
P="psql -X -q -t -A -v ON_ERROR_STOP=1 -U postgres -d demo"
A="psql -X -q -t -A -U api_user -d demo"
echo "== 적재: ledger.sql → spend.sql → external-call.sql =="
for f in ledger spend external-call; do $P -f /code/$f.sql >/dev/null && echo "$f.sql ok"; done
echo "== 시드 (같은 키 적립 두 번 → 두 번째 f) =="
$P -f /work/seed.sql 2>&1 | tr '\n' ' '; echo
echo "== API 역할 권한: 표 직접 쓰기 · 금액 인자 함수는 거절 =="
$A -c "INSERT INTO point_ledger (member_id, wallet, amount, kind, state, idempotency_key) VALUES (1,'general',-1,'exchange','done','x')" 2>&1 | sed 's/^psql:[^E]*//'
$A -c "SELECT * FROM spend_points(1, 'general', 1, 'exchange', 'cheap-1', 'hold')" 2>&1 | sed 's/^psql:[^E]*//'
echo "== 가격은 상품 표에서: 없는 상품 =="
$A -c "SELECT * FROM exchange_coupon(1, 'free-coupon', 'ex-nop')" 2>&1 | sed 's/^psql:[^E]*//'
echo "== 같은 키 100번 동시 (api_user, exchange_coupon(회원 1, 'coffee', 같은 키)) =="
seq 100 | xargs -P 100 -I{} $A -c "SELECT applied FROM exchange_coupon(1, 'coffee', 'ex-same-0001')" > /tmp/same.txt 2>&1
sort /tmp/same.txt | uniq -c
$P -c "SELECT count(*) AS rows_for_key, sum(amount) FROM point_ledger WHERE idempotency_key = 'ex-same-0001'"
$P -c "SELECT count(*) AS calls_for_key FROM external_call WHERE idempotency_key = 'ex-same-0001'"
echo "== 다른 키 100번 동시 (쓸 수 있는 15,000 P, 커피 5,000 P) =="
seq 100 | xargs -P 100 -I{} $A -c "SELECT applied FROM exchange_coupon(1, 'coffee', 'ex-diff-{}')" > /tmp/diff.txt 2>&1
echo "applied t: $(grep -xc t /tmp/diff.txt) · insufficient points: $(grep -c 'ERROR:  insufficient points' /tmp/diff.txt)"
$P -c "SELECT member_id, wallet, available, pending, ledger_total FROM wallet_balance WHERE member_id = 1 AND wallet = 'general'"
$P -c "SELECT count(*) AS negative_wallets FROM wallet_balance WHERE available < 0"
echo "== 남의 키로 재시도 (회원 2가 회원 1의 키) =="
$A -c "SELECT * FROM exchange_coupon(2, 'coffee', 'ex-same-0001')" 2>&1 | sed 's/^psql:[^E]*//'
echo "== REPEATABLE READ 에서는 차감을 거절 =="
$P -c "BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT * FROM spend_points(2, 'general', 1000, 'exchange', 'rr-1', 'done'); COMMIT;" 2>&1 | sed 's/^psql:[^E]*//' | head -1
echo "== 외부 호출 확정 (2단계 → 3단계, 같은 호출 두 번 확정) =="
CID=$($P -c "SELECT id FROM external_call WHERE idempotency_key = 'ex-same-0001'")
$A -c "SELECT start_external_call($CID)"
$A -c "SELECT settle_external_call($CID, 'done', 'CPN-0001')"
$A -c "SELECT settle_external_call($CID, 'failed', NULL)"
$A -c "SELECT settle_external_call($CID, 'maybe', NULL)" 2>&1 | sed 's/^psql:[^E]*//'
$A -c "SELECT settle_external_call(999999, 'done', NULL)" 2>&1 | sed 's/^psql:[^E]*//'
$P -c "SELECT id, state, provider_ref FROM external_call WHERE id = $CID"
echo "== 정기 배치: 고르기(짧은 트랜잭션) → 조회 → 실패 확정이면 환원 =="
$A -c "SELECT count(*) FROM claim_stale_calls('coupon', interval '0 seconds', 100)"
$A -c "SELECT count(*) FROM claim_stale_calls('coupon', interval '5 minutes', 100)"
FID=$($P -c "SELECT min(id) FROM external_call WHERE idempotency_key LIKE 'ex-diff-%'")
$A -c "SELECT settle_external_call($FID, 'failed', NULL)"
$P -c "SELECT l.amount, l.kind, l.state, l.reverses_id IS NOT NULL AS is_reversal FROM point_ledger l WHERE l.id IN (SELECT ledger_id FROM external_call_ledger WHERE call_id = $FID) OR l.reverses_id IN (SELECT ledger_id FROM external_call_ledger WHERE call_id = $FID) ORDER BY l.id"
echo "== 후원: 출판 + 일반 두 줄을 한 호출로 잡고 실패 확정 =="
$P <<'SQL'
BEGIN;
SELECT applied FROM spend_points(1, 'publish', 2000, 'support', 'sp-0001#publish', 'hold');
SELECT applied FROM spend_points(1, 'general', 1000, 'support', 'sp-0001#general', 'hold');
WITH c AS (INSERT INTO external_call (idempotency_key, target, member_id, amount) VALUES ('sp-0001', 'payment', 1, 7000) RETURNING id)
INSERT INTO external_call_ledger SELECT c.id, l.id FROM c, point_ledger l WHERE l.idempotency_key IN ('sp-0001#publish', 'sp-0001#general');
COMMIT;
SELECT settle_external_call((SELECT id FROM external_call WHERE idempotency_key = 'sp-0001'), 'failed', NULL);
SELECT amount, kind, state, idempotency_key FROM point_ledger WHERE idempotency_key LIKE 'sp-0001%' ORDER BY id;
SQL
$P -c "SELECT member_id, wallet, available, pending, ledger_total FROM wallet_balance WHERE member_id = 1 ORDER BY wallet"
echo "== 지우기 · 고치기 · 사유 없는 조정 거절 =="
$P -c "DELETE FROM point_ledger WHERE id = 1" 2>&1 | sed 's/^psql:[^E]*//'
$P -c "UPDATE point_ledger SET amount = 1 WHERE id = 1" 2>&1 | sed 's/^psql:[^E]*//'
$P -c "INSERT INTO point_ledger (member_id, wallet, amount, kind, state, idempotency_key) VALUES (1, 'general', 100, 'adjust', 'done', 'adj-1')" 2>&1 | sed 's/^psql:[^E]*//'
echo "== 원장 합계 = 쓸 수 있음 + 확인 중 (모든 지갑) =="
$P -c "SELECT count(*) FILTER (WHERE ledger_total <> available + pending) AS mismatched, count(*) AS wallets FROM wallet_balance"
