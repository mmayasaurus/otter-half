# `word-duo-kit` — Duo Patterns

Kind: kit · Size: M (upper end) · Priority: 1 · Depends on: the platform only (`@/core/*`). No domain kits.
Lives in `src/kits/word-duo-kit/`. Consumers: every `word-` feature.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3.4 to 3.8, 4.4, 5, 6.2).

Contents: 1 Summary · 2 Two-player model · 3 Public API · 4 Rules and mechanics · 5 Data model ·
6 Content · 7 Rewards, notifications, feed, stats · 8 Juice · 9 Accessibility and settings ·
10 Acceptance checklist · 11 Build notes

---

## 1. Summary and fantasy

Duo Patterns is the plumbing that makes every word game feel like it was made for two people who are rarely
free at the same minute. It gives the Word Shore one shared day, one stored copy of each puzzle, a curtain that
lifts on both results at once, a replay of your partner's run to race against, hints that arrive as gifts,
puzzles sent like letters, and one uniform way to say "we finished something" to the rest of the app.

Nothing in it is about letters. It owns seven small patterns and the handful of components that belong to them,
so that thirteen features do not each invent their own way to wait for a partner.

The feeling it protects: playing at 8 am and at 9 pm is still playing together, and nobody ever stares at a
screen that says only "waiting".

---

## 2. Modes and two-player model

The kit has no modes of its own. It implements five of the domain's two-player models (overview section 2) and
two services. For each: what partner A and partner B see, how the phones stay in step, and what happens when one
of them is away.

| Part | Model | Sync mechanism | Partner away or offline |
|------|-------|----------------|-------------------------|
| 1 Raft day | shared clock | one config document, created with compare-and-set, read from cache by both | Works from cache forever after the first sync |
| 2 Stored puzzles | same puzzle for both | create-if-absent (compare-and-set against revision 0); the second phone reads | The first opener needs the server once; later opens work offline from cache; practice puzzles never need the server |
| 3 Sealed compare | B, G | one result document per partner; casual (shared, obfuscated, hidden by the kit) or strict (platform sealed documents, revealed by the server) | Play and submit any time, also offline; the waiting panel offers three things to do; a round with a closing time opens whatever exists once it closes |
| 4 Ghost runs | F | one compact event-list document per partner per round | Leave a run; the partner races it whenever; no realtime channel involved |
| 5 Hint gifts | gifts | one small shared document per gift | Gifts queue as documents and arrive on the next sync |
| 6 Puzzle mail | C | one shared mail document plus an optional private secret document | Solve offline; status syncs later; the secret opens when the author's phone is next online |
| 7 Moments and tally | services | platform rewards, stats, activity with idempotency keys; one tally document per year | Everything is an optimistic write and is delivered later |

No part of the kit uses realtime channels or presence in v1. Everything is documents, so every state survives a
reload on either phone and neither partner ever has to be online at the same time as the other.

### 2.1 What each partner sees: sealed compare (the main ritual)

Example: a daily round in casual sealing. Robin plays in the morning, Sam at night.

| Moment | Robin's phone | Sam's phone |
|--------|---------------|-------------|
| Robin finishes | `submit` writes Robin's result. Phase `waiting`: `SealedWaiting` shows Robin's own result, "Sealed until Sam plays.", a one-line tease field and three things to do | Nothing is pushed (no "your partner played" notification, by domain rule) |
| Sam opens the game | — | Phase `partner-in`: the lobby can show "Robin has played. Theirs is sealed until you do." and Robin's tease |
| Sam finishes | An inbox item "The reveal is ready" (one per round) | `submit` completes the pair. Phase `ready` at once, even if Robin's phone is off: `SealedRevealCard` plays |
| Robin opens the link | Phase `ready`: the same card plays; the inbox item clears | Phase `seen` |
| Sam never plays; the round closes | Phase `closed`: "Just you on this one. It still counts." with Robin's result | Phase `closed`: Robin's result is viewable as a plain card (no curtain); Sam can no longer submit |

Both online and finishing within seconds of each other: each phone reaches `ready` on its own as soon as the
other result document arrives (about a second). There is no coordination step and no host.

Offline cases: a submit made offline is queued; the phase is computed from the local cache, so a second finisher
who is offline still gets the reveal immediately in casual sealing if the partner's result was already cached.
In strict sealing the reveal needs the server (phase `opening`, "Opens the moment you are back online").

Not paired yet (`usePartner() === null`): every hook works; `theirDone` is always false; `SealedWaiting`
replaces its headline with the not-paired line (section 6) and still shows the three actions.

### 2.2 What each partner sees: the other parts

- **Stored puzzle.** Whoever opens first sees a short shimmer (generation plus one server round trip, typically
  under half a second) and then the puzzle. The other partner always sees exactly those letters, whatever build
  their phone runs. If both open in the same second, one create wins, the other phone silently adopts the winner.
- **Ghost run.** Robin plays a timed round; the recorder notes each found word with its millisecond offset.
  Sam later starts the same round; a `GhostBar` shows Robin's otter advancing as the clock passes each of
  Robin's events. Sam's own run is saved the same way, so Robin can later watch Sam's bar against their own.
- **Hint gift.** Robin, who already knows the answer, sends a hint. Sam gets one inbox item and a small gift
  marker in the game; the hint stays wrapped until Sam chooses to unwrap it. Robin sees "Unwrapped" afterwards.
- **Puzzle mail.** Robin sends a made-for-you puzzle. Sam gets an inbox item, the mail shows as "New", then
  "Opened", then "Solved" or "Let go". If Robin attached a secret (for example the full note), it opens for Sam
  once Sam has finished and Robin's phone has next been online with the feature or its widget mounted.

---

## 3. Public API

Everything below is exported from `src/kits/word-duo-kit/index.ts`. Nothing else is public. All ids, module ids
and keys must match `[A-Za-z0-9._-]` (platform rule); the kit throws `DuoError('invalid')` otherwise.

Platform alignment (the overview's sketch in 4.4 was written before `docs/PLATFORM.md`; these are the settled
differences, all inside this kit):

| Overview sketch | This spec | Why |
|-----------------|-----------|-----|
| `strict` = private documents revealed by the author | `strict` = platform **sealed** documents (`WriteOpts.sealed`), revealed by the server when both exist | PLATFORM 7 provides the server-side reveal the overview hoped for (3.4, last paragraph) |
| ids `<round>:<member>` | ids `r.<round>.<member>` | `:` is not a legal id character |
| Raft day "from the platform's local-day helper" | the kit pins one Raft time zone in its own config document | the platform's `day` helper is device-local; a Raft-wide day needs a pinned zone |
| `WordEvent` without an id | `finished` and `together` carry `ref` | idempotency keys for rewards and feed |
| `GhostEvent { t, k, v }` | adds optional `s` (cumulative score) | halves the event count; makes `ghostAt` exact |
| `usePuzzle(moduleId, key, generate)` | adds a fourth `opts` argument | the kit cannot import `word-kit`, so versions are passed in |
| `wordMoment(): Promise<void>` | returns what was granted | lets features show reward chips |
| "amounts stay in platform config" | amounts live in one table in this kit's `config.ts` | `rewards.grant` in PLATFORM 11 takes amounts; the table is deleted when the platform accepts reward keys |

### 3.0 Shared types and errors

```ts
import type { Json, Member } from '@/core/sdk';
/** What a feature may store: Json, or a value typed with an `interface` (TypeScript rejects those as Json). */
export type JsonLike = Json | object;
export type MemberId = string;
export type DayKey = string;                         // 'YYYY-MM-DD'

export type DuoErrorCode =
  | 'invalid'            // bad id, key, text or shape
  | 'too-large'          // a size limit in section 4.9 was exceeded
  | 'closed'             // sealed round no longer accepts results
  | 'already-submitted'  // sealed result or ghost already exists
  | 'limit'              // hint or mail count limit reached
  | 'forbidden'          // wrong actor for a mail transition, or recall after opening
  | 'not-ready';         // recorder not started, session not ready
export class DuoError extends Error { readonly code: DuoErrorCode }

export interface DuoNotice { title?: string; body?: string; link?: string }   // link from link() in @/core/nav
export interface DuoAction { label: string; hint?: string; icon?: string /* one emoji */;
  href?: string /* absolute in-app path */; onPress?: () => void }
```

`OfflineError` and `ConflictError` from `@/core/sdk` pass through unchanged where a call needs the server
(marked "server" below). Every other write is optimistic and resolves as soon as it is applied locally.

### 3.1 Raft day and seeds

```ts
export const ROLLOVER_HOUR = 4;
export const CLOSE_GRACE_MS = 30 * 60_000;

export function raftDayKey(atServerMs?: number): DayKey;       // default now(); sync, reads the cached config
export function raftDayStart(dayKey: DayKey): number;          // server ms at which that Raft day begins
export function raftDayClose(dayKey: DayKey): number;          // raftDayStart(next day) + CLOSE_GRACE_MS
export function raftSeed(moduleId: string, kind: string, key: string): number;      // unsigned 32-bit
export function dailySeed(moduleId: string, kind: string, dayKey: DayKey): number;  // = raftSeed(...)

export interface RaftDay {
  dayKey: DayKey;                // re-renders at rollover and when the app returns to the foreground
  ready: boolean;                // the Raft zone is known (config document in cache)
  provisional: boolean;          // true while the device zone is standing in (first run, offline)
  zone: string;                  // IANA zone in use
  nextRolloverAt: number;        // server ms
  setZone(zone: string): Promise<void>;                        // server (compare-and-set)
}
export function useRaftDay(): RaftDay;

// Pure forms (unit-tested; no platform access)
export interface RaftDayConfig { zone: string; offsetMin: number; rolloverHour: number; floorKey?: DayKey }
export function dayKeyAt(ms: number, cfg: RaftDayConfig): DayKey;
export function dayStartAt(dayKey: DayKey, cfg: RaftDayConfig): number;
```

