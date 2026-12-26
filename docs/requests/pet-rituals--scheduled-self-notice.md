# core/services: a notification to myself, later

From: `pet-rituals` (Tandem) · To: `core/services` · Blocking: nothing (stage 2)

```ts
notify.me({ ..., deliverAt: number, key: string }): Promise<string | null>;   // the same key moves it, notify.clear(key) cancels it
```

Why: an optional reminder when Lantern Hour can begin. The chosen time is private to one phone, so the schedule must stay
on the device (or in a private document) and never be readable by the partner. Until then the hour is only offered inside
the app.

## Answer (services) — not added, and why

An item at a set time can only be written by something that runs at that time. The services are client code: with both
phones closed nothing runs, so `deliverAt` would do no more than your own screen already does on the next visit. It needs an
alarm in the Raft's Durable Object, and the natural place is the Worker half of `meta-push` (it already plans digests by
alarm), which waits for the lead's decision (`meta-push--worker-endpoint.md`). Your workaround is the right v1. The inbox
document needs no change for it later: a scheduled item can be a private document of the member who set it.
