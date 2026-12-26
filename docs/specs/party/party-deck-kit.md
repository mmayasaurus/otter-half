# `party-deck-kit` — Deck Kit

Kind: kit · Size: L · Priority 1 · Path: `src/kits/party-deck-kit/` · Depends on: platform only (`@/core/sdk`,
`@/core/services`, `@/core/ui`, `@/core/fx`). No domain kits. Every `party-*` module imports it.

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/party/_overview.md` (sections 3, 4.1, 6, 8).
Where this spec adds to the overview's API sketch, the addition is marked `// +` and listed in section 11.6.
All names, rules and sample content here are original.

---

## 1. Summary and fantasy

The Deck Kit is the card table under every Sandbar game: it knows what a card is, which cards this particular
couple may be dealt tonight, and how to deal so that both phones always hold the same cards and nothing comes
round twice until the whole deck has had its turn. It is also where the couple's comfort lives: each partner can
quietly fence off topics and privately choose whether warmer cards are welcome, and the kit applies the result
for both of them without ever saying whose choice it was. Over months the deck becomes theirs: cards they both
hearted form an Ours pile, cards they wrote for each other wash up as bottles, and finishing a deck brings in a
second tide instead of a dead end.

The kit has no route and no screen of its own. It exports types, one dealing hook, a few small state hooks, six
connected components and two bundled shared packs.

---

## 2. Modes and two-player model

The kit is used by features in every two-player model (sealed pair, async turns, live, shared board, one phone).
It has no turns and no realtime traffic of its own: **everything is synced documents**. No channel messages, no
presence, no compare-and-set (every write is an optimistic merge, increment or delete, so every operation works
offline and is queued).

### 2.1 What is shared, what is private

| State | Scope | Who writes | What each partner sees |
|---|---|---|---|
| Seen cards, cycle ("tide"), dealing cadence | shared per Raft | whoever deals | Identical progress on both phones. |
| Hearts | shared doc, one key per member | each partner their own key | My hearts, and the Ours pile (both hearted). **Never** the partner's one-sided hearts. |
| Save for later | shared, unattributed | either | The same saved pile. |
| "Not for us" (retire) | shared, unattributed | either | The card is simply gone for both. No name, no list in v1. |
| Bottles (custom cards) | shared docs with a `sealed` flag (honour system, as in PLATFORM section 7) | author | Author: their own bottles. Partner: a count only, until a bottle is dealt. |
| Tonight (together / apart, mood) | shared | either | Same on both; quietly lapses after 8 hours. |
| Pack toggles, "about us" facts | shared | either | Same on both. |
| **Topic fences, card kinds to leave out** | **private doc per member** + an unattributed union doc | each partner their own | Only my own choices. The union is never rendered. |
| **Warm / Hot switches** | platform mutual opt-in (kit-internal wrapper) | each partner their own | Only my own switch, plus whether warm cards are in play (`heatCap`). |
| Content flags | this device only | me | Nothing leaves the phone. |

### 2.2 Same cards on both phones

Only the member who creates a round calls `deal()`. The returned ids are written by the caller (play-kit session,
match state, room document) and every phone turns them back into cards with `resolve(ids)`. The kit never
derives "the next card" independently on two phones.

Both partners may create rounds at the same moment, even offline. To keep those rounds from drawing the same
cards, the two members walk the cycle order from opposite ends: the member whose id sorts first walks from the
front, the other from the back (section 4.4). Collisions are then impossible until fewer cards remain than the
two in-flight deals need.

### 2.3 Partner away or offline

Nothing in the kit waits for the partner or the network.

- **Dealing** works from the local cache: packs are bundled and precached, seen sets and comfort state are read
  from the cached documents, seen marks are queued writes.
- **Marks, bottles, Tonight, pack toggles, fences, switches** are optimistic queued writes.
- **Stale comfort.** If the partner fenced a topic or switched Warm off while this phone could not know yet,
  this phone may deal a card that is no longer welcome. The safety net is `resolve()`: once the change arrives,
  that card resolves as `resting` on **both** phones and is treated as a free skip (section 4.9). A fenced topic
  therefore never appears on the phone of the partner who fenced it, and disappears from the other phone as soon
  as it syncs.
- **Not paired yet** (`usePartner() === null`): decks deal normally for one; `heatCap` is 1; bottles can be
  written and wait; the front-walker rule applies to the only member.
- The kit sends **no notifications**. A waiting bottle is discovered in play, never announced.

### 2.4 The attribution law (applies to every file in the kit and every consumer)

No screen, toast, log line, notification, feed post, stat or exported value may let one partner read the other's
fence, avoided card kind or switch. Concretely:

1. The union document and the partner half of the mutual opt-in are read in exactly one file each
   (`store/fenceStore.ts`, `store/consent.ts`) and never reach a component or a public return value, except as
   the anonymous effects `heatCap`, `eligible`, and `resting`.
2. Copy for any card or pack that is unavailable uses one neutral word, **resting**, whatever the cause (fence,
   heat, retired, removed in an update).
3. Counts shown to users are fence-blind (section 4.10). `remaining()` and `available()` are for logic only and
   are never rendered as numbers.
4. Nothing is rewarded, posted or recorded for raising or lowering depth or heat, for fencing, or for skipping.

---

## 3. Public API

Everything below is exported from `src/kits/party-deck-kit/index.ts` and nothing else is. `MemberId` is the
platform member id (`string`); `ServerTime` is epoch milliseconds from `now()`; `ModuleId` is a feature id string.

### 3.1 Tags and cards

```ts
export type Depth = 1 | 2 | 3 | 4;                       // Splash · Wade · Swim · Dive
export type Heat = 0 | 1 | 2 | 3;                        // Sweet · Flirty (default cap) · Warm · Hot
export type Mood = 'playful' | 'silly' | 'cozy' | 'nostalgic' | 'dreamy' | 'romantic'
                 | 'reflective' | 'grateful' | 'competitive' | 'adventurous';
export type Setting = 'anywhere' | 'together' | 'apart';
export type Topic = 'family' | 'loss' | 'money' | 'body' | 'kids' | 'faith' | 'exes' | 'health'
                  | 'alcohol' | 'work' | 'conflict' | 'intimacy';
export type Need = 'shared-history' | 'cohabiting' | 'voice' | 'drawing' | 'movement' | 'camera'
                 | 'props' | 'both-online';
export type AvoidableNeed = 'movement' | 'voice' | 'camera' | 'drawing';           // + private "leave out" kinds

export interface CardTags {
  depth: Depth;
  heat: Heat;
  category?: string;                 // one primary category from the deck's own list
  mood?: Mood[];                     // 1–2
  setting?: Setting;                 // default 'anywhere'
  minutes?: 1 | 3 | 10;              // expected talk time; default 3 when absent
  topics?: Topic[];                  // drives fences
  needs?: Need[];                    // card is hidden when a need is unmet
}
/** P is the game's own payload. Plain prompts use { text }. */
export type Card<P = { text: string }> =
  { id: string; rev?: number; retired?: boolean; followUps?: string[] } & CardTags & P;

export const DEPTH_NAMES: Record<Depth, string>;         // Splash, Wade, Swim, Dive
export const HEAT_NAMES: Record<Heat, string>;           // Sweet, Flirty, Warm, Hot
export const TOPIC_LABELS: Record<Topic, string>;        // section 6.4
export const MOOD_LABELS: Record<Mood, string>;
export function tideName(cycle: number): string;         // + 'first tide', 'second tide', 'third tide', 'tide 4' …
```

### 3.2 Packs and decks

```ts
export interface PackDef<P> {
  id: string; title: string; blurb: string;
  kind: 'core' | 'theme' | 'season' | 'bond' | 'warm' | 'hot';
  maxHeat: Heat;                     // core/theme/season/bond: 0 or 1 · warm: 2 · hot: 3
  optIn?: boolean;                   // starts switched off (theme and season packs)
  unlock?: { bondLevel?: number; raftAgeDays?: number };
  count: number;                     // authored size, shown before the pack is loaded
  load: () => Promise<Card<P>[]>;    // dynamic import of bundled data
}
export interface DeckDef<P> {
  id: string;                        // '<module-id>.<deck>', e.g. 'party-rather.dilemmas'; <= 40 chars
  title: string;
  packs: PackDef<P>[];
  custom?: { maxLen?: number; rate?: number; fromCustom: (c: CustomCard) => Card<P> };
  spacing?: { noRepeatCategory?: boolean; noConsecutiveDive?: boolean; wildcardEvery?: [number, number] };
  buckets?: number;                  // + seen-set buckets; default ceil(sum of pack counts / 250), min 1
  ceremony?: boolean;                // + default true; false = cycles roll over silently (shared packs, tiny decks)
}
export interface Deck<P> { readonly def: DeckDef<P> }
export function defineDeck<P>(def: DeckDef<P>): Deck<P>;
```

`defineDeck` validates once at module load and throws on: empty `packs`, duplicate pack ids, an id that is not
`<module-id>.<name>` in `[a-z0-9.-]`, a `warm`/`hot` pack whose `maxHeat` is not 2/3, a non-heat pack with
`maxHeat > 1`, `wildcardEvery` not `2 <= lo <= hi`. Defaults: `spacing.noRepeatCategory = true`,
`spacing.noConsecutiveDive = true`, no wildcards unless `wildcardEvery` is given, `custom.maxLen = 140`,
`custom.rate = 8`.

### 3.3 Dealing

```ts
export interface DealFilter {
  depth?: [Depth, Depth];            // inclusive
  moods?: Mood[];                    // hard filter: the card must carry one of these
  minutesMax?: 1 | 3 | 10;
  categories?: string[];
  packs?: string[];
  include?: { custom?: boolean | 'partner';           // + 'partner': only bottles the other member wrote
    ours?: boolean; wildcards?: boolean; saved?: boolean /* + */ };
  have?: Need[];                     // + what this round can offer: 'both-online', 'voice', 'drawing', 'camera'
}

export type Dealt<P> =
  | { id: string; source: 'pack' | 'custom' | 'ours' | 'saved' | 'reask'; card: Card<P>;
      authorId?: MemberId;           // custom cards only; show the name only after the round's reveal
      again?: boolean }              // + true when this card was already seen in this tide (section 4.5)
  | { id: string; source: 'wildcard'; card: Card<Wildcard> }
  | { id: string; source: 'resting'; stale?: boolean };   // + only from resolve(): never render; a free skip for both

export class DeckLoadError extends Error {}               // + a pack failed to import

export interface DeckHandle<P> {
  status: 'loading' | 'ready' | 'error';
  retry(): void;                                          // + re-run loading after 'error'
  total: number; seen: number;                            // display approximations, fence-blind (section 4.10)
  progress: number;                                       // + 0..1 through the current tide
  cycle: number;                                          // 1 = first tide
  /** Next n cards: applies Tonight, fences, heat cap, needs, pack toggles, spacing, the wildcard cadence and
   *  the bottle mix, records them as seen and returns them. Call it only when creating a round, and store the
   *  ids in the round document. n is 1..30. Never contains duplicates. Never returns 'resting'. */
  deal(n: number, filter?: DealFilter): Promise<Dealt<P>[]>;
  /** Stored ids back into cards, same length and order as ids. Cards that may no longer be shown come back
   *  as { source: 'resting' }. */
  resolve(ids: string[]): Promise<Dealt<P>[]>;
  remaining(filter?: DealFilter): number;                 // fresh cards dealable now; logic only, never rendered
  available(filter?: DealFilter): number;                 // + fresh + repeatable; deal(n) returns min(n, available)
  /** + Nobody engaged: comes back once at the back of the tide. `quiet`: put back as if never dealt (4.7). */
  skip(cardId: string, opts?: { quiet?: boolean }): Promise<void>;
  heart(cardId: string, on: boolean): Promise<void>;
  saveForLater(cardId: string, on: boolean): Promise<void>;
  retire(cardId: string): Promise<void>;                  // "not for us", unattributed
  flag(cardId: string, why: 'wrong' | 'assumes' | 'dull'): void;   // device-local content note
  hearts: { mine: ReadonlySet<string>; ours: ReadonlySet<string> };
  saved: ReadonlySet<string>;                             // + the shared save-for-later pile (card ids)
  justCompletedCycle: boolean;                            // true until this member closes the ceremony
}
export function useDeck<P>(deck: Deck<P>): DeckHandle<P>;
/** + Live version of resolve() for screens: re-evaluates when comfort, marks, custom cards or loaded packs
 *  change, so a card that starts resting disappears without a reload. Same length and order as ids. */
export function useResolved<P>(deck: Deck<P>, ids: readonly string[]):
  { status: 'loading' | 'ready' | 'error'; cards: Dealt<P>[] };
```

