# `rpg-engine` — Rules Engine

| | |
|---|---|
| Kind | kit (`src/kits/rpg-engine/`, public entry `index.ts`) |
| Size / priority | L · priority 1 · build wave 0 |
| Depends on | nothing. No React, no `@/core/*`, no other kit, no content imports, no installed packages |
| Used by | every other `rpg-*` module |
| Reads first | `docs/BRIEF.md`, `docs/specs/rpg/_overview.md` (sections 2.3, 2.4, 4.2, 5.1) |

All numbers that the overview's section 2.4 lists are owned here. Other modules read them from this kit's
exports and never restate them.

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
| Opening an untangling | Either phone creates the run. The first write wins by compare-and-set; the other phone reads it. | same | `startBattle` (once, by the phone that creates the run) |
| Planning a round | Sees the same state, the same telegraphed Loose End intents, their own legal actions and previews. | same, for their own hero | `foeIntents`, `legalActions`, `previewAction` (local, read-only, on both phones) |
| Sealing | Writes a courtesy-sealed plan document. Sees only that B has sealed, plus B's Signal. | same | none |
| Resolving | Whichever phone first sees both seals locked computes the round and writes the run document with compare-and-set. The losing phone discards its result and renders the stored one. | same | `resolveRound` or `resolveVolley`, then `stateHash` |
| Watching | Plays `lastEvents` from the run document, in order. | same, whenever it next opens the run | none (events are data) |
| Partner away | Seals a plan, taps "continue with Fray". The present phone computes the absent hero's action from the absent partner's Standing Orders and resolves at once. | Later reads the stored events and sees which of their own rules fired. | `echoAction`, `resolveRound` |

Rules that make this safe:

- **Same inputs, same outputs.** Every function is pure and total. Both phones calling `foeIntents`,
  `legalActions` and `previewAction` on the same stored state get identical answers, so the plan each partner
  seals was made against the same picture.
- **Only one result is ever stored.** Determinism is a test and replay tool. If two app versions would compute
  different rounds, the compare-and-set winner's result is the truth and the other phone just plays it.
  `RunDoc.battle.engineV` records which rules resolved the fight.
- **No hidden information.** The seed is shared and nothing in the engine may be used to hide facts from one
  partner. Courtesy seals are a UI promise kept by `rpg-save`, not a secret.
- **Events are the only thing the UI plays.** A phone that was offline replays the stored event list and ends
  in the same place as the phone that resolved it.

### 2.2 The three tempos, as the engine sees them

| Tempo | Plans per exchange | Engine entry point | Absent hero |
|---|---|---|---|
| Live | one action per hero | `resolveRound` | not applicable |
| Relay | up to three actions per hero | `resolveVolley` (stops early at a moment worth re-planning, section 4.17) | not applicable |
| Echo | one action from the present hero | `echoAction` for the absent hero, then `resolveRound` | run by their own Standing Orders, at full stats |

A fight may change tempo between rounds; the state has no tempo field. Fray can finish a Splice the present
partner opens, never opens one, and can be handed a Banked Assist (`Action.assistOf`).

### 2.3 Partner offline or away

- Everything in the engine works with no connection: all calls are local and synchronous.
- A solo player can plan, preview, resolve with Fray, roll checks with a paw lent "by Fray" (the caller decides
  whether a Paw is spent), open caches and claim errands. Writes queue in the SDK's offline cache; the engine
  is unaffected.
- If both phones resolved the same round while one was offline, the compare-and-set loser re-reads. Because
  the engine is deterministic the two results are normally identical; `rpg-save` compares `stateHash` in dev
  builds and logs a determinism warning on mismatch.
- Nothing in the engine reads a clock. Timed tasks take server time as an integer argument, and no function
  returns or formats how long anyone has been away.

---

## 3. Public API

Everything below is exported from `src/kits/rpg-engine/index.ts`. Consumers import `@/kits/rpg-engine` only.
Every name in the overview's section 5.1 sketch is kept with the same argument order. Section 3.15 lists the
additions this spec makes (all optional fields, optional trailing arguments or new exports).

### 3.1 Constants

