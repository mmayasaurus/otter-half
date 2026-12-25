# Arcade domain overview — original puzzle and arcade games for two

Domain prefix: `arcade-` · Pillar: Play · Binding references: `docs/BRIEF.md`,
`docs/research/arcade--puzzle-arcade-genres.md`, `docs/research/arcade--mobile-game-tech.md`.

**Read this first.** Every game in this domain is an original design in a familiar genre: its own name, theme,
pieces, board dimensions, rule twist, art, sound and levels. None is a copy of an existing product, and none may
drift into one during spec or build. Where a request or a habit says "like game X", we build our own game in
that genre instead (section 7 holds the per-game originality ledger). Traditional public-domain puzzles (sudoku,
picture logic, jigsaw, snake, paddle duel) appear under generic genre names with our own presentation.

Platform note: `docs/PLATFORM.md` did not exist when this was written. Everything imported from `@/core/*`
below is named by capability, as described in the brief; bind to the real names when the platform spec lands
(section 5.1 lists exactly what this domain assumes).

---

## 1. Vision

The arcade is the couple's **tide pool**: a shelf of small, fair, cozy games that two people dip into for two
minutes, on their own schedule, and still feel they played *together*.

What that means in practice:

- **Two minutes, one thumb.** Most sessions are 30 seconds to 4 minutes, portrait, one-handed. Long puzzles
  (jigsaw, 9×9 sudoku, the shared merge pool) are persistent and resumable instead of long sittings.
- **Async first, live as a treat.** The default two-player form is "you play now, I play tonight, we compare":
  same-seed duels, alternating tiny turns on a shared board, persistent co-op boards. Live play (versus wells,
  holding paws, splash duels) is there for evenings on the same sofa or the same call, and every live game also
  has a same-phone or async fallback.
- **Visibly fair.** No lives, no energy, no timers that block play, no rigged piece offers. Bags are visible,
  seeds are shared, generators are verified by solvers, undo is generous, retry is instant.
- **Both kinds of couple.** Each genre offers a co-op form and a versus form where feasible, because couples
  differ on which they enjoy.
- **Kind competition.** Winner and loser earn the same Shells. A duel that both people finish is a "together"
  event and can earn a Pearl. Skill gaps are handled by self-chosen comfort levels, shown openly. A disconnect
  is never a loss.
- **One shared daily.** The Daily Dip gives the couple one identical seeded challenge a day to compare, with a
  growing shoreline instead of a streak counter.
- **Built for years.** Procedural levels with solver or bot verification, seeded dailies, personal and joint
  records, partner-authored puzzles and puzzles cut from the couple's own photos keep the shelf fresh without
  any content pipeline.

---

## 2. Lineup

21 modules: 3 kits and 18 features. Titles are working titles and have not been checked for name collisions;
run a collision search before release.

| id | Title | Kind | One-line pitch | Size | Pri | Deps |
|---|---|---|---|---|---|---|
| `arcade-kit` | Arcade Kit | kit | Catalog, lobby and HUD shell, results, bests, same-seed challenges, daily seed, comfort levels, ghosts, live-versus link, weekly Kelp Tug | L | 1 | — |
| `arcade-board-kit` | Board and Sea Art Kit | kit | Grid math, packed board codecs, driftwood shapes and fair bags, board layout and touch mapping, sea tokens, plank cells, arcade otter sprite, juice presets | M | 1 | — |
| `arcade-seaglass-kit` | Sea Glass Engine | kit | Pure swap-match engine (7×8, specials, blockers, objectives, the current), level generator with bot calibration, `SwapBoard` renderer | L | 1 | `arcade-board-kit` |
| `arcade-daily-dip` | The Daily Dip | feature | One identical seeded challenge a day, sealed until both finish, plus the arcade hub: open challenges, Kelp Tug rope, records wall | M | 1 | `arcade-kit` |
| `arcade-tidestack` | Tidestack | feature | Falling driftwood stacker where the tide lifts your whole stack; versus swells, same-seed sprints with ghosts, shared-well co-op | L | 1 | `arcade-kit`, `arcade-board-kit` |
| `arcade-seaglass-voyage` | Sea Glass Voyage | feature | Swap-match campaign on one map the couple sails together; either partner clears the next level, rescue hand-offs when stuck | L | 1 | `arcade-kit`, `arcade-board-kit`, `arcade-seaglass-kit` |
| `arcade-raftwright` | Raftwright | feature | Relaxed block-fitting on a 7×9 raft deck with a visible fair lumber pile; split-tray co-op and same-seed duels | M | 1 | `arcade-kit`, `arcade-board-kit` |
| `arcade-urchin-hunt` | Urchin Hunt | feature | Sweeper for two: a shared co-op tide pool with live cursors, and a find-to-score versus with tiny async turns | M | 1 | `arcade-kit`, `arcade-board-kit` |
| `arcade-sand-sketches` | Sand Sketches | feature | Picture-logic puzzles of Cove life, solved together, plus "draw one for me" gifts that the app validates | L | 1 | `arcade-kit`, `arcade-board-kit` |
| `arcade-memory-mosaic` | Memory Mosaic | feature | A persistent co-op jigsaw cut from the couple's own photos, with live dragging and surprise-gift puzzles | L | 1 | `arcade-kit` |
| `arcade-hold-paws` | Hold Paws | feature | One-button river swim: race your partner's ghost solo, or swim side by side holding paws for a multiplier | L | 1 | `arcade-kit`, `arcade-board-kit` |
| `arcade-tide-tables` | Tide Tables | feature | Sudoku in two inks: shared-grid co-op, a live territory race, blind time duels, hints that explain | L | 2 | `arcade-kit`, `arcade-board-kit` |
| `arcade-tidepool-drop` | Tidepool Drop | feature | Physics drop-merge up an 11-step sea ladder; alternate drops into one shared pool that lasts for days | L | 2 | `arcade-kit`, `arcade-board-kit` |
| `arcade-bubble-reef` | Bubble Reef | feature | Bubble shooter with two otter launchers on one reef; tandem co-op shots and fewest-shots duels | L | 2 | `arcade-kit`, `arcade-board-kit` |
| `arcade-splash-duels` | Splash Duels | feature | Best-of-five micro-duels on a synced tide clock: reaction, rhythm tug, math sprint, thumb typing and more | L | 2 | `arcade-kit`, `arcade-board-kit` |
| `arcade-seaglass-duel` | Tug of Tides | feature | Swap-match versus: pass one board back and forth where three colours score for each of you, or race the same tide | M | 2 | `arcade-kit`, `arcade-board-kit`, `arcade-seaglass-kit` |
| `arcade-glass-jars` | Glass Jars | feature | Sea-glass sort puzzle with unlimited undo; fewest-pours duels, alternating-pour co-op, scramble-one-for-you gifts | M | 2 | `arcade-kit`, `arcade-board-kit` |
| `arcade-clam-clatter` | Clam Clatter | feature | Aim-and-launch breaker; partners alternate launches on one persistent clam wall and see how long it holds | M | 2 | `arcade-kit`, `arcade-board-kit` |
| `arcade-pearl-volley` | Pearl Volley | feature | Paddle duel across a tide pool with curving currents: online, same-phone split screen, or versus an otter bot | M | 2 | `arcade-kit`, `arcade-board-kit` |
| `arcade-pup-parade` | Pup Parade | feature | Snake as a parade of otter pups; a planning duel where both secretly program three moves, then watch them resolve | M | 3 | `arcade-kit`, `arcade-board-kit` |
| `arcade-cairn` | Cairn | feature | One-tap stone stacking on a breathing otter belly; alternate drops on a shared cairn, five seconds a turn | S | 3 | `arcade-kit`, `arcade-board-kit` |

