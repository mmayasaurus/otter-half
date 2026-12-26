# `us-seal-kit` — Seal Kit

Kind: kit · Size: M (upper edge) · Priority 1 · Depends on: `us-common-kit` · Path: `src/kits/us-seal-kit/`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md` section 4.3 holds the sketch
this spec finalises; every name in that sketch still works, and this spec only adds to it.

Type placeholders used below: `MemberId = Member['id']` (string) and `Json` from `@/core/sdk`;
`LocalDay = 'YYYY-MM-DD'` string as produced by `day.key()` in `@/core/services`; `UsRef` from `@/kits/us-common-kit`.

---

## 1. Summary and fantasy

The Seal Kit is the Together domain's set of "hidden until…" mechanics, with their visuals: two answers that
open at the same moment, a letter that waits for its day, a pile of cards where only the things you *both*
wanted ever surface. The fantasy for the couple is anticipation without anxiety: you tuck something into your
clam, it is safe, and it opens when the moment is right, never because someone was nagged and never held
hostage by a partner who is busy. For builders it is one small library so that eight features seal, wait,
reveal and reply in exactly the same way.

It contains six things: **sealed pair**, **envelope**, **blind match** (with **SwipeStack** and `overlapRank`),
**ResponseTray**, and the **talk-later list**.

---

## 2. Modes and two-player model

Everything here is **asynchronous shared state** on synced documents. Nothing needs both phones online, nothing
uses a realtime channel in v1, and the kit never sends a notification, grants a reward or posts to the feed
itself (features do that; section 7 says when).

### 2.1 Two seal strengths

| Strength | What it is on the platform | Who can open it | Used for |
|---|---|---|---|
| **Courtesy** (default) | A normal shared document carrying `sealed: true`. Both phones hold the body; the kit refuses to hand it to UI until the rule is met | The reader's own phone decides, from server time and synced state. Opens correctly even if the author's phone is off for a week | Sealed pairs, timed and open-when envelopes, blind-match yeses |
| **Strict** | A platform private document (`{ private: true }`). The partner's phone never receives it | Only an explicit action by the author | Drafts, envelopes with rule `author` (secret gifts, surprise details), blind-match noes and laters, "I opened it" stamps the reader chose not to share |

A courtesy seal is a politeness lock, not a security boundary. That matches the platform's honour-system stance
on hidden information and is stated once in the kit README. Features must only read kit-managed collections
through the kit's hooks, never with `useCollection` directly.

### 2.2 What each partner sees

Partners are A and B. "Open" means the kit hands that body to UI.

**Sealed pair** (default rule `both-in`, lapse 72 h)

| Moment | A's phone | B's phone |
|---|---|---|
| Nobody has sealed | Two dim clams; the feature's composer; A's private draft autosaves | Same, with B's own draft. Neither sees the other's draft, ever |
| A seals | A's clam closes with a kelp knot. "Saved for when they surface." Actions: Edit, Unsend, Send mine now | B's clam is dim, A's clam is closed and glowing, with A's one-word teaser if A wrote one. "Add yours and both open." |
| A edits or unsends before B seals | Works (needs a connection). Unsend puts the text back in A's draft | The teaser updates, or A's clam silently goes dim again. No trace, no notice |
| B seals too | Both clams glow. "Open together" | Same. Each opens in their own time; the ceremony plays once per person |
| A taps "Send mine now" instead | "Sent ahead." A's part is locked | A's clam sits ajar with a note peeking out. B can read it at once and may still add their own |
| 72 h pass with only A's part | "Yours has drifted over as a letter." Locked | Same as sent ahead: B can read it as a letter, and may still answer |
| Either deletes their part after it opened | "Removed for both of you." | "Sam took theirs back." The pair stays open; B's own part is untouched |

**Envelope** (A writes, B reads)

| Moment | A's phone | B's phone |
|---|---|---|
| A seals with a rule | Card in A's Sent box: "Sealed for B · opens 14 Feb" | Card in B's inbox showing label and rule, not the body (or nothing at all if A chose "hide until it can be opened", or a strict envelope that is not announced) |
| The rule is met | "Delivered" | The card glows; "Open". Opening works offline |
| B opens, choosing "let A know" | "Opened 2 Jan" | The body; the card moves to B's Opened box |
| B opens, choosing not to tell | Still "Delivered", forever, unless B later taps "Tell them now" | The body. The open stamp is a private document |

**Blind match**

| Moment | A's phone | B's phone |
|---|---|---|
| A swipes yes / no / later | A's own votes and "7 left". Nothing about B | Nothing. B's phone never receives A's noes or laters at all |
| Both have said yes to one option | That option appears in `matches` and `newMatches` | Same, as soon as it syncs |
| A says no to something B wanted | Nothing | Nothing, ever |

**Response tray and talk-later**: one partner taps; the reply lands in the target's thread (common kit) or the
item appears in the shared talk-later list on both phones. No notification is sent for talk-later items.

### 2.3 When the partner is away or a phone is offline

- Sealing a part, sending mine now, writing drafts, sealing and opening envelopes, voting, saving for later and
  sending tray replies are **plain optimistic writes**: they work offline and sync later.
- **Edit and unsend of a sealed part need a connection** (they are compare-and-set, see 4.2). Offline, the kit
  refuses with a friendly message and keeps the new text as the draft.
- The **first** time a phone opens the partner's part it must be in sync (the "needs synced" column in 4.1), so
  an offline phone with a stale cache can never open something its author already unsent. A part its author
  sent ahead is exempt, and re-reading anything already opened works offline.
- Before the second partner has joined the Raft everything still works: parts and envelopes are sealed "for
  when they arrive"; `theirs` is simply absent.

---

## 3. Public API

Single public entry: `src/kits/us-seal-kit/index.ts`. Commit the type surface first (types plus function and
component signatures) so features compile against it, then fill in.

### 3.1 Shared types

```ts
export type SealStrength = 'courtesy' | 'strict';

export type RevealRule =
  | { type: 'both-in' }                              // pairs only: opens when both parts are sealed
  | { type: 'at'; when: number }                     // server time, epoch ms (pairs and envelopes)
  | { type: 'on-day'; day: LocalDay }                // envelopes only: the reader's local day
  | { type: 'reader-choice'; label: string }         // envelopes only: "you can't sleep" (no "open when" prefix)
  | { type: 'after'; ref: UsRef }                    // envelopes only: after a linked thing is marked done
  | { type: 'author' };                              // envelopes only: the author hands it over (strict)

export type SealErrorCode =
  | 'offline'          // the action needs the server and we are offline
  | 'already-open'     // my part or envelope can already be read by my partner
  | 'nothing-sealed'   // no part of mine to act on
  | 'removed'          // I deleted my part after it opened; the pair is closed for me
  | 'not-open-yet'     // canOpen is false
  | 'not-yours'        // wrong side for this action
  | 'bad-rule'         // rule not valid for this mechanism or strength
  | 'bad-id'           // id breaks the limits in 5.1
  | 'too-big'          // body over 48 KB of JSON
  | 'busy';            // three compare-and-set attempts all conflicted
export class SealError extends Error { code: SealErrorCode }
export function sealErrorMessage(e: unknown): string;   // warm, ready-to-toast copy for every code (6.5)
```

### 3.2 Sealed pair

```ts
export interface PairOptions {
  rule?: { type: 'both-in' } | { type: 'at'; when: number };   // default { type: 'both-in' }
  lapseHours?: number | null;                                  // default 72; null = never lapses; ignored for 'at'
}

export interface PairState<T> {
  ready: boolean;                                    // false for the first few ms while the cache loads
  status: 'empty' | 'mine-only' | 'theirs-only' | 'both' | 'revealed';
  mine?: {
    body?: T;                                        // undefined only when removed
    sealedAt: number; editedAt?: number; teaser?: string;
    pending: boolean;                                // not yet confirmed by the server
    openToPartner: false | 'pair' | 'released' | 'lapsed' | 'rule';
    locked: boolean;                                 // edit and unsend are no longer possible
    lapsesAt?: number;                               // when it will drift over as a letter, if it can
    removed?: boolean;
  };
  theirs?: {
    exists: true; teaser?: string;
    body?: T;                                        // present only once I may read it
    via?: 'pair' | 'released' | 'lapsed' | 'rule';   // why I may read it
    releasedEarly?: boolean;                         // via === 'released'
    sealedAt?: number;                               // present only once readable
    removed?: boolean;
  };
  draft?: T;                                         // my private draft
  waiting?: 'partner' | 'rule' | 'sync';             // why theirs is not readable yet
  opensAt?: number;                                  // rule 'at': the opening time
  revealedAt?: number;                               // when theirs became readable to me (derived, 4.1)
  seenAt?: number;                                   // when I first opened theirs
}

