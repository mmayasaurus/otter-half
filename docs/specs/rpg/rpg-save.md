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

export type Seat = 'a' | 'b';                  // battle unit uids of the two heroes; 'a' created the campaign. Seats are the one
                                               // stable order of the pair everywhere in the Adventure (art, names, Splices)
export type StationId = 'workbench' | 'galley' | 'chart-table' | 'glasshouse' | 'bunkroom' | 'hearth';
export type DayKey = string;                   // 'YYYY-MM-DD', the member's local day from the platform
export type CodexKind = 'splice' | 'looseEnd' | 'recipe' | 'fish' | 'legend';
export type Counter = 'rpg.nodes' | 'rpg.settled' | 'rpg.together' | 'rpg.splices' | 'rpg.insync'
  | 'rpg.flourishes' | 'rpg.chapters' | 'rpg.kettle' | 'rpg.fish' | 'rpg.meals';

export type Refusal = 'offline' | 'needs-update' | 'not-found' | 'not-yours' | 'stale' | 'short' | 'full'
  | 'not-available' | 'invalid';
export class RpgError extends Error { reason: Refusal; constructor(reason: Refusal, detail?: string); }
export function rpgErrorLine(reason: Refusal): string;   // friendly, ready-to-show copy (section 6.1)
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

`RpgGate` also mounts the kit's background sync (section 4.13) and sets presence (section 4.3). Features do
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
export function useOrders(memberId?: MemberId): StandingOrders | undefined;               // default me
export function useSteps(): { banked: number; cap: number; freeNow: boolean; nextDay: boolean; offPathToday: number };
        // banked already includes Steps earned since the document was last written; nextDay: banked < cap
export function useExpedition(id?: string): ExpeditionDoc | undefined;                   // default: the active story one
export function useReachable(expeditionId?: string): {
  nodes: MapNode[];                             // nodes that can be opened or voted for now
  myVote?: string; partnerVoted: boolean;       // partner's pick stays hidden until the fork resolves
  resolvesAt?: number;                          // defined while my vote waits
  openRunId: string | null };
export function useRun(runId: string): RunDoc | undefined;
export function useOpenRuns(): RunDoc[];                                      // newest first
export function useWaitingOnMe(): { runId: string; ctx: string }[];           // the partner's half is locked, mine is not
export function useTogetherGate(runId: string): { state: 'open' | 'ready' | 'waiting' | 'released'; until?: number };
export function useStations(): Record<StationId, { level: number; progress: Record<Id, number> }>;
        // level 1 and {} for every station that has no document
export function usePlaques(stationId?: StationId): PlaqueDoc[];                          // oldest first
export function useTimers(kind?: Id): TimerDoc[];                                        // running first, then newest
export function useFlags(chapterId: Id): Record<string, number>;
export function useQuest(questId: Id): QuestDoc | undefined;
export function useQuests(): QuestDoc[];
export function useYarn(o?: { chapterId?: Id; limit?: number; since?: number }): YarnEntry[];   // newest first, limit 50
export function useCodex(kind: CodexKind): Record<Id, { firstAt: number; by: MemberId | 'both'; count: number }>;
export function useCounters(): Record<Counter, number>;
export function useAssists(memberId?: MemberId): { tokens: { id: string; skillId: Id; bankedAt: number }[]; cap: 1 | 2 };
export function useReceipt(key: string): GrantReceipt | undefined;                       // e.g. 'run.' + runId
export function useReceipts(f: { kinds: ReceiptDoc['kind'][]; since?: number; by?: MemberId }):
  { key: string; kind: ReceiptDoc['kind']; at: number; by: MemberId; made?: 'item' | 'other' }[];   // newest first; `made`
        // is set on 'exchange' and 'pledge': 'item' is a craft at the Workbench, 'other' is cooking or a trade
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
  canFray: boolean;                        // Fray may hold the partner's end now (section 4.10)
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
  pickKnack(level: 8 | 16 | 24, knackId: Id, o?: { swayTo?: MemberId | null }): Promise<void>;   // swayTo: same write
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
  pack(expeditionId: string, counts: Record<Id, number>): Promise<boolean>;                   // my materials aboard, once; false = cannot afford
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
  dayDone(moduleId: string): Promise<RewardReceipt>;                     // quest.scene + day stamp for a sitting without a run
                                                                         // (lodge, fishing, galley); once per module, member and day
  jointAct(pairId: string, moduleId: string): Promise<RewardReceipt>;    // my half of a pair.play; the pair is noted for my partner
  firstTry(moduleId: string): Promise<RewardReceipt>;
  milestone(id: 'chapter' | 'finale' | 'level' | 'splice-book', n?: number | string): Promise<void>;
  waiting(kind: 'plan' | 'vote' | 'together' | 'two-key' | 'kettle', tag: string, link: string): Promise<void>;
  resolved(tag: string): Promise<void>;
  tell(kind: 'gift' | 'waymark' | 'errand-back' | 'flag-up', o: { link: string; line: string }): Promise<void>;
  post(kind: string, line: string, o?: { weight?: 1 | 2 | 3; dedupeKey?: string; link?: string }): Promise<void>;
  bump(stat: Counter, n?: number): void;
  spendShells(amount: number, moduleId: string, itemRef: string, key?: string): Promise<'ok' | 'short' | 'offline'>;
        // with a key, asking again never spends twice
};

