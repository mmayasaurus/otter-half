// The whole engine over an in-memory two-phone Raft (testing/fakeSdk) with the real platform services on top.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('./testing/fakeSdk'));
const growth = vi.hoisted(() => ({ calls: [] as [string, number][] }));
vi.mock('@/kits/pet-otter-kit', async (original) => ({
  ...(await original<typeof import('@/kits/pet-otter-kit')>()),
  setGrowth: (id: string, days: number) => {
    growth.calls.push([id, days]);
    return Promise.resolve({ stage: 'pup', stageChanged: false });
  },
}));

import { rewards, settings } from '@/core/services';
import { amended } from './amend';
import { RAFT_UP_REF, logCare, setCareShare, undoCare } from './care';
import { COLL, COVE, KIT_ID } from './constants';
import { archiveCareItem, completeCareItem, hideWholeItems, joinCareItem, leaveCareItem, saveCareItem } from './items';
import { addDays, monthOf, prevWeek, weekOf } from './logic/dates';
import { settlePearl } from './pearl';
import { poolOf } from './pool';
import { nightKey, raftUp } from './raft';
import { setLowTide, setSheltering, squeeze } from './rest';
import { settle } from './settle';
import { items } from './store';
import { db, reset, setOnline, use, world } from './testing/fakeSdk';
import { spendWarmth } from './warmth';
import { setWhereabouts } from './whereabouts';
import type { CareDoc, CareItemInput, DayMark, MemberState, MineState, NightDoc, PearlDoc, WeekDoc } from './types';

// Whole scenarios over the real services: slow only because of a busy machine, never because of a timer.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const NOON = new Date(2026, 2, 10, 12).getTime(); // a Tuesday
const DAY = '2026-03-10';
const HOUR = 3_600_000;
const A = 'm_a';
const B = 'm_b';
const all = <T>(coll: string): T[] => db.list(coll).map((d) => d.data as T);
const one = <T>(coll: string, id: string): T | undefined => db.get(coll, id)?.data as T | undefined;
/** Everything the server holds, whoever may see it. */
const raw = (): string => JSON.stringify([...world.server].map(([c, docs]) => [c, [...docs]]));
const care = (): CareDoc[] => all<CareDoc>(COLL.care(monthOf(DAY)));
const pearl = (): PearlDoc | undefined => one<PearlDoc>(COLL.raft, 'pearl');
/** Let the background half of the pipeline finish. */
async function drain(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await settle();
    await new Promise((r) => setTimeout(r, 0));
  }
}
async function as<T>(phone: 'a' | 'b', fn: () => Promise<T>): Promise<T> {
  await drain();
  use(phone);
  const value = await fn();
  await drain();
  return value;
}
const goal = (over: Partial<CareItemInput> = {}): CareItemInput => ({
  owner: A, mode: 'mine', module: 'pet-goals', title: 'Stretch', icon: '🐚', kind: 'goal', schedule: { kind: 'daily' }, share: 'me', ...over,
});
const code = (p: Promise<unknown>): Promise<string> => p.then(() => 'resolved', (e: { code?: string; name: string }) => e.code ?? e.name);

beforeEach(() => {
  reset(NOON);
  growth.calls = [];
});
afterEach(drain);

describe('logCare', () => {
  it('turns the first care of a day into everything at once', async () => {
    const r = await as('a', () => logCare({ kind: 'breath', source: 'pet-breath', minutes: 5, label: 'Slow tide' }));
    expect(r).toMatchObject({ warmthGained: 9, warmthNow: 9, overflow: 0, shells: 2, pearls: 0, firstOfDay: true, pearlHalf: 'set', ripplesDone: [] });
    expect(r.bondXp).toBe(COVE.xpPerCare + COVE.xpFirstOfDay);
    expect(r.tidePool).toMatchObject({ drops: 1, level: 1 });
    expect(one<DayMark>(COLL.days, `${DAY}_${A}`)).toMatchObject({ by: A, day: DAY, n: 1, first: NOON });
    expect(one<MemberState>(COLL.members, A)?.warmth).toBe(9);
    expect(pearl()?.waiting).toMatchObject({ by: A, day: DAY });
    expect(growth.calls[0]).toEqual([A, 1]);
    expect(r.entry).not.toHaveProperty('g');
  });
  it('rewards six entries a day, counts three drops, and gives a fourth of a kind one Warmth', async () => {
    const got = [];
    for (let i = 0; i < 7; i++) got.push(await as('a', () => logCare({ kind: 'goal', source: 'x' })));
    expect(got.map((r) => r.warmthGained)).toEqual([5, 5, 5, 1, 1, 1, 1]);
    expect(got.map((r) => r.tidePool.drops)).toEqual([1, 1, 1, 0, 0, 0, 0]);
    expect(got.map((r) => r.shells)).toEqual([2, 2, 2, 2, 2, 2, 0]);
    expect(got.map((r) => r.firstOfDay)).toEqual([true, false, false, false, false, false, false]);
    expect(got[6].tidePool.level).toBe(3);
  });
  it('banks 90 Warmth and turns the rest into sparkle', async () => {
    let last;
    for (const kind of ['breath', 'focus', 'sound', 'movement', 'checkin', 'gratitude', 'rest'] as const) last = await as('a', () => logCare({ kind, source: 'x', minutes: 30 }));
    expect(last).toMatchObject({ warmthNow: 90, overflow: 15, warmthGained: 15 });
    expect(one<WeekDoc>(COLL.weeks, weekOf(DAY))?.sparkle).toBe(15);
  });
  it('validates and explains', async () => {
    expect(await code(logCare({ kind: 'nap' as never, source: 'x' }))).toBe('invalid');
    expect(await code(logCare({ kind: 'rest', source: '' }))).toBe('invalid');
    expect(await code(logCare({ kind: 'rest', source: 'x', minutes: -1 }))).toBe('invalid');
    expect(care()).toHaveLength(0);
  });
  it('keeps two quick taps apart', async () => {
    const [x, y] = await Promise.all([logCare({ kind: 'goal', source: 'x' }), logCare({ kind: 'goal', source: 'x' })]);
    expect([x.firstOfDay, y.firstOfDay].sort()).toEqual([false, true]);
    expect(one<DayMark>(COLL.days, `${DAY}_${A}`)?.n).toBe(2);
  });
});

