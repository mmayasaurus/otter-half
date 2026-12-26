// The live Services: the calls this kit makes into its sibling kits, all through their facades.
import { feed, type FeedItem } from '@/core/feed';
import { fetchDayRecords, localDay, sharedLoopsPaused, shouldHoldAppNotice } from '@/core/days';
import { bumpStat, keepsakes } from '@/core/keepsakes';
import { notify } from '@/core/notify';
import { rewards } from '@/core/rewards';
import { MODULE_ID } from './config';
import { compareText } from './logic/hash';
import { deriveGated } from './logic/privacy';
import type { Services } from './port';
import type { RecapFeedItem } from './types';

/** A Wake item as the composers read it. `line` keeps its '{actors}' token. */
export function normaliseFeedItem(item: FeedItem): RecapFeedItem {
  const raft = item.actors === 'raft';
  const actorIds = item.actors === 'raft' ? [] : [...item.actors].sort(compareText);
  return {
    id: item.id, at: item.at, kind: item.kind, moduleId: item.moduleId, line: item.line, lineMany: item.lineMany,
    count: item.count, weight: item.weight, actorIds, raft, reactions: item.reactions, icon: item.icon, link: item.link,
    gated: item.gated === true || deriveGated(item.kind, actorIds.length, raft),
  };
}

export const liveServices: Services = {
  localDay: (memberId, atMs) => localDay(memberId, atMs),
  feedRange: async (fromMs, toMs) => (await feed.range(fromMs, toMs)).map(normaliseFeedItem),
  marks: async (from, to) => (await fetchDayRecords(from, to)).map(({ day, mark }) => ({ day, mark })),
  bumpStat: (name) => bumpStat(name, 1, { for: 'raft' }),
  grant: (req) => rewards.grant({ ...req, moduleId: MODULE_ID }),
  preview: (key) => rewards.preview(key),
  saveCard: (card) => keepsakes.saveCard(card),
  untuckCard: (cardId) => keepsakes.tuckCard(cardId, false),
  post: (post) => feed.post({ ...post, moduleId: MODULE_ID, actors: 'raft' }),
  async notice(notice) {
    // The report waits on home without a notice while one of us is ashore.
    if (shouldHoldAppNotice(notice.kind) || (notice.kind === 'report.ready' && sharedLoopsPaused())) return;
    await notify.send({ ...notice, to: 'both', cls: 'app', moduleId: MODULE_ID });
  },
  resolveNotice: (tag) => notify.resolve(tag, { for: 'me' }),
  toast: (title, link) => notify.toast({ title, link, icon: '📖' }),
};
