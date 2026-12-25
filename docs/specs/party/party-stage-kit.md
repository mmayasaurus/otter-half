# Stage Kit — `party-stage-kit`

Kind: kit · Size: M (upper end) · Priority: 1 · Path: `src/kits/party-stage-kit/` · Domain deps: none
(optional soft link to `pet-otter-kit`) · Platform: `@/core/ui`, `@/core/fx`, `@/core/sdk` (types only)

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/party/_overview.md` (sections 3, 4.3, 8).
Where this spec and the overview's section 4.3 differ, this spec only **adds optional props**; every signature
in 4.3 still type-checks against what is defined here.

---

## 1. Summary and fantasy

The Stage Kit is the Sandbar's shared stage: one look, one set of gestures and one reveal ritual for every
party game. Two people answer in secret, two bubbles sit side by side, and then both pop **in the same
instant** so neither of you sees the other's answer first. That half-second is the product; everything else
in this kit exists to set it up or to get out of its way afterwards.

For the couple it means every game on the Sandbar feels like the same warm place: the same otters in the
corner, the same seal, the same pop, the same quiet "tell me later" after it. For engineers it means a party
feature is rules plus content; the screen is assembled from these parts.

---

## 2. Modes and two-player model

The kit is **purely presentational**. It reads no synced documents, opens no channels, grants nothing and
sends nothing. Callers (features, using `party-play-kit`) own all state and pass it in as props.

What the kit guarantees for two phones:

| Guarantee | How |
|---|---|
| Both answers appear in the same animation frame on a phone | `RevealStage` flips both panels from one state change; there is no stagger and no way to render one side early. |
| Both phones can pop at the same moment when both are online | The caller passes `delayMs`, computed with the exported pure helper `popDelay(revealAt, now())` from a shared server timestamp. Each phone schedules its own pop at the same server instant (± clock sync, about 100 ms). |
| No screen can say the partner has not answered | The vocabulary of states has no such member. `SessionShell.partnerState` is `away | here | thinking | sealed`; `SealedBubble.state` is `empty | mine | theirs | both`. Every built-in label describes what is ready for *you* (section 6.1). |
| The partner's answer cannot be read early by assistive tech | Answer panels are `aria-hidden` and not rendered in the accessibility tree until the pop. |
| Nothing depends on the partner being present | Every component renders from props alone. With the partner offline the caller passes `partnerState="away"` and a `WaitingPanel`; nothing in the kit blocks, spins or times out. |

### 2.1 What each partner sees during a sealed pair (model S)

The caller derives two values with the kit's pure helpers `bubbleState` and `derivePartnerState` and passes
them down. A is the partner who answers first.

| Moment | Phone A | Phone B |
|---|---|---|
| Nobody has sealed | `SealedBubble state="empty"`, `SealButton ready={false}` until a choice is made | Same |
| A seals | Bubble `mine` ("Your answer is sealed"), `SealButton sealed`, optional `onUnseal` link, a `WaitingPanel` with things to do | Shell badge on A's otter: `sealed`. Bubble `theirs` ("A bubble from A is ready for you"). B's own controls are unchanged. |
| B is offline when A seals | Same as above; partner badge `away`. No text about B. | Nothing yet. When B next opens the game the bubble is `theirs`, or a stack with `count` if A banked several. |
| B seals | Bubble `both`, then `RevealStage` | Bubble `both`, then `RevealStage` immediately (B never waits on A's phone) |
| Reveal, both online | Pops at `revealAt + 1500 ms` server time | Pops at the same server time |
| Reveal, A opens hours later | Default ritual: 900 ms of anticipation, then the pop | — |
| After the pop | `FollowUp`, `StampTray`, then the caller's next step or `SummaryCard` | Same |

### 2.2 Other models

- **T (async turns):** the caller uses `SessionShell`, `PromptCard`, `WaitingPanel`, `SummaryCard`,
  `ReadAloudBook`, `KeepsakeTile`. The reveal components are optional.
- **L (live):** `CountdownRing` and `Meter` are controlled by the caller from Live kit state; `thinking` and
  `sealed` badges come from channel or presence data the caller already has.
- **H (one phone):** `PassThePhone` fully covers the screen between the two answers so the first answer
  cannot be seen; `RevealStage` works unchanged with both answers held in memory.
- **Partner away:** nothing changes in the kit. The away law is satisfied by the caller passing at least two
  actions to `WaitingPanel` (the component warns in development if it gets fewer than two).

---

## 3. Public API

Entry point: `src/kits/party-stage-kit/index.ts`. Nothing else is importable.

### 3.1 Types

```ts
import type { ReactNode } from 'react';
import type { OtterLook } from '@/core/sdk';

/** A platform `Member` is structurally a `Who`. Plain `{ id, name, color }` objects are also valid. */
export type Who = { id: string; name: string; color: string; otter?: OtterLook };

export type PartnerState = 'away' | 'here' | 'thinking' | 'sealed';
export type BubbleState = 'empty' | 'mine' | 'theirs' | 'both';
export type Verdict = 'twin' | 'split' | 'discovery' | 'none';
export type OtterMood = 'idle' | 'curious' | 'delighted' | 'smug' | 'sleepy';
export type StampId = 'funniest' | 'sweetest' | 'unhinged';
export type DepthLevel = 1 | 2 | 3 | 4;
```

### 3.2 Components

Props marked **(+)** are additions to overview 4.3; all are optional.

```ts
// ---- frame -----------------------------------------------------------------------------
export function SessionShell(p: {
  title: string;
  step?: number;                 // 0-based index of the current step (matches play-kit step indexes)
  steps?: number;                // total steps; dots are hidden when undefined or < 2
  me: Who; partner: Who;
  partnerState?: PartnerState;   // undefined = no badge at all
  onExit: () => void;
  menu?: ReactNode;              // top-right slot, e.g. deck-kit CardMenu trigger
  footer?: ReactNode;            // sticky thumb-zone slot, e.g. SealButton
  children: ReactNode;
}): JSX.Element;

export function PartnerOtter(p: {
  who: Who;
  mood?: OtterMood;              // default 'idle'
  size?: number;                 // px, default 40, clamped to 24..96
  silent?: boolean;              // (+) never play an otter reaction on mood change
}): JSX.Element;

// ---- prompt ----------------------------------------------------------------------------
export function PromptCard(p: {
  text: string;
  eyebrow?: string;              // small caps line above, e.g. the deck or category name
  depth?: DepthLevel;            // renders a DepthBadge in the top-right corner
  from?: Who;                    // bottle card: renders the "A bottle from <name>" label
  note?: string;                 // small print under the text (payoff line, rule reminder)
  size?: 'md' | 'lg';            // default 'lg'
  actions?: ReactNode;           // bottom row slot
}): JSX.Element;

export function DepthBadge(p: { depth: DepthLevel }): JSX.Element;

