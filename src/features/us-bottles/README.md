# Bottle Notes (`us-bottles`)

Letters for each other that open now, at a moment you pick, on a key date, or "when…". Spec:
`docs/specs/us/us-bottles.md`. Seals, the opening sheet and the row cards come from `us-seal-kit`; rewards, keepsakes,
reactions, stickers and key dates from `us-common-kit`.

## What is built

**Milestone 1.** The bay with its three groups and live turning; the composer with autosaved private drafts, eight
papers, stickers, one captioned photo; the Cork sheet with four ways to open, zones, quick picks, key dates and
surprises; the corking scene; letters with react, reply, keep, tuck away, remove and undo; take back; From me; the
letter tin with search; the open-when stash with 30 ideas, own ideas, wishes and the crate; settings; the home card.

**Milestone 2.** The Year Capsule (capsule day, season, two sealed halves, a week of soft wax, the side-by-side reader
with this year's answers and "Did it come true?") and custom capsules (drops from both, one gallery on the day).

| File | Holds |
|---|---|
| `model.ts` | collections, limits, document types, refs, routes |
| `time.ts`, `logic.ts`, `capsule.ts` | every rule, pure and unit tested |
| `store.ts`, `capsuleStore.ts` | every write, notice and reward call |
| `useNotes.ts`, `useYear.ts`, `useIdeas.ts`, `useDraft.ts`, `usePhoto.ts` | live data for the screens |
| `papers.ts`, `tints.ts`, `ideas.ts`, `prompts.ts`, `copy.ts` | content |
| `Bottle.tsx`, `Tide.tsx`, `TinArt.tsx`, `bottles.css` | art and motion |

## The rule to keep

Opening a letter in private leaves no trace for its writer. Everything the writer could notice (reward, counter,
notice, reaction, reply, keepsake) goes through `announceOpened` or `tellFirst`. Check any new call against that;
`e2e.play.mjs` compares the writer's wallet, feed, stats and inbox before and after a private opening.

No label or letter text goes into a notification, feed line or log.

## Where it differs from the spec, and why

- **A tenth route, `/drop/:capsuleId`.** It makes the private draft for a capsule drop, the way `/new` does for a
  bottle, so a half-written drop survives a reload.
- **Built-in ideas are part of the app's own chunk**, not a lazy import: the Cork sheet needs them too. The "Couldn't
  unpack the ideas" state can therefore not occur and is not built.
- **Year Capsule, a half whose wax has set.** The spec shows my new answers under "Now", and also says my sealed half
  is not shown after a week. The second rule wins: "Now" then says this year's half is sealed.
- **Year Capsule, the last day before it opens.** Too late to add a half, not open yet: the card says when it opens.
- **The "Open when" stem.** "Open when" is the field's label rather than text inside the field.
- **Notice marks end in the member's id** (`n.<slot>.<me>`, spec: `n.<slot>`). `when.<day>` and `cap-ready.<id>` are the same
  slot for both of us, and the server refuses a private document whose id the partner already used: the second person got
  an error toast, and a capsule notice that was sent again every 30 seconds.
- **Tags on ready bottles take two lines**, not one: at three to a row, one line cut "For the tea break" to "For the tea…".
- **The bay asks the seal kit what is open** (`envelope.state`) instead of comparing times itself. The kit's clock ignores
  a phone clock moved by hand, so the bay never shows a bottle as ready that the opening sheet would refuse.
- **"Tell {name}" inside the opening sheet** is the seal kit's own button. On `/note/:id` it is ours.

## Known gaps

- "A bottle is ready" is sent by the writer's phone on its next visit, so it can be late
  (`docs/requests/us-bottles--self-notice.md`). The bay and the home card are always right.
- Taking a bottle back also removes it for a partner who read it privately (seal kit behaviour).
- A key-date bottle opens on that day on the reader's device, so travel can move it by up to a day.

## Later (not in v1)

Editing a corked bottle in place; a notice at the opening moment itself; handwriting; more papers; several photos; a
reader's copy that survives a take-back; "a year ago today" in the tin; a wave beside a fresh bottle; printing or
exporting letters; voice notes.