### 2.1 Two-player models at a glance

Legend: **AD** async same-seed duel (kit challenge) · **AT** async alternating turns on shared state (platform
Match kit or a compare-and-set board document) · **AC** async persistent co-op · **LV** live versus ·
**LC** live co-op · **SP** same-phone · **Solo** always available.

| Feature | Co-op | Versus | When the partner is away |
|---|---|---|---|
| The Daily Dip | pair score, both-dipped Pearl | side-by-side reveal | Play your half; result seals; reveals when they finish or at day end |
| Tidestack | AT "One Well, Two Paws" | LV swell duel, AD sprint with ghost | Solo endless, sprint against their ghost, take your co-op turn |
| Sea Glass Voyage | AC shared map, rescue hand-off | — (see Tug of Tides) | Keep sailing; every level is solo-playable |
| Raftwright | AT split tray on a shared deck | AD same lumber pile | Solo endless; place your two bundles and leave the turn |
| Urchin Hunt | LC/AC shared pool | AT find-to-score | Solo pools; open cells on the co-op pool; take your hunt turn |
| Sand Sketches | LC/AC shared grid, split clues | AD time duel | Solo pack, draw a gift, work on the shared grid |
| Memory Mosaic | LC/AC shared board | — | Place pieces on your own; prepare a surprise puzzle |
| Hold Paws | LC side by side, AC echo co-op | AD ghost chase | Solo drift; swim with their echo (recorded run) or a helper otter |
| Tide Tables | LC/AC shared grid | LV territory, AD time duel | Solo puzzles; ink cells on the shared grid |
| Tidepool Drop | AT/AC shared pool | AD same drop queue | Solo endless; take your drop |
| Bubble Reef | AT tandem reef (live-paced when both on) | AD fewest shots | Solo with both launchers; take your shot |
| Splash Duels | LC High Five round | LV series, SP, AD "beat my splash" | Practice against an otter bot; send a sealed gauntlet |
| Tug of Tides | — | AT pass the board, AD/LV same tide | Take your two moves; play the otter bot |
| Glass Jars | AT joint pour budget | AD fewest pours | Solo levels; scramble a gift level |
| Clam Clatter | AT shared wall | AD same wall | Solo endless; take your launch |
| Pearl Volley | LC rally record | LV, SP | Otter bot with three comfort levels |
| Pup Parade | (later) LC two parades | sealed simultaneous plans, AD classic | Solo classic; lock in your plan |
| Cairn | AT shared cairn | AD height, SP pass | Solo best height; take your drop |

---

## 3. Shared concepts and who owns them

| Concept | What it is | Owner |
|---|---|---|
| **Catalog** | Static metadata for every arcade game and its score variants; the single source for lobbies, the Daily Dip rotation and the records wall | `arcade-kit` |
| **Variant** | A scoreable way to play a game (`sprint`, `quick6` …) with a unit and a "higher or lower is better" rule | `arcade-kit` catalog; rules live in the feature |
| **Seed + rules version** | Every run, challenge, daily and ghost stores `{seed, rulesVersion}`; a version mismatch closes a challenge gently | `arcade-kit` types; each feature exports its `RULES_VERSION` |
| **Run** | One finished attempt, submitted through `submitRun`; updates bests, stats, rewards, challenge or daily state | `arcade-kit` |
| **Bests and rivalry** | Personal best, partner best, raft best per variant; head-to-head and joint co-op records per game | `arcade-kit` (stored via platform stats plus `arcade-kit.bests`) |
| **Challenge** | An async same-seed duel: *blind* (sealed until both finish) or *chase* (first score visible as a target) | `arcade-kit` |
| **Sealed pair** | Two values, one per partner, that the kit will not surface until both exist; used by challenges, the daily and hidden simultaneous moves. About delight, not security | `arcade-kit` |
| **Daily** | One `{game, variant, seed}` per Raft day, chosen deterministically; results sealed until both finish or the day ends | `arcade-kit` data, `arcade-daily-dip` screens |
| **Comfort level** | A self-chosen, openly shown per-game setting (`calm`, `rolling`, `choppy`) that each feature maps to its own levers. Never called "easy mode" | `arcade-kit` |
| **Ghost** | A compact input log of a best run, replayed as a translucent otter next to a later run | `arcade-kit` storage and codec; recording via platform Game kit; playback in the feature |
| **Live versus link** | Parallel boards: each phone simulates its own board, exchanges compact events and a low-rate mini-view | `arcade-kit` on top of the platform Live kit |
| **Kelp Tug** | Weekly rope: versus wins move a knot toward the winner, co-op wins fill a shared "together" meter; resets each week | `arcade-kit` data, shown in `arcade-daily-dip` |
| **Arcade shell** | Standard lobby, in-game frame (HUD, pause, how-to, mute, comfort), results screen and result card | `arcade-kit` |
| **Grid and packed boards** | Index math, neighbours (square and hex), flood fill, line detection, bit-packed board strings for small documents | `arcade-board-kit` |
| **Driftwood shapes and fair bags** | Named polyomino library, rotation and fit tests, a visible draw-without-replacement bag | `arcade-board-kit` |
| **Sea tokens** | Ten colour-plus-glyph tokens (colour-blind safe) used wherever a game needs "colours": glass, bubbles, jars, inks, shell symbols | `arcade-board-kit` |
| **Arcade otter sprite** | A simple code-drawn otter for in-canvas use (swimmer, launcher, paddle), tinted with the member's colour | `arcade-board-kit` |
| **Juice presets** | Cascade pitch ladder, score pops, shake presets that respect calm effects and reduced motion | `arcade-board-kit` |
| **Swap-match rules** | Board, specials, blockers, objectives, the current, level format, generator, bot | `arcade-seaglass-kit` |

