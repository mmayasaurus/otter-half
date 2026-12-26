# `rpg-engine` — Rules Engine

| | |
|---|---|
| Kind | kit (`src/kits/rpg-engine/`, public entry `index.ts`) |
| Size / priority | L · priority 1 · build wave 0 |
| Depends on | nothing. No React, no `@/core/*`, no other kit, no content imports, no installed packages |
| Used by | every other `rpg-*` module |
| Reads first | `docs/BRIEF.md`, `docs/specs/rpg/_overview.md` (sections 2.3, 2.4, 4.2, 5.1) |

All numbers that the overview's section 2.4 lists are owned here. Other modules read them from this kit's
exports and never restate them. Section 3.16 lists what each sibling spec asked for and where the answer is.

---

## 1. Summary and fantasy

The Rules Engine is the rulebook of The Gentle Latitudes written as pure functions: dice that both phones roll
identically, the simultaneous-round untangling resolver, the if-then rule evaluator that lets Fray hold an
absent partner's end, lend-a-paw checks, loot for both heroes, expedition maps, timed errands and Dabble's
recap. It has no screen and stores nothing. Its job is to make every rule a couple meets exact, fair, legible
and the same on both phones, so that the features built on it can spend their effort on the shared moment
(the shell cracking open, the Knot coming undone) instead of on arithmetic. Because one resolver also runs the
absent hero from the Standing Orders their partner wrote, playing alone still feels like playing with them.

---

## 2. Modes and two-player model

The engine has no network code. It is designed so that `rpg-save` can drive it from two phones with synced
documents and compare-and-set, and so that nothing it computes ever depends on which phone ran it.

### 2.1 What each phone does with the engine

| Moment | Phone of partner A | Phone of partner B | Engine calls |
|---|---|---|---|
| Opening an untangling | Either phone creates the run. The first write wins by compare-and-set; the other phone reads it. | same | `startBattle` (once, by the phone that creates the battle) |
| Planning a round | Sees the same state, the same telegraphed Loose End intents, their own legal actions and previews. | same, for their own hero | `foeIntents`, `legalActions`, `previewAction` (local, read-only, on both phones) |
| Sealing | Writes a courtesy-sealed plan document. Sees only that B has sealed, plus B's Signal. | same | none |
| Resolving | Whichever phone first sees both seals locked computes the round and writes the run document with compare-and-set. The losing phone discards its result and renders the stored one. | same | `resolveRound` (once per planned round), then `stateHash` |
| Watching | Plays `lastEvents` from the run document, in order. | same, whenever it next opens the run | none (events are data) |
| Partner away | Seals a plan, taps "continue with Fray". The present phone computes the absent hero's action from the absent partner's Standing Orders and resolves at once. | Later reads the stored events and sees which of their own rules fired. | `echoAction`, `resolveRound` |

Rules that make this safe:

- **Same inputs, same outputs.** Every function is pure and total. Both phones calling `foeIntents`,
  `legalActions` and `previewAction` on the same stored state get identical answers, so the plan each partner
  seals was made against the same picture.
- **Only one result is ever stored.** Determinism is a test and replay tool. If two app versions would compute
  different rounds, the compare-and-set winner's result is the truth and the other phone just plays it.
  `run.battle.engineV` records which rules resolved the fight.
- **No hidden information.** The seed is shared and nothing in the engine may be used to hide facts from one
  partner. Courtesy seals are a UI promise kept by `rpg-save`, not a secret.
- **Events are the only thing the UI plays.** A phone that was offline replays the stored event list and ends
  in the same place as the phone that resolved it.

### 2.2 The three tempos, as the engine sees them

| Tempo | Plans per exchange | Engine entry point | Absent hero |
|---|---|---|---|
| Live | one action per hero | `resolveRound` | not applicable |
| Relay | up to three actions per hero | `resolveRound` in a loop, or `resolveVolley` (section 4.17) | not applicable |
| Echo | one to three actions from the present hero | `echoAction` for the absent hero, then `resolveRound`, once per round | run by their own Standing Orders, at full stats |

A fight may change tempo between rounds; the state has no tempo field. Fray can finish a Splice the present
partner opens, never opens one, and can be handed a Banked Assist (`Action.assistOf`).

### 2.3 Partner offline or away

- Everything in the engine works with no connection: all calls are local and synchronous.
- A solo player can plan, preview, resolve with Fray, roll checks with a paw lent "by Fray" (the caller decides
  whether a Paw is spent), open caches and claim errands. Whether a result can be saved offline is
  `rpg-save`'s decision; the engine is unaffected.
- If both phones resolved the same round while one was offline, the compare-and-set loser re-reads. Because
  the engine is deterministic the two results are normally identical; `rpg-save` compares `stateHash` in dev
  builds and logs a determinism warning on mismatch.
- **Absence is never the weaker way to play.** Fray's hero has full stats, Fray's actions never teach an
  `adapts` Loose End anything (section 4.13), and every wind-up can be answered by Standing Orders alone.
- Nothing in the engine reads a clock. Timed tasks take server time as an integer argument, and no function
  returns or formats how long anyone has been away.

---

## 3. Public API

Everything below is exported from `src/kits/rpg-engine/index.ts`. Consumers import `@/kits/rpg-engine` only.
Every name in the overview's section 5.1 sketch is kept with the same argument order. Section 3.15 lists the
additions this spec makes (all optional fields, optional trailing arguments or new exports).

### 3.1 Constants

```ts
export const ENGINE_V = 2;                 // bump when a rule change alters any golden replay
export const GEN_V = 1;                    // expedition generator version, stored in ExpeditionMap.genV
export const ITEM_V = 1;
export const LEVEL_CAP = 30;
export const XP_TABLE: readonly number[];  // XP_TABLE[L-1] = xpToNext(L) for L = 1..29
export const XP_TOTAL = 8253;
export const FOCUS_MAX = 3;
export const TETHER_MAX = 5;
export const SPLICE_COST = 3;
export const FOREVER = 99;                 // a duration of 99 or more never counts down
export const MARKS: readonly MarkId[];     // ['soaked','warmed','snagged','dizzy','listening','lit'] — this order is rule-bearing
export const TRAITS: readonly TraitId[];   // ['brawn','finesse','wits','heart']
export const SLOTS: readonly Slot[];       // ['tool','garb','charm','memento']
export const SIGNALS: readonly Signal[];
export const STANCES: readonly StandingOrders['stance'][];
export const ARCHETYPE: Record<LooseEndDef['archetype'] | 'snarl', { tanglePct: number; powerPct: number }>;
export const TUNING: Record<Tuning, { foePowerPct: number; tanglePct: number; extraKnots: 0 | 1 }>;
export const RULES: { startFocus: 1; focusPerRound: 1; guardTakenPct: 50; guardFocus: 1; rallyPct: 30; cashPct: 50;
  mirrorCashPct: 25; corneredPct: 25; mimicPct: 60; adaptsPct: 50; sameAgainPct: 20; fatiguePct: 10;
  cherishedPct: 2; varianceLow: 90; varianceSpan: 21; wanderRound: 3; fuse: 3;
  softCap: { untangle: 10; knotty: 14; snarl: 18 } };
export const GEAR: GearTuning;             // section 4.18; the default when a core pack carries no tuning
export const XP_REWARD: { untangle: 10; knotty: 20; scene: 8; camp: 5; snarl: 60; tieup: 8; trader: 0; cache: 0;
  firstSplice: 5; oddJob: 5; togetherPct: 125; offPathAfter: 6; offPathPct: 50 };
export const UNLOCKS: readonly Unlock[];   // the whole schedule, levels 1..30
export const POWER_BUDGET: Record<0 | 1 | 2 | 3, { single: number; marked: number; cash: number; all: number;
  steadyOne: number; steadyBoth: number; coverOne: number; coverBoth: number }>;   // content guidance, section 6.2
export const BUILTIN_STATUSES: readonly StatusDef[];      // guarded, covering, decoy, staggered (section 4.12)
export const SIGNATURE_MOVES: Record<Behavior, readonly Id[]>;    // section 4.13
export const YARN_KINDS: readonly Id[];
export const YARN_TEMPLATES: Record<Id, { one: string[]; many?: string[]; weight: number }>;
```

### 3.2 Shared scalar types

```ts
export type Id = string;                       // kebab-case, unique per kind, never reused
export type MemberId = string;
export type TraitId = 'brawn' | 'finesse' | 'wits' | 'heart';
export type MarkId = 'soaked' | 'warmed' | 'snagged' | 'dizzy' | 'listening' | 'lit';
export type CallingId = 'breakwater' | 'whipcord' | 'weatherhand' | 'kelpwright' | 'lightkeeper' | 'rigger';
export type Speed = 'swift' | 'steady' | 'slow';
export type Slot = 'tool' | 'garb' | 'charm' | 'memento';
export type Rarity = 0 | 1 | 2 | 3;            // common, fine, rare, storied
export type Tempo = 'live' | 'relay' | 'echo';
export type Tuning = 'gentler' | 'standard' | 'knottier';
export type NodeKind = 'untangle' | 'knotty' | 'scene' | 'camp' | 'trader' | 'cache' | 'snarl' | 'tieup';
export type StatId = 'poise' | 'power' | 'ward';
```

### 3.3 Keyed randomness

```ts
export function hash32(s: string): number;                               // uint32
export function rollInt(seed: string, key: string, n: number): number;   // integer in [0, n); n is 1..2^21
export type RollPurpose = 'variance' | 'target' | 'intent' | 'loot' | 'trait' | 'map' | 'check' | 'timed' | 'pick';
export function rollKey(scope: string, id: string, round: number, actor: string, purpose: RollPurpose, n?: number): string;
export function stream(seed: string, name: string): () => number;        // mulberry32; each call returns a uint32
export function streamInt(next: () => number, n: number): number;        // floor(next() * n / 2^32)
export function shuffled<T>(next: () => number, items: readonly T[]): T[];   // Fisher-Yates on a copy
export function pickWeighted<T extends { weight: number }>(seed: string, key: string, entries: readonly T[]): T;
```

### 3.4 Progression

```ts
export function xpToNext(level: number): number;                         // 0 at LEVEL_CAP and above
export function levelFromXp(partyXp: number): { level: number; into: number; toNext: number };
export type Unlock = { level: number; kind: 'skill' | 'path' | 'trait' | 'knack' | 'capstone'; n?: number };
export function unlocksBetween(fromLevel: number, toLevel: number): Unlock[];   // fromLevel < level <= toLevel
export function knownSkillSlots(level: number): number;                  // 3 at level 1 ... 8 at level 11
export function xpFor(kind: NodeKind | 'firstSplice' | 'oddJob', o?: { together?: boolean; offPathRunsToday?: number }): number;

export interface HeroLook { kin: Id; fur: Id; face: Id; ears: Id; tail: Id; markings?: Id;
  palette: { main: string; accent: string; trim: string } }
export interface HeroBuild {
  memberId: MemberId; name: string; calling: CallingId; origin: Id; temperaments: [Id, Id];
  look: HeroLook; traits: Record<TraitId, number>; skillIds: Id[] /* equipped, max 4 */; knownSkillIds: Id[];
  path?: Id; equip: Partial<Record<Slot, string /* item uid */>>;
}

// Passive modifiers. Item traits, Twins, Knacks, buffs and conditions are all lists of these.
export type Mod =
  | { k: 'statPct'; stat: StatId; pct: number }
  | { k: 'markTurns'; mark: MarkId | 'any'; plus: number }
  | { k: 'cashBonusPct'; mark: MarkId | 'any'; pct: number }
  | { k: 'onCash'; mark: MarkId | 'any'; effects: Effect[]; perRound?: 1; perUntangling?: 1; partnerMark?: true /* only a mark my partner left */ }
  | { k: 'startFocus'; n: number } | { k: 'startTether'; n: number }
  | { k: 'startCover'; power: number } | { k: 'startStatus'; id: Id; turns: number }
  | { k: 'onGuard'; effects: Effect[]; to: 'self' | 'partner' }
  | { k: 'afterGuardHitPct'; pct: number }
  | { k: 'rallyPct'; pct: number } | { k: 'lastStand' }
  | { k: 'speedUp'; from: 'slow'; to: 'steady' | 'swift'; uses: number }
  | { k: 'untiePlus'; n: number } | { k: 'checkPlus'; trait: TraitId | 'any'; n: number; withPaw?: true /* only when a Paw is lent */ }
  | { k: 'paws'; plus: number } | { k: 'spliceCost'; minus: number; uses: number } | { k: 'noWeather' }
  // the 17 above are rpg-content's list; three more serve meals and Far Lines:
  | { k: 'steadyPct'; pct: number } | { k: 'firstHitPct'; pct: number } | { k: 'startCoverPct'; pct: number };
/** Authoring shorthand, compiled to Mod[] by perksToMods. Never stored in a battle. */
export interface HeroPerks { startFocus?: number; startCoverPct?: number; markTurns?: Partial<Record<MarkId, number>>;
  cashBonusPct?: number; rallyPct?: number; guardFocus?: number; steadyPct?: number; firstHitPct?: number }
export function perksToMods(p: HeroPerks): Mod[];

export interface HeroStats { maxPoise: number; power: number; ward: number; traits: Record<TraitId, number>;
  mods?: Mod[]; twinActive?: Id[]; cherished?: true }
export function deriveStats(h: HeroBuild, level: number, gear: ItemInstance[], knacks: Id[], c: ContentIndex,
  partnerGear?: ItemInstance[]): HeroStats;
export function validateBuild(h: HeroBuild, level: number, c: ContentIndex): string[];   // problem codes, [] = fine
```

`gear` and `partnerGear` are **equipped** items only.

### 3.5 Checks

```ts
export type CheckBand = 'setback' | 'mixed' | 'clean' | 'flourish';
export function rollCheck(i: { seed: string; key: string; trait: number; difficulty: 0 | 1 | 2 | 3;
  pawLent: boolean; gritSpent: 0 | 1; bonus?: number }): { dice: number[]; kept: [number, number]; total: number;
  band: CheckBand; modifier: number; gritGain: 0 | 1 };
export function checkOdds(modifier: number, pawLent: boolean): Record<CheckBand, number>;   // integer percent, sums to 100
export function bandOf(total: number): CheckBand;
export function checkBonus(stats: HeroStats, trait: TraitId, pawLent?: boolean): number;   // sum of matching checkPlus mods, 0..2;
                                                                         // a `withPaw` mod counts only when pawLent is true
export function pawsFor(party: readonly HeroStats[]): number;            // 3, or 4 with a `paws` mod on either hero
```

### 3.6 Rules shared by Standing Orders and Loose End behavior

```ts
export type Signal = 'setting-up' | 'cover-me' | 'going-big' | 'your-call' | 'untying' | 'saving-up';
export type Cond =
  | { k: 'always' } | { k: 'selfPoiseBelow'; pct: number } | { k: 'partnerPoiseBelow'; pct: number }
  | { k: 'partnerFrazzled' } | { k: 'foeHasMark'; mark: MarkId } | { k: 'foeCountAtLeast'; n: number }
  | { k: 'focusAtLeast'; n: number } | { k: 'tetherAtLeast'; n: number } | { k: 'knotsShowing' }
  | { k: 'partnerSignal'; signal: Signal };
export type TargetRule = 'mostTangled' | 'leastTangled' | 'threatening' | 'markedForMe' | 'self' | 'partner'
  | 'sameAsPartner' | 'mostFocus';
export type AutoUse = 'auto:cash' | 'auto:setup' | 'auto:protect' | 'auto:untie' | 'auto:big';
export interface Order { when: Cond; use: Id /* a skill id, 'basic', 'guard', 'rally', a move id, or an AutoUse */; target: TargetRule }
export interface StandingOrders { stance: 'bold' | 'steady' | 'careful'; rules: Order[] }
export interface RuleCtx { partnerAction?: Action; partnerSignal?: Signal }

export function validateOrders(o: StandingOrders, hero: HeroBuild, maxRules: number, c: ContentIndex): string[];
export function evalCond(s: BattleState, uid: string, cond: Cond, ctx?: RuleCtx): boolean;
export function evalOrders(s: BattleState, uid: string, rules: readonly Order[], c: ContentIndex, seedKey: string,
  ctx?: RuleCtx): { action: Action; ruleIndex: number } | null;          // the one evaluator: heroes and Loose Ends
export function stanceRules(stance: StandingOrders['stance']): readonly Order[];
export function describeOrder(o: Order, c: ContentIndex, names?: { partner?: string }): string;
// describeOrder example: "When my partner's Poise is under 40%: Hear Me Out on whatever is winding up"
```

