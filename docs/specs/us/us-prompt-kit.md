# `us-prompt-kit` — Prompt Kit

Kind: kit · Size: L · Priority: 1 · Domain kits: none
Folder: `src/kits/us-prompt-kit/` · Imports: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/services`, `motion`, `lucide-react`
Used by: `us-tide-question`, `us-decks`, `us-raft-check`, `us-memories`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. This spec finalises the sketch in `_overview.md` section 4.4;
where the two differ, section 11.6 lists the change and the reason.

---

## 1. Summary and fantasy

The Prompt Kit is the deck of cards behind every question Otter Half asks a couple: what the cards say, how deep
they are allowed to go, which topics are on the table, and which card comes up next. It makes the app a
neutral third voice ("the tide brought this one"), so neither partner has to be the one who raises a subject, and
it makes consent structural: questions only go as deep as the shallower of two private dials, sensitive topics
need two switches, and anyone can quietly swap a card without a trace of who did it. Content renews itself:
the couple's own hand-written questions join the rotation, and old light answers come back as "still true?".

---

## 2. Modes and two-player model

The kit has no screens and no route. It gives features data, a dealer and components. Its two-player model:

| Concern | Model | What each partner sees |
|---|---|---|
| Depth dial | One shared doc per partner; effective depth = the lower dial | My own stop, and "together you're at Wade". Never the partner's stop, never "Sam set this" |
| Topic switches | One shared doc per partner; a topic is on only when both are on | My own switch, and whether the topic is open for the two of us. Never the partner's switch |
| Private mute | Strict private doc per partner | Only my own mutes. The partner sees nothing at all, ever |
| A deal (one card or a session) | Materialised in synced docs so both phones show the same cards, built only from plain offline-safe writes and resolved by one pure function | The same card on both phones within about a second |
| Swap | A small swap doc; either partner; no author field | The card flips to a new one on both phones. No "skipped" state, no counter, no name |
| "Not for us" | A retire doc keyed by prompt id; no author field | The prompt never returns. A shared "Not for us" list lets either partner bring one back |
| Couple-written prompts | Shared docs; text is shown only to its author until the card is dealt | Mine: full list. Theirs: "3 questions from Sam are waiting in the tide" |
| Dive | A per-session pact: both partners opt in for that one session | "Tonight's depth: Dive" only if both tapped; otherwise just the normal depth, with no hint of who did not |

**When the partner is away or offline.** Nothing in the kit waits for the partner or for the network.

- Dial, switches and mutes change instantly from the local cache; the effective values use the partner's last
  synced state.
- A deal can be created, swapped and answered offline. All deal writes are plain `db.set` on unique ids, so they
  queue and merge; the resolver (section 4.9) makes both phones converge without compare-and-set.
- Writing questions for later is the solo activity: they wait in the queue as gifts.
- Not paired yet (`usePartner() === null`): effective depth is my dial, a topic is on when my switch is on,
  deals work for one, and couple-written prompts can only be addressed to "both".

**Realtime.** None of its own. Synced documents are fast enough for a card flip (about a second); features that
run live two-phone sessions own their own channel or room. The kit sends no channel messages and sets no presence.

---

## 3. Public API

Everything below is exported from `src/kits/us-prompt-kit/index.ts`. Write the type surface first (`types.ts`
and the exported signatures) so the four dependent features can compile against it while the implementation is
filled in. Nothing may remain stubbed in the finished kit.

### 3.1 Types

```ts
export type MemberId = string;                       // = Member['id'] from @/core/sdk
export type LocalDay = string;                       // 'YYYY-MM-DD', from day.today()
export type PromptWho = MemberId | 'both';           // structurally the same as us-common-kit's Who

export type Depth = 1 | 2 | 3 | 4;                   // Splash, Wade, Swim, Dive
export type DialDepth = 1 | 2 | 3;                   // a dial never points at Dive
export type AnswerForm = 'text' | 'pick-one' | 'pick-many' | 'this-or-that' | 'slider' | 'emoji' | 'finish' | 'photo';
export type TopicTag = 'family' | 'money' | 'kids' | 'faith' | 'health' | 'intimacy' | 'work' | 'future' | 'home';
export type PackKind = 'daily' | 'deck' | 'check-in' | 'memory';
export type Setting = 'any' | 'apart' | 'same-room';

export interface Prompt {
  id: string;                    // '<pack prefix>-<3 digits>', e.g. 'ds-017'; custom: 'cu.<docId>'
  text: string;                  // may contain the tokens {partner}, {me}, {memory}
  why?: string;                  // one hedged line; required when depth >= 3
  depth: Depth;
  form: AnswerForm;
  options?: string[];            // pick-one 3-5, pick-many 4-8, this-or-that exactly 2, emoji 6-12 (optional palette)
  slider?: { left: string; right: string };
  topics: TopicTag[];            // 0-2 tags
  pack: string;                  // pack id; 'custom' for couple-written
  secs: number;                  // estimated seconds for one person to answer
  apartOk: boolean; sameRoomOk: boolean;
  askMore: string[];             // 2-3 follow-up chips for the reader
  guessable?: boolean;           // partner may predict first; only pick-one, this-or-that, slider
  echoable?: boolean;            // may resurface as "still true?"; only depth <= 2
  closer?: boolean;              // works as a surfacing card: light or appreciative, depth <= 2, secs <= 60
}

export interface Pack {
  id: string; kind: PackKind; title: string; blurb: string; emoji: string;
  depths: [Depth, Depth];        // lowest and highest depth in the pack
  count: number; needs?: TopicTag;   // every prompt in a `needs` pack carries that tag
}

export const DEPTHS: Record<Depth, { key: 'splash' | 'wade' | 'swim' | 'dive'; label: string; blurb: string }>;
export const TOPICS: Record<TopicTag, { label: string; emoji: string; blurb: string; sensitive: boolean }>;
export const FORMS_V1: AnswerForm[];                 // every form except 'photo'

export type AnswerValue =
  | { form: 'text'; text: string }
  | { form: 'finish'; text: string }                        // the completion only; the stem is prompt.text
  | { form: 'pick-one'; pick: number; note?: string }        // index into options
  | { form: 'pick-many'; picks: number[]; note?: string }    // 1-3 indexes, ascending
  | { form: 'this-or-that'; pick: 0 | 1; note?: string }
  | { form: 'slider'; at: number; note?: string }            // integer 0-100
  | { form: 'emoji'; emoji: string[]; note?: string }        // 1-3 emoji
  | { form: 'echo'; still: 'yes' | 'mostly' | 'changed'; note?: string }
  | { form: 'photo'; blob: string; caption?: string };       // reserved; not produced in v1
```

### 3.2 Content

```ts
export function listPacks(kind?: PackKind): Pack[];           // sync; the pack index is always loaded (about 3 KB)
export function prepare(what: PackKind | PackKind[] | string[]): Promise<void>;
//   loads the content chunks (by kind or pack ids) and the kit's small collections. Idempotent, cached.
export function useReady(what: PackKind | PackKind[] | string[]): boolean;   // hook form of prepare()
export function getPrompt(id: string): Prompt | undefined;    // sync; undefined if its chunk is not loaded
export function loadPrompt(id: string): Promise<Prompt | undefined>;   // loads the right chunk by id prefix
export function renderText(text: string, vars: { me: string; partner: string; memory?: string }): string;
export function packAvailability(pack: Pack): { open: boolean; reason?: 'topic' | 'depth'; playable: number };
//   playable = prompts in the pack that pass eligibility right now (section 4.4), fresh or not
export function isHeavy(p: Pick<Prompt, 'depth'>): boolean;   // depth >= 3: no rewards, feed, keepsakes or echoes
export function listPrompts(packId: string): readonly Prompt[];       // every card of a pack; [] until it is loaded
```

### 3.3 Consent

```ts
export function useDepthDial(): {
  mine: DialDepth; setMine(d: DialDepth): void;
  effective: DialDepth;                          // min(mine, partner's); never exposes the partner's value
};
export function useTopicSwitches(): {
  isOn(tag: TopicTag): boolean;                  // on for both of us (or just me when not yet paired)
  mine(tag: TopicTag): boolean; setMine(tag: TopicTag, on: boolean): void;
  isMuted(tag: TopicTag): boolean;               // my private mute
  muteQuietly(tag: TopicTag, on: boolean): void; // strict private; never announced, never synced to the partner
};
export function useDivePact(slot: string | null, mode: 'two-phones' | 'one-phone'): {
  mine: boolean; setMine(on: boolean): void;     // two-phones: my own opt-in for this slot only
  confirmBoth(): void;                           // one-phone: called after both hold-to-confirm buttons completed
  agreed: boolean;                               // true only when both opted in; the only thing UI may show
  clear(): void;                                 // withdraw mine (before the session is dealt)
};
export function allowedForMe(p: Prompt, o?: { cap?: Depth }): boolean;
//   every topic on for us, none muted by me, not retired, depth <= (o.cap ?? effective). Sync, from cache.
```

### 3.4 Dealing

```ts
export interface DealOptions {
  seed: string;                                  // `${spaceId}:${raftDay}` for a daily card, or a session id
  kind?: PackKind; packs?: string[];             // one of the two is required
  maxDepth: Depth;                               // the feature's ceiling; consent can only lower it
  setting?: Setting;                             // default 'any'. `apart: true` is accepted as an alias for 'apart'
  apart?: boolean;
  forms?: AnswerForm[];                          // default FORMS_V1
  exclude?: string[];                            // prompt ids never to deal here
  vars?: { memory?: string };                    // unlocks prompts whose text uses {memory}
  avoidForm?: AnswerForm;                        // soft: prefer a different form (e.g. yesterday's)
  mix?: { custom?: boolean; echoFrom?: EchoSource[] };   // daily lanes, section 4.6; `custom` in sessions, 4.7
  markOnDeal?: boolean;                          // default true. false: a card counts as shown once markShown() says so
}
export interface SessionOptions extends DealOptions { minutes: 5 | 10 | 15 | 25; dive?: boolean }
export interface EchoSource { promptId: string; day: LocalDay; prompt?: Prompt }

