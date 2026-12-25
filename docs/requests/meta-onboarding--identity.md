# meta-onboarding: what pairing needs from the session API

To: owner of `worker/` and `src/core/sdk` (session). From: `meta-onboarding`.

**Why.** Launch Day runs on today's `session.*` through one adapter, `src/kits/meta-onboarding/live/identity.ts`.
Everything the server cannot do yet costs the couple something real:

| Missing | What happens today |
|---|---|
| Looking at a code before joining | The joiner is not told whose Raft it is until they are aboard; "not my person?" can only be asked by the first member |
| Asking again after a lost answer | If the reply to `joinSpace` is lost, the seat is taken by a member no phone owns. The code then answers `raft_full` |
| Telling failures apart | `bad_code` covers unknown, used and expired codes, so the person gets one vague line for three situations |
| Reading the current code | The server says a code once. A second device, or a phone that lost its preferences, has to replace it |
| Removing one member before the first "yes" | "That's not my person" has to dissolve the Raft and set out again; whatever other modules stored while solo is gone |
| Knowing why I was signed out | The removed phone only sees `signed-out`; this kit guesses from a device preference |

**What.**

```ts
interface Session {
  peek(code: string): Promise<{ raftName: string; inviter: Pick<Member, 'name' | 'color' | 'otter'>; expiresAt: number }>;
  joinSpace(code: string, me: MemberInit, opts?: { attemptId?: string }): Promise<Space>; // same attemptId, same seat
  currentCode(): Promise<CodeTicket | null>;
  confirmPartner(memberId: string): Promise<void>;       // once; the space then carries confirmedMemberId
  removeUnconfirmed(memberId: string): Promise<void>;    // refused with 'already_confirmed' after a yes
  /** On status 'signed-out': 'removed' when the server says this member is gone. */
  // get().reason?: 'removed' | 'signed-out'
}
```

Errors as `ApiError.code`: `bad_code` (never existed or replaced), `code_expired`, `raft_full`, `rate_limited` with
`retryAfter` in seconds.

Codes: six symbols from `TIDE_ALPHABET`, good for seven days (a code is often sent in the evening and read at the
weekend). `src/kits/meta-onboarding/tideCode.ts` has no imports, so the Worker can use `generateTideCode` as it is.
`peek` and `joinSpace` should share one rate limit.

`src/kits/meta-onboarding/testing/contract.ts` exports `identityContractSuite`, which a new adapter has to pass;
`testing/server.ts` is a working in-memory model of the behaviour above.

**Until then** the confirmation lives in `meta-onboarding.journey/confirm`, and declining restarts the Raft
(`ops/restart.ts`), keeping this kit's own things.
