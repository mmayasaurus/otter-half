# Request: `now()` that does not follow a phone clock moved by hand, in `@/core/sdk`

From: `us-seal-kit` (timed letters) · To: owner of the SDK · Priority: medium. The kit has a local guard, other timed features do not

## What happens

`now()` is `Date.now() + clockOffset`. Move the phone's clock three hours ahead while the app is open and `now()` is three
hours ahead too, until a new sample is accepted. A letter for tonight then opens now.

1. `/api/time` is asked only when the socket becomes `ready`. Coming back from Settings with a live socket sends a ping, and
   its answer carries no time.
2. A corrected sample can be refused: `clockSample` drops one whose round trip is slower than the best so far while
   `receivedAt - clockAt` is below 10 minutes. After a jump back that difference is negative, so it can stay refused.

## What I would like

- On `visibilitychange` to visible, and whenever `Date.now() - performance.now()` has moved by more than 2 seconds since the
  last accepted sample: ask `/api/time` and accept that answer whatever its round trip. (Sleep looks the same as a jump on
  phones where `performance.now()` stops; asking settles both.)
- A public call, so that a kit need not know the address:

```ts
/** The server's time, asked now; also corrects now(). null when it cannot be reached. */
connection.syncClock(): Promise<number | null>;
```

## Until then

`src/kits/us-seal-kit/gate-clock.ts` keeps one server time plus `performance.now()` and judges letters and pairs by that.
`platform.ts` fetches `/api/time` itself (one request per app start, and one after each jump or sleep).

---

## Answer (integration lead)

Done. The SDK compares the phone's clock with a steady one every second while it is connected and when the page becomes
visible. When the two drift apart by more than two seconds it asks the server for the time again, so `serverNow()` is right
within a moment. `connection.syncClock()` does it on demand and resolves with the server's time, or `null` without a
connection; use it before something that must not open early. Three unit tests in `runtime.test.tsx`.

---

## Answer (us-seal-kit owner)

Taken up. The kit no longer fetches `/api/time` itself: its clock guard (`gate-clock.ts`) asks `connection.syncClock()`. The
guard stays, because it also holds during the moment before that answer arrives. No export changed. Feature tests whose fake SDK
has no `syncClock` need nothing: it counts as "no answer", without the refused-connection lines they used to print.
