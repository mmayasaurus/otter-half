// @vitest-environment happy-dom
// What each phone's screens can read, over the same in-memory Raft as engine.test.ts.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('./testing/fakeSdk'));
// The Locker's rule, with its real signature: 'full' shares the area, 'summary' only that someone is here.
vi.mock('@/core/consent', async () => {
  const { db, session } = await import('./testing/fakeSdk');
  return {
    shapePresence: ({ area }: { area?: string }) => {
      const me = (session.get() as { me: { id: string } }).me.id;
      const levels = (db.get('meta-settings.privacy', me)?.data as { levels?: { presence?: string } } | undefined)?.levels;
      return (levels?.presence ?? 'full') === 'full' ? { here: true, area } : { here: levels?.presence === 'summary' };
    },
  };
});

import {
  CovePeek, PawHold, RhythmString, TidePoolMeter, TodayList, WarmthMeter, completeCareItem, joinCareItem, logCare, raftUp, saveCareItem, setLowTide,
  setSheltering, setSky, useCareRange, useCoveSettings, useGlints, useLowTide, useRhythm, useSheltering, useSky, useTidePool, useToday,
  useCovePresence, useVisibleRestDays, useWarmth, useWhereabouts,
  clearMyReturn, setWhereabouts, useCareItems, useMyReturn,
} from '.';
import { db, reset, use, world } from './testing/fakeSdk';

