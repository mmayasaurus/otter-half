// Test helpers for this kit and everything built on it. Import path: '@/kits/rpg-save/testing'. Never import this from
// code that ships.
import { buildIndex, fixtures, generateExpedition, levelFromXp, rollItem, xpToNext } from '@/kits/rpg-engine';
import type { CallingId, ContentIndex, HeroBuild, Id, ItemSeed, MemberId, Rarity, StationDef } from '@/kits/rpg-engine';
import { defaultLoadout, defaultOrders, knownSkillsAt, loadCore } from '@/kits/rpg-content';
import { newCampaign } from './campaign';
import { COLLECTIONS, DOC_V, STATION_IDS, STEPS_PER_DAY } from './constants';
import type { CollectionKey } from './constants';
import type { ContentPort } from './env';
import { createFakeServer } from './fake';
import type { FakeClient, FakeServer } from './fake';
import { createKit } from './kit';
import type { Kit } from './kit';
import { ordersFor } from './party';
import type { MutualId, RpgPlatform } from './port';
import type { DayKey, ExpeditionDoc, HeroDoc, RewardReceipt, Seat } from './types';

// rpg-content's helpers travel with its core and refuse to work before it is there. The app has it by the time it holds an index;
// here the index is built by hand, so the core is fetched once, and everything below can stay synchronous.
await loadCore();

export { createFakeServer };
/** Runs the hooks and `RpgGate` on a test kit: `const back = swapKit(a)`, and `back()` when the test is over. */
export { swapKit } from './current';
export type { FakeClient, FakeServer };
export type { FakeClock } from './fake';
export type { Kit } from './kit';
export type { ContentPort, DbLike, Env, PartnerPresence } from './env';
export type { MutualId, RpgPlatform } from './port';
export type { DriverCore, DriverView } from './driver';
export type { Selectors } from './selectors';

// ---- content

let testIndex: ContentIndex | undefined;
/** The engine's small `fx-*` content plus what it leaves out: six stations, two temperaments, one origin. */
export function testContent(): ContentIndex {
  testIndex ??= buildIndex({
    ...fixtures.core,
    stations: STATION_IDS.map((id): StationDef => ({
      id, name: id, desc: 'For tests.', gives: ['One', 'Two', 'Three', 'Four', 'Five'],
      levels: [1, 2, 3, 4].map((n) => ({ shells: 10 * n, mats: { 'spare-line': 2 * n } })),
    })),
    temperaments: ['dry', 'warm'].map((id) => ({ id, name: id, blurb: 'For tests.' })),
    origins: [{ id: 'or-fx', name: 'The Test Flats', blurb: 'Very flat.', leanTrait: 'any', mementoId: 'fx-shell', flag: 'from-the-flats' }],
  }, [fixtures.chapter]);
  return testIndex;
}

/** A content port over a finished index: every chapter in it is available and nothing has to load. */
export function contentPort(index: ContentIndex): ContentPort {
  return {
    contentV: index.contentV,
    chapters: (index.all('chapter') as { id: Id; index: number; regionId: Id }[])
      .map(({ id, index: at, regionId }) => ({ id, index: at, regionId, available: true })).sort((a, b) => a.index - b.index),
    get: () => index, load: () => Promise.resolve(index), subscribe: () => () => undefined,
    knownSkillsAt: (c, calling, level, path) => knownSkillsAt(c, calling, level, path),
    defaultLoadout: (c, calling, level, path) => defaultLoadout(c, calling, level, path),
    defaultOrders: (c, calling, level) => defaultOrders(c, calling, level),
  };
}

// ---- platform

export interface PortCall { fn: keyof RpgPlatform; args: unknown[] }
export interface FakePort extends RpgPlatform {
  calls: PortCall[];
  /** Everything a method was called with. */
  of(fn: keyof RpgPlatform): unknown[][];
  /** Turn a mutual switch on, or send the partner Ashore. */
  switches: Set<MutualId>;
  ashore: boolean;
  /** What is left in the purse; a spend with a known key takes nothing. */
  purse: number;
}