```ts
export const ENGINE_V = 1;                 // bump when a rule change alters any golden replay
export const GEN_V = 1;                    // expedition generator version, stored in ExpeditionMap.genV
export const ITEM_V = 1;
export const LEVEL_CAP = 30;
export const XP_TABLE: readonly number[];  // XP_TABLE[L-1] = xpToNext(L) for L = 1..29
export const XP_TOTAL = 8253;
export const FOCUS_MAX = 3;
export const TETHER_MAX = 5;
export const SPLICE_COST = 3;
export const MARKS: readonly MarkId[];     // ['soaked','warmed','snagged','dizzy','listening','lit'] — this order is rule-bearing
export const TRAITS: readonly TraitId[];   // ['brawn','finesse','wits','heart']
export const SLOTS: readonly Slot[];       // ['tool','garb','charm','memento']
export const SIGNALS: readonly Signal[];
export const STANCES: readonly StandingOrders['stance'][];
export const ARCHETYPE: Record<LooseEndDef['archetype'] | 'snarl', { tanglePct: number; powerPct: number }>;
export const TUNING: Record<Tuning, { foePowerPct: number; tanglePct: number; extraKnots: 0 | 1 }>;
export const XP_REWARD: { untangle: 10; knotty: 20; scene: 8; camp: 5; snarl: 60; tieup: 8; trader: 0; cache: 0;
  firstSplice: 5; oddJob: 5; togetherPct: 125; offPathAfter: 6; offPathPct: 50 };
export const UNLOCKS: readonly Unlock[];   // the whole schedule, levels 1..30
export const POWER_BUDGET: Record<0 | 1 | 2 | 3, { single: number; all: number }>;   // content guidance, section 6.2
export const BUILTIN_STATUSES: readonly StatusDef[];
export const BUILTIN_FOE_MOVES: readonly FoeMoveDef[];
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
export interface HeroPerks {               // small declarative battle hooks from item traits, Knacks and conditions
  startFocus?: number;                     // added to the starting Focus of 1 (still capped at 3)
  startCoverPct?: number;                  // cover at battle start, percent of max Poise
  markTurns?: Partial<Record<MarkId, number>>;   // marks this hero applies last this many extra rounds
  cashBonusPct?: number;                   // added to every cash-in bonus
  rallyPct?: number;                       // added to the 30 percent a Rally restores when this hero rallies
  guardFocus?: number;                     // extra Focus from Guard
  steadyPct?: number;                      // percent added to Poise this hero restores
  firstHitPct?: number;                    // percent added to this hero's first hit of a battle
}
export interface HeroStats { maxPoise: number; power: number; ward: number; traits: Record<TraitId, number>;
  perks?: HeroPerks }
export function deriveStats(h: HeroBuild, level: number, gear: ItemInstance[], knacks: Id[], c: ContentIndex,
  partnerGear?: ItemInstance[]): HeroStats;
export function validateBuild(h: HeroBuild, level: number, c: ContentIndex): string[];   // problem codes, [] = fine
```

### 3.5 Checks

```ts
export type CheckBand = 'setback' | 'mixed' | 'clean' | 'flourish';
export function rollCheck(i: { seed: string; key: string; trait: number; difficulty: 0 | 1 | 2 | 3;
  pawLent: boolean; gritSpent: 0 | 1 }): { dice: number[]; kept: [number, number]; total: number; band: CheckBand;
  modifier: number; gritGain: 0 | 1 };
export function checkOdds(modifier: number, pawLent: boolean): Record<CheckBand, number>;   // integer percent, sums to 100
export function bandOf(total: number): CheckBand;
```

### 3.6 Rules shared by Standing Orders and Loose End behaviour

```ts
export type Signal = 'setting-up' | 'cover-me' | 'going-big' | 'your-call' | 'untying' | 'saving-up';
export type Cond =
  | { k: 'always' } | { k: 'selfPoiseBelow'; pct: number } | { k: 'partnerPoiseBelow'; pct: number }
  | { k: 'partnerFrazzled' } | { k: 'foeHasMark'; mark: MarkId } | { k: 'foeCountAtLeast'; n: number }
  | { k: 'focusAtLeast'; n: number } | { k: 'tetherAtLeast'; n: number } | { k: 'knotsShowing' }
  | { k: 'partnerSignal'; signal: Signal };
export type TargetRule = 'mostTangled' | 'leastTangled' | 'threatening' | 'markedForMe' | 'self' | 'partner' | 'sameAsPartner';
export type AutoUse = 'auto:cash' | 'auto:setup' | 'auto:protect' | 'auto:untie' | 'auto:big';
export interface Order { when: Cond; use: Id /* a skill id, 'basic', 'guard', 'rally', or an AutoUse */; target: TargetRule }
export interface StandingOrders { stance: 'bold' | 'steady' | 'careful'; rules: Order[] }
export interface RuleCtx { partnerAction?: Action; partnerSignal?: Signal }

export function validateOrders(o: StandingOrders, hero: HeroBuild, maxRules: number, c: ContentIndex): string[];
export function evalCond(s: BattleState, uid: string, cond: Cond, ctx?: RuleCtx): boolean;
export function evalOrders(s: BattleState, uid: string, rules: readonly Order[], c: ContentIndex, seedKey: string,
  ctx?: RuleCtx): { action: Action; ruleIndex: number } | null;          // the one evaluator: heroes and Loose Ends
export function stanceRules(stance: StandingOrders['stance']): readonly Order[];
export function describeOrder(o: Order, c: ContentIndex, names?: { partner?: string }): string;
// describeOrder example: "When my partner's Poise is under 40%: Hear It Out on whatever is winding up"
```

