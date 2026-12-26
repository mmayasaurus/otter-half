# `table-core-kit` — Table Engine

| | |
|---|---|
| Kind | kit (headless: types, pure logic, stores and React hooks; no components, no route) |
| Size | L (about 2,700 lines with tests) |
| Priority | 1, critical path of the `table-*` domain |
| Domain kits it depends on | none |
| Platform it uses | `@/core/sdk`, `@/core/services`, `@/core/nav` (`link`), `@/core/match` (types and id helpers only, through one adapter file) |
| Code | `src/kits/table-core-kit/`, public entry `index.ts` |
| Collections it owns | `table-core-kit.index`, `.rules`, `.comfort`, `.results`, `.series`, `.solo-day`; it also writes `<game>.matches`, `<game>.turns` and `<game>.solo` on behalf of each game feature |
| Binding inputs | `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/table/_overview.md` (cited as **Overview §n**) |

Numbers are starting values. Where this spec adds to the API sketch in Overview §4.1, the addition is marked
**(added)** and listed again in section 11.6 so the shell, bot, board, cards, dice and hub specs can be
reconciled. Nothing in the sketch has been removed or renamed.

---

## 1. Summary and fantasy

The Table Engine is the part of the Driftwood Table nobody sees: the rules contract every game implements, the
match sessions that carry a move from one phone to the other, the dice and shuffles that come out the same on
both phones, and the bookkeeping that turns a finished game into a record, equal Shells and a line in the feed.

For the couple it is what makes a move feel like a small hello. You play at breakfast; your partner opens the
match at midnight and watches your otter's paw make that exact move, then replies. Nobody waits on a clock, a
slip can be taken back while it is still unseen, and after the game either of you can check that every roll was
fixed before anyone touched the dice.

For the 28 game builders it means a game is a pure rules file plus a view. Sync, undo, catch-up, hidden hands,
house rules, the Tide, rewards and tests all come from here.

---

## 2. Modes and two-player model

### 2.1 Session modes

| Mode | Hook | Who sits where | Storage | Network | v1 |
|---|---|---|---|---|---|
| `partner` | `useTableSession` | me vs my partner | match document `<game>.matches/{id}` (compare-and-set) + turn documents | every commit needs the server; reading works from cache | yes |
| `solo` | `useSoloSession` | me vs the Tide | one **private** document `<game>.solo/{memberId}.{slot}` | none; plain optimistic writes, fully offline | yes |
| `team` (Us vs the Tide) | `useTableSession` | the couple share one engine seat and alternate; the Tide has the other | as `partner` | as `partner`; the Tide's reply travels in the mover's commit | later |
| `tabletop` (one phone) | `useTabletopSession` | both partners on one device | memory + one device-local record | none | later |

Seats are stable for the life of the Raft: **seat 0 is always the first member of the Raft** (lowest
`joinedAt`, then lowest id) and seat 1 the second, in every match of every game. A partner keeps their pattern
and side of the table forever; who moves first is a separate per-match value (`firstSeat`). In solo the human
keeps their own seat and the Tide takes the other.

### 2.2 A partner match on two phones

Sam is seat 0, Robin is seat 1. The game is Four in a Row.

| Step | Sam's phone | Robin's phone | Documents |
|---|---|---|---|
| 1. Sam starts a match | New-match sheet, then the board. `myTurn` is true if Sam moves first. | Inbox: "Your turn in Four in a Row" only if Robin moves first; otherwise nothing yet. | Batch with create-if-absent: match doc + index doc. |
| 2. Sam plays column 4 | The disc drops at once (optimistic), a spinner dot on the turn bar until the server confirms (typically under 300 ms). `canUndo` is `'free'`. (A move that reveals something waits for the server instead: 4.5 step 8.) | Inbox item "Your turn in Four in a Row · Sam made a move." | Batch with `ifRev`: match doc (commit 1, `back` snapshot, `lastRun`), turn doc `…​.0001`, index doc. |
| 3. Sam changes their mind before Robin looks | Taps Undo: the disc lifts out. Plays column 3 instead. | The inbox item is removed, then re-sent. Robin never learns about column 4. | Undo batch: match doc restored from `back`, turn doc 1 deleted. New commit is number 2 (numbers are never reused). |
| 4. Robin opens the match that evening | Nothing changes yet. | `catchUp` holds Sam's events; the shell replays them (Sam's otter drops the disc). The shell calls `markSeen()`. | Merge write `table.seen.<robin> = 2`. |
| 5. Sam looks again | `canUndo` is now `'ask'`. | | |
| 6. Robin replies | Inbox: "Your turn". | Disc drops, `canUndo: 'free'`. | Commit 3. |
| 7. Both are in the match | `partnerHere` true. Sam's move commits instantly; a 3-second undo chip (`canUndo: 'live'`). | The move animates as it arrives (`catchUp.live` true, no interstitial). The seen marker is written 3.5 s after the commit, which is what keeps Sam's chip valid. | Same documents; optional ghost messages on channel `table-core-kit.live.<matchId>`. |
| 8. Robin connects four | Result: "This one goes to Robin." Sam's phone settles Sam's Shells. | Result card. Robin's phone settles Robin's Shells and posts the feed line. | Final batch also creates `table-core-kit.results/{matchId}` (create-if-absent, so exactly one record). |

### 2.3 When the partner is away

- **Their turn, they are offline.** Nothing blocks. The match shows "Robin's go"; you can undo your last commit
  while it is unseen, shelve the match, start another match of any game, or play the Tide in solo.
- **Your turn, you are offline.** The cached match opens and Catch-up plays (the seen marker is queued and
  delivered later). `session.online` is false and `play()` returns `{ ok: false, reason: 'offline' }` without
  touching anything; the shell keeps your move as a local proposal and says so. Solo practice works fully.
- **A simultaneous phase** (`toMove === 'both'`: fleet placement, crib discards). Each seat commits its own
  part whenever it likes. If both commit in the same second, one write wins and the other phone re-reads and
  retries automatically (section 4.5); nothing is lost and neither partner sees an error.
- **Hidden information while alone.** The full state is in the shared match document behind a mask
  (section 4.3), so a shot, a draw from the stock or a guess resolves at once on the mover's phone.
- **The Tide never waits for anyone.** In solo the reply is computed on the device. In team mode it is
  computed on the mover's phone and committed in the same batch as their move.
- **No clocks.** A match never times out. After 14 quiet days the index entry is flagged `quiet` so the hub can
  show its single "Still fancy this one?" card. No notification is sent for it.
- **Not paired yet** (`usePartner()` is null). `createTableMatch` in `partner` or `team` mode rejects with
  `reason: 'unpaired'`. Solo works.

---

## 3. Public API

Everything below is exported from `@/kits/table-core-kit`. Pure parts (types, seeds, sealing, the commit
machine, results maths, test helpers) import nothing from React or the SDK, so rules files, tests and bot
workers can import them freely.

### 3.1 Seats, outcomes, events

```ts
import type { OtterLook } from '@/core/sdk';
export type MemberId = string; export type ModuleId = string; export type ServerTime = number;   // epoch ms from now()

export type Seat = 0 | 1;
export const otherSeat = (s: Seat): Seat => (s === 0 ? 1 : 0);
export type ToMove = Seat | 'both' | null;

export type Outcome =
  | { kind: 'win'; winner: Seat; reason: string; margin?: number; value?: number }   // value: gammon 2, skunk 2 ...
  | { kind: 'draw'; reason: string }
  | { kind: 'together'; reason: string; tier: 0 | 1 | 2 | 3; score?: number };       // (added) duet presets; 0 = target missed, 3 = top tier

export interface TableEvent {
  t: string;                 // event type, e.g. 'drop', 'flip', 'roll', 'draw'
  seat?: Seat;               // whose action it was
  secret?: unknown;          // (added) visible only to `seat`; core strips it for everyone else (section 4.1 rule 9)
  [k: string]: unknown;
}
export interface Applied<S, E> { state: S; events: E[] }
export class IllegalMoveError extends Error { reason: string; constructor(reason: string) }   // reason is a friendly sentence
export const HIDDEN = -1;                               // stands in for a hidden card, die or cell inside a view
export type Sealed<T> = { $sealed: string };            // T is a phantom type
export function isSealed(x: unknown): x is Sealed<unknown>;
export function seal<T>(value: T, key: string): Sealed<T>;
export function unseal<T>(box: Sealed<T>, key: string): T;
```

### 3.2 Seeded randomness

```ts
export interface SeedCursor { seed: string; n: number }                               // JSON; lives inside game state
export function newSeed(matchId: string): string;                                     // 21 chars of [0-9a-z]
export function seedWords(seed: string): [string, string, string, string];            // "kelp · lantern · pebble · gull"
export function fork(cur: SeedCursor, label: string): SeedCursor;                     // { seed: cur.seed + '/' + label, n: 0 }
export function nextInts(cur: SeedCursor, count: number, maxExclusive: number): [number[], SeedCursor];
export function nextInt(cur: SeedCursor, maxExclusive: number): [number, SeedCursor]; // (added) convenience
export function shuffled<T>(cur: SeedCursor, items: readonly T[]): [T[], SeedCursor];
```

### 3.3 The contract every game implements

```ts
export interface HeadStart { forSeat: Seat; optionId: string }
export interface SetupContext { firstSeat: Seat; headStart?: HeadStart }

export interface TableGame<S, M, E extends TableEvent = TableEvent, O = Record<string, unknown>> {
  id: ModuleId;                                         // 'table-reversi'
  version: number;                                      // bump whenever S, M or the meaning of a rule changes
  setup(rules: O, seed: SeedCursor, ctx: SetupContext): S;
  toMove(s: S): ToMove;
  legalMoves(s: S, seat: Seat): M[];
  apply(s: S, m: M, seat: Seat): Applied<S, E>;         // pure; throws IllegalMoveError
  outcome(s: S): Outcome | null;
  scores?(s: S): [number, number];                      // public running score by seat
  viewFor?(s: S, seat: Seat | 'spectator'): S;          // present exactly in hidden-information games
  eventFor?(e: E, viewer: Seat | 'spectator'): E | null;   // (added) custom event masking; default strips `secret`
  reveals?(s: S, m: M): boolean;                        // judged on the state BEFORE the move
  forced?(s: S, seat: Seat): M | null;                  // the single compulsory move, if there is exactly one
  explainIllegal?(s: S, attempt: unknown, seat: Seat): string | null;
  describe(e: E, names: [string, string]): string;      // one line for the log and screen readers
  encode?(m: M): string; decode?(t: string): M;         // compact history; JSON.stringify / JSON.parse by default
}
```

### 3.4 Creating and listing matches

```ts
export type TableMode = 'partner' | 'team' | 'solo' | 'tabletop';
export type BotLevel = 'ripple' | 'swell' | 'surge';
export const TABLE_CAPS: Readonly<{                     // (added) what this build of the kit can do; the shell hides the rest
  partner: boolean; solo: boolean; team: boolean; tabletop: boolean;
  notes: boolean; reactions: boolean; headStart: boolean; ghost: boolean;
  oops: boolean; series: boolean; verify: boolean }>;

export interface NewMatchOptions<O> {
  mode: TableMode; rules: O; rulesName?: string; presetId?: string;
  first?: Seat | 'loser-starts' | 'random';             // default 'loser-starts'; random when there is no earlier result
  botLevel?: BotLevel; headStart?: HeadStart; stake?: string;
  seriesId?: string; tags?: Record<string, string>;
}
export class TableError extends Error { reason: 'unpaired' | 'offline' | 'unavailable' | 'setup' | 'conflict'; }
export function createTableMatch<O>(game: TableGame<any, any, any, O>, o: NewMatchOptions<O>): Promise<{ matchId: string }>;
export function matchLink(game: ModuleId, matchId: string): string;                   // (added) link(game, `?m=${matchId}`)

export interface MatchSummary {                         // (added) one row for lobbies and the hub
  matchId: string; game: ModuleId; mode: 'partner' | 'team';
  status: 'active' | 'finished' | 'called-off'; shelvedBy?: MemberId;
  myTurn: boolean; awaiting: MemberId[];                // who can act now
  scores?: [number, number]; outcome?: Outcome;
  rulesName?: string; presetId?: string; stake?: string; seriesId?: string; tags: Record<string, string>;
  startedAt: ServerTime; movedAt: ServerTime; finishedAt?: ServerTime;
  quiet: boolean;                                       // active, not shelved, nothing for 14 days
}
export function useTableMatches(filter?: { game?: ModuleId; status?: MatchSummary['status'] }): { matches: MatchSummary[]; loading: boolean };
export function keepMatch(matchId: string): Promise<void>;                            // (added) "Keep it" on the quiet card; resets the 14 days
```

`useTableMatches` sorts: my turn first, then active by `movedAt` descending, then shelved, then finished by
`finishedAt` descending. It reads only `table-core-kit.index`, so the hub lists every game from one collection.

### 3.5 Sessions

