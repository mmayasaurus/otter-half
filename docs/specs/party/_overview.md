# The Sandbar — domain overview (`party-*`)

Status: architecture for spec writers and builders. Binding inputs: `docs/BRIEF.md` and the two research notes
`docs/research/party--party-games.md` and `docs/research/party--content-design.md`. Where this file and
`docs/PLATFORM.md` disagree on a platform call name, PLATFORM.md wins; the shapes, ownership rules and numbers
here still hold. All numbers are starting values for tuning.

Every name, rule set, prompt and sample in this domain is original. Research notes were used for mechanics and
for what players love or dislike, never for text, lists or look. Nothing here is advice, therapy or a
relationship assessment.

---

## 1. Vision

**The Sandbar** is where the two otters go to play with words, pictures and each other. It is the part of the
Play pillar where the game is mostly an excuse: to find out something new about a person you already know well,
to laugh at a terrible drawing, to finish a story neither of you would have written alone, or to have the
conversation you would not have started without a card in your hand.

Party games are built for crowds. A couple has no crowd to vote, hide in or laugh along, so every format here
is rebuilt for exactly two:

| Crowd mechanic | What we do instead |
|---|---|
| Vote for the best answer | **Predict** your partner's answer |
| Hide your lie among many | **Bundled decoys** from the house otter, so one lie can hide |
| Majority wins | **Me / you / both / neither**, scored on agreement |
| Team versus team | **The two of you versus a target**: stars, ladders, shared lives |
| An audience | **A keepsake**: the thing you made is saved and can be opened again |
| Telephone chains | Not built in v1 (see section 9) |

Seven promises every module keeps:

1. **Sealed, then together.** Secret answers stay sealed until both are in. The reveal is the moment.
2. **A miss is a discovery.** A wrong prediction is labelled "new discovery" and saved. No fail states in
   conversation games, no scores on vulnerability, no verdicts on the relationship, never the word
   "compatibility", never a percentage built on fewer than 20 data points.
3. **Never waiting with nothing to do.** Bank up to three rounds ahead, write a surprise card, or play a solo
   variant with the house otter. A returning partner finds a small stack of gifts, never a debt.
4. **Sixty-second door.** Every game opens straight into something finishable in a minute. Longer sessions are
   a choice.
5. **Depth and heat are chosen by both, attributed to neither.** PG-13 by default. Going deeper or warmer needs
   both partners; holding back is silent and free. Heat never rises on its own.
6. **It never runs dry quickly.** Big freshly written banks, never-repeat dealing, combinatorial generation,
   prediction layers and partner-written cards. No drip-feeding: everything bundled is available.
7. **The game gets out of the way.** After a reveal, one nudge to talk, then silence. Tap-first input; typing
   is always optional or short.

Designed for years: decks have completion ceremonies and second cycles, old answers can be asked again a season
later, the shelf of doodles, stories, titles and endings keeps growing, and the couple's own cards slowly take
over the decks.

---

## 2. Lineup

Size: S 300–600 lines, M 600–1500, L 1500–3000 (code, excluding bundled content data). Nothing is XL: the
shared machinery is split into four kits, and the two heaviest formats (trivia, branching stories) keep engine
and content in separate files so content can be written in parallel.

| # | id | Title | Kind | One-line pitch | Size | Pri | Deps |
|---|---|---|---|---|---|---|---|
| 1 | `party-deck-kit` | Deck Kit | kit | Card schema, packs, never-repeat dealing, favourites, custom "bottle" cards, topic fences, depth and the both-on heat switch. | L | 1 | none |
| 2 | `party-play-kit` | Play Kit | kit | Headless engine: sessions, sealed answers and reveal, predict scoring, banking, finish glue for rewards, feed and stats, keepsakes, story queue, stamps, catalog, launch handoff, house otter. | L | 1 | `party-deck-kit` |
| 3 | `party-stage-kit` | Stage Kit | kit | Presentational components every party game shares: session shell, sealed bubble, reveal stage, choice and predict rows, prompt card, read-aloud book, summary, waiting panel. | M | 1 | none |
| 4 | `party-canvas-kit` | Canvas Kit | kit | Vector drawing pad with live ink over realtime channels, stroke replay, constraints, compact storage and thumbnails. | M | 1 | none |
| 5 | `party-sandbar` | The Sandbar | feature | The domain's home: what is waiting for you, tonight's setting, every game, the keepsake shelf, the story queue, the bottle stash and comfort settings. | M | 1 | deck, play, stage, canvas |
| 6 | `party-rather` | Rather Otter | feature | Would-you-rather with a prediction and a one-line "because", plus Split Second, a 60-second this-or-that swipe storm. | M | 1 | deck, play, stage |
| 7 | `party-know-you` | Know Your Otter | feature | Answer about yourself, predict your partner, and grow the Discovery Reef where misses count as much as hits. | M | 1 | deck, play, stage |
| 8 | `party-deep-dive` | Deep Dive | feature | A four-depth conversation deck with a built-in arc: warm up, go deeper only together, always surface light. | M | 1 | deck, play, stage |
| 9 | `party-dare-share` | Dare or Share | feature | Truth or dare for two with together/apart filters, free passes, secret partner-written dares and a both-on warmer tier. | M | 1 | deck, play, stage |
| 10 | `party-trivia` | Trivia Tides | feature | One verified question bank, three ways to play: head-to-head Duel, co-op Climb and a daily six. | L | 1 | deck, play, stage |
| 11 | `party-doodle` | Doodle Drift | feature | Draw-and-guess as a team: live ink when you are both here, stroke replay when you are not, one shared streak. | L | 1 | deck, play, stage, canvas |
| 12 | `party-confessions` | Otter Confessions | feature | Two tap-fast decks: Which Otter? (me / you / both / neither) and Never Have I Otter (confess, predict, tell the story). | M | 2 | deck, play, stage |
| 13 | `party-same-wave` | Same Wave | feature | Co-op clue-giving on a spectrum (drop the buoy where the clue points) plus Echo, a word-association match. | M | 2 | deck, play, stage |
| 14 | `party-fishy` | Something Fishy | feature | Bluffing for two: slip a fake answer among the house decoys in Fishy Facts, or bet on your partner's fib in Tall Tails. | L | 2 | deck, play, stage |
| 15 | `party-emoji` | Otterglyphs | feature | Emoji charades with an emoji budget, three guesses and a shared streak. | M | 2 | deck, play, stage |
| 16 | `party-yarn` | Sea Yarn | feature | A story written a line at a time with story dice and a fold-over view, bound into a book for the shelf. | M | 2 | deck, play, stage |
| 17 | `party-how-we-float` | How We Float | feature | Themed "how we tick" quizzes with a blended result for the pair, including a how-I-feel-loved quiz. No scores, no types. | M | 2 | deck, play, stage |
| 18 | `party-tales` | Driftwood Tales | feature | Short branching stories read together and decided by secret double vote, with split scenes and an endings shelf. | L | 2 | deck, play, stage |
| 19 | `party-date-night` | Moonpath | feature | Guided evenings: a 20, 45 or 90 minute path that strings prompts, challenges and the other party games together. | L | 2 | deck, play, stage, canvas |
| 20 | `party-twenty` | Twenty Bubbles | feature | Twenty questions with personal categories and a question log that works over a whole day. | S | 3 | deck, play, stage |
| 21 | `party-silly-shells` | Silly Shells | feature | Blind fill-in-the-blank stories blended from both partners' words and read aloud. | S | 3 | deck, play, stage |
| 22 | `party-shore-snaps` | Shore Snaps | feature | A weekly three-by-three photo hunt that either of you can fill, finished as a collage. | M | 3 | deck, play, stage |