export function FilterChips<T extends string>(p: {
  options: { id: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
  single?: boolean;              // at most one selected
}): JSX.Element;

// ---- answering -------------------------------------------------------------------------
export function ChoiceRow<T extends string>(p: {
  options: { id: T; label: string; sub?: string }[];
  value?: T;
  onPick: (id: T) => void;
  layout?: 'two' | 'four' | 'stack';   // default: 'two' for 2 options, 'four' for 4, else 'stack'
  disabled?: boolean;
  allowOther?: {
    value?: string;
    onChange: (text: string) => void;
    label?: string;              // (+) default labels.other
    placeholder?: string;        // (+)
    max?: number;                // (+) default 40
  };
}): JSX.Element;

export function PredictRow<T extends string>(p: {
  label: string;                 // e.g. "What will Sam pick?"
  options: { id: T; label: string }[];
  value?: T;
  onPick: (id: T) => void;
}): JSX.Element;

export function BecauseInput(p: {
  value: string;
  onChange: (v: string) => void;
  max?: number;                  // default 80
  placeholder?: string;
  label?: string;                // (+) accessible name, default labels.note
}): JSX.Element;

export function SealButton(p: {
  ready: boolean;                // false = disabled
  sealed: boolean;
  onSeal: () => void;
  onUnseal?: () => void;         // when given and sealed, shows the "Change my answer" link
  labels?: { seal?: string; sealed?: string; unseal?: string; notReady?: string };   // (+)
}): JSX.Element;

// ---- sealed and reveal -----------------------------------------------------------------
export function SealedBubble(p: {
  state: BubbleState;
  who?: Who;                     // the partner, used for the 'theirs' label and tint
  count?: number;                // stack size; shown as a number badge when > 1
  onOpen?: () => void;           // makes the bubble a button (states 'theirs' and 'both')
  size?: 'sm' | 'md' | 'lg';     // (+) 44 / 72 / 112 px, default 'md'
  label?: string;                // (+) overrides the built-in accessible label
}): JSX.Element;

export function RevealStage(p: {
  left: ReactNode;               // MY answer, always on the left
  right: ReactNode;              // my PARTNER's answer, always on the right
  me: Who; partner: Who;
  verdict?: Verdict;             // default 'none'
  caption?: string;              // one line under the verdict, written by the caller
  onDone?: () => void;           // fires once when the ritual has settled
  reducedMotion?: boolean;       // overrides the device preference when defined
  answers?: { me: string | null; partner: string | null };   // (+) plain text for screen readers; null = skipped
  delayMs?: number;              // (+) anticipation before the pop; default 900 (300 with reduced motion)
  effect?: 'pop' | 'flip';       // (+) default 'pop'
  layout?: 'side' | 'stack';     // (+) default 'side'
  instant?: boolean;             // (+) render already revealed: no ritual, no sound, no onDone (history views)
}): JSX.Element;

export function FollowUp(p: {
  text: string;                  // exactly one nudge
  onTellMeLater?: () => void;
  onTalking?: () => void;
  laterDone?: boolean;           // (+) render "Tell me later" as already saved
}): JSX.Element;

export function StampTray(p: {
  onStamp: (s: StampId) => void;
  given?: string;                // a StampId already given this round: shown pressed, the rest disabled
  disabled?: boolean;            // (+)
}): JSX.Element;

export function HostLine(p: { text: string }): JSX.Element;

// ---- waiting, passing, talking ---------------------------------------------------------
export function WaitingPanel(p: {
  headline: string;
  actions: { label: string; onPress: () => void; hint?: string }[];
}): JSX.Element;

export function PassThePhone(p: { to: Who; onReady: () => void; hint?: string /* (+) */ }): JSX.Element;

export function TalkingOverlay(p: {
  onResume: () => void;
  title?: string;                // (+) default labels.talking.title
}): JSX.Element;

// ---- endings and keepsakes -------------------------------------------------------------
export function SummaryCard(p: {
  title: string;
  lines: string[];
  splits?: { label: string; a: string; b: string }[];
  rewards?: { shells: number; pearls: number };
  primary: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
  people?: [Who, Who];           // (+) column headers for splits: [a, b]
  children?: ReactNode;
}): JSX.Element;

export function ReadAloudBook(p: {
  title: string;
  pages: { text: string; by?: Who; highlights?: { word: string; by: Who }[] }[];
  onClose: () => void;
  onSave?: () => void;
  saved?: boolean;               // (+) show the save action as done
  startPage?: number;            // (+) 0-based, default 0 (the cover is page -1 and always shown first)
}): JSX.Element;

export function KeepsakeTile(p: {
  kind: string;
  title: string;
  subtitle?: string;
  preview?: ReactNode;
  onOpen: () => void;
  isNew?: boolean;               // (+) small "new" marker (dot plus the word)
}): JSX.Element;

export function Meter(p: { value: number; of: number; label: string; stars?: 0 | 1 | 2 | 3 }): JSX.Element;

export function CountdownRing(p: { ms: number; total: number; calm?: boolean; size?: number /* (+) 56 */ }): JSX.Element;

// ---- sound -----------------------------------------------------------------------------
export const partySfx: {
  seal(): void; pop(): void; twin(): void; discovery(): void; stamp(): void; pageTurn(): void;
};
```

### 3.3 Pure helpers, labels and gallery

```ts
// ---- state helpers for callers (pure) ---------------------------------------------------
export function bubbleState(mineSealed: boolean, partnerSealed: boolean): BubbleState;
//   false,false -> 'empty' · true,false -> 'mine' · false,true -> 'theirs' · true,true -> 'both'

export function derivePartnerState(i: {
  online: boolean;               // presence.online
  inThisGame: boolean;           // presence.at is this module's route or any path below it (/f/<id>/s/<session>)
  typing?: boolean;              // a channel hint, already debounced by the caller
  sealed?: boolean;              // the partner's entry for this step exists
}): PartnerState;
//   sealed wins over everything; else !online or !inThisGame -> 'away'; else typing -> 'thinking'; else 'here'

/** Shared pop moment for two online phones. revealAt = the later of the two sealedAt server times. */
export function popDelay(revealAt: number, nowMs: number): number;
//   d = revealAt + 1500 - nowMs;  300 <= d <= 3000 ? d : 900

// ---- accessibility text (pure, unit-tested) ---------------------------------------------
export function revealAnnouncement(i: {
  me: Who; partner: Who;
  answers?: { me: string | null; partner: string | null };
  leftText?: string; rightText?: string;      // fallback text extracted from the left/right nodes
  verdict?: Verdict; caption?: string;
}, labels?: StageLabels): string;
export function nodeText(node: ReactNode): string;             // flattens string/number children of host elements
export function clampNote(value: string, max: number): string; // newline-free, at most `max` code points
export function segmentHighlights(text: string, highlights: { word: string; by: Who }[]):
  { text: string; by?: Who }[];
export function pageAnnouncement(page: { text: string; by?: Who; highlights?: { word: string; by: Who }[] },
  index: number, total: number, labels?: StageLabels): string;
export function countdownAnnouncement(prevMs: number, ms: number, labels?: StageLabels): string | null;

// ---- labels -----------------------------------------------------------------------------
export interface StageLabels { /* full shape in section 6.1 */ }
export const DEFAULT_LABELS: StageLabels;
export function StageLabelsProvider(p: { value: DeepPartial<StageLabels>; children: ReactNode }): JSX.Element;

// ---- visual test surface ----------------------------------------------------------------
export function StageGallery(): JSX.Element;    // lazy: `export const StageGallery = lazy(() => import('./gallery/Gallery'))`
```

### 3.4 Usage: a sealed pair with predict (the Rather Otter flow)

The feature owns the data; the placeholders `pick`, `guess`, `note`, `mine`, `partnerSealed`, `revealed`,
`seal`, `unseal`, `revealAt` stand for values from `party-play-kit` hooks and local state.

```tsx
import { now, useMe, usePartner } from '@/core/sdk';
import { usePartnerState } from '@/kits/party-play-kit';
import { SessionShell, PromptCard, ChoiceRow, PredictRow, BecauseInput, SealButton, SealedBubble,
  RevealStage, FollowUp, StampTray, WaitingPanel, bubbleState, popDelay }
  from '@/kits/party-stage-kit';

function DilemmaStep() {
  const me = useMe(); const partner = usePartner()!;
  const { state: partnerState } = usePartnerState(session.id, step);   // play-kit sessions; others: section 5

  if (revealed) return (
    <SessionShell title="Rather Otter" step={step} steps={5} me={me} partner={partner} onExit={exit}>
      <RevealStage me={me} partner={partner}
        left={<Answer label={mine.label} because={mine.note} />}
        right={<Answer label={theirs.label} because={theirs.note} />}
        answers={{ me: mine.label, partner: theirs.label }}
        verdict={mine.id === theirs.id ? 'twin' : guessedRight ? 'split' : 'discovery'}
        caption={caption} delayMs={popDelay(revealAt, now())} onDone={markWatched} />
      <FollowUp text="Ask them: what tipped it?" onTellMeLater={pinStory} onTalking={openTalking} />
      <StampTray onStamp={stamp} given={stampGiven} />
    </SessionShell>
  );

  return (
    <SessionShell title="Rather Otter" step={step} steps={5} me={me} partner={partner}
      partnerState={partnerState} onExit={exit}
      footer={<SealButton ready={!!pick && !!guess} sealed={!!mine} onSeal={() => seal(pick, guess, note)}
        onUnseal={partnerSealed ? undefined : unseal} />}>
      <PromptCard eyebrow="Would you rather" text={card.text} depth={card.depth} />
      <ChoiceRow options={card.options} value={pick} onPick={setPick} disabled={!!mine} />
      <PredictRow label={`What will ${partner.name} pick?`} options={card.options} value={guess} onPick={setGuess} />
      <BecauseInput value={note} onChange={setNote} placeholder="because…" />
      <SealedBubble state={bubbleState(!!mine, partnerSealed)} who={partner} />
      {mine && <WaitingPanel headline="Sealed. It pops when you're both in." actions={[
        { label: 'Bank another round', onPress: bankNext, hint: 'Up to three ahead' },
        { label: 'Write a bottle', onPress: openBottleEditor } ]} />}
    </SessionShell>
  );
}
```

One phone, pass and play:

```tsx
{phase === 'pass' && <PassThePhone to={partner} onReady={() => setPhase('second-answer')} />}
```

A finished story:

```tsx
<ReadAloudBook title="The Kettle That Wanted a Holiday" pages={pages} onClose={close} onSave={keep} saved={kept} />
```

---

## 4. Rules and mechanics

### 4.1 Global rules (every component)

1. **Touch targets** are at least 44 × 44 CSS px, including icon buttons, chips, page arrows and stamp
   buttons. Adjacent targets are at least 8 px apart.
2. **Nothing is signalled by colour alone.** Every state also changes a shape, an icon or a word:
   selection adds a check icon and a 3 px border; verdicts have a glyph and a label; authors have different
   underline patterns; stars are filled versus outlined.
3. **Reduced motion.** Read `useReducedMotion()` from `@/core/fx` once per component. In reduced mode: no
   scale, rotate, translate, bob, pulse or particle animation; state changes are 150 ms opacity cross-fades
   or instant. Looping animations do not run at all.
4. **Sound and haptics** only through `partySfx`, which only calls `sfx` and `haptics` from `@/core/fx`
   (PLATFORM.md section 10 places these in `@/core/fx`; the overview's "Game kit" wording means the same
   service). No `AudioContext`, no `navigator.vibrate`.
5. **Layout.** Portrait, 360 to 430 px wide. Page gutter 16 px. No component causes horizontal page scroll at
   360 px. All sizes in `rem` so text scales to 200%; text wraps rather than truncates, except
   `KeepsakeTile` titles (2-line clamp with the full title in the accessible name) and the shell title
   (1 line, ellipsis, full title in `aria-label`).
6. **Safe areas.** `SessionShell` delegates to `Screen`. Full-screen overlays (`PassThePhone`,
   `TalkingOverlay`, `ReadAloudBook`) use `pt-safe pb-safe pl-safe pr-safe`.
7. **Tokens.** Semantic Tailwind tokens only. The single exception is `who.color` (identity data), applied
   through inline `style` and used **only** for stripes, rings, borders, underlines and bubble tints, never
   as text colour or as a background behind text, so contrast never depends on it. A value that is not a
   3, 4, 6 or 8 digit hex falls back to the `primary` token.
8. **Copy.** The kit renders caller strings verbatim (no truncation except as stated, no markdown, no HTML).
   The only strings the kit owns are the labels in section 6.1.
9. **No data.** No import of `db`, `channel`, `useChannel`, `usePresence`, `rewards`, `notify`, `activity`,
   `stats` or any party kit anywhere outside `gallery/` (the gallery uses one ephemeral channel, section 5).
10. **Me left, partner right**, everywhere two people are shown side by side (shell header, reveal, splits
    when `people` is not given follow caller order a then b).
11. **Development guard.** In `import.meta.env.DEV`, caller strings passed to `WaitingPanel.headline`,
    `RevealStage.caption`, `SummaryCard.title`, `SummaryCard.lines` and `HostLine.text` are tested against
    the banned-phrase pattern below; a match logs one `console.warn` naming the component. Never in
    production, never blocking.
    `/compatib|score your relationship|\bfail(ed|ure)?\b|\blos(e|t|er)\b|\brefused\b|\boverdue\b|still waiting on|has(n't| not) answered|love language/i`

### 4.2 `SessionShell`

- Renders the platform `Screen` with `title`, the back affordance wired to `onExit` (icon button, accessible
  name `labels.exit`), `footer` passed through as the sticky footer, body scrollable with 16 px gutter and
  16 px vertical gap between children. If `Screen`'s back prop cannot take a handler (check
  `docs/api/ui.md`), hide it and place an `IconButton` with an X icon in the leading position.
- Header right side, in order: my `PartnerOtter` (32 px), partner's `PartnerOtter` (32 px, overlapping by
  8 px, on top), then `menu`.
