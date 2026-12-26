# Arcade Kit (`arcade-kit`)

Kind: kit · Size: L · Priority: 1 · Depends on: no domain kits (platform only) · Lives in `src/kits/arcade-kit/`
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md` (sections 3, 4.1, 5, 8).

Every arcade feature imports this kit and nothing else from the arcade domain except the board kits. Feature
engineers compile against `index.ts` from the first commit, so **the type surface in section 3 is the contract**:
it keeps every name from the overview sketch (section 4.1 there) and only adds to it. Section 3.0 lists each
difference.

Original design throughout: the vocabulary (dip, sealed, drifted, knot, together meter, shoreline, comfort
levels) and every rule below are ours. Nothing here reproduces another product's systems, names or copy.

---

## 1. Summary and fantasy

The Arcade Kit is the tide pool's plumbing and its manners. It gives seventeen small games one shared shape:
the same lobby, the same in-game frame, the same instant "dip again", and one way of turning a two-minute solo
run into something the couple did *together*: a sealed same-seed duel that opens with a little ceremony, a daily
dip both play on their own schedule, a weekly rope that nudges back and forth, and a together meter that only
fills when they play as a team.

It is meaningful for two because it makes asynchronous play feel like company. One partner dips at lunch, the
other at midnight, and the reveal still lands as a shared moment where both earn exactly the same. Nobody is
ever blocked, nobody ever loses by disconnecting, and an unanswered challenge simply drifts away.

---

## 2. Modes and two-player model

The kit has no screen of its own. It supplies six two-player forms that features plug into.

| Form | Model | What partner A sees and does | What partner B sees and does | Partner away or offline |
|---|---|---|---|---|
| **Blind challenge** | async same-seed duel, one dip each | Creates it (optionally from a run just finished), sees "Sealed. Opens when B dips." | Gets a "your turn" inbox item, plays the same seed once, then both phones play the reveal | A's result stays sealed. After 3 days the challenge **drifts**: no winner, A's score stands as a solo score |
| **Chase challenge** | async same-seed duel, 1 dip versus 3 | A's finished score is the visible pace | B sees the pace in a banner and gets up to three dips; may "call it" after the first | Same 3-day drift. A can keep playing anything else |
| **Daily dip data** | async, sealed pair per Raft day | Plays today's seed once; result seals | Same seed, same day, own schedule. Opens for both when the second dips | The day closes at each phone's local midnight; the lone dipper's result then opens for both. Missed days leave no trace |
| **Live versus link** | realtime parallel boards | Ready check, synced 3-2-1, own board at zero latency, partner's mini-view at about 3 Hz | Mirror image | Board pauses behind "Holding your spot" for 45 s, then: keep waiting, continue solo, or save the series. A dropped round is void, never a loss |
| **Same phone** | one device, split screen | Bottom half | Top half, rotated 180 degrees | Not applicable |
| **Kelp Tug and together meter** | weekly shared counters | Versus wins tie a knot on A's side | Versus wins tie a knot on B's side; co-op wins, ties and both-dipped days fill the shared meter | Counters are atomic increments, so writes made hours apart always both count |

Rules that hold everywhere:

- **Solo is always there.** Catalog, lobby, shell, results, bests, comfort and rewards work with no partner
  online, with the phone offline, and before the second partner has joined the Raft.
- **Not paired yet** (`usePartner() === null`): two-player buttons render the UI kit `PartnerGate`; the daily
  is playable (it opens alone at day end); the rope is hidden.
- **Offline:** every write a run makes is optimistic and queued. Only *settling* (reveal, drift, rope) needs
  the server; it happens on whichever phone is next online and never blocks a screen.
- **No surveillance.** The kit never exposes when or how long the partner played, nor how many dips a chase
  took. Scores, comfort levels and outcomes are the only things shared.

---

## 3. Public API (for a kit this replaces "screens and flows")

Everything below is exported from `@/kits/arcade-kit` (`src/kits/arcade-kit/index.ts`). Nothing else may be
imported from the kit's folder.

### 3.0 Changes from the overview sketch

All sketch names and signatures are kept. Differences:

| Item | Change | Why |
|---|---|---|
| `recordOutcome` | **`key` is now required** (the only breaking change) | Both phones observe the same match ending; the key makes it count once |
| `rewardMoment` ctx | adds `key?`, `big?` | The platform pays one-off rewards by idempotency key |
| `useDaily` | returns `DailyView \| undefined` | Undefined when no daily-capable game is installed |
| `ScoreSpec` | adds `unitLabel?` | "31 pours" versus "31 shots" for the same unit |
| `VariantMeta` | adds `par` | Needed for the daily pair score |
| `RunResult` | adds `runId?` | Double-submit protection |
| `ChallengeInput` | adds `first?` | Create a challenge from a run just finished |
| `ChallengeView`, `DailyView` | add `role`, `canPlay`, `closeReason`, `payout`, `seen`, `closed`, `split` | UI needs them; all derived |
| `VersusLink` | adds `setReady`, `partnerResult`, `series`, `awayReason`, `rematch` | Used by `LiveLobby` and by last-one-standing games |
| `useVersusLink` opts | adds `rulesVersion` | Both phones must agree before a live start |
| `ResultsScreen` | `outcome` may be `undefined` | Retry must be on screen before rewards resolve |
| `ArcadeLobby` | adds `howTo?`, `describeComfort?` | The lobby renders both rows and needs their content |
| `ArcadeShell` | adds `context?`, `link?`, `resumeCountdown?` | Banner, partner-away pause, action-game resume |
| `RewardGrant` | defined by the kit (`moment`, `shells`, `pearls`, `xp`) | The platform returns plain amounts |
| New exports | `useArcadeLaunch`, `LaunchNotice`, `compareScores`, `isBetter`, `pairBand`, `callChallenge`, `withdrawChallenge`, `markChallengeSeen`, `createInputLog`, `ghostCursor`, `useShellOtter`, `KelpRope`, `GameIcon`, `Hud`, `KIT_CAPS`, `useAvailableGames`, `useRunDraft`, error classes | Shared so no feature re-invents them |
| Added while building | `retryRun`, `markDailySeen`; `ChallengeEntry.onDay?`, `DailyView.mixedRules?`, `VersusLink.solo?`; `ArcadeShell` props `onRestart?`, `onContinueSolo?`, `onSaveForLater?`; types `PairBand`, `ShorelineDay`, `InputEvent`, `InputLog`, `GhostCursor`, `OutcomeInput`, `VersusLinkOpts` and one `<Name>Props` per component | Needed by the features; all additive |

### 3.1 Catalog

```ts
export type MemberId = string;                         // Member.id from @/core/sdk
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
  unitLabel?: readonly [singular: string, plural: string];   // overrides the default unit words
}

export interface VariantMeta {
  id: string;
  title: string;
  score: ScoreSpec;
  approxSeconds: number;                               // shown as "about 2 min"; display only in v1
  daily: boolean;
  duel: boolean;
  ghost: boolean;
  par: { floor: number; target: number };              // gentle and great scores, see 4.5.5
}

export type GameIconId = string;                       // one emoji, the same one the feature manifest uses

export interface ArcadeGameMeta {
  id: ArcadeGameId; title: string; genre: string; pitch: string; icon: GameIconId;
  models: PlayModel[]; variants: VariantMeta[];
}

export const ARCADE_GAMES: readonly ArcadeGameMeta[];              // all 17, sorted by id
export function getGame(id: ArcadeGameId): ArcadeGameMeta;         // throws ArcadeError('unknown-game')
export function getVariant(id: ArcadeGameId, variantId: string): VariantMeta;  // throws 'unknown-variant'
export function availableGames(): ArcadeGameMeta[];                // sync; registry cache must be loaded
export function useAvailableGames(): { games: ArcadeGameMeta[]; loading: boolean };

export function formatScore(spec: ScoreSpec, value: number, opts?: { compact?: boolean }): string;
export function compareScores(spec: ScoreSpec, a: number, b: number): -1 | 0 | 1;   // 1 when a is better
export function isBetter(spec: ScoreSpec, a: number, b: number | undefined): boolean; // strict; true if b undefined

/** What this build of the kit actually implements, so features can hide modes that need a missing tier. */
export const KIT_CAPS: { readonly ghosts: boolean; readonly versusLink: boolean; readonly drafts: boolean };
```

### 3.2 Seeds

```ts
export type Seed = number;                                             // uint32
export function newSeed(): Seed;                                       // gamekit randomSeed()
export function seedFrom(...parts: Array<string | number>): Seed;      // gamekit seedFrom, re-exported
export function dailySeed(raftDay: string, gameId: ArcadeGameId, variantId: string): Seed;
```

### 3.3 Comfort levels

```ts
export type ComfortLevel = 'calm' | 'rolling' | 'choppy';
export function useComfort(gameId: ArcadeGameId): [ComfortLevel, (next: ComfortLevel) => void];
export function usePartnerComfort(gameId: ArcadeGameId): ComfortLevel;   // 'rolling' if unset or not paired
export function byComfort<T>(level: ComfortLevel, table: Record<ComfortLevel, T>): T;
```

### 3.4 Launch (deep links)

```ts
export type ArcadeLaunch = { clear(): void } & (
  | { kind: 'lobby' }
  | { kind: 'mode'; modeId: string }
  | { kind: 'match'; matchId: string }
  | { kind: 'daily'; daily: DailyView;
      state: 'play' | 'done' | 'other-game' | 'past' }
  | { kind: 'challenge'; challenge?: ChallengeView;
      state: 'loading' | 'play' | 'waiting-for-pace' | 'done' | 'closed' | 'update-needed' | 'not-found' }
);
/** Parses ?daily= ?challenge= ?mode= ?match= once, in one place, and applies the rules-version check.
 *  ?daily= counts only for a real calendar day up to today; anything else opens the lobby. */
export function useArcadeLaunch(gameId: ArcadeGameId, rulesVersion: number): ArcadeLaunch;
```

### 3.5 Runs, bests, rivalry, co-op records

```ts
export type RunContext =
  | { kind: 'free' }
  | { kind: 'daily'; raftDay: string }
  | { kind: 'challenge'; challengeId: string };

export interface RunResult {
  gameId: ArcadeGameId; variantId: string; seed: Seed; rulesVersion: number;
  score: number;                      // integer, 0 .. 2_147_483_647
  durationMs: number;                 // active play time, pauses excluded
  comfort: ComfortLevel;              // the level the run STARTED with
  context: RunContext;
  detail?: Record<string, number | string>;   // at most 6 keys, values at most 24 chars
  ghost?: GhostBlob;
  runId?: string;                     // newId() made when the run starts; same id submitted twice counts once
}

export interface RewardGrant { moment: ArcadeMoment; shells: number; pearls: number; xp: number; }

export interface RunOutcome {
  personalBest: boolean;
  raftBest: boolean;
  previousBest?: number;
  rewards: RewardGrant[];             // my personal grants from this run, after daily caps
  challenge?: ChallengeView;          // snapshot; keep reading useChallenge for live updates
  daily?: DailyView;
  countedAs: 'free' | 'daily' | 'challenge';   // 'free' when the context could not be honoured (see 4.2)
}

export function submitRun(result: RunResult): Promise<RunOutcome>;
/** What "Dip again" should start: the same challenge while it still has a dip for me (a chase), else a free run. */
export function retryRun(result: Pick<RunResult, 'context' | 'seed'>): { seed: Seed; context: RunContext };

export interface BestEntry { memberId: MemberId; score: number; at: number; comfort: ComfortLevel; }
export function useBests(gameId: ArcadeGameId, variantId: string):
  { mine?: BestEntry; partner?: BestEntry; raft?: BestEntry };

export interface Rivalry { myWins: number; partnerWins: number; ties: number; coopWins: number; }
export function useRivalry(gameId: ArcadeGameId): Rivalry;

export function submitCoopRecord(gameId: ArcadeGameId, key: string, value: number,
  better: 'higher' | 'lower'): Promise<{ record: boolean }>;
export function useCoopRecord(gameId: ArcadeGameId, key: string): number | undefined;

/** Optional: keeps an unfinished sealed run (daily, challenge) resumable with its clock. Tier "next". */
export interface RunDraft { elapsedMs: number; blob: string; savedAt: number; }
export function useRunDraft(context: RunContext):
  { draft?: RunDraft; save(d: { elapsedMs: number; blob: string }): void; clear(): void };
```

### 3.6 Sealed pairs

```ts
export interface SealedPair<T> {
  mine?: T;
  theirs?: T;                 // undefined until the pair is open, and when their side is void
  theirsIn: boolean;          // partner has written (value or void)
  open: boolean;              // both sides exist and are readable
  put(value: T): Promise<void>;      // write-once; throws SealedPairError('already-put')
  forceOpen(): Promise<void>;        // see 4.4: writes my void if I have no value
}
export function useSealedPair<T>(scope: string): SealedPair<T>;
```

`scope` is any string the caller namespaces itself, for example `'arcade-pup-parade:m42:turn7'`. The kit
reserves scopes starting with `c.` (challenges) and `d.` (daily).

### 3.7 Challenges

```ts
export type ChallengeStyle = 'blind' | 'chase';
export type ChallengeStatus = 'open' | 'revealed' | 'drifted';
export type CloseReason = 'expired' | 'version' | 'withdrawn';

export interface ChallengeEntry {
  score: number; durationMs: number; comfort: ComfortLevel; at: number;
  onDay?: boolean;                    // daily entries only: finished while it was still that day for the dipper
}