### 3.7 Battle

```ts
export interface Action {
  use: Id;                                 // 'basic' | 'guard' | 'rally' | 'splice' | an equipped skill id
  targets: string[];                       // unit uids; [] where the skill's target kind fills them in
  splice?: 'open' | 'finish';              // only with use: 'splice'
  assistOf?: MemberId;                     // this action is paid for by that member's Banked Assist token
  orElse?: { use: Id; targets: string[] }; // used when the first choice cannot happen (for example a Splice half with no partner half)
}
export interface Unit {
  uid: string; side: 'hero' | 'foe'; defId: Id; level: number;
  hp: number; maxHp: number; cover: number; focus: number;
  marks: { id: MarkId; turns: number; by: string }[];
  statuses: { id: Id; turns: number; stacks: number; by: string }[];
  frazzled?: boolean; settled?: boolean;
  // additions to the sketch (section 3.15):
  kind: 'hero' | 'looseEnd' | 'snarl';
  power: number; ward: number;             // snapshotted at startBattle; a fight in progress never changes shape
  memberId?: MemberId; calling?: CallingId; skillIds?: Id[]; perks?: HeroPerks;     // heroes only
  mem?: { lastUse?: Id; lastTargets?: string[]; echoUse?: Id; echoBy?: string; seen?: Id[]; struck?: boolean };
}
export interface Knot { id: string; need: MarkId | 'any'; by?: 'a' | 'b' | 'either'; untied: boolean }
export interface BattleState {
  round: number;                           // the round about to be planned; starts at 1
  units: Unit[];                           // heroes first (sorted by uid), then the Snarl, then Loose Ends in definition order
  tether: number; knots: Knot[]; windUp?: { foe: string; lands: number; effectId: Id };
  weather?: Id; flags: string[]; outcome?: 'settled' | 'regroup' | 'withdrew';
  // additions to the sketch (section 3.15):
  encId: Id; tuning: Tuning; softCap: number;
  phase?: number; nextWindAt?: number; weatherTurns?: number;
  held?: { uid: string; action: Action; from: number }[];
}
export type BattleEvent =
  | { t: 'act'; uid: string; use: Id; speed: Speed; byRule?: number; was?: Id; held?: boolean; assist?: boolean }
  | { t: 'hit'; src: string; dst: string; amount: number; cashed?: MarkId; covered?: number; redirected?: boolean; note?: HitNote }
  | { t: 'steady'; src: string; dst: string; amount: number }
  | { t: 'mark'; dst: string; id: MarkId; op: 'add' | 'cash' | 'fade' }
  | { t: 'status'; dst: string; id: Id; op: 'add' | 'tick' | 'end' }      // dst 'field' for weather
  | { t: 'tether'; delta: number; why: 'cash' | 'untie' | 'insync' | 'skill' | 'spent' }
  | { t: 'knot'; id: string; op: 'show' | 'untie' } | { t: 'stagger'; uid: string }
  | { t: 'splice'; opener: string; finisher: string; openId: Id; finishId: Id }
  | { t: 'frazzle'; uid: string } | { t: 'rally'; uid: string } | { t: 'settle'; uid: string }
  | { t: 'say'; uid: string; lineId: Id } | { t: 'end'; outcome: BattleState['outcome'] };
export type HitNote = 'guarded' | 'misted' | 'slipped' | 'seen-it' | 'no-grip' | 'staggered';

export interface PartySnapshot { level: number; heroes: { build: HeroBuild; stats: HeroStats; uid: string }[];
  tether: number; tuning: Tuning; buffs: Id[] /* ConditionDef ids */ }
export interface FoeIntent { uid: string; use: Id; name: string; speed: Speed; targets: string[];
  tell: 'light' | 'heavy' | 'windup' | 'support' | 'trick' | 'none';
  amount?: [number, number];              // predicted per-target hit before Guard, at 90 and 110 percent
  firm: boolean; ruleIndex: number | null }
export interface ActionOption { use: Id; name: string; cost: number; speed: Speed; splice?: 'open' | 'finish';
  targetKind: SkillDef['target']; targetChoices: string[][];              // each entry is one legal `targets` value
  disabled?: 'focus' | 'tether' | 'no-target' | 'frazzled' | 'partner-down' }
export interface ActionPreview { use: Id; speed: Speed; cost: number; focusAfter: number;
  hits: { uid: string; min: number; max: number; cashes?: MarkId; cashReady: boolean; settles: 'no' | 'maybe' | 'yes'; note?: HitNote }[];
  steadies: { uid: string; amount: number }[]; marks: { uid: string; id: MarkId; turns: number }[];
  unties: number; tetherDelta: number; warnings: ('looped-extra' | 'will-be-put-off' | 'no-grip' | 'not-cornered' | 'seen-it')[] }

export function startBattle(def: EncounterDef, party: PartySnapshot, c: ContentIndex, seedKey: string,
  o?: { level?: number }): BattleState;
export function foeIntents(s: BattleState, c: ContentIndex, seedKey: string, rounds: 1 | 2 | 3): FoeIntent[][];
export function legalActions(s: BattleState, heroUid: string, c: ContentIndex): ActionOption[];
export function previewAction(s: BattleState, heroUid: string, a: Action, c: ContentIndex): ActionPreview;
export function resolveRound(s: BattleState, plans: Record<string /* hero uid */, Action>,
  c: ContentIndex, seedKey: string): { state: BattleState; events: BattleEvent[] };
export function resolveVolley(s: BattleState, plans: Record<string, Action[]>, c: ContentIndex, seedKey: string):
  { state: BattleState; events: BattleEvent[]; rounds: number; stop: 'planned-out' | 'outcome' | 'knots' | 'frazzled' };
export function echoAction(s: BattleState, heroUid: string, o: StandingOrders, c: ContentIndex, seedKey: string,
  ctx?: RuleCtx): { action: Action; ruleIndex: number | null; why: 'rule' | 'stance' | 'splice' };
export function spliceOf(opener: CallingId, finisher: CallingId, c: ContentIndex):
  { open: SpliceHalfDef; finish: SpliceHalfDef; name: string };
export function withdraw(s: BattleState): { state: BattleState; events: BattleEvent[] };
export function stateHash(s: BattleState): string;                       // 8 lower-case hex digits
export function logLine(e: BattleEvent, s: BattleState, c: ContentIndex, names: Record<string, string>): string;
export function battleRewards(i: { def: EncounterDef; kind: 'untangle' | 'knotty' | 'snarl'; state: BattleState;
  heroes: HeroBuild[]; level: number; chapterId: Id; pity: Record<string, number>; seed: string; key: string;
  together: boolean; offPathRunsToday?: number }, c: ContentIndex): { bundle: Bundle; pity: Record<string, number> };
```

