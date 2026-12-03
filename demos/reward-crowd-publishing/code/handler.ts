// handler.ts — 쿠폰 교환 Lambda 핸들러 (축약). 재시도가 와도 같은 키는 첫 결과를 돌려준다.
// tsc --strict --noEmit 통과. DB · 공급사 클라이언트는 주입받는다(실제는 서버리스용 연결 풀 + 공급사 SDK).
// 회원 번호는 API 게이트웨이 인증기(authorizer)가 검증한 세션에서만, 가격은 DB 상품 표에서만 읽는다.
// 요청 본문에는 상품 id 하나만 받는다. 본문에 다른 값이 있어도 읽지 않는다.

export interface HttpEvent {
  headers: Record<string, string | undefined>;
  body: string | null;
  // 인증기가 세션 토큰을 검증한 뒤 채운다. 클라이언트가 바꿀 수 없다.
  requestContext: { authorizer?: { memberId?: string } };
}
export interface HttpResult {
  statusCode: number;
  body: string;
}

// 문장 하나 = 자동 커밋 트랜잭션 하나. 아래 SQL 함수가 각각 한 트랜잭션 안에서 잠그고 쓴다.
export interface Db {
  query<Row>(sql: string, params: readonly unknown[]): Promise<{ rows: Row[] }>;
}
export interface DbError {
  code?: string; // PostgreSQL SQLSTATE
}

export type IssueOutcome =
  | { kind: 'issued'; couponNo: string }
  | { kind: 'rejected'; reason: string }
  | { kind: 'no-response' }; // 시간 초과 · 연결 끊김: 발급됐는지 모른다

export interface CouponProvider {
  // orderId 로 멱등: 같은 orderId 로 두 번 불러도 쿠폰은 한 장.
  issue(orderId: string, productId: string): Promise<IssueOutcome>;
  lookup(orderId: string): Promise<IssueOutcome>;
}

type CallState = 'requested' | 'calling' | 'done' | 'failed';
interface ExchangeRow {
  call_id: string;
  applied: boolean;
  call_state: CallState;
  provider_ref: string | null;
}

const json = (statusCode: number, data: unknown): HttpResult => ({
  statusCode,
  body: JSON.stringify(data),
});

// 본문에서 꺼내는 것은 상품 id 하나뿐이다.
function productIdOf(raw: string | null): string | null {
  if (raw === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== 'object' || v === null) return null;
  const id = (v as { productId?: unknown }).productId;
  return typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id) ? id : null;
}

// 세션의 회원 번호 (인증기가 넣은 값). 없으면 401.
function sessionMember(event: HttpEvent): string | null {
  const id = event.requestContext.authorizer?.memberId;
  return id !== undefined && /^\d{1,18}$/.test(id) ? id : null;
}

const sqlState = (e: unknown): string | undefined =>
  typeof e === 'object' && e !== null ? (e as DbError).code : undefined;

const view = (state: CallState, ref: string | null): HttpResult =>
  json(state === 'done' || state === 'failed' ? 200 : 202, { state, couponNo: ref });

export function createExchangeHandler(db: Db, provider: CouponProvider) {
  return async (event: HttpEvent): Promise<HttpResult> => {
    const memberId = sessionMember(event);
    if (memberId === null) return json(401, { error: 'login required' });
    const key = event.headers['idempotency-key'];
    const productId = productIdOf(event.body);
    if (!key || productId === null) return json(400, { error: 'idempotency-key and productId required' });

    // 1단계 요청 기록: 가격은 product 표에서, 포인트를 잡아 두고(hold) 호출 행을 만든다. 함수 안 한 트랜잭션.
    let first: ExchangeRow | undefined;
    try {
      const res = await db.query<ExchangeRow>('SELECT * FROM exchange_coupon($1, $2, $3)', [memberId, productId, key]);
      first = res.rows[0];
    } catch (e) {
      const code = sqlState(e);
      if (code === 'RW001') return json(409, { error: 'insufficient points' });
      if (code === 'RW002') return json(404, { error: 'unknown product' });
      if (code === 'RW003') return json(409, { error: 'idempotency key already used' });
      throw e;
    }
    if (!first) return json(409, { error: 'idempotency key already used' });

    // 재시도 · 두 번 누름: 원장에 다시 쓰지 않고 첫 요청의 결과를 그대로 돌려준다.
    if (!first.applied) return view(first.call_state, first.provider_ref);

    // 2단계 외부 호출 (잠금 밖). 상대에게도 같은 키를 주문번호로 보내 상대 쪽 중복 발급도 막는다.
    await db.query('SELECT start_external_call($1)', [first.call_id]);
    const outcome = await provider.issue(key, productId);

    // 응답이 없으면 확정하지 않는다. 포인트는 잡아 둔 채로, 정기 배치가 lookup 으로 확정한다.
    if (outcome.kind === 'no-response') return json(202, { state: 'calling' });

    // 3단계 결과 확정 (done → 원장 확정, failed → 환원 행 추가). 이미 확정됐으면 아무것도 바꾸지 않는다.
    const result = outcome.kind === 'issued' ? 'done' : 'failed';
    const ref = outcome.kind === 'issued' ? outcome.couponNo : null;
    const settled = await db.query<{ settle_external_call: CallState }>('SELECT settle_external_call($1, $2, $3)', [
      first.call_id,
      result,
      ref,
    ]);
    return view(settled.rows[0]?.settle_external_call ?? result, ref);
  };
}

// 정기 배치(스케줄러): 확인 중으로 5분 넘은 호출을 상대 시스템에 다시 조회해 확정한다.
// 고르기는 짧은 트랜잭션 하나, 조회는 잠금 밖, 확정은 호출마다 따로. 한 건이 실패해도 나머지는 확정된다.
export function createRecheckHandler(db: Db, provider: CouponProvider) {
  return async (): Promise<{ settled: number; stillOpen: number; errors: number }> => {
    let settled = 0;
    let stillOpen = 0;
    let errors = 0;
    const open = await db.query<{ id: string; idempotency_key: string }>(
      "SELECT * FROM claim_stale_calls('coupon', interval '5 minutes', 100)",
      [],
    );
    for (const c of open.rows) {
      try {
        const found = await provider.lookup(c.idempotency_key);
        if (found.kind === 'no-response') {
          stillOpen += 1; // 다음 배치에서 다시
          continue;
        }
        const ref = found.kind === 'issued' ? found.couponNo : null;
        await db.query('SELECT settle_external_call($1, $2, $3)', [c.id, found.kind === 'issued' ? 'done' : 'failed', ref]);
        settled += 1;
      } catch {
        errors += 1; // 이 호출만 다음 배치로. 이미 확정한 호출은 그대로 남는다
      }
    }
    return { settled, stillOpen, errors };
  };
}