### 3.4 Pure logic (unit-tested, no platform imports)

```ts
export interface DealContext {
  tonight: Tonight | null;           // null when unset or older than 8 hours
  fences: ReadonlySet<Topic>;        // the union
  heatCap: Heat;
  bondLevel: number; raftAgeDays: number;
  packsOn: ReadonlySet<string>;
  needsMet: ReadonlySet<Need>;       // + from needsMet()
  retiredIds: ReadonlySet<string>;   // + "not for us" marks
}
export function needsMet(i: { tonight: Tonight | null; facts: RaftFacts; raftAgeDays: number;
  have?: Need[]; avoided: ReadonlySet<AvoidableNeed> }): Set<Need>;                                   // +
export function packActive<P>(pack: PackDef<P>, ctx: DealContext): boolean;                           // +
export function eligible<P>(card: Card<P>, filter: DealFilter | undefined, ctx: DealContext): boolean;
export function orderForCycle(ids: string[], seed: string, cycle: number, guard: string[]): string[];
export function pickDeal<P>(pool: Card<P>[], seen: ReadonlySet<string>, order: string[], n: number,
  spacing: DeckDef<P>['spacing'], lastDealt: Card<P>[],
  opts?: { skipped?: ReadonlySet<string>; prevSeen?: ReadonlySet<string>; age?: (id: string) => number;
           trail?: ReadonlySet<string>; preferMood?: Mood; repeats?: boolean /* default true */ }): Card<P>[];
export function hash32(s: string): number;                                                            // +

export interface LintIssue { cardId: string; rule: string; detail: string; level: 'error' | 'warn' /* + */ }
export function lintDeck<P>(cards: Card<P>[], opts?: {
  textOf?: (c: Card<P>) => string;   // default: (c as any).text
  trivia?: boolean;                  // 140-char limit, time-sensitive rule on, pronoun rule off
  maxLen?: number;                   // + overrides 120 / 140
  maxHeat?: Heat;                    // + the pack's maxHeat; a hotter card is an error
  categories?: string[];             // + the deck's category list; unknown category is an error
  require?: ('category' | 'mood' | 'minutes')[];   // + tags that are errors when missing (default: warnings)
}): LintIssue[];
```

### 3.5 Comfort, Tonight, packs

```ts
export interface Comfort {
  myFences: ReadonlySet<Topic>;
  setFence(topic: Topic, on: boolean): Promise<void>;
  myAvoids: ReadonlySet<AvoidableNeed>;                                    // +
  setAvoid(need: AvoidableNeed, on: boolean): Promise<void>;               // +
  mySwitches: { warm: boolean; hot: boolean };
  setSwitch(tier: 'warm' | 'hot', on: boolean): Promise<void>;
  heatCap: Heat;                      // 1, or 2 when both switched Warm, or 3 when both also switched Hot
}
export function useComfort(): Comfort;

export interface Tonight { setting: 'together' | 'apart'; mood?: Mood; setAt: ServerTime }
export function useTonight(): {
  tonight: Tonight;                   // when not set: { setting: 'apart', setAt: 0 }
  isSet: boolean;                     // + false when never set or older than 8 hours
  set(patch: Partial<Omit<Tonight, 'setAt'>>): Promise<void>;
  clear(): Promise<void>;             // +
};
export interface RaftFacts { home: boolean; history: boolean }             // + shared "about us" facts
export function useRaftFacts(): { facts: RaftFacts; set(patch: Partial<RaftFacts>): Promise<void> };   // +
export function usePackToggles(deck: Deck<unknown>): {
  on: ReadonlySet<string>; toggle(packId: string, on: boolean): Promise<void> };
export function useDeckTotals(): { decksCompleted: number; ours: number;   // + for the Sandbar hub
  bottlesWritten: number; bottlesForMe: number };
export function useKnownDecks(): readonly Deck<unknown>[];   // + every deck defined so far in this page session
```

`useKnownDecks` re-renders when a lazily loaded game defines its deck. A game nobody has opened since the page loaded is
not in the list: finding out would mean loading its code.

### 3.6 Bottles (custom cards)

```ts
export interface CustomCard { id: string; deckId: string; authorId: MemberId; text: string;
  extra?: Record<string, string>; sealed: boolean; createdAt: ServerTime; dealtAt?: ServerTime;
  tags?: { depth?: Depth; setting?: Setting; topics?: Topic[] } }          // + optional author tags
export function useCustomCards(deckId: string): {
  mine: CustomCard[];                 // everything I wrote for this deck, newest first
  partnerWaiting: number;             // partner's bottles not yet dealt: a count only, never the text
  shared: CustomCard[];               // + partner's cards I may read: already dealt, or written unsealed
  add(text: string, opts?: { sealed?: boolean; extra?: Record<string, string>;
    tags?: CustomCard['tags'] }): Promise<void>;
  update(id: string, text: string, extra?: Record<string, string>): Promise<void>;   // author only
  remove(id: string): Promise<void>;                                                  // author only
};
export interface BottleSlot { deckId: string; moduleId: ModuleId; label: string; hint: string;
  placeholder: string;
  fields?: { key: string; label: string; options?: string[]; maxLen?: number; required?: boolean }[];
  maxLen?: number;                    // + default 140
  noText?: boolean }                  // + the card is made only of fields (e.g. two options)
export const BOTTLE_SLOTS: BottleSlot[];
export function bottleSlot(deckId: string): BottleSlot | undefined;       // +
```

### 3.7 Shared packs

```ts
export type Wildcard = { text: string; act: 'say' | 'do' | 'draw' | 'timer'; seconds?: number };
export const wildcardDeck: Deck<Wildcard>;                // id 'party-deck-kit.wildcards', 120 cards, ceremony off
export const surfacingDeck: Deck<{ text: string }>;       // id 'party-deck-kit.surfacing', 60 cards, ceremony off
```

### 3.8 Connected components

All are self-contained (they call the hooks above), render with `@/core/ui` components and semantic tokens, and
take no data props beyond what is listed.

```ts
export function CardMenu(p: { deck: Deck<unknown>; cardId: string;
  authorId?: MemberId;                 // + pass for custom cards; changes the menu (section 3.9)
  onRetired?: () => void }): JSX.Element;                 // + caller advances past the card
export function ComfortPanel(): JSX.Element;
export function PackShelf(p: { deck: Deck<unknown> }): JSX.Element;
export function DeckProgress(p: { deck: Deck<unknown>; compact?: boolean }): JSX.Element;
export function BottleEditor(p: { slot: BottleSlot; editId?: string /* + */; onSaved?: () => void;
  onDraft?: (fields: Record<string, string>) => void /* + the slot's fields as they stand, for a preview */ }): JSX.Element;
export function DeckCompleteCeremony(p: { deck: Deck<unknown>; onClose: () => void }): JSX.Element;
```

### 3.9 Component behaviour

**`CardMenu`** — an `IconButton` ("Card options", three dots) that opens a `Menu`; a long press on the parent
card may also open it (the feature wires that by forwarding a ref; the kit only supplies the button).

| Item | Shown for | Behaviour |
|---|---|---|
| Heart / Hearted | every card | Toggles my heart. If this makes both hearts: toast "That one's in your Ours pile." Never shows whether the partner has hearted it. |
| Save for later / Saved | every card | Toggles the shared saved mark. Toast "Saved for later." |
| Not for us | pack cards and wildcards | `confirmDialog`: title "Retire this card?", body "It won't be dealt again for either of you. No one is told who chose.", buttons "Retire it" / "Keep it". Then toast "Gone. Plenty more in the sea." with an **Undo** action for 8 seconds; calls `onRetired`. |
| Something's off | pack cards and wildcards | Sheet with three choices: "Has a mistake" (`wrong`), "Assumes something about us" (`assumes`), "Just dull" (`dull`), then two buttons: "Just note it" and "Note it and retire the card". Toast "Noted on this phone." |
| Edit / Remove | my own custom card | Opens `BottleEditor` in a sheet with `editId` / confirms and removes. |

For a partner's custom card the menu has only Heart and Save for later. States: while the deck is `loading` the
button is disabled; errors from writes are handled by the platform's global toast.

**`ComfortPanel`** — a column of four `Section`s for use inside the Sandbar's settings screen or a `Sheet`.

1. **Topics to leave out** (private). Collapsed by default behind a row "Only you can see this. Tap to open", so
   a glance at the phone shows nothing. Open: 12 `Chip`s (labels in section 6.4), pressed = fenced, each with
   `aria-pressed`. Note below: "Cards on these topics quietly stay in the box for both of you. The app never says
   who set what, and you can change your mind any time."
2. **Kinds of cards to leave out** (private, same collapsed behaviour): four `Switch`es: "Moving about",
   "Speaking aloud", "Taking photos", "Drawing".
3. **Warmer cards** (private): `Switch` "Warm" with the description "Attraction, desire and intimacy, in plain,
   non-graphic words." and the note "Private. Warm cards come into play only if you both choose them. If either
   of you switches off, they rest again straight away and nothing is announced." When `heatCap >= 2` one extra
   line appears: "Warm cards are in play." Nothing else ever reflects the partner's side: no "waiting", no hint.
   The "Hot" switch row is rendered only when `TIERS_AVAILABLE.hot` is true (it is `false` in v1 because no Hot
   pack ships; the storage and `heatCap` logic are complete). The Hot switch is disabled until my Warm is on.
4. **About us** (shared, labelled "You both see and can change these"): `Switch` "We share a home" and `Switch`
   "We go back a year or more". They only widen which cards can be dealt.

Empty or loading: switches render from the local cache at once (no spinner). Not paired yet: the Warm note gains
the sentence "It will matter once your partner has joined."

