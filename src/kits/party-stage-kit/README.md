# Stage Kit (`party-stage-kit`)

The Sandbar's shared stage: the frame of a party session, the prompt, the ways to answer, the sealed bubble and the
reveal, and what comes after. **Presentational only**: props in, callbacks out. It stores nothing, sends nothing
and grants nothing. Import from `@/kits/party-stage-kit`, never from a file inside it.

## Quick start

This is `dev/example.tsx`, which the tests type-check and render.

```tsx
import {
  bubbleState, ChoiceRow, derivePartnerState, popDelay, PromptCard, RevealStage, SealButton, SealedBubble, SessionShell, WaitingPanel,
} from '@/kits/party-stage-kit';

// answering
<SessionShell
  title="Would you rather" step={0} steps={5} me={me} partner={partner} onExit={onExit}
  partnerState={derivePartnerState({ online, inThisGame: online, sealed: !!theirs })}
  footer={<SealButton ready={!!pick} sealed={!!mine} onSeal={() => { if (pick) onSeal(pick); }} />}
>
  <PromptCard text="A picnic in fog or a museum with the lights off?" depth={1} />
  <ChoiceRow options={OPTIONS} value={mine?.answer ?? pick} onPick={setPick} disabled={!!mine} />
  <SealedBubble state={bubbleState(!!mine, !!theirs)} who={partner} />
  {mine ? <WaitingPanel headline="Sealed. It pops when you're both in." actions={twoOrMoreThingsToDo} /> : null}
</SessionShell>

// both in
<RevealStage
  key={`${mine.at}:${theirs.at}`}                                   // a new reveal needs a new key
  me={me} partner={partner}
  left={<p>{label(mine.answer)}</p>} right={<p>{label(theirs.answer)}</p>}
  answers={{ me: label(mine.answer), partner: label(theirs.answer) }} // what a screen reader hears
  verdict={mine.answer === theirs.answer ? 'twin' : 'split'}
  delayMs={popDelay(Math.max(mine.at, theirs.at), now())}             // server times: both phones pop together
  onDone={next}
/>
```

Where the props come from in a real game:

| Prop | Source |
|---|---|
| `SessionShell.partnerState`, `party-play-kit` session | that kit's `usePartnerState(session.id, step).state`; call its `touch()` on every tap |
| `SessionShell.partnerState`, any other game | `derivePartnerState({ online, inThisGame, typing, sealed })`. `inThisGame` is true when `presence.at` is your module's link **or any page below it**: a plain `===` reads "away" on every session page. Take `typing` from your own channel |
| `SealedBubble.state` / `count` | `bubbleState(iSealed, partnerSealed)` / how many sessions are ready for me |
| `RevealStage.delayMs` | `popDelay(max(mySealedAt, partnerSealedAt), now())` with `now` from `@/core/sdk` |
| `RevealStage.instant` | `true` when this reveal was already watched (history, reload) |
| `SummaryCard.rewards` | what the reward call returned; the card only displays it |

## Data shapes

```ts
type Who = { id: string; name: string; color: string; otter?: OtterLook };  // a platform Member fits as it is
type PartnerState = 'away' | 'here' | 'thinking' | 'sealed';
type BubbleState = 'empty' | 'mine' | 'theirs' | 'both';
type Verdict = 'twin' | 'split' | 'discovery' | 'none';
type BookPage = { text: string; by?: Who; highlights?: { word: string; by: Who }[] };
```

Every component's props are exported as `<Name>Props`. The kit has no collections, private documents or settings.

## Components

