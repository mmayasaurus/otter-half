// The only file of the Adventure's domain that imports rewards, notices, the feed, stats, days or consent.
import { OfflineError, session, usePartner } from '@/core/sdk';
import { defineMutualSwitch, isSwitchActive, useMutualSwitch } from '@/core/consent';
import { diffDays, isAshore, localDay, stampDay, useAshore, useLocalDay } from '@/core/days';
import { feed } from '@/core/feed';
import { bumpStat } from '@/core/keepsakes';
import { notify } from '@/core/notify';
import { rewards } from '@/core/rewards';
import { rewards as wallet, stats } from '@/core/services';
import type { MutualId, RpgPlatform } from './port';
import { STRINGS } from './strings';
import type { RewardReceipt } from './types';

const SWITCHES: readonly { id: MutualId; name: 'knottier' | 'open-table' | 'deep-coals'; icon: string; sealed: boolean }[] = [
  { id: 'custom.rpg.knottier', name: 'knottier', icon: '🪢', sealed: false },
  { id: 'custom.rpg.open-table', name: 'open-table', icon: '🗺️', sealed: false },
  { id: 'custom.rpg.deep-coals', name: 'deep-coals', icon: '🔥', sealed: true },
];
SWITCHES.forEach(({ id, name, icon, sealed }, i) => defineMutualSwitch({
  id, moduleId: 'rpg-save', title: STRINGS[`switch.${name}.title`], blurb: STRINGS[`switch.${name}.blurb`], icon, sealed, order: 60 + i,
}));

const only = ({ shells, pearls, bondXp, duplicate, resting }: RewardReceipt): RewardReceipt => ({ shells, pearls, bondXp, duplicate, resting });

/** Best effort: the Adventure never fails because a counter or a stamp did. */
const quietly = (work: Promise<unknown>): void => { work.catch((err: unknown) => { console.warn('[rpg-save] a platform call failed', err); }); };

export const platform: RpgPlatform = {
  grantKey: async (key, sourceId, moduleId) =>
    only(await rewards.grant({ key: key as Parameters<typeof rewards.grant>[0]['key'], moduleId, sourceId })),
  // each partner claims their own half; the economy puts the two together
  pairHalf: async (pairId, moduleId) => only(await rewards.pairHalf({ key: 'pair.play', pairId, moduleId })),
  async spendShells(amount, moduleId, itemRef, key) {
    try {
      return (await wallet.spend({ feature: moduleId, reason: itemRef, shells: amount, key })) ? 'ok' : 'short';
    } catch (err) {
      if (err instanceof OfflineError) return 'offline';
      throw err;
    }
  },
  mirrorStat: (stat, n) => quietly(Promise.resolve(bumpStat(stat, n, { for: 'raft' }))),
  stampQuestDay: async (moduleId) => { await stampDay('quest', moduleId); },
  today: () => localDay(),
  dayDiff: (a, b) => diffDays(b, a),
  partnerAshore: () => {
    const { partner } = session.get();
    return partner !== null && isAshore(partner.id);
  },
  mutual: (id) => isSwitchActive(id),
  usePartnerAshore() {
    const partner = usePartner();
    const { ashore } = useAshore(partner?.id);
    return partner !== null && ashore;
  },
  useMutual: (id) => useMutualSwitch(id).active,
  useToday: () => useLocalDay(),
  async notice(n) {
    await notify.send({ to: 'partner', ...n, actionable: n.cls === 'turn' });
  },
  // the one who ends something is rarely the one who was asked: the notice has to go on either phone
  resolveNotice: (tag) => notify.resolve(tag, { for: 'both' }),
  feed: async (p) => { await feed.post(p); },
  recordPlay: (moduleId, o) => quietly(stats.record(moduleId, { result: 'done', ...o })),
};