**`PackShelf`** — a list of the deck's packs as `ListRow`s: title, blurb, authored `count` ("90 cards"), and one of
four right-hand states:

| State | When | Control |
|---|---|---|
| In play | active | `Switch` on. Switching off the last active pack is refused with toast "Keep at least one pack in play." |
| Off | toggled off (or `optIn` and never switched on) | `Switch` off |
| Opens at Bond level N / Opens on day N | `unlock` not met | lock icon, no switch; text states the condition |
| Resting | `kind` is `warm` or `hot` and `heatCap` is below it | "zz" badge, no switch. Tap opens a sheet: "Warm packs come into play when you have both chosen Warm in Comfort. Nobody sees the other's choice." with a button "Open Comfort" that calls `nav.open('party-sandbar', '/comfort')`. |

The Resting state depends only on `heatCap`, which both partners can already infer; it is identical on both
phones. Hot packs are not listed at all while `TIERS_AVAILABLE.hot` is false.

**`DeckProgress`** — a wave-fill meter driven by `progress`, the tide name, and a phrase instead of numbers
(section 4.10): "First tide · about halfway". `compact` renders only the meter (24 px high) with the phrase as
its accessible label. Loading: a `Skeleton` bar. It shows no counts.

**`BottleEditor`** — a form for one slot: the slot `label` as title, `hint` as helper text, a `TextArea` with the
slot `placeholder` and a live counter ("23 / 140"), the slot's extra `fields` (`TextField` or `Select`), a
`Switch` "Keep it a surprise" (default on; maps to `sealed`), and a collapsed "Add tags" row holding a depth
`SegmentedControl` (default Wade), a setting `SegmentedControl` (Anywhere / Together / Apart) and optional topic
`Chip`s under "Touches on…". Primary button "Cork it" (edit mode: "Save"). Validation messages: under 3
characters "A few more words and it's a card."; over the limit the counter turns `text-bad` and the button
disables; at 30 waiting bottles for this deck "Thirty bottles are already drifting. Let a few wash up first."
After saving: the form clears, toast "Corked. It will wash up when it's ready.", `onSaved()`.

**`DeckCompleteCeremony`** — a full-screen `Dialog` shown by features when `justCompletedCycle` is true
(section 4.8, section 8). Title "You finished the deck." Body "Every card in {deck title} has had its turn.
The second tide is in: reshuffled, with a few more bottles in the mix." From the fourth tide on it says "Tide 4 is
in". The words about bottles appear only when the deck has a slot and at least one bottle; otherwise it
ends "reshuffled and ready." Small figures: cards hearted by both, tides completed and, for a deck with a slot, bottles
washed up. Primary "Bring in the tide": the water runs out first (0.8 seconds, less with reduced motion), then the
kit records that this member has seen it and calls `onClose`. Leaving the screen in between counts as seen.
Secondary "Write a bottle for it" when the deck has a slot (opens `BottleEditor` in a sheet).

### 3.10 Usage examples

Defining a deck (in a feature):

```ts
// src/features/party-deep-dive/deck.ts
import { defineDeck, type Card, type CustomCard } from '@/kits/party-deck-kit';
export type Talk = { text: string };
export const talkDeck = defineDeck<Talk>({
  id: 'party-deep-dive.cards',
  title: 'Deep Dive',
  packs: [
    { id: 'core', title: 'The main deck', blurb: 'Ninety cards at every depth.', kind: 'core', maxHeat: 1,
      count: 360, load: () => import('./content/core').then(m => m.cards) },
    { id: 'cozy', title: 'Cozy Season', blurb: 'Blankets, soup and slow evenings.', kind: 'theme', maxHeat: 1,
      optIn: true, count: 40, load: () => import('./content/cozy').then(m => m.cards) },
    { id: 'warm', title: 'Warm Currents', blurb: 'Closer conversations.', kind: 'warm', maxHeat: 2,
      count: 40, load: () => import('./content/talk.warm').then(m => m.cards) },
  ],
  custom: { fromCustom: (c: CustomCard): Card<Talk> => ({ id: c.id, depth: 2, heat: 0, text: c.text }) },
  spacing: { wildcardEvery: [6, 8] },
});
```

Creating a round and showing it on both phones:

```tsx
const deck = useDeck(talkDeck);

async function startRound() {                       // only on the creator's phone
  const dealt = await deck.deal(5, { depth: [1, 3], minutesMax: 3 });
  await createSession({ moduleId: 'party-deep-dive', mode: 'talk', pace: 'async', reveal: 'per-step',
    config: {}, steps: dealt.map(d => d.id) });     // ids only
}

function Step({ id }: { id: string }) {             // on both phones
  const { status, cards } = useResolved(talkDeck, [id]);
  const d = cards[0];
  if (status !== 'ready' || !d) return <Skeleton />;
  if (d.source === 'resting') return <RestingStep />;        // feature: auto-advance, see 4.9
  if (d.source === 'wildcard') return <WildcardStep card={d.card} />;
  return <PromptCard text={d.card.text} depth={d.card.depth}
           actions={<CardMenu deck={talkDeck} cardId={d.id} authorId={d.authorId} />} />;
}
```

Other calls:

```ts
deck.deal(8, { include: { ours: true } });          // play the Ours pile as its own deck
deck.deal(1, { include: { wildcards: false, custom: false }, have: ['both-online', 'voice'] });
await deck.skip(cardId);                            // both passed: it comes back once, later
const closer = (await surfacing.deal(1))[0];        // surfacing = useDeck(surfacingDeck)
if (deck.justCompletedCycle) show(<DeckCompleteCeremony deck={talkDeck} onClose={next} />);
```

Content test (every feature, every content file):

```ts
import { lintDeck } from '@/kits/party-deck-kit';
import { cards } from './core';
test('core pack is clean', () => {
  const errors = lintDeck(cards, { maxHeat: 1, categories: CATEGORIES, require: ['category', 'mood'] })
    .filter(i => i.level === 'error');
  expect(errors).toEqual([]);
});
```

---

## 4. Rules and mechanics

### 4.1 Constants (`constants.ts`)

| Name | Value | Meaning |
|---|---|---|
| `CARD_MAX_LEN` / `TRIVIA_MAX_LEN` | 120 / 140 | lint limits (code points) |
| `CUSTOM_MIN_LEN` / `CUSTOM_MAX_LEN` | 3 / 140 | bottle text, after cleaning |
| `CUSTOM_FIELD_MAX` | 60 | default limit for a slot field |
| `MAX_WAITING_BOTTLES` | 30 | undealt bottles per author per deck |
| `MAX_CUSTOM_PER_DECK` | 300 | all custom cards per deck (both authors) |
| `CUSTOM_RATE` / second tide | 8 / 6 | average one waiting bottle per this many cards (`rate`, `max(3, rate - 2)`) |
| `GUARD` / `TRAIL` | 20 / 20 | reshuffle guard size; length of the last-dealt trail |
| `TONIGHT_TTL_MS` | 28 800 000 | 8 hours |
| `HISTORY_DAYS` | 180 | Raft age that satisfies `shared-history` on its own |
| `DEAL_MAX` | 30 | largest `n` |
| `BUCKET_TARGET` | 250 | ids per seen document (soft) |
| `CEREMONY_MIN_CARDS` | 40 | smallest tide that earns the completion reward |
| `UNDO_MS` | 8000 | retire undo window |
| `FLAGS_MAX` | 500 | device-local flags kept (oldest dropped) |
| `DEFAULT_HEAT_CAP` | 1 | Flirty |
| `TIERS_AVAILABLE` | `{ warm: true, hot: false }` | which switch rows the panel shows |

### 4.2 Ids

- Pack cards: `<prefix>-<4 digits>` (`/^[a-z]{2,6}-\d{4}$/`), unique within a deck, never renumbered or reused.
  A wording fix bumps `rev`; a change of meaning takes a new id; a withdrawn card keeps its id with
  `retired: true`.
- Wildcards: prefix `wild-`. Surfacing cards: prefix `surf-`.
- Custom cards are dealt under the id `btl_<docId>` (document id from `newId()`).
- `resolve` routes by prefix: `wild-` → wildcard deck, `btl_` → custom collection, anything else → this deck's
  packs. Pack decks therefore must not use the prefixes `wild` or `btl`.

### 4.3 Which cards may be dealt

**Pack is active** (`packActive`) when all hold: its toggle is on (default on, or off when `optIn`);
`bondLevel >= unlock.bondLevel` and `raftAgeDays >= unlock.raftAgeDays` where given; `kind !== 'warm'` or
`heatCap >= 2`; `kind !== 'hot'` or `heatCap >= 3`. Data files of `warm` and `hot` packs are imported **only**
while the pack is active; they are never imported to count, lint at runtime, or resolve.

**Card is eligible** (`eligible(card, filter, ctx)`) when all hold, checked in this order:

1. `card.retired` is not true and `card.id` is not in `ctx.retiredIds`.
2. `card.heat <= ctx.heatCap`.
3. No entry of `card.topics` is in `ctx.fences`.
4. Setting: `card.setting ?? 'anywhere'` is `'anywhere'`, or `ctx.tonight` is not null and
   `ctx.tonight.setting === card.setting`. (With Tonight unset only "anywhere" cards are dealt.)
5. Every entry of `card.needs` is in `ctx.needsMet`.
6. `filter.depth`: `lo <= card.depth <= hi`.
7. `filter.moods` (non-empty): `card.mood` shares at least one entry.
8. `filter.minutesMax`: `(card.minutes ?? 3) <= minutesMax`.
9. `filter.categories` (non-empty): `card.category` is in it.

`filter.packs` is applied by the pool builder (a card does not know its pack). Checks 1–3 plus the two permanent
needs are the **standing** checks; `resolve` re-applies exactly those (section 4.9).

**Needs** (`needsMet`):

| Need | Met when |
|---|---|
| `shared-history` | `facts.history` or `raftAgeDays >= 180` |
| `cohabiting` | `facts.home` |
| `voice` | (Tonight is set to together, or `have` includes `voice`) and nobody avoids `voice` |
| `drawing` | (Tonight together, or `have` includes `drawing`) and nobody avoids `drawing` |
| `movement` | Tonight together and nobody avoids `movement` |
| `props` | Tonight together |
| `camera` | `have` includes `camera` and nobody avoids `camera` |
| `both-online` | `have` includes `both-online` |

"Nobody avoids" reads the anonymous union of both partners' private "leave out" kinds.

**Tonight's mood chip is a preference, not a filter.** It reorders candidates (section 4.5) so matching cards come
first; it can never empty a deck. An explicit `filter.moods` from a game is a hard filter.

**Custom cards** enter with `id = 'btl_' + docId` and tags `depth = tags.depth ?? 2`, `heat = 0`,
`setting = tags.setting ?? 'anywhere'`, `topics = tags.topics`, `category = 'bottle'`, `minutes = 3`, whatever
`fromCustom` returned for those fields; only the payload fields are taken from `fromCustom`. Partner-written text is outside the heat tiers (it is a message between
the two of them), but fences apply to any topics the author tagged.

### 4.4 Order of a tide

Seed: `seed = space.id + ':' + deckKey` (no document; identical on both phones). `deckKey` is the deck id, or
`<deckId>.ours` for the Ours pile.

