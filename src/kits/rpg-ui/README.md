# Adventure UI Kit (`@/kits/rpg-ui`)

The shared components, sounds, words and helpers of the Adventure. Props in, callbacks out: the kit reads no shared data,
grants nothing, notifies nobody and never reads the clock. Features own every document; the kit draws.

Demo: `/src/kits/rpg-ui/dev/demo.html?page=<name>&theme=light|dark` with `battle chips cards items rewards dice sealed scenes
waiting screen notices sounds pair`. Everything but `pair` works without a session. `gallery/Gallery.tsx` is also the best place to
copy a call from: it is type-checked.

## Quick start

```tsx
const names = useMemo(() => namesFromContent(content), [content]);          // content: the engine's ContentIndex
<RpgScreen title="Odd Socks, Two of Them" back={run.returnTo} regionId={regionId} party={party} names={names}
           steps={{ banked: 2, freeNow: bothHere }} banner={echo && <FrayBanner heroName={partnerHero.name} />} footer={<Button block>…</Button>}>
  <TangleBar value={f.hp} max={f.maxHp} settled={f.settled} label={foeName} preview={{ min: 8, max: 14 }} />
  <SealedPairPanel state={sealStateOf(d.plan)} what="plan" partnerName={partnerHero.name} revealKey={'round-' + s.round}
                   revealed={alreadyWatched} onRevealed={startPlayback} canSeal={planComplete} sealHint="Pick a move first" offline={!online}
                   mine={<PlanDraft />} theirs={<PlanView plan={d.plan.theirs} />} onSeal={lock} onUnseal={unlock} />
</RpgScreen>
```

```tsx
<SceneFrame regionId={regionId} speaker={{ npcId, name: 'Marigold Bilge' }} portrait={<NpcPortrait npcId={npcId} />} text={fmt(line, { hero: me.name })}>
  {roll ? <DiceTray dice={roll.dice} kept={roll.kept} modifier={roll.modifier} band={roll.band} rollKey={nodeId} instant={seen} onSettled={showOutcome} />
        : <OddsHint odds={checkOdds(mod, false)} withPaw={checkOdds(mod, true)} />}
</SceneFrame>

<RewardSummary bundle={grantReceipt} item={(uid) => itemsById.get(uid)} receipt={platformReceipt} level={levelChange} onDone={leave} />

<TogetherCard what="The Harbor Knot" waitUntil={run.waitUntil} nowMs={now()} partnerName={partner?.name} invited={sent}
              onInvite={invite} onContinueWithFray={go} onElsewhere={() => nav.open('rpg-hub', '/')} />

fmt("{hero} cashed {partner's} {mark} for {n|# point|# points} of untangling.", { hero: 'Mo', partner: 'Juniper', mark: 'Soaked', n: 24 });
// "Mo cashed Juniper's Soaked for 24 points of untangling."
```

## API

Every prop type is exported under the component's name plus `Props` (`PoiseBarProps`, …) and documented in `types.ts`.

| Export | What it does |
|---|---|
| `RpgUiProvider({ party?, names?, quiet?, children })` | Defaults for everything below it. Nested providers replace only what they are given. `quiet` silences sounds and haptics (replays, lists). |
| `namesFromContent(index): RpgNames` | Item, Trait, material and skill names (and item pictures) from a `ContentIndex`. |
| `useRpgUiPrefs()`, `RpgUiSettings()` | Two switches of this phone: `quickReveals`, `typewriter`. |
| `RpgScreen` | `Screen` with the region tint, rope stripe, Step chip and `banner`. `back` is a full path (`/f/rpg-hub/map`); without it, `nav.back()`; `onBack` wins. Sets `--rpg-tint` for its children. |
| `RpgNotice({ kind, detail?, onRetry?, onAction?, compact? })` | The loading, empty and error surface. `offline` and `error` use `onRetry`, the others `onAction`. `loading` appears after 250 ms. |
| `PoiseBar`, `TangleBar`, `FocusPips`, `TetherMeter` | Values are floored and clamped; `NaN` is 0. `FocusPips.preview` is a signed cost (2 spends 2, -1 gains 1). `TetherMeter.pulse` plays when it turns true. |
| `MarkChip`, `SpeedTag`, `SignalPicker`, `SignalBadge` | `MarkChip` without `onPress` opens its own explanation. `mine`: true, false or undefined for nobody. |
| `HeroCard`, `SkillCard`, `ItemCard` | With `onPress` the card is one button. Never put another button inside. `ItemCard.compareTo` switches to the comparison. |
| `RewardSummary` | Takes a `GrantReceipt` (with `item`), an engine `Bundle` or a `RewardView`. Closes only through `onDone`. |
| `DiceTray`, `OddsHint` | Show a stored roll and exact odds. The kit never rolls. |
| `SealedPairPanel` | Four states, three `revealStyle`s, five kinds of `what`. |
| `SceneFrame` | Voices `plain`, `yarn`, `form`; typewriter; choices with tags (`CHOICE_TAG`). |
| `FrayBanner`, `TogetherCard` | Fray holds an end; an invitation for two. |
| `rpgSfx`, `rpgHaptics`, `sfxForEvent(e)` | Eleven sounds, seven touches, one mapping for battle events (`null` = silent). |
| `fmt`, `cleanName`, `lintTemplate` | See below. |
| `orderText(order, { skill })` | The sentence for a Standing Order. Loose Ends use the content kit's `explainOrder`. |
| `skillMarks(skill)`, `compareItems(a, b, aValue?, bValue?)`, `diceLayout`, `rollSentence`, `sealStateOf({ mine?, theirsLocked, bothLocked })`, `toRewardView(bundle, ctx)` | Pure helpers. |
| `MARK_INFO`, `SIGNAL_INFO`, `SPEED_INFO`, `BAND_INFO`, `CALLING_LABEL`, `TRAIT_LABEL`, `SLOT_LABEL`, `RARITY_LABEL`, `STAT_LABEL` | One set of words for the whole domain. |
| `RpgUiGallery` | Lazy, for development only. |