Rules every arcade feature follows (the **module contract**):

1. Home screen is `<ArcadeLobby>`; play screens sit inside `<ArcadeShell>`; finished runs go through
   `submitRun` and show `<ResultsScreen>`. Retry is available within 300 ms of a run ending.
2. Honour the deep-link parameters `?daily=<raftDay>`, `?challenge=<id>`, `?mode=<modeId>`, `?match=<id>`.
3. Export `RULES_VERSION`; bump it whenever a change alters what a seed produces or how a score is earned.
4. Game logic is pure, deterministic and unit-tested: seeded RNG with named streams (`pieces`, `refill`,
   `cosmetic` …), fixed 60 Hz step for action games, integers or plain `+ − × ÷ sqrt` arithmetic for anything
   both phones must agree on (no `Math.sin`/`pow` in shared logic), render-on-demand for idle boards.
5. Map the three comfort levels to real levers and describe them in `<ComfortPicker>`.
6. Every colour carries a glyph or pattern; every sound has a visual twin; haptics never carry information.
7. Pause on `visibilitychange`; a disconnect or backgrounding is never recorded as a loss.
8. No lives, energy, wait timers or required helpers. Unlimited retries everywhere.
9. Collections are namespaced by the module id (`arcade-raftwright.decks`); shared boards are one small
   packed document guarded by compare-and-set, or an append-only move log, never one document per cell.
10. Use generic genre words in UI copy ("stacker", "picture logic", "sweeper", "paddle duel").

---

## 4. Kit public APIs (sketches)

Signatures are sketches for spec writers; the kit specs finalise them. `MemberId`, `Rng`, `Unsub` and the
reward, notification and feed types come from the platform.

### 4.1 `arcade-kit`

