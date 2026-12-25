# `rpg-ui` — Adventure UI Kit

Kind: kit · Size: M (top of the band, see section 11) · Priority 1 · Depends on: `rpg-engine`, `rpg-art`
Lives in `src/kits/rpg-ui/`. Public entry: `index.ts`.

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` (sections 9 and 10) and `docs/specs/rpg/_overview.md`
(sections 2, 5.6, 6.2 and 8). Where this file and the overview's sketch in 5.6 differ, this file is the exact
contract; it is a strict superset of the sketch (decision U1).

---

## 1. Summary and fantasy

`rpg-ui` is the shared look, sound and voice of The Gentle Latitudes. It holds every part that more than one
Adventure feature needs: Poise and Tangle bars, Focus pips, the Tether, mark chips, hero, skill and item cards,
the dice tray, the sealed-pair panel with its shell-crack reveal, the scene frame, the reward summary, Fray's
banner and the "this one is for two" card, plus the domain's eleven synthesized sounds and `fmt`, the template
helper every generated line goes through.

It matters for two people because the kit is where the domain's manners live. The sealed-pair panel refuses to
show a partner's plan before both are sealed. The reward summary always shows both heroes. No component can
render how long anyone has been away, because no component accepts that information. Twelve engineers get the
same kindness for free.

---

## 2. Modes and two-player model

The kit is **presentational**: props in, callbacks out. It never reads or writes a document, never opens a
channel, never asks who is signed in and never reads the clock. The feature that mounts a component owns the
data. This section says what each partner sees and which feature-side source drives it.

### 2.1 Kit-level decisions

| # | Decision | Why |
|---|---|---|
| U1 | **Superset of the overview sketch.** Every prop named in overview 5.6 exists with the sketched type and meaning. This spec adds optional props and new exports only. | Feature specs were written against the sketch in parallel. |
| U2 | **No data access.** No import of `db`, `useDoc`, `useCollection`, `channel`, `useChannel`, `usePresence`, `useMe`, `usePartner`, `now` or anything from `@/core/services`. Allowed platform imports: `@/core/ui`, `@/core/fx`, `@/core/prefs` (two device-local switches, 5.2) and `@/core/nav` (the back link in `RpgScreen` only). | Module brief. Tests need no fake store. |
| U3 | **World art arrives through slots.** The kit does not depend on `rpg-art-world`, so NPC portraits, region backdrops and the Fray mascot are `ReactNode` props with built-in fallbacks. | Declared dependencies are `rpg-engine` and `rpg-art` only. |
| U4 | **Perspective is always relative.** Props say `mine` / `theirs` / `me`, never "player A". Each phone renders its own point of view from the same documents. | Two phones, one component. |
| U5 | **Reveals play once per phone, when that phone learns the news.** Components animate on a state transition, or on mount when `revealed`/`instant` is not set. The feature remembers that a reveal was watched. | Async partners must get the shared moment too. |
| U6 | **The courtesy seal is enforced at render.** `SealedPairPanel` never mounts the `theirs` node unless `state === 'both'` or `open` is true, whatever the caller passes. | Overview R4 and R5: the seal is a UI promise. |
| U7 | **No away time, by construction.** No prop anywhere in the kit takes a past timestamp or a duration about a person. The only time input is `TogetherCard.waitUntil`, a future moment. | Overview 6.2 rule 6. |
| U8 | **Sound and haptics are two separate calls**, both routed through `@/core/fx` so each obeys its own device switch. | Overview section 8 accessibility defaults. |
| U9 | **One copy table.** Every string the kit renders lives in `copy.ts`, goes through `fmt`, and passes `lintTemplate` in tests. | One voice; pronoun-free and name-safe everywhere. |

### 2.2 What each partner sees

`A` and `B` are the two phones. "Feature source" is what the mounting feature reads (from `rpg-save`); the kit
only sees the resulting props.

| Component | Feature source | Phone A | Phone B | Partner offline or away |
|---|---|---|---|---|
| `SealedPairPanel` | `useSealedPair(contextId)`: two courtesy-seal documents (ordinary synced documents; truly private documents only for Deep Coals with `strict`) | Drafts, seals, sees own content, never B's until both are sealed | Sees "sealed" on A's side within about a second, then both phones play the reveal when B seals | A's seal is an optimistic write and works offline (`offline` prop adds one line). B sees it on next connection. The feature offers `TogetherCard` or Fray below the panel. |
| `DiceTray` | The roll is resolved once on one phone and stored in the run document with compare-and-set; both phones pass the stored `dice` | Plays the tumble when the result lands | Plays the same tumble when the document arrives, or on first open later | Same values, played on first view; `instant` on re-reads |
| Battle primitives (`PoiseBar`, `TangleBar`, `FocusPips`, `TetherMeter`, `MarkChip`) | `run.battle.state` (compare-and-set, one phone resolves, overview R3) | Own hero on the left, partner on the right | Mirrored: own hero on the left | Identical; `FrayBanner` says who Fray is holding for |
| `SignalPicker` | Part of the sealed plan payload | Picks one signal | Sees A's signal **as soon as it is sealed** (`SignalBadge`, in the partner strip, outside the sealed panel): a hint that arrives after planning is no hint | Fray sends no signal |
| `SceneFrame` | `run.scene` (compare-and-set on advance) | Reads, chooses; tags show "only you" | Same beat; tags show "your partner picked this" | Ordinary scenes play alone; Together moments show `TogetherCard` |
| `RewardSummary` | The receipt of `rpg.finishRun` plus the platform `RewardReceipt` | Both heroes' rewards, own column first | Both heroes' rewards, own column first | The absent hero's column is still shown, tagged "in the Kitbag" |
| `FrayBanner` | `run.battle.tempo === 'echo'` or a plan flagged `byFray`, plus the rule index from `echoAction` | "Fray is holding Mo's end" | On return, B reads the same banner in the log with the rule that fired | This is the away state |
| `TogetherCard` | `run.waitUntil`, Ashore and "don't wait for me" flags | The invitation, a friendly countdown to when Fray may step in, things to do meanwhile | Gets one `turn` notice from the feature (`rpgMoments.waiting`), never from the kit | After `waitUntil`, or at once when the feature passes no `waitUntil`, "Continue with Fray" is live |
| `RpgScreen` Step chip | `useSteps()` | Own banked Steps, or "Free while you are both here" | Own banked Steps | `freeNow` is false; the chip shows the count |

Realtime garnish (optional, never state): a feature may feed `SealedPairPanel.partnerActive` from a run-scoped
channel or presence ("in the Adventure"). The kit shows three soft dots beside the partner's slot and nothing
more specific.

### 2.3 Turn and sync rules the kit relies on

- All inputs are already-synced values. A component never assumes it saw a previous state: every component
  renders correctly when mounted cold in any state (acceptance 4).
- Callbacks (`onSeal`, `onChoice`, `onContinueWithFray` ...) fire **once per user tap**. The feature performs the
  write (a plain optimistic write for a seal, compare-and-set for a run advance) and re-renders the component
  from the new document. The kit never flips its own state optimistically, with one exception: a pressed
  button shows `busy` styling until its props change or 4 seconds pass.
- If a compare-and-set loses (the partner advanced first), the feature re-reads and passes new props. Kit
  components treat any prop change as truth and cancel a running animation that no longer matches (for example
  `SealedPairPanel` jumping from `mine-sealed` to `both` while an unseal tap is in flight simply plays the reveal).
- Animations are local time only (`performance.now()` deltas). Two phones are not frame-synchronised and do not
  need to be.

---

## 3. Public API

Everything below is exported from `@/kits/rpg-ui`. Types named without a definition (`Id`, `MemberId`, `MarkId`,
`CallingId`, `TraitId`, `Speed`, `Signal`, `Slot`, `Rarity`, `CheckBand`, `HeroLook`, `HeroBuild`, `HeroStats`,
`SkillDef`, `ItemInstance`, `ItemBaseDef`, `ItemTraitDef`, `Bundle`, `Unlock`, `Order`, `BattleEvent`) are
imported from `@/kits/rpg-engine`.

### 3.1 Shared context and device settings

```tsx
/** Lookups a feature builds once from its ContentIndex. Every function is optional. */
export interface RpgNames {
  item?(baseId: Id): string | undefined;                      // "Second-Best Oar"
  trait?(traitId: Id): { name: string; desc: string } | undefined;
  material?(id: Id): string | undefined;                      // "spare line"
  skill?(id: Id): string | undefined;                         // for orderText and FrayBanner
}
export interface RpgPartyView {
  meId: MemberId;
  heroes: { memberId: MemberId; name: string; look?: HeroLook }[];   // one or two entries
}
/** Optional. Gives defaults to RewardSummary, ItemCard, MarkChip and FrayBanner below it. */
export function RpgUiProvider(p: { party?: RpgPartyView; names?: RpgNames; quiet?: boolean; children: ReactNode }): JSX.Element;

/** Two device-local switches stored through @/core/prefs (keys 'rpg-ui.quickReveals', 'rpg-ui.typewriter'). */
export function useRpgUiPrefs(): {
  quickReveals: boolean;            // default false: skip every reveal animation
  typewriter: boolean;              // default true: scene text types in
  set(p: Partial<{ quickReveals: boolean; typewriter: boolean }>): void;
};
/** Two labelled Switch rows for any settings sheet (rpg-hub and rpg-hero mount it). */
export function RpgUiSettings(): JSX.Element;
```

`quiet: true` on the provider (or on any animated component) suppresses that subtree's sounds and haptics. Use it
for replays in the Yarn and for lists that mount many cards at once.

### 3.2 Screen scaffold and states

```tsx
export interface RpgScreenProps {
  title: string;
  subtitle?: string;
  back?: string;                    // a full app path from rpgLinks.* or link(); omitted = nav.back()
  onBack?(): void;                  // overrides `back`
  steps?: { banked: number; freeNow: boolean; cap?: number };   // cap defaults to 9
  regionId?: Id;                    // picks the header tint
  tint?: string;                    // any CSS colour; overrides the tint derived from regionId
  party?: RpgPartyView;             // when given, RpgScreen wraps its children in RpgUiProvider
  names?: RpgNames;
  banner?: ReactNode;               // FrayBanner, RpgNotice, an offline line; sits under the header
  actions?: ReactNode;              // header right side
  footer?: ReactNode;               // sticky thumb-zone actions
  scroll?: boolean;                 // default true
  padded?: boolean;                 // default true
  children: ReactNode;
}
export function RpgScreen(p: RpgScreenProps): JSX.Element;

export type RpgNoticeKind = 'loading' | 'needs-update' | 'missing-chapter' | 'offline' | 'error' | 'no-hero';
export function RpgNotice(p: { kind: RpgNoticeKind; detail?: string; onRetry?(): void; onAction?(): void }): JSX.Element;
```

`RpgNotice` is the one loading, empty and error surface for the domain, so all twelve features fail alike:

| kind | Title | Body | Button |
|---|---|---|---|
| `loading` | a rotating loading line (section 6.7) | UI kit `Skeleton` blocks; shown only after 250 ms | none |
| `needs-update` | "Update to keep adventuring" | "There is a newer chart of the Gentles than the one on this phone. Refresh and you are both on the same page." | "Refresh" calls `onAction` |
| `missing-chapter` | "This island is still being charted" | "The lines past here are not tied to the map on this phone." | "Back to the map" calls `onAction` |
| `offline` | "No signal out here" | `detail`, or "This part needs both phones to shake paws with the harbor. Everything you sealed is safe." | "Try again" calls `onRetry` |
| `error` | "A line slipped" | `detail`, or "Nothing is lost. Give it another tug." | "Try again" calls `onRetry` |
| `no-hero` | "Every line has two ends" | "Make your Tender and the first one is yours." | "Make a Tender" calls `onAction` |

### 3.3 Battle primitives

```tsx
export function PoiseBar(p: {
  value: number; max: number; cover?: number; frazzled?: boolean;
  size?: 'sm' | 'md';               // default 'md'
  label?: string;                   // whose bar, for screen readers: "Mo"
  showNumbers?: boolean;            // default true for md, false for sm (numbers stay in the accessible text)
}): JSX.Element;

