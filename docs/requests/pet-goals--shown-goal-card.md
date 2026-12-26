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
