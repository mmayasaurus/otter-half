# meta-onboarding — Launch Day: install, pairing and the first week

Kind: kit (shell-mounted screens) · Size: L · Priority 1 · Depends on: `meta-voice`, `meta-economy`,
`meta-rhythm`, `meta-notify`, `meta-hub` · Code: `src/kits/meta-onboarding/` · Routes: `/install`, `/welcome/*`,
`/join`

Read with `docs/BRIEF.md` and `docs/specs/meta/_overview.md` (decisions D2, D3, D7, D8, D10, D12 and section 6.8
bind this spec). Throughout, **A** is whoever starts the Raft and **B** is whoever joins with the code. That is a
description of who tapped what, not a role: after pairing the two members are identical in every way.

---

## 1. Summary and fantasy

Launch Day is everything between "I opened a link" and "this is ours": getting the app onto a Home Screen,
starting a Raft, handing a six-character tide code to exactly one other person, and then a first week of seven
moving-in crates instead of a tutorial. A reaches a shareable invite in under ninety seconds and is never parked on
a waiting screen; while they float solo they can pack a welcome basket so that B's first minute aboard is full of
A. B types or pastes the code, sees A's otter waving from a named Raft, and within sixty seconds has opened a
basket, traded a first answer and pressed a first Paw Hold. Nothing here is a gate: every feature is open from the
first second, and the crates are only introductions that happen to drop a Pearl when both of you look inside.

---

## 2. Modes and two-player model

| Phase | Who | Model | What happens if the other person is not there |
|---|---|---|---|
| Install coaching | each phone alone | solo | Nothing involves the partner. |
| Start a Raft, invite | A | solo, needs network once | A lands on home in **solo float**: the whole app works, an invite chip sits quietly on home. |
| Welcome basket | A prepares, B opens | async, shared documents with a soft seal | A packs alone. B opens it whether or not A is online. No basket packed: B's arrival simply skips that step. |
| Join | B | one server call that either wins the second seat or does not | A does not need to be online. A finds out on next open. |
| First question | both | async sealed pair (soft seal) | Whoever answers first leaves their answer tucked; it opens when the second answer lands. |
| First Paw Hold | both | `meta-rhythm` Paw Hold: live if both are pressing, otherwise async | B's print glows until A adds theirs (today, per rhythm's rules); the Pearl pays when the pair completes. |
| "Is this your person?" | A (the member who was aboard first) | one conditional write | Nothing is blocked while it is unanswered. B uses everything. |
| Crates | both | shared state; one `pair.crate` pair per crate | Opening alone always works. The Pearl pays whenever the second member opens the same crate, on any later day (D3). |
| Planks | both | shared state, each member writes only their own row | A missing plank reads "whenever". There is no remind button. |
| Raft key day | each member alone | solo | Each saves their own key; charms match once both have. |

Rules that hold everywhere in this kit:

- **No blocking screen ever waits for the partner.** Every screen that mentions the partner has a primary button
  that leads somewhere useful right now.
- **Realtime is a garnish.** The only live moment is the Paw Hold (owned by `meta-rhythm`) and the instant arrival
  of the confirm sheet when A happens to be in the app. Everything else is synced documents.
- **The second seat is won by one atomic server operation** (section 4.4). The client never decides who got in.
- **Offline:** basket packing, crate opening, plank viewing and all copy work offline through the SDK's optimistic
  writes. Creating a Raft, minting a code, joining, confirming and declining need the network once; each has a
  saved-draft offline state (section 4.11).

---

## 3. Public API (and the screens this kit mounts)

All platform access goes through one adapter file, `ports.ts`, because `docs/PLATFORM.md` is written separately.
Names in `ports.ts` are this kit's expectations; the builder maps them onto the real SDK there and nowhere else.

### 3.1 Exports that already exist in the overview (unchanged signatures)

```ts
export type PairState = 'no-raft' | 'solo-float' | 'awaiting-confirm' | 'paired';

export type JoinFailure = 'unknown' | 'expired' | 'full' | 'offline' | 'slow-down';   // 'slow-down' is new

export function usePairing(): {
  state: PairState;
  code?: string;                                 // raw 6 chars; present only in solo float with a live code
  regenerate(): Promise<string>;                 // old code dies; throws OfflineError when there is no network
  join(code: string): Promise<{ ok: true } | { ok: false; reason: JoinFailure }>;
  confirmPartner(isMyPerson: boolean): Promise<void>;

  // additions
  codeExpiresAt?: number;                        // server ms
  firstAboard?: MemberId;                        // who started the Raft (asked to confirm); undefined when no Raft
  askMeToConfirm: boolean;                       // state === 'awaiting-confirm' && me === firstAboard
  peek(code: string): Promise<{ ok: true; peek: RaftPeek } | { ok: false; reason: JoinFailure }>;
  share(): Promise<'shared' | 'copied' | 'dismissed'>;   // must be called inside a tap handler
};

export interface Crate {
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;            // v1 uses 1..7; 0 is reserved
  id: string; title: string; link: DeepLink; openedBy: MemberId[];
  // additions
  ready: boolean;                                // day <= journeyDay
  spotlight: boolean;                            // the one crate offered to me today (at most one is true)
  paired: boolean;                               // both members have opened it
}
export interface Plank { id: 'installed' | 'otter' | 'nudges' | 'first-touch' | 'raft-key'; mine: boolean; theirs: boolean }

export function useJourney(): {
  crates: Crate[]; open(id: string): Promise<void>; openAll(): Promise<void>; planks: Plank[];
  // additions
  journeyDay: number;                            // 0 on the day the Raft was created, in my local days
  todayDone: boolean;                            // I already opened today's spotlight
  allOpened: boolean; raftBuilt: boolean;        // mine all open; all applicable planks laid by both
};

export function WelcomeFlow(): JSX.Element;      // /welcome/*
export function InstallCoach(): JSX.Element;     // /install
export function JoinScreen(): JSX.Element;       // /join
export function InviteChip(): JSX.Element;       // calm home chip while solo floating; renders null otherwise
export function CratesCard(): JSX.Element;       // home card, first three weeks
export function PlanksCard(): JSX.Element;       // home card until built or tucked away
```

### 3.2 Additions (to be noted in overview section 6.8 by the domain architect)

```ts
// ---- tide codes: pure, dependency-free, imported by the Worker too -----------------
export const TIDE_ALPHABET = 'CDFGHJKMNPQRTVWXY34679';          // 22 symbols, see 4.3
export const TIDE_CODE_LENGTH = 6;
export function generateTideCode(randomBytes: (n: number) => Uint8Array): string;
export function normalizeTideCode(input: string): string;       // upper-case, strip everything not in the alphabet
export function isTideCode(s: string): boolean;                 // exactly 6 alphabet symbols
export function formatTideCode(code: string, sep?: ' ' | '-'): string;   // 'K7M4QX' -> 'K7M 4QX'
export function extractTideCode(text: string): string | null;   // finds a code or a ?c= link inside pasted text
export function spellTideCode(code: string): string;            // 'K 7 M, 4 Q X' for screen readers
export function inviteUrl(origin: string, code: string): string;         // `${origin}/join?c=${code}`

// ---- install ---------------------------------------------------------------------
export type Platform =
  | 'ios-safari' | 'ios-other' | 'ios-inapp'
  | 'android-chromium' | 'android-other' | 'android-inapp' | 'desktop';
export function detectPlatform(ua: string, maxTouchPoints: number, platform: string): Platform;   // pure
export function isStandalone(): boolean;        // display-mode standalone | fullscreen | minimal-ui, or navigator.standalone
export function captureInstallPrompt(): void;   // call from main.tsx before React mounts; stashes beforeinstallprompt
export function useInstallState(): {
  platform: Platform; standalone: boolean;
  canPrompt: boolean;                           // a stashed beforeinstallprompt exists
  prompt(): Promise<'accepted' | 'dismissed' | 'unavailable'>;
  installedNow: boolean;                        // appinstalled fired in this tab
  skipped: boolean; skip(): void;               // device-local, "carry on in the browser"
};

// ---- routing ---------------------------------------------------------------------
export interface GateCtx {
  path: string; search: string;
  standalone: boolean; platform: Platform;
  hasSession: boolean; removed: boolean;        // removed: the server says this member no longer exists
  installSkipped: boolean; pendingCode?: string;
}
export type GateDecision = { kind: 'allow' } | { kind: 'redirect'; to: string };
export function resolveGate(ctx: GateCtx): GateDecision;        // pure, unit-tested (4.2)
export function OnboardingGate(p: { children: React.ReactNode }): JSX.Element;   // wraps the shell's routes
export function OnboardingHost(): JSX.Element;  // mounted once by the shell, inside the gate (4.12)

// ---- basket and first question -----------------------------------------------------
export type WelcomeGiftId = string;             // 'gift.driftwood-heart' ...
export interface Basket {
  note?: { text: string; state: 'draft' | 'tucked' };
  gift?: { giftId: WelcomeGiftId; tag?: string; state: 'draft' | 'tucked' };
  answer?: { questionId: string; text: string; state: 'draft' | 'tucked' };
  tuckedCount: number; openedAt?: number;
}
export function useBasket(): {
  basket: Basket; from?: MemberId;
  canPack: boolean;                             // I am the packer and it is not opened yet
  saveDraft(kind: 'note' | 'gift' | 'answer', value: unknown): Promise<void>;
  tuck(kind: 'note' | 'gift' | 'answer'): Promise<{ ok: true } | { ok: false; reason: 'opened' | 'empty' }>;
  untuck(kind: 'note' | 'gift' | 'answer'): Promise<boolean>;
  open(): Promise<void>;                        // receiver only
};
export function useFirstQuestion(): {
  question: FirstQuestion | null; offered: FirstQuestion[];     // three offered until one is chosen
  mine?: string; theirs?: string;               // theirs is undefined until mine exists (soft seal)
  theirsWaiting: boolean;                       // partner has answered, mine has not
  choose(questionId: string): Promise<FirstQuestion>;           // first write wins
  answer(text: string): Promise<RewardReceipt>;
};
export interface FirstQuestion { id: string; text: string }

// ---- one concept at a time -----------------------------------------------------------
export type Concept = 'shells' | 'pearls' | 'bond';
export function useConceptIntro(c: Concept): { due: boolean; line: string; done(): void };
export function ConceptLine(p: { concept: Concept }): JSX.Element | null;   // renders once per member, then never

// ---- slots: how other domains plug in without this kit importing them ----------------
export interface OnboardingSlots {
  OtterCreator?: (p: { value: unknown; onChange(next: unknown): void; compact?: boolean }) => JSX.Element;
  OtterFigure?: (p: { memberId?: MemberId; look?: unknown; pose?: 'wave' | 'float' | 'cheer' | 'hold-left' | 'hold-right'; size?: number }) => JSX.Element;
  grantItem?: (itemRef: string, to: MemberId) => Promise<void>;   // pet catalog; gifts and charms
  push?: { state(): 'unsupported' | 'needs-install' | 'not-asked' | 'denied' | 'subscribed' | 'lapsed';
           Explainer: (p: { moment: 'first-turn' | 'paired' | 'settings'; onDone(s: string): void }) => JSX.Element };
}
export function registerOnboardingSlots(s: OnboardingSlots): void;   // called by the shell at boot

// ---- home integration ----------------------------------------------------------------
export function useOnboardingHomeCards(): HomeCard[];   // HomeCard from @/core/registry; ids below
export function OnboardingHomeSlot(): JSX.Element;      // InviteChip + cards in priority order, for a shell that mounts it directly
```

