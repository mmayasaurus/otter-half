// The kit's calls to the economy. Both are idempotent there, so every step of this kit may repeat them.
import { rewards } from '@/core/rewards';
import { MODULE_ID } from './config';
import type { RewardReceipt } from './types';

const receipts = new Map<string, RewardReceipt>();
const onTheWay = new Set<Promise<unknown>>();

function track(name: string, call: Promise<RewardReceipt>): Promise<RewardReceipt | undefined> {
  const work = call.then(
    (receipt) => {
      if (!receipt.duplicate) receipts.set(name, receipt);
      return receipt;
    },
    (err: unknown) => {
      // Healing repeats the call on a later run; nothing the member did is lost.
      console.warn(`[meta-rhythm] the reward for ${name} will be tried again`, err);
      return undefined;
    },
  );
  onTheWay.add(work);
  void work.finally(() => onTheWay.delete(work));
  return work;
}

/** My half of a both-of-us pair. `quiet` when the kit shows the chips itself or it is only healing. */
export function half(key: 'pair.day' | 'pair.pawhold', pairId: string, quiet = true): Promise<RewardReceipt | undefined> {
  return track(pairId, rewards.pairHalf({ key, pairId, moduleId: MODULE_ID, quiet }));
}

/** A one-off milestone. Resolves true once it is safely paid (or was before). */
export async function milestone(key: `milestone.${string}`, sourceId: string): Promise<boolean> {
  const receipt = await track(sourceId, rewards.grant({ key, moduleId: MODULE_ID, sourceId, quiet: true }));
  return receipt !== undefined && !receipt.pending;
}

/** The receipt this phone holds for a finished pair. The first half of a pair is nothing to celebrate yet. */
export function receiptFor(name: string): RewardReceipt | undefined {
  const receipt = receipts.get(name);
  return receipt?.pair === 'half' ? undefined : receipt;
}

/** Wait for receipts that are on their way, but not for long. */
export async function receiptsSettled(limitMs: number): Promise<void> {
  if (onTheWay.size === 0) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    Promise.allSettled([...onTheWay]),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, limitMs);
    }),
  ]);
  clearTimeout(timer);
}