In the Deps column "deck, play, stage, canvas" abbreviate the four kit ids.

Scope coverage:

| Scope item | Module |
|---|---|
| Would-you-rather, this-or-that | `party-rather` |
| Truth or dare with mutual opt-in tier | `party-dare-share` |
| Never-have-I-ever, most-likely-to | `party-confessions` |
| Two truths and a lie; bluffing and guess-the-fake | `party-fishy` |
| 20 questions | `party-twenty` |
| How-well-do-you-know-me | `party-know-you` |
| Compatibility-style and how-I-feel-loved quizzes | `party-how-we-float` |
| Trivia, versus and co-op | `party-trivia` |
| Draw-and-guess on a realtime canvas | `party-doodle`, `party-canvas-kit` |
| Emoji charades | `party-emoji` |
| Collaborative story writing | `party-yarn` |
| Fill-in-the-blank stories | `party-silly-shells` |
| Co-op clue-giving and word association | `party-same-wave` |
| Photo scavenger hunts | `party-shore-snaps` |
| Guided date nights | `party-date-night` |
| Branching interactive stories | `party-tales` |
| Conversation decks (not the daily ritual) | `party-deep-dive` |
| Prompt-deck kit and content packs | `party-deck-kit` (+ per-feature content folders) |

---

## 3. Shared concepts and who owns them

### 3.1 Glossary (user-facing words)

| Word | Meaning | Rule |
|---|---|---|
| **The Sandbar** | The party domain's home screen and the name of the whole area | Presence reports "on the Sandbar" and the game name at most, never the card or depth. |
| **Card / deck / pack** | One prompt; a game's full pool; a themed subset the couple can switch on or off | Card ids are stable forever. Everything bundled is unlocked; a few packs open by Bond level only to pace discovery. |
| **Depth** | **Splash, Wade, Swim, Dive** (1–4): how personal a card is | Rises gradually inside a session. Dive appears only where both asked for it. |
| **Heat** | **Sweet, Flirty, Warm, Hot** (0–3): how romantic or adult a card is | Default cap is Flirty (PG-13). Warm and Hot need both partners' private switches. Independent of depth. |
| **Fence** | A topic a partner has privately asked never to be dealt (family, money, exes, body …) | Applied silently for both. The app never shows whose fence it is. |
| **Not for us** | Retire a card for good | Shared and unattributed. |
| **Bubble** | A sealed answer | Pops for both at once. A waiting bubble is a gift on the Sandbar, never a reminder. |
| **Bottle** | A card one partner wrote for the other | Sealed until dealt; drifts into normal play about one card in eight; signed after the reveal. |
| **Twin Tide** | Both gave the same answer | A flourish, not a score. |
| **New discovery** | A wrong prediction | Saved exactly like a right one. |
| **Tell me later** | Pin a story owed in person | Goes to the shared story queue on the Sandbar. |
| **Stamp** | "Funniest", "sweetest" or "most unhinged", given to your partner's answer | One per round at most; collected on a sticker page. Replaces voting. |
| **Keepsake** | Something play produced: a doodle, a book, a title, a collage, an ending, a discovery | Lives on the Sandbar shelf; may be offered to Together's memories. |
| **Barnacle** | The Sandbar's house otter | Supplies decoys, a third guess and solo opposition from bundled data. Not AI. Never judges. |
| **Tonight** | The couple's current setting: together or apart, plus an optional mood chip | One tap; filters every deck; quietly resets after eight hours. |
| **Ours pile** | Cards both partners hearted | Playable as its own deck. |
| **Second tide** | A deck's next cycle after every card has been dealt once | Reshuffled; the last 20 cards cannot open the new cycle; bottles appear a little more often. |

### 3.2 Ownership table

| Concept or state | Owner | Collections (all namespaced by module id) |
|---|---|---|
| Card and pack types, tag schema, deck lint | `party-deck-kit` | none |
| Dealing: seen sets, cycles, spacing, filters | `party-deck-kit` | `party-deck-kit.seen`, `party-deck-kit.cycles` |
| Hearts, "save for later", "not for us" | `party-deck-kit` | `party-deck-kit.marks` |
| Custom cards (bottles) | `party-deck-kit` | `party-deck-kit.custom` |
| Topic fences | `party-deck-kit` | `party-deck-kit.fences` (private per member), `party-deck-kit.fenceUnion` |
| Heat switches and the active heat cap | `party-deck-kit` | `party-deck-kit.consent` (kit-internal) |
| Tonight (setting, mood) and pack toggles | `party-deck-kit` | `party-deck-kit.raft` |
| Shared wildcard and surfacing packs | `party-deck-kit` | bundled data |
| Sessions, sealed entries, reveal | `party-play-kit` | `party-play-kit.sessions`, `party-play-kit.entries` (private until reveal) |
| Predict and agreement scoring, match-line wording | `party-play-kit` | none |
| Finish glue (rewards, feed, stats, notifications, idempotency) | `party-play-kit` | writes platform services only |
| Launch handoff between modules | `party-play-kit` | `party-play-kit.handoffs` |
| Keepsake index, story queue, stamps | `party-play-kit` | `party-play-kit.keepsakes`, `.storyQueue`, `.stamps` |
| Game catalog (titles, pitches, tags, quick starts) | `party-play-kit` | static data |
| Barnacle (house otter) | `party-play-kit` | bundled lines and seeded pickers |
| Look and motion of bubbles, reveals, cards, summaries | `party-stage-kit` | none |
| Partner otter rendering inside party screens | `party-stage-kit` (`PartnerOtter`, wraps `pet-otter-kit` when present) | none |
| Drawing format, ink transport, replay | `party-canvas-kit` | helper writes chunk docs under the caller's namespace |
| Each game's rules, content bank, history and artefacts | that feature | `<module-id>.*` |
| Turn-based matches, live ready checks | platform Match kit and Live kit | platform |

### 3.3 Numbers every module shares

| Constant | Value | Owner |
|---|---|---|
| Card text length | at most 120 characters (trivia stem 140) | deck-kit lint |
| Custom card length | at most 140 characters | deck-kit |
| Custom card mix rate | 1 in 8 dealt cards while any are waiting (1 in 6 in a second tide) | deck-kit |
| Reshuffle guard | last 20 dealt cards cannot be in the first 20 of a new cycle | deck-kit |
| Wildcard spacing | one every 6–8 cards in talk decks | deck-kit |
| Default heat cap | 1 (Flirty) | deck-kit |
| "Because" note | at most 80 characters | play-kit |
| Banked sealed sessions | at most 3 open per module per author (`MAX_BANKED`) | play-kit |
| Concurrent turn matches | at most 3 per module (5 for doodles and glyphs) | each feature via Match kit |
| Percentages | never under 20 data points; use "matched on 14 of 20" | play-kit `matchLine` |
| Stale session | untouched 30 days: archived silently, no notification | play-kit |
| Notification budget | at most 1 per module per recipient per local day; at most 3 per day for the domain; never an automatic re-nudge | play-kit |
| Tonight expiry | 8 hours after it was set | deck-kit |

### 3.4 Two-player models

Each feature's spec states which of these it uses per mode.