### 3.2 Stored puzzles

```ts
export interface StoredPuzzle<T> {
  key: string; kind: string; seed: number; payload: T;
  genVersion: number; dictVersion: string;
  createdBy: MemberId; createdAt: number;
  tease?: { by: MemberId; text: string; at: number };
}
export interface PuzzleOpts {
  kind?: string;                 // default 'daily'; use 'practice', 'archive' ... for anything else
  genVersion: number;            // word-puzzle-kit GEN_VERSION (or the feature's own generator version)
  dictVersion: string;           // Dictionary.version; '' when no dictionary is involved
  enabled?: boolean;             // default true; pass false until the dictionary and useRaftDay().ready are ready
  scope?: 'raft' | 'local';      // 'raft' (default): stored and shared. 'local': generated on this phone, never stored
}
export type PuzzleStatus = 'idle' | 'loading' | 'ready' | 'offline' | 'error';

export function usePuzzle<T extends JsonLike>(moduleId: string, key: string,
  generate: (seed: number) => T, opts: PuzzleOpts): {
    puzzle: StoredPuzzle<T> | null; status: PuzzleStatus;
    createdByMe: boolean;
    versionSkew: boolean;        // stored genVersion or dictVersion differs from opts: informational only
    retry(): void;
    setTease(text: string): Promise<void>;
  };
export function ensurePuzzle<T extends JsonLike>(moduleId: string, key: string,
  generate: (seed: number) => T, opts: PuzzleOpts): Promise<StoredPuzzle<T>>;   // server on first create
```

### 3.3 Sealed compare

```ts
export type Sealing = 'casual' | 'strict';
export type SealedPhase =
  | 'idle'        // nobody has submitted
  | 'partner-in'  // partner has, I have not
  | 'waiting'     // I have, partner has not
  | 'opening'     // both have; partner's result not readable yet (strict, waiting for the server)
  | 'ready'       // both have; reveal not watched on this device yet
  | 'seen'        // both have; reveal watched
  | 'closed';     // round closed with at most one result

export interface SealedRound<R> {
  id: string; sealing: Sealing; loading: boolean;
  phase: SealedPhase;
  mine: R | null;
  theirs: R | null;                       // null until readable (see 4.3)
  myDone: boolean; theirDone: boolean;    // a real result exists
  revealed: boolean;                      // theirs !== null
  closed: boolean;
  mineAt: number | null; theirsAt: number | null;
}
export interface SealedOpts {
  sealing?: Sealing;             // default 'casual'
  closesAt?: number;             // server ms; dailies pass raftDayClose(dayKey). Omit for open-ended rounds
  notify?: DuoNotice | false;    // "reveal is ready" notice sent by the second finisher; default copy if omitted
}
export function useSealedRound<R extends JsonLike>(moduleId: string, roundId: string, opts?: SealedOpts): {
  round: SealedRound<R>;
  submit(result: R): Promise<{ completedPair: boolean }>;
  forceReveal(): Promise<void>;  // close the round for both partners now
  markSeen(): void;              // called when the reveal card finishes; clears the inbox item
};

// Pure forms (unit-tested)
export function sealedPhase(i: { myDone: boolean; theirDone: boolean; theirsReadable: boolean;
  closed: boolean; seen: boolean }): SealedPhase;
export function sealBlob(value: JsonLike, salt: string): string;
export function openBlob<T>(blob: string, salt: string): T | null;        // null when corrupt
```

```tsx
<SealedRevealCard
  title={string}
  left={ReactNode} right={ReactNode}            // left = me, right = partner unless members are given
  leftMember?: Member rightMember?: Member
  verdict?: ReactNode
  verdictTone?: 'win' | 'loss' | 'draw' | 'together' | 'neutral'   // default 'neutral'
  ready?: boolean                               // default true; false keeps the curtain shut ("Unsealing")
  instant?: boolean                             // skip curtain and countdown (archive views)
  stack?: boolean                               // slots one above the other, for wide content
  footer?: ReactNode
  onDone={() => void} />

<SealedWaiting
  round={SealedRound<unknown>}
  moduleId={string}
  mine?: ReactNode                              // my own result, shown openly
  actions={[DuoAction, ...DuoAction[]]}         // 1 to 3 from the feature; the first should be solo practice
  tease?: { current?: { by: MemberId; text: string }; onSend(text: string): void }
  closesAt?: number />                          // shows "Opens for both of you at 4:30 am at the latest"

<TeaseBanner tease={{ by: MemberId; text: string }} />   // for the partner's pre-play screen
export function duoLine(kind: DuoLineKind, roundId: string, vars?: Record<string, string | number>): string;
```

### 3.4 Ghost runs

```ts
export interface GhostEvent { t: number; k: string; v?: string | number; s?: number }
export interface GhostRun { by: MemberId; events: GhostEvent[]; durationMs: number; finalScore: number;
  truncated?: boolean }
export interface GhostRecorder {
  readonly running: boolean;
  start(): void;
  mark(k: string, v?: string | number, score?: number): void;   // score = cumulative score after this event
  finish(finalScore: number): GhostRun;
}
export function createGhostRecorder(clock?: () => number, by?: MemberId): GhostRecorder;  // default clock: now()
export function useGhostRecorder(): GhostRecorder;                                        // stable across renders

export function saveGhost(moduleId: string, roundId: string, run: GhostRun, opts?: {
  replace?: 'never' | 'if-better' | 'always';   // default 'never': the first run stands
  keep?: boolean;                               // exempt from pruning (4.4)
  notify?: DuoNotice | false;                   // "a ghost is waiting" notice; default copy if omitted
}): Promise<{ saved: boolean }>;
export function useGhost(moduleId: string, roundId: string, who?: 'partner' | 'me'): GhostRun | null;

export function ghostIndexAt(run: GhostRun, elapsedMs: number): number;   // events with t <= elapsed; O(log n)
export function ghostAt(run: GhostRun, elapsedMs: number):
  { events: GhostEvent[]; score: number; done: boolean };
```

```tsx
<GhostBar run={GhostRun} elapsedMs={number}
          member?: Member            // default: the partner
          label?: string             // default "Robin's ghost"
          myScore?: number scale?: number compact?: boolean />
```

### 3.5 Hint gifts

```ts
export interface HintGift { id: string; from: MemberId; to: MemberId; puzzleKey: string; kind: string;
  payload: Json; note?: string; sentAt: number; openedAt?: number }
export function useHintGifts(moduleId: string, puzzleKey: string): {
  incoming: HintGift[]; sent: HintGift[];          // oldest first
  unopened: number; openedCount: number;           // of incoming
  canSend: boolean;                                // paired and under the per-puzzle limit
  send(kind: string, payload: JsonLike, opts?: { note?: string; notify?: DuoNotice | false }): Promise<string>;
  open(id: string): Promise<void>;                 // recipient only; idempotent
};
```

```tsx
<HintGiftSheet open={boolean} onClose={() => void}
               gifts={HintGift[]} render={(gift: HintGift) => ReactNode}
               onOpen={(id: string) => void} title?: string />
```

### 3.6 Puzzle mail

```ts
export type MailStatus = 'sent' | 'opened' | 'solved' | 'gave-up';
export interface PuzzleMail<Pub> { id: string; from: MemberId; to: MemberId; kind: string; title?: string;
  pub: Pub; status: MailStatus; hasSecret: boolean; revealOn: 'finished' | 'solved'; secretOpen: boolean;
  sentAt: number; openedAt?: number; finishedAt?: number; result?: Json }

export function usePuzzleMail<Pub extends JsonLike, Secret extends JsonLike = never>(moduleId: string): {
  inbox: PuzzleMail<Pub>[]; sent: PuzzleMail<Pub>[];              // newest first
  send(mail: { kind: string; title?: string; pub: Pub; secret?: Secret;
               revealOn?: 'finished' | 'solved'; notify?: DuoNotice | false }): Promise<string>;
  markOpened(id: string): Promise<void>;                            // recipient
  finish(id: string, status: 'solved' | 'gave-up', result?: JsonLike): Promise<void>;   // recipient
  recall(id: string): Promise<void>;                                // author, only while 'sent'; server
  revealSecret(id: string): Promise<void>;                          // author; server; runs automatically
  secretOf(id: string): Secret | null;                              // author: always; recipient: once revealed
};
export function sweepMail(moduleId: string): Promise<number>;       // reveal every due secret; returns count
export function nextMailStatus(current: MailStatus, action: 'open' | 'solve' | 'give-up',
  actor: 'author' | 'recipient'): MailStatus | null;                // pure; null = not allowed
```

```tsx
<MailList items={readonly PuzzleMail<unknown>[]} perspective="inbox" | "sent"
          onOpen={(id: string) => void} empty={ReactNode}
          kindLabel?: (kind: string) => string />
```

