# `party-play-kit` — Play Kit

| | |
|---|---|
| Kind | kit (headless), `src/kits/party-play-kit/`, public entry `index.ts` |
| Size | L (about 2,300 lines of code plus about 1,100 lines of tests, excluding bundled lines) |
| Priority | 1 — on every party feature's critical path; the API in section 3 freezes first |
| Depends on | `party-deck-kit` (type import of `DealFilter` only), `@/core/sdk`, `@/core/services`, `@/core/nav`, `@/core/registry` |
| Used by | every `party-*` feature and `party-sandbar` |
| Binding inputs | `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/party/_overview.md` sections 3.3, 4.2, 5 and 6.2 |

This spec firms up the sketch in overview section 4.2. Every name in that sketch is kept with the same
meaning. Additions are listed in section 3.13 so other spec writers can see them at a glance. Where the
overview and `docs/PLATFORM.md` differ on a platform call, this spec follows PLATFORM.md (section 3.1).

---

## 1. Summary and fantasy

Play Kit is the engine room under the Sandbar: it runs the "sealed, then together" moment that every party
game is built around. Each partner answers in private, in any order, hours apart if they like, and the two
answers pop open for both the instant the second one lands. Around that moment it supplies everything a game
needs so that a new game is mostly content and a few screens: banking rounds ahead, comparing answers without
ever scoring the relationship, paying out Shells and Pearls exactly once, saving keepsakes, parking "tell me
later" stories, handing out stamps, and letting Moonpath run other games as stages.

It has no screens. Its delight is reliability: the reveal always appears, nothing is ever counted twice, and
no partner is ever told the other one is slow.

---

## 2. Modes and two-player model

### 2.1 Paces

The kit implements model **S** (sealed pair) and model **H** (one phone) from overview 3.4, and is the finish
glue for models **T** and **L** (Match kit and Live kit games call `finishPlay`).

| Pace | Where answers live | Reveal | Notifications | Rewards |
|---|---|---|---|---|
| `async` (default) | sealed documents, one per step or one pack per member | server reveals both when the second arrives | automatic, budgeted (4.12) | each member's phone finishes for that member |
| `live` | same as `async` | same; both phones flip within about a second | none (both are present) | same |
| `one-phone` (flagged) | memory on one device | when both answers are in memory | none | the one device finishes for both |

Reveal policy is independent of pace:

- `per-step`: step k reveals when both have sealed step k. Use for short rounds (at most 20 steps).
- `per-session`: nothing reveals until both have sealed every step. Use for quizzes and swipe storms (at most
  60 steps).

### 2.2 What each partner sees (per-step, async — the reference flow)

A creates a three-step session while B is offline.