```ts
export function hash32(s: string): number {           // frozen: changing it reshuffles every couple's decks
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}
```

`orderForCycle(ids, seed, cycle, guard)`:

1. Sort `ids` ascending by `hash32(seed + '|' + cycle + '|' + id)`, ties by `id`. (A hash ordering, not a
   shuffle: adding or removing a card in a content update inserts or drops it without moving any other card.)
2. If `guard` is empty, return. Otherwise let `G` = ids that are in `guard`, `N` = the others in order,
   `E = min(20, floor(|N| / 2))`. Return `N[0, E)`, then every remaining id (`N[E, |N| - E)` and `G`) in their
   order from step 1, then `N[|N| - E, |N|)`. The last 20 dealt cards therefore cannot be among the first 20
   **or** the last 20 of a new tide (both ends matter because the partners walk from opposite ends).

The order is computed over every id currently in the pool (active packs plus custom cards that have already been
dealt at least once). The engine hands `pickDeal` this order as is for the member whose id sorts first among
the Raft's members, and reversed for the other.

### 4.5 `deal(n, filter)` step by step

Runs on the dealer's phone only. Reads are from the local cache; all writes are optimistic.

0. Reject `n` outside 1..30 with `RangeError`. If `status` is `loading`, wait for `ready`; if `error`, reject with
   `DeckLoadError`.
1. Build `ctx` from the cached documents: effective Tonight (`null` when `setAt === 0` or
   `now() - setAt >= TONIGHT_TTL_MS`), fence union, avoid union, `heatCap`, wallet level as `bondLevel`,
   `raftAgeDays = floor((now() - space.createdAt) / 86 400 000)`, pack toggles, facts, retired marks.
2. **Mode.**
   - `include.ours`: the pool is every card (pack or custom) hearted by both members, filtered by `eligible`;
     state lives under `deckKey = <deckId>.ours`; no wildcards, no bottles, no ceremony; `source: 'ours'`.
   - `include.saved`: the pool is every card with the saved mark, filtered by `eligible`, in the order the marks
     were made; dealing one clears its saved mark; nothing else is recorded; `source: 'saved'`.
   - otherwise the normal mode below.
3. **Pool** = cards of active packs (restricted to `filter.packs` if given) plus, unless `include.custom` is
   `false`, custom cards of this deck with `dealtAt` set; keep those passing `eligible(card, filter, ctx)`. With
   `include.custom === 'partner'` the dealer's own bottles are left out here and in step 4.
4. **Plan the slots.** For each of the `n` slots in turn, using the counters in the cycle document:
   - *Wildcard* if the deck has `wildcardEvery`, `include.wildcards !== false`, the previous slot was not a
     wildcard or bottle, and `sinceWild >= wildAt - 1`, where
     `wildAt = lo + hash32(seed + '|w|' + wilds) % (hi - lo + 1)`. Draw one card from `wildcardDeck` through the
     same engine with filter `{ depth: [1, 2], minutesMax: filter.minutesMax, have: filter.have,
     include: { wildcards: false, custom: false } }`. On success set `sinceWild = 0`, `wilds += 1`. If the
     wildcard deck has nothing eligible, the slot becomes a normal card and the counters are left alone.
   - else *Bottle* if `include.custom !== false`, the deck has `custom`, the previous slot was not a wildcard or
     bottle, at least one **waiting bottle** (custom card of this deck without `dealtAt`, by either author,
     passing `eligible` with no filter) exists, and `sinceBottle >= gap`, where `r` is the rate (8; in tide 2 and
     later `max(3, r - 2)`) and `gap = r - 3 + hash32(seed + '|b|' + bottles) % 5` (so 5..9, or 3..7 later; one
     bottle per `r` cards on average). Take the oldest waiting bottle by `createdAt`. Set `sinceBottle = 0`,
     `bottles += 1`.
   - else a *card* slot. `sinceWild += 1`; `sinceBottle += 1` only if a waiting bottle exists.
5. **Fill the card slots** with `pickDeal` (section 4.6) in up to three passes:
   a. fresh and skipped-waiting cards only (`repeats: false`);
   b. if slots are still empty and the tide is now complete (section 4.8, counting the cards just picked as
      seen): roll over and run pass (a) again in the new tide;
   c. if slots are still empty (the caller's filter is exhausted but the tide is not complete, or the new tide
      is exhausted too): fill from the repeat tier.
   If slots are still empty after that, the deal is shorter; a deal never pads with duplicates.
6. **Record**, in one `db.batch` of plain merges and increments (no `ifRev`, so it is optimistic):
   - seen entries for each dealt pack or custom card in this tide's bucket documents (section 5.2);
   - `dealtAt: now()` on a bottle dealt for the first time;
   - the cycle document: `inc n` by the number dealt, `last` (trail of the 20 most recent ids, newest last),
     `sinceWild`, `wilds`, `sinceBottle`, `bottles`;
   - the wildcard deck's own seen entry and cycle document for a wildcard.
7. **Completion check** (section 4.8) once more after recording, so a deal that used the last fresh card rolls
   the tide over even when every slot was filled.
8. Return the `Dealt` list in slot order. `again` is true for cards taken from the repeat tier.

`remaining(filter)` = number of pool cards (step 3) whose state is fresh or skipped-waiting.
`available(filter)` = pool size. Both are synchronous over the cached state and return 0 while loading.

### 4.6 `pickDeal`

Inputs: `pool` (already eligible), `seen` (ids dealt in this tide and not waiting to return), `order` (oriented
for this dealer), `n`, `spacing`, `lastDealt` (most recent last; only the final element is used), and `opts`:
`skipped` (ids skipped once and waiting to return), `prevSeen` (ids seen in the previous tide; absent in tide 1),
`age(id)` (the deal counter value when the card was last dealt), `trail` (the last 20 dealt ids), `preferMood`.

Each pool card gets a sort key, compared field by field, lower first:

1. **Tier**: 0 fresh (not in `seen`, not in `skipped`) · 1 skipped-waiting · 2 repeat (in `seen`).
   Repeat-tier cards in `trail` are excluded entirely, and the whole repeat tier is excluded when
   `opts.repeats === false`.
2. **Mood miss** (tiers 0 and 1 only): 0 if `preferMood` is unset or the card's `mood` includes it, else 1.
3. **Carry-over** (tier 0 only, when `prevSeen` is given): 0 if the card was *not* seen in the previous tide,
   else 1. Cards a couple never reached last tide come first in the next.
4. Tiers 0 and 1: position in `order`. Tier 2: `age(id)` ascending (longest ago first), then position in `order`.

Selection, slot by slot: let `prev` be the card picked for the previous slot, or `lastDealt.at(-1)` for the first.
Take the first remaining candidate in key order that does not break spacing against `prev`:

- `noRepeatCategory`: both categories are defined and equal → breaks.
- `noConsecutiveDive`: both have `depth === 4` → breaks.

If every remaining candidate breaks spacing, take the first one anyway (spacing yields before the deal goes
short). A candidate passed over stays first in line for the next slot. Stop when `n` cards are picked or no
candidates remain. The function is pure and returns the picked cards in order.

Consequences worth testing: a card is never dealt twice in one call; no card repeats while any fresh or
skipped-waiting card passes the caller's filter; when a filter is exhausted (for example every Splash card has
been seen while deeper cards have not) the deal continues with the cards seen longest ago, never one of the last
20; skipped cards come back only after every fresh card that fits.

### 4.7 Skips, saves, retires, hearts

- **Skip.** Features call `skip(cardId)` when *nobody engaged* with a dealt card: both sealed a pass, the active
  player passed, or a shared talk card was waved on. State moves dealt → skipped-waiting, once. A card that has
  already come back (state "returned") ignores further skips until the next tide. A skip writes only that
  anonymous state: no counter, no member id, no stat, no reward change. A one-sided pass in a sealed pair is
  *not* a kit skip; the feature simply shows the other answer.
- **Quiet skip.** `skip(cardId, { quiet: true })` is for a pass the partner must not be able to notice. It takes back
  what dealing wrote: the card's entry leaves `seen`, its id leaves `last`, and a bottle dealt for the first time
  loses `dealtAt`, so that its author reads it as adrift again. The dealing phone alone remembers the card (5.2):
  there it waits like a skipped one, after everything fresh, and a bottle waits until the next tide. For the partner
  it is an ordinary fresh card or waiting bottle. Limits:
  - Once per card, member and tide. A card that had its turn before keeps it, and a second quiet skip leaves it as
    dealt; otherwise two people who both pass could never finish the deck.
  - A bottle goes back into the water only while its `dealtNo` equals its entry in the deck's running tide: the deal that
    found it is then the only one so far. From the Ours pile, the saved pile or a later turn it stays found.
  - The counters (`n`, the cadence) have moved. They name no card.
  - Between the deal and the pass the id is in the shared documents, and a tide that this very deal finished keeps it.
- **Which pile.** A skip changes the pile (the deck or its Ours pile) this phone last dealt the card from. If this phone did
  not deal it, or has been restarted since, that is the pile where it sits closest to the end of `last`; at the same
  distance, Ours. Right after a cold start a skip waits until the documents have been read.
- **Save for later** sets the shared `saved` mark. The card does not return at the back of the tide; it waits in
  the saved pile until someone plays `include.saved` or unsaves it.
- **Not for us** sets the shared `retired` mark. The card leaves every pool at once on both phones, resolves as
  `resting` in open and past rounds, and no longer counts toward a tide. Undo (8 seconds, from the toast) clears
  the mark. There is no retired list in v1.
- **Heart** sets `hearts[myId]`. `hearts.mine` = cards with my key; `hearts.ours` = cards with both members' keys.
  Removing my heart removes the card from Ours. A retired or fenced card stays out of the Ours pool until it is
  eligible again.
- **Flag** appends `{ deckId, cardId, rev, why, at }` to the device-local store (`idb-keyval` key
  `party-deck-kit.flags`, newest 500). Nothing is synced. A second flag for the same card and reason is ignored.
- **Wildcards inside another deck.** `skip`, `heart`, `saveForLater`, `retire` and `flag` called on any handle
  with a `wild-` id are routed to the wildcard deck's own state, so a retired wildcard is gone from every game.

### 4.8 Finishing a tide

The **tide universe** is: cards of active packs plus already-dealt custom cards that pass `eligible` with **no
filter** in the current context (so the current Tonight setting and the needs this round can offer count), with
`depth <= 3`. Dive cards never hold a tide open, because Dive is always a per-session choice; undealt Dive cards
carry into the next tide and come first there (carry-over rule in 4.6).

A tide is **complete** when the universe has at least one card and none of its cards is fresh or
skipped-waiting. The check runs after step 6 of every normal-mode deal.