describe('privacy', () => {
  it('sends nothing about a private entry except the day mark', async () => {
    await as('a', () => logCare({ kind: 'reflection', source: 'pet-journal', label: 'A hard day', share: 'me' }));
    use('b');
    expect(care()).toHaveLength(0);
    const seen = JSON.stringify([...world.server.keys()].map((c) => db.list(c)));
    expect(seen).not.toContain('A hard day');
    expect(seen).not.toContain('reflection');
  });
  it("never stores the label of a 'sky' entry", async () => {
    await as('a', () => logCare({ kind: 'reflection', source: 'pet-journal', label: 'Secret words', share: 'sky' }));
    expect(raw()).not.toContain('Secret words');
  });
  it('opens and closes an entry', async () => {
    const r = await as('a', () => logCare({ kind: 'gratitude', source: 'pet-journal', label: 'Warm tea', share: 'me' }));
    await setCareShare(r.entry.id, 'full');
    use('b');
    expect(care()[0]).toMatchObject({ label: 'Warm tea', share: 'full' });
    use('a');
    await setCareShare(r.entry.id, 'sky');
    expect(raw()).not.toContain('Warm tea');
    await setCareShare(r.entry.id, 'me', 'Warm tea');
    use('b');
    expect(care()).toHaveLength(0);
    use('a');
    expect(care()).toHaveLength(1);
    expect(care()[0]).toMatchObject({ label: 'Warm tea', share: 'me' });
    expect(care()[0].id).not.toBe(r.entry.id);
  });
  it('needs the server to open a private entry, and loses nothing when it is away', async () => {
    const r = await as('a', () => logCare({ kind: 'gratitude', source: 'x', label: 'Warm tea', share: 'me' }));
    setOnline(false);
    expect(await code(setCareShare(r.entry.id, 'sky'))).toBe('OfflineError');
    expect(care()[0].label).toBe('Warm tea');
    setOnline(true);
  });
});

describe('the Pearl from two halves', () => {
  it('pays one Pearl to the pair and reports it once', async () => {
    await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    const r = await as('b', () => logCare({ kind: 'goal', source: 'x' }));
    expect(r).toMatchObject({ pearlHalf: 'completed', pearls: 1 });
    expect(pearl()).toMatchObject({ waiting: null, made: 1 });
    const again = await as('a', () => logCare({ kind: 'rest', source: 'x' }));
    expect(again).toMatchObject({ pearlHalf: 'none', pearls: 0 });
    await settlePearl(DAY);
    expect(pearl()?.made).toBe(1);
  });
  it('waits for as long as it takes', async () => {
    await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    world.time = NOON + 9 * 24 * HOUR;
    const r = await as('b', () => logCare({ kind: 'goal', source: 'x' }));
    expect(r.pearlHalf).toBe('completed');
  });
  it("puts yesterday's half on the raft before today's, also when I log first and settle later", async () => {
    use('a');
    setOnline(false);
    await logCare({ kind: 'goal', source: 'x' });
    await new Promise((r) => setTimeout(r, 0));
    await as('b', () => logCare({ kind: 'goal', source: 'x' }));
    world.time += 24 * HOUR;
    use('a');
    setOnline(true);
    const r = await logCare({ kind: 'goal', source: 'x' }); // no reconciler in between
    expect(r.pearlHalf).toBe('set'); // yesterday's met the waiting half, so today's is a new one
    await drain();
    expect(pearl()).toMatchObject({ made: 1, waiting: { by: A, day: addDays(DAY, 1) } });
  });
  it('settles halves set offline by both once they are back', async () => {
    use('a');
    setOnline(false);
    const r = await logCare({ kind: 'goal', source: 'x' });
    expect(r).toMatchObject({ pearlHalf: 'set', firstOfDay: true });
    await drain();
    expect(world.server.get(COLL.raft)?.get('pearl')).toBeUndefined();
    await as('b', () => logCare({ kind: 'goal', source: 'x' }));
    use('a');
    setOnline(true);
    await drain();
    expect(pearl()).toMatchObject({ waiting: null, made: 1 });
    expect(one<DayMark>(COLL.days, `${DAY}_${A}`)?.p).not.toBe('pending');
  });
});

