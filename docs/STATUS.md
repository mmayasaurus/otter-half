# Status

_Generated 2026-12-26 06:25 UTC. One row per module; "code" means files exist, the last column is the furthest stage an engineer reported._

**170 of 170 designs written, 129 of 170 modules have code, 48 are built, reviewed and fixed.**

- Live app: https://otter-half.netlify.app (Netlify project `otter-half`), backend https://otter-half-api.mayasaurus.workers.dev (`worker/`, D1 `otter-half`).
- Release: production build with `VITE_API_URL` set to the backend address, `meta-*demo*` modules left out, uploaded prebuilt. Backend: `wrangler deploy` in `worker/`.
- To continue: finish modules without "fixed", in the order kits, features; then integration per area, whole-app review, security review, two-phone run of everything (`scripts/play-all.mjs`).
- Open cross-module questions: `docs/requests/`.

## The Cove (pet and self-care)

| Module | Design | Code | Reported |
|---|---|---|---|
| `pet-otter-kit` | yes | 42 | fixed |
| `pet-cove-kit` | yes | 69 | fixed |
| `pet-goods-kit` | yes | 78 | fixed |
| `pet-world-kit` | yes | 48 | fixed |
| `pet-calm-kit` | yes | 60 | fixed |
| `pet-cove` | yes | 59 | reviewed |
| `pet-goals` | yes | 54 | reviewed |
| `pet-checkin` | yes | 75 | fixed |
| `pet-voyages` | yes | 52 | built |
| `pet-calm` | yes | 50 | fixed |
| `pet-market` | yes | 40 | built |
| `pet-wardrobe` | yes | 30 | – |
| `pet-holt` | yes | 55 | – |
| `pet-holdfasts` | yes | 42 | built |
| `pet-pockets` | yes | 48 | – |
| `pet-rituals` | yes | 49 | – |
| `pet-journal` | yes | 68 | – |
| `pet-loom` | yes | – | – |
| `pet-almanac` | yes | – | – |

## Together (everyday tools)

| Module | Design | Code | Reported |
|---|---|---|---|
| `us-common-kit` | yes | 83 | fixed |
| `us-plan-kit` | yes | 35 | fixed |
| `us-seal-kit` | yes | 60 | fixed |
| `us-prompt-kit` | yes | 76 | fixed |
| `us-chat` | yes | 83 | reviewed |
| `us-ripples` | yes | 44 | reviewed |
| `us-tide-question` | yes | 40 | built |
| `us-lists` | yes | 66 | reviewed |
| `us-calendar` | yes | 66 | built |
| `us-bottles` | yes | 50 | – |
| `us-memories` | yes | 36 | built |
| `us-jar` | yes | 39 | built |
| `us-board` | yes | 54 | built |
| `us-almanac` | yes | 58 | reviewed |
| `us-decks` | yes | 44 | – |
| `us-dates` | yes | 47 | – |
| `us-picks` | yes | 57 | – |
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
| `word-raft-tiles` | yes | 50 | – |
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
| `arcade-splash-duels` | yes | 59 | – |
| `arcade-seaglass-duel` | yes | 38 | – |
| `arcade-glass-jars` | yes | – | – |
| `arcade-clam-clatter` | yes | 34 | – |
| `arcade-pearl-volley` | yes | – | – |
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
| `table-four-in-a-row` | yes | 19 | – |
| `table-reversi` | yes | 18 | built |
| `table-mancala` | yes | 16 | – |
| `table-dots-boxes` | yes | 20 | – |
| `table-checkers` | yes | 18 | – |
| `table-chess` | yes | 23 | – |
| `table-sea-battle` | yes | 23 | – |
| `table-code-breaker` | yes | 25 | – |
| `table-yacht` | yes | – | – |
| `table-ten-thousand` | yes | 18 | – |
| `table-gin-rummy` | yes | 30 | – |
| `table-golf` | yes | 24 | – |
| `table-backgammon` | yes | 26 | – |
| `table-cribbage` | yes | 32 | – |
| `table-crazy-eights` | yes | 30 | – |
| `table-dominoes` | yes | 27 | – |
| `table-liars-dice` | yes | 30 | – |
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
| `party-deck-kit` | yes | 66 | fixed |
| `party-play-kit` | yes | 40 | fixed |
| `party-stage-kit` | yes | 48 | fixed |
| `party-canvas-kit` | yes | 41 | fixed |
| `party-sandbar` | yes | 49 | – |
| `party-rather` | yes | 56 | – |
| `party-know-you` | yes | 42 | – |
| `party-deep-dive` | yes | 51 | built |
| `party-dare-share` | yes | 48 | – |
| `party-trivia` | yes | 95 | partial |
| `party-doodle` | yes | 63 | built |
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
| `rpg-save` | yes | 85 | fixed |
| `rpg-art` | yes | 40 | fixed |
| `rpg-art-world` | yes | 35 | fixed |
| `rpg-ui` | yes | 49 | fixed |
| `rpg-pack-shallows` | yes | 35 | reviewed |
| `rpg-pack-midwaters` | yes | 39 | fixed |
| `rpg-pack-deeps` | yes | 32 | fixed |
| `rpg-hub` | yes | 38 | – |
| `rpg-hero` | yes | 58 | – |
| `rpg-expedition` | yes | 51 | – |
| `rpg-battle` | yes | 77 | – |
| `rpg-story` | yes | 46 | – |
| `rpg-campfire` | yes | 33 | built |
| `rpg-gear` | yes | 39 | – |
| `rpg-lodge` | yes | 31 | built |
| `rpg-quests` | yes | 33 | – |
| `rpg-chronicle` | yes | – | – |
| `rpg-fishing` | yes | – | – |
| `rpg-galley` | yes | – | – |

## App-wide systems

| Module | Design | Code | Reported |
|---|---|---|---|
| `meta-voice` | yes | 30 | fixed |
| `meta-economy` | yes | 74 | fixed |
| `meta-rhythm` | yes | 68 | reviewed |
| `meta-notify` | yes | 64 | fixed |
| `meta-hub` | yes | 49 | fixed |
| `meta-home` | yes | 88 | reviewed |
| `meta-onboarding` | yes | 102 | fixed |
| `meta-settings` | yes | 100 | fixed |
| `meta-keepsakes` | yes | 77 | fixed |
| `meta-seasons` | yes | 67 | fixed |
| `meta-push` | yes | 49 | fixed |
| `meta-recap` | yes | 57 | fixed |