Rollover (dealer's phone, plain merges, idempotent when both phones do it):

1. `done[cycle] = now()` in the cycle document. The current tide is always `1 + max(keys of done)`, so a stale
   offline write can never move a tide backwards.
2. If `ceremony !== false` and the universe held at least 40 cards: grant the completion reward and post the feed
   moment (section 7), both with the key `party-deck-kit:done:<deckId>:<cycle>`, where `<cycle>` is the tide that
   just finished. **This is the only place a finished deck is paid or posted.** Games add neither: they show
   `DeckCompleteCeremony` and may call play-kit's `rewardDeckComplete`, which only counts.
3. Delete seen documents of tides older than the one just finished (the finished tide is kept as `prevSeen`).
4. The new tide's order uses `guard = last` (the trail).

`justCompletedCycle` for a member = `ceremony !== false` and `cycle - 1 > (saw[myId] ?? 0)`.
`DeckCompleteCeremony` writes `saw[myId] = cycle - 1` when closed, so each partner sees the ceremony once per
tide, whenever they next open that deck, even days apart. The Ours pile, the saved pile, wildcards and surfacing
cards roll over silently.

In tide 2 and later: the label is `tideName(cycle)`, waiting bottles mix in at the higher rate, and everything
else is unchanged.

### 4.9 `resolve(ids)` and resting cards

For each id, in order:

| Case | Result |
|---|---|
| `btl_` id whose document exists | `{ source: 'custom', card, authorId }`, unless a standing check fails → resting |
| `btl_` id whose document was removed by its author | resting |
| `wild-` id | `{ source: 'wildcard', card }` after standing checks |
| id found in a loaded or loadable pack of this deck | `{ source: 'pack', card }` after standing checks (`'ours'`/`'saved'`/`again` are deal-time labels and are not reconstructed) |
| id that can only be in a `warm`/`hot` pack that is not active | resting (the file is **not** imported) |
| id found nowhere | resting with `stale: true` (this phone's bundle is older than the dealer's) |

Standing checks: not retired (content or mark), `heat <= heatCap`, no fenced topic, no avoided need. Tonight,
transient needs and pack toggles are **not** re-checked: a card dealt from a pack that was later switched off, or
when Tonight said "together", still resolves. To resolve, the kit loads any non-heat pack of the deck that is not
loaded yet, toggled on or not.

Because the standing checks read only shared state, both phones reach the same answer as soon as they have
synced. **Consumers must treat `resting` as a free skip for both partners**: do not render the card or its text,
do not ask for an answer, do not count it in any tally, and show the neutral line "This card is resting. On to
the next." (stage-kit `PromptCard` with that text is fine). With `stale: true` a feature may instead say "This
card arrives with the next app update." A round whose cards are all resting ends as an empty round with no
reward line. This rule is what makes "switching off is instant and silent" true for rounds already in flight and
for old rounds reopened from history.

### 4.10 Progress without leaks

- `total` = sum of the authored `count` of every active pack. It does not depend on fences, avoided kinds,
  retired cards or Tonight.
- `progress` = seen cards in the tide universe ÷ size of the tide universe (0 when the universe is empty).
- `seen` = `total` when `progress >= 1`; otherwise `clamp(round(progress × total), progress > 0 ? 1 : 0,
  total - 1)`. It is a scaled figure, so a partner's fence can never be read off as "the deck got 23 cards
  smaller".
- `DeckProgress` shows the tide name and a phrase, not numbers:

| `progress` | Phrase |
|---|---|
| 0 | "fresh deck" |
| up to 0.15 | "just dipped in" |
| up to 0.40 | "wading in" |
| up to 0.60 | "about halfway" |
| up to 0.85 | "well past halfway" |
| below 1 | "nearly through" |

- Features may render `seen` and `total`, the phrase, or their own words ("Plenty left"). They must not render
  `remaining()` or `available()`.

### 4.11 Comfort

**Fences and avoided kinds.** Each member has one private document holding their topics and their avoided kinds.
Each member also has a `mark`: an opaque string computed, never stored, as
`hash32(space.id + '|' + member.id + '|fence').toString(36) + hash32(member.id + '|' + space.id).toString(36)`
(the same on all of that member's devices, so two devices can never disagree about it). The shared union
document maps each fenced topic to the marks that fence it:

```
setFence('money', true):   merge fences/<me>   { topics: { money: true } }          (private)
                           merge fenceUnion/u  { t: { money: { <myMark>: true } } }
setFence('money', false):  merge fences/<me>   { topics: { money: null } }
                           merge fenceUnion/u  { t: { money: { <myMark>: null } } }
```

Both writes go in one `db.batch`. A topic is fenced for dealing when its object in the union has at least one
key. Because each member only ever touches their own mark, the two phones cannot overwrite each other, there is
no window in which a topic both partners fence becomes dealable, and the operation is idempotent and
offline-safe. (This replaces the overview's "remove, then the other client re-adds" sketch, which had such a
window; the collections and the promise are unchanged.) Avoided kinds work the same way under the key `n`.

A reconciler runs whenever the kit mounts and whenever either document changes: for every topic or kind in my
private document, make sure my mark is in the union; for every entry in the union carrying my mark that my
private document no longer has, remove my mark. It never reads or writes any other mark.

**Every write to the `fences` collection passes `{ private: true }`**, including merges, because a merge creates
a missing document and a shared one would expose the fences.

**Switches.** `store/consent.ts` is the only file that touches the platform mutual opt-in:
`useMutualOptIn('party-deck-kit.warm')` and `useMutualOptIn('party-deck-kit.hot')`. It returns only
`{ mine, active, set }` for each and never reads the partner's half.

- `heatCap = warm.active ? (hot.active ? 3 : 2) : 1`.
- `setSwitch('warm', false)` also sets my Hot off. `setSwitch('hot', true)` while my Warm is off does nothing.
- Switching either way writes nothing else: no notification, no feed post, no toast on the partner's phone, no
  stat. On my own phone the switch simply moves.
- Raising the cap takes effect for the next deal. Lowering it takes effect at once: warm packs become inactive
  (their rows read "Resting"), `deal` stops returning heat 2+ cards, and `resolve` returns `resting` for any
  heat 2+ card in open or past rounds.
- Heat never rises on its own: nothing in the kit or in any consumer may call `setSwitch`.

**Fallback** if `useMutualOptIn` is unusable when the kit is built (missing, or it cannot be given a key): keep the
same `consent.ts` interface over the collection `party-deck-kit.consent` (one shared document per member,
`{ warm: boolean; hot: boolean }`, id = member id), with `active = mine && partnerDoc?.[tier] === true` computed
inside that file only. Record the choice in the README.

### 4.12 Tonight, facts, pack toggles

- `useTonight().set(patch)` merges the patch and `setAt: now()`. If nothing was set before and the patch has no
  `setting`, `setting` becomes `'apart'` (the safe side: together-only cards stay hidden). `mood: undefined` in a
  patch clears the mood. `clear()` writes `setAt: 0`. Expiry writes nothing; an old value is simply ignored.
  Either partner may set it; the last write wins and both phones show it.
- Facts default to `{ home: false, history: false }`; either partner may change them.
- `usePackToggles(deck).toggle(packId, on)` merges one key. `on` reflects defaults for packs never toggled. The
  kit does not stop the last pack being switched off (the `PackShelf` component does); with nothing active a
  deck reports `available() === 0` and `deal` resolves to `[]`.

### 4.13 Bottles

- `add(text, opts)`: clean the text (trim, collapse runs of whitespace to one space, strip control characters);
  reject under 3 or over the slot limit (`CUSTOM_MAX_LEN` 140 unless the slot or deck sets less), counting code
  points; clean and limit each `extra` value the same way (default limit 60); reject when the author already has
  30 undealt bottles in the deck or the deck holds 300 custom cards. `sealed` defaults to `true`. Rejections
  throw `RangeError` with one of the codes `too-short`, `too-long`, `too-many` as the message; `BottleEditor`
  turns them into the copy in section 3.9.
- A sealed, undealt bottle is listed only to its author. The partner's hooks expose its existence only through
  `partnerWaiting` and `useDeckTotals().bottlesForMe`. (The document itself is shared so that either phone can
  deal it; this is the platform's honour-system pattern. The kit has no code path that returns its text before
  `dealtAt` is set.)
- Either partner's deal can pick up a waiting bottle, including the author's own unless the game asks for
  `include: { custom: 'partner' }`. Once dealt (`dealtAt` set) it
  appears in `shared` for the partner, joins the deck's normal pool from then on, and comes round again in later
  tides like any other card, still labelled with its author.
- `update` and `remove` are available to the author at any time. Removing a dealt card makes old rounds show it
  as resting.
- The author's name is in `Dealt.authorId`; features show "A bottle washed up" before the reveal and the signed
  line "From {name}" after it.

### 4.14 `lintDeck`

Text is `textOf(card)` (default `card.text`). Normalised text = lower case, punctuation removed, whitespace
collapsed. One issue per card per rule, except where noted.

| Rule | Level | Condition |
|---|---|---|
| `dup-id` | error | An id occurs more than once (one issue per extra occurrence). |
| `bad-id` | error | Id does not match `/^[a-z]{2,6}-\d{4}$/`, or uses the prefix `wild` or `btl` outside the kit. |
| `missing-tag` | error | `depth` not 1–4 or `heat` not 0–3. |
| `missing-tag` | warn (error if listed in `require`) | `category`, `mood` or `minutes` absent; `mood` with more than 2 entries. |
| `unknown-category` | error | `opts.categories` given and `category` not in it. |
| `empty-text` | error | Text missing or blank. |
| `whitespace` | error | Leading or trailing space, double space, or a line break. |
| `too-long` | error | More than `maxLen` code points (120; 140 with `trivia`). |
| `follow-ups` | error | More than 2 follow-ups, or one longer than 80 code points. |
| `heat-pack` | error | `opts.maxHeat` given and `card.heat > maxHeat`. |
| `intimacy-tag` | error | `heat >= 2` without the topic `intimacy`. |
| `stem-quota` | error | A normalised three-word opening is shared by more than `max(3, ceil(0.04 × N))` cards. One issue per stem; `cardId` is the first card, `detail` lists the stem and the count. Skipped when `N < 25`. |
| `near-dup` | error | Two cards have identical normalised text, or the Jaccard similarity of their content-word sets (normalised words minus a 60-word stop list) is at least 0.75 with at least 3 content words each. One issue per pair, on the later card. |
| `gendered` | error | Whole-word match of: husband, wife, wifey, hubby, boyfriend, girlfriend, fiancé, fiancée, fiance, fiancee, bride, groom; and, unless `trivia`: he, she, him, her, his, hers, himself, herself. |
| `banned-phrase` | error | compatib\*, "love language(s)", "normal couple(s)", "soulmate(s)". |
| `untagged-topic` | warn | Text matches a topic's word list (table below) and the card lacks that topic. |
| `why-sensitive` | warn | Text starts with "Why" and the card has any topic. |
| `time-sensitive` | error (trivia only) | currently, latest, this year, newest, recently, record holder, as of, so far, to date. Warn for: now, today, still. |

Topic word lists (whole words, case-insensitive): kids → kid(s), child(ren), baby, babies, pregnan\*, parenthood;
alcohol → beer, wine, cocktail(s), drunk, tipsy, hangover, booze; exes → ex, exes, "former partner";
money → salary, debt, rent, mortgage, savings, afford; family → mom, mum, dad, mother, father, parent(s),
sibling(s), brother, sister, in-law(s); faith → god, pray\*, church, religio\*, heaven; body → weight, diet,
naked; health → therapy, diagnos\*, illness, anxiety, depress\*; loss → died, death, funeral, grief;
work → boss, job, career, coworker(s), colleague(s); conflict → argument, argue, fight.

The function is pure, deterministic and must lint 1,500 cards in under 500 ms (the pair comparison is the only
quadratic step; precompute the word sets).

---

## 5. Data model

All collections are `party-deck-kit.<name>`. Document ids use only `[A-Za-z0-9._-]` and stay under 80 characters.
No write in this kit uses compare-and-set. No channel traffic.

### 5.1 Collections

| Collection | Doc id | Visibility | Written by |
|---|---|---|---|
| `party-deck-kit.seen` | `<deckKey>.c<cycle>.b<bucket>` | shared | whoever deals or skips |
| `party-deck-kit.cycles` | `<deckKey>` | shared | whoever deals; each member's ceremony key |
| `party-deck-kit.marks` | `<deckId>.<cardId>` | shared | either |
| `party-deck-kit.custom` | `newId()` | shared (honour-sealed) | author; `dealtAt`, `dealtNo` by the dealer |
| `party-deck-kit.fences` | `<memberId>` | **private to its author** | that member |
| `party-deck-kit.fenceUnion` | `u` | shared, read in one file only | each member their own mark |
| `party-deck-kit.raft` | `tonight`, `facts`, `packs.<deckId>` | shared | either |
| `party-deck-kit.consent` | `<memberId>` | shared, fallback only (4.11) | that member |

Other party modules read and write these collections **only through this kit's exports**.

### 5.2 Shapes

```ts
// seen/<deckKey>.c<cycle>.b<bucket>
interface SeenDoc {
  deck: string;                      // deckKey
  cycle: number;
  ids: Record<string, number>;       // cardId -> n * 4 + state
}
// state: 1 dealt · 2 skipped, waiting to return · 3 returned (dealt again after a skip)
// n: the deck's deal counter when the card was last dealt (for "longest ago first")
// bucket = hash32(cardId) % buckets. Readers merge every document of the deck and cycle; if an id appears in
// two documents (bucket count changed between app versions) the entry with the larger n wins.

// cycles/<deckKey>
interface CycleDoc {
  n: number;                         // cards dealt, all tides (db.inc)
  done: Record<string, ServerTime>;  // tide number -> finished at; current tide = 1 + max key
  last: string[];                    // trail: up to 20 most recent dealt ids, newest last (replaced whole)
  sinceWild: number; wilds: number;  // wildcard cadence
  sinceBottle: number; bottles: number;   // bottle cadence
  saw: Record<MemberId, number>;     // highest finished tide whose ceremony this member closed
}

// marks/<deckId>.<cardId>
interface MarkDoc {
  deck: string; card: string;
  hearts?: Record<MemberId, true>;   // each member merges only their own key
  saved?: true; savedAt?: ServerTime;
  retired?: true;
}

// custom/<id>
interface CustomDoc {
  deckId: string; authorId: MemberId; text: string; extra?: Record<string, string>;
  sealed: boolean; createdAt: ServerTime; dealtAt?: ServerTime;
  dealtNo?: number;                  // the seen entry written by the deal that found it (4.7, quiet skip)
  tags?: { depth?: Depth; setting?: Setting; topics?: Topic[] };
}
// A document without authorId is what is left when a bottle was removed while the other phone dealt it: ignore it.

// fences/<memberId>            PRIVATE: every write passes { private: true }
interface FenceDoc {
  topics: Partial<Record<Topic, true>>;
  avoid: Partial<Record<AvoidableNeed, true>>;
}

// fenceUnion/u
interface FenceUnionDoc {
  t: Partial<Record<Topic, Record<string /* mark */, true>>>;
  n: Partial<Record<AvoidableNeed, Record<string, true>>>;
}

// raft/tonight                 raft/facts                      raft/packs.<deckId>
interface TonightDoc { setting?: 'together' | 'apart'; mood?: Mood; setAt: ServerTime }
interface FactsDoc { home?: boolean; history?: boolean }
interface PackToggleDoc { on: Record<string /* packId */, boolean> }
```

Device-local (not synced): `idb-keyval` key `party-deck-kit.flags` →
`{ deckId: string; cardId: string; rev: number; why: 'wrong' | 'assumes' | 'dull'; at: number }[]`, and
`party-deck-kit.passed` → `Record<'<memberId>|<deckKey>', { cycle: number; ids: string[] }>`, the cards this member put
back quietly in the running tide (newest 200).

### 5.3 Concurrency notes

- Seen entries, hearts, union marks, `done`, `saw` and pack toggles are all per-key merges: two phones writing at
  once both land.
- `n` uses `db.inc`. `last`, `sinceWild`, `wilds`, `sinceBottle`, `bottles` are last-write-wins; a lost update
  only shifts the cadence by a card or two.
- Two phones rolling a tide over at the same time both write `done[c]`; the reward and feed keys make the
  payout single.
- Volumes: about 2–6 seen documents per deck per tide (two tides kept), one cycle document per deck, one mark
  document per marked card, one document per custom card. A heavy couple stays in the low thousands of small
  documents across the whole domain.
- The platform stamps `updatedBy` on every document. The kit never reads it for the union, marks or seen
  collections. The promise is blindness at the interface (overview 4.1); a server-evaluated union would be
  needed for more.

---

## 6. Content needed

Two bundled packs written fresh for this kit, plus labels and the bottle-slot registry. Both packs live in
`packs/` and are lazily imported. Each has a test that runs `lintDeck` with `require: ['category', 'mood']`
and expects no errors.

### 6.1 Wildcards — 120 cards (`packs/wildcards.ts`)

Small actions that break up talking. Dealt into any deck that sets `wildcardEvery`.

Structure: `Card<Wildcard>` with `category` equal to `act`, `depth` 1 or 2, `heat` 0 or 1, one or two moods,
`minutes: 1`, `seconds` on every `timer` card (20–90), and honest `setting` and `needs`.

| `act` | Count | What it is | Tag rules |
|---|---|---|---|
| `say` | 36 | One quick thing to say or type. | No `voice` need unless it truly has to be heard (humming, accents). |
| `do` | 34 | A tiny action. | `movement` when it needs moving about, and the text carries a seated alternative; `props` only for things everyone has (paper, a cushion). |
| `draw` | 20 | A 30-second drawing. | `needs: ['drawing']`. |
| `timer` | 30 | A timed burst for two. | `seconds` set; works by voice or by typing. |

Quotas: at least 60 `anywhere`, at most 40 `together`, at least 20 `apart`; at most 20 with `heat: 1`; at most 12
with `depth: 2`; no card over 110 characters; no opening three words used more than four times. Tone: quick,
warm, a little dry; the player supplies the joke. Nothing that needs a drink, a purchase, a pet, a car, a
garden, or going outside. Nothing that scores or compares the partners.

Original examples:

| id | act | setting · needs | Text |
|---|---|---|---|
| `wild-0001` | say | anywhere | Give your partner a job title based only on what they did today. |
| `wild-0002` | say | anywhere | Name three things within reach that you would rescue from a very small flood. |
| `wild-0003` | say | anywhere · heat 1 | Tell your partner one thing they did this week that was unfairly charming. |
| `wild-0004` | do | together · movement | Swap places. Stay put if that's easier, and swap cushions instead. |
| `wild-0005` | do | apart | Describe the view from exactly where you are, in the voice of a nature documentary. |
| `wild-0006` | do | together · heat 1 | Hold hands for the whole of the next card. Explaining yourselves is optional. |
| `wild-0007` | draw | drawing | Draw the last thing you ate. Your partner gets three guesses. |
| `wild-0008` | draw | drawing | Draw a map of your day using only arrows and one landmark. |
| `wild-0009` | timer (60 s) | anywhere | One minute: take turns naming things you both like. The first long pause ends it. |
| `wild-0010` | timer (30 s) | together | Thirty quiet seconds. Then each say the first word that floated up. |

### 6.2 Surfacing closers — 60 cards (`packs/surfacing.ts`)

Light or appreciative last cards, so a session always ends above water. Games deal one at the end of a talk
session with `useDeck(surfacingDeck).deal(1)`.

Structure: `Card<{ text: string }>`, `depth` 1 or 2, `heat` 0 or 1 (at most 8 with heat 1), `minutes: 1`,
`setting: 'anywhere'` for at least 50, no `topics`, no `needs` other than `shared-history` (at most 5).

| Category | Count | Shape |
|---|---|---|
| `thanks` | 20 | A specific appreciation, asked for or offered. |
| `ahead` | 15 | Something small to look forward to. |
| `silly` | 15 | A light, daft landing. |
| `tiny-plan` | 10 | One small thing to do after the app closes. |

Tone: gentle, concrete, never a summary of the session, never a judgement of how it went. Relationship items ask
for wishes and appreciations, never faults. No questions starting with "Why".

Original examples:

| id | category | Text |
|---|---|---|
| `surf-0001` | thanks | Name one small thing your partner did lately that you never got round to thanking them for. |
| `surf-0002` | thanks | Finish this: "One thing I like about us is…" |
| `surf-0003` | thanks | Trade one compliment each. Specific beats grand. |
| `surf-0004` | ahead | What is the next small thing you are looking forward to? |
| `surf-0005` | ahead | Pick the snack for next time we do this. |
| `surf-0006` | silly | If tonight had a name, like a ship, what would it be? |
| `surf-0007` | silly | Give this conversation a one-line review, as if it were a film. |
| `surf-0008` | tiny-plan | Choose one thing to do in the next ten minutes that is just for the two of you. |

### 6.3 `BOTTLE_SLOTS` (`bottleSlots.ts`)

The registry of decks that accept bottles. It is the contract for these deck ids: a feature that accepts bottles
defines its deck with exactly the id in its row and supplies `custom.fromCustom`. A feature that wants a row
changed asks the kit owner through `docs/requests/`.

| `deckId` | Label | Hint | Placeholder | Fields |
|---|---|---|---|---|
| `party-rather.dilemmas` | A dilemma | Two options, equally tempting or equally awful. | — | `noText`; `a` "This…" and `b` "…or this" (required, 60 each) |
| `party-know-you.questions` | A question about you | Something you'd love them to guess about you. | What would I order if nobody was watching? | `o1`–`o4` "Option 1"–"Option 4" (first two required, 40 each) |
| `party-deep-dive.cards` | A conversation card | One open question. It can be light. | What's a smell that takes you straight home? | — |
| `party-dare-share.shares` | A share | A question for them to answer honestly. | What did you nearly tell me this week? | — |
| `party-dare-share.dares` | A dare | Kind, doable, and fun to watch. | Narrate making a cup of tea like a sports final. | — |
| `party-confessions.which` | A "which otter" line | Starts with "Which otter is more likely to…" | …fall asleep first on a long journey? | — |
| `party-confessions.never` | A "never have I" line | Something small, daft and true to life. | …pretended to recognise someone who waved at me. | — |
| `party-doodle.words` | A word to draw | One thing, drawable in a minute. | lighthouse keeper | `maxLen` 30 |
| `party-emoji.phrases` | A phrase for Otterglyphs | Something you can spell out in emoji. | breakfast in bed | `maxLen` 40 |
| `party-yarn.openers` | A story opener | One sentence that begs for a second. | The ferry had never been late before. | — |
| `party-same-wave.pairs` | A line | Two ends that things can land between. Phrases beat single words. | — | `noText`; `left` and `right` (required, 30 each) |
| `party-date-night.challenges` | A tiny challenge | Something for an evening in, done in ten minutes. | Build the tallest tower you can from things on this table. | — |

For `noText` slots the stored `text` is the fields joined with " / " so lists can show one line.

Twelve rows. Every row must have a shipped deck behind it, because the Sandbar offers each row of an installed game
as something to write, and a bottle for a deck nobody deals never washes up. `party-trivia.about-us` is therefore
**reserved, not registered**: Trivia Tides has no such deck in v1. When its "About Us" round ships, add the row with
label "A question about us", hint "Only the two of you could know this one.", placeholder "Where did we shelter from
the rain that time?" and fields `answer`, `d1`, `d2` (required) and `d3` (40 each).

**What a dealt bottle keeps from `fromCustom`** (section 4.3): payload fields only. `depth`, `setting` and `topics`
come from the author's tags (`BottleEditor`'s "Add tags", or `add(..., { tags })`), and `category` is always
`'bottle'`. So a game that needs a depth reads and writes `tags.depth`, never `extra.depth`; a game that needs its
own grouping returns it under a payload name of its own, not as `category`.

### 6.4 Labels (`constants.ts`)

| Key | Label |
|---|---|
| Depths | Splash "light and quick" · Wade "a bit more you" · Swim "properly personal" · Dive "the deep end, only when you both choose it" |
| Heats | Sweet · Flirty · Warm · Hot |
| Topics | family "Family" · loss "Loss and grief" · money "Money" · body "Bodies and looks" · kids "Kids and having them" · faith "Faith and belief" · exes "Exes and past partners" · health "Health, body and mind" · alcohol "Drinking" · work "Work" · conflict "Disagreements between us" · intimacy "Sex and intimacy" |
| Moods | Playful · Silly · Cozy · Nostalgic · Dreamy · Romantic · Reflective · Grateful · Competitive · Adventurous |

Fencing `intimacy` hides every heat 2+ card (lint guarantees the tag), so it is also a private, standing "no" to
the warm tier whatever the switches say.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit touches platform services in exactly one place: finishing a tide (section 4.8).

| Event | Call | Key |
|---|---|---|
| Tide finished (universe of 40+ cards, `ceremony !== false`) | `rewards.grant({ feature: <deck's module id>, reason: 'Finished the ' + deck.title + ' deck', xp: 10, key })` | `party-deck-kit:done:<deckId>:<cycle>` |
| Same event | `activity.post({ feature: <module id>, text: 'finished the ' + deck.title + ' deck', icon: '🌊', together: true, link: link(<module id>, '/'), key })` | same key |

The deck's module id is the part of `deckId` before the first dot.

- **Notifications:** none. Not for bottles, not for comfort changes, not for tides.
- **Never rewarded or posted:** writing or receiving a bottle, hearts, saves, retires, flags, skips, depth
  reached, heat tier, fences, switches, Tonight.
- **Stats:** the kit records none through `stats`. `useDeckTotals()` derives the figures the Sandbar shows from
  the kit's own documents: `decksCompleted` (sum over cycle documents of finished tides for decks with a
  ceremony), `ours` (cards with both hearts), `bottlesWritten` (my custom cards), `bottlesForMe` (partner's
  undealt bottles, a count).