describe('who tells the reward', () => {
  /** What the app shell would announce, as [reason, quiet]. */
  const heard = async (fn: () => Promise<unknown>): Promise<[string, boolean][]> => {
    const events: [string, boolean][] = [];
    const stop = rewards.onGranted((e) => { events.push([e.reason, e.quiet === true]); });
    await fn();
    await drain();
    stop();
    return events;
  };
  it('is the care toast for an entry and its Pearl, never the shell as well', async () => {
    await as('b', () => logCare({ kind: 'goal', source: 'x' }));
    use('a');
    expect(await heard(() => logCare({ kind: 'goal', source: 'x' }))).toEqual([['Tended in the Cove', true], ['Two halves met', true]]);
  });
  it('is the shell for a Raft Up, which has no care toast, and for what the reconciler pays', async () => {
    const raft = await heard(raftUp);
    expect(raft.length).toBeGreaterThan(0);
    expect(raft.every(([, quiet]) => !quiet)).toBe(true);
    await as('b', () => logCare({ kind: 'goal', source: 'x' }));
    use('a');
    world.time += 24 * HOUR;
    setOnline(false);
    await logCare({ kind: 'goal', source: 'x' });
    use('b');
    world.time += HOUR;
    await as('b', () => logCare({ kind: 'goal', source: 'x' }));
    use('a');
    setOnline(true);
    expect((await heard(settle)).filter(([reason]) => reason === 'Two halves met')).toEqual([['Two halves met', false]]);
  });
});

describe('undo', () => {
  it('puts everything back within ten minutes', async () => {
    const r = await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    world.time += 9 * 60_000;
    expect(await undoCare(r.entry.id)).toBe(true);
    await drain();
    expect(care()).toHaveLength(0);
    expect(one<DayMark>(COLL.days, `${DAY}_${A}`)?.n).toBe(0);
    expect(one<MemberState>(COLL.members, A)?.warmth).toBe(0);
    expect(pearl()?.waiting ?? null).toBeNull();
    expect(poolOf(weekOf(DAY), DAY).level).toBe(0);
    expect(await undoCare(r.entry.id)).toBe(false);
    expect(rewards.wallet()).toMatchObject({ shells: 0, xp: 0 });
    const redo = await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    expect(redo).toMatchObject({ firstOfDay: true, pearlHalf: 'set', shells: COVE.shellsPerCare });
  });
  it('still finds the reward of an entry that was hidden meanwhile', async () => {
    const r = await as('a', () => logCare({ kind: 'goal', source: 'x', share: 'full' }));
    await as('a', () => setCareShare(r.entry.id, 'me'));
    const moved = care()[0];
    expect(moved.id).not.toBe(r.entry.id);
    expect(await undoCare(moved.id)).toBe(true);
    await drain();
    expect(rewards.wallet()).toMatchObject({ shells: 0, xp: 0 });
  });
  it('works from a toast that still knows an entry by its first id', async () => {
    const r = await as('a', () => logCare({ kind: 'goal', source: 'x', share: 'full' }));
    await as('a', () => setCareShare(r.entry.id, 'me'));
    await as('a', () => setCareShare(r.entry.id, 'me', 'Renamed'));
    expect(care()[0].label).toBe('Renamed');
    expect(await undoCare(r.entry.id)).toBe(true);
    expect(care()).toHaveLength(0);
  });
  it('returns the Shells of a spare half along with the entry that earned it', async () => {
    await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    world.time += 24 * HOUR;
    const before = rewards.wallet().shells;
    const r = await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    expect(r.shells).toBe(COVE.shellsPerCare + COVE.spareHalfShells);
    expect(rewards.wallet().shells).toBe(before + r.shells);
    await as('a', () => undoCare(r.entry.id));
    expect(rewards.wallet().shells).toBe(before);
    const again = await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    expect(rewards.wallet().shells).toBe(before + again.shells);
  });
  it('returns the Shells of an undo made without a network, once there is one', async () => {
    const r = await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    expect(rewards.wallet().shells).toBe(COVE.shellsPerCare);
    use('a');
    setOnline(false);
    expect(await undoCare(r.entry.id)).toBe(true);
    await drain();
    expect(Object.keys(one<MineState>(COLL.mine, A)?.owes ?? {})).toHaveLength(1);
    setOnline(true);
    await drain();
    expect(rewards.wallet()).toMatchObject({ shells: 0, xp: 0 });
    expect(one<MineState>(COLL.mine, A)?.owes).toEqual({});
  });
  it('takes the feed line along, also when an entry is only hidden', async () => {
    await as('a', async () => { await db.merge(COLL.mine, A, { feedOptIn: { goals: true } }, { private: true }); });
    const lines = (): number => (raw().match(/tended: Stretch/g) ?? []).length;
    const log = () => as('a', () => logCare({ kind: 'goal', source: 'pet-goals', label: 'Stretch', share: 'full' }));
    const first = await log();
    expect(lines()).toBe(1);
    await as('a', () => undoCare(first.entry.id));
    expect(lines()).toBe(0);
    const second = await log();
    expect(lines()).toBe(1);
    await as('a', () => setCareShare(second.entry.id, 'sky'));
    expect(lines()).toBe(0);
  });
  it('is too late after ten minutes and never touches a partner', async () => {
    const r = await as('a', () => logCare({ kind: 'goal', source: 'x', share: 'full' }));
    use('b');
    expect(await undoCare(r.entry.id)).toBe(false);
    use('a');
    world.time += COVE.undoMs;
    expect(await undoCare(r.entry.id)).toBe(false);
    expect(care()).toHaveLength(1);
  });
});

