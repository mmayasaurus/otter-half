# Arcade Kit

Everything the arcade games share: the game catalog, seeds, the lobby and in-game frame, results, bests, comfort
levels, blind and chase challenges, the daily dip, the weekly Kelp Tug, ghosts, run drafts and the live versus link.

Import from `@/kits/arcade-kit` only. The spec is `docs/specs/arcade/arcade-kit.md`. A complete small feature built on
nothing but this API is `dev/DemoGame.tsx`; it is type-checked, and `e2e.play.mjs` plays it on two phones.

Demo: `http://127.0.0.1:5173/src/kits/arcade-kit/dev/demo.html` lists every scene (`?s=reveal&theme=dark`). The `game`
and `lobby` scenes need a session: `node scripts/shot.mjs '/src/kits/arcade-kit/dev/demo.html?s=lobby&fill=1'`.

## A feature in one page

```tsx
const GAME = 'arcade-cairn';

export default function App() {
  const launch = useArcadeLaunch(GAME, RULES_VERSION);
  const [comfort] = useComfort(GAME);
  const [run, setRun] = useState<{ seed: Seed; context: RunContext; runId: string } | null>(null);
  const [done, setDone] = useState<{ result: RunResult; outcome?: RunOutcome } | null>(null);
  const start = (seed: Seed, context: RunContext) => { setDone(null); setRun({ seed, context, runId: newId() }); };

  // A playable daily or challenge link starts its run; clear() then drops the query so Back does not start it again.
  useEffect(() => {
    if (launch.kind === 'daily' && launch.state === 'play') {
      start(launch.daily.seed, { kind: 'daily', raftDay: launch.daily.raftDay });
      launch.clear();
    } else if (launch.kind === 'challenge' && launch.state === 'play' && launch.challenge) {
      start(launch.challenge.seed, { kind: 'challenge', challengeId: launch.challenge.id });
      launch.clear();
    }
  }, [launch]);

  if (done) return (
    <ResultsScreen result={done.result} outcome={done.outcome} onExit={() => { setDone(null); setRun(null); }}
      onRetry={() => { const next = retryRun(done.result); start(next.seed, next.context); }} />
  );
  if (run) return (
    <Game key={run.runId} {...run} comfort={comfort} onEnd={(score, durationMs, ghost) => {
      const result: RunResult = { gameId: GAME, variantId: 'height', seed: run.seed, rulesVersion: RULES_VERSION,
        score, durationMs, comfort, context: run.context, ghost, runId: run.runId };
      setDone({ result });                                              // the results show in this frame
      void submitRun(result).then((outcome) => setDone({ result, outcome }));
    }} />
  );
  if ((launch.kind === 'daily' || launch.kind === 'challenge') && launch.state !== 'play') {
    return <LaunchNotice launch={launch} onBack={launch.clear} onFreeRun={(seed) => start(seed ?? newSeed(), { kind: 'free' })} />;
  }
  return <ArcadeLobby gameId={GAME} howTo={HOW_TO} modes={[{ id: 'solo', title: 'Stack', blurb: 'How high can you go?',
    model: 'solo', variantId: 'height', onSelect: () => start(newSeed(), { kind: 'free' }) }]} />;
}
```

Inside `Game`, wrap the board in `ArcadeShell` and stop your clock while `paused`:

```tsx
<ArcadeShell gameId={GAME} paused={paused} onPausedChange={setPaused} onQuit={quit} howTo={HOW_TO} context={context}
  hud={<Hud score={score} best={mine?.score} spec={getVariant(GAME, 'height').score} />}>
  <Board seed={seed} running={!paused} />
</ArcadeShell>
```

## API

