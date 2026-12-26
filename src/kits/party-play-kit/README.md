# Play Kit (`party-play-kit`)

The rules engine under every Sandbar game: sessions, sealed answers, reveals, finishing and paying, notices, launch
links, the catalog, keepsakes and Barnacle. It has no UI (only `PartyProviders` is a component). Full rules:
`docs/specs/party/party-play-kit.md`. Exact types with comments: `types.ts`.

```ts
import { PartyProviders, useSession, useSealedStep, finishPlay } from '@/kits/party-play-kit';
```

## The contract every sealed-pair game follows

1. Wrap the App in `<PartyProviders moduleId="party-…">`. At the root, before routing, call `usePartyEntry()`: when it
   is not null the path is `/go/<blob>` and the game starts (or joins) that round. An unknown `mode` means your default
   mode; clamp `rounds` to your own limits.
2. Mount a session at `/s/:sessionId` (that is where `sessionLink` points) and let `cursor` decide the screen.
3. Only the creator deals. `steps` never change afterwards.
4. Call `finishPlay` once per member when their cursor says `done` (or on an early end with at least one revealed
   step). Never call the platform's rewards, notify, activity or stats yourself.
5. Never write copy about the partner not having answered. Show what is ready for *me*.
6. A dealt card that is no longer available seals itself: on `answer` call `seal(null)` at once without rendering it, on
   `reveal` call `markWatched()`. If every step ends that way, finish with tier `none` and show no reward line.
7. To stop early, `seal(null)` the rest of my steps, all at once if you like
   (`Promise.all(rest.map((s) => s.seal(null)))`): the partner can still answer theirs. `finishPlay` with open steps
   closes the round for **both**, and a step only one of them sealed never opens.

## A round, start to finish

```tsx
async function startRound(cards: { id: string; depth?: number; heat?: number }[]) {
  const s = await createSession<object, string>({
    moduleId: 'party-rather', mode: 'dilemmas', pace: 'async', reveal: 'per-step',
    config: {}, steps: cards.map((c) => c.id), quiet: isQuietContent(cards),
  });
  go(sessionLink(s));                                       // go from '@/core/nav'
}

function Round({ id }: { id: string }) {
  const { status, session, cursor } = useSession<object, string>(id);
  if (status === 'missing') return <TakenBack />;
  if (!session || !cursor) return <RoundSkeleton />;
  if (session.status === 'archived') return <TakenBack />;  // withdrawn, or untouched for 30 days
  if (cursor.phase === 'answer') return <Answer key={cursor.step} id={id} step={cursor.step} />;
  if (cursor.phase === 'reveal') return <Reveal key={cursor.step} session={session} step={cursor.step} />;
  if (cursor.phase === 'waiting') return <WhileYouWait session={session} />;
  return <Summary session={session} />;
}

function Answer({ id, step }: { id: string; step: number }) {
  const sealed = useSealedStep<'a' | 'b', 'a' | 'b'>(id, step);   // <answer, prediction>
  const partner = usePartnerState(id, step);                       // away | here | thinking | sealed
  // on every tap:  partner.touch()
  // seal:          await sealed.seal(pick, { prediction: guess, note })
  // skip:          await sealed.seal(null)
}

function Reveal({ session, step }: { session: PartySession<object, string>; step: number }) {
  const s = useSealedStep<'a' | 'b', 'a' | 'b'>(session.id, step);
  if (!s.mine || !s.partner) return null;
  const [r] = comparePairs([s.mine], [s.partner]);                 // a = me, b = partner
  const verdict = r.same ? 'twin' : r.aKnewB === false ? 'discovery' : 'split';
  // <RevealStage verdict caption={barnacle.line(verdict, `${session.seed}:${step}`)} onDone={s.markWatched} />
}

function useFinish(session: PartySession<object, string>, me: string, partner: string | null) {
  const all = useSealedAll<'a' | 'b', 'a' | 'b'>(session.id);
  const pairs = comparePairs(all.mine, all.partner);
  const t = tally(pairs);
  useEffect(() => {
    void finishPlay(session, {
      tier: session.steps.length <= 3 ? 'quick' : 'standard',
      outcome: { kind: 'shared' },
      participants: partner ? [me, partner] : [me],
      stats: { rounds: t.answered, discoveries: pairs.filter((p) => p.aKnewB === false).length },
      summary: { same: t.same, of: t.answered },
      summaryLine: matchLine(t.same, t.answered),
    });
  }, [session.id]);
  return useFinishReceipt(session.id);                             // { shells, pearls, bondXp, capped, returnTo? }
}
```