### 3.3 Usage examples

Shell wiring (the shell owner does this once):

```tsx
// main.tsx
import { captureInstallPrompt } from '@/kits/meta-onboarding';
captureInstallPrompt();                                   // before createRoot

// shell boot
registerOnboardingSlots({
  OtterCreator, OtterFigure: Otter,                       // from pet-otter-kit, when it exists
  grantItem: (ref, to) => grantItem(ref, { to, via: 'starter', quiet: true }).then(() => undefined),
  push: { state: () => pushState(), Explainer: PushExplainerSheet },   // from meta-push, when it exists
});

// shell routes
<OnboardingGate>
  <Route path="/install" component={InstallCoach} />
  <Route path="/join" component={JoinScreen} />
  <Route path="/welcome/*" component={WelcomeFlow} />
  {/* ... every other route ... */}
  <OnboardingHost />
</OnboardingGate>
```

Another kit reading pairing state (for example `meta-home` deciding whether to draw one otter or two):

```tsx
const { state } = usePairing();
const solo = state === 'solo-float';
```

A feature that wants its explainer to respect the one-concept rule:

```tsx
<RewardChips receipt={receipt} />
<ConceptLine concept="shells" />      {/* renders the single Shells sentence the first time only */}
```

### 3.4 Screens the kit mounts

Every screen is portrait, safe-area aware, one primary button in thumb reach, a back chevron top-left (except
S1 and S9), and uses the UI kit's components. Copy keys live in `strings.ts`; examples are in section 6.

**S1 `/install` — Install coach.** Shown in a browser tab. Three modes chosen by `resolveGate` inputs:

| Mode | When | Top of screen | Body |
|---|---|---|---|
| `fresh` | no `?c=` | Preview: both otters camping on a beach beside an unlit raft; a three-card strip (Cove, Together, Play and Adventure) that advances every 4 s | Platform steps |
| `invited` | `?c=CODE` and peek succeeds | A's otter waving, "{A} saved you a spot on {raft}" | The code in a card with **Copy code**, then platform steps |
| `moved-in` | has a session but not standalone | "You're floating in a browser tab" | Platform steps plus the Raft key note (4.1) |

Platform steps:

- `ios-safari`: three illustrated steps, each an inline SVG phone vignette with a pulsing ring on the target.
  1. "Tap the Share button" (hint: "the square with an arrow; bottom of the screen on iPhone, top on iPad").
  2. "Choose Add to Home Screen" (hint: "scroll the sheet a little if you can't see it").
  3. "Tap Add, then open Otter Half from your Home Screen" (hint: "if there's an Open as Web App switch, leave it on").
- `ios-other`: same three steps; step 1 hint reads "the Share button is in the address bar or the ... menu".
- `ios-inapp` and `android-inapp`: a step 0 card first: "This little browser can't install apps. Open the page in
  Safari / Chrome" with a **Copy link** button. Then the normal steps for that system.
- `android-chromium` with `canPrompt`: one button, **Install Otter Half**, which calls `prompt()`. On `accepted`
  or `appinstalled`: "Installed. Open Otter Half from your home screen." On `dismissed`: the button stays; no
  comment.
- `android-chromium` without a stashed prompt, and `android-other`: two text steps ("Open the browser menu",
  "Tap Install app or Add to Home screen").
- `desktop`: "Otter Half is made for phones." A QR of the current URL (including `?c=`) and the URL as text.

Always present at the bottom: a text button **Carry on in the browser**, which opens the honest note sheet (4.1)
with **Carry on** and **Back to the steps**. In `invited` mode, tapping **Copy code** writes the raw code to the
clipboard and, on Android, also stores it as `pendingCode` (4.1). Loading: the peek shows a shimmer on the otter
for at most 3 s, then falls back to `fresh` mode with the code card still shown. Error (peek says `unknown` or
`expired`): the code card reads "That code has washed out. A fresh one from your person takes two taps." and the
install steps remain.

**S2 `/welcome` — Hello.** First standalone launch plays the "lights on" scene (section 8), then: the two-otter
mark, one sentence ("A cozy little world for two."), and two equal buttons: **Start a Raft** and **I have a tide
code**. No explanation of currencies, no feature tour. If `pendingCode` exists the gate has already sent the user
to `/join`.

**S3 `/welcome/you` — Name and colour.** One text field ("What should we call you?", 1 to 20 characters,
autofocus, `autocapitalize="words"`), then eight colour swatches in two rows. When joining, the swatch already
used by the other member is disabled and carries their otter's face with the label "{A}'s colour". **Next** is
enabled when the name has at least one non-space character and a colour is chosen (a seeded default colour is
preselected so the minimum is typing a name).

**S4 `/welcome/otter` — Otter look.** If the `OtterCreator` slot is registered it is rendered in `compact` mode
with a live preview above it. Otherwise three preset cards (section 6.3) drawn by the kit's own `PresetOtter` SVG
in the chosen colour; one is preselected. Text button **Pick for me** chooses a preset seeded by the device draft
id. Either way the look is saved and counts for the otter plank.

**S5 `/welcome/raft` — Name the Raft (A only).** One text field (1 to 24 characters) with six suggestion chips
drawn from the bank in 6.4 (seeded shuffle, tap to fill). Primary button **Launch**. This is where
`createRaft` is called. Loading: the button shows the otters pushing off; minimum display 600 ms so it never
flickers. Offline or server error: inline card "No signal just now. Everything you chose is saved; try again when
the tide's in." with **Try again**. On success: 150 starter Shells arrive with `RewardChips` and
`<ConceptLine concept="shells" />`, then the flow moves to S6.

**S6 `/welcome/invite` — Invite.** Reachable at any time in solo float (from the chip and from the Locker).

- The tide code, large, as two groups of three with digits tinted in the accent colour:
  `K7M 4QX`. Under it: "Good until {dateLabel(expiresAt, 'long')}". Never a countdown.
- **Share invite** (primary): `usePairing().share()`. **Copy code**. **Show QR** toggles a white card with the QR
  (always dark on white, 240 px, quiet zone 4 modules) and the link text under it.
- One honest line: "Whoever enters this code comes aboard, so send it only to your person."
- **Make a new code**: confirm sheet "Make a new code? The one you have stops working." **Make a new one** /
  **Keep this one**.
- If the `push` slot exists, the app is standalone and push state is `not-asked`: one inline card, shown until
  answered once, "Want a nudge the moment they come aboard?" **Turn on nudges** (opens the slot's Explainer with
  moment `'paired'`) / **Not now**. Either answer lays A's nudges plank and removes the card for good.
- **Pack a welcome basket** (secondary, with a small basket illustration and a count "0 of 3 tucked in").
- **Go to our Raft** (text button) leads to `/`.
- **I have a code instead** (small text link at the very bottom) leads to `/join` for the case in 4.5.
- If the code had expired when the screen opened, a fresh one is minted silently before first paint (spinner in
  the code slot, at most 2 s; offline: the old code is shown greyed with "Needs a connection to refresh").
- If the state becomes `awaiting-confirm` while this screen is open, it is replaced by the confirm sheet (S10).

**S7 `/welcome/basket` — Pack the basket.** Three cards in a wicker frame. Each card has a draft area, a **Tuck
it in** button, and once tucked a ribbon with **Change** (until the basket is opened).

1. *A first answer.* Three offered questions as chips; choosing one shows the question and a text area (1 to 280
   characters). Line: "They'll see this after adding their own."
2. *A note.* Text area, 1 to 500 characters. Placeholder from the bank in 6.6.
3. *A small gift.* Six gift tiles (6.5); optional gift tag, up to 60 characters.

Footer line: "Whoever comes aboard with your code opens this." Empty state is the default state; nothing is
required and leaving at any time is fine. After B has opened the basket every card is read-only with the header
"Opened. Your words are safe here."

**S8 `/join` — Enter the code.** States by pairing state:

- `no-raft`: a single visually segmented input (3 + 3 cells; one real `<input>` underneath, see section 9), a
  **Paste** button, and "Scan instead? Point your camera at their QR." as plain text (no in-app camera in v1).
  Typing normalises live. When six valid symbols are present the peek fires automatically.
  - Peek loading: the cells pulse; at most 5 s, then "Slow water. **Try again**".
  - Peek ok: the cells lock, A's otter surfaces and waves, "{A} saved you a spot on {raft}". Buttons: **That's
    my person** (goes to S3 with `joining` set in the draft) and **Not who I expected** (clears the input,
    stores nothing).
  - `unknown`: "No Raft answers to that code. Tide codes never use O, 0, I, 1 or L, and never any vowels."
  - `expired`: "That code has washed out. A fresh one from your person takes two taps."
  - `full`: "Someone's already aboard with that code. If that wasn't you, your person can make a new one."
  - `slow-down`: "Let's take a breather. Try again in a few minutes." (input disabled for the server's
    `retryAfter`, shown as a time of day, not a countdown.)
  - `offline`: "No signal just now. Your code is saved; we'll look as soon as there's water."