### 3.8 Loot

```ts
export interface ItemInstance { v: number; uid: string; baseId: Id; ilvl: number; rarity: Rarity; plus: 0 | 1 | 2 | 3 | 4 | 5;
  stat: { id: StatId; value: number /* percent points, materialised */ }; traitId?: Id; twinOf?: string;
  ownerId: MemberId; foundBy: MemberId; foundAt: number; giftedBy?: MemberId; note?: string; craftedBy?: MemberId[] }
export interface ItemRoll { baseId: Id; ilvl: number; rarity: Rarity; stat: { id: StatId; value: number }; traitId?: Id }
export type Drop = { k: 'item'; roll: ItemRoll; twinKey?: string } | { k: 'material'; id: Id; n: number };
export interface Bundle {
  xp?: number; mats?: Record<Id, number>; drops?: Record<MemberId, Drop[]>;
  flags?: { chapterId: Id; flag: string; n?: number }[]; codex?: { kind: string; id: Id }[];
  yarn?: Omit<YarnEntry, 'id' | 'at'>[]; supplies?: Record<Id, number>; conditions?: Id[];
}
export function rollLoot(i: { tableId: Id; level: number; heroes: HeroBuild[]; pity: Record<string, number>;
  seed: string; key: string; ilvlBonus?: 0 | 1 | 2 }, c: ContentIndex): { drops: Record<MemberId, Drop[]>; pity: Record<string, number> };
export function mintItem(roll: ItemRoll, m: { uid: string; ownerId: MemberId; foundBy: MemberId; foundAt: number;
  twinOf?: string }): ItemInstance;
export function itemStatPct(item: ItemInstance): number;                 // the stat line after its +1..+5 upgrades
export function mergeBundles(a: Bundle, b: Bundle): Bundle;
```

### 3.9 Expedition maps