For `reveal: 'per-session'` the code is the same: answers stay in a private draft until the last one, then everything
is sealed at once, and one `reveal` (step 0) covers the lot. End it with `useSession().markWatched()`.

`dev/bench.tsx` is a complete, running example of all of this with plain buttons.

## API

Plain functions reject with `PartyError('no-provider')` outside a mounted `PartyProviders`. Writes are optimistic and
resolve at once; those marked **server** compare-and-set, and reject `offline` or `too-late`.

### Sessions

| Export | What it does |
|---|---|
| `createSession(init): Promise<PartySession>` | Deals. Rejects `invalid`, `bank-full` (3 open async sessions of mine in this game), `one-phone-off`. With `init.id` it creates or joins (**server**) |
| `ensureHandoffSession(launch, make): Promise<PartySession>` | Both phones call it for a Moonpath stage; one deals, both get the same session (**server**). `make` is never called without a connection: it rejects `offline` at once when the device has no network, otherwise after giving the line 2.5 seconds to open |
| `useSession(id): { status, session?, cursor?, withdraw(), markWatched(steps?) }` | `withdraw` is creator-only and **server** |
| `useModuleSessions(moduleId)` | `{ forMe, mineWaiting, toReveal, resumable, recent, banked, canBank }`; also clears my notice for the game when nothing is left for me |
| `usePartyWaiting()` | `{ total, byModule, sessions }` across all games, for the Sandbar |
| `sessionLink(s): DeepLink` | `/f/<module>/s/<id>` |
| `sessionStatus, revealedStepsOf, cursorOf, bucketsOf, isQuietContent` | The same decisions as pure functions |

### Sealed answers

| Export | What it does |
|---|---|
| `useSealedStep<A, P>(id, step, { as? })` | `{ status, mine?, partner?, partnerSealed, revealed, watched, delivery, canUnseal, seal(), unseal(), markWatched() }` |
| `useSealedAll<A, P>(id, { as? })` | `{ mine, partner, revealedSteps, allRevealed }`, ascending by step |
| `usePartnerState(id, step?)` | `{ state, touch() }`; ephemeral, nothing is stored |

`seal` keeps the first answer; sealing again does nothing. `unseal` (**server** once sealed) works until the partner
has sealed. A skip is `seal(null)` and is never labelled anywhere.

### Scoring and guesses (pure)

`comparePairs(a, b, eq?)`, `tally(results)`, `matchLine(same, of)`, `jsonEqual(x, y)`, `normalizeGuess(s)`,
`closeEnough(guess, answer, alts?)`.

### Finishing

| Export | What it does |
|---|---|
| `finishPlay(target, input): Promise<FinishResult>` | Pays, records and posts, once per target and member. Call it as often as you like, and show the summary without waiting for it |
| `useFinishReceipt(id)` | The same receipt, live; the Pearl appears when the other phone earns it |
| `leaveTo(returnTo)` | Back to Moonpath (replaces the history entry) |
| `rewardDeckComplete({ moduleId, deckId, cycle, deckTitle })` | Only counts a finished deck in the `_party` stats, once per tide (`cycle = deck.cycle - 1`). The Deck Kit pays the 10 Bond XP and posts the line |
| `usePartyStats(moduleId or '_party')` | `{ me, partner, sum, max, best }` |
| `notifyPartner(target, kind, text)` | `turn`, `invite`, or your own words for `waiting` / `reveal`; at most 100 characters |
| `checkCopy(text): string[]` | Phrases that must not appear in notices or the feed |

`target` is a session or just `{ id, moduleId, launch?, quiet? }`, so Match kit and Live kit games finish the same way:

```ts
await finishPlay({ id: match.id, moduleId: 'party-doodle' }, {
  tier: 'standard', outcome: { kind: 'coop', stars: 3, best: streak > previousBest },
  participants: [me.id, partner.id], bests: { streak },
});
```

