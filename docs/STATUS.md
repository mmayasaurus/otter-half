# Status

_Generated 2026-12-26 07:36 UTC. One row per module; "code" means files exist, the last column is the furthest stage an engineer reported._

**170 of 170 designs written, 141 of 170 modules have code, 50 are built, reviewed and fixed.**

- Live app: https://otter-half.netlify.app (Netlify project `otter-half`), backend https://otter-half-api.mayasaurus.workers.dev (`worker/`, D1 `otter-half`).
- Release: production build with `VITE_API_URL` set to the backend address, `meta-*demo*` modules left out, uploaded prebuilt. Backend: `wrangler deploy` in `worker/`.
- To continue: finish modules without "fixed", in the order kits, features; then integration per area, whole-app review, security review, two-phone run of everything (`scripts/play-all.mjs`).
- Open cross-module questions: `docs/requests/`.

## The Cove (pet and self-care)

| Module | Design | Code | Reported |
|---|---|---|---|
| `pet-otter-kit` | yes | 43 | fixed |
| `pet-cove-kit` | yes | 69 | fixed |
| `pet-goods-kit` | yes | 79 | fixed |
| `pet-world-kit` | yes | 48 | fixed |
| `pet-calm-kit` | yes | 60 | fixed |
| `pet-cove` | yes | 59 | reviewed |
| `pet-goals` | yes | 54 | fixed |
| `pet-checkin` | yes | 75 | fixed |
| `pet-voyages` | yes | 52 | built |
| `pet-calm` | yes | 50 | fixed |
| `pet-market` | yes | 40 | built |
| `pet-wardrobe` | yes | 30 | built |
| `pet-holt` | yes | 56 | – |
| `pet-holdfasts` | yes | 42 | built |
| `pet-pockets` | yes | 48 | – |
| `pet-rituals` | yes | 49 | built |
| `pet-journal` | yes | 69 | – |
| `pet-loom` | yes | – | – |
| `pet-almanac` | yes | – | – |

## Together (everyday tools)

| Module | Design | Code | Reported |
|---|---|---|---|
| `us-common-kit` | yes | 82 | fixed |
| `us-plan-kit` | yes | 35 | fixed |
| `us-seal-kit` | yes | 60 | fixed |
| `us-prompt-kit` | yes | 76 | fixed |
| `us-chat` | yes | 83 | reviewed |
| `us-ripples` | yes | 44 | reviewed |
| `us-tide-question` | yes | 43 | reviewed |
| `us-lists` | yes | 66 | reviewed |
| `us-calendar` | yes | 67 | reviewed |
| `us-bottles` | yes | 50 | built |
| `us-memories` | yes | 36 | built |
| `us-jar` | yes | 39 | built |
| `us-board` | yes | 54 | built |
| `us-almanac` | yes | 58 | reviewed |
| `us-decks` | yes | 44 | built |
| `us-dates` | yes | 48 | – |
| `us-picks` | yes | 58 | – |
| `us-wishes` | yes | 57 | – |
| `us-raft-check` | yes | 55 | – |
| `us-shelf` | yes | 39 | – |
| `us-chores` | yes | – | – |
| `us-tab` | yes | – | – |

## Word games

| Module | Design | Code | Reported |
|---|---|---|---|
| `word-kit` | yes | 55 | fixed |
| `word-puzzle-kit` | yes | 39 | fixed |
| `word-play-kit` | yes | 56 | fixed |
| `word-duo-kit` | yes | 56 | fixed |
| `word-tiles-kit` | yes | 27 | fixed |
| `word-tide-table` | yes | 34 | built |
| `word-kelp-code` | yes | 22 | built |
| `word-tidepool` | yes | 52 | built |
| `word-anemone` | yes | 60 | built |
| `word-raft-tiles` | yes | 51 | – |
| `word-flotsam` | yes | 61 | – |
| `word-stepping-stones` | yes | 32 | – |
| `word-quick-catch` | yes | 38 | – |
| `word-squid-ink` | yes | 43 | – |
| `word-pocket` | yes | 39 | – |
| `word-sea-glass` | yes | – | – |
| `word-cross-currents` | yes | – | – |
| `word-paw-chain` | yes | – | – |

## Arcade games

| Module | Design | Code | Reported |
|---|---|---|---|
| `arcade-kit` | yes | 67 | fixed |
| `arcade-board-kit` | yes | 36 | fixed |
| `arcade-seaglass-kit` | yes | 60 | fixed |
| `arcade-daily-dip` | yes | 67 | fixed |
| `arcade-tidestack` | yes | 61 | reviewed |
| `arcade-seaglass-voyage` | yes | 52 | reviewed |
| `arcade-raftwright` | yes | 40 | reviewed |
| `arcade-urchin-hunt` | yes | 53 | – |
| `arcade-sand-sketches` | yes | 78 | built |
| `arcade-memory-mosaic` | yes | 51 | built |
| `arcade-hold-paws` | yes | – | – |
| `arcade-tide-tables` | yes | – | – |
| `arcade-tidepool-drop` | yes | – | – |
| `arcade-bubble-reef` | yes | – | – |
| `arcade-splash-duels` | yes | 63 | – |
| `arcade-seaglass-duel` | yes | 38 | built |
| `arcade-glass-jars` | yes | – | – |
| `arcade-clam-clatter` | yes | 34 | – |
| `arcade-pearl-volley` | yes | 42 | – |
| `arcade-pup-parade` | yes | – | – |
| `arcade-cairn` | yes | – | – |

