// Routes in and out of the pool.
import { link, useNav } from '@/core/nav';
import { useFeature } from '@/core/registry';
import type { OtterStage, WearSlot } from '@/kits/pet-otter-kit';

export const FEATURE = 'pet-wardrobe';
export type TabId = 'dress' | 'coat' | 'looks' | 'about';
export const TAB_PATH: Record<TabId, string> = { dress: '/', coat: '/coat', looks: '/looks', about: '/about' };

export const slotPath = (slot: WearSlot): string => `/?slot=${slot}`;
export const keepstonePath = '/about?focus=keepstone';
export const namePath = '/coat?focus=name';
export const ceremonyPath = (stage: OtterStage, who?: string): string =>
  `/ceremony/${stage}${who ? `?who=${encodeURIComponent(who)}` : ''}`;
/** The link inside the invitation names whose otter grew, so it opens the right one on the other phone. */
export const inviteLink = (stage: OtterStage, memberId: string): string => link(FEATURE, ceremonyPath(stage, memberId));
export const inviteKey = (memberId: string, stage: OtterStage): string => `${FEATURE}:stage:${memberId}:${stage}`;

/** Opens today's stall, or null while the market is not installed (then no button is drawn). */
export function useMarket(): (() => void) | null {
  const nav = useNav();
  const { feature } = useFeature('pet-market');
  return feature && feature.status !== 'hidden' ? () => nav.open('pet-market', `/?from=${FEATURE}`) : null;
}