- `onExit` is called directly; the shell shows no confirmation (sessions resume; a caller that needs a
  confirmation shows its own).
- **Step dots**, in a centred row directly under the header, not interactive:

  | Condition | Rendering |
  |---|---|
  | `steps` undefined or < 2 | nothing |
  | 2 ≤ `steps` ≤ 12 | one 8 px dot per step, 6 px gap. Index < `step`: filled with a tiny check. Index = `step`: 10 px ring with a filled centre. Index > `step`: hollow. |
  | `steps` > 12 | text "`step + 1` / `steps`" and a 4 px progress bar |

  `step` is clamped to `0..steps-1`; `step` undefined behaves as 0. The row has `role="img"` and
  `aria-label = labels.stepOf(step + 1, steps)`.
- **Partner badge**, 16 px, bottom-right of the partner's otter, with `aria-label` from
  `labels.partner[state](partner.name)`:

  | State | Glyph | Otter | Motion |
  |---|---|---|---|
  | `away` | crescent moon | 60% opacity | none |
  | `here` | solid dot | full | none |
  | `thinking` | three small dots | full, mood `curious` | dots bounce in a 1.2 s loop; reduced motion: static ellipsis |
  | `sealed` | small bubble with a check | full | one 300 ms scale-in when the state is entered |
  | undefined | no badge | full | — |

  Tapping the partner's otter shows the label in a small tooltip for 2 s (touch has no hover).
- There is no badge for the user's own otter and no state that means "has not answered".

### 4.3 `PartnerOtter`

Resolution order, decided once per mount:

1. **`pet-otter-kit` present** → its `OtterAvatar` with `memberId = who.id` and `size` snapped to the nearest
   of 24, 32, 40, 56, 72 (ties round up).
2. **`who.otter` present** → `OtterAvatar` from `@/core/ui` with `look = who.otter`, `size`, and `mood` passed
   only if the mood name is accepted by its prop type in `docs/api/ui.md`.
3. **Otherwise** → a disc: background `who.color`, the first grapheme of `who.name.trim()` upper-cased
   (🦦 when the name is empty), ink chosen by `readableInk(color)` (relative luminance > 0.55 → dark ink,
   else white), 2 px `surface` ring.

Detecting the pet kit without a compile-time dependency:

```ts
// otterBridge.ts
const found = import.meta.glob('/src/kits/pet-otter-kit/index.{ts,tsx}');   // {} when the kit is absent
export async function loadOtterKit(): Promise<OtterKitLike | null>;         // cached promise
type OtterKitLike = {
  OtterAvatar: React.ComponentType<{ memberId: string; size?: 24 | 32 | 40 | 56 | 72; badge?: React.ReactNode }>;
  OtterReaction?: React.ComponentType<{ memberId: string; call: string; onDone?: () => void }>;
};
```

- The module is accepted only if `typeof mod.OtterAvatar === 'function'`. Any load error resolves to `null`.
- Until the promise settles (and forever when it is `null`) tiers 2 or 3 render at the same pixel size, so
  there is no layout shift. An error thrown while rendering the pet component is caught by a local error
  boundary that falls back to tier 2 or 3.
- This glob is the only cross-domain reference in the party domain.

Moods:

| Mood | Tier 1 and 3 badge (12 px, top-right) | Reaction call (tier 1, `OtterReaction`) | Idle motion |
|---|---|---|---|
| `idle` | none | none | none |
| `curious` | question-shaped ripple | `coo` | 4° head tilt, once |
| `delighted` | small sparkle | `chirp` | one 300 ms hop (translateY −4 px) |
| `smug` | tiny raised-eyebrow arc | `chuckle` | none |
| `sleepy` | "z" | none | 3 s slow bob |

- A reaction plays only on a mood **change** after mount (never on mount), only in tier 1, only when
  `silent` is not set, and at most once per 1500 ms per instance.
- Accessible name: `who.name` (mood is decorative; state is announced by the shell badge or the reveal).

### 4.4 `PromptCard`, `DepthBadge`, `FilterChips`

`PromptCard`: a `surface` card, `rounded-card`, `shadow-card`, padding 20 px, text in `font-display`.

| Text length (code points) | `lg` | `md` |
|---|---|---|
| ≤ 60 | 1.75 rem | 1.375 rem |
| 61–100 | 1.5 rem | 1.25 rem |
| > 100 | 1.3125 rem | 1.125 rem |

- Line height 1.25; text is centred when ≤ 60 code points, otherwise left-aligned. Text is an `<h2>`.
- `eyebrow`: 0.75 rem, upper-case, letter-spaced, `ink-3`, above the text.
- `depth`: `DepthBadge` pinned top-right; the eyebrow leaves room for it.
- `from`: a pill above the eyebrow with a bottle glyph, a 3 px left stripe in `from.color` and the text
  `labels.bottleFrom(from.name)`. The caller passes `from` only after the round's reveal (deck-kit rule);
  the kit does not enforce it.
- `note`: 0.875 rem, `ink-2`, separated by a hairline.
- `actions`: bottom row, right-aligned, 8 px gap.
- Empty `text` renders the card frame with a `Skeleton` line (loading state while a deck resolves).

`DepthBadge`: a pill with 1 to 4 small wave marks and the depth word from `labels.depth`
(Splash, Wade, Swim, Dive). `aria-label = labels.depthAria(name)`. The four levels differ by mark count and
word; tone goes `primary-soft` → `primary` only as a secondary cue.

`FilterChips`: wrapping row of `Chip`-style toggle buttons, 44 px high, 8 px gap.

- Multi (default): tapping toggles membership; `onChange` receives the new array in `options` order.
  Container `role="group"`, chips `aria-pressed`.
- `single`: at most one id. Tapping an unselected chip → `[id]`; tapping the selected chip → `[]`.
  Container `role="radiogroup"`, chips `role="radio"` + `aria-checked`.
- Selected chips show a check icon before the label. Ids in `value` that are not in `options` are ignored
  and dropped from the next `onChange`.

### 4.5 `ChoiceRow`, `PredictRow`, `BecauseInput`, `SealButton`

`ChoiceRow`:

| Layout | Grid | Min tile height | Label |
|---|---|---|---|
| `two` | 2 columns, 12 px gap | 96 px | 1.125 rem, centred, wraps |
| `four` | 2 × 2, 10 px gap | 64 px | 1 rem, centred |
| `stack` | 1 column, 8 px gap | 52 px | 1 rem, left-aligned, check on the right |

