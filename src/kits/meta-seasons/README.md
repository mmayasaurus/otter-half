# The Almanac (`meta-seasons`)

The Raft's year: seasons, moon and small tides, Raft Day, the couple's own days, and four season paths.
Import from the facade, never from this folder:

```ts
import { useAlmanac, seasonalPick, isActive } from '@/core/almanac';
```

Spec: `docs/specs/meta/meta-seasons.md`. Demo with every screen, no sign-in needed:
`/src/kits/meta-seasons/dev/demo.html` (`?state=walking&at=/almanac/paths&as=wren&theme=dark` opens one screen;
states: new, locked, walking, tide, yours, glow, walked, solo).

## For feature authors: the three calls you need

**1. Float what suits today.** Tag your content, then pick. Nothing is ever hidden.

```ts
import { seasonalPick } from '@/core/almanac';

const [today] = seasonalPick(unseen, `us-daily:${raftId}:${day}`, 1, { day });   // one item for a shared day
const shelf = seasonalPick(SHELF_ITEMS, 'pet-market:shelf-2', undefined, { keepOrder: true });  // whole shelf, lifted
```

The same pool order, seed, day and Raft settings give the same result on both phones. For something the two of you
share, pass the day stored in the shared document, not each phone's own today.

**2. Ask whether something is on.**

```ts
const snowBoard = isActive('tide.first-slides');     // also: 'moon.full', 'moon.low-low', 'raft-day', 'season.winter'
const { season, tags, headline } = useAlmanac();     // tags.includes('low-low'), headline?.title
```

**3. Check your tags in a content test.**

```ts
import { ALMANAC_TAGS, isAlmanacTag } from '@/core/almanac';
for (const q of QUESTIONS) for (const tag of q.tags ?? []) expect(isAlmanacTag(tag) || OWN_TAGS.has(tag)).toBe(true);
```

| Do | Don't |
|---|---|
| tag generously, leave most content untagged | hide content because it is out of season |
| write dates in words | show a countdown to a tide, a path gift or a day |
| read `useEarnedItems()` to put items in the Cove | sell a `'gift-only'` item, or grant items yourself |
| use `getAlmanac(day)` outside React | compute a season, moon phase or hemisphere of your own |
| treat the path as the Raft's | say which partner earned a step, or who has not answered |

## Public API

Calendar, live or pure:

```ts
useAlmanac(): AlmanacNow                       getAlmanac(day?): AlmanacNow
isActive(eventId, day?): boolean               almanacBetween(from, to): AlmanacEntry[]
useAlmanacYear(fromMonth?, months = 12): AlmanacEntry[]
useAlmanacSettings(): [AlmanacSettings, (patch: { hemisphere?, names? }) => Promise<void>]
seasonOn(day, hemisphere)   seasonKeyOn(day, hemisphere)   seasonLabel(season, names)   firstMonthOfSeason(season, hemisphere)
guessHemisphere(timeZone)   moonAt(ms)   moonTideOn(day)   moonPeaksBetween(from, to)   tideWindow(tideId, year, hemisphere)
raftDayNumberOn(day, pairedDay)   raftDayDate(n, pairedDay)   yourDayOn(day, d)   nextOccurrence(d, from)
```

Picking: `seasonalPick(pool, seed, n?, { share?, keepOrder?, day? })`, `rankSeasonal(pool, { strong, soft }, seed, n?, opts?)`,
`ALMANAC_TAGS`, `isAlmanacTag(tag)`.

Paths, days and gifts:

```ts
useSeasonPath(): { active, steps, claimable, claim(step, pathId?), claimAll(pathId?), shelf, switchTo(pathId), open, opensOn,
                   progress, stepsToday, explicit, allWalked }
PATHS, PATH_STEPS (28), PATH_HEADLINE_STEP (24), ALMANAC_ITEMS (32)
useYourDays(): { days, canAdd, add(d), update(id, patch), remove(id), next(id) }      YOUR_DAYS_MAX (6)
usePrepPrompts(): PrepPrompt[]                 // private to the preparing phone; includes dismissed ones, flagged
useRaftDay(n?): RaftDayInfo | null             useRaftDays(): RaftDayInfo[]            // newest first
useEarnedItems(): EarnedItem[]                 hasEarned(itemRef)
catalogStatus(itemRef, day?): 'gift-only' | 'catalog' | 'not-almanac'
```

Components: `SeasonBadge { size?, showMoon?, onPress? }`, `TodayRibbon`, `SeasonPathCard`, `PathTrail { pathId, window?, onStep? }`,
`MoonGlyph { age, size? }`, `DayGarland { kind, label?, width? }`, `PrepCard { prompt }`, `YourDaysEditor`,
`SeasonQuestionSheet { open, onClose }`, `AlmanacScreen`, `AlmanacRuntime`,
`almanacSlots { homeCard, settingsSection }` (both are hooks).

For the goods kit: a claim is the record that the Raft owns an item. Materialise each `useEarnedItems()` entry once,
under the id `almanac:<claimId>`.

## In the shell

`shell.ts` adds the route `/almanac/*`, the runtime (`app.overlay`, order 40), one home card (`home.cards`, order 30), the
settings section (`settings.sections`, order 70) and suggestions for the report (`meta-recap.sources`). A home that takes
cards as hooks uses `almanacSlots.homeCard` and drops the block; never both.

Routes: `/almanac`, `/almanac/tide/:tideId`, `/almanac/paths`, `/almanac/paths/:pathId`, `/almanac/days`, `/almanac/days/new`,
`/almanac/days/:id`, `/almanac/raft-days`, `/almanac/raft-days/:n`.
The gear in the Almanac opens `/settings?at=almanac`, which scrolls to this section.

## Data

All under `meta-seasons.*`; ids are deterministic, so both phones may write the same document. Shapes: `docs.ts`.

| Collection | Id | Written by | Notes |
|---|---|---|---|
| `settings` | `raft` | merge; `pairedDay` with `ifRev` | hemisphere, names, guesses, pairing day |
| `state` | `raft` | merge | the picked path |
| `steps.<pathId>` | `<day>.s1`, `.s2`, `.hold` | plain set | one document is one step |
| `claims` | `path.<pathId>.<n>`, `tide.<slug>`, `tide.<slug>.<year>` | `ifRev: 0` | compare-and-set, so a gift opens once |
| `washed` | `tide.<slug>.<year>` | merge | the tide left something |
| `yourdays` | random | set, merge | up to six |
| `raftday` | `<n>.<memberId>` | sealed with `rd-<n>` | the monthly answers |
| `marks` | see `MARK` | plain set | things said once; `raftday.settled.<n>.<memberId>` and `catalog.<tideId>` (below) |
| `prep`, `mine` | per member | private | plan notes; what this member has seen |

`runner.ts` does everything nobody taps for; every task can run twice and on both phones at once. A claim is written
first and paid second, and opening never waits for the payment. `claimAll` starts
the payments after its last claim, because writes leave a phone in order. If the app dies in between, `repairClaims` pays it on the next launch of either phone, once.
A claim that cannot be paid never holds up the others. A finished path saves its keepsake card before its mark, so a
failed save is tried again.

**Raft Day notices.** The request (`raftday.answer`) and the day's own notice share the tag `raftday.<n>`; the news that both
answers are in has `raftday.<n>.reveal`. After the reveal each phone clears `raftday.<n>` for both members once
(`settleRaftDay`), so two people who sealed without knowing of each other are left with nothing waiting. Whoever answered
second tells the first.

**The catalog.** Once a tide's gift may be sold, a mark says so. `catalogStatus` reads the mark first, so moving the Raft to the
other hemisphere never takes an item off sale. `saveSettings` and `confirmSeasons` write due marks before they move it.

