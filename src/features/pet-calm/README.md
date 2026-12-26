# Still Water (`pet-calm`)

Small, private, offline ways to settle: paced breathing, a sense-by-sense sweep of the room, gentle muscle release,
quiet sound, and "In the Lee", a plain shelf for rough moments. Spec: `docs/specs/pet/pet-calm.md`.

## What is built (v1)

| Route | Screen |
|---|---|
| `/` | Menu: intent and length filters, recently used first, In the Lee (last row, or pinned) |
| `/breath`, `/breath/go` | All five patterns with their basis labels; one session on the calm kit's pacer |
| `/sweep` | Sense Sweep: 5, 4, 3, 2, 1 trays, Swap (remembered), Skip, Back |
| `/unknot` | Unknot: four or seven stops, squeeze or notice, hands-free or step by step |
| `/sound` | Listen: Swell and Drizzle on Kelp |
| `/lee/tide` | Let the tide take it: a field that is never stored |
| `/done` | One calm end for every tool: `CareToast`, Again, take it back, hand-offs, one suggestion |

Deep links, `from`, `item` and Lee mode follow section 3.0 of the spec.

## How it fits together

- `logic/` is pure and tested: menu, query parameters, counting (`careFor`), sweep, unknot, outbox, links.
- `store.ts` owns device memory and the one way a session ends (`useRunner`): `begin` leaves a note, `finish` logs
  at most once, moves to Done, and adds the entry id to the address when the log answers.
- `bridge.ts` holds every assumption about other modules.
- **Nothing here is synced.** The only shared effect is `logCare`. All other state is in `pet-calm.*` device prefs.
- **The vent text lives in `screens/Tide.tsx` state and nowhere else.** Please do not add a draft restore. The play
  script searches storage and all traffic for it.
- Lee and vent sessions are forced to *Just me* in `careFor`, not in the screens.

## Choices the spec leaves open, and small deviations

- `/done` also carries the variant (`seconds`, `stops`) and `early=1`, so "Again" and the quiet ending survive a
  reload.
- A Lee session started from a care item that my partner can see is logged **without** that item. The Cove engine
  logs an item's entry at the item's own share level, which would break "always just you".
- `CareToast` is drawn once by `App.tsx`, not in a slot on Done, so a session that ends on the way out is still
  shown on the next screen.
- The Lee's water line and the "In the Lee" glyph are plain SVG; the pebble ticks use `sfx.tone` because the kit's
  tick has one pitch.
- A session whose goal is already done today is logged again under its plain name **and at my calm default**, not at the
  goal's level: a goal my partner can see says nothing about an ordinary session.
- **The way back.** A link opened from a list in this module carries `via=here`, and Done then goes *back* in the history
  instead of opening the list again, so any number of sessions leave one Back between me and the way out. After a pattern
  from `/breath`, Done therefore returns to the pattern list; spec 4.3 says "to the menu". With `from`, Done replaces its own
  entry with the module that sent me.
- **Double taps.** Buttons that change the screen or the tray ignore taps for 400 ms after a change (`ui/tap.ts`).
  "Found one" does not: fast is fine there. Scripts have to wait too (`settled` in `e2e.play.mjs`).
- The five trays always stand in one row; spec 9 lets them wrap to two lines. At very large text their names go, not the row.
- **Large text** (`ui/calm.css`, container queries in rem): the sweep's footer stacks with the main button on top, "Finish
  here" moves from the header to the end of the page, headers keep 44 px buttons and drop their second line.
- A sweep in which nothing was found ends on a neutral line, without the success buzz.
- The kit's step cards draw a plain otter. `ui/OwnOtter.tsx` puts my own in the slot they offer and `calm.css` hides the
  plain one, until `docs/requests/pet-calm--step-otter-member.md` is answered. If the kit's markup changes, the worst case
  is two otters.
- `App.tsx` registers the area "cove" for its own routes, as the Cove kit does for all of `pet-`, because on a cold start
  either of the two may load first.
- On Unknot the otter draws in and melts by a CSS rule that follows the words of the kit's timer (`ui/calm.css`),
  because `StepDeck` has no hook for it. If the kit changes its markup, the otter simply holds its pose.
- On Listen the otter bobs at its own pace, not with the level bars: the kit does not export the level.
- Leftovers are collected when the module opens on any screen, not only on the menu, so that a new session can never
  overwrite the note of an old one.

## Known gaps

- **On a cold start** (a reload or a notification straight into a tool) the SDK may send the exact address to my partner's
  phone, before any presence area is known. No screen shows it, but it leaves the phone
  (`docs/requests/pet-calm--presence-before-areas.md`). The play script counts how often. Moving about inside the app never does it.
- **Two long options** in a `SegmentedControl` are cut before they stack; `.pcl-two` stacks them earlier
  (`docs/requests/pet-calm--segmented-two-long.md`).
- **Forage** has launch rows for all eight tools of v1. The three `pause-*` rows of
  `docs/requests/pet-calm--launch-rows.md` are still open and only matter for stage 2.
- **"Breathe with {partner}"** lands on Tandem's breath menu; its live duet is that module's later stage.
- **The play script takes minutes**, because the sessions in it are real ones. What it cannot provoke is covered by
  component tests instead: a refused care log and its line on the menu, a gentle day, the Lullaby Count cap, a phone with
  its music off (`store.test.tsx`, `screens/screens.test.tsx`).

## Later

Stage 2: the three small pauses, "Both of us, this phone", a share dial for one session, and "Send as a favourite"
(waits for `docs/requests/pet-calm--favourite.md`; the link builder and the receiving banner are ready).
Then: the sound mixer and more soundscapes, a three-tray sweep, a bedtime Unknot read aloud for two.