### 3.7 Moments and tally

```ts
export type WordEvent =
  | { type: 'finished'; ref: string; mode: 'solo' | 'versus' | 'coop';
      outcome?: 'win' | 'loss' | 'draw' | 'clear' | 'miss'; score?: number; vsBot?: boolean }
  | { type: 'together'; ref: string; reason: string; feedText?: string; link?: string }
  | { type: 'best'; key: string; value: number; higherIsBetter: boolean }
  | { type: 'milestone'; key: string; feedText: string; link?: string; icon?: string; together?: boolean };

export interface MomentResult { shells: number; pearls: number; xp: number;
  improved?: boolean;                       // 'best' only
  skipped?: 'duplicate' | 'no-partner' }
export function wordMoment(moduleId: string, event: WordEvent): Promise<MomentResult>;

export interface MomentPlan {               // pure mapping, unit-tested
  grants: { reason: 'play.finish' | 'play.win' | 'play.best' | 'pair.play';
            shells?: number; pearls?: number; xp?: number; key: string }[];
  stat?: { result: 'win' | 'loss' | 'draw' | 'done'; score?: number; vs: 'partner' | 'ai' | 'solo'; mode: string };
  feed?: { text: string; link?: string; icon?: string; together?: boolean; key: string };
  tally?: boolean;
  onceKey: string;
}
export function planMoment(moduleId: string, event: WordEvent,
  ctx: { meId: MemberId; hasPartner: boolean; title: string }): MomentPlan;

export function useBothPlayedTally(moduleId: string):
  { days: number; today: boolean; markToday(): Promise<void> };     // only grows
```

### 3.8 Settings component

```tsx
<DuoSettings />   // two rows for a feature's settings sheet: the Raft day row and "Skip reveal countdown"
```

### 3.9 Usage examples

A sealed daily (the shape of Tide Table):

```tsx
const day = useRaftDay();
const { dict, status } = useDictionary('five');
const { puzzle, setTease } = usePuzzle('word-tide-table', `${day.dayKey}.crack`,
  (seed) => makeCrack(dict!, rng(seed)),
  { genVersion: GEN_VERSION, dictVersion: dict?.version ?? '', enabled: day.ready && status === 'ready' });

const roundId = `${day.dayKey}.crack`;            // captured when play starts; not re-read at rollover
const { round, submit, markSeen } = useSealedRound<CrackResult>('word-tide-table', roundId,
  { closesAt: raftDayClose(day.dayKey) });

async function onSolved(result: CrackResult) {
  const { completedPair } = await submit(result);
  await wordMoment('word-tide-table', { type: 'finished', ref: roundId, mode: 'solo', outcome: 'win' });
  if (completedPair) await wordMoment('word-tide-table', { type: 'together', ref: roundId, reason: 'daily' });
}

if (round.phase === 'waiting')
  return <SealedWaiting round={round} moduleId="word-tide-table" mine={<MyGlyphs r={round.mine!} />}
           actions={[{ label: 'Practice from the archive', icon: '🗂️', onPress: openArchive }]}
           tease={{ current: puzzle?.tease, onSend: setTease }} closesAt={raftDayClose(day.dayKey)} />;
if (round.phase === 'ready' || round.phase === 'opening')
  return <SealedRevealCard title="Today's crack" ready={round.phase === 'ready'}
           left={<MyGlyphs r={round.mine!} />} right={round.theirs && <MyGlyphs r={round.theirs} />}
           verdict={duoLine('win-by', roundId, { w: winnerName, d: diff })} verdictTone="win"
           onDone={() => { markSeen(); void wordMoment('word-tide-table',
             { type: 'together', ref: roundId, reason: 'daily' }); }} />;
```

A ghost race (the shape of Tidepool):

```tsx
const rec = useGhostRecorder();
const theirGhost = useGhost('word-tidepool', roundId);          // null if the partner has not played
// on "Start":      rec.start();
// on each word:    rec.mark('w', word, score);
// on time up:      await saveGhost('word-tidepool', roundId, rec.finish(score));
{theirGhost && <GhostBar run={theirGhost} elapsedMs={elapsed} myScore={score} />}
```

Puzzle mail with a secret (the shape of Squid Ink):

```tsx
const mail = usePuzzleMail<InkPub, { plain: string }>('word-squid-ink');
await mail.send({ kind: 'tide', title: 'For Friday', pub: { sealed: sealPhrase(text, salt) },
                  secret: { plain: text } });
// recipient:
await mail.markOpened(id);
await mail.finish(id, 'solved', { misses: 3 });
const full = mail.secretOf(id)?.plain;          // null until the author's phone has revealed it
```

---

## 4. Rules and mechanics

### 4.1 Raft day

1. **Config document** `word-duo-kit.config/day` holds `{ zone, offsetMin, rolloverHour: 4, floorKey? }`.
   The first phone to mount `useRaftDay()` with no such document creates it with compare-and-set (`ifRev: 0`):
   `zone` = that device's IANA zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`, `'UTC'` if unknown),
   `offsetMin` = that zone's current offset in minutes. `ConflictError` means the partner created it first:
   read theirs. `OfflineError`: stay provisional and retry when `useConnection().online` becomes true.
2. **Day start.** Raft day `D` begins at `startOfDay(D, zone) + 4 h`, where `startOfDay` is the first instant
   of calendar date `D` in the Raft zone (the platform's pure helper in `src/core/services/day.ts`; if the
   services index does not export it, copy the algorithm into `raft-day.ts`). The four hours are absolute, so
   on the two clock-change days a year the changeover reads 03:00 or 05:00 on the wall clock. That is accepted.
3. **Day key.** `dayKeyAt(ms)`: let `k` = calendar date of `ms` in the zone; return `k` if
   `ms >= dayStartAt(k)`, else the day before `k`. If `floorKey` is set and greater, return `floorKey`.
4. **Unknown zone.** If `Intl` rejects `zone` on this device, compute with the fixed `offsetMin` instead.
5. **Provisional mode.** With no config document in the cache, `raftDayKey()` uses the device zone and
   `useRaftDay()` reports `ready: false, provisional: true`. Features pass `enabled: day.ready` to `usePuzzle`
   for shared puzzles, so a provisional key is never written to the server. Practice puzzles
   (`scope: 'local'`) may use it. In practice this state lasts milliseconds, or until the first connection of
   a brand-new Raft.
6. **Changing the zone.** `setZone(zone)` uses `db.update` (compare-and-set, server) and sets
   `floorKey` = the day key under the old config at that moment, so the key never moves backwards and no
   daily is ever repeated. If the new zone is ahead, the current day simply ends early. The zone changes only
   on an explicit tap in `DuoSettings`; travelling never changes it.
7. **Rollover while open.** `useRaftDay()` sets a timer for `nextRolloverAt + 500 ms` and also re-checks on
   `visibilitychange`. A round in progress keeps the round id it started with (features capture it at start).
   `raftDayClose(D)` = `raftDayStart(D + 1) + 30 min`: a daily begun at 03:58 can still be submitted until
   04:30; the lobby shows the new day from 04:00.
8. **Seeds.** `raftSeed(moduleId, kind, key)` = 32-bit FNV-1a (offset basis `0x811c9dc5`, prime `0x01000193`,
   over UTF-8 bytes, result `>>> 0`) of `"<moduleId>|<kind>|<key>|<spaceId>"`. Practice and archive puzzles
   pass a different `kind`, so they never equal a future daily. The Game kit's own `dailySeed` is device-local
   and is not used by word features.

Test vectors (all computed, to be asserted exactly):

| Instant (UTC) | Raft zone | Day key | Next rollover (UTC) |
|---|---|---|---|
| 2026-12-25 03:59:59 | Europe/Lisbon | 2026-12-24 | 2026-12-25 04:00 |
| 2026-12-25 04:00:00 | Europe/Lisbon | 2026-12-25 | 2026-12-26 04:00 |
| 2026-12-24 18:59:59 | Asia/Tokyo | 2026-12-24 | 2026-12-24 19:00 |
| 2026-12-24 19:00:00 | Asia/Tokyo | 2026-12-25 | 2026-12-25 19:00 |
| 2026-12-25 11:59:59 | America/Los_Angeles | 2026-12-24 | 2026-12-25 12:00 |
| 2027-03-14 08:59:59 | America/New_York (clocks go forward) | 2027-03-13 | 2027-03-14 09:00 |
| 2027-03-14 09:00:00 | America/New_York | 2027-03-14 | 2027-03-15 08:00 |
| 2027-11-07 07:59:59 | America/New_York (clocks go back) | 2027-11-06 | 2027-11-07 08:00 |
| 2027-11-07 08:00:00 | America/New_York | 2027-11-07 | 2027-11-08 09:00 |
| 2026-12-31 23:30:00 | Pacific/Kiritimati | 2027-01-01 | 2027-01-01 14:00 |

"Across zones" test: the function takes the Raft zone only, so two phones whose device zones are
`America/Los_Angeles` and `Asia/Tokyo` return the same key for the same instant and config.

Seed vectors with `spaceId = 'raft_demo'`: `fnv1a32('') = 2166136261`, `fnv1a32('a') = 3826002220`,
`raftSeed('word-tide-table', 'daily', '2026-12-25') = 2034535991`,
`raftSeed('word-tide-table', 'practice', '2026-12-25') = 297943033`,
`raftSeed('word-tidepool', 'daily', '2026-12-25') = 2041782302`.