```ts
export interface SeatInfo { seat: Seat; who: MemberId | 'tide' | 'us'; name: string; color: string; otter: OtterLook | null; isMe: boolean }
export type ReactionId = 'heart' | 'wow' | 'laugh' | 'clap' | 'ouch' | 'think' | 'cheeky' | 'otter';
export const REACTIONS: readonly { id: ReactionId; emoji: string; label: string }[];
export interface TurnRecord<M, E> { n: number; seat: Seat; by: MemberId | 'tide'; move: M; events: E[]; at: ServerTime;
                                    auto?: boolean; note?: string; reactions?: Record<MemberId, ReactionId> }
export type BotChooser<S, M> = (view: S, seat: Seat, level: BotLevel, seed: string) => Promise<M>;
export interface Feat { id: string; line: string; seat?: Seat; feed: boolean }          // "Shut the box!", "Five of a kind"

export type PlayResult<E> =
  | { ok: true; commitNo: number; events: E[]; finished: boolean }
  | { ok: false; reason: 'stale' | 'illegal' | 'offline' | 'not-your-turn' | 'shelved' | 'over' | 'busy'; message: string };

export interface TableSession<S, M, E> {
  phase: 'loading' | 'active' | 'over' | 'shelved' | 'missing' | 'error';
  errorKind?: 'version' | 'corrupt' | 'engine';                                       // (added) set when phase is 'error'
  matchId: string; game: ModuleId; mode: TableMode;
  rules: unknown; rulesName?: string; presetId?: string; stake?: string; headStart?: HeadStart; botLevel?: BotLevel;
  tags: Record<string, string>;
  seats: [SeatInfo, SeatInfo];
  me: Seat;                                             // team: the couple's seat; tabletop: the seat acting now
  view: S;                                              // already viewFor(me); includes my move while it is in flight, unless it reveals (4.5 step 8)
  toMove: ToMove; myTurn: boolean; legal: M[];          // legal is [] unless myTurn
  commitNo: number; scores?: [number, number];
  outcome: Outcome | null; calledOff: boolean;          // calledOff: ended below the commit floor, no result
  online: boolean; busy: boolean;                       // busy: one of my writes is in flight

  catchUp: { key: string; seat: Seat; by: MemberId | 'tide'; events: E[]; lines: string[]; note?: string;
             live: boolean; truncated: boolean } | null;
  markSeen(): void;
  justPlayed: { key: string; by: 'me' | 'tide' | 'auto'; events: E[] } | null;        // (added) animate once per key

  play(m: M, extra?: { note?: string }): Promise<PlayResult<E>>;
  canUndo: 'free' | 'live' | 'ask' | 'no'; undo(): Promise<boolean>;
  asking: { kind: 'takeback' | 'draw'; mine: boolean } | null;                         // (added) the open request, if any
  askTakeback(): Promise<void>; answerTakeback(grant: boolean): Promise<void>;
  canOfferDraw: boolean; offerDraw(): Promise<void>; answerDraw(accept: boolean): Promise<void>;
  resign(): Promise<void>; shelve(): Promise<void>; unshelve(): Promise<void>;
  react(commitNo: number, r: ReactionId | null): Promise<void>;
  history(): Promise<TurnRecord<M, E>[]>; stateAt(commitNo: number): Promise<S>;      // both already masked for me
  describe(e: E): string;                                                             // (added) game.describe with seat names bound
  partnerHere: boolean; ghost: M | null; sendGhost(m: M | null): void;
  notice: { key: string; kind: 'retracted' | 'forced' | 'stale' | 'offline' | 'declined' | 'granted' | 'shelved'; text: string } | null;
  dismissNotice(): void;                                                              // (added)
  fair: FairSeal;
  rematch(o?: Partial<NewMatchOptions<unknown>>): Promise<{ matchId: string }>;
}
export interface FairSeal { words: string[]; verify(): Promise<{ ok: boolean; commitsChecked: number; firstBad?: number }>;
                            finalState?: unknown }      // finalState: the unmasked state, only once the match is over

export interface SessionOptions<S, M, E> {
  bot?: BotChooser<S, M>;                                                             // needed for team mode
  feats?(final: S, turns: TurnRecord<M, E>[]): Feat[];                                // (added) the shell passes def.feats
}
export function useTableSession<S, M, E extends TableEvent>(
  game: TableGame<S, M, E, any>, matchId: string, opts?: SessionOptions<S, M, E>): TableSession<S, M, E>;
export function useSoloSession<S, M, E extends TableEvent>(
  game: TableGame<S, M, E, any>, slot: string, opts: SessionOptions<S, M, E> & { bot: BotChooser<S, M> }):
  TableSession<S, M, E> & { restart(o: NewMatchOptions<unknown>): void; empty: boolean };
export function useTabletopSession<S, M, E extends TableEvent>(game: TableGame<S, M, E, any>, o: NewMatchOptions<unknown>): TableSession<S, M, E>;
```

### 3.6 Our Rules, presets, Head Start, comfort

```ts
export type RuleSpec<O> =
  | { key: keyof O & string; kind: 'toggle'; label: string; help: string; default: boolean }
  | { key: keyof O & string; kind: 'choice'; label: string; help: string; default: string | number;
      options: { value: string | number; label: string }[] };
export interface RulePreset<O> { id: string; title: string; blurb: string; kind: 'classic' | 'quick' | 'twist'; rules: Partial<O> }
export interface HeadStartOption<O> { id: string; label: string; apply(rules: O): Partial<O> }
export function defaultRules<O>(specs: RuleSpec<O>[]): O;
export function normalizeRules<O>(specs: RuleSpec<O>[], raw: unknown): O;             // (added) unknown keys dropped, bad values → default
export function applyPreset<O>(specs: RuleSpec<O>[], preset: RulePreset<O>): O;       // (added) defaults + preset.rules
export function matchPreset<O>(specs: RuleSpec<O>[], presets: RulePreset<O>[], rules: O): string | undefined;   // (added) id of the preset these rules equal
export function ruleChips<O>(specs: RuleSpec<O>[], rules: O): string[];               // labels of non-default choices
export function useOurRules<O>(game: ModuleId, specs: RuleSpec<O>[]):
  { rules: O; name?: string; presetId?: string; saved: boolean; save(r: O, name?: string, presetId?: string): Promise<void> };

export interface Comfort {
  confirm: 'auto' | 'always' | 'never'; drag: boolean; speed: 0.5 | 1 | 2 | 'off';
  autoForced: boolean; learnerHints: 'auto' | 'on' | 'off'; leftHanded: boolean;
  pieceStyle: string; boardTheme: string; fourColourSuits: boolean; largeIndex: boolean; cardBack: string; diceSkin: string;
}
export const DEFAULT_COMFORT: Comfort;
export function useComfort(): [Comfort, (patch: Partial<Comfort>) => void];
export function useLearnerHints(game: ModuleId): boolean;                             // (added) resolves 'auto' (section 4.17)
export function confirmPolicy(i: { live: boolean; cellPx?: number; reveals: boolean; multiStep: boolean; comfort: Comfort }):
  'instant' | 'instant-undo' | 'preview' | 'explicit';
```

### 3.7 Catalog, results, series

```ts
export interface CatalogEntry {
  id: ModuleId; title: string; blurb: string;
  family: 'board' | 'hands' | 'dice'; flavour: 'skill' | 'luck' | 'mix' | 'bluff' | 'reflex';
  minutes: [number, number]; asyncFit: 'A' | 'B' | 'C' | 'live';
  weight: 1 | 2 | 3; minCommitsEach: number;
  modes: TableMode[]; hidden: boolean;
  presets: { id: string; title: string; kind: 'classic' | 'quick' | 'twist';           // only presets the game ships
             weight?: 1 | 2 | 3; minCommitsEach?: number; blurb?: string }[];           // (added) override the row for this preset
  best?: 'high' | 'low';                                // (added) which score is better; default 'high'
}
export const TABLE_CATALOG: readonly CatalogEntry[];                                  // 28 entries, section 6.1
export function catalogEntry(id: ModuleId): CatalogEntry;                             // throws for an unknown id
export function availableModes(id: ModuleId): TableMode[];                            // (added) entry.modes ∩ TABLE_CAPS
export function payFor(id: ModuleId, presetId?: string): { weight: 1 | 2 | 3; minCommitsEach: number };   // (added) preset, else row

export interface ResultRecord {
  matchId: string; game: ModuleId; mode: 'partner' | 'team'; finishedAt: ServerTime;
  outcome: Outcome; seats: [MemberId | 'tide', MemberId | 'tide']; firstSeat: Seat;
  scores?: [number, number]; commits: number; presetId?: string; rulesName?: string;
  headStart?: HeadStart; feats: string[]; tags: Record<string, string>;
  rewarded: boolean;                                    // true when the commit floor was met; fixed when the record is written
  weight: 1 | 2 | 3; stake?: string; seriesId?: string; // (added)
  called?: boolean;                                     // (added) ended by "Call it" (never posted to the feed)
  passport?: boolean;                                   // (added) first rewarded partner result of this game
  featLines?: string[]; featsDone?: boolean;            // (added) lines of feed-worthy feats; set by the finishing phone
  settled?: Record<MemberId, ServerTime>;               // (added) each member's phone marks its own payout done
  botLevel?: BotLevel;                                  // (added) team matches
  live?: true;                                          // (added) written by recordLiveResult: no moves and no first seat
}
/** (added) Lowest or highest score by the row's `best`; versus results that were rewarded, not called, without a head start. */
export function personalBest(results: ResultRecord[], o: { game: ModuleId; member: MemberId; presetId?: string }): number | null;
/** (added) For live games that do not run on a table session (Speed). Section 4.18. */
export function recordLiveResult(r: {
  matchId: string; game: ModuleId; finishedAt: ServerTime; winner: MemberId | null; scores: Record<MemberId, number>;
  presetId?: string; tags?: Record<string, string>; stake?: string; feats?: Feat[] }): Promise<'recorded' | 'already'>;
export function recordPractice(r: { game: ModuleId; key: string; result: 'win' | 'loss' | 'draw'; level: BotLevel }): Promise<void>;
export function useResults(filter?: { game?: ModuleId; tag?: [string, string]; limit?: number }): ResultRecord[];   // newest first
export function headToHead(results: ResultRecord[], members?: [MemberId, MemberId]): {
  played: number; wins: Record<MemberId, number>; draws: number;
  form: (MemberId | 'draw')[];                          // newest first, at most 10
  byFirstSeat: [number, number];                        // wins by whoever moved first, wins by whoever moved second
  headStart: { played: number; wins: Record<MemberId, number>; draws: number };       // (added) counted apart
  lopsided?: MemberId };                                // the partner who is running away with it (section 4.19)
export interface Series { id: string; game: ModuleId | 'mixed'; bestOf: 3 | 5 | 7; score: Record<MemberId, number>;
                          matchIds: string[]; winner?: MemberId }
export function startSeries(game: ModuleId | 'mixed', bestOf: 3 | 5 | 7): Promise<Series>;
export function useSeries(id: string | undefined): Series | null;

export interface LuckReport { headline: string; lines: { label: string; values: [string, string]; expected?: string }[] }
export interface BreakdownLine { label: string; values: [number | string, number | string]; cards?: number[] }
```

### 3.8 Test helpers

```ts
export function fuzzSelfPlay<S, M>(game: TableGame<S, M, any, any>, o: {
  games: number; rules: unknown; seed: string; maxCommits: number; firstSeat?: Seat; headStart?: HeadStart;
  invariant?(s: S): void }): { finished: number; longest: number; wins: [number, number]; draws: number; together: number };
export function replay<S, M>(game: TableGame<S, M, any, any>, rules: unknown, seed: string, first: Seat,
  moves: (M | { seat: Seat; move: M })[], headStart?: HeadStart): S;
```

### 3.9 Usage examples

