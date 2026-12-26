# Raftwright (`arcade-raftwright`)

Block-fitting on a 7 x 9 raft deck, without a clock. Rows become planks, columns become masts, and a bundle that finishes
both is a cross-lash, which launches a section of the couple's fleet. Spec: `docs/specs/arcade/arcade-raftwright.md`.

## What is built

All of the spec's v1: Endless; Deck of 20 as a free run, Daily Dip and challenge; the open lumber pile with next tray, pile
sheet and fit promise; the Shared Deck (split tray, compare-and-set turns, turn notice, emotes, replay of the move you
missed, undo, launch); one-step undo; three comfort levels; drag and tap-to-place; the fleet counter, strip and gallery.

| Where | What |
|---|---|
| `logic/` | Pure rules, no React: `bundles` (the frozen table of 39 codes), `pile`, `deck`, `rules`, `runs` (a solo run's life), `shared` (the Shared Deck), `snap`, `marks`, `fleet`, `guard` (double taps) |
| `data/store.ts` | Every document read and write, and the once-only effects around them |
| `view/` | `Playfield` (pointer and picture for both boards), one canvas (`DeckCanvas`, `draw`, `anim`), DOM chrome |
| `screens/` | `Lobby`, `PlayScreen`, `SharedScreen`, `FleetScreen` |
| `content.ts` | Every word, including the 40 raft names |

Bundle codes, pile generation and scoring are a wire contract: a change needs a `RULES_VERSION` bump. `bundles.test.ts` and
`pile.test.ts` freeze them.

## Worth knowing

- **Launching a deck.** The launching phone keeps the joint best, moves the rope and posts the feed line. Each partner's own
  phone claims its launch Shells and statistics (`useLaunchShare`, on the lobby and on `/shared`). A new deck carries `prev`,
  so somebody who missed the launch still gets their share. `prev.facts` holds its summary, which that partner sees once
  before the new deck (`missedLaunch`, setting `launchSeen`). Decks replaced before this existed have no `facts`: no summary.
- **Fleet milestones** count settled sections only: one that "Take it back" could still remove is left out. A partner's solo
  deck is private, so when the newest section is theirs it is left to their phone to celebrate. In the rare case that they
  lashed, and I lashed after them while their undo was still open, my phone cannot know.
- **Reopening a solo deck.** The phone's cached copy can be a move behind the server (closed right after a placement, or
  played on another phone). The newer copy takes over as long as this one has not been touched (`isOtherState`), and a new
  run waits up to four seconds for the server's word that nothing was saved.
- **Both tapping "Launch" at once** counts as one launch; the slower phone sees the same summary, not a conflict message.
- **Double taps.** Placing or launching puts new buttons under the thumb. For 600 ms after a placement (`logic/guard.ts`) the
  strip, the pile button and the deck's emotes ignore taps; "Take it back" does not. "Build another" wakes up after 800 ms.
- **Leaving** always goes through `useLeave` (`view/bits.tsx`): it closes the pause sheet, waits for the sheet's history entry
  to go, then steps back. Replacing the route instead would leave the game one Back press behind the lobby.
- **"Have I seen this?"** goes through `useRemembered`, never a bare `useMySetting`: that one returns its fallback until it
  has loaded, which made the replay and the fleet's arrival repeat after a reload.
- **Dark theme.** `drawWood` gives tarred planks a light rim and `drawSeams` lights the edge of every groove, because dark on
  dark did not show. Draw planks with `drawWood`, not with the kit's `drawPlankCell`.
- **`window.__raftwright`** exists in development builds only. The two-phone scenario uses it to find cells on the canvas.

## Differences from the spec

- `ArcadeShell` gets `saved`: a deck is stored after every bundle, so leaving asks nothing (the kit's question says the score
  is lost, which is untrue here). The settings block says that comfort applies to the next deck.
- While it is the partner's turn, "Next up" makes room for the two buttons "Deck of 20" and "Endless" (their full names are
  the accessible labels). The pile sheet stays one tap away.
- `extra` of `ResultsScreen` is not used: the kit already shows `RunResult.detail` (bundles, planks, masts, cross-lashes,
  best chain).
- Undo on the Shared Deck keeps an emote swept that the bundle had covered.
- Runs of challenges that were counted more than a week ago are deleted.

## Known gaps

- The folded Bond pill of `meta-economy` can sit on the score until it is pressed:
  `docs/requests/arcade-raftwright--bond-pill-over-hud.md`.
- The scenario pins today's Daily Dip to this game by writing the kit's day document; how the kit picks games is not checked here.
- Dragging is tested with a mouse and with simulated touch, not with a thumb on a real phone (the 48 px lift is a guess).
- Scripted players pass the catalog par for Endless (5,000) easily. If real couples do too, ask the `arcade-kit` owner.
- The shared deck shrinks to 32 px cells at 360 x 640, the smallest size the spec allows.

## Later (not built)

Live co-op cursors; themed decks with rocks; weekly fleet goals; a home-screen widget; naming your own rafts; a history of
launched decks; a screen-reader cell grid for the deck; an otter that points at a spot in calm.

## Checks

`node scripts/check.mjs arcade-raftwright` and `node scripts/play.mjs arcade-raftwright`.
