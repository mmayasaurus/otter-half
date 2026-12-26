# Seal Kit (`@/kits/us-seal-kit`)

"Hidden until…" for the Together domain: sealed pairs (answer first, then both open), envelopes that open by a rule,
double-blind matching, kind one-tap replies and a shared talk-later list.
Spec: `docs/specs/us/us-seal-kit.md`. Demo: `http://127.0.0.1:5173/src/kits/us-seal-kit/dev/demo.html`
(`?page=pair|states|clams|envelopes|sheet|swipe|talk|live`; "live" needs a signed-in Raft, the rest does not).

Hooks and actions need a signed-in Raft (`useMe()` throws without one). The second partner may still be missing:
everything is sealed "for when they arrive".

## Which one do I need?

| I want… | Use |
|---|---|
| both answer blind, then read each other's | `useSealedPair` + `SealedPairView` |
| a letter that opens on a date, on a mood, after an event, or when I say so | `sealEnvelope`, `useEnvelopes`, `EnvelopeCard`, `OpenEnvelopeSheet` |
| find what we both want without exposing a no | `useBlindMatch` + `SwipeStack` |
| two private rankings, one fair result | `useSealedPair<string[]>` + `overlapRank`, `overlapWinners` |
| let the partner answer something vulnerable kindly | `ResponseTray` |
| park a topic for a real conversation | `SaveForLaterButton`, `TalkLaterSheet` |

**You pass the collection** (`<your-module-id>.<name>`); the kit stores its documents there. Do not put documents of
your own in that collection.

## Sealed pair

```ts
useSealedPair<T>(collection, pairId, opts?: { rule?: PairRule; lapseHours?: number | null }): SealedPair<T>
useSealedPairs<T>(collection, opts?): { pairId; state: PairState<T> }[]   // pairs with a sealed part, newest pairId first
usePrivateDraft<T>(collection, key): { draft: T | undefined; save(body); clear() }
```

- `rule`: `{ type: 'both-in' }` (default) or `{ type: 'at', when }`. `lapseHours` (default 72): a lone answer becomes a
  letter the partner may read after that time; `null` never lapses. The first sealed part fixes these terms.
- `pairId`, `deckId`, draft keys: letters, digits, `_` and `-`, starting with a letter or digit. A dot throws
  `SealError('bad-id')`.

| `SealedPair` | |
|---|---|
| `state.status` | `'empty' \| 'mine-only' \| 'theirs-only' \| 'both' \| 'revealed'` |
| `state.mine` | `body, sealedAt, teaser?, pending, openToPartner: false \| via, locked, lapsesAt?, removed?` |
| `state.theirs` | `exists, teaser?, removed?`; `body, via, sealedAt` **only once I may read it** |
| `state.waiting` | why theirs is still closed: `'partner' \| 'rule' \| 'sync'` |
| `state.pairId` | which pair this is |
| `state.draft, opensAt, revealedAt, seenAt, ready` | wait for `ready` before drawing an empty composer |
| `saveDraft(body)`, `clearDraft()` | private, saved 600 ms after the last change, on all my phones |
| `seal(body, { teaser? })` | works offline |
| `editBeforeReveal(body, { teaser? })`, `unsend()` | need a connection; reject with `already-open` when the partner was faster |
| `sendMineNow()`, `removeMine()`, `markSeen()` | |

```tsx
const pair = useSealedPair<{ text: string }>('us-tide-question.answers', dayKey);
<TextArea label="Your answer" value={text} onChange={(v) => { setText(v); pair.saveDraft({ text: v }); }} />
<TeaserField value={teaser} onChange={setTeaser} />
<Button onClick={() => pair.seal({ text }, { teaser }).catch((e) => toast(sealErrorMessage(e)))}>Seal it</Button>
<SealedPairView state={pair.state} actions={pair} onEdit={openComposer}
  renderBody={(b, by) => <p>{b.text}</p>} onRevealed={() => celebrate('stars')} />

// The together moment belongs to "both parts are in", not to the ceremony:
const bothIn = !pair.state.waiting && (pair.state.status === 'both' || pair.state.status === 'revealed');
useEffect(() => { if (bothIn) moment('question.pair', { about: ref }); }, [bothIn]);
```

`SealedPairView { state; renderBody(body, by); actions?; onEdit?; onWave?; onRevealed?; allowSendNow? = true; quiet?;
openAfterMs?; labels?: { waiting?; sendNow?; open? } }`. It shows each button only when it is possible and confirms the two that
cannot be undone. `onRevealed` fires once per ceremony, also when the screen is left half-way; it does not fire for a
lone letter or on later visits. Without `actions` it is read-only. `quiet`: calm wording, no idle motion, no sound.