describe('the Tide Pool', () => {
  it('pays each mark once, whoever crosses it', async () => {
    const levels: number[] = [];
    for (let i = 0; i < 2; i++) {
      for (const p of ['a', 'b'] as const) for (const kind of ['goal', 'rest', 'breath'] as const) levels.push((await as(p, () => logCare({ kind, source: 'x' }))).tidePool.level);
      world.time += 24 * HOUR;
    }
    expect(levels.at(-1)).toBe(12);
    expect(one<WeekDoc>(COLL.weeks, weekOf(DAY))?.paid).toHaveProperty('t1');
    expect(raw().match(new RegExp(`${KIT_ID}:pool:${weekOf(DAY)}:t1`, 'g'))?.length).toBeGreaterThan(0);
  });
  it('carries a quarter of last week over, and seals it once', async () => {
    for (let i = 0; i < 4; i++) {
      for (const p of ['a', 'b'] as const) await as(p, () => logCare({ kind: 'goal', source: 'x' }));
      world.time += 24 * HOUR;
    }
    world.time = NOON + 7 * 24 * HOUR;
    await drain();
    const week = weekOf(addDays(DAY, 7));
    expect(prevWeek(week)).toBe(weekOf(DAY));
    expect(one<WeekDoc>(COLL.weeks, week)).toMatchObject({ carried: 2 });
    expect(poolOf(week, addDays(DAY, 7)).level).toBe(2);
  });
});

describe('Raft Up', () => {
  const EVENING = NOON + 10 * HOUR;
  it('is kept alone and becomes rafted with both', async () => {
    world.time = EVENING;
    const solo = await as('a', raftUp);
    expect(solo).toEqual({ state: 'kelp-solo', pearl: false });
    expect(await as('a', raftUp)).toEqual({ state: 'kelp-solo', pearl: false });
    expect(care().filter((e) => e.refId === RAFT_UP_REF)).toHaveLength(1);
    const both = await as('b', raftUp);
    expect(both).toEqual({ state: 'rafted', pearl: true });
    const night = one<NightDoc>(COLL.nights, nightKey(EVENING));
    expect(night?.paid).toBe(true);
    expect(Object.keys(night?.holds ?? {})).toEqual([A, B]);
    expect(one<MemberState>(COLL.members, B)?.asleepUntil).toBe(EVENING + COVE.asleepHours * HOUR);
  });
  it('withdraws the invitation when the night is over', async () => {
    const invited = (): boolean => /"key":"pet-cove-kit:raftsolo:/.test(raw());
    world.time = EVENING;
    await as('a', raftUp);
    await drain();
    expect(invited()).toBe(true);
    world.time = EVENING + 8 * HOUR;
    await as('b', () => settle());
    expect(invited()).toBe(false);
  });
  it('works offline and settles later', async () => {
    world.time = EVENING;
    use('a');
    setOnline(false);
    expect(await raftUp()).toMatchObject({ state: 'kelp-solo' });
    await as('b', raftUp);
    use('a');
    setOnline(true);
    await drain();
    expect(one<NightDoc>(COLL.nights, nightKey(EVENING))?.paid).toBe(true);
  });
  it('wakes the otter when it is tended again', async () => {
    world.time = EVENING;
    await as('a', raftUp);
    await as('a', () => logCare({ kind: 'rest', source: 'x' }));
    expect(one<MemberState>(COLL.members, A)?.asleepUntil).toBeUndefined();
  });
});

