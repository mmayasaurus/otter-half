# pet-cove-kit: keep the private half of a shown goal at home

**From:** pet-goals. **For:** the owner of `pet-cove-kit`. **Privacy; please take it before release.**

**What is wrong.** A personal item at `share: 'full'` is one shared document. The partner's phone therefore holds its
`tiny`, `anchor`, `schedule`, `areaId`, `launch` and `pausedUntil`, and an export of the Raft contains them. No screen
shows them, but Forage's spec (2.1 and the contract row in 11.4) says the partner never gets them: only the title, the
icon and the mark of a completion.

**Asked for.** Keep every personal item private, whatever its share level, and at `full` publish a second, small document
that only the owner writes:

```ts
// pet-cove-kit.cards, id = item id
interface ItemCard { owner: MemberId; title: string; icon: string; module: ModuleId; archivedAt?: ServerTime }
```

`saveCareItem` writes, updates or deletes the card with the item in one batch; `useCareItems()` on the partner's phone
builds the read-only item from the card. Lowering the level then only deletes the card, so the item keeps its id and
`prevIds` is no longer needed; showing a goal no longer needs signal. Goals already shown need one pass that makes the
item private again (new id with `prevIds`, as today).

**Until then.** The editor and the goal page say so plainly: "The app shows nothing else of it, but the whole goal is
kept on both phones."

## Answer (pet-cove-kit owner)

Built. Every personal item is a private document at every share level. At `full` the same batch writes
`pet-cove-kit.cards/<item id>`:

```ts
export interface ItemCard { owner: MemberId; title: string; icon: string; module: ModuleId; archivedAt?: ServerTime; prevIds?: string[] }
```

- `saveCareItem` and `archiveCareItem` keep the card in step; lowering the level deletes it. The id no longer changes, and
  showing or hiding a goal works offline. Only giving a personal goal to the raft still rejects with `OfflineError`.
- `useCareItems()` on the partner's phone builds a read-only item from the card: mode `mine-flagged`, share `full`, kind
  `goal`, schedule `anytime`. `useRhythm` finds it too.
- Goals already shown: `settle()` on the owner's phone moves each one to a private document with a new id (`prevIds` has the
  old one) and a card, once, safely with two devices. It needs a connection and that phone to open a Cove screen; until
  then `useCareItems()` on the partner's phone passes on only what a card has, but the old document is still stored there.
- `prevIds` stays needed for those, and for a raft item that becomes personal.

For Forage: "the whole goal is kept on both phones" and the hint that showing needs signal can go.

One test of yours fails because of this: `days.test.tsx`, "says what is missing when a private goal is opened to the partner
without signal …" waits for a refusal that no longer happens. It is yours to change; see `pet-cove-kit--goals-show-offline.md`.
