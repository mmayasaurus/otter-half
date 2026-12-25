# rpg-save — Campaign Save

Kind: kit · Size: L · Priority: 1 · Depends on: `rpg-engine`, `rpg-content`
Code: `src/kits/rpg-save/` · Collections: `rpg-save.*` · Build wave: 1

Read with `docs/BRIEF.md`, `docs/PLATFORM.md` and `docs/specs/rpg/_overview.md`. Vocabulary (Tender, Fray,
Untangling, Steps, Tether, the Yarn ...) is fixed by the overview, section 2.2. Where this spec makes the
overview's sketch in section 5.3 exact, **this file wins**; every difference is listed in section 11.5.

---

## 1. Summary and fantasy

`rpg-save` is the single keeper of the shared campaign: one set of small synced documents that both phones
read and that only this kit writes. Every Adventure feature gets its state from hooks here and changes it
through idempotent transactions here, so "whoever plays, both grow" is a property of the data layer and not a
promise each screen has to keep. The kit also runs the three things that make the Adventure feel like one
game on two phones: the **courtesy seal** (plans, votes and answers that open together), the **run contract**
(how a map node becomes a playable run and then XP, loot and a line in the Yarn, exactly once), and the
**battle driver** (both plans in, one phone resolves, the other reads).

For the couple the fantasy is simple: there is one save, it is ours, nobody is the owner of it, and nothing
either of us does on a bad signal, a second device or an old app version can fork it, double it or lose it.

---

## 2. Modes and two-player model

Model: **shared state with simultaneous sealed inputs.** No host. No alternating turns.

### 2.1 Who writes what

| Data | Writer | How | Works offline |
|---|---|---|---|
| Seal drafts and locks, Standing Orders, Yarn lines, flags, quest steps, codex marks | the acting partner | plain optimistic write | yes, queued |
| My hero, my Steps, my Banked Assists | the owner | compare-and-set (CAS) on the owner's own document | no |
| Campaign, expeditions, runs, timers, stations | either partner | CAS, usually inside one all-or-nothing batch | no |
| Items | owner (equip, gift, break down, upgrade); the kit on a grant | batch guarded by a receipt | no |
| Materials, party XP, counters | either | atomic increment inside a guarded batch | no |

Reading is always from the local cache: the hub, hero sheets, the Kitbag and the Yarn open offline. Anything
that changes shared progress needs a connection because it needs CAS; offline it is refused with one line
("The lines need a connection for this one. Nothing is lost.") and no partial write.

### 2.2 What each partner sees

| Situation | Partner A (acting) | Partner B |
|---|---|---|
| Both in the Adventure | Steps chip reads "free while you are both here"; nodes open at no cost | the same; the map moves under their thumb within a second |
| A locks a plan, vote or answer | own choice shown, "sealed" state | a closed shell: knows that A has sealed, never what (unless open table) |
| B locks too | both phones flip to `both` in the same second; one phone resolves the round, both play the same events | the same events, from the run document |
| A plays a node while B is away | Fray holds B's end using B's Standing Orders; full XP; B's loot is rolled too | on return: same level, loot in the Kitbag, a Yarn entry, and the last exchange of any fight still open to watch |
| A reaches a Together moment alone | the run exists and waits up to 24 hours; A can get their own part ready; after the wait (or at once if B is Ashore or has "don't wait for me" on) A may continue with Fray | one notice, an invitation with a link; no clock in the copy |
| A reaches a fork alone | A's pick is sealed. It stands at once if B is not around, after at most 2 hours if B is in the app, or immediately against a pick B left earlier | may pick any fork ahead of time; sees which way the trail went |
| B has no Tender yet, or the Raft is not paired | Fray itself takes the second place in the party with a loaned kit (section 4.4) | when B makes a Tender it joins at the party level with nothing to make up |
| One phone runs an older build | nothing changes for the newer phone | "Update to keep adventuring" screen; the kit writes nothing |

### 2.3 Sync model in one paragraph

