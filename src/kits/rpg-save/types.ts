// Document shapes, receipts and the signatures of the public API. Types only: nothing here runs.
import type {
  Action, BattleEvent, BattleState, Bundle, CheckBand, ExpeditionMap, HeroBuild, HeroStats, Id, ItemInstance, ItemSeed,
  MapNode, MemberId, NodeKind, PartySnapshot, Signal, Slot, StandingOrders, Tempo, TimedTask, Tuning, Unlock, YarnEntry,
} from '@/kits/rpg-engine';

export type Seat = 'a' | 'b';
export type StationId = 'workbench' | 'galley' | 'chart-table' | 'glasshouse' | 'bunkroom' | 'hearth';
/** 'YYYY-MM-DD', the member's local day from the platform. */
export type DayKey = string;
export type CodexKind = 'splice' | 'looseEnd' | 'recipe' | 'fish' | 'legend';
export type Counter =
  | 'rpg.nodes' | 'rpg.settled' | 'rpg.together' | 'rpg.splices' | 'rpg.insync' | 'rpg.flourishes' | 'rpg.chapters'
  | 'rpg.kettle' | 'rpg.fish' | 'rpg.meals';
export type Refusal =
  | 'offline' | 'needs-update' | 'not-found' | 'not-yours' | 'stale' | 'short' | 'full' | 'not-available' | 'invalid';

// ------------------------------------------------------------------------------------------------ documents

export interface Campaign {
  v: number; seed: string; engineV: number; contentV: number; minClientV: number;
  createdAt: number; createdBy: MemberId;
  seats: { a: MemberId; b: MemberId | null };
  chapterId: Id; phase: 'prologue' | 'chapter' | 'tending';
  expeditionId: string | null; farExpeditionId: string | null; farCount: number;
  /** Story and short expeditions finished, per chapter. */
  expeditionsDone: Record<Id, number>;
  partyXp: number; knacks: Id[]; swayHeldBy: MemberId | null;
  pity: Record<string, number>; linesTied: Id[];
  stars: { id: string; name: string; chapterId: Id; by: MemberId; at: number }[];
  settings: { pace: 'daily' | 'weekends'; tuning: Tuning; openTable: boolean; dontWaitFor: MemberId[] };
}

export type HeroDoc = HeroBuild & { v: number; seat: Seat; createdAt: number };
export interface OrdersDoc { v: number; memberId: MemberId; orders: StandingOrders; updatedAt: number }
export interface AssistsDoc { v: number; memberId: MemberId; tokens: { id: string; skillId: Id; bankedAt: number }[] }
export interface MatDoc { v: number; memberId: MemberId; materialId: Id; n: number }
export interface StepsDoc {
  v: number; memberId: MemberId; banked: number; day: DayKey; spent: number; offPathDay?: DayKey; offPathN?: number;
}

export interface ExpeditionDoc {
  v: number; id: string; kind: 'story' | 'far' | 'short'; chapterId: Id; index: number;
  /** Party level when it set out. */
  level: number;
  /** Materialised once, never regenerated. */
  map: ExpeditionMap;
  at: string | null; path: string[]; forkSince: number;
  openRunId: string | null; openNodeId: string | null;
  paid: string[]; lastRouteWonBy: MemberId | null;
  supplies: Record<Id, number>; paws: number; grit: number; tether: number; buffs: Id[];
  status: 'active' | 'done' | 'left'; startedBy: MemberId; startedAt: number; doneAt?: number;
}
export interface ExpeditionPatch {
  supplies?: Record<Id, number>; paws?: number; grit?: number; tether?: number; buffs?: Id[];
}