- Default layout by option count: 2 → `two`, 4 → `four`, anything else → `stack`. More than 4 options with
  `two` or `four` falls back to `stack`.
- `role="radiogroup"`; tiles are real buttons with `role="radio"` and `aria-checked`. Arrow keys move
  focus, Space or Enter picks. `sub` is a second line at 0.8125 rem, `ink-2`.
- Selected tile: 3 px `primary` border, `primary-soft` fill, check icon in the corner, 120 ms press squash
  (scale 0.97 → 1; none in reduced motion). Unselected tiles stay fully opaque so nothing looks rejected.
- Tapping the selected tile again does nothing. Tapping another tile calls `onPick(id)` and
  `haptics.tap()`. `disabled`: no callbacks, `aria-disabled`, 60% opacity on unselected tiles only.
- `allowOther`: one extra full-width row under the options labelled `labels.other`. Tapping it expands a
  single-line text field (accessible name `labels.otherField`, max `max` code points, default 40) and
  focuses it. **Other is the active choice whenever `allowOther.value` is a non-empty string**; then no
  regular tile renders as selected even if `value` is set. Picking a regular tile while the other text is
  non-empty calls `allowOther.onChange('')` and then `onPick(id)`. The caller seals `other || value`.

`PredictRow`: a `surface-2` panel with a dashed border and a small spyglass icon before `label`, so a guess
about your partner never looks like your own answer. Options are pill buttons, 44 px high, wrapping, up to
6. Same radio semantics as `ChoiceRow`, `aria-label = label`. Tapping the selected pill does nothing.

`BecauseInput`: single-line text field built on `TextField`.

- Every change passes through `clampNote(v, max)`: line breaks become spaces, the string is cut to `max`
  code points (counted with `Array.from`), leading whitespace is removed; trailing whitespace is trimmed
  on blur.
- A counter `n/max` appears when `n ≥ max − 20` and uses the `warn` token plus a bold weight at `n = max`.
  `aria-describedby` points to a visually hidden `labels.charsLeft(max − n)`, updated politely.
- Optional by design: no required marker, no error state.

`SealButton`: full-width button, 56 px high.

| `ready` | `sealed` | Rendering | Press |
|---|---|---|---|
| false | false | `secondary` style, `aria-disabled`, label `notReady` | nothing |
| true | false | `primary`, label `seal`, wax-seal glyph | `onSeal()`, `partySfx.seal()`, 250 ms stamp-down animation |
| any | true | `good-soft` fill, check glyph, label `sealed`, not pressable | nothing |

- When `sealed` and `onUnseal` is given, a ghost text button `unseal` (44 px high) sits under it.
- Double-tap guard: after a press, further presses are ignored for 600 ms.
- The seal sound plays on the press, not on the `sealed` prop change, so restoring a sealed step from a
  reload is silent.

### 4.6 `SealedBubble`

A round soap-bubble drawn in SVG (highlight arc, soft rim). Sizes 44, 72, 112 px.

| State | Look | Built-in accessible label | Motion |
|---|---|---|---|
| `empty` | dashed outline, no fill | `labels.bubble.empty` | none |
| `mine` | filled, a small wax seal at the centre | `labels.bubble.mine` | slow bob ±3 px, 2.4 s loop |
| `theirs` | filled, tinted rim in `who.color`, a small gift-ribbon glyph, `PartnerOtter` (40% of size) inside | `labels.bubble.theirs(who.name, count)` | bob plus a shimmer sweep every 4 s |
| `both` | two overlapping bubbles | `labels.bubble.both` | both bob in counter-phase |

- `count > 1`: a number badge (min 20 px) top-right and two offset outlines behind the bubble (a stack).
  `count` above 9 shows "9+". `count ≤ 1` or undefined: no badge.
- With `onOpen` and state `theirs` or `both`, the whole bubble is a button (target at least 44 px even at
  `sm`); in other states `onOpen` is ignored and the element is `role="img"`.
- `who` missing in state `theirs`: neutral rim, label `labels.bubble.theirsAnon(count)`.
- There is no text, glyph or state for a missing partner answer. `mine` describes only the user's bubble.

### 4.7 `RevealStage` (the ritual)

Structure: two panels, me on the left and partner on the right (`layout="stack"`: me on top). Each panel
has a header (`PartnerOtter` 40 px and the name) and a content area (min height 96 px, padding 12 px).
Below both: the verdict banner and the caption. A visually hidden live region sits first in the DOM.

Phases: `anticipation` → `popped` → `settled`.

| Time from mount | Normal motion | Reduced motion |
|---|---|---|
| 0 | Panels show their sealed face: a bubble (`effect="pop"`) or a card back with the owner's otter (`effect="flip"`). Bubbles bob. Live region: `labels.reveal.ready`. | Sealed faces, static. Same live region text. |
| `D − 300` | Both sealed faces swell to scale 1.08. | nothing |
| `D` (pop) | **One state change** sets `phase = 'popped'`; both panels switch in the same frame. `pop`: bubble scales 1.08 → 1.2 and fades over 180 ms with 6 droplets per side, content scales 0.8 → 1 over 240 ms. `flip`: both panels `rotateY` 180° over 420 ms. `partySfx.pop()`. Live region set to `revealAnnouncement(...)`. | Both contents cross-fade in over 150 ms. Same sound call, same live region text. |
| `D + 120` | `twin` → `partySfx.twin()`, `discovery` → `partySfx.discovery()`, otherwise nothing. | same |
| `D + 420` | Verdict banner rises 12 px and fades in over 200 ms. Otter moods: `twin` → both `delighted`; `discovery` → both `curious`; `split`, `none` → `idle`. | Banner appears with the pop (no rise). Moods set, no motion. |
| `D + 1200` | `phase = 'settled'`, `onDone()` once. | `D + 300`: settled, `onDone()` once. |

`D` is `delayMs` clamped to 0..5000; default 900 (300 in reduced motion).

Rules:

1. Both answers render from a single boolean. No prop, timing or error path shows one side without the
   other. Before the pop the content nodes are **not mounted** (not merely hidden), so nothing can leak
   through styles, text selection or the accessibility tree.
2. **Tap to pop.** A tap anywhere on the stage during anticipation pops immediately. A tap after the pop
   does nothing.
3. **Hidden tab.** If `document.visibilityState !== 'visible'` when the pop is due, the pop waits until the
   page is visible, then runs 300 ms later. Nobody misses their own reveal.
4. **`onDone`** fires exactly once per mount, at `settled`, never on re-render, never after unmount, never
   with `instant`.
5. **`instant`**: mounts directly in `settled`. No timers, sound, haptics or `onDone`. The announcement text
   is rendered as static visually hidden text, not a live region.
6. **Prop changes** to `left`, `right`, `verdict`, `caption` after mount update in place and do not restart
   the ritual. A new reveal needs a new `key`.
7. **Verdict banner** (glyph and label, never colour alone):

   | Verdict | Glyph | Label | Tone | Extra |
   |---|---|---|---|---|
   | `twin` | two linked bubbles | `labels.reveal.verdict.twin` | `accent-soft` | one ripple ring expands from between the panels (not in reduced motion) |
   | `split` | a forked current | `labels.reveal.verdict.split` | `surface-2` | none |
   | `discovery` | a compass star | `labels.reveal.verdict.discovery` | `pearl-soft` | the star twinkles twice (not in reduced motion) |
   | `none` / undefined | no banner | — | — | the caption alone, if any |

   A `discovery` is styled as a find: never red, never a cross, never the `bad`, `warn` or `fail` tokens
   or sounds.
8. **Panels after the pop** are `role="group"` with `aria-label = labels.reveal.answerOf(name)`.
9. **Layout.** `side`: two equal columns, 12 px gap (each at least 158 px wide at 360 px). `stack`: full
   width, 12 px gap. Callers pick `stack` for answers longer than about 40 characters or for drawings.
10. **Performance.** Only `transform` and `opacity` animate; at most 12 droplet nodes exist and they are
    removed at `settled`.

Screen-reader announcement (`revealAnnouncement`, exact algorithm):

```
clean(s)   = collapse whitespace, trim, cut to 200 code points (append '…' when cut)
textFor(x, fallback) =
     answers given and answers.x === null            -> labels.reveal.skipped
     answers given and clean(answers.x) !== ''       -> clean(answers.x)
     clean(fallback) !== ''                          -> clean(fallback)      // nodeText(left | right)
     otherwise                                       -> labels.reveal.shown
sentences  = [ clean(caption),
               `${me.name}: ${textFor('me', leftText)}`,
               `${partner.name}: ${textFor('partner', rightText)}`,
               verdict label for twin | split | discovery ]
result     = sentences without empty ones, each ending in '.' unless it already ends in . ! ? or …,
             joined by single spaces
```

Required test vectors (me = Alex, partner = Sam):