export function TangleBar(p: {
  value: number; max: number; settled?: boolean;
  size?: 'sm' | 'md'; label?: string; showNumbers?: boolean;
  preview?: { min: number; max: number };   // what the action under the thumb would remove
}): JSX.Element;

export function FocusPips(p: {
  value: number;
  preview?: number;                 // signed cost of the action under the thumb: 2 = spends 2, -1 = gains 1
  max?: number;                     // default 3
  size?: 'sm' | 'md';
}): JSX.Element;

export function TetherMeter(p: {
  value: number; pulse?: boolean;
  max?: number;                     // default 5
  spliceCost?: number;              // default 3
  compact?: boolean;                // pips only, no caption
}): JSX.Element;

export function MarkChip(p: {
  mark: MarkId; turns?: number;
  mine?: boolean;                   // true: I set it. false: my partner set it. undefined: nobody to name
  cashableByMe?: boolean;
  byName?: string;                  // the setter's hero name, for the accessible text and the info sheet
  size?: 'sm' | 'md';               // sm is icon plus turn count
  onPress?(): void;                 // omitted: tapping opens the built-in info sheet
}): JSX.Element;

export function SpeedTag(p: { speed: Speed; size?: 'sm' | 'md' }): JSX.Element;

export function SignalPicker(p: {
  value?: Signal; onPick(s: Signal): void;
  onClear?(): void;                 // tapping the selected signal again calls this when provided
  disabled?: boolean;
}): JSX.Element;
export function SignalBadge(p: { signal: Signal; fromName?: string }): JSX.Element;   // once sealed: "Mo signaled: Cover me"

export function FrayBanner(p: {
  heroName: string;
  rule?: string;                    // quoted Standing Order text, for example from orderText()
  ruleIndex?: number;               // zero-based; shown as "Standing Order 2"
  tone?: 'holding' | 'acted';       // default 'holding'
  mascot?: ReactNode;               // FrayMascot from rpg-art-world; a small built-in rope glyph otherwise
}): JSX.Element;
```

### 3.4 Cards

```tsx
export function HeroCard(p: {
  build: HeroBuild; stats: HeroStats; level: number; compact?: boolean; onPress?(): void;
  me?: boolean;                     // adds a small "you" tag
  poise?: { value: number; cover?: number; frazzled?: boolean };   // live battle values; max comes from stats
  focus?: number;                   // shows FocusPips
  heldByFray?: boolean;             // adds the Fray tag
  expression?: 'calm' | 'grin' | 'oops' | 'determined' | 'sleepy' | 'touched';
}): JSX.Element;

export function SkillCard(p: {
  skill: SkillDef; affordable?: boolean; selected?: boolean; preview?: string; onPress?(): void;
  dense?: boolean;                  // the two-by-two battle tray layout
  hot?: boolean;                    // this skill would cash a mark on the current target
  locked?: { level: number };       // hero sheet: "Level 7"
}): JSX.Element;

export function ItemCard(p: {
  item: ItemInstance; base: ItemBaseDef; compareTo?: ItemInstance; onPress?(): void;
  compareBase?: ItemBaseDef;        // name and slot of the compared item; icon still shows without it
  statValue?: number;               // effective stat after upgrades, from the engine; default item.stat.value
  compareStatValue?: number;
  trait?: { name: string; desc: string };          // default: RpgNames.trait(item.traitId)
  compareTrait?: { name: string; desc: string };
  ownerLine?: string;               // "Found by Mo", "A gift from Mo"; already formatted by the feature
  compact?: boolean;                // one row for lists
  selected?: boolean;
}): JSX.Element;

/** Structural minimum of ItemBaseDef the kit reads. Extra fields are ignored. */
export interface ItemBaseLike { id: Id; name: string; slot: Slot; text?: string }
```

### 3.5 Rewards

```tsx
/** The kit's own display model. RewardSummary accepts this or an engine Bundle. */
export interface RewardView {
  xp: number;                                       // party XP gained (any together bonus already included)
  together?: boolean;                               // both partners genuinely took part
  level?: { from: number; to: number; into: number; toNext: number };
  unlocks?: Unlock[];
  heroes: RewardHeroView[];                         // viewer first; two entries whenever two heroes exist
  shared?: { label: string; icon?: ReactNode }[];   // things that belong to the pair: a new Splice, a line lit
}
export interface RewardHeroView {
  memberId: MemberId; name: string; look?: HeroLook; me: boolean; heldByFray?: boolean;
  items: { item: ItemInstance; name: string }[];
  mats: { id: Id; name: string; n: number }[];
}
/** Structural minimum of the platform receipt (meta overview 6.2). */
export interface RewardReceiptLike { shells: number; pearls: number; bondXp: number;
  duplicate?: boolean; resting?: boolean; levelUp?: { from: number; to: number } }

/** Structural minimum of rpg-save's GrantReceipt: what really landed, per hero. */
export interface GrantReceiptLike { xp: number; level: { from: number; to: number }; unlocks: Unlock[];
  items: Record<MemberId, string[]>;                // item uids
  mats: Record<MemberId, Record<Id, number>>; joint: boolean }

export function toRewardView(bundle: Bundle | GrantReceiptLike, ctx: { party?: RpgPartyView; names?: RpgNames;
  item?(uid: string): ItemInstance | undefined;     // needed for a receipt: look up in useItems()
  together?: boolean; level?: RewardView['level']; unlocks?: Unlock[] }): RewardView;

export function RewardSummary(p: {
  bundle: Bundle | GrantReceiptLike | RewardView;    // after finishRun, pass its GrantReceipt
  item?(uid: string): ItemInstance | undefined;      // with a GrantReceipt
  receipt?: RewardReceiptLike;
  forBoth?: boolean;                // same meaning as RewardView.together; either one being true shows the ribbon
  onDone(): void;
  title?: string;                   // default: a rotating heading (section 6.6)
  level?: RewardView['level']; unlocks?: Unlock[];   // used when `bundle` is an engine Bundle
  instant?: boolean;                // no staging; for re-reads
  doneLabel?: string;               // default "Onward"
}): JSX.Element;
```

### 3.6 Dice

```tsx
export function DiceTray(p: {
  dice: number[];                   // two faces, or three for lend-a-paw; each 1..6
  kept: [number, number];           // the two kept face VALUES (rollCheck().kept)
  modifier: number;                 // Trait minus difficulty plus any Grit
  band: CheckBand;
  onSettled?(): void;               // exactly once per rollKey, after the band shows or on skip
  rollKey?: string;                 // a new key replays; default dice.join('') + ':' + kept.join('')
  modifierParts?: { label: string; value: number }[];   // "Wits +2", "Tricky -1", "Grit +1"
  instant?: boolean;                // render settled, call onSettled on mount
  note?: string;                    // one line under the band, for example "Grit +1"
}): JSX.Element;

export function OddsHint(p: {
  odds: Record<CheckBand, number>;  // whole percents from checkOdds()
  withPaw?: Record<CheckBand, number>;   // a second bar: "with a paw"
  compact?: boolean;                // one bar and one phrase
}): JSX.Element;

/** Pure helpers, exported for tests and for features that print rolls as text. */
export function diceLayout(dice: number[], kept: [number, number]): { face: number; kept: boolean }[];
export function rollSentence(dice: number[], kept: [number, number], modifier: number, band: CheckBand): string;
```

### 3.7 Sealed pair

```tsx
export type SealState = 'draft' | 'mine-sealed' | 'theirs-sealed' | 'both';
export type SealWhat = 'plan' | 'vote' | 'answer' | 'pick' | 'ingredient';
export type RevealStyle = 'shell' | 'kettle' | 'envelope';

/** Works on rpg-save's SealedPair without importing it. */
export function sealStateOf(pair: { mine?: { locked: boolean }; theirsLocked: boolean; bothLocked: boolean }): SealState;

export function SealedPairPanel(p: {
  state: SealState; partnerName: string;
  mine?: ReactNode; theirs?: ReactNode;
  onSeal?(): void; onUnseal?(): void;
  revealStyle?: RevealStyle;        // default 'shell'
  what?: SealWhat;                  // default 'plan'; drives the copy (section 6.3)
  canSeal?: boolean;                // default true; false disables Seal and shows sealHint
  sealHint?: string;                // "Pick a move for each round"
  open?: boolean;                   // open table: theirs is shown live, no reveal
  theirsBy?: 'partner' | 'fray';    // default 'partner'
  revealed?: boolean;               // this phone has already watched this reveal
  onRevealed?(): void;              // exactly once, when the reveal ends or is skipped
  revealKey?: string;               // a new key arms the reveal again (next round); default 'r'
  partnerActive?: boolean;          // realtime garnish: three soft dots on the partner's slot
  offline?: boolean;                // adds "Sealed on this phone. It travels when you are back in range."
  layout?: 'stack' | 'split';       // default 'stack' (mine above theirs); 'split' is two columns
  footer?: ReactNode;               // feature actions under the panel
}): JSX.Element;
```

### 3.8 Scenes and waiting

```tsx
export interface SceneChoice {
  id: Id; label: string;
  tag?: string;                     // free text: "only you", "Wits", "needs a paw"
  disabled?: boolean;
  tone?: 'me' | 'partner' | 'both' | 'info';   // styles the tag; default 'info'
}
export function SceneFrame(p: {
  regionId: Id;
  speaker?: { npcId?: Id; hero?: HeroLook; name: string };
  text: string;
  choices?: SceneChoice[];
  onChoice?(id: Id): void; onNext?(): void;
  portrait?: ReactNode;             // NpcPortrait from rpg-art-world; overrides the built-in portrait
  backdrop?: ReactNode;             // RegionBackdrop from rpg-art-world; a tinted panel otherwise
  tint?: string;
  side?: 'left' | 'right';          // speaker side; default 'left'
  voice?: 'plain' | 'yarn' | 'form';   // default 'plain'
  formTitle?: string;               // with voice 'form': "Form 7-C"
  children?: ReactNode;             // between the text and the choices: DiceTray, SealedPairPanel ...
  textKey?: string;                 // a new key restarts the typewriter; default: the text itself
}): JSX.Element;

export const CHOICE_TAG: { onlyYou: string; partnerPicked: string; bothPicked: string; needsPaw: string; sway: string };

export function TogetherCard(p: {
  what: string;                     // a short noun phrase: "The Harbor Knot", "This Crossroads"
  waitUntil?: number;               // epoch ms when Fray may step in; omitted = may step in now
  onContinueWithFray?(): void;      // omitted = this moment cannot be played with Fray at all
  onElsewhere(): void;
  nowMs?: number;                   // a now() reading taken by the feature at render; required with waitUntil
  partnerName?: string;
  invited?: boolean;                // an invitation notice is with the partner
  onInvite?(): void;                // shows "Send an invitation" when not invited
  meanwhile?: { id: string; label: string; icon?: ReactNode; onPress(): void }[];   // at most 3 are shown
  mascot?: ReactNode;
}): JSX.Element;
```

### 3.9 Sound, haptics, text

```ts
export const rpgSfx: {
  reveal(): void; hit(): void; mark(): void; cash(): void; knot(): void; settle(): void;
  splice(): void; dice(): void; levelUp(): void; kettle(): void; lineLit(): void;
  stopAll(): void;                  // cancels notes not yet started
};
export type RpgSfxName = Exclude<keyof typeof rpgSfx, 'stopAll'>;
export const rpgHaptics: { seal(): void; reveal(): void; die(): void; flourish(): void; cash(): void;
  splice(): void; levelUp(): void };