/** `then`: the second half of a stop they already passed. It belongs to the expedition and never moves it. */
export type RunOrigin = { expeditionId: string; nodeId: string; then?: true } | { questId: Id } | { free: true };
export interface RunBattle {
  engineV: number; round: number; phase: 'plan' | 'done'; state: BattleState;
  lastEvents: BattleEvent[]; lastFrom: number; exchanges: number; resolvedBy: MemberId; tempo: Tempo;
  /** Who sealed a real plan at least once. */
  real: MemberId[]; hash?: string;
}
export interface RunScene {
  at: Id; history: { beat: Id; pick?: Id; band?: CheckBand; by: MemberId | 'both' }[];
}
export interface RunDoc {
  v: number; id: string; kind: NodeKind; defId: Id; level: number; seedKey: string;
  origin: RunOrigin; returnTo: string; status: 'open' | 'done'; together: boolean;
  openedBy: MemberId; openedAt: number; waitUntil?: number; xpPct: 50 | 100; doneAt?: number;
  battle?: RunBattle; scene?: RunScene; outcome?: { result: string; bundleKey: string };
}

export interface SealDoc<T = unknown> {
  v: number; ctx: string; memberId: MemberId | 'fray'; epoch?: number; payload?: T;
  locked: boolean; lockedAt?: number; by: MemberId | 'fray'; runId?: string; touchedAt: number;
}

export type Pace = Campaign['settings']['pace'];

export interface FlagsDoc { v: number; chapterId: Id; flags: Record<string, number> }
export interface QuestDoc {
  v: number; questId: Id; state: 'active' | 'done'; startedAt: number; doneAt?: number;
  steps: Record<Id, { doneAt: number; by: MemberId | 'both' }>; runId?: string | null;
}
export interface StationDoc {
  v: number; stationId: StationId; level: 1 | 2 | 3 | 4 | 5;
  /** 'shells' and material ids, toward the next level. */
  progress: Record<Id, number>; builtAt: number[];
}
export interface PlaqueDoc {
  v: number; id: string; stationId: StationId; towardLevel: number; by: MemberId; at: number;
  shells?: number; mats?: Record<Id, number>;
}
export interface TimerDoc {
  v: number; id: string; ownerId: MemberId; kind: Id; startedAt: number; durationMs: number;
  seedKey: string; payload: unknown; status: 'running' | 'claimed';
  sendOff?: { by: MemberId; at: number }; claimed?: { by: MemberId; at: number; receiptKey: string };
}
export type YarnDoc = YarnEntry & { v: number };
export interface CodexDoc {
  v: number; kind: CodexKind | 'stat'; id: Id; firstAt?: number; by?: MemberId | 'both'; count: number;
}
export interface ReceiptDoc {
  v: number; key: string; at: number;
  /** Always set, except on receipts compacted after 30 days. */
  by: MemberId;
  slim?: boolean;
  kind: 'run' | 'grant' | 'spend' | 'exchange' | 'buy' | 'break' | 'upgrade' | 'timer' | 'pledge' | 'plaque'
    | 'open' | 'joint' | 'notice' | 'claims';
  receipt?: GrantReceipt;
  state?: 'paying' | 'paid' | 'done'; runId?: string;
  /** exchange, pledge: did the bundle hold items? */
  made?: 'item' | 'other';
  /** break: the item as it was, without its uid and owner. */
  item?: ItemSeed;
  /** joint: a pair.play waiting for both halves. */
  joint?: { pairId: string; moduleId: string; members: MemberId[]; claimed: Record<MemberId, number> };
  /** notice.{tag}. */
  notice?: { kind: string; to: MemberId; at: number; open: boolean };
  /** claims.{memberId}: milestones already asked for. */
  done?: Record<string, number>;
}

// ------------------------------------------------------------------------------------------------ receipts, moments

export interface GrantReceipt {
  key: string;
  /** This key had already been applied: nothing changed this time. */
  duplicate: boolean;
  xp: number; level: { from: number; to: number }; unlocks: Unlock[];
  /** New item uids per owner. */
  items: Record<MemberId, string[]>;
  mats: Record<MemberId, Record<Id, number>>;
  flags: Record<string, number>; codexNew: { kind: CodexKind; id: Id }[];
  yarnId?: string; took: MemberId[]; joint: boolean;
}
export interface RewardReceipt { shells: number; pearls: number; bondXp: number; duplicate: boolean; resting: boolean }