export interface DealRef { scope: string; day: LocalDay; n?: string }
//   slot id = `${scope}.${day}` + (n ? `.${n}` : ''); [A-Za-z0-9._-], at most 44 characters.
//   Both phones must pass the same ref. `day` also picks the monthly shard.
export function slotOf(ref: DealRef): string;

export interface DealtCard {
  index: number;
  prompt: Prompt;                                // full snapshot: renders without content loaded, survives edits
  source: 'pack' | 'custom' | 'echo';
  role?: 'warm-up' | 'deeper' | 'surfacing';     // sessions only
  askedBy?: MemberId; askedFor?: PromptWho;      // custom
  echoOf?: { day: LocalDay };                    // echo: the day of the original answers
  vars?: { memory?: string };
  at: number;                                    // when this card became current
  held: boolean;                                 // an answer is sealed against it: no more swaps
  veiled: boolean;                               // this phone only: fails allowedForMe and cannot be swapped
  swapsLeft: number;                             // manual swaps left for this card (0-3); show the button only if > 0
}
export interface Deal {
  slot: string;
  status: 'loading' | 'idle' | 'ready' | 'empty';   // idle: nothing dealt yet and no options were given
  cards: DealtCard[];
  depth: Depth;                                  // "today's depth": the cap this deal was made with
  recycled: boolean;                             // the pool ran dry and old cards came back
  offline?: true;                                // only while 'loading': the cards could not be fetched yet
  swap(index: number): 'swapped' | 'held' | 'none-left';
  retire(index: number): void;                   // "not for us": never again, and swapped now if not held
  hold(index: number): void;                     // call when MY answer to this card is sealed or sent
  release(index: number): void;                  // call if I unsend before the reveal
  isCurrent(index: number, promptId: string): boolean;   // false => my answer is an orphan (section 4.9)
  surfaceFrom(index: number): void;              // swap every later card deeper than Wade for a light one
  unveil(index: number): void;                   // this phone only: show a veiled card anyway
  markShown(index: number): void;                // for deals with markOnDeal: false; safe to repeat, from either phone
}
export function useDeal(ref: DealRef | null, opts: DealOptions | SessionOptions | null): Deal;
//   opts === null: read-only (never creates a deal). Non-null: creates the deal if the slot has none.

// Local, unsynced dealing for solo screens (scout mode, "one more" buttons). Call prepare() first.
export function dealOne(opts: DealOptions): Prompt | null;
export function dealSession(opts: SessionOptions): Prompt[];
export function swap(current: Prompt, opts: DealOptions): Prompt | null;
export function markSeen(promptId: string, scope: string, kind?: 'shown' | 'passed'): void;
export function retire(promptId: string): void;
export function unretire(promptId: string): void;
export function useRetired(): { id: string; text: string }[];
```

### 3.5 Couple-written prompts and echoes

```ts
export interface CustomPrompt {
  id: string; text: string; by: MemberId; for: PromptWho; depth: DialDepth; topics: TopicTag[];
  createdAt: number; usedAt?: number; usedSlot?: string; passedAt?: number;
}
export function useCustomPrompts(): {
  mine: CustomPrompt[];                          // newest first, used and unused
  theirsWaiting: number;                         // unused ones the partner wrote; text is never exposed
  add(text: string, o: { for: PromptWho; depth: DialDepth; topics?: TopicTag[] }): Promise<string>;
  edit(id: string, patch: { text?: string; depth?: DialDepth; topics?: TopicTag[]; for?: PromptWho }): Promise<void>;
  remove(id: string): Promise<void>;             // edit and remove only while unused
};
export function suggestTopics(text: string): TopicTag[];      // keyword hints for the composer and the linter
export function pickEcho<T extends EchoSource>(answered: T[], today: LocalDay, seed: string): T | null;
```

### 3.6 Answers

```ts
export function emptyAnswer(p: Prompt, echo?: boolean): AnswerValue | undefined;
export function isComplete(p: Prompt, v: AnswerValue | undefined): boolean;
export function summarize(p: Prompt, v: AnswerValue): string;            // one plain line, at most 80 characters
export function compareGuess(p: Prompt, guess: AnswerValue, actual: AnswerValue): 'spot-on' | 'close' | 'surprise';
```

### 3.7 Components

```tsx
export function PromptCard(p: {
  prompt: Prompt | CustomPrompt | DealtCard;
  size?: 'full' | 'compact' | 'table';           // table: very large type for one phone on a table
  showWhy?: boolean | 'toggle';                  // default 'toggle': a "why this one?" disclosure
  onSwap?(): void;                               // shows the swap button (hidden when held or swapsLeft is 0)
  onRetire?(): void;                             // adds "Not for us" to the overflow menu (never for custom cards)
  onUnveil?(): void;                             // needed when the card may be veiled
  extraActions?: { label: string; icon?: React.ReactNode; onSelect(): void }[];   // e.g. "Save for in person"
}): JSX.Element;

export function AnswerInput(p: {
  prompt: Prompt; value: AnswerValue | undefined; onChange(v: AnswerValue | undefined): void;
  mode?: 'answer' | 'guess';                     // guess: "What will {partner} pick?", no note field
  echo?: boolean;                                // render the "still true?" input instead of the form
  autoFocus?: boolean; disabled?: boolean;
}): JSX.Element;

export function AnswerView(p: { prompt: Prompt; value: AnswerValue; by: MemberId; compact?: boolean }): JSX.Element;
export function AnswerPairView(p: { prompt: Prompt; mine?: AnswerValue; theirs?: AnswerValue }): JSX.Element;
//   choice forms: both otters' markers on one set of options or one slider; text forms: two stacked AnswerViews