---

## 8. Juice and delight

All motion through `motion`, all sound and haptics through `@/core/fx`; everything honours the device preferences.

- **Heart:** the icon pops (scale 1 → 1.3 → 1, 180 ms) with `haptics.light()` and `sfx.play('pop')`. When the
  heart completes an Ours pair: two small hearts drift together and merge, `sfx.play('match')`,
  `haptics.success()`.
- **Save for later:** the icon tucks down like a card slipped under a shell; `sfx.play('place')`.
- **Not for us:** after confirming, a small paper-boat glyph sails off the right edge of the toast (400 ms);
  `sfx.play('whoosh')`. The feature animates its own card away in `onRetired`.
- **BottleEditor:** "Cork it" plays a cork squeak (`sfx.tone(520, 0.06)` then `sfx.play('pop')`), the form
  shrinks into a bottle glyph that bobs twice and drifts out; `haptics.medium()`.
- **PackShelf:** a resting pack's "zz" badge breathes slowly; a locked pack's lock wiggles once on tap.
- **DeckProgress:** the wave fill has a slow two-layer sine drift (CSS only, paused off-screen).
- **DeckCompleteCeremony:** the screen fills from the bottom with a tide wash (700 ms), both partners'
  `OtterAvatar`s float in side by side with paws touching, the title sets in Fraunces, then
  `celebrate('shells')`, `sfx.play('levelup')`, `haptics.success()`. Closing plays the wash in reverse. Shown to
  each partner once per tide.