export type RpgMoment =
  | { t: 'level-up'; from: number; to: number; unlocks: Unlock[] }
  | { t: 'drops'; receipt: GrantReceipt }
  | { t: 'line-tied'; chapterId: Id }
  | { t: 'partner-arrived' }
  | { t: 'round-resolved'; runId: string; byMe: boolean };

// ------------------------------------------------------------------------------------------------ hook results

export interface CampaignView { campaign: Campaign | null; status: 'loading' | 'none' | 'ready' | 'needs-update' }
export interface RpgSettingsView {
  pace: 'daily' | 'weekends'; tuning: Tuning; openTable: boolean; dontWaitForMe: boolean; partnerSaysDontWait: boolean;
}
export interface PartyView {
  level: number; xp: { into: number; toNext: number };
  /** null until I have a Tender. */
  seat: Seat | null;
  me?: HeroBuild;
  /** Undefined when Fray fills the place. */
  partner?: HeroBuild;
  /** The second place is Fray's loaned kit. */
  fray: boolean;
  /** Undefined while content loads. */
  stats(memberId: MemberId): HeroStats | undefined;
  /** What a battle would start with right now. */
  snapshot(expeditionId?: string): PartySnapshot | undefined;
  /** The partner is in the Adventure (with a 20 s grace). */
  partnerHere: boolean;
  partnerAshore: boolean;
  /** False when Ashore, don't-wait, no Tender or unpaired. */
  waitsForPartner: boolean;
}
export interface StepsView { banked: number; cap: number; freeNow: boolean; nextDay: boolean; offPathToday: number }
export interface ReachableView {
  nodes: MapNode[]; myVote?: string; partnerVoted: boolean; resolvesAt?: number; openRunId: string | null;
}
export interface TogetherGateView { state: 'open' | 'ready' | 'waiting' | 'released'; until?: number }
export interface StationView { level: number; progress: Record<Id, number> }
export interface CodexView { firstAt: number; by: MemberId | 'both'; count: number }
export interface AssistsView { tokens: { id: string; skillId: Id; bankedAt: number }[]; cap: 1 | 2 }
export interface ReceiptRow {
  key: string; kind: ReceiptDoc['kind']; at: number; by: MemberId; made?: 'item' | 'other';
  /** What was broken down, on a `break` row. */
  item?: ItemSeed;
}
/** My half is the one missing: the partner has locked theirs on this open run. */
export interface WaitingOnMe { runId: string; ctx: string }

export interface SealOpts {
  /** Show the partner's draft and lock live (open table). */
  open?: boolean;
  /** Server-enforced seal plus a private draft (Deep Coals, "unsaid"). */
  strict?: boolean;
  /** A seal with a different epoch counts as absent (battle rounds). */
  epoch?: number;
  /** Lets finishRun sweep this seal away. */
  runId?: string;
}
export interface SealedPair<T> {
  /** Feeds rpg-ui's SealedPairPanel directly. */
  status: 'draft' | 'mine-sealed' | 'theirs-sealed' | 'both';
  mine?: { payload: T; locked: boolean };
  theirsLocked: boolean;
  /** Their lock was written by Fray (payload is not theirs). */
  theirsByFray: boolean;
  /** Defined only when both are locked, or when `open` is true. */
  theirs?: T;
  bothLocked: boolean;
  /** Mine locked and theirs not. */
  canUnlock: boolean;
  /** Saved after 600 ms of quiet; survives a reload. */
  draft(p: T): void;
  lock(p: T): Promise<void>;
  /** Rejects with RpgError('stale') once both are locked. */
  unlock(): Promise<void>;
}