| Input | Output |
|---|---|
| answers Tea / Tea, `twin`, caption "Morning drink" | `Morning drink. Alex: Tea. Sam: Tea. Twin Tide.` |
| answers "The window seat" / "The aisle seat", `discovery` | `Alex: The window seat. Sam: The aisle seat. New discovery.` |
| answers `null` / "Mountains", `split` | `Alex: skipped this one. Sam: Mountains. Two different answers.` |
| no `answers`, `leftText` "Kitchen", `rightText` "", `none` | `Alex: Kitchen. Sam: answer shown.` |
| answers "Really?" / "Yes!", verdict undefined | `Alex: Really? Sam: Yes!` |
| answers "  two\n lines " / "ok", `none` | `Alex: two lines. Sam: ok.` |
| a 260-character answer | cut to 200 code points plus `…`, no extra full stop |

`nodeText` walks strings, numbers, arrays, fragments and the `children` of host elements (`typeof type ===
'string'`); it does not call function components and returns `''` for them. Callers with rich answer
components pass `answers`.

Live region: `role="status" aria-live="polite" aria-atomic="true"`, visually hidden, present from mount.

### 4.8 `FollowUp`, `StampTray`, `HostLine`

`FollowUp`: one card with a speech-mark glyph and `text` at 1.0625 rem, then up to two ghost buttons side
by side: `labels.followUp.later` (shown only if `onTellMeLater` is given) and `labels.followUp.talking`
(only if `onTalking` is given). After a press on "tell me later", or when `laterDone` is true, that button
shows a check and `labels.followUp.laterDone` and is inert. The component renders exactly one nudge and has
no timer, no dismissal and no follow-up to the follow-up.

`StampTray`: three round stamp buttons, 64 px, with distinct shapes: funniest = sunburst with a grin,
sweetest = heart-shaped shell, unhinged = whirlpool spiral; each with its word underneath.

- Press: `onStamp(id)`, `partySfx.stamp()`, the stamp scales 1.4 → 1 with a −8° twist over 220 ms and
  leaves an ink ring (reduced motion: the pressed state appears instantly).
- When `given` is one of the three ids: that stamp renders pressed with `aria-pressed="true"`, the other
  two are `aria-disabled` at 50% opacity, and no callback fires. Any other `given` string is ignored.
- `disabled`: all three inert.

`HostLine`: a 32 px Barnacle glyph (an otter face wearing a barnacle-shell cap, drawn in this kit, original
art) and a speech bubble with `text` at 0.9375 rem, `surface-2`. The row has `aria-label =
labels.host(text)`. The bubble enters with a 200 ms fade and 6 px rise (reduced motion: instant). Text
wraps; there is no truncation and no typewriter effect.

### 4.9 `WaitingPanel`, `PassThePhone`, `TalkingOverlay`

`WaitingPanel`: `headline` as an `<h3>` in `font-display`, then the actions as full-width rows (56 px min
height): label at 1 rem, `hint` at 0.8125 rem `ink-2`, chevron on the right. No spinner, no clock, no
partner avatar, no progress indicator. Zero actions renders the headline alone. In development, fewer than
two actions logs one `console.warn` citing the away law.

`PassThePhone`: full-screen opaque cover (`bg` token, not a blur or a scrim) in a portal, so nothing
underneath is visible or reachable.

- Content, centred: `PartnerOtter` of `to` at 96 px, the title `labels.pass.title(to.name)` in
  `font-display` 1.5 rem, the optional `hint`, and one `primary` button 56 px high labelled
  `labels.pass.ready(to.name)`.
- `role="dialog" aria-modal="true"`; focus moves to the button on mount and returns on unmount; focus is
  trapped; Escape does nothing; the cover ignores taps outside the button. `onReady` fires once.
- The button is disabled for the first 400 ms after mount so the tap that submitted the first answer cannot
  also dismiss the cover.

`TalkingOverlay`: full-screen scrim at 70% of the `bg` token over the game, in a portal.

- Content, centred: a small lantern glyph, the title (`title` or `labels.talking.title`) and one
  `secondary` button `labels.talking.resume`. No otters (the component takes no `Who` props).
- **No timer, no counter, no elapsed time, no reward text**; nothing is measured. It never auto-dismisses.
- Taps on the scrim do nothing. Escape calls `onResume`. `role="dialog" aria-modal="true"`, focus on the
  button. Enter and exit are 250 ms fades (reduced motion: instant).

### 4.10 `SummaryCard`

- `title`: `<h2>`, `font-display`, 1.5 rem. `lines`: up to 6 rendered (extra lines are still rendered, the
  card scrolls with the page), 1 rem, 8 px apart.
- `splits`: a three-column table: `label` | `a` | `b`. With `people`, the column headers are the two names,
  each with a 3 px underline in that person's colour and pattern (solid for the first, dotted for the
  second). Without `people` there is no header row. Real `<table>` markup with `scope` attributes.
- `rewards`: a row using `Currency` from `@/core/ui`. Amounts of 0 are omitted; if both are 0 the row is
  omitted. On first mount only, amounts count up from 0 over 600 ms and `sfx.play('coin')` plays if
  `shells > 0`, then `sfx.play('pearl')` 300 ms later if `pearls > 0` (reduced motion: static numbers, same
  sounds).
- `children` render between the splits and the buttons.
- `primary`: full-width `primary` button. `secondary`: full-width `ghost` button under it.

### 4.11 `ReadAloudBook`

A full-screen overlay in a portal: cover, pages, end page.

- **Cover** (always first): `title` in `font-display` 1.75 rem, and the authors (every distinct `by` across
  pages and highlights, in order of first appearance) as `PartnerOtter` 40 px with names.
- **Author marks.** First author: solid 3 px left stripe and solid underline. Second: dotted. Third and
  later (for example the house otter): wavy. Colour is `who.color`. The cover doubles as the legend.
- **Page**: text at 1.25 rem, line height 1.5, max width 34 ch, vertically centred; a page whose text
  overflows scrolls vertically inside the page. If `by` is given: the author's stripe on the page edge and a
  name tag at the bottom.
- **Highlights**: `segmentHighlights(text, highlights)`. For each highlight in array order, find the first
  case-insensitive match of `word` anywhere in the text that (a) is bounded by non-letter,
  non-digit characters or string edges and (b) does not overlap an earlier match; mark it with that
  author's underline pattern and a `primary-soft` background. A word that is not found is skipped
  silently. Empty `word` is ignored. Segments are returned in text order and concatenate to exactly `text`.
- **End page**: `labels.book.end`, then `onSave` as a `primary` button (`labels.book.save`; when `saved` is
  true it shows a check, `labels.book.saved` and is inert) and a `ghost` close button.
- **Navigation**: swipe left or right (horizontal travel > 48 px and greater than vertical travel), tap the
  right 35% of the page for next and the left 35% for previous, and two visible 44 px arrow buttons at the
  bottom corners. A centre counter shows `n / total` for pages (hidden on cover and end). Arrow keys work.
  Previous is disabled on the cover, next is disabled on the end page. Escape and the top-left close button
  call `onClose` from anywhere.
- Page change: 220 ms slide and fade (reduced motion: instant swap) and `partySfx.pageTurn()`.
- `startPage` is clamped to `0..pages.length − 1`; the cover is still shown first unless `startPage > 0`.
- Zero pages: cover, then the end page.
- **Screen reader**: `role="dialog" aria-modal="true"`, labelled by the title. The page region is
  `aria-live="polite"` and its accessible text is `pageAnnouncement`:
  `Page 2 of 4. Written by Sam. <text> Words from Alex: lighthouse, soggy.` (the "Written by" and
  "Words from" sentences appear only when there is data; words are grouped per author in first-appearance
  order).

### 4.12 `KeepsakeTile`, `Meter`, `CountdownRing`

`KeepsakeTile`: a square button tile (aspect 1:1, min 96 px), `surface`, `rounded-card`.

- Top 60%: `preview` (clipped, `pointer-events: none`), or when absent a 40 px kind glyph. Known kinds and
  glyphs: `doodle` pencil squiggle, `book` open book, `reading` bookmark, `collage` 2 × 2 grid, `ending`
  flag, `title` ribbon, `glyph` speech symbol, `discovery` compass star, `night` moon over water, `card`
  playing-card outline. Any other string: a shell.
- Bottom: `title` (0.875 rem, bold, 2-line clamp) and `subtitle` (0.75 rem, `ink-2`, 1 line).
- `isNew`: a dot and the word `labels.keepsake.new` in the top-left corner.
- Accessible name: `labels.keepsake.name(title, kindName, subtitle)`.

`Meter`: `label` on the left, "`value` / `of`" on the right in tabular figures, a 12 px pill bar below
(`ProgressBar` from `@/core/ui` if its props fit).

- `value` is clamped to `0..of`; `of ≤ 0` renders an empty bar and "0 / 0". Non-finite numbers count as 0.
- `stars` given (including 0): three 20 px stars after the bar, filled for earned and outlined for the
  rest, with `aria-label = labels.meter.stars(n)`. A star that becomes filled pops once (scale 1.3 → 1,
  200 ms; not in reduced motion). No sound.
- `role="progressbar"` with `aria-valuenow`, `aria-valuemin=0`, `aria-valuemax=of`, `aria-label=label`.

