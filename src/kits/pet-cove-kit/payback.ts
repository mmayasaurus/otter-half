// Handing back what an undone entry was paid. The debt is written down first, in my private document, so an undo
// without a connection (or an app closed right after it) is still made good by the reconciler.
import { OfflineError } from '@/core/sdk';
import { rewards } from '@/core/services';
import { crew, mineOf, patchMine, report } from './store';

async function hand(key: string): Promise<void> {
  try {
    await rewards.revoke(key); // once per key, and never more than is still in the purse
    await patchMine({ owes: { [key]: null } });
  } catch (error) {
    if (!(error instanceof OfflineError)) report('returning Shells', error);
  }
}

export async function payBack(key: string): Promise<void> {
  await patchMine({ owes: { [key]: true } });
  await hand(key);
}

/** The reconciler's part. */
export async function payBackOwed(): Promise<void> {
  for (const key of Object.keys(mineOf(crew().me.id).owes ?? {})) await hand(key);
}
