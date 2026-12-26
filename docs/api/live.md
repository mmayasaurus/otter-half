# Live kit — `@/core/live`

**New here? Read [FEATURE_GUIDE.md](FEATURE_GUIDE.md) first: the quick start, and what everybody must know.**

**Must know:** a live session stores nothing. Whatever must still exist tomorrow goes into a document.

Realtime sessions for two phones, and durable rooms for games played in rounds on any schedule. Built on the SDK's
channels, presence, server clock and documents. Working examples of everything here:
`src/features/meta-demo-live` (route `/f/meta-demo-live`).

Contents: 1 Which one? · 2 Live session · 3 Lifecycle · 4 Components · 5 Rooms · 6 Sealed rounds · 7 Helpers ·
8 Latency and bandwidth · 9 Testing · 10 Checklist

## 1. Live session, room, or match?

| Your game | Use |
| --- | --- |
| Both play **at the same moment**; state changes many times a second (races, co-op arcade, shared canvas) | `useLiveSession` |
| Played in **rounds**, each partner whenever they like (quizzes, party and conversation games) | `useRoom` |
| "**Both answer, then reveal**" | `useRoom` + `useSealedRound` |
| **Alternating turns** with rules, a winner, history, an AI seat | the match kit, `@/core/match` |
| A cursor, a hovered card, "who holds the pen" | `useEphemeralState` |
| Anything that must still exist tomorrow | a document. **A live session stores nothing.** |

When in doubt choose a room: it works when the partner is away. A live game must always offer a solo mode.

## 2. `useLiveSession`

```ts
const live = useLiveSession<State, Input, Result>(options);   // Input defaults to never, Result to Json
```

One phone is the **host**: it owns the state, applies inputs, runs the clock and broadcasts snapshots. The other is
the **guest**: it sends inputs and renders the latest snapshot. You write pure functions; the kit decides who hosts.
Never write "if host" rules into a game — use `reduce`, `tick` and `result` and both roles work.

### Options

| Option | Default | |
| --- | --- | --- |
| `feature` | required | your feature id; the channel is `<feature>.live` |
| `sessionId?` | – | separate sessions in one feature; the channel becomes `<feature>.live.<sessionId>` |
| `init` | required | first state, or `({ players, solo, seed, round, host }) => State` |
| `reduce?` | – | `(state, input, ctx) => State`, pure. `ctx`: `{ from, players, solo, now, elapsed, at, seed, round }`; judge an input by `at`, see below |
| `tick?` | – | `(state, ctx) => State`, pure, host only. `ctx`: `{ dt, players, solo, now, elapsed, seed, round }` |
| `tickHz?` | 20 | fixed steps per second for `tick`, max 60 |
| `result?` | – | `(state, { elapsed, players, solo }) => Result \| null`; non-null ends the round. Checked after every input and on the tick clock |
| `predict?` | off | `true` replays the guest's unconfirmed inputs with `reduce`; or pass your own lighter function |
| `snapshotHz?` | 10 | most snapshots per second (latest wins), max 30 |
| `inputHz?` | 30 | most guest input messages per second; extra inputs are batched, never lost. Max 60 |
| `countdownMs?` | 3000 | |
| `autoStart?` | true | start the countdown by itself once both are ready |
| `solo?` | false | the whole session runs alone on this phone, no traffic |
| `dropTimeoutMs?` | 12000 | how long to wait for a dropped partner |
| `onDrop?` | `'solo'` | then: `'solo'` = the one still here carries on alone, `'end'` = the round ends |

**`elapsed` or `at`?** `elapsed` is the play clock when the host applies the input; `at` is the play clock when the
player made it. A guest's inputs travel, and on a real network several can arrive in the same instant with the same
`elapsed`. Anything about *when somebody acted* — reaction times, the gap between two taps, who buzzed first — must
use `at`. It is never later than `elapsed` and never goes back for one player. On the host and in solo the two are equal.

Callbacks may be inline closures: the newest one is always used. Whether `reduce` / `tick` / `result` / `predict`
is present at all is fixed when the session mounts; changing `sessionId`, `solo` or a number option starts a new
session.

### What you get back