- `openAfterMs`: starts the ceremony by itself that long after the pair becomes openable, exactly like a tap. For the moment
  after someone seals the second part: `openAfterMs={justSealed ? 400 : undefined}`. Once per mount; a tap or leaving
  cancels it; never while a part is in transit, offline or in the background.
- A different `state.pairId` starts the view afresh, so it needs no `key`.
- If I deleted mine and the partner answers after that, their answer is offered to me as a letter ("Read it").

`Clam { color; state: 'dim' | 'sealed' | 'ajar' | 'open'; teaser?; size? = 120; label }` for list rows (`size={28}`);
the teaser tag shows from 72 px. Pass `label=""` when text beside it says the same.

## Envelopes

```ts
sealEnvelope<T>(collection, { to?, label, rule, body, strength?, announce?, hideUntilOpenable?, meta? }): Promise<string>
useEnvelopes<T>(collection, { box: 'inbox' | 'sent' | 'opened' }?): Envelope<T>[]
useEnvelope<T>(collection, id): Envelope<T> | undefined
openEnvelope(collection, id, { tellSender? }?): Promise<{ told: boolean }>     tellSenderNow(collection, id)
editEnvelope(collection, id, { label?, body?, rule?, meta? })                  releaseEnvelope(collection, id)
unsendEnvelope(collection, id): Promise<'removed-unopened' | 'removed-after-open'>
markDone(ref)   useDoneAt(ref)   useCanOpen(e)   canOpen(e, now, today, doneAt?)   describeRule(rule, ctx)
```

| Rule | Opens |
|---|---|
| `{ type: 'at', when }` | at that server time |
| `{ type: 'on-day', day: 'YYYY-MM-DD' }` | from that day on the reader's phone |
| `{ type: 'reader-choice', label }` | whenever the reader decides. Write the label to follow "Open when…" |
| `{ type: 'after', ref }` | once anyone calls `markDone(ref)`; the open sheet also asks the reader "Did it happen?" |
| `{ type: 'author' }` | when the author calls `releaseEnvelope`. Always `strict` |

```tsx
const inbox = useEnvelopes<{ text: string }>('us-bottles.notes', { box: 'inbox' });
{inbox.map((e) => <EnvelopeCard key={e.id} envelope={e} look="bottle" onOpen={() => setOpening(e.id)} />)}
<OpenEnvelopeSheet collection="us-bottles.notes" envelope={inbox.find((e) => e.id === opening)} look="bottle"
  open={opening !== null} onClose={() => setOpening(null)} renderBody={(b) => <p>{b.text}</p>}
  onOpened={({ told }) => { if (told) moment('bottle.opened', { about: ref }); }} />
```

`EnvelopeCard { envelope; look: 'bottle' | 'letter' | 'capsule'; size?: 'card' | 'row'; onOpen(); onPress?() }`:
`onOpen` for openable and opened ones, `onPress` while sealed. The sheet remembers the envelope it was opened with, so
it does not matter that an opened one leaves the inbox list. Labels and rules take up to two lines in a row and three in a
card. For a grid that turns into one column in large type use `grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))]`.

**Whose clock?** Letters, timed pairs and lapses are judged by `gateNow()` (`gate-clock.ts`): one server time, counted on
with the phone's monotonic clock. Moving the phone's clock while the app is open opens nothing early. After sleep the reading
may be behind for a moment, never ahead, until the server answers. Out of range the phone's own time counts, so that a
letter which is due opens on a train; someone who goes offline and then moves the clock can therefore open early. That is
the courtesy promise below, not a lock. A feature that calls `canOpen(e, now(), today)` itself uses the SDK's clock and does
not get this; prefer `useCanOpen` or `envelope.state`.

## Blind match

```ts
useBlindMatch(collection, deckId, optionIds, { shareDone? }?): BlindMatch
// { ready, vote(id, v), unvote(id), myVotes, queue, mineLeft, matches, matchedAt, newMatches, ackMatches(ids?), done, resetMine(),
//   partnerDone?, bothDone? }                                              the last two only with shareDone
overlapRank(a, b): OverlapEntry[]      overlapWinners(ranked): string[]
```

```tsx
const bm = useBlindMatch('us-dates.votes', 'main', cards.map((c) => c.id));
<SwipeStack cards={bm.queue.map(byId)} keyOf={(c) => c.id} describe={(c) => c.title}
  renderCard={(c) => <DateCard card={c} />} onVote={(c, v) => bm.vote(c.id, v)} onUndo={(c) => bm.unvote(c.id)} />
```

