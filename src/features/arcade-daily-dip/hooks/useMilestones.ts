import { useEffect } from 'react';
import { link } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { activity, rewards } from '@/core/services';
import { milestonePearls, milestonesReached } from '../logic/shoreline';

const FEATURE = 'arcade-daily-dip';
const handled = new Set<string>();

/** Pays a milestone once per Raft and tells the feed, but only if this really was the first time. */
export async function payMilestone(milestone: number): Promise<void> {
  const key = `${FEATURE}:shore:${milestone}`;
  const tell = (): Promise<unknown> => activity.post({
    feature: FEATURE, icon: '🐚', together: true, link: link(FEATURE, '/shoreline'), key,
    text: `have dipped together on ${milestone} days`,
  });
  const paid = await rewards.grant({ feature: FEATURE, reason: 'shoreline-milestone', pearls: milestonePearls(milestone), key });
  // The feed remembers its keys for two months only; the wallet's key is for ever, so it decides.
  if (paid.duplicate) return;
  if (!paid.queued) {
    await tell();
    return;
  }
  // No connection: whether it was paid long ago is known only when the grant lands. A repeat lands without an event.
  const stop = rewards.onGranted((event) => {
    if (event.key !== key) return;
    stop();
    tell().catch((error: unknown) => console.warn('[daily-dip] shoreline milestone', error));
  });
}

/**
 * The beach has reached a round number: one Pearl reward and one feed moment per Raft, whichever phone notices.
 * Only the newest milestone is looked at, because the beach grows one shell a day.
 */
export function useMilestones(count: number): void {
  const partnerId = usePartner()?.id;
  useEffect(() => {
    const milestone = milestonesReached(count).at(-1);
    if (!partnerId || milestone === undefined) return;
    const once = `${partnerId}:${milestone}`;
    if (handled.has(once)) return;
    handled.add(once);
    void (async () => {
      try {
        await payMilestone(milestone);
      } catch (error) {
        handled.delete(once);
        console.warn('[daily-dip] shoreline milestone', error);
      }
    })();
  }, [count, partnerId]);
}
