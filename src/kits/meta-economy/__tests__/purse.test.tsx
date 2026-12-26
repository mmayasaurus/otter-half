// @vitest-environment happy-dom
// The purse and the ambient sheets on a fake phone: alone, together, at sea, and with a line that is dead.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRaft, type FakeRaft } from '../testing/fakeDocs';
import { cumulativeXp } from '../curve';
import type { LedgerEntry, SeenDoc } from '../types';

vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

let raft: FakeRaft;
let react: typeof import('react');
let store: typeof import('../store');
let unmount: (() => Promise<void> | void)[] = [];
/** Features this pretend build has. */
let built: string[];

async function start(options?: Parameters<typeof createFakeRaft>[0]): Promise<void> {
  raft = createFakeRaft(options);
  vi.resetModules();
  vi.doMock('@/core/sdk', () => raft.phoneA.sdk);
  vi.doMock('@/core/registry', () => ({
    useFeature: (id?: string) => ({ feature: id && built.includes(id) ? { id } : undefined, loading: false }),
    useShellRoute: (path: string) => ({ match: path.startsWith('/logbook') ? {} : null, loading: false }),
  }));
  react = await import('react');
  store = await import('../store');
  await store.ready();
}
async function show(element: React.ReactElement): Promise<HTMLElement> {
  const { createRoot } = await import('react-dom/client');
  const box = document.createElement('div');
  document.body.append(box);
  const root = createRoot(box);
  await react.act(async () => root.render(element));
  await settle();
  unmount.push(() => react.act(async () => root.unmount()));
  return box;
}
const settle = async (): Promise<void> => {
  for (let i = 0; i < 4; i++) await react.act(async () => raft.settle());
};
const page = (): string => document.body.textContent ?? '';
const button = (name: string | RegExp): HTMLButtonElement | undefined =>
  [...document.querySelectorAll('button')].find((el) => (typeof name === 'string' ? el.textContent?.trim() === name : name.test(el.textContent ?? '')));