- **ComfortPanel:** deliberately calm. Chips and switches move, with `haptics.tap()` only. No celebration for
  any comfort choice in either direction.

Reduced motion: every item above becomes a 150 ms fade; the ceremony shows a still frame; the wave does not
drift.

---

## 9. Accessibility and settings

- Every control is a real `button`, `Switch` or labelled input from the UI kit, at least 44 px, with visible
  focus. Fence chips expose `aria-pressed`; nothing is signalled by colour alone (fenced chips also gain a small
  fence glyph, hearted cards a filled icon and the word "Hearted").
- `CardMenu` is reachable without a long press (the three-dot button is always present) and is a proper menu for
  screen readers. The retire confirmation and its Undo are announced.
- `DeckProgress` exposes `role="progressbar"` with `aria-valuetext` such as "First tide, about halfway".
- `PackShelf` states are text ("In play", "Off", "Opens at Bond level 5", "Resting"), not icons alone.
- `BottleEditor` announces the character count at 20, 10 and 0 remaining; the limit counts code points so an
  emoji counts as one.
- The ceremony traps focus, has a labelled primary button, closes with Escape or the back gesture, and is fully
  readable with motion off.
- Text scales to 200% without horizontal scroll at 360 px: chips wrap, pack rows stack the state under the title.
- **Movement and prop cards carry an alternative in their own text** (a content rule checked in review), and any
  partner can privately leave out whole kinds of card (moving about, speaking aloud, taking photos, drawing).
- Settings the kit owns, all in `ComfortPanel`: topic fences, kinds to leave out, the Warm switch (and Hot when
  available), the two shared facts. Tonight and pack toggles are exposed as hooks and `PackShelf` for the Sandbar
  and games to place.
- The private sections of `ComfortPanel` are collapsed by default so that handing the phone over, or playing in
  one-phone mode, does not reveal them at a glance. Features must not open `ComfortPanel` from a pass-the-phone
  screen.

---

## 10. Acceptance checklist

1. `index.ts` exports exactly the API in section 3; a feature compiles against the overview's sketch names
   (`useDeck`, `deal`, `resolve`, `heart`, `saveForLater`, `retire`, `flag`, `hearts`, `justCompletedCycle`,
   `useComfort`, `useTonight`, `usePackToggles`, `useCustomCards`, `BOTTLE_SLOTS`, `wildcardDeck`,
   `surfacingDeck`, the six components, the four pure functions).
2. Dealing a 300-card test deck (depths 1–3, no wildcards or bottles) five cards at a time returns 300 distinct
   cards before any repeat; the tide then rolls over, `cycle` becomes 2, and none of the last 20 cards of tide 1
   is among the first 20 or last 20 of tide 2's order. With Dive cards added, the tide rolls over when the last
   non-Dive card is dealt and any undealt Dive card is dealt before a seen one in tide 2.
3. With a deck whose Splash cards are all seen and whose other depths are not, `deal(5, { depth: [1, 1] })`
   returns five Splash cards marked `again`, oldest first, none from the trail, and the tide does not roll over.
4. No two consecutive dealt cards share a category and no two consecutive cards are Dive, across deal boundaries,
   whenever an alternative candidate exists; with `depth: [4, 4]` consecutive Dive cards are dealt.
5. In a deck with `wildcardEvery: [6, 8]` and no waiting bottles, over 200 dealt cards every gap between
   wildcards is 5–7 normal cards, wildcards carry `source: 'wildcard'` and a `wild-` id, and
   `include.wildcards: false` yields none.
6. With one waiting bottle, it is dealt within the next 11 cards and never in a slot next to a wildcard; with 60
   waiting bottles (30 per author) and 320 cards dealt in tide 1 of a 400-card deck, between 30 and 54 of them
   are bottles; in tide 2 the gap shortens to 3–7 cards.
7. A skipped card is not dealt again until every fresh card that fits has been dealt, then returns exactly once;
   no document records who skipped.
8. Tonight unset deals only "anywhere" cards; set to "apart" it adds apart-only cards and no together-only card;
   eight hours after `set` it behaves as unset again without any write. A mood chip changes the order but
   `available()` is unchanged.
9. A member's fence removes every card with that topic from `deal` on their own phone immediately (offline
   included) and from the partner's phone after sync; un-fencing by one member does not release a topic the
   other still fences, at any moment, in any write order.
10. Rendering `ComfortPanel` for member A while only member B has fences, avoided kinds and switches set shows
    no chip pressed and no switch on. A repository test confirms the identifier `theirs` appears nowhere in the
    kit and that `fenceUnion` and `useMutualOptIn` are each referenced in exactly one source file.
