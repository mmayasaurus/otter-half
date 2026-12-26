# Duo Patterns (`word-duo-kit`)

The two-player rituals of the Word Shore: one shared puzzle day, puzzles that are stored once for both phones,
sealed results with a joint reveal, ghost runs, hint gifts, puzzle mail, and one call for rewards. The spec is
`docs/specs/word/word-duo-kit.md`; this file is what a feature author needs.

```ts
import { usePuzzle, useRaftDay, useSealedRound, SealedRevealCard, SealedWaiting, wordMoment } from '@/kits/word-duo-kit';
```

Every function takes your **module id** first and keeps its data in your collections (`<module id>.sealed`, ...).

- Demo: `/src/kits/word-duo-kit/dev/demo.html?page=reveal|waiting|parts|live` (`&theme=dark`, `&text=200`).
  `dev/Live.tsx` is a complete toy game on all seven parts and the best thing to copy from.
- Two phones: `node scripts/play.mjs word-duo-kit` (add `--unpaired` for a member who is still alone).
- Tests: `node scripts/check.mjs word-duo-kit`.

## Rules of the house

**Do**

- Build puzzle and round ids from `useRaftDay().dayKey` (or `raftDayKey()`), and pass `enabled: day.ready` to `usePuzzle`.
- Take the round id when play starts and keep it: a game that runs past 4 am still belongs to its own day.
- Call `wordMoment` from event handlers (`submit`, `onDone`), never while rendering. Repeats are harmless.
- Pass a deeper `link` in `notify`, otherwise a notice opens your feature's first screen.
- Call `sweepMail(moduleId)` once from your widget if you send mail with secrets: only the author's phone can open them.
- Use `sealing: 'strict'` when a peek would hurt (answers, clue drafts).

**Do not**

- Use `day.today()` from core for puzzle or round ids. That is each member's own calendar day, for reward caps.
- Use `Math.random()` in a generator: use the `seed` you are given.
- Render `round.theirs` before `phase` is `ready`, `seen` or `closed` (it is `null` until then).
- Send your own "your partner played" notice. The kit sends "the reveal is ready", and only that.
- Write to the kit's collections yourself.

**Casual sealing is a curtain, not a lock.** A casual result is scrambled so that it cannot be read by accident, but
it does reach the partner's phone, and someone who goes looking can decode it. A strict result is held back by the
server until both results exist.

## Raft day and seeds

The Raft day turns over at 4:00 am in one time zone that both partners share (taken from the first phone).

```ts
useRaftDay(): RaftDay                      // { dayKey, ready, provisional, zone, nextRolloverAt, setZone(zone) }
raftDayKey(atServerMs?: number): DayKey    // outside React
raftDayStart(dayKey): number               // server ms of 4:00 am
raftDayClose(dayKey): number               // the next rollover + CLOSE_GRACE_MS (30 minutes)
raftSeed(moduleId, kind, key): number      // the same on both phones
dailySeed(moduleId, kind, dayKey): number
dayKeyAt(ms, config): DayKey ; dayStartAt(dayKey, config): number   // pure versions
```

`provisional` means that the shared zone is not known yet (first run, offline) and this phone's zone is standing in.

## Stored puzzles

The first phone to open a puzzle generates it and stores it; the other reads that copy, so an update to a generator or a
dictionary can never give the two of you different puzzles.

```ts
usePuzzle<T>(moduleId, key, generate: (seed: number) => T, opts: PuzzleOpts): PuzzleHandle<T>
ensurePuzzle<T>(moduleId, key, generate, opts): Promise<StoredPuzzle<T>>
<PuzzleShimmer puzzleKey={key} />          // loading state

// PuzzleOpts:   { kind = 'daily', genVersion, dictVersion, enabled = true, scope = 'raft' | 'local' }
// PuzzleHandle: { puzzle, status: 'idle'|'loading'|'ready'|'offline'|'error', createdByMe, versionSkew, retry(), setTease(text) }
```

The first opening needs the server once; `offline` recovers by itself when the connection is back. `scope: 'local'`
never touches the network or the store: use it for practice. Limits: key 60 characters, payload 16 KB, tease 60 characters.

## Sealed rounds

```ts
useSealedRound<R>(moduleId, roundId, opts?: { sealing = 'casual' | 'strict', closesAt?, notify?: DuoNotice | false }): SealedHandle<R>
// { round, submit(result): Promise<{ completedPair }>, forceReveal(), markSeen() }
```

| `round.phase` | Meaning | Show |
|---|---|---|
| `idle` | nobody has played | the game |
| `partner-in` | they have, I have not | the game, with `duoLine('partner-in', roundId, { p: name })` |
| `waiting` | I have, they have not | `SealedWaiting` |
| `opening` | both have, theirs is not readable yet | `SealedRevealCard ready={false}` |
| `ready` | both have, not watched here | `SealedRevealCard` |
| `seen` | watched | `SealedRevealCard instant` |
| `closed` | closed with at most one result | `SealedWaiting` (it shows `mine`, or `theirs` if only they played) |