### 3.7 Battle

```ts
export interface Action {
  use: Id;                                 // 'basic' | 'guard' | 'rally' | 'splice' | an equipped skill id
  targets: string[];                       // unit uids; [] is accepted where the skill's target kind fills them in
  splice?: 'open' | 'finish';              // only with use: 'splice'
  assistOf?: MemberId;                     // paid for by that member's Banked Assist token: no Focus cost
  orElse?: { use: Id; targets: string[] }; // used when the first choice cannot happen (section 4.8)
  fray?: true;                             // set by echoAction: `adapts` neither learns from nor resists this action
}
export interface UnitMem { lastUse?: Id; echoUse?: Id; echoBy?: string; echoPower?: number;   // what last loosened me
  lost?: Record<string, number>;           // Loose Ends: Tangle lost to each hero last round (for `threatening`)
  cornered?: true; fuse?: number; spent?: Record<string, number>;                             // uses of limited mods
  rested?: true }                          // guarded last round
export interface Unit {
  uid: string; side: 'hero' | 'foe'; defId: Id; level: number;
  hp: number; maxHp: number; cover: number; focus: number;
  marks: { id: MarkId; turns: number; by: string }[];
  statuses: { id: Id; turns: number; stacks: number; by: string; charges?: number }[];
  frazzled?: boolean; settled?: boolean;
  // additions to the sketch (section 3.15):
  away?: true;                             // a Loose End that wandered off: gone, not settled, leaves nothing
  kind: 'hero' | 'looseEnd' | 'snarl';
  coverTurns?: number;
  power: number; ward: number;             // snapshotted at startBattle; a fight in progress never changes shape
  memberId?: MemberId; calling?: CallingId; skillIds?: Id[]; mods?: Mod[];     // heroes only
  mem: UnitMem;
}
export interface Knot { id: string; need: MarkId | 'any'; by?: 'a' | 'b' | 'either'; untied: boolean; src: string /* unit uid */ }
export interface BattleState {
  round: number;                           // the round about to be planned; starts at 1
  units: Unit[];                           // hero 'a', hero 'b', then the Snarl ('s0'), then Loose Ends 'f0','f1',…
  tether: number; knots: Knot[]; windUp?: { foe: string; lands: number; effectId: Id; delayed?: true };
  weather?: Id; flags: string[]; outcome?: 'settled' | 'regroup' | 'withdrew';
  // additions to the sketch (section 3.15):
  encId: Id; tuning: Tuning; softCap: number;
  phase?: number; nextWindAt?: number; weatherTurns?: number;
  rules?: ConditionRule[]; foeHitPct?: number;                 // from conditions, snapshotted
  held?: { uid: string; action: Action; from: number }[];
}
export type BattleEvent =
  | { t: 'round'; n: number }                                   // first event of every round
  | { t: 'act'; uid: string; use: Id; speed: Speed; byRule?: number; was?: Id; held?: boolean; assist?: boolean }
  | { t: 'hit'; src: string; dst: string; amount: number; cashed?: MarkId; covered?: number; redirected?: boolean; note?: HitNote }
  | { t: 'steady'; src: string; dst: string; amount: number }
  | { t: 'cover'; src: string; dst: string; amount: number }    // dst's cover is now `amount`
  | { t: 'focus'; uid: string; delta: number }                  // skill and Guard gains and losses; not the +1 each round
  | { t: 'mark'; dst: string; id: MarkId; op: 'add' | 'cash' | 'fade' }
  | { t: 'status'; dst: string; id: Id; op: 'add' | 'tick' | 'end' }      // dst 'field' for weather
  | { t: 'tether'; delta: number; why: 'cash' | 'untie' | 'insync' | 'skill' | 'spent' }
  | { t: 'knot'; id: string; op: 'show' | 'untie' | 'retie' } | { t: 'stagger'; uid: string }
  | { t: 'splice'; opener: string; finisher: string; openId: Id; finishId: Id }
  | { t: 'frazzle'; uid: string } | { t: 'rally'; uid: string } | { t: 'settle'; uid: string } | { t: 'away'; uid: string }
  | { t: 'say'; uid: string; lineId: Id } | { t: 'end'; outcome: BattleState['outcome'] };
export type HitNote = 'guarded' | 'misted' | 'slipped' | 'decoyed' | 'no-grip' | 'staggered';

export interface PartySnapshot { level: number; heroes: { build: HeroBuild; stats: HeroStats; uid: string }[];
  tether: number; tuning: Tuning; buffs: Id[] /* ConditionDef ids: meals, supplies, the region's condition, Far Lines */ }
export interface FoeIntent { uid: string; use: Id; name: string; speed: Speed; targets: string[];
  tell: 'light' | 'heavy' | 'windup' | 'support' | 'trick' | 'none';
  amount?: [number, number];              // predicted per-target hit before Guard and cover, at 90 and 110 percent
  firm: boolean; ruleIndex: number | null }
export interface ActionOption { use: Id; name: string; cost: number; speed: Speed; splice?: 'open' | 'finish';
  targetKind: SkillDef['target']; targetChoices: string[][];              // each entry is one legal `targets` value
  disabled?: 'focus' | 'tether' | 'no-target' | 'frazzled' | 'partner-down' | 'looped' }
export interface ActionPreview { use: Id; speed: Speed; cost: number; focusAfter: number;
  hits: { uid: string; min: number; max: number; cashes?: MarkId; cashReady: boolean; settles: 'no' | 'maybe' | 'yes'; note?: HitNote }[];
  steadies: { uid: string; amount: number }[]; covers: { uid: string; amount: number }[];
  marks: { uid: string; id: MarkId; turns: number }[];
  unties: number; tetherDelta: number; warnings: ('looped-extra' | 'will-be-put-off' | 'no-grip' | 'not-cornered' | 'seen-it')[] }

export function startBattle(def: EncounterDef, party: PartySnapshot, c: ContentIndex, seedKey: string,
  o?: { level?: number; conditionIds?: Id[] }): BattleState;
export function foeIntents(s: BattleState, c: ContentIndex, seedKey: string, rounds: 1 | 2 | 3): FoeIntent[][];
export function legalActions(s: BattleState, heroUid: string, c: ContentIndex): ActionOption[];
export function isLegal(s: BattleState, heroUid: string, a: Action, c: ContentIndex): boolean;
export function previewAction(s: BattleState, heroUid: string, a: Action, c: ContentIndex): ActionPreview;
export function resolveRound(s: BattleState, plans: Record<string /* hero uid */, Action>,
  c: ContentIndex, seedKey: string): { state: BattleState; events: BattleEvent[] };
export function resolveVolley(s: BattleState, plans: Record<string, Action[]>, c: ContentIndex, seedKey: string):
  { state: BattleState; events: BattleEvent[]; rounds: number; stop: 'planned-out' | 'outcome' };
export function echoAction(s: BattleState, heroUid: string, o: StandingOrders, c: ContentIndex, seedKey: string,
  ctx?: RuleCtx): { action: Action; ruleIndex: number | null; why: 'rule' | 'stance' | 'splice' };
export function spliceOf(opener: CallingId, finisher: CallingId, c: ContentIndex):
  { open: SpliceHalfDef; finish: SpliceHalfDef; name: string };
export function withdraw(s: BattleState): { state: BattleState; events: BattleEvent[] };
export function stateHash(s: BattleState): string;                       // 8 lower-case hex digits
export function logLine(e: BattleEvent, s: BattleState, c: ContentIndex, names: Record<string, string>): string;
export function battleLoot(def: EncounterDef, s: BattleState, c: ContentIndex): { tableId: Id; level: number }[];
```

### 3.8 Loot, items and bundles

```ts
export interface ItemInstance { v: number; uid: string; baseId: Id; ilvl: number; rarity: Rarity; plus: 0 | 1 | 2 | 3 | 4 | 5;
  stat: { id: StatId; value: number /* percent points as rolled, before upgrades */ }; traitId?: Id; twinOf?: string;
  ownerId: MemberId; foundBy: MemberId; foundAt: number; giftedBy?: MemberId; note?: string; craftedBy?: MemberId[] }
/** What a roll makes. rpg-save adds v, uid, ownerId, foundBy, foundAt and turns equal twinKeys into twinOf. */
export type ItemSeed = Omit<ItemInstance, 'v' | 'uid' | 'ownerId' | 'foundBy' | 'foundAt' | 'twinOf'> & { twinKey?: string };
export type Drop = { k: 'item'; item: ItemSeed } | { k: 'material'; id: Id; n: number } | { k: 'nothing' };
export interface Bundle {
  xp?: number;                                             // party XP, once
  loot?: { tableId: Id; level: number }[];                 // rolled for both heroes when granted
  items?: ItemSeed[]; mats?: Record<Id, number>;           // for each recipient
  flags?: Record<string, number>; codex?: { kind: string; id: Id }[];
}
export function rollLoot(i: { tableId: Id; level: number; heroes: HeroBuild[]; pity: Record<string, number>;
  seed: string; key: string }, c: ContentIndex): { drops: Record<MemberId, Drop[]>; pity: Record<string, number> };
export function rollItem(baseId: Id, rarity: Rarity, ilvl: number, seed: string, key: string, c: ContentIndex): ItemSeed;
export function mintItem(seed: ItemSeed, m: { uid: string; ownerId: MemberId; foundBy: MemberId; foundAt: number;
  twinOf?: string }): ItemInstance;
export function itemStatPct(item: Pick<ItemInstance, 'stat' | 'plus'>): number;          // stat.value + plus
export function upgradeCost(item: ItemInstance, c: ContentIndex):
  { mats: Record<Id, number> /* from each partner when twoKey */; workbench: number; twoKey: boolean } | null;   // null at +5
export function breakdownYield(item: ItemInstance, c: ContentIndex): Record<Id, number>;  // {} when it cannot be broken down
export function mergeBundles(a: Bundle, b: Bundle): Bundle;
export interface GearTuning { rarityBase: [number, number, number, number]; ilvlDiv: number; plusStep: number;
  rarityWeights: [number, number, number, number]; traitChancePct: [number, number, number, number]; pityRare: number;
  callingLean: number; staleAfter: number; upgradeRarityMult: [number, number, number, number];
  breakDown: Record<Rarity, Record<Id, number>> }
```

### 3.9 Expedition maps

```ts
export interface MapNode { id: string; row: number; lane: 0 | 1 | 2; kind: NodeKind; defId?: Id; next: string[]; tags?: string[] }
export interface ExpeditionMap { genV: number; nodes: MapNode[]; start: string[]; finale: string; fallback?: true }
export type FreeKind = 'untangle' | 'knotty' | 'scene' | 'cache' | 'trader';
export type Pools = Partial<Record<FreeKind, Id[]>>;       // encounter, scene, cache (or loot-table) and trader ids
export interface RegionRules {
  weights: Partial<Record<FreeKind, number>>;               // free rows only
  nodesPerRow?: [min: 2 | 3, max: 2 | 3] | { early: [2 | 3, 2 | 3]; late: [2 | 3, 2 | 3] };   // default [2, 3]
  min?: Partial<Record<FreeKind, number>>; max?: Partial<Record<FreeKind, number>>;            // per expedition; trader max defaults to 1
  noRepeat?: FreeKind[];                                    // not on two consecutive rows of one route; default ['scene']
  fightsPerRoute?: [number, number];                        // untangle plus knotty on every route; default [3, 5]
  laneTags?: [string, string, string]; fallbacks?: FallbackLayout[];
  far?: Pools & { campId?: Id };                            // Far Lines, played at party level
}
export type FallbackLayout = string[];                      // row 0 first, three letters a row: U K S C T M F or '.'
export interface PinDef { row: number; lanes?: (0 | 1 | 2)[] /* default [1] */; kind: NodeKind; defId: Id; together?: boolean;
  then?: { kind: NodeKind; defId: Id } }                    // a follow-up stop in the same place
export interface ExpeditionPlan { index: number; kind: 'story' | 'short'; title: string; level: number; rows: 5 | 9;
  pins: PinDef[]; pools: Pools; fixedMap?: Id }
export function generateExpedition(i: { seed: string; chapterId: Id; index: number; kind: 'story' | 'far' | 'short';
  rules: RegionRules; chartLevel: number; rows?: 5 | 9; playedSceneIds?: Id[] }, c: ContentIndex): ExpeditionMap;
export function validateMap(m: ExpeditionMap, rules?: RegionRules): string[];    // problem codes, [] = valid
export function revealedRows(atRow: number, chartLevel: number): number; // atRow + 1 + chartLevel
```

### 3.10 Timed tasks

```ts
export interface TimedTask { kind: Id; startedAt: number; durationMs: number; seedKey: string; payload: unknown; sendOff?: boolean }
export function resolveTimed(t: TimedTask, nowMs: number, c: ContentIndex): { done: boolean; rewards?: Bundle };
export function timedProgress(t: TimedTask, nowMs: number): { pct: number; msLeft: number };   // pct 0..100
```

### 3.11 The Yarn

```ts
export interface YarnEntry { id: string; at: number; by: MemberId | 'both' | 'fray'; kind: Id; chapterId: Id;
  data: Record<string, string | number> }
export interface RecapOpts { include?: 'away' | 'all'; max?: number; names?: Record<MemberId, string>;
  label?: (id: Id) => string | undefined; templates?: Record<Id, { one: string[]; many?: string[]; weight?: number }> }
export function recap(entries: YarnEntry[], since: number, forMember: MemberId, o?: RecapOpts):
  { lines: string[]; highlights: YarnEntry[] };
export function yarnLine(e: YarnEntry, forMember?: MemberId, o?: RecapOpts): string;
```

### 3.12 Content types

The engine imports no content. Everything arrives through `ContentIndex`. All definitions are plain JSON. The
shapes below are the ones `rpg-content` authors against, plus the optional fields packs asked for.