export function DepthBadge(p: { depth: Depth; size?: 'sm' | 'md' }): JSX.Element;       // ripples plus label
export function DepthDial(p: { compact?: boolean }): JSX.Element;
export function TopicSwitches(p: { showMutes?: boolean }): JSX.Element;                 // default true
export function DivePact(p: { slot: string; mode: 'two-phones' | 'one-phone'; minutes: 5 | 10 | 15 | 25 }): JSX.Element;
export function PromptComposer(p: {
  host: { feature: string; link: string };       // for the gift notification
  onAdded?(id: string): void;
}): JSX.Element;
export function DealNotice(p: { deal: Pick<Deal, 'status' | 'offline'>; onTopics?(): void; onWrite?(): void }): JSX.Element | null;
//   what to show while there is no card: skeleton, "The tide's out", or "couldn't fetch". Null when ready or idle.
export function PromptSettings(p: { host: { feature: string; link: string } }): JSX.Element;
//   one scrollable panel: DepthDial, TopicSwitches, written-by-us queue with PromptComposer, "Not for us" list.
//   Features put it in a Sheet or on their own settings screen.
```

Component behaviour:

- **`PromptCard`**: a `Card` with a `DepthBadge` (one to four ripple marks plus the tier name, so colour is never
  the only signal), the prompt text in `font-display`, an "about a minute" chip from `secs` (under 20 s "a few
  seconds", under 45 s "half a minute", under 90 s "about a minute", otherwise "a few minutes"), and ribbons:
  custom "A question from {name}" (or "One you two wrote" when `for` is both and I am the author),
  echo "Still true? · you both answered on 14 March". Tokens are rendered per viewer with `renderText`
  (`{partner}` falls back to "your partner" when unpaired). The "why this one?" disclosure remembers its open
  state per person in `useMySetting('us-prompt-kit.showWhy', false)`.
  States: `veiled` shows no prompt text, only "This one touches something you've switched off. It's fine to
  leave it." with a quiet "Show me anyway" (`onUnveil`); `held` hides swap and shows nothing else different.
  When the prompt id changes the card flips (section 8).
- **`AnswerInput`** per form:
  - `text`: `TextArea`, auto-grow, max 2000 characters, placeholder "A few words is plenty".
  - `finish`: the stem shown large with the trailing "…", a one-line `TextField` (max 300) continuing it.
  - `pick-one`: a radio group of full-width option buttons; optional "add a few words" note (max 280) appears
    after a pick.
  - `pick-many`: checkbox buttons, at most 3 picks (a fourth tap gently shakes and says "Three's the limit");
    same note.
  - `this-or-that`: two large side-by-side tiles; same note.
  - `slider`: `Slider` 0-100 with the two end labels; starts with no value (thumb drawn hollow at 50) and is
    complete only once touched; arrow keys move by 5; `aria-valuetext` from `summarize`.
  - `emoji`: three slots filled from the prompt's palette (`options`) or a default 24-emoji mood palette, plus
    the UI kit `EmojiPicker` behind "more"; tap a filled slot to clear it.
  - `echo`: three chips "Still true" / "Mostly" / "It's changed" and an optional note.
  - `photo` and any unknown form: degrade to the `text` input (never crash on data from a newer app version).
  - `mode='guess'` is offered only for guessable forms and hides the note.
- **`AnswerView`**: text forms as a quote in the author's partner colour with their `Avatar`; choice forms as the
  option list with the chosen one marked (check icon plus bold, not colour alone); slider as the track with the
  author's marker and the `summarize` line; emoji large; echo as its chip plus note. Unknown forms render
  `summarize` as plain text.
- **`AnswerPairView`**: for pick-one, pick-many, this-or-that and slider it draws both partners' markers on one
  shared control and a caption: same pick "Same wavelength", different "Two takes" (never "mismatch", never a
  score). Until both values exist it renders only what it was given.
- **`DepthDial`** (full): three stops on a vertical depth gauge (Splash at the surface, Swim lowest) with one-line
  blurbs, my stop selectable, and a second marker "Together you're at: Wade". Below: "Questions only go as deep
  as the shallower dial. That's how it's meant to work." and "Dive isn't on the dial. It's something you both
  choose for a single sitting." During the first-week shallows (section 4.2) it adds "First week: Splash only
  until {day}". `compact`: a chip with the effective depth that opens the full dial in a `Sheet`.
- **`TopicSwitches`**: one `ListRow` per topic: emoji, label, blurb, a `Switch` for my own switch and a status
  line: mine off "Off for you"; mine on and joint off "On for you. Opens when it's on for you both."; joint on
  "Open for you two". A footer explains: "A topic opens only when you've both switched it on. You each see only
  your own switch." With `showMutes`, each row's overflow has "Mute quietly" with the explainer "Only you will
  ever know. Cards on this topic just won't come up."; a muted row shows a small closed-eye icon and "muted
  (only you can see this)".
- **`DivePact`**: `two-phones`: one toggle "I'm up for a Dive tonight" and the line "Tonight's depth: {Dive or
  the normal depth}". It never shows whether the partner toggled. `one-phone`: an explainer ("Dive goes to
  fears, old hurts and big futures. Do you both want that tonight?") and two hold-to-confirm buttons labelled
  with the two names; both must be held for 1.2 s each (in either order, within 30 s) before `confirmBoth()`.
  With `minutes` under 15 it is disabled: "A Dive wants at least 15 minutes."
- **`PromptComposer`**: text field (8-200 characters) with rotating starter stems (section 6.7), "for" chips
  ("for {partner}" / "for us both"), depth chips (Splash / Wade / Swim), topic chips pre-selected from
  `suggestTopics` with the line "Looks like this touches Money. Tagged so it only comes up when that topic is
  open." The author may untag. Save button "Tuck it into the tide". Cap: 50 unused prompts per author
  ("The tide is full. Let a few wash in first.").
- **Empty, loading, error.** `useDeal().status === 'loading'` lasts milliseconds (cache read plus a lazy content
  chunk): render `Skeleton` in the card shape. `'empty'`: `EmptyState` "The tide's out. Nothing fits your
  settings right now" with actions "Open topics" and "Write one of your own". A failed content chunk import
  (offline before first load) shows "Couldn't fetch the cards yet. They'll be here once you're back online",
  and retries when `useConnection().online` flips to true. Unsynced kit writes need no UI.

### 3.8 Usage examples

```tsx
// Tide Question: one card a day, both phones agree, swap and hold wired.
const ref = { scope: 'us-tide-question', day: raftDay };
const deal = useDeal(ref, {
  seed: `${spaceId}:${raftDay}`, kind: 'daily', maxDepth: 3,     // not dailySeed(): that follows each phone's own local day
  setting: profile.apartMode ? 'apart' : 'any', avoidForm: yesterdayForm,
  mix: { custom: true, echoFrom: revealedAnswers },          // [{ promptId, day, prompt }]
});
const card = deal.cards[0];
if (!card) return <DealNotice deal={deal} onTopics={openTopics} onWrite={openComposer} />;
<PromptCard prompt={card} onSwap={() => deal.swap(0)} onRetire={() => deal.retire(0)} onUnveil={() => deal.unveil(0)} />
<AnswerInput prompt={card.prompt} echo={card.source === 'echo'} value={draft} onChange={setDraft} />
// on seal:   await pair.seal({ promptId: card.prompt.id, prompt: card.prompt, value: draft });  deal.hold(0);
// on render: if (mySealed && !deal.isCurrent(0, mySealed.promptId)) keepAsDraftAndAskAgain();
```

```tsx
// Lantern Decks: only the host phone deals; the guest reads. Dive only when the pact is agreed.
const pact = useDivePact(slot, mode);
const deal = useDeal(ref, started && isHost
  ? { seed: sessionId, packs: [deckId], maxDepth: 4, minutes, dive: pact.agreed, setting: 'same-room' }
  : null);