export interface SealedPair<T> {
  state: PairState<T>;
  saveDraft(body: T): void;                          // strict private doc, debounced 600 ms, device-synced
  clearDraft(): void;
  seal(body: T, o?: { teaser?: string }): Promise<void>;
  editBeforeReveal(body: T, o?: { teaser?: string }): Promise<void>;
  unsend(): Promise<void>;
  sendMineNow(): Promise<void>;                      // author override: my partner can read mine at once
  removeMine(): Promise<void>;                       // "delete for both", only after it opened
  markSeen(): void;                                  // idempotent; SealedPairView calls it for you
}

export function useSealedPair<T extends Json>(collection: string, pairId: string, opts?: PairOptions): SealedPair<T>;

/** Every pair in a collection, for trays and history lists. Newest pairId first. Same derivation as the hook. */
export function useSealedPairs<T extends Json>(collection: string, opts?: PairOptions):
  { pairId: string; state: PairState<T> }[];

export function SealedPairView<T>(p: {
  state: PairState<T>;
  renderBody(body: T, by: MemberId): React.ReactNode;
  actions?: Pick<SealedPair<T>, 'sendMineNow' | 'unsend' | 'removeMine' | 'markSeen'>;   // omit = display only
  onEdit?(): void;                                   // shows "Edit" while mine is unlocked; the feature opens its composer
  onWave?(): void;                                   // shows "Send a wave" in the mine-only state
  onRevealed?(): void;                               // fired once, when this person's reveal ceremony finishes
  allowSendNow?: boolean;                            // default true
  quiet?: boolean;                                   // no sound, haptics or wobble (Raft Check topics)
  labels?: { waiting?: string; sendNow?: string; open?: string };
}): JSX.Element;

export function TeaserField(p: { value: string; onChange(v: string): void }): JSX.Element;   // one word, ≤ 24 chars
export function Clam(p: { color: string; state: 'dim' | 'sealed' | 'ajar' | 'open'; teaser?: string;
  size?: number; label: string }): JSX.Element;      // the art on its own, for list rows and trays

/** Generic strict-private draft, used by the pair hook and available for envelope composers. */
export function usePrivateDraft<T extends Json>(collection: string, key: string):
  { draft: T | undefined; save(body: T): void; clear(): void };
```

### 3.3 Envelope

```ts
export interface Envelope<T> {
  id: string; from: MemberId; to: MemberId;          // `to` is resolved to the other member's id on read
  label: string; rule: RevealRule; strength: SealStrength;
  body?: T;                                          // author: always. Reader: only after they opened it
  meta?: Record<string, Json>;                       // small, visible on the outside to both from the start
  createdAt: number; editedAt?: number;
  releasedAt?: number;                               // strict: when the author handed it over
  openedAt?: number;                                 // reader: always once opened. Author: only if the reader told them
  tellSender: boolean;                               // before opening: the default for this rule. After: what the reader chose
  mine: boolean;                                     // I am the author
  state: 'unreleased' | 'sealed' | 'openable' | 'opened';   // from the viewer's side (4.3)
}

export function sealEnvelope<T extends Json>(collection: string, e: {
  to?: MemberId;                                     // default: my partner (or the literal 'partner' before they join)
  label: string; rule: RevealRule; body: T;
  strength?: SealStrength;                           // default 'strict' for rule 'author', else 'courtesy'
  announce?: boolean;                                // strict only: show the reader a body-less card. Default false
  hideUntilOpenable?: boolean;                       // courtesy only: reader sees nothing until canOpen. Default false
  meta?: Record<string, Json>;
}): Promise<string>;                                 // the envelope id

export function useEnvelopes<T extends Json>(collection: string, q?: { box: 'inbox' | 'sent' | 'opened' }): Envelope<T>[];
export function useEnvelope<T extends Json>(collection: string, id: string | null | undefined): Envelope<T> | undefined;

export function canOpen(e: Envelope<unknown>, now: number, today: LocalDay,
  doneAt?: (ref: UsRef) => number | undefined): boolean;                     // pure
export function useCanOpen(e: Envelope<unknown> | undefined): boolean;        // wired to server time, local day, done markers

export function openEnvelope(collection: string, id: string, o?: { tellSender?: boolean }): Promise<{ told: boolean }>;
export function tellSenderNow(collection: string, id: string): Promise<void>;
export function editEnvelope<T extends Json>(collection: string, id: string,
  patch: { label?: string; body?: T; rule?: RevealRule; meta?: Record<string, Json> }): Promise<void>;
export function releaseEnvelope(collection: string, id: string): Promise<void>;   // strict: the author's explicit reveal
export function unsendEnvelope(collection: string, id: string): Promise<'removed-unopened' | 'removed-after-open'>;

export function markDone(ref: UsRef): Promise<void>;                // satisfies every { type: 'after', ref } envelope
export function useDoneAt(ref: UsRef | undefined): number | undefined;

export function describeRule(rule: RevealRule, ctx: { now: number; today: LocalDay; side: 'reader' | 'author';
  openable: boolean; authorName: string; readerName: string }): string;      // pure; table in 4.3

export function EnvelopeCard(p: {
  envelope: Envelope<unknown>; look: 'bottle' | 'letter' | 'capsule';
  size?: 'card' | 'row';                             // card ≈ 156 × 188 for a two-column grid; row = 64 px list row
  onOpen(): void;                                    // tapped while openable or opened
  onPress?(): void;                                  // tapped while sealed (for example, to show details)
}): JSX.Element;

export function OpenEnvelopeSheet<T>(p: {
  collection: string; envelope: Envelope<T> | undefined; look: 'bottle' | 'letter' | 'capsule';
  open: boolean; onClose(): void;
  renderBody(body: T, from: MemberId): React.ReactNode;
  onOpened?(r: { told: boolean }): void;             // fired once, the first time this reader opens it
}): JSX.Element;                                     // the ceremony plus the "let them know" choice
```

### 3.4 Blind match

```ts
export type Vote = 'yes' | 'no' | 'later';

export function useBlindMatch(collection: string, deckId: string, optionIds: string[], opts?: {
  shareDone?: boolean;                               // default false. true = each side shares only "I finished"
}): {
  ready: boolean;
  vote(optionId: string, v: Vote): void;             // ignored for unknown or already-matched options
  unvote(optionId: string): void;                    // back to undecided; ignored once matched
  myVotes: Record<string, Vote>;
  queue: string[];                                   // my remaining options in dealing order (4.4)
  mineLeft: number;                                  // queue.length. Never the partner's count or their noes
  matches: string[];                                 // mutual yes, newest first
  matchedAt: Record<string, number>;
  newMatches: string[];                              // matches I have not acknowledged yet, newest first
  ackMatches(ids?: string[]): void;                  // default: all
  done: boolean;                                     // my queue is empty and the deck is not
  partnerDone?: boolean; bothDone?: boolean;         // defined only with shareDone
  resetMine(): void;                                 // clears my votes; matches stay
};

export function SwipeStack<T>(p: {
  cards: T[]; keyOf(c: T): string; renderCard(c: T): React.ReactNode;
  onVote(c: T, v: Vote): void; onEmpty?(): void;
  onUndo?(c: T): void;                               // shows Undo for the last voted card; call unvote() in it
  allowLater?: boolean;                              // default true
  labels?: { yes?: string; no?: string; later?: string };   // defaults: "Yes", "Not this one", "Later"
  describe?(c: T): string;                           // short spoken name for screen readers; default keyOf
  emptyState?: React.ReactNode;
}): JSX.Element;

export interface OverlapEntry { id: string; score: number; mutual: boolean; a: number | null; b: number | null }  // ranks are 1-based
export function overlapRank(a: string[], b: string[]): OverlapEntry[];       // best first; symmetric in a and b
export function overlapWinners(ranked: OverlapEntry[]): string[];            // every id tied for first place
```

### 3.5 Responses and talk-later

```ts
export function ResponseTray(p: {
  target: UsRef;                                     // the thing being replied to; replies go into its thread
  by?: MemberId;                                     // author of the disclosure. If it is me, the tray renders nothing
  askMore?: string[];                                // up to 3 follow-up questions (usually Prompt.askMore)
  quiet?: boolean;                                   // calm wording, no sound or haptics
}): JSX.Element;

export type TalkWhere = 'in-person' | 'raft-check';
export interface TalkLaterItem { id: string; target: UsRef; text: string; by: MemberId; where: TalkWhere;
  at: number; doneAt?: number; doneBy?: MemberId }