```ts
// ---------- catalog ----------
export type ArcadeGameId =
  | 'arcade-tidestack' | 'arcade-seaglass-voyage' | 'arcade-seaglass-duel' | 'arcade-raftwright'
  | 'arcade-urchin-hunt' | 'arcade-sand-sketches' | 'arcade-memory-mosaic' | 'arcade-hold-paws'
  | 'arcade-tide-tables' | 'arcade-tidepool-drop' | 'arcade-bubble-reef' | 'arcade-splash-duels'
  | 'arcade-glass-jars' | 'arcade-clam-clatter' | 'arcade-pearl-volley' | 'arcade-pup-parade'
  | 'arcade-cairn';

export type PlayModel =
  | 'solo' | 'async-duel' | 'async-turns' | 'async-coop' | 'live-versus' | 'live-coop' | 'same-phone';

export interface ScoreSpec {
  unit: 'points' | 'ms' | 'moves' | 'meters' | 'rows' | 'stones';
  better: 'higher' | 'lower';
}

export interface VariantMeta {
  id: string;                 // 'sprint', 'quick6' ...
  title: string;
  score: ScoreSpec;
  approxSeconds: number;      // typical length, used by the Daily Dip to balance its rotation
  daily: boolean;             // may be picked as the Daily Dip
  duel: boolean;              // may be issued as a challenge
  ghost: boolean;             // run can be recorded and replayed
}

export interface ArcadeGameMeta {
  id: ArcadeGameId;
  title: string;
  genre: string;              // generic label: 'stacker', 'picture logic' ...
  pitch: string;              // one line
  icon: GameIconId;
  models: PlayModel[];
  variants: VariantMeta[];
}

export const ARCADE_GAMES: readonly ArcadeGameMeta[];
export function getGame(id: ArcadeGameId): ArcadeGameMeta;
export function getVariant(id: ArcadeGameId, variantId: string): VariantMeta;
/** Catalog filtered by the platform feature registry, so unbuilt games never appear. */
export function availableGames(): ArcadeGameMeta[];
export function formatScore(spec: ScoreSpec, value: number): string;   // '12,400', '1:42.3', '31 pours'

// ---------- seeds ----------
export type Seed = number;                                             // uint32
export function newSeed(): Seed;
export function seedFrom(...parts: Array<string | number>): Seed;      // stable string hash
export function dailySeed(raftDay: string, gameId: ArcadeGameId, variantId: string): Seed;

// ---------- comfort levels ----------
export type ComfortLevel = 'calm' | 'rolling' | 'choppy';
export function useComfort(gameId: ArcadeGameId): [ComfortLevel, (next: ComfortLevel) => void];
export function usePartnerComfort(gameId: ArcadeGameId): ComfortLevel;
export function byComfort<T>(level: ComfortLevel, table: Record<ComfortLevel, T>): T;

// ---------- runs, bests, rivalry ----------
export type RunContext =
  | { kind: 'free' }
  | { kind: 'daily'; raftDay: string }
  | { kind: 'challenge'; challengeId: string };

export interface RunResult {
  gameId: ArcadeGameId;
  variantId: string;
  seed: Seed;
  rulesVersion: number;
  score: number;
  durationMs: number;
  comfort: ComfortLevel;
  context: RunContext;
  detail?: Record<string, number | string>;   // small, shown on the result card ('rows': 14)
  ghost?: GhostBlob;
}

export interface RunOutcome {
  personalBest: boolean;
  raftBest: boolean;
  previousBest?: number;
  rewards: RewardGrant[];           // already granted through platform rewards
  challenge?: ChallengeView;        // present when the run answered a challenge
  daily?: DailyView;                // present when the run was today's dip
}

export function submitRun(result: RunResult): Promise<RunOutcome>;

export interface BestEntry { memberId: MemberId; score: number; at: number; comfort: ComfortLevel; }
export function useBests(gameId: ArcadeGameId, variantId: string):
  { mine?: BestEntry; partner?: BestEntry; raft?: BestEntry };

export interface Rivalry { myWins: number; partnerWins: number; ties: number; coopWins: number; }
export function useRivalry(gameId: ArcadeGameId): Rivalry;

/** Joint records for co-op modes ('rows survived', 'tallest cairn'). */
export function submitCoopRecord(gameId: ArcadeGameId, key: string, value: number,
  better: 'higher' | 'lower'): Promise<{ record: boolean }>;
export function useCoopRecord(gameId: ArcadeGameId, key: string): number | undefined;

// ---------- sealed pairs ----------
export interface SealedPair<T> {
  mine?: T;
  theirs?: T;                 // undefined until both exist or the pair is opened
  theirsIn: boolean;          // partner has written, value still sealed
  open: boolean;
  put(value: T): Promise<void>;
  forceOpen(): Promise<void>; // used on expiry; a missing side stays undefined
}
export function useSealedPair<T>(scope: string): SealedPair<T>;       // scope: 'challenge:<id>'

// ---------- challenges (async same-seed duels) ----------
export type ChallengeStyle = 'blind' | 'chase';
export type ChallengeStatus = 'open' | 'revealed' | 'drifted';        // drifted = closed kindly, no loser

export interface ChallengeInput {
  gameId: ArcadeGameId; variantId: string; seed?: Seed; rulesVersion: number;
  style: ChallengeStyle; note?: string;        // short note shown to the partner, max 80 chars
}
export interface ChallengeEntry { score: number; durationMs: number; comfort: ComfortLevel; at: number; }
export interface ChallengeView {
  id: string; gameId: ArcadeGameId; variantId: string; seed: Seed; rulesVersion: number;
  style: ChallengeStyle; status: ChallengeStatus; createdBy: MemberId; createdAt: number;
  expiresAt: number;                           // 3 days after creation
  note?: string;
  mine?: ChallengeEntry;
  theirs?: ChallengeEntry;                     // hidden while sealed
  theirsIn: boolean;
  winner?: MemberId | 'tie';
  attemptsLeft: number;                        // blind: 1; chase: 3 for the chaser
}
export function createChallenge(input: ChallengeInput): Promise<ChallengeView>;
export function useChallenge(id: string | undefined): ChallengeView | undefined;
export function useOpenChallenges(filter?: { gameId?: ArcadeGameId }): ChallengeView[];
export function challengeLink(view: ChallengeView): string;            // deep link into the game

// ---------- daily ----------
export interface DailyView {
  raftDay: string; gameId: ArcadeGameId; variantId: string; seed: Seed; rulesVersion: number;
  mine?: ChallengeEntry; theirs?: ChallengeEntry; theirsIn: boolean;
  revealed: boolean; pairScore?: number;       // 0-100 blend of both results against the variant's par band
}
export function useDaily(raftDay?: string): DailyView;
export function dailyLink(view: DailyView): string;
/** Days on which both partners dipped; drawn as shells on the shoreline. */
export function useShoreline(limit?: number): Array<{ raftDay: string; gameId: ArcadeGameId }>;

// ---------- ghosts ----------
export interface GhostBlob {
  v: 1; seed: Seed; rulesVersion: number; score: number;
  inputs: string;                              // base64 of (step delta varint, input code) pairs, <= 8 KB
}
export function encodeInputs(events: ReadonlyArray<{ step: number; code: number }>): string;
export function decodeInputs(packed: string): Array<{ step: number; code: number }>;
export function useGhost(gameId: ArcadeGameId, variantId: string,
  whose: 'partner-best' | 'my-best' | { challengeId: string }): GhostBlob | undefined;

// ---------- Kelp Tug (weekly meta) ----------
export interface KelpTugWeek {
  week: string;                                // ISO week of the Raft day
  myKnots: number; partnerKnots: number; together: number;
  captainLastWeek?: MemberId | 'tie';
}
export function useKelpTug(): KelpTugWeek;
/** Called by the kit itself on challenge reveal and live settle; features call it for turn-based matches. */
export function recordOutcome(o: { gameId: ArcadeGameId; kind: 'versus' | 'coop';
  winner?: MemberId | 'tie' }): Promise<void>;

// ---------- rewards (thin wrapper over platform rewards, daily caps apply) ----------
export type ArcadeMoment =
  | 'run.first-of-day' | 'run.personal-best' | 'daily.done' | 'daily.both'
  | 'challenge.both-played' | 'versus.played' | 'coop.win' | 'coop.milestone' | 'gift.solved';
export function rewardMoment(moment: ArcadeMoment, ctx: { gameId: ArcadeGameId }): Promise<RewardGrant[]>;

// ---------- live versus link (parallel boards) ----------
export type LinkStatus = 'idle' | 'waiting' | 'countdown' | 'playing' | 'partner-away' | 'ended';
export interface VersusLink<E, V> {
  status: LinkStatus;
  seed: Seed;
  startAt?: number;                            // shared-clock time of 'go'
  sharedNow(): number;
  send(event: E): void;                        // reliable, de-duplicated
  onEvent(cb: (event: E) => void): Unsub;
  publishView(view: V): void;                  // throttled to about 3 Hz
  partnerView?: V;
  finishRound(mine: { score: number; survived: boolean }): void;
  rounds: Array<{ winner?: MemberId | 'tie' }>;
  leave(): void;
}
export function useVersusLink<E, V>(opts: {
  gameId: ArcadeGameId; variantId: string; bestOf?: 1 | 3 | 5;
}): VersusLink<E, V>;
```

Components:

