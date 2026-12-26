# Prompt Kit (`us-prompt-kit`)

The deck of cards behind every question Otter Half asks a couple: 1,024 original prompts, the consent rules that decide
which may come up, a dealer that gives both phones the same card, and the components to ask, answer and compare.
Import only from `@/kits/us-prompt-kit`. Demo: `/src/kits/us-prompt-kit/dev/demo.html` (add `?theme=dark`,
`?part=Answers`, `?text=200` for doubled text, or `?bench=main` when signed in on two phones). Spec: `docs/specs/us/us-prompt-kit.md`.

## Quick start

One card a day, the same on both phones, with swap, hold and "not for us":

```tsx
import { AnswerInput, DealNotice, PromptCard, useDeal, type AnswerValue } from '@/kits/us-prompt-kit';

// `raftDay` is the couple's shared day. Not dailySeed(): that follows each phone's own local day.
const deal = useDeal({ scope: 'us-tide-question', day: raftDay }, { seed: `${spaceId}:${raftDay}`, kind: 'daily', maxDepth: 3 });
const [draft, setDraft] = useState<AnswerValue>();
const card = deal.cards[0];
if (!card) return <DealNotice deal={deal} onTopics={openSettings} />;
return (
  <>
    <PromptCard prompt={card} onSwap={() => deal.swap(0)} onRetire={() => deal.retire(0)} onUnveil={() => deal.unveil(0)} />
    <AnswerInput prompt={card.prompt} echo={card.source === 'echo'} value={draft} onChange={setDraft} />
  </>
);
// when my answer is sealed:  deal.hold(0)      if I take it back before the reveal:  deal.release(0)
// my sealed answer is for another card (rare):  !deal.isCurrent(0, mySealed.promptId)  -> keep the words as a draft
```

A session on two phones: one phone passes options, the other passes `null` and reads.

```tsx
const pact = useDivePact(slotOf(ref), 'two-phones');
const deal = useDeal(ref, isHost ? { seed: sessionId, packs: ['deck-low-tide'], maxDepth: 4, minutes: 15, dive: pact.agreed } : null);
// "Let's surface": deal.surfaceFrom(i) makes every later deep card light
```

Alone and unsynced:

```ts
await prepare(['deck-mischief']);
const next = dealOne({ seed: `${me.id}:${n}`, packs: ['deck-mischief'], maxDepth: 2, exclude: seenThisVisit });
```

## API

**Constants** `DEPTHS`, `FORMS_V1`, `TOPICS`; `renderText(text, { me, partner, memory? })`; `suggestTopics(text): TopicTag[]`.

**Content**

| Export | What it does |
|---|---|
| `listPacks(kind?): Pack[]` | Pack metadata, no loading needed |
| `listPrompts(packId): readonly Prompt[]` | Every card of a pack; `[]` until its content is loaded. Filter with `allowedForMe` |
| `prepare(what): Promise<void>` | Loads content chunks and the kit's collections. `what`: a kind, kinds, or pack ids. Rejects when a chunk cannot be fetched |
| `useReady(what): boolean` | The same as a hook; retries when back online |
| `getPrompt(id)`, `loadPrompt(id)` | A prompt by id: from what is loaded / loading its chunk first. The partner's unused written question is always `undefined` |
| `packAvailability(pack): { open, reason?, playable }` | Needs `prepare`; `playable` ignores the seen log |
| `isHeavy(prompt): boolean` | Depth 3-4: no rewards, feed lines, keepsakes |

**Consent**

| Export | What it does |
|---|---|
| `useDepthDial(): { mine, setMine, effective }` | `effective` is the shallower of the two dials |
| `useTopicSwitches(): { isOn, mine, setMine, isMuted, muteQuietly }` | `isOn(tag)` = on for both |
| `useDivePact(slot \| null, mode): { mine, setMine, confirmBoth, agreed, clear }` | `slot` from `slotOf(ref)` |
| `allowedForMe(prompt, { cap? }): boolean` | Topics on, none muted by me, not retired, not too deep |

**Dealing**

| Export | What it does |
|---|---|
| `useDeal(ref \| null, options \| null): Deal` | See below |
| `slotOf(ref): string` | `<scope>.<day>[.<n>]`, at most 44 characters of `[A-Za-z0-9._-]` |
| `dealOne(options)`, `dealSession(options)`, `swap(prompt, options)` | Local, synchronous; call `prepare` first |
| `markSeen(id, scope, 'shown' \| 'passed')` | For cards from the local functions. `useDeal` keeps the log itself |
| `retire(id)`, `unretire(id)`, `useRetired(): { id, text }[]` | "Not for us". Written questions are never retired |

`Deal.status`: `loading` (cache and content; `offline: true` when the cards could not be fetched), `idle` (nothing dealt
and no options), `empty` (nothing fits), `ready`. `Deal.swap` returns `swapped`, `held` or `none-left`; toast the reason.
Options may be written inline: they are compared by content.