| Component | Props (`?` = optional) | Notes |
|---|---|---|
| `SessionShell` | `title, me, partner, onExit, children, step?, steps?, partnerState?, menu?, footer?` | Fills its parent, on top of `Screen`. `step` is 0-based. Dots up to 12 steps, then `n / N` and a bar. Tap the partner's otter to read its state. |
| `PartnerOtter` | `who, mood?, size?, silent?, reducedMotion?` | `idle curious delighted smug sleepy`; 24 to 96 px, default 40. A reaction never takes more room than the otter itself. |
| `PromptCard` | `text, eyebrow?, depth?, from?, note?, size?, actions?` | Text steps down with length. Empty `text` is the loading state. Pass `from` only after the reveal. |
| `DepthBadge` | `depth` | 1 to 4: Splash, Wade, Swim, Dive. |
| `FilterChips<T>` | `options, value, onChange, single?, label?` | Always arrays. `single` allows none or one. |
| `ChoiceRow<T>` | `options, onPick, value?, layout?, disabled?, label?, allowOther?` | `two` / `four` / `stack`. Seal `other \|\| value`: a non-empty other answer is the choice. |
| `PredictRow<T>` | `label, options, onPick, value?` | A guess about your partner. Up to 6 options. |
| `BecauseInput` | `value, onChange, max?, placeholder?, label?` | One line, 80 code points, never required. |
| `SealButton` | `ready, sealed, onSeal, onUnseal?, labels?` | One `onSeal` per press; ignores presses for 600 ms after one. |
| `SealedBubble` | `state, who?, count?, onOpen?, size?, label?` | A button only in `theirs` and `both`. |
| `RevealStage` | `left, right, me, partner, verdict?, caption?, onDone?, reducedMotion?, answers?, delayMs?, effect?, layout?, instant?` | See below. |
| `FollowUp` | `text, onTellMeLater?, onTalking?, laterDone?` | One nudge, no timer. |
| `StampTray` | `onStamp, given?, disabled?` | `funniest sweetest unhinged`, one per round. |
| `HostLine` | `text` | Barnacle, the house otter. |
| `WaitingPanel` | `headline, actions` | Give at least two actions. |
| `PassThePhone` | `to, onReady, hint?` | Opaque. Deaf for 400 ms, Escape does nothing. |
| `TalkingOverlay` | `onResume, title?` | Measures and rewards nothing. Never leaves by itself. |
| `SummaryCard` | `title, lines, primary, secondary?, splits?, people?, rewards?, children?` | `people` adds column headers for `splits`. |
| `ReadAloudBook` | `title, pages, onClose, onSave?, saved?, startPage?` | Cover, pages, end. Swipe, side taps, arrows, keys. |
| `KeepsakeTile` | `kind, title, onOpen, subtitle?, preview?, isNew?` | Kinds: `doodle book reading collage ending title glyph discovery night card`; anything else gets a shell. |
| `Meter` | `value, of, label, stars?` | A real progress bar with `aria-valuemax = of`. |
| `CountdownRing` | `ms, total, calm?, size?` | You own the clock. `calm` shows no number. |
| `StageGallery` | none | Lazy; wrap it in `<Suspense>`. |

`PassThePhone`, `TalkingOverlay` and `ReadAloudBook` are full-screen: render them while they are open, unmount them
to close. A sheet, dialog or toast you open from one appears on top of it. Escape and the phone's back gesture call
`onResume` / `onClose` on the talking layer and the book, and do nothing on `PassThePhone`: the first answer stays covered.

`label` on `ChoiceRow` and `FilterChips` is the group's name for a screen reader ("Pick one" and "Filters" by default).
Pass the question itself, above all when a screen has two groups.

### `RevealStage`

- Both answers appear from one state change. Before the pop they are not in the document at all.
- `onDone` fires once: 1200 ms after the pop, or 300 ms with reduced motion. Never with `instant`.
- The delay is counted from the render that worked it out. Two phones pop together when both hear of the second seal
  within 1.2 s of it. A phone that hears later than that shows the reveal 0.9 s after it finds out.
- A tap brings the pop forward on that phone only. A hidden tab waits until it is visible.
- Later changes to `left`, `right`, `verdict` or `caption` update in place. To replay, change `key`.
- `answers` is what a screen reader hears; `null` means skipped. Without it the kit reads the text it can find in
  `left` and `right`, but it cannot see inside your own components.
