# World and Lore Pack (`pet-world-kit`)

The world around the Cove: its moon, tide and seasons, eight places to paddle to, sixteen neighbours, sixty-four
things to find, sixty fact cards, twelve things to pack, the story composer that turns a voyage into a short tale,
and the shared logs behind them. A kit: it has no screen of its own.

Spec: `docs/specs/pet/pet-world-kit.md`. Everything is imported from `@/kits/pet-world-kit`.

Gallery (no sign-in): `http://127.0.0.1:5173/src/kits/pet-world-kit/dev/demo.html`, with
`?view=places|tides|neighbours|finds|facts|stories|world`, `&theme=dark`, `&place=old-pilings`, `&from=4`, `&still=1`. For stories also
`&hour=night` and `&left=tg-tall-hall` (every other find of that place has been seen).

## What is inside

| Part | Amount |
|---|---|
| Places (`DESTINATIONS`) | 8, each with 8 finds, 3 or 4 neighbours, side finds and a drawn scene |
| Neighbours (`NEIGHBOURS`) | 16, each with 12 lines, a portrait in 3 poses and a two-note cue |
| Finds | 64, each with a story beat, a question and 3 replies that nudge traits |
| Fact cards | 60 (the target; no floor was used) |
| Satchel items | 12 |
| Season tracks, hidden coves | 4 tracks of 6 steps; 13 coves, the first 3 playable |

## Clock

```ts
moonPhase(at: Date): MoonPhase                    // { fraction, name, ageDays, illumination }
tideState(at: Date): TideState                    // { level, height, lowLowWindow, windowEndsAt?, nextLowLow }
coveSeason(at: Date, hemisphere: Hemisphere): CoveSeason
timeOfDay(at: Date): TimeOfDay                    // device-local hour
timeOfDayForHour(hour: number): TimeOfDay
storyTide(at: Date): TideLevel                    // what to store on a voyage: 'low-low' for the whole 48 h window
backdropTide(level: TideLevel): 'low' | 'mid' | 'high'     // for FloatBackdrop and DestinationArt
coveClock(at: Date, hemisphere): CoveClock        // all of it, plus label: "Waxing moon. Tide going out. The Welling."
useCoveClock(hemisphere): CoveClock               // live: every 5 minutes and when the tab comes back
SEASON_NAMES: Record<CoveSeason, { name, inText, blurb }>
<MoonGlyph fraction={clock.moon.fraction} size={20} />
```

```tsx
import { MoonGlyph, backdropTide, useCoveClock } from '@/kits/pet-world-kit';

const clock = useCoveClock(settings.hemisphere);
<FloatBackdrop timeOfDay={clock.timeOfDay} tide={backdropTide(clock.tide.level)} kelp={0.6} />
<MoonGlyph fraction={clock.moon.fraction} />
{clock.tide.lowLowWindow && <Chip>Low-low tide. The far pools are open.</Chip>}
```

The moon is the mean one, right to within about a day. The tide is invented but regular.

## Places

```ts
DESTINATIONS: Destination[]                       // 8, in order
destination(id: string): Destination              // throws on an unknown id
destinationStatus(d, ctx: PlaceContext): DestinationStatus    // { known, open, blockers, opensAt? }
availableDestinations(ctx: PlaceContext): Destination[]       // the open ones
blockerText(b: Blocker, at: Date): string         // "Opens at 21 tides together. You are at 12."
<DestinationArt id width height timeOfDay? tide? variant? animate? dimmed? label?>{children}</DestinationArt>
```

```tsx
const status = destinationStatus(d, { stages: [me.stage], coupleTides, at: clock.at, hemisphere, seasonsOn });
if (!status.known) return <><DestinationArt id={d.id} width={360} height={240} dimmed /> <p>{d.rumour}</p></>;
return status.open ? <PlaceTile place={d} /> : <p>{blockerText(status.blockers[0], clock.at)}</p>;
```

`DestinationArt` draws in a 360 x 240 box and crops to the size you give it. `variant` is `'scene'`, `'postcard'`
(paper frame and stamp) or `'thumb'` (no fine detail, always still). SVG children sit above the water: use SVG
elements, or a `foreignObject` around an `<Otter/>`.

## Neighbours

```ts
NEIGHBOURS: Neighbour[]
neighbour(id: string): Neighbour
neighbourLine(id, key: 'greet' | 'encounter' | 'gift' | 'farewell' | 'float', seed: string, fill?: FillEnv): string
neighbourCue(id: string): void                    // two soft notes; silent when sounds are off
useNeighboursMet(): { id: string; times: number }[]        // most met first
<NeighbourArt id size? pose="idle" | "wave" | "gift" animate? label? />
```