| Tier | Shells | Bond XP |  | Shared, once a day | Pearls |
|---|---|---|---|---|---|
| `none` / `quick` | 0 / 1 | 0 / 0 |  | first finish by two | 1 |
| `standard` / `long` | 4 / 8 | 2 / 5 |  | co-op with 3 stars or a new best | 1 |

`feed`: `undefined` posts the automatic co-op moments, an object posts your line, `null` posts neither. "tried … for the
first time" is separate and is posted once ever per game, unless the target is quiet or your own line already contains
"for the first time".

Counters are per member. Pass a pair-level number from both phones and read `max`; pass an individual number and read
`sum`.

### Launches, catalog, shelf, Barnacle

| Export | What it does |
|---|---|
| `partyLink(moduleId, opts?)`, `usePartyEntry()`, `usePartyLaunch()` | Quick starts and Moonpath launches. Never build or parse the path yourself |
| `useHandoffResult(playlistId, stepIndex)` | What the stage came to, on both phones |
| `encodeEntry, decodeEntry, handoffSessionId` | The pure parts; `decodeEntry` returns null for anything malformed |
| `PARTY_CATALOG, useAvailableGames(), gameTitle(id)` | 17 rows; the hook keeps the installed, visible ones |
| `saveKeepsake(k, { id?, announce?, quiet? }), useKeepsakes(filter?), heartKeepsake(id, on), removeKeepsake(id)` | With an `id`, saving twice keeps the first, and only the phone that created it counts and announces it. Online that waits for the server, so do not block a screen on it |
| `useStoryQueue(): { items, add, markTold, remove }` | Untold first; at most 50 untold |
| `giveStamp(to, stamp, { moduleId, label, roundKey?, quiet? }), removeStamp(roundKey), useStamps(), STAMP_LABELS` | One stamp per giver and `roundKey` |
| `barnacle.{pick, guessNumber, knows, line}, seeded(seed)` | Deterministic in the seed. End a `line` seed with the step number (`${session.seed}:${step}`): a round then hears no line twice until all of them have been used. One line may stay up all day, so none names a time of day |

```ts
go(partyLink('party-rather', { mode: 'dilemmas', rounds: 3, playlistId: night.id, stepIndex: 2, returnTo: link('party-date-night', `/n/${night.id}`) }));

const session = await ensureHandoffSession(launch, async () => ({ moduleId, mode, pace: 'live', reveal: 'per-step', config: {}, steps }));
const r = await finishPlay(session, { /* … */ summaryLine: matchLine(t.same, t.answered) });
if (r.returnTo) leaveTo(r.returnTo);
```

### Notices

At most one per game and three in total per sender and day, never while the partner is in the game. The recipient's
switches in `party-sandbar.notifyPrefs/<memberId>` are read before sending: `false` for a kind means it is not sent and
costs no allowance; `vague: true` means the generic text. A phone that has never been online since a switch was changed
only knows the older setting.

## Data

| Collection | Id | Holds |
|---|---|---|
| `party-play-kit.sessions` | `newId()`, or `ho.<playlist>.<step>` | the round; each member writes only their own key of `sealed` and `watched`, one key per step inside it |
| `.entries` | `<sid>.<step>.<member>`, `<sid>.all.<member>`, `<sid>.draft.<member>` | sealed answers; the draft is private |
| `.finishes` | target id | receipts |
| `.handoffs` | `<playlist>.<step>` | stage results |
| `.keepsakes`, `.storyQueue`, `.stamps` | see `ids.ts` | the shelf |
| `.stats` | module id, `_party` | counters, bests, deck cycles, games tried |
| `.outbox` | `<day>.<member>` | private notice ledger |

Channel `party-play-kit.live` carries `{ t: 'touch', sid, step }` and nothing else. Finished and archived sessions go
after 45 days, a session's receipt together with the session: **keep your own history** if you need one. These collections are private to the kit; use the API.

## Do and don't

- Do pass the whole session to `finishPlay` and `notifyPartner`, so `quiet` and `launch` travel with it.
- Do set `quiet` with `isQuietContent`. Quiet rounds get generic notices and no feed lines.
- Do keep the last answer of a per-session round in component state if you want an explicit "Seal it" tap: sealing the
  last step commits the pack.