Documents are the only state. Presence and channels are garnish: presence answers "is my partner in the
Adventure, and in this run" (used to waive Steps, pick the Live tempo and decide whether a fork should wait),
and no channel message is ever read by this kit. A round is resolved by whichever phone first sees both
plans locked; it writes the result to the run document with CAS; the other phone's attempt, if any, is
rejected, discarded and never retried. Every multi-document change (finishing a run, opening a node, a craft)
is one `db.batch` that is all-or-nothing and carries a **receipt** document created with "must not exist", so
a transaction that ran twice changes the save once.

### 2.4 When the partner is away or offline

- Nothing waits except Together moments (at most 24 hours) and forks while the partner is in the app (at
  most 2 hours). Both waits are skipped when the partner is Ashore, has switched on "don't wait for me", has
  no Tender, or the Raft is unpaired.
- Steps are the only pacing: 3 a local day each, banking to 9 (21 on the weekends pace). Nothing off the main
  path and nothing played together spends a Step.
- The away partner loses nothing: same party XP, loot rolled for their hero, Pearl halves that pay whenever
  their own phone next opens the Adventure.
- If the acting phone goes offline mid-fight, its locked plan is queued and delivered on reconnect; whichever
  phone is online when both plans exist resolves.

---

## 3. Public API

Everything below is exported from `src/kits/rpg-save/index.ts`. Test helpers are exported from
`src/kits/rpg-save/testing.ts` (import path `@/kits/rpg-save/testing`, never imported by runtime code).
Types named `HeroBuild`, `HeroStats`, `ItemInstance`, `BattleState`, `BattleEvent`, `Action`, `Signal`,
`StandingOrders`, `ExpeditionMap`, `MapNode`, `TimedTask`, `YarnEntry`, `Bundle`, `Unlock`, `ContentIndex`,
`Id`, `MemberId`, `Slot`, `Tempo`, `Tuning`, `NodeKind` come from `rpg-engine`.

### 3.1 Constants and small types

```ts
export const SAVE_V = 1;                       // bump whenever any DOC_V entry is bumped
export const CLIENT_V = 1;                     // compared with campaign.minClientV
export const DOC_V: Record<CollectionKey, number>;      // all 1 at first release

export const COLLECTIONS = {
  campaign: 'rpg-save.campaign', heroes: 'rpg-save.heroes', orders: 'rpg-save.orders',
  assists: 'rpg-save.assists', items: 'rpg-save.items', mats: 'rpg-save.mats', steps: 'rpg-save.steps',
  expeditions: 'rpg-save.expeditions', runs: 'rpg-save.runs', seals: 'rpg-save.seals',
  flags: 'rpg-save.flags', quests: 'rpg-save.quests', stations: 'rpg-save.stations',
  plaques: 'rpg-save.plaques', timers: 'rpg-save.timers', yarn: 'rpg-save.yarn', codex: 'rpg-save.codex',
  receipts: 'rpg-save.receipts',               // added by this spec: the idempotency ledger
} as const;
export type CollectionKey = keyof typeof COLLECTIONS;

export const STEPS_PER_DAY = 3;
export const STEPS_CAP = { daily: 9, weekends: 21 } as const;
export const ROUTE_WAIT_MS = 2 * 60 * 60 * 1000;
export const ROUTE_WAIT_WHEN_PARTNER_OFFLINE = false;   // see 4.6 rule 5 and 11.5
export const TOGETHER_WAIT_MS = 24 * 60 * 60 * 1000;
export const OFF_PATH_FULL_XP_RUNS = 6;        // per opener per local day
export const TOGETHER_XP_PCT = 125;
export const PRESENCE_GRACE_MS = 20_000;
export const FRAY_ID = 'fray';                 // memberId of the stand-in Tender and of Fray-written seals

export type Seat = 'a' | 'b';                  // battle unit uids of the two heroes; 'a' made their Tender first
export type StationId = 'workbench' | 'galley' | 'chart-table' | 'glasshouse' | 'bunkroom' | 'hearth';
export type DayKey = string;                   // 'YYYY-MM-DD', the member's local day from the platform
export type CodexKind = 'splice' | 'looseEnd' | 'recipe' | 'fish' | 'legend';
export type Counter = 'rpg.nodes' | 'rpg.settled' | 'rpg.together' | 'rpg.splices' | 'rpg.insync'
  | 'rpg.flourishes' | 'rpg.chapters' | 'rpg.kettle' | 'rpg.fish' | 'rpg.meals';

export type Refusal = 'offline' | 'needs-update' | 'not-found' | 'not-yours' | 'stale' | 'short' | 'full'
  | 'not-available' | 'invalid';
export class RpgError extends Error { reason: Refusal; constructor(reason: Refusal, detail?: string); }
export function rpgErrorLine(reason: Refusal): string;   // friendly, ready-to-show copy (section 6.3)
```