export function saveForLater(target: UsRef, text: string, where: TalkWhere): Promise<void>;   // de-duplicated
export function useTalkLater(where?: TalkWhere, o?: { includeDone?: boolean }): TalkLaterItem[];  // open items, oldest first
export function markTalked(id: string, done?: boolean): Promise<void>;       // default true; false re-opens
export function moveTalkLater(id: string, where: TalkWhere): Promise<void>;
export function removeTalkLater(id: string): Promise<void>;
export function SaveForLaterButton(p: { target: UsRef; text: string; where?: TalkWhere; compact?: boolean }): JSX.Element;
export function TalkLaterSheet(p: { open: boolean; onClose(): void; where?: TalkWhere }): JSX.Element;
```

### 3.6 Usage examples

```tsx
// Tide Question: one sealed pair per day
const pair = useSealedPair<{ text: string }>('us-tide-question.answers', dayKey);      // '2026-12-25'
<TextArea label="Your answer" value={text} onChange={(v) => { setText(v); pair.saveDraft({ text: v }); }} />
<Button onClick={async () => { await pair.seal({ text }, { teaser });
  moment('question.answered', { key: dayKey, about: ref, quiet: prompt.depth >= 3 }); }}>
  Seal it
</Button>
<SealedPairView state={pair.state} actions={pair} onEdit={openComposer}
  renderBody={(b, by) => <AnswerView prompt={prompt} value={b.text} by={by} />}
  onRevealed={() => celebrate('stars')} />
// The pair reward does not wait for a ceremony: fire it when both parts are in (section 7).
useEffect(() => { if (!pair.state.waiting && (pair.state.status === 'both' || pair.state.status === 'revealed'))
  moment('question.pair', { about: dayRef, quiet: prompt.depth >= 3 }); }, [pair.state.status, pair.state.waiting]);
{pair.state.theirs?.body && <ResponseTray target={ref} by={partner?.id} askMore={prompt.askMore} />}
```

```tsx
// Bottle Notes: an open-when letter
const id = await sealEnvelope('us-bottles.notes', {
  label: 'For a grey Tuesday', rule: { type: 'reader-choice', label: "the day went sideways" }, body: { text } });
const inbox = useEnvelopes<{ text: string }>('us-bottles.notes', { box: 'inbox' });
{inbox.map((e) => <EnvelopeCard key={e.id} envelope={e} look="bottle" onOpen={() => setOpening(e.id)} />)}
<OpenEnvelopeSheet collection="us-bottles.notes" envelope={inbox.find((e) => e.id === opening)} look="bottle"
  open={!!opening} onClose={() => setOpening(null)} renderBody={(b) => <p>{b.text}</p>}
  onOpened={({ told }) => { if (told) moment('bottle.opened', { key: opening!, about: ref }); }} />
```

```tsx
// Date Deck: double-blind swiping
const bm = useBlindMatch('us-dates.votes', 'main', cards.map((c) => c.id));
<SwipeStack cards={bm.queue.map(byId)} keyOf={(c) => c.id} describe={(c) => c.title}
  renderCard={(c) => <DateCard card={c} />} onVote={(c, v) => bm.vote(c.id, v)} onUndo={(c) => bm.unvote(c.id)} />
useEffect(() => { if (bm.newMatches.length) { celebrate('hearts'); bm.ackMatches(); } }, [bm.newMatches]);
```

```ts
// Fair Pick: two private rankings, one fair answer
const pair = useSealedPair<string[]>('us-picks.ranks', pickId, { lapseHours: null });
if (pair.state.mine?.body && pair.state.theirs?.body) {
  const ranked = overlapRank(pair.state.mine.body, pair.state.theirs.body);
  const tied = overlapWinners(ranked);               // one id, or several for "let the tide decide"
}
```

```tsx
// Calendar: surprise details that only the planner can reveal
await sealEnvelope('us-calendar.surprises', { label: 'Saturday, 7 pm', rule: { type: 'author' },
  body: { plan, dress }, announce: true, meta: { eventId } });
await releaseEnvelope('us-calendar.surprises', id);  // the planner's "reveal" button