// either phone:  deal.swap(i)   ·   "Let's surface":  deal.surfaceFrom(i)
```

```tsx
// Scout mode, solo and unsynced: browse a deck alone.
await prepare([deckId]);
const next = dealOne({ seed: `${me.id}:${n}`, packs: [deckId], maxDepth: 3, exclude: seenThisVisit });
```

---

## 4. Rules and mechanics

### 4.1 Depth ladder

| Depth | Name | Asks about | Where it can appear |
|---|---|---|---|
| 1 | Splash | Preferences, silly hypotheticals, today's small things | Anywhere |
| 2 | Wade | Memories, opinions, small appreciations, "us" trivia | Anywhere |
| 3 | Swim | Hopes, worries, needs, what support looks like | Daily only on the weekly Swim day and only when the effective dial is Swim; sessions when the effective dial is Swim |
| 4 | Dive | Fears, old hurts, big future questions | Only inside a session with an agreed Dive pact. Never daily, never single deals |

### 4.2 Effective depth

- Each partner's dial is `1 | 2 | 3`, default **2 (Wade)**. A missing doc counts as 2.
- `effective = min(mine, theirs)`; when unpaired, `effective = mine`.
- **The cap of a deal** = `min(opts.maxDepth, consentCap)` where `consentCap` is:
  - the effective dial; or
  - 4 when it is a session with `dive: true`, the slot's Dive pact is agreed and `minutes >= 15`.
- Extra clamps: `minutes === 5` caps at 2; `minutes === 10` caps at 3; `kind: 'daily'` caps at 3 and follows
  section 4.6; single deals (`dealOne`, non-session `useDeal`) cap at 3.
- **First-week shallows:** for daily deals only, while fewer than 7 local days have passed since the later of the
  two members' `joinedAt`, the cap is 1.
- The UI shows the result as "today's depth" or "together you're at". It never shows or implies whose dial is
  lower. A partner who raises their dial and sees no change learns only what arithmetic allows.

### 4.3 Topics, joint switches, private mutes

| Tag | Label | Default switch | Covers |
|---|---|---|---|
| `family` | Family | off | Family of origin, growing up, relatives |
| `money` | Money | off | Spending, saving, what money means |
| `kids` | Kids, or not | off | Children or no children, parenting |
| `faith` | Faith & meaning | off | Belief, spirituality, meaning |
| `health` | Health & body | off | Physical and mental health, the body |
| `intimacy` | Closeness | off | Affection, romance, touch (PG-13 in v1) |
| `work` | Work & days | on | Jobs, study, ambition, how days are spent |
| `future` | The future | on | Plans, dreams, where life is heading |
| `home` | Home | on | Home life, routines, sharing space |

- `mine(tag)` = my stored value, or the tag's default when I have never touched it.
- `isOn(tag)` = `mine(tag) && theirs(tag)` (defaults apply to the partner too); unpaired: `mine(tag)`.
- A prompt is topic-eligible when **every** tag it carries is on. Untagged prompts are always topic-eligible.
- **Mute** is a strict private document. A muted tag makes every prompt carrying it ineligible **on my phone
  only**: my phone never deals one, and silently swaps one the other phone dealt (section 4.8). Muting writes no
  shared data, triggers no notification and has no visible effect on the partner's switches screen.
- Switching my own switch off behaves exactly like a mute for cards already dealt (they swap), and is visible to
  the partner only as the topic's joint status.
- The **spicy tier** is not built: no prompt may carry a `spicy` flag in v1 (the linter rejects the key). When it
  ships it requires `intimacy` on and `useMutualOptIn('us-prompt-kit.spicy')` active.

### 4.4 Eligibility

A prompt `p` is **eligible** for a deal when all hold:

1. `p.pack` is in the requested packs (`opts.packs`, or every pack of `opts.kind`).
2. `p.depth <= cap`.
3. `p.form` is in `opts.forms` (default `FORMS_V1`).
4. Every tag in `p.topics` is on, and none is muted by the dealing phone.
5. `p.id` is not retired and not in `opts.exclude`.
6. `setting` is `'apart'` implies `p.apartOk`; `'same-room'` implies `p.sameRoomOk`.
7. If `p.text` contains `{memory}`, `opts.vars.memory` is a non-empty string.

Freshness, from the seen log (`now` is passed in):

- **fresh**: no seen entry; or `kind: 'shown'` and at least 400 days old; or `kind: 'passed'` and at least 45 days old.
- **passed**: seen entry of kind `passed` younger than 45 days.
- **stale**: seen entry of kind `shown` younger than 400 days.

### 4.5 Picking one prompt (`pickOne`, pure)

Inputs: the loaded prompts, options, `DealInput` (section 5.3) and a target depth `t` (or none).

1. `C` = eligible prompts sorted by id.
2. Depth search order: `[t, t-1, …, 1, t+1, …, cap]`; with no target, a single group of all depths.
   Session positions use `[t, t-1, …, 1]` only (never above the target).
3. For each tier in order **fresh → passed → recycled**, and inside a tier for each depth group in the search
   order: take the candidates in `C` with that depth and tier. If there are any, apply the soft preferences
   (drop candidates with `form === avoidForm`, unless that empties the list), pick one with the seeded generator
   and return it.
   - **recycled** tier: the stale candidates sorted by seen time ascending, cut to the oldest
     `max(5, ceil(20%))`; picking from it sets `recycled: true` on the deal.
4. Nothing found: return `null`.

The generator is the kit's own (`seeded.ts`: FNV-1a 32-bit hash of the seed string feeding mulberry32;
`pick(list)` = `list[floor(next() * list.length)]`), so the result never depends on another module's algorithm.
The same inputs always give the same output.

### 4.6 Daily deals (`kind: 'daily'`)

A pure **week plan** spreads the special days: `weekPlan(spaceId, isoWeekKey)` shuffles the weekday indexes
`0..6` (Monday = 0) with seed `${spaceId}:${isoWeekKey}` into `s`; then `swimDay = s[0]`, `echoDay = s[1]`,
`customDays = [s[2], s[3]]`, or `[s[2], s[3], s[4], s[5]]` when six or more unused eligible custom prompts are
waiting. The ISO week and weekday are computed from the `LocalDay` string alone (no time zones).

For the slot's day, try the lanes in order and use the first that yields a card:

1. **Custom lane** (only if `mix.custom`): today is a custom day and an eligible unused custom prompt exists.
   Eligible: `depth <= cap` (Swim custom prompts need an effective dial of Swim, any day), topics on and not
   muted, not passed in the last 30 days, and `usedAt` unset. Take the oldest by id. Card `source: 'custom'`
   with `askedBy` and `askedFor`.
2. **Echo lane** (only if `mix.echoFrom`): today is the echo day and `pickEcho` returns a candidate.
   Card `source: 'echo'` with `echoOf.day`.
3. **Pack lane**: target depth `t` = 3 if today is the Swim day and `cap >= 3`; otherwise drawn by weight:
   cap 1 → always 1; cap 2 or 3 → 1 with 60%, 2 with 40%. Depth 3 is searched only on the Swim day. Then `pickOne`.
   If the Swim tier has nothing fresh, the day falls back to Wade rather than recycling a Swim prompt.

Daily deals never include Dive.

### 4.7 Sessions (`dealSession`, `pickSession`)

Card counts: 5 minutes → 3, 10 → 5, 15 → 7, 25 → 10. The arc is a list of target depths; the last card (`S`) is
the surfacing card.

| Minutes | Cap 1 | Cap 2 | Cap 3 | Cap 4 (Dive) |
|---|---|---|---|---|
| 5 | 1, 1, S | 1, 2, S | (capped at 2) | not offered |
| 10 | 1, 1, 1, 1, S | 1, 1, 2, 2, S | 1, 2, 2, 3, S | not offered |
| 15 | 1 ×6, S | 1, 1, 2, 2, 2, 2, S | 1, 1, 2, 2, 3, 3, S | 1, 2, 2, 3, 3, 4, S |
| 25 | 1 ×9, S | 1, 1, 1, 2 ×6, S | 1, 1, 2, 2, 2, 3, 3, 3, 2, S | 1, 1, 2, 2, 3, 3, 4, 4, 3, S |

For position `i` (seed `${seed}/${i}`), call `pickOne` with target = the arc depth, the downward-only search
order, and these extra rules:

- No prompt appears twice in one session.
- `S`: must have `closer: true` and depth ≤ 2; if the packs have no eligible closer, any eligible depth-1 prompt.
- At most 2 cards per sensitive topic tag in one session (candidates over the limit are dropped).
- Avoid a third card in a row with the same form (soft: dropped only if others remain).
- A position with no candidate at all is omitted; a session with fewer than 2 cards has status `'empty'`.

**A written question.** With `mix.custom` (and `text` among the forms) about one session in three, decided by the
seed, brings one. The oldest eligible question that fits takes the place of a `deeper` card, never the first or the
last, where depth still rises by at most one tier and the topic limit holds; a card of its own depth makes way if
there is one. It arrives as `source: 'custom'` with `askedBy` and `askedFor`.

Roles: the leading run of depth-1 positions is `warm-up`, the last card `surfacing`, everything else `deeper`.
Invariants (unit-tested): starts at 1; never rises by more than one tier between neighbours; the maximum equals
the cap after clamps; ends on a closer of depth ≤ 2.

### 4.8 Swap, retire, surface, automatic swaps

- **Swap** replaces the current card of one index; nothing is "skipped". A replacement (`pickSwap`) must be
  eligible under the deal's options and: depth ≤ the replaced card's depth (a swap never goes deeper); for the
  surfacing position still a closer; not any prompt that is or was in this slot; preferably a different form.
  A swapped custom or echo card is replaced from the pack lane. Seed: `${dealSeed}/s${index}/${generation}`.
- **Manual limit:** `swap()` works while the index's chain holds fewer than 3 swaps (of any origin). It returns
  `'none-left'` at the limit or when the pool has nothing; the card stays and the caller toasts "That's the
  last of today's tide".
- **Held cards cannot be swapped.** A card is held from the moment either partner calls `hold(index)` (their
  answer is sealed or sent) until every hold for it is released. `swap()` returns `'held'`; the caller toasts
  "An answer's already sealed on this one, so it stays".
- **Seen log on swap:** the replaced prompt becomes `passed` (eligible again after 45 days; custom: `passedAt`
  set, back in the queue after 30 days); the new one becomes `shown`.
- **Retire** ("Not for us") writes the retire doc and, if the card is not held, swaps it. Retiring is not offered
  on custom cards (the author can remove their own; the reader can swap). Either partner can undo from the
  "Not for us" list.
- **Surface** (`surfaceFrom(i)`) swaps every card after index `i` whose depth is 3 or 4 and that is not held
  for an eligible prompt of depth ≤ 2 (a closer if one is left). It is unattributed like any swap and is the
  one-tap way out of a Swim or Dive session.
- **Automatic swap:** whenever `useDeal` resolves a current card that fails `allowedForMe(card.prompt,
  { cap: deal.depth })` on this phone (muted topic, my switch now off, retired, or my dial now below the card
  in a non-Dive deal) and the card is not held, this phone performs an ordinary swap at once, before the card
  is rendered. It is allowed past the manual limit (up to the chain cap below) and writes exactly the same
  document as a manual swap, with no marker of its origin, so the partner cannot tell a quiet mute from a tap
  on "swap". It does use up one of the card's three visible swaps.
- **Veil:** if such a card **is** held (the partner already answered it), it is not swapped. This phone renders
  it veiled (section 3.7) until `unveil`. The partner sees nothing unusual; their answer follows the feature's
  normal lapse rule.
- A chain holds at most 12 swaps per index; beyond that the card is veiled instead of swapped.

Accepted limit: a private mute protects against surprise-dealt cards. If the partner deliberately opens a deck
whose `needs` topic I muted, my phone replaces each card from the general deck `deck-low-tide`; that is noticeable,
and declining out loud is the better tool there.

### 4.9 How two phones agree on a deal (the resolver)

A deal is not one document. It is a small set of write-once documents in the slot's monthly shard, and the
current state is `resolveDeal(docs)`, a pure function. Every write is a plain `db.set` on an id nobody else
writes, so everything works offline and no write can clobber another.

Member tag: `'a'` for the member with the earlier `joinedAt` (ties: smaller id), `'b'` for the other.

| Doc | Id | Written when |
|---|---|---|
| base | `${slot}.b.${tag}` | This phone finds no base for the slot and has options: it deals and proposes |
| swap | `${slot}.s${index}.${gen}.${tag}` | This phone swaps the card at `index`; `gen` = current chain length + 1 |
| hold | `${slot}.h${index}.${tag}` | I sealed or sent an answer to the current card. `release` turns it into `{ k: 'released', was: [{ promptId, from, to }] }`, which keeps its time span on record |
| pact | `${slot}.p.${tag}` | I opted into Dive for this slot (deleted by `clear`) |

`resolveDeal`:

1. For **each** base (at most two), resolve every index:
   `cur = base.cards[i]`, `curAt = base.at`. Loop: `holdAt` = the earliest `at` of holds for index `i` whose
   `promptId === cur.prompt.id` (none: infinity). Candidates = swaps for index `i` with
   `replaces === cur.prompt.id`, `at >= curAt`, `at < holdAt`, not already used. None: stop. Otherwise take
   the earliest (`at`, then id), remember `cur` as passed, set `cur = swap.card`, `curAt = swap.at`, repeat
   (at most 12 times). The index is held when `holdAt` is finite.
2. Choose the base: bases with at least one held index beat bases with none; among held bases the earliest
   hold wins; among unheld bases the earliest `at`; final tie-break the smaller id.
3. Output the chosen base's cards, `depth = base.cap`, `recycled`, per-card `held`, `at`, the number of manual
   swaps left (`max(0, 3 - chainLength)`), and the list of passed prompt ids.

Consequences, all covered by tests:

- Any order of arrival gives the same result on both phones.
- Two phones that deal the same slot at the same moment usually propose identical cards (same seed, same
  inputs); holds and swaps refer to prompt ids, not to a base, so they apply to either. If the proposals
  differ, the rule in step 2 picks one and both phones follow.
- Two simultaneous swaps of one card collapse into a single swap (both name the same `replaces`).
- A swap written offline after the partner had already sealed an answer is ignored once it syncs.
- **Orphans:** in the rare case that my sealed answer is for a prompt that is no longer current
  (`isCurrent` is false), the feature must keep my words as a private draft, tell me plainly ("The question
  changed while you were away. Your words are saved."), and let me answer the current card. The kit never
  deletes anything the feature stored.

Side effects `useDeal` performs after each resolution (idempotent, skipped when the cache already matches):
mark current cards `shown` (with `markOnDeal: false` only those reported by `markShown`; the choice is stored in
`madeWith.markLater`, so the phone that only reads follows it) and passed ones `passed` in the seen log with the card's own `at`; set or clear
`usedAt` / `passedAt` on custom prompts; record an echo in the seen log as `echo.<promptId>`.

Proposing: `useDeal` proposes a base only when the shard and the kit collections are loaded, the content for
the requested packs is loaded, `opts` is non-null and the resolved slot has no base. For live sessions exactly
one phone passes options (the host); for async use either phone may.

### 4.10 Echoes (`pickEcho`, pure)

An answered item is echo-eligible when: its prompt (the `prompt` it carries, else `getPrompt`) has
`echoable: true` and depth ≤ 2; the answer `day` is at least 180 days before `today`; the prompt is not
retired; all its topics are on and not muted on this phone; and `echo.<promptId>` is not in the seen log
within 400 days. If a prompt was answered more than once, only its latest answer counts. Sort the eligible
items by `day` then `promptId`, keep the oldest 10, and pick one with the seeded generator. Features pass only
revealed, undeleted pairs; Swim and Dive answers can never qualify because `echoable` is forbidden at depth ≥ 3.

### 4.11 Couple-written prompts

- Text 8-200 characters after trimming; form is always `text`; depth 1-3 chosen by the author (default 1);
  `for` is the partner or `'both'` (never the author alone). Both partners answer either way (nobody is only an
  examiner); `for` changes the ribbon copy only.
- `topics`: the author's chips, pre-filled by `suggestTopics`. A tagged custom prompt obeys switches and mutes
  like any other.
- One-shot: once `usedAt` is set it is never dealt again from the queue (it can return later as an echo if its
  depth is ≤ 2; custom prompts count as echoable at depth ≤ 2).
- The author can edit or remove a prompt only while `usedAt` is unset; remove is a soft delete (`deletedAt`),
  and deleted prompts are never dealt or counted. The partner's phone never renders the text of an unused
  custom prompt.

### 4.12 Answers

| Form | Complete when | `summarize` |
|---|---|---|
| `text` | trimmed length 1-2000 | first 80 characters, ellipsis if cut |
| `finish` | trimmed length 1-300 | stem without the "…" plus the completion |
| `pick-one`, `this-or-that` | index in range | the option text |
| `pick-many` | 1-3 distinct indexes in range | options joined with ", " |
| `slider` | integer 0-100 set by the user | 0-20 "all the way {left}", 21-40 "leaning {left}", 41-59 "right in the middle", 60-79 "leaning {right}", 80-100 "all the way {right}" |
| `emoji` | 1-3 emoji | the emoji |
| `echo` | `still` set | "Still true" / "Mostly" / "It's changed" |

There is no minimum length anywhere. `compareGuess`: pick-one and this-or-that: equal → `spot-on`, else
`surprise`; slider: difference ≤ 10 `spot-on`, ≤ 25 `close`, else `surprise`. The kit stores no guess results.

---

## 5. Data model

All collections are small and loaded together by `prepare()`, except the monthly deal shards.

### 5.1 Collections

```ts
// us-prompt-kit.dials — id = memberId. Shared (courtesy): the partner's value is read only to compute `effective`.
interface DialDoc { depth: DialDepth; at: number }