A dealt card counts as shown at once. For a session that may stop halfway pass `markOnDeal: false` and call
`deal.markShown(i)` when card `i` has really been on screen: cards nobody reached stay fresh, and a written question that did
not come up keeps waiting. The choice is stored with the deal, so the phone that only reads follows it. Either phone may
report a card, as often as it likes. Swapped cards still count as passed.

`mix: { custom: true }` on a session brings one written question into about one session in three, somewhere in the middle.

**Written questions and echoes** `useCustomPrompts(): { mine, theirsWaiting, add, edit, remove }` (`add`, `edit` and
`remove` reject with a plain `Error` when the text is not 8-200 characters, the author has 50 waiting, or the question was
already asked); `pickEcho(answered, today, seed)`.

**Answers** `emptyAnswer`, `isComplete`, `summarize(prompt, answer, names?)` (one line, at most 80 characters),
`compareGuess`. Pass `names` as `{ me: author, partner: the other one }`, or `{partner}` in an option reads "your partner".

**Components** `PromptCard`, `AnswerInput`, `AnswerView`, `AnswerPairView`, `DepthBadge`, `DepthDial`, `TopicSwitches`,
`DivePact`, `PromptComposer`, `PromptSettings`, `DealNotice`. Props are in `ui/*.tsx` and spec section 3.7.
`AnswerPairView` and `AnswerView` write `{partner}` from the right person's point of view.

## Data

Only the kit writes these. All ids and shapes are in `store.ts` and `deals.ts`.

| Collection | Id | Data |
|---|---|---|
| `us-prompt-kit.dials` | member | `{ depth, at }` |
| `us-prompt-kit.switches` | member | `{ on: { [topic]: boolean }, at }` |
| `us-prompt-kit.mutes` | member | `{ tags: { [topic]: true } }`, always `private` |
| `us-prompt-kit.seen` | prompt, or `echo.<prompt>` | `{ at, kind, scope }` |
| `us-prompt-kit.retired` | prompt | `{ at, text }` |
| `us-prompt-kit.custom` | `newId()` | the question, its author, `usedAt`, `usedSlot`, `passedAt`, `deletedAt` |
| `us-prompt-kit.deals.<YYYY-MM>` | `<slot>.b / .s<i>.<n> / .h<i> / .p` + `.<a or b>` | write-once deal, swap and Dive documents and each member's hold, resolved by `resolveDeal`. A hold that is taken back becomes `{ k: 'released', was: [{ promptId, from, to }] }` instead of being deleted |

## Do and don't

- Do store `prompt: card.prompt` beside every answer. Deal shards are working state, not an archive.
- Do pass the same `ref` on both phones, and `null` options on a phone that should only read.
- Do call `hold` when an answer is sealed or sent, otherwise the partner can swap the card away.
- Do pass `onUnveil` wherever a dealt card is shown.
- Don't say who swapped or retired a card, and don't read `us-prompt-kit.*` yourself: a quiet mute stays quiet only
  because nothing tells the two apart.
- Don't show a partner's dial or switch, and don't give rewards or feed lines for `isHeavy` prompts.
- Don't put a `PromptCard` inside another raised card.

## Differences from the spec

- **Sessions from decks without Splash cards** (The Map Room, Weather Report, Roots & Rings, Loose Change) start at Wade.
  By the letter of section 4.7 they would have been empty, because nothing may start above depth 1.
- **`AnswerPairView` takes `quiet`** (no entrance, no sound) for history screens.
- **`madeWith` in the base document** also keeps `forms`, `vars`, `exclude`, `dive` and `markLater`, so either phone can swap by the same
  rules.
- **A written question is never lost to a clash.** When both phones deal one slot while apart and the other deal wins, a
  question that only the losing deal held goes back to waiting.
- **The first week of Splash** is judged by the slot's day, and join days are counted in UTC on every phone, so time zones
  cannot split a deal. The dial shows the notice to someone alone on the Raft too.
- **Taking an answer back** (`release`) keeps the hold's time span on record. Without it, a swap that lost against the hold
  would come back to life and change the question.
- **A session always ends on a closer** while its cards have one left: the arc never spends the last one, nor the last
  room for its topic.
- **A covered (veiled) card**: a card I have answered myself is never covered, nor is an answered card that was retired
  later. Section 4.8 would cover both, with a sentence about switched-off topics that would be untrue. For the same reason
  `card.veiledFor` says why a card is covered (`topic`, `depth` or `retired`), and each has its own sentence.
- **A swap never goes past today's dials**, even if the deal was made when they were deeper.
- **Dive on one phone** lets night fall over the whole screen for a moment (not with reduced motion) and leaves a dark panel
  with a lantern. It does not keep the screen in Night Cove (section 8): themes are set on the page root, which belongs to
  the app shell.
- **Waiting for the server** is capped at 5 seconds before a deal is proposed, so a bad connection cannot block a card.