export interface ChallengeInput {
  gameId: ArcadeGameId; variantId: string; seed?: Seed; rulesVersion: number;
  style: ChallengeStyle; note?: string;                       // trimmed, at most 80 chars
  first?: { score: number; durationMs: number; comfort: ComfortLevel; ghost?: GhostBlob };
}

export interface ChallengeView {
  id: string; gameId: ArcadeGameId; variantId: string; seed: Seed; rulesVersion: number;
  style: ChallengeStyle; status: ChallengeStatus; closeReason?: CloseReason;
  createdBy: MemberId; createdAt: number; expiresAt: number;  // createdAt + 259_200_000
  note?: string;
  role: 'setter' | 'answerer';                                // my role; the setter is createdBy
  mine?: ChallengeEntry;                                      // my best entry so far
  theirs?: ChallengeEntry;                                    // hidden while sealed (rules in 4.3.4)
  theirsIn: boolean;
  winner?: MemberId | 'tie';                                  // only when status is 'revealed'
  attemptsLeft: number;                                       // mine; 0 once closed
  canPlay: boolean;                                           // open, attemptsLeft > 0, pace exists if I chase
  seen: boolean;                                              // I have watched the reveal or drift notice
  payout?: { shellsEach: number; pearls: number; xp: number };// written at reveal, same for both
}

export function createChallenge(input: ChallengeInput): Promise<ChallengeView>;
export function useChallenge(id: string | undefined): ChallengeView | undefined;
export function useOpenChallenges(filter?: { gameId?: ArcadeGameId }): ChallengeView[];
export function challengeLink(view: Pick<ChallengeView, 'id' | 'gameId'>): string;
export function callChallenge(id: string): Promise<void>;      // chaser: "that's my best", settles now
export function withdrawChallenge(id: string): Promise<void>;  // setter, only while the partner has no entry
export function markChallengeSeen(id: string): void;
```

### 3.8 Daily

```ts
export interface DailyView {
  raftDay: string; gameId: ArcadeGameId; variantId: string; seed: Seed;
  rulesVersion: number;               // version of the first entry of the day; 0 until someone has dipped
  mine?: ChallengeEntry; theirs?: ChallengeEntry; theirsIn: boolean;
  revealed: boolean;
  pairScore?: number;                 // 0-100, only when both really dipped
  closed: boolean;                    // the day is over on this phone
  canPlay: boolean;                   // today, I have not dipped, the game is installed
  split?: boolean;                    // the two entries are for different picks (build skew), see 4.5.3
  mixedRules?: boolean;               // the two entries used different rules versions, see 4.5.4
}
export type PairBand = 'ripple' | 'swell' | 'wave' | 'spring-tide';
export interface ShorelineDay { raftDay: string; gameId: ArcadeGameId; pairScore?: number; }
export function useDaily(raftDay?: string): DailyView | undefined;     // default: day.today()
export function dailyLink(view: Pick<DailyView, 'raftDay' | 'gameId'>): string;
export function useShoreline(limit?: number): ShorelineDay[];           // default 30, newest first; see 4.5.6
export function pairBand(pairScore: number): PairBand;
export function markDailySeen(raftDay: string): void;                  // call when a reveal opens: clears its inbox item
```

### 3.9 Ghosts

```ts
export interface GhostBlob {
  v: 1; seed: Seed; rulesVersion: number; score: number;
  inputs: string;                     // base64url, no padding; decoded size at most 8192 bytes
}
export function encodeInputs(events: ReadonlyArray<{ step: number; code: number }>): string;
export function decodeInputs(packed: string): Array<{ step: number; code: number }>;
export function useGhost(gameId: ArcadeGameId, variantId: string,
  whose: 'partner-best' | 'my-best' | { challengeId: string },
  rulesVersion?: number): GhostBlob | undefined;        // undefined on a version mismatch

/** Recording helper for fixed-step games. */
export function createInputLog(): {
  push(step: number, code: number): void;
  toGhost(meta: { seed: Seed; rulesVersion: number; score: number }): GhostBlob | undefined; // undefined if > 8 KB
};
/** Playback helper: call take(step) once per simulation step, in order. */
export function ghostCursor(blob: GhostBlob): { take(step: number): number[]; done(): boolean; lastStep: number };
```

### 3.10 Kelp Tug and outcomes

```ts
export interface KelpTugWeek {
  week: string;                       // day.weekKey(), 'YYYY-Www'
  myKnots: number; partnerKnots: number; together: number;
  pull: number;                       // clamp(myKnots - partnerKnots, -7, 7); positive is toward me
  togetherGoal: 7; togetherFull: boolean;
  captainLastWeek?: MemberId | 'tie';
}
export function useKelpTug(): KelpTugWeek;

/** Moves the rope and the rivalry counters. Idempotent on `key`; call it on every phone that sees the result. */
export function recordOutcome(o: {
  gameId: ArcadeGameId; kind: 'versus' | 'coop'; winner?: MemberId | 'tie';
  key: string;                        // match id, series id, board id: unique per finished contest
}): Promise<void>;
```

### 3.11 Rewards

```ts
export type ArcadeMoment =
  | 'run.first-of-day' | 'run.personal-best' | 'daily.done' | 'daily.both'
  | 'challenge.both-played' | 'versus.played' | 'coop.win' | 'coop.milestone' | 'gift.solved';
export function rewardMoment(moment: ArcadeMoment,
  ctx: { gameId: ArcadeGameId; key?: string; big?: boolean }): Promise<RewardGrant[]>;
```

`submitRun`, challenge reveal, the daily and the versus link call `rewardMoment` themselves. Features call it
only for `versus.played` (same-phone and other modes the kit does not run), `coop.win`, `coop.milestone` and
`gift.solved`, always with a `key`. Match-kit games do **not** call `versus.played`: the Match kit already pays.

### 3.12 Live versus link

```ts
export type LinkStatus = 'idle' | 'waiting' | 'countdown' | 'playing' | 'partner-away' | 'ended';
export interface VersusLink<E, V> {
  status: LinkStatus;
  awayReason?: 'silent' | 'left' | 'round-void';
  seed: Seed;                                   // seed of the current round
  startAt?: number;                             // shared-clock time of 'go'
  sharedNow(): number;                          // now() from the SDK
  setReady(ready: boolean): void;
  send(event: E): void;                         // reliable, ordered, exactly once per round
  onEvent(cb: (event: E) => void): Unsub;
  publishView(view: V): void;                   // throttled to one message per 333 ms, latest wins
  partnerView?: V;
  partnerResult?: { score: number; survived: boolean };   // set as soon as the partner finishes the round
  solo?: boolean;                               // true after "Continue solo": finishRound submits a free run
  finishRound(mine: { score: number; survived: boolean }): void;
  rounds: Array<{ winner?: MemberId | 'tie'; void?: boolean }>;
  series: { myWins: number; partnerWins: number; need: number; winner?: MemberId | 'tie' };
  rematch(): void;
  leave(): void;
}
export type Unsub = () => void;
export function useVersusLink<E, V>(opts: {
  gameId: ArcadeGameId; variantId: string; bestOf?: 1 | 3 | 5; rulesVersion?: number;
  soloRuns?: boolean;        // default true; false: no round of this link is ever counted as a run of `variantId`
}): VersusLink<E, V>;
```

### 3.13 Errors

```ts
export class ArcadeError extends Error { code: 'unknown-game' | 'unknown-variant' | 'bad-score' | 'context-mismatch'; }
export class ChallengeError extends Error {
  code: 'not-paired' | 'not-duel' | 'too-many' | 'not-found' | 'not-allowed';
}
export class SealedPairError extends Error { code: 'already-put' | 'not-paired'; }
```

### 3.14 Components

All components are built from `@/core/ui` and semantic tokens, work in both themes and at 360 px.

```ts
export interface ModeCard {
  id: string; title: string; blurb: string; model: PlayModel;
  variantId?: string;               // shows "Best 12,400 · Jo 11,900" on the card
  badge?: string;                   // short tag: 'New', 'Your turn'
  needsPartner?: boolean;           // PartnerGate until paired (default: true for every model except 'solo')
  needsPartnerOnline?: boolean;     // presence dot; if the partner is away a sheet offers a nudge and a solo mode
  disabledReason?: string;          // card stays visible, greyed, with this line
  onSelect: () => void;
}
export interface HowToStep { title: string; body: string; art?: ReactNode; }
```

| Component | Props | What it renders and does |
|---|---|---|
| `ArcadeLobby` | `gameId`, `modes: ModeCard[]`, `hero?`, `extras?`, `howTo?: HowToStep[]`, `describeComfort?: (l: ComfortLevel) => string[]` | The game's home screen inside a UI kit `Screen`. Top to bottom: hero strip; today's dip card (only if today's dip is this game); `OpenChallengesList` for this game (hidden when empty); mode cards; bests strip (up to 3 scored variants: mine, partner's, crown on the raft best, comfort glyphs); rivalry line (hidden while all zero); comfort row (opens `ComfortPicker`, shows both partners' levels); `extras`; "How to play" row (opens the steps in a `Sheet`). |
| `ArcadeShell` | `gameId`, `hud: ReactNode`, `paused`, `onPausedChange`, `onQuit`, `howTo: HowToStep[]`, `settings?`, `wakeLock?` (default false), `context?: RunContext`, `link?: VersusLink<any, any>`, `resumeCountdown?` (default false), `onRestart?` (shows "Dip again" in the pause sheet), `onContinueSolo?`, `onSaveForLater?`, `children` | The in-game frame. Fixed full-viewport surface with safe areas, gesture blocking, visibility pause, wake lock, pause sheet with mute. Renders `ChallengeBanner` when `context` is a challenge and a small "Today's dip" tag when it is the daily. With `link`, shows `HoldingYourSpot` and forces pause while the partner is away. Rules in 4.11. |
| `Hud` | `score?`, `best?`, `timerMs?`, `timerMode?: 'up' \| 'down'`, `moves?`, `objective?: ReactNode`, `spec?: ScoreSpec` | The standard HUD row for `ArcadeShell`'s `hud` slot: up to three stat pills plus the objective; the player's otter sits at the right and reacts. Numbers use `font-display`, tabular figures. |
| `ResultsScreen` | `result: RunResult`, `outcome: RunOutcome \| undefined`, `onRetry`, `onExit`, `canChallenge?` (default true), `extra?` | End-of-run screen. Retry is tappable no later than 300 ms after mount (4.12). |
| `ResultCard` | `gameId`, `variantId`, `score?`, `detail?`, `outcome?`, `sealed?`, `who?: MemberId` | A compact spoiler-free card: game icon, title, variant, score or a "Sealed" shell when `sealed`. Used in lists, the reveal and by `arcade-daily-dip`. |
| `ChallengeButton` | `gameId`, `variantId`, `rulesVersion`, `seed?`, `fromRun?: RunResult`, `onCreated?(view)`, `onPlayNow?(view)` | Button plus sheet: pick blind or chase, optional note, send. Behaviour in 4.3.2. |
| `ChallengeBanner` | `view: ChallengeView` | 32 px in-game strip: "Sealed dip" or "Chasing 12,400 · 2 dips left". |
| `ChallengeReveal` | `view: ChallengeView`, `onDone` | The reveal ceremony (section 8). Also renders the kind drift notice when `status` is `'drifted'`. Calls `markChallengeSeen`. |
| `OpenChallengesList` | `gameId?` | Rows for `useOpenChallenges`: unopened reveals first, then "your dip", then "waiting". Tapping navigates with `challengeLink`. Empty state only when `gameId` is omitted. |
| `LaunchNotice` | `launch: ArcadeLaunch`, `onBack`, `onFreeRun?(seed?: Seed)` | The card for every non-playable launch state (4.3.6 and 4.14), so all games say the same thing. Renders `ChallengeReveal` for a closed challenge. "Dip again, just for fun" calls `onFreeRun`. |
| `ComfortPicker` | `gameId`, `describe: (l: ComfortLevel) => string[]` | Three large radio cards with the feature's lever descriptions, the partner's current level shown openly. |
| `LiveLobby` | `link: VersusLink<any, any>`, `onSolo?`, `subtitle?` (default: the variant's title) | Ready check with both otters, synced 3-2-1, high-five on go, "pick up 1-1" when a saved series exists, a nudge button and a solo fallback when the partner is not here. |
| `PartnerPane` | `status: LinkStatus`, `label?`, `children` | Framed mini-view with a connection dot (green live, amber stale over 2 s, sleeping otter when away). |
| `SeriesScore` | `rounds`, `me: Member`, `partner: Member` | Pips for a best-of series; void rounds are not drawn. |
| `SplitScreen` | `top`, `bottom`, `divider?: ReactNode` | Same-phone layout: two equal halves, the top rotated 180 degrees, a 28 px divider. Each half has `touch-action: none`. |
| `HoldingYourSpot` | `status: LinkStatus`, `awayReason?`, `graceMs?` (default 45 000), `finished?`, `soloRuns?` (4.10), `onKeepWaiting`, `onContinueSolo`, `onSaveForLater` | Overlay for a paused live round. |
| `GhostBadge` | `who: MemberId`, `score: number`, `spec?: ScoreSpec` | Small pill: translucent otter face plus the ghost's score. |
| `KelpRope` | `week: KelpTugWeek`, `compact?`, `animateKnot?: 'mine' \| 'theirs'` | The rope: 15 marks, a kelp flag at centre plus `pull`, both knot counts, the together meter below. |
| `GameIcon` | `gameId`, `size?` | The catalog emoji on a rounded `play-soft` tile. |

One small hook goes with the shell:

```ts
/** Lets the feature make the HUD otter react. Durations default to 900 ms. */
export function useShellOtter(): { cheer(ms?: number): void; ouch(ms?: number): void };
```

### 3.15 Usage examples

A complete feature root, showing the module contract:

```tsx
// src/features/arcade-cairn/App.tsx
import { ArcadeLobby, ArcadeShell, Hud, ResultsScreen, LaunchNotice, useArcadeLaunch, useComfort,
         submitRun, retryRun, newSeed, type RunContext, type RunResult, type RunOutcome } from '@/kits/arcade-kit';