- `solo-float` (the user started their own Raft and now has a code from their person): same input; after a
  successful peek a plain sheet: "Join {raft}? You'll leave the Raft you started. Your name, colour and otter
  come with you; anything else you made there stays behind." **Join {raft}** / **Stay here**.
- `awaiting-confirm` or `paired`: no input. "You're already aboard {raft}. Leaving a Raft lives in the Locker."
  with a link to `/settings`.

After S3 and S4 in joining mode the join call is made (section 4.4) behind a "tying the knot" animation. Failures
return to S8 with the matching message and the member draft intact.

**S9 `/welcome/aboard` — Arrival (B).** A linear sequence of up to five beats, one concept per beat, each with a
**Next** and a text **Skip to our Raft** (skipping leaves everything waiting on home, nothing is lost):

1. *Knot.* Both otters on the raft, rope ties. "Welcome aboard {raft}." (2 s, tap to continue.)
2. *Basket* (only if at least one item is tucked). A wrapped basket; tap to open (`useBasket().open()`); the note
   unfolds, then the gift with its tag. If a first answer is inside, it shows as a closed clam: "Add yours to
   open it."
3. *First question.* If a question was already chosen: that question and a text area. If not: three chips to
   choose from, then the text area. **Tuck it in**. If the other answer exists both open side by side; otherwise
   "Tucked in. It opens when both are in." `RewardChips` and `<ConceptLine concept="shells" />`.
4. *Paw Hold.* `<PawHoldPad />` from `@/core/days`. When `complete`: the otters spin, a Pearl drops,
   `<ConceptLine concept="pearls" />`. When only mine is in: "Your print's glowing. When both prints are in, a
   Pearl appears: Pearls come from things you two do together." (this sentence marks the Pearls concept as seen).
5. *Done.* "That's day one. Seven crates came aboard with you; open them whenever." **Go to our Raft**.

**S10 Confirm sheet (also at `/welcome/confirm`).** Shown by `OnboardingHost` over any screen that is not a live
game, to the first-aboard member only, when `askMeToConfirm` is true. B's otter (their look and colour) waves.
"{B} just came aboard. Is this your person?" **Yes, that's {B}** / **That's not my person**.

- Yes: `confirmPartner(true)`; the sheet becomes the pairing ceremony (otters raft up, +5 Pearls,
  `<ConceptLine concept="pearls" />`, `<PawHoldPad />` so A can answer B's print at once). Then, if A has
  basket drafts that were never tucked: "Two things in your basket weren't tucked in. Hand them over now?"
  **Hand them over** / **Keep them**.
- Not my person: a second, plain step (tone `calm`, no art): "Remove {B's name} from the Raft? They lose access
  straight away and your tide code is replaced." **Remove** / **Go back**. Remove calls `confirmPartner(false)`
  and returns A to S6 with a fresh code and the line "Fresh code, ready when you are."
- The sheet can be closed with a swipe; it comes back on the next app open until answered. Nothing else changes
  while it is unanswered.

**S11 `/welcome/crates` — All crates, and the crate sheet.** A shelf of seven crates in day order; opened ones are
shown as open boxes with their contents visible, the rest closed. Tapping a closed crate plays the unpack and
shows the crate sheet: title, two or three lines, one or two action buttons (section 6.7), and the pair line:
"Both of you have looked in here." or "Open on both phones and a Pearl rolls out." Footer text button **Open
everything** with the confirm sheet "Unpack the lot? Nothing is locked either way; crates are only introductions."

**S12 `/welcome/raft-key` — Raft key day.** Three beats: why ("There are no accounts here. Your Raft key is your
way back aboard if a phone goes swimming."), the key itself (words from the identity service, large, with **Copy**
and "Write it somewhere that isn't this phone"), and a light check (two of the words blanked; pick each from four
chips; wrong picks just shake, no penalty, unlimited tries). Then the charm: a small key on a kelp cord appears on
my otter. If the partner already has theirs the two charms click together.

**S13 `/welcome/adrift` — Set ashore (a removed joiner).** Tone `calm`. "This wasn't the Raft you were looking
for. You're back ashore, and nothing of yours stayed behind." **Enter a different code** / **Start a Raft**.

**S14 `/welcome/first-question` — First question, standalone.** The same beat as S9.3 for whoever still has to
answer, and afterwards a permanent side-by-side view of both answers. Linked from the notice and the feed moment.

**Home pieces.** `InviteChip`: a pill in home's header area, "Invite sent · show code" (or "Invite your person"
before the first share); tap goes to S6. `CratesCard`: today's spotlight crate large, the others as a row of small
crates; states in 4.7. `PlanksCard`: a little raft drawn from two rows of five planks, mine on top; states in 4.8.
The resend suggestion and the Raft key banner are rows inside these cards, not separate modals.

---

## 4. Rules and mechanics

### 4.1 Install and standalone

- `isStandalone()` is true when `matchMedia('(display-mode: standalone)')`, `fullscreen` or `minimal-ui` matches,
  or `navigator.standalone === true`.
- `detectPlatform` (pure; table-tested):

| Result | Rule, first match wins |
|---|---|
| `ios-inapp` | iOS and UA matches `FBAN|FBAV|Instagram|Line/|MicroMessenger|TikTok|Twitter|Snapchat|Pinterest|LinkedInApp|GSA/` |
| `ios-other` | iOS and UA matches `CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo` |
| `ios-safari` | iOS otherwise. iOS means UA has `iPhone|iPad|iPod`, or `platform === 'MacIntel'` with `maxTouchPoints > 1` |
| `android-inapp` | UA has `Android` and `; wv)` or any in-app token above |
| `android-chromium` | UA has `Android` and `Chrome/` and not `Firefox` |
| `android-other` | UA has `Android` otherwise |
| `desktop` | everything else |

- `captureInstallPrompt()` adds `beforeinstallprompt` (calls `preventDefault()`, stashes the event) and
  `appinstalled` listeners at module scope. `prompt()` uses the stashed event once; afterwards `canPrompt` is
  false until the browser fires a new event.
- **Real onboarding happens in the installed app.** In a browser tab with no session the gate sends every path to
  `/install` unless the device has skipped.
- **The honest note** (shown before skipping):
  - iOS: "You can carry on in this tab. Three honest things: nudges only work from the Home Screen app; the Home
    Screen app starts empty, so moving in later needs your Raft key; and Safari can tidy a tab's data away after a
    week unused."
  - Android: "You can carry on in this tab. Nudges and the app icon come with installing; your Raft is the same
    either way."
  - Desktop: "You can look around here. Otter Half is laid out for a phone held upright."
- Skipping sets device pref `meta-onboarding.installSkipped = true`. It can be undone by opening `/install`.
- A member who has a session in an iOS browser tab (skipped) sees the Raft key banner from journey day 0 instead
  of day 3, because that tab is their only copy.