// us-prompt-kit.switches — id = memberId. Shared (courtesy): the partner's map is read only to compute isOn().
interface SwitchesDoc { on: Partial<Record<TopicTag, boolean>>; at: number }   // absent key = the tag's default

// us-prompt-kit.mutes — id = memberId. STRICT PRIVATE: every write passes { private: true }. Never revealed.
interface MutesDoc { tags: Partial<Record<TopicTag, true>> }                  // unmute = merge { tags: { money: null } }

// us-prompt-kit.seen — id = promptId, or 'echo.<promptId>'. Shared. Bounded by the size of the content.
interface SeenDoc { at: number; kind: 'shown' | 'passed'; scope: string }

// us-prompt-kit.retired — id = promptId. Shared. No author field by design.
interface RetiredDoc { at: number; text: string }                              // text kept for the "Not for us" list

// us-prompt-kit.custom — id = newId(). Shared (courtesy: text hidden from the partner's UI until dealt).
interface CustomDoc {
  text: string; by: MemberId; for: PromptWho; depth: DialDepth; topics: TopicTag[];
  createdAt: number; usedAt?: number; usedSlot?: string; passedAt?: number; deletedAt?: number;
}

// us-prompt-kit.deals.<YYYY-MM> — the month of DealRef.day. Shared. Write-once docs (holds and pacts may be deleted).
type DealDoc =
  | { k: 'base'; slot: string; at: number; seed: string; cap: Depth; recycled: boolean;
      cards: DealtCardData[]; madeWith: { kind?: PackKind; packs?: string[]; minutes?: number; setting: Setting } }
  | { k: 'swap'; slot: string; index: number; at: number; replaces: string; card: DealtCardData }
  | { k: 'hold'; slot: string; index: number; at: number; promptId: string }
  | { k: 'pact'; slot: string; at: number; both?: true };                      // both: one-phone confirmation
