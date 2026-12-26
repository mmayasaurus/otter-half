# meta-recap: Tide Report

Once a week a report of three cards (a moment, a number, an idea), a card for every Raft Day, one keepsake after the
first season, and three cards for a member who comes back after a few days. Everything is composed on the phone by pure
functions, stored once, and reads the same on both phones.

It has no `@/core/*` facade. The app reaches it through `shell.ts`; another kit talks to it through the shell slot
`meta-recap.sources`. Only tests, demo pages and `meta-home` have a reason to import `@/kits/meta-recap`.

## Offer something to the report

Add a block to your own `shell.ts`. It renders nothing, and it does not import this kit.

```tsx
// shell.ts   blocks: { 'meta-recap.sources': [{ id: 'crates', load: () => import('./blocks/RecapSource') }] }
interface Props {
  offerSuggestions(providerId: string, c: readonly { cls: 'crate'; ref: string; vars: { title: string }; link: string }[]): void;
}
export default function RecapSource({ offerSuggestions }: Props): null {
  const next = useNextCrate();
  const { id, title } = next ?? {};
  useEffect(() => {
    offerSuggestions('my-kit', id && title ? [{ cls: 'crate', ref: `crate:${id}`, vars: { title }, link: '/welcome/crates' }] : []);
  }, [id, title, offerSuggestions]);
  return null;
}
```

| Prop | What it takes |
|---|---|
| `offerSuggestions(providerId, list)` | candidates for card three; replaces that provider's last offer |
| `offerFresh(providerId, list)` | `{ ref, key, vars, link }`, best first, for the welcome-back card "Something new on the water". Keys: `ashore.new.event` and `ashore.new.feature` (`{title}`), `ashore.new.bond` (`{n}`) |
| `offerFavouriteQuestion(fn)` | `(fromMs, toMs, seed) => Promise<{ text, link? } \| null>`: the prompt of one kept question, never an answer |
| `offerPairedAt(ms)` | ignored; kept so that older blocks do not break |

| `cls` | `vars` its lines use | Weight |
|---|---|---|
| `crate` | none | 90 |
| `day` | `label`, `weekday` | 80 |
| `season-step` | `path` (without the word "path") | 70 |
| `feature` | `title`, `minutes` (optional) | 60 |
| `date-idea` | none | 50 |

`ref` must be stable (`crate:3`): a ref is not repeated for four reports. A candidate whose variables fit no line gets
an evergreen line. Both partners read this card: never offer something that would spoil a surprise.

On a Raft of one the lines come from the `suggest.<cls>.solo` banks, and a feature with `needsPartner` is left out.

The kit fills `feature`, `day` and `season-step` itself from `@/core/registry` and `@/core/almanac` (`defaults.ts`).

## Screens and blocks

| Where | What |
|---|---|
| `/report` | the shelf: newest report, latest Raft Day, first season, earlier reports, settings |
| `/report/2026-W52` | one report: card by card on the first visit, stacked later |
| `/report/raft-day/2026-12` | the Raft Day card; its button opens `/almanac/raft-days/<n>` for the answers |
| `/report/first-season` | First Season Together |
| `app.overlay` | `RecapHost`: draws nothing, looks whether something is due |
| `home.top` / `home.cards` / `settings.sections` | welcome back (10) / Raft Day (5), first season (6), report (10) / Tide Report (65) |

A home that takes hooks instead of slots gets `recapSystemCards` and `useAshoreCards`. Use one path, never both.

## API (`@/kits/meta-recap`)

```ts
// hooks
useTideReport(week?: string): TideReport | null                 // names filled; default: the most recent due week
useTideReportState(week?: string): TideReportState              // { status, report, reactions, kept, cardId?, opened, react(r), keep(), markOpened() }
                                                                // status: 'loading' | 'none' | 'skipped' | 'provisional' | 'ready'
useReportList(): { week; reportDay; from; to; kept }[]          // ready reports, newest first
useRaftDayCard(month?: string): RaftDayCardState                // { status, card, reactions, cardId?, opened, react(r), markOpened() }
useReportSettings(): { dow; weekly; set(patch): Promise<void> } // for the Raft; dow 0 = Sunday
useAshoreCards(): ReportCard[] | null                           // my welcome-back cards while they are showing
useWelcomeBackSetting(): [boolean, (on: boolean) => void]       // private to me
recapSystemCards: readonly (() => HomeCard | null)[]

// components
<RecapHost /> <TideReportScreen params?={{ '*': '2026-W52' }} /> <AshoreCards /> <ReportDaySetting />
<RaftDayCard month?="2026-12" variant?="home" | "full" />
recapSettingsSection: SettingsSection                           // id 'recap', order 65

// setup (tests and demo pages)
configureRecap(w: RecapWiring): void                            // later fields win, suggestion providers add up

// pure: no clock, no randomness, no locale
composeReport(input: ReportInput): TideReport
weekHasActivity({ feed, marks }): boolean                       // false = the week is skipped
scoreMoment(item, members): number | null                       // null = cannot be the moment
pickNumber(numbers, prevNumbers, history, seed): { id; variant; r? } // 'one' | 'exact' | 'past' | 'plain'
pickSuggestion(candidates, history, seed): SuggestionCandidate
composeRaftDay(input: RaftDayInput): RaftDayCardData
composeFirstSeason(input: FirstSeasonInput): KeepsakeCard
composeAshore(input: AshoreInput): [ReportCard, ReportCard, ReportCard]
nextDueReport({ today, dow, weekly, createdDay, lastReportDay }): { reportDay; week; days } | null
previousRaftDay(day, pairedDay): DayKey
isReportable(item, hiddenModules?): boolean
fillCard(card, names): ReportCard                               // fills '{actors}'
toKeepsake(report, names, reactions): KeepsakeCard
hash32(text): number                                            // FNV-1a
RECAP_CONFIG
```