### Catalog, scores, seeds
```ts
ARCADE_GAMES: readonly ArcadeGameMeta[]
getGame(id): ArcadeGameMeta                      // throws ArcadeError('unknown-game')
getVariant(id, variantId): VariantMeta           // throws ArcadeError('unknown-variant')
availableGames(): ArcadeGameMeta[]               // installed and not hidden; useAvailableGames(): { games, loading }
formatScore(spec, value, { compact? }): string   // formatScore(getVariant('arcade-tidestack', 'sprint').score, 12400) -> '12,400'
compareScores(spec, a, b): -1 | 0 | 1            // 1 when a is better, whichever way the game counts
isBetter(spec, a, b | undefined): boolean        // strict: an equal score is not better
newSeed(): Seed    seedFrom(...parts): Seed    dailySeed(raftDay, gameId, variantId): Seed    // uint32
byComfort(level, { calm, rolling, choppy }): T
KIT_CAPS: { ghosts, versusLink, drafts }         // all true
```

### Runs and records
```ts
submitRun(result: RunResult): Promise<RunOutcome>        // local first, works offline; same runId counts once
retryRun(result): { seed, context }                      // what "Dip again" should start
useBests(gameId, variantId): { mine?, partner?, raft? }  // BestEntry { memberId, score, at, comfort }
useRivalry(gameId): { myWins, partnerWins, ties, coopWins }
submitCoopRecord(gameId, key, value, 'higher' | 'lower'): Promise<{ record: boolean }>
useCoopRecord(gameId, key): number | undefined
recordOutcome({ gameId, kind: 'versus' | 'coop', winner?, key }): Promise<void>   // once per key, from either or both phones
rewardMoment(moment, { gameId, key?, big? }): Promise<RewardGrant[]>   // moments the kit cannot see; key is needed except for run.*
useRunDraft(context): { draft?, save({ elapsedMs, blob }), clear() }              // daily and challenge runs only
```

`submitRun` rejects with `ArcadeError` `unknown-game`, `unknown-variant` or `bad-score` (`context-mismatch` in development).
When a context can no longer be honoured the run counts as free and `outcome.countedAs` says so.

### Challenges, daily, tug
```ts
createChallenge(input: ChallengeInput): Promise<ChallengeView>   // ChallengeError: not-paired | not-duel | too-many | not-found | not-allowed
callChallenge(id)  withdrawChallenge(id): Promise<void>          // stop chasing early; take back an unanswered one
markChallengeSeen(id)  markDailySeen(raftDay): void              // the kit's reveals do this; a reveal of your own must call it
useChallenge(id), useOpenChallenges({ gameId? }): ChallengeView | ChallengeView[]
challengeLink(view)  dailyLink(view): string                     // ready for nav.go() and notify links
useDaily(raftDay?): DailyView | undefined        useShoreline(limit = 30): ShorelineDay[]
pairBand(pairScore): 'ripple' | 'swell' | 'wave' | 'spring-tide'
useKelpTug(): KelpTugWeek
useArcadeLaunch(gameId, rulesVersion): ArcadeLaunch
```

### Comfort, ghosts, sealed pairs
```ts
useComfort(gameId): [ComfortLevel, set]     usePartnerComfort(gameId): ComfortLevel
createInputLog(): { push(step, code), toGhost({ seed, rulesVersion, score }) }   // undefined above 8 KB
encodeInputs(events) / decodeInputs(text)   ghostCursor(blob): { take(step), done(), lastStep }
useGhost(gameId, variantId, 'partner-best' | 'my-best' | { challengeId }, rulesVersion?): GhostBlob | undefined
useSealedPair<T>(scope): { mine?, theirs?, theirsIn, open, put(value), forceOpen() }   // start the scope with your module id
// forceOpen() needs the server: it rejects with OfflineError offline, and never replaces what the partner has put in
```

```tsx
const plan = useSealedPair<number[]>(`arcade-pup-parade:${matchId}:t${turn}`);
if (!plan.mine) return <PlanEditor onLockIn={(moves) => plan.put(moves)} />;
if (!plan.open) return <WaitingForPartner note="Locked in." />;
return <Resolve mine={plan.mine} theirs={plan.theirs} />;        // theirs is undefined if their side was voided
```

### Live rounds
```ts
useVersusLink<E, V>({ gameId, variantId, bestOf?: 1 | 3 | 5, rulesVersion?, soloRuns? }): VersusLink<E, V>
```