```ts
// ---- the Effect DSL: 16 ops, FROZEN for v1 ------------------------------------------------
export type To = 'self' | 'partner' | 'party';             // default: the action's own targets
export type Effect =
  | { op: 'hit'; power: number; hits?: number }            // lowers Tangle (from heroes) or Poise (from Loose Ends)
  | { op: 'steady'; power: number; to?: To }
  | { op: 'cover'; power: number; turns: number; to?: To }
  | { op: 'mark'; mark: MarkId; turns: number }
  | { op: 'cash'; mark: MarkId; bonusPct: number; then?: Effect[] }
  | { op: 'status'; id: Id; turns: number; to?: To }
  | { op: 'cleanse'; tag: string; to?: To }                // 'bother' | 'boon' | 'marks' | 'weather' | 'all'
  | { op: 'focus'; amount: number; to?: To }
  | { op: 'tether'; amount: number }
  | { op: 'untie'; n: number }
  | { op: 'redirect' } | { op: 'decoy' } | { op: 'delay'; rounds: 1 }
  | { op: 'rally'; pct: number }                           // 15th op: stands a Frazzled hero up
  | { op: 'weather'; id: Id; turns: number }               // 16th op: sets the weather
  | { op: 'if'; cond: Cond; then: Effect[]; else?: Effect[] };
export type Behavior =
  | 'repeat-lock' | 'flees-unless-cornered' | 'mimic' | 'weather' | 'cling' | 'dawdle' | 'adapts' | 'fuse';
export interface Retire { deprecated?: true; replacedBy?: Id }           // allowed on every definition

export interface SkillDef { id: Id; name: string; desc: string; icon: Id; calling: CallingId; unlock: number; path?: Id;
  cost: 0 | 1 | 2 | 3; speed: Speed; target: 'foe' | 'allFoes' | 'partner' | 'self' | 'party'; effects: Effect[]; lineIds?: Id[] }
export interface MoveDef { id: Id; name: string; speed: Speed; target: 'hero' | 'heroes' | 'self' | 'kin';
  effects: Effect[]; card: string; cost?: 0 | 1 | 2 | 3; drivenBy?: Behavior }
export interface StatusDef { id: Id; name: string; desc: string; tag: 'boon' | 'bother'; maxStacks: 1; charges?: number; icon: Id;
  mods?: { powerPct?: number; wardPct?: number; hitTakenPct?: number; hitDealtPct?: number; focusGain?: number;
           speedShift?: -1 | 1 | 2 };                      // -1 a step faster, 1 a step slower, 2 always Slow
  roundEnd?: Effect[]; special?: 'repeat-last' | 'avoid-next-hit' | 'halve-next-hit' | 'cannot-target-source' }
export interface WeatherDef { id: Id; name: string; desc: string; rules: (
  | { k: 'markNoFade'; mark: MarkId } | { k: 'markTurns'; mark: MarkId; plus: number }
  | { k: 'heroSpeed'; from: 'swift'; to: 'steady' } | { k: 'steadyPct'; pct: number }
  | { k: 'roundEndMark'; mark: MarkId; turns: number } | { k: 'heroHitTakenPct'; pct: number })[] }
export interface MarkDef { id: MarkId; name: string; desc: string; shape: string; appliedBy: [CallingId, CallingId];
  cashedBy: [CallingId, CallingId]; fadeLine: string }
export interface SpliceHalfDef { id: Id; calling: CallingId; half: 'open' | 'finish'; nameFragment: string;
  effects: Effect[]; target?: 'foe' | 'allFoes' /* default 'allFoes' for open, 'foe' for finish */ }
export interface CallingDef { id: CallingId; name: string; blurb: string;
  mods: { poisePct: number; powerPct: number; wardPct: number };          // 100 = baseline
  keyTrait: TraitId; secondTrait: TraitId; traitPct: number;
  applies: [MarkId, MarkId]; cashes: [MarkId, MarkId];
  protectSkillId: Id; pathIds: [Id, Id]; paths: { id: Id; name: string; blurb: string }[];
  spliceOpenId: Id; spliceFinishId: Id; loadoutPriority: Id[];
  defaultOrders: { from: number; orders: StandingOrders }[]; crest: Id; voice: [string, string, string] }
export interface FamilyDef { id: Id; name: string; behavior: Behavior; blurb: string; shape: Id; keepId: Id; homeChapters?: Id[] }
export interface LooseEndDef { id: Id; name: string; family: Id; tier: 1 | 2 | 3 | 4;
  archetype: 'plain' | 'bruiser' | 'slippery' | 'knotty';
  behaviors: Behavior[]; ai: Order[]; becomes: Id; lootTableId: Id; art: Id;
  params?: { weatherId?: Id; fuseMoveId?: Id } }
export interface KnotSlot { by: 'a' | 'b' | 'either'; need?: MarkId | 'any' /* default 'any' */;
  pick?: 0 | 1;                                             // instead of need: the owner's first or second mark (4.11)
  pile?: Id }                                               // a label for art and text
export interface KnotPattern { count?: 1 | 2 | 3 | 4; knots?: KnotSlot[]; // one of the two; count is shorthand (4.11)
  rounds: 1 | 2 | 3 | 4 | 5;                                // rounds to untie them in, counting the one they show in
  every: number; effectId: Id /* a move id */; firstAt?: number; onEnter?: true; sameRound?: true }
export interface SnarlDef { id: Id; name: string; chapterId: Id;
  phases: { belowPct: number; ai: Order[]; knots: KnotPattern; sayLineId?: Id }[];   // belowPct descending, first is 100
  center: Id; pull: PullDef; art: Id; scale?: { tanglePct: number; hitPct: number };
  staggerLineId?: Id; settleLineId?: Id;
  twist?: { k: 'keep-use' } | { k: 'even'; crackMoveId: Id } | { k: 'seen-it'; memory: 3 } }        // reserved, section 11.4
export interface EncounterDef { id: Id; level: number; foes: Id[]; snarl?: Id; lootTableId?: Id;
  band: { settledPct: [number, number]; rounds: [number, number] } }

// ---- conditions: buffs, meals, regional conditions and Far Lines are one type --------------
export type ConditionRule =
  | { k: 'signalsPerPlan'; value: number }                  // read by rpg-battle; no effect in the resolver
  | { k: 'reverseOrderEvery'; n: number }                   // rounds divisible by n run Slow, Steady, Swift
  | { k: 'markTurns'; delta: number }                       // marks on Loose Ends; the result is never under 1
  | { k: 'onPartnerCash'; who: 'self' | 'both'; focus: 1; once: 'round' | 'battle' }
  | { k: 'restUp'; pct: number }                            // guarded last round: Swift now, hits and steadies +pct
  | { k: 'start'; focus?: number; tether?: number }         // may be negative; Focus never under 0
  | { k: 'foeLevel'; delta: 1 };                            // ignored on gentler tuning
export interface ConditionDef { id: Id; name: string; desc: string; icon?: Id; kind?: 'buff' | 'region' | 'far-line';
  scope?: 'untangling' | 'check'; charges?: number;         // charges are counted by rpg-expedition
  perks?: HeroPerks; mods?: Mod[];                          // both apply to both heroes
  foePct?: { tangle?: number; power?: number }; foeHitPct?: number /* 80 = a fifth softer */; weather?: Id;
  rules?: ConditionRule[]; notInSnarl?: true }
export type BuffDef = ConditionDef;

// ---- items, loot, crafting ----------------------------------------------------------------
export interface ItemBaseDef { id: Id; name: string; text: string; slot: Slot; stat: StatId; minIlvl: number; weight: number;
  callings?: CallingId[]; tags?: string[]; traits: Id[]; fixedTrait?: Id; twin?: { id: Id; half: 'a' | 'b' };
  keep?: true; storied?: true; art: Id }
export interface ItemTraitDef { id: Id; name: string; desc: string; mods: Mod[]; minRarity?: Rarity }
export interface TwinDef { id: Id; name: string; halves: [Id, Id]; mods: Mod[]; line: string }
export interface KnackDef { id: Id; name: string; desc: string; tier: 1 | 2 | 3; tag: CallingId | 'open'; mods: Mod[] }
export interface MaterialDef { id: Id; name: string; desc: string; class: 'material' | 'ingredient' | 'supply'; buffId?: Id; icon: Id }
export interface KeepDef { id: Id; name: string; line: string; dropId: Id }
export type DropSpec = { k: 'nothing' } | { k: 'material'; id: Id; min: number; max: number }
  | { k: 'item'; slot?: Slot; tag?: string; rarityFloor?: Rarity } | { k: 'twin'; id?: Id } | { k: 'table'; id: Id };
export interface LootTableDef { id: Id; rolls: number; entries: { weight: number; drop: DropSpec }[] }
export interface RecipeDef { id: Id; kind: 'upgrade' | 'craft'; name?: string; toPlus?: 1 | 2 | 3 | 4 | 5; resultBaseId?: Id;
  resultRarity?: Rarity; cost?: Record<Id, number>; each?: Record<Id, number> /* two-key */;
  station: 'workbench' | 'galley'; stationLevel: 1 | 2 | 3 | 4 | 5; requires?: { flag: string } }
export interface ErrandDef { id: Id; name: string; hours: 2 | 4 | 8; lootTableId: Id; rolls: number; docket: string[]; sendOffLines: string[] }
export interface StationDef { id: Id; name: string; desc: string; gives: [string, string, string, string, string];
  levels: { shells: number; mats: Record<Id, number> }[] }  // cost of levels 2 to 5

// ---- story (carried for siblings; the engine never executes these) ------------------------
export type FlagCond = { flag: string; op: 'set' | 'unset' | 'eq' | 'gte' | 'lt'; n?: number; chapterId?: Id };
export interface Option { id: Id; label: string; tag?: string; to?: Id /* section id */; if?: FlagCond[]; way?: 'a' | 'b';
  needs?: { calling?: CallingId; topTrait?: TraitId; trait?: TraitId; atLeast?: number; origin?: Id };
  set?: { flag: string; n?: number }[]; give?: Bundle }
export type Beat = { id?: Id; if?: FlagCond[] } & (
  | { k: 'line'; who: Id; text: string }
  | { k: 'banter'; setId: Id }
  | { k: 'choice'; lead: 'alternate' | 'either'; options: Option[] }
  | { k: 'crossroads'; options: Option[]; together: boolean }
  | { k: 'check'; trait: TraitId; difficulty: 0 | 1 | 2 | 3; setback: Id; mixed: Id; clean: Id; flourish?: Id; sealed?: boolean }
  | { k: 'spotlight'; trait: TraitId; atLeast: number; text: string }
  | { k: 'pull'; pullId: Id } | { k: 'toast' } | { k: 'name'; what: 'star' | 'legend' | 'guest-room' }
  | { k: 'pick'; listId: Id } | { k: 'unsaid' } | { k: 'give'; bundle: Bundle } | { k: 'goto'; to: Id });
export interface SceneDef { id: Id; title: string; regionId: Id; kind: string; together?: boolean; tags?: string[];
  alt?: string; est?: number; yarn?: string; sections: { id: Id; beats: Beat[] }[] }
  // the first section starts; `goto`, Option.to and check results name a section; running off a section ends the scene
export interface PullDef { id: Id; prompt?: string; ends: [string, string]; beats: number;           // the required minimum
  title?: string; intro?: string; done?: string; fray?: string; helpers?: Id[]; besides?: [Id, Id];
  steps?: { heave: string; puzzles?: { clueTo: 0 | 1; clue: string; askedOf: 0 | 1; prompt: string;
    options: { id: Id; label: string }[]; right: Id; wrong: Record<Id, string> }[] }[] }
export interface CampDef { id: Id; regionId: Id; banterSetId?: Id; promptIds?: Id[]; actionIds?: Id[]; sceneId?: Id;
  vignettes: { id: Id; text: string; if?: FlagCond[]; withGuest?: Id }[] }
export interface CampActionDef { id: Id; name: string; desc: string; trait?: TraitId; give?: Bundle;
  combos: { with: Id; name: string; give: Bundle }[] }
export interface BanterSetDef { id: Id; exchanges: { a?: Id; b?: Id; lines: ['a' | 'b', string][] }[] }
export interface KettlePromptDef { id: Id; depth: 'sparks' | 'embers' | 'deep-coals'; form: string; text: string; tags?: string[] }
export interface OddJobDef { id: Id; title: string; text: string; pair: boolean; weight: number; minChapter: number; n: number;
  goal: { k: 'settle'; family?: Id } | { k: 'cash'; partners?: true } | { k: 'untie' } | { k: 'splice' }
      | { k: 'node'; kind: NodeKind } | { k: 'check'; band?: CheckBand } | { k: 'kettle' } | { k: 'gift' }
      | { k: 'waymark' } | { k: 'errand' } | { k: 'upgrade' } | { k: 'craft' } | { k: 'insync' } | { k: 'fish' } | { k: 'cook' } }
export interface QuestDef { id: Id; chapterId: Id; title: string; giver?: Id; blurb?: string; requires: FlagCond[]; give: Bundle;
  steps: { id: Id; text: string; onDone?: Bundle; by?: 'either' | 'each' | 'a' | 'b';
    goal: { k: 'run'; kind: NodeKind; defId: Id } | { k: 'flag'; cond: FlagCond } | { k: 'settle'; looseEndId: Id; n: number }
        | { k: 'collect'; materialId: Id; n: number } | { k: 'both'; act: string } }[] }
export interface TendingDef { id: Id; chapterId: Id; sceneId: Id; weight: number; once?: boolean; requires?: FlagCond[] }
export interface TraderDef { id: Id; npcId: Id; shell: string; greetings: string[];
  stock: { baseId?: Id; materialId?: Id; n?: number; price: 'small' | 'medium' | 'large'; limit: number }[] }
export interface CacheDef { id: Id; lootTableId: Id; finds: string[] }     // a named cache; a pool may also name a loot table directly
export interface PickListDef { id: Id; title: string; options: { id: Id; label: string; blurb: string }[] }
export interface LessonDef { id: Id; title: string; body: string; by: Id; trigger: string }
export interface NpcDef { id: Id; name: string; species?: string; role: string; regionId?: Id; art: Id }
export interface OriginDef { id: Id; name: string; blurb: string; leanTrait: TraitId | 'any'; mementoId: Id; flag: string }
export interface TemperamentDef { id: Id; name: string; blurb: string }
export interface RegionDef { id: Id; name: string; blurb: string; conditionId?: Id; art?: Id; rules: RegionRules }
export interface ChapterDef { id: Id; index: number; title: string; regionId: Id; levels: [number, number];
  expeditions: ExpeditionPlan[]; snarlId?: Id; tieupSceneId?: Id; festivalSceneId?: Id; prologueSceneId?: Id;
  tendingIds?: Id[]; unlocks?: Id[]; lessons?: Record<Id, Id[]>; regroup?: { lines: string[]; hints: Record<Id, string[]> };
  together?: Record<string, string>; feed?: Record<string, string>; recap?: string[];
  unsaid?: { later: Id }; finale?: { latePaw: Id } }  // scenes that stay open once the line is tied (rpg-quests 4.7, 4.8)

export interface CorePack { contentV: number; callings: CallingDef[]; skills: SkillDef[]; statuses: StatusDef[];
  weathers: WeatherDef[]; marks: MarkDef[]; spliceHalves: SpliceHalfDef[]; families: FamilyDef[]; looseEnds: LooseEndDef[];
  moves: MoveDef[]; keeps: KeepDef[]; materials: MaterialDef[]; buffs: ConditionDef[]; items: ItemBaseDef[];
  traits: ItemTraitDef[]; twins: TwinDef[]; recipes: RecipeDef[]; lootTables: LootTableDef[]; knacks: KnackDef[];
  origins: OriginDef[]; temperaments: TemperamentDef[]; npcs: NpcDef[]; errands: ErrandDef[]; stations?: StationDef[];
  campActions?: CampActionDef[]; banter: BanterSetDef[]; oddJobs: OddJobDef[]; conditions?: ConditionDef[];
  lines: Record<Id, string>; tuning?: { gear?: Partial<GearTuning>; upgradeRarityMult?: GearTuning['upgradeRarityMult'];
    breakDown?: GearTuning['breakDown'] } & Record<string, unknown>; [more: string]: unknown }
export interface ChapterPack { id: Id; contentV: number; chapter: ChapterDef; region: RegionDef; encounters: EncounterDef[];
  looseEnds?: LooseEndDef[]; moves?: MoveDef[]; snarls?: SnarlDef[]; pulls?: PullDef[]; scenes?: SceneDef[]; camps?: CampDef[];
  prompts?: KettlePromptDef[]; oddJobs?: OddJobDef[]; quests?: QuestDef[]; errands?: ErrandDef[]; lootTables?: LootTableDef[];
  items?: ItemBaseDef[]; twins?: TwinDef[]; recipes?: RecipeDef[]; npcs?: NpcDef[]; banter?: BanterSetDef[];
  conditions?: ConditionDef[]; tending?: TendingDef[]; traders?: TraderDef[]; caches?: CacheDef[]; pickLists?: PickListDef[]; lessons?: LessonDef[];
  lines?: Record<Id, string>; fallbackMaps?: (ExpeditionMap & { id: Id })[]; [more: string]: unknown }

export type ContentKind = 'calling' | 'skill' | 'move' | 'status' | 'weather' | 'mark' | 'spliceHalf' | 'family' | 'looseEnd'
  | 'keep' | 'snarl' | 'pull' | 'encounter' | 'item' | 'trait' | 'twin' | 'material' | 'recipe' | 'lootTable' | 'knack'
  | 'condition' | 'origin' | 'temperament' | 'npc' | 'errand' | 'station' | 'campAction' | 'banter' | 'scene' | 'camp'
  | 'prompt' | 'oddJob' | 'quest' | 'tending' | 'trader' | 'cache' | 'pickList' | 'lesson' | 'map' | 'region' | 'chapter';
export interface ContentIndex {
  contentV: number; tuning: GearTuning;
  calling(id: CallingId): CallingDef; skill(id: Id): SkillDef; looseEnd(id: Id): LooseEndDef; snarl(id: Id): SnarlDef;
  encounter(id: Id): EncounterDef; item(id: Id): ItemBaseDef; recipe(id: Id): RecipeDef; scene(id: Id): SceneDef;
  chapter(id: Id): ChapterDef; region(id: Id): RegionDef; has(kind: string, id: Id): boolean; all<K extends string>(kind: K): unknown[];
  // additions to the sketch:
  move(id: Id): MoveDef; status(id: Id): StatusDef; weather(id: Id): WeatherDef; pull(id: Id): PullDef; npc(id: Id): NpcDef;
  spliceHalf(calling: CallingId, half: 'open' | 'finish'): SpliceHalfDef; trait(id: Id): ItemTraitDef; twin(id: Id): TwinDef;
  lootTable(id: Id): LootTableDef; knack(id: Id): KnackDef; condition(id: Id): ConditionDef; errand(id: Id): ErrandDef;
  line(id: Id): string | undefined; get<T = unknown>(kind: ContentKind, id: Id): T | undefined;
}
export function buildIndex(core: CorePack, chapters: ChapterPack[]): ContentIndex;
export const fixtures: { index: ContentIndex; party: PartySnapshot; battle: BattleState;
  core: CorePack; chapter: ChapterPack; orders: StandingOrders; seedKey: string };
```