## Data

| Document | Who | Written |
|---|---|---|
| `meta-recap.reports/{2026-W52}` | shared | once, compare-and-set; then only `reactions` and `kept` |
| `meta-recap.raftdays/{2026-12}` | shared | once, compare-and-set; then `effects`, `cardId`, `reactions` |
| `meta-recap.specials/first-season` | shared | once, compare-and-set; then `effects`, `cardId` |
| `meta-recap.settings/raft` | shared | `{ dow, weekly }`, last write wins |
| `meta-recap.me/{memberId}` | **private** | last open day, opened marks, tucked-away tiles, welcome-back state |

Pref on the device: `recap.pendingKeep`. Counters: `meta-recap.reports`, `meta-recap.kept`, `meta-recap.raftdays`.
Keepsake kinds: `recap.week`, `recap.raft-day`, `recap.first-season`. Shapes are in `types.ts`.

Whoever opens the app first on a report day composes; the other phone shows that document. At sea a phone shows its own
provisional report until the stored one arrives. A week in which nothing happened is stored as `skipped`, without a word.

Keeping is a plain merge, so it works at sea. The counter behind the Keystone "shelf" is bumped only by the phone whose
compare-and-set wrote `kept.counted`; a keep made without signal is counted on the next run.

## Rules to keep

- Do put every new line into `strings.ts`; `copy.lint.test.ts` reads all of them.
- Do pass every feed item through `isReportable`. The composers do it again, on purpose.
- Don't add a number for one partner, a comparison between weeks, or the length of an absence. `privacy.test.ts` has the
  sentences that must never appear.
- Don't say that something was not tried yet. Many modules leave no trace we may read; `copy.lint.test.ts` has the words.
- Don't put a button where Next was. A thumb that taps on after the last card must not close anything.
- Don't tell the partner about opening, keeping or coming back.
- Don't grant, notify or post for a Raft Day. The Almanac does.

## Working on it

Demo without a session: `/src/kits/meta-recap/dev/demo.html?view=home` (the views are listed at the top of `demo.tsx`).
`store.ts` is the engine. It sees the world only through `port.ts`: `platform.ts` (documents, clock) and `sources.ts`
(the other kits) are live, `testing/fake.ts` is two phones on a manual clock. In dev builds `window.__recapDev`
has `shiftClock(ms)` and `run()`; the two-phone scenarios use them:
`node scripts/play.mjs meta-recap`, and a report day at sea with `--file src/kits/meta-recap/dev/sea.play.mjs`.

## Where this differs from the spec

- **Files.** Shell blocks are one-line files in `blocks/` that load `live.ts` first, so that screens can also run on the
  fake engine. The fake is `testing/fake.ts` (`createFakeRaft`), not part of `platform.ts`.
- **Tuck away.** Home slots have no dismissal of their own, so the tiles have a button and a private `tucked` mark here.
- **First Season notice** reads "Your first season is in the Logbook": the spec's title is over the 36 characters of the lint.
- **First Season card** holds at most six lines, the Logbook's limit; the milestones take the room that is left.
- **Welcome back.** The card from the Wake always uses the wording for one, so it never shows a count.
- **Gated items** carry `FeedItem.gated`. One partner's `care.`, `goal.`, `habit.` and solo-play kinds count as gated
  too, for posts that never went through a share gate.
- **Order of a run.** The weekly report comes before the welcome, so that a welcome on a report day can point at it.
- **Round numbers** have a fourth wording, `exact`, for landing on one; `past` is only for going beyond it. A total that
  was 0 last time is not celebrated, because it may be a counter nobody read before.
- **Suggested features.** The spec's lines say that a feature was never opened. The kit drops what it can see in use
  (past reports, `useRecentlyPlayed` and the Logbook's `useTriedModules`), and the lines claim nothing.
- **While somebody is ashore** the weekly report comes without a notice, for both (`sharedLoopsPaused` of `@/core/days`).
- **Wake numbers** come from `useWakeTotals()`, not from stats. It counts moments of weight 2 and 3, hence "Big ripples".
- **"Tide Reports kept"** counts the kept reports themselves; the Logbook also holds pages of other kits.
- **An idea on the welcome-back card** is titled "An idea for the water", and never names a length in minutes.
- **One number waits for its counter.** "Questions opened together" reads 0 until somebody counts it
  (`docs/requests/meta-recap--questions-from-us.md`), and a 0 is never picked.