`CountdownRing`: fully controlled; the kit keeps no clock.

- Fraction `f = clamp(ms / total, 0, 1)` (`total ≤ 0` → 0). An SVG ring's stroke empties clockwise from the
  top. Between prop updates the stroke eases linearly over 250 ms (reduced motion: steps).
- Standard variant: the centre shows `ceil(ms / 1000)` in `font-display`. At `ms ≤ 5000` the ring uses the
  `warn` token, the number turns bold and an hourglass glyph appears beside it; the ring pulses once per
  second (reduced motion: no pulse). At `ms ≤ 0` the centre shows 0 and nothing else happens (the caller
  ends the round).
- `calm` variant: no number, no tone change, no glyph, no pulse; a soft `primary-soft` ring that quietly
  empties. For talk and co-op modes where the timer is a rhythm, not a threat.
- `role="timer"`. A visually hidden polite live region announces `countdownAnnouncement(prevMs, ms)`:
  the standard variant announces `labels.countdown(30)`, `(10)` and `(5)` when `ms` crosses 30 000, 10 000
  and 5 000 downward (crossing means `prevMs > t && ms ≤ t`; when several are crossed at once only the
  smallest is announced); the `calm` variant announces nothing.
- The kit plays no tick sound.

### 4.13 `partySfx`

Each function is a fixed recipe over `sfx` and `haptics` from `@/core/fx`, which already respect the device
preferences. A function called again within 80 ms of its own last call is ignored.

| Function | Sound | Haptic | Used by |
|---|---|---|---|
| `seal()` | `sfx.play('place', { pitch: 0.8 })`, then `sfx.tone(523, 0.08)` after 60 ms | `haptics.light()` | `SealButton` |
| `pop()` | `sfx.play('pop', { pitch: 1.1 })` | `haptics.medium()` | `RevealStage` |
| `twin()` | `sfx.play('match')`, then `sfx.tone(659, 0.12)` and `sfx.tone(988, 0.18)` 90 ms apart | `haptics.success()` | `RevealStage` |
| `discovery()` | `sfx.play('flip')`, then `sfx.tone(587, 0.1)` and `sfx.tone(784, 0.16)` 90 ms apart (rising) | `haptics.tap()` | `RevealStage` |
| `stamp()` | `sfx.play('place', { pitch: 0.6 })` | `haptics.heavy()` | `StampTray` |
| `pageTurn()` | `sfx.play('slide', { pitch: 1.2, volume: 0.5 })` | `haptics.tap()` | `ReadAloudBook` |

The names `fail`, `error`, `lose` and `haptics.error()` are never used anywhere in this kit. If an `sfx`
name above does not exist in `docs/api/fx.md`, substitute the nearest listed name and record it in the
README.

---

## 5. Data model

The kit owns **no collections, no private documents, no compare-and-set writes and no settings**.

| Kind | In this kit |
|---|---|
| Synced documents | none |
| Private or sealed documents | none (owned by `party-play-kit`) |
| Compare-and-set | none |
| Device preferences | read-only, indirectly through `@/core/fx` (sound, haptics, reduced motion) |
| Ephemeral channel traffic | only inside `gallery/`: channel `party-stage-kit.gallery`, used by the two-phone demo panel |

Gallery demo channel messages (best-effort, never stored; this is test scaffolding, not a feature):

```ts
type GalleryMsg =
  | { t: 'typing'; on: boolean }
  | { t: 'sealed'; answer: string; at: number }     // `at` = now() server time
  | { t: 'hello' }                                  // sent on mount and whenever useConnection().online turns true
  | { t: 'reset' };
```

Each phone keeps `{ mine?: {answer, at}, theirs?: {answer, at} }` in React state; `revealAt = max(mine.at,
theirs.at)`; both run `RevealStage` with `delayMs = popDelay(revealAt, now())`. A phone that receives
`hello` re-sends its own `sealed` message if it has one, so a partner who was offline catches up on return.
If the other phone is offline the message is dropped and the demo simply stays in `mine` until that
`hello` arrives. Nothing survives a reload; that is the documented limit of the demo. Durable sealed
answers are `party-play-kit`'s job and are verified in `party-rather`. The gallery is the only place in the
kit that imports `useChannel`, `useConnection`, `now`, `useMe` and `usePartner`; with no partner yet it
shows a second fixture person and hides the demo panel behind `PartnerGate`.

How callers map real state to kit props (for feature specs to copy):

| Kit prop | Source in the caller |
|---|---|
| `SessionShell.partnerState`, play-kit session | `usePartnerState(session.id, step).state` from `party-play-kit`, which already covers sessions at `/s/:id` and the "thinking" hint. Call its `touch()` on every tap |
| `SessionShell.partnerState`, Match kit or Live kit game | `derivePartnerState({ online: presence.online, inThisGame: inGame(presence.at), typing, sealed })`, where `inGame(at)` is true when `at` equals `link(moduleId)` or continues it with `/` or `?`. Comparing with `===` alone reads "away" on every page below the lobby. `typing` comes from the game's own channel; if it uses `setPresence`, the key carries the module id, because presence state is shared by the whole phone |
| `SealedBubble.state` | `bubbleState(!!mine, partnerSealed)` |
| `SealedBubble.count` | `useModuleSessions(id).forMe.length` |
| `RevealStage.delayMs` | `popDelay(max(mine.sealedAt, partner.sealedAt), now())` |
| `RevealStage.instant` | true when the session's reveal was already watched |
| `SummaryCard.rewards` | the `FinishResult` from `finishPlay` |

---

## 6. Content needed

The kit ships no game text. It ships (1) the accessible and structural labels below, complete, and (2) a
small fixture file for the gallery.

### 6.1 `DEFAULT_LABELS` (the full set; ship exactly these)

Tone: plain, short, warm, never about what the partner has not done. Overridable through
`StageLabelsProvider` (deep-merged) and, for `SealButton`, its `labels` prop.