| Field | |
| --- | --- |
| `phase` | `'idle' \| 'lobby' \| 'countdown' \| 'playing' \| 'ended'` |
| `state` | the round's state from `'countdown'` on (kept in `'ended'`); `null` in the lobby |
| `result`, `endReason` | set in `'ended'`; `endReason` is `'finished'` or `'partner-left'` (then `result` is `null`) |
| `isHost`, `hostId` | |
| `ready`, `partnerReady` | lobby flags |
| `partnerConnected` | the partner is in *this session* now (not merely in the app) |
| `partnerBusy` | the partner is in the middle of a solo round of this game |
| `solo` | this round runs alone — started solo, or carried on after a drop |
| `paused`, `reconnecting`, `waitingFor`, `dropDeadline` | see section 3. `waitingFor` is `'me' \| 'partner' \| null` |
| `startAt`, `countdownMs` | when the round starts, on the server clock |
| `round`, `players`, `seed` | round number, sorted member ids, a fresh 32-bit seed per round (`rng(seed)`) |
| `latencyMs` | one-way estimate, `null` until measured |
| `me`, `partner`, `feature`, `sessionId`, `autoStart`, `onDrop` | |

| Action | |
| --- | --- |
| `send(input): boolean` | `false` when not accepted (not playing, or paused) |
| `setState(next \| fn)` | host only; for games without `reduce` |
| `setReady(bool)` | |
| `start({ solo? })`, `startSolo()` | `start()` needs the partner here and ready, and counts as my own "ready" |
| `end(result?)` | end the round from either phone. On a guest it is a request to the host, lost while the partner is unreachable: prefer the `result` option |
| `reset()` | after a round: back to the lobby for both, from either phone. The request is remembered, so it also works when the host has left. Mid-round, call `end()` first |
| `continueSolo()` | stop waiting for a dropped partner |
| `elapsed(): number` | play clock in ms, pauses excluded. A function: read it in a render loop, or re-render with `useSyncedClock` |

Actions keep their identity between renders.

### Example

```tsx
import { LiveLobby, ReconnectOverlay, secondsLeft, useLiveSession, useSyncedClock } from '@/core/live';
import { Button, Screen } from '@/core/ui';

type State = { taps: Record<string, number> };
type Input = { tap: 1 };
type Result = { taps: Record<string, number> };
const LENGTH = 10_000;

export function Race() {
  const live = useLiveSession<State, Input, Result>({
    feature: 'arcade-tap',
    init: ({ players }) => ({ taps: Object.fromEntries(players.map((id) => [id, 0])) }),
    reduce: (s, _input, { from }) => ({ taps: { ...s.taps, [from]: s.taps[from] + 1 } }),
    result: (s, { elapsed }) => (elapsed >= LENGTH ? { taps: s.taps } : null),
    predict: true,
  });
  useSyncedClock(10, live.phase === 'playing');     // re-render for the timer; no messages involved

  return (
    <Screen title="Tap Race">
      <LiveLobby session={live} title="Tap Race" />
      {(live.phase === 'countdown' || live.phase === 'playing') && live.state && (
        <button type="button" onPointerDown={() => live.send({ tap: 1 })}>
          {live.state.taps[live.me.id]} taps, {secondsLeft(live.elapsed(), LENGTH)} s left
        </button>
      )}
      {live.phase === 'ended' && <Button onClick={live.reset}>Again</Button>}
      <ReconnectOverlay session={live} />
    </Screen>
  );
}
```

Pay rewards and record stats **once per round, on each phone for itself**, when `phase` becomes `'ended'` and
`endReason === 'finished'`. `round` restarts when both phones leave, so build idempotency keys from
`live.startAt`, which is the same on both phones: `` `arcade-tap:${live.startAt}` ``.

## 3. Lifecycle

```
 mount ──► idle ──(partner answers, or 0.8 s alone)──► lobby ◄───────────── reset() ──────────────┐
                                                         │                                        │
                    both ready, or start({solo:true})    ▼                                        │
                                                     countdown ──(startAt on the server clock)──► playing ──► ended
                                                         │                                        │  result(), end(),
                                                         └───────────── paused ◄──────────────────┘  or onDrop 'end'
                                                                          │
                                        partner back ◄── reconnecting ────┤
                             (same state, play clock continues)           └── dropTimeoutMs ──► onDrop: solo | end
```

- **Host election.** The lowest member id hosts a brand-new session; whoever is already there keeps hosting when
  the other arrives later. The role is stable across reconnects. It moves only when the host reloads or leaves for
  good: the guest then takes over **with its copy of the state**, so the round survives.
- **Reloading mid-round.** The phone that reloads becomes the guest and receives a full snapshot. Nothing to do.
- **Pause.** Losing the connection, or putting the app in the background, freezes the round on both phones: inputs
  are refused, `tick` stops, `elapsed()` stands still. A drop during the countdown restarts the countdown.
  A phone that closes the app says goodbye, so the pause is immediate; a phone that vanishes is noticed after 3.5 s.
- **After a solo take-over** the returning partner lands in the lobby and sees `partnerBusy` until the solo round ends.
- **At the end** the guest shows the host's final state; an input the host never counted disappears from the prediction.
- **Unmount** leaves the session and stops every timer.