```ts
export interface MapNode { id: string; row: number; lane: 0 | 1 | 2; kind: NodeKind; defId?: Id; next: string[]; tags?: string[] }
export interface ExpeditionMap { genV: number; nodes: MapNode[]; start: string[]; finale: string; fallback?: true }
export interface RegionRules {
  weights: { untangle: number; scene: number; knotty: number; cache: number; trader: number };
  pools: { untangle: Id[]; knotty: Id[]; scene: Id[]; cache: Id[]; trader: Id[]; camp: Id[] };   // encounter, scene, loot table, trader and camp ids
  trailhead: Id;                                                         // scene id for row 0
  finale: { kind: NodeKind; defId: Id };
  fixed?: { row: number; kind: NodeKind; defId: Id }[];                  // story beats every route must pass
}
export function generateExpedition(i: { seed: string; chapterId: Id; index: number; kind: 'story' | 'far' | 'short';
  rules: RegionRules; chartLevel: number }, c: ContentIndex): ExpeditionMap;
export function validateMap(m: ExpeditionMap): string[];                 // problem codes, [] = valid
export function revealedRows(atRow: number, chartLevel: number): number; // highest row whose node kinds are shown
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
export function recap(entries: YarnEntry[], since: number, forMember: MemberId,
  o?: { include?: 'away' | 'all'; max?: number; templates?: Record<Id, { one: string[]; many?: string[] }> }):
  { lines: string[]; highlights: YarnEntry[] };
export function yarnLine(e: YarnEntry, templates?: Record<Id, { one: string[]; many?: string[] }>): string;
```

### 3.12 Content types

The engine imports no content. Everything arrives through `ContentIndex`. All definitions are plain JSON.