**Dates.** Month and day of a Your Day are always written together, and a day that does not exist in its month is read as
that month's last.

**Words not sent yet** (`drafts.ts`) stay on this phone, in the preference `meta-seasons.drafts`, keyed by member: a Raft Day
answer until it is sealed, a plan until it is saved. If the answers open while one of us is still typing, the unsent words are
shown until they are let go.

`snap.now`, `yourDays`, `earned` and `settings` keep their identity until something in them changes, so they are safe
as effect and memo dependencies.

## Outside calls

All of them go through `ports.ts`. `wiring.ts` (loaded by the runtime) connects: `rewards.grant` / `preview`, `notify.send` /
`resolve`, `feed.post`, `bumpStat`, `keepsakes.saveCard`. `Runtime.tsx` feeds the live values: fourteen days of `useDayRecords`,
`useUnlock('meta.season-path')`, `useMutualSwitch('packs.holidays')`. Until the runtime is up a claim stays unsettled and is
paid later. `setAlmanacPorts(partial)` puts fakes on top, for tests and the demo.

Two-phone scenario: `node scripts/play.mjs meta-seasons`. It drives `window.__almanacDev` (`dev/handle.ts`), which exists
only in development builds.

## Where this differs from the spec

- `AlmanacRuntime` and `AlmanacScreen` in the public API are small lazy wrappers, so asking for a season does not load the
  screens. `AlmanacRuntime` therefore returns `ReactElement | null`; it still draws nothing.
- `useAlmanacYear` takes an optional second argument `months`. `PrepPrompt` has `dismissed`.
- The `unlock` port may carry `opensOn` (from `useUnlock`), which is the date in the locked state.
- `/almanac/tide/:tideId` opens the year view with that tide's sheet, so a notice can link to the gift.
- When paths are locked and a small tide has washed up, home shows the calendar card (priority 65). The spec names only a
  headline there, but the gift would have had no way home.
- The year of a Your Day is chosen from a list, not with a stepper: a birth year is too many taps away.
- The private `mine` document also keeps `seasonSeen`, for the badge that turns over once per season.
- Small tides wash up for any stamped day in the fourteen-day chart, so a weekend spent offline still leaves its gift.
- The feed line about a tide's gift is posted only the first year; later years bring Shells.
- The step counter is bumped under two names, `meta-seasons.steps` (this spec) and `meta-seasons.pathSteps` (the Logbook's).
- `useSeasonPath().open` is also true once any step exists, so the trail does not flicker shut while the reward kit loads.
- The `path` variable of a `season-step` suggestion is the bare name ("Greenwater"): the recap's own sentences add "path".
- While somebody is ashore, `season.beat` is not sent to either of you (`hold` port, `shouldHoldAppNotice` of `@/core/days`).
- The `resolve` port takes a second argument, `'me' | 'both'`: a gift one partner opens clears the notice on both phones.
- Kind and whose day are chips, not a segmented control: "Anniversary" did not fit at 360 px.
- `raftday.reveal` has a tag of its own (the spec gives it the tag of the request), because clearing the request on both phones
  would otherwise clear the news too. It is also sent when both sealed offline.
- After a switch the path shows only today's steps that are its own and names the path that has the others. `stepsToday` in the
  public API still counts the day over all paths.
- Closing a sheet that has an address (`/almanac/days/:id`, `/almanac/tide/:tideId`) is one step back, so it returns to where the
  link was followed from. A bare `/almanac/tide` goes to `/almanac`.
- "Earlier" sits in the head of the first month, not in a row of its own.
- Known gap at 200% text on a 360 px phone: long words in a list row still break mid-word. That comes
  from the core row; it is asked for in `docs/requests/meta-seasons--large-text-row-icon.md`.
- `claim()` and `claimAll()` resolve once the gifts are opened; the wallet may follow a moment later.
- Nothing from the v1 list or its "cut in this order" list was cut.