Every transaction either resolves or rejects with an `RpgError`. Expected "not now" outcomes that a screen
must render (`blocked`, cannot afford) are return values, not errors.

### 3.2 Document types

Shapes are in section 5. Exported names: `Campaign`, `HeroDoc`, `OrdersDoc`, `AssistsDoc`, `MatDoc`,
`StepsDoc`, `ExpeditionDoc`, `ExpeditionPatch`, `RunDoc`, `RunOrigin`, `SealDoc`, `FlagsDoc`, `QuestDoc`,
`StationDoc`, `PlaqueDoc`, `TimerDoc`, `YarnDoc`, `CodexDoc`, `ReceiptDoc`, `GrantReceipt`, `RewardReceipt`.

```ts
export interface GrantReceipt {
  key: string; duplicate: boolean;                 // duplicate: this key had already been applied
  xp: number; level: { from: number; to: number }; unlocks: Unlock[];
  items: Record<MemberId, string[]>;               // new item uids per owner
  mats: Record<MemberId, Record<Id, number>>;
  flags: Record<string, number>; codexNew: { kind: CodexKind; id: Id }[];
  yarnId?: string; took: MemberId[]; joint: boolean;
}
export interface RewardReceipt { shells: number; pearls: number; bondXp: number; duplicate: boolean; resting: boolean }
```

### 3.3 Gate component (the kit's only UI)

```tsx
export function RpgGate(p: {
  children: ReactNode;
  whenNone?: ReactNode;          // shown when there is no campaign yet; default: children (rpg-hub and rpg-hero
                                 // render their own "begin" flow), other features pass a link back to the hub
}): JSX.Element;
```

Every `rpg-*` feature wraps its `App` in `<RpgGate>`. States:

| State | Renders |
|---|---|
| loading (first cache read, milliseconds) | `Screen` with three `Skeleton` rows; no spinner |
| needs-update | `Screen title="The Gentle Latitudes"` with `EmptyState` (icon 🧭, title "Update to keep adventuring", body "Your other half is on a newer chart. Refresh and you are right back on the line."), a primary `Button` "Refresh" in the footer, and a ghost `Button` "Back home" (`nav.home()`). Nothing is written while this shows |
| none | `whenNone` or `children` |
| ready | `children` |

"Refresh" asks the service worker registration to update, then reloads the page. This one `location.reload()`
lives in `RpgGate.tsx`; if `docs/api/` documents a shell update call by build time, use that instead.

`RpgGate` also mounts the kit's background sync (section 4.12) and sets presence (section 4.3). Features do
not call either themselves.

### 3.4 Hooks

All hooks are live, read from the local cache, and never trigger network waits. Until `useCampaign().status`
is `'ready'` the others return their empty value.