`buildIndex` rules: the four built-in statuses are added first; then the core pack; then each chapter pack in
ascending `chapter.index`. `buffs` and `conditions` share the kind `condition`; a Snarl's `pull` is also indexed
as a `pull`. A duplicate id within one kind throws one `Error` listing every duplicate (a content bug caught by
tests, never a runtime state). Typed accessors throw `RangeError('rpg-engine: no <kind> "<id>"')` for a missing
id; `line`, `get` and `has` never throw. `all(kind)` returns definitions in insertion order, and `[]` for a kind it
does not know. `tuning` is `GEAR` overlaid with `core.tuning`. Lookups are backed by `Map`s that are only ever read
by key (never iterated in rules code). Inside the resolver every lookup is guarded with `has`, and a missing
definition degrades (section 4.7), so the resolver itself never throws.

### 3.13 Usage examples

```ts
import { fixtures, startBattle, foeIntents, legalActions, previewAction, resolveRound, echoAction,
         stateHash, rollCheck, checkOdds, levelFromXp, rollKey } from '@/kits/rpg-engine';

// A feature compiling before rpg-content exists:
const { index, party, seedKey } = fixtures;
let s = startBattle(index.encounter('fx-two-threads'), party, index, seedKey);

// Plan screen (both phones, read-only):
const telegraph = foeIntents(s, index, seedKey, 3);            // [thisRound, likelyNext, likelyAfter]
const mine = legalActions(s, 'a', index);
const peek = previewAction(s, 'a', { use: 'fx-douse', targets: ['f0'] }, index);

// Echo tempo: A is here, B is away.
const a = { use: 'fx-douse', targets: ['f0'] };
const b = echoAction(s, 'b', fixtures.orders, index, seedKey, { partnerAction: a, partnerSignal: 'setting-up' });
const out = resolveRound(s, { a, b: b.action }, index, seedKey);
s = out.state;                                                 // rpg-save writes { state, lastEvents: out.events } with compare-and-set
const hash = stateHash(s);                                     // compared in dev builds, stored in golden replays

// A lend-a-paw check in a scene:
const odds = checkOdds(2 - 1, true);                           // Trait 2, difficulty 1, paw lent -> { setback: 11, mixed: 37, clean: 32, flourish: 20 }
const roll = rollCheck({ seed: campaignSeed, key: rollKey('scene', runId, 0, memberId, 'check', beatIndex),
                         trait: 2, difficulty: 1, pawLent: true, gritSpent: 0 });

const { level, into, toNext } = levelFromXp(676);              // { level: 10, into: 0, toNext: 151 }
```

### 3.14 What the engine never does

It never reads or writes documents, never calls rewards, notices, feed or stats, never formats dates, never
touches the DOM, never holds module-level mutable state (no caches keyed by state; pure lookups only), and
never throws from `resolveRound`, `resolveVolley`, `echoAction`, `legalActions`, `isLegal`, `previewAction`,
`foeIntents`, `rollLoot` or `resolveTimed` for any JSON input shaped like the types above.

### 3.15 Additions to the overview sketch

Nothing in the sketch is renamed or removed. Additions, so that sibling specs can rely on them:

| Where | Addition | Why |
|---|---|---|
| `Effect` | ops `rally` and `weather` (the sketch listed 14; these make the frozen 16); optional `to` | Rally runs through the same executor; Squalls change the weather; a skill can aim at a Loose End and still steady the partner |
| `Unit` | `away`, `kind`, `coverTurns`, `power`, `ward`, `memberId`, `calling`, `skillIds`, `mods`, `mem` | `resolveRound` receives no party, so the state must carry what it needs |
| `Knot` | `src` | a fuse and a Snarl can both show Knots |
| `BattleState` | `encId`, `tuning`, `softCap`, `phase`, `nextWindAt`, `weatherTurns`, `rules`, `foeHitPct`, `held` | Snarl phases, conditions, the fatigue rule, put-off actions |
| `Action` | `orElse`, `fray` | a Splice half that cannot happen falls back to the player's second choice; `adapts` ignores Fray |
| `BattleEvent` | `round`, `cover`, `focus`, `away`; `retie`; optional `was`, `held`, `assist` on `act`; `covered`, `redirected`, `note` on `hit` | round markers, and a log that can say why a number was what it was. A player must skip event kinds it does not know |
| `echoAction`, `evalOrders` | optional trailing `ctx: RuleCtx`; `why` in the result | `partnerSignal` and `sameAsPartner` need the present partner's plan |
| `startBattle` | optional trailing `o` | Tending and Far Lines re-level an encounter; regional conditions |
| `deriveStats` | optional trailing `partnerGear`; `HeroStats.mods`, `twinActive`, `cherished` | Twin gear, gifts, traits that shape battles |
| `rollCheck` | `bonus`; `modifier`, `gritGain` in the result | the dice tray and the Grit counter |
| `generateExpedition` | optional `rows`, `playedSceneIds`; `ExpeditionMap.fallback` | Far Lines; unplayed scenes first; tests count fallbacks |
| `recap` | optional trailing options | the hub's "Yarn so far" card uses `include: 'all'` |
| `TargetRule`, `Order.use` | `mostFocus`; the five `auto:*` selectors | Dawdles; stances are ordinary rule lists run by the one evaluator |
| `ContentIndex` | the accessors under "additions" | lookups the resolver and siblings need |

### 3.16 What siblings asked for, and the answer

| Asked by | Request | Answer |
|---|---|---|
| `rpg-content` 4.15 | execute all 17 `Mod` kinds, status `special`s, weather rules, one cash per action | Yes: 4.3, 4.9, 4.12. Its data shapes are adopted in 3.12. Off Balance uses `speedShift: 2` |
| `rpg-content` 4.8, 6 | "first cash-in each untangling", "of the partner's mark", "a lent Paw adds +1" | `onCash.perUntangling` and `onCash.partnerMark`; `checkPlus.withPaw` (3.4). Uses are counted in `mem.spent`, keyed by the mod's index |
| `rpg-fishing` row 4, `rpg-quests` C3 | an Odd Job goal for a landed fish | `{ k: 'fish' }` in `OddJobDef.goal` (3.12) |
| `rpg-quests` S3, `rpg-fishing`, `rpg-galley` | Yarn kinds of their own | `errand`, `fish.first`, `galley.page`, `path.taken`, `knack.picked` (6.3) |
| `rpg-save` 4.15 | `Bundle.loot` and `items`, `ItemSeed`, `breakdownYield`, `upgradeCost`, stations, Guard always legal | Yes: 3.8, 4.8, 4.18. `Bundle.drops` from the earlier draft is gone |
| `rpg-battle` S2, E1, E2, E3, S5 | `ctx` for `echoAction`; round marker; `away`; the rule sections; loot by reference | Yes: `round`, `away`, all of section 4, and `battleLoot` instead of `battleRewards` |
| `rpg-expedition`, `rpg-gear` | roll one named item | `rollItem` |
| `rpg-lodge`, `rpg-galley` | one `ErrandDef` shape; `plot` timers done by time alone | content's shape (3.12); 4.20 |
| `rpg-story` S3 | optional beat `id`, option `way`, `goto` with `if`, richer `PullDef` | 3.12 |
| Shallows E1 to E5, X1 | four condition mods, party-relative Knots, `sameRound`, Snarl `scale`, pack moves, `PinDef.then` | Yes: 4.11, 4.14, 4.19. `lead` in that pack is `rounds - 1` here; `payload` is `effectId` |
| Midwaters E3, E5 | Fray's moves never resisted; three region levers | Stock `adapts` ignores Fray; `onPartnerCash`, `start`, `restUp`, `notInSnarl`. E1, E2 and the pooled memory are reserved as `twist` and ship later (11.4): the pack uses its fallbacks |
| Deeps P1 to P4, P8, P10 | conditions, a free pull, two- and three-Knot seats, `sameRound`, hard Calling filter, fuse move | Yes: `ChapterPack.conditions` and `pulls`, 4.11, 4.18, `params.fuseMoveId` |

**Changes a sibling has to act on** (each is one adapter line):

- `rpg-save`: call `isLegal` instead of comparing `legalActions` entries by hand, or a sealed Relay plan whose
  target has already settled is replaced by a Guard instead of being re-aimed (4.8). Pass
  `conditionIds: [region.conditionId]` to `startBattle`, and `ctx` to `echoAction`.
- `rpg-battle`: the warning `looped-extra` now means "this target is about to tie you in a loop, so you will be
  repeating this move"; its line should say so ("About to tie you in a loop. Pick something worth doing twice.").
- `rpg-content`: the gate policy needs the two corrections in 11.5, risk 1 (now in its 4.12).

---

## 4. Rules and mechanics

Every division is floored at once. "Percent of x" is `floor(x * pct / 100)`. All values are integers. Where a
list has an order, that order is the tie-break.

### 4.1 Randomness

```
hash32(s)    h = 0x811c9dc5; for each UTF-16 code unit: h ^= unit; h = imul(h, 0x01000193)
             h ^= h>>>16; h = imul(h, 0x85ebca6b); h ^= h>>>13; h = imul(h, 0xc2b2ae35); h ^= h>>>16; return h>>>0
rollInt      floor(hash32(seed + '|' + key) * n / 4294967296)          // exact: the product stays under 2^53
rollKey      `${scope}:${id}|r${round}|${actor}|${purpose}` + (n === undefined ? '' : '#' + n)
stream       mulberry32 seeded with hash32(seed + '|' + name)
shuffled     for i = len-1 down to 1: j = streamInt(next, i + 1); swap i and j
pickWeighted x = rollInt(seed, key, sum of weights); walk the list subtracting weights. Weights under 1 are skipped.
             An empty or all-zero list returns entries[0] (undefined for an empty list; callers in this kit check first)
```

Golden vectors (each is a unit test):

| Call | Result |
|---|---|
| `hash32('otter')` | 100818881 |
| `hash32('raft-7\|battle:b1\|r3\|hero:a\|crit')` | 3589605611 |
| `rollInt('raft-7', 'battle:b1\|r3\|hero:a\|variance', 21)` | 6 |
| mulberry32 seeded with 12345, first three | 4207900869, 1317490944, 2079646450 |
| `stream('raft-7', 'map\|ch1:0:story\|a0')`, first three | 2491300123, 1232591228, 2082072331 |
| `shuffled(stream('raft-7', 'shuffle'), [1,2,3,4,5,6])` | 3, 4, 1, 2, 6, 5 |

**In battle** the seed is `seedKey` and the key is `rollKey('battle', encId, round, actorUid, purpose, n)`, where `n`
counts that actor's rolls of that purpose in that round from 0. A roll therefore never depends on how many rolls
anybody else made: adding a new effect to one skill cannot shift another unit's numbers.

### 4.2 Progression

- `xpToNext(L) = floor((2500 + 1000(L-1) + 45(L-1)^2 + 50) / 100)` for L 1 to 29: 25, 35, 47, 59, 72, 86, 101, 117,
  134, 151, 170, 189, 210, 231, 253, 276, 300, 325, 351, 377, 405, 433, 463, 493, 524, 556, 589, 623, 658. Total 8,253.
- `levelFromXp` clamps negative or non-finite input to 0 and floors it. At the cap: `{ level: 30, into: 0, toNext: 0 }`.
- `xpFor(kind, o)`: start from `XP_REWARD[kind]`; if `together`, percent 125; if `offPathRunsToday >= 6`, percent 50.
  Examples: untangle together 12; Snarl together 75; the seventh off-path untangling of the day 5.

| Level | Unlocks (in this order) |
|---|---|
| 1 | three skills known (`skill`, n 3) |
| 3, 5, 7, 9, 11 | one `skill` each (known 4, 5, 6, 7, 8) |
| 5, 10, 15, 20, 25, 30 | `trait` +1 (no Trait above 4) |
| 8, 16, 24 | `knack` (n is the tier) |
| 10 | `path` n 1: choose a Path and learn its first skill |
| 20 | `path` n 2: the Path's second skill |

`capstone` is a reserved kind and never appears in v1. `unlocksBetween(9, 11)` returns path 10, trait 10, skill 11:
within a level the order is skill, path, trait, knack.

`validateBuild` codes: `bad-calling`, `bad-trait` (under 0, over 4 or not an integer), `trait-total` (sum is not 4 plus
trait unlocks up to `level`), `too-many-equipped`, `equipped-unknown`, `duplicate-skill`, `skill-too-early`,
`skill-wrong-calling`, `too-many-known`, `path-too-early`, `path-wrong-calling`, `skill-wrong-path`, `same-temperament`,
`bad-name` (empty or over 24 characters). A total below the budget is reported as `trait-unspent`, which callers show
as something nice to do, not as a mistake.

### 4.3 `deriveStats`

```
base     poise 60 + 14L      power 10 + 3L      ward 8 + 2L
calling  v1 = floor(base * calling pct / 100)                                  // one floor per stat
sum      poise: traitPct * traits[secondTrait]     power: traitPct * traits[keyTrait]     ward: 0
         + itemStatPct of every equipped item with that stat
         + every statPct mod for that stat
         + 2 on poise when cherished
final    floor(v1 * (100 + sum) / 100)
```

- **Mods collected**, in this order: item traits in slot order, active Twins, Knacks in the given order. The result goes
  to `HeroStats.mods` without its `statPct` entries.
- **Twin active:** `TwinDef.halves` are worn one by each hero, in either order. Both heroes then get the Twin's mods.
  One hero wearing both halves gets nothing extra. The halves do not have to be linked by `twinOf`.
- **Cherished:** I wear at least one item with `giftedBy` equal to my partner's member id and my partner wears at least
  one with `giftedBy` equal to mine. Partner id is read from `partnerGear[0].ownerId`. Worth +2 percent max Poise to
  both, once, however many gifts are worn.
- Items whose base is unknown to the index are ignored; `replacedBy` is followed for up to 4 steps.

Worked example: a level 10 Breakwater with Brawn 3 and Heart 2, a +3 power Tool, +4 and +2 Poise gear and a +3 ward
Charm: Poise `floor(floor(200*115/100) * 110 / 100)` = **253**, power `floor(36 * 109 / 100)` = **39**, ward
`floor(32 * 103 / 100)` = **32**. Cherished: Poise 257.

**How repeated mods combine**

| Mod | Same hero, several sources | Across the two heroes |
|---|---|---|
| `statPct`, `cashBonusPct`, `afterGuardHitPct`, `steadyPct`, `firstHitPct`, `startCoverPct`, `untiePlus`, `checkPlus` (cap 2) | add up | separate |
| `markTurns` | add up, at most +2 | the applier's count; a Twin gives it to both |
| `startFocus` | add up (Focus still caps at 3) | separate |
| `startCover`, `rallyPct`, `speedUp` | the best one | separate |
| `startTether`, `paws`, `spliceCost`, `noWeather` | the best one | the best one, once for the party |
| `onCash`, `onGuard`, `startStatus` | each runs, in collection order | separate |
| `lastStand` | one use per untangling | separate |

