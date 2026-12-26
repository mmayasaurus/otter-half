# Status

_Generated 2026-12-26 02:46 UTC. One row per module; "code" means files exist, the last column is the furthest stage an engineer reported._

**170 of 170 designs written, 87 of 170 modules have code, 13 are built, reviewed and fixed.**

- Live app: https://otter-half.netlify.app (Netlify project `otter-half`), backend https://otter-half-api.mayasaurus.workers.dev (`worker/`, D1 `otter-half`).
- Release: production build with `VITE_API_URL` set to the backend address, `meta-*demo*` modules left out, uploaded prebuilt. Backend: `wrangler deploy` in `worker/`.
- To continue: finish modules without "fixed", in the order kits, features; then integration per area, whole-app review, security review, two-phone run of everything (`scripts/play-all.mjs`).
- Open cross-module questions: `docs/requests/`.

## The Cove (pet and self-care)

| Module | Design | Code | Reported |
|---|---|---|---|
| `pet-otter-kit` | yes | 41 | partial |
| `pet-cove-kit` | yes | 66 | reviewed |
| `pet-goods-kit` | yes | 74 | built |
| `pet-world-kit` | yes | 48 | fixed |
| `pet-calm-kit` | yes | 60 | reviewed |
| `pet-cove` | yes | 56 | – |
| `pet-goals` | yes | 49 | – |
| `pet-checkin` | yes | 67 | built |
| `pet-voyages` | yes | 52 | – |
| `pet-calm` | yes | 48 | built |
| `pet-market` | yes | 40 | – |
| `pet-wardrobe` | yes | 28 | – |
| `pet-holt` | yes | 49 | – |
| `pet-holdfasts` | yes | 43 | – |
| `pet-pockets` | yes | 46 | – |
| `pet-rituals` | yes | 49 | – |
| `pet-journal` | yes | – | – |
| `pet-loom` | yes | – | – |
| `pet-almanac` | yes | – | – |

## Together (everyday tools)

| Module | Design | Code | Reported |
|---|---|---|---|
| `us-common-kit` | yes | 83 | reviewed |
| `us-plan-kit` | yes | 35 | fixed |
| `us-seal-kit` | yes | 60 | fixed |
| `us-prompt-kit` | yes | 76 | reviewed |
| `us-chat` | yes | 79 | built |
| `us-ripples` | yes | 43 | – |
| `us-tide-question` | yes | 42 | – |
| `us-lists` | yes | 63 | – |
| `us-calendar` | yes | 66 | – |
| `us-bottles` | yes | 50 | – |
| `us-memories` | yes | 36 | – |
| `us-jar` | yes | 39 | – |
| `us-board` | yes | 54 | – |
| `us-almanac` | yes | 50 | – |
| `us-decks` | yes | – | – |
| `us-dates` | yes | – | – |
| `us-picks` | yes | – | – |
| `us-wishes` | yes | – | – |
| `us-raft-check` | yes | – | – |
| `us-shelf` | yes | – | – |
| `us-chores` | yes | – | – |
| `us-tab` | yes | – | – |

## Word games

| Module | Design | Code | Reported |
|---|---|---|---|
| `word-kit` | yes | 55 | reviewed |
| `word-puzzle-kit` | yes | 39 | fixed |
| `word-play-kit` | yes | 55 | reviewed |
| `word-duo-kit` | yes | 56 | built |
| `word-tiles-kit` | yes | 27 | fixed |
| `word-tide-table` | yes | 34 | – |
| `word-kelp-code` | yes | 22 | – |
| `word-tidepool` | yes | 50 | – |
| `word-anemone` | yes | 61 | – |
| `word-raft-tiles` | yes | – | – |
| `word-flotsam` | yes | – | – |
| `word-stepping-stones` | yes | – | – |
| `word-quick-catch` | yes | – | – |
| `word-squid-ink` | yes | – | – |
| `word-pocket` | yes | – | – |
| `word-sea-glass` | yes | – | – |
| `word-cross-currents` | yes | – | – |
| `word-paw-chain` | yes | – | – |

## Arcade games

| Module | Design | Code | Reported |
|---|---|---|---|
| `arcade-kit` | yes | 65 | built |
| `arcade-board-kit` | yes | 36 | reviewed |
| `arcade-seaglass-kit` | yes | 60 | fixed |
| `arcade-daily-dip` | yes | 67 | reviewed |
| `arcade-tidestack` | yes | 50 | – |
| `arcade-seaglass-voyage` | yes | 50 | – |
| `arcade-raftwright` | yes | 38 | – |
| `arcade-urchin-hunt` | yes | 52 | – |
| `arcade-sand-sketches` | yes | 74 | – |
| `arcade-memory-mosaic` | yes | 46 | – |
| `arcade-hold-paws` | yes | – | – |
| `arcade-tide-tables` | yes | – | – |
| `arcade-tidepool-drop` | yes | – | – |
| `arcade-bubble-reef` | yes | – | – |
| `arcade-splash-duels` | yes | – | – |
| `arcade-seaglass-duel` | yes | – | – |
| `arcade-glass-jars` | yes | – | – |
| `arcade-clam-clatter` | yes | – | – |
| `arcade-pearl-volley` | yes | – | – |
| `arcade-pup-parade` | yes | – | – |
| `arcade-cairn` | yes | – | – |