interface DealtCardData {
  prompt: Prompt; source: 'pack' | 'custom' | 'echo'; role?: 'warm-up' | 'deeper' | 'surfacing';
  askedBy?: MemberId; askedFor?: PromptWho; echoOf?: { day: LocalDay }; vars?: { memory?: string };
}
```

### 5.2 Privacy, writes, channels

| Question | Answer |
|---|---|
| Private documents | Only `mutes` (strict). Nothing in the kit is ever `db.reveal`ed |
| Sealed documents | None. Answers live in the calling feature (via `us-seal-kit`) |
| Compare-and-set | None. All writes are `db.set` / `db.merge` / `db.del` on ids with a single writer or with identical content from both writers (seen log) |
| Channel traffic | None |
| Courtesy boundaries | Dials, switches and unused custom text are shared data the kit refuses to show. Platform `createdBy` / `updatedBy` metadata exists on swap and retire docs; no kit code reads it, and no API exposes it |
| Who may write | Only this kit writes `us-prompt-kit.*`. Features read them only through the exported API |

A pact is agreed when two pact docs exist for the slot, or one with `both: true`. Pacts and holds from other
slots are ignored. Deal shards are working state, not an archive: a feature that needs a card later (answers,
the unanswered tray, keepsakes) copies the `Prompt` snapshot into its own document.

A base doc with 10 cards is about 6 KB. A year of daily use adds roughly 400 KB across twelve shards; a phone
loads only the shard a slot needs.

### 5.3 `DealInput` (what the pure dealer sees)

```ts
interface DealInput {
  now: number; today: LocalDay; spaceId: string; firstWeekEnds?: LocalDay;
  effective: DialDepth; topicsOn: TopicTag[]; myMutes: TopicTag[];
  seen: Record<string, { at: number; kind: 'shown' | 'passed' }>;
  retired: string[]; custom: CustomPrompt[]; diveAgreed: boolean;
}
```

`dealer.ts`, `deals.ts`, `consent.ts`, `echo.ts`, `answers.ts` take this (and time) as arguments and import
nothing from `@/core`. `use-deal.ts` and the hooks gather it from the cache.

---

## 6. Content needed

All content is bundled, freshly written, PG-13 and inclusive. v1 totals: **1,024 prompts**.

### 6.1 Packs and volumes

| Pack id | Kind | Title | Count | Depths | Notes |
|---|---|---|---|---|---|
| `daily-splash` (`ds-`) | daily | — | 231 | 1 | Low-effort forms welcome |
| `daily-wade` (`dw-`) | daily | — | 147 | 2 | |
| `daily-swim` (`dm-`) | daily | — | 42 | 3 | Every one has a `why` |
| `deck-low-tide` (`lt-`) | deck | Low Tide | 48 | 1-2 | Easy openers; the fallback deck |
| `deck-mischief` (`mi-`) | deck | Mischief | 48 | 1-2 | Playful hypotheticals, same-room friendly |
| `deck-how-we-got-here` (`hw-`) | deck | How We Got Here | 40 | 1-3 | The couple's own story |
| `deck-field-notes` (`fn-`) | deck | Field Notes | 40 | 1-3 | Noticing and appreciating each other |
| `deck-small-hours` (`sh-`) | deck | Small Hours | 40 | 1-4 | Curiosity about each other's inner life |
| `deck-kitchen-table` (`kt-`) | deck | Kitchen Table | 40 | 1-3 | `needs: home` |
| `deck-map-room` (`mr-`) | deck | The Map Room | 40 | 2-4 | `needs: future` |
| `deck-shop-talk` (`st-`) | deck | Shop Talk | 36 | 1-3 | `needs: work` |
| `deck-weather-report` (`wr-`) | deck | Weather Report | 40 | 2-4 | Feelings, stress, support |
| `deck-roots-and-rings` (`rr-`) | deck | Roots & Rings | 36 | 2-4 | `needs: family` |
| `deck-loose-change` (`lc-`) | deck | Loose Change | 36 | 2-4 | `needs: money` |
| `deck-across-the-water` (`aw-`) | deck | Across the Water | 40 | 1-3 | All `apartOk`; most not `sameRoomOk` |
| `checkin-warmth` (`cw-`) | check-in | — | 14 | 1-2 | Appreciation first |
| `checkin-week` (`ck-`) | check-in | — | 12 | 1-2 | The week ahead, logistics |
| `checkin-ask` (`ca-`) | check-in | — | 8 | 2-3 | One ask, phrased as a wish |
| `checkin-close` (`cc-`) | check-in | — | 6 | 1 | All closers |
| `memory-firsts` (`mf-`) | memory | — | 20 | 1-2 | |
| `memory-small-things` (`ms-`) | memory | — | 20 | 1-2 | |
| `memory-laughs` (`ml-`) | memory | — | 20 | 1 | |
| `memory-my-side` (`my-`) | memory | — | 20 | 1-2 | Every text uses `{memory}` |

Daily 420 (55 / 35 / 10 percent), decks 484, check-in 40, memory 80.

Required mix (the linter enforces every line):

- Daily: `text` at most 50% of `daily-splash` and at most 70% of `daily-wade` (`daily-swim` may be all text);
  at least 60 guessable and at least 150 echoable prompts across
  daily; at least 90% `apartOk`; at least 300 daily prompts carry no default-off topic tag.
- Each deck: at least 6 closers, and at least 6 cards at every depth in its range.
- `checkin-ask` has at least 4 prompts of depth 2, so a Wade-dial couple still gets an ask.
- Sensitive tags (`kids`, `faith`, `health`, `intimacy`) have no deck of their own in v1; they appear as
  per-prompt tags (roughly 8-12 prompts each across Small Hours, The Map Room, Weather Report, Field Notes and
  daily Wade / Swim).

### 6.2 Authoring format

One file per pack in `content/`, each a default export built with a typed helper so rows stay one line:

```ts
// content/_author.ts
type Row = [id: string, depth: Depth, form: AnswerForm, text: string, extra?: {
  why?: string; options?: string[]; slider?: [left: string, right: string]; topics?: TopicTag[]; secs?: number;
  apart?: false; room?: false; ask?: string[]; guess?: true; echo?: true; closer?: true; lintOk?: string[];
}];
export function pack(meta: Omit<Pack, 'count' | 'depths'>, rows: Row[]): { pack: Pack; prompts: Prompt[] };
```

Defaults filled by `pack()`: `topics: []`; `apartOk` and `sameRoomOk` true; `secs` by form and depth (`text`
45 / 75 / 120 / 180 for depths 1-4, `finish` 30, `pick-one` 15, `pick-many` 20, `this-or-that` 10, `slider`
10, `emoji` 15); `askMore` from the generic chip library (section 6.6) when `ask` is absent. Hand-written `ask`
chips are **required** for depth ≥ 3 and expected on at least a third of the rest. `lintOk` is authoring-only
and stripped. `content/index.ts` holds the pack index (meta only) and a loader map of dynamic `import()`s so
each pack is its own chunk.

### 6.3 Writing rules (binding for every line)

1. Ask for a story or a specific, never a rating ("a moment this week you felt close", not "how close do you feel").
2. Bound the time frame at Wade and deeper: "lately", "this week", "this month". Avoid "always" and "never".
3. Point at appreciation, curiosity or wishes. Turn complaints into wishes ("something small that would make
   mornings easier"). Never fish for criticism, rankings, ratings, or comparisons with other people or past partners.
4. Both partners must be able to answer every prompt. Nobody is the examiner.
5. Assume nothing about marriage, children, living together, religion, alcohol, income, employment, gender
   roles, family closeness or physical ability. Prefer "get outside" to "go for a hike", "how you spend your
   days" to "your job".
6. No minimum length, no "explain why" demands. A three-word answer is complete.
7. `why` is one hedged line ("tends to", "many couples find"), never a statistic or a promise.
8. Ask-more chips are curious and short (at most 40 characters), mostly questions.
9. Voice: a friendly host with a little otter wit at Splash; plain and calm at Swim and Dive (no jokes there).
10. Choice options: 3-5 for pick-one, with a way out ("Something else") when the list cannot be complete.
11. No past-relationship prompts, no hypothetical betrayal, break-up or loss scenarios, nothing explicit.

### 6.4 Example daily prompts (original; the builder writes the rest in this spirit)

| Id | Depth | Form | Text | Extras |
|---|---|---|---|---|
| ds-001 | 1 | text | What small thing today deserved a tiny round of applause? | ask: "Who'd be clapping?", "Did anyone else notice?" |
| ds-002 | 1 | this-or-that | Tonight, in spirit: blanket burrito or kitchen dance floor? | options: Blanket burrito / Kitchen dance floor; guess; echo |
| ds-003 | 1 | pick-one | Which otter job would you be weirdly good at? | options: Chief snack inspector / Professional floater / Rock collection curator / Head of naps; guess; echo |
| ds-004 | 1 | finish | The smell that instantly puts me in a good mood is… | echo |
| ds-005 | 1 | slider | Right now my social battery is… | slider: running on fumes ↔ fully charged; guess |
| ds-006 | 1 | emoji | Your day so far, in up to three emoji. | ask: "What's the story behind the second one?" |
| dw-001 | 2 | text | Tell me about a meal from before we met that you still think about. | echo; ask: "Who was there?", "Could we recreate it?" |
| dw-002 | 2 | pick-one | When a day has been rough, what lands best first? | options: Company, no questions / A proper listen / A distraction / A bit of room, then company; guess; echo; why: "Knowing the first move tends to make hard days easier on both of you." |
| dw-003 | 2 | finish | A moment this month when we felt like a good team was… | ask: "What did I do that helped?" |
| dm-001 | 3 | text | What's been taking up more room in your head than you'd like this week? | why: "Saying a worry out loud tends to shrink it a little."; ask: "Want ideas, or just an ear?", "What would make it lighter?" |
| dm-002 | 3 | text | Something you'd love a little more of from me this month. Phrase it as a wish. | why: "Wishes are easier to hear than complaints."; ask: "What would that look like on a Tuesday?" |

### 6.5 Example deck, check-in and memory prompts

| Id | Pack | Depth | Text | Extras |
|---|---|---|---|---|
| lt-001 | Low Tide | 1 | What's the most useless talent you're secretly proud of? | closer |
| mi-001 | Mischief | 1 | We open a tiny shop that sells exactly one thing. What is it, and which of us is the grumpy one behind the counter? | |
| hw-001 | How We Got Here | 2 | What did you tell someone else about me after we first met? | |
| fn-001 | Field Notes | 2 | Something {partner} does without thinking that you find quietly lovely. | closer; echo |
| sh-001 | Small Hours | 3 | What's a belief you held firmly five years ago that has since loosened? | why: "Hearing how someone's mind has changed is a quick way to know them as they are now." |
| sh-002 | Small Hours | 4 | Is there a fear you rarely say out loud? Share as much or as little as you like. | why: "Fears tend to weigh less once someone else is holding a corner."; ask: "What helps when it's loud?", "Would you like me to do anything with this?" |
| kt-001 | Kitchen Table | 2 | What makes a place feel like home to you within the first five minutes? | topics: home |
| mr-001 | The Map Room | 3 | Picture an ordinary Tuesday three years from now that you'd be glad to wake up in. Describe the morning. | topics: future; why: "Ordinary days say more about what we want than big milestones do." |
| lc-001 | Loose Change | 2 | What's a small purchase that made you unreasonably happy? | topics: money; closer |
| rr-001 | Roots & Rings | 3 | What's a saying or rule from the home you grew up in that you still hear in your head? | topics: family; why: "Old house rules often explain present-day habits." |
| aw-001 | Across the Water | 1 | Describe the view from where you're sitting, badly, like an overexcited property listing. | room: false |
| cw-001 | checkin-warmth | 1 | One thing {partner} did this week that made your week easier. | closer |
| ck-001 | checkin-week | 2 | What's the busiest patch of your week ahead, and what would help there? | |
| ca-001 | checkin-ask | 2 | One small thing you'd love this week. Start with "I'd love it if…". | why: "A specific, small ask is the easiest kind to say yes to." |
| cc-001 | checkin-close | 1 | Name one thing you're looking forward to doing together soon. | closer |
| mf-001 | memory-firsts | 2 | A tiny detail from the day we met that you somehow still remember. | echo |
| ml-001 | memory-laughs | 1 | A time we laughed at exactly the wrong moment. | closer |
| my-001 | memory-my-side | 2 | {memory}: which moment from it would you replay? | |

### 6.6 Generic ask-more chip library (`content/chips.ts`)

About 30 chips in sets keyed by form group and depth band; `pack()` assigns one set deterministically by
prompt id. Examples: light text: "What's the story there?", "Since when?", "Who else knows this?"; choice
forms: "Why that one?", "What nearly won?", "Would you have said the same a year ago?"; Wade text: "What made
you think of that?", "How did it feel then?", "What would you do again?"; Swim: "Want ideas, or just an ear?",
"What would help right now?", "Is there more to it?".

### 6.7 Other content

- **Composer starter stems** (12): "What's something you've been meaning to tell me about…", "When did you
  last feel…", "If we had a free Saturday and no plans, would you…", "What do you remember about the time we…".
- **Depth blurbs** (`DEPTHS`): Splash "light, silly, quick"; Wade "memories, opinions, small appreciations";
  Swim "hopes, worries, what you need"; Dive "fears, old hurts, big futures; only when you both choose it".
- **Topic keyword map** (`topics.ts`, about 8-14 patterns per tag) used by `suggestTopics` and the linter:
  family (mom, mum, dad, mother, father, parent, sibling, brother, sister, in-law, grandparent, grew up, growing
  up, childhood, relatives), money (money, salary, wages, debt, rent, mortgage, afford, savings, budget,
  income, loan), kids (kids, children, baby, pregnan, parenthood, raise a family), faith (faith, pray, god,
  church, temple, mosque, synagogue, spiritual, religio, afterlife), health (diagnos, illness, therapy,
  medication, weight, diet, mental health, doctor, chronic), intimacy (kiss, cuddle, touch, romance, desire,
  bedroom, sex), work (job, boss, career, office, cowork, colleague, promotion, workplace), home (chores,
  housework, landlord, our place, move in, tidy, roommate), future (retire, five years, ten years, someday,
  move abroad).

### 6.8 Content linter (`content/_lint.ts`, run by `content.test.ts` over every pack)

Fails the build's tests on any of:

- Duplicate id; id not matching `^<pack prefix>-\d{3}$`; a prompt listed under the wrong pack.
- Text shorter than 12 or longer than 160 characters; `finish` text not ending in "…"; other text not ending in
  "?", "." or "…"; unknown `{token}`; `{memory}` outside `memory-my-side`.
- Invalid depth for the pack's range; Dive in any daily, check-in or memory pack; invalid topic tag; more than 2 tags.
- Form shape: option counts per form; `slider` missing its labels or a label over 24 characters; options on
  `text` / `finish`; any `photo` prompt; any `spicy` key.
- `askMore` not 2-3 items or an item over 40 characters; `secs` outside 10-300.
- `echoable` with depth ≥ 3; `guessable` on a non-guessable form; `closer` with depth > 2 or `secs` > 60;
  depth ≥ 3 without `why` or without hand-written `ask`.
- A prompt in a `needs` pack missing that tag.
- **Topic leak:** text, options or `why` matching a tag's keyword map while the prompt lacks that tag (unless
  the matched word is in `lintOk`).
- **Banned words and patterns** (case-insensitive, word-boundary): husband, wife, hubby, wifey, spouse,
  boyfriend, girlfriend, fiancé(e), wedding, honeymoon, married, marriage; wine, beer, cocktail, drunk, tipsy,
  hangover, pub; your ex, exes, cheat, betray, break up, divorce, leave me; annoy, irritat, bad habit, worst
  thing about, pet peeve, should (stop|change), rank, rate (me|us|your partner), out of (10|ten), better than,
  compared to; "at least N words|sentences"; always, never (at depth ≥ 2, unless in `lintOk`).
- Volume and mix: every count in section 6.1 and every "required mix" line.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit pays nothing and posts nothing; features do that through `us-common-kit`'s `moment()`.

- **Rewards:** none. `isHeavy(prompt)` is exported so features can keep the domain rule: no Shells, Pearls,
  Bond XP, feed lines, keepsakes or echoes for Swim and Dive answers.
- **Notifications:** exactly one, of the Gift class. When a partner adds a couple-written prompt:
  `notify.partner({ feature: host.feature, kind: 'gift', title: '{name} tucked a question into the tide for you',
  link: host.link, key: 'us-prompt-kit:custom:<authorId>:<localDay>' })`: at most one per author per local day,
  never containing the question. Nothing is ever sent for dial changes, switches, mutes, swaps, retires, pacts
  or surfacing.
- **Activity feed:** nothing.
- **Stats:** nothing through the stats service. Two derived values are available to features and the Almanac
  from the kit's own data: `useCustomPrompts().mine.length` and the seen-log size. No per-person tallies of
  swaps or retires exist anywhere.
- `PromptComposer.onAdded` lets the host feature call its own `moment()` (for example one Shell for a written
  question, at the economy owner's discretion).

---

## 8. Juice and delight

- **Card flip:** when a `PromptCard`'s prompt id changes it flips on the Y axis (180 ms out, 220 ms in, a small
  squash on landing), with `sfx.play('flip')` and `haptics.light()`. Reduced motion: a 150 ms cross-fade, no
  sound change. An automatic swap happens before first paint, so it has no animation at all.
- **Depth gauge:** the dial is a slice of sea: surface shimmer at Splash, kelp at Wade, a lantern glow at Swim.
  My marker is my own otter (`OtterAvatar`, small) bobbing at my stop; the "together" marker is a small buoy.
  Moving my stop plays `sfx.play('splash', { pitch })` with lower pitch deeper down and `haptics.tap()`.
- **Depth badge:** one to four ripple arcs drawn in SVG; Dive adds a tiny lantern.
- **Inputs:** option buttons squash on press; the this-or-that tiles tilt toward the chosen side; emoji pop
  into their slots with `sfx.play('pop')`; the slider thumb is hollow until touched, then fills.
- **Pair view:** the two partner-coloured markers slide into place 200 ms apart; when they land on the same
  option or within 10 points, a single soft `sfx.play('match')` and the caption "Same wavelength". Different
  answers get the same gentle landing and "Two takes". No confetti, no score.
- **Dive pact (one phone):** each hold button fills like a rising tide; when both are full the screen dims to
  the Night Cove palette for the session's first card. No celebration sound: calm by design.
- **Composer:** on save the text folds into a paper boat and drifts off the bottom edge (`sfx.play('whoosh')`).
- **Otter cameos:** the empty state shows an otter holding an empty clamshell and shrugging; the veiled card
  shows an otter with a paw over its eyes.
- Swim and Dive cards never use humour, sparkle or reward sounds.

---

## 9. Accessibility and settings

- Every control is a real `button`, `input` or UI-kit component with a label. Option groups use
  `role="radiogroup"` / checkboxes; the slider is a native range input with `aria-valuetext`.
- Depth, held, veiled, muted and "open for you two" are conveyed by icon and text, never colour alone.
- The swap button's accessible name is "Swap this question"; after a swap the new prompt text is announced via
  an `aria-live="polite"` region.
- Hold-to-confirm buttons in the Dive pact also respond to a double activation by keyboard or switch access
  (press, then confirm in a `Dialog`).
- Text scales to 200% without clipping; `size='table'` uses at least 28 px type and stays readable at arm's length.
- Reduced motion is honoured through `useReducedMotion()`; sound and haptics only through `@/core/fx`.
- Touch targets are at least 44 px; option buttons are full width; the primary input sits in the thumb zone.
- Semantic tokens only; verified in both themes.

Settings the kit owns (all inside `PromptSettings`):

| Setting | Scope | Storage |
|---|---|---|
| My depth dial | me, shared effect | `us-prompt-kit.dials` |
| My topic switches | me, joint effect | `us-prompt-kit.switches` |
| My quiet mutes | me only | `us-prompt-kit.mutes` (private) |
| Show "why this one" open by default | me | `useMySetting('us-prompt-kit.showWhy', false)` |
| Written by us (queue) | both | `us-prompt-kit.custom` |
| Not for us (bring back) | both | `us-prompt-kit.retired` |

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-prompt-kit` is clean: no type errors, all unit tests pass.
2. `index.ts` exports exactly the surface in section 3; a feature can compile against it without deep imports.
3. The content linter passes with the exact volumes in section 6.1: 420 daily (231 / 147 / 42), 484 deck cards
   in 12 decks of 36-48, 40 check-in, 80 memory; zero banned words; zero topic leaks.