describe('Low Tide', () => {
  it('keeps its start, files itself away, and offers one squeeze a day', async () => {
    expect(await code(squeeze())).toBe('not-resting');
    await setLowTide({ on: true, until: addDays(DAY, 1), wish: undefined });
    const first = await as('a', squeeze);
    expect(first).toMatchObject({ warmthGained: 7, firstOfDay: true });
    const second = await squeeze();
    expect(second).toMatchObject({ warmthGained: 0, shells: 0, entry: { id: first.entry.id } });
    world.time += 24 * HOUR;
    await setLowTide({ on: true, visibleToPartner: true });
    expect(one<MemberState>(COLL.members, A)?.lowTide).toMatchObject({ since: DAY, visible: true });
    await setLowTide({ on: false });
    expect(one<MemberState>(COLL.members, A)?.rests).toEqual([{ from: DAY, to: addDays(DAY, 1), visible: true }]);
  });
  it('writes one squeeze for two taps in the same moment', async () => {
    await setLowTide({ on: true });
    const [x, y] = await Promise.all([squeeze(), squeeze()]);
    expect(x.entry.id).toBe(y.entry.id);
    expect(care()).toHaveLength(1);
  });
  it('keeps older rest days however often it is switched today', async () => {
    await setLowTide({ on: true, visibleToPartner: true });
    await setLowTide({ on: false });
    world.time += 72 * HOUR;
    for (let i = 0; i < 20; i++) {
      await setLowTide({ on: true, visibleToPartner: i % 2 === 0 });
      await setLowTide({ on: false });
    }
    const later = addDays(DAY, 3);
    expect(one<MemberState>(COLL.members, A)?.rests).toEqual([{ from: DAY, to: DAY, visible: true }, { from: later, to: later, visible: true }, { from: later, to: later }]);
  });
  it('ends by itself after its last day', async () => {
    await setLowTide({ on: true, until: DAY });
    world.time += 48 * HOUR;
    await drain();
    expect(one<MemberState>(COLL.members, A)).toMatchObject({ lowTide: { on: false }, rests: [{ from: DAY, to: DAY }] });
  });
  it('refuses an end outside the next thirty days', async () => {
    expect(await code(setLowTide({ on: true, until: addDays(DAY, -1) }))).toBe('invalid');
    expect(await code(setLowTide({ on: true, until: addDays(DAY, 31) }))).toBe('invalid');
  });
  it('keeps a private Sheltering off the other phone', async () => {
    await as('a', () => setSheltering(true));
    use('b');
    expect(JSON.stringify([...world.server.keys()].map((c) => db.list(c)))).not.toContain('shelter');
    await as('a', () => setSheltering(true, { share: true }));
    use('b');
    expect(one<MemberState>(COLL.members, A)?.shelter?.until).toBeGreaterThan(NOON);
  });
});