Show `<LiveLobby link={link} subtitle="Swell Duel" />` (without `subtitle` it names the variant) while `status` is `idle`, `waiting` or `ended`; otherwise the board in an `ArcadeShell`
with `link={link}`, which adds the countdown, the pause and "Holding your spot". `send` is exactly once and ordered inside
a round, `publishView` is thinned to three a second, `finishRound` ends your half. The kit records the series result.

When the partner goes after you have finished, there is no board to continue: the overlay offers "Count mine as a solo dip"
instead of "Continue solo", keeps the score as a free run, moves the link to `ended`, and does not call `onContinueSolo`.
Pass `soloRuns: false` when a round is not a whole run of `variantId`: then nothing played on the link is ever submitted
as a run (a board finished after "Continue solo" included), and that button is not offered.

### Components
`ArcadeLobby`, `ArcadeShell`, `Hud`, `ResultsScreen`, `ResultCard`, `ChallengeButton`, `ChallengeBanner`, `ChallengeReveal`,
`OpenChallengesList`, `LaunchNotice`, `ComfortPicker`, `LiveLobby`, `PartnerPane`, `SeriesScore`, `SplitScreen`,
`HoldingYourSpot`, `GhostBadge`, `KelpRope`, `GameIcon`, and `useShellOtter(): { cheer(ms?), ouch(ms?) }` for the HUD otter.
Each has an exported `<Name>Props` type. `PartnerPane` fills the box you give it. `ChallengeReveal` is a block: put it inside a `Screen`.

## Do
- Show the results first and call `submitRun` afterwards. Its answer only adds badges and credits.
- Make `runId` when the run starts. Send the comfort level the run started with, and time without pauses.
- Raise `RULES_VERSION` whenever the same seed and inputs could give another score.
- Key your game component by run, so "Dip again" gets a clean board.
- In a live round read `startAt` only to begin. It moves when a round resumes, so keep your own elapsed time.

## Do not
- Do not show "Best" or a partner's score for a sealed run; the banner and the results already say what may be said.
- Do not grant rewards, write feed lines or call `recordOutcome` for runs, challenges, dailies or link series.
- Do not read or write `arcade-kit.*` collections, or change difficulty by comfort without `byComfort` tables.
- Do not start a run from a launch whose `state` is not `play`: `LaunchNotice` has the right words.

## Data

All collections are written by the kit alone.

| Collection | Id | Holds |
|---|---|---|
| `arcade-kit.bests` | `<game>.<variant>.<member>` | `{ score, at, comfort, seed, rulesVersion, runs, hold?, prev?, before?, until? }`; see below |
| `arcade-kit.coopRecords` | `<game>.<key>` | `{ value, better, at }` |
| `arcade-kit.challenges` | `<id>` | the header: game, seed, style, note, status, winner, scores, payDay, pearl, payout, seen |
| `arcade-kit.entries` | `<challenge>.<member>` | chase entries with their try count |
| `arcade-kit.sealed` | `<scope key>.<member>` | `{ v, at }` or `{ void: true, at }`; the server hides it until both sides exist |
| `arcade-kit.daily.<YYYY>` | `<raft day>` | the day's pick, then `both`, `pairScore`, `scores`, `kept` (comfort and lateness for a replay), `seen` (who has opened it) |
| `arcade-kit.weeks` | `<week>.<member or raft>` | `{ knots }` or `{ together }` |
| `arcade-kit.rivalry` | `<game>.<member or raft>` | `{ wins }` or `{ ties, coop }` |
| `arcade-kit.outcomes` | `<key>` | which contests have been counted; `pearl-<day>` names the duel that brought that day's Pearl |
| `arcade-kit.comfort` | `<member>` | `{ levels, pings }` |
| `arcade-kit.ghosts` | `best.<game>.<variant>.<member>`, `ch.<challenge>.<member>` | a `GhostBlob` |
| `arcade-kit.links` | `<game>.<variant>` | the live series, and in `last` how the one before it ended |
| `arcade-kit.drafts` | `<context key>.<member>` | private to its author |