// Anywhere: save a heavy prompt for the couch instead of typing it
<SaveForLaterButton target={ref} text={prompt.text} />
```

---

## 4. Rules and mechanics

### 4.1 Sealed pair: deriving state

`derivePair(snapshot, ctx)` is a pure function. `snapshot` holds my part M, the partner's part P, the gate doc
and my private slip (5.2), each with `rev` and `pending`. `ctx = { me, now, synced, defaults: PairOptions }`.
A part carries the `terms` it was sealed under (rule and lapse), and **a part's own terms govern it**; `opts`
passed to the hook only apply to parts sealed from then on and to the empty state.

Definitions (all times are server-synchronised `now()` values):

- `lapseMs(part) = part.terms.lapseHours × 3 600 000`, or none when `lapseHours` is null or the rule is `at`.
- `lapsesAt(part) = part.sealedAt + lapseMs(part)`.
- **Confirmed**: `rev > 0` and `pending === false`.
- **Synced** (`ctx.synced`): since the hook mounted, and since my part was last confirmed, a `db.load(collection)`
  has resolved while `useConnection().online` was true. The hook runs `db.load` on mount, whenever my part flips
  from pending to confirmed, and whenever the connection comes back.

**When may I read the partner's part?** P is readable when it exists, is not removed, and the first matching row holds:

| # | Condition | `via` | Needs `synced` |
|---|---|---|---|
| R1 | `P.releasedAt` is set | `released` | no |
| R2 | My slip has `seenAt` (I opened it before) | recomputed from R3–R5 ignoring sync, else `pair` | no |
| R3 | P's rule is `both-in`, M exists (removed or not) and is **confirmed** | `pair` | yes |
| R4 | P's rule is `both-in`, M does not exist, P can lapse and `now ≥ lapsesAt(P)` | `lapsed` | yes |
| R5 | P's rule is `at` and `now ≥ P.terms.rule.when` | `rule` | yes |

`waiting` says why nothing is readable yet:

| Situation | `waiting` |
|---|---|
| P exists, its rule is `at` and the time has not come | `rule` |
| P exists and a row above would hold except for confirmation or sync | `sync` |
| P exists and I simply have not sealed mine | undefined (it is my move; nobody is waited on) |
| Only M exists, rule `both-in` | `partner` |
| Only M exists, rule `at`, time not yet come | `rule` |

**Is my part open to my partner** (`mine.openToPartner`), mirrored from my side:

| Condition | Value |
|---|---|
| `M.releasedAt` set | `released` |
| M's rule is `both-in`, P exists (removed or not), M confirmed | `pair` |
| M's rule is `both-in`, P absent, M can lapse, `now ≥ lapsesAt(M) − 60 000` | `lapsed` |
| M's rule is `at`, `now ≥ when − 60 000` | `rule` |
| otherwise | `false` |

`mine.locked = openToPartner !== false || removed`. The 60-second guard band means the author's phone stops
allowing edits one minute before the reader's phone may open, which absorbs clock skew between two phones.

**Status**

| Parts present | I have `seenAt` | Status |
|---|---|---|
| none | — | `empty` |
| M only | — | `mine-only` |
| P only | either | `theirs-only` (with `theirs.body` if readable: a letter) |
| both, P not readable | — | `both` with `waiting` |
| both, P readable | no | `both` (ready for the ceremony) |
| both, P readable | yes | `revealed` |

A removed part still counts as present. `revealedAt` is derived, never stored: `released` → `P.releasedAt`;
`pair` → `max(M.sealedAt, P.sealedAt)`; `lapsed` → `lapsesAt(P)`; `rule` → `max(when, P.sealedAt)`.

The hook re-derives on every change to the collection, on `visibilitychange`, and on a timer set to the next
boundary among `lapsesAt`, `lapsesAt − 60 s`, `when`, `when − 60 s` (clamped to between 1 s and 12 h).

### 4.2 Sealed pair: actions

Every action that changes a part also touches the pair's **gate doc** in the same batch. The gate is what makes
"unsend before reveal" honest: the author's edit or unsend is a compare-and-set on the gate, and the partner's
seal bumps the gate, so the server orders the two and exactly one wins.

| Action | Preconditions (else `SealError`) | Writes | Kind |
|---|---|---|---|
| `saveDraft(body)` | — | `merge` slip `{ draft, draftAt }` with `{ private: true }`, debounced 600 ms, flushed on unmount and on page hide | plain |
| `seal(body, {teaser})` | body ≤ 48 KB (`too-big`); M not removed (`removed`). If M already exists and is unlocked this behaves as `editBeforeReveal`; if locked → `already-open` | batch: `set` part `{ body, teaser, sealedAt: now(), terms }`; `merge` gate `{ touch: { [me]: now() } }`; `merge` slip `{ draft: null }` | plain, works offline |
| `editBeforeReveal(body, {teaser})` | M exists (`nothing-sealed`), not locked (`already-open`), online (`offline`) | batch: `set` part (same `sealedAt` and `terms`, `editedAt: now()`) with `ifRev: M.rev`; `merge` gate touch with `ifRev: gate.rev` | compare-and-set |
| `unsend()` | same as edit | batch: `del` part with `ifRev: M.rev`; `merge` gate touch with `ifRev: gate.rev`; `merge` slip `{ draft: M.body }` | compare-and-set |
| `sendMineNow()` | M exists and not removed; no-op if already released | batch: `merge` part `{ releasedAt: now() }`; `merge` gate touch | plain |
| `removeMine()` | M exists and `locked` (if unlocked, call `unsend`) | batch: `merge` part `{ body: null, teaser: null, removedAt: now() }`; `merge` gate touch | plain |
| `markSeen()` | P readable; no-op if `seenAt` exists | `merge` slip `{ seenAt: now() }` | plain |

Compare-and-set procedure for edit and unsend:

1. If M is pending, `await db.flush()` first (offline → `SealError('offline')`).
2. Re-derive. If `mine.locked` → `already-open`.
3. Send the batch. On `OfflineError` → `offline`. On `ConflictError`: `await db.load(collection)`, go to 2.
   After three conflicts → `busy`.

Races, and what must happen (these are the unit tests in 11.3):

| Race | Server order | Outcome |
|---|---|---|
| A and B seal at the same moment | either | Both parts exist; both phones reach `both`; each `revealedAt` is the later `sealedAt` |
| A unsends while B seals | B's seal first | A's batch conflicts on the gate, A re-derives, sees P, gets `already-open`. B opens normally |
| A unsends while B seals | A's unsend first | A's part is gone. B's part confirms; B's phone reloads the collection before R3 can hold, so B never sees A's body. B is `mine-only` |
| A edits while B seals | B first | `already-open`; A's new text stays in A's composer and draft |
| B is offline with A's part cached, B seals offline, A unsends meanwhile | — | B's part stays pending, R3 does not hold, B sees `both` with `waiting: 'sync'`. On reconnect B's seal lands after A's unsend and B is `mine-only` |
| A sends mine now while B seals | either | Both exist and are readable; no conflict |
| Lapse boundary | — | From `lapsesAt − 60 s` A is locked; from `lapsesAt` B (synced) may read. There is no moment where A can still edit and B can already read |
| Two of A's own devices seal offline | either | Same doc id: last write wins; one part |

After `removeMine()` the pair is closed for that person: `seal` throws `removed`. The partner's view shows the
removed placeholder and keeps their own part.

### 4.3 Envelope

**Strength.** `rule.type === 'author'` requires strict, and strict requires `rule.type === 'author'`; any other
combination throws `bad-rule` (the strict upgrade for other rules is "later"). `both-in` is never valid for an
envelope. `reader-choice` labels are stored without a leading "open when" (stripped case-insensitively).

**Limits.** `label` 1–60 characters; `rule.label` 1–80; body ≤ 48 KB of JSON; `meta` ≤ 1 KB.

**`canOpen(e, now, today, doneAt)`** is pure. `now` must be the SDK's server-synchronised `now()` and `today`
must be `day.key(now())`. The kit itself judges by `gateNow()`: one answer of `connection.syncClock()`, counted on with
the phone's monotonic clock, so moving the phone's clock while the app is open opens nothing early. After sleep the
reading may be late until the server answers. Without a connection the phone's own time counts, so that a letter
which is due still opens; going offline and then moving the clock can open one early (courtesy, not security).

| Rule | Openable when |
|---|---|
| `at` | `now >= when` |
| `on-day` | `today >= day` (string compare; the reader's local day, so a late reader still gets it) |
| `reader-choice` | always |
| `after` | `doneAt?.(ref)` is a number |
| `author` | `e.releasedAt` is a number |
| `both-in` | never (not an envelope rule) |

Unsent envelopes (`deletedAt`) are never returned by the hooks, so they never reach `canOpen`.

`useCanOpen` re-evaluates on document changes, on `visibilitychange`, at the exact `when` for `at` rules, and
every 60 s while an `on-day` envelope is still closed.

**Done markers** make `after` work without one feature reading another's data. `markDone(ref)` writes one
document to `us-seal-kit.done` (idempotent: it never overwrites an existing marker). It is written by the
feature that owns the linked thing when it is marked done, **or** by the reader: a closed `after` envelope
shows "Did it happen?" → confirm dialog "Mark '{ref.title}' as done and open this?" → `markDone(ref)`. So an
`after` envelope can never be stranded by a module that has not been wired yet.

**Viewer state**

| Viewer | Condition | `state` |
|---|---|---|
| author | strict and not released | `unreleased` |
| author | reader told them (`openedAt` shared) | `opened` |
| author | `canOpen` | `openable` (copy: "Delivered") |
| author | otherwise | `sealed` |
| reader | I opened it (shared `openedAt` or my private stamp) | `opened` |
| reader | `canOpen` | `openable` |
| reader | otherwise | `sealed` |

**Boxes** (`useEnvelopes`). Deleted envelopes never appear.

- `inbox`: I am the reader, not opened; hidden while `hideUntilOpenable && !canOpen`; strict ones appear only if
  announced or released. Order: openable first (most recently openable first, then newest), then sealed `at` /
  `on-day` by soonest opening, then the rest by `createdAt` descending.
- `sent`: I am the author, including unreleased strict ones. `createdAt` descending.
- `opened`: I am the reader and have opened it. `openedAt` descending.
- No `q`: everything visible to me, `createdAt` descending.

**Actions**

| Action | Who | Preconditions | Writes |
|---|---|---|---|
| `sealEnvelope` courtesy | author | valid rule | `set` `<id>` with the body and `sealed: true` (plain, offline-safe) |
| `sealEnvelope` strict | author | rule `author` | `set` `<id>.p` with the full envelope and `{ private: true }`; if `announce`, also `set` `<id>` without a body |
| `releaseEnvelope` | author | strict, unreleased | batch: `set` `<id>` with the body and `releasedAt: now()`; `del` `<id>.p` (plain) |
| `editEnvelope` | author | no shared `openedAt` (`already-open`) | courtesy or released: `merge` `<id>` with `ifRev` (compare-and-set, so a told open wins the race; `offline` when offline). Unreleased strict: plain `merge` on `<id>.p`, plus label and meta on the stub |
| `openEnvelope` | reader | `canOpen` (`not-open-yet`), I am not the author (`not-yours`); second call is a no-op returning the first answer | `tellSender` true → `merge` `<id>` `{ openedAt: now() }`. False → `set` `<id>.o` `{ openedAt: now() }` with `{ private: true }`. Both plain, so opening works offline |
| `tellSenderNow` | reader | opened privately | `merge` `<id>` `{ openedAt: <stamp time> }` |
| `unsendEnvelope` | author | — | `merge` `<id>` `{ body: null, deletedAt: now() }` and `del` `<id>.p` if present; returns which case it was, judged by the shared `openedAt` |

Default for the "let them know" switch: **off** for `reader-choice` (opening "you can't sleep" discloses
something; the reader decides), **on** for every other rule. A private open is undetectable by design: an author
who edits or unsends after it changes or removes a letter the reader has already read. That is accepted
("delete means delete").

**`describeRule` output**

| Rule | Reader, closed | Reader, openable | Author |
|---|---|---|---|
| `at` | "Opens {day}" · within 7 days "Opens in {n} days" · tomorrow "Opens tomorrow" · within 24 h "Opens at {clock}" | "Ready to open" | "Opens {day}" / "Delivered" |
| `on-day` | same day wording as `at`, never a clock time | "Ready to open" | same |
| `reader-choice` | — | "Open when {label}" | "For when {label}" |
| `after` | "Opens after {ref.title}" | "Ready to open" | "Opens after {ref.title}" / "Delivered" |
| `author` | "{authorName} will hand this over" | "Ready to open" | "Yours to hand over" / "Handed over" |

### 4.4 Blind match

Per member and deck the kit keeps a **shared yes doc** (courtesy) and a **private doc** for noes, laters and
match acknowledgements (strict). One **shared matches doc** per deck latches matches.

- `vote(id, 'yes')`: add `id` to my yes map, remove it from my no and later maps.
  `vote(id, 'no')` / `'later'`: the mirror image. `unvote(id)`: remove from all three. Each is one plain batch.
- An option is in at most one of my three maps. Ids not in `optionIds`, and ids already matched, are ignored.
- **Match** = the id is in both yes maps. Whenever the hook observes a match that is not yet latched it merges
  `{ at: { [id]: now() } }` into the matches doc. **A latched match stands**, even if a yes is retracted a
  moment later; this keeps notification and reward keys stable.
- `matches` = every latched id (including ids no longer in `optionIds`), `matchedAt` descending, ties by id.
- `queue` = undecided options in `optionIds` order, followed by my laters ordered by when I set them (oldest
  first). Voting `later` again moves a card to the back. `mineLeft = queue.length`.
- `newMatches` = latched ids missing from my private `seen` map. `ackMatches` adds them.
- `done` = `optionIds.length > 0 && queue.length === 0`. With `shareDone`, the hook keeps `doneAt` on my yes doc
  in step with `done` (set when it becomes true, removed when the deck grows or I unvote); `partnerDone` is
  whether the partner's yes doc has `doneAt`. Without `shareDone` nothing about completion is written or exposed.
- `resetMine()` empties my yes doc and private doc. Latched matches stay.
- What can be inferred, stated honestly: a match reveals that the partner said yes to that option, and with
  `shareDone` an unmatched option after `bothDone` reveals that at least one of you did not say yes. Nothing else.

**`overlapRank(a, b)`**: `a` and `b` are option ids, best first, possibly partial and of different lengths.

1. Drop repeats inside each list (keep the first). Let `n` = the number of distinct ids across both lists.
2. Points in a list: `n − index` (index from 0), or 0 if absent. `score` = points in `a` + points in `b`.
3. `mutual` = present in both. `a` and `b` in the result are 1-based ranks or null.
4. Sort by: mutual first; then `score` descending; then gap `|pointsA − pointsB|` ascending (the balanced
   choice beats one person's favourite that the other ranked last); then `id` ascending.
5. `overlapWinners` = every entry sharing the first entry's `mutual`, `score` and gap. Callers break a tie
   with a seeded random pick (Fair Pick's "let the tide decide"), never by list order.

Examples: `a = [X, Y, Z]`, `b = [Y, X, Z]` → X and Y both score 5 with gap 1: winners `[X, Y]`.
`a = [X, Y, Z]`, `b = [Z, Y, X]` → all score 4; gaps X 2, Y 0, Z 2: winner `[Y]`.
`a = [X, Y]`, `b = [Q, Y]` (n = 3) → Y is the only mutual (score 4): winner `[Y]`; X and Q follow at 3.
Empty inputs → `[]`; the result is identical for `overlapRank(b, a)` apart from the swapped rank fields.

### 4.5 SwipeStack

- Renders the top three cards of `cards`; card box is `min(100%, 340 px)` wide, aspect 3:4; cards behind are
  scaled 0.94 and 0.88 and offset 8 px and 16 px down. Only the top card is interactive (`touch-action: none`).
- Drag: the card follows the finger, rotating `dx / 18` degrees (clamped ±12°). A stamp fades in with opacity
  `min(1, |dx| / 96)`: right = yes (heart, `good` token), left = no (cross, `ink-3`), up = later (hourglass, `warn`).
- Release commits **yes** when `dx ≥ 96 px`, or `dx ≥ 24 px` with horizontal velocity ≥ 0.5 px/ms; **no** is the
  mirror; **later** when `dy ≤ −110 px` and `|dx| < 60 px` (only if `allowLater`). Otherwise it springs back.
- Commit: the card flies off in 220 ms, the next scales up, `onVote(card, vote)` fires once, then `onEmpty`
  when the last card leaves.
- Three real buttons sit under the stack in the thumb zone, 56 px round: no (left), later (centre, smaller,
  48 px), yes (right). They do exactly what the swipes do. Undo (if `onUndo`) is a text button above them and
  restores the most recently voted card to the top; one level only.
- Keyboard: Arrow Right / Left / Up vote; Backspace undoes.
- Empty: `emptyState`, or the default "That's the whole pile. Nice work." with an otter.

### 4.6 ResponseTray

Layout, top to bottom: a row of **ask-more** chips; a row of three **reply** buttons; a text button
"In my own words". Renders nothing when `by` is me.

- Ask-more chips: `askMore` trimmed to three. If none are given, three from the kit's generic list (6.2),
  chosen with `rng(refKey(target) + me)` from `@/core/gamekit` so they are stable for that reader and target.
- Replies: one line each for **understand**, **validate** and **care**, in that order. Each kind has a bank of
  variants (6.2); the shown variant is chosen with the same seeded generator. A small shuffle button
  ("other words") advances all three to their next variants.
- Tapping a chip or a reply posts that exact line as a comment from me into the target's thread, using
  `us-common-kit`'s programmatic post (11.4), then shows a 4-second toast "Sent · Undo". Undo deletes the comment.
- "In my own words" opens the common kit's `ThreadSheet` for the target.
- After a send the tray collapses to one line, "You replied", next to a `ThreadButton`. The collapsed state is
  remembered per target in `useMySetting('us-seal-kit.replied')` (5.6). Tapping "Say more" expands it again.
- A reply is always a full sentence. The tray has no heart, no thumbs-up and no emoji-only option.
- `quiet`: uses the quiet variant banks, no sound, no haptics. The tray never grants rewards, never posts to
  the feed and never calls `moment()` (threads are reward-silent across the domain).

### 4.7 Talk-later

- `saveForLater(target, text, where)`: `text` is a one-line summary supplied by the feature (the prompt or
  title, **never** a sealed body), trimmed to 140 characters. If an open item with the same `refKey(target)` and
  `where` already exists, nothing is written and the button toasts "Already saved."
- The list is shared: both partners see every item, who saved it, and can mark it talked, move it or remove it.
- `useTalkLater(where?)` returns open items oldest first. With `includeDone`, items marked talked in the last
  30 days follow, newest first. Older done items are never returned. Removal is a soft delete.
- `SaveForLaterButton`: with `where` set, one tap saves. Without it, a two-option menu: "For in person" and
  "For our Raft Check" (the second is hidden while `canHandoff('us-raft-check')` is false, in which case one tap
  saves for in person). Toasts: "Saved for in person." / "Saved for your next Raft Check."
- `TalkLaterSheet`: a bottom sheet with two segments (In person, Raft Check), each row showing the text, a
  `RefChip` to the source, the saver's avatar, a "Talked about it" checkbox and an overflow menu (Move, Remove).
  A collapsed "Talked about" group holds the last 30 days. Empty state: "Nothing saved. When something deserves
  a real conversation, park it here."
- No notification, no reward, no feed line, no count badge that grows.

---

## 5. Data model

### 5.1 Conventions

- The kit owns two collections: `us-seal-kit.talkLater` and `us-seal-kit.done`. Sealed content lives in the
  **calling feature's** collection, which the feature passes in. A collection handed to the kit holds exactly
  one mechanism (pairs, or envelopes, or blind-match decks) and is written only through the kit.
- Id limits (the platform allows 80 characters of `[A-Za-z0-9._-]`): `pairId` and `deckId` are 1–40 characters
  of `[A-Za-z0-9_-]` (no dots) starting with a letter or digit; option ids and draft keys follow the same rule;
  member ids are assumed ≤ 32. Violations throw `SealError('bad-id')`.
- Every kit document carries `v: 1` and a `kind`. Courtesy-sealed documents carry `sealed: true`.
- Timestamps are `now()` from `@/core/sdk`. `Date.now()` is never used.

### 5.2 Sealed pair (in the feature's collection)

```ts
// id `${pairId}.p.${memberId}`: shared, courtesy-sealed. One per member per pair.
interface PairPartDoc<T> {
  v: 1; kind: 'part'; sealed: true; pairId: string; by: MemberId;
  body?: T;                                   // absent after removeMine()
  teaser?: string;                            // one word, ≤ 24 chars, visible before the reveal
  sealedAt: number; editedAt?: number;
  terms: { rule: { type: 'both-in' } | { type: 'at'; when: number }; lapseHours: number | null };
  releasedAt?: number;                        // sendMineNow()
  removedAt?: number;
}