### Text

`fmt(template, values, { fallback?, maxLen? })`: `{key}`, `{key's}`, `{n|one|other}`, `{n|zero|one|other}` with `#` for the number, `{{` and `}}`
for braces. Names are trimmed, cut to 24 characters, isolated when right-to-left, and never read as templates. An empty `partner` becomes "your
partner". For titles pass `maxLen: 80`. A missing key throws in development and prints an ellipsis in production.
`lintTemplate(template, allowedKeys)` returns one message per problem. Run it over every template you ship:

```ts
expect(LINES.flatMap((t) => lintTemplate(t, ['hero', 'partner']))).toEqual([]);
```

## Do and don't

- **Do** give `SealedPairPanel` a `revealKey` per round and remember on this phone that it was watched (`revealed`). `onRevealed` fires once for
  each key, at the end, on Skip, or at once with `open`. Leaving half-way does not count as watched.
- **Do** store a roll and pass a stable `rollKey`; pass `instant` when it was seen before.
- **Do** pass `nowMs={now()}` with `waitUntil`. Without it the card hides both the line and the Fray button.
- **Do** pass a new `textKey` when two beats in a row could have the same text.
- **Don't** pass the partner's plan as `theirs` and expect secrecy: the panel does not mount it before both seals, but the document is on the phone.
- **Don't** play the level-up, dice or reveal sound yourself; the components do. `TetherMeter` and the bars are silent: the battle plays `sfxForEvent`.
- **Don't** write your own "waiting" sentence. Copy that mentions how long somebody was elsewhere fails the lint.
- **Do** put the next step in the panel's `footer`. It keeps its room during the reveal but cannot be pressed until the reveal is over, so a double tap on
  Seal never skips past the partner's side. A button you place outside the panel has no such guard.
- **Do** give `RewardSummary` a `party` (its provider or `RpgScreen`) when a bundle has two owners. Without one it cannot name the Kitbags, says so in
  the console during development, and leaves the labels out.
- A pressed Seal, choice, Next, invite or Fray button stays busy until the props change or 4 seconds pass.

## Data

The kit has no collections of its own. `rpg-ui.demo/{memberId}` (`{ v: 1, what, pick, locked, round }`) belongs to the gallery's Pair page.
Preferences of this phone: `rpg-ui.quickReveals`, `rpg-ui.typewriter` (and `rpg-ui.demoSeen` for the gallery).

## Differences from the spec

- Additions: `namesFromContent`, `RpgNames.itemArt`, `RpgPartyView.heroes[].heldByFray`, `RewardHeroView.wrapped` and `items[].art`,
  `ItemBaseLike.art`, `RpgNotice.compact`, `fmt`'s `maxLen`, and `quiet` as a prop of `RewardSummary`, `DiceTray` and `SealedPairPanel`.
- `ItemCard compareTo` without `compareBase` takes the worn item's name and picture from the provider's names; without those it is left out, as in the spec.
- `HeroCard compact` shows the level badge and crest on the name line, and the bar and pips on a second line, to leave the name room at 360 px.
- `SceneFrame` with `onNext`: the button always reads "Next", also while the line is typing; there is no separate Skip. Its first tap completes the line.
- In calm mode the dice show their faces, total and band at once; the taps, sounds and `onSettled` follow within 300 ms.
- `cleanName` keeps a joiner (U+200C, U+200D) that stands between two visible characters, so family emoji and Persian names stay whole. All other
  invisible characters go. Lengths count characters as a reader sees them, and at most four accents stay on one letter.
- The shell reveal draws its own shards instead of `rpg-art`'s `Fx kind="shell-crack"`, which draws a second, different shell over the kit's. Both slot
  headings wait with the content until 800 ms, because the art lies over them. On a panel taller than the phone, the art and Skip stay in view.
- A pressable `HeroCard` reads its live Poise, Focus and "held by Fray" as part of the button's name.
- After a shortened name `fmt` drops the full stop, so a sentence never ends in four dots.
- `RpgScreen` gives a title up to two lines, and a smaller size from 17 characters, so the Step chip cuts nothing off at 360 px. With
  very large text the chip shows only its picture and number; its label keeps the words.
- The gallery uses its own small samples (`gallery/samples.ts`) rather than the engine's `fixtures`, so that it can show edge cases (a very long name, an
  empty hero, a gift note).

## Later

More reveal styles (a rope knot pulled from both ends, a pot lid) · a full stat comparison and a Twin preview · `PoiseBar` preview of an incoming hit ·
`eventText(e, names)` for a written battle log · a row of the partners' Cove otters reading along · sound colour per region · more languages.