| Code | Model | Built on | Used by |
|---|---|---|---|
| **S** | Sealed pair: both answer privately in any order, reveal together (per step or per session) | play-kit over private documents | rather, confessions, know-you, how-we-float, deep-dive, fishy (facts), same-wave, silly-shells, tales (votes), trivia (daily six, async duel) |
| **T** | Alternating async turns with compare-and-set | platform Match kit | dare-share, fishy (tall tails), twenty, yarn, doodle, emoji, trivia (async climb) |
| **L** | Live: ready check, synced countdown, host-authoritative relay, ephemeral channel traffic | platform Live kit, canvas-kit live ink | trivia (live duel and climb), doodle (live), same-wave (live), tales (read together), date-night |
| **B** | Shared board: both edit many small documents at any time | synced documents | shore-snaps, sandbar shelf and queue, yarn bookshelf |
| **H** | One phone, pass and play | play-kit `pace: 'one-phone'` + stage-kit `PassThePhone` | optional in rather, confessions, know-you, deep-dive, dare-share |

**Away law.** When the partner is offline every feature offers at least two of: (a) bank up to three rounds or
start another concurrent match, (b) write bottles for this game, (c) a solo variant against Barnacle or a
target, (d) browse, heart and save cards or revisit keepsakes. No screen ever says the partner "has not
answered"; it says what is ready for *you*.

---

## 4. Kit APIs

Sketches for the spec writers to firm up. `MemberId`, `LocalDay`, `ServerTime`, `ModuleId` and `DeepLink` come
from the platform. Every hook is a thin layer over synced documents; every rule lives in a pure function with
unit tests.

### 4.1 `party-deck-kit` — `src/kits/party-deck-kit/`

No domain dependencies. Owns what a card is, how cards are dealt and which cards a given couple may see.

```ts
// ---- tags -----------------------------------------------------------------
export type Depth = 1 | 2 | 3 | 4;                       // Splash · Wade · Swim · Dive
export type Heat = 0 | 1 | 2 | 3;                        // Sweet · Flirty (default cap) · Warm · Hot
export type Mood = 'playful' | 'silly' | 'cozy' | 'nostalgic' | 'dreamy' | 'romantic'
                 | 'reflective' | 'grateful' | 'competitive' | 'adventurous';
export type Setting = 'anywhere' | 'together' | 'apart';
export type Topic = 'family' | 'loss' | 'money' | 'body' | 'kids' | 'faith' | 'exes' | 'health'
                  | 'alcohol' | 'work' | 'conflict' | 'intimacy';
export type Need = 'shared-history' | 'cohabiting' | 'voice' | 'drawing' | 'movement' | 'camera'
                 | 'props' | 'both-online';

export interface CardTags {
  depth: Depth;
  heat: Heat;
  category?: string;                 // one primary category from the deck's own list
  mood?: Mood[];                     // 1–2
  setting?: Setting;                 // default 'anywhere'
  minutes?: 1 | 3 | 10;              // expected talk time
  topics?: Topic[];                  // drives fences
  needs?: Need[];                    // card is hidden when a need is unmet
}
/** P is the game's own payload. Plain prompts use { text }. */
export type Card<P = { text: string }> =
  { id: string; rev?: number; retired?: boolean; followUps?: string[] } & CardTags & P;

// ---- packs and decks --------------------------------------------------------
export interface PackDef<P> {
  id: string; title: string; blurb: string;
  kind: 'core' | 'theme' | 'season' | 'bond' | 'warm' | 'hot';
  maxHeat: Heat;                     // packs with maxHeat >= 2 live in their own lazily imported file
  optIn?: boolean;                   // theme packs start switched off
  unlock?: { bondLevel?: number; raftAgeDays?: number };
  count: number;                     // shown before the pack is loaded
  load: () => Promise<Card<P>[]>;    // dynamic import of bundled data
}
export interface DeckDef<P> {
  id: string;                        // '<module-id>.<deck>', e.g. 'party-rather.dilemmas'
  title: string;
  packs: PackDef<P>[];
  custom?: { maxLen?: number; rate?: number; fromCustom: (c: CustomCard) => Card<P> };
  spacing?: { noRepeatCategory?: boolean; noConsecutiveDive?: boolean; wildcardEvery?: [number, number] };
}
export interface Deck<P> { readonly def: DeckDef<P> }
export function defineDeck<P>(def: DeckDef<P>): Deck<P>;

// ---- dealing ------------------------------------------------------------------
export interface DealFilter {
  depth?: [Depth, Depth];
  moods?: Mood[];
  minutesMax?: 1 | 3 | 10;
  categories?: string[];
  packs?: string[];
  include?: { custom?: boolean; ours?: boolean; wildcards?: boolean };
}
export interface Dealt<P> {
  card: Card<P>;
  source: 'pack' | 'custom' | 'ours' | 'wildcard' | 'reask';
  authorId?: MemberId;               // custom cards; reveal the name only after the round
}
export interface DeckHandle<P> {
  status: 'loading' | 'ready' | 'error';
  total: number; seen: number; cycle: number;
  /** Next n eligible unseen cards. Applies Tonight, fences, heat cap, needs, pack toggles, spacing and the
   *  custom mix rate, then records them as seen. Called by whoever creates the round; the ids go into the
   *  round document so both phones always show the same cards. */
  deal(n: number, filter?: DealFilter): Promise<Dealt<P>[]>;
  resolve(ids: string[]): Promise<Dealt<P>[]>;           // turn stored ids back into cards
  remaining(filter?: DealFilter): number;
  heart(cardId: string, on: boolean): Promise<void>;
  saveForLater(cardId: string, on: boolean): Promise<void>;
  retire(cardId: string): Promise<void>;                 // "not for us", unattributed
  flag(cardId: string, why: 'wrong' | 'assumes' | 'dull'): void;   // device-local content note
  hearts: { mine: ReadonlySet<string>; ours: ReadonlySet<string> };
  justCompletedCycle: boolean;                           // drive DeckCompleteCeremony once
}
export function useDeck<P>(deck: Deck<P>): DeckHandle<P>;

// ---- pure logic (unit-tested) ---------------------------------------------------
export interface DealContext { tonight: Tonight; fences: ReadonlySet<Topic>; heatCap: Heat;
  bondLevel: number; raftAgeDays: number; packsOn: ReadonlySet<string> }
export function eligible<P>(card: Card<P>, filter: DealFilter | undefined, ctx: DealContext): boolean;
export function orderForCycle(ids: string[], seed: string, cycle: number, guard: string[]): string[];
export function pickDeal<P>(pool: Card<P>[], seen: ReadonlySet<string>, order: string[], n: number,
  spacing: DeckDef<P>['spacing'], lastDealt: Card<P>[]): Card<P>[];
export interface LintIssue { cardId: string; rule: string; detail: string }
/** Run in every feature's content test: duplicate ids, missing tags, over-length text, stem quota (no three-word
 *  opening above 4% of a deck), near-duplicate pairs, gendered partner words, time-sensitive words in trivia. */
export function lintDeck<P>(cards: Card<P>[], opts?: { textOf?: (c: Card<P>) => string; trivia?: boolean }): LintIssue[];

// ---- comfort ------------------------------------------------------------------------
export interface Comfort {
  myFences: ReadonlySet<Topic>;
  setFence(topic: Topic, on: boolean): Promise<void>;
  mySwitches: { warm: boolean; hot: boolean };
  setSwitch(tier: 'warm' | 'hot', on: boolean): Promise<void>;
  heatCap: Heat;                      // 1, or 2 when both switched Warm, or 3 when both switched Hot
}
export function useComfort(): Comfort;

export interface Tonight { setting: 'together' | 'apart'; mood?: Mood; setAt: ServerTime }
export function useTonight(): { tonight: Tonight; set(patch: Partial<Omit<Tonight, 'setAt'>>): Promise<void> };
export function usePackToggles(deck: Deck<unknown>): { on: ReadonlySet<string>; toggle(packId: string, on: boolean): Promise<void> };

// ---- custom cards (bottles) ------------------------------------------------------------
export interface CustomCard { id: string; deckId: string; authorId: MemberId; text: string;
  extra?: Record<string, string>; sealed: boolean; createdAt: ServerTime; dealtAt?: ServerTime }
export function useCustomCards(deckId: string): {
  mine: CustomCard[];
  partnerWaiting: number;             // a count only; never the text
  add(text: string, opts?: { sealed?: boolean; extra?: Record<string, string> }): Promise<void>;
  update(id: string, text: string): Promise<void>;
  remove(id: string): Promise<void>;
};
/** Decks that accept bottles, so the Sandbar stash can write for any game without importing it. */
export interface BottleSlot { deckId: string; moduleId: ModuleId; label: string; hint: string;
  placeholder: string; fields?: { key: string; label: string; options?: string[] }[] }
export const BOTTLE_SLOTS: BottleSlot[];

// ---- shared packs --------------------------------------------------------------------------
export type Wildcard = { text: string; act: 'say' | 'do' | 'draw' | 'timer'; seconds?: number };
export const wildcardDeck: Deck<Wildcard>;                // 120 action cards
export const surfacingDeck: Deck<{ text: string }>;       // 60 light or appreciative closers

// ---- connected components ----------------------------------------------------------------------
export function CardMenu(p: { deck: Deck<unknown>; cardId: string }): JSX.Element;     // heart · later · not for us · flag
export function ComfortPanel(): JSX.Element;                                           // my fences, my switches, plain-language notes
export function PackShelf(p: { deck: Deck<unknown> }): JSX.Element;                    // toggles, counts, locks
export function DeckProgress(p: { deck: Deck<unknown>; compact?: boolean }): JSX.Element;
export function BottleEditor(p: { slot: BottleSlot; onSaved?: () => void }): JSX.Element;
export function DeckCompleteCeremony(p: { deck: Deck<unknown>; onClose: () => void }): JSX.Element;
```