`rallyPct` is ambiguous between content ("recover 45 percent") and meals ("+15"), so it is read as: values of 31 or more
replace the 30, smaller values add to it, and the total is capped at 60.

### 4.4 Checks

- Dice `i` is `rollInt(seed, key + '|d' + i, 6) + 1`. Two dice, or three with a paw lent; `kept` is the best two in
  descending order. `modifier = clamp(trait + (bonus ?? 0) + gritSpent - difficulty, -3, 6)`; `total = kept + modifier`.
- Bands: 6 or less setback, 7 to 9 mixed, 10 to 11 clean, 12 or more flourish. `gritGain` is 1 on a setback.
- Vector: seed `raft-7`, key `scene:s1|r0|m-a|check#2` rolls 5, 1, 6. Without a paw and modifier 0 that is 6, a setback;
  with a paw it keeps 6 and 5, total 11, clean.
- The engine never mentions who failed at what. Result copy belongs to scenes, where the world misbehaves, not the hero.

`checkOdds` counts all 36 or 216 outcomes and rounds by largest remainder (ties to the lower band), so it sums to 100:

| Modifier | Alone: setback / mixed / clean / flourish | With a paw lent |
|---|---|---|
| -3 | 83 / 17 / 0 / 0 | 64 / 36 / 0 / 0 |
| -2 | 72 / 25 / 3 / 0 | 48 / 45 / 7 / 0 |
| -1 | 59 / 33 / 8 / 0 | 32 / 48 / 20 / 0 |
| 0 | 42 / 41 / 14 / 3 | 20 / 45 / 28 / 7 |
| 1 | 28 / 45 / 19 / 8 | 11 / 37 / 32 / 20 |
| 2 | 17 / 42 / 25 / 16 | 5 / 27 / 32 / 36 |
| 3 | 8 / 33 / 31 / 28 | 2 / 18 / 28 / 52 |
| 4 | 3 / 25 / 30 / 42 | 1 / 10 / 21 / 68 |
| 5 | 0 / 17 / 25 / 58 | 0 / 5 / 14 / 81 |
| 6 | 0 / 8 / 20 / 72 | 0 / 2 / 9 / 89 |

### 4.5 `startBattle`

1. `L = o.level ?? def.level`, plus 1 if a `foeLevel` rule is active and tuning is not `gentler`; clamped to 1..30.
2. Conditions: `party.buffs` then `o.conditionIds`, unknown and repeated ids dropped, `notInSnarl` ones dropped when
   `def.snarl` is set, `scope: 'check'` ones ignored. Their `perks` and `mods` are appended to both heroes.
3. Heroes sorted by uid. `hp = maxHp = stats.maxPoise`, `focus = clamp(1 + startFocus + rule start.focus, 0, 3)`. A hero
   always starts a fight at full Poise; nothing is carried between nodes.
4. Tether: `clamp(party.tether + startTether + rule start.tether, 0, 5)`.
5. Loose Ends, all at level L. `heroHit = floor(p * 100 / (100 + w))` with `p = 10 + 3L`, `w = 8 + 2L`.

```
Tangle   t = floor(35 * heroHit / 10);  t = floor(t * ARCHETYPE.tanglePct / 100);  t = floor(t * TUNING.tanglePct / 100)
         t = floor(t * (100 + sum of foePct.tangle) / 100);  Snarl only: t = floor(t * scale.tanglePct / 100);  at least 1
power    8 + 3L, then the same four steps with powerPct, foePowerPct, foePct.power and scale.hitPct
ward     8 + 2L          focus 1
```

| Table | plain | bruiser | slippery | knotty | snarl |
|---|---|---|---|---|---|
| `ARCHETYPE` Tangle / power percent | 100 / 100 | 160 / 80 | 60 / 140 | 250 / 120 | 800 / 130 |

| Tuning | Loose End power | Tangle | Extra Knots |
|---|---|---|---|
| gentler | 80 | 90 | 0 |
| standard | 100 | 100 | 0 |
| knottier | 115 | 110 | 1 |

| Level | Poise | Power | Ward | Basic hit | Tangle (plain) | Bruiser | Slippery | Knotty | Snarl | Plain Loose End hit | Hits to Frazzle |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 74 | 13 | 10 | 11 | 38 | 60 | 22 | 95 | 304 | 10 | 7.4 |
| 3 | 102 | 19 | 14 | 16 | 56 | 89 | 33 | 140 | 448 | 14 | 7.3 |
| 5 | 130 | 25 | 18 | 21 | 73 | 116 | 43 | 182 | 584 | 19 | 6.8 |
| 8 | 172 | 34 | 24 | 27 | 94 | 150 | 56 | 235 | 752 | 25 | 6.9 |
| 12 | 228 | 46 | 32 | 34 | 119 | 190 | 71 | 297 | 952 | 33 | 6.9 |
| 15 | 270 | 55 | 38 | 39 | 136 | 217 | 81 | 340 | 1088 | 38 | 7.1 |
| 20 | 340 | 70 | 48 | 47 | 164 | 262 | 98 | 410 | 1312 | 45 | 7.6 |
| 30 | 480 | 100 | 68 | 59 | 206 | 329 | 123 | 515 | 1648 | 58 | 8.3 |

6. `softCap` is 18 with a Snarl, 14 if any Loose End is `knotty`, else 10. Condition weather is set for `FOREVER`.
7. `startCover`, `startCoverPct` (percent of max Poise), `startStatus`, fuses (4.13), Snarl phase 0, `nextWindAt =
   pattern.firstAt ?? 2`. If that is 1 the first wind-up already shows.
8. Unknown Loose End ids are skipped. If none remain, the state starts with `outcome: 'settled'`.

### 4.6 The hit formula

For each `hit` op, for each target in unit order, for each of `hits` repeats:

```
effPower = floor(unit.power * max(10, 100 + sum of powerPct) / 100)          // statuses on the source
effWard  = floor(unit.ward  * max(10, 100 + sum of wardPct) / 100)           // statuses on the target
raw      = floor(power * effPower / 100)
mitig    = floor(raw * 100 / (100 + effWard))
varied   = floor(mitig * (90 + rollInt(…'variance'…, 21)) / 100)
boosted  = floor(varied * (100 + A) / 100)            A = the sum of everything the source brings:
           cash bonus, cashBonusPct, afterGuardHitPct, firstHitPct, restUp, hitDealtPct, cornered +25, same-again +20
then one floor each, only when it applies, in this order:
           sum of hitTakenPct on the target · weather heroHitTakenPct · foeHitPct · adapts 50 · halve-next-hit 50 · Guard 50
amount   = max(1, result)
```

Then cover absorbs what it can (`covered`), and the rest lowers `hp`, never under 0. Hits never miss. The only zero
amounts are a side-stepped hit (`note: 'slipped'`) and one taken by a decoy (`'decoyed'`). When several notes apply the
event carries the first of: slipped, decoyed, no-grip, misted, guarded. A `hit` aimed at the actor's own side is ignored.

`steady` restores `floor(floor(power * source.power / 100) * (100 + steadyPct + weather steadyPct + restUp) / 100)`, at
least 1, never above `maxHp`, never on a Frazzled hero. `cover` is worth `floor(power * source.power / 100)`. Both use the
source's plain `power`, so heartening or second-guessing does not touch them. Statuses that steady use the bearer's power.

**Worked round** (a unit test). Seed `raft-7|run:r-demo`, encounter `fx-two-threads` (two plain threads at level 1, Tangle
38, power 11, ward 10). Hero `a` is a Breakwater (Poise 86, power 11, ward 11), hero `b` a Whipcord (67, 14, 9).
Both target `f0`.

| Order | Event | Arithmetic |
|---|---|---|
| 1 | `a` uses `fx-douse` (Steady, 90, Soaked 2) | 9 → 8 → variance 101 percent → **8**; Soaked by `a` |
| 2 | `b` uses `fx-wring` (Steady, cash Soaked, 120) | 16 → 14 → 97 percent → 13 → cashed +50 percent → **19**; Tether +1 |
| 3 | `f0` fusses at `a` (the hero with more Poise) | 11 → 9 → 96 percent → **8** |
| 4 | `f1` fusses at `a` | 11 → 9 → 91 percent → **8** |

After the round: `f0` 11, `f1` 38, `a` 70, `b` 67, Tether 1, both heroes back at 1 Focus.

### 4.7 When something is missing or malformed

The resolver never throws. It degrades, in the direction that keeps the fight playable:

| Situation | What happens |
|---|---|
| A skill or Splice half is not in the index | the action becomes its `orElse`, else Guard; `act.was` keeps the id |
| A move is not in the index | the Loose End uses its built-in `basic` (one hero, Steady, 100, no cost) |
| A status or weather id is unknown | that op does nothing |
| A wind-up's `effectId` is unknown | `hit` 150 on both heroes, Slow |
| A plan is missing for a standing hero | Guard |
| An unknown `op`, `special`, `drivenBy`, rule or mod kind | skipped (a newer pack may carry it) |
| Numbers out of range in the state | clamped on read: `hp` 0..`maxHp`, Focus 0..3, Tether 0..5 |
| `outcome` already set | the state is returned unchanged with no events |

`basic`, `guard` and `rally` belong to the engine: basic is Steady, cost 0, one Loose End, `hit` 100; Guard is Swift, cost
0, self; Rally is Swift, cost 1, partner. Loose Ends use the same `basic` and `guard`.

### 4.8 Actions: what is legal, and what happens when it no longer is

`legalActions` returns, in this order: basic, equipped skills in loadout order, guard, rally, splice open, splice finish.
Disabled options are included with an empty `targetChoices` and the first reason that applies:

| Reason | When |
|---|---|
| `frazzled` | I am Frazzled: everything but Guard. Guard stays legal and does nothing, so a driver always has an answer |
| `looped` | I am `in-a-loop` and this is not the move I used last round. My last move and Guard stay legal; if my last move is unaffordable or was a Splice, basic is legal instead |
| `focus` | the cost is more than my Focus |
| `tether` | a Splice, and Tether is under its cost (3, less a `spliceCost` mod with uses left, never under 1) |
| `partner-down` | a Splice or a partner-targeted skill while my partner is Frazzled |
| `no-target` | Rally with nobody Frazzled; a skill whose only targets are ones I may not touch |

- Target choices: `foe` gives one entry per Loose End I may target; `allFoes`, `party`, `self`, `partner` give one entry
  with every uid. Settled and wandered Loose Ends are never targets. While `clung`, the one holding me is not a target.
- **`isLegal`** is what a driver should call. It accepts exactly what `legalActions` offers, plus: any `targets` value for
  kinds with a single choice, and a single Loose End target that has **since** settled or wandered. An `assistOf` action
  is legal when the skill exists and belongs to that hero's known Calling, whatever the Focus.

**Paying.** At the start of the round each hero's action is checked against the state at that moment, then Focus and
Tether are paid at once. Nothing earned during a round can be spent in it, so a preview is never wrong about cost.

**Degrading, in order:** legal as sealed → legal after re-aiming → `orElse` if legal → Guard. The `act` event carries
`was` whenever the move changed. Half a Splice without its other half is not legal, so it goes to `orElse`; no Tether is
spent. Both opened, or both finished: the same for each.

**Re-aiming.** If a single target settles, wanders or becomes untouchable before the action resolves, the action goes to
the Loose End with the least Tangle that it may touch (ties: unit order). If there is none, the action fizzles into
nothing and its Focus is given back.

### 4.9 One round, step by step

```
 1  event round
 2  intents = foeIntents(state, 1)[0]                       // fixed now; what the heroes saw is what happens
 3  declare both heroes: legality, orElse, pay Focus and Tether, take the Guard stance
 4  held actions from last round (heroes in order, then Loose Ends)
 5  Swift:  the Splice, if both halves are in · other heroes · Loose Ends
 6  Steady: heroes · Loose Ends
 7  Slow:   heroes · Loose Ends (a wind-up that lands this round is a Slow action of the Snarl)
 8  round end (below)
```

- **Order of the two heroes inside one speed:** actions without a `cash` op first, then actions with one; ties `a` then
  `b`. So a mark can always be left by one partner and cashed by the other in the same round when the cash-in is at
  least as slow, whichever seat each of them sits in. Loose Ends act in unit order.
- **Guard is a stance.** It holds from step 3 to the end of the round, whatever the speed order is: every hit on that hero
  is halved, +1 Focus, and `onGuard` mods run. A Guard's `act` event is emitted at step 3.
- **Reversed rounds.** When a `reverseOrderEvery n` rule is active and `round % n === 0`, steps 5 to 7 run Slow, Steady,
  Swift. A wind-up that lands in such a round lands before everything but Guard.
- **Speed of an action:** its own; then weather `heroSpeed`; then `speedShift` statuses (skills only, one charge used);
  then a `speedUp` mod (skills only, `uses` per untangling); then `restUp` (Swift). The result is clamped to the three.
- After every action: any Loose End at 0 settles, any hero at 0 is Frazzled, then the outcome check. **Settled wins** if
  both would be true. The round stops the moment there is an outcome, with an `end` event.

**Outcome.** With a Snarl: `settled` when the Snarl settles (its companions settle with it, one event each). Without:
when no Loose End is left standing, wandered ones included. `regroup` when both heroes are Frazzled.

**Round end**, in this order: (a) `sameRound` Knots re-tie · (b) `roundEnd` effects of statuses, heroes then Loose Ends, a
`hit` from a hero's status going to the most tangled Loose End · (c) weather `roundEndMark` · (d) wanderers leave ·
(e) fuses tick · (f) marks, statuses and cover count down · (g) `delay` and weather count down · (h) fatigue (4.15) ·
(i) settle, Frazzle and outcome check · (j) Snarl phase check · (k) `round + 1`, `mem.lost` replaced, `mem.rested` set ·
(l) every standing unit gains 1 Focus, unless a status says otherwise · (m) a due wind-up shows its Knots.

**Durations** count the round they start in. A mark for 2 rounds can be cashed this round and next round. Counting down
from 1 removes it (`fade` or `end`). `FOREVER` never counts down.

### 4.10 Focus, Guard, cover, decoys, marks, Tether, Splices

**Focus.** Start 1, +1 after every round, maximum 3, never saved between fights. `focus` effects clamp to 0..3.

**Cover** is one pool. A new cover replaces the old when it is at least as large; otherwise the old one stays. It is
spent before Poise and vanishes when its turns run out.

**Redirect** gives the actor `covering` for this round: every single-target Loose End action aimed at the partner goes to
the actor instead, statuses included (`redirected: true`). It ends early if the actor is Frazzled. If both heroes redirect,
nothing is moved.

**Decoy** lasts until the end of the next round or one use. The next single-target Loose End action with a `hit`, aimed at
either hero, goes to the decoy whole. An action on both heroes loses only its half on the decoy's owner. A Snarl's wind-up
sees through it. Redirect is applied first.

**Side-step and mist** (`avoid-next-hit`, `halve-next-hit`) use one charge on one hit, not on a whole multi-hit action.

**`delay`** on a hero (from a Dawdle): if that hero has not acted yet this round, the action moves to `held` and happens
first thing next round, on top of next round's own action. Nothing is lost. If the hero has already acted, nothing
happens: **Swift skills get in before a Dawdle.** `delay` on a Loose End costs it its next action (`staggered`, without the
Tether). On a Snarl with a wind-up it moves the landing one round later, once per wind-up, and costs no action.

**Marks** sit only on Loose Ends. They do nothing by themselves.

- One entry per mark. Leaving it again sets `turns` to the larger value and `by` to the new hero. Turns: the op's, plus the
  applier's `markTurns` mods, plus weather `markTurns`, plus the condition's `delta`; at least 1.