```ts
export function useCampaign(): { campaign: Campaign | null; status: 'loading' | 'none' | 'ready' | 'needs-update' };

export function useRpgSettings(): {             // effective values after consent switches are applied
  pace: 'daily' | 'weekends'; tuning: Tuning; openTable: boolean;
  dontWaitForMe: boolean; partnerSaysDontWait: boolean };

export function useParty(): {
  level: number; xp: { into: number; toNext: number };
  seat: Seat | null;                            // null until I have a Tender
  me?: HeroBuild; partner?: HeroBuild;          // partner is undefined when Fray fills the place
  fray: boolean;                                // the second place is Fray's loaned kit
  stats(memberId: MemberId): HeroStats | undefined;     // undefined while content loads
  snapshot(expeditionId?: string): PartySnapshot | undefined;   // what a battle would start with right now
  partnerHere: boolean;                         // partner is in the Adventure (with a 20 s grace)
  partnerAshore: boolean;
  waitsForPartner: boolean;                     // false when Ashore, don't-wait, no Tender or unpaired
};

export function useItems(f?: { ownerId?: MemberId; slot?: Slot }): ItemInstance[];        // newest first
export function useEquipped(memberId: MemberId): Partial<Record<Slot, ItemInstance>>;
export function useMaterials(memberId?: MemberId): Record<Id, number>;                   // default me; never negative
export function useSteps(): { banked: number; cap: number; freeNow: boolean; nextDay: boolean };
        // banked already includes Steps earned since the document was last written; nextDay: banked < cap
export function useExpedition(id?: string): ExpeditionDoc | undefined;                   // default: the active story one
export function useReachable(expeditionId?: string): {
  nodes: MapNode[];                             // nodes that can be opened or voted for now
  myVote?: string; partnerVoted: boolean;       // partner's pick stays hidden until the fork resolves
  resolvesAt?: number;                          // defined while my vote waits
  openRunId: string | null };
export function useRun(runId: string): RunDoc | undefined;
export function useTogetherGate(runId: string): { state: 'open' | 'ready' | 'waiting' | 'released'; until?: number };
export function useStations(): Record<StationId, { level: number; progress: Record<Id, number> }>;
        // level 1 and {} for every station that has no document
export function useTimers(kind?: Id): TimerDoc[];                                        // running first, then newest
export function useFlags(chapterId: Id): Record<string, number>;
export function useQuest(questId: Id): QuestDoc | undefined;
export function useQuests(): QuestDoc[];
export function useYarn(o?: { chapterId?: Id; limit?: number; since?: number }): YarnEntry[];   // newest first, limit 50
export function useCodex(kind: CodexKind): Record<Id, { firstAt: number; by: MemberId | 'both'; count: number }>;
export function useCounters(): Record<Counter, number>;
export function useAssists(memberId?: MemberId): { tokens: { id: string; skillId: Id; bankedAt: number }[]; cap: 1 | 2 };
export function useReceipt(key: string): GrantReceipt | undefined;                       // e.g. 'run.' + runId
export function onRpgMoment(cb: (m: RpgMoment) => void): () => void;                     // local, this phone only
export type RpgMoment =
  | { t: 'level-up'; from: number; to: number; unlocks: Unlock[] }
  | { t: 'drops'; receipt: GrantReceipt } | { t: 'line-tied'; chapterId: Id }
  | { t: 'partner-arrived' } | { t: 'round-resolved'; runId: string; byMe: boolean };
```

### 3.5 Courtesy seals

```ts
export interface SealedPair<T> {
  status: 'draft' | 'mine-sealed' | 'theirs-sealed' | 'both';   // feeds rpg-ui's SealedPairPanel directly
  mine?: { payload: T; locked: boolean };
  theirsLocked: boolean;
  theirsByFray: boolean;                 // their lock was written by Fray (payload is not theirs)
  theirs?: T;                            // defined only when both are locked, or when o.open is true
  bothLocked: boolean;
  canUnlock: boolean;                    // mine locked and theirs not
  draft(p: T): void;                     // saved after 600 ms of quiet; survives a reload
  lock(p: T): Promise<void>;
  unlock(): Promise<void>;               // rejects with RpgError('stale') once both are locked
}
export function useSealedPair<T>(contextId: string, o?: {
  open?: boolean;                        // show the partner's draft and lock live (open table)
  strict?: boolean;                      // server-enforced seal plus a private draft (Deep Coals, "unsaid")
  epoch?: number;                        // a seal with a different epoch counts as absent (battle rounds)
  runId?: string;                        // lets finishRun sweep this seal away
}): SealedPair<T>;

export function sealCtx(kind: 'plan' | 'vote' | 'route' | 'kettle' | 'knack' | 'pick' | 'name' | 'potluck',
  ...parts: (string | number)[]): string;       // stable id, at most 40 chars (long inputs are hashed)
```

Usage (a Crossroads vote in `rpg-story`):

```tsx
const vote = useSealedPair<{ optionId: Id }>(sealCtx('vote', run.id, beat.id), { runId: run.id });
<SealedPairPanel state={vote.status} partnerName={partnerHero.name}
  mine={vote.mine && <OptionChip id={vote.mine.payload.optionId} />}
  theirs={vote.theirs && <OptionChip id={vote.theirs.optionId} />}
  onSeal={() => vote.lock({ optionId: picked })} onUnseal={vote.canUnlock ? vote.unlock : undefined} />
```