import { useEffect, useState } from 'react';
import { newId } from '@/core/sdk';
import { RULES_VERSION, HOW_TO, describeComfort } from './rules';

export default function App() {
  const launch = useArcadeLaunch('arcade-cairn', RULES_VERSION);
  const [comfort] = useComfort('arcade-cairn');
  const [run, setRun] = useState<{ seed: number; context: RunContext; runId: string } | null>(null);
  const [done, setDone] = useState<{ result: RunResult; outcome?: RunOutcome } | null>(null);
  const start = (seed: number, context: RunContext = { kind: 'free' }) => {
    setDone(null);
    setRun({ seed, context, runId: newId() });
  };

  // Deep links: a playable daily or challenge starts its run straight away. Clear the query once it has started,
  // or leaving the run would start it again.
  useEffect(() => {
    if (launch.kind === 'daily' && launch.state === 'play') {
      start(launch.daily.seed, { kind: 'daily', raftDay: launch.daily.raftDay });
      launch.clear();
    } else if (launch.kind === 'challenge' && launch.state === 'play' && launch.challenge) {
      start(launch.challenge.seed, { kind: 'challenge', challengeId: launch.challenge.id });
      launch.clear();
    }
  }, [launch.kind, 'state' in launch ? launch.state : null]);

  if (done) return (
    <ResultsScreen result={done.result} outcome={done.outcome}
      onRetry={() => { const next = retryRun(done.result); start(next.seed, next.context); }}
      onExit={() => { setDone(null); setRun(null); }} />
  );
  if (run) return (
    <CairnGame key={run.runId} seed={run.seed} comfort={comfort} context={run.context}
      onEnd={(score, durationMs, ghost) => {
        const result: RunResult = { gameId: 'arcade-cairn', variantId: 'height', seed: run.seed,
          rulesVersion: RULES_VERSION, score, durationMs, comfort, context: run.context, ghost, runId: run.runId };
        setDone({ result });                                   // results screen appears this frame
        void submitRun(result).then((outcome) => setDone((d) => (d?.result === result ? { result, outcome } : d)));
      }} />
  );
  if ((launch.kind === 'daily' || launch.kind === 'challenge') && launch.state !== 'play')
    return <LaunchNotice launch={launch} onBack={launch.clear}
      onFreeRun={(seed) => { launch.clear(); start(seed ?? newSeed()); }} />;
  return <ArcadeLobby gameId="arcade-cairn" howTo={HOW_TO} describeComfort={describeComfort}
    modes={[{ id: 'solo', title: 'Stack', blurb: 'How high can you go?', model: 'solo', variantId: 'height',
              onSelect: () => start(newSeed()) }]} />;
}
```

Hidden simultaneous moves with a sealed pair:

```tsx
const plan = useSealedPair<number[]>(`arcade-pup-parade:${matchId}:t${turn}`);
if (!plan.mine) return <PlanEditor onLockIn={(moves) => plan.put(moves)} />;
if (!plan.open) return <WaitingForPartner note={plan.theirsIn ? 'Both locked in…' : 'Locked in. Waiting for Jo.'} />;
return <Resolve mine={plan.mine} theirs={plan.theirs!} />;
```

A live round on parallel boards:

```tsx
const link = useVersusLink<SwellEvent, string>({ gameId: 'arcade-tidestack', variantId: 'sprint',
                                                  bestOf: 3, rulesVersion: RULES_VERSION });
useEffect(() => link.onEvent((e) => well.receiveSwell(e.rows)), [link]);
useEffect(() => { if (link.partnerResult && !link.partnerResult.survived) endRound(true); }, [link.partnerResult]);
if (link.status === 'idle' || link.status === 'waiting' || link.status === 'ended') return <LiveLobby link={link} />;
return (
  <ArcadeShell gameId="arcade-tidestack" link={link} wakeLock resumeCountdown hud={<Hud score={score} />} {...shell}>
    <Well seed={link.seed} startAt={link.startAt} onClear={(rows) => link.send({ rows })}
          onFrame={() => link.publishView(packWell())} onTopOut={() => link.finishRound({ score, survived: false })} />
    <PartnerPane status={link.status}><MiniWell packed={link.partnerView} /></PartnerPane>
  </ArcadeShell>
);
```

---

## 4. Rules and mechanics

### 4.1 Scores

- A score is an integer in `0 .. 2_147_483_647`. `submitRun` rounds a non-integer finite score with
  `Math.round` and rejects `NaN`, infinities and negatives with `ArcadeError('bad-score')`.
- `compareScores(spec, a, b)`: for `higher`, `1` if `a > b`; for `lower`, `1` if `a < b`; `0` when equal.
  `isBetter` is strict: an equal score is never a new best and never beats a pace.
- `formatScore` by unit (thousands separators from `Intl.NumberFormat()`):

| Unit | Example value | Output | Compact |
|---|---|---|---|
| `points` | 12400 | `12,400` | `12,400` |
| `ms` | 102349 | `1:42.3` (tenths, floored; `h:mm:ss` from one hour up) | same |
| `moves` | 31 | `31 moves`, or `31 pours` with `unitLabel: ['pour', 'pours']`; `1 pour` | `31` |
| `meters` | 1240 | `1,240 m` | `1,240 m` |
| `rows` | 14 | `14 rows` (`1 row`) | `14` |
| `stones` | 23 | `23 stones` (`1 stone`) | `23` |

### 4.2 `submitRun` pipeline

`submitRun` is local-first: it resolves after its optimistic writes are applied (a few milliseconds, also
offline). It never waits for the network. Steps, in order:

1. **Validate.** Look up the variant (throws on unknown game or variant). Normalise the score. Drop a ghost
   whose decoded `inputs` exceed 8192 bytes or whose variant has `ghost: false` (not an error). Trim `detail`
   to 6 keys.
2. **De-duplicate.** If `runId` was already submitted in this app session, or within the last 2 s an identical
   `(gameId, variantId, seed, score, durationMs, context)` was submitted, return the first call's outcome.
3. **Resolve the context** into `countedAs`:
   - `challenge`: counted only if the header exists, `status` is `'open'`, `rulesVersion`, `seed`, `gameId`
     and `variantId` all equal the header's, and I have an attempt left (4.3.3). A wrong seed or variant throws
     `ArcadeError('context-mismatch')` in development builds; in production the run counts as `'free'`.
   - `daily`: counted only if I have no entry for that Raft day, my void for it has not been written, and
     `raftDay` is today or yesterday (a run may cross midnight, see 4.5.4).
   - Anything else counts as `'free'`. A run that falls back to `'free'` still does steps 4 to 7.
4. **Bests.** Read `arcade-kit.bests/<gameId>.<variantId>.<me>`. `personalBest = isBetter(spec, score, prev)`.
   If so, write the new best (section 5 gives the write) and set `previousBest`.
   `raftBest = personalBest && isBetter(spec, score, partnerBest)`, where `partnerBest` is the one `useBests`
   shows me. Increment `runs` on the same document.
   **Sealed runs must not leak.** A best set by a run counted as the daily or as a blind challenge carries
   `hold: '<scope>'` (`d.<raftDay>` or `c.<id>`) and `prev: { score, at, comfort }` (the best it replaced, if
   any). A free run that sets a newer best removes both fields. On the partner's phone `useBests` returns `prev`
   (or nothing) for as long as the pair of that scope is not open there, and `useGhost(…, 'partner-best')`
   returns `undefined` for the same time. A missing sealed document counts as open once the scope's challenge is
   closed or its day has ended. The owner always sees their own new best.
   The best also stays back while the pair is open but its reveal has not been opened on that phone (`seen` on the
   challenge or day document), for at most three days: a lobby must not tell how the reveal ends.
   **A free best may still be sent off as a blind duel** (4.3.2), so it is not told to the partner while its player is on
   the results: the document carries `before` (the best it replaced) and `until` (at most ten minutes on), and the
   partner sees `before` until then. The feed line, the ping and the score in the statistics wait on the phone.
5. **Platform stats.** `stats.record(gameId, { result: 'done', vs: 'solo', mode: variantId, score, best })` with
   `best: 'high'` for `higher` variants and `'low'` for `lower` ones.
6. **Personal rewards.** `run.first-of-day` always (the key makes it once per game per day); `run.personal-best`
   when `personalBest` and a previous best existed (a first-ever score is not rewarded twice).
7. **Ghosts.** If a ghost survived step 1: store it as my best ghost when `personalBest` (or when no best ghost
   exists yet), and as my challenge ghost when counted as a challenge.
8. **Context write.** Daily: put my sealed entry, then `rewardMoment('daily.done', { gameId, key: raftDay })`.
   Challenge: write my entry (4.3.3) and `notify.clear` my "your turn" item.
9. **Feed and ping.** Skip this whole step for a run counted as the daily or as a blind challenge: both texts
   carry the score that was just sealed. Otherwise, if `raftBest` and the partner had a best for this variant: post "set a new raft best"
   (routine key, one post per game per day). If the raft best changed hands and the partner's ping switch is
   on: `notify.partner` "passed your best" (one per game per day).
10. **Kick the settle sweep** (4.13) without awaiting it, then resolve with the outcome. `outcome.challenge`
    and `outcome.daily` are snapshots taken after step 8; the reveal usually arrives a moment later through
    `useChallenge` / `useDaily`. A grant that has not answered within 1.2 s is still paid but is not listed in
    `outcome.rewards`.

### 4.3 Challenges

#### 4.3.1 Shape

A challenge is one header document plus one entry per member. Constants: lifetime `259_200_000` ms (3 days);
note at most 80 characters; at most **3 open challenges per game per creator** and **12 open per creator** in
total (`ChallengeError('too-many')`); the variant must have `duel: true` (`'not-duel'`); a partner must have
joined (`'not-paired'`).

| | Blind | Chase |
|---|---|---|
| Setter (creator) attempts | 1 | 1 (their score is the pace) |
| Answerer attempts | 1 | 3, best one counts |
| Entry storage | sealed pair, scope `c.<id>` (stored as `c-<id>`, see 4.4) | plain documents in `arcade-kit.entries` |
| Who sees what while open | each sees only their own score; "their dip is in" is visible | the answerer sees the pace; the setter sees only "being chased" |
| Opens when | both entries exist | the answerer strictly beats the pace, or has used 3 dips, or calls it after at least 1 |

#### 4.3.2 Creating

- From a finished run (`first` given, which is what `ChallengeButton` passes with `fromRun`): the seed is the
  run's seed and the creator's entry is written in the same batch. Blind: the answerer plays once, sealed.
  Chase: the pace exists at once.
- From a lobby (no `first`): a fresh `newSeed()` unless `seed` is given. Blind: both still owe a dip; the sheet
  ends with "Dip now" (`onPlayNow`) and "Later". Chase: the creator must set the pace first, so the sheet's
  confirm button reads "Set the pace" and calls `onPlayNow` (the feature navigates with `challengeLink`). Until
  the pace exists the answerer sees "Mara is still setting the pace" and cannot play this challenge.
  `createChallenge` never rejects a chase without `first`. The run behind `first` was already counted by
  `submitRun`, so it is not counted again; but if it is also my stored best, a **blind** duel seals that best with
  `hold: 'c.<id>'`, so the score does not reach the partner through Bests, the feed, the ping or the statistics. An answerer's run submitted before the pace
  exists counts as a free run.
- Creation is one `db.batch` without compare-and-set (works offline): header, optional entry, optional ghost.
  Then `notify.partner({ feature: gameId, kind: 'turn', key: 'ak:ch:<id>:turn', link: challengeLink, … })`.
  A challenge with no pace yet notifies only once the pace is written.
- `ChallengeButton` is disabled with a one-line reason when not paired, when the variant is not a duel, or at
  the open-challenge cap ("Three are already out to sea here. Let the tide bring some back first.").

#### 4.3.3 Attempts

Attempts are spent **only by `submitRun`**. An abandoned, crashed or backgrounded run spends nothing (honour
system, as the platform prescribes for hidden information). `attemptsLeft`:

- blind, or chase setter: `mine ? 0 : 1`;
- chase answerer: `3 - tries`;
- any closed challenge: `0`.

Writes on a counted submit:

- Blind: `put` my sealed entry (`c.<id>`). If mine already exists the run was counted as `'free'` in step 3.
- Chase setter: `db.set` my entry with `tries: 1`.
- Chase answerer: `db.inc(entries, myId, 'tries', 1)`; if the score `isBetter` than my stored best, `db.merge`
  the new best. A phone that created the document sets `{ challengeId, memberId }` on first write.

`ChallengeEntry.at` is the submit time; the kit never shows it to the partner.

#### 4.3.4 Visibility of `theirs`

`view.theirs` is defined only when (a) `status !== 'open'`, or (b) the style is chase and I am the answerer and
the pace exists. In every other case it is `undefined` even if the data is in the cache, and `theirsIn` says
whether the partner has an entry.

#### 4.3.5 State machine

```
            both entries in (blind)            ┌────────────┐
            chase settled (see table)          │  revealed  │  winner set, rope + rivalry moved once
        ┌────────────────────────────────────► └────────────┘