```tsx
const day = useRaftDay();
const roundId = `${day.dayKey}.crack`;
const closesAt = raftDayClose(day.dayKey);
const { round, submit, markSeen } = useSealedRound<Pick>(M, roundId, { closesAt, notify: { link: link(M, 'today') } });

const finish = async (result: Pick): Promise<void> => {
  const { completedPair } = await submit(result);
  await wordMoment(M, { type: 'finished', ref: roundId, mode: 'versus' });
  if (completedPair) await together();
};
// Also after the reveal: when both finish in the same second, neither submit sees a complete pair. Paid once, and
// counted for the day the round was completed, even if one of you watches the reveal tomorrow (see Moments).
const together = () => wordMoment(M, { type: 'together', ref: roundId, reason: 'both-played' });

<SealedWaiting
  round={round} moduleId={M} closesAt={closesAt} mine={<MyResult r={round.mine} />} theirs={<MyResult r={round.theirs} />}
  actions={[{ label: 'Practise a tide', icon: '🐚', onPress: openPractice }]}
  tease={{ current: puzzle?.tease, onSend: (text) => void setTease(text) }}
/>
<SealedRevealCard
  key={roundId} title="Today's tide" ready={round.phase !== 'opening'} instant={round.phase === 'seen'}
  left={<MyResult r={round.mine} />} right={<MyResult r={round.theirs} />}
  verdict={duoLine('win-by', roundId, { w: winnerName, d: difference })} verdictTone="win"
  onDone={() => { markSeen(); void together(); }}
/>
```

- `submit` works offline. It rejects with `DuoError` `closed`, `already-submitted` or `too-large` (2 KB).
- `SealedWaiting` shows `mine` only when I have a result, and `theirs` only when the round closed without one.
- `SealedWaiting` always offers three things to do: yours first, then a waiting word turn, other word games and the
  Word Shore. Make the first one solo practice. The tease field is hidden without a partner or once the round is closed.
- After a tap that skips the curtain, Done appears only once the tapping has stopped for a moment, so nobody closes
  results they have not read. In a test, wait for the button.
- Slots stack by themselves for wide content and at large text sizes; `stack` forces it. `verdictTone` is from the
  point of view of the member holding the phone.
- `TeaseBanner({ tease })` shows the partner's tease above the game. Show it only when `tease.by` is not me.
- `duoLine(kind, roundId, vars)` gives the same line on both phones for the same round.
- `sealBlob`, `openBlob` and `sealedPhase` are the pure parts, for tests and archives.

## Ghost runs

```ts
useGhostRecorder(): GhostRecorder          // start(), mark(kind, value?, cumulativeScore?), finish(finalScore): GhostRun
saveGhost(moduleId, roundId, run, opts?: { replace = 'never' | 'if-better' | 'always', keep?, notify? }): Promise<{ saved }>
useGhost(moduleId, roundId, who = 'partner' | 'me'): GhostRun | null
ghostAt(run, elapsedMs): { events, score, done } ; ghostIndexAt(run, elapsedMs): number
<GhostBar run={run} elapsedMs={ms} myScore={score} compact />
```

`score` in `mark` is the running total, not the points of one word. Runs hold 300 events, 30 minutes or 3.8 KB and are
marked `truncated` beyond that. My own ghosts older than 14 days are pruned when I save, unless `keep` is set.

## Hint gifts

```ts
useHintGifts(moduleId, puzzleKey): HintGiftsHandle
// { incoming, sent, unopened, openedCount, canSend, send(kind, payload, { note?, notify? }), open(id) }
<HintGiftSheet open onClose gifts={gifts.incoming} onOpen={(id) => void gifts.open(id)} render={(gift) => ...} title? />
```

Five gifts per puzzle from each partner. Pass `gifts.sent` to the same sheet to show the sender what has been unwrapped.
The recipient's phone already holds a wrapped gift's payload, so do not render it anywhere else before `openedAt`.

## Puzzle mail

```ts
usePuzzleMail<Pub, Secret>(moduleId): PuzzleMailHandle<Pub, Secret>
// { inbox, sent, send({ kind, title?, pub, secret?, revealOn = 'finished' | 'solved', notify? }), markOpened(id),
//   finish(id, 'solved' | 'gave-up', result?), recall(id), revealSecret(id), secretOf(id) }
sweepMail(moduleId): Promise<number>       // opens the secrets that are due; the hook does this by itself
nextMailStatus(status, action, actor): MailStatus | null
<MailList items={mail.inbox} perspective="inbox" onOpen={open} empty={<EmptyState ... />} kindLabel={...} />
```

`pub` is what the solver may see from the start: never put the answer there. `secret` stays private on the server until
the puzzle is finished **and** the author's phone has been online since, so `secretOf(id)` can be `null` for a while after
solving (`MailList` explains this). `recall` works until the mail is opened and needs a connection. Limits: 8 KB for
`pub`, 8 KB for `secret`, 20 unfinished mails per author.