### On the wire

For debugging: all traffic is on the channel `<feature>.live[.<sessionId>]`, at most 16 KB a message.

| `t` | From | |
| --- | --- | --- |
| `hi` | both | heartbeat every second: host claim, ready flag; the host adds phase, round, start time, pause and result |
| `s` | host | snapshot: stream, sequence number, last guest input applied, state |
| `i` | guest | numbered inputs with the play clock of each |
| `rq` | guest | asks the host to start, end or reset |
| `pi`, `po` | both | latency probe every 4 s |
| `x` | both | goodbye |

## 4. Components

```tsx
<LiveLobby session={live} title="Tap Race">How to play…</LiveLobby>
<ReconnectOverlay session={live} />
<CountdownOverlay session={live} />        {/* only if you pass countdown={false} to LiveLobby */}
```

**`LiveLobby`** draws the lobby in `'idle'` and `'lobby'`, the countdown afterwards, and nothing during play — keep
it mounted beside your game. It handles: not paired, offline, partner away or elsewhere in the app (an "Ask Sam to
play" note with a deep link, at most one an hour), partner busy, ready toggles, solo, and a session created with `solo: true` (no mention of the partner). It fills the height of its
parent and keeps its buttons at the bottom.

| Prop | Default | |
| --- | --- | --- |
| `session` | required | |
| `title?` | – | the game's name for the invitation; not drawn (your `Screen` shows it) |
| `children?` | – | rules, options, best score |
| `allowSolo?`, `soloLabel?`, `onSolo?` | true, 'Play solo', `session.startSolo()` | |
| `inviteTitle?`, `inviteBody?`, `invitePath?` | generated; the current screen | `invitePath` is a path inside your feature |
| `countdown?` | true | also render the countdown overlay |
| `className?` | – | |

**`ReconnectOverlay`** — `session`, `onLeave?` (default: back), `delayMs?` (400; shorter blips stay invisible). Says
who dropped, counts down to what happens next, offers "Carry on solo now" (when `onDrop` is `'solo'`) and "Leave the
game". It also shows a toast when the round turns solo.

**`CountdownOverlay`** — `session`, `caption?`, `goLabel?`, `sound?`.

## 5. Rooms: `useRoom`

```ts
const room = useRoom<RoomState>(feature, roomId, initialState);
```

One document, `<feature>.rooms/<roomId>`. Survives reloads, works hours apart.

| | |
| --- | --- |
| `state` | your shared state (`initialState` until something was written). Keep it to a few KB |
| `round`, `game` | both from 1; `game` goes up with every `reset()` |
| `roundKey` | `'<roomId>.g<game>.r<round>'`, unique per round for ever — also a good idempotency key |
| `loading`, `exists` | |
| `update(fn): Promise<State>` | compare-and-set with retry. `fn` must be **pure**: it can run more than once |
| `nextRound(patch?): Promise<number>` | leave the round on screen, optionally changing state in the same write |
| `reset(next?): Promise<void>` | new game: round 1, fresh state, markers cleared |
| `ready`, `seen` | `{ mine, theirs, both }` for the current round; they clear themselves when the round changes |
| `setReady(on = true)`, `markSeen(on = true)` | optimistic, work offline |

- `nextRound` and `reset` are tied to the round and game **you rendered**. Both partners can tap "Next" at once and
  the room advances once. It also means a second `nextRound()` from the same render does nothing.
- `update`, `nextRound` and `reset` need the server: they reject with `OfflineError` when offline and `ConflictError`
  if they keep losing the race. Catch them and tell the player.
- `both` is just "me" while there is no partner.

## 6. Sealed rounds: `useSealedRound`

```ts
const round = useSealedRound<number>('party-waves.picks', room.roundKey);   // null key = nothing to answer yet
// { mine, theirs, iAnswered, theyAnswered, revealed, submit(answer): Promise<boolean>, loading }
```

Neither partner can read the other's answer until both exist; then the server opens both. `theyAnswered` is true
while theirs is still sealed, so you can say "Sam has answered". `submit` works offline and resolves `false` when I
had already answered: a sealed answer cannot be changed.

```tsx
const room = useRoom<{ total: number }>('party-waves', 'main', { total: 0 });
const round = useSealedRound<number>('party-waves.picks', room.roundKey);

if (!round.iAnswered) return <Picker onPick={(n) => void round.submit(n)} />;
if (!round.revealed) return <Waiting partnerAnswered={round.theyAnswered} />;
const gap = Math.abs(round.mine! - round.theirs!);
return (
  <Reveal gap={gap} onNext={() => room.nextRound((s) => ({ total: s.total + 10 - gap })).catch(sayOffline)} />
);
```

Score inside `nextRound(patch)`: the points and the round change land in one write, exactly once.

## 7. Helpers

| | |
| --- | --- |
| `useLiveNow()`, `isLiveNow(): boolean` | the two of us are in a live session right now (lobby, countdown or playing), on this phone. In code of the first download (Home, a widget) import them from `@/core/live/now`, which does not pull in the kit |
| `useSyncedClock(hz = 4 \| 'frame', active = true): number` | server time, re-rendering `hz` times a second. For timers, bars |
| `useSyncedCountdown(startAt, { totalMs?, goMs?, goLabel?, smooth? })` | `SyncedCountdown \| null`; re-renders exactly when the label changes |
| `syncedCountdown(startAt, now, opts?)` | the same, pure: `{ remainingMs, seconds, label, done, go, progress, beat, nextChangeMs }` |
| `countdownStart(now, leadMs = 3000)` | a start time to share |
| `playElapsed(now, { startAt, pausedAt?, pausedMs?, endedAt? })`, `secondsLeft(elapsedMs, lengthMs)` | pure |
| `useEphemeralState(name, initial, { hz = 15 }?)` | `[value, set, { updatedBy, updatedAt, mine }]`; last write wins. A phone that joins late, reloads or reconnects gets the value from the other; nothing is stored |
| `useLatency(name, intervalMs = 5000)` | `{ ms, rttMs, quality }` outside a session; inside one use `live.latencyMs` |
| `createLatencyEstimator()` | `sample(rtt)`, `rtt()`, `oneWay()`, `jitter()`, `quality()`, `reset()` |
| `createRateLimiter({ perSecond, burst?, now? })` | token bucket: `take()`, `ready()`, `waitMs()`, `reset()` |
| `createLatestThrottle(intervalMs, emit)` | first change at once, then latest wins: `push()`, `flush()`, `cancel()`, `pending()` |

Channel names passed to `useEphemeralState` and `useLatency` start with your feature id. Give each hook its own name.

Also exported, for tests and unusual games: `LiveEngine` (the framework-free session), `liveChannelName`,
`roomCollection`, the room reducers (`createRoom`, `normalizeRoom`, `updateRoomState`, `advanceRound`, `resetRoom`,
`hasMark`, `allMarked`, `roundKey`, `sealedDocId`, `sealedRoundView`), election (`electInitial`, `pickClaim`,
`resolveClaims`), snapshots (`createSnapshotSequencer`, `createSnapshotReceiver`, `replay`, `dropAcked`, `jsonSize`)
and last-write-wins (`isNewer`, `nextStamp`, `mergeLww`).

## 8. Latency and bandwidth

- **Every snapshot is the whole state.** Aim for under 2 KB. Development builds warn above 4,000 bytes of JSON
  and refuse to send above 15,000 (in production the channel drops a message over 16 KB). Send positions, not history;
  derive what you can from `seed`; round your floats.
- **Rates.** 10 snapshots a second suits most games; use 15–20 for shared motion and interpolate when drawing. Keep
  `tickHz` at 20–30. The host's `tick` can run faster than `snapshotHz` — only snapshots cost bandwidth.
- **Timers are free.** Never broadcast a clock: both phones have `elapsed()` and `now()`.
- **Fast guests.** Turn `predict` on when a tap must feel instant and `reduce` is cheap. Predicted input is replayed
  on every snapshot, so keep `reduce` pure and free of sounds; play effects where you call `send`.
- **No side effects in `reduce`, `tick`, `result` or `init`.** The host runs them, the guest may not.
- An idle session costs about one small message a second each way.

## 9. Testing

Test `reduce`, `tick` and `result` as plain functions. For a whole session, join two `LiveEngine`s with
`createFakeHub()` from `@/core/live/testkit` (tests only) — see `src/core/live/engine.test.ts`.

In `e2e.play.mjs`, anything that happens on the clock (the countdown, a ten-second round) must be watched and tapped
from inside the page with `page.evaluate`: a browser round trip per tap is too slow on a busy machine, and the round is
over before the test looks. `src/features/meta-demo-live/e2e.play.mjs` has two small helpers to copy, `burst` and
`countdownSeen`.

## 10. Checklist for a live game

1. Solo works (the same functions, `players` has one id).
2. State, inputs and results are JSON; keyed by member id, not by "host" and "guest".
3. `<ReconnectOverlay>` is mounted; one phone reloading mid-round is in your e2e scenario.
4. Results that matter are written to documents, stats or rewards at the end — once, with a key.
