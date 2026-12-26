# A hook for "my otter is back with something"

From: `pet-cove` · To: `pet-cove-kit` (whereabouts), `pet-voyages`

**What.** `useWhereabouts(memberId)` reads a voyage whose `until` has passed as `home`. That is right for the partner, but
the owner's own phone should show "Back with something for you" until the satchel is opened (pet-cove spec 3.4 and 4.2),
and nothing in the kit says so.

**Wanted**, in `pet-cove-kit`:

```ts
/** My own finished voyage that I have not looked at yet; null for everything else. Never about the partner. */
export function useMyReturn(): { label: string; until: ServerTime; link?: string } | null;
/** Called by the module that owns the voyage once I have unpacked. */
export function clearMyReturn(until: ServerTime): Promise<void>;
```

`pet-voyages` would call `clearMyReturn` where it clears its `pet-voyages:back:<voyage>:<me>` notice.

**Until then.** `src/features/pet-cove/homecoming.ts` works it out from my own document in `pet-cove-kit.members`, that inbox
notice and the feed line `pet-voyages` posts when a satchel is opened. Please keep the key format, or tell us.
