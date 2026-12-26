# Table Engine — `@/kits/table-core-kit`

What every Driftwood Table game runs on: the rules contract, seeded dice and shuffles, matches between two phones,
undo and catch-up, hidden hands, practice against the Tide, house rules, results and rewards. Headless: no
components, no route. Spec: `docs/specs/table/table-core-kit.md`.

A game is a pure rules file (`TableGame`) plus a view. Everything else comes from here, usually through
`TableGameScreen` in `table-shell-kit`.

## A game in one file

```ts
import { IllegalMoveError, nextInts, otherSeat } from '@/kits/table-core-kit';
import type { Seat, SeedCursor, TableGame } from '@/kits/table-core-kit';

type S = { cur: SeedCursor; first: Seat; rolls: [number | null, number | null] };
type M = { t: 'roll' };
type E = { t: 'roll'; seat: Seat; value: number };
```

`fixtures/highRoll.ts` is this game in full, `fixtures/pebbles.ts` an open game with extra turns and forced passes,
`fixtures/peekDraw.ts` one with hidden cards. All three are played in the tests; copy from them.

### The laws

`fuzzSelfPlay` checks those marked ✓ and names the one that broke.

1. ✓ Pure, and plain JSON only: no `undefined`, `NaN`, `Map`, `Date`. `apply` never changes its input. Aim for a state
   under 16 KB; 40 KB is the limit.
2. ✓ The same rules, seed, first seat and moves always give the same state. No `Math.random`, no clock.
3. Randomness comes from the `SeedCursor` given to `setup`. Keep it in the state and store the cursor you get back.
   When both seats may act, each draws from `fork(cur, 'seat' + seat)`.
4. ✓ `toMove` is null exactly when `outcome` is not. `legalMoves` is empty exactly when the seat may not act.
5. `'both'` only while both still have something to do; one seat's part must not depend on the other's.
6. ✓ Illegal moves throw `IllegalMoveError('A friendly sentence.')`. Players read that sentence.
7. `reveals(s, m)` is true when the move shows anything new: a roll, a draw, a flip. Those cannot be undone.
8. ✓ `viewFor` returns the same shape with `HIDDEN` (−1) in place of what the viewer may not see. Define it only for
   hidden games: it also switches on sealing.
9. Private parts of an event go in `event.secret` and belong to `event.seat`. The other phone gets the event without it.
10. ✓ `forced` returns a move only when there is exactly one option and no choice in it.
11. ✓ `decode(encode(m))` equals `m`. ✓ `describe` never returns an empty line. ✓ Every game ends.
12. Bump `version` when the state, the moves or a rule changes meaning. Matches from an older version open as an error
    that can be put away.

## API

### Seeds — `seed.ts`

| | |
| --- | --- |
| `newSeed(matchId): string` | 21 characters; the kit calls it for you |
| `nextInts(cur, count, max): [number[], SeedCursor]` | whole numbers from 0 to `max − 1`, without bias |
| `nextInt(cur, max): [number, SeedCursor]` | one of them |
| `shuffled(cur, items): [T[], SeedCursor]` | a shuffled copy |
| `fork(cur, label): SeedCursor` | an independent stream; depends on seed and label only |
| `seedWords(seed)` | four sea words to compare |

```ts
nextInts({ seed: 'otter', n: 0 }, 5, 6); // [[0, 4, 1, 2, 0], { seed: 'otter', n: 5 }]
```

The stream is frozen: golden values in `seed.test.ts` must never change, or old matches stop replaying.

### Matches — `matches.ts`

```ts
createTableMatch(game, o: NewMatchOptions): Promise<{ matchId }>   // rejects with TableError
useTableMatches({ game?, status? }): { matches: MatchSummary[]; loading }
matchLink(game, matchId): string
keepMatch(matchId)                                   // "Keep it" on the quiet card
shelveMatch / unshelveMatch(game, matchId): Promise<boolean>
offerMatchDraw(game, matchId) / answerMatchDraw(game, matchId, accept): Promise<boolean>
```