4. Effective depth: tests cover min of two dials, the unpaired case, defaults, the 5- and 10-minute clamps, the
   first-week shallows and Dive only with an agreed pact and at least 15 minutes.
5. Joint switches: a default-off tag is on only when both switches are on; a default-on tag turns off when
   either is off; a muted tag is never dealt by the muting phone.
6. No-repeat: in a simulated 400 daily deals at cap 2 with all default topics, no bundled prompt repeats before
   the fresh pool is empty, and a `shown` prompt is never dealt again within 400 days while fresh ones remain;
   a `passed` prompt returns no sooner than 45 days.
7. Session arcs: for every (minutes, cap) cell of section 4.7 the dealt depths match the table when the pool
   allows, and the four invariants hold for 200 random seeds per cell.
8. Seed determinism: the same `DealInput`, options and seed give deep-equal results across 1,000 runs; a
   different seed changes the result for a pool larger than one.
9. Resolver: any permutation of a slot's documents resolves identically; two simultaneous swaps collapse to
   one; a swap timestamped after a hold is ignored; a held base beats an earlier unheld base; identical
   proposals from both phones are interchangeable.
10. A swap never returns a deeper prompt, a prompt already used in the slot, or (for the last session card) a
    non-closer while closers remain.
11. Echo exclusions: depth ≥ 3, not echoable, younger than 180 days, retired, topic off, muted, or echoed
    within 400 days are all excluded; the choice is deterministic for a seed.
