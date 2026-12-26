# Play Surface (`word-play-kit`)

Letters, input, round furniture, toasts and the vouch loop for every word game. Shore pebbles and rope, both themes,
swipe and tap, sound and haptics. It renders and collects; it holds no game state.

```tsx
import { LetterKeyboard, TraceGrid, WordToastHost, useWordEntry } from '@/kits/word-play-kit';
```

Demo of everything: <http://127.0.0.1:5173/src/kits/word-play-kit/dev/demo.html>
(`?view=letters|board|rack|pool|line|round|vouch`, `&theme=dark`, `&samples=1` for sample ropes). It works signed out
with two sample people, and live on two phones when signed in. Two-phone scenario: `node scripts/play.mjs word-play-kit`.

## Quick start

A guess board:

```tsx
const { dict } = useDictionary('five');
const entry = useWordEntry(dict, { minLength: 5, maxLength: 5 }, { moduleId: 'word-kelp-code', onAccept: (r) => addGuess(r.word) });
const keyMarks = useMemo(() => mergeKeyMarks(guesses, marks), [guesses, marks]);

<div className="flex h-full flex-col">
  {guesses.map((g, i) => <WordRow key={i} length={5} letters={[...g]} marks={marks[i]} reveal="mount" />)}
  {!solved && <WordRow length={5} letters={[...entry.value]} active shake={entry.shakeKey} />}
  <WordToastHost />
  <LetterKeyboard onKey={entry.type} onBackspace={entry.backspace} onEnter={entry.submit} onClear={entry.clear}
                  keyMarks={keyMarks} enterDisabled={entry.value.length < 5} />
</div>
```

A letter pool:

```tsx
const entry = useWordEntry(dict, { minLength: 3, seen }, { moduleId: 'word-tidepool', praise: true });
<TraceGrid size={5} cells={cells} mode="adjacent" highlights={ropes}
  onCommit={(path) => {
    const r = entry.submitWord(pathLetters(cells, path));
    if (r.ok) { claim(r.word, path); return 'ok'; }
    return r.reason === 'repeat' ? 'repeat' : 'bad';
  }} />
```

A rack:

```tsx
const rack = useRack(letters);
<LetterRack letters={rack.order} picked={rack.picked} onPick={rack.pick} onUnpick={rack.unpick} onShuffle={rack.shuffle}
  onClear={rack.clear} shake={entry.shakeKey}
  onSubmit={() => { const r = entry.submitWord(rack.word); if (r.ok) { add(r.word); rack.clear(); } }} />
```

A lobby: `<VouchInbox />`, `useVouchCount()` for a badge, and

```tsx
const howTo = useHowTo('word-tidepool');           // opens by itself on the first visit
<HowToSheet title="How Tidepool works" steps={STEPS} open={howTo.open} onClose={howTo.hide} legend />
```

## Letters and marks

| Export | Notes |
|---|---|
| `<LetterTile letter size? mark? state? owner? value? onPress? disabled? index? label? />` | `size` sm 32, md 44 (default), lg 56, `fill` = the parent cell. `onPress` makes it a button. Silent: play `wordFx.pick()` yourself. |
| `<WordRow length letters marks? active? shake? size? reveal? onRevealDone? locked? owner? label? />` | 2 to 15 slots, shrinks to fit. `shake`: `true` or a counter. Marks that appear on a mounted row wash in; a row that *mounts* with marks shows them at once unless `reveal="mount"`. |
| `<MarkGlyph mark size? title? />`, `<MarkLegend variant? />`, `<ResultGlyphs rows size? maxRows? owner? caption? />` | Marks without letters. |
| `MARK_RANK`, `strongerMark(a, b)`, `mergeKeyMarks(guesses, marks)` | Keyboard precedence: anchored, adrift, gone. |
| `resultGlyphText(rows)` | `■ ≈ ·`, one line per guess. |
| `tileLabel({ letter, mark, state, ownerName, value })` | "letter A, anchored, placed by Sam, worth 3" |
| `useOwnerStyle(): (memberId) => OwnerStyle`, `ownerStyles(members, meId)`, `<OwnerBadge owner size? />` | Colour, initial and solid or dashed pattern. Never colour alone. |

## Input

| Export | Notes |
|---|---|
| `<LetterKeyboard onKey onEnter onBackspace keyMarks? dimmed? disabledKeys? layout? enterLabel? enterDisabled? onClear? disabled? captureHardware? />` | `layout` defaults to the member's choice. Heights: QWERTY 180 px, A to Z 230 px, plus the safe area. Physical keys go to the last mounted keyboard and are ignored in fields and behind open sheets. Enter submits, unless the player walked to a button with Tab or the arrows and typed nothing since. |
| `useRack(letters, random?)` | `{ order, picked, word, pick, unpick, backspace, clear, shuffle }`. Starts over when the letters change. |
| `<LetterRack letters picked onPick onUnpick onShuffle onSubmit onClear? values? minLength? submitLabel? disabled? shake? />` | Pass `rack.order`, not the puzzle's letters. |
| `<TraceGrid size cells mode onCommit highlights? dimmed? disabled? minCells? onPathChange? pathTone? concealed? confirmLabel? label? preview? />` | `adjacent` or `line`. `onCommit` gets a legal path and returns `'ok' \| 'repeat' \| 'bad'` for the flash. `preview={false}` drops the 52 px strip for small read-only grids. |
| `isAdjacent`, `isLegalPath`, `extendPath`, `linePath`, `snapLine`, `cellAtPoint`, `tapStep`, `pathLetters` | The pure trace rules. |
| `useWordEntry(dict, rules, opts)` | `{ value, ready, type, backspace, clear, setValue, submit, submitWord, shakeKey, last }`. Functions are stable. |
| `typeInto`, `planFeedback` | Its pure cores. |