```tsx
<ArcadeLobby
  gameId="arcade-tidestack"
  modes={ModeCard[]}                // { id, title, blurb, model: PlayModel, badge?, needsPartnerOnline?, onSelect }
  hero?={ReactNode}                 // optional art strip
  extras?={ReactNode}               // game-specific panels (gallery, map preview)
/>                                  // also renders: bests, rivalry line, open challenges, today's dip entry,
                                    // comfort picker, how-to-play

<ArcadeShell
  gameId="arcade-tidestack"
  hud={<Hud score={n} best={n} timerMs={n} moves={n} objective={ReactNode} />}
  paused={boolean} onPausedChange={(p) => void} onQuit={() => void}
  howTo={HowToStep[]}               // { title, body, art? }
  settings?={ReactNode}             // game-specific rows inside the pause sheet
  wakeLock?={boolean}
>{playfield}</ArcadeShell>          // applies the game surface (no scroll or zoom), safe areas, visibility pause

<ResultsScreen result={RunResult} outcome={RunOutcome}
  onRetry={() => void} onExit={() => void} canChallenge?={boolean} extra?={ReactNode} />

<ResultCard gameId variantId score detail? outcome? />        // spoiler-free; also used in the feed
<ChallengeButton gameId variantId rulesVersion seed? />       // opens the blind/chase sheet with a note field
<ChallengeBanner view={ChallengeView} />                      // in-game strip: 'sealed' or 'chasing 12,400'
<ChallengeReveal view={ChallengeView} onDone={() => void} />  // side-by-side count-up, same Shells for both
<OpenChallengesList gameId?={ArcadeGameId} />
<ComfortPicker gameId describe={(level: ComfortLevel) => string[]} />
<LiveLobby link={VersusLink} />                               // ready check, synced 3-2-1, otter high-five
<PartnerPane status={LinkStatus}>{miniView}</PartnerPane>     // framed mini-view with a connection dot
<SeriesScore rounds me partner />
<SplitScreen top={ReactNode} bottom={ReactNode} />            // same-phone: top half rotated 180 degrees
<HoldingYourSpot status onKeepWaiting onContinueSolo onSaveForLater />
<GhostBadge who={MemberId} score={number} />
```

Kit-owned collections: `arcade-kit.bests`, `arcade-kit.coopRecords`, `arcade-kit.challenges`,
`arcade-kit.sealed`, `arcade-kit.daily`, `arcade-kit.weeks`, `arcade-kit.comfort`, `arcade-kit.ghosts`.
Counters use atomic increments; one document per member per key so partners never overwrite each other.

Catalog variants the kit author writes (feature specs must match):

| Game | Variant ids (unit, better) | Daily | Duel | Ghost |
|---|---|---|---|---|
| Tidestack | `sprint` (points, higher), `endless` (points, higher) | sprint | both | sprint |
| Sea Glass Voyage | `tide15` (points, higher) | yes | yes | — |
| Tug of Tides | `same-tide` (points, higher) | — | yes | — |
| Raftwright | `deck20` (points, higher), `endless` (points, higher) | deck20 | both | — |
| Urchin Hunt | `solo10` (ms, lower) | yes | yes | — |
| Sand Sketches | `pattern10` (ms, lower) | yes | yes | — |
| Hold Paws | `drift` (meters, higher) | yes | yes | yes |
| Tide Tables | `quick6` (ms, lower), `full9` (ms, lower) | quick6 | both | — |
| Tidepool Drop | `drops30` (points, higher), `endless` (points, higher) | drops30 | both | — |
| Bubble Reef | `shots` (moves, lower) | yes | yes | — |
| Splash Duels | `gauntlet3` (points, higher) | yes | yes | — |
| Glass Jars | `pours` (moves, lower) | yes | yes | — |
| Clam Clatter | `launch15` (points, higher) | yes | yes | — |
| Pup Parade | `classic` (points, higher) | yes | yes | — |
| Cairn | `height` (stones, higher) | yes | yes | yes |
| Memory Mosaic, Pearl Volley | no score variants (co-op records and head-to-head only) | — | — | — |

### 4.2 `arcade-board-kit`