export function sfxForEvent(e: BattleEvent): RpgSfxName | null;       // one mapping for battles and replays

export function fmt(template: string, v: Record<string, string | number>,
  o?: { fallback?: Record<string, string> }): string;
export function lintTemplate(template: string, allowedKeys?: readonly string[]): string[];   // [] means clean
export function cleanName(raw: string, maxLen?: number): string;      // what fmt does to a name; '' if nothing is left

/** One sentence for a Standing Order, used by rpg-hero's editor and FrayBanner. */
export function orderText(o: Order, names: { skill(id: Id): string | undefined }): string;
export function skillMarks(s: SkillDef): { applies: MarkId[]; cashes: MarkId[] };

/** Label tables so every feature says the same words. */
export const MARK_INFO: Record<MarkId, { label: string; blurb: string }>;
export const SIGNAL_INFO: Record<Signal, { label: string; blurb: string }>;
export const SPEED_INFO: Record<Speed, { label: string; blurb: string; order: 1 | 2 | 3 }>;
export const BAND_INFO: Record<CheckBand, { label: string; line: string }>;
export const CALLING_LABEL: Record<CallingId, string>;
export const TRAIT_LABEL: Record<TraitId, string>;
export const SLOT_LABEL: Record<Slot, string>;
export const RARITY_LABEL: Record<Rarity, string>;                    // Common, Fine, Rare, Storied
export const STAT_LABEL: Record<'poise' | 'power' | 'ward', string>;
```

### 3.10 Dev gallery

```tsx
/** Dev and test harness, lazy. The ONLY code in the kit that touches the SDK (collection 'rpg-ui.demo'). */
export const RpgUiGallery: React.LazyExoticComponent<() => JSX.Element>;
```

### 3.11 Usage examples

A battle planning screen (`rpg-battle`):

```tsx
const d = useBattleDriver(runId);                       // rpg-save
const s = d.run!.battle!.state;
return (
  <RpgScreen title="Odd Socks, Two of Them" back={run.returnTo} regionId={regionId}
             party={party} names={names}
             banner={d.tempo === 'echo' && <FrayBanner heroName={partnerHero.name} mascot={<FrayMascot mood="holding" />} />}>
    <TetherMeter value={s.tether} pulse={justGainedTether} />
    {foes.map(f => (
      <div key={f.uid}>
        <TangleBar value={f.hp} max={f.maxHp} settled={f.settled} label={foeName(f)}
                   preview={target === f.uid ? previewRange : undefined} />
        {f.marks.map(m => (
          <MarkChip key={m.id} mark={m.id} turns={m.turns} size="sm"
                    mine={m.by === myUid} cashableByMe={iCanCash(m.id)} byName={heroNameOf(m.by)} />
        ))}
      </div>
    ))}
    <HeroCard compact me build={me} stats={myStats} level={level}
              poise={{ value: myUnit.hp, cover: myUnit.cover, frazzled: myUnit.frazzled }} focus={myUnit.focus} />
    <FocusPips value={myUnit.focus} preview={picked?.cost} />
    <SealedPairPanel
      state={sealStateOf(d.plan)} partnerName={partnerHero.name} what="plan"
      revealKey={'round-' + s.round} revealed={alreadyWatched} onRevealed={startPlayback}   // d.ackPlayed(round) comes when the playback ENDS
      canSeal={planComplete} sealHint="Pick a move first"
      open={campaign.settings.openTable} theirsBy={d.tempo === 'echo' ? 'fray' : 'partner'}
      offline={!online}
      mine={<PlanDraft skills={mySkills} signal={<SignalPicker value={signal} onPick={setSignal} onClear={clearSignal} />} />}
      theirs={<PlanView plan={d.plan.theirs} />}
      onSeal={() => d.plan.lock({ actions, signal })} onUnseal={() => d.plan.unlock()} />
  </RpgScreen>
);
```

A check inside a scene (`rpg-story`):

```tsx
<SceneFrame regionId={regionId} speaker={{ npcId: 'marigold-bilge', name: 'Marigold Bilge' }}
            portrait={<NpcPortrait npcId="marigold-bilge" expression="huffy" />}
            backdrop={<RegionBackdrop regionId={regionId} variant="scene" />}
            text={fmt('"{hero}, that ferry is going nowhere until the paperwork does."', { hero: me.name })}>
  {roll
    ? <DiceTray dice={roll.dice} kept={roll.kept} modifier={mod} band={roll.band}
                modifierParts={[{ label: 'Wits', value: 2 }, { label: 'Tricky', value: -1 }]}
                instant={seenBefore} onSettled={showOutcome} />
    : <OddsHint odds={checkOdds(mod, false)} withPaw={pawsLeft > 0 ? checkOdds(mod, true) : undefined} />}
</SceneFrame>
```

Finishing a run, waiting for two, and a generated line:

```tsx
<RewardSummary bundle={outcomeBundle} receipt={platformReceipt} forBoth={bothSealedRealPlans}
               level={levelChange} onDone={() => nav.open(...)} />

<TogetherCard what="The Harbor Knot" waitUntil={run.waitUntil} nowMs={now()} partnerName={partner?.name}
              invited={noticeSent} onInvite={sendInvite}
              onContinueWithFray={continueWithFray} onElsewhere={() => nav.open('rpg-hub', '/')}
              meanwhile={[{ id: 'jobs', label: 'Odd Jobs', onPress: openSlate }]} />

fmt('{hero} cashed {partner\'s} {mark} for {n|# point|# points} of untangling.',
    { hero: 'Mo', partner: 'Juniper', mark: 'Soaked', n: 24 });