- `pendingCode`: device pref `{ code, at }`. Written on Android in `invited` mode (the installed app shares the
  browser's storage there), and on any platform when a join attempt fails `offline`. Ignored and deleted when
  older than 7 days or once a session exists. On iOS the code crosses the install by clipboard plus the **Paste**
  button; nothing else survives.
- On the first standalone launch with a session, `OnboardingHost` calls `navigator.storage.persist?.()` once and
  ignores the result (the Locker shows it).

### 4.2 The gate

`resolveGate(ctx)`, first match wins:

1. `removed` → redirect `/welcome/adrift` (allow if already there).
2. `path` starts with `/install`: if `standalone` → redirect `/`; else allow.
3. No session:
   1. not `standalone` and not `installSkipped` → redirect `/install` + original `?c=` if any.
   2. `path` is `/join` or starts with `/welcome` → allow, except `/welcome/invite|basket|confirm|aboard|crates|raft-key|first-question`,
      which redirect to `/welcome`.
   3. `pendingCode` → redirect `/join?c=<code>`.
   4. otherwise → redirect `/welcome`.
4. Has a session:
   1. `path` is exactly `/welcome`, `/welcome/you`, `/welcome/otter` or `/welcome/raft` → redirect `/`,
      unless the device draft has `joining` set (the solo-to-join switch in 4.5), in which case allow.
   2. everything else → allow.

`OnboardingGate` evaluates on every navigation and on session change, and renders nothing (a blank themed
background) for the single frame before the session is known. The welcome draft stores the current step so an iOS
cold start resumes on the same screen if the draft is under 30 minutes old; otherwise it resumes at S2 with the
fields still filled.

### 4.3 The tide code

- **Alphabet:** `CDFGHJKMNPQRTVWXY34679`: 17 consonants and 5 digits, 22 symbols. Left out on purpose: `0 O`,
  `1 I L` (look-alikes); `2 Z`, `5 S`, `8 B`, `U` (near look-alikes or sound-alikes); every vowel, so a code can
  never spell a word. Six symbols give 22^6 = 113,379,904 codes.
- **Generation:** `generateTideCode` draws bytes and uses rejection sampling: discard any byte >= 242 (11 × 22),
  index = byte mod 22. It needs no other rule (repeats are allowed). The identity service calls it with
  `crypto.getRandomValues` and retries up to 5 times on a collision with a live or recently consumed code.
- **Display:** two groups of three separated by a thin gap; in plain text and in the share message a hyphen:
  `K7M-4QX`. Digits are tinted so `6` and `G` never read alike. The screen-reader label spells it: "K 7 M, 4 Q X".
- **Input:** `normalizeTideCode` upper-cases and drops every character outside the alphabet (spaces, hyphens,
  dots, line breaks). The field accepts at most 6 symbols after normalising. A typed character outside the
  alphabet is dropped and a one-line hint appears ("Tide codes never use O, 0, I, 1 or L, and never any vowels")
  for 4 s; nothing shakes.
- **Paste:** `extractTideCode(text)` first looks for `[?&]c=([A-Za-z0-9]{6})`, then for a standalone token of
  shape `XXX[- ]?XXX`, and returns the first candidate that passes `isTideCode` after normalising. So pasting the
  whole share message, the link, or the bare code all work. No candidate: "Nothing that looks like a tide code in
  there."
- **Lifetime:** valid for 7 × 24 hours from minting (server time). One live code per Raft. `regenerate()` mints
  a new code and kills the old one in the same server operation. A successful join consumes the code. Consumed
  and regenerated codes are remembered for 7 days so they answer `full` and `unknown` respectively instead of
  being reissued.
- **Link and QR** carry only the code: `https://<origin>/join?c=K7M4QX`. The QR encodes that URL, error
  correction level M, rendered as SVG with `qrcode-generator` (already a dependency).
- **Share:** `share()` calls `navigator.share({ title, text, url })` when available; `AbortError` → `'dismissed'`.
  Otherwise it copies `text + ' ' + url` to the clipboard → `'copied'` and a toast "Copied. Paste it to your
  person." `shareCount` is incremented on `'shared'` and `'copied'`.
- **Guessing:** the identity service allows 10 peek-or-join attempts per 10 minutes per IP address; beyond that
  it answers `slow-down` with a `retryAfter` time. The confirm step is the second line of defence.

### 4.4 Creating, joining and the two-seat lock

The identity service (platform core, section 11 of the overview) owns Rafts, members, sessions and tide codes.
This kit needs the following behaviour from it; `ports.ts` wraps it.

```ts
// ports.ts (expected shape; adapt to docs/PLATFORM.md)
export interface MemberSetup { name: string; color: string; otter: unknown; timeZone: string }
export interface RaftPeek { raftName: string; inviter: { name: string; color: string; otter: unknown }; expiresAt: number }
export interface RaftInfo {
  id: RaftId; name: string; createdAt: number;
  members: { id: MemberId; name: string; color: string; otter: unknown; raftKeySavedAt?: number }[];
  firstAboard: MemberId;
  confirmedMemberId?: MemberId;            // set by confirmPartner; cleared if that member is ever removed
}
export interface IdentityPort {
  useRaft(): RaftInfo | null;              // live; null when there is no session
  useRemoved(): boolean;                   // the server rejected this session as "member removed"
  createRaft(i: { raftName: string; me: MemberSetup }): Promise<Res<void, 'offline' | 'invalid'>>;
  currentCode(): Promise<Res<{ code: string; expiresAt: number } | null, 'offline'>>;
  mintCode(): Promise<Res<{ code: string; expiresAt: number }, 'offline' | 'full'>>;   // revokes any previous code
  peekCode(code: string): Promise<Res<RaftPeek, JoinFailure>>;
  joinByCode(i: { code: string; me: MemberSetup; attemptId: string }): Promise<Res<void, JoinFailure>>;
  confirmPartner(memberId: MemberId): Promise<Res<void, 'gone' | 'offline'>>;
  removeUnconfirmedMember(memberId: MemberId): Promise<Res<void, 'already-confirmed' | 'gone' | 'offline'>>;
  leaveSoloRaft(): Promise<Res<void, 'not-solo' | 'offline'>>;
  updateMe(patch: Partial<Pick<MemberSetup, 'name' | 'color' | 'otter'>>): Promise<void>;
  raftKey?: { reveal(): Promise<string[]>; markSaved(): Promise<void> };
  clearLocalData(): Promise<void>;
}
type Res<T, E> = { ok: true; value: T } | { ok: false; reason: E };
```

Required server semantics (these are the contract tests in section 11):

1. **Join is one serialised operation per Raft** (run inside the Raft's Durable Object, or as one conditional D1
   statement). In order: look up the code → `unknown` if never issued or regenerated; `full` if consumed;
   `expired` if past `expiresAt`. If the same `attemptId` already joined this Raft → return that same session
   (`ok`). If the Raft already has two members → `full`. Otherwise add the member, consume the code, issue the
   session. This is the compare-and-set that locks the Raft at two: the write succeeds only if the member count
   it read is still 1.
2. **`attemptId` idempotency.** The client generates a UUID when the join button is first pressed, stores it in
   the welcome draft, and reuses it for every retry of that join. A request that reached the server but whose
   answer was lost therefore succeeds on retry instead of answering `full`.
3. **`mintCode`** on a Raft with two members → `full`. A `mintCode` and a `joinByCode` racing each other are
   serialised: whichever lands first wins; the other gets `full` or `unknown` respectively.
4. **`confirmPartner(memberId)`** sets `confirmedMemberId` only if that member is currently in the Raft and is
   not `firstAboard`; otherwise `gone`. Repeating it is a no-op.
5. **`removeUnconfirmedMember(memberId)`** succeeds only if `confirmedMemberId !== memberId`. It deletes the
   member, ends their sessions, deletes every document they authored (shared and private), and leaves the Raft
   with one member. `confirmPartner` and `removeUnconfirmedMember` for the same member are serialised: first one
   wins, the second answers `gone` or `already-confirmed`.
6. **`leaveSoloRaft`** succeeds only when the caller is the Raft's only member; it deletes the Raft.
7. A removed member's next request of any kind is rejected with a distinguishable "member removed" error, which
   the SDK surfaces as `useRemoved() === true`.

Client side:

- **Start (A).** S5 calls `createRaft`. On success the kit writes `journey/raft` (4.6) and `planks/{me}`, grants
  the starter Shells through `rewards.grant({ key: 'milestone.starter', moduleId: 'meta-onboarding', sourceId: me })`,
  then calls `mintCode()` so S6 has a code on first paint.
- **Join (B).** After S4: `joinByCode({ code, me, attemptId })`. On `ok`, in this order: write `planks/{me}`;
  grant starter Shells; `notify.send` the "aboard" notice to the partner (section 7); clear `pendingCode`; go to
  S9. Each step is idempotent (deterministic ids), so a crash between steps is repaired by `OnboardingHost` on
  the next launch: it re-runs any step whose marker is missing in `me/{memberId}.joinSteps`.
- **Pair state** is derived, never stored:

| Condition | State |
|---|---|
| no session | `no-raft` |
| `members.length === 1` | `solo-float` |
| `members.length === 2` and `confirmedMemberId` is not the non-first-aboard member | `awaiting-confirm` |
| `members.length === 2` and it is | `paired` |

### 4.5 Switching from a solo Raft to a partner's Raft

Both people often tap **Start a Raft**. The one who then receives a code opens `/join` (from the invite chip's
"I have a code instead" link on S6). After the peek and the plain sheet in S8: the draft is filled from the
current identity (name, colour, otter) with `joining: true`; then `leaveSoloRaft()` → `clearLocalData()` →
`joinByCode`. If `joinByCode` fails after the solo Raft was left, the user is at S8 with no Raft and their draft
intact; the message for the failure is shown as usual. Shells earned in the solo Raft do not carry over (the new
Raft pays the starter grant); the sheet says "anything else you made there stays behind", which covers it.
If the colour carried over equals the partner's, S3 is shown once to pick another.

### 4.6 Confirm and decline

- Only `firstAboard` is asked. The sheet appears when `askMeToConfirm` flips true while the app is open (the
  member list is live), or on the next open.
- **Yes** → `confirmPartner(partnerId)`. On `ok`, A's client then: merges `journey/raft.pairedAt = serverNow`
  (only if unset, compare-and-set); `rewards.grant({ key: 'milestone.paired', moduleId, sourceId: raftId })`;
  `feed.post` the pairing moment; `notify.resolve('meta-onboarding:confirm')`. On `gone` (the joiner left or was
  removed on another device): close the sheet silently. Offline: the tap is stored in device pref
  `confirmIntent = { memberId, yes: true }`, the sheet says "Saved. We'll make it official when the tide's back
  in.", and `OnboardingHost` retries when the connection returns.
- **Not my person → Remove** → `removeUnconfirmedMember(partnerId)`, then the kit deletes
  `firstq/{partnerId}`, clears `openedAt` on basket documents (so the basket is whole again for the right person),
  calls `mintCode()`, and resolves the notice. `already-confirmed` (another of A's devices said yes first): the
  sheet shows "Already confirmed on your other phone." and closes. Decline needs the network; offline the
  **Remove** button is disabled with "Needs a connection".
- **What B experiences.** Nothing, in the yes case, except the pairing Pearls arriving. In the remove case B's
  next request fails as "member removed": the gate routes to S13, `clearLocalData()` runs, and B is at `no-raft`.
- There is no timeout and no reminder. An unanswered confirm changes nothing about what either member can do.
  The only things that wait for it are the pairing Pearls, the pairing feed moment and `pairedAt` (which
  `meta-seasons` uses for Raft Day).
- Honest limitation, stated in build notes too: a joiner can open the basket before A answers. The code is the
  secret; the confirm is the net.

### 4.7 The journey: seven crates

- `journeyDay(me, now) = daysBetween(localDay(me, journey.startedAt), localDay(me, now))`, using `@/core/days`
  (member-local, 04:00 rollover). It is 0 on the day the Raft was created and is computed separately on each
  phone, so partners in different time zones may briefly differ by one. `startedAt` is the Raft's `createdAt`,
  for both members; a partner who joins on day 5 simply finds five crates ready.
- A crate is **ready** when `crate.day <= journeyDay`. Ready is only a visual state. **Any crate can be opened at
  any time**, ready or not.
- **Spotlight** (at most one per member per local day): if `me.lastSpotlightDay === today` → none. Otherwise the
  ready crate with the smallest `day` that I have not opened; none if there is no such crate.
- **Opening** a crate (`open(id)`), in order: write `crates/{id}:{me}` (idempotent set); if it was my spotlight,
  merge `me/{me}.lastSpotlightDay = today`; `rewards.pairHalf({ key: 'pair.crate', pairId: 'crate:' + id, moduleId: 'meta-onboarding' })`;
  show the receipt with `RewardChips` (it pays 1 Pearl to the Raft only when this was the second half; a first
  half shows no chip at all). If the pair completed: `feed.post` (section 7). Opening pays no Shells and does not
  stamp the day: looking in a box is not an activity.
- `openAll()` opens every unopened crate in day order, sets `lastSpotlightDay = today`, and shows one combined
  receipt (sum of the Pearls actually paid).
- **Crates gate nothing** (D10). Every link inside a crate is also reachable from the hub on day 0.
- Each crate action resolves its link at render time: if the target module id is present in `useFeatures()` the
  module link is used; otherwise the fallback link (a pillar page). The crate's `link` field is the resolved
  primary action.
- `CratesCard` states:

| State | Condition | Shows |
|---|---|---|
| `day-zero` | `journeyDay === 0`, nothing opened by me | Seven closed crates stacked. "Seven crates came aboard with you. The first is for tomorrow; peek early if you're curious." |
| `spotlight` | a spotlight exists | The spotlight crate large with **Open it**; the other six small beneath |
| `today-done` | `todayDone` and not all opened | "That's today's crate. More tomorrow, or open any you fancy." and the row of small crates |
| `caught-up` | no spotlight, not `todayDone`, not all opened | The row of small crates and "Next one's ready {dateLabel(next ready day, 'soft')}." |
| `all-open` | all seven opened by me | "All unpacked. The Raft's yours." for the rest of that local day, then the card is gone for me |
| hidden | `journeyDay > 21`, or `all-open` on an earlier day | Nothing. `/welcome/crates` stays reachable from the Locker. |

- A small crate that my partner has opened and I have not carries a tiny otter-face tag in their colour. Copy on
  its sheet: "{partner} has had a look in here. Open it too and a Pearl rolls out."
- The **Raft key banner** is a row at the bottom of `CratesCard` (or its own slim card once crates are hidden):
  shown when `raftKey` exists in the identity port, my raft-key plank is not laid, I have not dismissed it, and
  `journeyDay >= 3` (or `>= 0` for a member with a session in an iOS browser tab). "Raft key day. Two minutes,
  and your seat is safe if a phone goes swimming." **Save my key** (→ S12) / **Not now** (hides the banner for
  good; the plank stays "whenever").

### 4.8 Planks

Five planks per member, ten in all. Each is a fact the kit observes and **latches** into `planks/{me}`: once
true it is never unset.

| Plank | Label | Laid when (observed on my device) | Not applicable when |
|---|---|---|---|
| `installed` | On the Home Screen | `isStandalone()` is true with a session | never |
| `otter` | Otter made | my identity has an otter look | never |
| `nudges` | Nudges chosen | push state is `subscribed` or `denied`, or I answered any nudges card or explainer with either button | push slot missing, or state `unsupported` on my device → laid automatically |
| `first-touch` | First hello sent | `usePawHold().mine` has ever been true, or the stat `meta-home.touch.sent` for me is above 0 | never |
| `raft-key` | Raft key saved | my `raftKeySavedAt` is set | identity has no `raftKey` → laid automatically |

- The nudges plank records only that a choice was made, never which. The partner cannot tell yes from no here.
- A plank that was laid automatically for **both** members is not drawn at all (the raft is drawn with four
  plank pairs).
- `PlanksCard` draws two rows: mine on top with a small action on each open plank (**Install**, **Choose**,
  **Send a hello**, **Save my key**), the partner's below with no actions. An open plank reads "whenever" in
  both rows. Header: "{n} of {total} planks down". No per-person totals, no remind button, no ordering by who is
  ahead. In solo float the second row is a dotted outline labelled "A spot for your person".
- `raftBuilt` = every applicable plank laid by both. The client that observes it first posts the feed moment and
  each client grants its own member `milestone.raft-built` (idempotent). The card shows "All planks down. The
  Raft is built." for the rest of that local day, then disappears.
- Either member can tuck the card away for themselves from `journeyDay >= 7` (overflow menu: **Tuck this card
  away**). It hides itself for everyone at `journeyDay > 30`. Planks keep latching silently afterwards so the
  milestone can still fire.
- **Charms.** Laying my `raft-key` plank calls `slots.grantItem('meta.charm.raft-key', me)` when the slot exists
  and sets `planks/{me}.charm = true`. With no slot the charm is drawn by the kit as a small key badge beside my
  otter on `PlanksCard`. When both members have `charm`, both phones play the click-together once and a feed
  moment is posted.

### 4.9 Welcome basket and first question

- **Who packs:** the member in solo float. Packing closes for good when the basket is opened. A basket can hold
  at most one note, one gift and one first answer.
- **Draft and tucked.** A draft is a private document (it follows A across their own devices and is never sent
  to a partner). **Tuck it in** validates (non-empty after trim; within the length limit; a gift is chosen),
  then reveals the document with `state: 'tucked'`. **Change** on a tucked item edits it in place with
  compare-and-set on the document revision; **Take it out** (`untuck`) makes it a private draft again. Both fail
  with reason `opened` once `openedAt` is set, and the card says "Opened. Your words are safe here."
- **Soft seal.** Tucked items are ordinary shared documents that the receiver's UI keeps wrapped until they tap
  the basket. They are deliberately not private documents: a private document can only be revealed by its
  author's device, and the basket must open while A is offline. The same holds for first answers.
- **Opening** (`open()`, receiver only): for each tucked item, compare-and-set `openedAt = serverNow` against the
  revision just read; on a conflict (A edited at that instant) re-read and retry once, showing the newer text.
  Then, if a gift is present, `slots.grantItem(gift.itemRef, me)` when the slot exists. No notice is sent to the
  packer: there are no read receipts on content.
- **Late basket.** If B joined while A still had drafts, A is offered **Hand them over** after confirming (S10).
  That tucks every valid draft and sends B one sealed notice (section 7). B opens it from the inbox with the same
  basket beat.
- **First question.** `offered` is three questions picked from the bank with `pick` seeded by the Raft id, so
  both phones offer the same three. `choose(id)` compare-and-sets `journey/raft.firstQuestionId` only if unset;
  if it loses the race it returns the winning question and the UI swaps the prompt, keeps whatever text was
  typed, and shows "You both reached for a question at once. {partner}'s pick got there first; your words are
  still here."
- `answer(text)`: 1 to 280 characters after trim. Writes `firstq/{me}` (draft/tucked exactly like basket items
  when called from the basket; tucked directly otherwise), then, once tucked:
  `rewards.grant({ key: 'ritual.question', moduleId, sourceId: 'first-question' })`,
  `rewards.pairHalf({ key: 'pair.question', pairId: 'meta-onboarding:first-question', moduleId })`,
  `stampDay('ritual', 'meta-onboarding')`. An answer cannot be edited after the partner's answer exists.
- **Reveal rule:** I see the partner's answer if and only if my own tucked answer exists. When the second answer
  lands, the client that wrote it sends the other member one reveal notice and posts the feed moment.

### 4.10 The quiet resend

Evaluated only when home renders, only in solo float: if `serverNow - raft.createdAt >= 72 h`,
`me.resendSuggested` is not set and I am not ashore (`useAshore().ashore === false`), `InviteChip` renders once in
its expanded form: "Still floating solo? Your tide code is ready to send again." **Send again** (runs `share()`,
refreshing the code first if it expired) / **Not now**. Either tap, or leaving home with the card on screen for at
least 5 seconds, sets `resendSuggested = true`. It never appears again, there is no notice, no push, and the chip
returns to its small form for as long as solo float lasts. Solo float never degrades in any way.

### 4.11 Offline and failure summary

| Action | Offline behaviour |
|---|---|
| Welcome steps S3, S4 | Fully local; draft saved to device prefs on every change |
| `createRaft` | Fails `offline`; S5 shows the saved-draft card with **Try again** |
| `mintCode` / `regenerate` | Old code stays displayed, greyed if expired; "Needs a connection to refresh" |
| `peek` / `join` | `offline`; code kept as `pendingCode`; automatic retry when the connection returns while S8 is open |
| Basket drafts, tuck, change | Optimistic; synced later. A stale change that lands after opening fails its compare-and-set and shows the "opened" message |
| Basket open, first answer, crate open | Optimistic; rewards are queued by the economy engine |
| Confirm yes | Intent stored, retried by the host |
| Decline | Disabled until online |
| Raft key reveal | Needs the network once unless the identity SDK can derive it locally |

Server errors other than the named reasons are shown as "Something slipped. **Try again**" and logged to the
console; no error codes in the UI.

### 4.12 `OnboardingHost` duties

Mounted once; renders sheets, never a page.

1. Show the confirm sheet (S10) when due, except while the current route is a live session or canvas game
   (it asks the shell through a `busy` flag in `ports.ts`; default: routes under `/f/arcade-`, `/f/table-`,
   `/f/party-`, `/f/word-`, `/f/rpg-` are treated as busy, and the sheet waits for the next navigation).
2. Retry a stored `confirmIntent` and unfinished `joinSteps` when online.
3. Latch planks (4.8) on launch, on resume (`visibilitychange`), and when their inputs change.
4. Pick up `pendingCode` after an Android install.
5. Show the Bond concept: when `useBond().level` rises for the first time after this member's first session and
   `seen.bond` is unset, wait until the route is `/` and no ceremony is on screen, then show a small bottom card
   with `<ConceptLine concept="bond" />` for one view. If the member is elsewhere it waits for their next visit
   to home.
6. Call `storage.persist()` once (4.1).

### 4.13 One concept at a time

| Concept | First shown | Sentence |
|---|---|---|
| Shells | at my first Shell receipt (A: Raft launch; B: first answer) | "Shells come from anything either of you does." |
| Pearls | at my first Pearl moment (A: confirm ceremony; B: Paw Hold beat) | "Pearls come from things you both do." |
| Bond | at my first Bond level-up | "Bond grows from all of it, and it only ever goes up." |

`useConceptIntro(c).due` is true until `done()` writes `me/{me}.seen[c] = true`. `ConceptLine` calls `done()`
when it has been on screen for 1.5 s. No screen in this kit renders more than one `ConceptLine`, and nothing in
this kit explains Tide Goals, seasons, Keystones or Together Days: their own kits introduce them when they first
matter.

### 4.14 Numbers in one place

| Thing | Value |
|---|---|
| Target, A: first tap to invite screen | under 90 s (4 screens, 2 typed fields) |
| Target, B: code accepted to first shared beat | under 60 s |
| Display name | 1 to 20 characters; inner whitespace collapsed |
| Raft name | 1 to 24 characters |
| Note / first answer / gift tag | 500 / 280 / 60 characters |
| Tide code | 6 symbols from 22; valid 7 days; one live per Raft |
| Guess limit | 10 attempts per 10 minutes per IP (server) |
| Resend suggestion | once, at 72 h of solo float |
| Raft key banner | from journey day 3 (day 0 for an iOS browser-tab session) |
| Crates | 7, days 1 to 7; card hides after journey day 21 |
| Planks card | tuck-away from day 7; auto-hide after day 30 |
| Welcome draft resume window | 30 minutes |
| `pendingCode` lifetime | 7 days |

---

## 5. Data model

Collections are namespaced `meta-onboarding.*`. "Owner writes" means only that member's client writes the
document.

```ts
// meta-onboarding.journey/raft  — shared. Created by A at Raft creation.
interface JourneyDoc {
  v: 1;
  startedAt: number;              // = raft.createdAt, server ms
  firstQuestionId?: string;       // compare-and-set: written only if unset
  pairedAt?: number;              // compare-and-set: written only if unset, by the confirming client
  raftBuiltAt?: number;           // compare-and-set: written only if unset; guards the feed moment
}

// meta-onboarding.crates/{crateId}:{memberId}  — shared, owner writes, deterministic id, plain set (idempotent)
interface CrateOpenDoc { crateId: string; memberId: MemberId }      // no timestamp on purpose

// meta-onboarding.planks/{memberId}  — shared, owner writes, merge; values only ever become true
interface PlanksDoc {
  installed?: true; otter?: true; nudges?: true; firstTouch?: true; raftKey?: true;
  auto?: Array<'nudges' | 'raft-key'>;      // laid automatically as not applicable
  charm?: true;
}

// meta-onboarding.basket/{kind}  — kind is 'note' | 'gift'. One document each at most.
// PRIVATE to the packer while state === 'draft'; revealed (shared) when tucked.
interface BasketDoc {
  kind: 'note' | 'gift';
  from: MemberId;
  state: 'draft' | 'tucked';
  text?: string;                  // note
  giftId?: WelcomeGiftId; tag?: string;     // gift
  openedAt?: number;              // compare-and-set by the receiver; cleared by the packer after a decline
}

// meta-onboarding.firstq/{memberId}  — one per member.
// PRIVATE while state === 'draft' (only possible for a basket pre-answer); shared once tucked (soft seal in UI).
interface FirstAnswerDoc {
  memberId: MemberId; questionId: string; text: string;
  state: 'draft' | 'tucked';
  viaBasket?: true;
  openedAt?: number;              // only for viaBasket answers: set with the rest of the basket
}

// meta-onboarding.me/{memberId}  — PRIVATE to the member, merge.
interface MyOnboardingDoc {
  seen?: { shells?: true; pearls?: true; bond?: true };
  lastSpotlightDay?: DayKey;
  resendSuggested?: true;
  nudgesAnswered?: true;
  hidden?: { planks?: true; keyBanner?: true };
  joinSteps?: { planks?: true; starter?: true; notice?: true };
  inviteShares?: number;          // drives "Invite sent" versus "Invite your person"
}
```

Device-local (via `@/core/prefs`, never synced):

```ts
// 'meta-onboarding.draft'
interface WelcomeDraft {
  id: string;                     // random; seeds "Pick for me" and the default colour
  step: 'hello' | 'you' | 'otter' | 'raft' | 'join';
  name?: string; color?: string; otter?: unknown; raftName?: string;
  joining?: { code: string; peek: RaftPeek; attemptId?: string };
  touchedAt: number;
}
// 'meta-onboarding.installSkipped': boolean
// 'meta-onboarding.pendingCode': { code: string; at: number }
// 'meta-onboarding.confirmIntent': { memberId: MemberId; yes: true }
// 'meta-onboarding.timings': { firstTapAt?: number; inviteAt?: number; joinedAt?: number; firstBeatAt?: number }  // diagnostics only
```

Not stored by this kit: the tide code, members, `firstAboard`, `confirmedMemberId` and `raftKeySavedAt` live in
the identity service and are read through `ports.ts`.

Which writes use compare-and-set:

| Write | Why |
|---|---|
| Server: join | exactly two seats |
| Server: confirm versus remove | one decision wins across A's devices |
| `journey.firstQuestionId`, `pairedAt`, `raftBuiltAt` | written once; the first writer wins |
| Basket and pre-answer **Change** / **Take it out** (packer) | must fail if the receiver opened it meanwhile |
| Basket `openedAt` (receiver) | must not overwrite an edit that landed in the same instant |

Plain sets and merges are used everywhere else because each document has one writer.

Realtime channel traffic: none of its own. The Paw Hold's live state belongs to `meta-rhythm`.

Volume: at most 1 + 14 + 2 + 2 + 2 + 2 = 23 small documents per Raft, forever.

---

## 6. Content needed

All strings live in `strings.ts` as a flat record and pass `lintCopy` (and `lintCopy(..., { nudge: true })` for
notice text). Tone: warm, brief, a little salty-sea; `calm` tone for S13 and the remove step. Banks live in
`content/*.ts`.

### 6.1 Preview cards (3, final)

| Card | Line |
|---|---|
| Cove | "Two otters, one cove. Look after yourselves and it grows." |
| Together | "Notes, lists, a question a day. The small stuff, shared." |
| Play and Adventure | "A shelf of games for two, and one long story to play through." |

### 6.2 Colours (8, final ids; hex may be replaced by the UI kit's member palette tokens)

`coral #E8705A` · `marigold #E2A22E` · `moss #6E9B4B` · `lagoon #2F9E99` · `tide #3F7FC4` · `iris #7A6BD1` ·
`plum #A7558F` · `rose #D9608A`. Each has a spoken name for the swatch label. The seeded default for A is
`palette[hash(draft.id) % 8]`; for B it is the first swatch that is not A's.

### 6.3 Otter presets (3, used only when the creator slot is absent)

| Id | Name | Look written to identity |
|---|---|---|
| `mossy` | Mossy | `{ coat: 'kelp', muzzle: 'cream', eyes: 'round', whiskers: 'short', cheeks: 'none' }` |
| `biscuit` | Biscuit | `{ coat: 'sand', muzzle: 'pale', eyes: 'bright', whiskers: 'long', cheeks: 'freckles' }` |
| `drizzle` | Drizzle | `{ coat: 'storm', muzzle: 'silver', eyes: 'sleepy', whiskers: 'curly', cheeks: 'blush' }` |

The field names follow the pet domain's `OtterLook` so the look is valid when `pet-otter-kit` arrives. The kit's
own `PresetOtter` is a simple front-facing SVG (head, ears, muzzle, eyes, whiskers) about 60 lines long, used
only for these cards, the peek, and the confirm sheet when `OtterFigure` is absent.

### 6.4 Raft name suggestions (bank of 24; six shown)

Structure: 2 to 4 words, no couple-status words, no gendered words. Examples: "The Kelp Knot", "Driftwood Two",
"The Snug Float", "Little Lagoon", "Two Paws Up", "The Slow Current", "Barnacle Manor", "The Soft Landing".

### 6.5 Welcome gifts (6, final list; free; each maps to a pet item ref of the same id)

| Id | Name | Flavour line on the tile |
|---|---|---|
| `gift.driftwood-heart` | Driftwood heart | "Found on the beach. It was already this shape." |
| `gift.striped-pebble` | Lucky striped pebble | "For the pocket. Otters keep their favourites." |
| `gift.lantern-jar` | Lantern jar | "For reading under the blanket." |
| `gift.kelp-bow` | Kelp-ribbon bow | "Goes with everything." |
| `gift.tin-kettle` | Tiny tin kettle | "Holds exactly two cups." |
| `gift.star-blanket` | Star-patch blanket | "Big enough for two, just about." |

Each needs a 48 px SVG icon drawn in code. With no `grantItem` slot the gift is still shown in the opened basket
and in the Day-one view; it simply is not placed in the Cove.

### 6.6 First questions (bank of 12) and note placeholders (bank of 6)

Questions: light, answerable in one line, about a specific or a story, never a rating of the partner or the
relationship, no assumptions about home, work, money, drink, faith or family. Examples:

1. "What's a small thing that made you smile this week?"
2. "Which snack would you share with exactly one person?"
3. "What should go on our Raft's flag?"
4. "When did you last lose track of time, and what were you doing?"
5. "What's something you're quietly good at?"
6. "If today had a flavour, what was it?"
7. "What tiny luxury would you never give up?"
8. "Where nearby could you happily waste an afternoon?"

Note placeholders (shown greyed in the empty note): "Something you'd say if they'd just walked in.", "One thing
you're looking forward to doing here together.", "A hello will do."

### 6.7 Crates (7, final structure; builder may polish lines)

| Day | Id | Title | Lines inside | Actions (module link → fallback) |
|---|---|---|---|---|
| 1 | `question` | The question crate | "A fresh question washes up each day. Answer when it suits; both answers open together." | **Today's question** (`/f/us-tide-question` → `/hub/together`) |
| 2 | `play` | The games crate | "Games built for two schedules: take a turn now, the reply can come tonight." | **Find a quick one** (`/hub/play?minutes=5`); **Choose your nudges** (opens the push Explainer `'first-turn'`; hidden when the nudges plank is laid or not applicable) |
| 3 | `plans` | The plans crate | "Lists you both edit, and a shelf for things you're looking forward to." | **Start a list** (`/f/us-lists` → `/hub/together`); **Add something to look forward to** (`/f/us-calendar` → `/hub/together`) |
| 4 | `voyage` | The explorer's crate | "Your otter can head out exploring and come back with a find and a postcard." | **Send an otter out** (`/f/pet-voyages` → `/hub/cove`) |
| 5 | `heroes` | The heroes crate | "One long story for two. It starts with each of you making a hero." | **Make a hero** (`/hub/adventure`) |
| 6 | `memories` | The memory crate | "A place for photos, firsts and the things you'll want to find again." | **Keep a first memory** (`/f/us-memories` → `/hub/together`) |
| 7 | `pearls` | The pearl crate | "Pearls buy things for the two of you: Cove features, pair sets, landmarks. And each week there's one shared Tide Goal." | **See the Pearl shelf** (`/purse`); `<TideGoalCard />` inline. If `useUnlock('pet.shop.pearl').open` is false: "The Pearl shelf opens at Bond {rule.level} or on {date}, whichever comes first." |

Each crate needs a small SVG lid emblem (a clam, dice, a pencil, a compass, a sword-and-quill, a photo corner, a
pearl).

### 6.8 Other copy to write

- Plank labels and actions (5; given in 4.8), card headers and the "whenever" label.
- Share message: title "Otter Half"; text "I started a Raft for us on Otter Half. Our tide code is {K7M-4QX}."
- Install steps for each platform (given in 3.4), honest notes (4.1).
- Every state message quoted in sections 3 and 4.
- Concept sentences (4.13).
- Raft key day beats (S12): 3 short paragraphs.
- Five "lights on" captions for the first standalone launch (one is picked with `pick`), for example: "Lamps
  lit. Kettle on.", "Somebody's home.", "There. Much cosier."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Reward keys requested (amounts live in `meta-economy` config; suggested values in brackets):

| Moment | Call | Pays |
|---|---|---|
| Member created (A at launch, B at join) | `grant('milestone.starter', sourceId: memberId)` | [150 Shells to that member, per overview 7.1] |
| Pairing confirmed | `grant('milestone.paired', sourceId: raftId)` | [5 Pearls to the Raft, 20 Bond XP] |
| First answer tucked | `grant('ritual.question', sourceId: 'first-question')` | 10 Shells, within the daily limit |
| Both first answers in | `pairHalf('pair.question', pairId: 'meta-onboarding:first-question')` | 1 Pearl when the pair completes |
| First Paw Hold | owned by `meta-rhythm` (`pair.pawhold`) | 1 Pearl |
| Crate opened by both | `pairHalf('pair.crate', pairId: 'crate:<id>')` | 1 Pearl, once per crate (7 in all) |
| All planks laid by both | `grant('milestone.raft-built', sourceId: raftId + ':' + memberId)` | [50 Shells each, 30 Bond XP] |

Nothing is paid for installing, for allowing nudges, for saving a Raft key (the charm is the thank-you), for
opening a crate alone, or for opening the app. A first week in which both partners open every crate therefore
yields 5 + 1 + 1 + 7 = 14 Pearls from this kit and the first Paw Hold, before any both-in days; that sits at the
top of the research note's 12 to 15, so `meta-economy` may trim `milestone.paired` if the total runs rich.

Notices (`@/core/notify`), four kinds in total, each sent at most once per Raft:

| Kind | To | Class | Title / body | Link | Flags |
|---|---|---|---|---|---|
| `pair.joined` | first-aboard member, sent by the joiner's client after `joinByCode` | `partner` | "{B} is aboard" / "Come and say hello." | `/welcome/confirm` | `actionable`, tag `meta-onboarding:confirm`; resolved on yes or remove |
| `question.reveal` | the member who answered first, sent when the second answer lands | `turn` | "Your first answers are open" / "Two clams, both open." | `/welcome/first-question` | tag `meta-onboarding:firstq` |
| `question.left` | the member who has not answered, sent when the first answer is tucked outside the basket | `partner` | "{name} left you a first answer" / "Add yours to open both." | `/welcome/first-question` | `actionable`, same tag; resolved when they answer |
| `gift.arrived` | B, only for a late basket | `partner` | "A basket from {A}" | `/welcome/basket` | `sealed`, `actionable`, tag `meta-onboarding:basket`; resolved on open |

No notice exists for: a basket being opened, a crate waiting, a missing plank, the resend suggestion, Raft key
day, or an unanswered confirm.

Feed moments (`@/core/feed`), all with `actors: 'raft'`:

| When | Line | Weight |
|---|---|---|
| Confirmed | "We tied the Raft: {A} and {B}, aboard {raft}." | 3 |
| Both first answers in | "We opened our first question." (link to S14) | 2 |
| A crate opened by both | "We unpacked {crate title}." (`dedupeKey: 'crates'`, so several in a day merge) | 1 |
| Raft built | "All planks down. The Raft is built." | 2 |
| Both charms on | "Raft keys saved. Matching charms on." | 1 |

Stats (`@/core/stats`): `meta-onboarding.crates.paired` (Raft counter, 0 to 7) and
`meta-onboarding.raft.built` (Raft, 0 or 1), for keystones that other kits may define. Device-local timings
(section 5) feed the hidden diagnostics screen only.

---

## 8. Juice and delight

- **Beach to lights on.** In a browser tab the preview shows the otters camping beside a dark raft. The first
  standalone launch plays a 1.2 s scene: lanterns blink on along the raft, one soft three-note rise, one caption.
  It plays once per device.
- **Tide board.** The code's six characters flip into place one after another (60 ms apart) like a split-flap
  board with a soft tick each; regenerating flips them again. Digits settle in the accent colour.
- **The wave.** On a successful peek A's otter surfaces with a ripple and waves; the Raft name writes itself in
  on a little flag.
- **Tying the knot.** The join call hides behind a rope looping into a knot; the knot pulls tight exactly when
  the server answers (the loop idles until then). Android: one 20 ms haptic on the pull.
- **Basket.** Wicker lid lifts with a creak (filtered noise burst), the note unfolds with a paper flick, the
  gift bounces once and its tag swings.
- **Clams.** The two first answers are two clams that open together with a pair of clicks a third apart.
- **Confirm.** On yes, the otters drift together and raft up (`hold-left` / `hold-right` when the figure slot is
  present); five Pearls drop one by one into the purse with rising plinks.
- **Crates.** Lid pops with a wooden knock, a puff of straw (12 CSS particles), contents rise. When a crate
  completes its pair, a single Pearl rolls out and along the bottom edge into the wallet chip.
- **Planks.** A laid plank slides in with two hammer taps; the partner's planks slide in silently when their
  state arrives. The finished raft bobs once.
- **Charms.** Two key charms swing toward each other and click.
- All sound is synthesized through the platform sound helper and obeys the sound pref; every animation has a
  reduced-motion version that cross-fades instead. Nothing here loops, pulses for attention, or plays without a
  tap having just happened.

---

## 9. Accessibility and settings

- **Code entry** is one real `<input>` (`inputmode="text"`, `autocapitalize="characters"`, `autocomplete="off"`,
  `autocorrect="off"`, `spellcheck={false}`, `enterkeyhint="go"`, `aria-label="Tide code, six characters"`). The
  3 + 3 cells are a visual layer over it (`aria-hidden`). Paste works natively as well as through the button.
- **Code display** has `aria-label` from `spellTideCode`. **Copy code** exists beside every display of the code.
  The QR card has the link as visible text beneath it.
- Status messages on S5, S8 and S10 are in an `aria-live="polite"` region. Focus moves to the heading on each
  step change; the back chevron is the first focusable element.
- Install steps are real text with the illustration as decoration (`aria-hidden`). Platform words ("Share", "Add
  to Home Screen") are in the system's wording so voice control matches.
- Colour swatches are labelled by name, show a check mark when selected (not colour alone), and are at least
  48 px. Disabled partner swatch has `aria-disabled` and a label saying whose it is.
- All tap targets are at least 44 px; primary buttons sit above the bottom safe area; nothing requires a drag,
  a long press or a timed response (the Paw Hold's two-second hold is `meta-rhythm`'s, which provides its own
  tap alternative).
- Text respects the system font size up to 200 %; S6 lets the code wrap to two lines of three.
- Reduced motion: flips, knots, pops and the lights-on scene become 150 ms fades; the preview strip stops
  auto-advancing and gets dots to tap.
- Dark mode throughout, except the QR card, which is always dark on white.
- Text fields accept any script and emoji; lengths are counted in grapheme clusters (`Intl.Segmenter` when
  present, code points otherwise).
- **Settings.** This kit has no settings screen of its own. It expects the Locker to link to `/welcome/invite`
  (while solo), `/welcome/crates`, `/welcome/raft-key` and `/install`. Per-member toggles it owns are reachable
  where they act: tuck away the planks card, dismiss the key banner. Per-device: none beyond `installSkipped`.

---

## 10. Acceptance checklist

1. `TIDE_ALPHABET` is exactly `CDFGHJKMNPQRTVWXY34679`; 100,000 generated codes contain only those symbols, are
   6 long, and each symbol's frequency is within 3 % of uniform; `generateTideCode` rejects bytes >= 242.
2. `normalizeTideCode(' k7m-4qx\n') === 'K7M4QX'`; `extractTideCode` finds the code in the bare code, the link,
   and the full share message, and returns null for text with no candidate.
3. In an iOS Safari tab with no session, every path lands on `/install` showing three illustrated steps; in an
   Android Chromium tab the same screen shows one **Install Otter Half** button wired to the stashed prompt; an
   in-app browser shows the "open in Safari / Chrome" step first.
4. **Carry on in the browser** shows the platform's honest note and, once accepted, the welcome flow is reachable
   in the tab and stays reachable after a reload.
5. Partner A can go from **Start a Raft** to a visible code in four screens, typing only a name and a Raft name
   (or tapping a suggestion); the code is shown as 3 + 3 with a QR, a working share sheet and a copy fallback.
6. The invite screen states the expiry as a date; **Make a new code** replaces the code and the old one answers
   `unknown` on a second phone immediately.
7. After launching, A lands on home with every feature usable, an `InviteChip` in the header, and no screen
   anywhere that waits for a partner.
8. A can tuck a note, a gift and a first answer into the basket, change them, and take them out again; drafts
   are not visible to any other member; after the basket is opened every card is read-only.
9. Partner B can type or paste the code, sees A's otter and Raft name before committing, cannot pick A's colour,
   and after the join sees the arrival beats: knot, basket, first question, Paw Hold, done.
10. With A's phone in airplane mode the whole of B's arrival still works: the basket opens, B's answer reveals
    A's pre-answer, and the Paw Hold shows B's glowing print.
11. Join races (run against the fake server and, by the platform owner, against the Worker): two clients joining
    with the same code at once → exactly one `ok` and one `full`; a retry with the same `attemptId` → `ok` with
    the same member; a join after `regenerate` → `unknown`; a join after expiry → `expired`; an eleventh attempt
    in ten minutes → `slow-down`. The Raft never has three members.
12. A sees exactly one "aboard" notice and one confirm sheet; **Yes** pays 5 Pearls once (even if tapped on two
    devices) and posts one feed moment; **That's not my person → Remove** returns A to solo float with a new
    code, and B's phone lands on the calm "back ashore" screen with its local data cleared.
13. `usePairing().state` reads `no-raft`, `solo-float`, `awaiting-confirm` and `paired` at the right moments on
    both phones, and nothing is disabled for either member while it reads `awaiting-confirm`.
14. Crates: on journey day 0 no crate is spotlighted; on day N the lowest unopened ready crate is; after opening
    it the card reads "That's today's crate"; any crate can be opened early; **Open everything** opens all seven.
15. Opening a crate alone shows no reward; when the second member opens the same crate, on the same or any later
    day, the Raft gains exactly 1 Pearl, once per crate, on both phones.
16. Planks: each of the five latches from its real source, never unsets, shows "whenever" when open, shows no
    remind control on the partner's row, and the nudges plank is laid by **Not now** as well as by allowing.
17. The resend suggestion appears once at 72 hours of solo float, never again after either button, and produces
    no notice or push.
18. Raft key day appears as a banner from journey day 3, **Not now** removes it for good, saving the key lays the
    plank and shows the charm, and the charms click together when both members have one.
19. No screen in this kit shows more than one concept sentence, and Shells, Pearls and Bond are each explained
    exactly once per member.
20. **Two-phone scenario.** Phone 1 (iOS, installed): start a Raft "The Kelp Knot", pack a note and a first
    answer, share the invite. Phone 2 (Android): open the link in the browser, install, open the app, see the
    code prefilled, confirm the peek, set up, join. Phone 2 opens the basket and answers; both clams open on
    Phone 2. Phone 2 presses the Paw Hold. Phone 1 shows the confirm sheet without a reload, taps yes, presses
    the Paw Hold: both phones show the Pearl, the feed shows "We tied the Raft" and "We opened our first
    question", both wallets show their starter Shells plus the first-answer Shells, the Raft purse shows 5
    pairing Pearls plus 1 each for the question pair, the Paw Hold and (from `meta-rhythm`) the both-in day, so
    8 when everything happened on one local day, and both home screens show the crates card and a planks card
    with the same ten planks.

---

## 11. Build notes

**Size:** L, about 2,700 lines including tests.

**Suggested files** (`src/kits/meta-onboarding/`):

| File | Lines | Contents |
|---|---|---|
| `index.ts` | 40 | Public exports only |
| `ports.ts` | 140 | `IdentityPort`, docs, prefs, clock, clipboard, share; the only file that touches `@/core/sdk` |
| `slots.ts` | 40 | `registerOnboardingSlots`, `useSlots` |
| `tideCode.ts` | 90 | Pure; no DOM, no imports (the Worker imports this file) |
| `platform.ts` | 110 | `detectPlatform`, `isStandalone`, `captureInstallPrompt`, `useInstallState` |
| `gate.ts`, `OnboardingGate.tsx` | 120 | `resolveGate` and the wrapper |
| `pairing.ts` | 220 | `usePairing`, state derivation, share, peek, join, confirm, decline, solo switch |
| `journey.ts` | 200 | `journeyDay`, spotlight, `useJourney`, plank derivation and latching |
| `basket.ts` | 180 | `useBasket`, `useFirstQuestion` |
| `concepts.ts` | 50 | `useConceptIntro`, `ConceptLine` |
| `OnboardingHost.tsx` | 150 | Section 4.12 |
| `screens/InstallCoach.tsx` | 220 | S1 with the three SVG vignettes |
| `screens/WelcomeFlow.tsx` | 90 | Sub-router for `/welcome/*` |
| `screens/Hello.tsx`, `You.tsx`, `OtterStep.tsx`, `RaftName.tsx` | 260 | S2 to S5 |
| `screens/Invite.tsx` | 170 | S6, QR card |
| `screens/BasketPack.tsx`, `BasketOpen.tsx` | 220 | S7 and the open beat |
| `screens/JoinScreen.tsx`, `CodeInput.tsx` | 200 | S8 |
| `screens/Aboard.tsx`, `FirstQuestion.tsx` | 190 | S9, S14 |
| `screens/ConfirmSheet.tsx`, `Adrift.tsx`, `RaftKeyDay.tsx`, `Crates.tsx` | 300 | S10 to S13, crate sheet |
| `home/InviteChip.tsx`, `CratesCard.tsx`, `PlanksCard.tsx`, `homeCards.ts` | 260 | Home pieces, `useOnboardingHomeCards`, `OnboardingHomeSlot` |
| `art/PresetOtter.tsx`, `art/pieces.tsx` | 180 | Fallback otter, crate, plank, basket, rope, lantern SVGs |
| `content/*.ts`, `strings.ts` | 260 | Sections 6.1 to 6.8 |
| `__tests__/*` | 450 | Below |

Home card ids and priorities for `useOnboardingHomeCards()`: `meta-onboarding.crates` (priority 80),
`meta-onboarding.key-banner` (60, only when crates are hidden), `meta-onboarding.planks` (40). `InviteChip` is
not a card; it belongs in home's header.

**Pure-logic units that need unit tests:**

- `tideCode.ts`: alphabet, rejection sampling and uniformity, normalise, format, spell, extract (12 cases
  including lower case, hyphen, line breaks, a URL with other query parameters, two candidates, none).
- `detectPlatform`: a table of at least 14 real user-agent strings covering every result.
- `resolveGate`: every rule in 4.2 plus the `?c=` carry-through and the joining exception.
- `journeyDay` and spotlight: day 0, day N, late joiner on day 5, across the 04:00 rollover, two time zones,
  `todayDone`, all opened, `openAll`.
- Pair-state derivation from `RaftInfo` (all four states, plus a confirm that names a since-removed member).
- Plank derivation including the two automatic cases and the "hide a pair that is automatic for both" rule.
- Basket and first-question state machine: draft → tucked → changed → opened; change after open fails; choose
  race; reveal rule.
- `FakeIdentityServer` implementing section 4.4, with the join-race suite from acceptance item 11 exported as
  `identityContractSuite(makeServer)` so the platform owner can run the same cases against the Worker.
- `copy.lint.test.ts` over `strings.ts` (and notice strings with `{ nudge: true }`).
- A scripted two-client test (two fake sessions over one fake server and one in-memory document store) that
  walks acceptance item 20 without a browser.

**Requests to other owners** (this file cannot change theirs):

| To | Request |
|---|---|
| Platform core (identity) | The operations and semantics in 4.4, including `attemptId` idempotency, serialised join, purge on remove, the "member removed" signal, per-IP attempt limit, 7-day memory of dead codes, each member's time zone, and `raftKey.reveal` / `markSaved` with `raftKeySavedAt` readable by both members. Import `tideCode.ts` rather than re-implementing the alphabet. |
| Platform core (shell) | Call `captureInstallPrompt()` in `main.tsx`; wrap routes in `OnboardingGate`; mount `OnboardingHost`; call `registerOnboardingSlots`; serve `/join` and `/install` from the SPA fallback. |
| `meta-economy` | Config entries `milestone.starter`, `milestone.paired`, `milestone.raft-built` with the suggested values in section 7. `pair.crate` exists already. |
| `meta-hub` / `meta-home` | A way for a kit without a manifest to supply home cards (for example `registerHomeCards(provider)` on `@/core/registry`), and a header slot for `InviteChip`. Until then the shell renders `OnboardingHomeSlot` at the top of home. Also: bump the member stat `meta-home.touch.sent` in `sendTouch`. |
| `meta-push` | Nothing new; the shell passes `usePush().state` and `PushExplainerSheet` through the slot. |
| `meta-settings` | Link to `/welcome/invite`, `/welcome/crates`, `/welcome/raft-key`, `/install`; call the identity `raftKey.markSaved()` from its own recovery panel so the plank latches from either place. |
| `meta-seasons` | Read `meta-onboarding.journey/raft.pairedAt` for Raft Day. |
| pet | Define `OtterDraft` so the creator's value can be written to identity as the otter look; add six starter items with the ids in 6.5 and one wearable `meta.charm.raft-key`. |
| Overview maintainer | Note the additions in 3.2 and the new `JoinFailure` member `'slow-down'` in overview section 6.8. |

**Risks:**

- *Platform shape unknown.* `docs/PLATFORM.md` did not exist when this was written. Everything platform-facing
  is behind `ports.ts`; the builder should write that file first and expect to rename things.
- *Private-document reveal.* This spec assumes an author can turn their private document into a shared one. If
  the SDK cannot, write the tucked copy as a new shared document and delete the private draft.
- *Basket before confirm.* A wrong recipient who has the code can read the basket before A declines. Accepted for
  v1 in exchange for B's first minute working while A is offline; the invite and basket screens say so plainly.
- *iOS clipboard.* The **Paste** button shows the system paste bubble and can be refused; typing six characters
  must stay comfortable.
- *`beforeinstallprompt` timing.* It can fire before React mounts; hence `captureInstallPrompt()` in `main.tsx`.
- *Time zones.* `journeyDay` differs by one between partners near a rollover. This is intended and only affects
  which crate is spotlighted.
- *Purge on remove* depends on the server knowing each document's author. If it cannot, this kit's own cleanup
  in 4.6 still restores its documents, but other features' documents by the removed member would remain.

**v1 (must ship):** install coach for all seven platform results with skip and honest note; gate; both flows;
tide code with QR, share, copy, paste, regenerate and expiry; solo-to-join switch; confirm and decline; solo
float with invite chip and the single resend suggestion; welcome basket (note, gift, first answer) and late
basket; first question; arrival beats with the embedded Paw Hold; seven crates with spotlight, early open,
open everything and the pair Pearl; planks with latching and the built milestone; Raft key day when the
identity service offers a key; one-concept explainers; preset otters when the creator slot is absent; all tests
listed above.

**Later:**

- A per-invite manifest `start_url` so the first standalone launch on iOS already knows the code (needs device
  testing first).
- Android manifest shortcuts and a share target for incoming codes.
- A replayable tour ("show me around again") built from the crate sheets.
- In-app QR scanning with a camera viewfinder.
- The basket reused as a "care basket" either partner can pack before a trip or a hard week.
- A return basket from B to A on day one.
- A richer install preview with real screens once the Cove art exists.
- Carrying Shells across the solo-to-join switch.