```ts
// ---------- grid ----------
export interface GridSize { cols: number; rows: number; }
export function cellIndex(g: GridSize, col: number, row: number): number;
export function cellCoord(g: GridSize, index: number): { col: number; row: number };
export function inBounds(g: GridSize, col: number, row: number): boolean;
export function neighbors4(g: GridSize, index: number): number[];
export function neighbors8(g: GridSize, index: number): number[];
export function hexNeighbors(g: GridSize, index: number): number[];    // odd rows shifted right by half a cell
export function floodFill(g: GridSize, start: number, pass: (index: number) => boolean,
  neighbors?: (g: GridSize, index: number) => number[]): number[];
export function fullRows(g: GridSize, filled: (index: number) => boolean): number[];
export function fullCols(g: GridSize, filled: (index: number) => boolean): number[];
export function compactDown<T>(cells: T[], g: GridSize, isEmpty: (cell: T) => boolean):
  { cells: T[]; falls: Array<{ from: number; to: number }> };

// ---------- packed boards (small synced documents) ----------
export function packCells(cells: ArrayLike<number>, bitsPerCell: 1 | 2 | 3 | 4 | 6 | 8): string;  // base64url
export function unpackCells(packed: string, bitsPerCell: 1 | 2 | 3 | 4 | 6 | 8, count: number): Uint8Array;

// ---------- driftwood shapes and fair bags ----------
export interface Shape { id: string; name: string; cells: ReadonlyArray<readonly [number, number]>; }
export const DRIFTWOOD_SHAPES: Readonly<Record<string, Shape>>;        // 1 to 5 cells, named by us
export function rotateShape(shape: Shape, quarterTurns: number): Shape;
export function shapeSize(shape: Shape): { w: number; h: number };
export function fitsAt(g: GridSize, shape: Shape, col: number, row: number,
  isFree: (index: number) => boolean): boolean;
export function shapeCellsAt(g: GridSize, shape: Shape, col: number, row: number): number[];
export function anyPlacement(g: GridSize, shape: Shape, isFree: (index: number) => boolean,
  allowRotation: boolean): boolean;
export interface FairBag<T> { next(): T; peek(count: number): T[]; remaining(): T[]; }
export function makeBag<T>(items: readonly T[], rng: Rng): FairBag<T>; // draw without replacement, refill, visible

// ---------- layout and touch ----------
export interface BoardLayout { x: number; y: number; cell: number; cols: number; rows: number; }
export function fitBoard(size: GridSize, area: { w: number; h: number },
  opts?: { maxCell?: number; pad?: number }): BoardLayout;
export function cellAtPoint(layout: BoardLayout, px: number, py: number): { col: number; row: number } | null;
export function hexCellAtPoint(layout: BoardLayout, px: number, py: number): { col: number; row: number } | null;
export const DRAG_LIFT_PX = 48;                                        // dragged things sit above the finger

// ---------- sea tokens ----------
export type SeaTokenId = 'amber' | 'teal' | 'coral' | 'violet' | 'moss' | 'pearl' | 'cobalt' | 'rose'
  | 'slate' | 'sun';
export interface SeaToken { id: SeaTokenId; name: string; fill: string; shade: string; glyphPath: string; }
export const SEA_TOKENS: Readonly<Record<SeaTokenId, SeaToken>>;
export function tokenSet(count: number): SeaTokenId[];                 // most distinguishable subset of N
export type TokenStyle = 'glass' | 'bubble' | 'flat';
export function drawToken(ctx: CanvasRenderingContext2D, id: SeaTokenId, x: number, y: number,
  size: number, opts?: { style?: TokenStyle; alpha?: number; glyph?: boolean }): void;
export function tokenSprite(id: SeaTokenId, sizePx: number, style?: TokenStyle): CanvasImageSource; // cached

// ---------- cells, frame, otter ----------
export type PlankTone = 'pale' | 'honey' | 'russet' | 'drift' | 'moss' | 'tar' | 'pearl';
export function drawPlankCell(ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
  tone: PlankTone, opts?: { ghost?: boolean; wet?: boolean }): void;
export function drawSandCell(ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
  state: 'covered' | 'open' | 'marked'): void;
export function drawWater(ctx: CanvasRenderingContext2D, rect: { x: number; y: number; w: number; h: number },
  timeMs: number): void;
export function drawBoardFrame(ctx: CanvasRenderingContext2D, layout: BoardLayout): void;
export type OtterPose = 'float' | 'swim' | 'dive' | 'leap' | 'aim' | 'bat' | 'cheer' | 'ouch' | 'sleep';
export function drawArcadeOtter(ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
  pose: OtterPose, colors: { body: string; accent: string }, opts?: { flip?: boolean; alpha?: number }): void;

// ---------- juice presets ----------
export function chainSemitone(step: number): number;                   // pentatonic ladder for cascades
export function playChainPop(step: number): void;                      // throttled; uses platform sfx
export type ShakeSize = 'small' | 'medium' | 'big';
export function shakeSpec(size: ShakeSize): { ms: number; px: number } | null;  // null under calm effects
export function useCalmEffects(): boolean;                             // reduced motion or the calm toggle
```

Components: `<SeaTokenIcon id size style? />`, `<ScorePop x y value chain? />`,
`<PackedBoardPreview packed bits size palette />` (tiny static thumbnail for lobbies and feed cards).

### 4.3 `arcade-seaglass-kit`

```ts
export const SG_SIZE: GridSize;                 // { cols: 7, rows: 8 }
export const SG_RULES_VERSION: number;

export type Special = 'wave-h' | 'wave-v' | 'whirlpool' | 'moonstone';
export interface Tile { glass: number; special?: Special; tangled?: boolean; anchor?: boolean; }
export interface SgCell { tile: Tile | null; sand: 0 | 1 | 2; barnacle: 0 | 1 | 2 | 3; hole: boolean; }

export type Objective =
  | { kind: 'score'; target: number }
  | { kind: 'collect'; glass: number; count: number }
  | { kind: 'clear-sand' }
  | { kind: 'sink-anchors'; count: number }
  | { kind: 'crack-barnacles'; count: number };

export interface CurrentSpec { row: number; dir: -1 | 1; every: number; }   // the drifting row

export interface LevelDef {
  id: string; index: number;
  glasses: number;                              // 4 to 6 colours in play
  mask: string;                                 // packed holes
  presets?: string;                             // packed sand, barnacles, tangles, anchors
  moves: number;
  objectives: Objective[];
  current?: CurrentSpec;
  stars: [number, number, number];
  band: 'calm' | 'rolling' | 'choppy';          // bot-calibrated pass-rate band
}

export interface SgState {
  level: LevelDef; cells: SgCell[]; movesLeft: number; movesMade: number; score: number;
  progress: number[];                           // per objective
  currentIn: number;                            // moves until the current shifts
  rng: unknown;                                 // serialisable refill-stream state
  status: 'playing' | 'won' | 'lost';
}
export interface Move { a: number; b: number; }  // adjacent cell indices

export type Step =
  | { t: 'swap' | 'invalid'; a: number; b: number }
  | { t: 'clear'; cells: number[]; chain: number; points: number }
  | { t: 'special'; at: number; special: Special }
  | { t: 'activate'; at: number; special: Special; cells: number[] }
  | { t: 'fall'; falls: Array<{ from: number; to: number }> }
  | { t: 'refill'; cells: number[] }
  | { t: 'current'; row: number; dir: -1 | 1 }
  | { t: 'reshuffle'; reason: 'no-moves' }
  | { t: 'finale'; cells: number[] };

export interface MoveTally { points: number; cleared: number[]; byGlass: number[]; chains: number; }

export function createState(level: LevelDef, seed: number): SgState;
export function legalMoves(state: SgState): Move[];
export function applyMove(state: SgState, move: Move): { state: SgState; steps: Step[]; tally: MoveTally };
export function hintMove(state: SgState): Move | null;
export function serializeState(state: SgState): string;        // under 1 KB; rescue hand-offs, shared boards
export function deserializeState(packed: string): SgState;

export function generateLevel(index: number, seed: number): LevelDef;
export function calibrateLevel(level: LevelDef, runs?: number): { passRate: number; avgMovesLeft: number };
export const VOYAGE_LEVELS: readonly LevelDef[];               // bundled, calibrated at build time
export function freePlayLevel(seed: number, moves: number): LevelDef;   // open board for duels and the daily
export function botMove(state: SgState, rng: Rng, skill: number): Move; // 0..1; also the stand-in opponent
```

Components:

```tsx
<SwapBoard
  state={SgState}
  steps?={Step[]}                    // animate these, then settle on `state`
  onMove={(move: Move) => void}
  disabled?={boolean}
  hintAfterMs?={number | null}       // idle hint pulse; null turns it off
  tintFor?={(glass: number) => 'mine' | 'theirs' | null}   // Tug of Tides colour ownership rim
  onStepsDone?={() => void}
/>
<ObjectiveBar state={SgState} />
<MovesPill movesLeft={number} />
<CurrentMarker spec={CurrentSpec} movesUntil={number} />
```

---

## 5. How it all connects

### 5.1 Platform surface this domain assumes

| Capability (brief section 4) | Used for |
|---|---|
| Synced documents: set, merge, atomic increment, delete, compare-and-set, author-private | Bests, challenges, daily, weekly rope, shared boards, turn moves, gift puzzles with private notes |
| Realtime channel and presence | Live cursors, drag streams, versus events, mini-views, "partner is here" prompts |
| Server time, ids, local-day and streak helpers | Raft day for the daily, ISO week for the rope, shared clock for live starts |
| Image blobs | Memory Mosaic pictures only |
| Identity (two members, name, colour, otter appearance) | Ink colours, cursor colours, otter tinting, avatars in HUD and results |
| Rewards | `rewardMoment` wrapper; daily caps enforced by the platform |
| Notifications and inbox | "Your turn", challenge received, challenge revealed, daily revealed, gift received |
| Activity feed | Result cards and co-op milestones |
| Stats and head-to-head | Rivalry lines and the records wall |
| Deep links | `?daily`, `?challenge`, `?mode`, `?match` parameters |
| Feature registry | `availableGames()` hides catalog entries whose module is not installed |
| Match kit | Alternating-turn modes: Urchin Hunt versus, Raftwright co-op, Tug of Tides, shared pool, tandem reef, shared wall, shared cairn, joint pours, One Well Two Paws |
| Live kit | Ready check, synced countdown, host election and relay; `useVersusLink` sits on top |
| Game kit | Loop, game surface, pointers and gestures, seeded RNG with named streams, sfx, haptics, particles, tweens, replay recording |
| UI kit | All chrome: sheets, buttons, cards, lists, toasts, otter avatar |

If the platform's Match kit cannot host a shared-state co-op game (a turn that edits a joint board rather than
"my move versus yours"), those modes fall back to one compare-and-set board document plus a platform
notification; the feature specs should state which they use once `PLATFORM.md` is available.

### 5.2 Module to module

```
arcade-board-kit ──► arcade-seaglass-kit ──► arcade-seaglass-voyage, arcade-seaglass-duel
       │
       └──────────► every canvas or grid feature

arcade-kit ───────► every feature (lobby, shell, results, challenges, comfort, ghosts, live link)
       ▲
       └── arcade-daily-dip reads the catalog, daily, challenges, rope and bests; it never imports a game
```

- Features never import each other. The Daily Dip and all challenge, feed and inbox entries open a game by
  deep link (`dailyLink`, `challengeLink`); the game plays the run and calls `submitRun`.
- The catalog is a static file inside `arcade-kit`, written once from section 4.1. Feature engineers do not
  edit kit files; if a variant must change, the feature spec says so and the kit owner updates the catalog.
- Other domains: Memories (domain `us`) may link "make a puzzle of this" to
  `/f/arcade-memory-mosaic?blob=<id>`; the home dashboard (domain `meta`) may read `useDaily`,
  `useOpenChallenges` and `useKelpTug` through platform-level widgets if it chooses. Nothing in arcade depends
  on another domain's kits.

### 5.3 Rewards

Small, capped, and identical for winner and loser. All grants go through `rewardMoment`, which maps to the
platform reward service (the platform owns amounts and daily caps; the table shows intent).

| Moment | Who | Intent |
|---|---|---|
| `run.first-of-day` | the player, once per game per day | a few Shells |
| `run.personal-best` | the player | a few Shells and a result card |
| `daily.done` | the player | Shells |
| `daily.both` | the couple | one Pearl and Bond XP |
| `challenge.both-played` | the couple, at reveal | Shells each, Bond XP; first of the day gives a Pearl |
| `versus.played` | both, after a live or turn-based match | Shells each, same amount |
| `coop.win` | the couple | Shells each and Bond XP; first of the day gives a Pearl |
| `coop.milestone` | the couple (voyage chapter, mosaic finished, the Moon reached) | Pearl and a feed moment |
| `gift.solved` | both author and solver | Shells each |

### 5.4 Notifications

Only event-driven, never reminders to come back: your turn (via Match kit), challenge received, challenge
revealed, daily revealed, gift puzzle received, rescue request and rescue returned, co-op board finished.
A "your partner beat your best" ping is at most one per game per day and can be turned off per member. No
streak warnings and no "your partner is waiting" escalation.

### 5.5 Activity feed moments

Challenge reveal (a `ResultCard` with both scores), daily reveal with pair score, new raft best, co-op
milestones (voyage chapter, finished mosaic with its picture, the Moon in the shared pool, a new joint record),
a solved gift puzzle with its picture and note, the week's Kelp Tug result. At most one routine post per game
per day; milestones always post. Feed cards never show attempt counts or how long someone played.

### 5.6 Stats

Per game through platform stats: plays, personal bests per variant, head-to-head wins, losses and ties, co-op
wins and joint records, total "together" finishes. The records wall in the Daily Dip reads these. No time-of-day
or time-spent tracking is exposed to the partner.

---

## 6. Recommended build order

All features can be built in parallel once the three kits publish their type surface. Kit owners should commit
`index.ts` with final types and stub implementations first, then fill in behaviour.

1. **Wave 0 — kits (start together):** `arcade-board-kit`, `arcade-kit`, `arcade-seaglass-kit`.
2. **Wave 1 — priority 1 features (parallel):** `arcade-daily-dip`, `arcade-tidestack`,
   `arcade-seaglass-voyage`, `arcade-raftwright`, `arcade-urchin-hunt`, `arcade-sand-sketches`,
   `arcade-memory-mosaic`, `arcade-hold-paws`.
3. **Wave 2 — priority 2 (parallel):** `arcade-tide-tables`, `arcade-tidepool-drop`, `arcade-bubble-reef`,
   `arcade-splash-duels`, `arcade-seaglass-duel`, `arcade-glass-jars`, `arcade-clam-clatter`,
   `arcade-pearl-volley`.