```tsx
<NeighbourArt id="bramble" pose="wave" size={96} />
<p>{neighbourLine('bramble', 'float', day.today())}</p>
```

## Finds, facts and the text pack

The long texts load on demand. `useWorldPack()` is `undefined` until they are there: show a `Skeleton`.

```ts
loadWorldPack(): Promise<WorldPack>               // once; from memory afterwards; a failed load can be retried
useWorldPack(): WorldPack | undefined
discovery(id: string, pack: WorldPack): Discovery
factCard(id: string, pack: WorldPack): FactCard
factSourceHint(id: string, pack: WorldPack): string        // "Turns up at the Tall Green"
HEDGE_LABELS[fact.hedge]                          // always show it beside a fact
opinionOf(discoveryId, memberId, pack): Opinion   // each otter has its own taste, fixed for good
opinionLine(discoveryId, otter, pack): string     // otter: { memberId, name, pronouns }
otterPicksReply(d: Discovery, traits: Traits, seed: string): 'a' | 'b' | 'c'
<DiscoveryGlyph kind destinationId size? fresh? />
```

Shared logs, one document per find or fact, whoever got there first:

```ts
useDiscoveries(): DiscoveryEntry[]                // { id, by, firstAt, times }
recordDiscovery(id, opts?: { by?: MemberId[] }): Promise<{ isNew: boolean }>
useFacts(): string[]                              // unlocked by either of you
unlockFact(id, via?: string): Promise<{ isNew: boolean }>
```

## Stories

```ts
composeVoyageStory(ctx: StoryContext, pack: WorldPack): VoyageStory    // pure: same context, same story
useStoryInputs(): { ready, seen, usage, owned }                        // the shared part of the context
commitStory(seed: string, story: VoyageStory, crew: MemberId[]): Promise<{ newDiscovery, newFacts }>
fillBlank(stem: string, answer: string): string                        // one line, at most 60 characters, ends once
crewMember(otter: OtterProfile, aboard, packed?): CrewMember
SATCHEL_ITEMS: SatchelItem[]
availableSatchelItems(coupleTides: number): SatchelItem[]
fillLine(template: string, env: FillEnv): string                       // throws StoryFillError on an unknown token
```

```tsx
const pack = useWorldPack();
const inputs = useStoryInputs();
if (!pack || !inputs.ready) return <Skeleton className="h-64" />;

const story = composeVoyageStory({
  seed: voyage.id, destinationId: voyage.destinationId, length: voyage.length,
  crew: voyage.crew.map((c) => crewMember(otters[c.memberId], c.aboard, c.packed)),
  home: stayedHome,                                      // the Raft's other otter, or undefined
  season: voyage.season, tide: voyage.tide, timeOfDay: voyage.timeOfDay,   // as stored at launch
  seen: inputs.seen, usage: inputs.usage, owned: inputs.owned,
}, pack);
```

1. Decide which phone composes, with your own compare-and-set on the voyage document.
2. Store the whole `story` there. Never compose again from the seed later: the texts may have been edited since.
3. Then call `commitStory` once. It records the find, the facts and the line usage that keeps openings fresh.
4. Granting `keepsakeItemId`, `sideFinds` and the postcard, and applying reply traits, is the feature's job.

**Light.** A story never puts the sun in the night or the stars in the day. Texts that only work in one of them carry
`light: 'sun' | 'dark'`; dusk counts as both. Finds that suit the launch hour come first. When only the others are left,
the find opens with a short sentence that lets time pass ("... stayed out until the sun came up to join in."), so the
opening and the art, both at the launch hour, stay true, and all eight finds can be reached at any hour.

**`fillBlank`** never cuts a joined emoji or an accent in half, and ends the sentence once: "wow!" gives "It was wow!",
"wet." gives "It was wet.", and an answer typed with quotes is not quoted twice.

`beats` and `beatKinds` run in parallel: draw a `NeighbourArt` beside the `neighbour` beat and a `DiscoveryGlyph`
beside the `discovery` beat.

## Seasons and hidden coves

```ts
SEASONS: SeasonDef[]
currentSeasonDef(at: Date, hemisphere): SeasonDef
seasonProgress(def: SeasonDef, points: number): { reached: number; next?: { at, toGo } }
HIDDEN_COVES: HiddenCove[]                        // 13
useHiddenCoves(): CoveRow[]                       // always 13 rows: { id, state, ready, progress, ... }
syncHiddenCoves(counts: { coupleTides?, sketches? }): Promise<{ found: string[] }>
reviveCove(id: string, opts: { feature: ModuleId }): Promise<{ ok: boolean; items: ItemId[] }>
evaluateCoves(rows, counts): { toFind: string[]; ready: string[] }     // pure
```