## Board, card and dice games

| Module | Design | Code | Reported |
|---|---|---|---|
| `table-core-kit` | yes | 51 | fixed |
| `table-shell-kit` | yes | 56 | fixed |
| `table-bot-kit` | yes | 31 | fixed |
| `table-board-kit` | yes | 52 | fixed |
| `table-cards-kit` | yes | 59 | fixed |
| `table-dice-kit` | yes | 36 | fixed |
| `table-nook` | yes | 53 | – |
| `table-four-in-a-row` | yes | 19 | built |
| `table-reversi` | yes | 18 | built |
| `table-mancala` | yes | 16 | – |
| `table-dots-boxes` | yes | 20 | built |
| `table-checkers` | yes | 18 | partial |
| `table-chess` | yes | 23 | built |
| `table-sea-battle` | yes | 23 | – |
| `table-code-breaker` | yes | 26 | – |
| `table-yacht` | yes | 28 | – |
| `table-ten-thousand` | yes | 18 | – |
| `table-gin-rummy` | yes | 30 | – |
| `table-golf` | yes | 24 | – |
| `table-backgammon` | yes | 26 | built |
| `table-cribbage` | yes | 32 | – |
| `table-crazy-eights` | yes | 30 | – |
| `table-dominoes` | yes | 27 | – |
| `table-liars-dice` | yes | 30 | – |
| `table-gomoku` | yes | 21 | – |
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
| `party-deck-kit` | yes | 68 | fixed |
| `party-play-kit` | yes | 40 | fixed |
| `party-stage-kit` | yes | 48 | fixed |
| `party-canvas-kit` | yes | 41 | fixed |
| `party-sandbar` | yes | 49 | built |
| `party-rather` | yes | 56 | – |
| `party-know-you` | yes | 42 | built |
| `party-deep-dive` | yes | 51 | built |
| `party-dare-share` | yes | 48 | – |
| `party-trivia` | yes | 95 | partial |
| `party-doodle` | yes | 64 | reviewed |
| `party-confessions` | yes | 68 | – |
| `party-same-wave` | yes | 67 | – |
| `party-fishy` | yes | 73 | – |
| `party-emoji` | yes | 64 | – |
| `party-yarn` | yes | 71 | – |
| `party-how-we-float` | yes | 61 | – |
| `party-tales` | yes | 70 | – |
| `party-date-night` | yes | – | – |
| `party-twenty` | yes | – | – |
| `party-silly-shells` | yes | – | – |
| `party-shore-snaps` | yes | – | – |

## Adventure (co-op role-playing)

| Module | Design | Code | Reported |
|---|---|---|---|
| `rpg-engine` | yes | 55 | fixed |
| `rpg-content` | yes | 85 | fixed |
| `rpg-save` | yes | 86 | fixed |
| `rpg-art` | yes | 40 | fixed |
| `rpg-art-world` | yes | 35 | fixed |
| `rpg-ui` | yes | 49 | fixed |
| `rpg-pack-shallows` | yes | 35 | reviewed |
| `rpg-pack-midwaters` | yes | 39 | fixed |
| `rpg-pack-deeps` | yes | 32 | fixed |
| `rpg-hub` | yes | 38 | built |
| `rpg-hero` | yes | 59 | – |
| `rpg-expedition` | yes | 51 | – |
| `rpg-battle` | yes | 77 | – |
| `rpg-story` | yes | 46 | – |
| `rpg-campfire` | yes | 33 | built |
| `rpg-gear` | yes | 39 | – |
| `rpg-lodge` | yes | 31 | built |
| `rpg-quests` | yes | 35 | – |
| `rpg-chronicle` | yes | 39 | – |
| `rpg-fishing` | yes | 45 | – |
| `rpg-galley` | yes | – | – |

## App-wide systems

| Module | Design | Code | Reported |
|---|---|---|---|
| `meta-voice` | yes | 30 | fixed |
| `meta-economy` | yes | 74 | fixed |
| `meta-rhythm` | yes | 68 | fixed |
| `meta-notify` | yes | 65 | fixed |
| `meta-hub` | yes | 49 | fixed |
| `meta-home` | yes | 90 | reviewed |
| `meta-onboarding` | yes | 104 | fixed |
| `meta-settings` | yes | 101 | fixed |
| `meta-keepsakes` | yes | 79 | fixed |
| `meta-seasons` | yes | 67 | fixed |
| `meta-push` | yes | 49 | fixed |
| `meta-recap` | yes | 57 | fixed |