### 4.2 Stored puzzles

Document `<moduleId>.daily/<key>`. `key` is 1 to 60 characters; convention `<dayKey>` or `<dayKey>.<slot>`
for dailies, any stable id for other shared puzzles.

`ensurePuzzle` with `scope: 'raft'`:

1. `await db.load(coll)`. If the document exists with `rev > 0`, return it. Never expose a document with
   `rev === 0` (an unconfirmed local create that may still lose the race).
2. Otherwise compute `seed = raftSeed(moduleId, kind, key)` and `payload = generate(seed)`. `generate` runs
   once per mount, after one animation frame so the shimmer paints first. A throw gives status `error`.
3. Reject a payload over 16,000 bytes of JSON (`DuoError('too-large')`). Payloads hold letters or grids only,
   never solution lists (overview 3.5).
4. `db.set(coll, key, { v: 1, kind, seed, payload, genVersion, dictVersion }, { ifRev: 0 })`.
   Success: return it. `ConflictError`: the partner created it; reload the collection and return theirs (if it
   has not arrived, wait on `db.subscribe` for up to 5 seconds, then status `error`). `OfflineError`: status
   `offline`; the hook retries automatically when the connection returns.
5. `createdBy` and `createdAt` come from the document metadata.

`scope: 'local'`: return `{ key, kind, seed, payload: generate(seed), … }` memoised per
`(moduleId, kind, key)` for the session; nothing is written; works offline.

Version skew: the stored puzzle always wins. `versionSkew` is true when the stored `genVersion` or
`dictVersion` differs from this phone's; the phone plays the stored letters and validates against its own
dictionary. The kit shows nothing; a feature may show a small "update available" hint in its settings.

**Tease.** `setTease(text)`: normalise (trim, collapse whitespace, remove line breaks); must be 1 to 60
characters, else `DuoError('invalid')`. If the cached document already has a tease, do nothing. Otherwise
`db.merge(coll, key, { tease: { by, text, at: now() } })`. One tease per puzzle; the first finisher is
whoever writes first. Free text between partners: no dictionary and no filter. `local` puzzles have no tease.

Player-facing states: `loading` = shimmer with a line from the `puzzle.loading` strings; `offline` = "Today's
puzzle needs one moment of signal. Practice works without it." plus the feature's practice action; `error` =
"That did not wash up right." with a Retry button.

### 4.3 Sealed compare

Collection `<moduleId>.sealed`. Round id: 1 to 40 characters. Documents: result `r.<roundId>.<memberId>`,
close marker `c.<roundId>`.

**Submitting.** Results are write-once. `submit(result)`:

1. `DuoError('closed')` if the round is closed and the pair is not already complete;
   `DuoError('already-submitted')` if my result document is in the cache;
   `DuoError('too-large')` if `JSON.stringify(result)` exceeds 2,000 bytes.
2. Casual: `db.set(coll, id, { v: 1, round, by, at: now(), sealing: 'casual', blob })` where
   `blob = sealBlob(result, "<moduleId>|<roundId>|<memberId>")`.
   Strict: `db.set(coll, id, { v: 1, round, by, at: now(), sealing: 'strict', result }, { sealed: roundId })`.
   Both are plain optimistic writes, so finishing offline works. If the two phones ask for different sealing (an
   older app version on one of them), the second finisher follows the sealing of the first document.
3. `completedPair` = the partner's result document exists in the cache at that moment (locked counts).
   If so and `opts.notify !== false`, send the "reveal is ready" notice to the partner (section 7.2).

**Obfuscation (casual).** `sealBlob`: UTF-8 bytes of the JSON, each byte XORed with the low 8 bits of the next
value of an xorshift32 stream (`s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;`) seeded with
`fnv1a32(salt)` (use `0x9e3779b9` if that is 0), then base64url without padding. It stops a result being read
by accident in an export, a debug view or another module. It is not cryptography and the README says so.
Vector: `sealBlob({ guesses: 4, ms: 83000 }, 'word-tide-table|2026-12-25|m_robin')`
= `'QoFb-inZ3CRRQT6f6w9fSCS3slAu8liC'`.

**Closing.** `closed` = `closesAt` is set and `now() >= closesAt`, or the marker `c.<roundId>` exists.
`forceReveal()` writes the marker (`{ v: 1, by, at }`, plain write, no-op if present). The hook re-renders at
`closesAt` with a timer. Closing never hides anything that was readable.

**When the partner's result is readable** (`theirs !== null`). Each document is read according to its own
`sealing` field, so two builds that disagree still interoperate:

| Their document | Readable when |
|---|---|
| casual | I have submitted, or the round is closed |
| strict | the platform reports it unlocked (`locked === false`, data present) |

Strict rounds that close with only one result: when the partner who did not play next opens the round, the
hook writes a pass document for them (`{ v: 1, round, by, at, sealing: 'strict', pass: true }` with
`{ sealed: roundId }`). That completes the seal pair, so the server unlocks the other result for both phones.
A pass is not a result: `myDone` stays false and the phase stays `closed`. Until that phone opens the round,
the player who did play sees only their own result, which is all there is to see.

**Phase** (`sealedPhase`, evaluated top to bottom):

| # | Condition | Phase |
|---|---|---|
| 1 | myDone and theirDone and not theirsReadable | `opening` |
| 2 | myDone and theirDone and theirsReadable and not seen | `ready` |
| 3 | myDone and theirDone and theirsReadable and seen | `seen` |
| 4 | closed | `closed` |
| 5 | myDone | `waiting` |
| 6 | theirDone | `partner-in` |
| 7 | otherwise | `idle` |

A complete pair always beats `closed`: two results that both landed, even one of them seconds after closing
time on another phone, get their reveal.

**Seen.** `markSeen()` records `seen|<moduleId>|<roundId>` in the device ledger (4.8) and calls
`notify.clear` for the reveal notice. `seen` is also treated as true when the later of the two results is more
than 7 days old, so opening an old round from an archive never replays the curtain. Seen is per device by
design: a second device may replay the curtain once, and nothing about viewing is reported to the partner.

**Corrupt or foreign data.** A result document that fails to decode or lacks `v`, `round` or `by` is treated
as absent and logged with `console.warn` in development builds. The kit never deletes result documents.

**Not paired.** `theirDone` is false; no notices are sent; `completedPair` is false.

### 4.4 Ghost runs

Document `<moduleId>.ghosts/r.<roundId>.<memberId>`. One run per partner per round.

**Recorder.**

- `start()` sets `t0 = clock()` and clears events. Calling `start()` again restarts.
- `mark(k, v, score)` appends `{ t, k, v, s }` with `t = max(lastT, round(clock() - t0))` (never decreasing).
  `k` is 1 to 3 characters of `[a-z0-9=+!?-]`. Strings in `v` longer than 24 characters are cut to 24;
  numbers must be finite. `DuoError('not-ready')` before `start()`.
- Caps: 300 events, 3,800 bytes of packed JSON, 30 minutes. An event that would break a cap is dropped and
  `truncated` is set; the final score is always carried by `finalScore`, so a truncated ghost still ends right.
- `finish(finalScore)` sets `durationMs = round(clock() - t0)` and returns the run; a second call returns the
  same run. The recorder uses the server clock and never pauses, matching the domain rule that timed async
  rounds do not pause.
- Record meaningful moments only (a found word, a completed row, a hint used). Never pointer movement.
  Suggested kinds: `w` word found (v = the word), `r` row or rung done (v = index), `h` hint used, `x` miss,
  `!` a big moment. Features may define more.

**Replay.** `ghostIndexAt(run, e)` = number of events with `t <= e` (binary search; 0 for negative `e`).
`ghostAt(run, e)`: `events` = that prefix; `score` = `s` of the last event in the prefix that has `s`, or 0;
when `e >= durationMs`, `done` is true and `score = finalScore`. The score is a step function; smoothing is
visual only (`GhostBar` animates between steps). Call `ghostAt` at most about ten times a second; use
`ghostIndexAt` inside frame loops.

**Saving.** `saveGhost`: `replace: 'never'` (default) resolves `{ saved: false }` if my ghost for the round is
cached; `'if-better'` replaces only when `run.finalScore` is higher; `'always'` replaces. A packed run over
4,000 bytes is rejected (`too-large`), which the recorder's caps make unreachable. Plain write, works offline.
After a successful save: if the partner has no ghost for this round and `notify !== false`, send the "ghost is
waiting" notice; if they do have one, clear the notice they sent me. Then prune: delete up to 20 of **my own**
ghost documents in this collection whose `at` is more than 14 days old and that are not marked `keep`.

**Secrecy.** Honour system (PLATFORM 7): the partner's phone holds the whole run; features show only the
prefix up to the current clock.

**Size check.** A 3-minute round with 60 found words packs to about 1.5 KB.

### 4.5 Hint gifts

Document `<moduleId>.hints/<newId()>`. Fields in section 5.

- `send`: requires a partner (`canSend` false otherwise; `DuoError('forbidden')`). `kind` 1 to 24 characters;
  `payload` at most 1,000 bytes of JSON; `note` at most 80 characters. At most 5 gifts per sender per
  `puzzleKey` (`DuoError('limit')`). Plain write. Sends the "hint washed up" notice, coalesced per puzzle.