Behaviour that the spec must pin down:

- **Same cards on both phones.** Only the round's creator deals; dealt ids are stored in the round document.
  The seen set is a merge-patched map of ids, bucketed so no document exceeds about 250 ids.
- **Fences.** Each partner's fences are a private document. Each client also keeps the shared
  `fenceUnion` document correct for its own fences (add when fenced; when un-fencing remove, and the other
  client re-adds if it still fences that topic). Dealing reads only the union. No screen renders the union.
- **Heat.** Each partner's Warm and Hot switches are stored in `consent`, which only the kit reads. `heatCap`
  is the only thing exposed. One-sided switches change nothing visible; switching off takes effect at once and
  the affected packs are described as "resting". Heat 2+ data files are imported only when the cap allows.
  A server-evaluated mutual flag (section 6.2) would make this cryptographically blind; until then it is
  blind at the interface, which is the promise the copy makes.
- **Bottles.** Stored shared with `sealed: true`; the kit never lists a partner's sealed bottles anywhere, only
  a count. Author is shown after the round's reveal.
- **Skip is free.** A skipped card returns once at the back of the cycle, then rests until the next cycle.
  Nothing records a skip as a refusal.

v1: everything above. Later: re-ask after a season (`source: 'reask'`), personal-season packs keyed to Raft
dates, export of device-local content flags.

### 4.2 `party-play-kit` — `src/kits/party-play-kit/`

Depends on `party-deck-kit` (types only). Headless: no JSX except the tiny `PartyProviders` wrapper.