// "Mo cashed Juniper's Soaked for 24 points of untangling."
```

---

## 4. Rules and mechanics

### 4.1 Rules for every component

1. **Numbers.** Any numeric prop is floored and clamped into its legal range before use (`0 <= value <= max`,
   `max >= 0`). A `max` of 0 renders an empty bar. `NaN` renders as 0 and logs one dev warning.
2. **Motion mode.** `calm = useReducedMotion()` (from `@/core/fx`). `quick = useRpgUiPrefs().quickReveals`.
   - normal: timelines as written below.
   - calm: no translation, rotation, scaling or shaking; every timeline becomes one opacity cross-fade of
     at most 200 ms; particles (`Fx`, `celebrate`, `floatText`) are not mounted.
   - quick: timelines take 0 ms; the final state renders at once; completion callbacks fire in the same tick
     (through `queueMicrotask`).
   Sound and haptics still play in calm and quick modes. They have their own switches.
3. **Skip.** Every timeline longer than 400 ms shows a "Skip" button (44 by 44 px minimum, bottom right of the
   component) and also skips on a tap anywhere inside the component. Skip jumps to the final state, calls the
   completion callback once, and cancels unstarted notes with `rpgSfx.stopAll()`.
4. **Completion callbacks** (`onSettled`, `onRevealed`) fire exactly once per key (`rollKey`, `revealKey`),
   including under React strict-mode double effects. Guard with a ref keyed by the key.
5. **Timing constants** (`motion.ts`): `QUICK = 120`, `BASE = 220`, `SLOW = 400` ms; easing `easeOut` for
   entrances, a spring with stiffness 420 and damping 26 for squash and wobble.
6. **Sizes.** Every pressable thing has a hit area of at least 44 by 44 px. Scene choices are at least 48 px
   tall. Nothing has a fixed height; cards use `min-height` so text at 200 percent wraps instead of clipping.
7. **Colour.** Semantic tokens only (PLATFORM section 9). The region tint is the single non-token colour and is
   decorative: it is only ever mixed into `surface` or `line`, never used for text or as the only carrier of
   meaning.
8. **Text.** Components render strings as React text children. `dangerouslySetInnerHTML` does not appear in the
   kit (test 11.3).
9. **No randomness.** The kit never calls `Math.random`. Rotating copy picks by `hash32(key) % n` (from
   `rpg-engine`); tumble faces follow a fixed sequence (4.9).

### 4.2 RpgScreen

- Built on the UI kit `Screen` (`tone="adventure"` if that prop accepts it). Header: back control, `title` in
  the display font, optional `subtitle`, the Step chip, then `actions`.
- **Back.** With `onBack`: call it. Else with `back`: if it matches `^/f/([a-z0-9-]+)(/.*)?$`, call
  `nav.open(id, rest || '/')`; any other string calls `nav.back()`. With neither: `nav.back()`. The control is a
  real button labelled "Back".
- **Tint.** `T = tint ?? (regionId ? 'hsl(' + (hash32(regionId) % 360) + ' 42% 52%)' : undefined)`. With `T`:
  header background `color-mix(in oklab, T 14%, <surface token>)`, a 3 px rope stripe under the header in
  `color-mix(in oklab, T 55%, <line token>)`, and `--rpg-tint: T` set on the screen root for children. Without
  `T`: `adventure-soft` header, `adventure` stripe. Features that load `rpg-art-world` pass
  `tint={REGION_PALETTES[regionId].a}` so the header matches the backdrop.
- **Step chip.** Hidden when `steps` is undefined.
  - `freeNow`: chip text "Free while you are both here", with a two-paw glyph, `pearl-soft` background.
  - else: "{n} Steps" ("1 Step" for one), footprint glyph, `surface-2` background. At `banked === 0` the chip
    reads "0 Steps" in `ink-3` with no warning colour.
  - At widths under 380 px the free chip shortens to "Free together"; the full sentence stays in `aria-label`.
  - Tapping opens a UI kit `Sheet` titled "Steps" with exactly: "A Step opens the next stop on the main path.
    Each of you gets 3 every morning and can keep up to {cap}. Anything you open while you are both here costs
    nothing. Everything off the main path is always free." and a line "You have {n|# Step|# Steps} ready."
- `banner` renders full width under the header, above the scroll area, so it stays visible.
- `party` / `names` given: children are wrapped in `RpgUiProvider`.

### 4.3 PoiseBar and TangleBar

Geometry: `md` is 14 px tall, `sm` is 8 px; full width of the container; pill ends; track `surface-2` with a
`line` border.

**PoiseBar**

- Fill width `value / max`. Fill colour `good`; at or under 30 percent it switches to `warn`, gains a wavy
  right edge (SVG mask), and a small down-chevron icon appears before the numbers. The shape change carries the
  meaning; colour is support.
- **Cover** (hits land on cover first). Drawn as a diagonally hatched band in `primary`, width
  `min(cover, max) / max`, starting where the fill ends. If it would pass the end of the track it is right-
  aligned and overlaps the fill.
- Numbers (when shown): "62 / 88" in the display font, 12 px, right of the bar for `md`; with cover: "62 / 88
  +10".
- **Frazzled** (`frazzled` true, or `value === 0`): empty track with a dashed border, a biscuit glyph, and the
  word "Frazzled" where the numbers were. No red, no shake.
- **Change animation.** When `value` drops: the lost segment stays as a pale ghost for 500 ms, then shrinks
  over `BASE`. When it rises: the fill grows over `SLOW` with a soft glow. First mount never animates.
- Accessible: `role="meter"`, `aria-valuemin=0`, `aria-valuemax=max`, `aria-valuenow=value`, `aria-valuetext`
  from `fmt('{who} Poise {value} of {max}', ...)`, plus ", cover {cover}" and ", Frazzled" when they apply.

**TangleBar**

- Looks like rope, not a health bar: the fill is a repeating loop pattern (SVG pattern, `accent` stroke on
  `accent-soft`). The loop density steps with the fraction left so the state reads without colour: above 66
  percent three loops per 24 px, 34 to 66 percent two, 1 to 33 percent one.
- Numbers: "14 / 40".
- **Settled** (`settled` true): the track becomes a straight rope line with a neat bow glyph at the centre and
  the word "Settled". `value` is ignored.
- **Preview** (`preview` given, not settled): the rightmost `preview.max / max` of the fill is hatched; the
  inner `preview.min / max` is hatched more densely; both clamp to the fill. The numbers line gains "about
  {min} to {max}" (or "about {min}" when equal; "settles it" when `preview.min >= value`).
- Change animation as PoiseBar (ghost, then shrink); loops "unravel" by sliding the pattern 12 px.
- Accessible: `role="meter"`, text "{who} Tangle {value} of {max}", or "{who}, settled".

### 4.4 FocusPips and TetherMeter

**FocusPips.** `max` pips (default 3) in a row, each a 14 px (`md`) or 10 px (`sm`) lantern-drop shape with a
4 px gap. Filled pip: solid `shell`. Empty pip: outline `line`.

- `preview > 0` (a cost): the last `min(preview, value)` filled pips become hatched with a small minus mark.
  If `preview > value`, the `preview - value` nearest empty pips get a dashed `warn` outline and the caption
  "needs {n} more" appears; the row wiggles once (not in calm mode).
- `preview < 0` (a gain): the next `min(-preview, max - value)` empty pips show a faint plus.
- `preview === 0` or undefined: plain.
- When `value` rises, the new pip pops (scale 0.6 to 1 over `QUICK`).
- Accessible text: "Focus {value} of {max}", plus ", this move uses {n}" / ", this move gives {n}" /
  ", needs {n} more".

**TetherMeter.** A horizontal rope with `max` (default 5) knots of 18 px. Filled knots are tied (a pretzel
shape, `pearl` fill); empty knots are loose loops (outline).

- When `value >= spliceCost`, the first `spliceCost` filled knots get a bright ring and the caption changes
  from "Tether {value} of {max}" to "Tether {value} of {max} · Splice ready". The words carry the meaning.
- `pulse` rising from false to true plays one pulse along the rope (`SLOW`) and pops the newest knot. The
  component does not play a sound; the event that caused the pulse does.
- `compact`: knots only, 12 px, no caption (caption stays as `aria-label`).

### 4.5 MarkChip, SpeedTag, SignalPicker, SignalBadge

**MarkChip**

- `md`: 28 px tall pill: `MarkIcon` (18 px, from `rpg-art`), label from `MARK_INFO`, then turn count as
  "2" with a tiny hourglass. `sm`: `MarkIcon` 20 px with the turn count as a corner badge; the hit area is
  padded to 44 px.
- **Whose mark.** `mine === true`: a solid notch on the left edge and the info sheet says "Set by you".
  `mine === false`: a ring notch on the right edge and "Set by {byName}" (or "Set by your partner").
  `undefined`: no notch.
- **Cashable.** `cashableByMe`: a dashed sparkle outline that rotates slowly (static in calm mode) and, in
  `md`, a trailing tag "cash". In `sm` the corner shows a small star. The accessible text always includes
  "you can cash this".
- `turns` undefined: no count. `turns <= 1`: the count blinks once on mount to hint it is about to fade.
- Tap: `onPress` if given; otherwise a `Sheet` with the mark's label, blurb, who set it, turns left, and the
  fixed line "A Tender who cashes a mark lands 50 percent harder. The best marks to cash are the ones your
  partner set."
- Accessible name: "{label}, {turns|# turn|# turns} left, set by {who}, you can cash this" with absent parts
  dropped.

**SpeedTag.** A small tag with a glyph and the word, never the glyph alone: Swift = two forward chevrons,
Steady = one bar, Slow = an anchor. Tapping opens nothing; `title`/`aria-label` is the blurb from `SPEED_INFO`.
Resolution order shown in the blurbs: Swift Tenders, Swift Loose Ends, Steady Tenders, Steady Loose Ends, Slow
Tenders, Slow Loose Ends.

**SignalPicker.** `role="radiogroup"` labelled "Signal (optional)". Six buttons in a 3 by 2 grid, each at
least 44 px tall, with a glyph above its label; the blurb of the focused or selected signal shows in one line
under the grid. Order is fixed: setting-up, cover-me, going-big, your-call, untying, saving-up. Tapping an
unselected signal calls `onPick`. Tapping the selected one calls `onClear` when provided, otherwise nothing.
Arrow keys move within the group. `disabled` dims the grid and ignores taps.

**SignalBadge.** A pill: glyph plus `fmt('{from} signaled: {label}', ...)`, or just the label without
`fromName`.

### 4.6 HeroCard, SkillCard, ItemCard

**HeroCard**

- Full: `HeroPortrait` (56 px, `rpg-art`, ring in the hero's `look.palette.accent`), hero name (display font),
  `CallingCrest` plus `CALLING_LABEL`, a "Lv {level}" badge, three stat cells (Poise `stats.maxPoise`, Power,
  Ward) and four trait rows (label plus 0 to 4 pips and the number).
- `compact`: one 56 px row: portrait 40 px, name, crest, level badge; when `poise` is given a `PoiseBar sm`
  sits under the name (`max = stats.maxPoise`), and `focus` adds `FocusPips sm` at the right.
- `me` adds a "you" tag after the name. `heldByFray` adds a rope-end tag with accessible text "held by Fray".
- Expression: the `expression` prop, else `oops` when `poise.frazzled`, else `calm`.
- With `onPress` the whole card is one button named "{name}, {calling}, level {level}".
- The hero's name passes through `cleanName` and wraps; it is never truncated mid-card in full layout and is
  ellipsised to one line in compact.

**SkillCard**

- Row 1: `SkillIcon` (32 px), skill name, cost as mini pips ("0" shows the word "free"), `SpeedTag sm`.
- Row 2: who it lands on, from `skill.target`: foe "one Loose End", allFoes "all Loose Ends", partner "your
  partner", self "yourself", party "both Tenders".
- Row 3: marks from `skillMarks(skill)`: each applied mark as `MarkChip sm` prefixed "sets"; each cashed mark
  prefixed "cashes".
- Row 4: `skill.desc` (hidden in `dense`).
- Row 5: `preview` in `ink-2` when given.
- `affordable === false`: 60 percent opacity on the icon and name, cost pips in `warn`, a tag "needs Focus".
  The card stays pressable so the player can read it; the feature decides whether to select.
- `selected`: `primary` 2 px outline and a check glyph in the corner.
- `hot`: a small sparkle tag "cashes now" beside the cashed mark.
- `locked`: content dimmed, a lock glyph and "Level {n}" instead of the cost; `onPress` still fires.
- `dense`: rows 1 to 3 plus `preview`, min-height 72 px, built for a 2 by 2 grid at 360 px (each card about
  160 px wide; the name ellipsises to one line).
- `skillMarks` walks `skill.effects` recursively: `{op:'mark'}` adds to `applies`; `{op:'cash'}` adds to
  `cashes` and recurses into `then`; `{op:'if'}` recurses into `then` and `else`. Results are de-duplicated and
  ordered soaked, warmed, snagged, dizzy, listening, lit.

**ItemCard**

- Single: `ItemIcon` (44 px), name `base.name` plus " +{plus}" when `plus > 0`, a rarity line made of
  `RARITY_LABEL` and 1 to 4 notches (rarity index plus one), `SLOT_LABEL[base.slot]`, "item level {ilvl}", the
  stat line "{STAT_LABEL} +{statValue ?? itemStatPct(item)}%" (`itemStatPct` from `rpg-engine`), the trait (name in bold, desc under it) when one
  resolves, a twin glyph and "Twin" when `item.twinOf` is set, `base.text` in italics, then `ownerLine` and the
  gift note (`item.note`, in quotes) when present.
- `compact`: icon 32 px, name, rarity notches, stat line; one row of at least 48 px.
- **Compare** (`compareTo` given): two columns headed "This one" and "Wearing now", each with icon, name (from
  `compareBase`, omitted without it), stat line and trait name. Under them one verdict row from
  `compareItems`:
  - same stat id: delta = this minus worn. Positive: up-arrow and "+{d} {stat}". Negative: down-arrow and
    "-{d} {stat}". Zero: an equals sign and "Same {stat}". Arrows and signs carry the meaning; `good` and
    `ink-3` colours support it. No red.
  - different stat ids: "Swaps {worn stat} +{b} for {this stat} +{a}".
  - traits: "Gains: {trait}" and "Gives up: {trait}" lines when they differ.
- `compareItems(a, b, aValue?, bValue?)` is pure and exported for tests (internal module, re-exported).
- An upgrade adds to the stat: the kit shows the engine's `itemStatPct(item)`, or `statValue` when a feature passes one.

### 4.7 RewardSummary

- Normalise: if `bundle` has a `heroes` array it is a `RewardView`; otherwise call `toRewardView(bundle, { party,
  names, together: forBoth, level, unlocks })` with `party` and `names` from the provider.
- `toRewardView` (file `reward-view.ts`, the only place that knows these field names) takes one of two shapes:
  - a **`GrantReceipt`** (it has `joint`; the normal case, because loot is rolled when it is granted): `xp`; per member, `items[id]`
    looked up with `ctx.item` (an uid that is not in the cache yet is left out until it is) and `mats[id]`; `together = joint`; `unlocks`.
  - an engine **`Bundle`** (`{ xp?, loot?, items?, mats?, flags?, codex? }`, all optional, nothing per member): every hero column shows the
    same `items` and `mats`, because a bundle is granted to each. `loot` is still unrolled: it adds one parcel row, "something wrapped".
  Hero columns: one per entry of `party.heroes`, viewer (`party.meId`) first, even if that hero received
  nothing. Without a provider it falls back to one column per member id in the receipt, or a single one, named "Tender".
  Item names come from `names.item(baseId)`, else the `baseId` with dashes turned to spaces and first letters
  capitalised. Material names likewise.
- **Both heroes, always.** With two heroes both columns render in every case. An empty column reads "Nothing
  loose this time" (same words for both heroes). The partner's column carries the tag "in {name's} Kitbag";
  with `heldByFray` it also carries the Fray tag. There is no prop to hide a column.
- Layout top to bottom: heading; XP row ("+{xp} XP for the pair", with a "Together +25%" ribbon when
  `together`); a level bar from `level` (`into / toNext`, "Level {to}"); unlock chips (`Unlock.kind` to words:
  skill "a new skill", path "a Path to choose", trait "a Trait point", knack "a Pair Knack to pick together",
  capstone "a capstone"); `shared` rows under "For the pair"; the two hero columns side by side (each at least
  150 px; they stack under 340 px of content width), each with `HeroPortrait` 32 px, the name, items as
  `ItemCard compact`, materials as "{n} x {name}" with `MaterialIcon`; then platform chips; then the button.
- **Platform chips** (`receipt` given and not `duplicate`): `Currency kind="shells"` when `shells > 0`,
  `Currency kind="pearls"` when `pearls > 0`, and "Bond +{bondXp}" when above zero. `resting` adds the line
  "The shell jar is resting until morning. Everything else still counts." A receipt of all zeros renders
  nothing. Draw them with `<RewardChips receipt={receipt} anchor="inline" />` from
  `@/core/rewards` when the feature passes a full platform receipt (it has a `grantId`); the three inline chips are for a bare
  `RewardReceiptLike`. This is the kit's one import from the meta layer.
- **Staging** (skipped by `instant`, quick mode, or Skip): heading at 0 ms; XP count-up over 600 ms; if
  `level.to > level.from`, at 700 ms the bar flashes, `rpgSfx.levelUp()`, `rpgHaptics.levelUp()`,
  `celebrate('stars')`; from 900 ms items pop in alternating columns every 120 ms with the core `pop` sound;
  chips at the end plus 200 ms. The "Onward" button is visible and enabled from 0 ms.
- `onDone` fires only from the button. The component never closes itself.
- No XP, no items, no receipt amounts: it still renders the heading, "A quiet one. The sea noticed anyway." and
  the button.

### 4.8 OddsHint

- A four-segment bar in band order setback, mixed, clean, flourish. Segment widths are `odds[band] / sum`. Each
  band has its own fill pattern (dots, diagonal lines, solid, stars) so it reads without colour. Segments under
  4 percent still get a 4 px sliver.
- Legend under the bar: "Setback 28% · Mixed 44% · Clean 25% · Flourish 3%" using `BAND_INFO` labels. Bands at
  0 are left out of the legend.
- `withPaw`: a second bar under the first, labelled "with a paw".
- `compact`: the bar plus one phrase from `p = mixed + clean + flourish`: 85 or more "very likely fine"; 60 to
  84 "likely fine"; 40 to 59 "could go either way"; under 40 "a long shot".
- Accessible: the legend sentence is the `aria-label`; the bars are `aria-hidden`.

### 4.9 DiceTray

- **Validation.** `dice.length` is 2 or 3 and every face is an integer from 1 to 6, else the tray renders the
  `rollSentence` as text only and logs one dev warning.
- **`diceLayout`.** With two dice both are kept. With three: walk the dice left to right and mark a die kept if
  its face equals a not-yet-matched value in `kept`; the one left over is set aside. If `kept` cannot be
  matched, keep the two highest (ties: the leftmost) and warn in dev.
- **Total.** `total = kept[0] + kept[1] + modifier`. The line reads "5 + 5 + 2 = 12"; a zero modifier is left
  out; a negative one reads "5 + 5 - 1 = 9". With `modifierParts`, small labels sit under the modifier
  ("Wits +2 · Tricky -1"); their sum is not checked against `modifier` beyond a dev warning.
- **Band.** `band` is displayed as given; the engine is the authority. In dev, warn if it differs from the
  plain rule (6 or less setback, 7 to 9 mixed, 10 or 11 clean, 12 or more flourish).
- **Layout.** A felt-coloured tray (`surface-2`, inset shadow) 132 px tall. Dice are 48 px rounded squares in
  `surface` with `ink` pips (SVG), centred with 12 px gaps.
- **Timeline** (normal mode), `t` in ms from mount or from a new `rollKey`:

  | t | What happens |
  |---|---|
  | 0 | `rpgSfx.dice()`. Dice drop in from above with a bounce and start tumbling: every 70 ms die `i` shows face `((final_i + k * (2 * i + 1)) % 6) + 1` for tick `k`, with a 15 degree rock. |
  | 600, 750, 900 | Die 0, 1, 2 land in turn on their real faces (squash 0.9, then spring back). Each landing: core `place` sound and `rpgHaptics.die()`. With two dice the landings are at 600 and 750. |
  | last landing + 200 | Three dice only: the set-aside die slides 16 px down, fades to 45 percent, and gets the caption "set aside". |
  | + 200 | The total line appears; the number counts up over 200 ms. |
  | + 300 | The band ribbon unrolls with `BAND_INFO[band].label` and its line. Flourish: `rpgHaptics.flourish()`, `Fx kind="spark"`, core `success` sound. Clean: core `success`. Mixed and setback: no extra sound. Setback never plays a "fail" sound. |
  | + 200 | `onSettled()`. Totals: 1,800 ms with three dice; 1,450 ms with two (the set-aside step and its 200 ms are skipped). |

- calm: dice fade in on their final faces (200 ms), the total and ribbon are visible at once, `onSettled` after
  300 ms. quick or `instant`: everything at once, `onSettled` in the same tick; `instant` plays no sound.
- `note` shows under the ribbon ("Grit +1").
- A live region (`aria-live="polite"`) receives `rollSentence` once, when settled:
  "Rolled 5, 2 and 5. Kept 5 and 5. Plus 2. Total 12. Flourish." (`rollSentence` uses the band label without
  its exclamation mark; a zero modifier drops the "Plus" part; a negative one reads "Minus 1".)

### 4.10 SealedPairPanel

Two slots, "Yours" and "{partnerName's}", stacked (`layout: 'stack'`, mine above) or side by side (`'split'`,
for short payloads such as a vote). Each slot is at least 96 px tall.

| state | My slot | Partner's slot | Actions |
|---|---|---|---|
| `draft` | `mine` (the feature's draft editor or summary), open frame | An open, empty frame with the invitation line for `what` (6.3). Three soft dots when `partnerActive`. | "Seal my {what}" primary, disabled when `canSeal === false` with `sealHint` under it |
| `mine-sealed` | `mine` inside a closed-seal frame with the tag "sealed · closed until you are both in" ("sealed · private until you both answer" when `what` is `answer`) | As in draft | "Unseal to change" secondary (only if `onUnseal`); the mine-sealed line for `what` |
| `theirs-sealed` | As in draft | A closed seal (art by `revealStyle`) with "{partnerName} has sealed a {what}"; it gives one soft pulse when this state is entered | "Seal my {what}" primary; the theirs-sealed line for `what` |
| `both` | `mine`, open | `theirs`, open; headed "{partnerName's} {what}", or "Fray, by {partnerName's} Standing Orders" when `theirsBy === 'fray'` | none (the feature's `footer`) |

Rules:

1. **Courtesy (U6).** In `draft`, `mine-sealed` and `theirs-sealed` the `theirs` node is not mounted (not
   hidden with CSS), unless `open` is true.
2. **Open table.** `open` true: both slots are always open, `theirs` is mounted live with the tag "open table",
   sealing still works (it means "ready"), and entering `both` plays no reveal: `onRevealed` fires at once.
3. **Reveal trigger.** The reveal plays when the panel is in `both`, `open` is false, `revealed` is not true,
   and it has not yet played for the current `revealKey`. That covers a live transition into `both` and a cold
   mount already in `both`. With `revealed === true` the panel renders open at once and does not call
   `onRevealed`.
4. **Reveal timeline** (normal mode). All three styles share three phases; only the art differs.

   | Phase | ms | shell | kettle | envelope |
   |---|---|---|---|---|
   | gather | 0 to 300 | Two closed clam shells slide to the centre | A kettle settles between the slots; the lid starts to rattle | Two envelopes slide to the centre |
   | open | 300 to 800 | Two wobbles of 120 ms, then both crack open with `Fx kind="shell-crack"` at 540 | Steam rises; whistle at 300 | Both flaps lift at 450 |
   | show | 800 to 1,100 | Shell halves drop away; both contents rise 12 px and fade in | Both cards fade up through the steam | Both cards slide up out of the envelopes |

   Sound: shell `rpgSfx.reveal()` at 540; kettle `rpgSfx.kettle()` at 300; envelope core `flip` at 450.
   Haptic: `rpgHaptics.reveal()` at the same moment. At 1,100 ms: `onRevealed()`, focus moves to the panel's
   heading "Both {what}s", and a polite live region says "Both {what}s are open."
   calm: sealed frames cross-fade to open content in 200 ms; the sound and haptic still fire. quick: instant.
5. **Sealing feedback.** When my state enters `mine-sealed` (from any state): the frame closes over `QUICK`,
   `rpgHaptics.seal()`, core `place` sound. When it enters `theirs-sealed` or the partner's side becomes sealed
   while mounted: one pulse on their slot and core `pop` at half volume. Neither plays on a cold mount.
6. **Unseal.** Offered only in `mine-sealed`. If the state becomes `both` before the unseal lands, the reveal
   plays; the feature's write will have failed or been ignored, and that is fine.
7. **Offline.** With `offline` true and my seal locked, the line "Sealed on this phone. It travels when you are
   back in range." shows under my slot. Nothing else changes; sealing is never blocked on the network.
8. **New round.** A changed `revealKey` resets "has played" so the next `both` reveals again.
9. `sealStateOf(pair)`: `bothLocked` gives `both`; else `mine?.locked` gives `mine-sealed`; else `theirsLocked`
   gives `theirs-sealed`; else `draft`.

### 4.11 SceneFrame

- Layout top to bottom: backdrop band (the `backdrop` node, or a panel tinted like the `RpgScreen` header; 36
  percent of the frame height, capped at 220 px); speaker plate; text bubble; `children`; choices or the Next
  control.
- **Speaker.** Portrait 64 px on `side`: the `portrait` node if given; else `HeroPortrait` when `speaker.hero`
  is set; else a round monogram (first letter of `cleanName(speaker.name)`) on the tint. The name plate shows
  `speaker.name`. Without `speaker` the bubble is centred narration with no plate and no tail.
- **Voice.** `plain`: body font in a rounded bubble with a tail toward the portrait. `yarn`: display font
  italic on a lined-paper card, slightly rotated (0.6 degrees; 0 in calm mode), for Dabble's entries. `form`: a
  stamped card with a header row (`formTitle`, default "Official Form") and a ruled body, for bureaucracy
  jokes.
- **Typewriter.** On in normal mode when `useRpgUiPrefs().typewriter` is true. Text appears at 45 grapheme
  clusters a second (split with `Intl.Segmenter` when available, else `Array.from`), pausing 180 ms after
  `.`, `?`, `!` and 90 ms after `,`. A tap on the bubble completes it at once. calm, quick or the switch off:
  full text at once. The complete text is always present for assistive tech (`aria-label` on the bubble; the
  animated span is `aria-hidden`), so a screen reader hears the line once, whole. A new `textKey` restarts it.
- **Choices.** A vertical list of full-width buttons, at least 48 px tall, label on the left, `tag` as a chip
  on the right. Tag `tone`: `me` uses `primary-soft` with a small paw glyph, `partner` uses `accent-soft` with
  a second-paw glyph, `both` uses `pearl-soft` with two paws, `info` uses `surface-2`. The glyph differs with
  the tone, so colour is never the only signal. Choices stay disabled until the typewriter has finished or
  been completed, and fade in then.
  A `disabled` choice is `aria-disabled`, stays focusable, shows its `tag` as the reason, does not call
  `onChoice`, and nudges 4 px sideways on tap (no nudge in calm mode).
  `onChoice(id)` fires once per tap; the tapped button shows `busy` until props change or 4 s pass, and the
  others are inert meanwhile.
- **Next.** With no `choices` and an `onNext`: the bubble is tappable and a 44 px "Next" button with a small
  bobbing arrow sits at the bottom right. The first tap completes the typewriter; the next one calls `onNext`.
  With neither `choices` nor `onNext` the frame is static (the feature is showing `children`, for example a
  `TogetherCard`).
- `CHOICE_TAG` holds the standard tag strings: `onlyYou` "only you", `partnerPicked` "your partner picked
  this", `bothPicked` "you both picked this", `needsPaw` "needs a paw", `sway` "Sway decides".

### 4.12 FrayBanner and TogetherCard

**FrayBanner.** A full-width strip, `surface-2`, 44 px minimum, `role="status"`: the mascot (the `mascot` node,
or a built-in 24 px rope-end glyph with two dot eyes) and one line.

- `tone: 'holding'`: `fmt("Fray is holding {hero's} end", ...)`.
- `tone: 'acted'`: `fmt("Fray, by {hero's} Standing Orders", ...)`.
- With `rule`: a second line in `ink-2`: "Standing Order {ruleIndex + 1}: “{rule}”", or "“{rule}”" without an
  index. With `ruleIndex` and no `rule`: "Standing Order {n}". With neither: tone `acted` shows "By stance"; tone
  `holding` shows one Fray line (section 6.5) picked by `hash32(heroName)`.
- `orderText(order, names)` builds the rule sentence: `{cond}: {use}{target}.` It is the player-facing text for **Standing Orders**
  everywhere (editor, banner, log). A Loose End's rule card comes from content (`explainOrder`, which wraps the engine's
  `describeOrder`); do not mix the two.

  | Cond | Phrase |
  |---|---|
  | `always` | "Always" |
  | `selfPoiseBelow` | "When my Poise is under {pct}%" |
  | `partnerPoiseBelow` | "When my partner's Poise is under {pct}%" |
  | `partnerFrazzled` | "When my partner is Frazzled" |
  | `foeHasMark` | "When a Loose End is {mark label}" |
  | `foeCountAtLeast` | "When {n} or more Loose Ends are about" |
  | `focusAtLeast` | "When I have {n} Focus" |
  | `tetherAtLeast` | "When the Tether is at {n}" |
  | `knotsShowing` | "When Knots are showing" |
  | `partnerSignal` | "When my partner signals {signal label}" |

  Use: `basic` "basic move", `guard` "Guard", `rally` "Rally", otherwise `names.skill(id)` (falling back to the
  id in title case). Target suffix: none for `guard` or for target `self`; `mostTangled` " on the most
  tangled"; `leastTangled` " on the least tangled"; `threatening` " on whoever is winding up"; `markedForMe`
  " on one I can cash"; `partner` " on my partner"; `sameAsPartner` " on my partner's pick";
  `mostFocus` " on whoever has the most Focus". The five `auto:` uses belong to Loose Ends and stances and never appear in a hero's
  orders; if one does: `auto:cash` "cash a mark", `auto:setup` "leave a mark", `auto:protect` "protect", `auto:untie` "untie a Knot",
  `auto:big` "the biggest move".
  Example: "When my Poise is under 40%: Guard." and "When a Loose End is Soaked: Cold Shoulder on one I can
  cash."

**TogetherCard.** A card with the mascot, a heading, one invitation line, an optional countdown line, and
actions.

- Heading: `fmt('{what} is one for two', { what })`.
- Invitation line: `INVITES[hash32(what) % INVITES.length]` (section 6.4).
- Partner line (only when `invited`): `fmt('An invitation is with {partner}.', ...)`, with the fallback "your
  partner".
- **Countdown.** `left = waitUntil - (nowMs + elapsedSinceMount)`. The card re-renders once a minute using
  `performance.now()` deltas; it never calls the clock itself. The line is deliberately soft:

  | left | Line |
  |---|---|
  | more than 90 minutes | "Fray can take the other end in about {h} hours" (`h = ceil(left / 1 hour)`, "about 1 hour" for one) |
  | 2 to 90 minutes | "Fray can take the other end in about {m} minutes" (`m` rounded up to the next 5) |
  | 0 to 2 minutes | "Fray is almost ready" |
  | 0 or less, or no `waitUntil` | "Fray is ready when you are" (only if `onContinueWithFray` exists) |

  `waitUntil` given without `nowMs`: treat `left` as unknown, show no countdown line and keep the Fray button
  hidden; dev warning.
- **Actions**, in the thumb zone: "Continue with Fray" (primary) only when `onContinueWithFray` exists and
  `left <= 0` or there is no `waitUntil`; "Send an invitation" (secondary) when `onInvite` exists and
  `invited` is not true, becoming a quiet "Invitation sent" line once `invited`; "Something else for now"
  (ghost) always, calling `onElsewhere`. Under them, up to three `meanwhile` chips headed "Meanwhile".
- The card never mentions the partner's absence, its length, or anything the partner has or has not done.
  There is no prop through which it could.

### 4.13 rpgSfx, rpgHaptics, sfxForEvent

- Every sound is a short recipe of notes played through `sfx.tone(freq, seconds, opts)` from `@/core/fx`, which
  already obeys the device sound switch and audio unlock. Its options are `{ type, volume, attack, slideTo, delay, vibrato, tremolo }`
  with `delay` in **seconds**. Notes that start within 100 ms use `delay`; later ones use `setTimeout(at)` with kept handles, because
  `stopAll()` has to be able to cancel them.
- Recipe type: `{ f: number /* Hz */; d: number /* ms */; at: number /* ms */; wave?: 'sine' | 'triangle' |
  'square' | 'sawtooth'; vol?: number /* 0..1, default 0.35 */ }[]`. The table is exported from `sfx.ts` as
  `RECIPES` for tests.

  | Name | Feel | Notes (`f`/`d`@`at`, wave) |
  |---|---|---|
  | `reveal` | a shell cracking open | 196/40@0 square vol 0.2; 523/90@60 sine; 784/140@150 sine |
  | `hit` | a soft rope thump | 180/70@0 triangle; pitch multiplied by 1, 1.06, 0.94 in rotation on successive calls |
  | `mark` | a tag being pinned on | 659/60@0 sine; 880/80@70 sine |
  | `cash` | a setup paying off | 880/50@0 triangle; 1175/50@50 triangle; 1568/140@100 triangle |
  | `knot` | a knot slipping loose | 247/80@0 sawtooth vol 0.2; 494/100@90 sine |
  | `settle` | a sigh of relief | 784/100@0 sine; 659/100@110 sine; 523/220@220 sine |
  | `splice` | two lines joining | 392/120@0 and 587/120@0 sine; 494/120@120 and 740/120@120 sine; 587/350@260, 880/350@260, 1175/350@260 sine vol 0.25 |
  | `dice` | dice in a wooden tray | 300/20@0, 340/20@90, 280/20@170, 320/20@260 square vol 0.18 |
  | `levelUp` | a small fanfare | 523/90@0; 659/90@90; 784/90@180; 1047/300@270, all triangle |
  | `kettle` | a kettle coming to the boil | 196/50@0 and 196/50@110 triangle vol 0.2; 1320/250@220 sine; 1397/300@440 sine |
  | `lineLit` | a line humming alight | 262/120@0; 392/120@120; 523/120@240; 784/500@360, all sine |

- Limits: a recipe has at most 8 notes, ends within 1,200 ms, and no note is louder than 0.6. The same name
  called again within 70 ms is dropped (volleys of hits do not stack into noise).
- `rpgHaptics` maps to `haptics` from `@/core/fx`: `seal` light, `reveal` medium, `die` tap, `flourish`
  success, `cash` light, `splice` heavy, `levelUp` success. Components call the sound and the haptic as two
  separate statements; neither function calls the other.
- There is no haptic and no harsh sound for a Frazzle, a setback, a regroup or a wait.
- `sfxForEvent`: `hit` gives `hit`; `mark` with op `add` gives `mark`, op `cash` gives `cash`, op `fade` gives
  null; `knot` with op `untie` gives `knot`, op `show` gives null; `stagger` gives `knot`; `splice` gives
  `splice`; `settle` gives `settle`; everything else gives null: `round`, `act`, `steady`, `cover`, `focus`, `status`, `tether`,
  `frazzle`, `rally`, `away`, `say`, `end`, `knot` with op `retie`, and any kind a newer engine adds.

### 4.14 fmt, cleanName, lintTemplate

Grammar:

```
placeholder := '{' key [ "'s" ] [ '|' form '|' form [ '|' form ] ] '}'
key         := [A-Za-z][A-Za-z0-9_]*
form        := any characters except '{', '}' and '|'
literal     := '{{' for a left brace, '}}' for a right brace
```

1. **`{key}` with a string value.** Insert `cleanName(value)`.
2. **`cleanName(raw, maxLen = 24)`**: Unicode NFC; remove C0 and C1 control characters, zero-width characters
   (U+200B to U+200F, U+FEFF) and bidirectional controls (U+202A to U+202E, U+2066 to U+2069); collapse every
   run of whitespace to one space; trim; if longer than `maxLen` code points, cut to `maxLen - 1` and add an
   ellipsis. The result may be empty.
3. **Empty name.** If the cleaned value is empty, use `o.fallback[key]`, else: `partner` gives "your partner",
   `hero` gives "your Tender", anything else gives "someone". If the placeholder is the first thing in the
   template, the fallback's first letter is capitalised. Real names are never re-cased.
4. **Right-to-left names.** If the cleaned name contains a strong right-to-left character (U+0590 to U+08FF,
   U+FB1D to U+FDFF, U+FE70 to U+FEFC), wrap it in U+2068 and U+2069 so it cannot reorder the sentence.
5. **`{key's}`.** The cleaned name (or fallback) followed by `'s`. "your partner" becomes "your partner's".
6. **`{key}` with a number.** The value must be a finite number; it is floored and printed with `String`. A
   non-finite number prints "0" and warns in dev.
7. **Plural forms.** `{n|one|other}` picks `one` when the number is exactly 1, else `other`. `{n|zero|one|
   other}` also picks `zero` at 0. Inside a form, `#` is replaced by the number. A plural placeholder with a
   string value is an error (rule 9).
8. **Single pass.** Inserted values are never scanned again. A hero named `{partner}` prints as `{partner}`.
9. **Errors.** An unknown key, a malformed placeholder or a wrong value type throws in dev (`import.meta.env.DEV`)
   with the template in the message. In production it inserts an ellipsis and carries on.
10. Extra keys in `v` are ignored. Output is plain text.

`lintTemplate(template, allowedKeys?)` returns one message per problem:

| Rule | Flags |
|---|---|
| L1 pronouns | whole words, any case: he, she, him, her, hers, his, himself, herself, they, them, their, theirs, themself, themselves |
| L2 banned words | streak, missed, failed, lapsed, forgot, overdue, "waiting on you", should, must, host, guest, carry, sidekick, behind, "catch up", kill, slay, destroy, defeat, die, dead, attack, weapon, damage |
| L3 away talk | ago, "last seen", "been away", "has not", "hasn't", "have not", "haven't", "still no", "yet to" |
| L4 grammar | unbalanced braces, bad key, wrong number of forms |
| L5 keys | a key not in `allowedKeys` (when given) |
| L6 tone | more than one exclamation mark; longer than 160 characters |

Write around a flagged word rather than excusing it: "the Loose Ends" instead of "them", "both open" instead
of "they both open".

---

## 5. Data model

The kit owns **no shared collections and sends no channel messages**. Its components hold only ephemeral React
state (animation phase, typewriter position, which sheet is open).

| Thing | Where | Notes |
|---|---|---|
| `rpg-ui.quickReveals`, `rpg-ui.typewriter` | `@/core/prefs` (this device only, not synced) | Booleans, defaults false and true. A partner never sees the other's choice. |
| `rpg-ui.demo/{memberId}` | Synced documents, **dev gallery only** | `{ v: 1; what: SealWhat; pick: string; locked: boolean; round: number }`. Written with plain `db.set`. Never created in a production build. |

The documents behind each component belong to `rpg-save` and the features. For the builder's orientation only:

| Component input | Document (owner) | Write discipline (done by the feature, never the kit) |
|---|---|---|
| `SealedPairPanel.state`, `mine`, `theirs` | `rpg-save.seals/{contextId}.{memberId}` | Plain optimistic writes for draft, lock and unlock; an ordinary shared document hidden by courtesy. Deep Coals answers use truly private documents with `strict`. |
| Bars, pips, marks, Tether | `rpg-save.runs/{runId}.battle.state` | Compare-and-set by whichever phone resolves the round |
| `DiceTray.dice`, `kept`, `band` | the run's scene history entry | Compare-and-set on the scene advance; rolled once, stored, never re-rolled |
| `SceneFrame.choices` tags | the run's scene state and vote seals | Compare-and-set advance; votes are seals |
| `TogetherCard.waitUntil` | `rpg-save.runs/{runId}.waitUntil` | Set when the run opens |
| `RewardSummary.bundle`, `receipt` | the grant receipt of `rpg.finishRun`; `rpgMoments.nodeDone` | Idempotent by run id |
| `RpgScreen.steps` | `rpg-save.steps/{memberId}` | — |
| `partnerActive` | a run-scoped realtime channel or presence | Ephemeral; garnish only |

---

## 6. Content needed

All strings live in `copy.ts` as `const COPY = { ... }`, each entry a template plus its allowed keys, each
passing `lintTemplate`. Tone: overview section 8 (seaside warmth, dry maritime bureaucracy, verbs of care and
ropework, invitations not debts). US spelling. No exclamation marks except in the Flourish label.

### 6.1 Mark labels and blurbs (6 entries, final)

| Mark | Label | Blurb |
|---|---|---|
| soaked | Soaked | "Wet through and a little off balance." |
| warmed | Warmed | "Toasty, relaxed, guard well down." |
| snagged | Snagged | "Caught on something and going nowhere." |
| dizzy | Dizzy | "Currently seeing two of everything." |
| listening | Listening | "Has stopped to hear you out." |
| lit | Lit | "Standing in plain lantern light." |

### 6.2 Signals, speeds, bands, labels (final)

| Signal | Label | Blurb |
|---|---|---|
| setting-up | Setting up | "I am leaving a mark for you." |
| cover-me | Cover me | "I could use a paw this round." |
| going-big | Going big | "Spending my Focus on something large." |
| your-call | Your call | "I will fit around whatever you do." |
| untying | Untying | "I am on the Knots." |
| saving-up | Saving up | "Quiet round. Building Focus." |

| Speed | Label | Blurb |
|---|---|---|
| swift | Swift | "Goes first. Set up with this." |
| steady | Steady | "Goes in the middle." |
| slow | Slow | "Goes last and lands hard. Cash in with this." |

| Band | Label | Line |
|---|---|---|
| setback | Setback | "That is how the good stories start." |
| mixed | Mixed | "It works. Mostly." |
| clean | Clean | "Neatly done." |
| flourish | Flourish! | "Somebody write that down." |

`CALLING_LABEL`: Breakwater, Whipcord, Weatherhand, Kelpwright, Lightkeeper, Rigger. `TRAIT_LABEL`: Brawn,
Finesse, Wits, Heart. `SLOT_LABEL`: Tool, Garb, Charm, Memento. `RARITY_LABEL`: Common, Fine, Rare, Storied.
`STAT_LABEL`: Poise, Power, Ward.

### 6.3 Seal copy (5 kinds, 6 strings each; the builder completes the table in this voice)

| what | Seal button | Empty partner slot | Mine sealed | Theirs sealed | Both heading |
|---|---|---|---|---|---|
| plan | "Seal my plan" | "Room here for {partner's} plan" | "Sealed. You can still change it." | "{partner} has sealed a plan. Seal yours and both open." | "Both plans" |
| vote | "Seal my vote" | "Room here for {partner's} vote" | "Your vote is in the shell." | "{partner} has voted. Yours opens both." | "Both votes" |
| answer | "Seal my answer" | "The kettle keeps a place for {partner's} answer" | "Your answer is keeping warm." | "{partner} has left an answer in the kettle." | "Both answers" |
| pick | "Seal my pick" | "Room here for {partner's} pick" | "Picked and sealed." | "{partner} has picked. Yours opens both." | "Both picks" |
| ingredient | "Seal my ingredient" | "The pot has room for {partner's} ingredient" | "In the pot, lid on." | "{partner} has added something. No peeking." | "Both ingredients" |

### 6.4 Invitation lines for `TogetherCard` (12 needed; 8 examples)

One sentence or two short ones, under 90 characters, never about the partner's absence.

1. "Better with two. The kettle is on whenever you are both here."
2. "This knot has two ends. One is yours."
3. "Saved for the pair of you. It will keep."
4. "Two signatures required. Form 7-C is very clear about this."
5. "A two-Tender job. No rush on it at all."
6. "Fray has put a little flag on this one."
7. "Some things want both of you in the room. This is one."
8. "It will be exactly where you left it."

### 6.5 Fray lines (8 needed; 6 examples)

Used as the second line of `FrayBanner` in `holding` tone when no rule is quoted, picked by `hash32(heroName)`.

1. "Following {hero's} Standing Orders to the letter."
2. "Fray has the other end and a very serious expression."
3. "{hero's} Standing Orders are in good paws. Good fibers, anyway."
4. "Fray read the orders twice. Possibly upside down. It went fine."
5. "The other end is held. Firmly. Slightly too firmly."
6. "Fray salutes on {hero's} behalf."

### 6.6 Reward headings (10 needed; 6 examples)

Picked by `hash32` of the XP and item count. Dry, modest, never triumphant over anyone.

1. "Tidy work."
2. "That is that sorted."
3. "Nicely tied."
4. "Settled, and politely too."
5. "Logged, stamped, filed."
6. "The sea is a little neater."

Fixed strings: "+{xp} XP for the pair", "Together +25%", "For the pair", "Nothing loose this time",
"in {name's} Kitbag", "A quiet one. The sea noticed anyway.", "The shell jar is resting until morning.
Everything else still counts.", "Onward".

### 6.7 Loading lines (16 needed; 6 examples)

Two to four words and an ellipsis, picked by `hash32` of the screen title.

1. "Coiling rope…"
2. "Counting biscuits…"
3. "Asking the kettle…"
4. "Untangling the paperwork…"
5. "Checking both ends…"
6. "Waking Fray gently…"

### 6.8 Other fixed strings

The `RpgNotice` table (3.2), the Steps sheet (4.2), the mark info sheet line (4.5), the countdown lines
(4.12), `CHOICE_TAG` (4.11), `orderText` phrases (4.12), "set aside", "with a paw", "Skip", "Next", "you",
"held by Fray", "open table", "sealed · closed until you are both in", "sealed · private until you both answer", "Sealed on this phone. It travels when you are
back in range.", "Unseal to change". Total: about 150 strings.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit grants nothing, spends nothing, notifies nobody, posts nothing and records no stats. It has no import
that could.

- **Rewards.** `RewardSummary` only displays a `RewardReceiptLike` that the feature obtained from
  `rpgMoments.nodeDone` or `rpgMoments.jointAct`. The Pearl chip appears only when the receipt carries Pearls,
  which the platform pays only for joint acts.
- **Notifications.** `TogetherCard.onInvite` and `SealedPairPanel.onSeal` are plain callbacks. The feature
  decides whether to call `rpgMoments.waiting` (class `turn`, one per run tag) and passes back `invited`.
- **Feed and stats.** None. Features post through `rpgMoments.post` and `rpgMoments.bump`.
- **Copy guard.** Because every waiting and reward string comes from `copy.ts`, the domain's "invitation, not
  debt" rule is enforced by this kit's lint test rather than by twelve reviews.

---

## 8. Juice and delight

- **Shell crack.** The signature moment of the domain: two shells meet, wobble twice, crack, and both plans
  rise at once. Same timing on both phones, played when each phone learns both seals are in.
- **Bars with memory.** A lost segment lingers as a ghost before it shrinks, so a hit reads as a hit. Tangle
  loops visibly unravel. A settled Loose End's bar ties itself into a bow.
- **Pips and knots.** Focus pips pop when gained and hatch when about to be spent. The Tether pulses along the
  rope and its first three knots light up with the words "Splice ready".
- **Dice.** A three-beat landing with one haptic tap per die; the set-aside die steps politely out of the way;
  the band unrolls like a ribbon. A setback gets the same care as a flourish and no sad sound.
- **Hero faces.** `HeroCard` switches to `oops` when Frazzled; `RewardSummary` portraits use `grin`; the
  sealed slot's portrait (when the feature passes one) looks `determined`.
- **Fray cameos.** Fray holds the rope in `FrayBanner` and plants a small flag in `TogetherCard`. The built-in
  glyph has two dot eyes and one frayed strand; with `rpg-art-world` loaded, features pass `FrayMascot`
  (`holding` in the banner, `bouncy` on the card, `proud` once "Continue with Fray" is live).
- **Three registers.** `SceneFrame` gives Dabble's Yarn a slightly crooked handwritten card and official forms
  a stamped one, so the humour lands before a word is read.
- **Sound.** Eleven short warm tones in one pentatonic family (C, D, E, G, A), so any two that overlap still
  sound like one game. `cash` is the brightest; `settle` descends; `lineLit` holds its last note.
- **Haptics.** Seal: light. Reveal: medium. Splice: heavy. Level up and flourish: success. Nothing buzzes for
  a Frazzle, a setback or a wait.
- **Restraint.** No screen shake, no red flashes, no countdown ticking. Waiting states sit still.

---

## 9. Accessibility and settings

- **Targets.** Every control is at least 44 by 44 px; scene choices at least 48 px tall; 8 px between
  neighbouring targets.
- **Values as text.** Every bar and meter is a `role="meter"` with `aria-valuetext`; visible numbers by default
  on `md` sizes. `FocusPips` and `TetherMeter` expose "n of max" text. `OddsHint` and `DiceTray` expose a full
  sentence. Rarity, speed, marks and signals always show a word next to the glyph (or carry it as the
  accessible name at `sm`).
- **Not colour alone.** Low Poise: wavy edge plus chevron. Tangle: loop density. Cover: hatching. Marks: the
  `rpg-art` shapes. Mine versus partner's mark: notch side and style. Bands: four fill patterns. Rarity:
  notches. Compare: arrows and signs. Choice tags: different glyphs per tone.
- **Reduced motion.** Section 4.1 rule 2: the calm version of every timeline is one cross-fade of at most
  200 ms, with no particles. `RpgUiSettings` offers "Quick reveals" (skip them all) and "Typewriter text".
- **Skip.** Every timeline over 400 ms has a visible Skip button and tap-to-skip (4.1 rule 3).
- **Sound and haptics independent.** Separate calls, each through `@/core/fx`, each obeying its own device
  switch. Turning one off never changes the other. `quiet` silences both for replays.
- **Screen readers.** `SealedPairPanel` announces "Both plans are open" politely and moves focus to the
  revealed heading. `DiceTray` announces the roll sentence once. `FrayBanner` is a status region.
  `SceneFrame` exposes the full line immediately, regardless of the typewriter. Decorative art is
  `aria-hidden`; `HeroPortrait` gets `title` "{name}, {calling}".
- **Keyboard and switch access.** Real buttons throughout; `SignalPicker` is a radio group with arrow keys;
  visible focus rings from the UI kit; disabled choices stay focusable and explain themselves.
- **Text scaling.** No fixed heights; at 200 percent, bar numbers wrap under the bar, `SkillCard dense` drops
  to one column, and reward columns stack.
- **No timed input.** Nothing in the kit expects a tap within a time. The `TogetherCard` countdown counts
  toward an option becoming available, never toward something being lost.
- **Themes.** Semantic tokens only, so light and Night Cove both work; the tint is mixed at 14 percent so
  text contrast is unchanged.
- **Names.** Any hero or partner name is cleaned, length-limited and direction-isolated by `fmt`; a name of
  emoji, a very long name or a right-to-left name cannot break a layout or a sentence.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-ui` is clean: no type errors in the kit's files and all unit tests pass.
2. `index.ts` exports every name in section 3, and a type test proves each overview 5.6 call shape still
   compiles unchanged (U1).
3. A source scan test finds no import of `db`, `useDoc`, `useCollection`, `channel`, `useChannel`,
   `usePresence`, `useMe`, `usePartner`, `now`, `@/core/services` or `@/kits/rpg-art-world` outside
   `gallery/` and `dev/`, that `@/core/rewards` is imported only for `RewardChips` in `RewardSummary.tsx`, and no `Math.random`, `Date.now`, `dangerouslySetInnerHTML`, `TimeAgo` or `formatRelative`
   anywhere in the kit.
4. Every component renders without error when mounted cold in each of its states (table-driven DOM test over
   all `SealState`s, Frazzled, settled, empty bundle, no speaker, no choices, 2 and 3 dice).
5. `SealedPairPanel` does not mount the `theirs` node in `draft`, `mine-sealed` or `theirs-sealed` (asserted
   by a marker element), does mount it with `open`, and mounts it in `both`.
6. Entering `both` plays the reveal once and calls `onRevealed` exactly once (also under strict mode); with
   `revealed` it renders open at once and does not call it; a new `revealKey` arms it again.
7. `DiceTray` with `[5, 2, 5]` kept `[5, 5]` and modifier 2 sets aside the 2; `onSettled` fires once at about 1,800 ms, on
   skip, or at once with `instant`; the live region reads "Rolled 5, 2 and 5. Kept 5 and 5. Plus 2. Total 12.
   Flourish."
8. With reduced motion on, no element in the kit gets a transform animation, every reveal completes within
   300 ms, and the same sound and haptic calls are still made (spied through a mocked `@/core/fx`).
9. With the sound switch off and haptics on (and the reverse), exactly the enabled one still fires; no
   component calls a sound and a haptic through one shared function.
10. `fmt` passes its table tests: plural forms, `'s`, a 60-character name is cut to 24 with an ellipsis, a
    name containing `{partner}` prints literally, an empty partner name becomes "your partner" (capitalised
    at the start of a template), a right-to-left name is isolated, a missing key throws in dev.
11. Every string in `copy.ts` passes `lintTemplate` with its declared keys; the test fails on a planted "they"
    and a planted "hasn't".
12. `RewardSummary` shows two hero columns whenever the party has two heroes, including when one hero's list
    is empty and when that hero was held by Fray; `onDone` fires only from the button.
13. `TogetherCard` shows "Continue with Fray" only when allowed, shows "about 6 hours" for a `waitUntil`
    5 h 10 min ahead, and its rendered text never contains a number of hours or days about the past.
14. Every `rpgSfx` recipe has at most 8 notes, ends within 1,200 ms and stays at or under 0.6 volume; a second
    call within 70 ms is dropped; `stopAll` cancels pending notes.
15. Every pressable element in the gallery measures at least 44 by 44 px (Playwright bounding boxes), and at
    360 px wide no screen scrolls sideways, in both themes.
16. `skillMarks`, `orderText`, `diceLayout`, `sealStateOf`, `compareItems`, `toRewardView` and `sfxForEvent`
    have unit tests covering every branch listed in section 4.
17. **Two phones** (`node scripts/play.mjs rpg-ui`, on the gallery's "Pair demo"): A picks an option and taps
    "Seal my pick". A's panel reads "Picked and sealed."; within two seconds B's panel shows A's side sealed
    and B's page does not contain A's option text anywhere in the DOM. B picks and seals. Both phones play the
    shell reveal and then both show both picks. B reloads: the panel opens already revealed with no animation
    (the demo passes `revealed`). A taps "Next round": both phones return to `draft`.
18. **Partner offline** (same script): B goes offline (`context.setOffline(true)`), A seals; A sees "sealed"
    and no error; B comes back online and sees A's side sealed. A goes offline and seals: A sees the "travels
    when you are back in range" line.
19. The screenshots in `.shots/rpg-ui/` have been looked at, at 390 px and 360 px, light and Night Cove, and
    nothing is cramped, clipped or unstyled.
20. `README.md` documents the API with the examples from 3.11, the deviations from this spec, and the "later"
    list.

---

## 11. Build notes

### 11.1 Size

Twenty components plus four small subsystems. Honest estimate: about 1,700 to 1,900 lines of source without
tests, which is past the M band. It stays one module because every part is small and independent. If the
session runs short, cut in this order (each is a clean cut that leaves the API in place): the kettle and
envelope reveal art (both fall back to the shell art; the prop still type-checks), `OddsHint.withPaw`,
`RpgUiSettings` (the prefs hook stays), the `yarn` and `form` voices (render as `plain`), Fray lines (6.5).
Never cut: anything in the must-have list below, the courtesy rule, the lint test.

### 11.2 Suggested files

| File | Contents | Lines |
|---|---|---|
| `index.ts` | exports only | 50 |
| `fmt.ts` | `fmt`, `cleanName`, `lintTemplate` | 140 |
| `copy.ts` | every string and label table | 190 |
| `sfx.ts` | `RECIPES`, `rpgSfx`, `rpgHaptics`, `sfxForEvent` | 120 |
| `motion.ts` | timing constants, `useMotionMode`, `useOnce(key)` | 50 |
| `context.tsx` | `RpgUiProvider`, `useRpgUiPrefs`, `RpgUiSettings` | 70 |
| `RpgScreen.tsx` | `RpgScreen`, Step chip and sheet, `RpgNotice` | 170 |
| `bars.tsx` | `PoiseBar`, `TangleBar`, `FocusPips`, `TetherMeter` | 220 |
| `chips.tsx` | `MarkChip`, `SpeedTag`, `SignalPicker`, `SignalBadge` | 170 |
| `HeroCard.tsx`, `SkillCard.tsx`, `skill-view.ts` | cards, `skillMarks` | 200 |
| `ItemCard.tsx`, `item-view.ts` | card, `compareItems` | 160 |
| `RewardSummary.tsx`, `reward-view.ts` | summary, `toRewardView` | 200 |
| `DiceTray.tsx`, `dice.ts`, `OddsHint.tsx` | tray, `diceLayout`, `rollSentence`, odds | 230 |
| `SealedPairPanel.tsx`, `seal.ts`, `reveal-art.tsx` | panel, `sealStateOf`, three art sets | 260 |
| `SceneFrame.tsx` | frame, typewriter hook | 170 |
| `waiting.tsx`, `order-text.ts`, `countdown.ts` | `FrayBanner`, `TogetherCard`, `orderText`, countdown buckets | 180 |
| `gallery/Gallery.tsx`, `gallery/PairDemo.tsx` | dev harness (not counted in the size) | 250 |
| `e2e.play.mjs`, `README.md`, `*.test.ts(x)` | | — |

### 11.3 Pure units that need unit tests

`fmt`, `cleanName`, `lintTemplate` (plus the whole-table copy lint); `RECIPES` limits and the 70 ms guard
(mocked `@/core/fx`, fake timers); `sfxForEvent`; `skillMarks`; `orderText` (every `Cond` and `TargetRule`);
`diceLayout` and `rollSentence` (2 dice, 3 dice, ties, an unmatched `kept`); `sealStateOf`; `compareItems`;
`toRewardView` (viewer first, empty hero kept, name fallbacks); the countdown buckets (boundaries at 2 and 90
minutes, zero and negative); the tint derivation. DOM tests (`// @vitest-environment happy-dom`): acceptance
items 4 to 9, 12 and 13. Source-scan tests: acceptance item 3.

### 11.4 The gallery and the two-phone run

Kits have no route. `RpgUiGallery` is a lazy component with one section per export, driven by `fixtures` from
`rpg-engine` and local state, plus a **Pair demo** that drives a real `SealedPairPanel` from two documents in
`rpg-ui.demo` (`useCollection`, plain `db.set`), a "Next round" button, and an offline indicator from
`useConnection`. Nothing outside `gallery/` may import the SDK.

To mount it: `dev/demo.html` renders `RpgUiGallery`, and `e2e.play.mjs` sets
`export const route = '/src/kits/rpg-ui/dev/demo.html'` (`docs/api/tooling.md`). `scripts/shot.mjs` opens the same path. No
request to another module is needed.

### 11.5 Dependencies and risks

- **Core APIs exist** (`docs/api/ui.md`, `docs/api/fx.md`). `Screen` takes `title, subtitle, back, backLabel, actions, headerExtra, footer,
  scroll, padded, tone, hideHeader, bodyRef, className, bodyClassName`; use `tone="adventure"`. It has **no `banner` slot**: put the
  banner and the region stripe in `headerExtra`, which stays above the scroll area. `haptics` has `tap, light, medium, heavy, success,
  error`.
- **Engine types** are those of `rpg-engine` section 3. The kit reads only: `SkillDef` (`name`, `desc`, `icon`, `cost`, `speed`,
  `target`, `effects`), `ItemInstance`, `ItemBaseLike`, `HeroBuild` (`name`, `calling`, `look`), `HeroStats`,
  `Order`, `BattleEvent`, `Unlock`, and `Bundle` through `toRewardView` alone. Compile against the engine's
  `types.ts` as soon as it lands; if a field differs, adapt the one view file named in 11.2.
- **`kept` semantics.** This spec treats `rollCheck().kept` as the two kept face values. If the engine returns
  indexes instead, change `diceLayout` only and note it in the README.
- **`rpg-art` may land later.** `HeroPortrait`, `MarkIcon`, `SkillIcon`, `ItemIcon`, `CallingCrest`,
  `MaterialIcon` and `Fx` are used as sketched in overview 5.4. Build pure logic, `fmt`, copy and sounds first;
  wire art last. Do not stub art inside this kit.
- **Typewriter and long names.** Segment by grapheme so emoji and combined characters never split; test with a
  flag emoji and a right-to-left name.
- **Audio timing.** `setTimeout` scheduling drifts by a few milliseconds; recipes are written so that does not
  matter. Do not open an `AudioContext` in this kit.
- **Glyphs.** Signal, speed and tag glyphs may come from `lucide-react` (installed) or be inline SVG. Check the
  installed version's icon names before importing; never add a package.

### 11.6 v1 and later

**v1 (must have):** `RpgScreen` with the Step chip and `RpgNotice`; all battle primitives (`PoiseBar`,
`TangleBar` with preview, `FocusPips`, `TetherMeter`, `MarkChip`, `SpeedTag`, `SignalPicker`, `SignalBadge`,
`FrayBanner`); `HeroCard`, `SkillCard`, `ItemCard` with the delta-row compare; `SealedPairPanel` with all four
states, the courtesy rule, open table, the shell reveal, and the kettle and envelope art on the shared
timeline; `DiceTray` and `OddsHint`; `SceneFrame` with typewriter, choices and tags; `TogetherCard`;
`RewardSummary`; `rpgSfx` (all eleven), `rpgHaptics`, `sfxForEvent`; `fmt`, `cleanName`, `lintTemplate`,
`orderText`, `skillMarks`; the label tables; the gallery with the Pair demo; tests in 11.3.

**Later:**

- More reveal styles (a rope knot pulled from both ends for Pair Knacks, a pot lid for the pot-luck).
- Richer compare: a full derived-stat diff after equipping, Twin gear set preview, compare against the
  partner's worn item for gifting.
- `PoiseBar` preview of the incoming hit from Loose End intents.
- `eventText(e, names)`: the plain-text battle log line for every `BattleEvent`, if `rpg-battle` and
  `rpg-chronicle` both need it.
- A portrait row with the partners' Cove otters "reading along" (needs overview open question 7).
- Per-region sound colour (a different octave per region) and a quiet ambient bed.
- Localisation: `fmt` plural categories beyond one / other, and a string table per locale.

### 11.7 Changes

Made after this file was first readable. No export was renamed.

1. A Signal is visible once sealed, not at the reveal (2.2, 3.3).
2. The example acknowledges a round after its playback, not at the reveal (3.11).
3. `toRewardView` and `RewardSummary` accept `rpg-save`'s `GrantReceipt` with an `item(uid)` lookup; the engine `Bundle` has no owners (3.5, 4.7).
4. `ItemBaseLike.desc` is `text`, as in the engine; the stat line uses `itemStatPct` and a percent sign (3.4, 4.6).
5. `orderText` covers `mostFocus` and `auto:` uses; it is the sentence for Standing Orders, `explainOrder` the one for Loose Ends (4.12).
6. `sfx.tone` options, `Screen` props and `RewardChips` are the real ones. The banner lives in `headerExtra` (4.7, 4.13, 11.5).
7. The sealed tag no longer claims secrecy for courtesy seals (4.10, 6.8).
8. The gallery opens as a dev page; no `rpg-hub` route is needed (11.4).