describe('care items', () => {
  const shownGoal = (over: Partial<CareItemInput> = {}): CareItemInput => goal({ mode: 'mine-flagged', share: 'full', tiny: 'One reach', anchor: 'After tea', ...over });
  it('keeps a personal item private and shows only its card, with no signal needed', async () => {
    const item = await saveCareItem(goal());
    setOnline(false);
    await saveCareItem({ ...shownGoal(), id: item.id });
    setOnline(true);
    use('b');
    expect(all(COLL.items)).toHaveLength(0);
    expect(one(COLL.cards, item.id)).toEqual({ owner: A, title: 'Stretch', icon: '🐚', module: 'pet-goals' });
    expect(await code(saveCareItem({ ...goal(), id: item.id }))).toBe('not-yours');
    use('a');
    await saveCareItem({ ...shownGoal({ title: 'Reach' }), id: item.id });
    await archiveCareItem(item.id);
    expect(one(COLL.cards, item.id)).toMatchObject({ title: 'Reach', archivedAt: NOON });
    const hidden = await saveCareItem({ ...goal(), id: item.id });
    expect(hidden).toMatchObject({ id: item.id });
    expect(hidden.prevIds).toBeUndefined();
    expect(world.server.get(COLL.cards)?.size).toBe(0);
  });
  it('takes back goals that an older version shared whole, once, whichever phone gets there first', async () => {
    const old = { ...shownGoal(), id: 'old-1', createdAt: NOON - HOUR };
    await db.set(COLL.items, 'old-1', JSON.parse(JSON.stringify(old)));
    await db.set(COLL.items, 'raft-1', JSON.parse(JSON.stringify(goal({ owner: 'raft', mode: 'either' }))));
    use('b');
    await drain(); // not theirs to tidy
    expect(all(COLL.items)).toHaveLength(2);
    use('a');
    await Promise.all([hideWholeItems(), hideWholeItems()]);
    const mine = items().find((i) => i.owner === A);
    expect(mine).toMatchObject({ tiny: 'One reach', anchor: 'After tea', createdAt: NOON - HOUR, prevIds: ['old-1'] });
    expect(items()).toHaveLength(2);
    use('b');
    expect(items().map((i) => i.owner)).toEqual(['raft']);
    expect(one(COLL.cards, mine?.id ?? '')).toEqual({ owner: A, title: 'Stretch', icon: '🐚', module: 'pet-goals', prevIds: ['old-1'] });
  });
  it('gives a personal item to the raft, card and all', async () => {
    const item = await saveCareItem(shownGoal());
    setOnline(false);
    expect(await code(saveCareItem({ ...goal({ owner: 'raft', mode: 'either' }), id: item.id }))).toBe('OfflineError');
    setOnline(true);
    await saveCareItem({ ...goal({ owner: 'raft', mode: 'either' }), id: item.id });
    use('b');
    expect(items()).toHaveLength(1);
    expect(all(COLL.cards)).toHaveLength(0);
  });
  it('remembers the days of a pause, whatever the caller hands back', async () => {
    const item = await saveCareItem(goal());
    const put = await saveCareItem({ ...item, pausedUntil: addDays(DAY, 1) });
    expect(put.pausedFrom).toBe(DAY);
    world.time += 24 * HOUR;
    const again = await saveCareItem({ ...item, pausedUntil: addDays(DAY, 2), pausedFrom: '2020-01-01' });
    expect(again).toMatchObject({ pausedFrom: addDays(DAY, 1), pauses: [{ from: DAY, until: addDays(DAY, 1) }] });
    world.time += 48 * HOUR;
    await saveCareItem({ ...again, pausedUntil: undefined });
    expect(items()[0]).toMatchObject({ pauses: [{ from: DAY, until: addDays(DAY, 2) }] });
    expect(items()[0]).not.toHaveProperty('pausedFrom');
    const shared = await saveCareItem(goal({ owner: 'raft', mode: 'parallel' }));
    await saveCareItem({ ...shared, per: { [A]: { pausedUntil: addDays(DAY, 9) } } });
    expect(items().find((i) => i.id === shared.id)?.per?.[A]).toEqual({ pausedUntil: addDays(DAY, 9), pausedFrom: addDays(DAY, 3) });
  });
  it('clears fields and swaps schedules cleanly', async () => {
    const item = await saveCareItem(goal({ tiny: 'One reach', schedule: { kind: 'weekdays', weekdays: [1, 2] } }));
    await saveCareItem({ ...goal(), id: item.id });
    const doc = one<Record<string, unknown>>(COLL.items, item.id);
    expect(doc).not.toHaveProperty('tiny');
    expect(doc?.schedule).toEqual({ kind: 'daily' });
  });
  it('validates', async () => {
    expect(await code(saveCareItem(goal({ title: '  ' })))).toBe('invalid');
    expect(await code(saveCareItem(goal({ schedule: { kind: 'weekdays', weekdays: [] } })))).toBe('invalid');
    expect(await code(saveCareItem(goal({ owner: B })))).toBe('not-yours');
    expect(await code(saveCareItem(goal({ mode: 'either' })))).toBe('invalid');
    for (let i = 0; i < COVE.itemsMax; i++) await saveCareItem(goal({ title: `Item ${i}` }));
    expect(await code(saveCareItem(goal()))).toBe('invalid');
  });
  it('stops at the daily target', async () => {
    const item = await saveCareItem(goal());
    await as('a', () => completeCareItem(item.id));
    expect(await code(completeCareItem(item.id))).toBe('done-for-today');
    expect(await code(completeCareItem('nope'))).toBe('not-yours');
  });
  it("lets either of us finish an 'either' item", async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'either' }));
    expect(await as('b', () => code(completeCareItem(item.id)))).toBe('not-yours');
    await as('b', () => joinCareItem(item.id));
    await as('b', () => completeCareItem(item.id));
    expect(await as('a', () => code(completeCareItem(item.id)))).toBe('done-for-today');
  });
  it('takes the second paw of a side-by-side item', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'side-by-side' }));
    await as('b', () => joinCareItem(item.id));
    const mine = await as('a', () => completeCareItem(item.id));
    const theirs = await as('b', () => completeCareItem(item.id));
    expect(theirs.entry.confirms).toBe(mine.entry.id);
    expect(await as('b', () => code(completeCareItem(item.id)))).toBe('done-for-today');
  });
  const invited = (): number => (JSON.stringify([...(world.server.get('core.inbox') ?? [])]).match(/"key":"pet-cove-kit:sbs:/g) ?? []).length;
  it('writes one paw for two taps in the same moment', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'side-by-side' }));
    await as('b', () => joinCareItem(item.id));
    await as('a', () => completeCareItem(item.id));
    use('b');
    expect((await Promise.all([code(completeCareItem(item.id)), code(completeCareItem(item.id))])).sort()).toEqual(['done-for-today', 'resolved']);
    expect(care().filter((e) => e.confirms)).toHaveLength(1);
  });
  it('counts a paw added the next morning for the evening before', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'side-by-side' }));
    await as('b', () => joinCareItem(item.id));
    world.time = NOON + 11 * HOUR;
    const mine = await as('a', () => completeCareItem(item.id));
    world.time = NOON + 21 * HOUR;
    const paw = await as('b', () => completeCareItem(item.id));
    expect(paw.entry).toMatchObject({ confirms: mine.entry.id, day: addDays(DAY, 1), confirmsDay: DAY });
    const fresh = await as('b', () => completeCareItem(item.id));
    expect(fresh.entry.confirms).toBeUndefined();
    expect((await as('a', () => completeCareItem(item.id))).entry.confirms).toBe(fresh.entry.id);
  });
  it('takes two marks of the same day as a pair and withdraws both invitations', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'side-by-side' }));
    await as('b', () => joinCareItem(item.id));
    use('a');
    setOnline(false);
    await completeCareItem(item.id);
    await new Promise((r) => setTimeout(r, 0));
    use('b');
    await completeCareItem(item.id);
    await new Promise((r) => setTimeout(r, 0));
    expect(invited()).toBeGreaterThan(0);
    use('a');
    setOnline(true);
    await drain();
    expect(care().every((e) => !e.confirms)).toBe(true);
    expect(invited()).toBe(0);
  });
  it('archives a shared item only when nobody grows it', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'parallel' }));
    await as('b', () => joinCareItem(item.id));
    await as('a', () => leaveCareItem(item.id));
    expect(items()[0]).toMatchObject({ acceptedBy: [B] });
    expect(items()[0].archivedAt).toBeUndefined();
    await as('b', () => archiveCareItem(item.id));
    expect(items()[0]).toMatchObject({ acceptedBy: [], archivedAt: world.time });
    await as('a', () => joinCareItem(item.id));
    expect(items()[0].acceptedBy).toEqual([A]);
    expect(items()[0].archivedAt).toBeUndefined();
  });
  it('keeps both moves when one of us steps back while the other joins', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'parallel' }));
    use('a');
    setOnline(false);
    await archiveCareItem(item.id);
    use('b');
    setOnline(false);
    await joinCareItem(item.id);
    use('a');
    setOnline(true);
    use('b');
    setOnline(true);
    expect(items()[0].acceptedBy).toEqual([B]);
    expect(items()[0].archivedAt).toBeUndefined();
  });
  it('puts a shared item away when both did so at once', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'parallel' }));
    await as('b', () => joinCareItem(item.id));
    use('a');
    setOnline(false);
    await archiveCareItem(item.id);
    await as('b', () => archiveCareItem(item.id));
    use('a');
    setOnline(true);
    expect(items()[0]).toMatchObject({ acceptedBy: [], archivedAt: world.time });
  });
  it('writes only what a caller changed on a shared item', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'parallel' }));
    await as('b', () => joinCareItem(item.id));
    use('b');
    setOnline(false);
    await saveCareItem({ ...items()[0], icon: '🌿' });
    await as('a', () => saveCareItem({ ...items()[0], title: 'Reach' }));
    use('b');
    setOnline(true);
    expect(items()[0]).toMatchObject({ title: 'Reach', icon: '🌿' });
  });
  it('gives a shared item back to one person without old seats', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'parallel' }));
    await as('b', () => joinCareItem(item.id));
    await as('b', () => leaveCareItem(item.id));
    use('a');
    const own = await saveCareItem({ ...goal({ mode: 'mine-flagged', share: 'full' }), id: item.id });
    expect(one<object>(COLL.items, own.id)).not.toHaveProperty('seats');
    expect(one<object>(COLL.items, own.id)).not.toHaveProperty('acceptedBy');
  });
  it('remembers that a one-off is done, and forgets it on undo', async () => {
    const item = await saveCareItem(goal({ schedule: { kind: 'once' } }));
    const r = await as('a', () => completeCareItem(item.id));
    expect(one<{ doneOn?: string }>(COLL.items, item.id)?.doneOn).toBe(DAY);
    await undoCare(r.entry.id);
    expect(one<{ doneOn?: string }>(COLL.items, item.id)?.doneOn).toBeUndefined();
  });
  it('says nothing on a shared one-off that its entry keeps back', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'either', schedule: { kind: 'once' } }));
    const r = await as('a', () => logCare({ kind: 'checkin', source: 'pet-checkin', refId: item.id, share: 'me' }));
    expect(r.entry).toMatchObject({ share: 'me', refId: item.id });
    expect(await code(completeCareItem(item.id))).toBe('done-for-today');
    use('b');
    expect(care()).toHaveLength(0);
    expect(items()[0]).not.toHaveProperty('doneOn');
    use('a');
    expect(await undoCare(r.entry.id)).toBe(true);
    // Asking for more than the item gives does not open it.
    const own = await saveCareItem(goal());
    expect((await logCare({ kind: 'goal', source: 'x', refId: own.id, share: 'full' })).entry.share).toBe('me');
  });
  it('never finishes a one-off twice, on that day or a later one', async () => {
    const item = await saveCareItem(goal({ schedule: { kind: 'once' } }));
    await as('a', () => completeCareItem(item.id));
    expect(await code(completeCareItem(item.id))).toBe('done-for-today');
    world.time += 24 * HOUR;
    expect(await code(completeCareItem(item.id))).toBe('done-for-today');
    expect(await code(logCare({ kind: 'goal', source: 'x', refId: item.id }))).toBe('done-for-today');
    world.time += 100 * 24 * HOUR;
    expect(await code(completeCareItem(item.id))).toBe('done-for-today');
    expect(care()).toHaveLength(1);
  });
  it('lets each of us finish our own copy of a one-off in our own time', async () => {
    const item = await saveCareItem(goal({ owner: 'raft', mode: 'parallel', schedule: { kind: 'once' } }));
    await as('b', () => joinCareItem(item.id));
    await as('a', () => completeCareItem(item.id));
    world.time += 48 * HOUR;
    expect(await as('b', () => code(completeCareItem(item.id)))).toBe('resolved');
    expect(await as('a', () => code(completeCareItem(item.id)))).toBe('done-for-today');
  });
});

