# party-sandbar: The Sandbar

The way into every party game: what the partner has left, tonight's setting, a quick game in one tap, and the shelf, story
menu, stash and comfort page that belong to no single game. Spec: `docs/specs/party/party-sandbar.md`.

## What is built (all of v1)

- **Home** `/`: the scene with both otters and Barnacle, the "For you" stack, Tonight, four doors, the away or both-here
  card, quick dips, all installed games by family.
- **Welcome** `/intro`: three cards, swipe or buttons, Skip on each. Once per member, again from Comfort.
- **Shelf** `/shelf`, `/shelf/k/:kind`, `/shelf/stickers`, `/shelf/titles`, `/shelf/i/:id`: keepsakes by kind, hearts,
  drawn stickers, title plaques, one keepsake up close. Two hearts make the module's only feed moment.
- **Stories** `/stories`, **Stash** `/stash` and `/stash/:deckId`, **Comfort** `/comfort`, and the **home card**.

## Where things are

| Path | |
| --- | --- |
| `model/` | pure rules and their tests: stack, game order and dips, shelf rows and hearts, partner place, list window |
| `strings.ts`, `content/sparks.ts` | all copy, 52 bottle sparks; `strings.test.ts` checks both for banned words |
| `store/` | an external store filled by headless probes (one per game, one for turns, one per bottle slot), hearts, decks |
| `store/told.ts` | "Told" with its four-second way back, settled when the screen or the app goes away |
| `links.ts` | how a session is reached in each game (`SESSION_PATHS`) |
| `screens/`, `ui/` | screens and drawn pieces; `ui/sandbar.css` holds the keyframes |

Nothing is cached about what is waiting: the stack is derived from play-kit's sessions and the inbox on every change.
`party-sandbar.hearts` holds only the "moment posted" marker; hearts are on the keepsakes in play-kit.

## Deviations from the spec, and why

- **Turn notices without a match.** Play-kit sends some `turn` notices that link to a game's lobby. Such a notice counts
  only when nothing else from that game is known, otherwise one round would be counted twice.
- **Barnacle's line** sits under the scene, not inside it: at 360 px a speech bubble covers the otters.
- **The welcome waits for the settings to arrive from the server** (2.5 s at most), not just for the local copy. On a new
  phone the local copy starts empty, and a returning member would be welcomed again.
- **An empty shelf** shows skeletons for its first 0.6 s, because `useKeepsakes()` does not say when it has loaded.
- **Bottle saved:** the kit's editor has its own animation of the bottle drifting off. The Sandbar adds sound and haptics.
- **Tile drawings** are 104 px, not 132: that is what fits the picture part of `KeepsakeTile`.

## Known gaps

- Comfort lists the two shared decks only; deck-kit has no registry (`docs/requests/party-sandbar--deck-registry.md`).
- Notification preferences are built but hidden until play-kit reads them (`PREFS_HONOURED`,
  `docs/requests/party-sandbar--notify-prefs.md`).
- Turns come from the inbox (`docs/requests/party-sandbar--match-turns.md`). The bubble's link expects `/s/:id` in each
  game (`docs/requests/party-sandbar--session-route.md`).

## Tests

`e2e.play.mjs` runs phone B at 360 px in Night Cove. It banks and answers its rounds through play-kit's own code in the
page, not through a game's screens, and opens a bubble only when that game has an `App.tsx`. With `--unpaired` it walks every
screen alone. `ui/ui.test.tsx` renders the stack over a hand-filled store.

## Later (spec section 11)

Search and filters on the shelf, an Ours pile across decks, offering a keepsake to Together's timeline, seasonal decor,
progress for decks whose games are not loaded, removing a keepsake, "this time last season".