- A mark left by weather has `by: 'field'`. It can be cashed, but earns no Tether.
- **One cash per target per action.** The first `cash` op, in effect order, whose mark is on the target removes the mark and
  gives that action's hits on that target `bonusPct`. Later `cash` ops skip that target. `then` runs once per action, at the
  first cash. Tether +1 once per action, if at least one cashed mark was left by the partner. `onCash` mods run once per
  cashed mark; one with `partnerMark` only for a mark the partner left, one with `perRound` or `perUntangling` at most once a
  round or once a fight (`mem.spent`).
- **Mirror pairs** (two heroes of one Calling). Neither can normally cash what the pair leaves, so: if no `cash` op
  matched, the action may cash one mark the **partner** left, the first in `MARKS` order, at half the bonus (25 instead of
  50). Everything else is as usual, Tether included.

**Tether.** Clamped to 0..5. Sources in battle: a cash-in of the partner's mark, untying the last Knot, `tether` effects.
`insync` is emitted only by features outside battle. Unused Tether goes back to the expedition.

**Splices.** Legal from round 1 when both heroes stand and Tether covers the cost. One seals `open`, the other `finish`.
They resolve first in the Swift step: `splice` event, the opener's `act` and effects, then at once the finisher's. Focus is
not spent. The opener's marks count as left by the partner, so a linked direction cashes inside the Splice and earns 1
Tether back. Marks from the opener untie Knots like any others. A Splice records `spliced:<openId>-<finishId>` in `flags`.
`spliceOf` returns `name = open.nameFragment + ' ' + finish.nameFragment`.

### 4.11 Snarls, wind-ups and Knots

**Phases.** `phase` starts at 0. At round end, move forward while the next phase's `belowPct` is above
`floor(hp * 100 / maxHp)`; skipped phases say nothing. Entering a phase emits `say` with its line. A wind-up in progress
finishes by its own pattern. The rhythm is kept (`nextWindAt` stands), unless the new pattern has `onEnter`, which shows
its first wind-up in the very next round when none is in progress.

**A wind-up** shows at the start of round `r = nextWindAt`: `windUp = { foe, lands: r + rounds - 1, effectId }`, one `knot`
`show` event each, and `nextWindAt = max(r + every, lands + 1)`. So with `rounds: 2` Knots shown in round 5 can be untied
in rounds 5 and 6, and the payload lands, Slow, in round 6. Until the landing round the Snarl also acts normally; in the
landing round the payload is its action. A pattern with no Knots simply lands: Guard is the answer to that one.

**Making the Knots.**

1. `count` is shorthand: 1 → `either`; 2 → `a`, `b`; 3 → `a`, `b`, `either`; 4 → `a`, `b`, `a`, `b`; all `need: 'any'`.
2. `knottier` tuning adds one `either`/`any` Knot, if the pattern has any at all and fewer than 5.
3. `pick: 0` becomes the first mark its owner can leave with an **equipped** skill (skills by cost, then loadout order);
   `pick: 1` the next different one, or the same one if there is no other. For `either`, hero `a` is asked first.
4. A literal `need` the owner cannot leave becomes `any`.
5. If the owner has no equipped skill that leaves a mark or unties, the Knot becomes `either`. If neither hero has one, the
   Knot is dropped. **No Knot is ever shown that the pair in front of it cannot untie.**

**Untying.** Each `mark` op that lands on the Knot's source unties at most one Knot: the first still tied whose `by` allows
that hero, exact `need` before `any`. Re-leaving a mark that is already there counts. An `untie n` effect unties up to `n`
Knots the hero is allowed to touch, whatever they need (`untiePlus` adds to the first untie of a round); aimed at the
partner, the party or oneself it works on the Snarl's Knots first, then fuses.

**The last Knot comes undone:** the payload is cancelled, `stagger` event, Tether +1, `staggerLineId`, and the Snarl loses its
next action: this round's if it has not acted, otherwise next round's. With `sameRound`, Knots that are only partly
untied when the round ends tie themselves again (`retie`).

If the Snarl settles, its Knots and wind-up vanish. If a hero who owns Knots is Frazzled, those Knots become `either` until the
end of the wind-up, so nobody has to watch one tied to a partner who is sitting down.

### 4.12 Statuses and weather

- One stack only. Adding a status again refreshes turns and charges. `tick` is emitted when a `roundEnd` runs.
- `charges`: a status with charges ends when they run out, or when its turns do. A charge is spent by the thing it changes:
  a hit taken, a skill declared, a Focus gain skipped.
- `focusGain: -1` cancels the round's +1. `repeat-last` limits legality (4.8). `cannot-target-source` limits targets.
- `clung` ends when the **other** hero touches the holder with any targeted action, or the holder settles or is `cleanse`d off.
- `cleanse`: `bother` or `boon` removes statuses with that tag, `marks` all marks, `weather` the weather, `all` everything
  including built-ins except `guarded`. A cleanse of `weather` ignores targets.
- Being Frazzled removes every status and all cover.

Built-in statuses, always in the index, never authored by packs:

| id | On | Name shown | Meaning |
|---|---|---|---|
| `guarded` | hero | Guarding | hits halved this round |
| `covering` | hero | Standing Between | takes single hits meant for the partner this round |
| `decoy` | hero | Decoy Out | 4.10 |
| `staggered` | Loose End | Off Balance | loses its next action |

**Weather.** One at a time; a new one replaces the old. Set by the `weather` op, by the `weather` behavior (`FOREVER`) or by a
condition. It ends by its turns, by a cleanse, or, if a behavior set it, when the last Loose End with that behavior is
settled. A condition's weather returns when a Squall's weather ends. With `noWeather` none can be set; condition weather
is then skipped too. Events use `dst: 'field'`.

### 4.13 The eight behaviors, and what Loose Ends do

**Choosing a move.** A standing Loose End evaluates, in order: (1) `held` or `staggered`; (2) a landing wind-up; (3) its
signature, if (and only if) its own `ai` never names one of the family's signature moves: on rounds 2, 5, 8 and so on (offset
by its index among Loose Ends) it uses the first usable signature move; (4) its `ai` rules, or the Snarl phase's; (5) `basic`
at `mostTangled`. Point 3 is what lets a pack give a member a plain list of hits and still get the family's character.

A rule is skipped when its move cannot be used now: not enough Focus; Latch On while already holding, or when the target is
already held; Squeeze while holding nobody; Turn the Weather while its weather is up or cannot be set. A rule with
`focusAtLeast n` spends at least `n` Focus, even if the move has no `cost`, so "saves up for a big one" really does.

| Behavior | Signature moves | Rule |
|---|---|---|
| `repeat-lock` | `mv-tie-in-a-loop` | leaves `in-a-loop` on one hero: next round that hero repeats this round's move, or Guards |
| `flees-unless-cornered` | none, always on | Both heroes aim an action at it in one round (or the only standing hero does): `cornered`, it stays for good and takes +25 percent. Otherwise it wanders off at the end of round 3: `away`, no loot. It never wanders while it is the last one standing |
| `mimic` | `mv-repeat-it-wrong` | Hits the hero who last touched it before the round began with 60 percent of the `hit` power of that move (all hits added up, clamped to 40..150). No marks or riders. Before anyone has touched it: `basic` |
| `weather` | `mv-turn-the-weather` | sets `params.weatherId` for as long as one of them stands |
| `cling` | `mv-latch-on`, `mv-squeeze` | leaves `clung` for `FOREVER`; Squeeze always targets the hero it holds |
| `dawdle` | `mv-put-it-off` | `delay` on one hero |
| `adapts` | none, always on | The `use` that last loosened it does half next time (`no-grip`), from either hero. A different `use` clears it. **Actions with `fray: true` and Banked Assists neither teach it nor are resisted**, so Standing Orders are never punished for repeating |
| `fuse` | `mv-tick` | `mem.fuse` starts at 3 with one `any`/`either` Knot of its own, `src` the Loose End. It drops by 1 each round end. In the round it stands at 1 the Loose End uses `params.fuseMoveId ?? 'mv-commotion'`, telegraphed; then it resets to 3 and re-ties. Untying the Knot resets it to 3 at the next round end, costs it that round's action and earns 1 Tether |

A move with `drivenBy` runs the behavior's executor instead of its `effects` (`adapts`: repeats its own previous move with
+20 percent, or `basic` if it has none). A move without it runs its `effects` like any skill, from the Loose End's side:
`hero` one hero, `heroes` both, `self`, `kin` the other Loose End with the least Tangle.

**Intents.** `foeIntents` returns one row per round. Row 0 is firm: moves and targets are exactly what will happen, except
that a redirect, a decoy or a Frazzled target changes who receives it. Rows 1 and 2 are the same evaluation on a copy where
nobody acts and only Focus, fuses, wind-ups and durations move on; `firm` is false for them, except for a wind-up already
showing. `tell`: a landing payload `windup`; staggered `none`; a `hit` of 130 or more on one hero, or 100 on both, `heavy`;
any other `hit` `light`; status, `delay` or a driven move `trick`; the rest `support`.

### 4.14 Conditions

| Rule | Where it bites |
|---|---|
| `foeHitPct` | one floor in 4.6; several multiply, one floor each |
| `markTurns` | 4.10 |
| `reverseOrderEvery` | 4.9 |
| `signalsPerPlan` | nothing here; `rpg-battle` reads it from `state.rules` |
| `onPartnerCash` | the first time (per round, or per battle) a hero cashes the partner's mark: +1 Focus to the casher, or to both |
| `restUp` | a hero who Guarded last round: this action is Swift and its hits and steadies gain `pct` |
| `start`, `foeLevel` | 4.5 |

A condition's text must say exactly what its data does. The content suite checks that every condition has a rule.

### 4.15 Frazzled, Rally, and long fights

- At 0 Poise a hero is Frazzled: sits down, Focus 0, no cover, no statuses, not a target. `lastStand`: once, stay at 1 Poise
  instead (no event but the hit; the status bar shows it).
- **Rally** (Swift, 1 Focus, on a Frazzled partner): stands up at `rallyPct` of max Poise, at least 1, with 0 Focus. The
  Rallied hero does not act that round; the usual +1 Focus at round end lets them act in the next. A `rally` effect works
  the same with its own `pct`.
- Loose Ends with both heroes to choose from choose; with one standing they all aim at that one. A single-target move aimed
  at a hero who has since sat down goes to the other hero.
- **Regroup** is not a loss state for the engine: `outcome: 'regroup'`, full stop. XP kept, loot kept, route kept are
  `rpg-save`'s and `rpg-expedition`'s rules.
- **Long fights lean your way.** From round `softCap + 1`, at each round end every Loose End loses a tenth of its `maxHp`
  **rounded up**, `floor((maxHp + 9) / 10)`, ignoring cover; from that round on `steady` does nothing for Loose Ends. This is
  the one place that rounds up: rounded down, small ones could last up to nine rounds longer. No battle can therefore last
  longer than `softCap + 10` rounds, whatever the plans are. `say` with line id `fray-long-one` marks the first such round.
- `withdraw` sets `outcome: 'withdrew'` and emits `end`. Nothing else changes.

### 4.16 The rule evaluator, stances and Fray

`evalOrders` walks the rules top to bottom. The first whose condition holds **and** whose action is legal now wins; a true
condition with an illegal action is skipped. It returns `null` when none does.

| Condition | For a hero | For a Loose End |
|---|---|---|
| `selfPoiseBelow` | my Poise percent is under `pct` | its Tangle percent |
| `partnerPoiseBelow` | my standing partner's | any other Loose End's |
| `partnerFrazzled` | yes | never |
| `foeHasMark` | any standing Loose End carries it | never |
| `foeCountAtLeast` | standing Loose Ends | standing heroes |
| `focusAtLeast`, `tetherAtLeast`, `knotsShowing` | as named; Knots count only if still tied | same |
| `partnerSignal` | `ctx.partnerSignal` equals it | never |

| Target | For a hero | For a Loose End |
|---|---|---|
| `mostTangled` / `leastTangled` | the Loose End with the most / least Tangle left | the hero with the most / least Poise left |
| `threatening` | the winding-up Snarl; else the Loose End whose intent hits hardest | the hero who loosened it most last round; else `mostTangled` |
| `markedForMe` | a Loose End with a mark one of my equipped skills cashes; else `leastTangled` | as `threatening` |
| `mostFocus` | the Loose End with the most Focus | the hero with the most Focus |
| `sameAsPartner` | `ctx.partnerAction`'s first Loose End target; else `leastTangled` | as `threatening` |
| `self`, `partner` | as named | itself; the other Loose End with the least Tangle, else itself |

Percentages and amounts tie by a keyed roll (`target`) for Loose Ends, so two fresh heroes are bothered evenly, and by unit
order for heroes, so Fray is predictable. The target rule only matters for moves with a choice; others ignore it.

**`auto:` selectors** pick a skill first, then use the rule's target unless the selector needs a particular one:

| Selector | Picks |
|---|---|
| `auto:cash` | the affordable skill with the most `hit` power that cashes a mark now on a Loose End, on that Loose End (the mirror rule included) |
| `auto:setup` | the cheapest affordable skill that leaves a mark the partner's Calling cashes (mirror pairs: any) on a Loose End without it |
| `auto:protect` | an affordable skill with `steady`, `cover`, `redirect`, `decoy` or a boon, on the partner when the rule targets them; else Guard on `self`. **Skipped if my last move was already an `auto:protect` pick or Guard**, so Fray never sits behind a Guard while the fight goes nowhere |
| `auto:untie` | while a Knot I may touch is tied: an affordable `untie` skill, else one that leaves the needed mark, on the Knot's source |
| `auto:big` | the affordable skill with the most `hit` power |

**Stances** are ordinary rule lists (`stanceRules`), used when no Standing Order fired:

| Stance | Rules |
|---|---|
| Bold | partnerFrazzled → rally · knotsShowing → auto:untie · always → auto:cash · focusAtLeast 1 → auto:big on `leastTangled` · always → basic on `leastTangled` |
| Steady | partnerFrazzled → rally · knotsShowing → auto:untie · selfPoiseBelow 35 → auto:protect · always → auto:cash · always → auto:setup on `leastTangled` · focusAtLeast 2 → auto:big on `leastTangled` · always → basic on `leastTangled` |
| Careful | partnerFrazzled → rally · selfPoiseBelow 50 → auto:protect · partnerPoiseBelow 40 → auto:protect on `partner` · knotsShowing → auto:untie · always → auto:cash · always → auto:setup on `leastTangled` · always → basic on `leastTangled` |

**`echoAction`**, in order: Frazzled → Guard (`why: 'stance'`) · the partner's action is `splice` `open`, Tether covers it and
I can act → `finish` on the same target (`'splice'`) · Standing Orders (`'rule'`, with `ruleIndex`) · stance (`'stance'`,
`ruleIndex: null`) · Guard. It marks its action `fray: true`, never opens a Splice and never triggers an assist.

`validateOrders` codes, one entry each, prefixed `rule-<n>:` where it applies: `bad-stance`, `too-many-rules`,
`unknown-condition`, `bad-number` (percent outside 5..95 in steps of 5; Focus outside 1..3; Tether 1..5; count 1..5),
`unknown-mark`, `unknown-signal`, `unknown-move`, `not-known`, `not-equipped`, `bad-target` (the target rule does not fit the
move), `rally-needs-partner`, `after-always` (a rule below an `always` that can always act). The five `auto:`
selectors are legal in player orders: `auto:protect` needs the target `self` or `partner`, the others any rule that names a Loose End, else
`bad-target`. An unknown `auto:` value is `unknown-move`.

### 4.17 Volleys

`resolveVolley` runs `k` rounds, where `k` is the shorter plan's length, clamped to 1..3 (an empty plan counts as one Guard),
and stops when there is an outcome. It is exactly a loop over `resolveRound`; actions past `k` are dropped by the caller.
There is no early stop for a new wind-up: `foeIntents(…, 3)` has already shown it for all three rounds, and stopping would
throw away plans the partners sealed. A round played on a stale plan degrades kindly (4.8): settled targets are re-aimed,
unaffordable skills use `orElse`, and a Frazzled hero's plan is skipped.

### 4.18 Loot and gear

`K = key + '|' + memberId + '|' + i` for the i-th roll of a table (a nested table appends `'>' + tableId`; depth at most 4).
Heroes are processed by ascending `memberId`; the result does not depend on the order they were passed in.