`TableError.reason` is `'unpaired' | 'offline' | 'unavailable' | 'setup' | 'conflict'`; its `message` can be shown.
The four list actions resolve `false` when there was nothing to do. The list comes from one collection, my turn first.

```ts
const { rules, name, presetId } = useOurRules('table-reversi', ruleSpecs);
const { matchId } = await createTableMatch(game, { mode: 'partner', rules, rulesName: name, presetId, stake: 'loser makes tea' });
```

A head start is the caller's to merge: pass `rules: { ...rules, ...option.apply(rules) }` together with
`headStart: { forSeat, optionId }`.

### A match on screen — `useTableSession(game, matchId, { feats? })`

Returns a `TableSession`; the types in `types.ts` describe every field. The essentials:

```tsx
const s = useTableSession(game, matchId, options);
if (s.phase === 'loading') return <Skeleton />;
// s.view: my masked state. s.legal: [] unless s.myTurn.
const onColumn = async (col: number) => {
  const r = await s.play({ col });
  if (!r.ok && r.reason !== 'stale') toast(r.message); // after 'stale' the board already shows the newer position
};
```

- `phase`: `loading · active · over · shelved · missing · error`. In `error`, `view` is undefined and only `resign()`
  works: it puts the match away. If the match had finished, `outcome` still says how, and `resign()` does nothing.
- `catchUp`: what my partner did since I last looked, with a line per event. Replay it, then call `markSeen()`. When
  `catchUp.live` is true I was watching, so skip the interstitial. It returns with a new `key` for each new part.
  `stateAt(catchUp.from - 1)` is the position it starts from. In a `'both'` phase it also holds the move my own went on
  top of.
- `justPlayed`: animate its events once per `key`. A move that reveals nothing is there the moment I tap. A move that
  reveals something (`reveals(s, m)`, or the end of a hidden game) waits for the server: until then `busy` is true,
  `legal` is empty and everything else is unchanged; then `justPlayed`, `view` and `busy: false` come in one step. Shake
  the dice while `busy`. If the connection breaks first, nothing was shown and the move is back.
- `online`: false once the connection is known to be gone. While it is still opening (up to 4 seconds) it stays true, and
  a move made then waits for it. If the answer to a move is lost, the kit asks whether it arrived before saying so.
- `canUndo`: `'free' | 'live' | 'ask' | 'no'`. `undo()` with `'ask'` sends a request and resolves false.
  `takebacks` counts, per seat, the moves that were given back.
- `notice`: a sentence to show once per `key`, then `dismissNotice()`.
- `offerDraw`, `answerDraw`, `askTakeback`, `answerTakeback`, `resign`, `shelve`, `unshelve` resolve also when the write
  failed; `notice` then says why. Asking for a take-back the state does not allow does nothing.
- `react(n, id)`: the same reaction again removes it.
- `history()` and `stateAt(n)` are masked for me. `stateAt(0)` is the start; a number that was taken back gives the
  position before it. After 60 days the move list is gone and `history()` is empty.
- `rematch()`: both partners tapping it get the same match id. On an older result it goes to the newest match of the
  chain, or starts the next one if that is over. `rematchId` is set once either has.

Pass `feats` to name the moments of a finished game. It gets the full final state and the unmasked turns, and runs once,
on the phone that finished.

### Practice — `useSoloSession(game, slot, { bot })`

The same session against the Tide, in a private document, fully offline. `slot` is 1 to 12 of `a-z0-9-`.

```ts
const solo = useSoloSession(game, 'a', options); // options.bot: (view, seat, level, seed) => Promise<move>
if (solo.empty) solo.restart({ mode: 'solo', rules, botLevel: 'ripple' });
```

`empty` is true with no game, and again after `markSeen()` on a finished one. A bot that fails or answers with an illegal
move is replaced by the forced or first legal move. Shelving and requests reject with `TableError('unavailable')`.

