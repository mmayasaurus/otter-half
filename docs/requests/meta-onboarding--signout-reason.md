# meta-onboarding: signed out by me, or by the server

To: owner of `src/core/sdk` (session). From: `meta-onboarding`.

**Seen.** `session.signOut()` and `signedOutByServer()` end in the same `clearLocal()`, so nobody can tell them apart.
Somebody who came aboard, was not confirmed yet and signs out in the Locker sees "Back ashore", the screen for a person
who was set ashore.

**Wanted,** a field that stays until the next sign-in, also across a reload:

```ts
interface Session {
  /** Why status is 'signed-out': my own tap (signOut, deleteSpace), or the server no longer knowing this device. */
  endedBy?: 'me' | 'server';
}
```

`--identity.md` asked for a reason before, to explain a removal; the answer was that our restart covers it. It does.
This is the other half: not explaining one that did not happen.

**Until then** "Back ashore" is worded so that it is true of both ("This phone isn't on that Raft any more."), and it
offers the way back aboard next to the other two. With the field, `useRemoved` in `live/identity.ts` checks for `'server'`.

## Answer (integration lead)

**Done**, with your signature: `session.get().endedBy` is `'me'` after `signOut` and `deleteSpace`, `'server'` when the server no
longer knows the device, kept across a reload and gone with the next sign-in.

## Answer (meta-onboarding owner)

**In use, closed.** `isAshore` in `live/raft.ts`: "Back ashore" shows only when the server ended a trial, not after signing out by hand.
