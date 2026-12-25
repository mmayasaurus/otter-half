# arcade-daily-dip — The Daily Dip

Kind: feature · Size: M (about 1,300 lines) · Priority 1 · Depends on: `arcade-kit` (and `@/core/*`)
Route: `/f/arcade-daily-dip` · Collections: `arcade-daily-dip.*` · Binding references: `docs/BRIEF.md`,
`docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`.

This module imports **only** `@/core/*` and `@/kits/arcade-kit`. It never imports a game, never imports
`arcade-board-kit`, and never reads or writes an `arcade-kit.*` collection directly: every piece of kit data
arrives through a kit hook, and every game is opened by deep link. Where this spec depends on kit behaviour that
the overview only sketches, section 5.3 states the assumption, and section 11 says what to do if the built kit
differs. The kit spec and `src/kits/arcade-kit/index.ts` win on names and signatures.

---

## 1. Summary and fantasy

Every day one small tide pool opens for the two of you: the same game, the same seed, one attempt each. You dip
whenever your day allows, your result slips under a clam shell, and when both shells are full they open side by
side: two otters, two scores counting up, one pair score for the two of you and one kind line about it. Around
that ritual sits the arcade's front porch: the challenges waiting on a move, this week's kelp rope, the wall of
records you hold alone and together, and the door to every game. There is no streak to protect. The days you
both dipped wash up as shells on a beach that only ever grows.

## 2. Modes and two-player model

**Model: async sealed comparison**, framed as a pair effort rather than a duel.

| Situation | What happens |
|---|---|
| Both dip on the same Raft day | Results seal as they land, both open together, the couple earns one Pearl (granted by the kit at the second submit), a shell is added to the shoreline. |
| Only I dip | My result seals. While my day lasts the card reads "sealed". When my Raft day ends I get a **solo reveal** (my score and my own tide mark, no pair score). I already have my Shells. |
| Partner catches up the next day | Yesterday's dip stays open for one more Raft day for Shells only. When their result lands, both results open as a **late pair reveal**: pair score yes, shoreline shell yes, Pearl no. |
| Partner never dips that day | Nothing more happens. The day is not drawn on the shoreline and is never mentioned again. |
| Both on the reveal screen at once | The first tap opens both phones' shells at the same instant ("watch together", section 4.7). |
| Not paired yet | The dip is fully playable solo; reveals are solo reveals; pair-only sections show a short invite line. |

Partner away, concretely: every hub section has something to do alone. Dip your half; warm up or practise in the
game; take your move in an open challenge; browse records; open any game. Nothing on this screen blocks on the
partner, and nothing on it says the partner is "waiting".

The hub's other sections are read-only views of kit state (challenges, rope, records, catalog); their two-player
models belong to the kit and to the games.

## 3. Screens and flows

Routes (all restorable from the URL):

| Path | Screen |
|---|---|
| `/` | Hub |
| `/challenges`, `/tug`, `/records`, `/games` | Hub, scrolled to that section after first paint (used by feed and inbox links) |
| `/reveal/:raftDay` | Reveal ceremony for one day (pair, solo, or a gentle "not openable" state) |
| `/shoreline` | The full beach |
| `/dev` | Test harness, compiled only when `import.meta.env.DEV` (section 11) |

Manifest (`feature.ts`): `id: 'arcade-daily-dip'`, `title: 'The Daily Dip'`,
`tagline: 'One little challenge a day, opened together'`, `icon: '🌊'`, `order: 1`, `needsPartner: false`,
`keywords: ['daily', 'challenge', 'arcade', 'records', 'rope', 'games']`, `widget: () => import('./Widget')`.

### 3.1 Hub (`/`)

`<Screen title="The Daily Dip" subtitle={formatDay(today)} back actions={<IconButton label="Dip settings" />}>`.
One scrolling column, sections in this order. A sticky `Chip` row under the header (`Today · Challenges · Tug ·
Records · Games`) scrolls to sections with `scrollIntoView({ block: 'start' })` (instant under reduced motion).

```
┌──────────────────────────────────────┐
│ ‹  The Daily Dip            ⚙        │
│    Friday 25 December                │
│ [Today][Challenges][Tug][Records][Games]
│ ┌──────────────────────────────────┐ │
│ │ (pool art)   TODAY'S POOL        │ │  A  Today card
│ │ Tidestack · Sprint · ~2 min      │ │
│ │ Most points wins the tide        │ │
│ │ (my shell)        (their shell)  │ │
│ │ [        Dip in        ]         │ │
│ │ Warm up first ›                  │ │
│ └──────────────────────────────────┘ │
│ Unopened: [Tue · Glass Jars ›]       │  B  only when something is unopened
│ Yesterday's pool is still open ›     │  C  only in 'catch-up' or 'solo-ready'
│ ── Shoreline ── 43 days you both dipped   D
│  ◖ ◗ ◖ ◗ ◖ ◗ ◖ ◗ ◖ ◗   Walk the shoreline ›
│ ── Open challenges (2) ──            │  E
│ ── Kelp Tug ── this week             │  F
│ ── Records wall ──                   │  G
│ ── All games ──                      │  H
└──────────────────────────────────────┘
```

**A. Today card** (`data-testid="dip-today"`, `data-state={DipState}`). Always shows: pool art, "Today's pool",
game icon and title, variant title, typical length (section 4.9), and the scoring rule in words (from
`ScoreSpec`: `higher` → "Most {unit} wins the tide", `lower` + `ms` → "Fastest time wins the tide", `lower` +
`moves` → "Fewest moves wins the tide"). Below that, two shell slots: mine on the left, partner's on the right,
each with the member's `OtterAvatar`. Content per state (state machine in section 4.2):

| State | Shell slots | Body copy | Primary action (thumb zone) | Secondary |
|---|---|---|---|---|
| `open` | both empty | "One dip each. Same pool for both of you." | **Dip in** → game deep link | "Warm up first" → game lobby |
| `open-partner-in` | mine empty, theirs closed clam | "{partner} has dipped. Their score is under the shell." | **Dip in** | "Warm up first" |
| `sealed` | mine closed clam showing my own score in small type, theirs empty | "Tucked under a clam shell until {partner} dips too, or until today ends." | **Practise {game}** → game lobby | "Send a wave" (once per day, section 7) |
| `pair-ready` | two wiggling clams, no scores | "You both dipped. The shells open when you are ready." | **Open the shells** → `/reveal/:day` | none |
| `pair-seen` | both open with both scores, pair score badge and band name | the day's kind line (section 6.2) | **Practise {game}** | "Replay the reveal" |
| `unavailable` | as `open` | "Today's pool is in a game this phone can't reach yet. Close and reopen Otter Half to update, then come back." | **Browse all games** → scroll to H | none |