`useSoloSummary(game, slot)` gives `{ loading, empty, finished, commitNo, botLevel? }` without opening the game, so a menu
can show it and the Tide does not play.

### Real-time games — `live.ts`

For a game with `asyncFit: 'live'` (Speed), which runs on the Live kit and has no match here:

```ts
recordLiveResult({ matchId, game, finishedAt, winner, scores, presetId?, tags?, stake?, feats? }): Promise<'recorded' | 'already'>
recordPractice({ game, key, result, level }): Promise<void>
```

Both phones may report the same `matchId`: one record is written, each phone is paid once, and it counts in the
head-to-head. `scores` has exactly the two member ids; `winner: null` is a draw. It rejects with `TableError` for other
games (`'unavailable'`), other people (`'setup'`) and without a connection (`'offline'`). `recordPractice` works offline
and counts once per `key`.

### Rules and comfort

| | |
| --- | --- |
| `defaultRules(specs)`, `normalizeRules(specs, raw)`, `applyPreset(specs, preset)` | complete, valid rules |
| `matchPreset(specs, presets, rules)` | id of the preset these rules equal |
| `ruleChips(specs, rules)` | labels of everything that is not default |
| `useOurRules(game, specs)` | `{ rules, name?, presetId?, saved, updatedBy?, updatedAt?, save(rules, name?, presetId?) }`, shared |
| `useComfort()` | `[comfort, patch]`; changes show at once, offline too |
| `useLearnerHints(game)` | resolves `'auto'`: the first three plays |
| `confirmPolicy({ live, cellPx?, reveals, multiStep, comfort })` | `'instant' · 'instant-undo' · 'preview' · 'explicit'` |

Keep `specs` in a module constant: a new array on every render makes new rules on every render.

### Catalog, results, copy