4. **Wave 3 — priority 3:** `arcade-pup-parade`, `arcade-cairn`.

Within each feature, build in this order: pure logic with unit tests, solo play inside `ArcadeShell`, the
async two-player mode, then live modes. If time runs short, a feature ships with solo plus its async mode and
lists the live mode as "later".

Highest-risk items to prototype early: Tidestack touch controls, the `useVersusLink` round trip on two phones,
Memory Mosaic piece caching with 96 pieces, Tidepool Drop physics stability, sudoku generation time on a phone.

---

## 7. Originality ledger

Each game changes at least two structural parameters against the best-known product in its genre and adds one
twist that changes decisions. All nouns, art, levels and sounds are ours.

| Game | Generic genre | Our structure | Signature twist |
|---|---|---|---|
| Tidestack | falling-block stacker | 8×14 well; nine driftwood shapes of 3 and 4 cells plus a rare 1-cell pearl; hold slot is the otter's "pocket" | The tide is the floor: water rises and lifts the whole stack, clears push it back down, and versus attacks are swells rather than junk rows |
| Sea Glass (engine, Voyage, Tug of Tides) | swap-match | 7×8 board; six glass tokens with glyphs; Wave, Whirlpool and Moonstone specials; sand, barnacles, tangles, anchors | The current: a marked row drifts one cell every few moves. In Tug of Tides three colours score for each partner no matter who matches them |
| Raftwright | block-fitting | 7×9 portrait deck; tray of four; visible 18-bundle lumber pile | Planks (rows of 7) and masts (columns of 9) differ in length and value; a cross-lash clears both; co-op splits the tray two and two |
| Tidepool Drop | physics drop-merge | our 11-step sea ladder; a pool with a sloped sandy floor | A telegraphed swell nudges everything every few drops; one pool shared across days |
| Bubble Reef | bubble shooter | 9-column hex reef; five tokens with creatures; two corner launchers | Two launchers with different angles and a once-per-turn pass; the reef sinks on misses, never on a clock |
| Urchin Hunt | sweeper | 10×12 portrait pool; sleepy urchins, nobody explodes | Find-to-score turns with a one-use sonar; a shared "ouch" budget in co-op; no-guess boards |
| Tide Tables | sudoku (traditional) | 6×6 default, 9×9 long; shells or digits; two inks | Territory claims and hints that explain the technique |
| Sand Sketches | picture logic (traditional) | 5×5 to 12×12; our own pixel pictures | Partner-drawn gifts with a validator and repair; split clues |
| Glass Jars | colour sort | jars of five plus a two-unit vial; sand-coated units | The vial as the only spare; scramble-one-for-you gifts |
| Memory Mosaic | jigsaw (traditional) | the couple's photos; 12 to 96 pieces | Surprise gifts where the picture stays unknown until pieces join |
| Hold Paws | one-button swimmer | hold to dive, release to leap, through a seeded river | Two otters: holding paws multiplies the score; you can swim with a recorded echo of your partner |
| Splash Duels | micro-duels | our own micro-games on a tide clock | Reaction measured on each phone; a co-op High Five round |
| Clam Clatter | aim-and-launch breaker | 7×9 wall of clams with hit counts | Partners alternate launches on one persistent wall; current tiles bend shots |
| Pearl Volley | paddle duel (traditional) | portrait pool, first to seven | Currents curve the pearl; same-phone split screen |
| Pup Parade | snake (traditional) | 11×11 pond | Both secretly program three moves that resolve at once |
| Cairn | stack and timing | stones on a breathing otter belly | One shared cairn, alternate drops |

---

## 8. Naming and tone

- **Voice:** warm, light, a little witty, never competitive-aggressive. Sea, shore and otter vocabulary.
- **Words we use:** dip (a play), dip again (retry), washed ashore or tide's out (run over), knot (a versus win
  on the rope), together meter, comfort level (calm, rolling, choppy), sealed (hidden result), drifted (a
  challenge that closed without a loser), echo or ghost (recorded run), ouch (a sweeper mistake).
- **Words we avoid:** lives, game over, lose or loser, fail, streak, easy mode, noob, kill, bomb, mine, nag
  phrases such as "your partner is waiting".
- **Results copy** credits both people: "Mara takes the knot, 12,400 to 11,900. Same Shells for you both."
  Ties are celebrated ("Dead heat. The rope stays put.").
- **Genre words in UI** are generic: stacker, swap-match, sweeper, picture logic, sudoku, jigsaw, sort puzzle,
  paddle duel, breaker. Never name another product, in UI or in code comments.
- **Piece and power names** are ours: plank, twig, elbow, crate, pocket, swell, wave, whirlpool, moonstone,
  barnacle, lumber pile, lash, sonar ping, vial.
- **Otter cameos:** the player's otter reacts in the HUD corner (cheer, ouch, sleep while the partner is away);
  both otters high-five on a synced start and at every reveal.
- **Inclusive and PG-13:** no gendered copy, no assumptions about who is "better at games"; comfort levels are
  described by what they change, not by who needs them.

---

## 9. Explicitly deferred

- **Games not in v1:** slide-merge ("Pearl Slide"), pair-matching tiles ("Driftwood Pairs"), triple-tray
  matching ("Triple Net"), split-colour path puzzle ("Lantern Paths"), a co-op shared-lives micro-game gauntlet.
- **Cross-arcade extras:** message-in-a-bottle helpers (gifted undo and hint tokens), backseat otter (watch a
  live run and send a helper), echo replay highlight cards in chat, "winner picks tomorrow's dip".
- **Live modes for later:** versus Bubble Reef and Tidepool Drop with events, two-parade live Pup Parade,
  live Tug of Tides beyond the timed same-tide race.
- **Bigger content:** 15×15 picture logic with zoom, expert sudoku techniques, jigsaw rotation and more than
  96 pieces, hex sweeper pools, split-view sweeper, relay sudoku with notes, hand-authored swap-match chapters
  beyond the bundled set, a level editor.
- **Technology:** rollback or lockstep netcode, background music, web push specifics, any global leaderboard
  or matchmaking (the arcade is for two people only, permanently).
- **Never:** lives, energy, ads, purchasable helpers, streak penalties.
