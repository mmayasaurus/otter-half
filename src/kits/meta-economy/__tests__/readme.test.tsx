// @vitest-environment happy-dom
// The README's examples, as printed there: they compile, and they do what the text says.
import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { RewardReceipt } from '@/core/rewards';
import { createFakeRewards } from '@/kits/meta-economy/testing/fakeRewards';
import { createFakeRaft } from '../testing/fakeDocs';

// Each test boots fresh phones, modules and all; on a busy machine that alone can take longer than the defaults allow.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

const raft = vi.hoisted(() => ({ now: undefined as unknown }));
vi.mock('@/core/sdk', async () => {
  const made = createFakeRaft();
  raft.now = made;
  return made.phoneA.sdk;
});
const { RewardChips, rewards } = await import('@/core/rewards');

function Results({ matchId, bothPlayed }: { matchId: string; bothPlayed: boolean }) {
  const [receipts, setReceipts] = useState<RewardReceipt[]>([]);

  async function finish() {
    const mine = await rewards.grant({ key: 'play.finish', moduleId: 'arcade-reef', sourceId: matchId });
    const ours = bothPlayed ? [await rewards.pairHalf({ key: 'pair.play', pairId: matchId, moduleId: 'arcade-reef' })] : [];
    setReceipts([mine, ...ours]);
  }

  return (
    <>
      <button type="button" onClick={finish}>Done</button>
      {receipts.map((r) => <RewardChips key={r.grantId} receipt={r} anchor="inline" />)}
    </>
  );
}

describe('README', () => {
  it('quick start: a finished match shows its Shells and the half Pearl', async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const box = document.createElement('div');
    document.body.append(box);
    const root = createRoot(box);
    await act(async () => root.render(<Results matchId="m1" bothPlayed />));
    await act(async () => box.querySelector('button')?.click());
    await vi.waitFor(async () => {
      await act(() => (raft.now as ReturnType<typeof createFakeRaft>).settle());
      expect(box.textContent).toContain('+5');
    });
    expect(box.textContent).toContain('Half a Pearl');
    await act(async () => root.unmount());
  });

  it('testing your module', async () => {
    const fake = createFakeRewards({ shells: 30 });
    expect(await fake.rewards.grant({ key: 'play.finish', moduleId: 'x', sourceId: '1' })).toMatchObject({ shells: 5 });
    expect(fake.wallet.shells).toBe(35);
  });
});