┌──────┐│
│ open ││  expiresAt passed and at most one side has an entry          ┌───────────┐
└──────┘├────────────────────────────────────────────────────────────► │  drifted  │ no winner, nothing moved
        │  an opener's rulesVersion is newer than the header's ───────►│ (expired, │
        │  setter withdraws while the partner has no entry ───────────►│  version, │
        │                                                              │ withdrawn)│
        │                                                              └───────────┘
```

The pure function `nextChallengeActions(header, entries, ctx)` decides; the store applies. Evaluated on every
sweep, in this order:

1. Already closed → if it is blind and I have no sealed document for `c.<id>`: **write my void** (so the
   partner's entry opens for me and their phone learns I did not dip). Otherwise nothing. An entry that
   arrives after a close (a queued offline submit) changes nothing; it already counted for personal bests.
2. Blind and the sealed pair is open with two real values → **reveal**.
3. Chase, pace exists, answerer has an entry and (answerer's best strictly beats the pace, or `tries >= 3`, or
   `called` is set) → **reveal**.
4. `ctx.localRulesVersion` is known and greater than `header.rulesVersion` → **drift**, reason `version`.
   (Known only inside `useArcadeLaunch` and `submitRun`, which pass the feature's version.) When it is *smaller*
   than the header's, write nothing: the launch state is `'update-needed'`.
5. `now() >= expiresAt`: if both sides have an entry (chase with at least one answerer dip) → **reveal**;
   otherwise → **drift**, reason `expired`.
   A blind pair whose two documents both exist but have not opened on this phone yet waits for the next sweep.
6. Otherwise nothing.

**Reveal** is one atomic `db.batch`:

```
merge  arcade-kit.challenges/<id>  { status: 'revealed', winner, closedAt: now(), scores: { [a]: sa, [b]: sb } }
       opts { ifRev: header.rev }
winner is a member:  inc arcade-kit.rivalry/<gameId>.<winner> 'wins' 1
                     inc arcade-kit.weeks/<weekKey>.<winner>  'knots' 1
winner is 'tie':     inc arcade-kit.rivalry/<gameId>.raft 'ties' 1
                     inc arcade-kit.weeks/<weekKey>.raft 'together' 1
```

`winner` comes from `compareScores(variant.score, …)` on the two best scores; equal is `'tie'`. `weekKey` is
`day.weekKey(now())` on the settling phone. A `ConflictError` means the other phone settled first: re-read,
done. An `OfflineError` leaves it for the next sweep. Because the counters ride in the same batch as the
guarded status change, the rope moves exactly once.

After a successful reveal batch, the settling phone (and, idempotently, any phone that later sees a revealed
header without `payout`) does the couple-level effects: `rewardMoment('challenge.both-played', { gameId,
key: id })`, merges `payout = { shellsEach: 5, pearls, xp }` into the header (`pearls` and `xp` are what the
couple grant actually paid; which duel has the day's Pearl is already decided in the reveal batch, by a claim on
`arcade-kit.outcomes/pearl-<day>` with `ifRev: 0` and `pearl` on the header, so that duel's reveal always shows it,
whichever phone settles), posts the feed line, and, when the settler dipped last, sends the partner a "ready
to open" notification (`kind: 'info'`, key `ak:ch:<id>:rev`). A phone that did not settle waits 15 s before it
steps in for a missing `payout`. Each phone grants its own personal Shells for the challenge the first
time it shows the reveal (the key includes the member id). The reveal draws `shellsEach` under both names; if
my own grant was cut by my daily cap, a muted line under my chip says "daily Shell cap reached".

**Drift** is `db.update` on the header to `{ status: 'drifted', closeReason, closedAt }` (compare-and-set,
retried). Nothing else moves: no rivalry, no rope, no reward, no notification, no feed post. Entries already
made stay in personal bests (they were counted at submit) and become visible to both through the void in rule 1.

`callChallenge(id)`: answerer only, needs at least one dip; merges `{ called: true }` into my entry, then
sweeps. `withdrawChallenge(id)`: setter only, rejected with `'not-allowed'` if the partner has an entry.

#### 4.3.6 What each phone shows (`LaunchNotice` and lists)

| Launch state | When | Card |
|---|---|---|
| `loading` | header not in cache yet | skeleton for at most 3 s, then `not-found` |
| `play` | `view.canPlay` | none: the feature starts the run |
| `waiting-for-pace` | chase, I answer, no pace yet | "Mara is still setting the pace." + "Play something else" |
| `done` | open, I have no attempts left | "Sealed. Opens when Jo dips." (blind) or "Jo is chasing your 12,400." (chase setter) + "Dip again, just for fun" (free run, new seed) |
| `closed` | revealed or drifted | `ChallengeReveal` (plays once per member, then shows the still result) |
| `update-needed` | header version is newer than this build | "This challenge was made with a newer tide. Refresh to play it." + Refresh button (`location.reload()`) |
| `not-found` | no such challenge (pruned or bad link) | "That challenge has drifted out of sight." + Back |

`useOpenChallenges` returns open challenges plus closed ones I have not seen, sorted: unseen closed (newest
first), then `canPlay`, then the rest, each group newest first.

### 4.4 Sealed pairs

Built on the platform's sealed documents (`WriteOpts.sealed`): the server hides each side until both partners
have written a document with the same seal key, then reveals both at once.

- Collection `arcade-kit.sealed`. Seal key `k = docKey(scope)`, so the scopes this spec writes as `c.<id>` and
  `d.<raftDay>` are stored as `c-<id>` and `d-<raftDay>`; my document id is `k + '.' + myMemberId`.
  `docKey` replaces every character outside `[A-Za-z0-9_-]` with `-` and, if the result is longer than 40
  characters, keeps the first 28 and appends `-` plus `seedFrom(scope).toString(36)`.
- `put(value)` writes `{ v: value, at: now() }` with `{ sealed: k }`. It is optimistic and offline-safe. It is
  **write-once**: a second `put` throws `SealedPairError('already-put')`. Features that allow changing one's
  mind keep the draft locally and `put` on lock-in.
- Reading: `mine` is my document's `v`. `theirsIn` is true when the partner's document exists (locked or not).
  `open` is true when both exist and neither is locked. `theirs` is the partner's `v` when `open` and their
  document is not a void.
- **Void.** `forceOpen()` writes `{ void: true, at: now() }` under the same seal key *if I have no document*.
  That completes the pair on the server, so the partner's value opens for me and my side reads as "did not
  play". The void is written with `ifRev: 0`, only where nothing is stored, so it can never replace a dip that arrived
  at the same moment; it therefore needs the server, and `forceOpen()` rejects with `OfflineError` offline. If I already have a value, `forceOpen()` does nothing: only the partner's phone can complete the pair,
  and it does so through its own sweep (4.3.5 rule 1, 4.5.4). Consequence, stated plainly: a value whose
  partner never opens the app again stays sealed for that partner's phone only; the author always sees their own.
- This is about delight, not security. The kit never calls `forceOpen` to peek; a determined partner with
  developer tools could.

### 4.5 Daily

#### 4.5.1 The Raft day

A Raft day is a calendar date string `YYYY-MM-DD`. Each phone uses its **own** local day (`day.today()`), so
partners in different time zones both play "the 25th" during their own 25th. The pick and seed depend only on
the date string and the Raft id, so they match.

#### 4.5.2 Rotation (pure, deterministic, no game two days running)

```
pickDaily(spaceId, raftDay, games, yesterdayGameId?) -> { gameId, variantId, seed } | undefined
  cand = ids of `games` that have at least one variant with daily: true, sorted ascending
  G = cand.length;  n = dayNumber(raftDay)          // whole days since 1970-01-01, as in core day helpers
  G == 0 -> undefined
  G == 1 -> cand[0]
  G == 2 -> cand[(n + (seedFrom('dip-flip', spaceId) & 1)) % 2]
  G >= 3 ->
     c = floor(n / G);  i = n mod G
     perm     = rng(seedFrom('dip-cycle', spaceId, c)).shuffle(cand)
     prevLast = rng(seedFrom('dip-cycle', spaceId, c - 1)).shuffle(cand)[G - 1]
     if perm[0] == prevLast: swap perm[0] and perm[1]
     game = perm[i]
     if yesterdayGameId is given and game == yesterdayGameId: game = perm[(i + 1) % G]
  variant = dailyVariants(game) sorted by id, index seedFrom('dip-variant', spaceId, raftDay) % count
  seed    = seedFrom('dip', spaceId, raftDay, gameId, variantId)