// Whole scenarios over the real services: slow only because of a busy machine, never because of a timer.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const NOON = new Date(2026, 2, 10, 12).getTime();
const DAY = '2026-03-10';
const A = 'm_a';
let root: Root;
let host: HTMLElement;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => {
  reset(NOON);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
async function render(node: ReactNode): Promise<string> {
  await act(async () => { root.render(node); await new Promise((r) => setTimeout(r, 20)); });
  return host.innerHTML;
}
/** The value a hook gives on one phone. */
async function read<T>(phone: 'a' | 'b', hook: () => T): Promise<T> {
  use(phone);
  let value: T | undefined;
  const Probe = (): ReactNode => { value = hook(); return null; };
  await render(<Probe key={`${phone}${Math.random()}`} />);
  return value as T;
}
async function on<T>(phone: 'a' | 'b', fn: () => Promise<T>): Promise<T> {
  use(phone);
  const v = await fn();
  await new Promise((r) => setTimeout(r, 10));
  return v;
}

describe('what a partner can see', () => {
  it('nothing of a private entry, who and when of a sky one, everything of a shown one', async () => {
    await on('a', () => logCare({ kind: 'reflection', source: 'pet-journal', label: 'Private page', share: 'me' }));
    await on('a', () => logCare({ kind: 'reflection', source: 'pet-journal', label: 'Sky page', share: 'sky' }));
    await on('a', () => logCare({ kind: 'reflection', source: 'pet-journal', label: 'Open page', share: 'full' }));
    expect(await read('b', () => useGlints())).toEqual([{ by: A, at: NOON }]);
    expect((await read('b', () => useCareRange(DAY, DAY))).map((e) => e.label)).toEqual(['Open page']);
    expect(await read('a', () => useCareRange(DAY, DAY))).toHaveLength(3);
    expect(await read('a', () => useGlints())).toEqual([]);
  });
  it('that I am in the Cove only as far as my privacy settings allow', async () => {
    const level = (presence: string) => on('a', async () => { await db.set('meta-settings.privacy', A, { v: 1, levels: { presence } }, { private: true }); });
    const Here = (): ReactNode => { useCovePresence(); return null; };
    await render(<Here />);
    expect(world.presence.cove ?? null).toBeNull(); // not known yet
    await level('full');
    await render(<Here />);
    await vi.waitFor(() => expect(world.presence.cove).toBe(true));
    await level('summary');
    await render(<Here />);
    await vi.waitFor(() => expect(world.presence.cove).toBeNull());
  });
  it('not that a Low Tide is on, until it is shared', async () => {
    await on('a', () => setLowTide({ on: true, wish: 'space' }));
    expect(await read('b', () => useLowTide(A))).toEqual({ on: false, visibleToPartner: false });
    expect(await read('b', () => useWhereabouts(A))).toEqual({ state: 'home' });
    expect([...(await read('b', () => useVisibleRestDays(A)))]).toEqual([]);
    expect(await read('a', () => useWhereabouts(A))).toEqual({ state: 'resting' });
    expect((await read('b', () => useTidePool())).tiers[0]).toBeLessThan(10);
    await on('a', () => setLowTide({ on: true, wish: 'space', visibleToPartner: true }));
    expect(await read('b', () => useLowTide(A))).toEqual({ on: true, visibleToPartner: true, wish: 'space' });
    expect(await read('b', () => useWhereabouts(A))).toEqual({ state: 'resting' });
    expect([...(await read('b', () => useVisibleRestDays(A)))]).toEqual([DAY]);
  });
  it('a shared Sheltering and a sky, until midnight', async () => {
    await on('a', () => setSheltering(true));
    expect(await read('b', () => useSheltering(A))).toBeNull();
    expect(await read('a', () => useSheltering())).toEqual({ on: true });
    await on('a', () => setSheltering(true, { share: true, wish: 'listen' }));
    await on('a', () => setSky('foggy'));
    expect(await read('b', () => useSheltering(A))).toEqual({ on: true, wish: 'listen' });
    expect(await read('b', () => useSky(A))).toBe('foggy');
    world.time = NOON + 13 * 3_600_000;
    expect(await read('b', () => useSheltering(A))).toBeNull();
    expect(await read('b', () => useSky(A))).toBeUndefined();
  });
  it('never a gentle day', async () => {
    await on('a', () => setLowTide({ on: true, visibleToPartner: true }));
    expect((await read('a', () => useWarmth())).gentleDay).toBe(true);
    expect(await read('b', () => useWarmth(A))).toMatchObject({ gentleDay: false, gainedToday: 0 });
  });
});

describe('coming back from a voyage', () => {
  it('is known to its owner alone, from the moment it is over until it is unpacked', async () => {
    const until = NOON + 3_600_000;
    await on('a', () => setWhereabouts({ state: 'voyage', until, label: 'the reef' }));
    expect(await read('a', () => useMyReturn())).toBeNull();
    world.time = until + 1;
    expect(await read('a', () => useWhereabouts(A))).toEqual({ state: 'home' });
    expect(await read('b', () => useMyReturn())).toBeNull();
    await on('a', () => setWhereabouts({ state: 'home' }));
    expect(await read('a', () => useMyReturn())).toEqual({ until, label: 'the reef' });
    await on('a', () => clearMyReturn(until - 1)); // some other voyage
    expect(await read('a', () => useMyReturn())).not.toBeNull();
    await on('a', () => clearMyReturn(until));
    expect(await read('a', () => useMyReturn())).toBeNull();
  });
});

describe('settings', () => {
  it("need both of us to open up, and only one to be careful", async () => {
    const save = async (phone: 'a' | 'b', patch: object): Promise<void> => {
      const [, set] = await read(phone, () => useCoveSettings());
      await on(phone, () => set(patch));
    };
    expect((await read('a', () => useCoveSettings()))[0]).toMatchObject({ pearlSpending: 'open', showOurColors: false, eveningHour: 20, hemisphere: 'north' });
    await save('a', { myPearlVote: 'ask-first', myShowColors: true, eveningHour: 21 });
    expect((await read('b', () => useCoveSettings()))[0]).toMatchObject({ pearlSpending: 'ask-first', myPearlVote: 'open', showOurColors: false, eveningHour: 20 });
    await save('b', { myShowColors: true });
    expect((await read('a', () => useCoveSettings()))[0].showOurColors).toBe(true);
    await save('a', { myPearlVote: 'open' });
    expect((await read('b', () => useCoveSettings()))[0].pearlSpending).toBe('open');
  });
});

describe('items', () => {
  const mine = { owner: A, mode: 'mine-flagged', module: 'pet-goals', title: 'Walk', icon: '🌿', kind: 'movement', schedule: { kind: 'daily' }, share: 'full', tiny: 'To the door' } as const;
  it('show my partner the title and icon of a goal, and that it was done', async () => {
    const goal = await on('a', () => saveCareItem(mine));
    await on('a', () => completeCareItem(goal.id));
    // One from before the cards, still shared whole.
    await on('a', async () => { await db.set('pet-cove-kit.items', 'old', { ...mine, id: 'old', createdAt: NOON, title: 'Swim' }); });
    const card = { owner: A, mode: 'mine-flagged', share: 'full', module: 'pet-goals', icon: '🌿', kind: 'goal', schedule: { kind: 'anytime' }, createdAt: NOON };
    const theirs = await read('b', () => useCareItems());
    expect(theirs.map((i) => ({ ...i, id: '' })).sort((x, y) => (x.title < y.title ? -1 : 1))).toEqual([{ ...card, id: '', title: 'Swim' }, { ...card, id: '', title: 'Walk' }]);
    expect((await read('b', () => useRhythm(goal.id))).beads.at(-1)?.state).toBe('done');
    const own = await read('a', () => useCareItems({ module: 'pet-goals' }));
    expect(own.filter((i) => i.tiny === 'To the door')).toHaveLength(own.length);
  });
  it('freeze an earlier pause in the rhythm and its beads', async () => {
    const goal = await on('a', () => saveCareItem(mine));
    await on('a', () => completeCareItem(goal.id));
    const { score } = await read('a', () => useRhythm(goal.id));
    world.time += 24 * 3_600_000;
    await on('a', () => saveCareItem({ ...goal, pausedUntil: '2026-03-14' }));
    world.time += 3 * 24 * 3_600_000;
    await on('a', () => saveCareItem({ ...goal, pausedUntil: undefined }));
    const after = await read('a', () => useRhythm(goal.id, 5));
    expect(after.beads.map((b) => b.state)).toEqual(['done', 'rest', 'rest', 'rest', 'open']);
    expect(after.score).toBe(score);
  });
  it('keep one rhythm per person on a parallel item', async () => {
    const it1 = await on('a', () => saveCareItem({ owner: 'raft', mode: 'parallel', module: 'pet-holdfasts', title: 'Walk', icon: '🌿', kind: 'goal', schedule: { kind: 'daily' }, share: 'full' }));
    await on('b', () => joinCareItem(it1.id));
    await on('a', () => completeCareItem(it1.id));
    expect((await read('a', () => useRhythm(it1.id))).score).toBeGreaterThan(0);
    expect((await read('b', () => useRhythm(it1.id))).score).toBe(0);
    expect((await read('b', () => useToday()))[0]).toMatchObject({ partnerDone: true, due: true });
    expect((await read('a', () => useToday()))[0]).not.toHaveProperty('partnerDone');
  });
});

describe('components', () => {
  it('render for a new pair and for one person', async () => {
    const page = (
      <>
        <CovePeek variant="card" /><CovePeek variant="hero" /><TodayList /><TidePoolMeter /><WarmthMeter />
        <PawHold onComplete={() => undefined} /><RhythmString itemId="none" />
      </>
    );
    expect(await render(page)).toContain('Nothing on the list.');
    reset(NOON, { solo: true });
    expect(await render(<div key="solo">{page}</div>)).toContain('Hold paws');
  });
  it('shows the result of tonight instead of the pad', async () => {
    world.time = NOON + 9 * 3_600_000;
    await on('a', raftUp);
    use('a');
    const html = await render(<PawHold onComplete={() => undefined} />);
    expect(html).toContain('Wrapped in kelp. Sleep well.');
    use('b');
    expect(await render(<PawHold key="b" onComplete={() => undefined} />)).toContain('A paw is already here.');
  });
});