- `open(id)`: only the recipient; sets `openedAt = now()` once; clears the notice when no unopened gift for
  that puzzle remains.
- The kit does not decide who may send or what a hint contains; features do (overview 3.7: someone who knows
  an answer may hint at it). The kit never charges, never reduces rewards and never blocks.
- `openedCount` is what a feature uses to put the small otter badge on a result ("solved with a gift").
- A wrapped gift's payload sits in a shared document; it is for the recipient anyway, and the wrapper is a
  matter of timing, not secrecy.

### 4.6 Puzzle mail

Documents: `<moduleId>.mail/<id>` (shared) and, when a secret is attached, `<moduleId>.mail-secret/<id>`
(written with `{ private: true }`).

- `send`: requires a partner. Limits: `kind` 1 to 24 characters, `title` at most 60, `pub` at most 8,000
  bytes of JSON, `secret` at most 8,000 bytes, and at most 20 unfinished mails per sender per module
  (`DuoError('limit')`). One `db.batch` writes the secret (if any) and the mail together, so the mail can
  never arrive without its secret. No compare-and-set in the batch, so sending works offline. Sends the
  "something washed up" notice (one per mail). Returns the id.
- **Status is derived, never stored as a word:** `finishedAt` present → `outcome` (`'solved'` or `'gave-up'`);
  else `openedAt` present → `'opened'`; else `'sent'`. This makes the status monotonic even if two devices
  write out of order.
- Transitions (`nextMailStatus`): recipient `open`: sent → opened. Recipient `solve` or `give-up`: sent or
  opened → solved or gave-up (finishing an unopened mail also stamps `openedAt`). Finished states are final.
  The author can make no status change. Anything else returns null and the hook throws `DuoError('forbidden')`.
  Recipient writes are plain merges, so solving offline works. `markOpened` clears the arrival notice.
- `result`: optional, at most 1,000 bytes (misses, time, a star rating, a reply line).
- `recall(id)`: author only, only while `sent`. One batch: delete the mail with `ifRev` = its cached revision,
  delete the secret. Needs the server. `ConflictError` becomes `DuoError('forbidden')` ("already opened").
  A mail document that later reappears without `from` or `pub` (a late merge onto a recalled mail) is ignored
  by every reader and deleted by the first phone that sees it.
- **Secret reveal.** Due when the mail is finished and (`revealOn === 'finished'`, the default, or the outcome
  is `'solved'`). On the author's phone, `usePuzzleMail(moduleId)` calls `sweepMail(moduleId)` on mount, on
  reconnect and whenever a sent mail becomes finished; `sweepMail` calls `db.reveal` on each due secret that
  is still private. Each feature's `Widget` should also call `sweepMail` for its own module id, so opening the
  home screen is enough. `OfflineError` is swallowed and retried next time. The recipient sees
  `secretOpen: false` with the line "The rest arrives when Robin's phone next surfaces." until then.
- `secretOf(id)`: the author reads their own private document at any time; the recipient gets null until the
  document appears in their cache.

### 4.7 Moments

`wordMoment(moduleId, event)` = `planMoment` (pure) + execution through `platform.ts`. Features never pass
amounts. The reward table (`config.ts`, mirroring the economy numbers in the meta overview, section 7):

| Reason | Shells | Pearls | Bond XP |
|---|---|---|---|
| `play.finish` | 5 | — | 4 |
| `play.win` | 5 | — | — |
| `play.best` | 5 | — | — |
| `pair.play` | — | 1 | 10 |

Mapping (keys use `M` = module id, `me` = my member id):

| Event | Grants (idempotency key) | `stats.record` | Feed | Tally |
|---|---|---|---|---|
| `finished`, any | `play.finish` (`M:fin:<ref>:<me>`) | result from outcome, `vs`, `mode`, `score` | — | — |
| … outcome `win` | + `play.win` (`M:win:<ref>:<me>`) | `win` | — | — |
| … outcome `loss` | nothing extra: a loss pays the same finish reward | `loss` | — | — |
| … outcome `draw` | + `play.win`; for `versus` with a partner also everything in the `together` row with reason `draw` | `draw` | `versus` with a partner: "finished dead level in <title>" (`M:draw:<ref>`, together) | `versus` with a partner |
| … mode `coop`, outcome `clear` | + `play.win`; with a partner also the `together` row with reason `coop-clear` | `done` | — | with a partner |
| … outcome `miss` or none | — | `done` | — | — |
| `together` | `pair.play` (`M:tog:<ref>`, no member: once per Raft) | — | only if `feedText` is given (`M:togfeed:<ref>`, together) | yes |
| `best` | `play.best` (`M:best:<key>:<value>:<me>`) only when improved | — (pass `score` with `finished`) | — | — |
| `milestone` | — | — | `feedText` (`M:ms:<key>`) | — |

Details:

- Outcome to stats result: `win` → `win`, `loss` → `loss`, `draw` → `draw`, `clear`, `miss`, none → `done`.
  `vs`: `solo` → `'solo'` (or `'ai'` when `vsBot`), `versus` and `coop` → `'partner'`. Co-op never records a
  win or loss, so head-to-head stays clean. Co-op clears are not counted by the kit; a feature that shows a
  clear count derives it from its own documents.
- **Match kit games do not call `finished`.** `@/core/match` already records the result, pays both partners and posts
  the feed line for every match, so a `finished` moment on top would pay and count twice. Such a game calls
  `wordMoment` only for what the Match kit does not know: `best`, `milestone`, and `together` (with
  `ref: matchId`) for a draw. A `coop: true` match already pays its Pearl (`coopWinPearls`, default 1): do not add
  `together` for the same win unless the definition sets `coopWinPearls: 0`. The both-played tally of a match that
  gets no `together` moment is kept with `useBothPlayedTally(M).markToday()`.
- **`ref` is required** on `finished` and `together` and is the identity of the payout: use the round, match or day
  id, and different refs for different games on one day. `reason` is only a label; an id hidden in `reason`
  protects nothing.
- **Once per device.** Before executing, the kit checks the ledger (4.8) for `onceKey`
  (`M|<type>|<ref or key>|<me>`); if present, or while an earlier call with that key is still being sent, it returns
  `{ shells: 0, pearls: 0, xp: 0, skipped: 'duplicate' }`. The key is written only when every job has gone through, so a
  moment cut off by closing the app, or one with a failed job, is finished by the next call. A day without `at` is counted
  straight after the Pearl is paid, before the slower jobs are done.
  Stats, rewards and feed posts are additionally protected across devices by their platform keys. `together` is safe to call from both phones.
- **Call it from the event handler that ends the round**, not from a render effect.
- `together` without a partner returns `skipped: 'no-partner'` and does nothing.
- `best`: bests live in `<moduleId>.tally/best.<memberId>` as `{ b: { [key]: number } }`. The first value for a
  key sets the baseline and pays nothing (`improved: false`). A strictly better value (higher or lower per
  `higherIsBetter`) is merged, pays `play.best` and returns `improved: true`. Equal or worse does nothing.
- `milestone.feedText` and `together.feedText` are predicates the platform prefixes with the actor
  ("reached King Tide in Anemone"), at most 90 characters, no trailing full stop.
- The returned amounts are what `rewards.grant` reports after daily caps, summed.
- Failures of any platform call are caught and logged; `wordMoment` never throws into a game's finish path.

**Tally.** `<moduleId>.tally/y<YYYY>` holds `{ d: { 'MM-DD': 1 } }`. `markToday()` =
`db.merge(coll, 'y' + year, { d: { [monthDay]: 1 } })` with the current Raft day. Merge patches on nested
objects are conflict-free and idempotent, so both phones may mark the same day. `days` = total keys across all
year documents; `today` = today's key is present. It only grows. There is no "current run", no "last played",
and no API that could express a missed day.

### 4.8 Device ledger

A capped list of the 400 most recent once-keys in device preferences (`@/core/prefs`, key
`word-duo.ledger`). `ledger.has(key)`, `ledger.add(key)` (oldest evicted). Used for moment de-duplication and
"reveal seen". Losing it (cleared storage) costs at most a replayed curtain.

### 4.9 Limits (all in `config.ts`)

| Constant | Value |
|---|---|
| `ROLLOVER_HOUR` / `CLOSE_GRACE_MS` | 4 / 30 min |
| `PUZZLE_KEY_MAX` / `PUZZLE_MAX_BYTES` / `TEASE_MAX` | 60 / 16,000 / 60 |
| `ROUND_ID_MAX` / `SEALED_MAX_BYTES` / `FRESH_WINDOW_MS` | 40 / 2,000 / 7 days |
| `GHOST_MAX_EVENTS` / `GHOST_MAX_BYTES` / `GHOST_MAX_MS` / `GHOST_VALUE_MAX` / `GHOST_KEEP_DAYS` | 300 / 3,800 / 30 min / 24 / 14 |
| `HINT_MAX_PER_PUZZLE` / `HINT_PAYLOAD_MAX` / `HINT_NOTE_MAX` | 5 / 1,000 / 80 |
| `MAIL_PUB_MAX` / `MAIL_SECRET_MAX` / `MAIL_TITLE_MAX` / `MAIL_RESULT_MAX` / `MAIL_OPEN_MAX` | 8,000 / 8,000 / 60 / 1,000 / 20 |
| `LEDGER_MAX` | 400 |
| Reveal timing: lead-in / per count / curtain / verdict delay | 400 / 700 / 600 / 350 ms |