```ts
import type { DealFilter } from '@/kits/party-deck-kit';

// ---- sessions (model S and H) ------------------------------------------------------------
export type Pace = 'async' | 'live' | 'one-phone';
export type RevealPolicy = 'per-step' | 'per-session';
export type SessionStatus = 'collecting' | 'revealed' | 'finished' | 'archived';

export interface PartySession<Cfg = unknown, Step = unknown, Sum = unknown> {
  id: string;
  moduleId: ModuleId;
  mode: string;
  createdBy: MemberId; createdAt: ServerTime;
  pace: Pace; reveal: RevealPolicy;
  setting: 'together' | 'apart';
  seed: string;
  config: Cfg;
  steps: Step[];                            // dealt card ids or generated items; written once by the creator
  sealed: Record<MemberId, number[]>;       // step indexes each partner has sealed
  revealedSteps: number[];
  status: SessionStatus;
  summary?: Sum; finishedAt?: ServerTime;
  launch?: PartyLaunch;                     // set when started from Moonpath
  quiet?: boolean;                          // heat >= 2 or depth 4: generic notification text, no feed text
}
export function createSession<Cfg, Step>(init: {
  moduleId: ModuleId; mode: string; pace: Pace; reveal: RevealPolicy; config: Cfg; steps: Step[];
  quiet?: boolean; launch?: PartyLaunch; id?: string /* deterministic id for handoffs */;
}): Promise<PartySession<Cfg, Step>>;
export function useSession<Cfg, Step, Sum>(id: string): {
  status: 'loading' | 'ready' | 'missing';
  session?: PartySession<Cfg, Step, Sum>;
  withdraw(): Promise<void>;                // creator only, while the partner has sealed nothing
};
export function useModuleSessions(moduleId: ModuleId): {
  forMe: PartySession[];                    // partner sealed, I have not
  mineWaiting: PartySession[];              // I sealed, partner has not
  toReveal: PartySession[];                 // both sealed, I have not watched the reveal
  recent: PartySession[];
  canBank: boolean;                         // mineWaiting.length < MAX_BANKED
};
export const MAX_BANKED = 3;

// ---- sealed entries ----------------------------------------------------------------------------
export interface Sealed<A, P = never> {
  step: number; memberId: MemberId;
  answer: A | null;                         // null = skipped
  prediction?: P; note?: string;
  sealedAt: ServerTime;
}
export function useSealedStep<A, P = never>(sessionId: string, step: number): {
  mine?: Sealed<A, P>;
  partner?: Sealed<A, P>;                   // defined only once revealed
  partnerSealed: boolean;
  revealed: boolean;
  seal(answer: A | null, extra?: { prediction?: P; note?: string }): Promise<void>;
  unseal(): Promise<void>;                  // allowed until the partner seals this step
  markWatched(): Promise<void>;
};
export function useSealedAll<A, P = never>(sessionId: string): {
  mine: Sealed<A, P>[]; partner: Sealed<A, P>[]; allRevealed: boolean;
};

// ---- scoring helpers (pure) ------------------------------------------------------------------------
export interface PairResult<A> { step: number; a: A | null; b: A | null; same: boolean;
  aKnewB?: boolean; bKnewA?: boolean }
export function comparePairs<A>(a: Sealed<A, A>[], b: Sealed<A, A>[], eq?: (x: A, y: A) => boolean): PairResult<A>[];
export function tally(r: PairResult<unknown>[]): { answered: number; same: number;
  insight: { a: number; b: number }; discoveries: number; biggestSplits: number[] };
export function matchLine(same: number, of: number): string;      // never a percentage under 20, never "compatibility"
export function normalizeGuess(s: string): string;                  // case, accents, punctuation, articles
export function closeEnough(guess: string, answer: string, alts?: string[]): boolean;   // edit distance by length

// ---- finishing: the only place party modules touch rewards, feed, stats and notifications --------------
export type RewardTier = 'none' | 'quick' | 'standard' | 'long';
export type Outcome =
  | { kind: 'shared' }
  | { kind: 'coop'; stars: 0 | 1 | 2 | 3; best?: boolean }
  | { kind: 'versus'; winner: MemberId | 'draw' };
export interface Finishable { id: string; moduleId: ModuleId; launch?: PartyLaunch; quiet?: boolean }
export interface FinishInput<Sum = unknown> {
  tier: RewardTier; outcome: Outcome; summary?: Sum;
  participants: MemberId[];                       // who actually played
  stats?: Record<string, number>;                 // increments, keys prefixed by the module
  bests?: Record<string, number>;                 // keep-max values
  feed?: { text: string; link?: DeepLink } | null;
  keepsake?: NewKeepsake;
  summaryLine?: string;                           // one line returned to Moonpath
}
export interface FinishResult { shells: number; pearls: number; bondXp: number; capped: boolean; returnTo?: DeepLink }
/** Idempotent per (id, member). Works for play-kit sessions and for Match kit or Live kit games alike. */
export function finishPlay<Sum>(target: Finishable, input: FinishInput<Sum>): Promise<FinishResult>;
export function notifyPartner(target: Finishable, kind: 'turn' | 'waiting' | 'reveal' | 'invite', text: string): Promise<void>;

// ---- launch handoff (Moonpath and deep links) ---------------------------------------------------------
export interface PartyLaunch { playlistId: string; stepIndex: number; returnTo: DeepLink;
  mode?: string; rounds?: number; filter?: DealFilter }
export function partyLink(moduleId: ModuleId, opts?: Partial<PartyLaunch> & { mode?: string; rounds?: number }): DeepLink;
export function usePartyLaunch(): PartyLaunch | null;       // parsed from the route; null on a normal visit
export function handoffSessionId(l: PartyLaunch): string;   // both phones create or join the same session
export interface HandoffResult { moduleId: ModuleId; summaryLine: string; outcome: Outcome; at: ServerTime }
export function useHandoffResult(playlistId: string, stepIndex: number): HandoffResult | undefined;

// ---- catalog ---------------------------------------------------------------------------------------------
export interface PartyGame {
  id: ModuleId; title: string; pitch: string; glyph: string;
  family: 'talk' | 'quiz' | 'bluff' | 'create' | 'coop' | 'story' | 'out-and-about';
  minutes: [number, number]; paces: Pace[]; best: 'together' | 'apart' | 'both';
  quick?: { label: string; mode: string; rounds: number };       // the sixty-second door
  embed?: { modes: string[]; defaultRounds: number };            // can run as a Moonpath stage
  solo: boolean; priority: 1 | 2 | 3;
}
export const PARTY_CATALOG: PartyGame[];
export function useAvailableGames(): PartyGame[];              // catalog filtered by the platform module registry

// ---- keepsakes, story queue, stamps ----------------------------------------------------------------------
export type KeepsakeKind = 'doodle' | 'book' | 'reading' | 'collage' | 'ending' | 'title' | 'glyph'
                         | 'discovery' | 'night' | 'card';
export interface Keepsake { id: string; moduleId: ModuleId; kind: KeepsakeKind; title: string;
  createdAt: ServerTime; by: MemberId[];
  preview: { text?: string; drawing?: string /* encoded, <= 2 KB */; blobId?: string; glyph?: string };
  link: DeepLink; hearts?: Record<MemberId, true> }
export type NewKeepsake = Omit<Keepsake, 'id' | 'createdAt' | 'hearts'>;
export function saveKeepsake(k: NewKeepsake): Promise<Keepsake>;
export function useKeepsakes(filter?: { moduleId?: ModuleId; kind?: KeepsakeKind; limit?: number }): Keepsake[];

export interface StoryOwed { id: string; text: string; owedBy?: MemberId; moduleId: ModuleId;
  createdAt: ServerTime; toldAt?: ServerTime }
export function useStoryQueue(): { items: StoryOwed[];
  add(text: string, from: { moduleId: ModuleId; owedBy?: MemberId }): Promise<void>;
  markTold(id: string): Promise<void>; remove(id: string): Promise<void> };

export type Stamp = 'funniest' | 'sweetest' | 'unhinged';
export function giveStamp(to: MemberId, stamp: Stamp, ctx: { moduleId: ModuleId; label: string }): Promise<void>;
export function useStamps(): { to: MemberId; stamp: Stamp; label: string; moduleId: ModuleId; at: ServerTime }[];

// ---- Barnacle, the house otter (bundled data + seeded random, no AI) ---------------------------------------
export const barnacle: {
  name: 'Barnacle';
  pick<T>(seed: string, options: readonly T[], weights?: readonly number[]): T;
  guessNumber(seed: string, truth: number, spread?: number): number;
  knows(seed: string, difficulty: 1 | 2 | 3): boolean;          // seeded trivia accuracy: about 85 / 60 / 35%
  line(kind: 'welcome' | 'waiting' | 'twin' | 'split' | 'discovery' | 'deck-done' | 'skip' | 'solo-win'
     | 'solo-loss', seed: string): string;
};
```

Behaviour that the spec must pin down:

- **Reveal.** An entry is a private document. `per-step` reveals step k when both have sealed k; `per-session`
  reveals everything when both have sealed every step. The second partner to seal must see the reveal at once
  even if the first is offline (see 6.2 for the platform primitive and the fetch-gated fallback).
- **Robustness.** `seal` is optimistic and offline-safe; a duplicate seal is ignored; the session document's
  `sealed` map is patched per member so the two phones never overwrite each other. A reveal that is ready but
  unwatched appears in `toReveal` on both phones.
- **One phone.** With `pace: 'one-phone'` both answers are held in memory on one device and written as one
  summary; no private documents are involved.
- **`finishPlay`** applies the reward table in 5.2 through platform rewards with an idempotency key, bumps
  stats, posts the feed moment unless `quiet`, saves the keepsake, writes the handoff result and returns where
  to navigate. Feature code never calls rewards, feed or notifications directly.

v1: everything above except `one-phone`, which may ship behind a flag. Later: resurfacing old sealed answers
for "has this changed?" rounds.

### 4.3 `party-stage-kit` — `src/kits/party-stage-kit/`

No domain dependencies. Presentational only: props in, callbacks out, no document access. It is the one place
in the party domain that may import `pet-otter-kit` (for `OtterAvatar` and `OtterReaction`); `PartnerOtter`
falls back to the platform identity colour and initial if that kit is absent.