```

`rng` and `seedFrom` are the platform game kit's (sfc32 and its string hash; stable "forever" by their own
contract). Each cycle of G days plays every candidate once. The boundary swap only ever touches positions 0
and 1, so `prevLast` never needs recursion. `yesterdayGameId` is yesterday's pinned document when it is in the
cache; it only matters across a change of the installed game set. `games` is `availableGames()`.

`dailySeed(raftDay, gameId, variantId)` is `seedFrom('dip', currentSpaceId, raftDay, gameId, variantId)`.

Reference vectors (computed with the platform `rng.ts` as committed; the tests must reproduce them):

| Input | Output |
|---|---|
| `seedFrom()` | 2872998923 |
| `seedFrom('a')` | 2038317898 |
| `seedFrom('a', 'b')` | 3135105168 |
| `seedFrom('ab')` | 3510823906 |
| `seedFrom(7)` | 3264917568 |
| `seedFrom('otter', 42, 'half')` | 1999639760 |
| `seedFrom('dip', 'raft-demo', '2026-12-25', 'arcade-tidestack', 'sprint')` | 872710305 |
| `seedFrom('dip-cycle', 'raft-demo', 2939)` | 2381900764 |
| `dayNumber('2026-12-25')` | 20812 |

Rotation for `spaceId = 'raft-demo'` with the six priority-1 daily games (hold-paws, raftwright, sand-sketches,
seaglass-voyage, tidestack, urchin-hunt), `yesterdayGameId` omitted:

| Day | Pick | Day | Pick |
|---|---|---|---|
| 2026-12-21 | tidestack | 2026-12-28 | tidestack |
| 2026-12-22 | urchin-hunt | 2026-12-29 | raftwright |
| 2026-12-23 | sand-sketches | 2026-12-30 | urchin-hunt |
| 2026-12-24 | hold-paws | 2026-12-31 | hold-paws |
| 2026-12-25 | raftwright | 2027-01-01 | seaglass-voyage |
| 2026-12-26 | seaglass-voyage | 2027-01-02 | tidestack |
| 2026-12-27 | sand-sketches | 2027-01-03 | seaglass-voyage |

With exactly two candidates `['arcade-raftwright', 'arcade-tidestack']`: 2026-12-25 → tidestack,
2026-12-26 → raftwright. Property test: over 3000 consecutive days, for candidate sets of 3, 6 and 14 games,
no two adjacent days share a game and every game's count is within 1 of the mean per full cycle.

#### 4.5.3 Pinning the day

The first phone online on a given day writes the pick to `arcade-kit.daily.<YYYY>/<raftDay>` with
`{ ifRev: 0 }` (must not exist). A `ConflictError` just means the partner pinned first. From then on **the
pinned document wins over the local computation** on both phones, which protects against the two phones running
different builds. Offline with no pin: use the local computation and play; the entry records its own
`gameId`, `variantId` and `seed`. If, at reveal, the two entries disagree on any of those, the day is
`split: true`: both still count as dipped, the pair score is computed from each entry's own variant, and the
reveal says "You dipped in different pools today. Still counts."

#### 4.5.4 Entries, closing and reveal

- One counted dip per member per day: the first finished run with `context.kind === 'daily'`. Further runs on
  the daily seed are free runs ("Dip again, just for fun").
- The entry is a sealed pair, scope `d.<raftDay>`, value
  `{ score, durationMs, comfort, at, onDay, gameId, variantId, seed, rulesVersion }`.
- **Today only.** There is no catch-up: a dip can be *started* only while it is that day on this phone. A pair
  can still complete late, because of the midnight grace below or because a dip was made offline.
- **Closed** on a phone means `day.today() > raftDay` there. `canPlay` is `raftDay === day.today() && !mine`
  and the picked game is installed.
- **Midnight grace:** a daily run still mounted in an `ArcadeShell` when the day rolls over may finish and
  count (step 3 of 4.2 accepts yesterday). While such a run is mounted on this device the sweep does not void
  that day.
- **Sweep rule:** for yesterday and the day before, if the day is closed, **the partner has a sealed entry**, I
  have none, no daily run for it is mounted, and I have not written a void: write my void. This opens the
  partner's lone result for me. A day nobody dipped gets no void.
- `revealed` is `pair.open || (closed && !theirsIn)`. So the lone dipper sees "You dipped solo on the 25th" as
  soon as their own day ends, without waiting for the partner's phone.
- **Both dipped** (pair open with two real values): the phone that sees it runs one atomic batch:
  `merge` the day document `{ both: true, pairScore, revealedAt, scores }` with `ifRev`, plus
  `inc arcade-kit.weeks/<weekKey>.raft 'together' 1`. Then `rewardMoment('daily.both', { gameId, key: raftDay })`,
  the feed line, and, when the settler dipped last, a "today's dip is ready to open" notification to the partner
  (`kind: 'info'`). Any day both dipped pays its Pearl, also one that completed late.
  The daily never moves a knot and never touches rivalry: it is a shared ritual, not a duel.
- **Rules version:** the day document stores the `rulesVersion` of the first entry. If the second entry's
  version differs the day is `mixedRules: true`; the reveal shows both results and the pair score but omits the "who was ahead" line.
- A day closed with one entry gets `{ scores }` merged by the dipper's phone (plain merge). A day nobody
  played has only its pin, which the prune removes after 30 days.

#### 4.5.5 Pair score

For each real entry, with the variant's `par = { floor, target }`:

```
p    = higher: (score - floor) / (target - floor)        lower: (floor - score) / (floor - target)
tide = round(20 + 80 * clamp(p, 0, 1))                   // showing up is worth 20
pairScore = round((tideA + tideB) / 2)                   // only when both really dipped
```

Bands (`pairBand`): 0-39 `ripple`, 40-59 `swell`, 60-79 `wave`, 80-100 `spring-tide`.
Vectors: Tidestack sprint (floor 2000, target 12000), scores 12400 and 7000 → tides 100 and 60 → pair score 80,
`spring-tide`. Urchin Hunt solo10 (floor 300000, target 75000), 131000 ms → tide 80; 402000 ms → tide 20.

#### 4.5.6 Shoreline

`useShoreline(limit)` lists day documents with `both: true`, newest first, from `arcade-kit.daily.<thisYear>`
and every year before it back to the one the Raft was created in. There is no streak counter anywhere, and gaps are
not drawn.

### 4.6 Comfort levels

- One document per member, `arcade-kit.comfort/<memberId>`, field `levels.<gameId>`. Default `'rolling'`.
  The setter is `db.merge` (optimistic, offline-safe, syncs across my devices). The partner's document is read
  openly; nothing about comfort is ever hidden or called "easy".
- A run records the level it **started** with. Changing the level mid-run (pause sheet) applies from the next
  run; inside a daily or challenge run the row is shown but locked with "applies to your next dip".
- Bests are not split by comfort. Every stored score carries its level and is shown with a glyph: calm `~`,
  rolling `≈`, choppy `≋` (always next to the word on first appearance in a screen).
- In duels and the daily each partner plays at their own level; this is the built-in, visible handicap.
  Features must map levels to levers that do not change what the seed generates.

### 4.7 Ghosts

- **Codec.** Events are `(step, code)` with non-decreasing integer `step >= 0` and integer `code >= 0`
  (both below 2^32). For each event write `delta = step - previousStep` (previous starts at 0) and then `code`,
  each as an unsigned LEB128 varint (7 data bits per byte, high bit set on all but the last byte). The byte
  string is base64url without padding. `encodeInputs` throws `RangeError` on a decreasing step, a negative or
  non-integer value. `decodeInputs('')` is `[]`; a truncated trailing varint throws `RangeError`.
- **Vectors.** `[{0,1},{12,0},{12,3},{140,2},{400,200},{70000,5}]` (written as `{step,code}`) encodes to
  `AAEMAAADgAEChALIAeCfBAU` (23 characters) and decodes back exactly. `[]` encodes to `''`. 1800 events at
  steps `6k` with codes `k % 7` encode to 4800 characters.
- **Cap.** Decoded size at most 8192 bytes (at most 10 923 characters). `createInputLog().toGhost` returns
  `undefined` past the cap; the run is still submitted, just without a ghost.
- **Storage** (`arcade-kit.ghosts`, plain documents, honour system):
  `best.<gameId>.<variantId>.<memberId>` holds the ghost of that member's best run (replaced when a new
  personal best arrives with a ghost); `ch.<challengeId>.<memberId>` holds a challenge run's ghost.
- **Reading.** `useGhost(…, 'partner-best' | 'my-best')` returns the stored blob. `useGhost(…, { challengeId })`
  returns the **partner's** ghost for that challenge, and only when the challenge is a chase and I am the
  answerer, or the challenge is closed. With a `rulesVersion` argument, a blob of another version is
  `undefined`.
- A ghost only makes sense on its own seed: to race `partner-best`, the feature starts a free run with
  `ghost.seed`. Playback itself (drawing the translucent otter) is the feature's job; `ghostCursor` just hands
  out the codes due at each step.

### 4.8 Kelp Tug, rivalry and outcomes

- **Rope.** Per ISO week (`day.weekKey`): `knots` per member, one shared `together` count. `pull` is
  `clamp(myKnots - partnerKnots, -7, 7)`; the numbers themselves are shown uncapped. A new week simply has new
  documents; nothing is reset or deleted.
- **What moves it.** A versus result with a winner: that member's `knots + 1`. A versus tie: `together + 1`
  ("Dead heat. The rope stays put."). A co-op win: `together + 1`. A day both dipped: `together + 1`.
  Sources: challenge reveals and live series (the kit), the daily (the kit), and anything a feature reports
  through `recordOutcome`.
- **Together meter.** Goal 7 per week. The first time a phone sees `together >= 7` it calls
  `rewardMoment('coop.milestone', …)` once per Raft per week under the key `ak:ms:together:<week>` (1 Pearl). That
  key carries no game id: the two phones may disagree about which game filled the meter, and it must pay once. It
  then posts "filled the together meter". Further fills that week only raise the number.
- **Captain.** `captainLastWeek` compares last week's knots: more knots → that member; equal with any activity
  (knots or together above zero) → `'tie'` ("co-captains"); no documents → `undefined`. It is a title with a
  small knot badge beside the name in arcade lobbies. No reward.
- **Week wrap-up.** The first phone opened in a new week posts one feed line for the previous week if it had
  any activity (key `ak:week:<week>`).
- **Rivalry** (all-time, per game): `myWins`, `partnerWins`, `ties`, `coopWins`, moved by the same batches.
- **`recordOutcome`** is one atomic batch:
  `set arcade-kit.outcomes/<docKey(key)> { gameId, kind, winner, at } opts { ifRev: 0 }` plus the increments
  above. `ConflictError` = already recorded = resolve quietly. `OfflineError` = store the call in a device-local
  outbox (`setPref('arcade-kit.outbox', […])`, at most 50 entries) and retry on the next sweep. For
  `kind: 'coop'` the `winner` field is ignored.

### 4.9 Reward table

All grants are `rewards.grant({ feature: gameId, reason: moment, shells, pearls, xp, key })`. The platform
applies per-member daily caps; the kit shows what was actually granted. "Mine" grants are issued by my phone
for me; "couple" grants are issued once by whichever phone gets there first. `<me>` is my member id, `<day>`
is `day.today()`.

| Moment | Mine | Couple | Keys |
|---|---|---|---|
| `run.first-of-day` | 3 Shells | | `ak:first:<gameId>:<day>:<me>` |
| `run.personal-best` | 3 Shells | | `ak:pb:<gameId>:<day>:<me>` (once per game per day) |
| `daily.done` | 10 Shells | | `ak:dip:<raftDay>:<me>` |
| `daily.both` | | 1 Pearl, 10 XP | `ak:dip-both:<raftDay>` |
| `challenge.both-played` | 5 Shells | 6 XP; 1 Pearl for the first of the day | `ak:ch:<key>:<me>`, `ak:ch:<key>:xp`, `ak:ch-pearl:<day>` |
| `versus.played` | 5 Shells | | `ak:vs:<key>:<me>` |
| `coop.win` | 5 Shells | 6 XP; 1 Pearl for the first of the day | `ak:coop:<key>:<me>`, `ak:coop:<key>:xp`, `ak:coop-pearl:<day>` |
| `coop.milestone` | | 1 Pearl (3 with `big`), 15 XP | `ak:ms:<gameId>:<key>`; the together meter uses `ak:ms:together:<week>` |
| `gift.solved` | 5 Shells | | `ak:gift:<gameId>:<key>:<me>` |

The first-of-the-day Pearl grants carry 0 XP; the XP in the table comes from the other couple grant of the same
moment.

Winner and loser of any duel receive the identical "mine" amount; no moment pays extra for winning.
`rewardMoment` returns one `RewardGrant` per call that paid something. A missing `key` on a moment that needs
one throws in development and falls back to a per-day key in production.

### 4.10 Live versus link

Parallel boards: each phone simulates only its own board. The link carries a ready check, a shared start time,
reliable events, a low-rate mini-view and the series score. It uses the Live kit's `syncedCountdown` and
`countdownStart` for the 3-2-1, the SDK channel for traffic, and one durable link document for everything that
must survive a dropped socket. It does not use `useLiveSession`: there is no shared simulation to host.

**Durable state** (`arcade-kit.links/<gameId>.<variantId>`, every write is `db.update`, i.e. compare-and-set
with retry; both phones are online by definition):

| Transition | Who | Precondition | Write |
|---|---|---|---|
| Ready | me | any | `ready[me] = now()`, `versions[me] = rulesVersion`. If `phase` is `'ended'`, or the document was last updated more than 12 h ago, first reset to a fresh lobby (`epoch: ''`, `rounds: []`, `round: 0`, no `savedAt`) |
| Unready | me | `phase: 'lobby'` | `ready[me] = 0` |
| Start | either (both try; one wins) | `phase: 'lobby'`, both `ready` stamps younger than 90 s, both phones heard on the channel within 6 s, `versions` equal | `epoch` kept, or `newId()` if empty, `phase: 'round'`, `seed = seedFrom('vs', epoch, round)`, `startAt = countdownStart(now(), 3500)`, `results: {}` |
| Finish | me | `phase: 'round'`, my result missing | `results[me] = { score, survived, at }`. **If both results are now present, the same write resolves the round** (below) |
| Void | either | `phase: 'round'` | `rounds[round] = { winner: null, void: true }`, `round + 1`, `phase: 'lobby'`, `ready: {}`; with "save for later" also `savedAt = now()` |

`LinkStatus` is derived: `idle` (I am not ready), `waiting` (I am ready, lobby), `countdown`
(`phase: 'round'` and `now() < startAt`), `playing` (`now() >= startAt`, my result missing or partner's
missing), `partner-away` (overlay, below), `ended` (series decided, or I left).

**Round resolution** (inside the Finish write that adds the second result): if exactly one side has
`survived: true` that member wins; otherwise `compareScores` on the two scores; equal is `'tie'`.
Push `{ winner, scores }` to `rounds`. Series: `need = (bestOf + 1) / 2`. If a member has `need` wins, or
`bestOf` non-void rounds have been played (then the leader wins, equal wins is a tie): `phase: 'ended'`,
`winner` set. Otherwise next round: `round + 1`, new seed, `startAt = countdownStart(now(), 5000)` (a 1.5 s
result banner, then 3-2-1), `results: {}`. No ready check between rounds.

For last-one-standing games the feature watches `link.partnerResult`: when the partner reports
`survived: false`, end your own round at once with `finishRound({ score, survived: true })`.

**Series end.** Every phone that sees `phase: 'ended'` (in the live room, or later through the sweep of 4.13, for series
up to 14 days old; `last` on the document keeps the end of a series after the next one has begun) calls
`recordOutcome({ gameId, kind: 'versus', winner, key: 'vs:' + epoch })`, `rewardMoment('versus.played',
{ gameId, key: epoch })` and `stats.record(gameId, { result, vs: 'partner', mode: 'live' })` once (guarded by
a device-local set of handled epochs). `rematch()` is `setReady(true)`.

**Channel traffic** (`arcade-kit.vs.<gameId>`, ephemeral, each message under 1 KB by convention, 16 KB hard):

```ts
type VsMsg<E, V> =
  | { t: 'h'; ep: string; r: number; ack: number }              // heartbeat every 2000 ms
  | { t: 'e'; ep: string; r: number; n: number; d: E; ack: number }   // event number n, from 1 per round
  | { t: 'v'; ep: string; r: number; d: V }                     // mini-view, at most one per 333 ms
  | { t: 'bye'; ep: string };                                   // leaving on purpose