---

## 5. Data model

`M` = the calling feature's module id. All timestamps are server milliseconds from `now()`.

```ts
// word-duo-kit.config / 'day'                     shared · created with compare-and-set (ifRev 0),
//                                                 changed with db.update (compare-and-set)
interface RaftDayDoc { v: 1; zone: string; offsetMin: number; rolloverHour: 4; floorKey?: DayKey }

// M.daily / <key>                                 shared · create with compare-and-set (ifRev 0);
//                                                 tease added later with a plain merge
interface PuzzleDoc<T> { v: 1; kind: string; seed: number; payload: T; genVersion: number; dictVersion: string;
  tease?: { by: MemberId; text: string; at: number } }

// M.sealed / r.<roundId>.<memberId>               casual: shared plain write · strict: written with
//                                                 { sealed: roundId } (locked for the partner until both exist)
type SealedDoc<R> =
  | { v: 1; round: string; by: MemberId; at: number; sealing: 'casual'; blob: string }
  | { v: 1; round: string; by: MemberId; at: number; sealing: 'strict'; result: R }
  | { v: 1; round: string; by: MemberId; at: number; sealing: 'strict'; pass: true };
// M.sealed / c.<roundId>                          shared plain write
interface ClosedDoc { v: 1; by: MemberId; at: number }

// M.ghosts / r.<roundId>.<memberId>               shared plain write · pruned after 14 days unless keep
interface GhostDoc { v: 1; round: string; by: MemberId; at: number; ms: number; score: number;
  ev: [t: number, k: string, v?: string | number | null, s?: number][];   // packed events
  truncated?: true; keep?: true }

// M.hints / <newId>                               shared plain write; openedAt merged by the recipient
interface HintDoc { v: 1; from: MemberId; to: MemberId; puzzleKey: string; kind: string; payload: Json;
  note?: string; sentAt: number; openedAt?: number }

// M.mail / <newId>                                shared; created in a batch; recipient merges progress;
//                                                 recall deletes with compare-and-set (ifRev)
interface MailDoc<Pub> { v: 1; from: MemberId; to: MemberId; kind: string; title?: string; pub: Pub;
  hasSecret: boolean; revealOn: 'finished' | 'solved'; sentAt: number;
  openedAt?: number; finishedAt?: number; outcome?: 'solved' | 'gave-up'; result?: Json }
// M.mail-secret / <same id>                       PRIVATE to the author ({ private: true });
//                                                 made visible with db.reveal once due
interface MailSecretDoc<S> { v: 1; mailId: string; secret: S }

// M.tally / y<YYYY>                               shared; nested merge only
interface TallyYearDoc { d: Record<string /* 'MM-DD' */, 1> }
// M.tally / best.<memberId>                       shared; written only by that member
interface BestDoc { b: Record<string, number> }
```

Summary of access rules:

| Kind | Documents |
|---|---|
| Private | `M.mail-secret/*` until revealed |
| Platform-sealed | strict `M.sealed/r.*` until both partners have written with the same seal key (the round id) |
| Compare-and-set | create `word-duo-kit.config/day`; `setZone`; create `M.daily/*`; `recall` (delete mail) |
| Needs the server for another reason | `db.reveal` of a mail secret |
| Plain optimistic writes | everything else, so play, submit, save, send, open and finish all work offline |
| Ephemeral channel traffic | none in v1 |
| Device only | the ledger and "Skip reveal countdown" in `@/core/prefs` |

Packed ghost events: `[t, k]`, `[t, k, v]`, or `[t, k, v, s]` with `v` set to `null` when only `s` is present.

Growth, for a couple who plays daily for a year, per feature: dailies about 365 to 1,100 documents of about
0.3 KB; sealed results about 730 of about 0.3 KB; ghosts at most 28 live documents (pruned); the tally one
document a year (about 5 KB). Mail and hints grow with use. None of it is sharded in v1 (see section 11).

Shared contract: `word-pocket` may read `M.tally/*` of every word module for its "today" strip and league
(overview section 5). Only this kit writes any of the collections above.

---

## 6. Content needed

The kit ships copy only: one file, `strings.ts`, about 70 short strings in the groups below. Tone: warm, brief,
a little dry; the app is on the couple's side (overview section 8). Hard rules for every string: gender-neutral;
never blames the partner who has not played; never mentions a missed day, a streak or how long anyone took to
respond; no currency words as metaphors; `{p}` is the partner's name, `{me}` mine, `{g}` the game title.

Where a group has variants, `duoLine(kind, roundId, vars)` picks index `fnv1a32(roundId) % variants.length`,
so **both phones show the same line** for the same round.

| Group (`DuoLineKind` or key) | Count | Used by | Examples (original; the builder writes the full set in this voice) |
|---|---|---|---|
| `waiting` | 8 | `SealedWaiting` headline | "Sealed until {p} plays." · "Yours is tucked under a rock until {p} has a go." · "Locked in. The curtain lifts when {p} is done." · "Done and sealed. No peeking, not even for otters." |
| `waiting.sub` | 3 | under the headline | "Meanwhile:" · "While the tide does its thing:" · "Three things that need no waiting:" |
| `partner-in` | 5 | feature lobbies | "{p} has played. Theirs is sealed until you do." · "{p} already sealed one. Yours whenever." · "One result under the rock. Room for another." |
| `unpaired` | 2 | `SealedWaiting` with no partner | "Results pair up once your partner joins the Raft." |
| `reveal.lead` | 4 | curtain, before the count | "Both in. Ready?" · "Two results, one curtain." · "Paws on the rope." |
| `opening` | 2 | `ready={false}` | "Unsealing…" · "Opens the moment you are back online." |
| `draw` | 6 | verdict helper | "Dead level. Paws held." · "A tie. Suspicious, honestly." · "Same score. The otters saw nothing." |
| `win-by` (vars `w`, `d`) | 6 | verdict helper | "{w}, by {d}." · "{w} takes it by {d}. Rematch?" · "{w} by a whisker." (used when d is 1) |
| `both-solved` | 4 | verdict helper | "Both solved. That is a good day's combing." · "Two for two." |
| `closed.mine` | 3 | closed, only I played | "Just you on this one. It still counts." · "This one stayed yours." |
| `closed.theirs` | 3 | closed, only they played | "{p} combed this shore yesterday. Here is what they found." |
| `closed.none` | 2 | closed, nobody played | "Nobody combed this one. The sea kept it." |
| `tease.prompt` | 10 | placeholder in the tease field | "Harder than it looks…" · "You will hate row three." · "One word: vowels." · "I regret nothing." · "It is a you word." · "Bring snacks." |
| `tease.label` | 2 | field label, banner | "Leave {p} a tease" · "{p} left a tease" |
| `puzzle.loading` | 4 | shimmer | "Combing the shore for today's letters…" · "Turning over rocks…" |
| `puzzle.offline`, `puzzle.error` | 2 | status copy | as quoted in 4.2 |
| `ghost.label`, `ghost.done` | 3 | `GhostBar` | "{p}'s ghost" · "{p}'s ghost is home" |
| `gift.*` | 6 | `HintGiftSheet` | "Wrapped in kelp. Open it when you want it." · "Unwrap" · "From {p}" · "Unwrapped" · empty: "No hints washed up. You can ask {p} for one." |
| `mail.status.*` | 6 | `MailList` chips | recipient: "New" · "Opened" · "Solved" · "Let go"; author sees "Delivered" in place of "New" |
| `mail.secret.pending` | 1 | secret not open yet | "The rest arrives when {p}'s phone next surfaces." |
| `notice.*` | 5 titles + 5 bodies | notifications (7.2) | "The reveal is ready" / "{g}: both results are in." · "A ghost is waiting" / "{p} left a run to race in {g}." · "A hint washed up" · "Something washed up for you" · "{p} finished your puzzle" |
| `fallback.*` | 5 | `SealedWaiting` fill-in actions | "Your turn in {g}" · "Today's Tide Table" · "Add to today's Anemone" · "Open the Pocket" · "Back to the Word Shore" |
| `settings.*` | 5 | `DuoSettings` | "Our puzzle day turns over at 4:00 am, {zone} time." · "That is {localTime} on this phone." · "Use this phone's time zone" · "Skip reveal countdown" |

Unit test on the file: every variant group has at least 2 entries, every string is at most 80 characters, and
no string contains any of these as a whole word or phrase (case-insensitive): "streak", "missed", "late",
"finally", "still waiting", "he", "she", "his", "her", "wife", "husband", "boyfriend", "girlfriend".

No word lists, levels or question banks belong to this kit.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards

Only through `wordMoment` and the table in 4.7. The kit grants nothing on its own: submitting a sealed result,
saving a ghost, sending a gift or sending mail pays nothing by themselves. Hints never cost anything.
`platform.ts` is the only file that calls `rewards.grant`; when the platform accepts reward keys in place of
amounts, the amounts table is deleted there and nothing else changes.

### 7.2 Notifications

All through `notify.partner` with a key, so each coalesces to one inbox item. Titles and bodies default to the
`notice.*` strings; a feature may override them with a `DuoNotice`, or pass `notify: false`.

`<to>` is the recipient's member id. `notify.clear(key)` removes an item from both inboxes, so without it my own
"seen" would delete the notice my partner has not looked at yet.