const dayOf = (ms: number): DayKey => new Date(ms).toISOString().slice(0, 10);

/** A platform that remembers every call and pays every reward once per key and source. */
export function fakePort(now: () => number, over: Partial<RpgPlatform> = {}, today: () => DayKey = () => dayOf(now())): FakePort {
  const calls: PortCall[] = [];
  const paid = new Set<string>();
  const switches = new Set<MutualId>();
  const reward = (key: string, r: Partial<RewardReceipt>): RewardReceipt => {
    const duplicate = paid.has(key);
    paid.add(key);
    return { shells: 0, pearls: 0, bondXp: 0, resting: false, ...r, duplicate };
  };
  const base: RpgPlatform = {
    grantKey: (key, source) => Promise.resolve(reward(`${key}|${source}`, { shells: 10, bondXp: 10 })),
    pairHalf: (pairId, _moduleId, complete) => Promise.resolve(reward(`pair|${pairId}`, { pearls: complete ? 1 : 0 })),
    spendShells(amount, _moduleId, _itemRef, key) {
      if (paid.has(`spend|${key}`)) return Promise.resolve('ok');
      if (port.purse < amount) return Promise.resolve('short');
      port.purse -= amount;
      paid.add(`spend|${key}`);
      return Promise.resolve('ok');
    },
    mirrorStat: () => undefined, stampQuestDay: () => Promise.resolve(), today,
    dayDiff: (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000),
    partnerAshore: () => port.ashore, mutual: (id) => switches.has(id),
    usePartnerAshore: () => port.ashore, useMutual: (id) => switches.has(id), useToday: today,
    notice: () => Promise.resolve(), resolveNotice: () => Promise.resolve(), feed: () => Promise.resolve(), recordPlay: () => undefined,
    ...over,
  };
  const quiet = new Set<string>(['today', 'dayDiff', 'partnerAshore', 'mutual', 'usePartnerAshore', 'useMutual', 'useToday']);
  const port = { calls, switches, ashore: false, purse: 1000, of: (fn: keyof RpgPlatform) => calls.filter((c) => c.fn === fn).map((c) => c.args) } as FakePort;
  for (const fn of Object.keys(base) as (keyof RpgPlatform)[]) {
    const real = base[fn] as (...args: unknown[]) => unknown;
    Object.assign(port, { [fn]: (...args: unknown[]) => {
      if (!quiet.has(fn)) calls.push({ fn, args });
      return real(...args);
    } });
  }
  return port;
}

// ---- kits

export interface TestKit extends Kit { client: FakeClient; port: FakePort }

/** One phone running the kit. */
export function makeKit(c: FakeClient, o: { today?: () => DayKey; content?: ContentIndex; port?: Partial<RpgPlatform> } = {}): TestKit {
  const port = fakePort(c.env.now, o.port, o.today);
  const kit = createKit({ ...c.env, port, content: contentPort(o.content ?? testContent()) });
  return Object.assign(kit, { client: c, port });
}

/** Lets everything that is already on its way arrive. Advance `server.clock` for what waits on time. */
export async function settle(rounds = 60): Promise<void> {
  for (let i = 0; i < rounds; i++) await Promise.resolve();
}

/** A build as `createHero` takes it. */
export function heroBuild(name: string, calling: CallingId, index: ContentIndex = testContent(), level = 1): Omit<HeroBuild, 'memberId' | 'equip'> {
  const known = knownSkillsAt(index, calling, level);
  const two = (index.all('temperament') as { id: Id }[]).map((t) => t.id);
  return {
    name, calling, origin: (index.all('origin') as { id: Id }[])[0]?.id ?? 'or-fx', temperaments: [two[0] ?? 'dry', two[1] ?? 'warm'],
    look: { kin: 'otter', fur: 'plain', face: 'plain', ears: 'round', tail: 'plain', palette: { main: 'brown', accent: 'cream', trim: 'teal' } },
    traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, knownSkillIds: known, skillIds: defaultLoadout(index, calling, level),
  };
}