describe('Warmth and whereabouts', () => {
  it('keeps the note of a voyage on my own phone', async () => {
    await setWhereabouts({ state: 'voyage', until: NOON + HOUR, label: 'the reef', link: '/f/pet-voyages' });
    expect(one<MineState>(COLL.mine, A)?.back).toEqual({ until: NOON + HOUR, label: 'the reef', link: '/f/pet-voyages' });
    expect(one<MemberState>(COLL.members, A)?.where).toEqual({ state: 'voyage', until: NOON + HOUR, label: 'the reef' });
    await setWhereabouts({ state: 'home' }); // called back early: nothing to unpack
    expect(one<MineState>(COLL.mine, A)?.back).toBeUndefined();
    use('b');
    expect(one(COLL.mine, A)).toBeUndefined();
  });
  it('spends only what is there', async () => {
    await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    expect(await spendWarmth(6, 'voyage')).toBe(false);
    expect(await spendWarmth(5, 'voyage')).toBe(true);
    expect(one<MemberState>(COLL.members, A)?.warmth).toBe(0);
  });
  it('accepts stored states only', async () => {
    expect(await code(setWhereabouts({ state: 'resting' }))).toBe('derived-state');
    await setWhereabouts({ state: 'voyage', until: NOON + HOUR, label: 'the Tall Green' });
    expect(one<MemberState>(COLL.members, A)?.where).toEqual({ state: 'voyage', until: NOON + HOUR, label: 'the Tall Green' });
    await setWhereabouts({ state: 'home' });
    expect(one<MemberState>(COLL.members, A)?.where).toEqual({ state: 'home' });
  });
});