| Trigger | Sent by | To | `kind` | Key | Cleared when |
|---|---|---|---|---|---|
| Sealed pair completed | second finisher's `submit` | first finisher | `info` | `M:reveal:<roundId>:<to>` | first finisher's `markSeen` |
| Ghost saved and the partner has none for the round | `saveGhost` | partner | `info` | `M:ghost:<roundId>:<to>` | partner saves their ghost for that round |
| Hint gift sent | `send` | recipient | `gift` | `M:hint:<puzzleKey>:<to>` | no unopened gift for that puzzle remains |
| Puzzle mail sent | `send` | recipient | `gift` | `M:mail:<id>:<to>` | `markOpened` or `finish` |
| Mail **with a secret** finished and due | recipient's `finish` | author | `info` | `M:maildone:<id>:<to>` | the author's phone has revealed the secret |

The last row is one addition to the overview's notification table. It exists because the secret can only be
revealed by the author's phone, so the author needs a reason to surface. It is a reply to something the author
made, not a report on the partner. Mail without a secret sends nothing on finish.

Default link for every notice: `link(M)` (the feature root). Features should pass a deeper link.

Never sent by this kit: "your partner played", "you have not played", anything about a round closing, anything
on a timer.

### 7.3 Activity feed

Only what `wordMoment` posts: the draw moment, `together` with `feedText`, and `milestone`. Each has a key, so
it appears once. The kit posts nothing for routine plays, reveals, ghosts, gifts or mail.

### 7.4 Stats

`stats.record(M, …)` once per `finished` event per member (4.7); `best` records none, because it would count an extra play. Kit-owned numbers: the both-played tally and personal bests in `M.tally`. Nothing else is tracked. In
particular the kit stores no "last opened", no response times and no record of who has viewed a reveal.

---

## 8. Juice and delight

All sound and haptics go through `@/core/fx`; all motion through `motion` and honours `useReducedMotion()`.