```ts
type Who = { id: string; name: string; color: string };

export function SessionShell(p: { title: string; step?: number; steps?: number; me: Who; partner: Who;
  partnerState?: 'away' | 'here' | 'thinking' | 'sealed'; onExit: () => void;
  menu?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode }): JSX.Element;
export function PartnerOtter(p: { who: Who; mood?: 'idle' | 'curious' | 'delighted' | 'smug' | 'sleepy';
  size?: number }): JSX.Element;
export function PromptCard(p: { text: string; eyebrow?: string; depth?: 1 | 2 | 3 | 4; from?: Who /* bottle */;
  note?: string; size?: 'md' | 'lg'; actions?: React.ReactNode }): JSX.Element;
export function DepthBadge(p: { depth: 1 | 2 | 3 | 4 }): JSX.Element;
export function FilterChips<T extends string>(p: { options: { id: T; label: string }[]; value: T[];
  onChange: (v: T[]) => void; single?: boolean }): JSX.Element;

export function ChoiceRow<T extends string>(p: { options: { id: T; label: string; sub?: string }[];
  value?: T; onPick: (id: T) => void; layout?: 'two' | 'four' | 'stack'; disabled?: boolean;
  allowOther?: { value?: string; onChange: (text: string) => void } }): JSX.Element;
export function PredictRow<T extends string>(p: { label: string; options: { id: T; label: string }[];
  value?: T; onPick: (id: T) => void }): JSX.Element;
export function BecauseInput(p: { value: string; onChange: (v: string) => void; max?: number;
  placeholder?: string }): JSX.Element;
export function SealButton(p: { ready: boolean; sealed: boolean; onSeal: () => void; onUnseal?: () => void }): JSX.Element;

export function SealedBubble(p: { state: 'empty' | 'mine' | 'theirs' | 'both'; who?: Who; count?: number;
  onOpen?: () => void }): JSX.Element;
export function RevealStage(p: { left: React.ReactNode; right: React.ReactNode; me: Who; partner: Who;
  verdict?: 'twin' | 'split' | 'discovery' | 'none'; caption?: string; onDone?: () => void;
  reducedMotion?: boolean }): JSX.Element;
export function FollowUp(p: { text: string; onTellMeLater?: () => void; onTalking?: () => void }): JSX.Element;
export function StampTray(p: { onStamp: (s: 'funniest' | 'sweetest' | 'unhinged') => void; given?: string }): JSX.Element;
export function HostLine(p: { text: string }): JSX.Element;                    // Barnacle speech bubble

export function WaitingPanel(p: { headline: string; actions: { label: string; onPress: () => void;
  hint?: string }[] }): JSX.Element;                                             // "while you wait" choices
export function PassThePhone(p: { to: Who; onReady: () => void }): JSX.Element;
export function TalkingOverlay(p: { onResume: () => void }): JSX.Element;      // dims the screen; no timer shown
export function SummaryCard(p: { title: string; lines: string[]; splits?: { label: string; a: string; b: string }[];
  rewards?: { shells: number; pearls: number }; primary: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void }; children?: React.ReactNode }): JSX.Element;
export function ReadAloudBook(p: { title: string; pages: { text: string; by?: Who; highlights?: { word: string;
  by: Who }[] }[]; onClose: () => void; onSave?: () => void }): JSX.Element;    // yarn, silly shells, tales
export function KeepsakeTile(p: { kind: string; title: string; subtitle?: string; preview?: React.ReactNode;
  onOpen: () => void }): JSX.Element;
export function Meter(p: { value: number; of: number; label: string; stars?: 0 | 1 | 2 | 3 }): JSX.Element;
export function CountdownRing(p: { ms: number; total: number; calm?: boolean }): JSX.Element;
export const partySfx: { seal(): void; pop(): void; twin(): void; discovery(): void; stamp(): void; pageTurn(): void };
```

Rules: every component honours reduced motion, is fully usable with a screen reader (the reveal announces both
answers in text), keeps touch targets at 44 px or more, and never signals with colour alone. Sounds and haptics
go through the platform Game kit and its preferences.

### 4.4 `party-canvas-kit` — `src/kits/party-canvas-kit/`

No domain dependencies. Built on the platform Game kit (touch input, haptics) and realtime channels. Other
domains may import it (for example a doodled note).

```ts
export interface Stroke { color: number; width: number; erase?: boolean;
  t: number;                          // ms from drawing start
  pts: number[];                      // x, y, dt triples; x and y quantised to 0..1023
}
export interface Drawing { v: 1; aspect: 1 | 0.8; strokes: Stroke[]; ms: number }
export const PALETTE: readonly string[];            // 8 colours that work on light and dark paper
export const WIDTHS: readonly number[];             // 3 widths
export interface DrawConstraints { maxStrokes?: number; maxMs?: number; noLift?: boolean;
  colors?: number[]; undo?: boolean; inkBudget?: number }

export function DrawPad(p: { value: Drawing; onChange: (d: Drawing) => void; constraints?: DrawConstraints;
  ink?: LiveInk; readOnly?: boolean; aspect?: 1 | 0.8; toolbar?: 'full' | 'minimal' | 'none' }): JSX.Element;
export function DrawingReplay(p: { drawing: Drawing; speed?: 1 | 2 | 4; autoPlay?: boolean; scrub?: boolean;
  onEnd?: () => void }): JSX.Element;
export function DrawingThumb(p: { drawing: Drawing | string; size: number }): JSX.Element;
export function LiveCanvas(p: { ink: LiveInk; aspect?: 1 | 0.8 }): JSX.Element;      // the watcher's view

export interface LiveInk { role: 'draw' | 'watch'; connected: boolean; snapshot(): Drawing; clear(): void }
export function useLiveInk(channel: string, role: 'draw' | 'watch'): LiveInk;
// points are batched every 50 ms; a watcher who joins late asks for and receives a snapshot

export function emptyDrawing(aspect?: 1 | 0.8): Drawing;
export function encodeDrawing(d: Drawing): string;                 // delta + varint + base64
export function decodeDrawing(s: string): Drawing;
export function simplify(d: Drawing, epsilon?: number): Drawing;   // Ramer–Douglas–Peucker per stroke
export function previewOf(d: Drawing, maxBytes?: number): string;  // for keepsake previews, default 2 KB
export function saveDrawing(collection: string, id: string, d: Drawing): Promise<void>;   // chunk docs <= 6 KB
export function useStoredDrawing(collection: string, id: string): Drawing | undefined;
export function drawingToPng(d: Drawing, px: number): Promise<Blob>;   // collages and exports
```

Targets: 60 fps while drawing on a mid-range phone, pointer capture with coalesced events where available,
a typical 60-second doodle under 12 KB encoded, replay timing faithful to within 50 ms, undo that also undoes
on the watcher's screen.

---

## 5. How it all connects

### 5.1 The loop

```
Sandbar  ──>  pick a game or open what is waiting
   │            │
   │            ├─ deck-kit deals cards (Tonight, fences, heat cap, never-repeat)
   │            ├─ play-kit runs the round (sealed bubbles, turns via Match kit, live via Live kit)
   │            ├─ stage-kit shows it (reveal, follow-up, stamps)
   │            └─ finishPlay ──> Shells / Pearls / Bond XP · stats · feed moment · keepsake · handoff result
   │
   ├─ Shelf: keepsakes, stamps, titles        (from every game)
   ├─ Story queue: "tell me later"            (from every reveal)
   ├─ Stash: bottles for any deck             (drift back into every game)
   └─ Moonpath: strings games into an evening (partyLink → game → handoff result → next stage)
```

Module-to-module rules:

- **No feature imports another feature.** Games reach each other only through `partyLink` deep links and the
  `handoffs` collection. Moonpath checks `useAvailableGames()` and substitutes when a game is not installed.
- **Every game supports launch.** If `usePartyLaunch()` returns a launch, the game skips its lobby, creates or
  joins the session with `handoffSessionId`, plays `rounds` rounds of `mode` live, calls `finishPlay` and
  navigates to `returnTo`.
- **Every reveal can feed the queue and the shelf.** `FollowUp` offers "tell me later"; creative games call
  `saveKeepsake` or pass `keepsake` to `finishPlay`.