## Moments and tally

```ts
wordMoment(moduleId, event: WordEvent): Promise<MomentResult>
useBothPlayedTally(moduleId): { days, today, markToday() }
planMoment(moduleId, event, { meId, hasPartner, title }): MomentPlan   // pure
```

| Event | Pays (before the platform's daily caps) |
|---|---|
| `finished` | 5 shells and 4 XP; 5 more shells for a win or a clear; one stats record |
| `together`, a versus draw, a co-op clear | 1 pearl and 10 XP for the pair, once per `ref`, and the both-played tally |
| `best` | 5 shells when a best is improved; the first value is only a baseline |
| `milestone` | a feed line, no currency |

`wordMoment` never throws and pays once per `ref` per member, so it is safe to call again after a reload. A moment that
was cut off (the app closed, a job failed) is finished by the next call with the same event: this phone remembers it only
once everything has gone through. `skipped: 'duplicate'` means done, or being sent right now. Give two different games on
the same day different refs. Pass `score` with `finished` if you want it in the stats.

**Which day the tally counts.** The day the round was completed. If `ref` is the id of your sealed round, the kit looks
that up by itself. Otherwise pass `at` (server ms) with `finished` or `together` if the call may come later than the game
ended, for example when a result is opened the next morning. Without either, only the first report of a `ref` counts.

## Settings

`<DuoSettings />` has no props. Put it in your settings sheet: the shared puzzle-day clock and "Skip reveal countdown".

## What is stored

`M` is your module id. Only this kit writes these collections; `word-pocket` may read `M.tally`.

| Document | Content | How |
|---|---|---|
| `word-duo-kit.config/day` | zone, offset, rollover hour, floor key | compare-and-set |
| `M.daily/<key>` | kind, seed, payload, versions, tease | created once with compare-and-set |
| `M.sealed/r.<round>.<member>` | casual: scrambled blob; strict: platform-sealed result, or a `pass` | plain write; a `pass` is compare-and-set |
| `M.sealed/c.<round>` | who closed the round early | plain write |
| `M.ghosts/r.<round>.<member>` | packed events, duration, score | plain write |
| `M.hints/<id>` | from, to, puzzle, payload, note, `openedAt` | plain write |
| `M.mail/<id>` | public part and progress | plain write; recall is compare-and-set |
| `M.mail-secret/<id>` | the secret | private until revealed |
| `M.tally/y<YYYY>`, `M.tally/best.<member>` | days both played; personal bests | merges |

On the device only: which rounds were watched and which moments were paid (the last 400), and the quick-reveal switch.

## Where this differs from the spec

- **Additions.** `PuzzleShimmer`; `PuzzleMail.revealOn`; `HintGiftSheet` also shows gifts I sent; payload types accept
  `interface` types (`JsonLike`); list props accept read-only arrays.
- **Notice keys** end with the recipient's member id, because the platform clears a key from both inboxes.
- **Mixed sealing.** If the two phones run versions that ask for different sealing, the second finisher follows the
  first document. Otherwise the round could never open.
- **Bests** do not call `stats.record`, which would count an extra play. Pass `score` with `finished` instead.
- **Without a partner** (or against a bot) a draw or clear pays no pearl, feed line or tally.
- **Co-op** results are recorded in the stats as `done`, not as a win or a loss.
- **Quiet repeats.** An `instant` reveal has no sound or burst. The replay button is hidden under reduced motion.
- **Copy.** The second `opening` line appears only when this phone is offline, and `closed.theirs` never says "yesterday".
- **A pass** (strict round closed with only the partner's result) is written with compare-and-set and therefore needs the
  connection. As a plain write, an out-of-date second device could replace my real result with it.
- **Both-played day.** The spec marks the current day. The kit marks the day the round was completed, and `WordEvent` has
  an optional `at`.
- **`SealedWaiting.theirs`** is an addition, so that "Here is what they found" is followed by what they found.
- **Changing the clock.** The question in `DuoSettings` says so when the move would end today's puzzles at once; the spec
  has one sentence for both cases.
- **Recall** also removes the recipient's inbox item, and refuses mail that has not reached the server yet.
- **Very wide results** scroll sideways inside their stacked slot. `MailList` moves the status under the title at large text sizes.
- `strings.ts` also exports the flat `STRINGS` record that the repository's copy lint (`meta-voice`) reads.

## Known gap

Results are write-once per phone, not per member: if I play the same round on two of my own devices while one of them is
offline, the write that reaches the server last wins. Refusing it would need the connection, and finishing must not.

## Later (not built)

Joint reveal at the same instant over a live channel; scheduled mail and deleting finished mail; an archive hook for
sealed rounds; monthly sharding; creating a daily offline; racing my own best ghost; casual rounds on platform sealing.
