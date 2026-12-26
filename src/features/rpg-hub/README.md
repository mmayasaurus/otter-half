# rpg-hub — The Gentle Latitudes (Adventure home)

The front door of the Adventure: the prologue and the roster, the chart, one big button that always has something to do, the news of
the other end, the shared settings and the four ceremonies. Spec: `docs/specs/rpg/rpg-hub.md`.

## Files

| File | Holds |
|---|---|
| `resolve.ts` | `resolveNext`: the next tiny thing, one list of rules (spec 4.4). Pure |
| `derive.ts` | the chart, the four beats, tiles, tuning, the Kettle, ceremonies. Pure |
| `recap.ts` | the Yarn so far. `yarnFacts` is the only place that knows which data keys other modules write. Pure |
| `selectors.ts` | pure readers over `rpg-save` documents (titles, second halves, halves that are mine, the Slate) and their hooks |
| `input.ts` | `useHub()`: gathers it all once, for Home and for the home card |
| `seen.ts` | `rpg-hub.seen/{me}`, private: what I have already been shown |
| `asks.ts` | `rpg-hub.asks/{member}`, shared: the gentler ask and the Kettle depth; keeps the campaign's tuning in line |
| `today.ts` | the today item and the notice filter. Loaded at every app start, so no import from the rpg kits (tested) |
| `actions.ts` | `useGoTo`, `useActs`: the transactions behind the buttons |
| `strings.ts` | every word, linted by `strings.test.ts` |
| `Home.tsx` and the blocks, `FirstRun.tsx`, `Ceremonies.tsx`, `SettingsBlock.tsx`, `Widget.tsx` (+ lazy `WidgetBody.tsx`) | screens |
| `keepsakes.ts` | Keystones and number lines, data only |
| `dev.tsx` | dev builds only: `/kit`, `/art`, `/dev/seed` (a ready-made Tender), `/dev/walk` (plays stops without their screens), `/dev/home` (the home card and today line) |

## Shared contract

`rpg-hub.asks/{memberId}` = `{ v: 1, gentler: boolean, kettle: 'sparks' | 'embers' | 'deep-coals' }`, written by its member only. A
missing document counts as `false` and `'embers'`. The Kettle goes as deep as the shallower of the two.

## Facades used

`@/core/consent` (`MutualSwitchRow`, `useMutualSwitch`), `@/core/notify` (`useInbox`) and the `KeepsakesManifest` type of
`@/core/keepsakes`. They exist, so the fallbacks of spec section 7 were not needed.

## Deviations from the spec, and why

- **A turn notice counts until it is resolved.** Spec 4.10 says "read or unread". The inbox keeps resolved notices, so the today item
  skips those with `resolvedAt`; otherwise a finished turn would stay on the list for ever.
- **`onContinueWithFray` is always given to `TogetherCard`.** The card draws its countdown line only when it has that callback, and
  shows the button itself only once the wait is over. The result is what 4.6 describes.
- **A sealed fork pick whose wait is over offers the fork again.** The table in 4.4 has no row for `myVote` without `voteWaiting`.
- **A run is offered once.** `my-half` replaces a `resume` or "for two" row of the same run.
- **`learn` and `sheet` are never both among the "Or:" things**: they open the same page.
- **An unwatched line is drawn slack until its ceremony starts.** The map starts to light a line the moment it hears `justLit`.
- **A partner who joins later gets only the `sworn` card** even when the prologue was read long before; closing it takes over everything
  tied and earned so far (spec 4.9, "gets `sworn` and nothing else").
- **A level without unlocks has one button**, "Lovely": there is nothing new to see.
- **A ceremony that is up stays up** when an earlier kind arrives meanwhile; the newcomer is next.
- **Ceremonies wait while a sheet is open**, and the back gesture leaves the hub instead of closing them; the card is there next time.
- **The chapter card stays while content loads** (the manifest has its title), with only its last line as a placeholder.
- **The recap leaves out `hero.sworn`**: the "tied on" card has just told it, and counting both oaths read oddly.
- Dabble's third aside says "inside a barrel" and the open-table line says "as drafts": the lint bans "behind" and "them".
- `recapView` takes `label(id)` for any content id, not only `skillName`.
- Two Keystones of spec 6.7 (fish, meals) wait for the features that count them.

## Checks

`node scripts/check.mjs rpg-hub` (unit tests) and `node scripts/play.mjs rpg-hub` (two phones; add `--theme dark --w 360`). The scenario goes
through the real doors of `rpg-story` and `rpg-expedition`; the stops themselves are played on `/dev/walk`.

## Known gaps

- "Deep Coals" can be picked and is shown as the depth when both pick it, but `rpg-campfire` v1 deals nothing deeper than Embers yet.
- The notice switches work on the receiving phone; a push to a closed app is not covered (`docs/requests/rpg-hub--mute-per-feature.md`).
- Keystones move once `rpg-save` mirrors its counters (`docs/requests/rpg-hub--open-runs-and-halves.md`).
- Doors to modules that are not built answer with a toast. Tiles for them are not drawn.

## Later (spec 11.7)

Tide-of-the-week flourishes, richer ceremonies, an animated replay in the recap, the Cove otters reading along, a "match our pace"
hint in chapter 6, re-readable scenes on the island sheet, craft halves and festivals on the "For two" card, starting over and exporting
the Yarn, a remembered map fold.