- **Every deck that accepts bottles** registers a `BottleSlot`, so the Sandbar stash and the game's own "write
  one" button share data.
- **Shared decks.** Talk decks pull wildcards and surfacing cards from the deck-kit packs so action cards are
  not rewritten per game.

### 5.2 Platform services

| Service | How the Sandbar uses it |
|---|---|
| Synced documents | Many small documents: one per session, per entry, per mark, per custom card, per keepsake. Private documents for sealed answers, secret words, hidden fibs, fences. Compare-and-set for turn moves (through Match kit), for claiming a photo tile and for finishing a session once. |
| Realtime channels | Live ink (doodle), the guesser's drag ghost (same-wave), typing and "sealed" indicators, page turns in a tale read together, Moonpath stage sync. All ephemeral. |
| Presence | "On the Sandbar" plus the game title. Used to offer live pace when both are in the same game. Never used to show that a partner is slow. |
| Rewards | Only through `finishPlay`, reason codes prefixed `party.`. Suggested table (meta owns final numbers and caps): quick 1 Shell; standard 4 Shells and 2 Bond XP; long 8 Shells and 5 Bond XP; both players of a versus game earn the same. **Pair Pearl**: the first party session of a local day that both partners took part in (max 1 per day for the domain). **Co-op Pearl**: three stars or a new co-op best (max 1 per day for the domain). Deck completion: 10 Bond XP once per cycle. Never rewarded: depth reached, heat tier, words typed, talk time, skipping or not skipping. |
| Notifications and inbox | Kinds: `turn` ("Your line in Sea Yarn"), `waiting` (batched: "Three bubbles are waiting on the Sandbar"), `reveal`, `invite` (Moonpath). Budget in 3.3. Quiet sessions use generic text ("Something is waiting on the Sandbar"). No automatic reminders, no message about a partner's inactivity. |
| Activity feed | Posted for: a co-op three-star or new best, a deck completed, a keepsake made, a tale ending found, a Moonpath finished, first play of a game. Never: answer text from sealed rounds, anything from quiet sessions, anything about skips. |
| Stats | Per feature under `party.<game>.*`. Head-to-head records only where versus is the point: trivia Duel, Tall Tails fins, Fishy Facts points. Co-op bests: doodle and glyph streaks, Same Wave stars, Climb height. Domain totals: `party.sessions`, `party.discoveries`, `party.keepsakes`, `party.decksCompleted`. |
| Streak and local-day helpers | Local day for the Pair Pearl and the daily six. The resetting-streak helper is not used. A doodle "streak" is consecutive correct guesses inside the game, not a calendar streak. |
| Image blobs | Shore Snaps tiles and photo dares only; nine photos per hunt; any photo can be deleted by either partner. |
| Deep links | `/f/<module-id>?mode=&rounds=&pl=&ps=&ret=` (see `partyLink`); keepsake links open the artefact in its own game. |
| Core kits | UI kit everywhere. Match kit for model T. Live kit for model L. Game kit for seeded random, sound, haptics, touch and the canvas loop. |

### 5.3 Boundaries with other domains (please check against their overviews)

| Topic | Owner | What party does |
|---|---|---|
| The daily question ritual and its history | Together | Not built here. Deep Dive is a deck you open on purpose, with no daily cadence. |
| Living map of each other | Together (if `us-inner-atlas` ships) | Know Your Otter keeps its own Discovery Reef and saves each discovery as a keepsake Together may link to. No second atlas. |
| A how-I-feel-loved framework | Together (if `us-care-menu` ships) | How We Float has one light quiz, "Warm Fuzzies", with no typology; its result links to the fuller tool when present. |
| Memories timeline | Together | Party owns the keepsake shelf and posts feed moments with deep links. It never writes into `us-*` collections. |
| Convergence word game, co-op clue grid, anything needing a dictionary | Word | Same Wave's Echo mode is a one-shot association match, not a convergence loop. |
| Real-world novelty decks and tiny co-op challenges | Together (if `us-uncharted` / `us-sillies` ship) | Moonpath carries its own small challenge deck for use inside an evening only. |
| Long-form story with heroes, stats and progression | Adventure | Driftwood Tales stay short, self-contained and stat-free. |
| Board, card, dice and arcade games | Table and Arcade | None here. Silent-synchrony number play and the lock-and-manual puzzle are offered to those domains (section 9). |
| Otter art | Cove (`pet-otter-kit`) | Used only through `PartnerOtter` in stage-kit, with a fallback. |
| Arcade index, home dashboard, reward caps, push delivery | meta | The Sandbar is the party hub; meta may list party games from `PARTY_CATALOG`. |

---

## 6. Content plan and platform notes

### 6.1 Content

All content is freshly written, bundled as data, lazily imported per pack. Layout per feature:
`src/features/<id>/content/<pack>.ts` exporting typed arrays; heat 2+ packs in separate files named
`*.warm.ts` / `*.hot.ts`. Ids are `<prefix>-<4 digits>`, never renumbered or reused; a wording fix bumps `rev`,
a change of meaning takes a new id. Every content file has a unit test that runs `lintDeck`.

| Module | Bank | v1 minimum | Comfortable |
|---|---|---|---|
| deck-kit | wildcards · surfacing cards | 120 · 60 | 200 · 100 |
| rather | dilemmas · this-or-that item pools | 300 · 30 pools of 12 | 500 · 45 pools |
| know-you | questions with 4 options | 300 | 500 |
| deep-dive | cards, 90 per depth · Warm pack | 360 · 40 | 600 · 100 |
| dare-share | shares · dares · Warm pack | 200 · 200 · 60 | 300 · 300 · 150 |
| trivia | verified items over 12 categories | 600 | 1,200+ |
| doodle | words in 3 tiers | 600 | 900 |
| confessions | which-otter prompts · never statements | 250 · 250 | 400 · 400 |
| same-wave | spectrum pairs · echo seed words | 150 · 300 | 250 · 500 |
| fishy | verified facts with 3 decoys · fib categories | 200 · 60 | 400 · 90 |
| emoji | target phrases · curated emoji keyboard | 400 · about 300 | 600 |
| yarn | openers · dice icons · twists | 100 · 60 · 40 | 200 · 90 · 80 |
| how-we-float | quizzes of 8–12 questions with result texts | 12 | 30 |
| tales | stories of 25–40 nodes | 6 | 12+ |
| date-night | paths · challenge cards | 12 · 120 | 30 · 200 |
| twenty | categories with suggestions | 12 × 20 | 20 × 30 |
| silly-shells | templates of 10–14 blanks | 30 | 60 |
| shore-snaps | photo prompts | 200 | 300 |

Writing standards (full detail in the content research note, sections 1.3 to 1.7 and 7):

- Answerable by any adult couple: "your partner", singular they, no assumptions about gender, marriage, kids,
  living together, drinking, money, living parents, faith, ability, hemisphere or long shared history. Cards
  that need one of those carry a `needs` or `topics` tag instead.
- One idea per card; open questions for talk decks, closed and fast for tap decks; specific beats general;
  balanced dilemmas; funny prompts leave the gap for the player.
- Relationship prompts ask for wishes and appreciations, never faults; prefer what, when, how over why; no
  comparing or ranking the partner; no exes prompts outside a fenced topic.
- Trivia and bluff facts: one defensible answer, no time-sensitive wording, same-scale distractors, a payoff
  line, `stability`, `verifiedOn` and `sourceNote` on every item, each fact checked twice and independently,
  nothing from the list of famous-but-disputed "facts". When in doubt, cut.