const press = async (name: string | RegExp): Promise<void> => {
  const el = button(name);
  expect(el, String(name)).toBeDefined();
  await react.act(async () => el!.click());
  await settle();
};
async function purse(view = ''): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/purse${view ? `?view=${view}` : ''}`);
  const { PurseScreen } = await import('../ui/purse/PurseScreen');
  return show(react.createElement(PurseScreen));
}
const receipt = (over: Partial<LedgerEntry>): LedgerEntry => ({
  id: 'e1', at: raft.now(), by: 'memberB', device: 'd', kind: 'pouch', currency: 'shells', amount: 25, itemRef: 'meta-economy:pouch', moduleId: 'meta-economy',
  giftTo: 'memberA', pouch: 'sent', state: 'done', undoUntil: raft.now() + 600_000, note: 'for the bakery', ...over,
});
const put = (entry: LedgerEntry): void => raft.write('meta-economy.ledger', entry.id, entry, entry.by);

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  built = ['pet-market', 'pet-wardrobe', 'pet-cove'];
  await start();
});
afterEach(async () => {
  for (const fn of unmount) await fn();
  unmount = [];
  document.body.innerHTML = '';
  localStorage.clear();
});

describe('before the partner has joined', () => {
  it.each([[3, 'the next rung'], [5, 'an open one']])('nothing speaks of Pearls at Bond %i (%s)', async (level) => {
    await start({ solo: true });
    raft.write('core.wallet', 'wallet', { shells: 120, pearls: 5, xp: cumulativeXp(level) });
    await raft.settle();
    await purse();
    if (button('Opened so far')) await press('Opened so far');
    if (level === 5) expect(page()).toContain('The Cove dock');
    expect(page()).toContain('Coming up');
    expect(page()).not.toMatch(/Pearl/i);
  });
  it('the news of a Pearl shelf waits for the partner', async () => {
    await start({ solo: true });
    raft.write('meta-economy.seen', 'memberA', { level: 5 }, 'memberA');
    raft.write('core.wallet', 'wallet', { xp: cumulativeXp(5) });
    raft.write('meta-economy.unlocks', 'raft', Object.fromEntries(['pet.shop.pearl', 'pet.cove.dock'].map((id) => [`o_${id}`, { at: 1, by: 'level' }])));
    window.history.replaceState(null, '', '/');
    const { LevelUpCeremony } = await import('../ui/Host');
    await show(react.createElement(LevelUpCeremony));
    expect(page()).toContain('The Cove dock');
    expect(page()).not.toMatch(/Pearl/i);
    await press('Lovely');
    expect(raft.data<SeenDoc>('meta-economy.seen', 'memberA')).toMatchObject({ 'u_pet.cove.dock': true });
    expect(raft.data<SeenDoc>('meta-economy.seen', 'memberA')!['u_pet.shop.pearl']).toBeUndefined();
    await react.act(async () => raft.join());
    await settle();
    expect(page()).toContain('A Pearl shelf');
  });
});

describe('the pill', () => {
  it('stays away from games and comes up on the next page', async () => {
    raft.write('meta-economy.seen', 'memberA', { level: 5 }, 'memberA');
    raft.write('core.wallet', 'wallet', { xp: cumulativeXp(5) });
    raft.write('meta-economy.unlocks', 'raft', { 'o_pet.cove.dock': { at: 1, by: 'day' } });
    window.history.replaceState(null, '', '/f/rpg-battle/fight?x=1');
    const { LevelUpCeremony } = await import('../ui/Host');
    const { go } = await import('@/core/nav');
    await show(react.createElement(LevelUpCeremony));
    const pill = (): Element | null => document.querySelector('.eco-pill');
    expect(pill()).toBeNull();
    for (const path of ['/f/arcade-raftwright', '/f/word-dive/match/1']) {
      await react.act(async () => go(path));
      expect(pill()).toBeNull();
    }
    await react.act(async () => go('/f/us-lists'));
    await settle();
    expect(pill()?.textContent).toContain('Something new opened');
  });
});

describe('links out of the purse', () => {
  it('are offered only where something is there', async () => {
    const { UnlockRows } = await import('../ui/UnlockRows');
    const { UNLOCKS } = await import('../unlocks');
    const ids = ['pet.wardrobe', 'pet.expedition.region-2', 'meta.collections', 'meta.season-path'];
    const box = await show(react.createElement(UnlockRows, { items: UNLOCKS.filter((def) => ids.includes(def.id)), onLeave: () => undefined }));
    expect([...box.querySelectorAll('button')].map((el) => el.getAttribute('aria-label'))).toEqual(['Have a look: A wardrobe', 'Have a look: Collections']);
  });
  it.each(['gifts', 'coast', 'ledger'])('back from a cold ?view=%s leads to the purse', async (view) => {
    await purse(view);
    await react.act(async () => document.querySelector<HTMLButtonElement>('button[aria-label="Back"]')!.click());
    expect(window.location.pathname + window.location.search).toBe('/purse');
  });
});

describe('pouches', () => {
  it('say so when nobody answers, and stay closed', async () => {
    put(receipt({}));
    await purse('gifts');
    await press(/A pouch from/);
    raft.phoneA.loseNextAnswer({ deaf: true });
    await press('Open it');
    expect(page()).not.toContain('went back to where it came from');
    expect(button('Open it')).toBeDefined();
    await react.act(async () => raft.phoneA.hearAgain()); // it had worked after all
    await settle();
    expect(page()).toContain('for the bakery');
  });
  it('cannot be opened at sea', async () => {
    put(receipt({}));
    await raft.settle();
    raft.phoneA.goOffline();
    await purse('gifts');
    await press(/A pouch from/);
    expect(button('Open it')!.disabled).toBe(true);
    expect(page()).toContain('as soon as the Raft is back');
  });
  it('can be read again, by both, and never show one that was taken back', async () => {
    put(receipt({ id: 'read', pouch: 'opened', applied: true }));
    put(receipt({ id: 'gone', undoneAt: raft.now(), amount: 50 }));
    put(receipt({ id: 'coming', state: 'pending', amount: 10 }));
    put(receipt({ id: 'mine', by: 'memberA', giftTo: 'memberB', undoneAt: raft.now(), amount: 100 }));
    const box = await purse();
    expect([...box.querySelectorAll('li')].filter((li) => /ouch|Taken back/.test(li.textContent ?? '')).map((li) => li.textContent).sort()).toEqual([
      expect.stringContaining('Pouch opened'), expect.stringContaining('Taken back'),
    ]);
    await press(/Pouch opened/);
    expect(document.querySelector('[role=dialog]')!.textContent).toContain('for the bakery');
    expect(document.querySelector('[role=dialog]')!.textContent).toContain('25 Shells from');
  });
});

it('a gift from the partner shows as a surprise, with what it cost and nothing else', async () => {
  raft.write('core.ledger.2026-12', 'l1', { kind: 'spend', by: 'memberB', feature: 'pet-market', reason: 'A surprise', day: '2026-12-25', at: raft.now(), shells: -60, pearls: 0, xp: 0 }, 'memberB');
  const box = await purse();
  const row = [...box.querySelectorAll('li')].find((li) => li.textContent?.includes('A surprise'))!;
  expect(row.textContent).toContain('60');
  expect(row.querySelector('button')).toBeNull();
});
