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

Nothing is cached about what is waiting: the stack is derived from play-kit's sessions and the Match kit's open turns on
every change.
`party-sandbar.hearts` holds only the "moment posted" marker; hearts are on the keepsakes in play-kit.

## Deviations from the spec, and why

- **The quiet bubble** holds a sparkle, not the bubbles of spec 4.1.3: those are Rather Otter's glyph, and it would look
  as if the round were named after all.
- **Barnacle's line** sits under the scene, not inside it: at 360 px a speech bubble covers the otters.
- **The welcome waits for the settings to arrive from the server** (2.5 s at most), not just for the local copy. On a new
  phone the local copy starts empty, and a returning member would be welcomed again.
- **An empty shelf** shows skeletons for its first 0.6 s, because `useKeepsakes()` does not say when it has loaded.
- **Bottle saved:** the kit's editor has its own animation of the bottle drifting off. The Sandbar adds sound and haptics.
- **Tile drawings** are 104 px, not 132: that is what fits the picture part of `KeepsakeTile`.

## Known gaps

- `store/turns.ts` names the Match kit's game ids of the party games by hand (`TURN_GAMES`): a new turn game has to be
  added there. The games' matches must be reachable at the link the Match kit gives.
- Comfort shows the decks of a game once its code has been loaded in this visit to the app; until then the game is listed
  under "More packs live inside their games".
- Comfort has no "Your move" switch, and "Keep them vague" speaks only of the notices above it: turn games send theirs through
  the Match kit, which reads no preferences (`TURN_HONOURED`, `docs/requests/party-sandbar--match-turn-prefs.md`). "Evening
  invites" is called "Invites", because live rounds send them too.
- The notification switches are obeyed by the partner's phone. A phone that has been offline since a change still sends by
  the old one.
- The partner's phone learns only that I am on the Sandbar, never the screen. A cold start straight on a deep link can
  give the exact path away once, before this module has loaded (`docs/requests/party-sandbar--presence-scope.md`).
- A bubble expects a session at `/s/:id` (`docs/requests/party-sandbar--session-route.md`); every game that is here
  follows that. One that does not gets a line in `SESSION_PATHS`.

## Tests

`e2e.play.mjs` runs phone B at 360 px in Night Cove. It fills the stack by playing Rather Otter, Know Your Otter and Dare or
Share on their own screens; only the quiet round, and clearing what has been checked, go through play-kit's code in the
page. With `--unpaired` it walks every screen alone. `ui/ui.test.tsx` renders the stack over a hand-filled store.

## Later (spec section 11)

Search and filters on the shelf, an Ours pile across decks, offering a keepsake to Together's timeline, seasonal decor,
progress for decks whose games are not loaded, removing a keepsake, "this time last season".
