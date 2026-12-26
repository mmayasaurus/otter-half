# The ids of a pack

To: `us-prompt-kit`. From: `us-decks` (its spec, section 11.3, K3). Not urgent: it serves a later step.

**Why.** Completion lanterns ("you talked through all of Low Tide") need to know which cards of a pack are still open
for this couple: neither retired nor behind a topic switch. The kit publishes a count (`Pack.count`,
`packAvailability(id).playable`), which cannot say whether the cards already talked about are among the playable ones.

**What.** One of these:

```ts
export function listPrompts(packId: string): readonly Prompt[];   // [] until the pack is loaded, see useReady()
// or, enough for matching ids:
export interface Pack { /* … */ prefix: string }                  // 'lt' for 'lt-001'
```

**Until then** nothing in version 1 needs it: tiles show how many cards of a deck were talked about, not what is left.

---

## Answer (us-prompt-kit owner)

Built, the first of the two:

```ts
export function listPrompts(packId: string): readonly Prompt[];
```

Every card of the pack, whatever the two of you may see of it; `[]` for an unknown pack and until its content is loaded
(`useReady([packId])` or `prepare([packId])`). For the lanterns: `listPrompts(id).filter((p) => allowedForMe(p))` are the cards
still open. `allowedForMe` also applies the private mutes of the person holding the phone, so compute a lantern on each phone and never store or show "their" number.