export interface PlanPayload {
  actions: Action[]; signal?: Signal;
  /** Trigger the absent partner's Banked Assist. */
  assist?: { round: 0 | 1 | 2; tokenId: string; targets: string[] };
}
export interface BattleDriver {
  run: RunDoc | undefined;
  /** `failed`: this fight cannot go on in this build (its encounter is unknown, say). Offer the way back; opening it again tries again. */
  status: 'loading' | 'starting' | 'plan' | 'resolving' | 'done' | 'needs-update' | 'failed';
  /** What the next exchange will be, as far as this phone can tell. */
  tempo: Tempo;
  /** 1 in Live, 3 otherwise. */
  maxActions: 1 | 3;
  /** Context sealCtx('plan', runId), epoch = run.battle.round. */
  plan: SealedPair<PlanPayload>;
  /** Fray may hold the partner's end now. */
  canFray: boolean;
  frayMode: boolean;
  /** Keep asking Fray each exchange in this fight. */
  setFrayMode(on: boolean): void;
  /** Seals a Fray lock in the partner's place for this exchange. */
  continueWithFray(): Promise<void>;
  /** Bank one of MY equipped skills for my partner to trigger later. */
  bankAssist(skillId: Id): Promise<void>;
  unbankAssist(tokenId: string): Promise<void>;
  /** Tokens I may trigger while Fray holds their end. */
  partnerAssists: { id: string; skillId: Id }[];
  /** The last exchange if this phone has not played it yet, else []. */
  eventsToPlay: BattleEvent[];
  /** First round number of eventsToPlay. */
  playingFrom: number;
  /** Exchanges resolved since this phone last acknowledged, minus one. */
  missedExchanges: number;
  /** This phone has shown everything up to this round. */
  ackPlayed(round: number): void;
  /** My plan is safely sealed and the round could be played, but this phone cannot reach the server. */
  waitingOffline: boolean;
}

// ------------------------------------------------------------------------------------------------ transactions

/** What a route seal holds. `go`: tapped to set off, not only left there for later. */
export interface RouteVote { nodeId: string; go?: true }
export type OpenNodeResult =
  | { runId: string; nodeId: string; decidedBy: 'only' | 'agreed' | 'solo' | 'turn' | 'coin'; resumed: boolean }
  | { blocked: 'steps' }
  | { blocked: 'vote'; until: number }
  | { blocked: 'waiting'; runId: string; until: number };

export interface FinishOutcome {
  result: string; bundle: Bundle; took?: MemberId[]; yarn?: Record<string, string | number>; expedition?: ExpeditionPatch;
}

export interface RpgApi {
  // campaign and heroes
  createCampaign(): Promise<void>;
  createHero(b: Omit<HeroBuild, 'memberId' | 'equip'>): Promise<void>;
  updateHero(patch: Partial<Pick<HeroBuild, 'name' | 'look' | 'temperaments' | 'traits' | 'skillIds' | 'knownSkillIds'
    | 'path'>>): Promise<void>;
  setOrders(o: StandingOrders): Promise<void>;
  setSettings(p: { pace?: 'daily' | 'weekends'; tuning?: Tuning; openTable?: boolean; dontWaitForMe?: boolean }): Promise<void>;
  /** `swayTo` hands the Sway over in the same write. */
  pickKnack(level: 8 | 16 | 24, knackId: Id, o?: { swayTo?: MemberId | null }): Promise<void>;
  passSway(to: MemberId | null): Promise<void>;
  tieLine(chapterId: Id): Promise<void>;
  nameStar(chapterId: Id, name: string): Promise<void>;

  // expeditions and runs
  startExpedition(i: { chapterId: Id; index: number; kind: 'story' | 'far' | 'short' }): Promise<string>;
  /** Any fork, any time; works offline. */
  voteRoute(expeditionId: string, fromNodeId: string | null, nodeId: string): Promise<void>;
  openNode(expeditionId: string, nodeId: string): Promise<OpenNodeResult>;
  /** Runs off the path, and with `then: true` the second half of a stop the expedition has passed. Path stops open with openNode. */
  openRun(i: { kind: NodeKind; defId: Id; origin: RunOrigin; returnTo: string; together?: boolean; key?: string }): Promise<string>;
  /** Scene progress only. */
  patchRun(runId: string, fn: (r: RunDoc) => Pick<RunDoc, 'scene'> | null): Promise<void>;
  patchExpedition(expeditionId: string, fn: (e: ExpeditionDoc) => ExpeditionPatch | null): Promise<void>;
  /** Loads my materials into the supplies, once per member and expedition. False = cannot afford, nothing written. */
  pack(expeditionId: string, counts: Record<Id, number>): Promise<boolean>;
  finishRun(runId: string, outcome: FinishOutcome): Promise<GrantReceipt>;
  /** Far Lines only. */
  leaveExpedition(expeditionId: string): Promise<void>;

