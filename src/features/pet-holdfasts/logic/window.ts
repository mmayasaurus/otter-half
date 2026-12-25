// Windows of time: the join card, and which care days to ask the kit for (spec 4.4, 4.10). Pure.
import type { CareItem, LocalDay, MemberId, ServerTime } from '@/kits/pet-cove-kit';
import { INVITE_MS } from './constants';
import type { StalkDoc } from './types';

/** An offer made at `at` is on the table for seven days. After that it is simply gone. */
export const isOpen = (offer: { at: ServerTime }, now: ServerTime): boolean => now < offer.at + INVITE_MS;

export function isJoinFresh(
  item: Pick<CareItem, 'id' | 'acceptedBy' | 'createdAt' | 'archivedAt'>, stalk: Pick<StalkDoc, 'plantedBy' | 'plantedAt'>,
  me: MemberId, setAside: readonly string[], now: ServerTime,
): boolean {
  return stalk.plantedBy !== me && !item.archivedAt && !(item.acceptedBy ?? []).includes(me)
    && !setAside.includes(item.id) && isOpen({ at: stalk.plantedAt }, now);
}

const min = (a: LocalDay, b: LocalDay): LocalDay => (a < b ? a : b);
const max = (a: LocalDay, b: LocalDay): LocalDay => (a > b ? a : b);

/**
 * The first care day the fold needs: the day before the oldest checkpoint, never before anything was planted.
 * `held` is the first day of the months the kit keeps loaded anyway: reaching back that far costs nothing, and it
 * lets a partner's ticks from a week without signal still count.
 */
export function careFrom(stalks: readonly Pick<StalkDoc, 'plantedDay' | 'throughDay'>[], held: LocalDay, today: LocalDay, dayBefore: (d: LocalDay) => LocalDay): LocalDay {
  if (stalks.length === 0) return today;
  const planted = stalks.map((s) => s.plantedDay).reduce(min);
  const through = dayBefore(stalks.map((s) => s.throughDay).reduce(min));
  return min(today, max(planted, min(through, held)));
}
