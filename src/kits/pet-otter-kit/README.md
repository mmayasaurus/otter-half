# Otter Kit (`@/kits/pet-otter-kit`)

Every otter in the app: how it looks, moves, sounds and grows, and where its profile is stored. Import only from
`@/kits/pet-otter-kit`. Spec: `docs/specs/pet/pet-otter-kit.md`.

- Gallery, no sign-in: `/src/kits/pet-otter-kit/dev/demo.html` (`?part=` `poses`, `matrix`, `faces`, `stages`, `looks`,
  `wear`, `pairs`, `backdrops`, `creator`, `calls`, `perf`).
- Two-phone bench, signed in: `/src/kits/pet-otter-kit/dev/live.html`, driven by `e2e.play.mjs`.

## Quick start

```tsx
import { Otter, OtterAvatar, OtterPair, FloatBackdrop } from '@/kits/pet-otter-kit';

<OtterAvatar memberId={message.createdBy} size={32} ring />

<FloatBackdrop timeOfDay="night" weather="glimmer" kelp={0.7}>
  <OtterPair scene="raft-up" breath={lungs} />
</FloatBackdrop>

<Otter memberId={me.id} pose="sit" size={200} preview={{ neck: 'scarf-kelp-frond' }} />
```

A member who has not made an otter yet still has one. It is computed from the member id, so both phones draw the same
one, and it carries `provisional: true`. Nothing is written by reading.

## Reading and writing profiles

```ts
useOtter(memberId): OtterProfile | undefined      // undefined while loading, or for an unknown member
useMyOtter(): OtterProfile | undefined
usePartnerOtter(): OtterProfile | undefined       // undefined until a partner has joined
useDuoTitle(): { id; title; blurb } | undefined   // undefined until both otters exist

createOtter(draft): Promise<OtterProfile>
saveOtter({ name?, pronouns?, keepBabyCoat?, specialty? }): Promise<void>
saveLook({ coat?, muzzle?, eyes?, whiskers?, cheeks?, keepstone? }): Promise<void>
equip(slot, wearableId | null): Promise<void>
setGrowth(memberId, tideDays): Promise<{ stage; stageChanged }>    // own otter only; the stage never goes back
nudgeTraits(memberId, delta, reason): Promise<Traits>              // own or partner's otter
defaultDraft(memberId): OtterDraft
validateDraft(draft): { ok: true } | { ok: false; field: 'name' | 'pronouns'; message }
```

**A phone that cannot reach the data** (new, or signed in again) does not know whether your otter exists. It never writes
anything worked out from the provisional one:

- `createOtter`, `saveOtter`, `saveLook` and `equip` queue only what was chosen. Once that has arrived, the kit fills in
  whatever is missing, and posts the welcome only if the otter really is new. An existing otter keeps its growth,
  wardrobe, traits and birthday.
- `setGrowth` writes nothing and resolves with `stageChanged: false`. Call it again later with the same count.

Refused writes reject with `OtterWriteError`, whose `code` is `not-yours`, `bad-name`, `bad-slot`, `unknown-item` or
`bad-value`. Nothing has been stored when that happens.

```tsx
const [draft, setDraft] = useState(() => defaultDraft(me.id));
<OtterCreator value={draft} onChange={setDraft} />
<Button disabled={!validateDraft(draft).ok} onClick={() => void createOtter(draft)}>Meet your otter</Button>
```

Trait nudges: at most 3 per trait and 6 in total per call, and 6 per trait per day. A nudge for the partner can only add,
at most 2 per trait. It waits in a queue until the partner's phone applies it, 20 a day at most, and lapses after 30 days.
A nudge for your own otter waits in the same queue only while the phone cannot tell what its traits are.
`applyNudge` is the pure version.

## Art

| Component | Main props |
|---|---|
| `Otter` | `memberId` or `look` + `stage`; `pose`, `face`, `size` (120), `facing`, `animate`, `breath` 0..1, `loft` 0..1, `sky`, `preview`, `previewLook`, `keepBabyCoat`, `onTap`, `label`, `className` |
| `OtterAvatar` | `memberId`, `size` 24, 32, 40, 56 or 72, `ring`, `badge`, `face` |
| `OtterPair` | `scene`, `size` (320; height is 0.65 of it), `breath`, `poses`, `faces`, `away`, `order`, `solo`, `sky`, `onTap(memberId)`, `label`, `children` |
| `FloatBackdrop` | `timeOfDay`, `weather`, `kelp` 0..1, `tide`, `aspect`, `animate`, `children` |
| `OtterCreator` | `value`, `onChange`, `compact`, `mode` `create` or `edit`, `memberId` |
| `OtterReaction` | `memberId`, `call`, `onDone`, `size`, `silent` |
| `StageBadge`, `TraitBars` | `stage`, `size`, `showName`; `traits`, `compact` |

- `OtterCreator` arrives in a chunk of its own. `loadCreator(): Promise<void>` fetches it ahead of time, so that it is there
  offline later. It is safe to call often, and a failed call can be repeated. The component says so itself, with a "Try
  again" button, when loading fails.
- Explicit `look`, `stage` and `keepBabyCoat` win over the stored profile.
- Eight later poses (`dive`, `slide`, `weave` and others) are accepted now and draw a v1 pose instead.
- `children` of `OtterPair` are drawn inside its SVG, so pass SVG elements centred on (200, 150) in a 400 x 260 box.
- `holdPlace(side, stage): { x, y }` is for a scene that moves two `Otter`s by itself: where the `'left'` (`hold-right`) and
  `'right'` (`hold-left`) otter's centre lies from the point where the paws meet, as shares of `size`, for any stage.
