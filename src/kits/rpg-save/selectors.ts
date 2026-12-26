// Everything a screen can read, as plain functions over the local cache. Hooks only add "tell me when it changes".
import { levelFromXp } from '@/kits/rpg-engine';
import type {
  ContentIndex, HeroBuild, HeroStats, Id, ItemInstance, MemberId, PartySnapshot, Slot, StandingOrders, YarnEntry,
} from '@/kits/rpg-engine';
import { FRAY_ID, ROUTE_WAIT_MS, ROUTE_WAIT_WHEN_PARTNER_OFFLINE, STATION_IDS } from './constants';
import type { CollectionKey } from './constants';
import type { Env } from './env';
import { togetherGate } from './gate';
import type { HereTracker } from './here';
import { buildOf, effectiveTuning, partyHeroes, partySnapshot, seatOf, wornBy } from './party';
import type { PartyHero, PartySources } from './party';
import { reachable } from './route';
import { sealCtx } from './sealCtx';
import { accrue, offPathToday, stepsCap } from './steps';
import type { Store } from './store';
import type {
  AssistsDoc, AssistsView, Campaign, CampaignView, CodexDoc, CodexKind, CodexView, Counter, ExpeditionDoc, FlagsDoc, GrantReceipt,
  HeroDoc, MatDoc, OrdersDoc, PartyView, PlaqueDoc, QuestDoc, ReachableView, ReceiptDoc, ReceiptRow, RpgSettingsView, RunDoc,
  Seat, SealDoc, StationDoc, StationId, StationView, StepsDoc, StepsView, TimerDoc, TogetherGateView, WaitingOnMe, YarnDoc,
} from './types';

export const COUNTERS: readonly Counter[] = [
  'rpg.nodes', 'rpg.settled', 'rpg.together', 'rpg.splices', 'rpg.insync', 'rpg.flourishes', 'rpg.chapters', 'rpg.kettle',
  'rpg.fish', 'rpg.meals',
];

/** Which collections each reader depends on; the hooks subscribe to exactly these. */
export const DEPS = {
  campaign: ['campaign', 'runs', 'heroes', 'orders', 'assists', 'items', 'mats', 'steps', 'expeditions', 'seals', 'flags', 'quests',
    'stations', 'plaques', 'timers', 'yarn', 'codex', 'receipts'],
  settings: ['campaign'],
  party: ['campaign', 'heroes', 'items', 'expeditions'],
  items: ['items'], equipped: ['heroes', 'items'], materials: ['mats'], orders: ['orders'], steps: ['steps', 'campaign', 'heroes'],
  expedition: ['expeditions', 'campaign'], reachable: ['expeditions', 'campaign', 'seals', 'heroes'], run: ['runs'], waitingOnMe: ['seals', 'runs'],
  gate: ['runs', 'campaign', 'heroes'], stations: ['stations'], plaques: ['plaques'], timers: ['timers'], flags: ['flags'],
  quests: ['quests'], yarn: ['yarn'], codex: ['codex'], assists: ['assists', 'stations'], receipts: ['receipts'],
} satisfies Record<string, CollectionKey[]>;

const newestFirst = <T extends { at: number; id?: string }>(a: T, b: T): number =>
  b.at - a.at || ((a.id ?? '') < (b.id ?? '') ? 1 : -1);

export type Selectors = ReturnType<typeof createSelectors>;