| Step | Key | Rule |
|---|---|---|
| Entry | `K\|loot#0` | weighted |
| Material amount | `K\|loot#1` | `min + rollInt(max - min + 1)` |
| Rarity | `K\|loot#2` | weights 62, 28, 10 (0); then raised to `rarityFloor` |
| Base | `K\|loot#3` | weighted, below |
| Trait | `K\|trait#0`, `#1` | chance 0, 35, 100 percent; then an even pick from `traits` allowed at that rarity. Storied takes `fixedTrait`. `fixedTrait` wins at any rarity |

- **Pity.** `pity['rare.' + memberId]` counts items in a row under Rare. When it stands at 9 the next item is at least Rare.
  Rare or better resets it to 0. Only item drops count. (Over 20,000 rolls: 58 percent Common, 27 Fine, 15 Rare.)
- **Base choice.** Candidates: right `slot`, right `tag`, `minIlvl <= ilvl`, not deprecated, `storied`, `keep` or half of a
  Twin (a `keep` base is allowed when the table asked for a `tag`). If every candidate names `callings`, only those of the
  hero's Calling are kept, when there are any. Weight times 3 for the hero's Calling; halved, at least 1, when `minIlvl` is
  more than 8 below `ilvl`. With no candidates, drop the tag, then the slot; still none is `nothing`.
- **Stat line:** `value = [2, 3, 5, 7][rarity] + floor(ilvl / 10)`. `itemStatPct = value + plus`. Level 1 Common 2; level 10
  Fine at +2 6; level 14 Rare at +3 9; level 30 Storied at +5 15. Only `plus` changes when an item is upgraded.
- **`twin` drops** pick a `TwinDef` evenly (or by id) whose halves fit `ilvl`, give this hero one half and the partner the
  other, both `rarity` Fine or better, sharing `twinKey = K`. The extra half is on top of the partner's own rolls. With one
  hero in `heroes`, both halves go to that hero.
- **Item level** is the table's `level`. `battleLoot` adds 1 for a fight with a knotty Loose End and 2 for a Snarl, capped at
  30, and lists one table per settled Loose End in unit order, then the encounter's own. Wandered ones are left out.
- **`upgradeCost`** reads the upgrade recipe with `toPlus = plus + 1` and multiplies by `[1, 1, 2, 3][rarity]`. `twoKey` is
  true when the recipe has `each`.
- **`breakdownYield`**: the rarity's list (Common 2 spare line; Fine 3 spare line, 1 tumbled glass; Rare 4 spare line, 2
  tumbled glass, 1 weathered plank) plus half, floored per material, of everything spent on its upgrades, both partners'
  shares included. `{}` for Storied and `keep`. A Rare at +3 gives 18 spare line, 6 tumbled glass, 2 weathered plank.
- **`mergeBundles`** adds `xp` and `mats`, concatenates `loot`, `items` and `codex` (codex without duplicates), and takes the
  larger value per flag.

### 4.19 Expedition maps

**Sources.** `kind: 'far'` builds a plan from `rules.far`: trailhead scene, camp and a knotty finale drawn from its pools, rows
`i.rows ?? 9`. Otherwise the plan is the chapter's `expeditions` entry with that `index`. A plan with `fixedMap` returns
that map. `chartLevel` never changes the map: a better Chart Table shows more, it does not deal differently.

**Skeleton.** Row 0, row 4 (nine-row maps; row 3 in five-row maps) and the last row hold one node in lane 1; so does any
other pinned row, unless its pins name `lanes`. Every other row is free. Ids are `n<row><lane>`.

**Generation.** Attempt `t` from 0 to 19, with `next = stream(seed, 'map|' + chapterId + ':' + index + ':' + kind + '|a' + t)`:

1. **Nodes.** Each free row draws a count from `nodesPerRow` (`early` is rows before the camp), then its lanes: three nodes
   take all lanes; two take `[0,1]`, `[1,2]` or `[0,2]` evenly.
2. **Links** to the next row. A row with one node links to everything. Otherwise: same lane to same lane; then every node
   without a way on links to the nearest lane; then every node without a way in, the same; then each remaining neighbor
   pair (lanes one apart, by lower row lane, then upper) draws `streamInt(next, 100)` and is linked under 40 if it crosses no
   existing link. The draw is made even when the link would cross. Nearest ties go to the lower lane.
3. **Kinds**, by row then lane. For each node keep the smallest and largest number of fights on any route to it (`lo`, `hi`).
   A kind is allowed if it has weight; it is not knotty before row 3; it is not in `noRepeat` while a linked node has it;
   its `max` is not reached; a fight keeps `hi + 1` within the limit; and a quiet stop leaves enough free rows to reach the
   minimum from `lo`. Draw by weight in the order untangle, knotty, scene, cache, trader. Nothing allowed: next attempt.
4. **Quotas.** For each kind under its `min`, shuffle the free nodes that can spare theirs and turn them one at a time, keeping
   every rule above. Still short: next attempt.
5. **Definitions**, by row then lane. Take from the pool the id used least on any route to this node, then used least on the
   map, then unplayed scenes before `playedSceneIds`, then a stream draw. So an encounter repeats on a route only when the
   pool is shorter than the route needs.
6. **Tags:** `laneTags`, `together` for a pin that has it, and `then:<kind>:<defId>` for a pin with a follow-up.

After 20 attempts: the region's `fallbacks`, chosen by `rollInt(seed, key, count)`; if it has none, the built-in layout. Pins
always override the letter in their row. The result carries `fallback: true`.

```
built-in, row 0 first:   .S.   U.U   SU.   .UC   .M.   U.S   CU.   .UU   .F.
```

`validateMap` codes: `no-start`, `no-finale`, `duplicate-id`, `dead-end`, `unreachable`, `bad-link` (not to the next row, or two
lanes away with a nearer choice), `crossing`, `camp-missed`, `repeat` (a `noRepeat` kind twice in a row), `early-knotty`,
`too-few-fights`, `too-many-fights`, `quota`, `no-def`. Without `rules` the last six checks use the defaults.

`revealedRows(atRow, chartLevel) = atRow + 1 + max(0, chartLevel)`: level 1 reads two rows ahead, level 5 six. The camp and
the finale are always visible; that is `rpg-expedition`'s display rule.

### 4.20 Timed tasks

- `done = nowMs >= startedAt + durationMs`. A clock that runs backwards gives `pct: 0`. Nothing accrues past the end, and
  nothing is ever lost by coming late.
- Kind `errand`: `rolls = def.rolls + (sendOff ? max(1, floor(def.rolls * 20 / 100)) : 0) + clamp(payload.bonusRolls, 0, 2)`. Roll
  the errand's table once (one result, the same for both heroes) with seed `t.seedKey` and keys `errand|<i>`; add up materials
  into `rewards.mats`. Item drops are allowed and go to `rewards.items`. No XP and no Shells, ever.
- Every other kind (`plot`, `two-key`, waits): `done` with no `rewards`; the owner of the timer knows what it is for.
- A payload that does not parse, or an unknown errand: `{ done, rewards: {} }`.

### 4.21 The recap

1. Keep entries with `at > since`; with `include: 'away'` (default) drop those `by` the reader.
2. Group by `kind`. A group's weight is its template's `weight`. Sort groups by weight, then by their newest entry. Take `max`
   (default 3).
3. One sentence per group, printed oldest first: `many` with `{n}` when the group has two or more entries and a `many` list,
   else `one` for the newest entry. The variant is `hash32(entry.id) % list.length`, so a sentence never changes on re-reading.
4. `highlights` are those newest entries, in the same order.

`{by}` becomes the name from `names`, or "You", "Your partner", "Both of you", "Fray". Other `{keys}` come from `data`, passed
through `label` when given; a line with a missing key falls back to the kind's last template, which uses none. An unknown kind is
left out. No template may mention time, gaps or counts of days.

### 4.22 Hashing, replays, edge cases

`stateHash` is `hash32` of canonical JSON: object keys sorted by code unit, keys with `undefined` dropped, arrays in order, no
spaces, as 8 hex digits. `{ b: 1, a: [1, { c: 'x' }] }` → `0ece9aa5`.

| Edge case | Rule |
|---|---|
| Both heroes finish the same Loose End in one step | the first settles it; the second is re-aimed |
| Two heroes Frazzled and the last Loose End settled by the same roll of events | settled |
| A Rally on a partner who was Rallied or never sat down | not legal: `orElse`, else Guard |
| A partner is Frazzled earlier in the round than my partner-targeted skill | the skill still runs its other effects; steadies do nothing |
| Redirect by a hero who is `clung`, looped or put off | clung and looped do not matter; if put off, the redirect starts next round |
| Limpet holds one hero and is the only one left | that hero can Guard, steady or be useful; the other one frees them by touching it |
| A held action whose hero sits down | dropped, Focus not returned |
| Splice while one half is put off by a Dawdle | cannot happen: a Splice resolves before any Loose End acts, except on a reversed round, where it goes to `orElse` and the Tether is returned |
| Fray's hero has no skill for a Knot | 4.11, point 5 |
| Encounter of only wanderers | the last one stays |
| Level above 30 from conditions | clamped |
| A pack redefines a built-in status | `buildIndex` throws |

---

## 5. Data model

**The engine stores nothing and reads nothing.** It has no collections, no private documents, no channel messages and no
compare-and-set writes of its own. What it returns is stored by others:

| Value | Stored by | Document | How it is written |
|---|---|---|---|
| `BattleState`, last events, `engineV`, `stateHash` | `rpg-save` | `rpg-save.runs/{runId}`, field `battle` | compare-and-set; one winner per round or volley |
| `Action[]`, `Signal` | `rpg-save` | `rpg-save.seals/{contextId}.{memberId}` | courtesy seal; not private |
| `StandingOrders`, `HeroBuild` | `rpg-save` | `.orders/{memberId}`, `.heroes/{memberId}` | compare-and-set |
| `ExpeditionMap` | `rpg-save` | `.expeditions/{id}` | written once, never regenerated |
| `ItemInstance` | `rpg-save` | `.items/{uid}` | created once from an `ItemSeed` |
| pity counters | `rpg-save` | `.campaign/main` | inside the grant's compare-and-set batch |
| `TimedTask` | `rpg-save` | `.timers/{id}` | compare-and-set on claim |
| `YarnEntry` | `rpg-save` | `.yarn/{id}` | append only |

Rules for whoever stores them:

- **Everything returned is plain JSON**: no `undefined` inside arrays, no `NaN`, no class instances, no `-0`. Optional keys are
  absent rather than `undefined`. `JSON.parse(JSON.stringify(x))` deep-equals `x`.
- **Inputs are never mutated.** The resolver works on its own copy; a frozen input is fine.
- **Sizes.** A `BattleState` with two heroes in full gear, a Snarl and three Loose Ends stays under 4 KB; a round's events
  under 3 KB; a nine-row map under 2 KB. Tests assert all three. Heroes carry compiled `mods`, not items, for this reason.
- **Versions.** A stored battle is finished by whatever engine opens it: state shapes only ever gain optional fields.
  `ENGINE_V` goes up when a golden replay changes, `GEN_V` when a map does, and no stored map or item is ever recomputed.
- **Ephemeral traffic:** none.

---

## 6. Content needed

### 6.1 Fixtures (`fx-*`), published first

`fixtures.ts` lets every other kit compile and test before `rpg-content` exists. It is not shown to players and is dropped
from production bundles when unused (no top-level side effects; `/*#__PURE__*/` on the builders).

| Set | Quantity |
|---|---|
| Callings | all 6, with real marks, stat percentages and trait pairs |
| Skills | 4 for each Calling: two that leave marks, one that cashes, one that protects (24); plus `fx-long-haul` (cost 3) and `fx-loosen` (untie 1) |
| Splice halves | 12 |
| Moves | the 11 signature and driven moves by their real ids, plus `mv-fuss` and `mv-pull-tight` |
| Statuses, weathers | the 14 and 4 core ones, rules only |
| Loose Ends | one per behavior (8) and one per archetype (4) |
| Encounters | `fx-two-threads`, `fx-two-socks`, `fx-mixed-bag`, `fx-old-grudge` (knotty), `fx-the-muddle` (Snarl) |
| Items, traits, Twins, Knacks, tables, recipes | 8, 6, 1, 3, 4 and 5 |
| Region, chapter, maps | one nine-row and one five-row plan, two fallback layouts |

`fixtures.party` is a level 1 Breakwater and Whipcord, uids `a` and `b`, member ids `m-a` and `m-b`, no gear, with Traits
Brawn 2 and Heart 1, and Finesse 2 and Brawn 1; that is what the worked round in 4.6 uses. `fixtures.battle` is
`fx-two-threads` at round 1.

### 6.2 Power budget (`POWER_BUDGET`, for authors)

| Cost | Hit one, plain (`single`) | Hit one with a mark or rider (`marked`) | Cashing hit, before the +50 (`cash`) | Hit all (`all`) | Steady one / both | Cover one / both |
|---|---|---|---|---|---|---|
| 0 | 100 | 0 | 0 | 0 | 0 / 0 | 0 / 0 |
| 1 | 130 | 90 | 120 | 70 | 150 / 80 | 100 / 60 |
| 2 | 190 | 150 | 170 | 110 | 220 / 130 | 170 / 110 |
| 3 | 270 | 220 | 230 | 160 | 320 / 200 | 260 / 200 |

A 0 means that nothing of that kind is authored at that cost. Swift costs 30 points of single-target power (20 for all); Slow adds 20. A mark, an untie or 1 Tether is worth about 40 points.
Loose End moves: 100 is an ordinary single hit, 150 a saved-up one; both heroes 60 to 80; a wind-up 150 to 200.

### 6.3 Yarn templates

`YARN_KINDS` matches `rpg-save` 6.2: `hero.sworn`, `expedition.set-out`, `run.untangle`, `run.knotty`, `run.snarl`, `run.scene`,
`run.camp`, `run.tieup`, `run.regroup`, `line.tied`, `star.named`, `gift.given`, `twokey.made`, `level.up`, `fray.held`,
`splice.first`, `kettle.answered`, `waymark.left`, `station.built`, `errand.back`, and five more that features write: `errand` (a
side errand from the Slate), `fish.first`, `galley.page`, `path.taken`, `knack.picked`; and two that are written to be counted and may be
left out of a book, `run.trader` and `run.cache`. Each has 2 or 3 `one` lines, the last without
any data key, and `many` lines where a crowd makes sense: about 75 lines in all, at most 120 characters. Weights: line tied
100, Snarl 90, star 85, first Splice 80, gift 70, two-key 65, Kettle 60, level 55, regroup 50, knotty 45, scene 40, waymark 35,
station 30, tie-up and sworn 30, Path and Knack 50, first fish 25, a side errand 20, a galley page 15, untangle 20, camp 15, errand 10, cache 6, set-out 5, trader 4, Fray 25.

Voice: Dabble, the apprentice who spins the Yarn slightly wrong. Warm, precise about the wrong detail, never about who did more.

1. `run.untangle` one: "{by} settled a small something and has not stopped mentioning the knot."
2. `run.untangle` many: "{n} tangles, all of them settled. I have drawn the best one. It looks like a potato."
3. `run.regroup` one: "There was a sit-down. It was a very good sit-down, with a rock."
4. `gift.given` one: "{by} left something in a kitbag that was not {by}'s kitbag. On purpose, I am told."
5. `splice.first` one: "Two of you did one thing. I have checked, and it was one thing."
6. `waymark.left` one: "Somebody pinned a note to the map. I read it. Then I remembered I should not have."
7. `fray.held` one: "Fray held the other end and would like the word 'heroically' put somewhere in this sentence."
8. `line.tied` one: "An island is tied on again. It looks exactly the same, only less likely to leave."
9. `errand.back` one: "The errand came home damp and pleased, with its pockets full."
10. `fish.first` one: "{by} landed a {fish}. It was asked to sign the book, and did."
11. `galley.page` one: "{by} wrote a new page for the galley. There is flour on this one too."
12. `knack.picked` one: "The two of them have a new habit in common. I am told it is a good one."

