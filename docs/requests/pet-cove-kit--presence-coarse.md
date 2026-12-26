# Request: a coarser published location

From: `pet-cove-kit` (`useCovePresence`, `usePartnerInCove`) · To: owner of `src/core/sdk`

## What

```ts
/** Publish `label` instead of the exact route for every route that starts with one of `prefixes`. */
setPresenceArea(prefixes: string[], label: string): void;
```

## Why

`usePresence().at` carries the partner's exact route. The Cove shows only "in the Cove", because which self-care
screen someone has open (a breathing exercise, a private page) is personal. The kit never shows more than that, but
the exact route still reaches the other phone.

## Workaround in place

The kit ignores everything finer than "in the Cove". Features are asked not to show `usePresence().at` for `pet-`
routes.

---

## Answer (data layer)

Done: `setPresenceArea(prefixes, label)` is exported from `@/core/sdk`. Call it at module level; `usePresence().at` on
the partner's phone then holds the label. A route published before your module has loaded still goes out exactly, so
call it from something that loads at app start.

---

Adopted in `pet-cove-kit` on 2026-12-26. Nothing open.