export function createSelectors(env: Env, store: Store, here: HereTracker) {
  const me = (): MemberId | null => env.crew().me?.id ?? null;
  const partner = (): MemberId | null => env.crew().partner?.id ?? null;

  const campaign = (): Campaign | null => store.get<Campaign>('campaign', 'main') ?? null;
  const hero = (id: MemberId | null | undefined): HeroDoc | undefined => (id ? store.get<HeroDoc>('heroes', id) : undefined);
  const heroesBySeat = (camp: Campaign): Partial<Record<Seat, HeroDoc>> =>
    ({ a: hero(camp.seats.a), b: hero(camp.seats.b) });
  /** Members with a Tender, in seat order. Fray's place is never in here. */
  const realMembers = (camp: Campaign | null = campaign()): MemberId[] =>
    (camp ? [camp.seats.a, camp.seats.b] : []).filter((id): id is MemberId => Boolean(id && hero(id)));

  const content = (): ContentIndex | undefined => env.content.get();
  const level = (camp: Campaign | null = campaign()): number => levelFromXp(camp?.partyXp ?? 0).level;

  function settings(camp: Campaign | null = campaign()): RpgSettingsView {
    const s = camp?.settings;
    const mine = me();
    const theirs = partner();
    return {
      pace: s?.pace ?? 'daily',
      tuning: effectiveTuning(s?.tuning ?? 'standard', env.port.mutual('custom.rpg.knottier')),
      openTable: Boolean(s?.openTable) && env.port.mutual('custom.rpg.open-table'),
      dontWaitForMe: Boolean(mine && s?.dontWaitFor.includes(mine)),
      partnerSaysDontWait: Boolean(theirs && s?.dontWaitFor.includes(theirs)),
    };
  }

  const item = (uid: string): ItemInstance | undefined => store.get<ItemInstance>('items', uid);
  const sources = (camp: Campaign): PartySources => ({ camp, heroes: heroesBySeat(camp), item, tuning: settings(camp).tuning });

  const partnerHasHero = (): boolean => hero(partner()) !== undefined;
  /** Paired, with a Tender, not Ashore, and not asking to be skipped. */
  function waitsForPartner(camp: Campaign | null = campaign()): boolean {
    return partnerHasHero() && !env.port.partnerAshore() && !settings(camp).partnerSaysDontWait;
  }
  /** Here and playing: this is what waives a Step and readies a Together moment. */
  const partnerHere = (): boolean => here.partnerHere() && partnerHasHero();

  const heroes = (camp: Campaign | null = campaign()): PartyHero[] => {
    const c = content();
    return c && camp ? partyHeroes(env.content, c, sources(camp)) : [];
  };
  function snapshot(expeditionId?: string, camp: Campaign | null = campaign()): PartySnapshot | undefined {
    const c = content();
    if (!c || !camp) return undefined;
    return partySnapshot(env.content, c, sources(camp), expeditionId ? store.get<ExpeditionDoc>('expeditions', expeditionId) : undefined);
  }

  function party(): PartyView {
    const camp = campaign();
    const lv = levelFromXp(camp?.partyXp ?? 0);
    const mine = hero(me());
    const theirs = hero(partner());
    let all: PartyHero[] | undefined;
    const build = (h?: HeroDoc): HeroBuild | undefined => (h ? buildOf(h) : undefined);
    return {
      level: lv.level, xp: { into: lv.into, toNext: lv.toNext }, seat: mine?.seat ?? null, me: build(mine), partner: build(theirs),
      fray: Boolean(mine) && !theirs,
      stats: (id: MemberId): HeroStats | undefined => (all ??= heroes(camp)).find((h) => h.build.memberId === id)?.stats,
      snapshot: (id) => snapshot(id, camp),
      partnerHere: here.partnerHere(), partnerAshore: env.port.partnerAshore(), waitsForPartner: waitsForPartner(camp),
    };
  }

  const items = (f: { ownerId?: MemberId; slot?: Slot } = {}): ItemInstance[] => {
    const c = content();
    return store.list<ItemInstance>('items').map((s) => s.data)
      .filter((i) => (f.ownerId === undefined || i.ownerId === f.ownerId)
        && (f.slot === undefined || c?.get<{ slot: Slot }>('item', i.baseId)?.slot === f.slot))
      .sort((a, b) => b.foundAt - a.foundAt || (a.uid < b.uid ? 1 : -1));
  };
  const equipped = (memberId: MemberId): Partial<Record<Slot, ItemInstance>> => {
    const h = hero(memberId);
    return h ? wornBy(h, item) : {};
  };
  const stock = (memberId: MemberId, materialId: Id): number =>
    Math.max(0, store.get<MatDoc>('mats', `${memberId}.${materialId}`)?.n ?? 0);
  const materials = (memberId: MemberId | null = me()): Record<Id, number> => {
    const out: Record<Id, number> = {};
    for (const { data: m } of store.list<MatDoc>('mats')) if (m.memberId === memberId && m.n > 0) out[m.materialId] = m.n;
    return out;
  };
  const orders = (memberId: MemberId | null = me()): StandingOrders | undefined =>
    (memberId ? store.get<OrdersDoc>('orders', memberId)?.orders : undefined);

  /** My Steps as of today, before anything is written. */
  const stepsDoc = (memberId: MemberId): StepsDoc =>
    accrue(store.get<StepsDoc>('steps', memberId), memberId, env.port.today(), stepsCap(campaign()), env.port.dayDiff);
  function steps(): StepsView {
    const camp = campaign();
    const mine = me();
    const cap = stepsCap(camp);
    if (!camp || !mine) return { banked: 0, cap, freeNow: false, nextDay: false, offPathToday: 0 };
    const doc = stepsDoc(mine);
    return { banked: doc.banked, cap, freeNow: partnerHere(), nextDay: doc.banked < cap, offPathToday: offPathToday(doc, env.port.today()) };
  }

  const expedition = (id?: string): ExpeditionDoc | undefined => {
    const which = id ?? campaign()?.expeditionId;
    return which ? store.get<ExpeditionDoc>('expeditions', which) : undefined;
  };

  /** A member's locked pick for the fork after `at`. */
  function routePick(expeditionId: string, at: string | null, memberId: MemberId | null): string | undefined {
    const seal = memberId ? store.get<SealDoc<{ nodeId?: unknown }>>('seals', `${sealCtx('route', expeditionId, at ?? 'start')}.${memberId}`) : undefined;
    const pick = seal?.locked ? seal.payload?.nodeId : undefined;
    return typeof pick === 'string' ? pick : undefined;
  }

  function reachableView(expeditionId?: string): ReachableView {
    const e = expedition(expeditionId);
    if (!e || e.status !== 'active') return { nodes: [], partnerVoted: false, openRunId: null };
    const openRunId = e.openRunId ?? null;
    const nodes = reachable(e);
    const ids = nodes.map((n) => n.id);
    const mine = routePick(e.id, e.at ?? null, me());
    const theirs = routePick(e.id, e.at ?? null, partner());
    const myVote = mine !== undefined && ids.includes(mine) ? mine : undefined;
    const partnerVoted = theirs !== undefined && ids.includes(theirs);
    const until = e.forkSince + ROUTE_WAIT_MS;
    const waiting = !openRunId && nodes.length > 1 && myVote !== undefined && !partnerVoted && waitsForPartner() && env.now() < until
      && (here.partnerOnline() || ROUTE_WAIT_WHEN_PARTNER_OFFLINE);
    return {
      nodes, partnerVoted, openRunId, ...(myVote !== undefined ? { myVote } : {}), ...(waiting ? { resolvesAt: until } : {}),
    };
  }

  const run = (id: string): RunDoc | undefined => store.get<RunDoc>('runs', id);
  const openRuns = (): RunDoc[] => store.list<RunDoc>('runs').map((s) => s.data).filter((r) => r.status === 'open')
    .sort((a, b) => b.openedAt - a.openedAt || (a.id < b.id ? 1 : -1));
  /** One entry per open run where the partner's own lock (never Fray's) is in and mine is not, for a fight's current round. */
  function waitingOnMe(): WaitingOnMe[] {
    const mine = me();
    const theirs = partner();
    if (!mine || !theirs) return [];
    const out = new Map<string, WaitingOnMe>();
    for (const { data: s } of store.list<SealDoc>('seals')) {
      if (s.memberId !== theirs || !s.locked || s.by === FRAY_ID || !s.runId || out.has(s.runId)) continue;
      const r = run(s.runId);
      if (r?.status !== 'open' || (r.battle && s.epoch !== r.battle.round)) continue;
      const m = store.get<SealDoc>('seals', `${s.ctx}.${mine}`);
      if (!(m?.locked && m.epoch === s.epoch)) out.set(s.runId, { runId: s.runId, ctx: s.ctx });
    }
    return [...out.values()];
  }
  const gateOf = (r: Pick<RunDoc, 'together' | 'waitUntil'>): TogetherGateView =>
    togetherGate(r, { partnerHere: partnerHere(), waitsForPartner: waitsForPartner(), now: env.now() });
  const gate = (runId: string): TogetherGateView => {
    const r = run(runId);
    return r && r.status === 'open' ? gateOf(r) : { state: 'open' };
  };

  const stationLevel = (id: StationId): number => store.get<StationDoc>('stations', id)?.level ?? 1;
  const stations = (): Record<StationId, StationView> =>
    Object.fromEntries(STATION_IDS.map((id) => {
      const d = store.get<StationDoc>('stations', id);
      return [id, { level: d?.level ?? 1, progress: d?.progress ?? {} }];
    })) as Record<StationId, StationView>;
  const plaques = (stationId?: StationId): PlaqueDoc[] =>
    store.list<PlaqueDoc>('plaques').map((s) => s.data).filter((p) => !stationId || p.stationId === stationId)
      .sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const timers = (kind?: Id): TimerDoc[] =>
    store.list<TimerDoc>('timers').map((s) => s.data).filter((t) => !kind || t.kind === kind)
      .sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running') || b.startedAt - a.startedAt);
  const flags = (chapterId: Id): Record<string, number> => store.get<FlagsDoc>('flags', chapterId)?.flags ?? {};
  const quest = (id: Id): QuestDoc | undefined => store.get<QuestDoc>('quests', id);
  const quests = (): QuestDoc[] => store.list<QuestDoc>('quests').map((s) => s.data).sort((a, b) => b.startedAt - a.startedAt);

  function yarn(o: { chapterId?: Id; limit?: number; since?: number } = {}): YarnEntry[] {
    return store.list<YarnDoc>('yarn').map((s) => s.data)
      .filter((e) => (o.chapterId === undefined || e.chapterId === o.chapterId) && (o.since === undefined || e.at > o.since))
      .sort(newestFirst).slice(0, o.limit ?? 50);
  }
  const codex = (kind: CodexKind): Record<Id, CodexView> => {
    const out: Record<Id, CodexView> = {};
    for (const { data: d } of store.list<CodexDoc>('codex')) {
      if (d.kind === kind && d.count > 0) out[d.id] = { firstAt: d.firstAt ?? 0, by: d.by ?? 'both', count: d.count };
    }
    return out;
  };
  const counters = (): Record<Counter, number> =>
    Object.fromEntries(COUNTERS.map((c) => [c, store.get<CodexDoc>('codex', `stat.${c}`)?.count ?? 0])) as Record<Counter, number>;
  const assists = (memberId: MemberId | null = me()): AssistsView => ({
    tokens: (memberId ? store.get<AssistsDoc>('assists', memberId)?.tokens : undefined) ?? [],
    cap: stationLevel('bunkroom') >= 2 ? 2 : 1,
  });
  const receipt = (key: string): GrantReceipt | undefined => store.get<ReceiptDoc>('receipts', key)?.receipt;
  const receipts = (f: { kinds: ReceiptDoc['kind'][]; since?: number; by?: MemberId }): ReceiptRow[] =>
    store.list<ReceiptDoc>('receipts').map((s) => s.data)
      .filter((r) => f.kinds.includes(r.kind) && (f.since === undefined || r.at > f.since) && (f.by === undefined || r.by === f.by))
      .sort((a, b) => b.at - a.at || (a.key < b.key ? 1 : -1))
      .map((r) => ({ key: r.key, kind: r.kind, at: r.at, by: r.by, ...(r.made ? { made: r.made } : {}), ...(r.item ? { item: r.item } : {}) }));

  function campaignView(): CampaignView {
    if (store.needsUpdate()) return { campaign: null, status: 'needs-update' };
    const camp = campaign();
    if (camp) return { campaign: camp, status: 'ready' };
    return { campaign: null, status: store.isLoading('campaign') ? 'loading' : 'none' };
  }

  /** Seat of a member in the campaign, whether or not they have a Tender. */
  const seat = (memberId: MemberId): Seat | null => { const camp = campaign(); return camp ? seatOf(camp, memberId) : null; };

  return {
    me, partner, campaign, campaignView, settings, party, items, item, equipped, stock, materials, orders, steps, stepsDoc, expedition,
    reachable: reachableView, routePick, run, openRuns, waitingOnMe, gate, gateOf, stations, stationLevel, plaques, timers, flags, quest, quests, yarn, codex,
    counters, assists, receipt, receipts, hero, heroes, realMembers, snapshot, waitsForPartner, partnerHere, partnerHasHero, level,
    content, seat,
  };
}
