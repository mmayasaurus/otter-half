// @vitest-environment happy-dom
// The small components on a fake phone: what they say, and when they say nothing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeRaft, type FakeRaft } from '../testing/fakeDocs';
import type { RewardReceipt } from '../types';

// Each test boots fresh phones, modules and all; on a busy machine that alone can take longer than the defaults allow.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

let raft: FakeRaft;
let ui: typeof import('../ui/RewardChips') & typeof import('../ui/WalletChip') & typeof import('../ui/PriceTag') & typeof import('../ui/BondRing') & typeof import('../ui/UnlockGate');
let react: typeof import('react');
let unmount: (() => void)[] = [];

async function start(options?: Parameters<typeof createFakeRaft>[0]): Promise<void> {
  raft = createFakeRaft(options);
  vi.resetModules();
  vi.doMock('@/core/sdk', () => raft.phoneA.sdk);
  react = await import('react');
  ui = {
    ...(await import('../ui/RewardChips')), ...(await import('../ui/WalletChip')), ...(await import('../ui/PriceTag')),
    ...(await import('../ui/BondRing')), ...(await import('../ui/UnlockGate')),
  };
  await (await import('../store')).ready();
}
async function show(element: React.ReactElement): Promise<HTMLElement> {
  const { createRoot } = await import('react-dom/client');
  const box = document.createElement('div');
  document.body.append(box);
  const root = createRoot(box);
  await react.act(async () => root.render(react.createElement(react.StrictMode, null, element)));
  await react.act(() => raft.settle());
  unmount.push(() => react.act(() => root.unmount()));
  return box;
}
const receipt = (over: Partial<RewardReceipt>): RewardReceipt => ({ grantId: `g${JSON.stringify(over).length}`, shells: 0, pearls: 0, bondXp: 0, duplicate: false, resting: false, ...over });
const chips = async (over: Partial<RewardReceipt>): Promise<string[]> => {
  const box = await show(react.createElement(ui.RewardChips, { receipt: receipt(over), anchor: 'inline' }));
  return [...box.querySelectorAll('.eco-chip [aria-hidden="true"]:not(svg)')].map((el) => el.textContent ?? '').filter(Boolean);
};

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  await start();
});
afterEach(() => {
  unmount.forEach((fn) => fn());
  unmount = [];
  document.body.innerHTML = '';
  localStorage.clear();
});

describe('RewardChips', () => {
  it('says nothing for duplicates, quiet receipts and empty ones', async () => {
    expect(await chips({ shells: 5, duplicate: true })).toEqual([]);
    expect(await chips({ shells: 5, quiet: true })).toEqual([]);
    expect(await chips({})).toEqual([]);
  });
  it('shows Shells and Pearls, and Bond only after its introduction', async () => {
    expect(await chips({ shells: 5, bondXp: 4 })).toEqual(['+5']);
    raft.write('core.wallet', 'wallet', { xp: 80 });
    await raft.settle();
    expect(await chips({ shells: 5, bondXp: 4 })).toEqual(['+5', expect.stringContaining('4')]);
    expect((await chips({ pearls: 1, pair: 'complete' }))[0]).toContain('1');
  });
  it('says one resting line a day, whatever else rests', async () => {
    expect(await chips({ resting: true })).toHaveLength(1);
    expect(await chips({ resting: true, grantId: 'other' })).toEqual([]);
    expect(raft.data('meta-economy.seen', 'memberA').restDay).toBeTruthy();
  });
  it('turns a half into a Pearl when the partner finishes', async () => {
    raft.write('meta-economy.pairs', 'p1', { key: 'pair.play', pairId: 'r', moduleId: 'm' });
    const box = await show(react.createElement(ui.RewardChips, { receipt: receipt({ grantId: 'p1', pair: 'half' }), anchor: 'inline' }));
    expect(box.textContent).toContain('Pearl');
    await react.act(async () => {
      raft.write('meta-economy.pairs', 'p1', { settled: { at: 1, day: 'd', pearls: 1, bondXp: 0, resting: false, by: 'memberB', device: 'x' } }, 'memberB');
      await raft.settle();
    });
    expect(box.querySelector('.eco-chip--pearl')).not.toBeNull();
  });
  it('stays silent about Pearls while alone', async () => {
    await start({ solo: true });
    expect(await chips({ pair: 'half' })).toEqual([]);
    expect(await chips({ pearls: 5, shells: 50 })).toEqual(['+50']);
    expect((await show(react.createElement(ui.WalletChip, { currency: 'pearls' }))).innerHTML).toBe('');
  });
});

describe('the other small parts', () => {
  it('wallet chip and price tag read well', async () => {
    raft.write('core.wallet', 'wallet', { shells: 312, pearls: 1 });
    await raft.settle();
    const label = async (el: React.ReactElement): Promise<string | null | undefined> => (await show(el)).querySelector('[aria-label]')?.getAttribute('aria-label');
    expect(await label(react.createElement(ui.WalletChip, { currency: 'shells' }))).toBe('312 Shells');
    expect(await label(react.createElement(ui.WalletChip, { currency: 'pearls' }))).toBe('1 Pearl');
    expect(await label(react.createElement(ui.PriceTag, { currency: 'shells', amount: 450 }))).toBe('450 Shells, not enough yet');
    expect(await label(react.createElement(ui.PriceTag, { currency: 'shells', amount: 300 }))).toBe('300 Shells');
  });
  it('the ring keeps its number to itself until Bond is introduced', async () => {
    const before = await show(react.createElement(ui.BondRing, { showLevel: true }));
    expect(before.querySelector('text')).toBeNull();
    expect(before.querySelector('button')!.getAttribute('aria-hidden')).toBe('true');
    raft.write('core.wallet', 'wallet', { xp: 500 });
    await raft.settle();
    const later = await show(react.createElement(ui.BondRing, { showLevel: true }));
    expect(later.querySelector('text')!.textContent).toBe('5');
  });
  it('a closed gate shows a date; an unknown one is open', async () => {
    const child = react.createElement('i', null, 'inside');
    const closed = await show(react.createElement(ui.UnlockGate, { id: 'pet.wardrobe', children: child }));
    expect(closed.textContent).not.toContain('inside');
    expect(closed.textContent).toMatch(/December/);
    expect(closed.textContent).not.toMatch(/Bond/);
    expect((await show(react.createElement(ui.UnlockGate, { id: 'unknown.id', children: child }))).textContent).toBe('inside');
  });
});