```ts
// ---- the Effect DSL: 16 ops, FROZEN for v1 ------------------------------------------------
export type Effect =
  | { op: 'hit'; power: number; hits?: number }            // lowers Tangle (from heroes) or Poise (from Loose Ends)
  | { op: 'steady'; power: number; to?: 'self' | 'partner' }
  | { op: 'cover'; power: number; turns: number; to?: 'self' | 'partner' }
  | { op: 'mark'; mark: MarkId; turns: number }
  | { op: 'cash'; mark: MarkId; bonusPct: number; then?: Effect[] }
  | { op: 'status'; id: Id; turns: number; to?: 'self' | 'partner' }
  | { op: 'cleanse'; tag: string }                         // 'marks' | 'bothers' | 'all' | a StatusDef tag
  | { op: 'focus'; amount: number; to?: 'self' | 'partner' }
  | { op: 'tether'; amount: number }
  | { op: 'untie'; n: number }
  | { op: 'redirect' } | { op: 'decoy' } | { op: 'delay'; rounds: 1 }
  | { op: 'rally'; pct: number }                           // 15th op: stands a Frazzled hero up
  | { op: 'weather'; id: Id; turns: number }               // 16th op: sets the encounter's weather
  | { op: 'if'; cond: Cond; then: Effect[]; else?: Effect[] };
export type Behavior =
  | 'repeat-lock' | 'flees-unless-cornered' | 'mimic' | 'weather' | 'cling' | 'dawdle' | 'adapts' | 'fuse';

export interface SkillDef { id: Id; name: string; desc: string; icon: Id; calling: CallingId; unlock: number; path?: Id;
  cost: 0 | 1 | 2 | 3; speed: Speed; target: 'foe' | 'allFoes' | 'partner' | 'self' | 'party'; effects: Effect[]; lineIds?: Id[] }
export interface FoeMoveDef { id: Id; name: string; cost: 0 | 1 | 2 | 3; speed: Speed;
  target: 'hero' | 'allHeroes' | 'self' | 'allies'; tell: 'light' | 'heavy' | 'support' | 'trick'; effects: Effect[]; lineIds?: Id[] }
export interface StatusDef { id: Id; name: string; desc: string; kind: 'boon' | 'bother'; tags: string[]; maxStacks: number;
  mods?: { hitPct?: number; takenPct?: number; wardPct?: number; speedShift?: 1 };
  consumeOnHit?: boolean; tick?: Effect[] }                // tick runs on the bearer at the end of each round
export interface WeatherDef { id: Id; name: string; desc: string; markTurns?: Partial<Record<MarkId, number>>;
  heroHitPct?: number; foeHitPct?: number }
export interface SpliceHalfDef { id: Id; calling: CallingId; half: 'open' | 'finish'; nameFragment: string;
  effects: Effect[]; target?: 'foe' | 'allFoes' | 'party' /* default 'foe' */ }
export interface CallingDef { id: CallingId; name: string; desc: string; art: Id;
  statPct: { poise: number; power: number; ward: number };              // 100 = baseline
  applies: [MarkId, MarkId]; cashes: [MarkId, MarkId];
  basic: { name: string; effects: Effect[] };                           // cost 0, Steady, one foe
  starterSkillIds: [Id, Id, Id]; paths: { id: Id; name: string; desc: string }[] }
export interface FamilyDef { id: Id; name: string; behavior: Behavior; shape: Id; becomes: string }
export interface LooseEndDef { id: Id; name: string; family: Id; tier: 1 | 2 | 3 | 4;
  archetype: 'plain' | 'bruiser' | 'slippery' | 'knotty';
  behaviors: Behavior[]; ai: Order[]; becomes: Id; lootTableId: Id; art: Id;
  params?: { fuse?: number; weathers?: Id[] } }
export interface KnotPattern { count: 2 | 3 | 4; rounds: 2 | 3; every: number; effectId: Id; firstAt?: number }
export interface PullDef { id: Id; prompt: string; ends: [string, string]; beats: number }
export interface SnarlDef { id: Id; name: string; chapterId: Id;
  phases: { belowPct: number; ai: Order[]; knots: KnotPattern; sayLineId?: Id }[];   // belowPct descending, first is 100
  center: Id; pull: PullDef; art: Id }
export interface EncounterDef { id: Id; level: number; foes: Id[]; snarl?: Id; lootTableId?: Id;
  band: { settledPct: [number, number]; rounds: [number, number] } }

// ---- items, loot, crafting ----------------------------------------------------------------
export interface ItemBaseDef { id: Id; name: string; desc: string; slot: Slot; minIlvl: number; weight: number;
  tags: string[]; callings?: CallingId[]; art: Id;
  stat: { id: StatId; min: number; max: number; perIlvl: number };      // percent points; perIlvl is per 100 item levels
  twin?: { pairId: Id; half: 'a' | 'b'; traitId: Id }; storied?: { traitId: Id };
  deprecated?: boolean; replacedBy?: Id }
export interface ItemTraitDef { id: Id; name: string; desc: string; slots: Slot[]; minIlvl: number; weight: number;
  mods?: Partial<Record<StatId, number>>; perks?: HeroPerks }
export interface KnackDef { id: Id; name: string; desc: string; pair?: [CallingId, CallingId];
  mods?: Partial<Record<StatId, number>>; perks?: HeroPerks }
export interface ConditionDef { id: Id; name: string; desc: string; kind: 'buff' | 'far-line';
  mods?: Partial<Record<StatId, number>>; perks?: HeroPerks; foePct?: { tangle?: number; power?: number }; weather?: Id }
export interface MaterialDef { id: Id; name: string; desc: string; icon: Id }
export type DropSpec = { k: 'nothing' } | { k: 'item'; tag?: string; slot?: Slot } | { k: 'material'; id: Id; min: number; max: number }
  | { k: 'twin'; pairId: Id; fallbackTag: string } | { k: 'table'; id: Id };
export interface LootTableDef { id: Id; rolls: number; entries: { weight: number; drop: DropSpec }[] }
export interface RecipeDef { id: Id; name: string; station: 'workbench' | 'galley'; stationLevel: number;
  makes: { baseId: Id; rarity: Rarity } | { supply: Id; n: number }; cost: Record<Id, number>; shells?: number;
  twoKey?: { a: Record<Id, number>; b: Record<Id, number> } }
export interface ErrandDef { id: Id; name: string; desc: string;
  tiers: { hours: 2 | 4 | 8; yields: { materialId: Id; min: number; max: number }[]; xp?: number }[]; docketLines: string[] }

// ---- story --------------------------------------------------------------------------------
export type FlagCond = { flag: string; op: 'set' | 'unset' | 'gte' | 'lt'; n?: number };
export interface Option { id: Id; label: string; tag?: string; to?: Id /* section id */; if?: FlagCond[];
  needs?: { calling?: CallingId; trait?: TraitId; atLeast?: number; origin?: Id };
  set?: { flag: string; n?: number }[]; give?: Bundle }
export type Beat =
  | { k: 'line'; who: Id; text: string; if?: FlagCond[] }
  | { k: 'banter'; setId: Id }
  | { k: 'choice'; lead: 'alternate' | 'either'; options: Option[] }
  | { k: 'crossroads'; options: Option[]; together: boolean }
  | { k: 'check'; trait: TraitId; difficulty: 0 | 1 | 2 | 3; setback: Id; mixed: Id; clean: Id; flourish?: Id; sealed?: boolean }
  | { k: 'spotlight'; trait: TraitId; atLeast: number; text: string }
  | { k: 'pull'; pullId: Id } | { k: 'toast' } | { k: 'name'; what: 'star' | 'legend' | 'guest-room' }
  | { k: 'pick'; listId: Id } | { k: 'unsaid' } | { k: 'give'; bundle: Bundle } | { k: 'goto'; to: Id };
export interface SceneDef { id: Id; title: string; regionId: Id; kind: 'scene' | 'crossroads' | 'tieup' | 'trailhead';
  together?: boolean; sections: { id: Id; beats: Beat[] }[] }            // first section starts; `goto`, Option.to and check
                                                                         // results name a section; running off a section ends the scene
export interface CampDef { id: Id; regionId: Id; intro: string; actionIds: Id[]; banterSetId?: Id; sceneId?: Id }
export interface CampActionDef { id: Id; name: string; desc: string; trait?: TraitId; give?: Bundle;
  combos: { with: Id; name: string; give: Bundle }[] }
export interface BanterSetDef { id: Id; lines: { temperaments?: [Id, Id] | [Id]; a: string; b?: string }[] }
export interface KettlePromptDef { id: Id; depth: 'sparks' | 'embers' | 'deep-coals'; text: string; tags?: string[] }
export interface OddJobDef { id: Id; title: string; text: string; pair?: boolean; give: Bundle;
  goal: { k: 'runs' | 'settle' | 'splice' | 'check' | 'camp' | 'craft' | 'gift' | 'fish' | 'cook'; n: number; tag?: string } }
export interface QuestDef { id: Id; chapterId: Id; title: string; giver?: Id; requires: FlagCond[]; give: Bundle;
  steps: { id: Id; text: string; onDone?: Bundle;
    goal: { k: 'run'; kind: NodeKind; defId: Id } | { k: 'flag'; cond: FlagCond }
        | { k: 'collect'; materialId: Id; n: number } | { k: 'both'; act: string } }[] }
export interface NpcDef { id: Id; name: string; role: string; regionId?: Id; art: Id }
export interface OriginDef { id: Id; name: string; desc: string; favors: TraitId }
export interface TemperamentDef { id: Id; word: string; desc: string }
export interface RegionDef { id: Id; name: string; blurb: string; rules: RegionRules }
export interface ChapterDef { id: Id; index: number; title: string; regionId: Id; levels: [number, number];
  expeditions: { kind: 'story' | 'short'; rules?: Partial<RegionRules> }[];
  snarlId?: Id; tieupSceneId?: Id; festivalSceneId?: Id }

export interface CorePack { contentV: number;
  callings: CallingDef[]; skills: SkillDef[]; foeMoves: FoeMoveDef[]; statuses: StatusDef[]; weathers: WeatherDef[];
  spliceHalves: SpliceHalfDef[]; families: FamilyDef[]; looseEnds: LooseEndDef[]; items: ItemBaseDef[];
  itemTraits: ItemTraitDef[]; materials: MaterialDef[]; recipes: RecipeDef[]; lootTables: LootTableDef[];
  knacks: KnackDef[]; conditions: ConditionDef[]; origins: OriginDef[]; temperaments: TemperamentDef[];
  npcs: NpcDef[]; errands: ErrandDef[]; campActions: CampActionDef[]; banter: BanterSetDef[] }
export interface ChapterPack { chapter: ChapterDef; region: RegionDef;
  looseEnds?: LooseEndDef[]; snarls?: SnarlDef[]; encounters: EncounterDef[]; foeMoves?: FoeMoveDef[];
  scenes: SceneDef[]; camps: CampDef[]; kettlePrompts?: KettlePromptDef[]; oddJobs?: OddJobDef[]; quests?: QuestDef[];
  lootTables?: LootTableDef[]; items?: ItemBaseDef[]; npcs?: NpcDef[]; banter?: BanterSetDef[]; conditions?: ConditionDef[] }

export type ContentKind = 'calling' | 'skill' | 'foeMove' | 'status' | 'weather' | 'spliceHalf' | 'family' | 'looseEnd'
  | 'snarl' | 'encounter' | 'item' | 'itemTrait' | 'material' | 'recipe' | 'lootTable' | 'knack' | 'condition' | 'origin'
  | 'temperament' | 'npc' | 'errand' | 'campAction' | 'banter' | 'scene' | 'camp' | 'kettlePrompt' | 'oddJob' | 'quest'
  | 'region' | 'chapter';
export interface ContentIndex {
  contentV: number;
  calling(id: CallingId): CallingDef; skill(id: Id): SkillDef; looseEnd(id: Id): LooseEndDef; snarl(id: Id): SnarlDef;
  encounter(id: Id): EncounterDef; item(id: Id): ItemBaseDef; recipe(id: Id): RecipeDef; scene(id: Id): SceneDef;
  chapter(id: Id): ChapterDef; region(id: Id): RegionDef; has(kind: string, id: Id): boolean; all<K extends string>(kind: K): unknown[];
  // additions to the sketch:
  foeMove(id: Id): FoeMoveDef; status(id: Id): StatusDef; weather(id: Id): WeatherDef;
  spliceHalf(calling: CallingId, half: 'open' | 'finish'): SpliceHalfDef;
  itemTrait(id: Id): ItemTraitDef; lootTable(id: Id): LootTableDef; knack(id: Id): KnackDef; condition(id: Id): ConditionDef;
  errand(id: Id): ErrandDef; get<T = unknown>(kind: ContentKind, id: Id): T | undefined;
}
export function buildIndex(core: CorePack, chapters: ChapterPack[]): ContentIndex;
export const fixtures: { index: ContentIndex; party: PartySnapshot; battle: BattleState;
  core: CorePack; chapter: ChapterPack; orders: StandingOrders; seedKey: string };
```