`TABLE_CATALOG` (28 games), `catalogEntry(id)` (throws for an unknown id), `availableModes(id)`, `TABLE_CAPS`.
`payFor(id, presetId?)` gives `{ weight, minCommitsEach }`: what a match is worth and how many moves each of you must have
made before it counts. Use it instead of reading the row, because some presets have their own (Go's First Catch).
`presets` lists only what the game ships. Presets that are designed but not built are marked `later` in `catalog.ts`; when
you build one, ask for the mark to go.
`personalBest(records, { game, member, presetId })` is the best score with one preset, the lowest one where the row says
`best: 'low'` (Golf). `stablePlayers(me, partner)` gives the seat order a match will use.
`useResults({ game?, tag?, limit? })` gives finished matches, newest first; `headToHead(records, members?)` adds them up.
`REACTIONS`, `RULE_NAME_IDEAS`, `ERROR_TEXT` are the shared texts.

### Testing a game

```ts
const r = fuzzSelfPlay(game, { games: 300, rules: defaultRules(specs), seed: 'fuzz-1', maxCommits: 400 });
expect(r.finished).toBe(300); // games that do not end are counted, not thrown
const s = replay(game, rules, 'golden-1', 0, ['d3', 'c3'].map(game.decode!));
```

In a `'both'` phase tag the moves: `{ seat: 1, move }`.

### For bots and card kits

`maskFor(game, state, viewer)`, `maskEvents(game, events, viewer)`, `seal`, `unseal`, `isSealed`, `canonicalJson`.

## What this build can do

Read `TABLE_CAPS` and hide the rest.

| On | Off |
| --- | --- |
| `partner solo notes reactions headStart verify ghost oops` | `team tabletop series` |

What is off says so: `createTableMatch` and `startSeries` reject with `'unavailable'`, `useSeries` returns null,
`useTabletopSession` stays `'missing'`.

## Do and don't

- Do keep half-made turns (dice to hold, melds to arrange) in the view, and call `play` once.
- Do show `r.message`, `notice.text` and `TableError.message` as they are. They are finished sentences.
- Do let the kit reward, notify, post and count. A game never calls `rewards`, `notify`, `activity` or `stats`.
- Don't read `<game>.matches` yourself. The state in it is sealed for hidden games and unmasked for you.
- Don't treat sealing as security. It stops a glance at the data, not a determined partner.
- Don't look for a time limit. No match ever ends for being quiet.
- Don't run the Match kit's `settle` or `cleanup` on table games (`docs/requests/table-core-kit--match-kit.md`).

## Data

| Collection | Id | |
| --- | --- | --- |
| `<game>.matches` | match id | `TableMatchDoc`: a Match kit envelope with the engine state in `table` |
| `<game>.turns` | `<matchId>.<nnnn>` | `TurnDoc`: one per commit |
| `<game>.solo` | `<member>.<slot>` | `SoloDoc`, private |
| `table-core-kit.index` | match id | `IndexDoc`: one row per match, for lists |
| `table-core-kit.results` | match id | `ResultRecord`, kept for good |
| `table-core-kit.rules` | game id | `OurRulesDoc` |
| `table-core-kit.comfort` | member id | `Comfort`, shared so my phone knows whether to play my partner's forced moves |
| `table-core-kit.solo-day` | member id | private counter: five practice Shells a day |

A move, its turn documents, the index row and the result go out in one compare-and-set batch. The row also notes the inbox
work that move still owes (`chores`), and loses the note when it is done. If the app is closed right after a tap, or the
answer is lost, the next visit of the same phone does that work. An item is only dropped after 14 quiet days. Matches that ended more than
60 days ago are removed, at most 40 documents at a time; their results stay.

## How it is built

`machine.ts` is pure and plans every change to a match. `session.ts` and `solo.ts` are the stores that carry plans out.
`port.ts` is the only file that touches the platform (apart from `useStats` in `comfort.ts`). `fixtures/fakePort.ts` is
the same port for two phones inside a test, with latency, conflicts, lost answers and three states of the connection
(`setLine('open' | 'opening' | 'gone')`). `fixtures/twoPhones.ts` sets both phones up for a test file.

`node scripts/play.mjs table-core-kit` plays the fixtures on two real phones on the bench in `dev/`.

## Differences from the spec

- **"Your turn" items (4.6):** withdrawing an item empties both inboxes, so it is only done when the mover has nothing
  left to do, and the partner's own item is sent again if they still may move. A draw offer or a take-back request never
  withdraws it. The spec's step list would have.
- **Upkeep and lost answers:** `IndexDoc.chores` and the check after a lost answer are additions to 4.4 and 4.6.
- **Notice `'granted'`:** the one who asked is told that the move is back. The spec only has `'declined'`.
- **`last:` lookup:** who starts next also looks at duets, so the first seat alternates there too.
- **Riders:** `verify`, `ghost` and `oops` are built and on. A seen move therefore gives `canUndo: 'ask'`, not `'no'`.
- **`lastRun.steps`** records how many events each commit has, so `catchUp` holds only what I have not watched. Its key
  starts at the first unseen commit instead of `lastRun.from`.
- **`TurnRecord.move` is null** for the other seat's moves while a hidden game is running: a raw move can carry a secret.
- **`MatchSummary`** also has `commitNo` and `ask`; `movedAt` changes only with a move. **`TableSession`** also has
  `rematchId` and `takebacks`; **`ResultRecord`** also has `botLevel`.
- **Extra exports:** the four list actions, `canonicalJson`, `maskFor`, `maskEvents`, `ERROR_TEXT`.
- **`SoloDoc`** marks each move with its seat and whether the table played it, and has `calledOff` and `ack`.
- **Duets:** their "it is over" item has copy of its own; so do the body of a take-back request and its "no".
- **Unshelving** starts the 14 quiet days again.
- **`commitNo` in practice** goes down with an undo. Between partners it never does.
- **Not asserted in development:** that a hidden game's view differs from its full state (true for a legitimate opening
  position), and that `forced` is legal (`fuzzSelfPlay` checks it).
- **A kit with a scenario:** the spec leaves the browser run to `table-four-in-a-row`; there is one here as well.