```

- **Reliable events.** The sender numbers events per round and keeps each until the partner's cumulative `ack`
  covers it, resending all unacknowledged events every 400 ms (at most 256 pending; beyond that the oldest are
  dropped with a console warning). The receiver delivers strictly in order, exactly once, buffers gaps, and
  ignores anything from another `ep` or `r`. `onEvent` callbacks therefore fire once per event even after a
  reconnect.
- **Mini-view.** `publishView` keeps only the latest value and flushes on a 333 ms trailing throttle.
  `partnerView` is replaced on arrival. `PartnerPane` marks it stale after 2 s without one.
- **Away detection.** `partner-away` begins when nothing has arrived from the partner for 6 s
  (`awayReason: 'silent'`), immediately on `bye` (`'left'`), immediately when `usePresence().online` turns
  false, or when the link document shows my current round voided by the partner (`'round-void'`).
- **While away.** `ArcadeShell` (given `link`) forces pause and shows `HoldingYourSpot` with a 45 s grace
  ring. If traffic resumes during grace and the round is still current, either phone writes a new
  `startAt = countdownStart(now(), 3500)` on the link document and both resume on that 3-2-1 (so `link.startAt` can
  change during a round: measure elapsed play in your own clock, not from it). The three buttons appear after grace
  for `'silent'`, and at once for `'left'` and `'round-void'`: **Keep waiting** (another 45 s), **Continue solo** (Void the round; my board resumes as
  a free run and its result goes through `submitRun` with `context: free`), **Save for later** (Void with
  `savedAt`; leave). When **my own board is already finished** there is nothing to continue: the second button then
  reads "Count mine as a solo dip", keeps the score as a free run and leaves, and the void also applies with my one
  result present. With `soloRuns: false` that button is left out and no run is ever written. A saved series keeps its `rounds` for 12 h and `LiveLobby` offers "Pick up at 1-1" or
  "Fresh series".
- **Reload mid-round.** A hook instance that mounts and finds `phase: 'round'` with `now() >= startAt` for a
  round it did not start writes Void. The partner's phone sees `'round-void'` and offers Continue solo or wait
  for a fresh ready check.
- **Never a loss.** Only a round with two submitted results can have a winner. Void rounds, abandoned series
  and saved series record nothing anywhere.
- **Same phone.** `SplitScreen` uses no link. The feature runs both boards locally and reports the result with
  `recordOutcome({ kind: 'versus', key: newId(), … })` and `rewardMoment('versus.played', …)`.

### 4.11 `ArcadeShell` behaviour

- **Surface.** A fixed container of `100dvh` with `pt-safe`; a 48 px HUD row; the playfield fills the rest
  with `pb-safe pl-safe pr-safe`. On mount it applies, and on unmount restores: `touch-action: none`,
  `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none` on the surface;
  `contextmenu`, `gesturestart` and `dblclick` are `preventDefault`ed; the document body gets `overflow: hidden`.
  Interactive controls are kept at least 12 px above the bottom safe-area inset.
- **Pause triggers.** The pause button (top left, 44 px), `visibilitychange` to hidden, `pagehide`, the link's
  `partner-away`, and opening any sheet. All call `onPausedChange(true)`. The shell never un-pauses by itself:
  coming back to the tab leaves the pause sheet up.
- **Resume.** "Keep going" calls `onPausedChange(false)`; with `resumeCountdown` a 3-beat count (500 ms each,
  tap sounds, numbers 3-2-1) runs first. Live rounds resume only on the shared `startAt`.
- **Pause sheet rows,** top to bottom: Sound (mute switch bound to `PREF.sound`, so muting is two taps from
  any game), Haptics (`PREF.haptics`), Calm effects (`arcade.calmEffects` in `@/core/prefs`, see section 9), Comfort (locked inside
  sealed runs), the feature's `settings`, How to play, Dip again (hidden in daily and challenge runs and in
  live rounds), Leave.
- **Leave.** Free run under 10 s of play: leave at once. Otherwise `confirmDialog`: free run "Leave this dip?
  Your score so far won't be kept."; sealed run "This dip hasn't been counted. It'll be waiting for you.";
  live round "Step out? This round won't count for either of you." `onQuit` runs after confirmation.
- **Wake lock.** With `wakeLock`, request `navigator.wakeLock.request('screen')` while un-paused; release on
  pause and unmount; re-request on becoming visible. Feature-detected; every failure is ignored.
- **Otter.** The HUD otter (UI kit `OtterAvatar`, 36 px) takes its mood from the shell: `sleep` while paused
  or partner-away, otherwise whatever the feature last set through the `useShellOtter()` hook
  (`cheer(ms?)`, `ouch(ms?)`), which is exported for features.
- The shell renders no `Screen`; it *is* the full-screen frame. Lobbies, results and notices use `Screen`.

### 4.12 Results timing

- The feature shows `ResultsScreen` in the same frame the run ends, with `outcome` still `undefined`.
- "Dip again" (primary, bottom thumb zone) and "Back" are rendered immediately. A 250 ms tap guard swallows
  the taps of the thumb that was still playing; from 250 ms on they are live, which keeps retry inside the
  300 ms budget. `onRetry` must start a new run without navigation.
- The score counts up over 600 ms (tap anywhere to finish it). When `outcome` arrives, badges ("Personal
  best", "Raft best"), the previous-best delta and reward chips fade in one by one, 120 ms apart.
- Context blocks: daily → "Sealed until Jo dips or the day ends" or the reveal link; blind challenge → sealed
  shell and attempts line; chase answerer → "600 to go, 2 dips left" with "Call it" as a secondary button;
  closed → `ChallengeReveal` inline.
- Button rules: in a sealed context with no attempts left, the primary reads "Dip again, just for fun" (free
  run, new seed). `ChallengeButton` appears when `canChallenge`, the variant is a duel, the run was a free run
  and a partner exists; it passes the run as `first`.

### 4.13 Settle sweep, outbox and pruning

- **Sweep.** `ensureKit()` (called lazily by every hook and function) starts one sweeper per page. It runs:
  at start; 300 ms after any change in `arcade-kit.challenges`, `arcade-kit.sealed`, `arcade-kit.entries` or
  today's daily collection; after each `submitRun`; when `useConnection().online` rises; and at local
  midnight (`day.msUntilTomorrow()`). One run evaluates every open challenge (4.3.5), today and the two
  previous days of the daily (4.5.4), the together meter, the week wrap-up and the outcome outbox. Runs never
  overlap; a request during a run schedules exactly one more.
- **Prune.** At most once per device per day, delete up to 40 documents **created by me** (plus shared
  headers): challenge headers closed more than 30 days ago with their entries, sealed documents and challenge
  ghosts; sealed daily entries older than 30 days whose day document has `scores`; outcome ledger entries
  older than 30 days; feature-scoped sealed documents older than 60 days; bare day pins older than 30 days.
  Bests, rivalry, weeks, co-op records, comfort and both-dipped day documents are kept forever.

### 4.14 Launch rules

- Links: `challengeLink` is `link(gameId, '?challenge=<id>')`; `dailyLink` is `link(gameId, '?daily=<raftDay>')`.
  Features build `?mode=` and `?match=` links themselves with the same helper.
- `useArcadeLaunch` reads the query once per navigation. If several parameters are present the priority is
  `challenge`, `daily`, `match`, `mode`. No parameter is `{ kind: 'lobby' }`.
- `clear()` is `nav.go('/', { replace: true })`: it drops the parameters so the lobby shows and Back does not
  re-enter the run.
- On every evaluation of a challenge launch the hook passes the feature's `rulesVersion` to the sweep, which
  is what triggers the version rules of 4.3.5.
- Daily launch states:

| State | When | `LaunchNotice` card |
|---|---|---|
| `play` | `daily.canPlay` and the day's pick is this game | none: the feature starts the run with `daily.seed` |
| `done` | I have dipped that day | sealed line or the side-by-side result, plus "Dip again, just for fun" (`onFreeRun(daily.seed)`) |
| `other-game` | the day's pick is a different game | "Today's dip is over in Raftwright." + a button that opens `dailyLink` |
| `past` | `raftDay` is not today and I did not dip | "The 24th has washed away. Today's dip is waiting." + a button to today's dip |

---

## 5. Data model

All collections belong to the kit and only the kit writes them. `arcade-daily-dip` and platform-level widgets
read through the hooks, never through `db`. "CAS" means compare-and-set (`ifRev` or `db.update`).

```ts
// arcade-kit.bests / <gameId>.<variantId>.<memberId>          one writer: that member
interface BestDoc { score: number; at: number; comfort: ComfortLevel; seed: Seed; rulesVersion: number; runs: number;
  hold?: string; prev?: { score: number; at: number; comfort: ComfortLevel };        // see 4.2 step 4
  before?: { score: number; at: number; comfort: ComfortLevel }; until?: number; }   // not told to the partner yet
//   one optimistic batch per run: merge (only for a new best) plus inc 'runs'. One writer, so no CAS.

// arcade-kit.coopRecords / <gameId>.<docKey(key)>              shared
interface CoopRecordDoc { value: number; better: 'higher' | 'lower'; at: number; }
//   db.update (CAS) keeping the better value; offline: compare with the cache and db.set.

// arcade-kit.challenges / <id>   (id = newId())                shared header
interface ChallengeDoc {
  gameId: ArcadeGameId; variantId: string; seed: Seed; rulesVersion: number;
  style: ChallengeStyle; note?: string; expiresAt: number;     // createdBy / createdAt come from the Doc envelope
  status: ChallengeStatus; closeReason?: CloseReason; closedAt?: number;
  winner?: MemberId | 'tie'; scores?: Record<MemberId, number>;
  payout?: { shellsEach: number; pearls: number; xp: number };
  payDay?: string; pearl?: boolean;                             // Raft day of the reveal; did it bring that day's Pearl
  seen?: Record<MemberId, true>;
}
//   create: plain batch. status changes: CAS (reveal in an atomic batch with the counters). payout, seen: plain merge.

// arcade-kit.entries / <challengeId>.<memberId>                chase entries, one writer each, plain
interface ChaseEntryDoc { challengeId: string; score: number; durationMs: number; comfort: ComfortLevel;
  at: number; tries: number; called?: true; }

// arcade-kit.sealed / <sealKey>.<memberId>                     created with { sealed: sealKey }
type SealedDoc<T> = { v: T; at: number } | { void: true; at: number };
//   scopes: 'c.<challengeId>' -> ChallengeEntry;  'd.<raftDay>' -> ChallengeEntry & { gameId, variantId, seed, rulesVersion };
//   anything else belongs to the feature that chose the scope.

// arcade-kit.daily.<YYYY> / <raftDay>                          shared day document
interface DayDoc {
  gameId: ArcadeGameId; variantId: string; seed: Seed;         // the pin, written with ifRev: 0
  rulesVersion?: number; both?: boolean; pairScore?: number; split?: boolean; mixedRules?: boolean; revealedAt?: number;
  scores?: Record<MemberId, number>;
  kept?: Record<MemberId, { comfort: ComfortLevel; at: number; onDay?: boolean }>;   // for a replay after pruning
  seen?: Record<MemberId, true>;                                // who has opened the reveal; plain merge
}

// arcade-kit.weeks / <weekKey>.<memberId>  -> { knots: number }      db.inc only
// arcade-kit.weeks / <weekKey>.raft        -> { together: number }
// arcade-kit.rivalry / <gameId>.<memberId> -> { wins: number }      db.inc only
// arcade-kit.rivalry / <gameId>.raft       -> { ties: number; coop: number }
// arcade-kit.outcomes / <docKey(key)>      -> { gameId; kind; winner?; at }   created with ifRev: 0 (the idempotency ledger)
// arcade-kit.outcomes / pearl-<day>        -> { challengeId; at }   the duel that has that day's Pearl

// arcade-kit.comfort / <memberId>                              one writer, plain merge
interface ComfortDoc { levels: Partial<Record<ArcadeGameId, ComfortLevel>>; pings?: { beatBest?: boolean }; }

// arcade-kit.ghosts / best.<gameId>.<variantId>.<memberId>  and  ch.<challengeId>.<memberId>
type GhostDoc = GhostBlob & { at: number };                    // plain set, one writer each, at most about 11 KB

// arcade-kit.links / <gameId>.<variantId>                      shared, every write CAS (db.update)
interface LinkDoc {
  v: 1; epoch: string; bestOf: 1 | 3 | 5; phase: 'lobby' | 'round' | 'ended';
  ready: Record<MemberId, number>; versions: Record<MemberId, number>;
  round: number; seed: Seed; startAt: number;
  results: Record<MemberId, { score: number; survived: boolean; at: number }>;
  rounds: Array<{ winner: MemberId | 'tie' | null; void?: true; scores?: Record<MemberId, number> }>;
  winner?: MemberId | 'tie'; savedAt?: number; touchedAt: number;
  last?: { epoch: string; winner: MemberId | 'tie'; at: number };                    // how the series before ended
}

