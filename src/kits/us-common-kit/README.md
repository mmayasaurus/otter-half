# Together Common (`us-common-kit`)

The shared ground under every Together feature: who something belongs to, the couple's profile, key dates, links
between features, keepsakes, small comment threads, reactions, thanks, skies, waves, and the one place that asks for
rewards. Import only from `@/kits/us-common-kit`. The kit itself uses nothing but `@/core/*`.

The specification is `docs/specs/us/us-common-kit.md`. Everything that differs from it is listed under
[Differences from the spec](#differences-from-the-spec).

## Start here

```tsx
import { useUs, WaveLanding } from '@/kits/us-common-kit';

export function DatesRoot() {
  const { me, partner, profile, today } = useUs(); // once, in the feature root
  return <Screen title="Dates">{/* … */}<WaveLanding /></Screen>;
}
```

`useUs()` tells the plain functions (`keep`, `moment`, `sendWave`, `giveThanks`, `handoff` …) who is holding the phone
and runs the daily housekeeping. Every hook here also does the first part. A plain function called before any of them
throws `us-common-kit: call useUs() first` in development and does nothing in production. `partner` is `null` until the
second person joins: nothing throws then, and what needs a partner shows or does nothing.

## Do and don't

- **Do** describe your object once as a `UsRef` and pass the same one to threads, reactions, stamps and keepsakes.
  Only `module`, `kind` and `id` identify it; `title` and `emoji` may change.
- **Do** serve `/f/<your id>/<kind>/<id>` for every kind of ref you create. `openRef` and every notification go there.
- **Do** call `done()` on a handoff when the form is saved **and** when it is cancelled.
- **Do** pass `quiet: true` to `moment()` for heavy content, and `depth` to `keep()` for every answer.
- **Don't** pass `quiet: true` just because a kind has no feed line: it cancels the reward. To pay without a line, for
  something only one of you can see, pass `noFeed: true`.
- **Don't** call `rewards`, `activity` or `stats` from a Together feature. Fire a `moment()`.
- **Don't** fire `jar.note`, `thanks.stamp`, `milestone.reached` or `milestone.small`: the kit does.
- **Don't** put private words in a ref's title or a moment's `text`. Both reach notifications or the feed.
- **Don't** write to `us-common-kit.*` yourself, and don't store "mine" or "yours": store a member id or `'both'`.
- **Don't** treat a held thank-you as a secret. It is hidden by the hook, not by the server; use the Seal Kit.
- **Don't** add "seen", "last active" or a history of skies. Leaving those out is deliberate.

## API

Types are all exported and documented in `types.ts`.

### Who

```ts
type Who = MemberId | 'both';
whoLabel(who, me: MemberId): 'mine' | 'yours' | 'ours'
whoName(who, me: Member, partner: Member | null): string      // "Mine", "Sam's", "Ours"
whoColor(who): string                                         // CSS colour; a blend for 'both'
<WhoChips value onChange allowBoth? label? size?: 'sm' | 'md' />   // radio group
<WhoDot who size? label? />                                   // split in two for 'both'
```

### Profile and numbers

```ts
useTogetherProfile(): [TogetherProfile, (patch: ProfilePatch) => void]   // null in a patch removes a field
<ProfileSheet open onClose focus?: 'since' | 'places' | 'week' />
useUsNumbers(): Record<UsNumber, number>                                 // for the two of you, never per person
```

### Key dates and milestones

```ts
useKeyDates(q?: { includeRemoved? }): KeyDate[]     // next first; past one-offs last; includes 'together-since'
saveKeyDate(d: KeyDateInput): Promise<string>       // with an id it patches; '' when the day or title is unusable,
                                                    // or 'together-since' is before 1900
removeKeyDate(id) / restoreKeyDate(id): Promise<void>
nextOccurrence(d, today): Occurrence                // also exported as nextKeyDate
daysTogether(since, today): number
milestones(since, from, to): Milestone[]
nextMilestone(since, today): Milestone | null
```

### Refs and handoffs

```ts
refKey(ref): string                    // stable, at most 56 characters
refLink(ref): string                   // '/f/<module>/<kind>/<id>'
openRef(ref, { thread? }?): void       // thread: true also opens its comments
<RefChip target size? onPress? />      // plain text while the target feature does not exist
canHandoff(to, action?): boolean       // hide the button when false
handoff(h: Handoff): void              // private draft, then navigates
useHandoff(action): { draft, done } | null
```

| action | to | opens |
|---|---|---|
| `new-event` | `us-calendar` | `/new` |
| `add-items` | `us-lists` | `/add` |
| `new-memory` | `us-memories` | `/new` |
| `new-pick` | `us-picks` | `/new` |
| `compose` | `us-chat` | `/` |
| `new-note` | `us-bottles` | `/new` |
| `new-thanks` | `us-jar` | `/new` |

A draft lives for ten minutes and is private: the partner's phone never receives it.

```tsx
{canHandoff('us-calendar', 'new-event') && (
  <Button onClick={() => handoff({ to: 'us-calendar', action: 'new-event',
    draft: { title: idea.title, minutes: idea.minutes, kind: 'date', from: ref } })}>Schedule it</Button>
)}

// on the Calendar's "/new" screen
const h = useHandoff('new-event');
useEffect(() => { if (h) setTitle(h.draft.title); }, [h]);
const save = async () => { await createEvent(title); h?.done(); };
```

### Keepsakes

```ts
keep(k: KeepInput, { auto? }?): Promise<{ ok: true; id } | { ok: false; reason: 'heavy' | 'invalid' }>
unkeep(source) / setMySide(source, line | null): Promise<void>
isKept(source): boolean / useIsKept(source): boolean
useKeepsakes(q?: KeepsakeQuery): Keepsake[]          // newest day first
onThisDay(all, today): Keepsake[]
```

One keepsake per source, however often and from whichever phone it is kept. `keep` refuses answers of depth 3 or 4 or
of unknown depth, anything from `us-raft-check`, any `talk-later` source and anything marked `heavy`. With
`auto: true` it never touches one that exists, not even one somebody removed.

```tsx
const r = await keep({ kind: 'answer', depth: prompt.depth, day: today, title: prompt.text, by: 'both', source: ref });
if (!r.ok) toast('This one stays between you two');
```

### Threads and reactions

```tsx
<ThreadButton target={ref} compact? onOpen? />       // has its own sheet unless onOpen is given
<ThreadSheet target={ref} open onClose />
useThread(ref): Comment[]                            // oldest first
useThreadCount(ref): number
postComment(ref, { text? , sticker? }): Promise<string>   // the id, '' when there is nothing to post
removeComment(id, { undoMs? }?): Promise<void>       // my own; with my last one gone, so is the partner's notice,
                                                     // at once or once `undoMs` has passed without an Undo
<ReactionRow target={ref} palette? size? align? />
useReactions(ref): { mine?, theirs? }
react(ref, emoji | null): Promise<void>              // the same emoji again clears it
```

### Thanks

```ts
giveThanks(t: ThanksInput): Promise<string>          // '' when unusable
takeBackStamp(about) / openThanks(id): Promise<void>
canOpenThanks(t, today): boolean
useThanks(q?: ThanksQuery): ThanksView[]             // sealed: true hides the words from their reader; asking by
                                                     // `about` leaves sealed notes out for them
<ThanksStamp about to compact? />                    // draws the right side for whoever is looking
<CurrentChips value onChange />
CARE_CURRENTS
```

```tsx
<ListRow title={job.title} trailing={<ThanksStamp about={ref} to={job.doneBy} compact />} />
```

### Sky

```ts
useSky(member): Sky | null                           // null once it has expired
setSky(s: SkyInput, { hours?, tell? }?): Promise<void>    // 8 hours by default
clearSky(): Promise<void>
skyOf(data, nowMs): Sky | null
<SkyBadge member size? showEmpty? />  <SkyGlyph kind size? />
SKY_KINDS, HELP_TAGS
```

### Waves

```ts
sendWave(preset, about?): Promise<'sent' | 'held-for-quiet-hours' | 'cap-reached' | 'too-soon' | 'no-partner'>
useWavesLeftToday(): number                          // of WAVE_CAP, 3 a day across all of Together
useIncomingWaves(): { waves, markSeen(), markSeenUpTo(at) }
<WaveButton about? presets? variant? label? />
<WaveLanding />                                      // mount once per feature root
```

### Moments

```ts
moment(kind, { key?, about?, text?, quiet?, noFeed?, n? }?): void
hasMoment(kind, key): boolean
US_MOMENTS                                           // the whole table, for the economy's owner
```

Safe offline, from both phones and more than once. For anything that should pay the couple once, pass the same `key`
from both phones; without one, once-only kinds use `refKey(about)`.

```tsx
moment('date.done', { key: plan.id, about: ref });   // on each phone, when it sees that both marked it done
```

### Two Skies, clocks and art

```ts
<TwoSkies compact? />                                // null unless you are apart or your clocks differ
timeForBoth(at): TimeForBoth
zoneClock(at, tz): ZoneClock
skyPhase(hour): SkyPhase
isQuietAt(at, place | undefined): boolean
<Sticker id size? />  <StickerGrid onPick />  STICKERS
<SyncWave pending size? />                           // put it next to anything that may not have synced
```

## Data

All shared unless marked private. Only the kit writes these.

| Collection | Ids | Holds |
|---|---|---|
| `us-common-kit.profile` | `main`, `numbers` | the profile; counters that only go up |
| `us-common-kit.dates` | new id | `KeyDate`, soft-deleted with `deletedAt` |
| `us-common-kit.keepsakes` | `k.<refKey>` | `Keepsake` |
| `us-common-kit.comments` | new id | `{ key, target, by, at, text? or sticker?, editedAt?, deletedAt? }` |
| `us-common-kit.reactions` | `<refKey>.<memberTag>` | `{ key, by, emoji, at }` |
| `us-common-kit.thanks` | new id; stamps `s.<refKey>.<memberTag>` | `Thanks` |
| `us-common-kit.sky` | member id | `Sky`; replaced whole, never a history |
| `us-common-kit.waves` | `w.<memberTag>.<day>.<1 to 3>` | the three ids are the daily cap |
| `us-common-kit.handoffs` (**private**) | new id | `{ to, action, draft, at, expiresAt }` |
| `us-common-kit.marks` | `m.<kind>.<hash>` | `{ k, d }`, one per keyed moment |

Synced settings per person: `us-common-kit.threadSeen`, `us-common-kit.waveSeenAt`. On the device only: daily moment
counts, the housekeeping guards, "keep my zone" answers, a copy of `waveSeenAt`, and which inbox lines this phone sent.

`profile.sinceSetAt` is stamped by the kit whenever `togetherSince` changes. The sheet saves a date after a pause, on blur
or when it closes, never while it is being typed.

Once a day, when online and caught up, `useUs()` seeds my place, keeps and announces milestones of the last seven days
(for a date that has stood overnight), and deletes my expired sky and drafts, my waves older than a week, and dates and keepsakes removed over 30 days ago.

## What the platform does and does not do

- **Quiet hours.** Mine come from `useNotifyPrefs()` of `@/core/notify`; `useUs()` mirrors them into
  `places[me].quiet` a few seconds after opening, and senders assume 21:30–08:00 until it has. A quiet tide is never
  mirrored: only its owner knows. A wave's notice is written at once whatever the hour. Holding a push back is the
  notification kit's business; holding the landing card back is this kit's.
- **Rejected writes** are rolled back and announced by the platform. The thread also puts refused words back in the box.
- **Two time zones.** Kinds keyed by local day can have two keys on one date. The platform's daily caps bound that.

## Differences from the spec

Added:

- `noFeed` on `MomentOpts`: pays and counts, posts nothing (asked for by `us-lists`, for a run on a private list).
- `markSeenUpTo` on `useIncomingWaves`, and `pending` on what `useKeepsakes` returns.

Changed:

- Opening a thread removes the "wrote on" line from **my** inbox only. The spec says `notify.clear`, but that empties both
  inboxes, so my open sheet would delete the line waiting for a partner who has not read my comment.
- The feed line of a milestone links to `/f/us-almanac/milestone/<id>`, which has the screen. The keepsake's source, the
  reward keys and the marks stay under `us-common-kit`.
- A changed "together since" is not acted on until the next local day, and at least six hours later. A slip that is put
  right the same day therefore pays, posts and keeps nothing. A milestone that falls on the day the date is set is
  noticed the next morning (the Almanac celebrates it at once by itself). The same check moves milestones kept earlier to
  the days they now fall on, and deletes those that have not come yet unless somebody has written on them.
- A milestone's reward and feed line stay keyed by its id alone, as the Almanac expects: once for the two of you, ever.
  If a wrong date stands overnight and pays for a milestone, the real one is still kept and celebrated, but not paid again.
- A stamp pays and counts once per thing stamped, however often it is taken back and given again.
- Taking a comment or a stamp back removes only the line I sent, never the partner's line waiting in my inbox.
- Text is cut between whole characters, and a shortened title in the feed ends in "…".
- Housekeeping waits until the phone is online and caught up, so that "no profile yet" is never a guess.
- `list.packed` always asks for its Pearl. The Lists spec wants it only when both people packed; the kit cannot know.

Asked for and not built: `takeBackThanks` (`docs/requests/us-jar--take-back-thanks.md`). It needs compare-and-set, which
this kit does not use, and the Jar's own spec has it under "Later".

Later, as the spec says: 20 more stickers, a fuller Two Skies, more handoffs, a shared date editor, typing and photos in
threads, month echoes, bucketed comments.

## Working on the kit

```bash
node scripts/check.mjs us-common-kit
node scripts/play.mjs us-common-kit        # two phones on the demo page
```

The demo is `/src/kits/us-common-kit/dev/demo.html` on the dev server; `?only=thanks,sky` shows some parts and
`?theme=dark` fixes the theme. Rules live in the `*Rules.ts` files and are pure; stores carry them out. `testing/` is an
in-memory SDK shared by both people, for this kit's own tests.

Put any sheet or dialog that hangs off a small button inside `ui/Overlay.tsx`: React would otherwise pass the taps in it
on to a tappable row around the button.