### 6.4 Log lines (`logLine`)

One template per event kind and variant, about 40, at most 90 characters, rendered with the names passed in. They are the
text alternative to the playback, so each says who, what and how much.

1. "{src} loosens {dst} by {n}."
2. "{src} cashes in {mark}: {dst} loosens by {n}."
3. "{dst} is rattled by {n}. Cover took {m}."
4. "{dst} was there. Is now slightly to the left."
5. "{dst} has seen that one before. It only half works."
6. "A Knot slips. {n} to go."
7. "The last Knot goes. {dst} is off balance."
8. "{opener} opens, {finisher} finishes: {splice}."
9. "{dst} is Frazzled and sits down on something soft."
10. "{dst} settles."

### 6.5 Validation messages

Codes only; the words belong to the screens (`rpg-hero` for orders and builds).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**None are called here.** The kit exports the numbers and pure helpers others use:

| Number | Export | Used by |
|---|---|---|
| Party XP per node, together bonus, off-path half | `XP_REWARD`, `xpFor` | `rpg-save`, `rpg-quests`, `rpg-battle` |
| Loot per fight | `battleLoot`, then `Bundle.loot` | `rpg-battle` passes it, `rpg-save` rolls it |
| Unlocks to celebrate | `unlocksBetween` | `rpg-hub`, `rpg-hero` |

No table or function here can produce Shells or Pearls: `Drop` has no such kind. Splice discoveries, cash-ins by partner and
Knots untied can be counted from events (`splice`, `tether` with `why`, `knot`), so Odd Jobs and stats need nothing extra.

---

## 8. Juice and delight

The engine has no screen, but it decides whether the screen can be good.

**The first thirty seconds.** In a first untangling the opening state already holds the trick: two small things, one hero who
can leave a mark and one who can use it in the same round, whichever seat they sit in (4.9). The first exchange can end with
"cashes in Soaked", a number half as big again, and the first Tether pip lighting because one of you set it up for the other.

**What the event order guarantees**, so that playback can be staged without look-ahead:

- `round` opens each round; every `act` comes before its consequences; nothing from another action comes between them.
- Within one action: cash, then the hits it powers, then marks, Knots, riders. The `tether` pip comes straight after the event
  that earned it.
- `splice` precedes both halves' `act`s, so the two portraits can lock together first.
- `settle` and `frazzle` follow the hit that caused them at once. `stagger` follows the last `knot`. `end` is always last.
- A round with 2 heroes and 4 Loose Ends is at most about 60 events, 25 typically.

**Small kindnesses built into the rules:** hits never miss; a re-aimed action is never wasted; fuses, fleeing and loops are
announced a round ahead; long fights lean the pair's way; Fray never teaches a Rerun anything.

**After a month.** Variety comes from combinations: 21 Calling pairs, 36 Splices, two Paths each, 8 behaviors that
interfere with one another, conditions that change the order of a round, 30 Knacks and gear that bends rules instead of adding
numbers. Because effects are data, chapters add moves without engine work.

**Sound and haptics:** none here. `HitNote`, `tell` and `why` exist so `rpg-ui` can choose a different sound for a cashed hit, a
covered hit and the last Knot.

---

## 9. Accessibility and settings

- **`logLine` is a full text channel.** Every event kind has a sentence, so an untangling can be followed with a screen
  reader or with animation off. A test renders a line for every event of 200 fights and rejects empty ones and raw ids.
- **No meaning by color.** Marks, statuses and tells are ids with names; the engine never returns a color.
- **No time pressure.** No rule depends on how fast anybody plans. There is no clock in a battle.
- **`checkOdds` and `previewAction`** give exact numbers, so odds and outcomes can be shown as words, not only as bars.
- **Settings the engine reads:** `PartySnapshot.tuning` (gentler, standard, knottier; section 4.5). Gentler changes only the two
  percentages: never loot, XP, story, text or what is unlocked. The engine does not decide who may change it.
- Player-facing strings here (log, Yarn, built-in status names) follow the domain's vocabulary: settled, loosened, rattled,
  Frazzled. A lint test rejects the domain's list of avoided words and any pronoun for a hero.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-engine` is clean. The kit imports nothing outside its own folder; a test greps its sources for
   `Math.random`, `Date`, `Math.pow`, `**`, `Math.sin`, `Intl`, `localeCompare`, `performance` and `@/`.
2. Every golden vector in 4.1, the worked round in 4.6, the odds table in 4.4, the curve table in 4.5, the check in 4.4 and the
   stat example in 4.3 pass as written.
3. **Golden replays:** at least 12 recorded fights (every behavior, a Snarl in all phases, a Splice, a Rally, a reversed round, a
   regroup) replay to the same `stateHash` after every round. A mismatch names the fight, the first divergent round and the
   first differing path in the state.
4. **Twin run:** 2,000 random legal fights resolved twice, once with every input deep-frozen and once after a JSON round trip,
   give identical states and events.
5. **Invariants** under the same random plans: `0 <= hp <= maxHp`; Focus 0..3; Tether 0..5; integers only; no mark on a hero;
   at most one of each mark; every fight ends within `softCap + 10` rounds; the state is under 4 KB.
6. **Garbage in:** 2,000 rounds with random invalid actions, missing plans and deleted definitions never throw.
7. **Curve:** at every level 1 to 30 a plain Loose End needs between 6 and 9 hits to Frazzle an unmodified hero (the formulas
   give 6.8 to 8.3).
8. **Marks:** every mark is applied by exactly two Callings and cashed by two others; no Calling cashes its own; all 15 mixed
   pairs link in at least one direction; mirror pairs cash at 25 percent; one action never cashes two marks on one target.
9. **Knots:** for all 21 pairs, every loadout of 4 out of the fixture skills and every pattern, each Knot shown can be untied by
   the hero it names.
10. **Maps:** 1,000 seeds for each of the three rule sets in 11.3 give valid maps with no fallback, and the same seed gives the
    same map at every `chartLevel`.
11. **Loot:** results do not depend on the order of `heroes`; the tenth item under Rare in a row never happens; Twin halves always
    arrive as a pair; the breakdown and upgrade examples in 4.18 match.
12. **Orders:** `evalOrders` is the only evaluator (Loose Ends and heroes share it); each condition and target rule has a test
    from both sides; every order the validator accepts is either used or skipped, never an error.
13. **Fray:** `echoAction` always returns an action that `isLegal` accepts; it finishes an opened Splice; it never opens one; it does
    not Guard twice in a row by stance. A solo fight with Fray at level 8 against `fx-old-grudge` settles in at least 80 percent
    of 300 seeds.
14. **Preview equals result:** for 1,000 random single actions with nothing else happening, the real hit lies within `min..max`,
    and marks, steadies, unties, Focus and Tether match exactly.
15. **`resolveVolley` equals a loop** over `resolveRound` for 500 random three-round plans.
16. Row 0 of `foeIntents` matches what the Loose Ends then do in 1,000 random rounds (redirects, decoys and sit-downs aside).
17. **Two-phone scenario** (unit test with two isolated drivers and one shared document standing in for `rpg-save`; there are no
    screens to play): A and B each build an index from the same packs. Both read the state, see equal intents and legal actions,
    and write a sealed action. Both resolve; one write wins; both now hold the winner's state, and the hashes the two computed
    are equal. B goes offline: A plays two rounds with Fray from B's Standing Orders. B returns, replays the stored events of the
    last round and reaches the stored state's Poise, Tangle, marks, Knots and Tether. They finish with a Splice; both see the same
    `end`.
18. `recap` over 50 mixed entries returns at most 3 lines, the same on every call, and no line contains a raw id, an unfilled
    `{key}` or a word about time passing.
19. `fixtures` type-checks as real content and is enough to run every example in 3.13.
20. A round resolves in under 2 ms and a map generates in under 5 ms on the development machine (printed, not asserted).

---

## 11. Build notes

### 11.1 Size and files

About 2,600 lines of code and 1,300 of tests and recordings. L: one engineer, one focused session, because there is no UI, no
sync and no waiting on siblings.

| File | Contents | Lines |
|---|---|---|
| `types.ts` | every type in section 3 | 420 |
| `constants.ts` | tables of 3.1 | 130 |
| `rng.ts` | 4.1 | 60 |
| `progress.ts` | XP, unlocks, `deriveStats`, mods, `validateBuild` | 230 |
| `checks.ts` | 4.4 | 70 |
| `content.ts` | `buildIndex` | 130 |
| `battle/start.ts`, `battle/state.ts` | 4.5; copy, find, clamp, hash, canonical JSON | 220 |
| `battle/legal.ts` | options, `isLegal`, re-aiming, speeds | 200 |
| `battle/effects.ts` | the 16-op executor, hit pipeline, marks, Knots | 380 |
| `battle/orders.ts` | evaluator, targets, selectors, stances, `echoAction`, validation, `describeOrder` | 280 |
| `battle/foes.ts` | behaviors, signatures, intents, wind-ups, phases | 260 |
| `battle/round.ts` | the round, round end, volley, withdraw | 240 |
| `battle/preview.ts`, `battle/log.ts` | 3.7 | 190 |
| `loot.ts` | tables, items, costs, bundles | 230 |
| `maps.ts` | generator, validator, fallback | 270 |
| `timed.ts`, `yarn.ts` | 4.20, 4.21 with templates | 190 |
| `fixtures.ts` | 6.1 | 380 |
| `index.ts`, `README.md` | exports; how to add a skill, a behavior, a rule | — |

**Order of work.** (1) `types.ts`, `constants.ts`, `rng.ts`, `content.ts` and `fixtures.ts`, published within the first hour so
other modules compile. (2) Progress, checks, loot, maps, timed, yarn: independent and quick. (3) The battle: start, legal,
effects, round, then foes, orders, preview, log. (4) Recordings last, once the rules stop moving.

`previewAction` must not re-implement rules: it runs the real executor on a copy with only that action, once with variance fixed at
90 and once at 110. The same trick serves `foeIntents`.

### 11.2 Tests

One file per source file, plus: `golden.test.ts` with `golden/*.json` (`{ seedKey, encId, party, plans, hashes }`, rewritten only
with `RPG_GOLDEN_WRITE=1`, and only together with a bump of `ENGINE_V`), `twin.test.ts`, `fuzz.test.ts`, `curve.test.ts`,
`marks.test.ts`, `maps.test.ts`, `phones.test.ts` (checklist 17). Random plans come from the kit's own `stream`, so a failure
prints a seed that reproduces it.

### 11.3 What was checked while writing this

A throwaway prototype, not the kit, was used to compute the numbers printed here: the random vectors, the curve, the odds, the
worked round, the pity shares and the map algorithm.

- **Maps.** The algorithm in 4.19, steps 1 to 4, ran 5,000 seeds for seven rule sets drawn from the three packs, with and without
  a pinned row 1: no fallback in 70,000 maps, 7 attempts at most, and 70 to 93 percent right on the first, depending on the rules. (The
  prototype named its streams more simply, so its maps are not golden values.) The three rule sets for
  the acceptance test: `untangle 56, scene 20, cache 16, trader 8` with at least 2 caches; `50, 28, 10, 12` with exactly 2
  nodes a row and at least 3 scenes; `54, 20, 10, 16` with 3 nodes on early rows, 1 to 2 traders; all three with
  `noRepeat: ['scene', 'cache', 'trader']`. Step 5 was not simulated.
- **Pacing.** A simplified fight: the hit formula, Focus, marks, mirror rule, Tether, Splices, Knots and Rally as here, but
  stand-in skills and gear, a Snarl rhythm of its own, and no statuses, behaviors, redirects or cover. All 21 pairs, 630 fights per
  cell, played by the corrected policy of risk 1. Median rounds at standard tuning, levels 4 to 30: two plain 3; bruiser and slippery 3
  to 4; three plain 5; knotty and plain 5; knotty, bruiser and slippery 6 to 8; a Snarl alone 10 to 13; a Snarl with a helper 12 to 15.
  Every one of those fights settled. Tuning hardly moves small fights and moves Snarls by up to five rounds either way.
  These are indications, not proof: the real evidence is `rpg-content`'s balance gate on the finished engine. Solo play with
  Fray, the behaviors and conditions were not simulated, so the 80 percent in checklist 13 is a target.

### 11.4 v1 and later

**v1:** everything in sections 3 and 4.

**Later, with the types already reserved:**

- `SnarlDef.twist`: `keep-use` (Knots owned by a job that swaps each wind-up), `even` (a lead of two re-ties one) and `seen-it` (a
  shared memory of three moves). v1 ignores `twist` and plays the ordinary Knots, so a pack's fallback is what players meet.
  `HitNote` gains `seen-it` with it; the preview warning of that name is never emitted before.
- Far Lines map biases (`nodeBias`, `guarantee`, `familyBias`) as `ConditionRule`s read by the generator.
- Fork-and-reunite maps, a ninth behavior, more knottier rules, the `capstone` unlock.
- Per-expedition uses for `spliceCost` (v1 counts uses per untangling, which is kinder than the text of the Bell and Clapper Twin).

### 11.5 Risks

1. **The gate policy can fail good content.** In the pacing prototype, a pair that sets up on the *most* tangled target and
   Guards on every round under 35 percent Poise, as `rpg-content` 4.12 first said, settled only 64 to 81 percent of fights against
   three plain Loose Ends at levels 1 to 16, and 3 to 24 percent against a Snarl with a helper. Aiming set-ups at the *least*
   tangled one took three plain to 99 percent or better by itself. Snarls also needed the second change: never protecting two
   rounds running, and from level 3 using a small steady instead of Guard. The stances in 4.16 do all of this. The policy in
   `rpg-content` 4.12 now says the same; tune no numbers against an older reading of it.
2. **Marks may matter too little.** With marks switched off, the same prototype's medians moved by two rounds at most, often not at
   all, and now and then the other way. Content's `curveGate` asks for at least one round in the knotty mix, which the prototype
   met at some levels only. If the real gate agrees, raise the power of cashing skills in content first; `cashPct` is shared
   vocabulary ("half as much again") and is the last thing to move.
3. **Snarls with a helper run long and can be harsh early.** Medians reach 15 at level 4 and 18 at level 1, against a band of 9
   to 12, and at level 1 only 91 percent settled. On knottier tuning they settled 8 percent at level 1, 70 at level 4 and 87 at
   level 8, and a lone Snarl 53 percent at level 1. Levers, in order: no helper before level 8, the helper's archetype,
   `scale.tanglePct`, wind-up power. Not the shared formulas.
4. **Type drift.** Six specs were written before this one was complete. Section 3.16 is the reconciliation; `types.ts` is
   authoritative from the moment it lands, and siblings adapt in the one file each has set aside for it.
5. **Scope creep in `effects.ts`.** New ideas become data (a status, a condition, a move) or wait. A 17th op is a version bump.
6. **Accidental nondeterminism:** object key order, `sort` without a full tie-break, a `Set` iterated in rules code. The twin run
   catches the first two; review catches the third.

### 11.6 Changes

Made after this file was first readable. All are additions except the first.

1. `POWER_BUDGET` fields are `single`, `marked`, `cash`, `all` (they were `single`, `all`, `cashSingle`, `cashAll`, whose names did not
   match the numbers; the numbers are the same and are `rpg-content` 4.3's columns). The cost-0 row has only `single: 100`.
2. `Mod`: `onCash` gains `perUntangling?` and `partnerMark?`; `checkPlus` gains `withPaw?`; `checkBonus` gains an optional third
   argument `pawLent`.
3. `OddJobDef.goal` gains `{ k: 'fish' }`.
4. `CacheDef`, `ChapterPack.caches` and the content kind `cache` (the Shallows pack's shape).
5. `YARN_KINDS` gains `errand`, `fish.first`, `galley.page`, `path.taken`, `knack.picked`.
6. `OddJobDef.goal` gains `{ k: 'cook' }`; `ChapterDef` gains `unsaid?` and `finale?`; `YARN_KINDS` gains `run.trader` and `run.cache`.
7. `validateOrders` accepts the five `auto:` selectors. `trait-total` counts from 4. A mimic goes by the state before the round (`ENGINE_V` 2).