12. All seven v1 answer forms can be completed, cleared and rendered by `AnswerInput` / `AnswerView`;
    `isComplete` and `summarize` match section 4.12; an unknown form renders as text without throwing.
13. `DepthDial` and `TopicSwitches` never render the partner's dial stop or switch state (asserted in a DOM
    test with the partner set to different values), and no kit export returns them.
14. Two-phone scenario (`e2e.play.mjs`): both phones open the same daily slot → the same prompt text appears on
    A and B. A taps swap → B's card changes to the same new prompt within 2 s and shows no author. B holds the
    card → A's swap button disappears. A sets the dial to Swim while B stays at Wade → both show "together
    you're at Wade".
15. Two-phone mute scenario: B quietly mutes Home; A's phone deals a `home`-tagged card for a fresh slot; when
    B opens the slot B never sees that text, both phones end on the same replacement, and nothing in A's UI
    differs from a manual swap.
16. Offline: with phone A offline, A can open a new slot, swap once and add a custom prompt; after reconnecting
    both phones show the same card and B receives exactly one gift notification.
17. Couple-written prompts: B's phone shows "1 question from A is waiting" and never the text; on a custom day
    the card is dealt with the "A question from A" ribbon and its queue entry becomes used.
18. Not for us: retiring a card swaps it on both phones, it is never dealt again in a 400-deal simulation, and
    "bring back" from the list restores it.
19. Empty pool (everything retired or filtered) yields `status: 'empty'` and the friendly empty state, not a crash.
20. No network requests other than `/api`; nothing written outside `us-prompt-kit.*`; both themes and 360 px
    width look right in the harness screenshots.

---

## 11. Build notes

### 11.1 Size

L. Code about 2,400 lines (logic 1,100, components 1,000, hooks 300), tests about 700, content about 1,100
one-line rows plus metadata. Content is roughly half the effort.

### 11.2 Suggested files

```
src/kits/us-prompt-kit/
  index.ts              the public surface, re-exports only
  types.ts              section 3.1
  seeded.ts (+test)     hash + mulberry32, pick, shuffle
  days.ts (+test)       LocalDay math: day number, weekday, ISO week key (pure, no time zones)
  consent.ts (+test)    effectiveDepth, cap clamps, jointOn, allowed (pure)
  dealer.ts (+test)     eligibility, freshness, pickOne, weekPlan, daily lanes, arcs, pickSession, pickSwap (pure)
  deals.ts (+test)      DealDoc types, ids, memberTag, resolveDeal (pure)
  echo.ts (+test)       pickEcho (pure)
  answers.ts (+test)    emptyAnswer, isComplete, summarize, compareGuess (pure)
  topics.ts (+test)     TOPICS, keyword map, suggestTopics
  text.ts (+test)       renderText, DEPTHS, time-chip wording
  store.ts              collection names, prepare(), cache readers that build DealInput
  hooks.ts              useDepthDial, useTopicSwitches, useDivePact, useCustomPrompts, useRetired, useReady
  use-deal.ts           useDeal: load shard, propose, automatic swaps, seen-log effects
  local.ts              dealOne, dealSession, swap, markSeen, retire, unretire (cache-backed wrappers)
  content/index.ts      pack index + lazy loaders;  _author.ts;  _lint.ts;  chips.ts
  content/<pack-id>.ts  23 pack files
  content.test.ts       runs the linter and the volume checks
  ui/PromptCard.tsx, AnswerInput.tsx, AnswerView.tsx, AnswerPairView.tsx, DepthBadge.tsx, DepthDial.tsx,
     TopicSwitches.tsx, DivePact.tsx, PromptComposer.tsx, PromptSettings.tsx
  ui/consent-ui.test.tsx   happy-dom test for checklist item 13
  dev/harness.tsx       dev-only mount of every component against a fixed slot (not exported from index)
  e2e.play.mjs, README.md
```

### 11.3 Pure units that must have tests

`seeded`, `days`, `consent`, `dealer` (eligibility, tiers and fallback order, weights, week plan, lanes, arcs,
swap rules, exhaustion), `deals` (resolver properties in checklist item 9), `echo`, `answers`, `topics`, the
content linter (with a few deliberately bad fixture rows proving each rule fires).

### 11.4 Build order

1. `types.ts` and `index.ts` type surface (unblocks four features).
2. `seeded`, `days`, `consent`, `dealer`, `deals`, `echo`, `answers` with tests, against a 30-prompt fixture.
3. `_author`, `_lint`, `chips`, then the content packs: daily first, then `deck-low-tide`, check-in, memory,
   then the other decks.
4. `store`, `hooks`, `use-deal`, `local`.
5. Components, harness, e2e, README.

### 11.5 Risks and open points

- **Content volume.** 1,024 rows is the largest single cost. The pack files are independent, so they can be
  written in parallel. If scope must be cut, cut whole decks from the end of the table in section 6.1, lower
  the linter's targets in the same commit and list the cut in `README.md`; never ship filler.
- **Kit end-to-end run.** Kits have no route. The intended approach: `e2e.play.mjs` mounts `dev/harness.tsx`
  on both pages (`page.evaluate` with a dynamic import from the Vite dev server) and drives it. Confirm how
  `scripts/play.mjs` opens a kit; if the SDK hooks need the app's providers, mount the harness inside the
  running app root instead.
- **Private doc writes.** Settled: `private` counts only when a write creates the document and later writes keep
  what it has (`docs/api/sdk.md`), so a later `db.merge` cannot turn `mutes` public.
- **Clocks.** The resolver orders by `now()` values written by each phone. They are server-synchronised; a
  phone that has never synced could be off, which at worst picks the other proposal.
- **Version skew.** Two phones can run different app builds. Deals carry full prompt snapshots, so both always
  show the same text, and unknown forms degrade to text.
- **Courtesy, not security.** Dials, switches and unused custom text are shared data hidden by the kit; only
  mutes are truly private. This matches the domain's two strengths of "sealed".
- **Time zones.** `DealRef.day` must be identical on both phones; the feature decides the Raft's day for
  partners in different zones.

### 11.6 Changes from the overview sketch (section 4.4)

| Sketch | This spec | Why |
|---|---|---|
| `value: unknown` | `AnswerValue` union | Features and views need one agreed shape |
| `apart?: boolean` | `setting` (alias kept) | Same-room sessions need the `sameRoomOk` filter too |
| `dealOne` / `dealSession` only | plus `useDeal` and the `us-prompt-kit.deals.<month>` shards | Two phones (possibly offline or on different builds) must show the same card; a materialised deal also lets the kit do silent mute-swaps itself |
| `useDepthDial` over `Depth` | `DialDepth` (1-3) plus `useDivePact` | Dive is a per-session joint choice, never a dial position |
| `useCustomPrompts().all` | `mine` and `theirsWaiting` | The partner's unwritten-to-me questions stay a surprise |
| — | `closer`, `{partner}` / `{me}` / `{memory}` tokens, `prepare()`, `packAvailability`, `AnswerPairView`, `TopicSwitches`, `DivePact`, `PromptComposer`, `PromptSettings` | Needed by the session arc, the memory pack, lazy content and the consent UI |
| `photo` form | In the type; no content, dealer excludes it, components degrade to text | Photo and doodle answers are "later" |

### 11.7 v1 versus later

**v1:** everything above: schema, 23 packs, linter, dials, joint switches, private mutes, Dive pact, daily
lanes with custom prompts and echoes, session arcs, materialised deals with swap / retire / hold / surface,
seven answer forms with input, view and pair view, the settings panel.

**Later:**

- More packs ("Close" behind `intimacy`, "Big Questions" behind `faith`, a `kids` deck), and the spicy tier
  behind `intimacy` plus `useMutualOptIn`.
- `photo` and doodle answer forms.
- Seasonal packs keyed to the couple's own dates (anniversary week, a visit countdown), which needs key dates
  passed in by the feature.
- Couple-written choice prompts; "send it tomorrow" priority for a custom prompt; Dive-depth custom prompts
  inside pact sessions.
- A per-person "low-energy day" preference that favours one-tap forms.
- Pack-level progress ("you've seen 31 of 40") and favourites.
- Server-side conditional reveal for dials and switches if the platform adds it, turning those courtesy
  boundaries into real ones.

### 11.8 Changes after the review

- Asked for by `us-decks`: a written question in sessions (4.7), `markOnDeal` with `deal.markShown` (3.4, 4.9) and
  `listPrompts` (3.2). All additions; deals made before them behave as they did.
- Daily seeds are built from the Raft and the Raft's day, never `dailySeed()`, so partners in different time zones
  propose the same card (3.4, 3.8). Callers only; the dealer is unchanged.
- `DealNotice` and `Deal.offline` (both already in the code) are now part of the public API (3.4, 3.7). The private-mutes risk is closed (11.5).