### 3.6 Battle driver

```ts
export interface PlanPayload { actions: Action[]; signal?: Signal;
  assist?: { round: 0 | 1 | 2; tokenId: string; targets: string[] } }   // trigger the absent partner's Banked Assist

export function useBattleDriver(runId: string): {
  run: RunDoc | undefined;
  status: 'loading' | 'starting' | 'plan' | 'resolving' | 'done' | 'needs-update';
  tempo: Tempo;                            // what the next exchange will be, as far as this phone can tell
  maxActions: 1 | 3;                       // 1 in Live, 3 otherwise
  plan: SealedPair<PlanPayload>;           // context sealCtx('plan', runId), epoch = run.battle.round
  canFray: boolean;                        // Fray may hold the partner's end now (section 4.9)
  frayMode: boolean; setFrayMode(on: boolean): void;    // keep asking Fray each exchange in this fight
  continueWithFray(): Promise<void>;       // seals a Fray lock in the partner's place for this exchange
  bankAssist(skillId: Id): Promise<void>;  // bank one of MY equipped skills for my partner to trigger later
  unbankAssist(tokenId: string): Promise<void>;
  partnerAssists: { id: string; skillId: Id }[];        // tokens I may trigger while Fray holds their end
  eventsToPlay: BattleEvent[];             // the last exchange if this phone has not played it yet, else []
  playingFrom: number;                     // first round number of eventsToPlay
  missedExchanges: number;                 // exchanges resolved since this phone last acknowledged, minus one
  ackPlayed(round: number): void;          // this phone has shown everything up to this round
  waitingOffline: boolean;                 // both plans are in but this phone cannot reach the server
};
```

### 3.7 Transactions

```ts
export const rpg: {
  // campaign and heroes
  createCampaign(): Promise<void>;
  createHero(b: Omit<HeroBuild, 'memberId' | 'equip'>): Promise<void>;
  updateHero(patch: Partial<Pick<HeroBuild, 'name' | 'look' | 'temperaments' | 'traits' | 'skillIds'
    | 'knownSkillIds' | 'path'>>): Promise<void>;
  setOrders(o: StandingOrders): Promise<void>;
  setSettings(p: { pace?: 'daily' | 'weekends'; tuning?: Tuning; openTable?: boolean; dontWaitForMe?: boolean }): Promise<void>;
  pickKnack(level: 8 | 16 | 24, knackId: Id): Promise<void>;
  passSway(to: MemberId | null): Promise<void>;
  tieLine(chapterId: Id): Promise<void>;
  nameStar(chapterId: Id, name: string): Promise<void>;

  // expeditions and runs
  startExpedition(i: { chapterId: Id; index: number; kind: 'story' | 'far' | 'short' }): Promise<string>;
  voteRoute(expeditionId: string, fromNodeId: string | null, nodeId: string): Promise<void>;   // any fork, any time
  openNode(expeditionId: string, nodeId: string): Promise<
    | { runId: string; nodeId: string; decidedBy: 'only' | 'agreed' | 'solo' | 'turn' | 'coin'; resumed: boolean }
    | { blocked: 'steps' }
    | { blocked: 'vote'; until: number }
    | { blocked: 'waiting'; runId: string; until: number }>;
  openRun(i: { kind: NodeKind; defId: Id; origin: RunOrigin; returnTo: string; together?: boolean; key?: string }): Promise<string>;
  patchRun(runId: string, fn: (r: RunDoc) => Pick<RunDoc, 'scene'> | null): Promise<void>;    // scene progress only
  patchExpedition(expeditionId: string, fn: (e: ExpeditionDoc) => ExpeditionPatch | null): Promise<void>;
  finishRun(runId: string, outcome: { result: string; bundle: Bundle; took?: MemberId[];
    yarn?: Record<string, string | number>; expedition?: ExpeditionPatch }): Promise<GrantReceipt>;
  leaveExpedition(expeditionId: string): Promise<void>;                       // Far Lines only

  // grants and exchanges
  grant(bundle: Bundle, key: string, o?: { to?: 'each' | MemberId; yarn?: Omit<YarnEntry, 'id' | 'at'> }): Promise<GrantReceipt>;
  spendMaterials(cost: Record<Id, number>, key: string): Promise<boolean>;    // my materials; false = cannot afford
  exchange(i: { key: string; cost: Record<Id, number>; bundle: Bundle; to?: 'me' | 'each' }): Promise<GrantReceipt | null>;
  buy(i: { key: string; shells: number; bundle: Bundle; moduleId: string; itemRef: string }): Promise<GrantReceipt | 'short' | 'offline'>;

  // gear
  equip(slot: Slot, uid: string | null): Promise<void>;
  gift(uid: string, note?: string): Promise<void>;
  breakDown(uid: string): Promise<Bundle>;
  upgrade(uid: string): Promise<boolean>;                                     // +1 to +3; false = cannot afford
  pledge(i: { key: string; kind: Id; myCost: Record<Id, number>; partnerCost: Record<Id, number>;
    bundle: Bundle; payload?: Record<string, string | number> }): Promise<string>;     // two-key: start, my half paid
  addHalf(pledgeId: string): Promise<GrantReceipt | null>;                    // partner's half; null = cannot afford
  cancelPledge(pledgeId: string): Promise<void>;                              // starter only, before the second half

  // timers, stations, quests
  startTimer(t: Omit<TimedTask, 'startedAt'> & { id?: string }): Promise<string>;
  sendOff(timerId: string): Promise<void>;
  claimTimer(timerId: string): Promise<Bundle | null>;
  contribute(stationId: StationId, part: { shells?: number; mats?: Record<Id, number> }, key: string): Promise<{ leveledTo?: number }>;
  setFlag(chapterId: Id, flag: string, n?: number): Promise<void>;            // default 1
  bumpFlag(chapterId: Id, flag: string, by?: number): Promise<void>;          // atomic counter
  questStep(questId: Id, stepId: Id, o?: { by?: MemberId | 'both'; done?: boolean }): Promise<void>;

  // yarn and codex
  say(entry: Omit<YarnEntry, 'id' | 'at'>): Promise<void>;
  discover(kind: CodexKind, id: Id, by?: MemberId | 'both'): Promise<{ first: boolean }>;
};
```

