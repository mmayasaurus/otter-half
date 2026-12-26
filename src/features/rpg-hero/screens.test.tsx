// @vitest-environment happy-dom
// Every tab of the sheet on both people's Tenders, against the save kit's fake server: what is there, and above all what is not.
import { act } from 'react';
import { MotionGlobalConfig } from 'motion/react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadIndex } from '@/kits/rpg-content';
import { ALDER, BIRCH, createFakeServer, seedCampaign, settle, swapKit, type FakeServer, type TestKit } from '@/kits/rpg-save/testing';
import { COLLECTIONS, sealCtx, type HeroTab } from '@/kits/rpg-save';
import { ContentContext } from './saveReads';
import { offerFor } from './pair';
import { knackOf } from './core';
import { SheetFrame } from './screens/SheetFrame';

const who = vi.hoisted(() => ({ partner: true, online: true, settings: new Map<string, unknown>() }));
vi.mock('@/core/sdk', async (original) => ({
  ...await original<typeof import('@/core/sdk')>(),
  useMe: () => ({ id: 'm-a', name: 'Alder', color: '#4F9D8F', emoji: '' }),
  usePartner: () => (who.partner ? { id: 'm-b', name: 'Birch', color: '#C25B3F', emoji: '' } : null),
  useConnection: () => ({ online: who.online, syncing: false, pendingWrites: 0 }),
  useDoc: () => ({ data: undefined, loading: false }),
  db: { load: () => Promise.resolve() },
}));
const toasted = vi.hoisted(() => vi.fn());
vi.mock('@/core/ui', async (original) => ({ ...await original<typeof import('@/core/ui')>(), toast: toasted }));
vi.mock('@/core/services', async (original) => ({
  ...await original<typeof import('@/core/services')>(),
  useMySetting: (key: string, fallback: unknown) => [who.settings.get(key) ?? fallback, () => Promise.resolve()],
  settings: { getMine: (key: string, fallback: unknown) => who.settings.get(key) ?? fallback, setMine: (key: string, v: unknown) => { who.settings.set(key, v); return Promise.resolve(); } },
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;
// whole screens on a shared machine
vi.setConfig({ testTimeout: 60_000 });

const index = await loadIndex(['fx0']);
let server: FakeServer;
let a: TestKit;
let b: TestKit;
let back: () => void;
let root: Root;
const text = (): string => document.body.textContent ?? '';
const buttons = (): string[] => [...document.querySelectorAll('button')].map((el) => el.getAttribute('aria-label') ?? el.textContent ?? '');
const press = async (name: string | RegExp): Promise<void> => {
  const el = [...document.querySelectorAll('button')].find((x) => [x.getAttribute('aria-label'), x.textContent].some((t) => t !== null && (typeof name === 'string' ? t === name : name.test(t))));
  if (!el) throw new Error(`no button ${String(name)} among ${buttons().join(' | ')}`);
  await act(async () => { el.click(); await settle(); });
};
async function open(tab: HeroTab, memberId = ALDER.id): Promise<void> {
  await act(async () => { root.render(<ContentContext value={index}><SheetFrame memberId={memberId} tab={tab} /></ContentContext>); await settle(); });
}
function start(o: Parameters<typeof seedCampaign>[1]): void {
  server = createFakeServer();
  ({ a, b } = seedCampaign(server, { content: index, ...o }));
  back = swapKit(a);
  root = createRoot(document.body.appendChild(document.createElement('div')));
}
beforeEach(() => { who.partner = true; who.online = true; who.settings.clear(); });
afterEach(() => { act(() => { root.unmount(); }); document.body.replaceChildren(); back(); });

const TABS: HeroTab[] = ['sheet', 'skills', 'growth', 'orders', 'knacks'];

describe('the sheet', () => {
  it.each(TABS)('%s: opens on both Tenders at every stage of a party', async (tab) => {
    for (const level of [1, 8, 12, 30]) {
      start({ level });
      await open(tab);
      expect(text().length).toBeGreaterThan(80);
      await open(tab, BIRCH.id);
      expect(text().length).toBeGreaterThan(80);
      expect(text()).not.toMatch(/undefined|NaN|\[object/);
      act(() => { root.unmount(); });
      document.body.replaceChildren();
      root = createRoot(document.body.appendChild(document.createElement('div')));
      back();
    }
  });

  it.each(TABS)('%s: the other half has no control, no dot and no word about what is unspent', async (tab) => {
    start({ level: 12 });
    await open(tab, BIRCH.id);
    expect(buttons().join('|')).not.toMatch(/Save|Rethink|one more|one less|Take up|Add an order|Move order|Clear order|Watch Fray|suggestions|Seal|Go with mine|In the Kitbag|How I play/);
    expect(text()).not.toMatch(/to place|looking for a home|something new|is ready|loadout\?|last seen|ago/);
    expect(document.querySelector('[data-testid="pending"], [data-testid="edit-row"], [data-offer]')).toBeNull();
  });

  it('shows no nested buttons anywhere', async () => {
    start({ level: 12 });
    for (const tab of TABS) for (const id of [ALDER.id, BIRCH.id]) { await open(tab, id); expect(document.querySelector('button button, button a, a button')).toBeNull(); }
  });
});

describe('what has been seen', () => {
  it('is added to, never written over, by a screen that opened before the setting arrived', async () => {
    start({ level: 8 });
    who.settings.set('rpg-hero.seen', { skills: ['x'], knacks: [8], trimKept: true });
    await open('orders');
    expect(who.settings.get('rpg-hero.seen')).toEqual({ skills: ['x'], knacks: [8], trimKept: true, ordersIntro: true });
    await open('skills');
    expect(who.settings.get('rpg-hero.seen')).toMatchObject({ skills: a.read.hero('m-a')!.knownSkillIds, knacks: [8], ordersIntro: true });
  });
});

describe('Pair Knacks on screen', () => {
  const offers = offerFor(index, { id: 'm-a', calling: 'breakwater' }, { id: 'm-b', calling: 'whipcord' }, 1, 'c-seeded');

  it('says that the other half has picked, and never what', async () => {
    start({ level: 8 });
    await b.seals.lock(sealCtx('knack', 8), {}, { knackId: offers[1]! });
    await open('knacks');
    expect(text()).toMatch(/Birch has picked/);
    const theirs = document.querySelector('[data-testid="slot-theirs"]');
    expect(theirs?.querySelector('[data-knack]') ?? null).toBeNull();
    expect(theirs?.innerHTML ?? '').not.toContain(offers[1]!);
    expect(document.querySelectorAll('[data-offer]')).toHaveLength(3);
  });

  it('offers to go ahead only when the other half said not to wait', async () => {
    start({ level: 8 });
    await a.seals.lock(sealCtx('knack', 8), {}, { knackId: offers[0]! });
    await open('knacks');
    expect(buttons()).not.toContain('Go with mine');
    await act(async () => { await b.rpg.setSettings({ dontWaitForMe: true }); await settle(); });
    await open('knacks');
    await press('Go with mine');
    expect(a.read.campaign()).toMatchObject({ knacks: [offers[0]], swayHeldBy: 'm-b' });
    expect(a.port.of('pairHalf')).toEqual([]);
    expect(document.querySelector('[data-tier="1"]')?.getAttribute('data-state')).toBe('chosen');
  });

  it('keeps for a raft with one Tender', async () => {
    start({ level: 8, heroes: 1 });
    await open('knacks');
    expect(text()).toContain('A Pair Knack takes a pair. This one keeps.');
    expect(document.querySelector('[data-offer]')).toBeNull();
  });
});

describe('changes that need the server', () => {
  const loadout = (): string[] => [...document.querySelectorAll<HTMLElement>('[data-testid="loadout"] [data-skill]')].map((x) => x.dataset.skill ?? '');

  it('swaps two cards, and puts them back when the server is out of reach', async () => {
    start({ level: 8 });
    await open('skills');
    const before = loadout();
    const tapAt = async (i: number): Promise<void> => {
      const el = document.querySelectorAll<HTMLElement>('[data-testid="loadout"] button')[i]!;
      await act(async () => { el.click(); await settle(); });
    };
    await tapAt(0);
    await tapAt(1);
    expect(loadout()).toEqual([before[1], before[0], ...before.slice(2)]);
    expect(a.read.hero('m-a')?.skillIds).toEqual(loadout());
    a.client.setOnline(false);
    await tapAt(0);
    await tapAt(1);
    expect(loadout()).toEqual([before[1], before[0], ...before.slice(2)]);
    expect(toasted).toHaveBeenLastCalledWith('The lines need a connection for this one. Nothing is lost.', expect.objectContaining({ tone: 'warn' }));
  });
});

describe('both envelopes in', () => {
  it.each([[0, 0, 'in-sync'], [0, 2, 'split']] as const)('picks %i and %i end as one Knack', async (x, y, how) => {
    const offers = offerFor(index, { id: 'm-a', calling: 'breakwater' }, { id: 'm-b', calling: 'whipcord' }, 1, 'c-seeded');
    start({ level: 8 });
    await b.seals.lock(sealCtx('knack', 8), {}, { knackId: offers[y]! });
    await a.seals.lock(sealCtx('knack', 8), {}, { knackId: offers[x]! });
    await open('knacks');
    await act(async () => { await settle(200); });
    const camp = a.read.campaign()!;
    expect(camp.knacks).toHaveLength(1);
    expect([offers[x], offers[y]]).toContain(camp.knacks[0]);
    expect(camp.swayHeldBy === null).toBe(how === 'in-sync');
    expect(b.read.campaign()).toEqual(camp);
  });
});

describe('a Knack out of range', () => {
  it('seals on this phone, says when it travels, and gets there', async () => {
    start({ level: 8 });
    const offers = offerFor(index, { id: 'm-a', calling: 'breakwater' }, { id: 'm-b', calling: 'whipcord' }, 1, 'c-seeded');
    who.online = false;
    a.client.setOnline(false);
    await open('knacks');
    await press(new RegExp(`^${knackOf(index, offers[0]!)!.name}`));
    await press(/^Seal/);
    expect(text()).toMatch(/travels when you are back in range/i);
    expect(b.seals.view(sealCtx('knack', 8)).theirsLocked).toBe(false);
    who.online = true;
    await act(async () => { a.client.setOnline(true); await settle(); });
    expect(b.seals.view(sealCtx('knack', 8)).theirsLocked).toBe(true);
  });
});

describe('Standing Orders on screen', () => {
  const rules = (): number => document.querySelectorAll('[data-rule]').length;
  it('writes an order word by word, saves it on Done and offers the way back', async () => {
    start({ level: 8 });
    await open('orders');
    const before = a.read.orders('m-a')!;
    expect(rules()).toBe(3);
    expect(text()).not.toContain('Add an order');
    await press('Clear order 1');
    expect(a.read.orders('m-a')!.rules).toEqual(before.rules.slice(1));
    expect(rules()).toBe(2);
    await press('Add an order');
    const done = (): HTMLButtonElement => [...document.querySelectorAll('button')].find((x) => x.textContent === 'Done')!;
    expect(done().disabled).toBe(true);
    await press('Knots are showing');
    await press('Go big');
    await press('The least tangled');
    expect(done().disabled).toBe(false);
    await press('Done');
    expect(a.read.orders('m-a')!.rules.at(-1)).toMatchObject({ when: { k: 'knotsShowing' }, use: 'auto:big', target: 'leastTangled' });
  });

  it('has a fourth place once the Bunkroom is at level 3, and not before', async () => {
    for (const [level, places] of [[2, 3], [3, 4]] as const) {
      start({ level: 8 });
      server.put(COLLECTIONS.stations, 'bunkroom', { v: 1, stationId: 'bunkroom', level, progress: {}, builtAt: [1] });
      await open('orders');
      expect(rules() + (buttons().includes('Add an order') ? 1 : 0)).toBe(places);
      act(() => { root.unmount(); });
      document.body.replaceChildren();
      back();
    }
    start({ level: 8 });
  });

  it('edits while the server is out of reach', async () => {
    start({ level: 8 });
    await open('orders');
    a.client.setOnline(false);
    await press('Clear order 1');
    expect(a.read.orders('m-a')!.rules).toHaveLength(2);
    expect(b.read.orders('m-a')!.rules).toHaveLength(3);
    await act(async () => { a.client.setOnline(true); await settle(); });
    expect(b.read.orders('m-a')!.rules).toHaveLength(2);
  });
});
