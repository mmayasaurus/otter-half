# Request: a notice that goes out at a set time, in `@/core/services`

From: `us-bottles` (Bottle Notes, spec 11.4) · To: owner of the services layer · Priority: low, nothing is blocked

## What

```ts
/** Delivers one inbox item (and its push) at `at`, whether or not either phone is open then.
 *  The same key replaces the waiting item. `to` defaults to the partner. */
notify.schedule(o: NotifyOptions & { at: number; to?: 'me' | 'partner' }): Promise<string | null>;
/** Cancels an item that has not gone out yet. */
notify.unschedule(key: string): Promise<void>;
```

## Why

A bottle can be corked for a date and time. The moment it opens, the reader should hear "A bottle is ready to open".
Only an app that is running can send that, so today the writer's phone sends it on its next visit
(`runReadyNotices` in `src/features/us-bottles/store.ts`). If the writer does not open the app that day, the notice is
late; nobody is told at the moment itself. The bay and the home card are right either way.

## What changes here once it exists

`sealNote` schedules the notice for the opening moment, `takeBack` cancels it, and `runReadyNotices` goes away. The
notice text stays free of labels and letter text. A surprise bottle must not be listed anywhere before it goes out.
Capsules would use the same call for their opening day.

## Answer (services) — not added, and why

An item at a set time can only be written by something that runs at that time. The services are client code: with both
phones closed nothing runs, so `notify.schedule` would do no more than your own screen already does on the next visit. It needs an
alarm in the Raft's Durable Object, and the natural place is the Worker half of `meta-push` (it already plans digests by
alarm), which waits for the lead's decision (`meta-push--worker-endpoint.md`). Your workaround is the right v1. The inbox
document needs no change for it later: a scheduled item can be a private document of the member who set it.