`buildIndex` rules: built-in statuses and Loose End moves (section 4.13) are added first; then the core pack;
then each chapter pack in ascending `chapter.index`. A duplicate id within one kind throws one `Error` listing
every duplicate (this is a content bug caught by tests, never a runtime state). Typed accessors throw
`RangeError('rpg-engine: no <kind> "<id>"')` for a missing id; `get` and `has` never throw. `all(kind)` returns
definitions in insertion order. Lookups are backed by `Map`s that are only ever read by key (never iterated in
rules code). Inside the resolver every lookup is guarded with `has`, and a missing definition degrades
(section 4.7), so the resolver itself never throws.

### 3.13 Usage examples

```ts
import { fixtures, startBattle, foeIntents, legalActions, previewAction, resolveRound, echoAction,
         stateHash, rollCheck, checkOdds, levelFromXp, rollKey } from '@/kits/rpg-engine';

// A feature compiling before rpg-content exists:
const { index, party, seedKey } = fixtures;
let s = startBattle(index.encounter('fx-two-socks'), party, index, seedKey);

// Plan screen (both phones, read-only):
const telegraph = foeIntents(s, index, seedKey, 3);            // [thisRound, likelyNext, likelyAfter]
const mine = legalActions(s, party.heroes[0].uid, index);
const peek = previewAction(s, party.heroes[0].uid, { use: 'fx-douse', targets: ['f0'] }, index);

// Echo tempo: A is here, B is away.
const a = { use: 'fx-douse', targets: ['f0'] };
const b = echoAction(s, party.heroes[1].uid, fixtures.orders, index, seedKey, { partnerAction: a, partnerSignal: 'setting-up' });
const out = resolveRound(s, { [party.heroes[0].uid]: a, [party.heroes[1].uid]: b.action }, index, seedKey);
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
never throws from `resolveRound`, `resolveVolley`, `echoAction`, `legalActions`, `previewAction` or
`foeIntents` for any JSON input shaped like the types above.

### 3.15 Additions to the overview sketch

Nothing in the sketch is renamed or removed. Additions, so that sibling specs can rely on them:

| Where | Addition | Why |
|---|---|---|
| `Effect` | ops `rally` and `weather` (the sketch listed 14; these make the frozen 16); optional `to` on `steady`, `cover`, `status`, `focus` | Rally runs through the same executor; Squalls change the weather; a skill can aim at a Loose End and still steady the partner |
| `Unit` | `kind`, `power`, `ward`, `memberId`, `calling`, `skillIds`, `perks`, `mem` | `resolveRound` receives no party, so the state must carry what it needs |
| `BattleState` | `encId`, `tuning`, `softCap`, `phase`, `nextWindAt`, `weatherTurns`, `held` | Snarl phases, the fatigue rule, put-off actions |
| `Action` | `orElse` | a Splice half or a Rally that cannot happen falls back to the player's second choice instead of Guard |
| `BattleEvent` | optional `was`, `held`, `assist` on `act`; `covered`, `redirected`, `note` on `hit` | the log can say why a number was what it was |
| `echoAction`, `evalOrders` | optional trailing `ctx: RuleCtx`; `why` in the result | `partnerSignal` and `sameAsPartner` need the present partner's plan |
| `startBattle` | optional trailing `o.level` | Tending and Far Lines re-level an encounter |
| `deriveStats` | optional trailing `partnerGear`; `HeroStats.perks` | Twin gear's third trait; item traits that shape battles |
| `rollCheck` | `modifier`, `gritGain` in the result | the dice tray and the Grit counter |
| `rollLoot` | optional `ilvlBonus`; `Drop` and `ItemRoll` defined; `mintItem` | the engine cannot mint uids or timestamps |
| `ExpeditionMap` | optional `fallback` | tests count fallbacks |
| `recap` | optional trailing options | the hub's "Yarn so far" card uses `include: 'all'` |
| `Order.use` | the five `auto:*` selectors | stances are ordinary rule lists run by the one evaluator |
| `ContentIndex` | `foeMove`, `status`, `weather`, `spliceHalf`, `itemTrait`, `lootTable`, `knack`, `condition`, `errand`, `get` | lookups the resolver needs |
| New exports | `streamInt`, `shuffled`, `knownSkillSlots`, `xpFor`, `validateBuild`, `bandOf`, `evalCond`, `evalOrders`, `stanceRules`, `describeOrder`, `withdraw`, `logLine`, `battleRewards`, `itemStatPct`, `mergeBundles`, `revealedRows`, `timedProgress`, `yarnLine`, the constants in 3.1 | shared by several features that may not import each other |

