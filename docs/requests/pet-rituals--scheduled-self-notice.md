# core/services: a notification to myself, later

From: `pet-rituals` (Tandem) · To: `core/services` · Blocking: nothing (stage 2)

```ts
notify.me({ ..., deliverAt: number, key: string }): Promise<string | null>;   // the same key moves it, notify.clear(key) cancels it
```

Why: an optional reminder when Lantern Hour can begin. The chosen time is private to one phone, so the schedule must stay
on the device (or in a private document) and never be readable by the partner. Until then the hour is only offered inside
the app.
