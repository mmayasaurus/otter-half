# Status

_Generated 2026-12-26 01:27 UTC. One row per module; "code" means files exist, the last column is the furthest stage an engineer reported._

**170 of 170 designs written, 87 of 170 modules have code, 2 are built, reviewed and fixed.**

- Live app: https://otter-half.netlify.app (Netlify project `otter-half`), backend https://otter-half-api.mayasaurus.workers.dev (`worker/`, D1 `otter-half`).
- Release: production build with `VITE_API_URL` set to the backend address, `meta-*demo*` modules left out, uploaded prebuilt. Backend: `wrangler deploy` in `worker/`.
- To continue: finish modules without "fixed", in the order kits, features; then integration per area, whole-app review, security review, two-phone run of everything (`scripts/play-all.mjs`).
- Open cross-module questions: `docs/requests/`.

## The Cove (pet and self-care)

| Module | Design | Code | Reported |
|---|---|---|---|
| `pet-otter-kit` | yes | 41 | – |
| `pet-cove-kit` | yes | 66 | – |
| `pet-goods-kit` | yes | 74 | – |
| `pet-world-kit` | yes | 48 | built |
| `pet-calm-kit` | yes | 57 | – |
| `pet-cove` | yes | 56 | – |
| `pet-goals` | yes | 48 | – |
| `pet-checkin` | yes | 67 | – |
| `pet-voyages` | yes | 51 | – |
| `pet-calm` | yes | 48 | – |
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
| `us-common-kit` | yes | 79 | built |
| `us-plan-kit` | yes | 35 | built |
| `us-seal-kit` | yes | 58 | built |
| `us-prompt-kit` | yes | 76 | built |
| `us-chat` | yes | 79 | – |
| `us-ripples` | yes | 43 | – |
| `us-tide-question` | yes | 38 | – |
| `us-lists` | yes | 62 | – |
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
| `word-kit` | yes | 55 | – |
| `word-puzzle-kit` | yes | 39 | fixed |
| `word-play-kit` | yes | 51 | – |
| `word-duo-kit` | yes | 56 | built |
| `word-tiles-kit` | yes | 27 | reviewed |
| `word-tide-table` | yes | 34 | – |
| `word-kelp-code` | yes | 22 | – |
| `word-tidepool` | yes | 49 | – |
| `word-anemone` | yes | 60 | – |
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
| `arcade-kit` | yes | 65 | – |
| `arcade-board-kit` | yes | 36 | built |
| `arcade-seaglass-kit` | yes | 60 | reviewed |
| `arcade-daily-dip` | yes | 60 | built |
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
| `table-core-kit` | yes | 47 | built |
| `table-shell-kit` | yes | 55 | – |
| `table-bot-kit` | yes | 31 | built |
| `table-board-kit` | yes | 49 | built |
| `table-cards-kit` | yes | 57 | – |
| `table-dice-kit` | yes | 36 | built |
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
| `party-deck-kit` | yes | 66 | built |
| `party-play-kit` | yes | 40 | reviewed |
| `party-stage-kit` | yes | 48 | reviewed |
| `party-canvas-kit` | yes | 40 | – |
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
| `rpg-engine` | yes | 52 | reviewed |
| `rpg-content` | yes | 78 | built |
| `rpg-save` | yes | 80 | – |
| `rpg-art` | yes | 40 | – |
| `rpg-art-world` | yes | 32 | – |
| `rpg-ui` | yes | 48 | – |
| `rpg-pack-shallows` | yes | 36 | – |
| `rpg-pack-midwaters` | yes | 36 | built |
| `rpg-pack-deeps` | yes | 21 | – |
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
| `meta-rhythm` | yes | 66 | – |
| `meta-notify` | yes | 63 | built |
| `meta-hub` | yes | 45 | built |
| `meta-home` | yes | 87 | – |
| `meta-onboarding` | yes | 100 | – |
| `meta-settings` | yes | 97 | – |
| `meta-keepsakes` | yes | 75 | – |
| `meta-seasons` | yes | 66 | – |
| `meta-push` | yes | 49 | partial |
| `meta-recap` | yes | 56 | built |

