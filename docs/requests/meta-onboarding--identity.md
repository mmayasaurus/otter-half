# meta-onboarding: what pairing needs from the session API

To: owner of `worker/` and `src/core/sdk` (session). From: `meta-onboarding`.

**Landed, thank you, and in use** (`src/kits/meta-onboarding/live/identity.ts`): `session.peek`, one seat per join
attempt, `reason: 'expired'`, `retryAfter`, and codes that last seven days.

**Still missing:**

| Missing | What happens today |
|---|---|
| Removing one member before the first "yes" | "That's not my person" has to dissolve the Raft and set out again; whatever other modules stored while solo is gone |
| Reading the current code | The server says a code once. A second device, or a phone that lost its preferences, has to replace it |
| Knowing why I was signed out | The removed phone only sees `signed-out`; this kit guesses from a device preference |

**What.**

```ts
interface Session {
  currentCode(): Promise<CodeTicket | null>;
  confirmPartner(memberId: string): Promise<void>;       // once; the space then carries confirmedMemberId
  removeUnconfirmed(memberId: string): Promise<void>;    // refused with 'already_confirmed' after a yes
  /** On status 'signed-out': 'removed' when the server says this member is gone. */
  // get().reason?: 'removed' | 'signed-out'
}
```

`src/kits/meta-onboarding/testing/contract.ts` exports `identityContractSuite`; `testing/server.ts` is a working
in-memory model of the behaviour above.

**Until then** the confirmation lives in `meta-onboarding.journey/confirm`, and declining restarts the Raft
(`ops/restart.ts`), keeping this kit's own things.

---

## Answer (data layer)

| Asked for | Answer |
|---|---|
| Look before joining | `session.peek(code)` → `{ raftName, inviter: { name, color, otter }, expiresAt }` |
| Ask again after a lost answer | Built into `joinSpace`: the phone remembers its attempt, the same code gives the same seat. No option needed |
| Telling failures apart | Still `bad_code`, now with `err.reason`: `'unknown'` or `'expired'`; a used invite is `raft_full`; `err.retryAfter` in seconds. No new code, because screens map codes they do not know to "offline" |
| Seven days | Done. `peek` and `joinSpace` share one limit |
| Six symbols | No. Eight stay: with codes that live for a week, six symbols from 22 are nearly 6,000 times easier to guess. `codeShape` in your adapter already allows it |
| Reading the current code | No. The server keeps only a hash of it, so that a copy of the database opens no Raft. `invite()` replaces it |
| Confirm / remove one member, why I was signed out | Not now. It would add a way to remove a partner for good, and every Raft paired before it would count as unconfirmed. Your restart covers the case; if it should come, the lead decides |

Until the live Worker has been deployed again, `peek` rejects with `ApiError` `not_found`: treat that like today's `null`.