Call `syncHiddenCoves` when a count changes, or once when your screen opens. `reviveCove` needs a connection. It
pays exactly once for the couple: the cove's items to the Raft, 1 Pearl, 30 xp (shown in the ledger as "Word back from
Thimble Cove") and one feed post. Of two phones
tapping together one gets the `items`, the other `{ ok: true, items: [] }`. Without signal it is
`{ ok: false, items: [] }`: say that the cove will hear you once you are back in signal.

A season step whose item is missing from the goods catalog carries 15 Shells instead.

## Stored documents

| Collection | Id | Data |
|---|---|---|
| `pet-world-kit.discoveries` | discovery id | `{ by: { [memberId]: true }, n }` |
| `pet-world-kit.facts` | fact id | `{ by: { [memberId]: true }, via? }` |
| `pet-world-kit.usage` | the pool, such as `open` or `nb` | `{ [line key]: times used }` |
| `pet-world-kit.coves` | cove id | `{ state: 'found' \| 'revived', foundAt, revivedAt?, sent? }` |
| `pet-world-kit.coves` | `_counts` | `{ coupleTides?, sketches? }`, the highest counts seen |

Read them through the hooks, never directly.

## Do and do not

- Do store `storyTide(clock.at)`, `clock.season` and `clock.timeOfDay` when a voyage is launched, and compose from those.
- Do pass `usage`, `seen` and `owned`. Without them stories still work but repeat themselves.
- Do show both otters' `opinionLine` side by side; they often disagree.
- Do gate places with `destinationStatus`, never with the momentary tide level.
- Do not show the name of a place that is not `known`: use its `rumour` and `dimmed` art.
- Do not write lines in which a neighbour is eaten, an otter is lonely, or somebody is late.
- Do not present a fact without its `HEDGE_LABELS` words.

## Tests

- `*.test.ts(x)`: clock, unlocks, token filling, composer, opinions, logs on two simulated phones, seasons, coves,
  art markup, and `content.test.ts`, the lint for every string. Run them with `node scripts/check.mjs pet-world-kit`.
- `e2e.play.mjs`: two real phones on `dev/live.html`. Run it with `node scripts/play.mjs pet-world-kit`.

To add content, write it in `pack/` or the definition files and raise the counts at the top of `content.test.ts`. The
lint also holds every sentence under 25 words, and asks for a `light` tag on any text with sun, moon, stars or night in it.

## Size

The texts of the pack are a separate chunk of about 25 kB (gzip), loaded on demand. The rest is about 50 kB if you use all
of it, 24 kB for the portraits and neighbours, and 3 kB for the clock alone. Keep it that way: top-level `new Map(...)`,
`.map(...)` and helper calls in data files need `/* @__PURE__ */`, or every page that wants the time also gets the neighbours.

## Where this differs from the spec

- **Light tags, the time-passing sentence, `fillBlank` endings, the ledger text and a few example lines** are new or changed.
  The wording for the spec is in `docs/requests/pet-world-kit--spec-amendments.md`.
- **Own seasons.** The Cove's seasons follow the hemisphere and are worked out here; `@/core` has no almanac to share.
- **`opinionLine`** fills its tokens with this kit's `fillLine`, the same code as the stories, not the otter kit's `pronounFill`.
- **`PronounSet`** has optional `plural` and `nameOnly`, so the otter kit's "name only" choice works in stories.
- **Cove documents** carry `sent: true` once the gifts have gone out. If the phone that revived a cove loses its line
  halfway, or one gift, the Pearl or the post fails, `reviveCove` still resolves with what went out, and the next `syncHiddenCoves` a minute or more later finishes the delivery. Every payment is keyed, so nothing is paid twice.
- **Water height.** The kelp forest, sand flats and sea cave have their waterline moved from the spec's 150 / 132 /
  114, because those scenes need more forest, more sand or more roof.
- **Goods links.** Only items the goods catalog has are linked (`goodsLinks.ts`), and a test holds every one against the
  real catalog. Cove's Edge has two side finds of its own and borrows the cork float of the Old Pilings as its third.
- **Night.** After dark the scenes swap sun for moon and use a deeper palette, on top of the spec's light overlay.

## Later

Places 9 to 17, coves 4 to 13, season-only openings, otters recalling earlier finds, two-half fact cards, relay
voyages and a second reply set for revisits, as listed in the spec, 11.4.