**`SealedRevealCard`** (the domain's signature moment):

1. Lead-in, 400 ms. A kelp curtain (two SVG frond panels meeting in the middle, drawn in code with semantic
   tokens) covers the two slots. Both otters (`OtterAvatar` from `@/core/ui`, clipped so only head and paws
   show) peek over the top edge, each above their own slot, leaning toward the middle. A `reveal.lead` line
   sits on the curtain.
2. Countdown "3", "2", "1": 700 ms each, large display numerals that squash in and float up; `sfx.play('tick')`
   with rising pitch and `haptics.light()` on each.
3. Curtain parts in 600 ms (panels slide outward with a slight overshoot), `sfx.play('whoosh')`,
   `haptics.medium()`. Slots scale from 0.96 to 1.
4. After 350 ms the verdict pops in. By tone: `draw` → `sfx 'match'`, `celebrate('hearts')`, the otters lean in
   until their paws overlap and a small heart rises; `together` → `sfx 'success'`, `celebrate('stars')`;
   `win` → `sfx 'win'` with the winner's otter doing one bounce; `loss` → `sfx 'pop'`, no celebration and no
   losing sound (the other phone is celebrating; this one stays gentle); `neutral` → `sfx 'pop'`.
5. A primary "Done" button fades in at the bottom; a small replay icon button sits top right.

Total about 3.5 seconds. A tap anywhere during steps 1 to 3 jumps to the open state. With "Skip reveal
countdown" on, with reduced motion, or with `instant`, steps 1 to 3 are replaced by a 200 ms cross-fade and
no celebration burst plays under reduced motion. While `ready` is false the curtain stays shut with a slow
shimmer and the `opening` line; the countdown starts when it turns true.

**`SealedWaiting`**: my otter sits beside a small rock with a paper corner sticking out from under it (my
sealed result); idle animation: one slow blink every 4 to 6 seconds. Action rows slide in staggered by 60 ms.
Sending a tease: the text folds into a tiny bottle that bobs once; `sfx 'pop'`, `haptics.tap()`.

**`TeaseBanner`**: the partner's otter avatar with a speech bubble; one gentle wobble on first appearance.

**`GhostBar`**: a 36 px track (`compact`: 24 px). The partner's otter avatar (24 px), drawn at 60% opacity with
a dashed outline, rides the bar at `score / scale`, where `scale` defaults to `max(run.finalScore, myScore, 1)`.
Each new ghost event makes the avatar hop 4 px and emits a tiny ripple; position changes ease over 250 ms.
When `done`, the avatar settles at its final position and the label switches to `ghost.done`. No sound: the
ghost must not compete with the player's own feedback.

**`HintGiftSheet`**: a wrapped gift is a kelp-tied bundle that wobbles gently. Unwrap: the kelp unties
(300 ms), `sfx 'flip'`, `haptics.success()`, the feature's rendered hint fades in.

**`MailList`**: a "New" row carries a small bottle icon that bobs; opening a row plays `sfx 'tap'`.

**Puzzle shimmer**: three pebble shapes pulsing in sequence under the loading line.

---

## 9. Accessibility and settings

- Every interactive element is a real `<button>` with a label, at least 44 px high, with a visible focus ring.
- `SealedRevealCard`: the countdown is announced once through an `aria-live="polite"` region as "Revealing",
  not three separate numbers; after opening, the region reads "<left name>: … <right name>: … <verdict>" using
  the slots' accessible text. The card can be skipped with one tap or the Done button, which receives focus as
  soon as it appears. Nothing in the reveal depends on colour: each slot is headed by an avatar and a name.
- `SealedWaiting`: the headline is a heading; the three actions are a list of buttons; the tease field has a
  visible label and a character counter ("42 of 60").
- `GhostBar`: `role="progressbar"` with `aria-valuenow`, `aria-valuemax` and a label such as "Robin's ghost, 14
  points". It is not announced on every change (no live region).
- `HintGiftSheet` and `MailList`: status is always text plus an icon shape, never colour alone. Wrapped and
  unwrapped gifts differ in shape.
- Text scales to 200% without clipping: the two reveal slots switch to the stacked layout automatically when
  the root font size is 20 px or more, or when either slot's content is wider than its column.
- Layout: every component fits 360 px with 16 px side padding. Side-by-side slots are 158 px wide at 360 px.
- Reduced motion: no curtain travel, no hops, no wobble, no particle bursts; cross-fades of at most 200 ms.
- Settings (`DuoSettings`, embedded by features in their settings sheets):
  - **Raft day row** (shared by both partners): "Our puzzle day turns over at 4:00 am, Lisbon time. That is
    8:00 pm on this phone." with a "Use this phone's time zone" button, shown only when the device zone
    differs from the Raft zone. It asks for confirmation ("Today's puzzles stay as they are; tomorrow follows
    the new clock.") and needs a connection.
  - **Skip reveal countdown** (this device only, default off): `usePref('word-duo.quickReveal', false)`.
- Calm mode, sound, haptics and theme are owned elsewhere (features and `@/core/prefs`); the kit only obeys.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-duo-kit` is clean: no type errors in the kit's files and every unit test in
   section 11 passes.
2. `raftDayKey`, `raftDayStart` and `nextRolloverAt` match every row of the vector table in 4.1, including
   both clock-change rows, and two different device zones give the same key for the same config and instant.
3. After `setZone`, the day key never decreases, whichever direction the zone moves (property test over 200
   random instant and zone pairs).
4. `raftSeed` matches the five seed vectors in 4.1, and differs between `daily` and `practice` for the same key.
5. Two-opener race: two fake clients call `ensurePuzzle` for the same key at once with generators that return
   **different** payloads; both end with the identical stored puzzle, exactly one document exists, and neither
   client ever exposes a puzzle with `rev === 0`.
6. `usePuzzle` reports `offline` when the create cannot reach the server and recovers to `ready` on reconnect
   without a manual retry; `scope: 'local'` reaches `ready` with the connection off and writes no document.
7. `sealedPhase` returns the right phase for all 32 input combinations (table-driven test against 4.3).
8. Casual sealing: the hook returns `theirs: null` in `partner-in` even though the partner's document is in
   the cache; `openBlob(sealBlob(x, s), s)` round-trips arbitrary JSON; the blob vector in 4.3 matches exactly.
9. Strict sealing, against a fake store that implements the platform's seal rule: the first result is locked
   for the partner; both unlock when the second arrives; in a round closed with one result, the absent
   partner's auto-written pass unlocks the other result and the phase stays `closed`.
10. `submit` rejects with `closed`, `already-submitted` and `too-large` in the documented cases and succeeds
    with the connection off.
11. Ghost: the recorder never produces decreasing `t`, enforces all three caps with `truncated`, and
    `ghostAt` returns score 0 before the first scored event, the last `s` at each step, and `finalScore` with
    `done` at and after `durationMs`; a 60-word run packs under 2 KB; pruning deletes only my own unkept
    ghosts older than 14 days.
12. Hint gifts: the sixth gift for one puzzle is refused with `limit`; `open` by the sender is refused; `open`
    twice keeps the first `openedAt`.
13. Mail: `nextMailStatus` matches 4.6 for every (status, action, actor) triple; `recall` succeeds on `sent`
    and is refused after the recipient opens; a secret is invisible to the recipient's client until the
    author's `sweepMail` runs after `finish`, and with `revealOn: 'solved'` stays hidden after `gave-up`.
14. `planMoment` produces exactly the grants, stat, feed and tally of the mapping table for every event shape,
    and `wordMoment` called twice with the same event performs its platform calls once.
15. `useBothPlayedTally`: marking the same day from both clients yields `days === 1`; days across two years sum.
16. The `strings.ts` lint test passes, and `duoLine` returns the same string for the same round id on both
    clients.
17. **Two-phone scenario** (`e2e.play.mjs`, on the kit demo): A and B open the demo on a new Raft and see the
    same stored puzzle text. A submits a sealed result and sees `SealedWaiting` with exactly three actions and
    a tease field; A sends a tease. B sees the tease banner and the "has played" line, and does **not** see A's
    result anywhere in the page text. B submits: B's reveal card plays and shows both results; A's phone shows
    an inbox item, and opening it plays the same card with the same verdict line. A sends a hint gift; B
    unwraps it and A sees "Unwrapped". A sends mail with a secret; B opens and solves it; after A's page
    regains focus, B sees the secret. Screenshots at each step look right at 390 px in both themes.
18. Not paired: every hook renders without errors with one member; `SealedWaiting` shows the unpaired line and
    its actions; `send` calls refuse cleanly.
19. Every component renders without horizontal scroll at 360 px, in light and Night Cove themes, with reduced
    motion on and off, and at 200% text size (reveal slots stack).
20. The kit writes only to `word-duo-kit.config` and to the collections of the module id it was given, makes
    no network requests of its own, and imports only from `@/core/*`, installed packages and its own folder.

---

## 11. Build notes

**Size.** M, upper end: about 1,400 to 1,600 lines of source plus about 600 lines of tests. If it must shrink,
cut in this order: `DuoSettings` zone change (keep the read-only line), `GhostBar` polish, `recall`.

**Files.**

```
src/kits/word-duo-kit/
  index.ts              the only public entry: re-exports exactly section 3
  config.ts             every number in 4.9 and the reward table
  strings.ts            all copy (section 6)                               + strings.test.ts
  platform.ts           the ONLY file importing @/core/services, @/core/registry and @/core/nav:
                        grant, notifyPartner, clearNotice, postFeed, recordStat, featureTitle, pendingWordTurn
  io.ts                 DuoIO = { db, now, me, partner, spaceId, online }; realIO() from @/core/sdk
  hash.ts               fnv1a32, xorshift32, base64url                     + hash.test.ts
  ledger.ts             device once-keys                                   + ledger.test.ts
  raft-day.ts           pure day maths, config document, useRaftDay        + raft-day.test.ts
  puzzle.ts             ensurePuzzle, usePuzzle, tease                     + puzzle.test.ts
  sealed.ts             blob codec, sealedPhase, useSealedRound            + sealed.test.ts
  ghost.ts              recorder, pack and unpack, ghostAt, save, prune    + ghost.test.ts
  hints.ts              useHintGifts                                       + hints.test.ts
  mail.ts               nextMailStatus, usePuzzleMail, sweepMail           + mail.test.ts
  moment.ts             planMoment, wordMoment                             + moment.test.ts
  tally.ts              useBothPlayedTally, bests                          + tally.test.ts
  ui/SealedRevealCard.tsx  ui/OtterPeek.tsx  ui/SealedWaiting.tsx  ui/TeaseBanner.tsx
  ui/GhostBar.tsx  ui/HintGiftSheet.tsx  ui/MailList.tsx  ui/DuoSettings.tsx
  testing/fake-io.ts    in-memory two-client store (see below); not exported from index
  dev/demo.html, dev/*  the demo page (Vite only, never built): four tiny panels that exercise parts 2 to 6 with a number-picking toy round
  e2e.play.mjs          the scenario in checklist item 17
  README.md             API with examples, the casual-sealing honesty note, deviations, the "later" list
```

**Structure rule.** Every data function has a core form that takes a `DuoIO` first (`submitCore(io, …)`), and
the public function binds `realIO()`. Hooks are thin: `useCollection` plus a `useMemo` over the core
selectors. This is what makes the two-client tests possible without a browser or a server.

**`testing/fake-io.ts`.** One shared in-memory store with two client views. It must model: per-document `rev`,
`ifRev` (including 0 = must not exist) with `ConflictError`, `private` (invisible to the other client until
`reveal`), `sealed` (locked with null data for the other client until both have written with the same seal key
in the collection), nested merge patches, an `online` switch per client that makes compare-and-set and
`reveal` throw `OfflineError` and queues plain writes, and a settable clock. About 150 lines; it mirrors
PLATFORM section 7 and nothing more.

**Pure units that must have tests.** `dayKeyAt`, `dayStartAt`, zone-change floor; `fnv1a32`, `raftSeed`;
`ensurePuzzle` race, offline and conflict paths; `sealBlob` and `openBlob`; `sealedPhase`; submit rules and
strict pass; recorder caps and monotonic time; `ghostIndexAt`, `ghostAt`; ghost pack and unpack round trip;
hint limits and open rules; `nextMailStatus`, derived status, recall, secret sweep; `planMoment` for every
event shape; ledger eviction; tally merge; `duoLine` determinism; the strings lint.

**Before coding, read** `docs/api/sdk.md`, `docs/api/services.md` and `docs/api/ui.md` once they exist, and
adjust only `platform.ts` and `io.ts` to the real signatures. Points to confirm there:

1. A non-hook way to read the session (space id, me, partner) for `raftSeed`, `saveGhost` and `wordMoment`.
   If only hooks exist, `io.ts` keeps the last values seen by any kit hook and non-hook calls throw
   `DuoError('not-ready')` before the first hook has mounted.
2. That the author of a sealed document can read their own data before the reveal. If not, the kit keeps a
   copy of "mine" in the device ledger store for strict rounds.
3. The shape of inbox items (`feature`, `kind`, `link`, unread flag) used by `pendingWordTurn`.
4. Whether `src/core/services/day.ts`'s pure helpers (`dayKey`, `startOfDay`, `addDays`) are exported.
5. The moods `OtterAvatar` accepts, for the peek and the draw pose.
6. The demo opens at `/src/kits/word-duo-kit/dev/demo.html`; `e2e.play.mjs` runs there. No route is needed.

**`SealedWaiting` fill-in rule.** Show the feature's actions first (at most three), then add from this list,
skipping the current module and anything `getFeature(id)` does not know, until three are shown: (1) the oldest
unread `turn` inbox item whose feature id starts with `word-`; (2) `word-tide-table`; (3) `word-anemone`;
(4) `word-pocket`; (5) "Back to the Word Shore" (`nav.home()`), which is always available. With the feature's
practice action and any build that contains the priority-1 modules, the panel always shows exactly three. In
development builds, warn in the console if fewer than three could be shown.

**Risks.**

- **Platform drift.** The SDK and services are being written in parallel; every platform touch point is in
  two files on purpose.
- **Two notions of "day".** The platform's economy day is each member's local day; puzzle identity uses the
  Raft day defined here. They answer different questions (caps versus "which puzzle") and must not be mixed:
  features use `raftDayKey()` for puzzle and round ids and never `day.today()`.
- **Casual sealing is not secret.** Anyone who goes looking can decode it. Features with content that would
  hurt to leak (Quick Catch answers, clue drafts) must pass `sealing: 'strict'`.
- **Strict reveal after closing depends on the absent partner opening the round** (their phone writes the
  pass). Acceptable: until then there is nobody waiting to see anything.
- **Mail secrets depend on the author's phone.** Mitigated by the sweep in each feature's widget and by the
  one "finished your puzzle" notice.
- **Unsharded collections.** `M.daily` and `M.sealed` grow by a few hundred small documents a year per feature.
  That is within the brief's "thousands of small documents", but it is the first thing to shard if profiling
  on a real phone shows slow loads.

**v1 (must have).** Parts 1 to 7 exactly as specified above, the seven public components (plus the internal
`OtterPeek`), the strings file, the fake
store and tests, the demo and its two-phone run, the README.

**Later.**

- Move casual rounds onto platform sealed documents too, if the platform adds a way to open a sealed document
  alone after a deadline (today that is the one thing casual sealing does that the platform cannot).
- Scheduled mail ("deliver on Friday morning"), and deleting finished mail as a keepsake control.
- "Watch the reveal together": when presence shows both partners on the reveal, sync the countdown over a
  realtime channel so the curtain lifts at the same instant on both phones.
- `useSealedHistory(moduleId)` for archive screens; monthly sharding of dailies and sealed results.
- Optimistic offline creation of a daily, reconciled when the stored copy turns out to be identical.
- A "race my own best" ghost (`keep: true` runs chosen automatically) and ghost-versus-ghost replays.
- If core adopts these patterns for Party and Arcade (overview open question 7), this kit becomes a thin
  re-export with the word-specific strings and the `wordMoment` table.

## Changes

Corrections after review; the kit's code already follows them, except that the first point is a rule for features.

- **Match kit games never call `wordMoment` with `finished`**, and `ref` is spelled out as the payout's identity (4.7).
- Payload types accept `interface` types (`JsonLike`); `PuzzleMail` carries `revealOn` (3.0 to 3.6).
- A solo draw, or a draw or clear without a partner, pays no Pearl, feed line or tally (4.7).
- `best` records no stat; `stats.record` gets the once-key, so two devices cannot count twice (4.7, 4.8, 7.4).
- Notice keys end with the recipient's member id (7.2).
- The demo lives in `dev/` and needs no route.