`useWordEntry` options: `moduleId` (required), `maxLength`, `clearOn: 'ok' | 'always' | 'never'`, `toasts`, `praise`,
`recordFinds`, `messages` (per `FailReason`), `onAccept`, `onReject`.

To show your partner's finger live, send `TraceEcho` messages from `onPathChange` on your own channel (at most 10 a second)
and draw them as a highlight with `tone: 'live'`.

## Round furniture

| Export | Notes |
|---|---|
| `<RoundTimer endsAt onExpire warnAt? calm? onFinish? totalMs? paused? size? label? />` | Server clock. `onExpire` fires once per `endsAt`, never while `calm` or `paused`. With `totalMs` it fills its container's width. |
| `useServerCountdown(endsAt, { paused }?)`, `ROUND_GRACE_MS`, `withinRound(endsAt, at)` | |
| `<FoundWordList items layout sort? emptyText? max? freshWord? onWordPress? />` | `chips` or `columns`. |
| `<WordToastHost placement? />` | One per screen. `inline` takes no height and floats toasts just above the next sibling: put it right before the keyboard or rack. As a last child it sits at the bottom of the nearest positioned parent. `top` is fixed under the header: use it with a `TraceGrid`, where an inline toast would cover the bottom row at 360 px. |
| `useWordToast(): { say(kind, text?, { word, moduleId, silent }?), clear() }` | Kinds: `unknown repeat short rule deep-find nice`. `unknown` with `word` and `moduleId` offers "That's a word!", or "Decide" when your partner already asked; leave out the text and it also says why there is nothing to ask. Without a host, falls back to the platform toast. |
| `<VouchPrompt word moduleId onDone? compact? />`, `<VouchInbox variant? showEmpty? />`, `useVouchCount()` | Verdicts wait 4 seconds for an Undo, and are saved at once when the screen or app is left. If the page dies first, the next `VouchInbox` or `WordToastHost` on this phone finishes the job. The prompt takes a verdict too, when your partner asked first. |
| `<HowToSheet title steps open onClose legend? footer? />`, `useHowTo(moduleId)` | Opens by itself on the first visit, 400 ms in at the earliest and never before my settings are read, so no wrapper is needed for slow starts. A sheet that opened by itself closes again if the news "already seen" arrives late. |
| `useWordPrefs()`, `useCalmMode()`, `<WordPrefsSection />` | Keyboard layout, calm mode, confirm before catching. |
| `wordFx` | `key backspace pick unpick shuffle traceStep accept reject deepFind reveal vouched` |

## Data

| Where | What |
|---|---|
| `word-play-kit.meta/<memberId>` | `{ lastSeenDecisionAt?, traceRounds? }`, plain merges |
| `word-play-kit.demo/<id>` | the demo page only |
| `localStorage` `word-play-kit:verdicts:<memberId>` | verdicts still inside their undo time, `{ [word]: { status, at } }` |
| my settings | `word-play-kit.keyboard`, `.calm`, `.confirmTrace`, `.howto.<moduleId>` |

The lexicon and deep finds belong to `word-kit`; this kit only calls its functions. Notifications, feed posts, Shells,
milestones and the offline queue of vouches and finds are `word-kit`'s too: this kit grants, sends and posts nothing.

## Do and don't

- Do keep `seen` in your own synced state; the kit does not track found words.
- Do return an outcome from `onCommit`; without one the rope just fades.
- Don't play accept or reject sounds yourself: `useWordEntry` already has. The grid plays only the rope's notes.
- Don't put text on a member's colour; use `OwnerBadge`.
- Don't mount two `WordToastHost`s on one screen: both would show the same toast.

## Exported types

Every component's props are exported as `<Component>Props`. Also: `EntryResult`, `FailReason`, `FeedbackPlan`, `FoundItem`,
`HowToStep`, `KeyboardLayout`, `OwnerStyle`, `Rack`, `TileSize`, `TileState`, `ToastKind`, `TraceEcho`, `TraceHighlight`,
`TraceMode`, `TraceOutcome`, `WordEntry`, `WordEntryOptions`, `WordPrefs`, `WordToastApi`.

## Different from the spec

- `WordRow.reveal` also accepts `'mount'`: finished guesses usually mount with their marks and would never wash in.
- `TraceGrid` has an extra `preview` prop.
- `useRack` starts over when the letters change in *content*; a new array with the same letters keeps the picks.
- `FoundWordList` scrolls a fresh chip into view only inside a small scrolling box, never the whole screen.
- A verdict inside its undo time is noted in `localStorage`, although the spec keeps nothing on the device: a page that
  is closing cannot finish a save.
- The vouch sheet lets you decide on the spot when your partner asked first, instead of pointing at the inbox.
- Words over eight letters are printed as plain text in the inbox and the vouch sheet; tiles would be too small to read.
- Done and Undo wake 400 ms after they appear, so a double tap does not press them.
- `traceRounds` stops counting at 12, when the tip is gone for good, to save writes.
- An accepted trace hops faster than 40 ms per stone when the word is long, so the flash stays short.
- Calm mode is stored per member, not per device.
- `wordFx` does not vibrate before the first touch: browsers block it and log an error. Cues that play by themselves
  (a board washing in after a cold deep link) are then silent to the hand.

QWERTY letter keys (about 31 px wide), line-mode cells (34 to 43 px) and, with eight letters, the rack's entry tiles (about
41 px wide, 44 px tall to the touch) are smaller than 44 px by design; the A to Z
layout and the two-tap way of marking a line are the full-size alternatives.

## Later

Drag to reorder the rack; a left-handed layout; large print; a live tail from the last stone to the finger; a magnifier
for line mode; sharing `ResultGlyphs` as a picture.