A match is recorded for good: taking a yes back later does not remove it. `SwipeStack` works with a list that shrinks
as you vote (like `queue`) and with a fixed one. A `later` card goes to the back and comes round again, also when it is the
only one left; the pile ends (`onEmpty`) when every card has had a yes or a no. Pass `allowLater={false}` to leave that choice
out. After a vote the buttons and keys rest for 300 ms, so a double tap never votes on a card nobody has seen. Always give `describe` (default: the key); it is what a screen reader
hears. The card face fills a 3:4 box, which grows when large type needs it, so let `renderCard` use
`h-full` and no fixed heights. An option id the kit cannot store throws `SealError('bad-id')` with its name.

## Replies and talk later

```tsx
<ResponseTray target={ref} by={partner?.id} askMore={prompt.askMore} quiet={isHard} />
<SaveForLaterButton target={ref} text={prompt.text} />            // where?: 'in-person' | 'raft-check'; compact?
<TalkLaterSheet open={open} onClose={close} where="in-person" />
```

`saveForLater(target, text, where)`, `useTalkLater(where?, { includeDone? })`, `markTalked(id, done?)`,
`moveTalkLater(id, where)`, `removeTalkLater(id)`. A topic both of you save at the same moment shows once; ticking, moving or
removing it clears the copy too. The tray renders nothing when `by` is me.

## Errors

Actions reject with `SealError` (`code`: `offline`, `already-open`, `nothing-sealed`, `removed`, `not-open-yet`,
`not-yours`, `too-big`, `bad-rule`, `bad-id`, `busy`). `sealErrorMessage(e)` is a friendly line for any error; toast it.
After a refused `editBeforeReveal` the new words are kept as the private draft.

## Data

| Collection | Ids | Notes |
|---|---|---|
| yours, pairs | `<pairId>.p.<member>` part · `<pairId>.g` gate · `<pairId>.s.<member>` slip | the slip (draft, seen stamp) is private |
| yours, envelopes | `<id>` · `<id>.p` unreleased strict · `<id>.o` quiet open stamp | the last two are private |
| yours, votes | see `ids.ts` (`yesId`, `privateVotesId`, `latchId`) | noes, laters and acknowledgements are private |
| `us-seal-kit.talkLater`, `us-seal-kit.done` | random · hash of the ref | shared |
| setting `us-seal-kit.replied` | | mine; newest 150 replies |

**Two strengths.** *Courtesy* (pairs, and envelopes with any rule but `author`): the body does sync to the partner's
phone; the kit just never hands it to the UI early. That is a promise, not a security boundary. *Strict* (drafts,
unreleased `author` envelopes, noes, quiet open stamps): private documents that never leave the author's phones.

## Do and don't

- Do take the partner's words only from `state.theirs.body` and `envelope.body`. Never read the collection yourself.
- Do fire the together moment when both parts are in (example above), with the key `<collection>:<pairId>` or an `about`
  ref per pair. Not from `onRevealed`: someone who already read the other part as a letter never gets a ceremony.
  `onRevealed` is for screen effects. The kit grants, notifies and posts nothing.
- Don't mention a teaser, label or answer in a notification or feed line, or announce a quiet open (`told === false`).
- Don't pass a sealed body as the `text` of `saveForLater`.
- Don't change `pairId` rules between releases: they are the storage key.

## Differences from the spec

1. **Knowing that the cache is current.** The spec reloads with `db.load`, which asks the server only once. The kit uses
   `db.refresh`: once per collection and connection (`sync-logic.ts`), and again before every retry of a refused edit or
   unsend. No reload after my part is confirmed: the server's changes and acknowledgements arrive in order on one socket.
2. `status` is also `revealed` after the partner deleted theirs (`theirs.removed`), so my own words stay on screen.
3. `slip.draft` is stored as a one-element list, because a merge would otherwise mix the fields of two drafts.
4. `editEnvelope` replaces the whole document (compare-and-set) instead of merging, for the same reason.
5. `unsendEnvelope` on an unannounced strict envelope deletes it without leaving a tombstone the partner could notice.
6. The tray picks its lines with a small local generator rather than `rng` from `@/core/gamekit`.
7. The otters are 46 px, not 28, and move down behind the rim once a clam is open. Clock times follow the phone's own style ("7:30 PM" or "19:30").
8. `SwipeStack` calls `onVote` at once and `onEmpty` when the last card has left (220 ms), unless that vote is undone first.
9. Time rules use the kit's own clock guard instead of `now()` alone (see "Whose clock?"), with one `GET /api/time` per app
   start and after each jump or sleep. `docs/requests/us-seal-kit--clock-jump.md` asks the SDK to take this over.

## Tests

`node scripts/check.mjs us-seal-kit` (rules, races in both server orders, components) and
`node scripts/play.mjs us-seal-kit` (two phones on the live playground).