A complete tiny engine (an original one-roll duel used only as the kit's own test fixture, `fixtures/highRoll.ts`):

```ts
type S = { cur: SeedCursor; first: Seat; rolls: [number | null, number | null] };
type M = { t: 'roll' };
type E = { t: 'roll'; seat: Seat; value: number } | { t: 'tie' };

export const highRoll: TableGame<S, M, E, { sides: number }> = {
  id: 'table-fixture-high-roll', version: 1,
  setup: (_rules, seed, ctx) => ({ cur: seed, first: ctx.firstSeat, rolls: [null, null] }),
  toMove: (s) => (s.rolls[s.first] === null ? s.first : s.rolls[otherSeat(s.first)] === null ? otherSeat(s.first) : null),
  legalMoves: (s, seat) => (highRoll.toMove(s) === seat ? [{ t: 'roll' }] : []),
  apply(s, _m, seat) {
    if (highRoll.toMove(s) !== seat) throw new IllegalMoveError('Hold on — it is not your roll yet.');
    const [[v], cur] = nextInts(s.cur, 1, 6);
    const rolls: S['rolls'] = [s.rolls[0], s.rolls[1]]; rolls[seat] = v + 1;
    const events: E[] = [{ t: 'roll', seat, value: v + 1 }];
    if (rolls[0] !== null && rolls[0] === rolls[1]) { events.push({ t: 'tie' }); return { state: { ...s, cur, rolls: [null, null] }, events }; }
    return { state: { ...s, cur, rolls }, events };
  },
  outcome: (s) => (s.rolls[0] === null || s.rolls[1] === null ? null
    : { kind: 'win', winner: s.rolls[0] > s.rolls[1] ? 0 : 1, reason: 'higher roll', margin: Math.abs(s.rolls[0] - s.rolls[1]) }),
  reveals: () => true,                                   // a roll shows new information: never undoable
  forced: (s, seat) => (highRoll.toMove(s) === seat ? { t: 'roll' } : null),
  describe: (e, names) => (e.t === 'roll' ? `${names[e.seat]} rolls a ${e.value}.` : 'Same number — roll again.'),
  encode: () => 'r', decode: () => ({ t: 'roll' }),
};
```

A hidden draw uses the `secret` convention, so the mover sees the card and the partner sees a card back:

```ts
events.push({ t: 'draw', seat, from: 'stock', secret: { card } });   // partner receives { t: 'draw', seat, from: 'stock' }
```

Inside a game route (normally done by `TableGameScreen` in the shell kit):

```tsx
const session = useTableSession(game, matchId, { feats: def.feats });
if (session.phase === 'loading') return <Skeleton />;
// session.view is masked for me; session.catchUp?.events and session.justPlayed?.events are what to animate
const onColumn = async (col: number) => {
  const r = await session.play({ col });
  if (!r.ok && r.reason !== 'stale') toast(r.message);   // 'stale': the board already shows the newer position
};
```

Starting matches and practice:

```ts
const { rules, name } = useOurRules('table-reversi', def.ruleSpecs);
const { matchId } = await createTableMatch(def.game, { mode: 'partner', rules, rulesName: name, stake: 'loser makes tea' });
nav.go(`?m=${matchId}`, { replace: true });

const solo = useSoloSession(def.game, 'a', { bot: handle.choose });
if (solo.empty) solo.restart({ mode: 'solo', rules, botLevel: 'ripple' });
```

Tests in a game module:

```ts
it('plays 300 random games to the end', () => {
  const r = fuzzSelfPlay(game, { games: 300, rules: defaultRules(def.ruleSpecs), seed: 'fuzz-1', maxCommits: 400 });
  expect(r.finished).toBe(300);
});
it('golden position', () => {
  const s = replay(game, rules, 'golden-1', 0, ['d3', 'c3', 'c4'].map(game.decode!));
  expect(game.scores!(s)).toEqual([4, 3]);
});
```

---

## 4. Rules and mechanics

### 4.1 Contract laws (what every `TableGame` must obey; `fuzzSelfPlay` checks the ones marked ✓)

1. **Pure and JSON-only.** ✓ `setup`, `apply` and every query are pure functions. State, moves and events
   contain only JSON values (no `undefined`, `NaN`, `Date`, `Map`, class instances). `apply` never changes its
   input. A state should stay under 16 KB of JSON; 40 KB is a hard limit (core throws in development above it).
2. **Deterministic.** ✓ The same `(rules, seed, firstSeat, headStart, moves)` gives the same state on every
   device. No `Math.random`, no clock, no locale-dependent sort, integer arithmetic for scores.
3. **All randomness comes from the `SeedCursor`** handed to `setup`, kept inside the state and advanced with
   `nextInts` / `shuffled`. Whenever two seats can act in either order (a `'both'` phase), each seat draws from
   its own `fork(cur, 'seat' + seat)` stream so the order of commits cannot change anyone's numbers.
4. **Turn order.** ✓ `toMove(s) === null` exactly when `outcome(s) !== null`. `legalMoves(s, seat)` is empty
   when `seat` may not act and non-empty when it may. A seat with nothing to do must not be "to move": either
   `apply` skips it, or the game offers an explicit pass move and returns it from `forced`.
5. **`'both'`** is returned only while both seats still have something to do in a simultaneous phase. When one
   seat has finished its part, `toMove` returns the other seat. Moves in a `'both'` phase must not depend on
   what the other seat has done in that phase.
6. **Illegal moves throw** ✓ `IllegalMoveError(reason)`; `reason` is a friendly sentence in the domain voice
   ("Captures are a must here — this one has to jump."). `explainIllegal` receives whatever the view attempted
   (a cell, a card) and returns the same kind of sentence, or null.
7. **`reveals(s, m)`** is true when the move makes anything visible to anybody that was hidden before, or when
   its result depends on hidden state or the seed: a roll, a draw, a flip, a shot, a call, a guess scored
   against a secret. Such moves can never be undone. Omit the method when no move ever reveals.
8. **`viewFor(s, viewer)`** ✓ returns a state of the same shape in which everything the viewer may not see is
   `HIDDEN` or absent (counts stay). It is idempotent, `viewFor(s, 'spectator')` hides every private thing, and
   once `outcome(s)` is non-null it may show everything. The cursor's `seed` is not treated as hidden.
9. **Events** are one animation and log unit each, in order. An event's private payload goes in `secret` and
   belongs to `event.seat`. Core hands an event to a viewer as `eventFor(e, viewer)` when the game defines it
   (null drops the event); otherwise, in a game that has `viewFor`, core deletes `secret` unless
   `viewer === e.seat`. `describe` is always called with the already masked event and must return a non-empty
   line ✓ for every event, written with the two names, never "black"/"white" alone.
10. **`forced(s, seat)`** ✓ returns a move only when the seat is to move and has exactly one legal option that
    involves no choice (a pass, a compulsory single capture, "go"). It must be a member of `legalMoves`.
11. **`encode` / `decode`** ✓ round-trip (`decode(encode(m))` deep-equals `m`), and encoded moves are short
    (aim for under 24 characters; hard limit 200).
12. **It ends.** ✓ Every game reaches an outcome within a bound the game states in its tests (`maxCommits`).
13. **`version`** is stored in each match. A match whose stored version differs from the installed game opens
    in `phase: 'error', errorKind: 'version'` (section 4.23).

### 4.2 Seed streams (`seed.ts`, no imports)

The stream is specified exactly, because Fair Shake replays depend on it for years. It is self-contained on
purpose (see 11.6); the Game kit's `rng` is not used for game randomness.

```
fmix32(x):  x ^= x >>> 16;  x = imul(x, 0x85ebca6b);  x ^= x >>> 13;  x = imul(x, 0xc2b2ae35);  x ^= x >>> 16;  return x >>> 0
hash32(t):  h = 0x811c9dc5;  for each UTF-16 code unit c of t:  h = imul(h ^ (c & 0xff), 0x01000193);  h = imul(h ^ (c >>> 8), 0x01000193)
            return fmix32(h)
u32(seed, n) = fmix32( fmix32( (hash32(seed) + imul(n + 1, 0x9e3779b9)) | 0 ) ^ hash32('~' + seed) )        // 0 ≤ n < 2^31
```

- `nextInts(cur, count, max)`: `max` is an integer from 1 to 2^31, `count` an integer ≥ 0 (throw `RangeError`
  otherwise). Let `limit = 2^32 − (2^32 mod max)`. Starting at `n = cur.n`, take `v = u32(cur.seed, n)` and
  increase `n`; if `v < limit` output `v mod max`, else discard it. Stop after `count` outputs. Return the
  outputs and `{ seed: cur.seed, n }`. A die is `nextInts(cur, 1, 6)[0][0] + 1`.
- `shuffled(cur, items)`: copy, then for `i` from `length − 1` down to 1: `j = nextInt(cur, i + 1)`, swap `i`
  and `j`. Returns the copy and the advanced cursor. The input is not changed.
- `fork(cur, label)` returns `{ seed: cur.seed + '/' + label, n: 0 }`. It depends only on the seed and the
  label, never on `cur.n`. Labels use `[a-z0-9-]`.
- `newSeed(matchId)`: three unsigned 32-bit values from `crypto.getRandomValues` (fallback `Math.random`); XOR
  the first with `hash32(matchId)`; write each as base 36, left-padded to 7 characters; join (21 characters).
- `seedWords(seed)`: word `i` (0–3) is `SEED_WORDS[u32(seed + '/words', i) mod 256]`. Words are a fingerprint
  for two people to compare, not the seed itself.
- `hash32` results are memoised for the eight most recent strings.

Golden vectors (computed with the algorithm above; they go into `seed.test.ts` verbatim and must never change):

| Call | Result |
|---|---|
| `hash32('otter')` | `2052959513` |
| `hash32('')` | `2872998923` |
| `u32('otter', 0..4)` | `4156010688, 1052612362, 985807441, 2204956040, 524471358` |
| `nextInts({ seed: 'otter', n: 0 }, 10, 6)` | `[0,4,1,2,0,2,3,3,4,3]`, cursor `n = 10` |
| `shuffled({ seed: 'otter', n: 0 }, [0..9])` | `[3,4,5,7,2,6,0,9,1,8]`, cursor `n = 9` |
| `nextInts(fork({ seed: 'otter', n: 7 }, 'deal1'), 5, 52)` | `[46,48,10,19,1]`, cursor `{ seed: 'otter/deal1', n: 5 }` |

Why a roll cannot be re-rolled: the cursor is part of the state, the state changes only through a
compare-and-set commit, and a roll is a move. If the app dies between tapping Roll and the server's answer,
nothing was stored; tapping Roll again computes the same dice from the same `(seed, n)`.

### 4.3 Sealing: the honour table (`seal.ts`)

- A game **is hidden** when it defines `viewFor`. For hidden games core stores `table.game`, `lastRun.events`
  and `back.game` as `Sealed` values; for open games it stores them as plain JSON.
- `seal(value, key)`: `bytes = UTF-8(JSON.stringify(value))`; byte `i` is XORed with
  `(u32(key + '/seal', i >>> 2) >>> ((i & 3) * 8)) & 0xff`; the result is `{ $sealed: 'a' + base64url(bytes) }`
  without padding. `unseal` reverses it and throws a plain `Error('unseal')`, not a `TableError`, on bad
  input (the session then goes to `phase: 'error', errorKind: 'corrupt'`). The key is the match id.
  Golden vector: `seal({ hand: [3, 17, 42], name: 'Zoë' }, 'm1')` is
  `{ $sealed: 'aP9dNOR5jMFi9m5l2tI9Qck6jdLmZwG0gNm0ZgII4bug' }`.
- This is a mask, not encryption: it stops a glance at a document from spoiling a hand. The honest sentence
  for rules sheets is in Overview §3.5 and is the shell's to show.
- **Discipline, enforced by types and one code path.** Only `session.ts` and `fair.ts` call `unseal`. Every
  value that leaves the kit towards a component or a bot goes through `maskFor(game, state, viewer)` (which is
  `game.viewFor` or identity) and `maskEvents(game, events, viewer)` (4.1 rule 9). `session.view`, `catchUp`,
  `justPlayed`, `history()` and `stateAt()` are masked for `session.me`; a bot receives
  `maskFor(state, botSeat)`; `fair.finalState` is the unmasked state and is `undefined` until the match is over.
- Upgrade path: a platform sealed-set primitive would replace the bodies of `seal` / `unseal` and of `u32`'s
  seed source. No game changes.

### 4.4 The match document and its lifecycle

A table match is one document in `<game>.matches`, written only by this kit. Its envelope is a valid Match kit
`MatchDoc` (so any platform surface built on the Match kit's readers sees table matches correctly); the engine
state lives in the `table` payload (section 5.1).

- **Actors.** `players = [seat-0 member, seat-1 member]`. The envelope's `turn` names which *member* may act
  (index into `players`, `'both'`, or `null`). In `partner` mode it equals the engine's `toMove`. In `team`
  mode it is `table.teamNext` while the couple's seat is to move.
- **Status.** `active` (also while shelved: `table.shelvedBy` is set), `finished` (an outcome exists and a
  result record was written), `abandoned` (called off below the commit floor: no result, no rewards).
- **Session phase.** `loading` until the first cache read; `missing` when the document does not exist after
  `db.load`; `shelved` when active with `shelvedBy`; `over` for finished and abandoned; `error` as in 4.23;
  otherwise `active`.
- **Create** (`createTableMatch`, modes `partner` and `team`):
  1. Reject: no partner → `TableError('unpaired')`; mode not in `availableModes` → `'unavailable'`.
  2. `matchId = newId()`, `seed = newSeed(matchId)`.
  3. `firstSeat`: a number is used as given; `'random'` is `nextInt({ seed: seed + '/first', n: 0 }, 2)`;
     `'loser-starts'` looks at the newest rewarded partner result of this game: the loser's seat starts; after
     a draw or a duet, the seat that did **not** start last time; with no earlier result, as `'random'`. A rematch
     looks at the match that has just ended instead, rewarded or not, because that is what the result card announces;
     only after a match that was put away does it look at the results.
  4. `state = game.setup(rules, { seed, n: 0 }, { firstSeat, headStart })`. A throw becomes `TableError('setup')`.
     `rules` must already contain whatever the chosen `HeadStartOption.apply` returned (the caller merges it;
     core stores the `headStart` marker and passes it to `setup`).
  5. Trim `stake` to 60 characters and `rulesName` to 24; drop empty strings.
  6. One batch: match document with `ifRev: 0` and the index document. Offline → `TableError('offline')`.
  7. If the partner is among the actors who can act, send "your turn" (4.6).
- **Finish.** Whenever a commit, an agreed draw or "Call it" produces an outcome, the same batch that writes
  the final match document also creates `table-core-kit.results/{matchId}` with `ifRev: 0` (section 4.18).

### 4.5 Committing a move (`machine.ts`, pure; `session.ts` performs the write)

`play(m, extra)` runs these steps. Steps 2–7 are the pure function
`planCommit(doc, game, me, m, ctx) → { doc, turns, events, flippedTo, finished } | { error }`.

1. **Gate.** `busy` → `'busy'`. Not online → `'offline'`. Phase `over` → `'over'`; `shelved` → `'shelved'`.
2. **Whose go.** In `partner` mode my seat must equal `toMove`, or `toMove` is `'both'`. In `team` mode the
   couple's seat must be to move and `players[teamNext]` must be me. Otherwise `'not-your-turn'`.
3. **Apply.** Unseal the state; `reveals = game.reveals?.(state, m) ?? false`; `applied = game.apply(state, m, seat)`.
   `IllegalMoveError` → `{ ok: false, reason: 'illegal', message: err.reason }`, nothing written.
4. **Follow-ups in the same plan** (each becomes its own turn document, in order), while the game is not over
   and fewer than 8 follow-ups have been added:
   - the seat now to move is the Tide (team mode): ask `opts.bot` with the Tide's masked view, level
     `table.botLevel` and seed `${table.seed}/tide/${n}`; if the answer is not legal, use the first legal move;
   - else `game.forced(state, s)` returns a move for the single seat `s` to move **and** the member who owns
     that seat has `autoForced` on in their comfort document (shared, so my phone can read my partner's): apply
     it with `auto: true`. This is what stops a forced pass costing a whole round trip.
   If any follow-up reveals, the whole plan counts as revealing.
5. **Numbers.** Each step gets `n = commitNo + 1, + 2, …`; `commitNo` becomes the last `n`. Commit numbers are
   monotonic for the life of the match and never reused, also after an undo. `liveBy[memberId]` increases by 1
   for each step a member made themselves (not `auto`, not the Tide).
6. **`back` snapshot.** If the plan revealed nothing: `back = { from, to, by: me, at: now, game, toMove, turn,
   lastRun, liveBy, teamNext }` taken from the document **before** the plan (the already sealed values are
   copied as they are). If it revealed something, `back` is removed.
7. **Bookkeeping.** `lastRun` per 4.7; `seen[me] = commitNo`; any open `ask` is dropped (a move answers a
   request with "no"); `toMove`, envelope `turn`, `scores` (when the game has `scores`), `updatedAt`,
   `moveCount = commitNo`. If the game now has no outcome and `toMove` is null, treat it as
   `{ kind: 'draw', reason: 'no-moves' }` and log an error (engine bug, but the match must not hang).
8. **Optimistic overlay, only for moves that reveal nothing.** The session sets `busy` in either case.
   - *Nothing revealed:* it shows the planned document at once (`view`, `toMove`, `justPlayed` with the
     mover-masked events).
   - *The plan reveals* (its own move or any follow-up): `view`, `toMove`, `scores`, `outcome` and `justPlayed` stay as
     they were and `legal` is `[]` until the batch is accepted. Step 10 then publishes the new view, `justPlayed` and
     `busy: false` in **one** snapshot. On a conflict, a refusal or a lost connection nothing hidden was ever shown.
     Otherwise a player could look at a card or a roll, lose signal, and choose again knowing it; and in a `'both'`
     phase or after a retry the value itself could change in front of them.
   Solo writes are local, so solo sessions show every move at once.
9. **Write** one `db.batch`: match document `set` with `ifRev: doc.rev`; one `set` per turn document; the index
   document when `awaiting`, status, scores or shelf state changed; the result record when finished.
10. **On success** drop the overlay (the cache now holds the same document), publish what step 8 held back, run 4.6, resolve
    `{ ok: true, commitNo, events, finished }`, and start the result pipeline if finished.
11. **On `ConflictError`:** `db.load` the collection and compare the fresh document with the one the plan was
    built on. Retry from step 2 on the fresh document, at most 3 times, when either
    (a) *benign*: `commitNo`, `status`, `shelvedBy` and `ask` are unchanged (only a seen marker or a reaction
    moved the revision), or (b) *simultaneous*: the old `toMove` was `'both'`, the match is still active and
    unshelved, and I may still act. Otherwise drop the overlay, set `notice` (`kind: 'stale'`) and resolve
    `{ ok: false, reason: 'stale' }`; the view now shows the newer position and any `catchUp`.
12. **On `OfflineError`** drop the overlay and resolve `'offline'`. Any other error: drop the overlay, log,
    resolve `'stale'` with the generic message.

A turn of several steps that reveal nothing (sliding checkers, choosing dice to hold, arranging melds) stays in
the view's local state; the game's move type carries the whole turn and `play` is called once at End turn.

### 4.6 Seat flips and "your turn"

`awaiting(doc)` is the list of members who can act: from the envelope `turn` (`0` → `[players[0]]`, `'both'` →
both, `null` → none); empty while shelved or not active.

What a write owes the inboxes is stored with it, in the index row (`IndexDoc.chores`, 5.2), and removed once done. If
the app closes in between, or the answer to the write is lost, the next visit of the same phone does it.

After every successful write by me (commit, undo, unshelve, create, grant of a take-back):

- If my partner is in `awaiting(next)` and was not in `awaiting(prev)` (for a new match: is in
  `awaiting(next)`): `notify.partner({ feature: game.id, kind: 'turn', key: 'turn:' + matchId, link:
  matchLink(game.id, matchId), title, body })` with the copy in 6.4. Several commits by one seat in a row
  therefore notify once, when the seat finally flips.
- If somebody was in `awaiting(prev)` and is not in `awaiting(next)`: `notify.clear('turn:' + matchId)`, which
  removes the item from both inboxes, before a new one is sent. An undo that takes the turn back therefore withdraws the
  partner's item. If the partner could act before and still can (a `'both'` phase), only mine goes
  (`{ who: 'me' }`): theirs stays as it is, read or unread. Requests and their answers never touch this item.
- When the match ends: `notify.clear('turn:' + matchId)`, then one `kind: 'info'` item with key
  `'over:' + matchId` (6.4). Nothing is sent for shelving, reactions, postcards on their own, or quiet matches.

Failures of these side effects are logged and ignored; they never fail a move.

### 4.7 `lastRun`, Catch-up and seen markers

- **Building `lastRun`.** A plan by member X produces `events` (all steps, in order, including auto-forced and
  Tide steps). If `lastRun` exists and `lastRun.by === X` and X was already the last mover, append the events
  and set `to`; otherwise start a new run `{ seat, by: X, from, to, steps, events, note }`. `steps` holds `[n, number of
  events]` per commit, so a partner who watched the first half of a run is later given only the rest. `note` is the newest
  postcard in the run. The run keeps at most 60 events: older ones are dropped and `truncated` is set.
- **`catchUp`** on my phone is non-null exactly when `lastRun.by !== me` and `seen[me] < lastRun.to`, and the
  phase is not `loading`. It carries the events of the commits I have not seen, masked for me, `lines` (one `describe` line per event), the
  note, `key = matchId + ':' + <first unseen commit> + '-' + lastRun.to`, and `live` (true when the run arrived while
  this session was already mounted and showing the match).
- **`markSeen()`** merges `{ table: { seen: { [me]: lastRun.to } } }` into the match document (a plain,
  offline-safe merge). When `catchUp.live` is true the write is delayed until `lastRun.at + 3500 ms` so the
  mover's 3-second undo chip stays honest. It is idempotent and a no-op when there is nothing new.
- While the game view is `interactive` only after Catch-up, the shell is expected to call `markSeen()` when the
  replay ends or is skipped. `play()` also marks everything up to the current `commitNo` as seen by me.
- If my partner undoes a move I had already queued a seen marker for while offline, the replacement move has
  a higher commit number, so it still produces a fresh `catchUp`.

### 4.8 The undo ladder

`undoEligibility(doc, me, now, partnerHere)` (pure) returns `canUndo`:

| Result | Condition (first match wins) |
|---|---|
| `'no'` | no `back`; or `back.by !== me`; or `commitNo !== back.to` (something happened since); or the match is not active or is shelved |
| `'live'` | partner's `seen < back.from`, `partnerHere`, and `now − back.at < 3000` |
| `'free'` | partner's `seen < back.from` |
| `'ask'` | the partner has seen it and `TABLE_CAPS.oops` |
| `'no'` | otherwise |

In `team` mode "partner" is the teammate. A plan that revealed anything has no `back`, so reveal moves are
never undoable; the shell labels such buttons "can't be undone".

`undo()` for `'free'` / `'live'`: one batch — match document restored from `back` (`game`, `toMove`, `turn`,
`lastRun`, `liveBy`, `teamNext`; `back` and `ask` removed; `commitNo` unchanged; `updatedAt` now) with
`ifRev`; delete turn documents `back.from … back.to`; index document. Then 4.6. Resolves true. On conflict it
re-reads once: if still eligible it retries, otherwise it resolves false and the new `canUndo` shows why
(typically the partner has just looked). For `'ask'` it calls `askTakeback()` and resolves false.

On the partner's phone a retraction that arrives while they are in the match sets
`notice = { kind: 'retracted', text: '<name> took that one back.' }` and the view returns to the earlier
position (the shell cross-fades). If they were not in the match they never learn of it.

Solo: `canUndo` is `'free'` whenever I have made a move and none of the commits since my previous decision
revealed anything; `undo()` pops moves from the solo document back to and including my last move and rebuilds
the state with `replay`. Otherwise `'no'`.

### 4.9 Requests, calling it, shelving

All of these are compare-and-set writes on the match document with one automatic retry after a benign
conflict. At most one `ask` is open at a time.

- **Draw offer.** `canOfferDraw` when active, unshelved, no open `ask`, and `commitNo > (drawAsked[me] ?? −1)`
  (one offer per position reached, so it cannot become a nag). `offerDraw()` sets
  `ask = { kind: 'draw', by: me, at, n: commitNo }` and `drawAsked[me] = commitNo`, then sends an inbox item
  (`kind: 'info'`, key `'ask:' + matchId`). `answerDraw(true)` finishes the match with
  `{ kind: 'draw', reason: 'agreed' }` through the result pipeline. `answerDraw(false)` removes `ask` and
  clears the inbox key; the offerer's phone shows `notice` `'declined'` if they are in the match, and nothing
  otherwise. Any move also removes the offer.
- **Oops request (later).** `askTakeback()` is allowed when `canUndo === 'ask'`: sets
  `ask = { kind: 'takeback', by, at, n: back.to }` and an inbox item. `answerTakeback(true)` performs the undo
  batch if `commitNo === ask.n` still holds and increments `oops[asker]` (shown as a count, never a limit); the asker's
  phone shows `notice` `'granted'`;
  `false` removes the ask.
- **Call it** (`resign()`). If every human in the match has reached the commit floor (4.18), the match
  finishes with the other seat winning, `reason: 'called'` (team mode: the Tide wins), and a result record
  with `called: true`. Below the floor the status becomes `abandoned`: no result, no rewards, no stats, no
  feed. Either way an `'over:'` info item goes to the partner (6.4).
- **Shelve / unshelve.** `shelve()` sets `shelvedBy = me`, updates the index, clears the turn notification,
  sends nothing. `unshelve()` (either partner) removes it and re-runs 4.6 so whoever is to move is told again.
  While shelved: `phase: 'shelved'`, `play` returns `'shelved'`, the board is still viewable.
- **Quiet.** `MatchSummary.quiet` is `active && !shelvedBy && now − max(movedAt, keptAt) > 14 days`.
  `keepMatch` merges `keptAt = now` into the index document.

### 4.10 Forced moves on my own turn

When the session becomes `active` with `myTurn`, no `catchUp` pending, not `busy`, and `game.forced(state, me)`
returns a move while my `autoForced` is on, the session plays it itself after 600 ms (0 when comfort speed is
`'off'`) through the normal `play` path and sets `notice = { kind: 'forced', text }` (6.5) and
`justPlayed.by = 'auto'`. With `autoForced` off nothing is auto-played anywhere for that member.

### 4.11 Live behaviours (both in the match)

- On mount the session calls `setPresence({ table: matchId })`; on unmount `setPresence({ table: null })`.
  `partnerHere = presence.online && presence.state.table === matchId`. The platform's own presence text stays
  generic ("at the Driftwood Table").
- Commits arrive through the normal document sync; a run that arrives while mounted produces
  `catchUp.live === true`.
- **Ghost (rider, `TABLE_CAPS.ghost`).** `sendGhost(m)` sends `{ k: 'ghost', m: encode(m) | null }` on channel
  `table-core-kit.live.<matchId>`, at most 5 a second, and only when the move reveals nothing and the game is
  not hidden. The receiver exposes it as `session.ghost` and clears it after 4 s of silence, on any commit, and
  when the partner leaves. `{ k: 'emote', r }` uses the same channel. Nothing here is needed for correctness.

### 4.12 Solo sessions (`useSoloSession`)

- The document is `<game>.solo/{me}.{slot}`, created with `{ private: true }`, written with plain `db.set`
  (optimistic, offline-safe). The state is stored unsealed: only its author can read it. `slot` matches
  `[a-z0-9-]{1,12}`; games normally use `'a'`.
- `empty` is true when there is no document or its game is over and acknowledged; `restart(o)` writes a fresh
  one: new seed (`newSeed(slot + now())`), `mySeat` = my stable seat, `firstSeat` = `o.first` (number),
  otherwise alternating with the previous solo game in that slot, otherwise random.
- Each move appends its encoded form to `moves` and stores the new state. `history()` and `stateAt()` are
  computed with `replay`.
- **Bot pump.** Whenever the phase is active, the Tide's seat is to move and no pump is running: wait
  `max(350 ms, 0)` (0 when speed is `'off'`), call `opts.bot(maskFor(state, tideSeat), tideSeat, botLevel,
  seed + '/tide/' + moves.length)`, check the answer with `apply` (on `IllegalMoveError` or a rejected promise
  fall back to `forced`, then to the first legal move), store it, set `justPlayed.by = 'tide'`. The pump holds
  an epoch token; `restart`, `undo` and unmount invalidate it so a late answer is discarded. A game left with
  the Tide to move resumes the pump on the next mount.
- Forced moves for my seat follow 4.10. `partnerHere` is false, `ghost` null, requests and shelving reject
  with `TableError('unavailable')`, `rematch(o)` is `restart` with the same rules and level.
- When the game ends: stats and the practice Shell (4.18). No result record, no feed, no notification.
- A stored `v` different from `game.version` discards the document silently (`empty` becomes true).

### 4.13 Team mode: Us vs the Tide (later)

- `table.us` is the couple's engine seat (the stable seat of the member who created the match); the Tide has
  the other. `table.teamNext` (0 or 1, index into `players`) says whose go it is for the couple; it starts with
  the creator's partner if the Tide moves first, else with the creator, and switches each time the engine's
  turn leaves the couple's seat (an extra turn stays with the same member).
- The Tide's reply is a follow-up step of the mover's plan (4.5 step 4), so both travel in one batch and nobody
  waits for a bot. If the Tide moves first in a new match, the creator's phone computes that move inside
  `createTableMatch`.
- Only games without `viewFor` are offered (`catalog.modes`). `lastRun` for a member contains the teammate's
  move and the Tide's reply. Outcomes map to `together`-style results: a win for the couple's seat is a team
  win (envelope `winner: 'both'`), anything else `'nobody'` (a draw stays a draw).

### 4.14 One-phone mode (later)

`useTabletopSession(game, o)` keeps the state in memory and mirrors it to one device-local record
(`idb-keyval` key `table-core-kit.tabletop.<game>`) so a reload resumes. `me` is the seat acting now; `view`
is `maskFor(state, me)`; after each move that changes the seat in a hidden game the session enters a
`handover` notice that the shell covers with its curtain until the next player confirms. Undo is always free
for non-revealing moves. No notifications, no result record, no rewards; the shell may offer "count this one"
which writes a normal result with `tags.tabletop = '1'` and no Shells.

### 4.15 Rematch

`rematch(o)` after a match is over: the new id is deterministic, `fitId(rootId + '-r' + (seriesGame + 1))`,
where `rootId` is the first match of the chain (envelope `seriesId`). Options default to the finished match's
mode, rules, rules name, preset, bot level, stake, tags and table series; `first` defaults to `'loser-starts'`.
The batch creates the match with `ifRev: 0`; on `ConflictError` the partner's phone got there first, so reload
and return that match id. Both partners tapping Rematch always land in one match. The old document's
`rematchId` is set with a best-effort merge. A head start is never carried over silently: it is copied only
when `o.headStart` is passed.

### 4.16 Our Rules

- `defaultRules(specs)` builds `{ [key]: default }`. `normalizeRules(specs, raw)` keeps known keys whose value
  is a boolean (toggle) or one of the option values (choice) and fills the rest with defaults.
- `ruleChips(specs, rules)` returns, in spec order, `label` for a toggle that differs from its default and
  `label + ': ' + optionLabel` for a choice that differs. Empty array for all-default rules.
- `useOurRules(game, specs)` reads `table-core-kit.rules/{game}`. With no document: `rules` is the defaults,
  `saved` false. `save(r, name, presetId)` normalises, trims `name` to 24 characters and writes with `db.set`
  (last write wins; both phones converge).
- A match stores a snapshot of its rules at creation. Changing Our Rules never changes a running match.

### 4.17 Comfort and `confirmPolicy`

`DEFAULT_COMFORT = { confirm: 'auto', drag: true, speed: 1, autoForced: true, learnerHints: 'auto',
leftHanded: false, pieceStyle: 'default', boardTheme: 'default', fourColourSuits: false, largeIndex: false,
cardBack: 'default', diceSkin: 'default' }`. The style ids belong to the board, cards and dice kits; they treat
`'default'` and unknown ids as their first entry. `useComfort()` reads `table-core-kit.comfort/{me}` merged
over the defaults and writes patches with `db.merge` (offline-safe). The document is shared, not private,
because 4.5 step 4 reads the partner's `autoForced`.

`confirmPolicy(i)`, first match wins:

| # | Condition | Result | Meaning for the shell |
|---|---|---|---|
| 1 | `i.reveals` | `'explicit'` | Its own labelled button (Roll, Draw, Fire); says it cannot be undone. |
| 2 | `i.multiStep` | `'preview'` | Steps are local; one End turn / Play button commits. |
| 3 | `comfort.confirm === 'always'` | `'preview'` | Tap shows a ghost; Play commits. |
| 4 | `comfort.confirm === 'never'` | `i.live ? 'instant-undo' : 'instant'` | Tap commits at once. |
| 5 | `i.cellPx !== undefined && i.cellPx < 36` | `'preview'` | Small cells always confirm. |
| 6 | `i.live` | `'instant-undo'` | Instant commit with the 3-second chip. |
| 7 | otherwise | `'preview'` | Async default. |

`useLearnerHints(game)`: `'on'` → true, `'off'` → false, `'auto'` → true while `useStats(game).me.plays < 3`.

### 4.18 Result pipeline (`results.ts`)

**Commit floor.** `floor = payFor(game, presetId).minCommitsEach`: the preset's own value when it has one, else the
row's. The same call gives `weight`. A match without a `presetId` (tweaked rules) uses the row. A match is `rewarded` when, in `partner` mode,
`liveBy[m] ≥ floor` for both members; in `team` mode, `liveBy[m] ≥ ceil(floor / 2)` for both. Auto-forced and
Tide steps do not count. "Call it" (4.9), solo results and `buildResult` all go through `payFor`; so does the shell's text.
A match that is **played to its end** below the floor is still a result (`rewarded: false`: in the history, not in stats, no
pay); only "Call it" below the floor leaves no record.

**Writing the record.** `buildResult(doc, outcome, entry, earlierResults)` (pure) produces the record:
`seats` are member ids (or `'tide'`), `commits` is the sum of `liveBy`, `passport` is true when `rewarded`,
mode is `partner`, and no earlier rewarded partner result exists for this game. It is created in the finishing
batch with `ifRev: 0`, so two phones cannot write two. Then the finishing phone loads the turn documents, calls
`opts.feats(finalState, turns)` if given, and merges `{ feats: ids, featLines, featsDone: true }`.

**Settling.** `settleResults()` runs when a session sees its match finish and whenever `useResults` or
`useTableMatches` mounts. For every record without `settled[me]` it performs, with the keys shown, then merges
`settled.<me> = now()`. All grants are idempotent by key, so a second device or a reload pays nothing twice.
`w` is `record.weight`.

| Case | My Shells (key `table:<matchId>:shells:<me>`, `xp: 0`) | Couple grant (key `table:<matchId>:bond`) |
|---|---|---|
| Partner match, `rewarded`, win / lose / draw alike | `4 × w` | Bond XP `5 × w` |
| Partner match, `together` outcome (duet), tier ≥ 1 | `4` | Bond XP `10`; tier 3 also 1 Pearl with key `table:duet-pearl:<dayKey>` |
| Partner match, `together`, tier 0 | `2` | Bond XP `4` |
| Team match won | `4 × w` | Bond XP `8 × w`; 1 Pearl with key `table:team-pearl:<dayKey>` |
| Team match lost or drawn | `2 × w` | Bond XP `4 × w` |
| Not `rewarded` | none | none |
| `passport` | `10`, key `table:passport:<game>:<me>`, `uncapped: true` | 1 Pearl + Bond XP `20`, key `table:passport:<game>`, `uncapped: true` |
| Series decided (later) | `6`, key `table:series:<id>:<me>` | 1 Pearl + Bond XP `15`, key `table:series:<id>` |

`dayKey` in the two shared Pearl keys is the **UTC date** of `record.finishedAt` (`new Date(finishedAt).toISOString()
.slice(0, 10)`), never the phone's own day: two partners in different time zones would otherwise ask with two keys and
be paid two Pearls for one match. The solo key below is personal and keeps `day.today()`. The
winner earns nothing extra. Reason strings for the ledger are in 6.4. `feature` is always the game id, so the
platform's per-feature daily cap applies per game.

**Stats** (each phone for its own member): `stats.record(game, { result, vs: 'partner', score, mode, key:
'table:' + matchId })` where `result` is `'win' | 'loss' | 'draw'` (`'done'` for `together` and team results,
with `mode: 'duet'`, `'team-win'` or `'team-loss'`), `score` is my seat's score when the game has scores, and
`mode` for versus results is `'first'` or `'second'` (did I move first), with `'-hs'` appended when a head
start was used. Records that are not `rewarded` are not sent to stats. For a game whose row says `best: 'low'` (Golf) **no `score` is
sent**: the platform keeps one best per feature, which would mix one hole with nine. Screens that want a best call
`personalBest(useResults({ game }), { game, member, presetId })`, which reads the permanent records and compares only
results with exactly that `presetId`; without one (or with none that count) it returns null. Domain counters go to feature
`'table-core-kit'`: `{ result: 'done', mode: 'finished' }` for every rewarded result, `mode: 'team-win'`,
`mode: 'passport'`, each with a key.

**Feed.** One `activity.post` per match with key `table:<matchId>:result` and `together: true` (so it reads
"You two …" on both phones and does not depend on whose phone posts). Posted by a settling phone once
`featsDone` is true or the record is older than 60 seconds. Not posted when `called` is true, when not
`rewarded`, or for a team loss. A team win posts only at Surge. A passport stamp posts its own line with key
`table:passport:<game>`. Copy in 6.4.

**Solo.** When a solo game ends and I made at least `floor` moves: `stats.record(game, { result, vs: 'ai',
mode: botLevel, key: 'solo:' + seed })`; and if my private counter `table-core-kit.solo-day/{me}` shows fewer
than 5 for `day.today()`, increment it and grant 1 Shell with key `table:solo:<me>:<dayKey>:<i>`.

**Live games (`recordLiveResult`).** Speed plays on the Live kit and has no match document. When a set closes, both
phones call this with the set's id. It throws `TableError('unavailable')` unless the row's `asyncFit` is `'live'`,
`'setup'` when `winner` or the keys of `scores` are not the couple's two members, and `'offline'` without a connection
(the caller tries again on its next visit). It builds one `ResultRecord`: `mode: 'partner'`, the stable seats of 4.4, scores in seat order,
`outcome` a win or `{ kind: 'draw', reason: 'live' }`, `firstSeat: 0` with `live: true`, `commits: 0`, `rewarded: true`
(the caller closes only sets that were really played), `weight` from `payFor`, `passport` by the usual rule, feats filled
in and `featsDone: true`. One write to `table-core-kit.results/{matchId}` with `ifRev: 0`; on a conflict the other
phone was first and the promise resolves `'already'`. Then `settleResults()` pays exactly as for any other match. No
index row and no inbox item: both players are there. For `live` records the stats `mode` is `'live'` and
`headToHead` leaves `byFirstSeat` alone.

**Live practice (`recordPractice`).** The same two effects as **Solo** above with key `'solo:' + key` and `mode: level`;
safe to call twice with one key (the Shell is granted only when `stats.record` answers true). Works offline.

### 4.19 Head-to-head maths (`headToHead`, pure)

Input: any list of records; it uses only those with `mode === 'partner'`, `rewarded`, and a `win` or `draw`
outcome, newest first by `finishedAt`.

- Records with `headStart` go only into `headStart.{played, wins, draws}`.
- The others: `played`, `wins[memberId]`, `draws`; `form` is the first 10 as winner id or `'draw'`;
  `byFirstSeat[0]` counts wins by the member who moved first, `[1]` by the other.
- `lopsided` is set to a member when, among the newest 6 decided (non-draw) records without a head start, that
  member won at least 5 and there are at least 6 such records. The shell offers Head Start to the *other*
  partner. Accepting or declining is the shell's state.
- `value` (gammon, skunk) never multiplies wins. With `members` omitted, the two ids are taken from the records.

Cumulative only: the function never computes streaks.

### 4.20 Series (later)

`startSeries(game, bestOf)` creates `table-core-kit.series/{id}` with zero scores. A rewarded partner result
with `seriesId` updates it with `db.update` (compare-and-set, idempotent because `matchIds` is checked first):
a win adds 1 to the winner; draws are recorded in `matchIds` but score nothing. The series is decided when a
score reaches `ceil(bestOf / 2)`; `winner` is set and the series grants in 4.18 apply. Within a series,
`first: 'loser-starts'` is replaced by strict alternation starting from a random seat. A `'mixed'` series
accepts results from any game.

### 4.21 Fair Shake

- `fair.words` is `seedWords(table.seed)`, available at any time.
- `fair.finalState` is the unmasked final state once the match is over.
- `fair.verify()` (rider, `TABLE_CAPS.verify`): load the turn documents, order by `n`, decode the moves and
  run `replay(game, rules, seed, firstSeat, moves.map(t => ({ seat: t.seat, move })), headStart)`. Compare
  canonical JSON (keys sorted) of the replayed state with the unsealed stored state. Any `IllegalMoveError`
  during the replay reports `{ ok: false, firstBad: n }`. Resolves `{ ok, commitsChecked }`. If the turn
  documents were tidied away (4.22) it resolves `{ ok: true, commitsChecked: 0 }` and the shell says the
  move list is no longer kept.

### 4.22 Housekeeping

`tidyPlan(indexDocs, now)` (pure) is run by `useTableMatches` at most once per app session:

- finished or called-off matches older than 60 days: delete the match document, its turn documents and its
  index document (the result record stays forever and is all the hub needs);
- index documents whose match document is missing: delete.

At most 40 deletions per run. Active and shelved matches are never touched, whatever their age.

### 4.23 Errors and versions

- `phase: 'error'` with `errorKind: 'version'` (stored `table.v` differs from `game.version`), `'corrupt'`
  (unseal or shape check failed) or `'engine'` (the engine threw something other than `IllegalMoveError` while
  deriving the view). In these phases `view` is `undefined as never`; only `resign()` works and always calls
  the match off as `abandoned`, whatever the floor. The shell shows a reassuring line (6.5).
- Every action promise resolves with a typed failure rather than rejecting for expected problems; unexpected
  ones are logged with `console.error('[table]', …)` and reported as `'stale'` with the generic message.
- Development-only assertions (stripped in production): state size, JSON safety of state and events after
  each `apply`, `forced` ∈ `legalMoves`, and that `viewFor` output does not deep-equal the full state in a
  hidden game once at least one commit has been made.

---

## 5. Data model

### 5.1 `<game>.matches/{matchId}` — the match (shared; written only by this kit)

```ts
interface TableMatchDoc {
  // ---- Match kit envelope: satisfies isMatchDoc() ----
  v: 1; game: ModuleId;
  players: [MemberId, MemberId];                 // stable seat order
  state: { line?: string };                      // public one-liner only ("12 – 9"); the real state is table.game
  turn: 0 | 1 | 'both' | null;                   // which member(s) may act
  moveCount: number;                             // = table.commitNo
  status: 'active' | 'finished' | 'abandoned';
  result: { winner: 0 | 1 | 'draw' | 'both' | 'nobody'; reason?: string; scores?: [number, number] } | null;
  config: Record<string, unknown>;               // = table.rules
  seed: string; aiLevel: 'easy' | 'medium' | 'hard' | null;   // ripple / swell / surge; null in partner mode
  startedAt: number; startedBy: MemberId; updatedAt: number; finishedAt: number | null;
  lastMove: null; history: [];                   // unused: history lives in turn documents
  seriesId: string; seriesGame: number; rematchId: string | null;   // the rematch chain: root match id, 1-based index
  // ---- owned by this kit ----
  table: TableMatchPayload;
}
interface TableMatchPayload {
  v: number;                                     // TableGame.version
  mode: 'partner' | 'team';
  rules: Record<string, unknown>; rulesName?: string; presetId?: string;
  seed: string; firstSeat: Seat;
  game: unknown | Sealed<unknown>;               // full engine state; sealed when the game has viewFor
  commitNo: number;                              // number of the last commit; monotonic, never reused
  toMove: 0 | 1 | 'both' | null;                 // engine seat(s) to move
  liveBy: Record<MemberId, number>;              // commits each member made themselves
  lastRun: { seat: Seat; by: MemberId | 'tide'; from: number; to: number; at: ServerTime;
             events: TableEvent[] | Sealed<TableEvent[]>; note?: string; truncated?: boolean } | null;
  back?: { from: number; to: number; by: MemberId; at: ServerTime; game: unknown | Sealed<unknown>;
           toMove: 0 | 1 | 'both' | null; turn: 0 | 1 | 'both' | null; lastRun: TableMatchPayload['lastRun'];
           liveBy: Record<MemberId, number>; teamNext?: 0 | 1 };
  seen: Record<MemberId, number>;                // highest commitNo each member has watched
  ask?: { kind: 'takeback' | 'draw'; by: MemberId; at: ServerTime; n: number };
  drawAsked?: Record<MemberId, number>; oops?: Record<MemberId, number>;
  shelvedBy?: MemberId;
  scores?: [number, number];
  stake?: string; headStart?: HeadStart; botLevel?: BotLevel;
  us?: Seat; teamNext?: 0 | 1;                   // team mode only
  seriesId?: string; tags?: Record<string, string>;   // best-of series; { night: '<id>', twist: '2027-W03' }
}
```

Typical sizes: an open board game under 1 KB; a sealed card game about 2 KB including `back`.

### 5.2 Other documents

```ts
// <game>.turns/{matchId}.{nnnn}        one per commit step; nnnn = n padded to 4 digits; shared
interface TurnDoc { matchId: string; n: number; seat: Seat; by: MemberId | 'tide'; move: string; at: ServerTime;
                    auto?: true; note?: string; reactions?: Record<MemberId, ReactionId> }
// <game>.solo/{memberId}.{slot}        PRIVATE to its author
interface SoloDoc { v: number; rules: Record<string, unknown>; seed: string; mySeat: Seat; firstSeat: Seat;
                    game: unknown; moves: string[]; botLevel: BotLevel; over?: Outcome; updatedAt: ServerTime }
// table-core-kit.index/{matchId}       one small row per partner or team match; shared
interface IndexDoc { game: ModuleId; mode: 'partner' | 'team'; players: [MemberId, MemberId]; awaiting: MemberId[];
                     status: 'active' | 'finished' | 'abandoned'; shelvedBy?: MemberId; scores?: [number, number];
                     outcome?: Outcome; rulesName?: string; presetId?: string; stake?: string; seriesId?: string;
                     tags?: Record<string, string>; startedAt: ServerTime; movedAt: ServerTime;
                     finishedAt?: ServerTime; keptAt?: ServerTime;
                     // inbox work the writer still has to do (4.6); written in the same batch, gone once done
                     chores?: { by: MemberId; n: number; at: ServerTime;
                                do: ('drop-ask' | 'drop-turn' | 'turn' | 'over' | 'ask')[] } }
// table-core-kit.rules/{game}          shared
interface OurRulesDoc { rules: Record<string, unknown>; name?: string; presetId?: string; updatedBy: MemberId; updatedAt: ServerTime }
// table-core-kit.comfort/{memberId}    shared (not private): Partial<Comfort>
// table-core-kit.results/{matchId}     ResultRecord (3.7); shared; kept forever
// table-core-kit.series/{seriesId}     Series (3.7); shared
// table-core-kit.solo-day/{memberId}   PRIVATE: { day: 'YYYY-MM-DD'; n: number }
```

Turn documents do not store events; `history()` rebuilds them by replaying the moves, masked for the caller.

### 5.3 Which write is which

| Write | Kind |
|---|---|
| Create match; every commit; undo; grant of a take-back; draw offer, accept, decline; call it; shelve / unshelve; rematch | `db.batch` or `db.set` with `ifRev` (compare-and-set; needs the server) |
| Result record | `set` with `ifRev: 0` inside the finishing batch |
| Series score | `db.update` (compare-and-set with retry) |
| `seen.<member>`, reactions on a turn document, `settled.<member>`, `feats`, `keptAt`, `rematchId`, comfort | `db.merge` (optimistic, offline-safe) |
| Our Rules, solo document, solo-day counter | `db.set` (optimistic; solo documents `private: true`) |
| Turn and index documents | plain `set` / `del` ops inside the compare-and-set batch of the match document |
| Ghost move, emote | ephemeral channel `table-core-kit.live.<matchId>`; never stored |
| Presence `{ table: matchId }` | `setPresence`; cleared on unmount and disconnect |

Reads allowed for other modules (shared contract): `table-shell-kit` and `table-nook` use the hooks in
section 3 and never read these collections directly. Only this kit writes them.

---

## 6. Content needed

### 6.1 `TABLE_CATALOG` (authored once here from Overview §2 and §6; 28 entries, in this order)

**Only shipped presets are listed.** Presets marked † are designs that are not in their game's v1. They stay in
`catalog.ts` with `later: true`, and `entry.presets` leaves them out, so Twist of the Week never offers a rule that opens
as Classic. The game's owner asks for the mark to be removed when the preset ships. A value in brackets after a preset
is its own `weight / floor`.

`id` is `table-` plus the first column. Modes: **P** partner, **S** solo, **T** team, **1** tabletop. Every
entry's first preset has id and kind `classic` and the title "Classic" (The Decider's is "Pig to 50"). The id `quick`
always has kind `quick`; a game may have a second preset of that kind (`one-hand`, `single`). The rest are twists. `hidden` must equal "the game defines `viewFor`"; a unit test in
each hidden game asserts it.

| id | title | family | flavour | min | async | w | floor | modes | hidden | quick title | twists (`id` "Title") |
|---|---|---|---|---|---|---|---|---|---|---|---|
| four-in-a-row | Four in a Row | board | skill | 3–8 | A | 1 | 3 | P S T 1 | no | — | `pop-out`† "Pop Out"; `five-wide`† "Five in a Row" |
| reversi | Reversi | board | skill | 10–20 | A | 2 | 8 | P S T 1 | no | Small board† | `open-centre`† "Open centre" |
| mancala | Mancala | board | skill | 5–10 | A | 1 | 5 | P S T 1 | no | Three pebbles | `six-seeds`† "Six seeds"; `empty-capture`† "Empty capture"; `swap-first`† "Swap after the first move" |
| dots-boxes | Dots and Boxes | board | skill | 5–10 | A | 1 | 8 | P S T 1 | no | Small pool (counts from 6 moves each) | `border`† "Border drawn"; `big`† "Big pool" |
| checkers | Checkers | board | skill | 10–20 | A | 2 | 8 | P S T 1 | no | — | `relaxed`† "Relaxed jumps"; `giveaway`† "Giveaway" |
| chess | Chess | board | skill | 20–60 | A | 3 | 8 | P S T 1 | no | — | — |
| sea-battle | Sea Battle | board | mix | 10–15 | A | 2 | 4 | P S 1 | yes | — | `single-shots`† "Big chart, single shots"; `salvo`† "Salvo"; `no-touching`† "No touching" |
| code-breaker | Code Breaker | board | skill | 5–10 | A | 1 | 2 | P (S 1 later) | yes | Single round | `easy`† "No repeats"; `hard`† "Five of eight" |
| yacht | Yacht Dice | dice | mix | 8–12 | A | 2 | 13 | P S 1 | no | Lower deck† | `duet`† "Duet" (2 / 12) |
| ten-thousand | Ten Thousand | dice | luck | 10–15 | A | 2 | 4 | P S 1 | no | To 2,500 | `long`† "To 10,000" |
| gin-rummy | Gin Rummy | hands | mix | 5–30 | B | 3 | 6 | P S 1 | yes | To 50; `one-hand` "One hand" | `oklahoma`† "Oklahoma"; `straight`† "Straight gin" |
| golf | Golf (`best: 'low'`) | hands | mix | 8–25 | A | 2 | 5 | P S 1 | yes | Single hole | `full-nine` "Full nine"; `jokers` "Jokers" |
| backgammon | Backgammon | board | mix | 10–25 | B | 3 | 8 | P S 1 | no | Hyper | — |
| cribbage | Cribbage | hands | mix | 15–30 | C | 3 | 10 | P S 1 | yes | To 61 | `count-it` "Count it yourself" |
| crazy-eights | Crazy Eights | hands | luck | 5–20 | B | 2 | 6 | P S 1 | yes | Single hand | `action`† "Action cards" (2 / 2) |
| dominoes | Dominoes | hands | mix | 15–25 | B | 2 | 6 | P S 1 | yes | To 50; `single` "Just one round" | `block` "Block game" |
| liars-dice | Liar's Dice | dice | bluff | 5–10 | B | 2 | 2 | P S 1 | yes | Three dice each | `spot-on`† "Spot-on calls"; `no-wilds`† "No wilds" |
| gomoku | Gomoku | board | skill | 5–15 | A | 1 | 4 | P S T 1 | no | Small grid | `exactly-five` "Exactly five" |
| ultimate-ttt | Ultimate Tic-Tac-Toe | board | skill | 5–10 | A | 1 | 8 | P S T 1 | no | — | `most-boards` "Most boards breaks a tie" |
| morris | Nine Men's Morris | board | skill | 10–20 | A | 2 | 10 | P S T 1 | no | Six men† (2 / 6) | `no-flying`† "No flying" |
| shut-the-box | Shut the Box | dice | luck | 3–6 | A | 1 | 3 | P S 1 | no | Best of three | `long-box`† "Long box"; `duet`† "Duet" |
| deciders | The Decider | dice | luck | 1–3 | A | 1 | 1 | P S 1 | no | — | `war`† "One-pass War"; `pig-100` "Pig to 100"; `two-dice`† "Two-dice Pig" |
| go | Go 9×9 | board | skill | 10–20 | A | 3 | 10 | P S T 1 | no | First Catch (1 / 2) | `first-three` "First to three captures" (1 / 5) |
| hex | Hex | board | skill | 5–15 | A | 1 | 6 | P S T 1 | no | Small field | `big`† "Big field" |
| race | Lagoon Lap | board | luck | 10–20 | B | 2 | 4 | P S 1 | no | — | `four-tokens`† "Four tokens, long lap" |
| go-fish | Go Fish | hands | luck | 5–10 | B | 1 | 4 | P S 1 | yes | — | `books`† "Books of four" |
| speed | Speed | hands | reflex | 1–3 | live | 1 | 0 | P S | yes | — | `same-rank` "Same rank also plays" |
| rummy | Rummy | hands | mix | 5–30 | B | 2 | 6 | P S 1 | yes | Seven cards; `one-hand` "One hand" | `rummy-doubles` "Going rummy doubles" |

`blurb` is the one-line pitch from the Overview §2 lineup table, copied once (for example four-in-a-row: "Drop
sea-glass discs into a driftwood rack; four in a line wins."). While War is not shipped, The Decider's is "A one-minute
dice duel for settling who cooks." A preset's optional `blurb` copies the game spec's preset line, for the hub's twist
card. A catalog test asserts: 28 unique ids, every id
starts with `table-`, exactly one classic preset first, preset ids unique per game, `weight` ∈ {1,2,3},
`minutes[0] ≤ minutes[1]`, no preset with `later` in `entry.presets`, `payFor` for Go's three presets and for an unknown
preset id (the row's values), team mode only where `hidden` is false. Game specs may correct their own row; the
row is edited only in `catalog.ts`.

### 6.2 `SEED_WORDS` — 256 sea words

One array of exactly 256 distinct lowercase words, 3 to 9 letters, ASCII only, concrete seaside nouns that are
pleasant to read aloud. No two words that sound alike (no "sea"/"see", "tide"/"tied"), nothing gloomy (no
wreck, storm, drown), no brand names, no names used elsewhere as feature names in a confusing way ("tide" is
fine, "surge" and "ripple" are avoided because they are bot levels). The order is frozen once shipped.
Examples: `kelp, lantern, pebble, gull, driftwood, anchor, barnacle, coral, dune, estuary, foam, harbour,
inlet, jetty, limpet, mussel, oyster, puffin, quay, reef, sandbar, tern, urchin, wharf, cockle, heron,
marram, samphire, skiff, starfish, whelk, buoy`.

### 6.3 Reactions (8) and house-rule name ideas (12)

`REACTIONS`: `heart` ❤️ "Love it", `wow` 😮 "Whoa", `laugh` 😂 "Ha!", `clap` 👏 "Nice one", `ouch` 🙈 "Ouch",
`think` 🤔 "Hmm", `cheeky` 😏 "Cheeky", `otter` 🦦 "Otter approved". One reaction per member per commit;
choosing the same one again removes it.

`RULE_NAME_IDEAS: readonly string[]` (the shell offers them as tappable suggestions; 12 entries, each at most
24 characters, warm and assumption-free). Examples: "Kitchen-table rules", "Rainy Sunday rules", "The way we
always play", "Sofa rules", "Quick before dinner", "No mercy (friendly)", "Tent rules", "Slow morning rules".

### 6.4 Notification, feed and ledger copy (`copy.ts`; `{title}` is the catalog title, names are display names)

| Use | Text |
|---|---|
| Turn, new match | title "Your turn in {title}" · body "{name} set up a new game." |
| Turn, with scores | body "{name} made a move · {a} – {b}" |
| Turn, plain | body "{name} made a move." |
| Turn, with a postcard | body "{name} made a move and left a postcard." (the postcard text itself waits for Catch-up) |
| Turn, team mode | title "Your go against the Tide in {title}" · body "{name} moved, and the Tide answered." |
| Over, you won | "You took {title}!" · "Well played, both. Fancy a rematch?" |
| Over, they won | "{title} goes to {name}" · "Well played, both. Fancy a rematch?" |
| Over, draw | "{title} ended level" · "Honours even." |
| Over, called | "{name} called it — {title} is yours" |
| Over, called off | "{name} put {title} away" · "No harm done — start a fresh one whenever you like." |
| Draw offer | "{name} suggests calling {title} a draw" · "Have a look when you like." |
| Oops request | "{name} asks: may I take that last move back?" |
| Feed, win | "finished {title} — this one goes to {winner}, {a} – {b}" (score part only when the game has scores) |
| Feed, draw | "played {title} to a draw" |
| Feed, with a feat | the line above + " · {feat line}" (first feed-worthy feat only) |
| Feed, duet | "played a {title} duet and scored {score}" |
| Feed, team win at Surge | "beat the Tide at {title} on Surge, together" |
| Feed, passport | "stamped {title} in the Table Passport" |
| Ledger reasons | "Finished a match", "Played together", "Beat the Tide together", "Table Passport stamp", "Series decided", "Practice game" |

Never written anywhere: "you lost", "forfeit", "waiting for you", counts of days since a move.

### 6.5 Messages returned by the kit (`PlayResult.message`, `notice.text`)

| Key | Text |
|---|---|
| `stale` | "The table changed while you were moving — here is the latest. Have another look." |
| `offline` | "You're offline. Your move will be ready to play when you're back." |
| `not-your-turn` | "Hold on — it's {name}'s go." |
| `shelved` | "This one is on the Back Shelf. Bring it back to keep playing." |
| `over` | "This game is already finished." |
| `busy` | "One moment — still sending your last move." |
| `illegal` (fallback when the engine gave no reason) | "That move isn't allowed here." |
| notice `retracted` | "{name} took that one back." |
| notice `forced` | "Only one move there, so the table played it for you." |
| notice `declined` | "Not a draw yet — play on." |
| error `version` | "This match was started with an older set of rules. You can put it away and start a fresh one." |
| error `corrupt` / `engine` | "Something is off with this match. Nothing is lost elsewhere — you can put this one away." |
| `unpaired` | "Your partner hasn't joined the Raft yet — the Tide is up for a game in the meantime." |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

- **Rewards:** exactly the table in 4.18. Equal Shells for both partners whatever the outcome; Pearls only for
  together wins (team win, top-tier duet, first-ever finished game of a title, a decided series). Games never
  call `rewards` themselves. All grants carry keys; the platform's daily caps apply on top.
- **Notifications:** "your turn" once per seat flip with collapse key `turn:<matchId>`; one `info` item when a
  match ends (`over:<matchId>`); requests as `info` items (`ask:<matchId>`), cleared when answered. Nothing for
  reactions, postcards alone, shelving, quiet matches or solo play. The kit never sends a nudge.
- **Feed:** one line per finished, rewarded, not-called partner match; duet results; team wins at Surge;
  passport stamps; decided series. Solo games, call-its, called-off and shelved matches never post.
- **Stats:** per game for each member: plays, wins, losses, draws, best and total score (no score where the row says `best: 'low'`), split by mode
  (`live`, `first`, `second`, `first-hs`, `second-hs`, `duet`, `team-win`, `team-loss`, and bot level for solo).
  Domain counters under `table-core-kit`: `finished`, `team-win`, `passport`. Head-to-head for screens comes
  from `headToHead(useResults({ game }))`, which is richer than the platform's counter and is the source of
  truth for the hub's records and trophies.

---

## 8. Juice and delight

The kit is headless: it plays no sound and draws nothing. It makes delight possible by handing the shell the
right things at the right moment.

- **`catchUp`** gives the partner's events one unit at a time with a ready-made line each and the postcard, so
  the shell can let the partner's otter "make" the move. `catchUp.live` tells it to skip the interstitial.
- **`justPlayed`** fires the moment I tap when the move reveals nothing, so my piece lands with no network wait. A roll or
  a draw fires it when the server has the move; the short `busy` before it is the dice rattling in the cup. `by: 'tide'`
  and `by: 'auto'` let the shell use a different paw and a toast.
- **`notice`** carries the small human moments: a move taken back, a forced move played for you, a declined
  draw. Each has a `key` so it animates once.
- **Cue mapping the shell should use** (documented here so every game sounds the same): my commit → `sfx
  'place'` + `haptics.light`; partner's event → `sfx 'slide'`; undo → `sfx 'whoosh'`; forced → `sfx 'tick'`;
  win → `sfx 'win'` + `celebrate('confetti')`; loss → no sting, just `sfx 'tap'`; draw and duet →
  `sfx 'success'`; passport stamp → `celebrate('shells')`; a Pearl → `celebrate('pearls')`.
- **Otter cameos:** `seats[i].otter` is the member's `OtterLook` for the turn bar and Catch-up; the Tide and
  the "You two" seat have `otter: null` and the shell draws a wave or the pair.
- **Seed words** are small poetry: four sea words per match that the two can read to each other.
- **Live grace:** the 3.5-second seen delay means a slip in the same room can be laughed off and taken back.

---

## 9. Accessibility and settings

- **Comfort settings** (per member, synced, shared document) are the domain's accessibility switchboard:
  confirm policy, drag on/off, animation speed including off, auto-play of forced moves, learner hints,
  left-handed layout, piece style, board theme, four-colour suits, large-index cards, card back, dice skin.
  The kit stores and resolves them; the kits that draw honour them.
- **Screen readers:** `catchUp.lines`, `session.describe(e)` and `history()` give a complete text account of
  every move, already masked, for the shell's polite live region and move log. `PlayResult.message` and
  `notice.text` are full sentences. Illegal moves always come with a reason.
- **No time pressure anywhere.** The only timers are the 3-second undo window (which only ever adds an option)
  and bot pacing, which drops to zero when speed is `'off'`.
- **Confirmation guard:** cells under 36 px always preview first unless the member has chosen `'never'`.
- **Colour independence:** stable seats let the drawing kits bind a pattern and shape to each partner for good.
- **Reduced motion** is the drawing kits' job; the kit's pacing constants (600 ms forced delay, 350 ms bot
  delay) are skipped when speed is `'off'`.
- **Privacy:** solo documents and the solo-day counter are private. Comfort, rules, results and matches are
  shared by design. The seen marker records only "has watched commit n"; the kit exposes it solely as
  `canUndo` and never as a timestamp or a "read" receipt.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-core-kit` is clean: no type errors in the kit, all its unit tests pass, and
   nothing in the pure files (`types`, `seed`, `seal`, `machine`, `results.logic`, `rules`, `comfort.logic`,
   `catalog`, `testing`) imports React, the SDK or `window`.
2. Seed stream: the six golden vectors in 4.2 pass; `fork` is independent of `cur.n`; 120,000 dice from 200
   seeds give a chi-square under 20 against uniform; `nextInts` rejects `max < 1` and non-integers.
3. `seal` / `unseal` round-trip arbitrary JSON including non-ASCII names; the golden vector in 4.3 passes;
   different keys give different text; the sealed text of a 52-card hand object contains none of its numbers
   as readable digits.
4. `fuzzSelfPlay(highRoll, { games: 500 … })` finishes 500 games, and a deliberately broken fixture (mutating
   `apply`, non-JSON state, `toMove` null without an outcome, `forced` outside `legalMoves`, `encode` that
   does not round-trip) fails with a message naming the broken law.
5. Commit machine: a plan increases `commitNo` by its number of steps; several commits by one seat produce
   exactly one "partner newly awaiting" flip; `lastRun` appends within a run and restarts on a flip; a
   revealing plan removes `back`; the 61st event truncates.
6. Undo eligibility returns each value of the table in 4.8 for a constructed document, including: unseen →
   `'free'`; unseen, both present, under 3 s → `'live'`; seen → `'ask'` (`'no'` with `oops` off); after the partner's reply →
   `'no'`; reveal move → `'no'`. Undo leaves `commitNo` unchanged and the next commit takes the next number.
7. Conflict handling with the fake two-phone server: both phones commit in a `'both'` phase in the same tick;
   one batch wins, the other retries automatically, both parts are in the final state, and neither `play`
   resolves with an error.
8. A commit racing a seen-marker merge retries as benign and succeeds; a commit racing the partner's
   "Call it" resolves `'stale'` and the session shows the finished match.
9. Hidden game fixture (a tiny draw-a-card game): the object returned as `session.view`, `catchUp.events` and
   `history()` on phone B contains no card id from A's hand or the stock; the stored document contains
   `$sealed` values and no plain `hand` array; the bot chooser receives only the Tide's masked view.
10. Two-phone scenario (fake server in vitest, and again in `table-four-in-a-row`'s `e2e.play.mjs`): A creates
    a match and plays; B is offline. B connects, opens the link from the "your turn" item, gets `catchUp`
    with A's events, `markSeen` runs, B plays; A's phone shows B's move as a live or cached catch-up. A
    commits, undoes before B looks, commits something else: B's catch-up shows only the final move and B's
    inbox holds exactly one "your turn" item.
11. Finishing a partner match writes exactly one result record even when both phones observe the finish at
    once; each phone grants its own member `4 × w` Shells once (a second settle run on a second device or
    after a reload grants nothing), also when the two phones sit in different time zones and the match is a top-tier
    duet (one Pearl, not two); the Bond XP grant and the feed line exist exactly once; the winner's and
    the loser's Shells are equal.
12. Floor rules, with `payFor` (a Go First Catch won after 3 commits each is paid at weight 1; the same count on the full
    board is not paid): "Call it" below the floor gives status `abandoned`, no record, no grants, no feed;
    at or above the floor it gives a record with `called: true`, equal Shells and no feed line.
13. The first rewarded partner result of a game sets `passport`, pays the stamp grants once and posts the
    stamp line; the second result of the same game does not.
14. `headToHead` on a fixture list returns the expected `played`, `wins`, `draws`, `form` (newest first, ten
    at most), `byFirstSeat`, separate head-start counts, and `lopsided` only at 5 of the last 6.
15. Solo: with the network off, a full fixture game against a scripted chooser plays to the end, survives a
    remount mid-game (the pump resumes when the Tide is to move), undo steps back to my previous decision,
    the document is private, stats are recorded with `vs: 'ai'`, and the sixth finished game of a day grants
    no Shell.
16. Rolls are stable: in the dice fixture, phone B computes the same dice as phone A from the synced document,
    and discarding the session before the write and rolling again yields the same dice.
17. `confirmPolicy` returns the result of every row of 4.17; `useComfort` shows a patch immediately while
    offline and keeps unknown stored keys.
18. Our Rules: `normalizeRules` drops unknown keys and repairs bad values; `ruleChips` lists only non-default
    choices; saving on A appears on B; a running match keeps the rules it started with.
19. Catalog: 28 entries; every assertion in 6.1 passes; `availableModes` hides modes whose capability is off.
20. Shelving on A makes the session `shelved` on both phones and clears the turn item; unshelving on B re-sends
    "your turn" to whoever is to move. A match untouched for 15 days is still active and is flagged `quiet`.
21. **Nothing is shown before it is certain.** In the draw-a-card fixture with a slowed connection, `play(draw)` sets
    `busy` while `view`, `justPlayed` and `toMove` stay unchanged; after the answer all change in one snapshot. With the
    connection cut during the write no snapshot ever contained the card. A `'both'`-phase retry shows only the final
    values. A move that reveals nothing still appears at once, and so does every solo move.
22. `recordLiveResult` called by both phones in the same second creates one record, pays each partner once and answers
    `'recorded'` and `'already'`; it refuses a game that is not live. `recordPractice` twice with one key counts once.
23. `personalBest` returns the lowest Golf total for one preset and ignores called, head-start and other-preset results.

---

## 11. Build notes

### 11.1 Size and file breakdown (`src/kits/table-core-kit/`)

| File | Contents | Lines (about) |
|---|---|---|
| `index.ts` | the public exports of section 3, nothing else | 60 |
| `types.ts` | every exported type; document shapes of section 5 | 230 |
| `seed.ts`, `seedWords.ts` | 4.2; the 256 words | 90 + 40 |
| `seal.ts` | 4.3, `maskFor`, `maskEvents`, canonical JSON | 80 |
| `machine.ts` | pure: `planCommit`, `planUndo`, `awaiting`, `buildLastRun`, `undoEligibility`, ask / shelve / call-it transitions, `fitId` | 380 |
| `port.ts` | the only file that imports `@/core/sdk`, `@/core/services`, `@/core/nav` and `@/core/match`: `TablePort` interface, the real port, envelope builders | 170 |
| `session.ts` | the session store (subscribe / snapshot): loading, overlay, actions, conflict retries, forced pump, presence, ghost | 380 |
| `useTableSession.ts`, `useSoloSession.ts` | hooks over the store with `useSyncExternalStore`; solo store and bot pump | 90 + 220 |
| `matches.ts` | `createTableMatch`, rematch, `matchLink`, index writes, `useTableMatches`, `keepMatch`, `tidyPlan` | 230 |
| `rules.ts`, `comfort.ts` | 4.16, 4.17 | 110 + 90 |
| `catalog.ts` | 6.1 | 220 |
| `results.logic.ts`, `results.ts` | pure `buildResult`, `payoutFor`, `feedLine`, `headToHead`; settle runner, `useResults` | 230 + 140 |
| `copy.ts` | 6.3 – 6.5 | 90 |
| `testing.ts` | `fuzzSelfPlay`, `replay` | 160 |
| `fixtures/` | `highRoll.ts`, `peekDraw.ts` (hidden fixture), `fakePort.ts` (in-memory two-phone server with revisions, compare-and-set, merges, offline switch) | 250 |
| `*.test.ts` | section 11.2 | 600 |
| `README.md` | API with examples, deviations, capability flags | — |

Kits have no manifest, route or `e2e.play.mjs`; the two-phone browser run happens in the reference module
`table-four-in-a-row`.

Build order inside the kit, so the other five kits and the first games can compile from the first hour:
(1) `types.ts`, `index.ts` and `TABLE_CAPS` with the v1 values; (2) `seed`, `seal`, `testing`, `catalog`,
`rules`, `comfort` (pure, immediately usable by game builders); (3) `machine` with tests; (4) `port`,
`session`, hooks; (5) results pipeline; (6) solo; (7) riders.

### 11.2 Pure units that need unit tests

`seed.test.ts` (golden vectors, bias, fork, shuffle is a permutation), `seal.test.ts`, `machine.test.ts`
(commit plans, follow-up steps, flips, `lastRun`, seen, benign-conflict classification), `undo.test.ts`
(the eligibility table, restore, number reuse), `asks.test.ts` (draw offer lifecycle, call-it floor, shelve),
`results.test.ts` (floor, `payoutFor` for every row of 4.18, feed lines, passport, `headToHead`),
`rules.test.ts`, `comfort.test.ts` (`confirmPolicy` rows), `catalog.test.ts`, `testing.test.ts` (broken
fixtures are caught), `session.test.ts` (fake two phones: scenarios 7–11 and 20 of the checklist),
`solo.test.ts` (pump, epoch cancel, undo, daily Shell cap).

### 11.3 The Match kit adapter (the main risk)

Read against `src/core/match/` as it stands while this spec was written:

- `engine.play` accepts a move only from the seat whose turn it is, so undo, seen markers, requests and
  shelving cannot go through it.
- Its `'both'` turn means "store sealed moves until both have moved", while the table needs each seat's part
  applied at once.
- Its `settle` pays a winner bonus and uses its own keys; its `cleanup` puts away matches that are 21 days
  quiet. Both contradict the table's laws (equal Shells, no time-outs).
- Its document shape, `isMatchDoc`, `fitId`, the `turn:<matchId>` notification key and the deterministic
  rematch id are all compatible with what the table needs.

Decision for v1: this kit **writes its own documents with `db.batch` and reuses the Match kit's document
envelope and conventions**, and never calls `engine.play`, `settle` or `cleanup`. `port.ts` is the only file
that knows this. Its interface is small — `get / load / batch / merge / subscribe`, `me / partner / members`,
`now / newId`, `notifyPartner / clearNotice`, `grant`, `recordStats`, `post`, `presence / setPresence`,
`channel`, `link`, `isConflict / isOffline` — and `fixtures/fakePort.ts` implements the same interface for
tests. If the Match kit later gains an opaque-payload commit with a seat-flip flag (Overview §5.5 ask 1), only
the bodies in `port.ts` change. If the envelope ever becomes a problem (for example a platform screen that
calls `cleanup` on every `*.matches` collection), the fallback is to drop the envelope fields and keep
`table` in a plain document; no caller of this kit notices. The builder should file
`docs/requests/table-core-kit--match-kit.md` describing the three mismatches above.

### 11.4 Other risks

- **`db.batch` atomicity** carries the design (match + turns + index + result in one write). If a batch with
  `ifRev` turns out not to be all-or-nothing, write the match document first and the rest as plain writes
  after it; the result record's `ifRev: 0` still guarantees a single record.
- **Reading the partner's comfort document** for auto-forced follow-ups needs that collection loaded; the
  session loads `table-core-kit.comfort` on mount and treats a missing document as the defaults.
- **Engine bugs in a live match** must not strand a couple: the `'no-moves'` draw and the `'engine'` error
  phase with "put it away" exist for that.
- **Document size:** `back` doubles the stored state. If a game's state approaches 16 KB the game should keep
  derived data out of its state.
- **Offline feel:** partner moves need the server. v1 says so plainly; queued moves are a later item.

### 11.5 v1 versus later

**v1 (must):** contract and laws; seed streams and words; sealing and masking; `createTableMatch`; partner
sessions with optimistic overlay, compare-and-set commits, several commits per turn, follow-up forced steps,
seat-flip notifications, `lastRun` / Catch-up / seen markers, free and live undo, draw offers, call it, shelve,
rematch with loser-starts, stake text; the index and `useTableMatches`; solo sessions with the bot pump; Our
Rules; comfort and `confirmPolicy`; the catalog; the result pipeline with rewards, feed, stats, passport flag
and `headToHead`; `fuzzSelfPlay` and `replay`; housekeeping. `TABLE_CAPS` in v1:
`{ partner: true, solo: true, notes: true, reactions: true, headStart: true, team: false, tabletop: false,
ghost: true, oops: true, series: false, verify: true }`. Postcards (`extra.note`, trimmed to 80 characters,
stored on the turn document and in `lastRun.note`), reactions (a merge on a turn document) and passing
`headStart` through to `setup` and the record are a few lines each and are in v1.

**Riders** (each has its capability flag): `verify` (4.21), `ghost` (4.11) and `oops` (4.9) are built and on. `series`
(4.20) is next.

**Later:** team mode (4.13), one-phone mode (4.14), queued offline moves that send themselves on reconnect,
pointer and emote channel messages, per-match move-list archive beyond 60 days, a platform sealed-set or
server-stamped rolls behind `seal` and `u32`, two-party seed shaking.

Capability-gated members exist in the types from day one. Until built, `createTableMatch` with a mode whose
flag is off throws `TableError('unavailable')` and `startSeries` rejects the same way. With `oops`, `ghost` or `verify`
off, `canUndo` never returns `'ask'`, `sendGhost` does nothing and the shell's menu hides the check, because the shell
reads `TABLE_CAPS`. Nothing pretends to work.

### 11.6 Additions and decisions beyond the Overview §4.1 sketch (for the sibling specs)

1. `Outcome` has a third kind, `together`, for duet presets.
2. Events may carry `secret`; optional `TableGame.eventFor`. Without one of these a hidden game would leak
   drawn cards through Catch-up.
3. `TableSession` gains `game`, `errorKind`, `commitNo`, `scores`, `calledOff`, `online`, `busy`,
   `justPlayed`, `asking`, `canOfferDraw`, `describe`, `notice` / `dismissNotice`, `stake`, `presetId`,
   `headStart`, `botLevel`, `tags`; `catchUp` gains `key`, `by`, `lines`, `live`, `truncated`; `play` resolves
   with events and a wider set of failure reasons; `useSoloSession` adds `empty`.
4. `useTableSession` accepts `feats` so the pipeline can record them (the shell passes `def.feats`).
5. New: `useTableMatches`, `MatchSummary`, `keepMatch`, `matchLink`, `availableModes`, `TABLE_CAPS`,
   `REACTIONS`, `normalizeRules`, `applyPreset`, `matchPreset`, `useLearnerHints`, `nextInt`, `DEFAULT_COMFORT`.
6. New collection `table-core-kit.index` (one row per match) so lobbies and the hub read one collection
   instead of 28; `table-core-kit.solo-day`.
7. Payload changes: `commitNo` is monotonic and survives undo; `back` snapshot replaces replay-based undo;
   `liveBy`, `firstSeat`, `scores`, `drawAsked`, `oops`, `us`, `teamNext`; `lastRun` gains `to`, `at`,
   `truncated`. Turn document ids are zero-padded.
8. Seats are stable per member across all matches; who starts is `firstSeat`.
9. Seeds are a self-contained counter stream (4.2) rather than a wrapper over the Game kit generator, so the
   stream can never shift under a platform change and rules files stay import-free for workers.
10. The live channel is `table-core-kit.live.<matchId>` (a colon is not a legal channel character).
11. `ResultRecord` gains `weight`, `stake`, `seriesId`, `called`, `passport`, `featLines`, `featsDone`,
    `settled`; `rewarded` means "met the commit floor". `headToHead` gains `played` and `headStart`.
12. `replay` accepts seat-tagged moves (needed for `'both'` phases) and a head start; `fuzzSelfPlay` returns
    win, draw and together counts.
13. Passport stamp rewards are granted by this pipeline (the hub still draws the passport from results);
    trophy hand-overs and Tonight's Table rewards remain the hub's.
14. Finished matches keep their move list for 60 days; result records are permanent.

### 11.7 Changes

**26 December 2026 (review).** The kit was already built when this was written. Items 1 to 5 need code; the others only bring
this text in line with it.

1. **Moves that reveal are no longer shown early** (4.5 steps 8 and 10, checklist 21). Today `session.ts` sets the overlay
   and `justPlayed` for every move. Asked by the lead and by `table-dice-kit`, `table-yacht` A1 and `table-deciders` A1. Views
   that wait for `session.busy` to clear stay correct and need no change.
2. **Weight and floor per preset** (`payFor`, 3.7, 4.18): use it in `commitFloor`, `buildResult` and the two places in
   `solo.ts`. `commitFloor` therefore takes the preset id.
3. **Catalog rows** (6.1). Floors: Four in a Row 3, Code Breaker 2, Golf 5, Liar's Dice 2, Gomoku 4, Lagoon Lap 4; Go per
   preset. New presets `one-hand` (Gin Rummy, Rummy) and `single` (Dominoes). Minutes [5, 30] for both rummies.
   Code Breaker is partner only for now; The Decider is not hidden. Unshipped presets are marked `later`, and the row
   test that allows only the id `quick` for the kind `quick` changes with them.
4. **`recordLiveResult`, `recordPractice`, `personalBest`, `best: 'low'`** (3.7, 4.18). Speed no longer needs its
   `scoreCard` fallback once these land.
5. **Shared Pearl keys use the UTC date** instead of each phone's own day (4.18).
6. `TABLE_CAPS` has `verify`, `ghost` and `oops` on; `lastRun.steps` and the `catchUp` key are as built (4.7).
7. Also built and exported: `shelveMatch`, `unshelveMatch`, `offerMatchDraw`, `answerMatchDraw` (each `(game, matchId)`),
   `canonicalJson`, `maskFor`, `maskEvents`, `ERROR_TEXT`; `MatchSummary.commitNo` and `.ask`; `TableSession.rematchId`;
   `SoloDoc.calledOff` and `.ack`. `TurnRecord.move` is null for the other seat's moves while a hidden game runs.
8. Not added: `mode` in `SetupContext` (`table-yacht` A3). Replays would have to carry it too; Yacht's separate solo
   definition does the job.