- `OtterPair` is `size` wide, or as wide as a narrower parent. Its tap targets shrink with it.
- A new coat or stage cross-fades and a new item drops in, in `Otter` and in `OtterPair`, also when the change arrives
  from the other phone. Reduced motion skips both; the only thing left moving is a slow blink.
- `breath` and `loft` are written straight onto the drawing. Changing them every frame does not re-render it.

`STAGES[n].blurb` holds pronoun tokens, so pass it through `pronounFill`. Data tables: `STAGES`, `TRAITS`, `COATS`, `WEARABLES`, `OTTER_CALLS`, `PRONOUN_PRESETS`. Pure helpers: `stageFor`,
`daysToNextStage`, `stageIndex`, `topTrait`, `duoTitle`, `cleanName`, `describeOtter`, `describePair`, `bibPath`,
`bibMatch`, `toMemberLook`.

## Words and sounds

```ts
pronounFill('{name} tucked {their} stone away. {They} {float|floats} off.', otter);
// she: "Kombu tucked her stone away. She floats off."   they: "Kombu tucked their stone away. They float off."
pronounFillMany('{a.name} and {b.name}: {b.they} {b.do}', { a, b });
playOtterCall('chirp', { memberId });   // in that otter's own pitch; silent when sound is off
```

The pitch comes from the member id and the stage. When both otters of a pair would sound the same, the second in Raft
order moves two steps, so the two of you can always be told apart.

Names: 1 to 16 characters after invisible ones are removed, and at least one must be visible. Joiners inside a word or an
emoji stay.

Tokens: `{name}`, `{they}`, `{them}`, `{their}`, `{theirs}`, `{themself}` (capitalise the first letter for the start of a
sentence), `{are}`, `{have}`, `{do}`, `{were}`, `{s}`, `{es}` and `{plural|singular}`. Unknown tokens are left as they are.

## Stored data

| Collection | Id | Written by |
|---|---|---|
| `pet-otter-kit.otters` | member id | that member's phones only (`OtterDoc`); `creating` marks one that still has to be completed |
| `pet-otter-kit.nudges` | generated | either phone (`NudgeDoc`); the phone of the otter's owner applies and deletes it |

After a change of look or stage the kit also copies a rough version to the member's own identity (`session.updateMe`), for
shell code that must not load this kit. The profile document is always the truth.

The kit posts two feed lines, each once: "welcomed an otter named Kombu" from `createOtter`, and "watched Kombu grow into a
Paddler" from `setGrowth`. No other module should post them again.

## Do and do not

- Do use this kit's `OtterAvatar`. `@/core/ui` has a simpler component of the same name, and `@/core/sdk` a type called
  `OtterLook`. Import with an alias when a file needs both.
- Do let `pet-cove-kit` call `setGrowth`. Other modules read `stage`.
- Do not write to the two collections directly, and do not show trait numbers. `TraitBars` uses words on purpose.
- Do not treat `away` as presence. It draws a flagged ring because the caller said so.

## Where this differs from the spec

- **Outlines** are darkened by at least 42%, not 30%, and further for pale coats, so that every coat reaches 3:1 on the
  daytime water. The rim used at night has opacity 0.5, not 0.35.
- **`groom`** raises its arm to 160 degrees, not 172, because mitts and cuffs covered the face. **`sit`** has its tail
  further out, so that tail items can be seen.
- **Loft** tufts appear between about 0.6 and 0.85, so the default 0.5 looks smooth instead of half-transparent.
- **Calls** are built from `sfx.tone` and `sfx.noise`, so loudness, the sound preference and the unlock gesture belong to
  `@/core/fx`. The fixed low-pass and high-pass filters in the spec's recipes are left to that engine.
- **Breath** is written as a transform on the few groups it moves, not as a CSS variable on the root: an inherited
  variable restyled every shape in the picture on every frame. `loft` is still a variable (`--ok-l`).
- **First write**: a whole document is only ever stored if the server has none. See "A phone that cannot reach the data".
- **Stage** is the latest of `stage` and the stages dated in `stageAt`, so a write from a phone that was behind cannot
  take one back.
- **Creator**: the pronoun choice uses radio buttons, since `SegmentedControl` takes at most four options. The leaning
  has a "Wait and see" option.
- **Performance target not yet shown**: the spec asks for a median frame under 20 ms at 4x CPU throttling while a pacer
  drives `breath`. On a machine at twelve times its normal load, frame times say nothing (33 to 67 ms, with or without a
  pacer). The page's own CPU time does: 3.9 ms of main-thread work per frame with the pacer and 2.1 ms without, unthrottled,
  so about 16 ms at 4x, not counting painting. Measure `?part=perf` on a quiet machine or a real phone. In the browser
  scripts set `OH_ANIMATE=1`, or the endless animations are paused after 800 ms.
- `traitDay.fromPartner` was added to the document. It counts the partner nudges applied that day.
- An otter's description mentions its face only when `face` is passed.

## Later

The eight fallback poses and the `loom` scene; eight more wearables; `bibMatch` (returns `bibPath(a)` for now); worn tints,
as asked in `docs/requests/pet-wardrobe--worn-tint.md` (`WearableDef.render` already takes a `tint`, but nothing stores
one yet, so items are drawn in their standard colours); idle animations chosen by duo title; keepstone wear marks.

## Checking a change

`node scripts/check.mjs pet-otter-kit` for types and unit tests, `node scripts/play.mjs pet-otter-kit` for the two-phone
scenario, and the gallery parts above in both themes. Never change `bib.ts`, `NAMES` or `COAT_ORDER`: they decide what
couples already see, and a golden test guards the bib.