### 3.8 Platform adapters and links

```ts
export const rpgMoments: {
  nodeDone(runId: string, moduleId: string): Promise<RewardReceipt>;     // quest.scene + day stamp, for a partner who took part
  jointAct(pairId: string, moduleId: string): Promise<RewardReceipt>;    // my half of a pair.play; the pair is noted for my partner
  firstTry(moduleId: string): Promise<RewardReceipt>;
  milestone(id: 'chapter' | 'finale' | 'level' | 'splice-book', n?: number | string): Promise<void>;
  waiting(kind: 'plan' | 'vote' | 'together' | 'two-key' | 'kettle', tag: string, link: string): Promise<void>;
  resolved(tag: string): Promise<void>;
  tell(kind: 'gift' | 'waymark' | 'errand-back' | 'flag-up', o: { link: string; line: string }): Promise<void>;
  post(kind: string, line: string, o?: { weight?: 1 | 2 | 3; dedupeKey?: string; link?: string }): Promise<void>;
  bump(stat: Counter, n?: number): void;
  spendShells(amount: number, moduleId: string, itemRef: string): Promise<'ok' | 'short' | 'offline'>;
};

export const rpgLinks: {
  hub(): string; hero(memberId?: MemberId, tab?: 'sheet' | 'skills' | 'orders' | 'knacks'): string;
  expedition(id?: string): string; run(r: Pick<RunDoc, 'id' | 'kind'>): string;
  gear(uid?: string): string; lodge(station?: StationId): string; slate(): string;
  yarn(entryId?: string): string; fishing(): string; galley(): string;
  parse(path: string): { moduleId: string; rest: string } | null;
};

export function migrate<T>(collection: CollectionKey, doc: unknown): T;   // pure; throws NewerThanMe or RpgError('invalid')
export class NewerThanMe extends Error {}
```

