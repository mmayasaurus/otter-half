# Looking Pool (`pet-wardrobe`)

Dress your otter over still water, keep outfits, change the coat and name, read how the otter has grown, and visit
your partner's otter. Spec: `docs/specs/pet/pet-wardrobe.md`.

## What is built (all of v1)

- **Frame**: otter, reflection, ripples, pose button, "Surprise me", "Save this as a look", matching chip with glints.
- **Dress** (`/`, `?slot=`, `?item=`): eight slots, pieces I own or the Raft owns, a try-on draft, "Wear this", info sheet.
- **Coat** (`/coat`, `?focus=name`): the otter kit's creator in edit mode; only changed fields are written.
- **Looks** (`/looks`): private saved looks; one-tap wear with undo, rename, update, delete with undo.
- **About** (`/about`, `?focus=keepstone|bib`): name, stage, tide days, timeline, baby coat, traits, duo title, keepstone, bib.
- **Partner's otter** (`/partner`): the same page in `readOnly` mode plus "Wearing now". No counts, no controls.
- **Ceremony** (`/ceremony/:stage?who=<memberId>`): four beats, once per stage, replays from the timeline, invitation.

## Files

| File | What |
| --- | --- |
| `Ceremony.test.tsx` `CoatTab.test.tsx` `OtterPage.test.tsx` `e2e.play.mjs` | Pace of the ceremony and fit of every stage; a creator that cannot be fetched; what a visitor may see; two phones |
| `own.ts` `draft.ts` `outfit.ts` `surprise.ts` `duo.ts` `about.ts` | Pure logic, tested in `logic.test.ts` |
| `content.ts` | Every sentence and word list, tested in `content.test.ts` |
| `store.ts` | Drafts, last slot, surprise counter, live-region text: memory only, cleared by a reload |
| `bridge.ts` `links.ts` | Seams to the kits, my marks and prefs, routes |
| `actions.ts` | Every write: outfits, coat, looks, reward, invitation |
| `App.tsx` | Routes, the shared frame, the ceremony check |
| `*Tab.tsx` `OtterPage.tsx` `PartnerPage.tsx` `Ceremony.tsx` `PoolScene.tsx` `Tile.tsx` `SlotGlyph.tsx` `pool.css` | Screens |

## Data

- `pet-wardrobe.looks` (private): `{ v: 1, name, worn, coat?, wornAt? }`.
- `pet-wardrobe.me/{memberId}` (private): `{ mine?, theirs? }`, stage indexes of the ceremonies already seen.
- Setting `pet-wardrobe.prefs`: `{ autoCeremony, pose }`.
- The otter itself is written only through the otter kit. Reward: 3 Shells, once, for a member's first saved look.

## Deviations from the spec

- **Save dialog**: its own `Dialog` instead of `promptDialog`, which cannot hold the "Remember the coat too" checkbox.
- **Unnamed otter**: "Keep this otter" is offered on the Coat tab before anything is changed, so the suggestion can be
  accepted as it is.
- **A piece that is worn but no longer owned** is still listed in its slot, so it can be seen and taken off.
- **Short screens** (up to 700 px high) get a smaller scene.
- **Every growth stage fits the scene**: the kit draws all stages in one box, so the scene scales that box and moves the
  feet per stage (`fitSize`, `footOf`). Without this a grown otter's hat left the picture.
- **Ceremony taps**: a tap within 450 ms of the story moving by itself is ignored, so no beat is skipped unseen. The last
  beat has "Lovely" in place of "Skip"; both would do the same there.
- **The Coat tab's creator** is fetched quietly once the pool has settled, so that all four tabs work offline after one visit.
  If it could not be fetched, only that tab says so. Wanted from the kit: `docs/requests/pet-wardrobe--creator-offline.md`.
- **Screen readers** cannot be detected by a page. The ceremony stops advancing by itself at the first key press.
- **Reward reason** is "First look saved", not the spec's `pet.wardrobe.first-look`: the shell shows the reason to people in
  the toast and the ledger. The idempotency key is the spec's.

## Known gaps

- No two-otter wearable can be owned yet: the goods kit lists its two duo wearables as "later" and the otter kit has no
  drawing for them. The matching sparkle is complete but cannot appear in daily use. The scenario marks the cap as a
  pair in both pages' memory to exercise it.
- An item's `variant` is not shown when worn: `docs/requests/pet-wardrobe--worn-tint.md`.

## Later

Keepstone wear marks (needs `docs/requests/pet-wardrobe--long-voyage-count.md`), foraging specialty and pair lines, lend a
look, dress alike, bib match, wish row on the partner's page, worn tints, ordering and pinning looks, a paw print left on a
watched ceremony, a home widget.