  // grants and exchanges
  grant(bundle: Bundle, key: string, o?: { to?: 'each' | MemberId; yarn?: Omit<YarnEntry, 'id' | 'at'> }): Promise<GrantReceipt>;
  /** My materials; false = cannot afford. */
  spendMaterials(cost: Record<Id, number>, key: string): Promise<boolean>;
  exchange(i: { key: string; cost: Record<Id, number>; bundle: Bundle; to?: 'me' | 'each' }): Promise<GrantReceipt | null>;
  buy(i: { key: string; shells: number; bundle: Bundle; moduleId: string; itemRef: string }): Promise<GrantReceipt | 'short' | 'offline'>;

  // gear
  equip(slot: Slot, uid: string | null): Promise<void>;
  gift(uid: string, note?: string): Promise<void>;
  breakDown(uid: string): Promise<Bundle>;
  /** +1 to +3; false = cannot afford. */
  upgrade(uid: string): Promise<boolean>;
  /** Two-key: start it, my half paid. Resolves with the pledge id. */
  pledge(i: { key: string; kind: Id; myCost: Record<Id, number>; partnerCost: Record<Id, number>; bundle: Bundle;
    payload?: Record<string, string | number> }): Promise<string>;
  /** The partner's half; null = cannot afford. */
  addHalf(pledgeId: string): Promise<GrantReceipt | null>;
  /** Starter only, before the second half. */
  cancelPledge(pledgeId: string): Promise<void>;

  // timers, stations, quests
  startTimer(t: Omit<TimedTask, 'startedAt'> & { id?: string }): Promise<string>;
  sendOff(timerId: string): Promise<void>;
  claimTimer(timerId: string): Promise<Bundle | null>;
  contribute(stationId: StationId, part: { shells?: number; mats?: Record<Id, number> }, key: string): Promise<{ leveledTo?: number }>;
  setFlag(chapterId: Id, flag: string, n?: number): Promise<void>;
  bumpFlag(chapterId: Id, flag: string, by?: number): Promise<void>;
  questStep(questId: Id, stepId: Id, o?: { by?: MemberId | 'both'; done?: boolean }): Promise<void>;

  // yarn and codex
  say(entry: Omit<YarnEntry, 'id' | 'at'>): Promise<void>;
  discover(kind: CodexKind, id: Id, by?: MemberId | 'both'): Promise<{ first: boolean }>;
}

export type WaitKind = 'plan' | 'vote' | 'together' | 'two-key' | 'kettle';
export type TellKind = 'gift' | 'waymark' | 'errand-back' | 'flag-up';
export interface RpgMomentsApi {
  /** quest.scene + day stamp, for a partner who took part. */
  nodeDone(runId: string, moduleId: string): Promise<RewardReceipt>;
  /** quest.scene + day stamp for a sitting without a run; once per module, member and day. */
  dayDone(moduleId: string): Promise<RewardReceipt>;
  /** My half of a pair.play; the pair is noted for my partner. */
  jointAct(pairId: string, moduleId: string): Promise<RewardReceipt>;
  firstTry(moduleId: string): Promise<RewardReceipt>;
  milestone(id: 'chapter' | 'finale' | 'level' | 'splice-book', n?: number | string): Promise<void>;
  waiting(kind: WaitKind, tag: string, link: string): Promise<void>;
  resolved(tag: string): Promise<void>;
  tell(kind: TellKind, o: { link: string; line: string }): Promise<void>;
  post(kind: string, line: string, o?: { weight?: 1 | 2 | 3; dedupeKey?: string; link?: string }): Promise<void>;
  bump(stat: Counter, n?: number): void;
  /** With a key, asking again never spends twice. */
  spendShells(amount: number, moduleId: string, itemRef: string, key?: string): Promise<'ok' | 'short' | 'offline'>;
}

export type { ItemInstance, MapNode };