// id `${pairId}.g`: shared. The compare-and-set gate; nothing reads its content.
interface PairGateDoc { v: 1; kind: 'gate'; pairId: string; touch: Record<MemberId, number> }

// id `${pairId}.s.${memberId}`: PRIVATE ({ private: true }). My slip: draft and my own seen stamp.
interface PairSlipDoc<T> { v: 1; kind: 'slip'; pairId: string; draft?: T; draftAt?: number; seenAt?: number }
```

Private: the slip (so there are no read receipts, even in the data). Compare-and-set: `editBeforeReveal` and
`unsend`, on the part and the gate together in one `db.batch`. Everything else is plain.
`usePrivateDraft(collection, key)` stores `{ v: 1, kind: 'draft', draft, draftAt }` privately at id
`_draft.${key}.${memberId}`. The leading underscore cannot collide with a pair or deck id.

### 5.3 Envelope (in the feature's collection)

```ts
// id = newId(): shared. Courtesy: has the body from creation. Strict: a body-less stub (if announced) until released.
interface EnvelopeDoc<T> {
  v: 1; kind: 'envelope'; sealed: true;
  from: MemberId; to: MemberId | 'partner';
  label: string; rule: RevealRule; strength: SealStrength;
  body?: T; meta?: Record<string, Json>;
  hideUntilOpenable?: boolean;
  createdAt: number; editedAt?: number;
  releasedAt?: number;                        // strict only
  openedAt?: number;                          // present only if the reader chose to tell the sender
  deletedAt?: number;
}
// id `${id}.p`: PRIVATE to the author. The strict envelope before release (same shape, always with body).
// id `${id}.o`: PRIVATE to the reader. { v: 1; kind: 'open-stamp'; envelopeId: string; openedAt: number }
```

Compare-and-set: `editEnvelope` on a shared envelope. Everything else is plain.

### 5.4 Blind match (in the feature's collection)

```ts
// id `${deckId}.y.${memberId}`: shared, courtesy.
interface MatchYesDoc { v: 1; kind: 'yes'; sealed: true; deckId: string; by: MemberId;
  yes: Record<string, number>;                // optionId → voted at
  doneAt?: number }                           // only with shareDone