export const rpgLinks: {
  hub(): string; hero(memberId?: MemberId, tab?: 'sheet' | 'skills' | 'growth' | 'orders' | 'knacks'): string;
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
// animate d.eventsToPlay; when the playback has ENDED, d.ackPlayed(d.run.battle.round) (earlier, a reload would lose it)
// plan UI: d.plan.lock({ actions, signal }); if (!partnerHere && d.canFray) <Button onClick={d.continueWithFray}>
// when d.status === 'done': rpg.finishRun(runId, { result: d.run.battle.state.outcome, bundle })
```

---

## 4. Rules and mechanics

### 4.1 The transaction pattern (every write in section 3.7 follows it)

```
tx(name, key, derive):
  for attempt in 1..4:
    1. if needsUpdate()                      -> throw RpgError('needs-update')      (nothing written)
    2. if key and receipts/{key} is in cache -> return its stored result, duplicate: true
    3. snap = fresh read of every document the transaction touches (through migrate, section 4.2)
    4. plan = derive(snap)                   -> { ops, result } | throw RpgError(...)   (pure, no I/O)
    5. ops = [ ...guarded ops carrying ifRev, set receipts/{key} with ifRev: 0, ...increments and plain sets ]
    6. await db.batch(ops)                   -> all or nothing
         ok            -> run post-commit effects (best effort, each idempotent) and return result
         OfflineError  -> throw RpgError('offline')
         ConflictError -> wait for the next change on a touched collection or 1,500 ms, whichever comes
                          first, then go to 1. NOTHING from this attempt is reused: not the ops, not the
                          rolls, not the result.
  throw RpgError('stale')
```

Rules that follow from it:

1. **Idempotent.** A key names one logical act: `run.{runId}`, `joint.{pairId}`, `timer.{id}`,
   `break.{uid}`, `spend.{callerKey}`, `grant.{callerKey}`, `x.{callerKey}` (exchange), `buy.{callerKey}`,
   `pledge.{callerKey}`, `plaque.{callerKey}`. Keys and caller keys match `[A-Za-z0-9._-]{1,64}`; the key is
   the receipt's document id. Calling any transaction again with the same key returns the first result.
2. **Guarded.** Any document whose current value was read to decide the outcome is written with `ifRev`.
   Increments (`inc`) never carry a guard and are only issued inside a batch that carries the receipt.
3. **Never retry a stale write.** After a conflict the transaction re-reads and re-derives. A transaction
   whose precondition no longer holds after the re-read (the partner already opened that node, already
   claimed that timer) returns the partner's result, not an error.
4. **Single-document owner writes** (`updateHero`, `setOrders`, `bankAssist`, `equip`) use the same loop
   without a receipt: the write is its own idempotence (setting the same value twice is harmless).
5. **Plain writes** (seals, `say`, `setFlag`, `bumpFlag`, `questStep`, `discover`) are optimistic, work
   offline, and are only refused by the needs-update guard.
6. Batches stay under 100 operations and 1 MB: a bundle may carry at most 12 items, 8 material kinds, 16 flags and 10
   codex marks; `derive` throws `RpgError('invalid')` beyond that.
7. A batch never contains `inc` on a document that might not exist without a preceding
   `merge { v, ...identity fields }` on the same document in the same batch (merge creates it). The SDK's `inc` would create
   the document too, but without `v` and the identity fields.

### 4.2 Versions, migrations and the newer-than-me guard

- Every document carries `v`. `DOC_V[collection]` is the version this build writes.
- `MIGRATIONS[collection]` is an array of pure functions; entry `i` turns a `v = i + 1` document into
  `v = i + 2` and returns a new object. `migrate(collection, doc)` applies every hop from `doc.v` to
  `DOC_V[collection]` in order. A document with no integer `v >= 1` throws `RpgError('invalid')`; hooks skip
  such a document and log once in dev builds. `doc.v > DOC_V[collection]` throws `NewerThanMe`.
- **Lazy, on read.** All reads go through `read(coll, id)`: cache lookup, then `migrate`, memoised on
  `coll/id/rev`. A document that needed a hop is written back once, in the background, with
  `db.set(coll, id, migrated, { ifRev: doc.rev })`. `ConflictError` is ignored (the partner's phone did it, or
  the document moved on); offline, the write-back waits. Write-backs are spaced 50 ms apart, at most 40 per
  session start, so a big migration never floods the outbox.
- **Additive fields need no bump:** readers use `doc.field ?? default`. Section 5 marks every optional field.
- **Frozen fixtures.** `fixtures/v{n}/{collection}.json` holds at least two real-shaped documents per
  collection per shipped version and is never edited after release. The test migrates each to latest and
  runs it through the hand-written shape guard `isValid[collection]` (no schema library at runtime).
- **Breaking hops** set `campaign.minClientV` inside the campaign migration.
- **The guard.** `needsUpdate()` is true when any of these holds for a loaded `rpg-save` document:
  `doc.v > DOC_V[coll]`; `campaign.minClientV > CLIENT_V`; `campaign.engineV > ENGINE_V`;
  `campaign.contentV > CONTENT_V`; an open run's `battle.engineV > ENGINE_V`. While true: `useCampaign`
  reports `needs-update`, `RpgGate` shows the update screen, every transaction and every plain write throws
  `RpgError('needs-update')` before touching the SDK, and no write-back runs.
- When this build is the newer one (`ENGINE_V > campaign.engineV` or `CONTENT_V > campaign.contentV`), the
  background sync raises both fields on the campaign with CAS. Open battles keep running: the resolver always
  uses the engine it has and stamps `battle.engineV` with it (overview decision R3).

### 4.3 Presence and derived facts

- While `RpgGate` is mounted the kit calls `setPresence({ rpg: 1 })`, and `setPresence({ rpg: null })` on
  unmount. `useBattleDriver`, and the run screens of `rpg-story` and `rpg-campfire` through `useRun`, also
  set `rpgRun: runId` (cleared on unmount).
- `partnerHere` = partner presence is online and `state.rpg === 1`, **or** that was true less than
  `PRESENCE_GRACE_MS` ago (moving between two `rpg-*` features remounts the gate; the grace hides the gap).
- `partnerInRun(runId)` = online and `state.rpgRun === runId` (no grace).
- `partnerAshore` comes from the platform port (section 4.14); false if the platform has no away mode.
- `waitsForPartner` = paired, partner has a Tender, partner is not Ashore, and partner's id is not in
  `campaign.settings.dontWaitFor`.
- No hook or return value exposes `lastSeen` or any duration of absence.

### 4.4 Seats, the party snapshot and Fray's place

- `campaign.seats.a` is the member who created the campaign; `seats.b` is set (CAS) when the other member
  creates their Tender. Seats never change. In every battle the heroes' unit uids are `'a'` and `'b'`.
- `createHero` requires a campaign (it calls `createCampaign` first), writes `heroes/{me}` with `ifRev: 0`,
  and in the same batch writes `orders/{me}` (`defaultOrders(c, calling, level)` from `rpg-content`), `steps/{me}` (3 banked) and
  `assists/{me}` (empty). A second call is a no-op. The initial `equip` is `{}`.
- **Fallback Standing Orders** (`DEFAULT_ORDERS`, used only when content has none for a Calling):
  stance `steady`; rules, in order: `partnerFrazzled → rally → partner`,
  `selfPoiseBelow 35 → guard → self`, `always → basic → threatening`.
- **Fray's place.** If only one Tender exists (partner unpaired, or paired without a Tender), the party's
  second hero is a deterministic loan: `memberId: 'fray'`, name "Fray", the Calling at index
  `rollInt(campaign.seed, 'fray|calling', 5)` of the five Callings other than mine (in `CallingId`
  declaration order), all four traits 1, and, so the loan keeps up with the party, `rpg-content`'s helpers at the **current party
  level**: `knownSkillIds = knownSkillsAt(c, calling, level)`, `skillIds = defaultLoadout(c, calling, level)`, orders =
  `defaultOrders(c, calling, level)`. No gear, a fixed neutral `look`. Screens never draw
  that look: when `useParty().fray` is true they draw the Fray mascot. Fray's place earns no loot, no
  materials and no Pearls, never waits, never votes, and disappears the moment the partner's Tender exists
  (open runs keep the party they started with).
- `snapshot(expeditionId?)` builds the engine's `PartySnapshot`: `level = levelFromXp(partyXp).level`;
  heroes in seat order with `stats = deriveStats(build, level, equipped, campaign.knacks, c, partnerEquipped)` (the last
  argument is what switches Twins and gifts on; `useParty().stats` passes it too);
  `tether` and `buffs` from the expedition (0 and `[]` without one); `tuning` = the effective tuning.
- **Effective settings.** `tuning` is `'gentler'` if `settings.tuning === 'gentler'` (one partner asking is
  enough); `'knottier'` only if `settings.tuning === 'knottier'` **and** the mutual switch
  `custom.rpg.knottier` is active; otherwise `'standard'`. `openTable` is true only if `settings.openTable`
  and `custom.rpg.open-table` is active. `setSettings({ dontWaitForMe })` adds or removes only my own id.

### 4.5 Steps

- One `steps/{memberId}` document per partner, written only by its owner.
- **Accrual is derived, then stored on the next spend:**

```
accrue(doc, today, cap):
  if no doc              -> { banked: 3, day: today }
  d = max(0, dayDiff(doc.day, today))              // whole local days
  if d == 0              -> unchanged
  banked = max(doc.banked, min(cap, doc.banked + 3 * d));  day = today
```

  `cap = STEPS_CAP[campaign.settings.pace]`. Switching from weekends to daily never removes banked Steps
  (the `max` keeps them); they simply stop growing until they drop below 9. A clock that moves backwards
  earns nothing and loses nothing.
- **A Step is charged per node, not per run.** `expedition.paid` lists node ids whose Step has been paid or
  waived; re-opening a node after a regroup is free.
- **A node costs 0 Steps when** any of: the partner is here right now (`partnerHere` and they have a
  Tender); the node is a Together moment; the expedition's kind is `far`; the node is already in `paid`.
  Otherwise it costs the opener 1 Step. With 0 banked the answer is `{ blocked: 'steps' }`: no Step, run or
  expedition write. At a fork the pick is still sealed (4.6 rule 1).
- `useSteps().freeNow` mirrors the first condition, so the map can show the free state before a tap.
- Off-path runs never cost Steps. The opener's `offPathN` for today is counted on `steps/{me}`; an off-path
  run opened when `offPathN >= OFF_PATH_FULL_XP_RUNS` gets `xpPct: 50`, otherwise 100. Runs opened while the
  partner is here, and Together runs, are not counted and always get 100. The percentage is stored on the
  run when it opens.

### 4.6 Route votes

A **fork** is the set of nodes reachable now: `map.start` when `expedition.at` is null, else the `next` of
the node at `expedition.at`. Votes are courtesy seals with context `sealCtx('route', expeditionId, at ??
'start')` and payload `{ nodeId }`.

1. Tapping a reachable node calls `openNode`, which first locks my vote for that fork. `voteRoute` locks a
   vote for **any** fork on the map at any time (planning ahead); a vote can be changed until its fork
   resolves. A vote naming a node that is not in the fork is ignored.
2. One reachable node: no vote, `decidedBy: 'only'`.
3. Both votes locked and equal: `'agreed'`.
4. Both locked and different: if `expedition.lastRouteWonBy` is one of the partners, the **other** partner's
   pick wins (`'turn'`); otherwise a keyed coin decides (`'coin'`):
   `rollInt(campaign.seed, rollKey('exp', expeditionId, row, 'party', 'pick'), 2)`, 0 = seat a's pick.
   Either way `lastRouteWonBy` becomes the partner whose pick was used. Sway never applies to routes.
5. Only my vote is locked. It stands at once (`'solo'`) if `waitsForPartner` is false, **or** the fork has
   been reachable for `ROUTE_WAIT_MS` (`now >= expedition.forkSince + ROUTE_WAIT_MS`), **or** the partner is
   not online in the app and `ROUTE_WAIT_WHEN_PARTNER_OFFLINE` is false. Otherwise `openNode` returns
   `{ blocked: 'vote', until: forkSince + ROUTE_WAIT_MS }` and sends one `vote` notice for the expedition.
6. The winning node is opened even when it is not the node that was tapped; the result's `nodeId` says which.
7. Route seals are swept when the expedition ends.
8. When both partners tap at once, their picks can cross and both calls answer `'vote'`. A mounted gate opens the way as soon as both picks are
   in, if this phone's pick was a tap (`{ nodeId, go: true }`) and not a `voteRoute`.
9. After a regroup both picks of that fork are deleted, and a node already in `paid` opens directly: no vote, `decidedBy: 'solo'`,
   `lastRouteWonBy` unchanged.

### 4.7 The run contract

**Together moments.** A node is one when its kind is `snarl` or `tieup`, or its `tags` include
`'together'` (packs tag Crossroads scenes). An off-path run is one when `openRun` is given `together: true`.

**`startExpedition`.** Story and short expeditions: `chapterId` must be `campaign.chapterId`, `index` must
equal `campaign.expeditionsDone[chapterId] ?? 0`, and `campaign.expeditionId` must be null. The id is
`x-{chapterId}-{index}`; if it already exists the call returns that id. Far Lines: one at a time
(`campaign.farExpeditionId`), id `x-far-{campaign.farCount}`. The map is generated once with
`generateExpedition({ seed: campaign.seed, chapterId, index, kind, rules, chartLevel })` and stored whole.
Starting values: `at: null`, `forkSince: now`, `paws: pawsFor(party stats)` (3, or 4 with the Knack or item that says so), `grit: 0`, `tether: 0`, `supplies: {}`,
`buffs: []`, `paid: []`. One batch: expedition (`ifRev: 0`), campaign (`ifRev`), a Yarn entry
`expedition.set-out`. Starting costs nothing.

**`openNode(expeditionId, nodeId)`** (one transaction, re-derived on conflict):

```
1. expedition must be active, else RpgError('stale').
2. if expedition.openRunId -> return { runId: openRunId, nodeId: openNodeId, resumed: true, decidedBy: 'only' }
3. fork = reachable nodes; nodeId not in fork -> RpgError('stale')
4. route vote (4.6). Waiting -> return { blocked: 'vote', until }. Otherwise nodeId = the winner.
5. together = isTogether(node)
6. Step (4.5). Short -> return { blocked: 'steps' }.
7. run = { id: newId(), kind: node.kind, defId: node.defId, level: party level now,
           seedKey: campaign.seed + '|run:' + id, origin: { expeditionId, nodeId },
           returnTo: rpgLinks.expedition(expeditionId), status: 'open', together,
           openedBy: me, openedAt: now, xpPct: 100,
           waitUntil: together ? (waitsForPartner && !retry ? now + TOGETHER_WAIT_MS : now) : undefined }
   retry = nodeId was already in expedition.paid (they regrouped here before): no second day of waiting
8. batch: set runs/{id} (ifRev 0) · merge expeditions/{id} { openRunId, openNodeId, paid, lastRouteWonBy }
          (ifRev) · if a Step is charged: set steps/{me} with banked - 1, spent + 1 (ifRev)
9. after commit: if together and the gate is 'waiting' -> rpgMoments.waiting('together', run.id, link)
                 and return { blocked: 'waiting', runId, until: waitUntil }
   else return { runId, nodeId, decidedBy, resumed: false }
```

`{ blocked: 'waiting' }` is information, not a wall: the run exists, the caller shows the Together card,
and the partner who is here may enter the run to seal their own plan, vote or answer. Calling `openNode`
again later returns the same run (step 2), still as `blocked: 'waiting'` until the gate changes.

**The Together gate** (`useTogetherGate`, pure function `togetherGate(run, facts)`):

| State | When | Meaning |
|---|---|---|
| `open` | the run is not a Together moment | play at once; Fray may hold the other end |
| `ready` | Together, and the partner is in the Adventure | play it together |
| `released` | Together, partner not here, and `now >= run.waitUntil` or `waitsForPartner` is false | the partner who is here may continue with Fray |
| `waiting` | otherwise; `until = run.waitUntil` | get your part ready, or do something else |

The gate is derived on every read; nothing is written to release it. `waitUntil` is set once and never
extended. Waiting spends no Steps because Together nodes are free.

**`openRun`** creates an off-path run. `origin: { questId }`: at most one open run per quest; if
`quests/{questId}.runId` names an open run, that id is returned. `origin: { free: true }`: pass `key` to
make the call idempotent (`receipts/open.{key}` stores the run id). `xpPct` follows 4.5. `level` is the party
level now. Together runs get `waitUntil` and the `together` notice exactly as in `openNode`. `origin: { expeditionId, nodeId, then: true }`
is the second half of a stop they have passed (`rpg-expedition` 4.10): `nodeId` must be in `path`, else `invalid`; an open run of the same stop and
`defId` is returned; always `xpPct: 100`, never counted as off-path, and neither `at` nor `openRunId` moves. Without `then` an expedition origin is
`invalid`.

**`pack(expeditionId, counts)`** moves my materials into `supplies` in one batch: expedition (`ifRev`), receipt `pack.{expeditionId}.{me}` and the
stock. A repeat is `true` and moves nothing; `false` = cannot afford, nothing written; empty counts write nothing; `stale` when the trip is over;
`invalid` when `supplies` cannot hold it.

**`patchRun`** lets a scene or camp screen store its progress (`run.scene`) with CAS so either phone can
resume. The function receives the latest run and returns the new `scene` or null to leave it. `history`
is capped at 40 entries.

**`finishRun(runId, outcome)`** — the only way a run pays out:

```
1. run missing -> RpgError('not-found'). run.status == 'done' -> return receipt 'run.{runId}', duplicate: true.
2. Battle runs (kind untangle, knotty, snarl): run.battle.phase must be 'done' (else RpgError('invalid')).
   result = run.battle.state.outcome; took = run.battle.real. The caller's result and took are ignored.
   Other runs: result = outcome.result; took = outcome.took ?? [me], filtered to real members.
3. advances = result is neither 'regroup' nor 'withdrew'.
4. joint = took holds both partners.
5. xpBase = outcome.bundle.xp ?? (advances ? XP_REWARD[run.kind] : 0)          // XP_REWARD from rpg-engine
   xp = floor(floor(xpBase * (joint ? 125 : 100) / 100) * run.xpPct / 100)
6. Grant (4.8) of outcome.bundle to both real heroes, keyed rolls from run.id, foundBy = run.openedBy.
7. Yarn entry: kind 'run.' + run.kind ('run.regroup' when result is 'regroup'), by = joint ? 'both' : took[0],
   chapterId = chapterOf(run), data = { defId, result, runId, fray: joint ? 0 : 1, ...outcome.yarn }.
   A regroup has no result and keeps only `rounds` and `closest` of outcome.yarn. A trader or cache has no fray.
8. Expedition origin:
     advances -> at = nodeId, path += nodeId, openRunId = openNodeId = null, forkSince = now,
                 apply outcome.expedition (a battle run also sets tether = battle.state.tether itself);
                 take off the buffs this stop used up (below);
                 if nodeId == map.finale: status 'done', doneAt = now,
                 campaign.expeditionId (or farExpeditionId) = null, and for story/short kinds
                 campaign.expeditionsDone[chapterId] += 1
     otherwise -> openRunId = openNodeId = null, apply outcome.expedition (the node stays reachable and paid)
     then: true -> outcome.expedition, Tether and used-up buffs only, and only while the expedition is active, at == nodeId and
                 openRunId is null; nothing else moves
   Quest origin: quests/{questId}.runId = null.
9. Kind 'tieup' and advances: apply tieLine(chapterOf(run)) in the same batch (4.12); a no-op when that line is
   already tied or that chapter is not the current one.
10. Counters in the same batch: rpg.nodes +1 when advances; rpg.together +1 when joint; rpg.settled + the
    number of foe units with settled == true (battle runs).
11. joint: also set receipts/joint.run.{runId} (ifRev 0), unless `jointAct` has already written it, so each phone can claim its Pearl half (4.13).
12. batch: merge runs/{id} { status: 'done', doneAt, outcome: { result, bundleKey: 'run.' + id } } (ifRev)
           · set receipts/run.{id} (ifRev 0) · campaign merge (ifRev, only if pity, expedition, chapter or
           level-independent fields change) · inc campaign.partyXp · everything from steps 6 to 11
13. after commit (best effort): sweep seals whose runId is this run; rpgMoments.resolved(run.id);
    emit onRpgMoment 'drops' and, when the level rose, 'level-up'; level feed and milestone (4.14);
    one play record for the platform (4.14).
```

`chapterOf(run)` = the chapter of the run's expedition; without one, the chapter whose `tieupSceneId` is `run.defId`; else
`campaign.chapterId`. A replayed or late tie-up can therefore never tie the wrong line.

**Used-up buffs.** When a run advances, each buff that was aboard before it goes if it has `charges: 1` and its scope fits: `untangling` for the
three fights, `check` for a scene or tie-up whose `outcome.yarn` has a `band`. One that the run itself hands out stays; an unknown id is never taken.

**What `finishRun` leaves alone.** Supplies after a regroup and the +1 Tether for an In Sync vote are settled by
`rpg-expedition` (its 4.6 to 4.9), exactly once, through its own claims. Doing them here as well would pay or take them twice.

`ExpeditionPatch` values are absolute and clamped: `tether` 0 to 5, `paws` 0 to `pawsFor(party stats)` (3 or 4), `grit` 0 to 3, `buffs`
at most 8 ids, `supplies` at most 12 keys of non-negative integers. `patchExpedition` applies the same
clamps mid-run (a lend-a-paw spends a Paw when the dice are rolled, not when the scene ends).

`leaveExpedition` marks a Far Lines expedition `left`, clears `farExpeditionId`, and refuses story
expeditions (`RpgError('invalid')`): the main path is never abandoned, only resumed.

### 4.8 Grants

`grant(bundle, key, o)` and the grant inside `finishRun`, `exchange`, `claimTimer` and `addHalf` share one
pure function `deriveGrant(snap, bundle, { key, to, rollScope, foundBy, xp })`:

1. **Recipients** = the real members selected by `to` (`'each'`, the default: both real heroes; a member
   id: that hero only). Fray's place never receives anything.
2. **XP** goes to `campaign.partyXp` by `inc` (shared, never per hero). `level.from` and `level.to` come from
   `levelFromXp` before and after; `unlocks = unlocksBetween(from, to)`.
3. **Loot tables.** For each `bundle.loot[i]`: `rollLoot({ tableId, level, heroes: recipients' builds,
   pity, seed: campaign.seed, key: rollKey(rollScope, id, i, 'party', 'loot') }, c)`; `pity` is threaded
   from one table to the next and written back to `campaign.pity` (that write is what puts `ifRev` on the
   campaign).
4. **Items** (rolled drops and `bundle.items`, each granted once per recipient) become `items/{uid}`
   documents: `uid = newId()`, `v`, `ownerId` = the recipient, `foundBy`, `foundAt = now`, rolled values
   stored as rolled. Two drops in one grant that share a `twinKey` and belong to different recipients get
   each other's uid in `twinOf`.
5. **Materials** (material drops and `bundle.mats`, per recipient): `merge mats/{member}.{material}
   { v, memberId, materialId }` then `inc n`.
6. **Flags** `bundle.flags`: `merge flags/{chapterId} { v, chapterId, flags }` (values set, not added).
7. **Codex** `bundle.codex`: `merge codex/{kind}.{id}` (with `firstAt`, `by` only when the document is not
   in the cache) then `inc count`. `codexNew` lists the ones that were new.
8. **Yarn**: at most one entry per grant (`o.yarn`, or the run entry).
9. The stored receipt holds exactly the `GrantReceipt` fields, so the second phone shows the same summary.

Bundles never contain Shells or Pearls (overview R10). A bundle field this kit does not know is ignored.

### 4.9 Courtesy seals

- One document per partner per context: `seals/{contextId}.{memberId}` (`.fray` for Fray's place).
- `draft(p)`: after 600 ms without another call, `merge { v, ctx, memberId, epoch, payload: p, locked:
  false, by: me, runId }`. Plain write; works offline.
- `lock(p)`: `set` the same document with `locked: true, lockedAt: now, by: me`. Payload at most 2 KB of
  JSON (`RpgError('invalid')` beyond).
- `unlock()`: allowed only while the partner's seal is not locked for this epoch as far as this phone knows;
  it merges `locked: false`. If a resolver saw both locked before the unlock arrived, the resolution stands
  and the next read shows the new epoch: the UI says the round has already played.
- **Withholding.** The hook returns `theirs` only when both seals are locked for the same epoch, or when
  `o.open` is true. `theirsLocked` and `theirsByFray` are always visible. The partner's document is in the
  local cache (courtesy, not secrecy); no kit function other than the resolver and the hook reads its
  payload, and nothing logs it.
- **Epoch.** A seal whose `epoch` differs from the requested one counts as absent. Battle plans reuse one
  context per run and use the round number as epoch, so a fight leaves two seal documents, not two per round.
- **Fray's lock.** `{ locked: true, by: 'fray' }` merged onto the partner's seal document with CAS (`ifRev`
  of what was read, 0 if none). Any draft payload the partner left is not touched and not used. A later
  real `lock()` by the partner replaces it.
- **Strict seals** (`o.strict`): `lock` writes the document with the SDK's `sealed: contextId` option, so
  the server withholds it until both exist; the draft lives in a separate private document
  `seals/{contextId}.{memberId}.draft` (`private: true`) that is deleted on lock. `unlock` deletes the
  sealed document (allowed until the partner's exists). `open` and Fray's lock are not available on strict
  seals. Used only for Deep Coals answers and the optional "unsaid" beat.
- **Seals are working state.** Whoever consumes a completed pair copies what has to last (the pick into
  `run.scene.history`, Kettle answers into the Yarn or the campfire's own collection). Seals with a
  `runId` are deleted when that run or expedition finishes; any seal untouched for 30 days is swept.

### 4.10 The battle driver

One instance per mounted battle screen. All logic is in a pure `DriverCore` (testable against the fake
store); the hook only binds it to React.

**Start.** If `run.battle` is missing: status `starting`; compute
`startBattle(c.encounter(run.defId), snapshot(expeditionId), c, run.seedKey, { level, conditionIds })` and CAS-write
`battle = { engineV: ENGINE_V, round: 1, phase: 'plan', state, lastEvents: [], lastFrom: 0, exchanges: 0,
resolvedBy: me, tempo: 'live', real: [] }`. On `ConflictError` the partner's phone started it: read theirs.
`conditionIds` = the `conditionId` of the expedition's region when it has one, else `[]`. `level` = the encounter's own level (leave
it out) for runs of a story or short expedition; `run.level` for quest, free and Far Lines runs, so an old place stays interesting.

**Tempo** (what this phone shows; the stored `battle.tempo` records what the last exchange was):

| Tempo | When | Plan length |
|---|---|---|
| `live` | the partner is in this run (`partnerInRun`) | exactly 1 action |
| `echo` | not live, and Fray holds the partner's end for this exchange (Fray's place, `frayMode`, or a Fray lock exists) | 1 to 3 actions; the plan screen defaults to 1 |
| `relay` | otherwise | 1 to 3 actions and one Signal |

`lock` rejects a plan with 0 actions or more than `maxActions` (`RpgError('invalid')`).

**Fray.** `canFray` = I have a Tender, the run is open, the partner is not in the run, the partner has no
real lock for this epoch, and the Together gate is `open` or `released`. `continueWithFray()` requires
`canFray` and my own plan locked, then writes Fray's lock (4.9). With `frayMode` on (always on for Fray's
place) the driver calls it by itself right after every lock of mine while `canFray` holds. `frayMode` is
per screen instance and starts off; `rpg-battle` decides when to offer it.

**The resolve loop** runs on every change of the run, either plan seal, or the partner's orders:

```
if run.status != 'open' or battle.phase != 'plan' or needsUpdate -> stop
r = battle.round;  A, B = the seals of seat a and seat b for context plan/{runId}, epoch r
if not (A.locked and B.locked) -> stop
if this phone did not write the most recent of the two locks -> wait 700 ms, then start over
real = seats whose lock is not by Fray                      // at least one, by construction
k = min over real seats of payload.actions.length, clamped to 1..3
state = battle.state; events = []; n = 0
for i in 0 .. k-1:
    if state.outcome -> break
    for each seat s:
        real lock      -> act = payload.actions[i]
        Fray's lock    -> act = echoAction(state, s, orders(s), c, run.seedKey,
                                { partnerAction: the real seat's action i, partnerSignal: its signal }).action
                          unless the other seat's payload.assist names round i and a token that exists in
                          this seat's assists document: then act = { use: token.skillId,
                          targets: assist.targets, assistOf: memberOf(s) } and the token is marked used
        if not isLegal(state, s, act, c)
                       -> act = { use: 'guard', targets: [s] }   (dev builds log a warning)
    { state, events: e } = resolveRound(state, { a: actA, b: actB }, c, run.seedKey)
    events += e; n += 1
write, as ONE batch:
    set runs/{id} with battle = { engineV: ENGINE_V, round: r + n, phase: state.outcome ? 'done' : 'plan',
        state, lastEvents: events, lastFrom: r, exchanges: exchanges + 1, resolvedBy: me,
        tempo: both real ? (partnerInRun ? 'live' : 'relay') : 'echo',
        real: union(battle.real, members of real seats), hash: stateHash(state) }      (ifRev: the run's rev)
    + for each used assist token: set assists/{member} without it                       (ifRev)
ConflictError -> throw the whole result away. Do not retry. The next change notification restarts the loop
                 from the top with whatever the winner wrote.
OfflineError  -> waitingOffline = true; start over when the connection returns.
```

Notes:

- Rounds resolve one at a time through `resolveRound` so real plans, Fray and assists mix freely; the result
  equals `resolveVolley` when both plans are real (a unit test asserts this).
- Actions beyond `k` in the longer plan are dropped. The next exchange starts from fresh plans.
- Orders are read at resolve time, so an edit made a minute ago already counts.
- The engine never sees who is real. Fray "can finish a Splice but not start one" is the engine's
  `echoAction` rule; half a Splice arriving without its partner half is the engine's to degrade.
- The driver does not finish the run. When `status` is `done` either phone's screen calls `finishRun`.
- `status` is `'failed'` after three errors in a row that are neither a conflict nor the connection, such as an encounter this build does not
  know. The screen offers the way back to `run.returnTo`; starting the driver again tries again.

**Playing events.** Each phone remembers, per run, the highest round it has shown (`device.played`, a small
`localStorage` map with an in-memory fallback, pruned when the run is gone). `eventsToPlay` is
`battle.lastEvents` when `device.played < battle.round`, else empty; `playingFrom = battle.lastFrom`;
`missedExchanges = max(0, battle.exchanges - device.exchangesSeen - 1)` (earlier exchanges are not stored;
the screen points to the Yarn instead of replaying them). `ackPlayed(round)` stores both numbers.

**Banked Assists.** `bankAssist(skillId)`: the skill must be one of my four equipped; capacity is 1, or 2
at Bunkroom level 2 and above; a full bank rejects with `RpgError('full')`. Token id = `newId()`. Tokens
persist across runs until used or removed with `unbankAssist`. Only the partner who is here can trigger
one, only while Fray holds the owner's end, one per exchange.

### 4.11 Gear, materials, exchange and two-key pledges

- **`equip(slot, uid | null)`**: the item must be mine and its base's slot must equal `slot`
  (`RpgError('not-yours' | 'invalid')`). CAS on my hero. Equipping during an open battle changes nothing
  in that battle (stats were snapshotted at its start).
- **`gift(uid, note?)`**: the item must be mine; `note` is trimmed to 140 characters. One batch: item
  `{ ownerId: partner, giftedBy: me, note }` (`ifRev`), and my hero without it if it was equipped. Then
  `rpgMoments.tell('gift', ...)` and a Yarn entry `gift.given`. Gifting to Fray's place is refused
  (`RpgError('not-available')`). Calling again once the partner owns it is a no-op.
- **`breakDown(uid)`**: mine and not equipped. Yield = `breakdownYield(item, c)` from `rpg-engine`. One batch:
  delete the item (`ifRev`), receipt `break.{uid}` with the item's rolled values in `item` (the trader sells it back from there),
  material increments. Returns the bundle of materials.
- **`upgrade(uid)`**: mine; `upgradeCost` is `null` at +5 and says `twoKey` at +4 and +5, both `RpgError('invalid')` here; `plus < 3` (the +4 and +5 steps are two-key, through `pledge`); cost and the
  Workbench level it needs come from `upgradeCost(item, c)` in `rpg-engine`; too low a Workbench is
  `RpgError('not-available')`; too few materials returns `false`. One batch: item `plus + 1` (`ifRev`),
  receipt `up.{uid}.{plus + 1}`, material decrements. Only `plus` is stored; the stat value stays as rolled.
- **`spendMaterials(cost, key)`**: every `cost[id]` must be a positive integer and my cached stock must
  cover it, else `false` with nothing written. Batch: receipt `spend.{key}`, decrements. Only a member's own
  materials are ever decremented, so two phones cannot race one stock; a member's own two devices could, and
  `useMaterials` clamps at 0.
- **`exchange`**: `spendMaterials` and `grant` in a single batch under receipt `x.{key}`. This is the solo
  craft, the cooking pot and any materials-for-things trade. `to: 'me'` (default) or `'each'`.
- **`buy`** (Shells): receipt `buy.{key}` moves through `paying → paid → done`. Write `paying`; call
  `rpgMoments.spendShells(shells, moduleId, itemRef, 'buy.' + key)`; on `'ok'` merge `paid`, then
  `grant(bundle, 'buy.' + key + '.g')`, then `done`. A retry that finds `paid` skips the spend; one that finds `paying` simply asks
  again with the same key, which the wallet answers without taking anything twice. `'short'` deletes the receipt; `'offline'`
  leaves it (the spend may have landed). Both are returned as values.
- **Two-key pledge.** `pledge` spends `myCost` and creates `timers/{id}` with `kind: 'two-key'`,
  `durationMs: 0` and `payload: { ...payload, starter: me, partnerCost, bundle, halves: { [me]: now } }`
  (receipt `pledge.{key}`), then sends the `two-key` notice. `addHalf(pledgeId)` (the other partner only):
  spends `partnerCost`, grants `bundle` to the starter (`to: starter`; a Twin bundle uses `'each'` by
  setting `payload.to`), stamps `craftedBy: [starter, me]` on every item made, marks the timer claimed,
  notes the joint act `joint.craft.{pledgeId}`, resolves the notice, writes Yarn `twokey.made`. All one
  batch. `cancelPledge` (starter, before the second half) refunds `myCost` and deletes the timer.

### 4.12 Timers, stations, quests, flags, Sway, lines and stars

- **`startTimer(t)`**: `timers/{id}` with `ownerId: me`, `startedAt: now`, `status: 'running'`; a caller
  id makes it idempotent (`ifRev: 0`; an existing id is returned). Slot limits are the caller's rule.
- **`sendOff(timerId)`**: only the partner who is not the owner, once, only while running and before
  `startedAt + durationMs`. CAS sets `sendOff: { by, at }`. The engine applies the +20 percent when
  `resolveTimed` sees `sendOff: true`.
- **`claimTimer(timerId)`**: `resolveTimed(task, now, c)`; not done → `null`. Done → one batch: timer
  `{ status: 'claimed', claimed: { by: me, at, receiptKey: 'timer.' + id } }` (`ifRev`), receipt, and the
  grant of the rewards to `payload.to ?? 'each'`. The first phone to open it claims for both; the second
  call returns the same bundle from the receipt. Nothing accrues past the duration.
- **`contribute(stationId, part, key)`**: Shells go through `rpgMoments.spendShells(..., 'plaque.' + key)` first, with the receipt
  states of `buy`, so a crash or a retry never pays twice; materials through the guarded batch. An **empty part** is allowed: it writes
  no plaque and only re-checks the cost, for a phone that finds progress already covering the next level. One batch under receipt `plaque.{key}`: `merge stations/{id} { v, stationId }`, `inc
  progress.shells` and `progress.{materialId}`, `set plaques/{key}`. Then, if progress covers the cost of
  the next level (`c` station definitions), a CAS raises `level`, subtracts the cost from `progress` and
  appends `now` to `builtAt`; whoever wins that CAS posts the feed line. Level is capped at 5. If the
  content has no station definitions the call rejects with `RpgError('not-available')`.
- **`useStations()`** returns level 1 and empty progress for each of the six stations that has no document.
- **`setFlag` / `bumpFlag`**: flag names match `[a-z0-9-]{1,40}`; `setFlag` merges `flags.{name} = n`;
  `bumpFlag` is `db.inc` on `flags.{name}` after a creating merge.
- **`questStep(questId, stepId, o)`**: merges `steps.{stepId} = { doneAt: now, by: o.by ?? me }` if absent
  (a step already present is left alone), `state: 'active'`, and with `o.done` also `state: 'done', doneAt`.
- **`passSway(to)`**: CAS `campaign.swayHeldBy = to`. Setting the value it already has is a no-op.
- **`pickKnack(level, knackId)`**: party level must be at least `level`; CAS writes `campaign.knacks[index]`
  (8 → 0, 16 → 1, 24 → 2; an earlier index must already be filled). With `swayTo` the same write sets `swayHeldBy`. The same pick
  twice is a no-op, Sway included.
- **`tieLine(chapterId)`**: if `linesTied` already has it, no-op. Otherwise CAS: append to `linesTied`;
  `next` = the chapter after it in `rpg-content`'s `manifest.chapters`; if `next` exists and is `available`:
  `chapterId = next.id`, `phase = 'chapter'`; else `phase = 'tending'` (the background sync
  moves on to `next` once a build brings it); `expeditionId = null`; counter
  `rpg.chapters` +1; Yarn `line.tied`. Then `onRpgMoment('line-tied')`.
- **`nameStar(chapterId, name)`**: the chapter's line must be tied; `name` is trimmed, 1 to 24 characters;
  one star per chapter with id `star-{chapterId}`; the first name written stands (a different name later is
  `RpgError('stale')`); Yarn `star.named`.

### 4.13 Background sync (mounted by `RpgGate`, once per app session per phone)

In this order, each step skipped while offline or `needs-update`:

1. Raise `campaign.engineV` / `contentV` if this build is newer (4.2). Run pending migration write-backs.
2. **Claim my halves.** For every `receipts/joint.*` whose `members` include me and whose `claimed` does
   not: call the platform's pair half for `pairId`, then merge `claimed.{me} = now`.
3. **Claim my milestones.** From the campaign derive the list `chapter.{id}` for each tied line,
   `level.10 / 20 / 30` reached, `finale` when the last chapter's line is tied; for each one not in
   `receipts/claims.{me}.done`, request the reward key and merge the mark.
4. **Sweep**, at most 60 deletes per session: done runs with `doneAt` older than 30 days; claimed timers
   older than 7 days, and `plot` timers whose receipt `grant.plot.{id}` exists; `left` or done Far Lines expeditions older than 30 days; seals untouched for 30
   days. Run and grant receipts older than 30 days are compacted to `{ v, key, kind, at, slim: true }`, never deleted. `run.trader` and
   `run.cache` lines go after 30 days.
5. **Keep my hero current.** If `knownSkillsAt(c, calling, level, path)` differs from my stored `knownSkillIds`, write it (CAS). Loadout
   and orders are left to `rpg-hero`.
6. Emit `partner-arrived` when `partnerHere` turns true.

### 4.14 Platform adapters (`rpgMoments`) and the port

All platform calls go through one file, `platform.ts`, which implements this port. No other file in the
domain imports rewards, notices, feed, stats, days or consent.

```ts
export interface RpgPlatform {
  grantKey(key: 'quest.scene' | 'first.try' | `milestone.rpg.${string}`, sourceId: string, moduleId: string): Promise<RewardReceipt>;
  pairHalf(pairId: string, moduleId: string, complete: boolean): Promise<RewardReceipt>;
  spendShells(amount: number, moduleId: string, itemRef: string, key: string): Promise<'ok' | 'short' | 'offline'>;
  mirrorStat(stat: Counter, n: number): void;
  stampQuestDay(moduleId: string): Promise<void>;
  today(): DayKey; dayDiff(a: DayKey, b: DayKey): number;
  usePartnerAshore(): boolean; useMutual(id: 'custom.rpg.knottier' | 'custom.rpg.open-table' | 'custom.rpg.deep-coals'): boolean;
  notice(n: { cls: 'turn' | 'partner' | 'app'; kind: string; moduleId: string; title: string; body?: string; link: string; tag: string }): Promise<void>;
  resolveNotice(tag: string): Promise<void>;
  feed(p: { kind: string; moduleId: string; line: string; weight: 1 | 2 | 3; dedupeKey: string; link?: string; actors: MemberId[] | 'raft' }): Promise<void>;
  recordPlay(moduleId: string, o: { vs: 'partner' | 'solo'; mode: string }): void;
}
```

**The meta facades exist, so the binding is settled.** Reward keys, never amounts (the economy owns those: 10 Shells and 10 Bond XP for
a scene, 20 for a first try, 50 / 100 / 50 for chapter, finale and level):

| Port call | Binding |
|---|---|
| `grantKey(key, sourceId, moduleId)` | `rewards.grant({ key, moduleId, sourceId })` from `@/core/rewards`; idempotent per key, source and member |
| `pairHalf` | `rewards.pairHalf({ key: 'pair.play', pairId, moduleId })` from `@/core/rewards`. Each partner claims their own half and the economy pairs them, so `complete` is only informative |
| `spendShells` | `rewards.spend({ feature: moduleId, reason: itemRef, shells, key })` from **`@/core/services`** (same wallet): `true` → `'ok'`, `false` → `'short'`, `OfflineError` → `'offline'`. The `@/core/rewards` spend takes no key, so it cannot be repeated safely |
| `mirrorStat` | `bumpStat(stat, n, { for: 'raft' })` from `@/core/keepsakes`; it feeds `rpg-hub`'s Keystones |
| `stampQuestDay` | `stampDay('quest', moduleId)` from `@/core/days` |
| `today`, `dayDiff(a, b)` | `localDay()`, `diffDays(b, a)` from `@/core/days` (the platform's order is a minus b; ours is "days from a to b") |
| `usePartnerAshore` | `useAshore(partnerId).ashore` from `@/core/days` |
| `useMutual(id)` | `useMutualSwitch(id).active` (`isSwitchActive(id)` outside React) from `@/core/consent`. **This kit registers the three switches** with `defineMutualSwitch` (`moduleId: 'rpg-save'`; `sealed: true` only for `custom.rpg.deep-coals`); `rpg-hub` draws their rows with the texts of its Settings table |
| `notice` | `notify.send({ to: 'partner', cls, kind, moduleId, title, body, link, tag, actionable: cls === 'turn' })` from `@/core/notify`; title at most 60 characters, body 120 |
| `resolveNotice` | `notify.resolve(tag, { for: 'both' })`: the one who ends something is rarely the one who was asked |
| `feed` | `feed.post({ kind, moduleId, line, actors, weight, dedupeKey, link })` from `@/core/feed`; `actors` is my id, both ids or `'raft'` |
| `recordPlay` | `stats.record(moduleId, { result: 'done', vs, mode })` from `@/core/services` |

What each `rpgMoments` call does:

| Call | Effect |
|---|---|
| `nodeDone(runId, moduleId)` | Only if the run's receipt lists me in `took`: `grantKey('quest.scene', runId)`, `stampQuestDay`, `recordPlay`. Otherwise a zero receipt. Each partner's own phone calls it for itself |
| `dayDone(moduleId)` | `grantKey('quest.scene', 'day.' + moduleId + '.' + today, moduleId)` and `stampQuestDay`. Safe to call after every pot, landing or contribution: it pays once per module, member and local day, under the economy's cap of 2 scenes a day |
| `jointAct(pairId, moduleId)` | `set receipts/joint.{pairId}` (`ifRev: 0`, conflict ignored) with both real members; then claims my half as in 4.13 step 2 and returns its receipt. The partner's half is claimed by their own phone's sync, today or any later day. Refused quietly (zero receipt) when Fray holds the second place |
| `firstTry(moduleId)` | `grantKey('first.try', moduleId)` |
| `milestone('chapter', chapterId)` | feed line (weight 3, `rpg.chapter.{id}`), my reward key `milestone.rpg.chapter`; the partner's is picked up by their sync |
| `milestone('finale')` | feed (weight 3), `milestone.rpg.finale` |
| `milestone('level', n)` | n in 5, 10, 15, 20, 25, 30: feed (weight 2, `rpg.level.{n}`); n in 10, 20, 30: also `milestone.rpg.level`. Called by the kit itself after any grant that raises the level |
| `milestone('splice-book')` | feed (weight 2) and nothing else; there is no reward key for it |
| `waiting(kind, tag, link)` | One live notice per tag: reads `receipts/notice.{tag}`; if it is open for the same kind and recipient, nothing happens; else sends class `turn` with tag `rpg.{tag}` and stores `{ kind, to, at, open: true }`. A different kind for the same tag replaces the notice. No-op when unpaired |
| `resolved(tag)` | `resolveNotice('rpg.' + tag)`, marks the note closed |
| `tell(kind, o)` | `gift`, `waymark`: class `partner`. `errand-back`, `flag-up`: class `app`. Tag `rpg.{kind}.{hash of link}` so repeats collapse |
| `post(kind, line, o)` | feed with `dedupeKey` (default `rpg.{kind}.{today}`), weight default 1 |
| `bump(stat, n)` | `db.inc` on `codex/stat.{stat}` (after a creating merge). These counters are the domain's source of truth (`useCounters`). Then `mirrorStat`, best effort; the counters `finishRun` and `tieLine` raise are mirrored after commit, by the phone whose batch landed |
| `spendShells` | the port call; used by the trader, station builds and `rpg.buy` |

Feed lines the kit posts by itself: hero created (`rpg.hero.{memberId}`), level 5 / 10 / ... , station
level raised. Every other feed line is posted by the feature that owns the moment, through `post`.

### 4.15 What this kit assumes from `rpg-engine` and `rpg-content`

These kits are specified in parallel. Each assumption is used in exactly one file, named here, so a
mismatch is a one-file fix and never a change to this kit's public API.

| Assumption | Used in |
|---|---|
| `Bundle` has optional `xp: number`, `loot: { tableId: Id; level: number }[]`, `items: ItemSeed[]` (an `ItemInstance` without `v, uid, ownerId, foundBy, foundAt`, plus optional `twinKey`), `mats: Record<Id, number>` (per recipient), `flags: Record<string, number>`, `codex: { kind: CodexKind; id: Id }[]` | `bundle.ts` |
| `rollLoot(...).drops[memberId]` is a list of `{ k: 'item'; item: ItemSeed } \| { k: 'material'; id: Id; n: number } \| { k: 'nothing' }` | `bundle.ts` |
| `breakdownYield(item, c): Record<Id, number>` and `upgradeCost(item, c): { mats; workbench; twoKey } \| null` exist | `gear.ts` |
| `resolveRound` advances exactly one round and sets `state.outcome` when the fight ends; `legalActions` returns options with `use` and `targets`; `isLegal` checks one action; `'guard'` targeting self is always legal; `echoAction` never throws | `driver.ts` |
| `Action.assistOf` makes the engine treat the action as a Banked Assist (no Focus cost) | `driver.ts` |
| `resolveTimed` honours `sendOff: true` and returns `rewards` as a `Bundle` | `timers.ts` |
| `c.all('station')` yields `{ id: StationId; levels: { shells: number; mats: Record<Id, number> }[] }` (cost to reach level 2 to 5) or is empty | `stations.ts` |
| `manifest.chapters` is ordered by `index`; `c.chapter(id).regionId` and `c.region(id).rules` exist | `expedition.ts`, `campaign.ts` |
| `c.item(baseId).slot` and `c.all('skill')` entries with `calling` and `unlock` exist | `gear.ts`, `party.ts` |

All of these are confirmed by `rpg-engine` 3.9 to 3.16 and `rpg-content` 3.1. If a needed function is still missing at build time, write `docs/requests/rpg-save--<topic>.md`, build the rest,
and keep the transaction's signature (the overview allows station, timer and quest bodies to follow).

---

## 5. Data model

Eighteen collections of small documents. "CAS" = written with `ifRev` (alone or inside a batch). "Plain" =
optimistic last-write-wins. Every shape has `v: number` first. Fields marked `?` are optional and read with
a default. Nothing here is private except strict seals and their drafts. Size caps are tested (section 10).

| Collection | Document id | Writes | Cap |
|---|---|---|---|
| `rpg-save.campaign` | `main` | CAS; `partyXp` by `inc`; settings by CAS | 2 KB |
| `rpg-save.heroes` | `{memberId}` | CAS, owner only (a gift may also unequip the giver's own hero) | 1 KB |
| `rpg-save.orders` | `{memberId}` | plain, owner only | 600 B |
| `rpg-save.assists` | `{memberId}` | CAS: owner banks, resolver removes a used token | 300 B |
| `rpg-save.items` | `{uid}` | create in a guarded batch; later CAS by the owner | 1 KB (a 140-character note may take 560 B) |
| `rpg-save.mats` | `{memberId}.{materialId}` | `inc` inside a guarded batch | 120 B |
| `rpg-save.steps` | `{memberId}` | CAS, owner only | 200 B |
| `rpg-save.expeditions` | `x-{chapterId}-{index}` or `x-far-{n}` | CAS | 3 KB |
| `rpg-save.runs` | `{runId}` (time-sortable) | CAS | 8 KB (battle state at most 4 KB) |
| `rpg-save.seals` | `{contextId}.{memberId}` (+ `.draft` when strict) | plain by the author; CAS for Fray's lock | 2.5 KB |
| `rpg-save.flags` | `{chapterId}` | plain merge and `inc` | 2 KB |
| `rpg-save.quests` | `{questId}` | plain merge | 600 B |
| `rpg-save.stations` | `{stationId}` | `inc` for progress; CAS for a level | 300 B |
| `rpg-save.plaques` | `{callerKey}` | create once in a guarded batch | 250 B |
| `rpg-save.timers` | `{timerId}` | create once; CAS for send-off, claim and pledge halves | 1 KB |
| `rpg-save.yarn` | time-sortable id | append only; the sweep takes counted lines (6.2) | 400 B |
| `rpg-save.codex` | `{kind}.{id}` and `stat.{counter}` | merge then `inc` | 150 B |
| `rpg-save.receipts` | the transaction key; `joint.{pairId}`; `notice.{tag}`; `claims.{memberId}` | create with `ifRev: 0`; later plain merges of own marks | 700 B (60 B once slim) |

```ts
export interface Campaign { v: number; seed: string; engineV: number; contentV: number; minClientV: number;
  createdAt: number; createdBy: MemberId; seats: { a: MemberId; b: MemberId | null };
  chapterId: Id; phase: 'prologue' | 'chapter' | 'tending';
  expeditionId: string | null; farExpeditionId: string | null; farCount: number;
  expeditionsDone: Record<Id, number>;                 // story and short expeditions finished per chapter
  partyXp: number; knacks: Id[]; swayHeldBy: MemberId | null;
  pity: Record<string, number>; linesTied: Id[];
  stars: { id: string; name: string; chapterId: Id; by: MemberId; at: number }[];
  settings: { pace: 'daily' | 'weekends'; tuning: Tuning; openTable: boolean; dontWaitFor: MemberId[] } }
// created with: seed 'c-' + newId(), chapterId = manifest.chapters[0].id, phase 'prologue', partyXp 0,
// settings { pace: 'daily', tuning: 'standard', openTable: false, dontWaitFor: [] }

export type HeroDoc = HeroBuild & { v: number; seat: Seat; createdAt: number };
export interface OrdersDoc { v: number; memberId: MemberId; orders: StandingOrders; updatedAt: number }
export interface AssistsDoc { v: number; memberId: MemberId; tokens: { id: string; skillId: Id; bankedAt: number }[] }
// items: the engine's ItemInstance, stored as is (it carries v, uid, ownerId)
export interface MatDoc { v: number; memberId: MemberId; materialId: Id; n: number }
export interface StepsDoc { v: number; memberId: MemberId; banked: number; day: DayKey; spent: number;
  offPathDay?: DayKey; offPathN?: number }

export interface ExpeditionDoc { v: number; id: string; kind: 'story' | 'far' | 'short'; chapterId: Id; index: number;
  level: number;                                       // party level when it set out
  map: ExpeditionMap;                                  // materialised once, never regenerated
  at: string | null; path: string[]; forkSince: number;
  openRunId: string | null; openNodeId: string | null;
  paid: string[]; lastRouteWonBy: MemberId | null;
  supplies: Record<Id, number>; paws: number; grit: number; tether: number; buffs: Id[];
  status: 'active' | 'done' | 'left'; startedBy: MemberId; startedAt: number; doneAt?: number }
export interface ExpeditionPatch { supplies?: Record<Id, number>; paws?: number; grit?: number; tether?: number; buffs?: Id[] }

export type RunOrigin = { expeditionId: string; nodeId: string; then?: true } | { questId: Id } | { free: true };
export interface RunDoc { v: number; id: string; kind: NodeKind; defId: Id; level: number; seedKey: string;
  origin: RunOrigin; returnTo: string; status: 'open' | 'done'; together: boolean;
  openedBy: MemberId; openedAt: number; waitUntil?: number; xpPct: 50 | 100; doneAt?: number;
  battle?: { engineV: number; round: number; phase: 'plan' | 'done'; state: BattleState;
             lastEvents: BattleEvent[]; lastFrom: number; exchanges: number; resolvedBy: MemberId;
             tempo: Tempo; real: MemberId[]; hash?: string };
  scene?: { at: Id; history: { beat: Id; pick?: Id; band?: CheckBand; by: MemberId | 'both' }[] };
  outcome?: { result: string; bundleKey: string } }

export interface SealDoc<T = unknown> { v: number; ctx: string; memberId: MemberId | 'fray'; epoch?: number;
  payload?: T; locked: boolean; lockedAt?: number; by: MemberId | 'fray'; runId?: string; touchedAt: number }

export interface FlagsDoc { v: number; chapterId: Id; flags: Record<string, number> }
export interface QuestDoc { v: number; questId: Id; state: 'active' | 'done'; startedAt: number; doneAt?: number;
  steps: Record<Id, { doneAt: number; by: MemberId | 'both' }>; runId?: string | null }
export interface StationDoc { v: number; stationId: StationId; level: 1 | 2 | 3 | 4 | 5;
  progress: Record<Id, number>;                         // 'shells' and material ids, toward the next level
  builtAt: number[] }
export interface PlaqueDoc { v: number; id: string; stationId: StationId; towardLevel: number; by: MemberId;
  at: number; shells?: number; mats?: Record<Id, number> }
export interface TimerDoc { v: number; id: string; ownerId: MemberId; kind: Id; startedAt: number; durationMs: number;
  seedKey: string; payload: unknown; status: 'running' | 'claimed';
  sendOff?: { by: MemberId; at: number }; claimed?: { by: MemberId; at: number; receiptKey: string } }
export type YarnDoc = YarnEntry & { v: number };
export interface CodexDoc { v: number; kind: CodexKind | 'stat'; id: Id; firstAt?: number; by?: MemberId | 'both'; count: number }
export interface ReceiptDoc { v: number; key: string; at: number; by: MemberId; slim?: boolean;
  kind: 'run' | 'grant' | 'spend' | 'exchange' | 'buy' | 'break' | 'upgrade' | 'timer' | 'pledge' | 'plaque'
      | 'open' | 'joint' | 'notice' | 'claims';
  receipt?: GrantReceipt;                               // grants
  state?: 'paying' | 'paid' | 'done'; runId?: string;   // buy, plaque; open
  made?: 'item' | 'other';                              // exchange, pledge: did the bundle hold items
  item?: ItemSeed;                                      // break
  joint?: { pairId: string; moduleId: string; members: MemberId[]; claimed: Record<MemberId, number> };
  notice?: { kind: string; to: MemberId; at: number; open: boolean };
  done?: Record<string, number> }                       // claims.{memberId}
```

Ephemeral traffic: presence state `{ rpg: 1 | null, rpgRun: string | null }` only. This kit opens no
channel and stores nothing in presence that needs to survive.

Device-local (not synced): `localStorage['rpg-save.played']` = `{ [runId]: { round, exchanges } }`, at most
20 runs, oldest dropped.

Growth: about 1 run receipt, 1 Yarn line and 0 to 4 items a node. At 20 nodes a week a year is roughly
1,000 receipts (60 KB once slim), 1,100 Yarn lines (300 KB at the cap, about 150 KB typical), a few hundred
items after break-downs (60 KB), and under 100 other documents. The Yarn is one collection; if it passes
2,500 entries, shard by chapter (a migration for later, section 11.4).

---

## 6. Content needed

This kit ships no game content. It needs four small sets of data, all freshly written, all in its own folder.

### 6.1 `strings.ts` (about 45 lines of copy)

Flat record, linted with the platform copy lint where it exists and with `rpg-content/testing`'s `lintText`.
Voice: seaside warmth, dry maritime paperwork, invitations and never debts. Banned words per the overview
section 8. `{hero}` is the sender's Tender's name; no line names what the reader has not done, and no line
contains a duration or a countdown.

Structure: `notice.{kind}.title` and `.body` for the five waiting kinds; `tell.{kind}.title` for the four
tell kinds; `feed.*` for the three kit-posted moments; `refusal.{reason}` for the nine refusals; `gate.*`
for the update screen; `steps.*` and `fork.*` helper lines for the expedition screen.

Examples (the builder writes the full set in this register):

| Key | Text |
|---|---|
| `notice.plan.title` / `.body` | "A plan in a shell" / "{hero} has sealed a move. Yours opens it." |
| `notice.vote.body` | "{hero} has a favourite way at the fork. Which way looks good to you?" |
| `notice.together.title` / `.body` | "Saved you a spot" / "{hero} found something worth two pairs of paws." |
| `notice.two-key.body` | "{hero} left half a thing on the Workbench. It is the right shape for yours." |
| `notice.kettle.body` | "The Kettle asked a question and {hero} has answered. The lid lifts when you do." |
| `feed.level` | "The Tenders reached party level {n}. Form 3-A (Notice of Getting Better at This) is filed." |
| `refusal.offline` | "The lines need a connection for this one. Nothing is lost." |
| `refusal.stale` | "The sea moved while you tapped. Have another look." |
| `refusal.short` | "Not quite enough in the Kitbag yet." |
| `steps.none` | "Three fresh Steps arrive with the morning. Walking together is always free." |

### 6.2 Yarn kinds (the contract with `rpg-chronicle` and the engine's `recap`)

`yarnKinds.ts` exports `YARN_KINDS`: about 25 entries of `{ kind: Id; data: string[] }` (the engine's `YARN_KINDS` is the plain
list of these and the two of `YARN_COUNTED`; a test compares them) naming the data
keys each kind carries (values are short strings or integers; at most 8 keys, strings at most 60
characters). The kit writes the kinds marked K itself; features write the rest through `rpg.say`. Dabble's
sentences are templates in `rpg-content`, not here.

| Kind | Written by | Data keys |
|---|---|---|
| `hero.sworn` | K | `name`, `calling` |
| `expedition.set-out` | K | `expeditionId`, `index` |
| `run.untangle`, `run.knotty`, `run.snarl` | K | `defId`, `result`, `runId`, `fray`, `rounds`, plus what the battle screen adds (`splice`, `closest`) |
| `run.scene`, `run.camp`, `run.tieup` | K | `defId`, `result`, `runId`, `fray`, plus the screen's own (`band`, `pick`) |
| `run.regroup` | K | `defId`, `runId`, `fray`, `rounds`, `closest` |
| `run.trader`, `run.cache` | K, exported apart as `YARN_COUNTED`: for counting, a book may leave them out | `defId`, `result`, `runId`, plus the screen's own (`bought`, `shell`; `pick`) |
| `line.tied`, `star.named` | K | `chapterId`; `name` |
| `gift.given`, `twokey.made` | K | `baseId`, `to`; `baseId` |
| `level.up` | K | `to` |
| `errand`, `fish.first`, `galley.page`, `path.taken`, `knack.picked` | features | `questId`, `title` · `fish`, `spot` · `recipe` · `path` · `knack` |
| `fray.held`, `splice.first`, `kettle.answered`, `waymark.left`, `station.built`, `errand.back` | features | free, within the limits |

Example data, with the kind of sentence `rpg-chronicle` might spin from it (illustration only):
`run.untangle { defId: 'odd-socks-two', result: 'settled', fray: 1, rounds: 4 }` → "They settled two Odd
Socks in four goes. Fray held one end and has asked for this to be written down twice."

### 6.3 Frozen fixtures and the size fixture

- `fixtures/v1/{collection}.json`: two or three realistic documents for each of the 18 collections (a
  mid-fight run, a done run, a Fray-locked seal, a pledged two-key timer, a slim receipt ...). About 45
  documents. Hand-written once, never edited.
- `fixtures/synthetic/` plus one test-only generator `yearOfPlay(seed)` that produces a plausible year
  (1,000 nodes) through the real transactions against the fake store; the size test measures it.
- `fixtures/migration-demo/`: a three-version toy collection that exists only so the migration machinery
  has real hops to prove before the first real one is written.

### 6.4 Fray's loaned kit

`FRAY_LOOK` (one neutral `HeroLook` constant; screens never draw it) and `DEFAULT_ORDERS` (section 4.4).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

**Rewards** (keys, never amounts; all through `rpgMoments`):

| Moment | Key | Who gets it | Idempotence |
|---|---|---|---|
| A finished run I took part in; the day's first lodge contribution, landing or pot (`dayDone`) | `quest.scene` (platform cap: 2 a day) | each partner who took part, on their own phone | source id = run id, or `day.{module}.{day}` |
| Both sealed real plans in one fight; an In Sync vote; both Kettle answers; a two-key craft; a two-ended pull | `pair.play` half each | the Raft, when the second half lands, any later day | pair id; `receipts/joint.*` |
| First visit to a feature | `first.try` | the member | module id |
| A line tied; the finale; party level 10, 20, 30 | `milestone.rpg.chapter`, `.finale`, `.level` | each partner, on their own phone's sync | chapter id; level |
| Trader and station builds | `spendShells` | spends from the wallet | `buy.{key}` / `plaque.{key}` receipts |

Pearls are never spent here. A run played with Fray pays the same party XP and loot to both heroes and no
Pearl. Shells never appear in a bundle.

**Notices**

| Class | Kind | Sent when | Tag | Resolved when |
|---|---|---|---|---|
| turn | `plan` | I lock a Relay plan and my partner has not (sent by `rpg-battle` through `waiting`) | run id | the round resolves, or the run finishes |
| turn | `vote` | my fork pick waits (kit); a Crossroads vote waits (`rpg-story`) | `route.{expeditionId}`; run id | the fork resolves; the vote opens |
| turn | `together` | a Together run opens and the partner is not here (kit) | run id | the run finishes |
| turn | `two-key` | a pledge is made (kit) | pledge id | second half or cancel |
| turn | `kettle` | my Kettle answer is sealed (`rpg-campfire`) | run id | both answered or run finished |
| partner | `gift`, `waymark` | a gift with or without a note (kit); a Waymark (`rpg-expedition`) | per link | opened |
| app | `errand-back`, `flag-up` | by `rpg-lodge`, `rpg-quests` | per link | opened |

One live turn notice per tag. Never a second notice for the same thing, never a reminder, never a line
about how long anything has been open. `finishRun` resolves the run's notice.

**Feed** (posted by the kit): hero sworn in; party level 5, 10, 15, 20, 25, 30; station level raised.
Everything else in the overview's feed list is posted by the owning feature through `rpgMoments.post` with a
dedupe key (`rpg.chapter.{id}`, `rpg.splice.{today}`, `rpg.star.{chapterId}` ...). Ordinary nodes never post.

**Stats.** "We" counters only, in `codex/stat.*`, read with `useCounters()`: `rpg.nodes`, `rpg.settled`,
`rpg.together`, `rpg.chapters` (bumped by the kit inside the guarded batches), and `rpg.splices`,
`rpg.insync`, `rpg.flourishes`, `rpg.kettle`, `rpg.fish`, `rpg.meals` (bumped by features through `bump`).
One `recordPlay` per finished run per partner who took part feeds the platform's per-feature play count
(`vs: 'partner'` when joint, else `'solo'`; `mode` = the run kind). No head-to-head record exists.

---

## 8. Juice and delight

The kit is almost headless; its job is to make the delight possible and exactly-once.

- `onRpgMoment` gives screens one place to hang ceremony: `level-up` (with the unlock list, so the hero
  screen can open on the new skill), `drops` (the reward summary), `line-tied` (the map lights the line),
  `round-resolved` (a light haptic on the phone that did not resolve), `partner-arrived` (the Steps chip
  flips to "free while you are both here" with a small wobble). Events fire once per phone per cause.
  `drops`, `level-up` and `line-tied` reach the partner's phone only while that run is on its screen, or when it asks to finish the run
  within a minute. A partner who comes later learns of it from the documents (`rpg-hub` 4.9).
- Because loot for the away hero is real documents, their Kitbag has unopened parcels to find: items carry
  `foundBy`, so the card can say who picked it up for them.
- The stored last exchange means the away partner still gets the shell-cracking reveal of the final round
  when they open a finished fight, before the summary.
- Notice copy is Fray's and Dabble's voice (section 6.1): small, warm, a little official.
- `RpgGate`'s update screen keeps the fiction ("a newer chart") and uses the UI kit's `EmptyState` with a
  gentle scale-in; with reduced motion it simply appears.
- No sound in this kit. Features play `rpgSfx` in response to moments.

---

## 9. Accessibility and settings

- `RpgGate` uses `Screen`, real buttons (at least 44 px), a heading, and text that scales to 200 percent.
  The update state is announced once through the UI kit's status role.
- Every refusal has a plain-language line (`rpgErrorLine`) that says what to do next; screens show it with
  the UI kit's `toast` or inline, never as a bare code.
- Times this kit returns (`until`, `waitUntil`, `resolvesAt`) are for soft labels ("this evening",
  "tomorrow morning") through the platform's date helpers. Screens do not render ticking countdowns.
- Nothing depends on timing a tap: no transaction has a deadline; the 700 ms resolver delay and the 600 ms
  draft delay are invisible to the player.
- The battle log stays readable as text because `lastEvents` is stored data, not animation state.
- Settings stored here (edited from `rpg-hero`'s settings tab and the hub; each is one `setSettings` call):

| Setting | Values | Who can change | Notes |
|---|---|---|---|
| Pace | daily (bank 9) · weekends (bank 21) | either partner | shared; never removes banked Steps |
| Tuning | gentler · standard · knottier | gentler or standard: either; knottier: needs the mutual switch too | gentler never reduces story or loot |
| Open table | on · off | needs the mutual switch too | plans visible while drafting |
| Don't wait for me | on · off | each partner for themself only | skips Together and fork waits for my partner |

- Privacy: no hook exposes `lastSeen`, time away, or which partner did fewer of anything. Counters are
  joint. `took` on a receipt exists to decide Pearls and Yarn wording, and screens must not turn it into a
  comparison.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs rpg-save` is clean, and a test greps the folder to prove that only `platform.ts`
   imports platform services and that no logic file calls `Math.random` or `Date.now`.
2. Every fixture in `fixtures/v1` migrates to the current version and passes its shape guard; the
   three-version demo collection migrates hop by hop; a document with `v` above `DOC_V` throws `NewerThanMe`.
3. With one document one version too new in the fake store, `useCampaign` reports `needs-update`, every
   transaction and plain write rejects, and no document revision on the fake server changes.
4. Two simulated clients both lock a plan: exactly one compare-and-set on the run succeeds, the round
   number rises by the number of rounds resolved (never twice that), both clients read identical
   `battle.state` and `lastEvents`, and the losing client issued no second write.
5. Relay: plans of 3 and 2 actions resolve 2 rounds. A fight that ends in round 1 of a 3-round exchange
   stops there with `phase: 'done'`.
6. Echo: A locks and calls `continueWithFray`; the round resolves using B's Standing Orders document as it
   is at that moment; `battle.real` is `[A]`; `tempo` is `echo`. If B locks a real plan before A's
   resolution is written, the stored result used B's plan or Fray's, never both, and the round count rose once.
7. A's Banked Assist token is used when B's plan names it while Fray holds A's end; the token is gone
   afterwards; a plan naming a token that does not exist resolves normally without it.
8. `finishRun` called at the same moment by both clients yields one receipt: party XP rises once, each hero
   receives each item once, there is one Yarn entry, both callers get the same `GrantReceipt` (one with
   `duplicate: true`).
9. A campaign change injected between derive and batch makes `finishRun` re-read and succeed on the next
   attempt with freshly derived operations (the test asserts no operation object is reused).
10. XP: a joint untangling pays `floor(10 * 125 / 100) = 12`; the 7th off-path run of a local day opened
    alone pays half XP and full loot; a regroup pays 0 XP by default and leaves the node reachable and paid.
11. Steps: `accrue` passes the table (banked 1, two days later, daily → 7; 8 → 9 next day; 9 on weekends
    pace after four days → 21; 15 banked after switching to daily stays 15). A node costs 1 alone, 0 when
    the partner is here, 0 for a Together node, 0 when re-opened; with 0 banked `openNode` returns
    `{ blocked: 'steps' }` and writes no Step, run or expedition; at a fork only the pick.
12. Route votes: all five outcomes (`only`, `agreed`, `turn`, `coin`, `solo`) and the waiting case are
    covered by `resolveRoute` tests, including a vote left ahead of time and the "partner is in the app,
    so wait until `forkSince + 2 h`" case.
13. Together gate: `open`, `ready`, `waiting`, `released` each reached in a test; turning on "don't wait for
    me" or going Ashore releases a waiting run without any write to the run.
14. Seals: `theirs` is undefined until both are locked for the same epoch; `open: true` shows it at once; a
    seal from another epoch counts as absent; Fray's lock sets `theirsByFray` and never exposes a payload;
    a plain lock made offline is delivered on reconnect.
15. With one Tender only, `snapshot()` holds two heroes, the second with `memberId: 'fray'`; a finished run
    creates no items or materials for it; `jointAct` returns a zero receipt.
16. Gear: gifting an equipped item moves it and unequips it in one batch; a second call is a no-op;
    `spendMaterials` and `exchange` return `false` / `null` when stock is short and leave every revision
    unchanged; a repeated key returns the first receipt.
17. Offline: every CAS transaction rejects with `RpgError('offline')` and leaves the local cache untouched.
18. Size: every document produced by the `yearOfPlay` fixture is within its cap in section 5, and the whole
    year is under 700 KB.
19. `rpgMoments.waiting` called three times for one tag sends one notice; `resolved` clears it; a pending
    Pearl half is claimed by the second client's sync on a later simulated day.
20. **Two phones** (played through `rpg-expedition` and `rpg-battle` in their `e2e.play.mjs`, or the same
    script against two fake clients): A and B each make a Tender. Both in the Adventure: A opens a node and
    no Step is spent on either phone; both seal a plan; both phones show the same round within a second; A
    finishes and both see the same level and their own new item. B closes the app. A opens the next node:
    one Step is spent, Fray holds B's end, A finishes. A reaches the Snarl: A sees the Together card and
    B has exactly one new notice. B reopens: B's Kitbag holds the item from the node B was away for, the
    Yarn lists it, and both can now play the Snarl together.

---

## 11. Build notes

### 11.1 Size and order

L. Wave 1 is about 2,900 lines of non-test code; the follow-up bodies are about 600 more in files of their
own. Publish in this order so wave 2 never waits:

1. **Hour one:** `types.ts`, `constants.ts`, `index.ts` with every signature in section 3 (bodies that are
   not ready reject with `RpgError('not-available')`), and `testing.ts` with the fake server. Features
   compile and test against this.
2. **Wave 1 must-have:** campaign, heroes, orders, items, materials, Steps, expeditions, runs, seals, the
   Yarn, the battle driver, grants, `rpgMoments` core (`nodeDone`, `jointAct`, `waiting`, `resolved`,
   `post`, `bump`, `milestone`), `rpgLinks`, `RpgGate`, migrations and fixtures.
3. **May follow** (signatures already live): `contribute` and plaques, `startTimer` / `sendOff` /
   `claimTimer`, `questStep` and quest runs, `pledge` / `addHalf` / `cancelPledge`, `buy`, the sweep.

### 11.2 Suggested files

| File | Holds | About |
|---|---|---|
| `index.ts`, `types.ts`, `constants.ts`, `strings.ts`, `yarnKinds.ts` | public surface, shapes, copy | 420 |
| `env.ts` | `Env` (db, now, newId, members, presence, port, content, device) and the real binding | 80 |
| `platform.ts` | the port and its binding (the only platform-service imports) | 150 |
| `store.ts` | `read`, memoised migrate, write-back queue, `needsUpdate`, `tx` | 170 |
| `migrations.ts`, `guards.ts` | hops, `DOC_V`, shape guards | 200 |
| `selectors.ts`, `hooks.ts` | pure selectors; hooks over `useSyncExternalStore` | 400 |
| `party.ts`, `steps.ts`, `route.ts` | seats, snapshot, Fray's kit; `accrue`; `resolveRoute` | 260 |
| `seals.ts` | seal reads and writes, `useSealedPair`, `sealCtx` | 190 |
| `campaign.ts` | create, heroes, orders, settings, Sway, Knacks, `tieLine`, `nameStar` | 200 |
| `expedition.ts`, `runs.ts`, `bundle.ts` | `startExpedition`, `openNode`; `openRun`, `finishRun`, `togetherGate`; `deriveGrant` | 560 |
| `driver.ts`, `useBattleDriver.ts`, `device.ts` | `DriverCore`, the hook, played markers | 380 |
| `gear.ts` | equip, gift, break down, upgrade, `spendMaterials`, `exchange` | 190 |
| `moments.ts`, `links.ts`, `sync.ts`, `RpgGate.tsx` | adapters, links, background sync, the gate | 380 |
| *follow-up:* `timers.ts`, `stations.ts`, `quests.ts`, `pledge.ts`, `buy.ts` | section 4.11 and 4.12 bodies | 600 |
| `fake.ts`, `testing.ts` | fake server, clients, `makeKit`, `seedCampaign` | 320 |

All logic takes `env` as its first argument (`createKit(env)` returns `{ rpg, rpgMoments, read, driver }`);
`index.ts` builds one kit from the real environment on first use. Hooks contain no rules.

### 11.3 Pure units that need unit tests

`migrate` and every hop · shape guards · `accrue` · `resolveRoute` · `togetherGate` · `isTogether` ·
`deriveGrant` (XP floors, pity threading, twin linking, recipients, caps) · `finishRun` planning (advance,
finale, regroup, tie-up) · `openNode` planning (every branch of section 4.7) · `DriverCore` (start, tempo,
`k`, sanitising, assists, the equality with `resolveVolley`) · the two-client simulation (checklist 4 to 9)
· seal withholding and epochs · `sealCtx` (stable, at most 40 characters, distinct for distinct inputs) ·
`rpgLinks` (each path parses back) · effective settings · Fray's kit (deterministic per seed, valid
against the content index) · receipt compaction · the size fixture · the strings lint.

### 11.4 Risks, and v1 versus later

Risks:

1. **Platform surface.** Settled: the facades exist and 4.14 names every call. Check signatures against `src/kits/meta-*` when
   binding; a change there stays inside `platform.ts`.
2. **SDK details, confirmed in `docs/api/sdk.md`:** `inc` creates a missing document; a batch may mix `ifRev` operations with `inc`
   and plain ones, and one `ifRev` makes the whole batch wait for the server; my own `sealed` document can be deleted until the
   pair opens; `setPresence` merges keys and `null` removes one; ids are at most 80 characters of `[A-Za-z0-9._-]`; documents
   are at most 64 KB. `inc` itself takes no `ifRev`.
3. **Campaign contention.** Most finished runs CAS the campaign (pity). Two partners finishing different
   off-path runs in the same second conflict; the loser re-derives once. If this shows up in play, move
   `pity` to its own document.
4. **Engine drift.** Section 4.15 lists every assumption with its file.
5. **Courtesy is not secrecy.** The partner's sealed payload is in the local cache. Acceptable for co-op by
   overview decision R4; strict seals exist for the two places where it is not.
6. **Presence is one phone's view.** A Step waived because the partner looked present, or a fork that did
   not wait because they looked offline, is never corrected afterwards. Both errors favour the player.

v1: everything in sections 3 to 5 as staged in 11.1.

Later: `rpg.pack(expId, counts)` as one batch, two-key upgrades through `pledge` (`payload.what === 'upgrade'`), Far Lines `rows` and
`conditionIds` in `startExpedition`, `battle.prevState` for replays, counters `rpg.jobs`, `rpg.sideErrands`, `rpg.visits` (each has a
working fallback in the feature that asked) · left-over Relay actions carried into the next exchange as a draft · a Standing Order that triggers
a Banked Assist by itself · storing more than the last exchange for replays · Yarn shards per chapter ·
`pity` in its own document · Pair Knack re-picks in Tending · fork-and-reunite maps (two open runs per
expedition) · exporting a chapter's receipts and Yarn as a keepsake card · replacing this kit's seal with a
core seal facade if the platform adds one (overview open question 6).

### 11.5 Where this spec changes or settles the overview's sketch

Other `rpg-*` specs should follow these; none changes the run contract's shape.

1. **`rpg-save.receipts`** is an 18th collection: the idempotency ledger, pending Pearl halves, notice
   dedupe and milestone claims. The "we" counters live in `rpg-save.codex` as `stat.*`.
2. **Forks.** A pick stands at once when the partner is not in the app; the overview's 2 hours applies when
   they are, counted from when the fork became reachable. Picks can be left ahead of time, and a split
   alternates after the first coin. Setting `ROUTE_WAIT_WHEN_PARTNER_OFFLINE = true` restores the literal
   "stands after 2 hours" in one line; it is off because three Steps in one solo sitting would otherwise
   take four hours.
3. **Steps** are charged per node (a retry after a regroup is free), and Together nodes cost none.
4. **Fray's place**: with one Tender the party's second hero is Fray's loaned kit, so a partner can start
   before the other has made a hero or joined the Raft. Screens draw the Fray mascot for it.
5. **`openNode`** returns `nodeId`, `decidedBy`, `resumed`, and `blocked: 'waiting'` carries the run id (the
   run exists and can be prepared). `rpg-expedition` and the packs must tag Crossroads nodes `'together'`.
6. **`finishRun`** takes `took`, `yarn` and `expedition` beside `result` and `bundle`; for battle runs the
   result and who took part are read from the run, not from the caller. Loot tables are rolled here (pity
   lives on the campaign), so features pass table references, not rolled items.
7. **Banked Assists** are triggered through `PlanPayload.assist`, and replace Fray's action for that round.
8. **Settings**: `setSettings({ dontWaitForMe })` instead of editing the list; knottier and open table take
   effect only while their mutual switch is on (`useRpgSettings` gives the effective values).
9. **Additions to the sketch**: `RpgGate`, `voteRoute`, `patchRun`, `patchExpedition`, `leaveExpedition`,
   `pickKnack`, `exchange`, `buy`, `pledge` / `addHalf` / `cancelPledge`, `bumpFlag`, `discover`, a `key` on
   `contribute`; hooks `useRpgSettings`, `useEquipped`, `useReachable`, `useTogetherGate`, `useQuest(s)`,
   `useCounters`, `useAssists`, `useReceipt`, `onRpgMoment`; `rpgMoments.firstTry` and `spendShells`;
   `rpgLinks.parse`; driver fields `status`, `maxActions`, `canFray`, `frayMode`, `unbankAssist`,
   `partnerAssists`, `playingFrom`, `missedExchanges`, `waitingOffline`; seal fields `status`,
   `theirsByFray`, `canUnlock` and options `epoch`, `runId`. `rpgMoments.waiting` takes a tag (a run id or
   any stable id). `createHero` takes a build without `memberId` and `equip`.
10. **Not offline.** Everything that changes shared progress needs a connection (compare-and-set). Reading,
    drafting and sealing work offline. `rpg-fishing`'s offline play must keep its own local state and settle
    through `rpg.grant` with a key when the connection returns.

### 11.6 Changes

Made after this file was first readable. No export was renamed or removed.

1. Added: `useOrders`, `usePlaques`, `useReceipts`, `useSteps().offPathToday`, `rpgMoments.dayDone`, `pickKnack`'s `swayTo`, an optional
   `key` on `rpgMoments.spendShells`, the `growth` tab in `rpgLinks.hero`, receipt fields `made` and `item`.
2. The port (4.14): bound to the real facades; `spendShells` takes a key, `feed` takes `actors` in place of `together`, `mirrorStat` is new;
   the kit registers the three `custom.rpg.*` switches.
3. `buy` and `contribute` use the wallet's keyed spend. The 30-second guess is gone. `contribute` accepts an empty part.
4. `finishRun`: XP from the engine's `XP_REWARD`; a tie-up ties the run's own chapter (`chapterOf`); a battle's Tether goes back by itself.
   Supplies and In Sync stay with `rpg-expedition`.
5. The driver passes `level` and `conditionIds` to `startBattle`, a context to `echoAction`, and checks plans with `isLegal`.
6. `deriveStats` gets the partner's gear (Twins and gifts). Paws start at and are clamped to `pawsFor` (3 or 4). Fray's loaned kit and a new
   hero's orders use `rpg-content`'s helpers at party level.
7. Retrying a Snarl after a regroup does not start a second 24-hour Together window.
8. Background sync keeps `knownSkillIds` current, sweeps orphaned `plot` timers and compacts old grant receipts too.
9. Later additions: `pack`, the origin `then: true`, used-up buffs in `finishRun`, `useOpenRuns`, `useWaitingOnMe`, `YARN_COUNTED`,
   `ReceiptRow.item`, the types `Pace`, `Tuning` and `WaitingOnMe`, and `swapKit` in `/testing`.