| Moment | A's phone | B's phone |
|---|---|---|
| A seals step 0 | Bubble closes at once (optimistic). `cursor` moves to `answer` step 1. One `waiting` notice is queued for B. | offline |
| A seals steps 1 and 2 | `cursor.phase = 'waiting'`. The game shows its "while you wait" choices. The session is in A's `mineWaiting`. | offline |
| B comes online | nothing changes | Session appears in `forMe`. B's entry docs for A are `locked` (existence only). Inbox: "A bubble is waiting for you in Rather Otter." |
| B seals step 0 | If A is on this screen: `revealed` flips, the reveal plays. Otherwise the session joins A's `toReveal`. | B's bubble closes; within about a second A's entry unlocks, `revealed` flips, the reveal plays. B never waits on A's device. |
| B marks step 0 watched, seals 1 and 2 | — | Same per step. After the last reveal `cursor.phase = 'done'`; the game shows its summary and calls `finishPlay` (B's Shells, the Pair Pearl). One `reveal` notice goes to A if A is not in this game. |
| A opens the game later | `cursor.phase = 'reveal'` for steps 0, 1, 2 in order, then `done`; the game calls `finishPlay` (A's Shells; the Pearl is already shown as earned). | — |

If B is offline when sealing: the bubble still closes, `delivery` is `'queued'`, and the game says
"Sealed. It will pop when you are back online." The reveal arrives on reconnect with no further taps.

With `per-session` the only difference is that B sees nothing of A (not even progress) until A has sealed
every step, and the reveal is one event covering all steps.

### 2.3 When the partner is away

The kit never blocks. It gives each game the pieces of the away law:

- **Bank ahead**: `canBank` is true while fewer than `MAX_BANKED` (3) of my sessions in this module are
  waiting on the partner. Banked sessions are gifts in the partner's `forMe` stack.
- **Solo opposition**: `barnacle` supplies seeded guesses, picks and accuracy.
- **Nothing accusatory**: the kit exposes `mineWaiting` as data but ships no copy that says the partner has
  not answered. `checkCopy` (3.6) rejects such wording in notification and feed text.
- **Stale sessions** drift away silently after 30 untouched days (4.1). No notice is sent.

### 2.4 Not paired yet

`usePartner()` may be `null`. Sessions can still be created and sealed (they will be waiting when the partner
joins); notifications are skipped; `finishPlay` pays Shells for the one participant and no Pearls.

---

## 3. Public API

Everything below is exported from `src/kits/party-play-kit/index.ts`. Nothing else is importable.

### 3.1 Conventions and platform mapping

- Hooks may be called anywhere inside `<PartyProviders>`. Plain functions (`createSession`, `finishPlay`,
  `saveKeepsake`, `giveStamp`, `notifyPartner`, `rewardDeckComplete`) read identity, presence and connection
  from a module-level ref that `PartyProviders` keeps current; outside a mounted provider they reject with
  `PartyError('no-provider')`.
- All writes are optimistic and resolve when applied locally unless marked **(server)**, which means
  compare-and-set: they reject with `PartyError('offline')` when offline and `PartyError('too-late')` on a
  conflict.
- Type aliases the overview calls platform types are defined here because PLATFORM.md uses plain strings and
  numbers: `MemberId = string` (`Member.id`), `ModuleId = string`, `ServerTime = number` (epoch ms from
  `now()`), `LocalDay = string` (`day.today()`), `DeepLink = string` (an absolute in-app path from
  `link()`).

| Kit need | Platform call used (PLATFORM.md section) |
|---|---|
| Sealed pair | `db.set(coll, id, data, { sealed: key })`; partner's doc is `locked` until both exist (7) |
| Private drafts, notification ledger | `db.merge(..., { private: true })` (7) |
| Per-member maps on a shared doc | `db.merge` with a nested object keyed by my member id (7) |
| Unseal, withdraw, handoff create | `db.del(..., { ifRev })`, `db.update`, `db.set(..., { ifRev: 0 })` (7) |
| Rewards | `rewards.grant({ feature, reason, shells?, pearls?, xp?, key })` (11) |
| Notifications | `notify.partner({ feature, title, body, link, kind, key })`, `notify.clear(key)` (11) |
| Feed | `activity.post({ feature, text, icon, link, together, key })` (11) |
| Stats | `stats.record(feature, { result, score, vs, mode })` plus kit counters (11) |
| Local day | `day.today()`, `day.key(ts)` (11) |
| Installed modules | `useFeatures()` from `@/core/registry` |
| Links and leaving | `link()` and `go()` from `@/core/nav` |

### 3.2 Shared types, constants, errors

```ts
import type { DealFilter } from '@/kits/party-deck-kit';

export type MemberId = string;
export type ModuleId = string;
export type ServerTime = number;
export type LocalDay = string;
export type DeepLink = string;

export const MAX_BANKED = 3;                 // open banked sessions per module per author
export const NOTE_MAX = 80;                  // "because" note, in code points
export const MAX_STEPS = 60;                 // per-session policy
export const MAX_STEPS_PER_STEP = 20;        // per-step policy
export const MAX_ENTRY_BYTES = 1024;         // JSON size of one sealed entry
export const STALE_DAYS = 30;                // untouched collecting session becomes archived
export const RETAIN_DAYS = 45;               // finished or archived sessions are pruned after this
export const FLAGS: { readonly onePhone: boolean };   // v1: false

export type PartyErrorCode = 'no-provider' | 'invalid' | 'missing' | 'bank-full' | 'too-late' | 'offline'
  | 'not-ready' | 'one-phone-off' | 'queue-full' | 'copy';
export class PartyError extends Error { readonly code: PartyErrorCode; readonly detail?: string }

/** Mount once at the root of every party feature (and the Sandbar). Renders children immediately. */
export function PartyProviders(p: { moduleId: ModuleId; children: React.ReactNode }): JSX.Element;
```

### 3.3 Sessions

```ts
export type Pace = 'async' | 'live' | 'one-phone';
export type RevealPolicy = 'per-step' | 'per-session';
export type SessionStatus = 'collecting' | 'revealed' | 'finished' | 'archived';

export interface PartySession<Cfg = unknown, Step = unknown, Sum = unknown> {
  id: string;
  moduleId: ModuleId;
  mode: string;
  createdBy: MemberId; createdAt: ServerTime; updatedAt: ServerTime;
  pace: Pace; reveal: RevealPolicy;
  setting: 'together' | 'apart';
  seed: string;
  config: Cfg;
  steps: readonly Step[];                   // dealt card ids or generated items; written once by the creator
  sealed: Record<MemberId, number[]>;       // step indexes each partner has sealed, ascending
  watched: Record<MemberId, number[]>;      // revealed steps each partner has watched, ascending
  revealedSteps: number[];                  // derived, never stored (4.6)
  status: SessionStatus;                    // derived, never stored (4.1)
  summary?: Sum; finishedAt?: ServerTime;
  launch?: PartyLaunch;                     // set when started from Moonpath
  quiet?: boolean;                          // heat >= 2 or depth 4: generic notification text, no feed text
}

export interface NewSession<Cfg, Step> {
  moduleId: ModuleId; mode: string; pace: Pace; reveal: RevealPolicy; config: Cfg; steps: Step[];
  setting?: 'together' | 'apart';           // default: 'apart' for async, otherwise 'together'
  seed?: string;                            // default: newId()
  quiet?: boolean; launch?: PartyLaunch;
  autoNotify?: boolean;                     // default true; false = the kit sends no waiting/reveal notices
  id?: string;                              // deterministic id (handoffs); creation is then (server)
}
export function createSession<Cfg, Step>(init: NewSession<Cfg, Step>): Promise<PartySession<Cfg, Step>>;

/** Both phones call this for a Moonpath stage; exactly one deals, both end up in the same session. (server) */
export function ensureHandoffSession<Cfg, Step>(launch: PartyLaunch,
  make: () => Promise<Omit<NewSession<Cfg, Step>, 'id' | 'launch'>>): Promise<PartySession<Cfg, Step>>;

export type CursorPhase = 'answer' | 'reveal' | 'waiting' | 'done';
export interface Cursor { phase: CursorPhase; step: number }        // step is -1 for 'waiting' and 'done'

export function useSession<Cfg = unknown, Step = unknown, Sum = unknown>(id: string | null | undefined): {
  status: 'loading' | 'ready' | 'missing';
  session?: PartySession<Cfg, Step, Sum>;
  cursor?: Cursor;                          // what I should do next in this session (4.2)
  withdraw(): Promise<void>;                // creator only, while the partner has sealed nothing (server)
  markWatched(steps?: number[]): Promise<void>;   // default: every revealed step
};

export function useModuleSessions(moduleId: ModuleId): {
  forMe: PartySession[];                    // partner sealed something I have not
  mineWaiting: PartySession[];              // I sealed something the partner has not, and nothing is for me
  toReveal: PartySession[];                 // a reveal is ready that I have not watched
  resumable: PartySession[];                // collecting, I can act, in none of the lists above
  recent: PartySession[];                   // finished, newest first, at most 20
  banked: number;                           // count used by canBank (4.2)
  canBank: boolean;                         // banked < MAX_BANKED
};

/** Domain-wide view for the Sandbar's "waiting for you" stack. */
export function usePartyWaiting(): {
  total: number;                            // forMe + toReveal sessions, each session counted once
  byModule: Record<ModuleId, { forMe: number; toReveal: number; mineWaiting: number }>;
  sessions: PartySession[];                 // forMe and toReveal, oldest first
};

// pure helpers (unit-tested)
export function sessionStatus(s: StoredSession, updatedAt: ServerTime, nowMs: ServerTime): SessionStatus;
export function revealedStepsOf(s: Pick<PartySession, 'reveal' | 'sealed' | 'steps'>): number[];
/** myDraftSteps: for per-session sessions, the steps held in my private draft (4.4); the hook supplies it. */
export function cursorOf(s: PartySession, me: MemberId, myDraftSteps?: readonly number[]): Cursor;
export function bucketsOf(s: PartySession, me: MemberId, partner: MemberId | null):
  { forMe: boolean; mineWaiting: boolean; toReveal: boolean; resumable: boolean; banked: boolean };
export function isQuietContent(cards: readonly { depth?: number; heat?: number }[]): boolean;   // any heat >= 2 or depth 4
export function sessionLink(s: { id: string; moduleId: ModuleId }): DeepLink;     // link(moduleId, '/s/' + id)
```

`StoredSession` is the document shape in section 5.1.

### 3.4 Sealed entries

```ts
export interface Sealed<A, P = never> {
  step: number; memberId: MemberId;
  answer: A | null;                         // null = skipped
  prediction?: P; note?: string;            // note: at most NOTE_MAX code points
  sealedAt: ServerTime;
}

export interface SealedStep<A, P = never> {
  status: 'loading' | 'ready' | 'missing';
  mine?: Sealed<A, P>;
  partner?: Sealed<A, P>;                   // defined only once revealed
  partnerSealed: boolean;
  revealed: boolean;
  watched: boolean;                         // I have marked this step watched
  delivery: 'none' | 'queued' | 'sent';     // my entry: absent / applied locally only / confirmed by the server
  canUnseal: boolean;                       // mine exists, partner has not sealed, online, delivery 'sent'
  seal(answer: A | null, extra?: { prediction?: P; note?: string }): Promise<void>;
  unseal(): Promise<void>;                  // allowed until the partner seals this step (server)
  markWatched(): Promise<void>;
}
/** `as` is required for one-phone sessions (whose turn it is) and ignored otherwise. */
export function useSealedStep<A, P = never>(sessionId: string, step: number,
  opts?: { as?: MemberId }): SealedStep<A, P>;

export function useSealedAll<A, P = never>(sessionId: string, opts?: { as?: MemberId }): {
  mine: Sealed<A, P>[];                     // every step I have sealed, ascending
  partner: Sealed<A, P>[];                  // revealed steps only, ascending
  revealedSteps: number[];
  allRevealed: boolean;                     // every step of the session is revealed
};

/** Ephemeral "partner is here / choosing / sealed" for SessionShell.partnerState. */
export function usePartnerState(sessionId: string, step?: number): {
  state: 'away' | 'here' | 'thinking' | 'sealed';
  touch(): void;                            // call on option taps and typing; throttled inside
};
```

### 3.5 Scoring helpers (pure)

```ts
export interface PairResult<A> { step: number; a: A | null; b: A | null; same: boolean;
  aKnewB?: boolean; bKnewA?: boolean }
export function comparePairs<A>(a: Sealed<A, A>[], b: Sealed<A, A>[], eq?: (x: A, y: A) => boolean): PairResult<A>[];
export function tally(r: PairResult<unknown>[]): { answered: number; same: number;
  insight: { a: number; b: number }; discoveries: number; biggestSplits: number[] };
export function matchLine(same: number, of: number): string;      // never a percentage under 20, never "compatibility"
export function normalizeGuess(s: string): string;                // case, accents, punctuation, articles
export function closeEnough(guess: string, answer: string, alts?: string[]): boolean;   // edit distance by length
export function jsonEqual(x: unknown, y: unknown): boolean;       // default eq: structural, key-order independent
```

### 3.6 Finishing

```ts
export type RewardTier = 'none' | 'quick' | 'standard' | 'long';
export type Outcome =
  | { kind: 'shared' }
  | { kind: 'coop'; stars: 0 | 1 | 2 | 3; best?: boolean }
  | { kind: 'versus'; winner: MemberId | 'draw' | 'house' };       // 'house' = Barnacle won a solo game
export interface Finishable { id: string; moduleId: ModuleId; launch?: PartyLaunch; quiet?: boolean }
export interface FinishInput<Sum = unknown> {
  tier: RewardTier; outcome: Outcome; summary?: Sum;
  participants: MemberId[];                       // who actually played (1 or 2 member ids)
  mode?: string;                                  // passed to platform stats
  stats?: Record<string, number>;                 // my increments; short keys, the kit namespaces by module (4.11)
  bests?: Record<string, number>;                 // keep-max values
  feed?: { text: string; link?: DeepLink } | null;   // undefined = automatic moments only; null = nothing
  keepsake?: NewKeepsake;
  summaryLine?: string;                           // one line returned to Moonpath, at most 80 characters
}
export interface FinishResult { shells: number; pearls: number; bondXp: number; capped: boolean; returnTo?: DeepLink }

/** Idempotent per (target.id, member). Works for play-kit sessions and for Match kit or Live kit games alike. */
export function finishPlay<Sum>(target: Finishable, input: FinishInput<Sum>): Promise<FinishResult>;
/** Live view of my receipt; pearls update when the partner's phone earned the shared Pearl first. */
export function useFinishReceipt(targetId: string | null | undefined): FinishResult | undefined;
/** Navigate back to Moonpath (or anywhere) after a finish: go(returnTo, { replace: true }). */
export function leaveTo(returnTo: DeepLink): void;

export function notifyPartner(target: Finishable, kind: 'turn' | 'waiting' | 'reveal' | 'invite', text: string): Promise<void>;
/** Counts a finished deck in the domain stats, once per tide. Pays and posts nothing: party-deck-kit does both (4.11).
 *  Call when justCompletedCycle is true, with cycle = deck.cycle - 1 (the tide that just finished). */
export function rewardDeckComplete(p: { moduleId: ModuleId; deckId: string; cycle: number; deckTitle: string }): Promise<void>;

export const REWARDS: Readonly<Record<RewardTier, { shells: number; xp: number }>>;   // 7.1
export function usePartyStats(moduleId: ModuleId | '_party'): {
  me: Record<string, number>; partner: Record<string, number>;
  sum: Record<string, number>; max: Record<string, number>;      // across the two members
  best: Record<string, number>;                                   // pair bests (max of both members' bests)
};
/** Returns the banned phrases found in user-facing party copy (empty array = fine). */
export function checkCopy(text: string): string[];
```

### 3.7 Launch handoff

```ts
export interface PartyLaunch { playlistId: string; stepIndex: number; returnTo: DeepLink;
  mode?: string; rounds?: number; filter?: DealFilter }
export interface PartyEntry { mode?: string; rounds?: number; filter?: DealFilter; launch?: PartyLaunch }

export function partyLink(moduleId: ModuleId, opts?: Partial<PartyLaunch> & { mode?: string; rounds?: number }): DeepLink;
export function usePartyEntry(): PartyEntry | null;         // any quick-start or launch link; null on a normal visit
export function usePartyLaunch(): PartyLaunch | null;       // non-null only for a complete Moonpath launch
export function handoffSessionId(l: PartyLaunch): string;   // 'ho.<playlistId>.<stepIndex>'
export interface HandoffResult { moduleId: ModuleId; summaryLine: string; outcome: Outcome; at: ServerTime }
export function useHandoffResult(playlistId: string, stepIndex: number): HandoffResult | undefined;

// pure (unit-tested)
export function encodeEntry(e: PartyEntry): string;         // base64url of compact JSON
export function decodeEntry(blob: string): PartyEntry | null;   // null on anything invalid; never throws
```

### 3.8 Catalog

```ts
export interface PartyGame {
  id: ModuleId; title: string; pitch: string; glyph: string;
  family: 'talk' | 'quiz' | 'bluff' | 'create' | 'coop' | 'story' | 'out-and-about';
  minutes: [number, number]; paces: Pace[]; best: 'together' | 'apart' | 'both';
  quick?: { label: string; mode: string; rounds: number };       // the sixty-second door
  embed?: { modes: string[]; defaultRounds: number };            // can run as a Moonpath stage
  solo: boolean; priority: 1 | 2 | 3;
}
export const PARTY_CATALOG: readonly PartyGame[];              // 17 games, section 6.1
export function useAvailableGames(): PartyGame[];              // catalog filtered by the platform registry (4.14)
export function gameTitle(moduleId: ModuleId): string;         // catalog title, or 'the Sandbar' when unknown
```

### 3.9 Keepsakes, story queue, stamps

```ts
export type KeepsakeKind = 'doodle' | 'book' | 'reading' | 'collage' | 'ending' | 'title' | 'glyph'
                         | 'discovery' | 'night' | 'card';
export interface Keepsake { id: string; moduleId: ModuleId; kind: KeepsakeKind; title: string;
  createdAt: ServerTime; by: MemberId[];
  preview: { text?: string; drawing?: string /* encoded, <= 2 KB */; blobId?: string; glyph?: string };
  link: DeepLink; hearts?: Record<MemberId, true> }
export type NewKeepsake = Omit<Keepsake, 'id' | 'createdAt' | 'hearts'>;
export function saveKeepsake(k: NewKeepsake, opts?: { id?: string; announce?: boolean; quiet?: boolean }): Promise<Keepsake>;
export function useKeepsakes(filter?: { moduleId?: ModuleId; kind?: KeepsakeKind; limit?: number }): Keepsake[];
export function heartKeepsake(id: string, on: boolean): Promise<void>;
export function removeKeepsake(id: string): Promise<void>;     // either partner; the caller confirms first

export interface StoryOwed { id: string; text: string; owedBy?: MemberId; moduleId: ModuleId;
  createdAt: ServerTime; toldAt?: ServerTime }
export function useStoryQueue(): { items: StoryOwed[];          // untold first (oldest first), then told (newest first)
  add(text: string, from: { moduleId: ModuleId; owedBy?: MemberId }): Promise<void>;
  markTold(id: string): Promise<void>; remove(id: string): Promise<void> };

export type Stamp = 'funniest' | 'sweetest' | 'unhinged';
export const STAMP_LABELS: Readonly<Record<Stamp, string>>;     // 'Funniest' | 'Sweetest' | 'Most unhinged'
export function giveStamp(to: MemberId, stamp: Stamp,
  ctx: { moduleId: ModuleId; label: string; roundKey?: string; quiet?: boolean }): Promise<void>;
export function removeStamp(roundKey: string): Promise<void>;   // take back my stamp for that round
export function useStamps(): { to: MemberId; stamp: Stamp; label: string; moduleId: ModuleId; at: ServerTime }[];
```

### 3.10 Barnacle

```ts
export const barnacle: {
  name: 'Barnacle';
  pick<T>(seed: string, options: readonly T[], weights?: readonly number[]): T;
  guessNumber(seed: string, truth: number, spread?: number): number;
  knows(seed: string, difficulty: 1 | 2 | 3): boolean;          // seeded trivia accuracy: 85 / 60 / 35%
  line(kind: 'welcome' | 'waiting' | 'twin' | 'split' | 'discovery' | 'deck-done' | 'skip' | 'solo-win'
     | 'solo-loss', seed: string): string;
};
export function seeded(seed: string): { next(): number; int(min: number, max: number): number };   // the kit's own PRNG
```

### 3.11 Usage examples

**A. A per-step sealed game (the pattern `party-rather` implements).**

```tsx
// App.tsx
export default function App() {
  return <PartyProviders moduleId="party-rather"><Routes /></PartyProviders>;
}

// Starting a round: only the creator deals; the ids go into the session.
async function startRound(deck: DeckHandle<Dilemma>, rounds: number) {
  const dealt = await deck.deal(rounds);
  const cards = dealt.flatMap((d) => (d.source === 'resting' ? [] : [d.card]));   // `resting` has no card
  if (cards.length === 0) return;                                                  // the game shows its empty line
  const s = await createSession<{}, string>({
    moduleId: 'party-rather', mode: 'dilemmas', pace: 'async', reveal: 'per-step',
    config: {}, steps: cards.map((c) => c.id), quiet: isQuietContent(cards),
  });
  nav.go(`/s/${s.id}`);
}

// Playing it: the cursor says what this partner does next.
function Round({ id }: { id: string }) {
  const { status, session, cursor } = useSession<{}, string>(id);
  if (status !== 'ready' || !session || !cursor) return <RoundSkeleton status={status} />;
  if (cursor.phase === 'answer') return <AnswerStep session={session} step={cursor.step} />;
  if (cursor.phase === 'reveal') return <RevealStep session={session} step={cursor.step} />;
  if (cursor.phase === 'waiting') return <WhileYouWait session={session} />;     // bank another, write a bottle
  return <Summary session={session} />;
}

function AnswerStep({ session, step }: { session: PartySession<{}, string>; step: number }) {
  const sealed = useSealedStep<'a' | 'b', 'a' | 'b'>(session.id, step);
  const partner = usePartnerState(session.id, step);
  const [pick, setPick] = useState<'a' | 'b'>(); const [guess, setGuess] = useState<'a' | 'b'>();
  const [note, setNote] = useState('');
  return (
    <SessionShell /* ... */ partnerState={partner.state}>
      <ChoiceRow /* ... */ value={pick} onPick={(v) => { setPick(v); partner.touch(); }} />
      <PredictRow /* ... */ value={guess} onPick={setGuess} />
      <BecauseInput value={note} onChange={setNote} max={NOTE_MAX} />
      <SealButton ready={!!pick && !!guess} sealed={!!sealed.mine}
        onSeal={() => sealed.seal(pick!, { prediction: guess, note })} />
      <Button variant="ghost" onClick={() => sealed.seal(null)}>Skip</Button>
    </SessionShell>
  );
}

function RevealStep({ session, step }: { session: PartySession<{}, string>; step: number }) {
  const s = useSealedStep<'a' | 'b', 'a' | 'b'>(session.id, step);
  if (!s.revealed || !s.mine || !s.partner) return null;
  const [r] = comparePairs([s.mine], [s.partner]);
  const verdict = r.same ? 'twin' : r.aKnewB === false ? 'discovery' : 'split';
  return <RevealStage /* ... */ verdict={verdict} caption={barnacle.line(verdict, `${session.seed}:${step}`)}
    onDone={() => s.markWatched()} />;
}

function Summary({ session }: { session: PartySession<{}, string> }) {
  const me = useMe(); const partner = usePartner();
  const all = useSealedAll<'a' | 'b', 'a' | 'b'>(session.id);
  const pairs = comparePairs(all.mine, all.partner);              // a = me, b = partner
  const t = tally(pairs);
  useEffect(() => {
    void finishPlay(session, {
      tier: session.steps.length <= 3 ? 'quick' : 'standard', outcome: { kind: 'shared' },
      participants: partner ? [me.id, partner.id] : [me.id],
      stats: { rounds: t.answered, discoveries: pairs.filter((p) => p.aKnewB === false).length },
      summary: { same: t.same, of: t.answered },
    });
  }, [session.id]);
  const receipt = useFinishReceipt(session.id);
  return <SummaryCard title="Round done" lines={[matchLine(t.same, t.answered)]}
    rewards={receipt && { shells: receipt.shells, pearls: receipt.pearls }} /* ... */ />;
}
```

**B. Finishing a Match kit or Live kit game.** The target only needs an id and a module id.

```ts
const r = await finishPlay({ id: match.id, moduleId: 'party-doodle' }, {
  tier: 'standard', outcome: { kind: 'coop', stars: 3, best: streak > previousBest },
  participants: [me.id, partner.id], bests: { streak },
  keepsake: { moduleId: 'party-doodle', kind: 'doodle', title: 'Lighthouse, allegedly', by: [me.id],
    preview: { drawing: previewOf(drawing) }, link: link('party-doodle', `/d/${match.id}`) },
});
```

**C. Moonpath runs a game as a stage; the game needs no knowledge of Moonpath.**

```ts
// party-date-night: `go` and `link` come from '@/core/nav'
go(partyLink('party-rather', { mode: 'dilemmas', rounds: 3,
  playlistId: night.id, stepIndex: 2, returnTo: link('party-date-night', `/n/${night.id}`) }));
const result = useHandoffResult(night.id, 2);          // { summaryLine: 'You matched on 2 of 3.', ... }

// inside any game, at the App root, before routing
const launch = usePartyLaunch();
if (launch) return <LaunchedRound launch={launch} />;
// LaunchedRound, in an effect that runs once per launch:
const session = await ensureHandoffSession(launch, async () => ({
  moduleId: 'party-rather', mode: launch.mode ?? 'dilemmas', pace: 'live', reveal: 'per-step',
  config: {}, steps: (await deck.deal(launch.rounds ?? 3, launch.filter)).map((d) => d.id) }));
// ... play ..., then:
const r = await finishPlay(session, { /* ... */ summaryLine: matchLine(t.same, t.answered) });
if (r.returnTo) leaveTo(r.returnTo);
```

**D. One phone (flagged).**

```ts
const s = await createSession({ moduleId, mode, pace: 'one-phone', reveal: 'per-step', config, steps });
const turnA = useSealedStep(s.id, 0, { as: me.id });       // A answers, PassThePhone, then:
const turnB = useSealedStep(s.id, 0, { as: partner.id });  // turnB.revealed is true once both are in memory
```

### 3.12 Contract every sealed-pair game follows

1. Wrap the App in `PartyProviders`. Call `usePartyEntry()` at the root before routing: when it is non-null
   the path is `/go/<blob>` and the game must start (or join) the requested round instead of its lobby.
   Unknown `mode` means the game's default mode; `rounds` is clamped to the game's own limits.
2. Mount a session at `/s/:sessionId` (so `sessionLink` works) and drive it from `cursor`.
3. Only the creator deals; steps are immutable.
4. Call `finishPlay` once per member when that member reaches `cursor.phase === 'done'` (or ends early with at
   least one revealed step). Never call platform rewards, notify, activity or stats directly.
5. Never render copy about the partner not having answered. Render what is ready for *me*.
6. **A card that is no longer available seals itself.** The kit knows step ids, not cards, so the cursor keeps
   asking for a step whose card has come to rest (a fence, a switch or "Not for us" since it was dealt; deck-kit
   4.9). When the cursor says `answer` for such a step the game calls `seal(null)` at once, without rendering the
   card, and lets the cursor move on. When it says `reveal` for one, it calls `markWatched()` and moves on. Both
   look like any other skip, so nothing shows whose comfort setting it was. If every step of a round ends this way,
   finish it with tier `none` and show no reward line.
7. **Ending early.** The kind way to stop is to `seal(null)` my remaining steps ("Wrap it up here"): the partner can
   still answer theirs, every reveal still happens, and the round finishes normally. Calling `finishPlay` while
   steps are open closes the round for **both** members: no step accepts an answer after that, steps already
   revealed stay watchable, and a step only one partner had sealed never opens and is deleted with the session.
   Use that only for a live round both partners are leaving.

### 3.13 Additions to the overview 4.2 sketch

All additive; no sketched name changed meaning.

| Addition | Why |
|---|---|
| `PartySession.updatedAt`, `.watched`; `status` and `revealedSteps` are derived, not stored | two phones never overwrite each other; `toReveal` needs "watched" |
| `NewSession.setting`, `.seed`, `.autoNotify`; `ensureHandoffSession` | deck-kit is a type-only dependency; exactly-one-dealer for handoffs |
| `useSession().cursor`, `.markWatched`; `cursorOf`, `bucketsOf`, `sessionStatus`, `revealedStepsOf` | one shared state machine instead of one per game |
| `useModuleSessions().resumable`, `.banked`; `usePartyWaiting` | sessions that fit none of the four lists; the Sandbar cannot call a hook per module |
| `SealedStep.status`, `.watched`, `.delivery`, `.canUnseal`; `opts.as` | offline copy, one-phone |
| `usePartnerState` | feeds `SessionShell.partnerState` |
| `Outcome` versus winner `'house'`; `FinishInput.mode`; `useFinishReceipt`, `leaveTo`, `rewardDeckComplete`, `usePartyStats`, `checkCopy`, `REWARDS` | solo games, live reward display, deck XP, custom counters |
| `PartyEntry`, `usePartyEntry`, `encodeEntry`, `decodeEntry` | quick-start links carry mode and rounds without a playlist |
| `heartKeepsake`, `removeKeepsake`, `removeStamp`, `STAMP_LABELS`, `gameTitle`, `seeded`, `jsonEqual`, `PartyError`, `FLAGS` and the constants | small necessities |
| Deep link shape is `/f/<module-id>/go/<blob>` instead of a query string | features may not read `window.location`; `useNav()` exposes the path only. Callers use `partyLink` and `usePartyEntry`, so the shape is opaque to them |
| Two internal collections, `party-play-kit.finishes` and `.outbox`, plus `.stats` | finish receipts, notification ledger, counters (section 5) |

---

## 4. Rules and mechanics

Throughout: `me` and `partner` are member ids; `S(m)` is the set of steps in `session.sealed[m]`, `W(m)` the one in
`session.watched[m]` (empty when missing; stored as in 5.1); `N = steps.length`; `ALL = {0 .. N-1}`.

### 4.1 Session lifecycle and status

Creation (`createSession`) validates, in this order, and rejects with `PartyError('invalid', detail)`:

1. `moduleId` matches `^party-[a-z0-9-]{1,40}$`; `mode` matches `^[a-z0-9-]{1,24}$`.
2. `1 <= N <= MAX_STEPS`; for `per-step`, `N <= MAX_STEPS_PER_STEP`.
3. `JSON.stringify({ config, steps }).length <= 16000`.
4. `pace === 'one-phone'` requires `FLAGS.onePhone`, else `PartyError('one-phone-off')`.
5. For `pace === 'async'`: `banked < MAX_BANKED` for this module (4.2), else `PartyError('bank-full')`.

Then it writes the session document (5.1) with `sealed: {}`, `watched: {}`. Without `init.id` this is a plain
optimistic `db.set` with a `newId()` id (works offline). With `init.id` it is `db.set(..., { ifRev: 0 })`; on
`ConflictError` the existing document is returned instead (create-or-join).

`sessionStatus(doc, updatedAt, now)` — first match wins:

| Status | Condition |
|---|---|
| `archived` | `withdrawnAt` is set, or `finishedAt` is unset and `now - updatedAt > STALE_DAYS` days |
| `finished` | `finishedAt` is set |
| `revealed` | `revealedStepsOf(doc).length === N` |
| `collecting` | otherwise |

`updatedAt` is the document's `updatedAt` (any seal, watch or finish touches it). Archiving by staleness is
purely derived: nothing is written and nobody is notified. An archived session appears in no list.

### 4.2 Cursor, buckets and banking

`revealedStepsOf`: for `per-step`, `S(a) ∩ S(b)` over the two members present in `sealed`; for `per-session`,
`ALL` if both `S(a)` and `S(b)` equal `ALL`, otherwise empty. With fewer than two members in `sealed` it is
empty. One-phone sessions are stored already complete.

`cursorOf(session, me, myDraftSteps = [])`:

1. If status is `archived`: `{ phase: 'done', step: -1 }`.
2. `needReveal` = revealed steps not in `W(me)`; `needAnswer` = `ALL \ S(me)` (for `per-session`,
   `ALL \ (S(me) ∪ myDraftSteps)`), but empty when status is `finished` (a finished session accepts no new
   answers).
3. `per-step`: if either set is non-empty, take the smallest index across both. It cannot be in both. Return
   `reveal` or `answer` for it.
4. `per-session`: if `needAnswer` is non-empty return `{ answer, min(needAnswer) }`. Else if `needReveal` is
   non-empty return `{ reveal, 0 }` (one reveal event for the whole session).
5. Otherwise, if every step is revealed and watched, or status is `finished`: `done`. Else `waiting`.

`bucketsOf(session, me, partner)` — a session may be in several lists; archived sessions are in none:

| Flag | Condition |
|---|---|
| `toReveal` | some revealed step is not in `W(me)` |
| `forMe` | status `collecting` and `S(partner) \ S(me)` is non-empty |
| `mineWaiting` | status `collecting`, `S(me) \ S(partner)` is non-empty, and not `forMe` |
| `resumable` | status `collecting`, `cursorOf` phase is `answer`, and none of the three above |
| `banked` | `pace === 'async'`, status `collecting`, and either `S(me) \ S(partner)` is non-empty and not `forMe`, or the session was created by me and nobody has sealed anything |

`banked` (the number) counts sessions of the module with the `banked` flag. `canBank = banked < MAX_BANKED`.
Counting untouched sessions I created stops a stack of empty sessions. Sort orders: `forMe`, `mineWaiting`,
`toReveal`, `resumable` by `createdAt` ascending (the oldest gift first); `recent` is status `finished` by
`finishedAt` descending, at most 20.

### 4.3 Sealing a step (`per-step`)

`seal(answer, extra)` on `useSealedStep(sessionId, step)`:

1. Wait for the provider's collections to be loaded. Reject `missing` if the session is absent; reject
   `not-ready` if status is `finished` or `archived`; reject `invalid` if `step` is out of range.
2. **Idempotent**: if my entry for this step already exists (cache), resolve without writing. A second
   `seal` with a different answer does not replace the first; `unseal` is the only way to change it.
3. Build the entry: `{ step, memberId: me, answer, sealedAt: now() }`; add `prediction` if defined; `note` is
   trimmed, cut to `NOTE_MAX` code points (`Array.from(note).slice(0, 80).join('')`), omitted when empty.
   Reject `invalid` if `JSON.stringify(entry).length > MAX_ENTRY_BYTES`.
4. One optimistic batch:
   - `set party-play-kit.entries/<sid>.<step>.<me>` = entry, `{ sealed: '<sid>.<step>' }`
   - `merge party-play-kit.sessions/<sid>` = `{ sealed: { [me]: { '<step>': true } } }`.
   Each member only ever writes its own key of `sealed`, and each step is a key of its own inside it. So neither the two
   phones, nor two seals in one tick, nor two devices of one member can overwrite each other.
5. Notify (4.12): `waiting` if, before this seal, `S(me) \ S(partner)` was empty and `step ∉ S(partner)`
   (the first thing of mine in this session the partner has not matched); `reveal` if, after this seal,
   `S(me) = S(partner) = ALL` (every step is now revealed and the partner sealed first).

Derived values:

- `mine` = my entry document's data.
- `partnerSealed` = the partner's entry document exists in the cache (locked or not) **or** `step ∈ S(partner)`.
- `revealed` = my entry exists **and** the partner's entry exists, is not `locked` and has data.
- `partner` = the partner's entry data when `revealed`, else `undefined`.
- `delivery` = `'none'` without my entry, `'queued'` while my entry doc is `pending`, else `'sent'`.

The server performs the reveal, so the second partner to seal sees it as soon as their own write is
confirmed, whether or not the first partner's phone is on. The first partner's phone learns of it on its next
sync and lists the session in `toReveal`.

### 4.4 Sealing with `per-session`

Progress is private until I have answered everything.

- `seal(step)` merges my entry into my private draft: `merge party-play-kit.entries/<sid>.draft.<me>` =
  `{ e: { '<step>': entry } }`, `{ private: true }`. The session document is not touched, so the partner
  sees no progress.
- When the draft holds an entry for every step, the kit **commits automatically** in one optimistic batch:
  - `set party-play-kit.entries/<sid>.all.<me>` = `{ entries: Sealed[] }` (ascending by step),
    `{ sealed: '<sid>.all' }`
  - `merge party-play-kit.sessions/<sid>` = `{ sealed: { [me]: [0 .. N-1] } }`
  - `del party-play-kit.entries/<sid>.draft.<me>`
  then notifies as in 4.3 step 5.
- A game that wants an explicit "Seal it" tap keeps the last answer in component state until the tap.
- `mine` for a step reads the pack if it exists, otherwise the draft. `partnerSealed` = the partner's pack
  exists or `S(partner) = ALL`. `revealed` (for every step) = both packs exist and the partner's is unlocked.
- `needAnswer` for me in `cursorOf` = steps missing from my draft while I have no pack.

### 4.5 Unsealing

`canUnseal` = my entry (or pack) exists, `partnerSealed` is false, the device is online and `delivery` is
`'sent'`. `unseal()`:

1. No entry: resolve. `partnerSealed`: reject `too-late`. Offline or `delivery === 'queued'`: reject
   `offline` (a queued write cannot be recalled safely; the game shows "Back online to change it").
2. One batch: `del entries/<id>` with `{ ifRev: myDoc.rev }` and `merge sessions/<sid>` =
   `{ sealed: { [me]: { '<step>': null } } }`. `ConflictError` (the reveal changed the document first) rejects
   `too-late`; the reveal stands and plays. `offline` can also mean that the server did it and the answer got lost;
   the round stays playable either way.
3. Guard against a server that reveals without bumping the revision: after a successful batch, if the
   partner's entry for this step is present and unlocked in the cache, immediately re-create my entry with
   the same data and seal key, put the step back in `sealed`, and reject `too-late`.

`per-session` before commit: `unseal()` just removes the step from my draft (works offline, always allowed).
After commit it follows steps 1 to 3 on the pack; in the same batch the pack's entries except this step are written
back to the draft and `sealed[me]` becomes `[]`.

Entries are never modified after a reveal.

### 4.6 Reveal and watched

- `markWatched()` on a step: `merge sessions/<sid>` = `{ watched: { [me]: { '<step>': true } } }`.
  It is a no-op unless the step is revealed. `useSession().markWatched()` with no argument marks every
  revealed step (used by per-session reveals and "skip to summary").
- A game plays its reveal animation when `revealed && !watched` and calls `markWatched` from the reveal's
  `onDone`. A reveal interrupted by closing the app replays next time, on that phone only.
- `toReveal` holds the session on a phone until that member has watched every revealed step, including after
  the other member finished the session.

### 4.7 Withdraw

`useSession().withdraw()`: creator only (`invalid` otherwise). `db.update(sessions, id, fn)` where `fn`
returns the document with `withdrawnAt: now()` if `S(partner)` is empty and returns `undefined` otherwise
(then reject `too-late`). On success the kit deletes my entries, pack and draft for the session. If the
partner sealed in the same instant and lost the race, their phone sees an archived session; games show
"This one was taken back. Plenty more in the sea." and return to the lobby. Their orphaned entry is pruned
by housekeeping.

### 4.8 One phone (behind `FLAGS.onePhone`)

- `createSession` with `pace: 'one-phone'` writes nothing. It registers the session in an in-memory store
  (module-level `Map`, exposed to hooks through `useSyncExternalStore`) and returns it.
- `useSealedStep(id, step, { as })` reads and writes the in-memory entries for member `as`; `partner` is the
  other member's entry and is defined once both exist (per-step) or all exist (per-session). `unseal` is
  allowed until the other entry exists. `delivery` is always `'sent'`.
- `finishPlay` on such a session writes one session document with `sealed` and `watched` complete for both,
  `finishedAt` and `summary`, pays the tier for **each** participant from this device, and removes the
  session from memory. No entry documents are ever written.
- A reload loses an unfinished one-phone session; `useSession` reports `missing` and the game returns to its
  lobby. `useAvailableGames` removes `'one-phone'` from every game's `paces` while the flag is off.

### 4.9 Scoring helpers

`comparePairs(a, b, eq = jsonEqual)`: for every step present in both arrays, ascending:

- `same` = both answers non-null and `eq(a.answer, b.answer)`.
- `aKnewB` = `eq(a.prediction, b.answer)` when `a.prediction !== undefined` and `b.answer !== null`,
  otherwise `undefined`. `bKnewA` symmetrically.
- Steps present on one side only are omitted.

`tally(results)`:

- `answered` = steps where both answers are non-null. Skips are simply not counted; nothing reports them.
- `same` = count of `same`.
- `insight.a` = count of `aKnewB === true`; `insight.b` = count of `bKnewA === true`.
- `discoveries` = count of `aKnewB === false` plus count of `bKnewA === false`.
- `biggestSplits` = up to three step indexes among answered steps with `same === false`, ordered by: both
  predictions missed, then exactly one missed, then the rest; ties by step ascending.

`matchLine(same, of)` — inputs are rounded and clamped so `0 <= same <= of`:

| Case | Output |
|---|---|
| `of === 0` | `Nothing to compare yet.` |
| `of === 1`, same | `Twin Tide.` |
| `of === 1`, different | `Two different answers. Ask about that one.` |
| `same === of` | `Twin Tide on all {of}.` |
| `same === 0` | `{of} splits out of {of}. Plenty to talk about.` |
| `of < 20` | `You matched on {same} of {of}.` |
| `of >= 20` | `You matched on {same} of {of} ({pct}%).` with `pct = Math.round(100 * same / of)` |

No output ever contains "compatib", and no output contains "%" when `of < 20` (tested exhaustively for
`of <= 60`).

### 4.10 Typed guesses

`normalizeGuess(s)`:

1. Unicode NFKD, remove combining marks (`\p{M}`), lower-case.
2. Replace `&` with ` and `. Delete apostrophes (`'` and `’`).
3. Replace every character that is not a letter or digit (`[^\p{L}\p{N}]`) with a space.
4. Replace the whole words `zero` to `twenty` with digits.
5. Collapse runs of spaces, trim.
6. Remove one leading `the`, `a` or `an` if at least one more word follows.

`closeEnough(guess, answer, alts = [])`: let `g = normalizeGuess(guess)`; false if `g` is empty. For each
candidate `c` in `normalizeGuess` of `[answer, ...alts]` (empty candidates ignored), with `g'` and `c'` the
same strings with spaces removed, return true if any holds:

1. `g' === c'`.
2. Simple plural: `g' + 's' === c'`, `c' + 's' === g'`, `g' + 'es' === c'` or `c' + 'es' === g'`.
3. `c'` contains a digit: no further rules (numbers must be exact).
4. Otherwise optimal-string-alignment distance (insert, delete, substitute, adjacent transpose) between `g'`
   and `c'` is at most `allowed(c'.length)`, and, when `c'.length <= 6`, the first characters are equal.
   `allowed`: length 1–3 → 0; 4–6 → 1; 7–11 → 2; 12 or more → 3.

Test table (must pass exactly):

| Guess | Answer | Result | Why |
|---|---|---|---|
| `The Lighthouse!` | `lighthouse` | true | article, punctuation |
| `lighthuose` | `lighthouse` | true | one transpose, length 10 |
| `crème brulee` | `Crème brûlée` | true | accents |
| `rock n roll` | `rock and roll` | true | distance 2, allowed 2 at length 11 |
| `boat` | `coat` | false | first letter differs at length 4 |
| `cats` | `cat` | true | plural |
| `3 musketeers` | `three musketeers` | true | number words |
| `1967` | `1976` | false | digits are exact |
| `sea otter` | `seaotter` | true | spacing |
| `otter` | `sea otter` | false | distance 3 at length 8 |
| `` (empty) | `anything` | false | empty guess |

### 4.11 `finishPlay` — exact order

`finishPlay(target, input)` for member `me`, target id `T`:

1. **In-flight guard.** A module-level `Map<T, Promise<FinishResult>>` returns the running promise for a
   repeat call in the same tab (React effects may fire twice).
2. **Receipt check.** Read `party-play-kit.finishes/T`. If `members[me]` exists, return it (with `pearls`
   replaced by the document's current shared pearl total and `returnTo` from `target.launch`). Stop.
3. **Validate** (`invalid`): `participants` has one or two distinct ids of Raft members; `summaryLine` at
   most 80 characters; `feed.text` at most 100 characters and `checkCopy` clean (`copy`); `stats` and
   `bests` keys match `^[a-z][A-Za-z0-9]{0,31}$` with finite numbers; `summary` at most 4,000 JSON
   characters; if `T` is a play-kit session with two participants it must have at least one revealed step
   (`not-ready`) and must not be `archived`.
4. **Anchor.** If the finishes document does not exist, `day = day.today()`, `at = now()`; otherwise reuse
   its `day` and `at`. The anchor day decides which daily Pearl keys are used, so both phones use the same
   key even if they finish on different days.
5. **Shells and Bond XP.** For each member `p` to pay — `me` if `me ∈ participants`; every participant for a
   one-phone session — and `tier !== 'none'`:
   `rewards.grant({ feature: moduleId, reason: gameTitle(moduleId), shells, xp, key: 'party:' + T + ':' + p })`.
   The `reason` is what people read in the toast and in the wallet. For a quiet target, or a module the catalog does
   not know, it is `A round on the Sandbar`.
6. **Pair Pearl.** If `participants.length === 2` and `tier !== 'none'`:
   `rewards.grant({ feature: moduleId, reason: 'First game together today', pearls: 1, key: 'party:pair:' + day })`.
7. **Co-op Pearl.** If `outcome.kind === 'coop'`, two participants, and `stars === 3 || best === true`:
   `rewards.grant({ feature: moduleId, reason: 'Brilliant teamwork', pearls: 1, key: 'party:coop:' + day })`.
8. **Receipt.** `merge finishes/T` = `{ moduleId, session: <true if a play-kit session>, day, at, pearls:
   { pair?: 1, coop?: 1 } (only keys actually granted now), members: { [me]: result } }` where `result =
   { shells, bondXp, capped }` from step 5 (`capped` = granted Shells or XP below requested). The receipt is
   written **before** the non-keyed effects below, so a crash can drop a stat but never double it.
9. **Platform stats.** `stats.record(moduleId, { mode: input.mode, key: 'party:' + T, ...mapped })` once for `me`:

   | Outcome | `result` | `score` | `vs` |
   |---|---|---|---|
   | `shared` | `'done'` | — | `'partner'` with two participants, else `'solo'` |
   | `coop` | `'done'` | `stars` | `'partner'` with two participants, else `'solo'` |
   | `versus`, winner is me | `'win'` | — | `'partner'` with two participants, else `'ai'` |
   | `versus`, `'draw'` | `'draw'` | — | same |
   | `versus`, other member or `'house'` | `'loss'` | — | same |

10. **Kit counters** in `party-play-kit.stats/<moduleId>`: for each `stats` key,
    `db.inc(coll, moduleId, 'n.' + me + '.' + key, value)`; for each `bests` key, merge
    `{ b: { [me]: { [key]: value } } }` only if `value` exceeds my stored best. Domain document `_party`:
    `n.<me>.sessions` +1, and `n.<me>.discoveries` + `stats.discoveries` when given. Counters are per member
    by design: a pair-level number (rounds played) is passed by both phones and read with `max`; an
    individual number (my discoveries) is read with `sum`.
11. **Feed** (skipped entirely when `target.quiet`): if `input.feed` is an object, post it with key
    `'party:' + T + ':feed'` (so two phones post once). If `input.feed === undefined`, post the automatic
    moments of 7.3. Always attempt the first-play line with key `'party:first:' + moduleId`.
12. **Keepsake.** `saveKeepsake(input.keepsake, { id: 'k.' + T, quiet: target.quiet })` — a deterministic id,
    so two phones save one keepsake. Then `merge finishes/T` = `{ kept: true }`; if that is already set, the step is
    skipped, so a keepsake taken off the shelf before the partner finishes stays off.
13. **Handoff.** If `target.launch`: `set party-play-kit.handoffs/<playlistId>.<stepIndex>` =
    `{ moduleId, summaryLine: input.summaryLine ?? 'Played ' + gameTitle(moduleId), outcome, at }`.
14. **Session.** If `T` is a play-kit session and `finishedAt` is unset: merge `{ finishedAt: at, summary }`
    (omit `summary` when undefined). If it is set and has no `summary` and one is given, merge the summary.
15. Return `{ shells, pearls, bondXp, capped, returnTo: target.launch?.returnTo }` where `pearls` is the
    document's shared total (pair + coop), so the second phone to finish also shows the Pearl.

`useFinishReceipt(T)` returns the same shape live from the finishes document, or `undefined` before my
receipt exists.

Never an input, therefore never rewarded: depth reached, heat tier, words typed, talk time, skips.

`rewardDeckComplete({ moduleId, deckId, cycle, deckTitle })` only counts. **`party-deck-kit` pays the 10 Bond XP and
posts the feed line** the moment a tide of 40 or more cards rolls over (its 4.8 and 7, key
`party-deck-kit:done:<deckId>:<cycle>`), whether or not a game calls anything. Paying here as well would pay twice.

1. If the `_party` stats document has `decks.<deckId>.<cycle> === true`, resolve and do nothing.
2. Merge `{ decks: { [deckId]: { [cycle]: true } } }` into `_party`.
3. `db.inc` of `_party` field `n.<me>.decksCompleted` by 1.

`cycle` is the tide that finished: `deck.cycle - 1` while `justCompletedCycle` is true. `moduleId` and `deckTitle`
stay in the signature so that callers do not change; they are not used. A game that never calls it loses nothing but
the count, and the Sandbar can read the same figure from deck-kit's `useDeckTotals()`. If both phones call it in the
same second the counter may read one high, which is acceptable for a keepsake number.

### 4.12 Notifications and the budget

Automatic notices from `seal` (only when `pace === 'async'`, `autoNotify !== false`, a partner exists, and
the partner is **not** currently in this game — `presence.online` and `presence.at` is `link(moduleId)` or
continues it with `/` or `?`, so that one module id being the start of another never matches):

| Kind | Trigger | Default text | Platform kind |
|---|---|---|---|
| `waiting` | my first sealed step (or pack) in this session that the partner has not sealed | title `Something for you on the Sandbar`, body `A bubble is waiting for you in {title}.` | `gift` |
| `reveal` | my seal made the last outstanding step of the session revealed | title `Pop!`, body `Your bubbles popped in {title}. Come and see.` | `info` |

`notifyPartner(target, kind, text)` sends `turn` (`turn`) and `invite` (`nudge`) with the caller's text, and
lets a game override the two automatic texts. Text must be at most 100 characters and pass `checkCopy`
(`PartyError('copy')` otherwise). Games built on the Match kit do **not** call `notifyPartner('turn')`: the
Match kit already sends and clears turn notices.

**The recipient's switches come first.** The Sandbar keeps them in `party-sandbar.notifyPrefs/<recipientId>` (its spec,
4.11). The kit loads that collection before every send. `false` under a kind (`turn`, `waiting`, `reveal`, `invite`) means
the notice is not sent and costs no allowance; `vague: true` means it goes out as for a quiet target. Missing means on,
and not vague. Turn notices of the Match kit do not pass through here.

Every send goes through one pure decision, `budgetDecision(ledger, moduleId)`:

- The ledger is my private document `party-play-kit.outbox/<day>.<me>` = `{ sent: { [moduleId]: { kind, at } } }`
  for `day = day.today()`.
- **Drop** if `sent[moduleId]` exists (one per module per recipient per local day).
- **Drop** if `Object.keys(sent).length >= 3` (three per day for the domain).
- Otherwise **send**, then merge `{ sent: { [moduleId]: { kind, at: now() } } }`.

There are no exceptions, no retries and no automatic re-nudges. A dropped notice is not queued for tomorrow;
the partner's Sandbar stack shows the session regardless.

Sending: `notify.partner({ feature: moduleId, title, body, kind, link, key: 'party:' + moduleId + ':' + partnerId })`.
`link` is `link(moduleId)` (the game's lobby, which lists what is waiting).

**Quiet targets** replace everything: title `The Sandbar`, body `Something is waiting on the Sandbar.`,
`feature: 'party-sandbar'` and `link('party-sandbar')` when that module is installed (otherwise the game's
own id and lobby link). The game name, card text and depth never appear.

Clearing: whenever `useModuleSessions(moduleId)` computes `forMe.length === 0 && toReveal.length === 0`, it
calls `notify.clear('party:' + moduleId + ':' + me)` once per transition to empty.

`checkCopy(text)` returns every match (case-insensitive, whole phrase) of: `compatib`, `still waiting`,
`waiting on you`, `has not answered`, `hasn't answered`, `overdue`, `refused`, `you should`, `you must`,
`streak`, `score your relationship`, `normal couple`, `love language`.

### 4.13 Launch links and handoffs

`partyLink(moduleId, opts)`: with no defined option it returns `link(moduleId)`. Otherwise
`link(moduleId, '/go/' + encodeEntry(entry))`.

`encodeEntry`: compact JSON with short keys, UTF-8, base64url without padding:
`{ m: mode, r: rounds, pl: playlistId, ps: stepIndex, ret: returnTo, f: filter }` (undefined keys omitted).

`decodeEntry(blob)` returns `null` (never throws) unless all of these hold; unknown keys are dropped:

- blob is 1–900 characters of `[A-Za-z0-9_-]` and decodes to a JSON object;
- `m`, if present, matches `^[a-z0-9-]{1,24}$`; `r`, if present, is an integer 1–50;
- `pl` matches `^[A-Za-z0-9._-]{1,40}$`; `ps` is an integer 0–49;
- `ret` is at most 200 characters, starts with a single `/` (not `//`), and matches `^[A-Za-z0-9._~/%-]+$`;
- `f`, if present, keeps only: `depth` (two integers 1–4, low ≤ high), `moods`, `categories`, `packs`
  (arrays of at most 20 strings of at most 40 characters), `minutesMax` (1, 3 or 10), `include` (booleans, and
  `'partner'` for `custom`).

`launch` is set on the entry only when `pl`, `ps` and `ret` are all present and valid. `usePartyEntry()`
matches `useNav().match('/go/:blob')`; `usePartyLaunch()` returns `usePartyEntry()?.launch ?? null`.

`handoffSessionId(l)` = `'ho.' + l.playlistId + '.' + l.stepIndex`.

`ensureHandoffSession(launch, make)`:

1. `db.load` sessions. If the handoff session exists, return it (join).
2. Offline: give the connection 2.5 seconds to open, or no time at all when the device reports no network, then reject
   `offline`. The game offers to skip the stage. This comes before any dealing: `make()` would count the cards as seen
   for a session that cannot be created.
3. If my member id sorts before my partner's (plain string comparison), or there is no partner: I am the
   dealer. Call `make()`, then `createSession({ ...made, id, launch })`. On conflict, return the existing one.
4. Otherwise wait up to 4 seconds for the document to appear (subscription, not polling). If it appears,
   return it. If not, act as the dealer (step 3, after step 2 once more); the compare-and-set keeps a single winner.

Calls for the same stage on one phone share one run, so an effect that runs twice deals once.

### 4.14 Catalog availability

`useAvailableGames()` = `PARTY_CATALOG` rows whose `id` is present in `useFeatures().features` with
`status !== 'hidden'`, in catalog order. For each, `glyph` is replaced by the registry's `icon` (the catalog
glyph is a fallback), and `'one-phone'` is removed from `paces` while `FLAGS.onePhone` is false. While the
registry is loading it returns `[]`.

### 4.15 Keepsakes, story queue, stamps

**Keepsakes.** `saveKeepsake` validates (`invalid`): `title` 1–60 characters; `preview.text` at most 140;
`preview.drawing` at most 2,048 characters; `preview.glyph` at most 16; `by` one or two member ids; `link`
starts with `/f/`. It writes `party-play-kit.keepsakes/<id>` with `id = opts.id ?? newId()` and
`createdAt = now()`; if a document with that id already exists it is returned unchanged (idempotent). Unless
`opts.announce === false` or `opts.quiet`, it posts `added "{title}" to the shelf` with key
`'party:keepfeed:' + moduleId + ':' + day.today()` — at most one shelf line per game per day. It increments
`_party` `n.<me>.keepsakes`. With `opts.id` the document is created with `ifRev: 0` while online, and only the phone that
created it counts and announces it; offline it is a queued merge. `heartKeepsake` merges `{ hearts: { [me]: true | null } }`. `useKeepsakes`
returns newest first, filtered, default limit 200.

**Story queue.** `add`: text trimmed and cut to 120 characters, rejected `invalid` when empty; if an untold
item with the same text and module already exists, resolve without writing; if 50 untold items exist, reject
`queue-full` (the game toasts "The queue is full of stories. Tell a few first."). `markTold` merges
`{ toldAt: now() }`. Told items are pruned 30 days later (4.17).

**Stamps.** `giveStamp(to, stamp, ctx)`: `to` must be the partner (`invalid` otherwise — nobody stamps
themselves). Document id is `(ctx.roundKey ?? newId()) + '.' + me`, so with a `roundKey` (use
`'<sessionId>.<step>'`) each giver has at most one stamp per round and giving again replaces it. `label` is
cut to 60 characters; when `ctx.quiet` it is replaced by `'an answer in ' + gameTitle(moduleId)`. No
notification, no reward, no feed line. `useStamps()` returns newest first.

### 4.16 Barnacle

All functions are pure and deterministic in `seed`.

- `seeded(seed)`: 32-bit FNV-1a hash of the string seeds a mulberry32 generator. `next()` is in `[0, 1)`;
  `int(min, max)` is inclusive.
- `pick(seed, options, weights)`: throws `PartyError('invalid')` on an empty list or a weights length
  mismatch. Without weights, `options[int(0, n-1)]`. With weights (non-negative, sum > 0), cumulative
  selection on `next() * sum`.
- `guessNumber(seed, truth, spread = 0.25)`: a plausible near miss.
  1. `u = next() + next() - 1` (triangular in `(-1, 1)`).
  2. Year-like truth (integer from 1000 to 2100): `guess = truth + Math.round(u * spread * 100)`.
  3. Otherwise `guess = truth * (1 + u * spread)`, rounded to an integer if `truth` is an integer, else to
     the same number of decimal places as `truth` (at most 3).
  4. If `truth >= 0` then `guess = Math.max(0, guess)`.
  5. If `guess === truth` and `next() >= 0.15`, move it by one unit of its rounding step in the direction of
     the sign of `u` (up when `u` is 0). So Barnacle is exactly right about 15% of the time at most.
- `knows(seed, difficulty)`: `next() < [0.85, 0.60, 0.35][difficulty - 1]`.
- `line(kind, seed)`: from the bundled lines (6.2). When the seed ends in a step number (`session.seed + ':' + step`,
  as games should write it), the kind's lines are shuffled once per round from the part before the number and dealt in
  order, so a round hears nothing twice until all have been used. Any other seed is a plain
  `pick(seed + ':' + kind, LINES[kind])`.

### 4.17 Housekeeping

Runs once per app launch, 5 seconds after the first `PartyProviders` mount, only when online, as plain
deletes in batches of at most 80 operations. `planHousekeeping(snapshot, me, now)` is pure and returns the
operations:

1. Sessions with status `finished` or `archived` whose `updatedAt` is more than `RETAIN_DAYS` old: delete.
2. Entry, pack and draft documents **authored by me** whose session is missing or matches rule 1: delete.
3. Finishes documents with `session: true`: delete together with their session (rule 1), or when the session is
   missing and `at` is more than `RETAIN_DAYS` old. Never before the session: a round still listed can be reopened, and
   without its receipt it would pay again. Receipts for
   Match kit and Live kit targets are kept forever (they are the only guard against re-finishing an old
   match opened from history).
4. Handoff documents more than 14 days old: delete.
5. Story items with `toldAt` more than 30 days old: delete.
6. My outbox ledgers more than 7 days old: delete.

Long-term history is each feature's job (its own collections); play-kit sessions are working documents.

### 4.18 Partner state (ephemeral)

`usePartnerState(sessionId, step)`:

- `'sealed'` if the partner has sealed `step` (when `step` is omitted: the partner's next unsealed step does
  not exist).
- else `'thinking'` if a `touch` message for this session arrived in the last 8 seconds.
- else `'here'` if `presence.online` and `presence.at` starts with `link(moduleId)`.
- else `'away'`.

`touch()` sends `{ t: 'touch', sid, step }` on channel `party-play-kit.live`, at most once every 3 seconds,
and only while the partner's presence is online. Nothing about this is stored, and no state exists for
"slow".

---

## 5. Data model

All timestamps are `now()` epoch milliseconds. Document meta (`createdBy`, `createdAt`, `updatedAt`, `rev`,
`locked`, `pending`) comes from the SDK's `Doc` wrapper and is not duplicated in the data unless shown.

### 5.1 `party-play-kit.sessions` — shared

Id: `newId()`, or `ho.<playlistId>.<stepIndex>` for handoffs.

```ts
interface StoredSession<Cfg = unknown, Step = unknown, Sum = unknown> {
  v: 1;
  moduleId: string; mode: string;
  pace: 'async' | 'live' | 'one-phone'; reveal: 'per-step' | 'per-session';
  setting: 'together' | 'apart';
  seed: string; config: Cfg; steps: Step[];           // immutable after creation
  quiet?: true; autoNotify?: false; launch?: PartyLaunch;
  // Each member writes only its own key, and inside it one key per step: { [member]: { "0": true } }.
  // A list appears only where a whole set is written at once (a committed pack). PartySession has lists for both.
  sealed: Record<string, number[] | Record<string, true>>;
  watched: Record<string, number[] | Record<string, true>>;
  finishedAt?: number; summary?: Sum;                  // first finisher
  withdrawnAt?: number;                                // creator, compare-and-set
}
```

Writes: create (plain; compare-and-set `ifRev: 0` for handoff ids), per-member merges for `sealed` and
`watched`, merge for finish, `db.update` (compare-and-set) for withdraw.

### 5.2 `party-play-kit.entries` — sealed and private

| Id | Written with | Data | Visible to partner |
|---|---|---|---|
| `<sid>.<step>.<memberId>` | `{ sealed: '<sid>.<step>' }` | `Sealed<A, P>` | existence at once (`locked`); content once both exist |
| `<sid>.all.<memberId>` | `{ sealed: '<sid>.all' }` | `{ entries: Sealed<A, P>[] }` | same |
| `<sid>.draft.<memberId>` | `{ private: true }` | `{ e: Record<string, Sealed<A, P>> }` | never |

Compare-and-set: deleting an entry or pack on unseal (`ifRev`). Everything else is a plain optimistic write.
An entry's JSON is at most 1 KB; a pack is at most about 60 KB (60 steps), inside the 64 KB document limit.

**Fallback if the SDK ships without `WriteOpts.sealed`** (`SEAL_MODE = 'honour'` in `config.ts`; the default
is `'native'`): the same ids are written as ordinary shared documents. The kit still never returns, renders
or subscribes a component to the partner's entry for a step until this device has an entry for that step
(`revealed = mine exists && partner exists`). Because the realtime socket delivers every change, this is
blind at the interface rather than on the wire; the README must say so. The public API is identical.

### 5.3 `party-play-kit.finishes` — shared (kit-internal)

Id: the target id (session id, match id or live session id).

```ts
interface FinishDoc {
  moduleId: string; session?: true;                    // true when the target is a play-kit session
  day: string; at: number;                             // anchor: first finisher's local day and time
  pearls?: { pair?: 1; coop?: 1 };                     // shared Pearls actually granted
  members: Record<string, { shells: number; bondXp: number; capped: boolean }>;
  kept?: true;                                         // the keepsake has been saved once (4.11 step 12)
}
```

### 5.4 `party-play-kit.handoffs` — shared

Id: `<playlistId>.<stepIndex>`. Data: `HandoffResult` (`{ moduleId, summaryLine, outcome, at }`). Plain set;
both phones write equivalent content.

### 5.5 `party-play-kit.keepsakes`, `.storyQueue`, `.stamps` — shared

```ts
// keepsakes/<id>: Keepsake without `id` (the doc id) — { moduleId, kind, title, createdAt, by, preview, link, hearts? }
// storyQueue/<newId>: { text, owedBy?, moduleId, createdAt, toldAt? }
// stamps/<roundKey>.<fromMemberId>: { to, from, stamp, label, moduleId, at }
```

Each is many small documents (at most about 4 KB for a keepsake with a drawing preview, about 200 bytes for
the others), so both partners can add at once.

### 5.6 `party-play-kit.stats` — shared (kit-internal)

Id: a module id, or `_party` for domain totals.

```ts
interface StatsDoc {
  n?: Record<string /* memberId */, Record<string /* key */, number>>;   // db.inc on 'n.<member>.<key>'
  b?: Record<string /* memberId */, Record<string /* key */, number>>;   // keep-max, written by that member
  decks?: Record<string /* deckId */, Record<string /* cycle */, true>>; // _party only
}
```

### 5.7 `party-play-kit.outbox` — private to the sender (kit-internal)

Id: `<day>.<memberId>`. Data: `{ sent: Record<string /* moduleId */, { kind: string; at: number }> }`,
written with `{ private: true }`.

### 5.8 Ephemeral channel traffic

Channel `party-play-kit.live`: `{ t: 'touch'; sid: string; step: number }`. Nothing else. All durable state
is in documents.

### 5.9 Size budget

Steady state for an active couple (three sessions a day, 45-day retention): about 135 session documents and
at most about 2,700 entry documents, well under one megabyte. Stamps, keepsakes and receipts for match games
grow slowly and are never pruned in v1.

---

## 6. Content needed

The kit owns two pieces of bundled data. Both are freshly written.

### 6.1 `PARTY_CATALOG` (17 rows, `catalog.ts`)

Pitches are at most 60 characters, second person or imperative, no banned words. `glyph` is a fallback
emoji given here by code point (the registry icon wins at runtime). **The rows below are already aligned with the
feature specs in `docs/specs/party/`; if one changes later, the feature spec wins** for `quick.mode`, `embed.modes`,
`paces` and `solo`. Games treat an unknown mode as their default, so a mismatch degrades gracefully.

| id | title | pitch | glyph | family | minutes | paces | best | quick (label · mode · rounds) | embed (modes · rounds) | solo | pri |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `party-rather` | Rather Otter | Pick one, then guess what they picked. | U+1FAE7 | talk | 1–10 | async, live, one-phone | both | Just one · `dilemmas` · 1 | `dilemmas`, `split-second` · 3 | no | 1 |
| `party-know-you` | Know Your Otter | Answer for you, guess for them, collect discoveries. | U+1FAB8 | quiz | 1–6 | async, live, one-phone | both | Quick dip · `both-ways` · 2 | `both-ways`, `about-us` · 3 | no | 1 |
| `party-deep-dive` | Deep Dive | Conversation cards that go deeper only together. | U+1F93F | talk | 10–35 | async, live | both | Three cards · `dive` · 3 | `connect` · 2 | yes | 1 |
| `party-dare-share` | Dare or Share | A share or a dare, with free passes. | U+1F3B2 | talk | 3–30 | async, live, one-phone | both | One round · `classic` · 1 | `classic` · 6 | no | 1 |
| `party-trivia` | Trivia Tides | Duel, climb together, or try the daily six. | U+1F9E0 | quiz | 2–15 | async, live | both | Daily Six · `daily` · 6 | `climb` · 5 | yes | 1 |
| `party-doodle` | Doodle Drift | Draw it badly. Guess it anyway. | U+1F58D | create | 1–15 | async, live | both | One doodle · `classic` · 1 | `live` · 4 | no | 1 |
| `party-confessions` | Otter Confessions | Which of you would? Which of you has? | U+1F92B | talk | 1–8 | async, live, one-phone | both | Quick three · `which` · 3 | `which`, `never` · 5 | no | 2 |
| `party-same-wave` | Same Wave | One clue, one buoy, one shared brain. | U+1F30A | coop | 1–10 | async, live | both | One line each · `buoy` · 1 | `buoy`, `echo` · 3 | yes | 2 |
| `party-fishy` | Something Fishy | Hide your fib among Barnacle's. | U+1F41F | bluff | 3–15 | async, live | both | One fishy fact · `facts` · 1 | `facts` · 3 | yes | 2 |
| `party-emoji` | Otterglyphs | Say it in emoji. Three guesses. | U+1F5FF | create | 1–10 | async, live | both | One glyph · `classic` · 1 | `classic` · 3 | no | 2 |
| `party-yarn` | Sea Yarn | A story, one line each. | U+1F9F6 | story | 1–20 | async, live | both | Add a line · `classic` · 1 | `classic` · 6 | no | 2 |
| `party-how-we-float` | How We Float | Little quizzes about how you two tick. | U+1F6DF | quiz | 3–10 | async, live | both | One quiz · `quiz` · 1 | `quiz` · 1 | no | 2 |
| `party-tales` | Driftwood Tales | Short stories you steer by secret vote. | U+1F4D6 | story | 2–15 | async, live | together | One scene · `scene` · 1 | `read` · 1 | yes | 2 |
| `party-date-night` | Moonpath | A whole evening, planned for you. | U+1F319 | out-and-about | 20–90 | live | together | A twenty-minute path · `path` · 1 | none | no | 2 |
| `party-twenty` | Twenty Bubbles | Twenty questions, all day if you like. | U+1FAE7 | quiz | 2–15 | async, live | both | Start a round · `classic` · 1 | `classic` · 1 | no | 3 |
| `party-silly-shells` | Silly Shells | Blind word swaps, read aloud. | U+1F41A | create | 2–8 | async, live | both | One story · `classic` · 1 | `classic` · 1 | yes | 3 |
| `party-shore-snaps` | Shore Snaps | Nine photo prompts, one collage. | U+1F4F8 | out-and-about | 5–60 | async | both | Snap one tile · `tile` · 1 | `hunt` · 3 | yes | 3 |

`party-sandbar` is the hub and is not a catalog row.

### 6.2 Barnacle's host lines (`lines.ts`)

- **Structure:** `LINES: Record<LineKind, readonly string[]>` for the nine kinds in 3.10.
- **Quantity:** at least 14 lines per kind (126 total); comfortable target 24 per kind.
- **Rules:** at most 70 characters; one sentence or two very short ones; dry, warm, a little self-important;
  sea and otter imagery; no emoji; no pronoun for Barnacle (use the name); never about the relationship,
  never about who answered faster or slower, never advice; must pass `checkCopy`; `solo-loss` lines never
  use the words lose, lost, fail or wrong. A unit test enforces length, uniqueness and `checkCopy`.

Tone-setting examples (original; the builder writes the rest):

| Kind | Example |
|---|---|
| `welcome` | Tide's out, cards are in. Pick something. |
| `welcome` | Barnacle has shuffled. Barnacle regrets nothing. |
| `waiting` | Sealed tight. Bank another while it floats? |
| `waiting` | That bubble will keep. Bubbles are patient. |
| `twin` | Twin Tide. Spooky, if otters believed in spooky. |
| `split` | Two answers, zero overlap. Somebody explain. |
| `discovery` | New discovery. Filed under: huh. |
| `deck-done` | You finished the deck. Second tide is in. |
| `skip` | Skip. Plenty more in the sea. |
| `solo-win` | You beat Barnacle. There was a distracting clam. |
| `solo-loss` | Barnacle takes this one. Rematch when the tide turns? |

### 6.3 Fixed copy owned by the kit (`strings.ts`)

Default notification titles and bodies (4.12), `matchLine` templates (4.9), `STAMP_LABELS`
(`Funniest`, `Sweetest`, `Most unhinged`), feed templates (7.3), the handoff fallback line
(`Played {title}`) and what a reward is for (4.11: `First game together today`, `Brilliant teamwork`,
`A round on the Sandbar`). All in one file so tone can be tuned in one place.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

`REWARDS` in `config.ts` — the single place numbers live; meta may retune and the platform applies its own
daily caps on top.

| Tier | Shells | Bond XP | Use for |
|---|---|---|---|
| `none` | 0 | 0 | practice, browsing, abandoned rounds |
| `quick` | 1 | 0 | the sixty-second door: about one minute or up to 3 steps |
| `standard` | 4 | 2 | a normal round: 4–12 steps or 3–10 minutes |
| `long` | 8 | 5 | a long sitting: more than 10 minutes, a full tale, a Moonpath |

| Bonus | Amount | Condition | Idempotency key |
|---|---|---|---|
| Member finish | tier row | each participant, once per target | `party:<targetId>:<memberId>` |
| Pair Pearl | 1 Pearl | two participants, tier not `none`; first such finish of the anchor day | `party:pair:<day>` |
| Co-op Pearl | 1 Pearl | co-op outcome with three stars or a new best, two participants; first of the anchor day | `party:coop:<day>` |

Both players of a versus game earn the same tier. Skipping every card earns the same as answering every
card. The `reason` of each grant is a phrase for people (4.11 steps 5 to 7), never a code. The 10 Bond XP for a finished deck are
granted by `party-deck-kit`, not here (4.11).

### 7.2 Notifications

Kinds, default texts, the budget (one per module per recipient per local day, three per day for the domain,
no re-nudge), quiet substitution and clearing are specified in 4.12. Nothing is ever sent about inactivity,
and stale sessions expire without a notice.

### 7.3 Activity-feed moments

All skipped for quiet targets. Text is a predicate (the platform prefixes the actor).

| Moment | Text | Key | Posted by |
|---|---|---|---|
| First play of a game | `tried {title} for the first time` | `party:first:<moduleId>` | `finishPlay`, always attempted |
| Co-op three stars | `three-starred {title}` | `party:<targetId>:feed` | `finishPlay` when `feed === undefined` |
| New co-op best | `set a new best in {title}` | `party:<targetId>:feed` | same (three stars wins if both apply) |
| Game's own moment (ending found, Moonpath finished) | caller's `feed.text` | `party:<targetId>:feed` | `finishPlay` |
| Keepsake made | `added "{title}" to the shelf` | `party:keepfeed:<moduleId>:<day>` | `saveKeepsake` |

The line for a finished deck is posted by `party-deck-kit`. `together: true` is passed when there are two
participants. Never posted: answer text from sealed rounds,
anything about skips, anything from a quiet session.

### 7.4 Stats

- **Platform** (`stats.record`, per member per finish): plays, results and head-to-head per the mapping in
  4.11 step 9. Head-to-head is meaningful only where the feature uses a `versus` outcome.
- **Kit counters** (`party-play-kit.stats`): each game's `stats` increments and `bests`, readable with
  `usePartyStats(moduleId)`.
- **Domain totals** (`usePartyStats('_party')`): `sessions` (read `max`), `discoveries` (read `sum`),
  `keepsakes` (read `sum`), `decksCompleted` (read `sum`).

No stat records skips, time taken, depth or heat.

---

## 8. Juice and delight

The kit is headless; `party-stage-kit` owns motion, sound and haptics. The kit's job is to make the right
moment fire exactly once on each phone:

- **The pop.** `revealed && !watched` is the single trigger for a reveal animation. It is true on the second
  sealer's phone within about a second of sealing and on the first sealer's phone the moment they are on the
  screen (live) or when they next open the session. `markWatched` ends it. Stage-kit plays `partySfx.pop()`
  and the bubble burst on that edge.
- **The seal.** `seal` resolves as soon as the local write is applied, so the bubble can close on the same
  frame as the tap (`partySfx.seal()`, a light haptic). `delivery === 'queued'` lets the game add a small
  "will send when you are back" line without changing the animation.
- **Twin Tide and discoveries.** `comparePairs` gives the verdict for `RevealStage` (`twin`, `split`,
  `discovery`), and `barnacle.line(verdict, seed)` supplies a different dry caption each step.
- **Partner presence.** `usePartnerState` drives the partner otter in `SessionShell`: idle when away, curious
  when here, a thinking wobble while they tap, a pleased look once sealed.
- **Rewards.** `useFinishReceipt` updates live, so the Pearl chip can appear on the first finisher's summary
  the moment it is granted and on the second finisher's summary without a second grant.
- **Barnacle cameos.** `welcome` on a lobby's first open of the day, `waiting` under a banked bubble,
  `deck-done` in the deck ceremony, `solo-win` and `solo-loss` after solo games.

---

## 9. Accessibility and settings

- **Text first.** Every value a reveal needs is plain data (`mine`, `partner`, `PairResult`), so stage-kit
  can announce "You chose the cabin. Sam chose the beach. New discovery." to a screen reader. `matchLine` and
  Barnacle lines are complete sentences with no symbols or emoji.
- **No time pressure.** The kit has no timers. Sealing, unsealing and watching have no deadlines; the only
  clock is the silent 30-day archive.
- **No colour, no motion** is required by anything in the kit.
- **Typed guesses are forgiving**: accents, case, articles, plurals, number words and small typos are
  accepted by `closeEnough`, which helps switch, voice and dictation input.
- **Offline is a first-class state**: `delivery` and `canUnseal` let games explain what will happen instead
  of failing. Rejections carry a `PartyError.code` so games can show a reassuring line rather than a raw
  error.
- **Settings.** The kit adds no user-facing settings. Notification classes, quiet hours, sound and haptics
  are platform preferences. `FLAGS.onePhone` is a build-time constant in `config.ts`.

---

## 10. Acceptance checklist

Unit tests run against `testing/fakeRaft.ts`, an in-memory model of two members with separate views, sealed
and private documents, revisions, compare-and-set conflicts and per-member offline queues (11.3).

1. `node scripts/check.mjs party-play-kit` is clean: no type errors in the kit's files, all tests pass.
2. `index.ts` exports exactly the names in section 3; the kit contains no JSX other than `PartyProviders`.
3. **Two-phone scenario (simulated, and listed in the README for `party-rather`'s real e2e):** A creates a
   three-step per-step session while B is offline, seals all three and creates a second session; A's
   `mineWaiting` has two sessions and `banked` is 2. B comes online: both sessions are in B's `forMe`, B
   cannot read A's answers (`partner` undefined, entry `locked`). B seals step 0: `revealed` is true for B
   immediately with A still offline, and `partner` equals A's entry. B watches, seals 1 and 2, finishes. A
   returns: the session is in A's `toReveal`, the cursor yields `reveal` for 0, 1, 2 then `done`, and A sees
   the same entries B saw. `finishPlay` on each phone pays that member's Shells once; calling it again on
   either phone returns the stored receipt and grants nothing; exactly one Pair Pearl is granted and both
   receipts show `pearls: 1`.
4. With three banked sessions `canBank` is false and `createSession` rejects `bank-full`; after the partner
   seals one of them `canBank` is true again. Three untouched sessions created by me also count.
5. `seal` called twice (same or different answer) writes one entry; the first answer stands.
6. `unseal` succeeds while the partner has not sealed, rejects `too-late` once they have (including when the
   two actions race at the server), and rejects `offline` when offline; after a lost race the reveal shows
   both original answers on both phones.
7. `per-session`: the partner's view of the session document does not change while I answer steps 0 to
   N-2; sealing the last step commits the pack; the reveal covers all steps at once when both packs exist.
8. A skip (`answer: null`) reveals like any answer, is excluded from `tally().answered`, and nothing in the
   kit's output labels it.
9. `matchLine` never contains "%" for `of < 20` and never contains "compatib" for any `0 <= same <= of <= 60`.
10. `closeEnough` passes the table in 4.10; `normalizeGuess` is idempotent.
11. `finishPlay` for a Match kit style target (`{ id, moduleId }` with no session document) pays, records a
    receipt and is idempotent; a co-op three-star grants one Co-op Pearl per day for the domain.
12. A quiet session produces the generic notification text and Sandbar link, no feed post of any kind, and a
    generic stamp label; rewards and stats are unaffected.
13. Notification budget: a second send for the same module on the same local day is dropped; a fourth
    module on the same day is dropped; nothing is sent in live pace, when unpaired, or when the partner's
    presence is inside the game; `notify.clear` is called when my stack for the module empties.
14. `partyLink` → `decodeEntry` round-trips every field; malformed blobs, an external or protocol-relative
    `returnTo`, out-of-range numbers and oversize blobs all yield `null` without throwing.
15. `ensureHandoffSession` called from both members at once creates one session; `make` runs on at most one
    side in the normal case and both sides hold the same `steps`.
16. After `finishPlay` on a launched session, `useHandoffResult(playlistId, stepIndex)` returns the summary
    line and outcome on both phones and `FinishResult.returnTo` equals the launch's `returnTo`.
17. A session untouched for 30 days reports `archived`, appears in no list, and triggers no write or notice;
    housekeeping deletes it and my entries after 45 days and never deletes receipts of non-session targets.
18. `useAvailableGames` returns only installed, non-hidden games, with registry icons, and no `one-phone`
    pace while the flag is off. The catalog test: 17 unique `party-` ids, pitches at most 60 characters,
    every `quick.rounds` and `embed.defaultRounds` at least 1.
19. `barnacle` functions are deterministic for a seed; `knows` hits 85, 60 and 35% within two points over
    10,000 seeds; `guessNumber` is never negative for a non-negative truth and exact at most 15% of the
    time; every bundled line is unique, at most 70 characters and passes `checkCopy`.
20. With the partner absent (`usePartner() === null`) a session can be created, sealed and finished for one
    participant with Shells and no Pearls, and no notification is attempted.
21. A finished deck pays 10 Bond XP and posts one feed line in total: `rewardDeckComplete` makes no `rewards` or
    `activity` call, and counts a given deck and tide once however often it is called.
22. A step sealed with `null` by both members because its card came to rest moves the cursor on, on both phones,
    and appears in no tally. After `finishPlay` on a round with open steps, the partner's cursor offers the
    revealed steps they have not watched, then `done`, and never `answer`.

---

## 11. Build notes

### 11.1 Size and shape

L. About 2,300 lines of code. Everything that decides something is a pure function over plain data; hooks
and plain functions are thin shells that read the cache, call a pure function and issue writes through
`ports.ts`. Only `ports.ts` imports `@/core/sdk`, `@/core/services`, `@/core/nav` and `@/core/registry`, so
a platform signature change touches one file and tests never need the real SDK.

### 11.2 Suggested files

| File | Contents | Lines |
|---|---|---|
| `index.ts` | public exports only | 60 |
| `types.ts` | every exported type and `PartyError` — **write first; other engineers build against it** | 230 |
| `config.ts` | constants, `REWARDS`, `FLAGS`, `SEAL_MODE`, collection names | 50 |
| `ports.ts` | the `Ports` interface (docs, time, rewards, notify, activity, stats, day, nav, registry) and its real binding | 140 |
| `context.tsx` | `PartyProviders`, the module-level identity/presence/connection ref, load and housekeeping kick-off | 110 |
| `ids.ts` | entry, pack, draft, seal-key, handoff and finish ids; length and charset assertions | 60 |
| `session-logic.ts` | `sessionStatus`, `revealedStepsOf`, `cursorOf`, `bucketsOf`, validation, `isQuietContent` | 200 |
| `sessions.ts` | `createSession`, `ensureHandoffSession`, `useSession`, `useModuleSessions`, `usePartyWaiting` | 260 |
| `sealed-logic.ts` | entry building, per-step and per-session derivation, unseal decisions | 180 |
| `sealed.ts` | `useSealedStep`, `useSealedAll`, native and honour seal modes | 260 |
| `one-phone.ts` | in-memory store and its hook adapter | 120 |
| `scoring.ts` | `comparePairs`, `tally`, `matchLine`, `jsonEqual` | 130 |
| `guess.ts` | `normalizeGuess`, `closeEnough`, optimal-string-alignment distance | 110 |
| `finish.ts` | `finishPlay`, `useFinishReceipt`, `rewardDeckComplete`, `usePartyStats`, `leaveTo` | 280 |
| `notices.ts` | `budgetDecision`, default texts, `notifyPartner`, `checkCopy`, clearing | 150 |
| `launch.ts` | `encodeEntry`, `decodeEntry`, `partyLink`, `usePartyEntry`, `usePartyLaunch`, `useHandoffResult` | 150 |
| `catalog.ts`, `catalog-data.ts` | `PARTY_CATALOG`, `useAvailableGames`, `gameTitle` | 110 |
| `shelf.ts` | keepsakes, story queue, stamps | 220 |
| `barnacle.ts`, `lines.ts`, `strings.ts` | seeded PRNG, pickers, host lines, fixed copy | 120 + data |
| `presence.ts` | `usePartnerState` and the `touch` channel | 70 |
| `housekeeping.ts` | `planHousekeeping` and its runner | 110 |
| `testing/fakeRaft.ts` | two-member in-memory `Ports` for tests (not exported from `index.ts`) | 260 |
| `README.md` | API with the examples from 3.11, the contract in 3.12, platform assumptions, the two-phone scenario for feature e2e scripts | — |

`dev/bench.html` is a small page with plain buttons, and `e2e.play.mjs` runs acceptance item 3 on it with two real
phones (`node scripts/play.mjs party-play-kit`; a kit has no route, but the script opens its page). `party-rather`'s
own script repeats the scenario in a real game.

### 11.3 Pure-logic units that need unit tests

- **Seal and reveal state machine with two simulated members** (`fakeRaft`): every ordering of A-seals,
  B-seals, A-offline, B-offline, unseal races, withdraw races, per-step and per-session, one-phone.
- `cursorOf` and `bucketsOf`: table-driven over sealed/watched combinations, including finished-with-
  unwatched and archived.
- `comparePairs`, `tally`, `matchLine` (exhaustive range), `jsonEqual`.
- `normalizeGuess`, `closeEnough` (the 4.10 table plus property tests: reflexive, empty guess false).
- **Finish idempotency**: same member twice, both members, both members on different local days, one-phone,
  a crash between receipt and stats (stats at most once, rewards exactly once).
- `budgetDecision` and quiet substitution; `checkCopy`.
- **Launch parsing**: round trip, every rejection rule, `handoffSessionId`.
- `planHousekeeping`: each rule, never deleting another member's locked entry or a non-session receipt.
- `barnacle`: determinism, distributions, `guessNumber` edge cases (0, negatives, decimals, years).
- Catalog and lines lint.

`fakeRaft` must model, per PLATFORM.md section 7: optimistic local apply with `pending`; per-member views
where a sealed document appears to the partner as `locked` with `data: null` until both documents with the
same seal key exist; private documents invisible to the partner; `rev` increments (including on reveal);
`ConflictError` for a stale `ifRev`; `OfflineError` for compare-and-set while offline; delivery of queued
writes in order on reconnect.

### 11.4 Platform assumptions

Checked against `docs/api/sdk.md` and `docs/api/services.md`. All hold except two. **A2 does not:** a reveal keeps a
document's `rev`, so the restore guard in 4.5 step 3 is what makes unsealing safe and must never be removed. **A6
holds for about two months only** (the current and previous calendar month), so `_party` remembers first plays for
good. Also for A4: a keyed grant is decided by the server. Offline it is held and paid later (`queued: true`), so
show the summary first and never block it on `finishPlay`.

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `WriteOpts.sealed` works as PLATFORM.md section 7 describes, and seal keys accept `[A-Za-z0-9._-]` | set `SEAL_MODE = 'honour'` (5.2) and file a request |
| A2 | The server's reveal bumps `rev` on both sealed documents, so a stale compare-and-set delete conflicts | the restore guard in 4.5 step 3 covers it; keep the guard either way |
| A3 | `db.batch` without `ifRev` is optimistic and queued like plain writes | issue the writes one by one, entry first, then the session patch |
| A4 | `rewards.grant` applies locally, resolves with `{ shells, pearls, xp }` actually granted, and the same `key` pays once per Raft | adapt in `ports.ts`; if it needs the server, `finishPlay` awaits it and games show the summary first |
| A5 | `notify.partner` with an existing `key` replaces that notice, and the recipient may call `notify.clear(key)` | drop the clear; notices then clear when read |
| A6 | `activity.post` with a `key` posts once per Raft | guard with a `posted` map in the `_party` stats document |
| A7 | `usePresence().at` is the partner's current in-app path | treat the partner as never "in the game"; notices are still budgeted |
| A8 | Either partner may delete a shared (revealed) document; only the author can delete a locked one | housekeeping already deletes only my own entries |
| A9 | Private documents sync across the author's own devices | drafts are then per device; nothing else changes |
| A10 | `newId()` ids and member ids are at most 32 and 36 characters, keeping entry ids within 80 | `ids.ts` asserts at creation and rejects `invalid` |

Record what was found in the README. Do not edit core files; write `docs/requests/party-play-kit--<topic>.md`
for anything missing.

### 11.5 Risks

- **The reveal must be immediate and reliable** — the top complaint in comparable apps. Mitigations: the
  server-side seal, `partnerSealed` derived from two independent sources (the locked document and the
  session map), reveal state derived from documents rather than from any event, and `toReveal` on both
  phones.
- **Critical path.** Every feature waits on this kit. Land `types.ts`, `config.ts` and an `index.ts` that
  exports real signatures first, then sessions and sealed entries, then finishing, then the rest.
- **Idempotency.** Money is exactly-once through reward keys. `stats.record` takes a `key`: pass `party:<targetId>`, on
  top of the receipt-before-stats order, so a play is never counted twice.
- **Catalog drift** against feature specs written in parallel: reconcile before finalising (6.1).
- **Deep link shape** differs from the overview's sketch (path blob instead of query string) because of the
  navigation contract; all callers go through `partyLink`, so only this kit knows.
- **Local-day differences** between two phones in different time zones are absorbed by the anchor day in the
  finish receipt.

### 11.6 v1 versus later

**v1 (all must-have):** sessions, cursor and buckets, banking; per-step and per-session sealing with unseal,
skip, reveal and watched; scoring and guess helpers; `finishPlay` with tiers, Pair and Co-op Pearls,
receipts, stats, feed, keepsake and handoff; notification budget with quiet text; launch links and handoff
sessions; catalog and availability; keepsake index, story queue, stamps; Barnacle with at least 126 lines;
partner state; housekeeping; the two-member test suite. `pace: 'one-phone'` is implemented behind
`FLAGS.onePhone = false` and may be switched on once a game has a pass-the-phone screen to test it with.

**Later:**

- Resurfacing old sealed answers for "has this changed?" rounds (needs long-term answer storage per card;
  features already keep their own history, so this becomes a kit-level index of card id → last answers).
- Offering a keepsake to Together's memories when a platform intake exists.
- Batched "three bubbles are waiting" text by silently updating an unread notice (needs A5 plus a guarantee
  that a replace does not re-alert).
- Compacting old stamps into per-kind counts; month-sharding entries if retention is ever lengthened.
- A cryptographically blind per-session progress indicator ("3 of 8 sealed") if games ask for it.
- Barnacle personalities per game (separate line sets keyed by module).

---

## Changes

Corrections made in review. No name or signature changed. Items marked **code** need a change where the kit is
already built.

- **4.11, 7.1, 7.3 `rewardDeckComplete`, code:** counts only. It used to grant 10 Bond XP and post a line under its
  own keys while `party-deck-kit` did the same under different ones, so a finished deck paid 20. Remove the grant and
  the post from `finish.ts`, and update the test and the README line.
- **6.1 catalog:** the table now matches the shipped rows. **Code:** `party-silly-shells` becomes `solo: true`, as its
  own spec asks.
- **3.12 items 6 and 7:** what a game does when a dealt card comes to rest, and what ending early means. The kit's
  behaviour is unchanged.
- **3.11:** the examples no longer read `card` from a `resting` result, and use the mode `party-rather` really has.
- **4.3, 4.5, 4.6, 5.1:** one key per step in `sealed` and `watched`. With lists, two seals in one tick or on two devices
  of one member lost a step, and the round could never be finished. As built.
- **4.11 step 12, 4.13, 4.15, 4.16, 4.17 rule 3, 5.3:** `kept`, no dealing without a connection, one announcement per
  keepsake, host lines without repeats, and a receipt that never goes before its session. As built.
- **4.12:** the recipient's switches from the Sandbar's Comfort screen. As built.
- **4.11 steps 5 to 7, 6.3, 7.1:** the reasons of rewards are words. They used to be codes, and the app showed them.
- **11.2, 11.4:** file names, the kit's own two-phone script, and the platform assumptions as they turned out.