- Heat 2 and 3 are conversation prompts in plain, non-graphic words. v1 ships the two switches and Warm packs
  for Deep Dive and Dare or Share only. Hot packs are deferred; the switch exists so nothing changes later.

### 6.2 Platform assumptions and requests

1. **Sealed pair reveal.** Wanted: a primitive where private documents in a named group become readable by
   both as soon as every member has written theirs, evaluated server-side. Fallback inside play-kit if it does
   not exist: entries are written shared but **fetch-gated** (the kit does not subscribe to the partner's
   entry for a step until this device has sealed that step). The public API is identical either way.
2. **Mutual flag.** Wanted: a server-evaluated AND of two private booleans for the heat switches. Fallback:
   kit-internal `consent` documents that no screen reads.
3. **Idempotent rewards** with a caller-supplied key, and caps applied by the platform.
4. **Notification dedupe key and generic-text option**, so the budget in 3.3 is enforceable.
5. **Module registry** query (`is this module installed`) for `useAvailableGames`.
6. **Match kit**: several concurrent matches per module, a private slot per player (secret word, hidden fib),
   and a query for "my turn" counts by module so the Sandbar can show one combined stack.
7. **Memories intake** (optional): a platform or Together call to offer a keepsake to the memories timeline.

---

## 7. Build order

Wave 0, four engineers in parallel (the signatures in section 4 are the contract; write `types.ts` first):

1. `party-deck-kit` and `party-stage-kit` and `party-canvas-kit` have no domain dependencies.
2. `party-play-kit` needs only deck-kit's types.

Wave 1, priority 1 features in parallel once the kits compile:

3. `party-rather` first to land: it is the reference implementation of the sealed pair with predict, and it
   exercises deck-kit, play-kit and stage-kit end to end. Other specs should copy its screen flow.
4. `party-know-you`, `party-deep-dive`, `party-dare-share` (deck-heavy; dare-share is the reference for model T
   and for the Warm tier).
5. `party-trivia` (engine first, content files by category in parallel) and `party-doodle` (reference for
   canvas-kit and live pace).
6. `party-sandbar` can start with the kits and fill in as games land; it reads only kit data.

Wave 2, priority 2: `party-confessions`, `party-same-wave`, `party-fishy`, `party-emoji`, `party-yarn`,
`party-how-we-float`, `party-tales` in parallel; `party-date-night` last in the wave because it launches the
others (it degrades to inline stages if they are missing).

Wave 3, priority 3: `party-twenty`, `party-silly-shells`, `party-shore-snaps`.

Value per line if time is short: kits → rather → know-you → doodle → deep-dive → sandbar → trivia →
dare-share → confessions → same-wave → the rest.

Pure logic that must have unit tests in every module: dealing and eligibility, scoring, guess matching, state
transitions of a round, content lint, graph validation for tales, script validation for Moonpath, drawing
encode and decode round trips.

Each spec's two-phone acceptance scenario should include: partner A plays while B is offline and banks a
second round; B returns to a stack, answers, and sees the reveal immediately; A opens later and sees the same
reveal; rewards are granted once each; a fenced topic never appears on either phone.

---

## 8. Naming and tone

Voice: a clever friend at a beach bar who hands you a card and then leaves you to it. Warm, quick, a little
dry. Second person, gender-neutral, short lines. Barnacle hosts with one-liners and never comments on the
relationship.

| Do | Do not |
|---|---|
| "Three bubbles are waiting for you." | "Sam is waiting for your answer." |
| "New discovery." | "Wrong." |
| "You matched on 14 of 20." | "70% compatible." |
| "Staying in the Wade tonight." | "Sam didn't want to go deeper." |
| "That deck is resting." | "Your partner turned off Warm." |
| "Skip. Plenty more in the sea." | "Skipped (2 left)." |
| "Ask them: what's the story there?" | Three paragraphs of advice. |
| "You finished the deck. Second tide is in." | "No more questions available." |

Banned in party copy: compatibility, score your relationship, fail, lose, wrong (for predictions), streak
(as a calendar notion), refused, overdue, still waiting on, should, must, normal couple, love language,
truth-teller or liar as labels for a person.

Naming rules:

- Sea, shore and otter words, with puns only where they stay readable: Rather Otter, Which Otter?,
  Otterglyphs, Tall Tails, Something Fishy.
- Depths are **Splash, Wade, Swim, Dive**. Heats are **Sweet, Flirty, Warm, Hot**. Use these everywhere.
- Traditional parlour formats appear under our own titles; rule screens may say "a twist on twenty questions"
  in plain words, never a brand name.
- Avoid names taken elsewhere in the app: Tideline, Tide Pool, Low Tide, Ripples, Pocket, Lantern (Cove);
  Beachcomber, Bottle Cipher, Drift Together, Lantern Signals (Word); Tide Question, Inner Atlas, Care Menu
  (Together).
- No drinking framing anywhere (confession games are not drinking games). No public holidays; themed packs
  have neutral names ("Cozy Season") and are switched on by the couple.

Accessibility defaults for every module: reduced-motion reveals, text alternatives for every drawing replay
("Sam drew for 42 seconds; the word was lighthouse"), timers that can be relaxed or switched off in any co-op
or talk mode, typed and tapped alternatives to every drag, "said it out loud" as an alternative to typing in
talk games, movement and prop cards carry seated or no-prop alternatives, nothing depends on colour alone.

---

## 9. Explicitly deferred

Listed so nobody builds them by accident and so later waves have a backlog.

- **Fathom It**: numeric closest-guess trivia with betting on whose guess is nearer (the best equaliser for
  unequal trivia strength). Trivia items already carry an optional `numeric` field so the bank is ready; v1
  uses it only for the Duel tie-break.
- **Drawing telephone** (alternate write, draw, describe under constraint cards) and fold-over "finish my
  drawing". Canvas-kit constraints already support it.
- **Quips**: both finish a silly prompt, pick your partner's line out of a line-up with house quips, award a
  stamp. Thin module on the kits; first candidate for a later wave.
- **Rank lists** (order five items, compare, defend the biggest gap) as a standalone game; a rank-three
  question form exists inside How We Float.
- **Hot takes** slider deck for Rather Otter.
- **Hot (heat 3) packs**; the switch and tier plumbing ship in v1, the content does not.
- **Re-ask after a season** ("has this changed?") and personal-season packs keyed to Raft dates.
- **One-phone mode** beyond the five games in 3.4.
- **Trivia About Us** beyond simple bottle questions; "teach me" bonus; specialty tracking.
- **Solo Twenty Bubbles** against Barnacle (needs an attribute table for bundled secrets).
- **Race mode** for Shore Snaps and scheduled Moonpath invitations on the shared calendar.
- **Standalone real-world challenge deck** (cook, move, make); v1 has challenge cards only inside Moonpath.
- **Silent ascending-numbers synchrony game** and the **lock-and-manual asymmetric puzzle**: offered to Table
  and Arcade; not party's to build.
- **Voice or video**, **AI-written prompts**, **sharing packs outside the Raft**: out of scope by the brief.

Risks to watch: sealed reveal must be immediate and reliable (the top complaint in comparable apps is a
partner's answer not appearing); fact verification for trivia and bluff content; canvas performance and
drawing size on mid-range phones; Moonpath's coupling to other modules (mitigated by the handoff contract and
inline fallbacks); play-kit is on everyone's critical path, so its API freezes first.