- `reducedMotion` overrides the device in both directions, otters included.

## Helpers

```ts
bubbleState(mine: boolean, theirs: boolean): BubbleState
derivePartnerState({ online, inThisGame, typing?, sealed? }): PartnerState
popDelay(revealAt: number, now: number): number          // the same instant on both phones, else 900
clampNote(text: string, max: number): string             // one line, at most max code points
segmentHighlights(text, highlights): { text: string; by?: Who }[]
revealAnnouncement(input, labels?): string
pageAnnouncement(page, index, total, labels?): string
countdownAnnouncement(prevMs, ms, labels?): string | null
nodeText(node: ReactNode): string
partySfx.seal() | pop() | twin() | discovery() | stamp() | pageTurn()
<StageLabelsProvider value={{ seal: 'Lock it in' }}>…</StageLabelsProvider>   // deep-merged over DEFAULT_LABELS
```

The components already play their own sounds; call `partySfx` only for a moment of your own.

## Do and don't

- **Do** give someone who is waiting something to do. **Don't** say what the partner has not done: no prop or label
  can, and in development a caption, headline or line with a shaming phrase logs a warning.
- **Do** treat `discovery` as a find. **Don't** pair it with a sad sound or a cross.
- **Do** use `layout="stack"` for answers over about 40 characters.
- **Don't** reward talk time, depth or skipping, and don't put a clock on `TalkingOverlay`.

## Where this differs from the spec

- **Ink on the initial disc** is whichever of dark or white has more contrast, not "dark above 0.55 luminance". With
  the spec's rule a coral disc would carry white text below AA.
- **`SealedBubble` at `sm`** leaves the otter out: 40% of 44 px is 18 px, under the smallest otter size (24 px).
- **`PartnerOtter`** also drops to the next tier when the pet kit's avatar draws nothing, not only when it throws.
- **`Meter`** draws its own bar, because `ProgressBar` reports percentages and the spec wants `value` of `of`.
- **Unavailable buttons that hold focus** (the unready seal, the pass button's first 400 ms, the book's arrows at
  either end) use `aria-disabled`, not `disabled`, so focus stays where it was.
- **Very large text** (a screen under 16 rem wide: about 150% at 360 px): `ChoiceRow`, `RevealStage` and
  `StampTray` always stack and the title gets its own wrapping row under the header, instead of columns of broken words
  and a one-letter title. The gallery's "Long words" section and the scenario check this at 100% and 200%.
- **With reduced motion** the pet kit's reaction is heard but not drawn. The mood badge still shows.
- **Two labels** were added to the spec's list: `choices` and `filters`.
- **`pageAnnouncement`** credits only words that are really marked on the page.
- **Pasted line breaks** are turned into spaces before the browser can drop them and glue the words together.
- **Sounds:** no substitutions; every `sfx` name in the spec exists. Later notes use the platform's `delay` option
  instead of timers.

## Working on the kit

- Gallery: `http://127.0.0.1:5173/src/kits/party-stage-kit/dev/demo.html`. It works signed out. Add
  `?only=reveal,after`, `&theme=dark` or `&motion=reduced`.
- `node scripts/check.mjs party-stage-kit` runs the types (with `contract.test-d.ts` holding the published
  signatures) and the tests. `node scripts/play.mjs party-stage-kit` runs the two-phone scenario.
- `Overlay.tsx` borrows the UI kit's `Sheet` for the shared overlay stack (Escape, back gesture, focus) and hides its
  visible parts in CSS. `docs/requests/party-stage-kit--overlay-layer.md` asks for a hook to replace that.
- The gallery's two-phone panel uses one ephemeral channel and forgets everything on reload. Durable sealed answers
  belong to `party-play-kit`.

## Later

Per-game skins; confetti and droplet variants per verdict; landscape and tablet layouts; a three-entry reveal with
Barnacle; read-aloud word highlighting; a drum-roll shared pop on one phone; per-game sound palettes; exporting a
book page or summary as an image.