- Do handle `PartyError.code`. `too-late` after `unseal` means the reveal is about to play; `offline` means "Back
  online to change it".
- Do expect a session in two lists at once: `forMe` and `toReveal` overlap when one step is ready to watch and the
  next is ready to answer. Remove duplicates before rendering them together, or use `usePartyWaiting().sessions`.
- Don't branch on `partnerSealed` to tell one partner what the other has or has not done.
- Don't call `notifyPartner('turn')` from a Match kit game; the Match kit sends those.
- Don't turn on `FLAGS.onePhone` before a game has a pass-the-phone screen to test it with.

## Platform findings (spec 11.4)

| | Finding |
|---|---|
| A1, A3, A7–A9 | Hold. `SEAL_MODE` stays `'native'`; the `'honour'` fallback has unit tests (`honour.test.ts`) but has never run on a phone. In that mode answers are hidden by the interface only, not on the wire |
| A2 | **Does not hold:** a reveal keeps `rev`, so a late delete is not refused. The guard in `unsealOn` restores the entry and rejects `too-late`. Never remove it |
| A4 | Holds online. A keyed grant is decided by the server, so offline `finishPlay` can take about ten seconds before it is queued |
| A5 | Holds |
| A6 | Holds for about two months only, so `_party.tried` remembers first plays for good |
| A10 | Holds; `ids.ts` rejects anything longer |

## Differences from the spec

Nothing here changes a name or a signature.

- **One key per step.** `sealed` and `watched` are stored as `{ [member]: { "0": true, "2": true } }` instead of a list
  (spec 5.1). A list is replaced whole by every write, so several seals in one handler, two devices of one member, or a
  seal while another answer is on its way back could lose a step, and a lost step blocked the round for both. A list is
  still read (a committed pack writes one). `PartySession.sealed` and `.watched` are ascending lists as before.
- **A session's receipt is tidied with its session**, not by its own age (spec 4.17 rule 3): a round that is still listed
  can be reopened, and without its receipt it would pay again.
- **A keepsake is saved once per play.** The receipt remembers it (`kept`), so taking it off the shelf before the partner
  finishes does not bring it back.
- **Host lines are dealt, not drawn,** when the seed ends in a step number (spec 4.16 draws every line by itself, which
  repeated one in most seven-step rounds).
- **Boxed values.** Draft answers and `summary` are stored as one-item arrays, because a merge patch treats `null` as
  "delete this key" and would lose a skip or a null inside a summary. The API returns them unboxed.
- **Taking an answer back is one batch** (entry, draft and session map together), not a delete followed by a merge. An
  `offline` rejection can mean that the server did it but its answer got lost; the round stays playable either way.
- **Offline cursor.** When my own queued seal completes a pair, `cursor` carries on with the next answer (or
  `waiting`) until the server has opened it, instead of offering a reveal with nothing in it.
- **Counter keys** may also be written `party.<game>.<key>`, as several game specs do; they are stored as `<key>`.
- **The recipient's notice switches** are honoured (`docs/requests/party-sandbar--notify-prefs.md`); the spec does not
  mention them.
- **Orphaned entries** are tidied only when they are over 45 days old themselves, so a session that has not loaded yet
  can never cost anybody an answer.
- **Failures after the receipt** (a counter, the feed, a keepsake) are logged and do not reject `finishPlay`.
- **`finishPlay` with only the ids of a stored session** picks up its `quiet` and `launch` by itself.
- **Launch links** drop `DealFilter.have`, and drop the whole filter if the link would exceed 900 characters.
- **`ensureHandoffSession`** deals once even if the effect that calls it runs twice.

## Testing

`node scripts/check.mjs party-play-kit` runs the unit tests: two phones and a server in memory
(`testing/fakeRaft.ts`). `node scripts/play.mjs party-play-kit` runs the same flows on two real phones through
`dev/bench.html`; `--file src/kits/party-play-kit/dev/alone.play.mjs` runs it before the partner has joined.

**For `party-rather`'s own scenario** (acceptance 3): B offline; A seals three steps and banks a second round; B
returns, sees both, and cannot read A's answers; A goes offline; B seals and gets the reveal at once, watches, finishes;
A returns, watches the same three reveals and finishes; each is paid once and both receipts show one Pearl.