## Board, card and dice games

| Module | Design | Code | Reported |
|---|---|---|---|
| `table-core-kit` | yes | 51 | fixed |
| `table-shell-kit` | yes | 55 | – |
| `table-bot-kit` | yes | 31 | fixed |
| `table-board-kit` | yes | 52 | reviewed |
| `table-cards-kit` | yes | 59 | reviewed |
| `table-dice-kit` | yes | 36 | fixed |
| `table-nook` | yes | – | – |
| `table-four-in-a-row` | yes | – | – |
| `table-reversi` | yes | – | – |
| `table-mancala` | yes | – | – |
| `table-dots-boxes` | yes | – | – |
| `table-checkers` | yes | – | – |
| `table-chess` | yes | – | – |
| `table-sea-battle` | yes | – | – |
| `table-code-breaker` | yes | – | – |
| `table-yacht` | yes | – | – |
| `table-ten-thousand` | yes | – | – |
| `table-gin-rummy` | yes | – | – |
| `table-golf` | yes | – | – |
| `table-backgammon` | yes | – | – |
| `table-cribbage` | yes | – | – |
| `table-crazy-eights` | yes | – | – |
| `table-dominoes` | yes | – | – |
| `table-liars-dice` | yes | – | – |
| `table-gomoku` | yes | – | – |
| `table-ultimate-ttt` | yes | – | – |
| `table-morris` | yes | – | – |
| `table-shut-the-box` | yes | – | – |
| `table-deciders` | yes | – | – |
| `table-go` | yes | – | – |
| `table-hex` | yes | – | – |
| `table-race` | yes | – | – |
| `table-go-fish` | yes | – | – |
| `table-speed` | yes | – | – |
| `table-rummy` | yes | – | – |

## Party and couple games

| Module | Design | Code | Reported |
|---|---|---|---|
| `party-deck-kit` | yes | 66 | reviewed |
| `party-play-kit` | yes | 40 | fixed |
| `party-stage-kit` | yes | 48 | reviewed |
| `party-canvas-kit` | yes | 41 | reviewed |
| `party-sandbar` | yes | 49 | – |
| `party-rather` | yes | 52 | – |
| `party-know-you` | yes | 42 | – |
| `party-deep-dive` | yes | 51 | – |
| `party-dare-share` | yes | 47 | – |
| `party-trivia` | yes | 89 | – |
| `party-doodle` | yes | 61 | – |
| `party-confessions` | yes | – | – |
| `party-same-wave` | yes | – | – |
| `party-fishy` | yes | – | – |
| `party-emoji` | yes | – | – |
| `party-yarn` | yes | – | – |
| `party-how-we-float` | yes | – | – |
| `party-tales` | yes | – | – |
| `party-date-night` | yes | – | – |
| `party-twenty` | yes | – | – |
| `party-silly-shells` | yes | – | – |
| `party-shore-snaps` | yes | – | – |

## Adventure (co-op role-playing)

| Module | Design | Code | Reported |
|---|---|---|---|
| `rpg-engine` | yes | 55 | fixed |
| `rpg-content` | yes | 85 | fixed |
| `rpg-save` | yes | 81 | built |
| `rpg-art` | yes | 40 | reviewed |
| `rpg-art-world` | yes | 34 | reviewed |
| `rpg-ui` | yes | 48 | built |
| `rpg-pack-shallows` | yes | 35 | built |
| `rpg-pack-midwaters` | yes | 36 | reviewed |
| `rpg-pack-deeps` | yes | 29 | – |
| `rpg-hub` | yes | – | – |
| `rpg-hero` | yes | – | – |
| `rpg-expedition` | yes | – | – |
| `rpg-battle` | yes | – | – |
| `rpg-story` | yes | – | – |
| `rpg-campfire` | yes | – | – |
| `rpg-gear` | yes | – | – |
| `rpg-lodge` | yes | – | – |
| `rpg-quests` | yes | – | – |
| `rpg-chronicle` | yes | – | – |
| `rpg-fishing` | yes | – | – |
| `rpg-galley` | yes | – | – |

## App-wide systems

| Module | Design | Code | Reported |
|---|---|---|---|
| `meta-voice` | yes | 30 | fixed |
| `meta-economy` | yes | 68 | built |
| `meta-rhythm` | yes | 66 | built |
| `meta-notify` | yes | 63 | built |
| `meta-hub` | yes | 49 | reviewed |
| `meta-home` | yes | 87 | – |
| `meta-onboarding` | yes | 100 | – |
| `meta-settings` | yes | 97 | built |
| `meta-keepsakes` | yes | 75 | built |
| `meta-seasons` | yes | 66 | built |
| `meta-push` | yes | 49 | reviewed |
| `meta-recap` | yes | 56 | reviewed |