Not paired: `open` and `sealed` replace the partner slot with a dotted outline and the line "Dip solo for now.
When your partner joins the Raft, your shells will sit side by side." Offline (`useConnection().online ===
false`): a one-line note under the card, "Offline. You can still dip; your result washes in when you are back."

Empty state (no installed game has a `daily` variant): `EmptyState` with a tide-pool icon, title "The pool is
still filling", body "No dip-ready games are on this phone yet. Everything else below still works."
(`data-testid="dip-today-empty"`). The rest of the hub renders normally.

Loading: until `useDaily()` has data (cache read, milliseconds) show one `Skeleton` the size of the card. No
spinner for sync.

**B. Unopened reveals** (only when the list in section 4.3 is non-empty): a row of chips, oldest first, each
"{weekday} · {game}" → `/reveal/:day`. If my seen level for that day is `solo`, the chip reads
"{partner} caught up on {weekday}'s dip".

**C. Yesterday row** (only when yesterday's state is `catch-up` or `solo-ready`):

- `catch-up`, partner has dipped: highlighted `ListRow`, "{partner} left a dip in yesterday's pool ({game}).
  Catch up to open both shells. Shells only for late dips." → game deep link for yesterday.
- `catch-up`, partner has not dipped: quiet `ListRow`, "Yesterday's pool is still open ({game}). Shells only." →
  game deep link for yesterday.
- `solo-ready`: `ListRow`, "Yesterday's dip has washed in. Open your shell." → `/reveal/:yesterday`.

**D. Shoreline strip.** Header "Shoreline" with the count "{n} days you both dipped" (`data-testid=
"shore-count"`; n = 1 → "1 day you both dipped"). Below: the newest 14 shells on one wavy line, oldest left,
newest right with a soft arrival glow. Tap anywhere → `/shoreline`. Empty: a bare strip of sand with one line,
"Your beach starts with the first day you both dip."

**E. Open challenges.** `Section` titled "Open challenges" with a count badge from `useOpenChallenges().length`.
Non-empty: render the kit's `<OpenChallengesList />` (rows show "your move" or "sealed" and deep-link into the
game; behaviour belongs to the kit). Empty: "No open challenges. Any game's results screen can send one."
Not paired: "Challenges unlock when your partner joins the Raft."

**F. Kelp Tug card** (`data-testid="tug-card"`): section 4.8 defines every number.

- Header: "Kelp Tug" and "this week" (plus "New rope every Monday" in muted type).
- Rope: my otter on the left, partner's on the right, a kelp rope between them with a bow marker displaced toward
  the leader's side, and one bead per knot on each side.
- Count line: "{me} {myKnots} · {partner} {partnerKnots}" with `aria-label` "You have 3 knots, Sam has 2".
- Together meter: a kelp frond with one leaf per co-op win, label "Together: {together}".
- Captain line: "Last week's captain: {name}" with a small kelp crown on that otter; tie → "Last week:
  co-captains"; undefined → line omitted.
- Footer: "Versus wins tie knots. Co-op wins grow the kelp. Everyone gets the same Shells."
- Empty (all three numbers zero): rope hangs slack, body "The rope is slack. Any versus game ties the first
  knot; any co-op win grows the kelp."
- Not paired: rope with one otter, body "The rope needs two otters. It starts when your partner joins."

**G. Records wall** (`data-testid="records-wall"`).

- Totals line from all games: "All-time: you {w} · {partner} {l} · {t} dead heats · {c} co-op wins". If all
  four are zero: "No duels yet. Records appear here as you play."
- One collapsed row per game in catalog order (`availableGames()`): icon, title, and the head-to-head chip
  "you {a} · {partner} {b}" (hidden when both are zero). Tap to expand in place (accordion, one open at a time):
  - Per score variant: variant title, then three cells **Mine · {partner} · Raft best**, each formatted with
    `formatScore`, each with its comfort glyph (one, two or three waves for calm, rolling, choppy). The raft
    best cell shows the holder's avatar. Missing values render "not yet".
  - Head-to-head line: "Duels: you {a} · {partner} {b} · {ties} dead heats".
  - Together line: "Co-op wins: {coopWins}" and each joint record from section 6.4 that has a value
    ("Tallest shared cairn: 31 stones").
  - A "Play" button → `nav.open(gameId, '/')`.
  - Games with no score variants (Memory Mosaic, Pearl Volley) show only the head-to-head and together lines.
- The wall never shows attempt counts, play time or dates more precise than a day.

**H. All games** (`data-testid="games-dir"`). A `SegmentedControl` filter: `All · Together · Versus · Live · One
phone` (section 4.9 maps play models to filters). Each game is a card: icon, title, genre, one-line pitch, up to
four mode badges plus "+n", typical length, and a "dip" badge when it has a daily variant. Tap → game lobby.
When the partner is online (`usePresence().online`), a pill above the list reads "{partner} is here. Fancy
something live?" and tapping it selects the Live filter. Empty filter result: "Nothing in this corner yet."

**Settings sheet** (gear icon): section 9.

### 3.2 Reveal (`/reveal/:raftDay`)

`<Screen title="{weekday}'s dip" subtitle="{game} · {variant}" back tone="play">`. The variant shown depends on
the day's state (section 4.2):

| State on entry | What the screen shows |
|---|---|
| `pair-ready`, `pair-seen` | **Pair ceremony** (below). `pair-seen` starts at the final frame with a "Replay" button. |
| `solo-ready`, `solo-seen` | **Solo ceremony**: my clam opens, the partner's stays shut with a sleeping otter; my score counts up; my own tide mark (half score) fills a single gauge; one solo line; no pair score, no Pearl. |
| `sealed` | Both clams shut. "Still sealed. It opens when {partner} dips, or when today ends." Button: "Back to the Dip". |
| `open`, `open-partner-in`, `catch-up` | "You haven't dipped this one yet." Button: **Dip in** (deep link for that day). |
| `closed`, `not-yet`, `unavailable` | "This pool isn't open for you right now." Button: "Back to the Dip". |
| invalid `:raftDay` (not `YYYY-MM-DD`) | same as `closed`. |

Pair ceremony phases (timings in section 4.6):

1. `ready` — two clams, an otter beside each, names underneath. Button **Open the shells**
   (`data-testid="reveal-open"`). If the partner is on the same reveal right now: "{partner} is here too."
2. `counting` — both clams pop open; both scores count up side by side (`reveal-mine`, `reveal-theirs`), each
   with a bar filling to that partner's half score, comfort glyph below. The better result gets a small
   starfish; an exact tie gets two.
3. `pair` — a tide gauge between the otters fills to the pair score (`reveal-pair`), then the band name stamps
   in ("High tide").
4. `line` — the kind line fades in (`reveal-line`).
5. `rewards` — if the day is a Pearl day, a pearl drops into the gauge with "Pearl day: you both dipped
   today"; then one shell flies down to a strip of sand with "{n} days you both dipped". For a late pair
   reveal the caption is "Late dips earn Shells, and the shell still lands on your beach."
6. `done` — buttons: **Back to the Dip**, "Practise {game}", "Walk the shoreline".

Variants of the pair ceremony: **mixed rules** (section 4.5) and **unrated** (no par band for the variant) skip
phase 3 and use their own line set. Tapping anywhere during phases 2 to 5 skips to `done`.

Error handling: the screen reads only cached documents, so it works offline. If the game named by the day is not
in this build's catalog, the title falls back to "a pool from another tide" and scores format as plain points.

### 3.3 Shoreline (`/shoreline`)

`<Screen title="Shoreline" subtitle="{n} days you both dipped" back>`. A vertical beach, newest month at the top
(next to a thin animated waterline), older months further up the sand. Each month is a strip with a driftwood
label ("December 2026 · 9") and that month's shells laid out by `layoutShoreline` (section 4.4). Milestone
shells carry a small driftwood sign ("25"). Each shell is a button (`aria-label` "12 December, Tidestack, you
both dipped") that opens a `Sheet`: date, game, "You both dipped" and **Replay the reveal** → `/reveal/:day`.
Missed days are not drawn, not counted and not listed anywhere. Empty: sand, one sleeping-otter illustration,
"Your beach starts with the first day you both dip." with a button "Back to the Dip". Months render lazily in
chunks of six ("Further up the beach" button) so years of shells stay light.

### 3.4 Widget (`Widget.tsx`)

A light home card (no art beyond the game icon): "Today's pool: {game}" plus one status line and a chevron, tap
→ hub. Status by state: `open` "Dip in", `open-partner-in` "{partner} has dipped", `sealed` "Sealed under a
shell", `pair-ready` "Both dipped: open the shells", `pair-seen` "Pair score {n}", `unavailable` and empty →
"Open the arcade". It calls only `useDaily()`, `useMyDipLog()` and `availableGames()`.

## 4. Rules and mechanics

### 4.1 The Raft day

- A **Raft day** is a date label `YYYY-MM-DD`. Each partner lives a label on their own local calendar, as
  reported by the platform day helper (`day.today()`), which the kit wraps: **"today" for this module is
  `useDaily().raftDay`**, and the module never computes "today" any other way.
- Both partners get the identical challenge for a label. Partners in different time zones play the same label
  during different absolute hours; that is intended and never penalised.
- A result is **on-day** when it was submitted while the submitter's own today equalled the label. A result
  submitted the next day is a **catch-up**. Results for older labels cannot be submitted.
- "The day ends" for a viewer when their own today moves past the label. To notice the rollover the hub
  re-renders on `visibilitychange` (to visible) and on a 60-second interval while mounted.
- `age = day.diff(today, raftDay)`: 0 today, 1 yesterday, 2 or more older, negative when the partner is ahead
  of me and the label has not started for me.
- Day arithmetic the platform lacks lives in `logic/dayMath.ts`: `prevDay(key)`, `monthOf(key)`,
  `isDayKey(s)`, all pure, using `Date.UTC` only.

### 4.2 Dip state machine (pure, `logic/dipState.ts`)

```ts
export type Seen = 'none' | 'solo' | 'pair';
export interface DipFacts {
  age: number;              // section 4.1
  mineIn: boolean;          // view.mine !== undefined
  theirsIn: boolean;        // view.theirsIn || view.theirs !== undefined
  theirsVisible: boolean;   // view.theirs !== undefined
  seen: Seen;               // my seen level for this day (section 5.1); older than 14 days counts as 'pair'
  playable: boolean;        // the day's game is in availableGames() on this phone
}
export type DipState =
  | 'open' | 'open-partner-in' | 'sealed' | 'unavailable'
  | 'pair-ready' | 'pair-seen' | 'solo-ready' | 'solo-seen'
  | 'catch-up' | 'closed' | 'not-yet';
