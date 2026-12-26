/**
 * Every type of the Rules Engine (spec section 3). Plain JSON shapes only: anything typed here can be stored in a
 * document and read back unchanged. Shapes only ever gain optional fields.
 */

// ---- 3.2 Shared scalar types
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

// ---- 3.3 Keyed randomness
export type RollPurpose = 'variance' | 'target' | 'intent' | 'loot' | 'trait' | 'map' | 'check' | 'timed' | 'pick';

// ---- 3.4 Progression
export type Unlock = { level: number; kind: 'skill' | 'path' | 'trait' | 'knack' | 'capstone'; n?: number };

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

export interface HeroStats { maxPoise: number; power: number; ward: number; traits: Record<TraitId, number>;
  mods?: Mod[]; twinActive?: Id[]; cherished?: true }

// ---- 3.5 Checks
export type CheckBand = 'setback' | 'mixed' | 'clean' | 'flourish';

// ---- 3.6 Rules shared by Standing Orders and Loose End behavior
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

// describeOrder example: "When my partner's Poise is under 40%: Hear Me Out on whatever is winding up"

// ---- 3.7 Battle
export interface Action {
  use: Id;                                 // 'basic' | 'guard' | 'rally' | 'splice' | an equipped skill id
  targets: string[];                       // unit uids; [] is accepted where the skill's target kind fills them in
  splice?: 'open' | 'finish';              // only with use: 'splice'
  assistOf?: MemberId;                     // paid for by that member's Banked Assist token: no Focus cost
  orElse?: { use: Id; targets: string[] }; // used when the first choice cannot happen (section 4.8)
  fray?: true;                             // set by echoAction: `adapts` neither learns from nor resists this action
  rule?: number;                           // set by echoAction: the Standing Order that asked for it; comes back as `act.byRule`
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

// ---- 3.8 Loot, items and bundles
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
export interface GearTuning { rarityBase: [number, number, number, number]; ilvlDiv: number; plusStep: number;
  rarityWeights: [number, number, number, number]; traitChancePct: [number, number, number, number]; pityRare: number;
  callingLean: number; staleAfter: number; upgradeRarityMult: [number, number, number, number];
  breakDown: Record<Rarity, Record<Id, number>> }

// ---- 3.9 Expedition maps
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

// ---- 3.10 Timed tasks
export interface TimedTask { kind: Id; startedAt: number; durationMs: number; seedKey: string; payload: unknown; sendOff?: boolean }

// ---- 3.11 The Yarn
export interface YarnEntry { id: string; at: number; by: MemberId | 'both' | 'fray'; kind: Id; chapterId: Id;
  data: Record<string, string | number> }
export interface RecapOpts { include?: 'away' | 'all'; max?: number; names?: Record<MemberId, string>;
  label?: (id: Id) => string | undefined; templates?: Record<Id, { one: string[]; many?: string[]; weight?: number }> }

// ---- 3.12 Content types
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

export interface SkillDef extends Retire { id: Id; name: string; desc: string; icon: Id; calling: CallingId; unlock: number; path?: Id;
  cost: 0 | 1 | 2 | 3; speed: Speed; target: 'foe' | 'allFoes' | 'partner' | 'self' | 'party'; effects: Effect[]; lineIds?: Id[] }
export interface MoveDef extends Retire { id: Id; name: string; speed: Speed; target: 'hero' | 'heroes' | 'self' | 'kin';
  effects: Effect[]; card: string; cost?: 0 | 1 | 2 | 3; drivenBy?: Behavior }
export interface StatusDef extends Retire { id: Id; name: string; desc: string; tag: 'boon' | 'bother'; maxStacks: 1; charges?: number; icon: Id;
  mods?: { powerPct?: number; wardPct?: number; hitTakenPct?: number; hitDealtPct?: number; focusGain?: number;
           speedShift?: -1 | 1 | 2 };                      // -1 a step faster, 1 a step slower, 2 always Slow
  roundEnd?: Effect[]; special?: 'repeat-last' | 'avoid-next-hit' | 'halve-next-hit' | 'cannot-target-source' }
export interface WeatherDef extends Retire { id: Id; name: string; desc: string; rules: (
  | { k: 'markNoFade'; mark: MarkId } | { k: 'markTurns'; mark: MarkId; plus: number }
  | { k: 'heroSpeed'; from: 'swift'; to: 'steady' } | { k: 'steadyPct'; pct: number }
  | { k: 'roundEndMark'; mark: MarkId; turns: number } | { k: 'heroHitTakenPct'; pct: number })[] }
export interface MarkDef extends Retire { id: MarkId; name: string; desc: string; shape: string; appliedBy: [CallingId, CallingId];
  cashedBy: [CallingId, CallingId]; fadeLine: string }
export interface SpliceHalfDef extends Retire { id: Id; calling: CallingId; half: 'open' | 'finish'; nameFragment: string;
  effects: Effect[]; target?: 'foe' | 'allFoes' /* default 'allFoes' for open, 'foe' for finish */ }
export interface CallingDef extends Retire { id: CallingId; name: string; blurb: string;
  mods: { poisePct: number; powerPct: number; wardPct: number };          // 100 = baseline
  keyTrait: TraitId; secondTrait: TraitId; traitPct: number;
  applies: [MarkId, MarkId]; cashes: [MarkId, MarkId];
  protectSkillId: Id; pathIds: [Id, Id]; paths: { id: Id; name: string; blurb: string }[];
  spliceOpenId: Id; spliceFinishId: Id; loadoutPriority: Id[];
  defaultOrders: { from: number; orders: StandingOrders }[]; crest: Id; voice: [string, string, string] }
export interface FamilyDef extends Retire { id: Id; name: string; behavior: Behavior; blurb: string; shape: Id; keepId: Id; homeChapters?: Id[] }
export interface LooseEndDef extends Retire { id: Id; name: string; family: Id; tier: 1 | 2 | 3 | 4;
  archetype: 'plain' | 'bruiser' | 'slippery' | 'knotty';
  behaviors: Behavior[]; ai: Order[]; becomes: Id; lootTableId: Id; art: Id;
  params?: { weatherId?: Id; fuseMoveId?: Id } }
export interface KnotSlot { by: 'a' | 'b' | 'either'; need?: MarkId | 'any' /* default 'any' */;
  pick?: 0 | 1;                                             // instead of need: the owner's first or second mark (4.11)
  pile?: Id }                                               // a label for art and text
export interface KnotPattern { count?: 1 | 2 | 3 | 4; knots?: KnotSlot[]; // one of the two; count is shorthand (4.11)
  rounds: 1 | 2 | 3 | 4 | 5;                                // rounds to untie them in, counting the one they show in
  every: number; effectId: Id /* a move id */; firstAt?: number; onEnter?: true; sameRound?: true }
export interface SnarlDef extends Retire { id: Id; name: string; chapterId: Id;
  phases: { belowPct: number; ai: Order[]; knots: KnotPattern; sayLineId?: Id }[];   // belowPct descending, first is 100
  center: Id; pull: PullDef; art: Id; scale?: { tanglePct: number; hitPct: number };
  staggerLineId?: Id; settleLineId?: Id;
  twist?: { k: 'keep-use' } | { k: 'even'; crackMoveId: Id } | { k: 'seen-it'; memory: 3 } }        // reserved, section 11.4
export interface EncounterDef extends Retire { id: Id; level: number; foes: Id[]; snarl?: Id; lootTableId?: Id;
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
export interface ConditionDef extends Retire { id: Id; name: string; desc: string; icon?: Id; kind?: 'buff' | 'region' | 'far-line';
  scope?: 'untangling' | 'check'; charges?: number;         // charges are counted by rpg-expedition
  perks?: HeroPerks; mods?: Mod[];                          // both apply to both heroes
  foePct?: { tangle?: number; power?: number }; foeHitPct?: number /* 80 = a fifth softer */; weather?: Id;
  rules?: ConditionRule[]; notInSnarl?: true }
export type BuffDef = ConditionDef;

// ---- items, loot, crafting ----------------------------------------------------------------
export interface ItemBaseDef extends Retire { id: Id; name: string; text: string; slot: Slot; stat: StatId; minIlvl: number; weight: number;
  callings?: CallingId[]; tags?: string[]; traits: Id[]; fixedTrait?: Id; twin?: { id: Id; half: 'a' | 'b' };
  keep?: true; storied?: true; art: Id }
export interface ItemTraitDef extends Retire { id: Id; name: string; desc: string; mods: Mod[]; minRarity?: Rarity }
export interface TwinDef extends Retire { id: Id; name: string; halves: [Id, Id]; mods: Mod[]; line: string }
export interface KnackDef extends Retire { id: Id; name: string; desc: string; tier: 1 | 2 | 3; tag: CallingId | 'open'; mods: Mod[] }
export interface MaterialDef extends Retire { id: Id; name: string; desc: string; class: 'material' | 'ingredient' | 'supply'; buffId?: Id; icon: Id }
export interface KeepDef extends Retire { id: Id; name: string; line: string; dropId: Id }
export type DropSpec = { k: 'nothing' } | { k: 'material'; id: Id; min: number; max: number }
  | { k: 'item'; slot?: Slot; tag?: string; rarityFloor?: Rarity } | { k: 'twin'; id?: Id } | { k: 'table'; id: Id };
export interface LootTableDef extends Retire { id: Id; rolls: number; entries: { weight: number; drop: DropSpec }[] }
export interface RecipeDef extends Retire { id: Id; kind: 'upgrade' | 'craft'; name?: string; toPlus?: 1 | 2 | 3 | 4 | 5; resultBaseId?: Id;
  resultRarity?: Rarity; cost?: Record<Id, number>; each?: Record<Id, number> /* two-key */;
  station: 'workbench' | 'galley'; stationLevel: 1 | 2 | 3 | 4 | 5; requires?: { flag: string } }
export interface ErrandDef extends Retire { id: Id; name: string; hours: 2 | 4 | 8; lootTableId: Id; rolls: number; docket: string[]; sendOffLines: string[] }
export interface StationDef extends Retire { id: Id; name: string; desc: string; gives: [string, string, string, string, string];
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
export interface SceneDef extends Retire { id: Id; title: string; regionId: Id; kind: string; together?: boolean; tags?: string[];
  alt?: string; est?: number; yarn?: string; sections: { id: Id; beats: Beat[] }[] }
  // the first section starts; `goto`, Option.to and check results name a section; running off a section ends the scene
export interface PullDef extends Retire { id: Id; prompt?: string; ends: [string, string]; beats: number;           // the required minimum
  title?: string; intro?: string; done?: string; fray?: string; helpers?: Id[]; besides?: [Id, Id];
  steps?: { heave: string; puzzles?: { clueTo: 0 | 1; clue: string; askedOf: 0 | 1; prompt: string;
    options: { id: Id; label: string }[]; right: Id; wrong: Record<Id, string> }[] }[] }
export interface CampDef extends Retire { id: Id; regionId: Id; banterSetId?: Id; promptIds?: Id[]; actionIds?: Id[]; sceneId?: Id;
  vignettes: { id: Id; text: string; if?: FlagCond[]; withGuest?: Id }[] }
export interface CampActionDef extends Retire { id: Id; name: string; desc: string; trait?: TraitId; give?: Bundle;
  combos: { with: Id; name: string; give: Bundle }[] }
export interface BanterSetDef extends Retire { id: Id; exchanges: { a?: Id; b?: Id; lines: ['a' | 'b', string][] }[] }
export interface KettlePromptDef extends Retire { id: Id; depth: 'sparks' | 'embers' | 'deep-coals'; form: string; text: string; tags?: string[] }
export interface OddJobDef extends Retire { id: Id; title: string; text: string; pair: boolean; weight: number; minChapter: number; n: number;
  goal: { k: 'settle'; family?: Id } | { k: 'cash'; partners?: true } | { k: 'untie' } | { k: 'splice' }
      | { k: 'node'; kind: NodeKind } | { k: 'check'; band?: CheckBand } | { k: 'kettle' } | { k: 'gift' }
      | { k: 'waymark' } | { k: 'errand' } | { k: 'upgrade' } | { k: 'craft' } | { k: 'insync' } | { k: 'fish' } | { k: 'cook' } }
export interface QuestDef extends Retire { id: Id; chapterId: Id; title: string; giver?: Id; blurb?: string; requires: FlagCond[]; give: Bundle;
  steps: { id: Id; text: string; onDone?: Bundle; by?: 'either' | 'each' | 'a' | 'b';
    goal: { k: 'run'; kind: NodeKind; defId: Id } | { k: 'flag'; cond: FlagCond } | { k: 'settle'; looseEndId: Id; n: number }
        | { k: 'collect'; materialId: Id; n: number } | { k: 'both'; act: string } }[] }
export interface TendingDef extends Retire { id: Id; chapterId: Id; sceneId: Id; weight: number; once?: boolean; requires?: FlagCond[] }
export interface TraderDef extends Retire { id: Id; npcId: Id; shell: string; greetings: string[];
  stock: { baseId?: Id; materialId?: Id; n?: number; price: 'small' | 'medium' | 'large'; limit: number }[] }
export interface CacheDef extends Retire { id: Id; lootTableId: Id; finds: string[] }     // a named cache; a pool may also name a loot table directly
export interface PickListDef extends Retire { id: Id; title: string; options: { id: Id; label: string; blurb: string }[] }
export interface LessonDef extends Retire { id: Id; title: string; body: string; by: Id; trigger: string }
export interface NpcDef extends Retire { id: Id; name: string; species?: string; role: string; regionId?: Id; art: Id }
export interface OriginDef extends Retire { id: Id; name: string; blurb: string; leanTrait: TraitId | 'any'; mementoId: Id; flag: string }
export interface TemperamentDef extends Retire { id: Id; name: string; blurb: string }
export interface RegionDef extends Retire { id: Id; name: string; blurb: string; conditionId?: Id; art?: Id; rules: RegionRules }
export interface ChapterDef extends Retire { id: Id; index: number; title: string; regionId: Id; levels: [number, number];
  expeditions: ExpeditionPlan[]; snarlId?: Id; tieupSceneId?: Id; festivalSceneId?: Id; prologueSceneId?: Id;
  tendingIds?: Id[]; unlocks?: Id[]; lessons?: Record<Id, Id[]>; regroup?: { lines: string[]; hints: Record<Id, string[]> };
  together?: Record<string, string>; feed?: Record<string, string>; recap?: string[];
  unsaid?: { later: Id };                                 // the scene that still offers the two pages once the line is tied
  finale?: { latePaw: Id } }                              // the tie-up a Tender who missed it may still add a paw to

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