// arcade-kit.drafts / <docKey(context)>.<memberId>             created with { private: true }; tier "next"
interface DraftDoc { elapsedMs: number; blob: string; savedAt: number; }   // blob at most 8 KB
```

Privacy summary: **sealed** = `arcade-kit.sealed` (server-enforced until both sides exist); **private** =
`arcade-kit.drafts`; everything else is shared, with chase scores and ghosts hidden by the UI only (4.3.4, 4.7).

Ephemeral channel traffic: `arcade-kit.vs.<gameId>` (heartbeats, events, mini-views, bye). Nothing else.

Device-local (`@/core/prefs`): `arcade-kit.outbox` (pending outcomes), `arcade-kit.lastPrune` (day key),
`arcade-kit.handledEpochs` (last 20 series ids), and the shared switch `arcade.calmEffects` (section 9).

Document id budget: ids stay under 80 characters because `docKey` is at most 40 and member ids are short; the
build must assert this in development for every write.

---

## 6. Content needed

### 6.1 The catalog (the kit author writes this file; feature specs must match it)

**This table is the only source of `par` values.** They feed only the daily pair score (4.5.5): `floor` is a
gentle first run (tide 20), `target` a great one (tide 100), so an ordinary run should land near 50 to 70. No
feature, `arcade-daily-dip` included, keeps its own copy. The values marked † were corrected in the review from
the numbers in the game's own spec or from bot runs; `catalog.ts` must follow. Every value deserves one look after
real play: on a poorly tuned variant the couple sees the same band every time.

| Game | Icon | Genre | Variant | Unit, better | About | Daily | Duel | Ghost | Par floor → target |
|---|---|---|---|---|---|---|---|---|---|
| Tidestack | 🪵 | stacker | `sprint` | points, higher | 120 s | yes | yes | yes | 2000 → 12000 |
| | | | `endless` (title "Rising Tide") | points, higher | 240 s | no | yes | no | 3000 → 30000 |
| Sea Glass Voyage | ⛵ | swap-match | `tide15` | points, higher | 150 s | yes | yes | no | 1500 → 6000 † |
| Tug of Tides | 🌊 | swap-match duel | `same-tide` | points, higher | 120 s | no | yes | no | 1500 → 6000 † (unused: never a daily) |
| Raftwright | 🛶 | block-fitting | `deck20` | points, higher | 240 s † | yes | yes | no | 250 → 1100 † |
| | | | `endless` | points, higher | 420 s † | no | yes | no | 600 → 5000 |
| Urchin Hunt | 🌊 | sweeper | `solo10` (title "Quick Dip") | ms, lower | 120 s | yes | yes | no | 300000 → 75000 |
| Sand Sketches | 🏖️ | picture logic | `pattern10` | ms, lower | 240 s † | yes | yes | no | 480000 → 120000 † |
| Hold Paws | 🦦 | one-button swimmer | `drift` | meters, higher | 60 s | yes | yes | yes | 100 → 1500 |
| Tide Tables | 🔢 | sudoku | `quick6` | ms, lower | 180 s | yes | yes | no | 480000 → 120000 |
| | | | `full9` | ms, lower | 900 s | no | yes | no | 1800000 → 480000 |
| Tidepool Drop | 🌕 | drop-merge | `drops30` | points, higher | 120 s | yes | yes | no | 600 → 2600 † |
| | | | `endless` | points, higher | 420 s | no | yes | no | 500 → 6000 |
| Bubble Reef | 🫧 | bubble shooter | `shots` | moves, lower (`shot`, `shots`) | 180 s | yes | yes | no | 60 → 25 |
| Splash Duels | 💦 | micro-duels | `gauntlet3` | points, higher | 90 s | yes | yes | no | 900 → 2700 † |
| Glass Jars | 🫙 | sort puzzle | `pours` | moves, lower (`pour`, `pours`) | 150 s | yes | yes | no | 55 → 28 † |
| Clam Clatter | 🐚 | breaker | `launch15` | points, higher | 150 s | yes | yes | no | 1500 → 6000 † |
| | | | `endless` † (title "Endless") | rows, higher | 300 s | no | no | no | 10 → 45 |
| Pup Parade | 🐾 | snake | `classic` | points, higher | 120 s | yes | yes | no | 80 → 600 † |
| Cairn | 🪨 | stack and timing | `height` | stones, higher | 60 s | yes | yes | yes | 5 → 30 |
| Memory Mosaic | 🧩 | jigsaw | none | | | | | | |
| Pearl Volley | 🏓 | paddle duel | none | | | | | | |

Where the numbers came from: `tide15`, 300 seeds with the engine's bot: a random mover scores 1,500 to 2,900
(middle half), a careful one 3,000 to 4,900, the best single run 9,100; the old target of 15,000 was out of
reach. `classic` counted friends instead of points, which gave everybody 100. The rest follow the calibration
notes in the game specs. Still a guess: `drift` (a regular swimmer reaches about 200 m and a skilled one about
600 m, so 1500 may prove too far).

Titles and pitches come from the overview lineup (section 2 there), copied once into `catalog.ts`. `models`
per game come from the overview's table 2.1. A unit test asserts: 17 entries, unique ids, every id starts with
`arcade-`, variant ids unique per game, `floor` and `target` ordered consistently with `better`, at least one
daily variant among the priority-1 games.

### 6.2 Copy deck (`copy.ts`, about 70 strings; the builder writes the full set)

Tone: warm, short, a little witty, sea and otter vocabulary, credits both people, never names a loser. Strings
are functions of names and formatted scores. Use the words from the overview's section 8 and avoid its "words
we avoid" list. Originals to set the voice:

| Where | Example |
|---|---|
| Results, free run | "Washed ashore with 12,400." |
| Results, timed puzzle | "Tide's out. 1:42.3 on the clock." |
| Personal best | "New personal best. The otters are impressed." |
| Near miss | "So close: 300 off your best." |
| Reveal, viewer ahead | "You take the knot, 12,400 to 11,900. Same Shells for you both." |
| Reveal, partner ahead | "Jo takes the knot, 12,400 to 11,900. Same Shells for you both." |
| Reveal, tie | "Dead heat at 12,400. The rope stays put." |
| Reveal, tiny margin (under 2 percent) | "A whisker in it. Jo takes the knot by 40." |
| Sealed, waiting | "Sealed. Opens when Jo dips." |
| Sealed, their dip is in | "Jo's dip is in and sealed. Yours whenever you like." |
| Chase banner | "Chasing Mara's 12,400. Two dips left, 600 to go." |
| Chase caught | "Caught it! 12,650 beats 12,400." |
| Drift, nobody played | "This one drifted off before either of you dipped. No knot, no fuss." |
| Drift, one played | "Jo's 11,900 stands on its own. The challenge drifted and the rope stayed put." |
| Drift, version | "The tide changed since this was sent, so it drifted. Send a fresh one?" |
| Daily card | "Today's dip: Tidestack sprint, about 2 minutes." |
| Daily sealed | "Dipped. Sealed until Jo dips or the day ends." |
| Daily solo close | "You dipped solo on the 25th. The shoreline waits for two." |
| Holding your spot | "Holding Jo's spot. Their otter dozed off mid-swim." |
| Partner not around (live card) | "Jo isn't around right now. Send a nudge, or take a solo dip while you wait." |

Pair-score band lines (one each, plus two alternates the builder writes): ripple "A ripple today. You both
showed up, and that's the point."; swell "A nice swell."; wave "A proper wave. You two were close."; spring
tide "Spring tide! You two were in sync."

Challenge sheet explanations: blind "One dip each on the same seed. Scores stay sealed until you've both
played."; chase "Your score sets the pace. Jo gets three dips to catch it."

Play-model badges on mode cards: solo "Solo"; async-duel "Duel, your pace"; async-turns "Turns"; async-coop
"Together, your pace"; live-versus "Live duel"; live-coop "Live together"; same-phone "One phone".

Generic comfort blurbs (shown above the feature's own lever list): calm "More time, more help, softer
waves."; rolling "The way the game was tuned."; choppy "Faster and tighter, with fewer hints."

### 6.3 Kit how-to

`ArcadeLobby` appends two kit-written steps to every game's `howTo`: "Challenges" (the two styles, the
three-day drift, same Shells for both) and "Comfort levels" (what they are, that both partners' levels are
visible). About 40 words each.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards:** the table in 4.9. Nothing else pays.

**Notifications** (`notify.partner`, always `feature: gameId` so the badge lands on the game's tile):

| Event | Kind | Title example | Key | Cleared |
|---|---|---|---|---|
| Blind challenge received | `turn` | "Mara sent you a sealed Tidestack challenge" (body: the note, else "One dip each. Opens when you've both played.") | `ak:ch:<id>:turn` | when the recipient submits, or it closes |
| Chase pace set | `turn` | "Mara set a pace in Hold Paws: 1,240 m" (body "Three dips to catch it.") | `ak:ch:<id>:turn` | same |
| Challenge revealed | `info` | "Your Tidestack challenge is ready to open" | `ak:ch:<id>:rev` | when they watch the reveal |
| Daily revealed (second dip landed) | `info` | "Today's dip is ready to open" (body "You both dipped in Tidestack. The shells open when you are."); links to `/f/arcade-daily-dip/reveal/<raftDay>`, or to `dailyLink` when that module is not installed | `ak:dip:<raftDay>:rev` | when they open it (`markDailySeen`) |
| Passed your best | `info` | "Jo just passed your Tidestack best" | `ak:beat:<gameId>:<day>` | on open |

No notification for drifts, expiry warnings, day-end closes, rope changes or "your partner is waiting".
The "passed your best" ping is at most one per game per day and is skipped when the recipient's
`pings.beatBest` is `false` (a switch in every `ComfortPicker` sheet footer: "Tell me when Jo passes my best").

**Activity feed** (`activity.post`). `text` is a predicate, and **the platform writes its subject**: the poster's
name, or "You two" when `together` is true. So a `together` line must read correctly after "You two", for both
partners, and must not name either of them as the actor. Lines about a sealed contest carry **no scores and no
winner**: the partner may read the feed before opening the shells. `link` opens the reveal.
The platform feed is text-only, so the "result card in the feed" is this line plus a link to the screen that
renders `ResultCard`:

| Moment | Text example | `together` | Key |
|---|---|---|---|
| Challenge reveal (any result) | "finished a Tidestack duel. The shells are ready to open" | yes | `ak:feed:<gameId>:<day>` |
| New raft best | "set a new raft best in Tidestack sprint: 14,200" (never for a sealed run, 4.2 step 9) | no | same |
| Daily reveal | "both dipped in Tidestack. The shells are open" (posted under `arcade-daily-dip` when installed) | yes | `ak:dipfeed:<raftDay>` |
| Together meter full | "filled this week's together meter" | yes | `ak:week-full:<week>` |
| Week wrap-up | "wrapped up the week's Kelp Tug: Mara 5 knots, Jo 3, together meter 6" (links to `/f/arcade-daily-dip/tug` when installed; no other module posts the week) | yes | `ak:week:<week>` |

The shared routine key means at most one routine post per game per day. Feed lines never mention attempt
counts, durations or times of day.

**Stats.** Kit counters (authoritative for arcade UI): bests per variant, `runs` per variant, rivalry per
game, weekly rope, co-op records. Mirrored to platform stats so platform-wide pages work:
`stats.record(gameId, { result: 'done', vs: 'solo', mode: variantId, score, best })` per run, and
`{ result: 'win' | 'loss' | 'draw', vs: 'partner', mode: 'duel' | 'live' }` once per member per revealed
challenge or finished live series (each phone records its own side when it first shows the result). Outcomes
reported through `recordOutcome` are not mirrored (the Match kit already records them). Nothing time-of-day or
time-spent is stored where the partner can read it, apart from the timestamps the platform puts on every
document.

---

## 8. Juice and delight

- **Reveal ceremony** (`ChallengeReveal`, about 3.2 s, tap to skip to the end): both otters swim in from
  their sides (300 ms); two sealed clam shells wobble (400 ms, `sfx.play('tick')` twice); the shells open and
  both scores count up side by side for 1200 ms with a rising tick pitch, the leader's number pulsing; a knot
  ties itself on a small `KelpRope` and slides one mark toward the winner (500 ms, `sfx.play('place')`); the
  copy line appears; identical reward chips drop under **both** names at the same moment
  (`sfx.play('coin')`); the otters high-five (`haptics.success()`, `celebrate('shells')`, or
  `celebrate('pearls')` when a Pearl was granted). A tie makes the knot wobble in place and both otters shrug,
  then high-five anyway.
- **Drift notice:** a paper boat with the challenge's icon floats off to the right over 800 ms; no sound
  beyond a soft `sfx.play('whoosh')`; the copy from 6.2.
- **Sealing:** when a sealed entry is written the score on the results screen tucks into a clam that snaps
  shut (250 ms, `sfx.play('flip')`, `haptics.light()`).
- **Results:** count-up with `sfx.play('tick')` every 80 ms; personal best → `sfx.play('levelup')`,
  `celebrate('stars')`, the HUD otter cheers; raft best adds a small crown that drops onto the number.
- **Lobby:** mode cards rise in a 40 ms stagger; the partner's otter peeks over the "Live" cards when presence
  says they are in this game; the rope flag in the rivalry line flutters.
- **Synced start** (`LiveLobby`): both phones show the same 3-2-1 off the shared clock with `sfx.play('tick')`
  per beat and `haptics.medium()` on go, when both otters high-five.
- **Holding your spot:** the partner's otter curls up asleep on the mini-view with drifting "z" bubbles; on
  return it wakes with a stretch and `sfx.play('notify')`.
- **Kelp Tug:** the knot slides with a rope-creak (`sfx.tone` glide, 180 → 140 Hz, 200 ms); a full together
  meter glows `pearl-soft` and releases bubbles once.
- Every sound has a visible twin, and everything above collapses to a 150 ms fade with final values under
  reduced motion or calm effects.

---

## 9. Accessibility and settings

- **Controls:** all kit chrome is real buttons with labels; targets at least 44 px; visible focus; the pause
  button is first in tab order inside the shell; sheets trap focus and close on Escape.
- **Colour is never the only signal:** comfort levels carry glyph and word; the raft-best crown has a text
  label; winner and tie are stated in words; connection state in `PartnerPane` is dot plus icon plus an
  `aria-label` ("Jo: live", "Jo: away").
- **Screen readers:** score count-ups announce only the final value (`aria-live="polite"`); the reveal
  announces its copy line once; countdown numbers are `aria-live="assertive"`.
- **Reduced motion and calm effects:** `useReducedMotion()` or `arcade.calmEffects` removes count-ups, slides,
  staggers and celebrations (replaced by a fade); nothing in the kit flashes more than three times a second.
- **Text scale:** lobby, results and sheets reflow at 200 percent text; the HUD truncates labels before
  numbers and never wraps.
- **Timing:** no kit screen times out. The reveal waits to be opened; skipping it is always possible; the
  only clocks are live countdowns.
- **Sound and haptics:** only through `@/core/fx`; haptics never carry information.
- **Settings the kit owns:** comfort level per game (synced, visible to the partner); "tell me when my
  partner passes my best" (synced, default on); calm effects (a choice of this device, key `arcade.calmEffects` in
  `@/core/prefs`, shared with `arcade-board-kit`; the first time a device asks, it is seeded from the member's
  synced setting of the same name); sound and haptics shortcuts
  (device prefs) in the pause sheet.
- **Left-handed use:** the pause button mirrors to the top right when my setting `arcade.leftHanded` is on;
  features read the same setting for their own controls.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs arcade-kit` is clean; the committed `index.ts` exports every name in section 3,
   and a feature skeleton like 3.15 type-checks against it.