11. Every write to `party-deck-kit.fences` carries `{ private: true }` (asserted against the fake database).
12. With one Warm switch on, `heatCap` is 1, warm packs read "Resting" on both phones, and no heat 2 file has
    been imported (asserted by a spy on the pack's `load`). With both on, `heatCap` is 2 and warm cards are
    dealt. Switching either off returns `heatCap` to 1 at once; already-dealt warm cards `resolve` as `resting`.
13. `total` does not change when a fence, an avoided kind or a retire is set by either partner; `seen` follows
    the scaling rule in 4.10 and never exceeds `total - 1` before the tide is complete; no kit component renders
    `remaining()` or `available()`, and `DeckProgress` contains no digits other than a tide number.
14. Hearts: my heart shows only on my phone; when both heart the same card it appears in `hearts.ours` on both
    phones and `deal(n, { include: { ours: true } })` deals it with `source: 'ours'`.
15. "Not for us" removes the card from both phones' pools and makes it resolve as `resting`; Undo within 8
    seconds restores it; nothing in any document read by the UI names who retired it.
16. A sealed bottle's text is returned by no hook on the partner's phone before it is dealt; `partnerWaiting`
    shows the count; after dealing, both phones resolve the same `btl_` id to the same text with `authorId`.
17. Bottle text is cleaned and limited: 141 code points is rejected, an emoji counts as one, the 31st waiting
    bottle is refused with the friendly message.
18. Finishing a tide of 40 or more cards grants 10 Bond XP and posts one feed line exactly once even when both
    phones roll over, and still exactly once when the game also calls play-kit's `rewardDeckComplete`; each partner sees `DeckCompleteCeremony` once; a deck with `ceremony: false` does neither.
19. `lintDeck` reports each rule in section 4.14 on a fixture built to break it, reports nothing on a clean
    fixture, and the two bundled packs pass with no errors (120 and 60 cards, quotas in section 6 met).
20. **Two-phone scenario.** B is offline. A opens a deck and deals two rounds of five (ten distinct cards, ids
    stored in two round documents), hearts one card and corks a sealed bottle. While still offline, B fences
    "money" and deals a round of five on their own phone. Both come online. Then: B's phone resolves A's ten ids
    to exactly the cards A saw, except any "money" card, which is `resting` on **both** phones; B's own five
    cards share no id with A's ten; B sees "1 bottle" as a count and no text; A's `ComfortPanel` shows no fence;
    the deck's `seen` figure is the same on both phones; after B hearts the card A hearted it is in Ours on both
    phones; and after B's next deals the bottle washes up with A's name available to show after the reveal.

---

## 11. Build notes

### 11.1 Size

L: about 2,300–2,800 lines of TypeScript and TSX excluding content, plus about 25 KB of bundled card data.

### 11.2 Files

```
src/kits/party-deck-kit/
  index.ts                  public exports only (section 3)
  types.ts                  every exported type; write first and freeze
  constants.ts              numbers (4.1), labels (6.4), TIERS_AVAILABLE
  hash.ts                   hash32, bucketOf
  defineDeck.ts             validation and defaults
  logic/eligible.ts         needsMet, packActive, eligible, standing checks
  logic/order.ts            orderForCycle
  logic/pick.ts             pickDeal, planSlots (wildcard and bottle cadence)
  logic/seen.ts             encode/decode entries, merge buckets, current tide, tide universe, completion,
                            shown progress, phrase
  logic/custom.ts           clean and validate bottle text, toCard
  logic/tonight.ts          effective Tonight
  logic/lint.ts             lintDeck, word lists
  store/keys.ts             collection names and document ids
  store/db.ts               the small Db interface the stores take (defaults to the platform db)
  store/seenStore.ts  store/marksStore.ts  store/customStore.ts  store/raftStore.ts
  store/fenceStore.ts       the only file that reads fenceUnion; reconciler
  store/consent.ts          the only file that calls useMutualOptIn
  store/flags.ts            device-local flags (idb-keyval)
  engine.ts                 deal / resolve / skip / rollover as plain async functions over the stores
  useDeck.ts  useResolved.ts  useComfort.ts  useTonight.ts  usePackToggles.ts  useCustomCards.ts
  useDeckTotals.ts
  bottleSlots.ts
  packs/index.ts            wildcardDeck, surfacingDeck
  packs/wildcards.ts  packs/surfacing.ts          (lazy data)
  ui/CardMenu.tsx  ui/ComfortPanel.tsx  ui/PackShelf.tsx  ui/DeckProgress.tsx
  ui/BottleEditor.tsx  ui/DeckCompleteCeremony.tsx
  testing/fakeDb.ts         in-memory Db with two member views, private documents and offline queues
  *.test.ts(x)              next to each unit
  README.md                 API with examples, deviations, later list
```

`engine.ts` holds no React. `useDeck` subscribes to the collections, memoises the pool per (loaded packs, context
inputs) and the order per (deck, tide, id list), and forwards to the engine. Never recompute the order or the
near-duplicate work in render.

### 11.3 Pure logic that needs unit tests

- `hash32` (fixed vectors, so an accidental change is caught), `bucketOf`.
- `eligible`: one test per numbered check, the needs table row by row, Tonight unset / expired / set.
- `packActive`: toggles, `optIn`, both unlock kinds, warm and hot against each cap.
- `orderForCycle`: deterministic; a permutation; stable under adding and removing an id (relative order of the
  others unchanged); guard cards outside both 20-card ends; small decks (fewer than 40 non-guard cards).
- `pickDeal`: tiers, mood preference, carry-over, spacing with deferral and yielding, trail exclusion, no
  duplicates, short pools.
- `planSlots`: wildcard gaps, bottle gaps and averages over long runs, no adjacent specials, fallbacks.
- Seen encoding, bucket merge (larger `n` wins), current tide from `done`, completion (Dive excluded, skipped
  blocks, empty universe), shown progress and phrase bands.
- Bottle text cleaning and limits (code points, whitespace, control characters).
- `lintDeck`: every rule, both levels, trivia mode, performance on 1,500 cards.
- Engine over `fakeDb`: acceptance items 2–9, 12, 16, 18 and the whole two-phone scenario (item 20) as a
  simulation with two member views and controllable offline queues.
- Privacy tests: item 10 (static scan and render) and item 11.
- Content tests: both bundled packs lint clean and meet their quotas.

Component tests use `// @vitest-environment happy-dom` on the first line.

Two-phone browser run: `node scripts/play.mjs party-deck-kit` runs the kit's own `e2e.play.mjs` on the demo page
`src/kits/party-deck-kit/dev/demo.html` (a kit has no route, but the script and `scripts/shot.mjs` open that page).
Cover items 12, 15, 16 and 20 there; the `fakeDb` simulation of item 20 stays as the fast check. `party-rather`
(dealing, `CardMenu`) and `party-sandbar` (`ComfortPanel`, `BottleEditor`, `PackShelf`) prove the same in real games.

### 11.4 Suggested build order

1. `types.ts`, `constants.ts`, `index.ts` with types only (unblocks every party feature and play-kit).
2. `hash`, `logic/*` with tests. 3. `testing/fakeDb.ts`, stores, `engine.ts` with the simulation tests.
4. Hooks. 5. Components. 6. The two packs and `bottleSlots.ts`. 7. README.

### 11.5 Risks

| Risk | Mitigation |
|---|---|
| **Attribution leak** through a count, a label, a toast or a careless export | Section 2.4 as a review checklist; single-file access to the union and the opt-in; static scan and render tests; fence-blind progress; one neutral word, "resting". |
| A fence set on one phone arrives after the other phone has dealt | `resolve` re-applies standing checks on both phones; consumers treat `resting` as a free skip. |
| A private fences document created shared by a merge | `{ private: true }` on every write to that collection, asserted by test. |
| **Id stability** across content updates | Seen state keyed by id; hash ordering keeps positions stable when cards are added or removed; lint enforces the id pattern and uniqueness; retired cards keep their ids. |
| Phones on different app versions | Unknown ids resolve as `resting` with `stale`; bucket readers merge all documents of a tide. |
| Both partners dealing offline at once | Opposite-end walking; a rare overlap near the end of a tide is harmless (the card is simply seen in two rounds). |
| A tide that never finishes (a couple that never dives, or is always apart) | Dive is outside the tide universe; the universe follows the current context; filter exhaustion repeats the oldest cards instead of running dry. |
| Warm data loaded too early | Heat packs are imported only when active; a load spy test guards it. |
| Other specs written against the sketch | Additions are optional or additive (11.6); the three changes that need a consumer's attention are called out there. |

### 11.6 Differences from the overview's sketch (for the other spec writers)

Additive, no consumer change needed: `AvoidableNeed`, `myAvoids` / `setAvoid`, `useRaftFacts`, `useDeckTotals`,
`useResolved`, `bottleSlot`, `tideName`, `hash32`, `needsMet`, `packActive`, `DeckDef.buckets`, `DeckDef.ceremony`,
`DealFilter.have`, `include.saved`, `DeckHandle.retry / progress / available / skip / saved`, `CustomCard.tags`,
`BottleSlot.maxLen / noText` and field `maxLen / required`, `LintIssue.level`, extra `lintDeck` options,
`useTonight().isSet / clear`, `CardMenu` props `authorId` and `onRetired`, `BottleEditor` prop `editId`,
`pickDeal`'s seventh `opts` argument, `DealContext.needsMet / retiredIds`.

Needs a consumer's attention:

1. **`Dealt` is a union** with an `id` on every member. `resolve()` can return `{ source: 'resting' }`, which has
   no `card`; every game must handle it as a free skip for both partners (section 4.9). Wildcards are typed
   `Card<Wildcard>`.
2. **Games call `skip(cardId)`** when nobody engaged with a card, so it can return once later.
3. **`DealContext.tonight` may be `null`**, and with Tonight unset only "anywhere" cards are dealt.
   `useTonight().tonight` is always defined; check `isSet`.

Also fixed here as contracts: the deck ids in `BOTTLE_SLOTS` (section 6.3), the reserved id prefixes `wild` and
`btl`, and the Sandbar route `/comfort` that `PackShelf` links to.

### 11.7 v1 and later

**v1 (all of the above):** types and `defineDeck`; dealing with Tonight, fences, avoided kinds, heat cap, needs,
pack toggles, spacing, wildcard cadence, bottle mix, opposite-end walking, repeat-oldest, tides with guard,
carry-over and ceremony; marks (heart, Ours, save for later, retire with undo, device-local flag); comfort
(private fences mirrored into the anonymous union, Warm and Hot switches with only `heatCap` exposed, lazy heat
files, resting on resolve); bottles with sealed-until-dealt and the slot registry; the two shared packs; the
six components; the pure functions with tests.

**Later:**

- Re-ask after a season (`source: 'reask'` is reserved): bring back a card answered at least 90 days ago with
  "has this changed?".
- Personal-season packs keyed to Raft dates (`unlock.raftAgeDays` exists; anniversary and day-100 windows do
  not).
- Exporting device-local content flags as a text file for content revisions.
- A shared, unattributed list of retired cards with "bring one back".
- Hot packs (flip `TIERS_AVAILABLE.hot` when the first one ships; nothing else changes).
- Per-topic yes / maybe / no matching inside the warm tier.
- A server-evaluated fence union and mutual flag, so blindness holds at the data layer as well as the interface.
- A `TonightChips` connected component, if more than the Sandbar needs to place it.

---

## Changes

Corrections made in review. Items marked **code** need a change where the kit is already built.

- **6.3 `BOTTLE_SLOTS`:** the Know Your Otter row is `party-know-you.questions` with four 40-character options and no
  area, as the game, its spec (5.6) and the kit have it. An earlier edit here had renamed it to `party-know-you.me`;
  that is withdrawn. Bottles are found by this id, so it stays.
- **3.8, 6.3:** `BottleEditor.onDraft`, and the words above the bottle form of Same Wave, as its own spec has them.
- **3.3, 4.5, 4.13:** `include.custom` may be `'partner'`. **3.3, 4.7, 5.2:** `skip(id, { quiet: true })`. Both were asked for
  by `party-dare-share`; what existed before behaves as before.
- **4.7, 5.1:** `dealtNo`, and which pile a skip changes. A quiet skip had put bottles back that were found long before
  (from Ours, the saved pile, or a repeat after a restart), and a skip of an Ours card could mark the deck instead.
- **7:** the reward's `reason` is a sentence, because the app shows it to people.
- **3.5:** `useKnownDecks`. **3.9:** the ceremony no longer promises bottles to a deck that has none. As built.
- **6.3 `BOTTLE_SLOTS`, code:** `party-trivia.about-us` is reserved instead of registered, which leaves 12 rows (the
  test that counts 13 changes too).
- **6.3:** spelled out what a dealt bottle keeps from `fromCustom`. The behaviour is as built.
- **4.8 and 7:** this kit alone pays and posts a finished deck. The behaviour is as built; the matching change is in
  `party-play-kit`.
- **11.3:** kits can run in `scripts/play.mjs`, so this kit gets its own `e2e.play.mjs`.