describe('exactly once, and at once', () => {
  it('adds one Pearl to the wallet per pair and one per rafted night', async () => {
    await as('a', () => logCare({ kind: 'breath', source: 'pet-calm' }));
    expect(rewards.wallet().pearls).toBe(0);
    await as('b', () => logCare({ kind: 'gratitude', source: 'pet-journal' }));
    expect(rewards.wallet().pearls).toBe(1);
    await as('a', () => settle());
    await as('b', () => settle());
    expect(rewards.wallet().pearls).toBe(1);
    world.time = NOON + 9 * HOUR;
    expect(await as('a', raftUp)).toEqual({ state: 'kelp-solo', pearl: false });
    expect(await as('b', raftUp)).toEqual({ state: 'rafted', pearl: true });
    await as('a', () => settle());
    await as('b', () => settle());
    expect(rewards.wallet().pearls).toBe(2);
  });
  it('answers before the reward receipt, and corrects itself when that says something else', async () => {
    await as('a', () => settle());
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const real = rewards.grant.bind(rewards);
    const spy = vi.spyOn(rewards, 'grant').mockImplementation(async (req) => { await gate; return { ...(await real(req)), shells: 1 }; });
    const r = await logCare({ kind: 'breath', source: 'pet-calm' });
    expect(r.shells).toBe(COVE.shellsPerCare);
    expect(amended(r)).toBe(r);
    release();
    await drain();
    expect(amended(r).shells).toBe(1);
    spy.mockRestore();
  });
  it('answers without a network, with everything in place already', async () => {
    await as('a', () => settle());
    setOnline(false);
    const from = performance.now();
    const r = await logCare({ kind: 'breath', source: 'pet-calm' });
    expect(performance.now() - from).toBeLessThan(100);
    expect(r).toMatchObject({ warmthNow: 5, pearlHalf: 'set' });
    expect(care()).toHaveLength(1);
    expect(one<DayMark>(COLL.days, `${DAY}_${A}`)).toMatchObject({ n: 1, p: 'pending' });
    expect(one<MemberState>(COLL.members, A)?.warmth).toBe(5);
    setOnline(true);
    await drain();
    expect(one<DayMark>(COLL.days, `${DAY}_${A}`)?.p).toBe('set');
  });
});

describe('the Pearl spending mode', () => {
  const vote = (ids: Record<string, string>) => db.merge(COLL.raft, 'settings', { pearlVotes: ids });
  const mirror = (): string => settings.getSpace<string>('pet.pearlSpending', 'open');
  it('puts a mirror right that a vote in the same second left behind', async () => {
    await vote({ [A]: 'ask-first', [B]: 'open' });
    await settings.setSpace('pet.pearlSpending', 'open');
    await as('b', () => settle());
    expect(mirror()).toBe('ask-first');
    await vote({ [A]: 'open' });
    await as('a', () => settle());
    expect(mirror()).toBe('open');
  });
  it('writes nothing while the two agree', async () => {
    await as('a', () => settle());
    expect(raw()).not.toContain('pet.pearlSpending');
  });
});

it('leaves the stage line in the feed to the otter kit', async () => {
  await as('a', () => logCare({ kind: 'goal', source: 'x' }));
  expect(growth.calls.length).toBeGreaterThan(0);
  expect(raw()).not.toMatch(/grew into/);
});

describe('living alone on the Raft', () => {
  it('works before a partner joins', async () => {
    reset(NOON, { solo: true });
    const r = await as('a', () => logCare({ kind: 'goal', source: 'x' }));
    expect(r).toMatchObject({ firstOfDay: true, pearlHalf: 'set' });
    world.time += 10 * HOUR;
    expect(await as('a', raftUp)).toEqual({ state: 'kelp-solo', pearl: false });
  });
});

it('reports exactly the Shells the wallet took', async () => {
  const before = rewards.remaining(KIT_ID);
  let total = 0;
  for (const kind of ['goal', 'rest', 'breath', 'focus', 'sound', 'checkin', 'reframe'] as const) total += (await as('a', () => logCare({ kind, source: 'x' }))).shells;
  expect(total).toBe(COVE.rewardedEntriesPerDay * COVE.shellsPerCare);
  expect(rewards.remaining(KIT_ID)).toBe(before - total);
});