```ts
export const DEFAULT_LABELS: StageLabels = {
  exit: 'Leave game',
  stepOf: (n, of) => `Step ${n} of ${of}`,
  partner: {
    away: (name) => `${name} is away`,
    here: (name) => `${name} is here`,
    thinking: (name) => `${name} is thinking`,
    sealed: (name) => `${name} has sealed an answer`,
  },
  depth: ['Splash', 'Wade', 'Swim', 'Dive'],
  depthAria: (name) => `Depth: ${name}`,
  bottleFrom: (name) => `A bottle from ${name}`,
  other: 'Other: type it',
  otherField: 'Your own answer',
  note: 'Short note',
  charsLeft: (n) => `${n} characters left`,
  seal: 'Seal it',
  sealed: 'Sealed',
  unseal: 'Change my answer',
  sealNotReady: 'Pick an answer to seal',
  bubble: {
    empty: 'No bubble yet',
    mine: 'Your answer is sealed',
    theirs: (name, count) => (count && count > 1
      ? `${count} bubbles from ${name} are ready for you` : `A bubble from ${name} is ready for you`),
    theirsAnon: (count) => (count && count > 1 ? `${count} bubbles are ready for you` : 'A bubble is ready for you'),
    both: 'Both in. Ready to pop',
  },
  reveal: {
    ready: 'Both answers are in.',
    answerOf: (name) => `${name}'s answer`,
    skipped: 'skipped this one',
    shown: 'answer shown',
    verdict: { twin: 'Twin Tide', split: 'Two different answers', discovery: 'New discovery' },
  },
  followUp: { later: 'Tell me later', laterDone: 'Saved for later', talking: "We're talking" },
  stamps: { funniest: 'Funniest', sweetest: 'Sweetest', unhinged: 'Most unhinged' },
  host: (text) => `Barnacle says: ${text}`,
  pass: { title: (name) => `Pass the phone to ${name}`, ready: (name) => `I'm ${name}` },
  talking: { title: 'Take your time', resume: 'Back to the game' },
  book: {
    page: (n, of) => `Page ${n} of ${of}`,
    by: (name) => `Written by ${name}`,
    wordsFrom: (name, words) => `Words from ${name}: ${words.join(', ')}`,
    prev: 'Previous page', next: 'Next page', close: 'Close book',
    end: 'The end', save: 'Keep this book', saved: 'On the shelf',
  },
  keepsake: {
    new: 'New',
    kinds: { doodle: 'doodle', book: 'book', reading: 'reading', collage: 'collage', ending: 'ending',
      title: 'title', glyph: 'glyph', discovery: 'discovery', night: 'evening', card: 'card', other: 'keepsake' },
    name: (title, kind, subtitle) => [title, kind, subtitle].filter(Boolean).join(', '),
  },
  meter: { stars: (n) => `${n} of 3 stars` },
  countdown: (seconds) => `${seconds} seconds left`,
};
```

A unit test renders every function label with sample arguments and asserts none matches the banned-phrase
pattern in 4.1 rule 11, nor the overview's remaining banned words (`wrong`, `streak`, `should`, `must`).

### 6.2 Gallery fixtures (`gallery/fixtures.ts`)

Structure: about 12 prompts, 8 answer pairs, 6 host lines, 1 four-page book, 6 keepsakes, 2 summaries.
Tone: the Sandbar voice from overview section 8. All original; examples the builder should include and
extend:

| # | Kind | Fixture |
|---|---|---|
| 1 | Dilemma, depth 1 | "Would you rather have a kitchen that cleans itself or a wardrobe that picks your outfit?" · options "Self-cleaning kitchen" / "Wardrobe with opinions" |
| 2 | Four-way, depth 1 | "Which of you would befriend a seagull within the hour?" · Me / You / Both / Neither |
| 3 | Open prompt, depth 2 | "What small sound makes a place feel like home to you?" |
| 4 | Bottle card | "Tell me about the first meal you remember cooking for someone." with `from` set |
| 5 | Depth 4 sample | "What did you need to hear last year that nobody quite said?" |
| 6 | Long text (117 characters, tests the smallest type step) | "If we could keep one ordinary Tuesday exactly as it was, start to finish, which one would you put in the jar and why?" |
| 7 | Because notes | "because crumbs are my sworn enemy" · "because mornings are a negotiation" |
| 8 | Answer pairs | twin: "Window seat" / "Window seat" · discovery: "The aisle, obviously" / "Window seat" · skipped: `null` / "Mountains" |
| 9 | Host lines | "Two bubbles, one tide. Go on, pop it." · "New discovery. That one goes on the reef." · "Skip. Plenty more in the sea." |
| 10 | Follow-up | "Ask them: what's the story there?" |

Sample book, "The Kettle That Wanted a Holiday" (4 pages, alternating authors, with highlights):

1. Alex: "The kettle had boiled every morning for nine years and had never once seen the sea."
2. Sam: "So on Thursday it packed a single **teabag**, left a note on the hob and caught the early bus."
   (highlight "teabag" by Alex)
3. Alex: "At the harbour a **suspicious** gull asked for its ticket, and the kettle whistled the only tune it
   knew." (highlight "suspicious" by Sam)
4. Sam: "It came home on Sunday, a little salty, and the tea has tasted like adventure ever since."

Sample summary: title "Five rounds, all in" · lines "You matched on 3 of 5." and "Two new discoveries for
the reef." · splits "Self-cleaning kitchen | Wardrobe with opinions" · rewards 4 Shells, 1 Pearl.

No fixture text is exported from `index.ts`; fixtures are imported only by the gallery and tests.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

None. The kit never calls `rewards`, `notify`, `activity`, `stats`, `streaks` or `finishPlay`.

- `SummaryCard` only **displays** the amounts the caller received from `finishPlay`.
- No component shows reward text for talk time, depth, heat, typing or skipping (overview 5.2); none has a
  prop that could.
- The gallery grants nothing and posts nothing.

---

## 8. Juice and delight

| Moment | What happens |
|---|---|
| Sealing | The button stamps down like a wax seal (250 ms), a soft two-note click, a light haptic; the bubble fills and starts to bob. |
| Partner seals | A tiny bubble with a check inflates beside their otter in the header. No sound: it is their moment, not an alert. |
| Anticipation | Both bubbles bob, then swell together for the last 300 ms like a held breath. |
| The pop | Both burst in the same frame, six droplets each, one pop sound, one medium haptic. |
| Twin Tide | A ripple ring spreads from between the panels, two bright notes a fifth apart, both otters hop. |
| New discovery | A compass star twinkles twice, two rising notes; both otters tilt their heads. It sounds like finding something. |
| Stamp | The stamp slams down with a twist and leaves an ink ring; heavy haptic. |
| Book | Pages slide like paper with a short whisper; contributed words carry the other author's underline. |
| Summary | Shells and Pearls count up with the platform coin and pearl sounds. |
| Talking | The room dims, a lantern glows, and nothing counts anything. |
| Otter cameos | `PartnerOtter` in the header, inside a `theirs` bubble, above each reveal panel, on the pass-the-phone cover and on the book cover; Barnacle in `HostLine`. With `pet-otter-kit` present they are the couple's real otters and make their own calls on delight. |

Art direction: soap-bubble shapes, wax seals, driftwood-edged cards, hand-drawn glyphs in SVG, all drawn in
this kit from semantic tokens. No external assets, no emoji as primary art (🦦 only as the empty-name
fallback).

---

## 9. Accessibility and settings

Settings: the kit has none of its own. It honours the device preferences for sound, haptics and reduced
motion through `@/core/fx`, and `RevealStage.reducedMotion` lets a caller force either path.

| Area | Requirement |
|---|---|
| Screen reader, reveal | Polite, atomic live region; "Both answers are in." at mount; the full announcement (both names, both answers, verdict) at the pop. Answers are not in the accessibility tree before the pop. |
| Screen reader, state | Partner badge, bubble, depth, stamps, stars, countdown thresholds and book pages all have text labels from `StageLabels`. |
| Semantics | Real `<button>`s; `radiogroup` / `radio` for choices; `dialog` + `aria-modal` + focus trap + focus return for the three overlays; `progressbar`, `timer`, `status` where stated; headings in order (`h2` prompt or summary title, `h3` waiting headline). |
| Keyboard | Everything reachable by Tab; arrows within radio groups and the book; Escape as specified per overlay; visible focus ring from the UI kit. |
| Colour | Never the only signal (4.1 rule 2). Identity colours never carry text. Both themes use tokens, so "Night Cove" works without per-component overrides. |
| Motion | Every animation has the reduced path given in section 4. No flashing: nothing blinks faster than 2 Hz; the last-five-seconds pulse is 1 Hz. |
| Touch | 44 px targets, 8 px spacing, no drag-only interaction (the book has swipe, tap zones and buttons), no hover-only information (tap tooltip on the partner otter). |
| Text size | Layout holds at 200% text scale at 360 px: choice tiles grow, `two` layout keeps two columns down to 150 px tiles and otherwise the caller picks `stack`; reveal callers use `layout="stack"`. |
| Timers | `CountdownRing` has the `calm` variant; relaxing or switching off a timer is the caller's setting. |
| Cognitive load | One primary action per screen in the thumb zone; one nudge after a reveal; no counters of what is owed. |

---

## 10. Acceptance checklist

1. `node scripts/check.mjs party-stage-kit` is clean: no type errors in the kit's files and all unit tests
   pass.
2. `index.ts` exports every component in section 3.2, `partySfx`, the helpers and labels in 3.3, and
   nothing from `gallery/fixtures.ts`. Every signature in overview section 4.3 type-checks against it
   (a compile-only test file assigns each export to the overview's function type).
3. A grep of the kit outside `gallery/` finds no import of `db`, `channel`, `useChannel`, `usePresence`,
   `rewards`, `notify`, `activity`, `stats`, another party kit, or `pet-otter-kit` by static import.
4. `revealAnnouncement` returns exactly the seven outputs in the 4.7 test-vector table.
5. DOM test (fake timers): before the pop the reveal's content nodes are not in the document and the live
   region reads "Both answers are in."; after `delayMs` both contents appear in the same tick and the live
   region equals `revealAnnouncement(...)`; `onDone` has been called exactly once at `delay + 1200`.
6. DOM test: with reduced motion the same reveal settles and calls `onDone` at `delay + 300`, and no
   element has a transform animation; with `instant` no timer is scheduled, `partySfx.pop` is not called
   and `onDone` is never called.
7. `RevealStage` with `verdict="discovery"` renders the label "New discovery" and a glyph, and its DOM
   contains no `bad`, `warn` or cross styling; `partySfx.discovery` is called and `sfx.play` is never
   called with `fail`, `error` or `lose` anywhere in the kit's tests.
8. `SealedBubble` in each of its four states, with and without `count`, renders no text matching
   `/not answered|waiting on|still waiting|hasn't/i`; `bubbleState` and `derivePartnerState` return the
   values in 3.3 for all input combinations.
9. `ChoiceRow`: radio semantics verified; picking a tile while other text is non-empty calls
   `allowOther.onChange('')` then `onPick`; a non-empty other value leaves no tile `aria-checked`.
10. `BecauseInput` never emits more than 80 code points or a line break (tested with emoji and pasted
    multi-line text); the counter appears from 60 characters.
11. `SealButton`: not pressable when `ready` is false; one `onSeal` for a rapid double tap; no sound when
    mounted already sealed.
12. `PartnerOtter` renders the initial disc when neither `pet-otter-kit` nor `who.otter` is available, the
    platform otter when `who.otter` is given, and the pet kit's avatar when a fake kit is injected in a
    test; a throwing pet component falls back without crashing the screen.
13. `ReadAloudBook`: `segmentHighlights` segments concatenate to the original text, match whole words
    case-insensitively and skip missing words; swipe, tap zones, buttons and arrow keys all turn pages;
    `pageAnnouncement` matches the format in 4.11.
14. `PassThePhone` hides everything beneath it (screenshot shows no prior content), ignores Escape and
    taps for the first 400 ms; `TalkingOverlay` shows no digits anywhere and never dismisses by itself
    (fake timers advanced 10 minutes).
15. `CountdownRing` announces at 30, 10 and 5 seconds only, nothing in `calm`; `Meter` clamps out-of-range
    values and exposes `progressbar` values.