Link table (the contract the features' routers must honour; all built with `link()` from `@/core/nav`):

| Call | Path |
|---|---|
| `hub()` | `/f/rpg-hub` |
| `hero(m, tab)` | `/f/rpg-hero/h/{memberId}` and `/f/rpg-hero/h/{memberId}/{tab}`; `m` defaults to me |
| `expedition(id)` | `/f/rpg-expedition` (the active one) or `/f/rpg-expedition/e/{id}` |
| `run({ id, kind })` | `untangle`, `knotty`, `snarl` → `/f/rpg-battle/r/{id}` · `scene`, `tieup` → `/f/rpg-story/r/{id}` · `camp` → `/f/rpg-campfire/r/{id}` · `trader`, `cache` → `/f/rpg-expedition/r/{id}` |
| `gear(uid)` | `/f/rpg-gear` or `/f/rpg-gear/item/{uid}` |
| `lodge(station)` | `/f/rpg-lodge` or `/f/rpg-lodge/s/{station}` |
| `slate()` · `yarn(id)` · `fishing()` · `galley()` | `/f/rpg-quests` · `/f/rpg-chronicle` or `/f/rpg-chronicle/e/{id}` · `/f/rpg-fishing` · `/f/rpg-galley` |

### 3.9 Testing entry point

```ts
// @/kits/rpg-save/testing
export function createFakeServer(o?: { autoDeliver?: boolean }): FakeServer;
export interface FakeServer {
  client(member: { id: string; name: string }): FakeClient;      // own cache, own outbox
  deliver(): void;                    // push every pending change to every online client
  docs(coll: string): { id: string; rev: number; data: unknown }[];
  clock: { now(): number; set(ms: number): void; advance(ms: number): void };
}
export interface FakeClient { db: DbLike; setOnline(on: boolean): void; presence: { set(p: PartnerPresence): void } }
export function makeKit(c: FakeClient, o?: { today?: () => DayKey; content?: ContentIndex; port?: Partial<RpgPlatform> }): Kit;
export interface Kit { rpg: typeof rpg; rpgMoments: typeof rpgMoments; read: Selectors; driver(runId: string): DriverCore }
export function seedCampaign(s: FakeServer, o?: { level?: number; heroes?: 1 | 2; expedition?: boolean }): { a: Kit; b: Kit };
```

`DbLike` is the subset of `@/core/sdk`'s `db` this kit uses: `get, list, load, set, merge, inc, del, batch,
subscribe`. The fake implements per-document `rev`, `ifRev` (0 = must not exist), all-or-nothing batches,
`ConflictError`, `OfflineError` for CAS while offline, and a durable outbox for plain writes.

### 3.10 Usage examples

A feature playing a run (`rpg-campfire`):

```tsx
export default function App() {
  return <RpgGate whenNone={<BackToHub />}><Routes /></RpgGate>;
}
function CampRun({ runId }: { runId: string }) {
  const run = useRun(runId); const nav = useNav();
  async function done(bundle: Bundle, took: MemberId[]) {
    const receipt = await rpg.finishRun(runId, { result: 'cleared', bundle, took, yarn: { tale: 'short' } });
    const chips = await rpgMoments.nodeDone(runId, 'rpg-campfire');
    showSummary(receipt, chips, () => goTo(run!.returnTo));
  }
  ...
}
// returnTo and every rpgLinks value is a full app path; open it with the nav facade:
function goTo(path: string) { const p = rpgLinks.parse(path); if (p) nav.open(p.moduleId, p.rest); }
```

Opening a node (`rpg-expedition`):

```ts
const r = await rpg.openNode(exp.id, node.id);
if ('blocked' in r) {
  if (r.blocked === 'steps') showStepsSheet();
  else if (r.blocked === 'vote') toast(strings.voteIn(until(r.until)));
  else showTogetherCard(r.runId, r.until);              // may still enter the run to get ready
} else goTo(rpgLinks.run({ id: r.runId, kind: nodeOf(r.nodeId).kind }));   // r.nodeId may differ from the tap
```

A battle screen (`rpg-battle`) needs only the driver:

```tsx
const d = useBattleDriver(runId);
// animate d.eventsToPlay, then d.ackPlayed(d.run.battle.round)
// plan UI: d.plan.lock({ actions, signal }); if (!partnerHere && d.canFray) <Button onClick={d.continueWithFray}>
// when d.status === 'done': rpg.finishRun(runId, { result: d.run.battle.state.outcome, bundle })
```

---

<!--PART2-->