A best set by a sealed run carries `hold` (`d.<day>` or `c.<id>`) and, when there was one, `prev`: the best before it.
Until that pair opens, `useBests` gives the partner `prev` (or nothing) and `useGhost` gives no ghost of it. The next
best in an open run drops both fields. Read bests through `useBests`; it already applies this. It
also holds the best back until I have opened that reveal (`seen`), for at most three days; `DailyView.unopened` says the
same of a day.

A best from a free run may be put into a blind duel with the next tap, so it is not told to the partner while its player is
on the results: the document carries `until` (at most ten minutes) and `before`, and `useBests` shows the partner `before`
until then. The feed line, the ping and the score in the statistics wait on the phone. Leaving `ResultsScreen`, starting the
next run or hiding the app tells everything; sending the blind duel turns it into a `hold` instead.

Chase scores and ghosts are shared documents that the interface keeps quiet; only sealed documents are hidden by the
server. The channel `arcade-kit.vs.<game>` carries live traffic.

## Differences from the spec

**Additions.** `retryRun`, `markDailySeen`; `ArcadeShell` also takes `onRestart` (a "Dip again" row for free runs),
`onContinueSolo`, `onSaveForLater` and `saved`; `VersusLink.solo`; `DailyView.split`,
`mixedRules` and `unopened`; `soloRuns` for a link; `LiveLobby` `subtitle`.

**Boards that save themselves.** `<ArcadeShell saved>` leaves without a question (a live round still asks) and drops
"Applies to your next dip." from the comfort row. Use it for a jigsaw or a sketchbook, not for a scored run.

**Overlays.** `[data-testid="ak-shell"]` is in the page exactly while a game is on screen, and the HUD slot in it carries
`data-keep-clear`: anything the app floats over a game should stay off it.

**Lobby.** The Bests section is left out for a game without variants.

**Settling.** Besides the triggers of spec 4.13, a page that stays open also wakes when the next open challenge expires.

**The daily** can be played on its own day only, and `daily.both` is paid for a pair completed late, as the spec says.
The shoreline reads every year since the Raft was made. A launch link to a day that does not exist or has not come opens the lobby.

**Ids.** Scopes go through the spec's `docKey` rule, so the ones section 5 writes as `c.<id>` and `d.<day>` are stored as
`c-<id>` and `d-<day>`.

**Rewards.** Explicit xp is attached to the couple's grants only (challenge 6, co-op win 6, both dipped 10, milestone 15);
personal grants use the platform's default, and first-Pearl-of-the-day grants carry none.

**Results.** Bests are written with a plain optimistic batch, not a compare-and-set, so a run also counts offline.
Credits that take longer than 1.2 s are paid but not listed in `outcome.rewards`. Two identical submissions within 2 s
count once even without a `runId`.

**Challenges.** The phone that settles grants the couple's part. Each phone claims its own part when its member first
opens the reveal. The "ready to open" push goes out only when the settler was the later of the two dips. The "your turn"
item is removed by the answerer's phone. A void needs the server and never replaces a dip that is already in.

**Blind challenges from a best.** `createChallenge({ first })` seals the stored best when it is that very run, which spec
4.3.2 does not ask for. A game that shows its own results instead of `ResultsScreen` announces a best after 1.5 s; sent
after that (or after the app was in the background) the best, the feed line and the ping are taken back, but a score that
has reached the statistics stays there.

**Daily.** Any phone that sees both dips writes the day's result, and doing it twice changes nothing. An absent partner's
side is voided only when the other one dipped. The push links to the Daily Dip's reveal page when that module is installed.

**Live.** `startAt` changes when a round resumes. "Holding your spot" shows its three buttons at once when the partner
left or the round is void, and after the grace ring only when they went silent. Pausing by button outranks the pause for
an absent partner. After "Continue solo" the board goes on as a free run and `finishRound` submits it.
A partner who still plays the round I left decides it, and the series goes on with me; once they are silent too, the next
ready check lets the round float free. A series that ends while a phone is away is paid and counted on that phone at its
next settling, for up to 14 days.

**Calm effects** are a choice of the device, seeded once from the member's synced setting.

**The together meter** pays out once a week for the couple, not once per game.