16. Every label in `DEFAULT_LABELS` passes the banned-phrase test (6.1).
17. The gallery renders every component in every listed state in both themes at 360 px and 430 px with no
    horizontal scroll, no console errors and no network requests other than `/api`; the builder has looked
    at the screenshots in `.shots/party-stage-kit/`.
18. Every interactive element in the gallery measures at least 44 × 44 px (an automated Playwright pass over
    `button, [role=radio], [role=button]` bounding boxes).
19. **Two-phone scenario** (`e2e.play.mjs`, gallery demo panel): (a) phone B goes offline; A picks and
    seals; A sees bubble `mine`, a sealed button and a waiting panel with two actions, and no text about B;
    (b) B comes back online, B's demo sends `hello`, A's demo re-sends its sealed message, B's header
    badge becomes `sealed` and B's bubble becomes `theirs` with the label "A bubble from … is ready for
    you"; (c) B picks and seals; both phones show `RevealStage` and, within 3.5 s, the same live-region
    sentence with the two names swapped to each phone's own left and right; (d) the pop timestamps logged
    by the two pages differ by less than 400 ms; (e) A taps a stamp and sees it pressed; (f) reset returns
    both to `empty`. The durable version of this scenario (banking, returning to a stack, rewards once,
    fences) is verified by `party-rather` on top of `party-play-kit`.
20. `README.md` documents the API with examples, the additive props, the sfx substitutions if any, and the
    "later" list.

---

## 11. Build notes

**Size.** About 1,500 to 1,800 lines of component and logic code (top of M), plus about 300 for the gallery
and about 400 of tests. One engineer, one focused session. Shared primitives keep it down: one `Overlay`
(portal, focus trap, safe areas) for the three full-screen components, one `glyphs.tsx` for all SVG marks,
one `useRadioGroup` for the three choice components.

**Suggested files** (`src/kits/party-stage-kit/`):

| File | Contents | Approx. lines |
|---|---|---|
| `index.ts` | public exports only | 40 |
| `types.ts` | `Who`, states, `StageLabels` | 90 |
| `labels.ts` | `DEFAULT_LABELS`, provider, `useStageLabels`, deep merge | 110 |
| `logic.ts` | `bubbleState`, `derivePartnerState`, `popDelay`, `revealTimeline`, `clampNote`, `segmentHighlights`, `promptStep`, `stepRow`, `readableInk`, `initialOf`, `snapOtterSize`, `countdownView`, banned-phrase check | 220 |
| `a11y.ts` | `revealAnnouncement`, `nodeText`, `pageAnnouncement`, `countdownAnnouncement` | 110 |
| `sfx.ts` | `partySfx` | 50 |
| `glyphs.tsx` | bubble, seal, depth waves, verdict, stamp, keepsake, Barnacle, lantern glyphs | 160 |
| `otterBridge.ts`, `PartnerOtter.tsx` | glob loader, three tiers, moods | 140 |
| `Overlay.tsx`, `useRadioGroup.ts` | shared primitives | 90 |
| `SessionShell.tsx` | shell, step dots, partner badge | 120 |
| `PromptCard.tsx` (with `DepthBadge`), `FilterChips.tsx` | | 130 |
| `ChoiceRow.tsx`, `PredictRow.tsx`, `BecauseInput.tsx`, `SealButton.tsx` | | 260 |
| `SealedBubble.tsx`, `RevealStage.tsx` | | 280 |
| `FollowUp.tsx`, `StampTray.tsx`, `HostLine.tsx`, `WaitingPanel.tsx` | | 180 |
| `PassThePhone.tsx`, `TalkingOverlay.tsx` | | 90 |
| `SummaryCard.tsx`, `ReadAloudBook.tsx`, `KeepsakeTile.tsx` | | 300 |
| `Meter.tsx`, `CountdownRing.tsx` | | 100 |
| `gallery/Gallery.tsx`, `gallery/TwoPhoneDemo.tsx`, `gallery/fixtures.ts` | lazy chunk | 300 |
| `*.test.ts(x)`, `contract.test-d.ts`, `e2e.play.mjs`, `README.md` | | — |

**Pure logic that must have unit tests** (node environment): `revealAnnouncement` (the seven vectors plus
name edge cases), `nodeText`, `popDelay` (inside window, too early, too late, exactly at the bounds),
`revealTimeline(delay, reduced)` → `{ swellAt, popAt, verdictSoundAt, bannerAt, doneAt }`, `bubbleState`,
`derivePartnerState`, `clampNote` (emoji, combining marks, pasted newlines), `segmentHighlights` (overlap,
case, punctuation boundaries, repeated words, missing words), `pageAnnouncement`, `countdownAnnouncement`,
`countdownView`, `promptStep`, `stepRow` (dots versus counter, clamping), `readableInk`, `initialOf`,
`snapOtterSize`, the labels banned-phrase test. DOM tests (`// @vitest-environment happy-dom`): the reveal
timeline and live region, `ChoiceRow` other-field rule, `SealButton` guard, `SealedBubble` text scan,
`PartnerOtter` tiers with an injected fake kit, overlay focus handling, a smoke render of the whole gallery.
Mock `@/core/fx` in tests and assert on the calls.

**The gallery.** `StageGallery` is exported lazily and has sections in this order: Frame · Prompt · Answering
· Sealed and reveal (with a state switcher for verdict, effect, layout, reduced motion and a "replay"
button that re-keys the stage) · After the reveal · Waiting, passing, talking · Endings and keepsakes ·
Meters and timers · Sounds (six buttons) · Two-phone demo. Kits have no route (PLATFORM.md section 5), so the gallery
is mounted by the kit's own page, `dev/demo.html`:

- `node scripts/play.mjs party-stage-kit` runs `e2e.play.mjs` on it with two signed-in phones.
- `node scripts/shot.mjs /src/kits/party-stage-kit/dev/demo.html` takes screenshots of it.

No request to the shell and no route in `party-sandbar` is needed. The happy-dom smoke test covers the gallery too.

**Reconciliation notes** (already decided here; do not reopen):

- Sound, haptics and reduced motion come from `@/core/fx`, not `@/core/gamekit` (PLATFORM.md wins on call
  names).
- `pet-otter-kit`'s `OtterAvatar` takes `memberId`, not a look; the platform `@/core/ui` `OtterAvatar` takes
  `look`. Hence the three tiers in 4.3 and the optional `Who.otter`.
- The SDK's native sealed documents expose a locked partner document, so the `sealed` partner state is
  cheap for callers; the kit still never represents its absence.
- The research idea of rewarding time spent talking is overruled by overview 5.2; `TalkingOverlay` measures
  nothing.

**Risks.**

| Risk | Mitigation |
|---|---|
| The two panels drift apart by a frame | One state variable drives both; no per-panel timers; test asserts same-tick mount. |
| Cross-phone pop differs noticeably | `popDelay` targets a server instant 1.5 s ahead; outside the 0.3 to 3 s window it falls back to the local default; a few hundred ms of difference between rooms is invisible. |
| `import.meta.glob` path or pet kit API changes | The bridge validates by shape, catches load and render errors and falls back; a fake-kit test pins the contract. |
| UI kit prop names differ from PLATFORM.md's summary | Read `docs/api/ui.md` and `docs/api/fx.md` first; the kit uses only `Screen`, `Button`, `IconButton`, `TextField`, `Chip`, `ProgressBar`, `Currency`, `Skeleton`, `OtterAvatar`; anything missing is drawn locally and noted in the README. |
| Size creep past M | Cut order if time runs short, last cut first: droplet particles → `flip` effect → tap-zone navigation in the book (keep swipe and buttons) → count-up animation in `SummaryCard` → mood idle motions. Never cut: any component, the reduced-motion paths, the announcement tests, the gallery. |
| Callers put shaming copy into neutral components | Labels are neutral by construction; the development guard warns on banned phrases. |

**v1** (must ship): every component in 3.2 with the rules in section 4; `partySfx`; helpers and labels in
3.3; the gallery with the two-phone demo; the unit and DOM tests listed above; `e2e.play.mjs`; `README.md`.

**Later**: themed skins per game (a `skin` context that swaps glyphs and card edges); confetti and
droplet variants per verdict; a landscape and tablet layout (reveal panels with a centre verdict column);
a `RevealStage` variant for three entries (two partners plus Barnacle); a karaoke-style word highlight
synced to read-aloud pace in `ReadAloudBook`; a shared-pop mode in `one-phone` play with a drum-roll
hold; per-game sound palettes; exporting a book page or summary as an image for the memories timeline.

---

## Changes

Corrections made in review. No component, prop or helper changed.

- **3.3, 3.4, section 5:** `inThisGame` covers every path below the module, not only its root. Sessions live at
  `/s/:id`, so the old comparison showed the partner as away while they were playing. Games with play-kit sessions
  use `usePartnerState`. Games that copied the old line need the fix; the kit itself does not.
- **3.4, section 5:** no shared `typing` key in presence state.
- **Section 11:** the gallery runs on `dev/demo.html`; the request for a `/dev/kit` route is dropped.
