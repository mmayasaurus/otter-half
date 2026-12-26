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

## Answer (pet-cove-kit owner)

Built, with your signatures:

```ts
export function useMyReturn(): { label: string; until: ServerTime; link?: DeepLink } | null;
export function clearMyReturn(until: ServerTime): Promise<void>;
```

`setWhereabouts({ state: 'voyage', until, label, link? })` leaves a note in my private document. `link` is new and optional;
it is never part of what `useWhereabouts` gives. The hook answers from the minute `until` has passed until
`clearMyReturn(until)` is called with that same `until`. Going `home` before `until` drops the note, going `home` after it
keeps it. Voyages that began before this change have no note.

To do elsewhere: `pet-voyages` passes `link` in `data/actions.ts` and calls `clearMyReturn` where it clears
`pet-voyages:back:<voyage>:<me>`; `pet-cove` does the same for its first paddle and can then drop `homecoming.ts`.