/** An item as a roll makes it, always the same one for the same input. */
export function itemSeed(baseId: Id, o: { rarity?: Rarity; ilvl?: number; plus?: ItemSeed['plus']; twinKey?: string } = {}, index: ContentIndex = testContent()): ItemSeed {
  const seed = rollItem(baseId, o.rarity ?? 0, o.ilvl ?? 1, 'testing', baseId, index);
  return { ...seed, plus: o.plus ?? seed.plus, ...(o.twinKey ? { twinKey: o.twinKey } : {}) };
}

/** The least party XP that makes this level. */
export function xpForLevel(level: number): number {
  let xp = 0;
  for (let n = 1; n < level; n++) xp += xpToNext(n);
  return xp;
}

export const ALDER = { id: 'm-a', name: 'Alder' };
export const BIRCH = { id: 'm-b', name: 'Birch' };

/**
 * Two phones in a campaign that is already under way. `heroes: 1` leaves Birch without a Tender; `expedition` puts them
 * on the first story map. The documents are placed directly, so nothing has been spent, posted or announced.
 */
export function seedCampaign(s: FakeServer, o: { level?: number; heroes?: 1 | 2; expedition?: boolean; content?: ContentIndex } = {}): { a: TestKit; b: TestKit } {
  const index = o.content ?? testContent();
  const a = makeKit(s.client(ALDER), { content: index });
  const b = makeKit(s.client(BIRCH), { content: index });
  const at = s.clock.now();
  const level = o.level ?? 1;
  const put = (key: CollectionKey, id: string, data: unknown): void => s.put(COLLECTIONS[key], id, data);
  const { env } = a;

  const camp = { ...newCampaign(env, ALDER.id), seed: 'c-seeded', partyXp: xpForLevel(level) };
  const people: [MemberId, string, CallingId, Seat][] = [[ALDER.id, ALDER.name, 'breakwater', 'a'], [BIRCH.id, BIRCH.name, 'whipcord', 'b']];
  for (const [memberId, name, calling, seat] of people.slice(0, o.heroes ?? 2)) {
    const hero: HeroDoc = { ...heroBuild(name, calling, index, level), v: DOC_V.heroes, memberId, equip: {}, seat, createdAt: at };
    if (seat === 'b') camp.seats.b = memberId;
    put('heroes', memberId, hero);
    put('orders', memberId, { v: DOC_V.orders, memberId, orders: ordersFor(env.content, index, hero, level), updatedAt: at });
    put('steps', memberId, { v: DOC_V.steps, memberId, banked: STEPS_PER_DAY, day: env.port.today(), spent: 0 });
    put('assists', memberId, { v: DOC_V.assists, memberId, tokens: [] });
  }
  if (o.expedition) {
    const chapter = index.chapter(camp.chapterId);
    const plan = chapter.expeditions[0]!;
    const id = `x-${chapter.id}-0`;
    const doc: ExpeditionDoc = {
      v: DOC_V.expeditions, id, kind: plan.kind === 'short' ? 'short' : 'story', chapterId: chapter.id, index: 0, level: levelFromXp(camp.partyXp).level,
      map: generateExpedition({
        seed: camp.seed, chapterId: chapter.id, index: 0, kind: plan.kind === 'short' ? 'short' : 'story', rules: index.region(chapter.regionId).rules,
        chartLevel: 1, playedSceneIds: [],
      }, index),
      at: null, path: [], forkSince: at, openRunId: null, openNodeId: null, paid: [], lastRouteWonBy: null, supplies: {}, paws: 3, grit: 0,
      tether: 0, buffs: [], status: 'active', startedBy: ALDER.id, startedAt: at,
    };
    put('expeditions', id, doc);
    camp.expeditionId = id;
  }
  put('campaign', 'main', camp);
  return { a, b };
}