// id `${deckId}.n.${memberId}`: PRIVATE. The partner's phone never receives this.
interface MatchPrivateDoc { v: 1; kind: 'mine'; deckId: string;
  no: Record<string, number>; later: Record<string, number>; seen: Record<string, number> }
// id `${deckId}.m`: shared.
interface MatchLatchDoc { v: 1; kind: 'matches'; deckId: string; at: Record<string, number> }
```

All writes are plain merges of single map keys (a key set to `null` removes it), so one person's two devices
never overwrite each other's votes. A deck supports up to 800 options (about 25 KB per doc).

### 5.5 Kit collections

```ts
// us-seal-kit.talkLater, id = newId(): shared.
interface TalkLaterDoc { v: 1; target: UsRef; key: string;      // key = refKey(target), for de-duplication
  text: string; by: MemberId; where: TalkWhere; at: number;
  doneAt?: number; doneBy?: MemberId; deletedAt?: number }

// us-seal-kit.done, id = safeKey(refKey(ref)): shared. Write-once.
interface DoneDoc { v: 1; ref: UsRef; doneAt: number; by: MemberId }
```

`safeKey(s)`: `s` itself when it matches `[A-Za-z0-9._-]{1,60}`, otherwise `'h_' +` the 53-bit cyrb53 hash of
`s` in base 36. `markDone` writes with `ifRev: 0` when online and falls back to a plain `set` only if no
marker is cached (a duplicate marker is harmless: the earlier `doneAt` is kept on read).

### 5.6 Settings and channels

- `useMySetting('us-seal-kit.replied', {})`: `Record<shortHash, number>` of targets I have replied to through
  the tray, pruned to the 150 most recent on every write.
- No realtime channel traffic and no presence state in v1.

---

## 6. Content needed

All copy is original, gender-neutral and short. Copy never uses the word "shell" (that word is reserved for
the currency); the art is a "clam". `{name}` is the partner's display name. The builder writes the full sets in
`copy.ts`; examples below set the tone.

### 6.1 Sealed-pair lines (`copy.ts`)

| Slot | Quantity | Examples |
|---|---|---|
| Waiting, mine sealed | 6, rotated by a seed of the pairId | "Saved for when they surface." · "Tucked in your clam. It'll keep." · "Yours is safe. No rush on theirs." · "Sealed and bobbing. It opens when theirs lands." |
| Theirs sealed, mine not | 4 | "{name} left something in theirs. Add yours and both open." · "There's one waiting on the other side. Whenever you like." |
| Both in | 3 | "Both in. Ready when you are." · "Two clams, one tap." |
| Sent ahead, reader's side | 3 | "{name} sent theirs ahead. Read it any time; no need to match it." |
| Letter after the lapse, reader's side | 3 | "The tide stayed out, so {name}'s drifted over as a letter." |
| Author's side after release or lapse | 3 | "Sent ahead." · "Yours has drifted over as a letter." |
| Lapse hint under a sealed part | 1 | "If theirs doesn't arrive, yours drifts over as a letter on {day}." |
| Removed | 2 | "{name} took theirs back." · "Removed for both of you." |
| Waiting on sync | 1 | "This opens as soon as you're back in range." |
| Quiet set (Raft Check) | one plain line per slot above | "Saved. It opens when both are in." |

Teaser placeholders (8, cycled in `TeaserField`): "soup" · "Lisbon" · "maybe" · "finally" · "blue" · "you" ·
"oops" · "Tuesday". Helper text: "One word they can see before it opens. Optional."

### 6.2 ResponseTray banks (`replies.ts`)

Three kinds × 8 standard variants and × 4 quiet variants, plus 12 generic ask-more questions. Rules: full
sentences; no advice, no fixing, no "but"; no ratings; quiet variants have no exclamation marks and no otter jokes.

| Kind | Standard examples | Quiet examples |
|---|---|---|
| Understand | "I get it." · "I think I see what you mean." · "Okay, I can picture that." · "Got it. Thank you for telling me." | "I hear you." · "I understand." |
| Validate | "That makes sense." · "Of course you'd feel that way." · "Anyone would, in your spot." · "That adds up to me." | "That makes sense to me." · "That's fair." |
| Care | "I'm with you." · "I'm here, whatever you need." · "On your side, always." · "Holding your paw on this one." | "I'm here." · "I'm with you on this." |

Generic ask-more (used only when the feature passes none): "Tell me more?" · "What made you think of that?" ·
"When did you first notice?" · "What would make that easier?" · "What's the best part of it?" ·
"Is there a story behind that?" · "What do you wish I knew about this?" · "How long has that been on your mind?"

### 6.3 Envelope and swipe lines

- Rule lines: the table in 4.3. Open sheet: title "{label}", switch "Let {name} know I opened this", button
  "Open" (bottle: "Pull the cork" · letter: "Break the seal" · capsule: "Lift the lid").
- After-rule prompt: "Did it happen?" → "Mark '{title}' as done and open this?" → "It happened".
- Sender's Sent box: "Sealed for {name}" · "Delivered" · "Opened {day}" · "Yours to hand over" · "Handed over".
- SwipeStack: button labels "Not this one" / "Later" / "Yes"; hint shown for the first three cards only:
  "Swipe, or use the buttons."; empty: "That's the whole pile. Nice work."

### 6.4 Art (drawn in code, SVG)

`Clam` (four states, tinted with the owner's colour, kelp-ribbon knot when sealed, a rolled note inside when
open; never a pearl, to avoid confusion with the Pearls currency); three envelope looks: **bottle** (glass
bottle on its side, cork, rolled note), **letter** (cream envelope, kelp-green wax seal with a paw print),
**capsule** (riveted brass tin with a small dial that shows days left for `at` and `on-day` rules); three swipe
stamps (heart, cross, hourglass).

### 6.5 Error copy (`sealErrorMessage`)

| Code | Message |
|---|---|
| `offline` | "You're out of range. That one needs a connection; your words are saved as a draft." |
| `already-open` | "Too late to change: it's already open on their side." |
| `nothing-sealed` | "There's nothing sealed here yet." |
| `removed` | "You took this one back, so it's closed." |
| `not-open-yet` | "Not yet. It opens when its moment comes." |
| `too-big` | "That's a bit too long to seal. Trim it a little?" |
| `busy` | "The tide's choppy. Try that once more." |
| others | "That didn't work. Nothing was lost." |

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**The kit itself grants nothing, notifies nobody, posts nothing and records no stats.** It gives features clean
events and stable keys; features call `moment()` from `us-common-kit` (never the rewards service directly).

| Kit event | How the feature sees it | Recommended feature action |
|---|---|---|
| I sealed my part | `seal()` resolved | `moment('<x>.answered')`; a gift-class notification "{me} left an answer in the clam" with key `<collection>:<pairId>:<me>` |
| I unsent my part | `unsend()` resolved | `notify.clear` on that same key |
| Both parts are in | `state.status` is `both` or `revealed`, and `state.waiting` is undefined | The together moment, with idempotency key `<collection>:<pairId>` (or an `about` ref per pair) so it pays once per Raft whichever phone sees it first. **Do not hang it on `onRevealed` alone**: a person who already read the other part as a letter goes straight to `revealed` and never gets a ceremony. Same-local-day checks use `state.mine.sealedAt` and `state.theirs.sealedAt` |
| The pair opened for me | `onRevealed` (once per person, only when the ceremony plays) | Screen effects; mark anything "seen" |
| I sent mine now, or mine lapsed | `sendMineNow()` resolved; `state.mine.openToPartner === 'lapsed'` | Gift notification "{me} sent theirs ahead". No reward for a lapse |
| Envelope sealed | `sealEnvelope()` resolved | `moment('bottle.sent')`; a gift notification, unless `hideUntilOpenable` or an unannounced strict envelope (then send nothing until it can be seen) |
| Envelope opened | `onOpened({ told })` | **Only when `told` is true**: `moment('bottle.opened')` and anything else the sender could see. A private open triggers nothing visible to the sender |
| New match | `newMatches` non-empty | `celebrate('hearts')`, a gift notification keyed `<collection>:<deckId>:<optionId>`, the feature's moment |
| Tray reply, talk-later save | — | Nothing. Threads and talk-later are reward-silent |

Feed lines name the act and never the content: a teaser, label, answer or vote never appears in a notification
body or feed line. Nothing strict-sealed produces a notification before its author reveals it.

Stats: none tracked by the kit. Features keep their own cumulative counters.

---

## 8. Juice and delight

All sound and haptics go through `@/core/fx`; `quiet` and the device preferences switch them off.

| Moment | Animation | Sound | Haptics |
|---|---|---|---|
| Seal my part | Lid closes with a 6° overshoot (280 ms spring); the kelp ribbon draws itself across (stroke animation, 200 ms) | `place` | `light` |
| Mine-only idle | My clam breathes (scale 1 → 1.02, 3.2 s loop). The partner's dim clam bobs 2 px | — | — |
| Theirs arrives while I watch | Their clam drops in from 12 px above and closes | `pop`, volume 0.5 | `tap` |
| Reveal ceremony ("Open together") | 0–250 ms both clams wobble ±3° twice. 250–850 ms both lids swing open together to −58° (spring, stiffness 180, damping 16) and the ribbons fall away. 600–1000 ms two rolled notes rise 16 px and unroll into the body cards, mine first, theirs 80 ms later | `pop` at 250 ms; then one note per partner: `sfx.tone(523.25, 0.18)` at 400 ms and `sfx.tone(783.99, 0.22)` at 490 ms | `light` at 0 ms, `success` at 400 ms |
| Letter (released or lapsed) | Their clam sits ajar with a note corner peeking; tap → the note slides out (300 ms) | `flip` | `light` |
| Envelope open: bottle | Cork wiggles, pops out on an arc, note unrolls | `pop`, then `splash` at 0.4 volume | `medium` |
| Envelope open: letter | Wax seal cracks in two, flap lifts | `flip` | `light` |
| Envelope open: capsule | Dial spins to zero, lid lifts, a soft glow | `slide`, then `success` | `medium` |
| Envelope idle | Bottle bobs (±3 px, ±2°, 3 s). Openable cards glow and wiggle once every 4 s | — | — |
| Swipe commit | Card flies off, next card scales up | yes `pop` (pitch 1.2) · no `slide` · later `whoosh` | `tap` |
| Tray reply sent | The chosen button fills and shows a tick | `tap` | `light` |

`markSeen()` is called at 250 ms of the ceremony (when the lids start moving) and `onRevealed` at 1000 ms, or on
unmount if the ceremony had started. The `revealed` state afterwards is static: open clams, no sound.

Otter cameos: each clam has its owner's `OtterAvatar` (28 px) perched on the rim; in `mine-only` the partner's
otter is drawn dozing on their dim clam; in the ceremony both otters lean in to look. In `OpenEnvelopeSheet`
the sender's otter waves from the corner of the letter. No confetti, no currency bursts: reveals are intimate,
and rewards are the feature's business.

---

## 9. Accessibility and settings

- Every state of `SealedPairView` has a text equivalent in a polite live region, for example "Your answer is
  sealed. Sam has not added theirs yet." or "Both answers are in. Open together." The clams are decorative
  (`aria-hidden`) beside that text; all actions are real buttons ≥ 44 px.
- Reduced motion (`useReducedMotion()`): no wobble, spring, bob or fly-off; reveals and card changes are a
  200 ms crossfade. Sounds and haptics still follow their own preferences.
- `SwipeStack`: fully usable with the three buttons alone; the stack is a `role="group"` labelled "Card 3 of
  12: {describe(card)}"; after each vote a live region says "Yes to {name}. Next: {name}." Drag is never required.
- `EnvelopeCard` is a single button whose label is composed from the look, sender, label and rule line:
  "Bottle from Sam: For a grey Tuesday. Open when the day went sideways."
- Colour is never the only signal: sealed = ribbon + the word "Sealed"; openable = glow + "Open" button; partner
  ownership = avatar and name beside the partner colour.
- Text scales to 200%: the two clams stack vertically when the row would overflow; body cards are always stacked.
- Works at 360 px with no horizontal scroll; semantic tokens only; both themes.
- `ResponseTray`: `role="group"` labelled "Reply to {name}"; chips are buttons; the shuffle button is labelled
  "Other words".
- Settings: the kit has no settings screen. It honours device preferences (sound, haptics, reduced motion) and
  exposes behaviour through props (`quiet`, `allowSendNow`, `allowLater`, `shareDone`, `lapseHours`).

---

## 10. Acceptance checklist

1. `index.ts` exports every name in section 3; a feature importing only `@/kits/us-seal-kit` type-checks.
2. `node scripts/check.mjs us-seal-kit` is clean and every unit suite in 11.3 passes.
3. **Two-phone pair:** A seals with teaser "soup". Within about a second B sees A's sealed clam with "soup" and
   no body anywhere in the UI. B seals; both phones show "Open together"; each plays the ceremony once and
   then shows both bodies. Reloading either phone shows the `revealed` state with no replay.
4. **Unsend:** A seals, then unsends; B's phone returns to the empty state with no trace, and A's text is back
   in A's draft. With B's seal landing first, A's unsend fails with the `already-open` message.
5. **Edit:** A edits a sealed part before B answers; B's reveal shows the edited text. After the reveal, Edit
   and Unsend are gone and "Delete for both" works, leaving "took theirs back" on B's phone.
6. **Send mine now:** A sends ahead; B can read A's part without answering; B then answers and A gets the
   ceremony while B goes straight to `revealed`.
7. **Lapse:** with `lapseHours: 1` and a mocked clock, A is locked from 59 minutes; at 60 minutes a synced B can
   read the letter; an offline B sees the "back in range" line instead.
8. **Offline:** with A offline, `seal`, `saveDraft`, `sendMineNow`, votes, `openEnvelope` and `saveForLater`
   all succeed locally and sync on reconnect; `unsend` and `editBeforeReveal` fail with the `offline` message.
9. A draft written on one device never appears on the partner's phone and survives a reload.
10. **Two-phone envelope:** A seals `{ type: 'at', when: now + 60 s }`. B sees the label and "Opens at…" but no
    body. After 60 s (without a reload) B's card becomes openable. Moving B's device clock forward before
    then does not open it.
11. B opens with "let them know" off: A still sees "Delivered"; B's Opened box has it. B taps "Tell them now":
    A sees "Opened {day}". For `reader-choice` the switch defaults to off, for other rules to on.
12. A strict envelope with `announce: false` is invisible on B's phone until A calls `releaseEnvelope`; with
    `announce: true` B sees a body-less card reading "{A} will hand this over".
13. An `after` envelope opens once `markDone(ref)` is called by either phone, including through the reader's
    "Did it happen?" confirm.
14. **Two-phone blind match:** A says yes to X and no to Y; B says yes to Y and then yes to X. Only X appears in
    `matches` on both phones; neither UI ever shows the other's count, noes or laters; A's private doc is
    absent from B's local cache. A retracting yes to X afterwards leaves the match in place.
15. `SwipeStack` can be completed using only the buttons, only swipes, or only the keyboard; with reduced
    motion on nothing flies or rotates; Undo restores exactly the last card.
16. `overlapRank` reproduces the three worked examples in 4.4 and is symmetric.
17. `ResponseTray` renders nothing for my own disclosure; one tap on a reply puts that sentence in the
    target's thread on both phones; Undo within 4 s removes it; no reward or feed line appears.
18. `SaveForLaterButton` adds one item to the shared list on both phones; saving the same target twice adds
    nothing; "Talked about it" hides it for both and it stays under "Talked about" for 30 days.
19. Before the partner has joined, sealing a part and an envelope both work and appear correctly once they join.
20. No kit code calls `rewards`, `notify`, `activity` or `stats`; nothing is written outside the collection the
    feature passed in, `us-seal-kit.talkLater`, `us-seal-kit.done` and the `us-seal-kit.replied` setting.

---

## 11. Build notes

### 11.1 Size

M at the upper edge: about 1,500 lines of code excluding tests and copy. If time runs short, cut in this order
and record each cut in the README: capsule look (fall back to letter) → `TalkLaterSheet` (features can list
with `useTalkLater`) → `editEnvelope` → `shareDone` → keyboard support in `SwipeStack`. Never cut: the gate
logic, the sync rule, the private docs, the reduced-motion paths.

### 11.2 Suggested files (`src/kits/us-seal-kit/`)

| File | Contents | ≈ lines |
|---|---|---|
| `index.ts` | Public exports only. Written first | 60 |
| `types.ts`, `errors.ts`, `ids.ts` | Types, `SealError`, id builders and validators, `safeKey`, cyrb53 | 140 |
| `pair-logic.ts` | `derivePair`, `planSeal / planEdit / planUnsend / planRelease / planRemove` (pure: snapshot in, `BatchOp[]` or `SealError` out) | 200 |
| `use-pair.ts` | Per-collection index store, `useSealedPair`, `useSealedPairs`, `usePrivateDraft`, the boundary timer, the sync flag | 190 |
| `PairView.tsx`, `Clam.tsx`, `TeaserField.tsx` | View, ceremony timeline, art | 260 |
| `envelope-logic.ts` | `canOpen`, `describeRule`, viewer state, box filters and sort (pure) | 130 |
| `use-envelopes.ts` | Hooks and actions, done markers | 170 |
| `EnvelopeCard.tsx`, `OpenEnvelopeSheet.tsx`, `looks.tsx` | Card, sheet, three looks | 260 |
| `match-logic.ts` | Queue, matches, done, `overlapRank`, `overlapWinners` (pure) | 110 |
| `use-blind-match.ts`, `SwipeStack.tsx` | Hook with latching; stack | 280 |
| `ResponseTray.tsx`, `replies.ts` | Tray and banks | 170 |
| `talk-later.ts`, `TalkLater.tsx` | Functions, hook, button, sheet | 180 |
| `copy.ts` | Sections 6.1, 6.3, 6.5 | 90 |
| `README.md`, `*.test.ts`, `e2e.play.mjs`, `playground.tsx` | Docs, tests, two-phone script and its harness | — |

Implementation notes:

- Build one memoised index per collection (`Map<pairId, { parts, gate, slip }>`, rebuilt on `db.subscribe`) and
  share it across hook instances, so a history screen with 400 pairs does not refilter the collection per row.
- Pure logic never reads the clock: `now`, `today` and `synced` are passed in.
- `SealedPairView` takes state and actions as props and holds only ceremony state, so it can be rendered in
  tests and playgrounds without a database.
- A kit has no route. `playground.tsx` is a small unexported screen that mounts each component against a
  scratch collection for `e2e.play.mjs`; check how `scripts/play.mjs` hosts kit playgrounds once it lands. If it
  cannot, verify the two-phone items in section 10 through `us-tide-question` and `us-bottles` play scripts and
  note that in the README.

### 11.3 Pure-logic units that need unit tests

Use a 30-line in-memory fake of the batch semantics (ordered application, per-doc `rev`, `ifRev` conflicts) to
replay both server orders of each race.

- **`derivePair`**: every row of the readability, open-to-partner and status tables in 4.1; removed parts;
  `seenAt` on a lone letter then sealing mine gives `revealed`; `revealedAt` for each `via`; terms on the part
  override hook options.
- **Pair state machine**: simultaneous seals in both orders; unsend-versus-seal in both orders; edit-versus-seal;
  offline reader with a stale cached part; send-mine-now versus seal; double seal from two devices; the three-conflict
  `busy` path; seal after `removeMine` throws.
- **Lapse**: before, inside the 60 s guard band, at and after `lapsesAt`; `lapseHours: null`; lapse ignored for
  `at`; lapse not applied once the second part exists; unsynced reader.
- **`canOpen`**: each rule on both sides of its boundary; `on-day` with a late reader; `after` with and without
  a marker and without a `doneAt` function; `author` before and after release; deleted; `both-in` is false.
- **`describeRule`**: every cell of the table in 4.3, including the 24 h, tomorrow and 7-day wording.
- **Envelope boxes**: membership and order for inbox, sent and opened, including hidden-until-openable,
  unannounced strict, private open versus told open, and `to: 'partner'` resolution.
- **Match logic**: mutual-yes computation; a latched match survives retraction; queue order with laters and
  re-latered cards; `done` with and without laters; unknown and matched ids ignored; `newMatches` and acks.
- **`overlapRank` / `overlapWinners`**: the worked examples; full ties; partial lists of different lengths;
  repeats inside a list; mutual beats non-mutual; symmetry; empty input.
- **Ids**: `safeKey` stability and charset; `bad-id` on over-long or dotted ids.

Component tests (happy-dom) for: the tray rendering nothing for my own disclosure and posting the exact line;
`SwipeStack` button and keyboard paths; `SealedPairView` live-region text per state.

### 11.4 Dependencies, assumptions and risks

- **Thread posting comes from `us-common-kit`**, and both functions exist:
  `postComment(target: UsRef, c: { text?: string; sticker?: string }): Promise<string>` (the comment id, `''` when
  nothing was written) and `removeComment(id: string): Promise<void>`. The tray posts at once and Undo removes.
  Also used from that kit: `UsRef`, `refKey`, `RefChip`,
  `ThreadButton`, `ThreadSheet`, `canHandoff`.
- **Platform assumptions** ((1)–(3) are confirmed by `docs/api/sdk.md`; the fallbacks below are kept for reference): (1) a `db.batch` with no `ifRev` is optimistic and
  offline-safe like plain writes; (2) `del` and `merge` accept `ifRev` inside a batch; (3) `merge` with
  `{ private: true }` creates a private document and later merges keep it private; (4) a `set` on `<id>` and a
  `del` on `<id>.p` in one batch is allowed; (5) member ids fit in 32 characters of the id charset. If (1)
  fails, issue the same operations as individual plain writes with the gate touch first. If (2) fails, replace
  the batch with `db.update` on the gate followed by the part write, and treat a gate conflict the same way.
- The sync rule (4.1) deliberately does not rely on acknowledgement ordering: it reloads the collection after
  my part is confirmed before letting the reveal through.
- Courtesy seals are not a security boundary; say so in the README, and never log or export sealed bodies from
  kit code.
- Time rules are judged on the reader's phone, so they open the next time that phone is open after the moment
  passes. There is no server cron; features that want a notification at opening time raise it on next open.
- `on-day` depends on the reader's device time zone; travelling can shift an opening by up to a day. Accepted.
- Clock skew between two phones is covered by the 60-second guard band; a phone that has never reached the
  server cannot open time-ruled content (it is not `synced`), except envelopes, which then trust the phone's time.
- Art is the main schedule risk. Draw `Clam` first (it is on the path of four priority-1 features), then the
  bottle, letter and capsule.

### 11.5 v1 versus later

**v1 (must-have):** sealed pair (`both-in` and `at`, draft, teaser, edit, unsend, send mine now, lapse,
delete for both, `SealedPairView`, `Clam`, `TeaserField`, `useSealedPairs`); envelope (all five rules, courtesy
and strict-by-author, announce and hide options, private open stamp, edit, unsend, done markers,
`EnvelopeCard` with three looks, `OpenEnvelopeSheet`); blind match with latching, `shareDone`, `SwipeStack`,
`overlapRank`, `overlapWinners`; `ResponseTray`; talk-later with button and sheet; all tests in 11.3.

**Later:**

- **Strict upgrade path.** A `strength: 'strict'` option for pairs backed by the platform's `sealed` write
  option (seal key = `pairId`), where the server reveals both parts at once; send-mine-now becomes `db.reveal`,
  and lapse then needs the author's phone, so the UI must say so. Timed strict envelopes that the author's
  phone releases automatically when it is next open. No feature code changes: only `strength` and kit internals.
- Extra reveal animations and looks (a lantern, a treasure tin, seasonal clams); a synced ceremony where both
  phones open at the same instant over a realtime channel when both are on the screen.
- `after` rules wired by more modules calling `markDone` (Calendar events, completed dates, finished Shelf
  items, a landed shopping run), so the reader's "Did it happen?" confirm becomes the exception.
- Author opt-out from the lapse per part ("keep mine sealed until theirs is in"); `on-day` rules for pairs.
- Envelopes addressed to oneself or to both; photo bodies with blurred previews.
- "Unmatch" and per-option notes in blind match; a kit-provided match celebration overlay.
- Learning which reply variants a person actually uses and offering those first.

### 11.6 Changes after the review

- 3.6 and 7: the together moment fires when both parts are in, not from `onRevealed`; `onRevealed` is for effects.
  Examples pass `key` and `quiet` where the moments table needs them. No kit API changed.
- 11.4: `postComment` resolves the id as a string; `removeComment` exists, so the paste-to-send fallback is gone.