2. `availableGames()` returns only catalog entries whose feature manifest is registered and not `hidden`;
   with a single arcade feature installed, lobbies and the daily never mention another game.
3. `seedFrom` and `pickDaily` reproduce every vector in 4.5.2; a 3000-day property test finds no game on two
   consecutive days for 3, 6 and 14 candidates.
4. `compareScores`, `isBetter` and `formatScore` pass table tests for both directions and all six units,
   including equal scores, `1 pour` singular and `1:42.3`.
5. `encodeInputs` / `decodeInputs` round-trip the vector in 4.7, reject decreasing steps, and `toGhost`
   returns `undefined` just past 8192 bytes.
6. A finished free run shows `ResultsScreen` in the same frame; "Dip again" accepts a tap by 300 ms and
   starts a new run without navigation; rewards and badges appear afterwards without moving the buttons.
7. `submitRun` works with the network off: best, run count and `run.first-of-day` apply locally and reach
   the server on reconnect; submitting the same `runId` twice changes nothing the second time.
8. Backgrounding the tab during a run pauses it; returning shows the pause sheet and never resumes by
   itself; mute is reachable in two taps; pull-to-refresh, double-tap zoom and long-press menus do nothing
   inside `ArcadeShell`.
9. **Two phones, blind:** A finishes a run and sends a blind challenge with a note. B receives a "your turn"
   inbox item, opens it, and sees no score for A anywhere. B plays once. Within about a second both phones
   offer the reveal; both show the same two scores, the same winner and identical reward chips; the rope shows
   exactly one new knot (or one together point on a tie); rivalry moved by exactly one; B's inbox item is gone.
10. **Two phones, chase:** A sets a pace. B sees it in the banner, misses twice, and the banner counts
    3 → 2 → 1 dips left; A's phone shows only "Jo is chasing your score". B beats it on the third dip and the
    challenge reveals at once; alternatively B taps "Call it" after one dip and it settles with A ahead.
11. A challenge nobody answers shows `drifted` after `expiresAt` (test with an injected clock): no winner, no
    rope or rivalry change, no notification; the lone entry is visible to both; the personal best it set is
    kept.
12. A phone whose `RULES_VERSION` is newer than an open challenge's drifts it with the "tide changed" copy and
    a one-tap "send a fresh one"; a phone whose version is older shows the refresh card and writes nothing.
13. **Two phones, daily:** both `useDaily()` views show the same game, variant and seed. A dips: A sees
    "sealed", B sees "A has dipped" with no score. B dips: both reveal with the same pair score, one Pearl is
    granted once, the shoreline gains exactly one shell, the together meter gains one.
14. With an injected clock past midnight and only A having dipped, B's phone writes a void and both phones
    show A's lone result; no Pearl, no shoreline shell, no notification.
    Nothing about a sealed score is visible on the partner's phone before the reveal: not in the lobby's bests
    strip, the records wall, a ghost, the feed or a notification, even when the run set a new raft best.
15. `useSealedPair` on two phones: after only A's `put`, B reads `theirsIn: true`, `theirs: undefined`; after
    B's `put` both read both values; a second `put` throws `already-put`.
16. Comfort: A switches Tidestack to calm; B's lobby shows "Mara: Calm" within a second; A's next result and
    best carry the calm glyph; changing it inside a sealed run is locked.
17. `recordOutcome` called with the same `key` from both phones moves the rope and rivalry once; called
    offline it is applied after reconnect.
18. Not paired: lobby, solo run, results and bests work; `ChallengeButton` and live cards show the partner
    gate; nothing throws.
19. (Tier "next") **Two phones, live:** both tap ready, both see the same 3-2-1 and start within 100 ms of
    each other on the shared clock; an event sent by A fires exactly once on B, also after B's socket drops
    for 3 s; B's mini-view on A updates about three times a second; closing B's tab mid-round shows
    "Holding your spot" on A, the round is void, and no knot or loss is recorded anywhere.
20. Both themes, 360 px wide: no horizontal scroll in lobby, results, sheets or reveal; all kit copy passes a
    scan for the overview's avoided words.

---

## 11. Build notes

**Size:** L, about 2,900 lines excluding tests and copy. One owner.

**Step 0, before anything else (unblocks 18 feature builders):** commit `index.ts` with every type from
section 3 and stub implementations that compile and behave safely: catalog and score helpers real from the
start (they are tiny); hooks return empty or default values; `submitRun` resolves
`{ personalBest: false, raftBest: false, rewards: [], countedAs: 'free' }`; components render their children
or a plain `Screen`; `KIT_CAPS` all `false`. Flip each capability to `true` as its tier lands. Stubs are a
build-order device only: the kit is not done until section 10 passes.

**File breakdown** (pure logic has no SDK or React imports and takes time, ids and randomness as arguments):

| File | Contents | Lines |
|---|---|---|
| `index.ts` | the public surface only | 120 |
| `catalog.ts` | `ARCADE_GAMES`, lookups, registry filter | 230 |
| `logic/scores.ts` | compare, better, format | 90 |
| `logic/seeds.ts`, `logic/daily.ts` | seed helpers, `pickDaily`, pair score, bands | 150 |
| `logic/challenge.ts` | view derivation, `nextChallengeActions`, attempts | 220 |
| `logic/sealed.ts` | `docKey`, pair view from two documents | 70 |
| `logic/codec.ts` | varint codec, input log, cursor | 110 |
| `logic/rope.ts` | week view, captain, outcome batch builder | 90 |
| `logic/reliable.ts`, `logic/link.ts` | ack and resend queue; link reducer and status derivation | 260 |
| `store/kit.ts` | `ensureKit`, sweep scheduler, outbox, prune | 200 |
| `store/runs.ts`, `store/challenges.ts`, `store/daily.ts`, `store/outcomes.ts`, `store/rewards.ts` | the I/O for sections 4.2 to 4.9 | 520 |
| `hooks.ts` | every `use…` hook except the link | 240 |
| `link.ts` | `useVersusLink` | 220 |
| `launch.ts` | query parsing, `useArcadeLaunch` | 90 |
| `ui/Lobby.tsx`, `ui/Shell.tsx`, `ui/Hud.tsx`, `ui/Results.tsx` | chrome | 620 |
| `ui/Challenge.tsx` | button and sheet, banner, list, reveal, launch notice | 380 |
| `ui/Live.tsx` | live lobby, partner pane, series score, split screen, holding overlay | 260 |
| `ui/Small.tsx` | result card, comfort picker, ghost badge, rope, game icon | 240 |
| `copy.ts` | the copy deck | 150 |
| `testing/fakeDb.ts` | in-memory two-member `db` with revisions, compare-and-set, sealing and batches, for tests | 160 |
| `README.md`, `e2e.play.mjs` | API with examples; two-phone scenario | |

**Unit tests (required):**

- `seeds`: the vectors in 4.5.2; `dailySeed` differs per day, game and variant.
- `daily`: rotation table, G of 0, 1, 2 and 3+, the cycle-boundary swap, the yesterday guard, the 3000-day
  property; pair score vectors and band edges (39/40, 59/60, 79/80); `split` detection.
- `challenge`: every row of 4.3.5 as a table test: blind both in; chase beat, three tries, called; expiry with
  zero, one and two entries; version newer and older; withdraw allowed and refused; void written exactly when
  closed, blind and no own entry; `theirs` visibility for each role and style; `attemptsLeft`; caps.
- `scores`: both directions, ties, units, singular forms, hour rollover for `ms`.
- `codec`: round trip, empty, large codes, errors, the 8192-byte edge, cursor ordering with several events on
  one step.
- `rope`: knots, tie → together, captain cases, idempotent ledger (same key twice through `fakeDb`).
- `sealed`: `docKey` stability and length; pair view for the four presence combinations plus void.
- `reliable` and `link`: loss and duplication of messages, out-of-order delivery, resend after silence, round
  resolution (survivor beats score, score compare, tie), series end for best of 1, 3 and 5, void rounds not
  counted, status derivation.
- Store-level tests with `fakeDb` and two simulated members: the two-phone flows of checklist items 9 to 15,
  including both phones racing to settle (exactly one batch wins).

**Two-phone run:** the kit has no route. `e2e.play.mjs` drives the first installed arcade game (it prefers
`arcade-cairn`, then any) through checklist items 6, 9 and 13 using the kit's `data-testid`s
(`ak-retry`, `ak-challenge`, `ak-style-blind`, `ak-reveal`, `ak-dip-card`). If no arcade feature exists yet when
the kit is finished, say so in the README and rely on the `fakeDb` flows until one lands, then run it.

**Build order (v1 tiers):**

1. **Must-have:** catalog, scores, seeds, comfort, launch, `submitRun` with bests and rewards, sealed pairs,
   challenges (both styles, drift, version close, reveal), daily data, Kelp Tug and `recordOutcome`, lobby,
   shell, HUD, results, result card, challenge components, comfort picker, launch notice, rope.
2. **Next:** ghost codec and storage (`KIT_CAPS.ghosts`), run drafts (`KIT_CAPS.drafts`), `useVersusLink` and
   the five live components (`KIT_CAPS.versusLink`). Features must check the flag and hide ghost or live modes
   while it is `false`.
3. **Later (not v1):** gifted helper tokens (message-in-a-bottle undo and hint tokens); spectate-and-assist
   for live runs; replay highlight cards built from ghosts; live round checkpoints so a reload can rejoin
   instead of voiding; custom activity-feed cards if the platform adds them; code-drawn SVG game icons in place
   of emoji; "winner picks tomorrow's dip"; per-variant rope history.

**Platform questions, settled during the build:** the query string is read in `launch.ts` alone; `db.inc` creates
a missing document; a void written days later completes its pair; `seedFrom` and `randomSeed` come from
`@/core/gamekit`; `rewards.grant` returns the amounts after caps; the calm-effects key is the one in section 9.

**Risks:**

- *Double settlement.* Two phones settling at once is the classic bug here. The guard is that every counter
  increment rides in the same atomic batch as a compare-and-set or a must-not-exist ledger write. Do not
  "simplify" by incrementing separately.
- *Sealed semantics.* The void trick depends on the platform revealing a pair whenever both documents exist,
  whatever they contain. Prove it in the first hour with a two-phone test; the honour-system fallback (plain
  documents, the hook hides `theirs`) keeps the same public contract if needed.
- *Clock edges.* Midnight, time-zone gaps between partners and week boundaries are where the daily and rope
  go wrong. All such logic takes `now` and day keys as parameters and is tested with injected clocks.
- *Results latency.* `submitRun` must never be awaited before showing results; keep it off the render path.
- *Live link on real phones.* iOS may close the socket before `visibilitychange` fires. The 6 s silence rule
  and the durable link document cover it, but this needs a real two-phone check early (overview section 6).
- *Scope.* The must-have tier is the kit. If time runs short, ship tier 1 complete and correct with the
  capability flags `false`, and list tier 2 in the README; never ship a half-working link.
- *Leaks around the seal.* Any new surface that shows a best, a ghost or a score must go through `useBests` or
  `useGhost`, never through the documents.

## 12. Changes

Made in the review, after the kit was first built. The code has followed on all three points (`src/kits/arcade-kit/`):

1. `catalog.ts`: the values marked † in 6.1, the new Clam Clatter variant `endless`, and the title "Quick Dip" for
   Urchin Hunt's `solo10` (its spec's name; the build says "Ten-urchin pool").
2. `store/runs.ts`, `hooks.ts`: no feed post and no "passed your best" ping for a daily or blind run; `hold` and
   `prev` on the best document; `useBests` and `useGhost('partner-best')` respect them (4.2 steps 4 and 9).
   Today a sealed score that beats the raft best is announced to the partner in plain text.
3. `copy.ts`, `store/challenges.ts`, `store/daily.ts`, `store/outcomes.ts`: the feed lines of section 7. The built
   lines read "You two took the knot in a duel, 12,400 to 11,900" and "You two dipped the Daily Dip with Jo: pair
   score 78": wrong subject, and they give the result away.

Spec text brought in line with the build, no code change: names added in section 3; the usage example (it lost
chase retries and restarted a finished deep link); best writes, reward timing, payout and void rules; scopes as
stored; the together-meter key; device-local calm effects; the daily is today-only with no catch-up.

Requests noted for later: a blind-only option for `ChallengeButton` (Sand Sketches `pattern10`, where a chase gives
the picture away on the second try).

Later corrections, from the finished kit and its games' requests:

- Blind duels from a fresh best, `before` and `until`, the Pearl's claim, voids, a finished board in a live round, series
  settled later, launch days (3.4, 4.2 to 4.4, 4.10, 5).
- New and optional: `soloRuns` on `useVersusLink`, `subtitle` on `LiveLobby`, `unopened` on `DailyView`, `seen` on the day.
- `useShoreline` reads every year of the Raft. Urchin Hunt's icon and time, and "Rising Tide", in 6.1.
- `ArcadeShell`: the element `data-testid="ak-shell"` stands for "a game is on screen", and its HUD slot is marked
  `data-keep-clear`: overlays from outside the game stay off it.
