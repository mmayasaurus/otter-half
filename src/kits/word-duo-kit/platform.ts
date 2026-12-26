// The ONLY file of the kit that touches @/core/services, @/core/registry and @/core/nav. If the platform's
// signatures move, or it starts accepting reward keys instead of amounts, this is the file to change.
import { link } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { activity, notify, rewards, stats, useInbox, type InboxItem } from '@/core/services';
import type { MomentPlan, MomentReason } from './types';

export { go, link } from '@/core/nav';
export { useFeatures } from '@/core/registry';
export { createDay, deviceZone, type DayApi } from '@/core/services';

export interface NoticeOut {
  title: string;
  body?: string;
  link?: string;
  kind: 'info' | 'gift';
  key: string;
}

export interface GrantResult {
  shells: number;
  pearls: number;
  xp: number;
  /** this key had been paid before, by either phone */
  duplicate: boolean;
}

export interface DuoPlatform {
  grant(moduleId: string, g: MomentPlan['grants'][number]): Promise<GrantResult>;
  notifyPartner(moduleId: string, notice: NoticeOut): Promise<void>;
  clearNotice(key: string): Promise<void>;
  postFeed(moduleId: string, feed: NonNullable<MomentPlan['feed']>): Promise<void>;
  recordStat(moduleId: string, stat: NonNullable<MomentPlan['stat']>, key: string): Promise<void>;
  featureTitle(moduleId: string): string;
}

export const isKnownFeature = (moduleId: string): boolean => getFeature(moduleId) !== undefined;

/** Shown in the couple's wallet history. */
const REASON_TEXT: Record<MomentReason, string> = {
  'play.finish': 'Finished a round of {g}',
  'play.win': 'Did well in {g}',
  'play.best': 'New personal best in {g}',
  'pair.play': 'Played {g} together',
};

/** The game's title from its manifest, or a readable form of the id while manifests are still loading. */
export function featureTitle(moduleId: string): string {
  const known = getFeature(moduleId)?.title;
  if (known) return known;
  return moduleId
    .split('-')
    .slice(1)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ') || moduleId;
}

export const realPlatform: DuoPlatform = {
  async grant(moduleId, { reason, shells, pearls, xp, key }) {
    const got = await rewards.grant({
      feature: moduleId,
      reason: REASON_TEXT[reason].replace('{g}', featureTitle(moduleId)),
      shells,
      pearls,
      xp: xp ?? 0,
      key,
    });
    return { shells: got.shells, pearls: got.pearls, xp: got.xp, duplicate: got.duplicate };
  },
  async notifyPartner(moduleId, notice) {
    await notify.partner({ feature: moduleId, ...notice, link: notice.link ?? link(moduleId) });
  },
  clearNotice: (key) => notify.clear(key),
  async postFeed(moduleId, feed) {
    await activity.post({ feature: moduleId, ...feed });
  },
  async recordStat(moduleId, stat, key) {
    await stats.record(moduleId, { ...stat, key });
  },
  featureTitle,
};

/** The oldest unread "your turn" item of another word game, for the "never a dead end" panel. */
export function pendingWordTurn(items: readonly InboxItem[], exceptModuleId: string): InboxItem | null {
  let oldest: InboxItem | null = null;
  for (const item of items) {
    if (item.kind !== 'turn' || item.readAt !== null) continue;
    if (!item.feature.startsWith('word-') || item.feature === exceptModuleId) continue;
    if (!oldest || item.at < oldest.at) oldest = item;
  }
  return oldest;
}

export function usePendingWordTurn(exceptModuleId: string): InboxItem | null {
  return pendingWordTurn(useInbox().items, exceptModuleId);
}