export function dipState(f: DipFacts): DipState;
```

Evaluate in this order; the first match wins:

| # | Condition | State |
|---|---|---|
| 1 | `mineIn && theirsVisible` | `seen === 'pair'` → `pair-seen`, else `pair-ready` (any age; `seen === 'solo'` here means a late pair reveal) |
| 2 | `age < 0` | `not-yet` |
| 3 | `mineIn && age === 0` | `sealed` |
| 4 | `mineIn && age >= 1` | `seen === 'none'` → `solo-ready`, else `solo-seen` |
| 5 | `age >= 2` | `closed` |
| 6 | `!playable` | `unavailable` |
| 7 | `age === 1` | `catch-up` |
| 8 | otherwise (`age === 0`) | `theirsIn` → `open-partner-in`, else `open` |

Notes: rule 1 uses `theirsVisible`, so in the second or so between the partner's write and the server opening
both seals the state stays `sealed`. Rule 4 means a solo dipper gets their reveal at day end; if the partner
then catches up, rule 1 takes over and the reveal becomes a pair reveal. A day I never dipped never produces a
reveal for me, whatever the partner did.

One attempt counts: the kit accepts one daily result per member per label. A dip that is interrupted before it
ends (app closed, call, quit from the pause sheet) was never submitted and can be started again; this is the
honour system, by design. Free practice on other seeds lives in the game lobby and is always available.

### 4.3 Which days the hub looks at

- **Today**: `useDaily()`.
- **Yesterday**: `useDaily(prevDay(today))`, shown only as row C in states `catch-up` and `solo-ready`.
- **Unopened pair reveals**: days from `useShoreline(14)` with `0 < day.diff(today, raftDay) <= 14` whose seen
  level is not `pair`. Today is excluded (the Today card handles it). The hub never calls `useDaily` for
  arbitrary old days; only the reveal screen does, for the one day in its URL.
- Solo results older than yesterday that were never opened simply disappear. Nothing needs to be "collected".

### 4.4 Shoreline derivation (pure, `logic/shoreline.ts`)

```ts
export interface ShoreDay { raftDay: string; gameId: string }
export type ShellShape = 'cockle' | 'whelk' | 'fan' | 'cone' | 'limpet' | 'sand-dollar';
export interface ShellSpot {
  raftDay: string; gameId: string; shape: ShellShape;
  index: number;                 // 1-based position in the whole beach, oldest = 1
  milestone?: number;            // set when index is a milestone value
  x: number;                     // 0..1 across the strip
  y: number;                     // px from the top of the month strip
  rot: number;                   // degrees, -24..24
  scale: number;                 // 0.86..1.14
  tone: 0 | 1 | 2 | 3;           // maps to shell, accent-soft, pearl-soft, primary-soft tokens
}
export interface MonthStrip { month: string; count: number; height: number; spots: ShellSpot[] }
export const SHORE_MILESTONES = [10, 25, 50, 100, 200, 365, 500, 730, 1000] as const;
export function layoutShoreline(days: ShoreDay[], perRow?: number): MonthStrip[];   // perRow default 6
export function stripPreview(days: ShoreDay[], count?: number): ShellSpot[];        // newest `count`, default 14
```

Rules:

1. Drop entries whose `raftDay` fails `isDayKey`; de-duplicate by `raftDay` (first wins); sort ascending.
2. `index` counts from 1 over the whole sorted list. `milestone` is set when `index` is in `SHORE_MILESTONES`.
3. Group by `monthOf(raftDay)`. Output strips **newest month first**; within a strip, spots stay oldest first.
4. Inside a month, spot `i` (0-based) sits in row `r = floor(i / perRow)`, slot `s = i % perRow`. Odd rows run
   right to left (`col = perRow - 1 - s`), even rows left to right (`col = s`), so the path snakes.
5. With `h = rng(seedFrom('shore', raftDay))` (kit `seedFrom`, platform `rng`) drawn in this fixed order:
   `jx = h.next()`, `jy = h.next()`, `jr = h.next()`, `js = h.next()`, `jt = h.int(0, 3)`:
   `x = (col + 0.5) / perRow + (jx - 0.5) * 0.08`, clamped to `0.06..0.94`;
   `y = 20 + r * 56 + WAVE[col % 6] + (jy - 0.5) * 12` with `WAVE = [0, 8, 14, 8, 0, -6]`;
   `rot = (jr - 0.5) * 48`; `scale = 0.86 + js * 0.28`; `tone = jt`.
6. `shape = SHELL_FOR_GAME[gameId] ?? 'cockle'` (section 6.3).
7. `height = 40 + (floor((count - 1) / perRow) + 1) * 56`.
8. `stripPreview` takes the newest `count` days (after rule 1), keeps their real `index` and `milestone`, and
   lays them on one row: `x = (i + 0.5) / n`, `y = 20 + WAVE[i % 6]`, same `rot`, `scale`, `tone` as above.

A missed day leaves no slot, no gap and no marker. The same input always yields the same beach on both phones.

Milestones: when `useShoreline().length` first reaches a value in `SHORE_MILESTONES`, the hub posts one feed
moment and grants a small Pearl reward, both idempotent by key (section 7).

### 4.5 Pair score (pure, `logic/pairScore.ts`)

```ts
export interface ParBand { shallow: number; deep: number }        // in the variant's own score unit
export type TideBand = 'ripple' | 'swell' | 'high-tide' | 'spring-tide';
export function halfScore(score: number, band: ParBand): number;  // integer 10..100
export function pairScore(halfA: number, halfB: number): number;  // integer 10..100
export function tideBand(pair: number): TideBand;
export function parBandFor(gameId: string, variantId: string): ParBand | undefined;   // section 6.1
```

- `shallow` is a relaxed first try and maps to 25. `deep` is an excellent run and maps to 100. For
  lower-is-better variants `shallow > deep`; the same formula covers both directions.
- `halfScore`: if `deep === shallow` return 50. Otherwise `t = (score - shallow) / (deep - shallow)` and the
  result is `clamp(Math.round(25 + 75 * t), 10, 100)`. Finishing at all is worth at least 10.
- `pairScore`: with `hi = max(halfA, halfB)` and `lo = min(halfA, halfB)`, the result is
  `Math.round((6 * hi + 4 * lo) / 10)`. The stronger dip carries a little more, so one rough run never sinks
  the pair, and both halves always matter.
- `tideBand`: 10 to 39 `ripple`, 40 to 64 `swell`, 65 to 84 `high-tide`, 85 to 100 `spring-tide`. Display names:
  "Ripple", "Swell", "High tide", "Spring tide".
- Comfort levels do not change the maths. They are shown beside each score.

Worked examples (use these as unit-test fixtures):

| Variant, band | A | B | half A | half B | pair | band |
|---|---|---|---|---|---|---|
| points, higher, 3,000 / 15,000 | 12,400 | 11,900 | 84 | 81 | 83 | high tide |
| ms, lower, 300,000 / 90,000 | 142,300 | 240,000 | 81 | 46 | 67 | high tide |
| moves, lower, 45 / 22 | 22 | 60 | 100 | 10 | 64 | swell |
| stones, higher, 6 / 30 | 6 | 6 | 25 | 25 | 25 | ripple |
| any, `deep === shallow` | x | y | 50 | 50 | 50 | swell |

Which number is displayed: `view.pairScore` when the kit supplies one, otherwise
`pairScore(halfScore(mine), halfScore(theirs))`. The bars in the ceremony always use `halfScore`. Special cases:

- **Unrated**: `parBandFor` returns `undefined` and the kit supplied no pair score → no gauge, no band; both
  scores still count up; line from the `unrated` set.
- **Mixed rules**: the two results were played on different rules versions (`view.mixedRules === true`,
  section 5.3) → no gauge, no band, no starfish; line from the `mixed` set. The Pearl and the shoreline shell
  are unaffected, because they reward dipping together, not the comparison.
- **Solo reveal**: the gauge shows my own `halfScore` labelled "Your tide mark". No pair score.
- **Better result** (starfish): by `ScoreSpec.better`; equal scores are a dead heat and both get one. No
  winner banner, no "beat" wording anywhere on this screen.

### 4.6 Ceremony timings

| Phase | Full style | Quick style or reduced motion |
|---|---|---|
| clams open | 500 ms pop with squash | 150 ms fade |
| score count-up (both in parallel) | 1,800 ms, ease-out, values via `formatScore` each frame | final values at once |
| pause | 300 ms | none |
| gauge fill to pair score | 1,200 ms, band name stamps at the end | final value, band name fades in |
| line | 400 ms fade | 150 ms fade |
| rewards (pearl drop, shell flight) | 900 ms + 700 ms | captions only |

The seen level is written when phase `counting` starts (not at the end), so leaving mid-ceremony does not make
it replay unasked. "Replay" restarts from `ready` without any writes.

### 4.7 Watch together

- While the reveal screen for day D is mounted in phase `ready`, it calls `setPresence({ dipReveal: D })`, and
  clears it (`{ dipReveal: null }`) on leaving the phase or unmounting.
- "{partner} is here too" shows when `usePresence().state.dipReveal === D`.
- Tapping **Open the shells** sends `{ t: 'start', raftDay: D, at: now() + 700 }` on channel
  `arcade-daily-dip.reveal` and schedules the local start at `at`.
- A phone that receives `start` for the day it is showing, while in phase `ready`, with the "Open together"
  setting on, schedules its own start at `at` (immediately if `at` has passed). Otherwise the message is ignored.
- Messages are best effort. If one is lost, the other phone simply waits for its own tap. No state depends on it.

### 4.8 Kelp Tug display

From `useKelpTug()` (`week`, `myKnots`, `partnerKnots`, `together`, `captainLastWeek`); pure helpers in
`logic/weekly.ts`:

- `ropeOffset(my, partner) = clamp(my - partner, -6, 6)`. The bow sits `offset * 18` px from the rope's centre,
  toward my side (left) when positive. The clamp means the bow never reaches either otter.
- Beads: one per knot on the owner's side, at most 8 drawn, then "+{n}".
- Fronds: `min(together, 12)` leaves, then "+{n}" beside the label.
- Captain: `captainLastWeek` equal to a member id → that member; `'tie'` → co-captains; `undefined` → no line.
- Weekly reset: the kit starts a new week when its week key changes. This module's only job is the feed post:
  whenever the hub mounts with a partner present and `captainLastWeek !== undefined`, call `activity.post` once
  with key `arcade-daily-dip:rope:before:<week>` (the *current* week key, so no week arithmetic is needed) and
  the text from `ropePost` (section 7). The key makes the post happen once per Raft per week, whichever phone
  gets there first.
- The Daily Dip itself never moves the rope or the together meter. Its together reward is the Pearl.

### 4.9 Catalog helpers (pure, `logic/catalogView.ts`)

- `typicalLength(game)`: if `LENGTH_NOTES[game.id]` exists use it (section 6.5). Otherwise take the smallest
  `approxSeconds` among the game's variants: under 45 → "under a minute"; 45 to 89 → "~1 min"; 90 to 599 →
  "~{round(s / 60)} min"; 600 or more → "10+ min"; no variants → "" (omit).
- `modeBadges(game)`: labels in this fixed order for the models present: `async-coop` "Co-op", `async-turns`
  "Turns", `async-duel` "Duel", `live-coop` "Live co-op", `live-versus` "Live versus", `same-phone` "One phone",
  `solo` "Solo". Show the first four; the rest collapse into "+n".
- `matchesFilter(game, filter)`: `All` → true; `Together` → has `async-coop` or `live-coop`; `Versus` → has
  `async-duel`, `async-turns` or `live-versus`; `Live` → has `live-coop` or `live-versus`; `One phone` → has
  `same-phone`.
- `hasDaily(game)`: any variant with `daily === true`.

### 4.10 Edge cases (complete list)

| Case | Behaviour |
|---|---|
| Partners in different time zones | Each plays label D on their own calendar. If my day ends first I get a solo reveal; if the partner then dips D while it is still their today, it is a full on-day pair: Pearl granted, and my hub shows it under "Unopened". |
| Partner is ahead of me and already on D+1 | I still see D as today. Their D+1 does not appear on my phone until my own rollover. A link to `/reveal/D+1` shows `not-yet`. |
| I travel and my local date repeats or skips | The state machine is a pure function of facts, so a repeated day shows what I already did, and a skipped day is just yesterday (catch-up) or older (closed). |
| The rollover happens while the hub is open | Next tick or return-to-foreground re-renders: yesterday's `sealed` becomes `solo-ready` in row C, the Today card shows the new pool. No toast, no sound. |
| The rollover happens while I am mid-dip in the game | The game was opened with `?daily=D`; the kit accepts the result as a catch-up for D if it lands on D+1 (Shells only). The hub needs no special handling. |
| Picked game is not on this phone (older build, or hidden) | State `unavailable` while I have not dipped: explanatory card, no penalty, the rest of the hub works. If the id is not even in this build's static catalog, the title reads "a brand-new pool". Days I already dipped still reveal normally. |
| Picked game is not on the partner's phone | Invisible to me: my dip stays sealed and I get a solo reveal at day end. |
| The kit replaces an unplayed pick | The hub is reactive: it renders whatever `useDaily()` returns. |
| Rules version differs, my build is older than the partner's result | Handled inside the game on launch by the kit ("update to dip the same water"). I return to the hub with no result; state unchanged. |
| Rules version differs, my build is newer | I play on my version; the kit marks the day mixed; the reveal uses the mixed-rules variant (section 4.5). |
| One partner sees the reveal first | Seen levels are per member and private. Until I have opened a pair reveal myself, my Today card, widget, chips and every notification or feed text show no scores and no pair score. Each partner gets the full ceremony once; replays are free. The records wall is not hidden (a new best may be visible there); that small leak is accepted. |
| Both finish within the same second | The server opens both seals; both hubs flip to `pair-ready`; either tap can open both phones (section 4.7). |
| My result is still pending (submitted offline) | State `sealed` with the offline note. The partner sees nothing until it syncs. Any reveal follows normally afterwards. |
| Partner's result arrives while I am watching my solo reveal | The ceremony in progress finishes as solo. The hub then lists the day under "Unopened" as a late pair reveal. |
| Partner leaves the Raft or was never paired | Solo flow only; pair sections show their not-paired copy. Old shoreline shells remain. |
| Reveal link for a day older than 14 days | Seen level counts as `pair`: the reveal opens at its final frame with "Replay". |
| No daily-capable game installed | Today card empty state; rows B and C hidden; everything else renders. |

## 5. Data model

### 5.1 Collections owned by this module

One collection, one document per member.

```ts
// arcade-daily-dip.log / <memberId>      created with { private: true }
interface MyDipLog {
  seen:  Record<string /* raftDay */, 'solo' | 'pair'>;   // only the most recent 14 day keys are kept
  waved: Record<string /* raftDay */, true>;              // I used "Send a wave" for that day
}
```

- **Private**: yes. A partner can never see whether or when the other opened a reveal.
- Writes are plain optimistic `db.merge` patches (offline-safe), for example
  `{ seen: { '2026-12-25': 'pair', '2026-12-10': null } }`. Every write also nulls keys older than 14 days
  relative to today (`pruneLog`, pure). The two patches a member's two devices might send touch different keys
  and merge cleanly.
- `useMyDipLog()` wraps `useDoc('arcade-daily-dip.log', me.id)` and returns `{ seenOf(day): Seen, wavedOn(day):
  boolean, markSeen(day, level), markWaved(day) }`. `markSeen` never downgrades (`pair` stays `pair`).
- **Compare-and-set**: none. This module has no shared mutable document; everything it emits once uses an
  idempotency key (section 7).

Settings (platform `useMySetting`, synced across my devices): `arcade-daily-dip.revealStyle`
(`'full' | 'quick'`, default `'full'`) and `arcade-daily-dip.openTogether` (boolean, default `true`).

### 5.2 Ephemeral traffic

| Channel or presence | Payload | Purpose |
|---|---|---|
| channel `arcade-daily-dip.reveal` | `{ t: 'start'; raftDay: string; at: number }` | watch together (section 4.7) |
| presence state key `dipReveal` | `string \| null` (a Raft day) | "{partner} is here too" |

### 5.3 Kit contract (read-only use of `arcade-kit`)

Hooks and helpers used, exactly as sketched in the overview section 4.1: `availableGames`, `ARCADE_GAMES`,
`getGame`, `getVariant`, `formatScore`, `seedFrom`, `useDaily`, `dailyLink`, `useShoreline`,
`useOpenChallenges`, `<OpenChallengesList>`, `useKelpTug`, `useBests`, `useRivalry`, `useCoopRecord`, and in
the dev harness only `submitRun`. Kit behaviour this module relies on:

| # | Assumed kit behaviour |
|---|---|
| K1 | `useDaily()` returns the viewer's current Raft day (platform `day.today()` label) and `useDaily(d)` returns day `d`; both are safe to call for today and yesterday and never throw. |
| K2 | The day's `{ gameId, variantId, seed }` is stored once and is identical on both phones; it is chosen deterministically from installed daily-capable variants and is never the same game as the previous day's pick when two or more games qualify. |
| K3 | `submitRun` with `context: { kind: 'daily', raftDay }` stores one sealed result per member per label, for today or yesterday only, and returns `RunOutcome.daily`. Both results become visible together when the second lands. |
| K4 | Rewards are granted inside `submitRun`: `daily.done` (Shells) for every accepted daily result, `daily.both` (one Pearl, Bond XP) when the second result lands and both results are on-day. This module never grants either. |
| K5 | When the second result lands the kit notifies the first dipper and posts the feed card, with the texts, links and keys in section 7. |
| K6 | The game's results screen, for a daily run, exits to `/f/arcade-daily-dip` (or `/f/arcade-daily-dip/reveal/<day>` when both results are in). |
| K7 | A rules-version difference is detected by the kit when the game launches with `?daily=`; the hub is not involved. |
| K8 | `useShoreline(limit?)` lists every day on which both results exist, on-day or catch-up. This module sorts and de-duplicates itself. |
| K9 | `useKelpTug().captainLastWeek` is `undefined` when last week had no recorded outcome at all. |

Deep link: `openDip(view)` calls `nav.open(view.gameId, '/?daily=' + view.raftDay)`, which is the same target
as `dailyLink(view)`. The lobby link is `nav.open(gameId, '/')`.

Two optional additions requested from the kit, each with a fallback so this module works without them:

| Request | Used for | Fallback when absent |
|---|---|---|
| `ChallengeEntry.onDay?: boolean` on daily entries | "Pearl day" caption in the ceremony | `day.key(entry.at) === raftDay` (exact when both partners share a time zone) |
| `DailyView.mixedRules?: boolean` | mixed-rules reveal variant | treated as `false` |

Derived values: `pearlDay = revealed && onDay(mine) && onDay(theirs)`; `late = revealed && !pearlDay`.

## 6. Content needed

All content ships as small data files in `content/`. The builder writes the full sets; examples below are
original and set the tone: warm, short, lightly witty, never blaming, never mentioning who scored less.

### 6.1 Par bands (`content/parBands.ts`)

`PAR_BANDS: Record<string, ParBand>` keyed `"<gameId>/<variantId>"`, one entry per daily variant in the
catalog (14 at the time of writing). The values below are starting points; before shipping, set each from
that game's spec (its scoring section) so that a relaxed first try lands near `shallow` and a very good run
near `deep`. A variant with no entry is "unrated" (section 4.5), which is safe.

| Key | Unit, better | shallow | deep |
|---|---|---|---|
| `arcade-tidestack/sprint` | points, higher | 3,000 | 15,000 |
| `arcade-seaglass-voyage/tide15` | points, higher | 1,500 | 6,000 |
| `arcade-raftwright/deck20` | points, higher | 300 | 1,200 |
| `arcade-urchin-hunt/solo10` | ms, lower | 240,000 | 75,000 |
| `arcade-sand-sketches/pattern10` | ms, lower | 360,000 | 120,000 |
| `arcade-hold-paws/drift` | meters, higher | 150 | 1,200 |
| `arcade-tide-tables/quick6` | ms, lower | 300,000 | 90,000 |
| `arcade-tidepool-drop/drops30` | points, higher | 400 | 2,500 |
| `arcade-bubble-reef/shots` | moves, lower | 45 | 22 |
| `arcade-splash-duels/gauntlet3` | points, higher | 900 | 2,700 |
| `arcade-glass-jars/pours` | moves, lower | 60 | 32 |
| `arcade-clam-clatter/launch15` | points, higher | 500 | 3,000 |
| `arcade-pup-parade/classic` | points, higher | 80 | 600 |
| `arcade-cairn/height` | stones, higher | 6 | 30 |

A unit test asserts that every band's direction matches the catalog (`deep > shallow` exactly when the
variant's `better` is `'higher'`) and that every key names a real daily variant.

### 6.2 Reveal lines (`content/lines.ts`)

`LINES: Record<LineSet, string[]>` with placeholders `{me}`, `{partner}`, `{game}`. The line for a day is
`set[seedFrom('dip-line', raftDay) % set.length]`, so both partners read the same sentence. Set choice, first
match wins: `mixed` → `unrated` → `late` or `late-me` (pair reveal that is not a Pearl day) → `dead-heat`
(equal scores) → `close` (`|halfA - halfB| <= 3`) → the tide band's set. Solo ceremonies use `solo`.

Quantities: 10 lines for each of the four bands; 6 each for `close`, `dead-heat`, `late`, `late-me` and `solo`;
4 each for `mixed` and `unrated`. Total 78. Maximum 110 characters. No line names a lower scorer or uses
"lose", "beat", "fail", "streak", "waiting".

Examples:

- `spring-tide`: "Spring tide! The whole cove heard that splash."
- `spring-tide`: "{me} and {partner}, you made the water glow today."
- `high-tide`: "High tide. The gulls are impressed, and gulls are hard to impress."
- `swell`: "A steady swell. Good honest splashing all round."
- `ripple`: "A gentle ripple. The pool was in a mood today, and that is on the pool."
- `ripple`: "Small splash, good company. That is the part that counts."
- `close`: "Nearly the same splash. Are you two sharing a brain?"
- `dead-heat`: "Dead heat. The clams cannot tell you apart."
- `late`: "{partner} caught up on this one. Better late than landlocked."
- `solo`: "Just you and the tide today. Still counts, still lovely."
- `mixed`: "The pool changed shape mid-day, so no tide mark. Two good dips all the same."
- `unrated`: "First time anyone has measured this pool. You two set the tide line."

Late pair reveals have two sets, chosen by who submitted later (compare the two entries' `at`): the viewer
who dipped first reads a `late` line, where `{partner}` is the one who caught up; the viewer who caught up
reads the `late-me` line at the same index ("You caught up on this one. Better late than landlocked."). Write
the two sets as index-aligned twins so both partners read the same thought.

### 6.3 Shell art and mapping (`content/shellMap.ts`, `art/Shells.tsx`)

Six original shell silhouettes drawn as inline SVG (24 × 24 viewBox, two-tone with one highlight stroke):
`cockle`, `whelk`, `fan`, `cone`, `limpet`, `sand-dollar`. `SHELL_FOR_GAME` assigns one to each catalog game so
a glance at the beach hints at what was played; unknown ids fall back to `cockle`. Suggested mapping: stacker
and block games → `cone`; swap-match and sort → `fan`; sweeper, sudoku, picture logic → `sand-dollar`; swimmer
and paddle → `whelk`; drop-merge, bubbles, breaker → `limpet`; everything else → `cockle`.

### 6.4 Joint record labels (`content/coopRecords.ts`)

`COOP_RECORDS: Record<string /* gameId */, Array<{ key: string; label: string; unit: ScoreSpec['unit'] }>>`.
The keys must equal the `key` each game passes to `submitCoopRecord`; collect them from the game specs
(section 7 of each). At most three per game. A key with no stored value renders nothing, so a wrong or
missing key can never show false data. Label examples: "Rows survived in one shared well", "Tallest shared
cairn", "Longest rally", "Best paws-held swim", "Fewest ouches on a shared pool", "Longest-lived clam wall".

### 6.5 Small copy tables

- `LENGTH_NOTES` (section 4.9) for games whose length is not a variant length, for example
  `'arcade-memory-mosaic': 'ongoing'`, `'arcade-seaglass-voyage': '~3 min a level'`,
  `'arcade-pearl-volley': '~3 min'`.
- State copy for the Today card, rows, empty states and the widget: exactly the strings in section 3.
- Month and weekday names come from `formatDay` and `date-fns`; no hand-written calendars.

## 7. Rewards, notifications, activity-feed moments, stats tracked

Rewards:

| Moment | Granted by | Amount intent | Key |
|---|---|---|---|
| Daily result accepted (on-day or catch-up) | kit, `rewardMoment('daily.done')` | Shells (daily ritual band) | kit's |
| Both dipped on-day | kit, `rewardMoment('daily.both')` | 1 Pearl + Bond XP | kit's |
| Shoreline milestone reached | this module, `rewards.grant({ feature: 'arcade-daily-dip', reason: 'shoreline-milestone', pearls, key })` | 1 Pearl; 3 Pearls at 100 and at 365 | `arcade-daily-dip:shore:<n>` |

The ceremony never prints reward amounts it cannot verify. It shows the qualitative captions from section 3.2;
the platform's own reward toasts carry the numbers.

Notifications:

| Event | Sent by | To | Title / body | Link | Key |
|---|---|---|---|---|---|
| Daily revealed (second result lands) | kit (K5) | the first dipper | "Today's dip is ready to open" / "You both dipped in {game}. The shells open when you are." (`kind: 'info'`) | `link('arcade-daily-dip', '/reveal/<day>')` | `arcade-daily:<day>:revealed` |
| Late reveal (catch-up lands) | kit (K5) | the first dipper | "{name} caught up on {weekday}'s dip" / "Both shells are ready to open." | same | same key |
| Challenge received, challenge revealed | kit | per kit spec | per kit spec | into the game | kit's |
| Wave (manual, optional) | this module | partner | "{me} dipped in today's pool" / "It is {game}. Sealed until you have had a go. No rush." (`kind: 'nudge'`) | `link('arcade-daily-dip', '/')` | `arcade-daily-dip:wave:<day>:<meId>` |

- No notification text ever contains a score.
- The wave is user-initiated, available only in state `sealed` with a partner present, once per member per
  Raft day (`log.waved`), and never sent automatically. After sending, the link reads "Wave sent".
- Opening a reveal calls `notify.clear('arcade-daily:<day>:revealed')`.
- This module sends no reminders, no "come back" prompts and nothing about missed days.

Activity feed:

| Moment | Posted by | Text (a predicate; `together: true`) | Link | Key |
|---|---|---|---|---|
| Daily reveal card | kit (K5) | "and {partner} both dipped in {game}. The shells are open." (spoiler-free: no scores) | `/reveal/<day>` | `arcade-daily:<day>:feed` |
| Weekly rope result | this module | captain is the poster: "takes the kelp crown for the week"; captain is the partner: "hands the kelp crown to {partner} for the week"; tie: "and {partner} tied the rope dead even. Co-captains." (icon 🪢) | `link('arcade-daily-dip', '/tug')` | `arcade-daily-dip:rope:before:<week>` |
| Shoreline milestone | this module | "and {partner} have dipped together on {n} days" (icon 🐚) | `link('arcade-daily-dip', '/shoreline')` | `arcade-daily-dip:shore:<n>` |

Solo reveals and catch-up Shells never post to the feed.

Stats (`stats.record('arcade-daily-dip', …)`), written at most once per member per day, at the moment
`markSeen` first raises a day to `pair`: `{ result: 'done', score: pairScore, vs: 'partner', mode: 'pair' }`
(omit `score` for mixed or unrated days). This yields "pair reveals opened" (plays) and "best pair score"
(bestScore), shown in the shoreline header as "Best pair tide: {n}" when present. Per-game plays, bests and
head-to-head are recorded by the kit, not here. Nothing about time of day or time spent is stored.

## 8. Juice and delight

- **Pool art** (inline SVG, no canvas): a rock-rimmed tide pool whose water shimmers with a slow CSS gradient
  drift; in `sealed` a single bubble rises every few seconds from my clam; in `pair-ready` both clams wiggle
  (2-degree rock, 1.2 s loop).
- **Clams**: closed clam is a two-piece SVG; opening is a 500 ms squash-and-pop (`motion` spring) with
  `sfx.play('pop')` and `haptics.medium()`.
- **Count-up**: `sfx.play('tick', { volume: 0.3 })` on at most 12 evenly spaced steps, pitch rising; bars fill
  in the member's colour with a glyph at the tip (one wave shape per member, so colour is not the only signal).
- **Gauge**: fills like water rising in a glass tube; band stamp lands with `sfx.play('success')` and
  `haptics.success()`; `spring-tide` adds `celebrate('stars')`.
- **Pearl day**: `sfx.play('pearl')`, `celebrate('pearls', …)` kept short; the pearl drops with one bounce.
- **Shell flight**: the day's shell (shape from section 6.3) arcs down to the sand strip, `sfx.play('place')`.
- **Otter cameos**: `OtterAvatar` moods: cheering on a pair reveal, sleeping beside an empty partner slot,
  both leaning in during `pair-ready`. On a watch-together start both otters high-five before the clams open.
- **Rope**: the bow slides to its new offset with a soft overshoot when the numbers change while the card is
  on screen; a slack rope sways gently.
- **Shoreline**: the waterline at the top laps (4 s loop); the newest shell has a brief glint on arrival.
- All looping motion stops under reduced motion; all sound and haptics go through `@/core/fx` and so follow
  the device preferences.

## 9. Accessibility and settings

- Every interactive thing is a real `<button>` or link with a visible focus ring and a touch target of at
  least 44 px. Shells on the beach are buttons inside an ordered list.
- State is never colour-only: each Today card state has an icon and a text label; member bars carry glyphs;
  comfort uses one, two or three wave marks with an `aria-label` ("rolling").
- The ceremony has one `aria-live="polite"` region that announces the final result once, for example "You
  12,400. Sam 11,900. Pair score 83, high tide." followed by the line. Skipping is available by tap, and by
  the "Skip" button that receives focus when the ceremony starts.
- The rope and the fronds are decorative (`aria-hidden`); the count line and "Together: n" carry the meaning.
- Text scales to 200%: the Today card stacks its shell slots vertically below 340 px of available width;
  record cells wrap to one per line; no horizontal scroll at 360 px.
- Reduced motion (`useReducedMotion()`): ceremony uses the quick column of section 4.6, no flights, no loops,
  instant section scrolling.
- Both themes through semantic tokens only; shells use `shell`, `accent-soft`, `pearl-soft`, `primary-soft`.
- Settings sheet (per member):
  - **Reveal style**: Full / Quick (`revealStyle`).
  - **Open together**: on / off (`openTogether`) — "When {partner} opens the shells while you are both here,
    open mine too."
  - A short "How the Dip works" block: one dip each per day; sealed until both dip or the day ends; both on the
    same day earns a Pearl; yesterday stays open for Shells; missed days are never shown.
- Notification muting is the platform inbox's job; this module adds no extra switches.

## 10. Acceptance checklist

1. The hub renders, in order, the Today card, Shoreline strip, Open challenges, Kelp Tug, Records wall and All
   games, with no horizontal scroll at 360 px in both themes, and each of `/challenges`, `/tug`, `/records`,
   `/games` opens the hub scrolled to its section.
2. Both phones show the same game, variant and typical length in the Today card for the same Raft day.
3. "Dip in" opens the picked game with `?daily=<raftDay>`; "Warm up first" and "Practise" open the game lobby
   without the parameter.
4. After A's result is in: A's card is `sealed` and shows only A's own score; B's card is `open-partner-in`
   and contains no score of A anywhere on the hub or in the widget.
5. After both results are in, both cards are `pair-ready` and show no scores until that member opens the
   ceremony; the member who has not opened it still sees no scores after the other has.
6. The pair ceremony shows both scores, the same pair score and the same kind line on both phones; the pair
   score matches `pairScore(halfScore(a), halfScore(b))` for the fixtures in section 4.5.
7. Two-phone scenario: with both phones on `/reveal/<today>` in phase `ready`, tapping "Open the shells" on A
   starts the ceremony on B within a second without a tap on B; with "Open together" off on B, B does not start.
8. After the ceremony the Today card is `pair-seen` with a "Replay the reveal" link, the shoreline count rose
   by one on both phones, and the new shell appears on `/shoreline` under the right month.
9. A solo result on a past day (age 1, partner absent) yields `solo-ready`, a solo ceremony with no pair
   score, and then `solo-seen`; when the partner's catch-up result arrives, the day appears under "Unopened"
   and opens as a late pair reveal with the late caption and no Pearl caption.
10. A day I did not dip that is two or more days old appears nowhere; the shoreline shows no gap or marker for
    any missed day; the words "streak", "missed" and "waiting" appear nowhere in the UI.
11. With the day's game absent from `availableGames()`, the card shows the `unavailable` state and the rest of
    the hub works; with no daily-capable game at all, the empty state shows and rows B and C are hidden.
12. The Kelp Tug card matches `useKelpTug()`: bow offset `clamp(my − partner, −6, 6)`, beads and fronds capped
    with "+n", captain line for a member, a tie, and undefined; the slack-rope empty state appears at 0/0/0.
13. The weekly rope post appears in the feed exactly once per week even when both phones open the hub at the
    same time, and not at all when `captainLastWeek` is undefined.
14. The records wall lists every available game; expanding one shows mine, partner and raft best per variant
    (formatted by `formatScore`), head-to-head, co-op wins and any joint records; games without variants show
    no empty score table.
15. The directory filter chips return the sets defined in section 4.9, mode badges cap at four plus "+n", and
    every card opens its game.
16. Not paired: the dip is playable, reveals are solo, and challenges, rope and wall show their not-paired
    copy without errors. Offline: the hub renders from cache, the offline note shows, and marking a reveal seen
    works and syncs later.
17. "Send a wave" sends at most one notification per member per Raft day and is never sent automatically.
18. Reduced motion and the Quick style both produce the final ceremony frame without count-up or flights, and
    the live region announces the result once.
19. `node scripts/check.mjs arcade-daily-dip` is clean and covers: pair-score maths, the full dip state table,
    shoreline derivation, day maths, line selection, weekly helpers, catalog helpers, par-band table sanity.
20. `node scripts/play.mjs arcade-daily-dip` passes the two-phone scenario of section 11 and the screenshots
    look right at phone size; the module writes only to `arcade-daily-dip.log` (plus kit calls in the dev
    harness) and makes no network requests other than `/api`.

## 11. Build notes

**Size**: M, about 1,300 lines including tests and content.

**Suggested files** (`src/features/arcade-daily-dip/`):

```
feature.ts                 manifest
App.tsx                    route switch (nav.match), hub section scroll targets
Widget.tsx                 home card
screens/HubScreen.tsx      layout, chip row, day tick, once-only effects (rope post, milestones)
screens/RevealScreen.tsx   ceremony phases, watch together, seen write, stats write
screens/ShorelineScreen.tsx
screens/DevHarness.tsx     DEV only
sections/TodayCard.tsx  YesterdayRow.tsx  UnopenedChips.tsx  ShorelineStrip.tsx
sections/ChallengesSection.tsx  KelpTugCard.tsx  RecordsWall.tsx  GamesDirectory.tsx  SettingsSheet.tsx
art/PoolArt.tsx  Clam.tsx  Shells.tsx  Rope.tsx  TideGauge.tsx
hooks/useMyDipLog.ts  useDayTick.ts  useDipState.ts  useAllRivalry.ts
logic/dipState.ts  pairScore.ts  shoreline.ts  dayMath.ts  lines.ts  weekly.ts  catalogView.ts  log.ts
content/parBands.ts  lines.ts  shellMap.ts  coopRecords.ts  lengthNotes.ts
*.test.ts next to each logic file · e2e.play.mjs · README.md
```

**Pure units with tests** (all free of React, time and randomness other than what is passed in):

| Unit | Must cover |
|---|---|
| `pairScore.ts` | the five fixtures in 4.5; clamp at 10 and 100; both score directions; `deep === shallow`; symmetry of `pairScore`; band edges 39/40, 64/65, 84/85; unrated lookup |
| `dipState.ts` | every row of the table in 4.2 in priority order, including late pair (`seen: 'solo'` with both in), negative age, the seal-lag case (`theirsIn && !theirsVisible`), unplayable with and without my result |
| `shoreline.ts` | empty input; de-duplication; invalid keys dropped; ascending index across months and years; newest month first; snake rows; milestones at 10 and 25; determinism (same input, deep-equal output); `x` within bounds; `stripPreview` keeps real indices |
| `dayMath.ts` | `prevDay` across month, year and leap-day boundaries; `isDayKey`; `monthOf` |
| `lines.ts` | set priority order; same day gives the same line; every line under 110 characters; no banned words; placeholders resolve |
| `weekly.ts` | `ropeOffset` clamp; bead and frond caps; `ropePost` for poster-captain, partner-captain, tie, undefined |
| `catalogView.ts` | length labels at 44, 45, 89, 90, 599, 600 and with a note; badge order and cap; each filter |
| `log.ts` | `pruneLog` keeps 14 days; `markSeen` never downgrades; patch shape uses `null` for removals |
| `content/parBands` | direction matches catalog; keys are real daily variants |

**Hook discipline**: components that call kit hooks per game or per variant are one component per game or
variant (`<GameRecordRow>`, `<VariantBests>`, `<JointRecord>`), so hook order is static. `useAllRivalry` loops
over the static `ARCADE_GAMES` constant (fixed length), not over `availableGames()`. Bests and joint records
mount only when a row is expanded.

**Dev harness and e2e.** The module cannot import a game, so `e2e.play.mjs` must not depend on one being
built. `/dev` (present only when `import.meta.env.DEV`; the route does not exist in production builds) offers
buttons "Test dip: today" and "Test dip: yesterday" that call the kit's `submitRun` with the day's
`{ gameId, variantId, seed }`, `rulesVersion: view.rulesVersion || 1`, `comfort: 'rolling'`,
`durationMs: 60000`, and a score typed into a field (default: midway between the variant's `shallow` and
`deep`, or 100 when unrated). Scenario:

1. Both phones open the hub. If `dip-today-empty` is present, assert sections E to H render and stop.
2. Assert both Today cards name the same game. Screenshot `hub-open`.
3. A goes to `/dev`, submits a test dip, returns. Assert A `data-state="sealed"`, B
   `data-state="open-partner-in"`, and A's formatted score is absent from B's page.
4. B submits a test dip. Assert both `pair-ready`. Screenshot `hub-pair-ready`.
5. Both open `/reveal/<today>`. A taps `reveal-open`. Assert `reveal-pair` becomes visible on B without a tap,
   and that `reveal-pair` and `reveal-line` texts are equal on both phones. Screenshot `reveal-done`.
6. Both return to the hub. Assert both `pair-seen` and `shore-count` reads "1 day you both dipped".
7. Open `/shoreline` on A and assert one shell button; open `/tug` on B and assert `tug-card` is in view.
   Screenshot `shoreline-and-tug`.

**If the built kit differs from section 5.3** (decide without asking, record the choice in `README.md`):

- Names or signatures differ → follow the kit; this spec's behaviour stands.
- The kit does not send the "daily revealed" notification or the feed card (K5) → add them to the hub's
  once-only effects, fired when a day first reaches `pair-ready` on this phone, using exactly the texts, links
  and keys in section 7, and file `docs/requests/arcade-daily-dip--daily-reveal-effects.md` asking the kit to
  take them over (they belong at submit time).
- The kit does not grant the Pearl (K4) → do **not** grant it here (double-pay risk); file a request instead
  and say so in the README.
- `onDay` or `mixedRules` are absent → use the fallbacks in 5.3.
- `useDaily(yesterday)` is unsafe or unsupported → hide row C and the catch-up path, keep everything else.
- `useShoreline` is missing → hide section D and `/shoreline`'s content behind the empty state.

**Risks**:

- The kit is specified and built in parallel; section 5.3 is the seam. Build pure logic and sections that need
  no kit data first, then bind.
- Par bands are estimates until each game's scoring is final. Wrong bands only skew the 0 to 100 number; the
  clamps keep every result in range, and both phones always agree because the table is static.
- Time zones: the cross-zone on-day fallback (`day.key(entry.at)`) can mislabel a Pearl day caption by a few
  hours' worth of cases until the kit supplies `onDay`. It affects one caption, never the reward.
- The hub mounts many small hooks (17 rivalry reads). Keep rows collapsed by default and avoid re-rendering the
  whole hub on the 60-second tick: the tick lives in a context that only the Today card and rows B and C read.
- Idempotent keys assume `activity.post`, `notify.partner` and `rewards.grant` de-duplicate across both phones,
  as `docs/PLATFORM.md` section 11 states. Verify in `docs/api/services.md` before relying on it.

**v1** (everything above): today's dip flow with every Today card state, sealed reveal with pair, solo, late,
mixed and unrated variants, watch together, the Pearl-day caption (Pearl granted by the kit), yesterday
catch-up, shoreline strip and full beach with milestones, open challenges section, Kelp Tug card and weekly
feed post, records wall, games directory with filters, widget, settings, dev harness, tests and e2e.

**Later**:

- Winner (or last week's captain) picks tomorrow's game from three offered pools.
- Weekend double dip: a second, co-op-flavoured pool on Saturdays and Sundays.
- Monthly shoreline postcards: a keepsake image of the month's shells, posted to the feed and saved to Memories.
- Captain's call: the week's captain writes one small pick for the couple ("Captain chooses Friday's film").
- Self-calibrating par bands that learn from the couple's own results, frozen per day at reveal.
- Per-shell pair score and Pearl glint on the beach (needs per-day data from `useShoreline`).
- Last week's full rope numbers in the weekly post (needs `lastWeek` counts from `useKelpTug`).
- A reveal highlight card that can be sent into chat.
