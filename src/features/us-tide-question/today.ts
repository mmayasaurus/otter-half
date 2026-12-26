// Tide Question's line in Home's Today row. The registry loads this file at every app start: keep its imports small.
import type { TodayItem } from '@/core/registry';
import { link } from '@/core/nav';
import { useCollection, useSession } from '@/core/sdk';
import { useMySetting, useToday } from '@/core/services';
import { normDay, todayState } from './logic';
import { DAYS, FEATURE, SET_DELIVER_AT, SET_INVITE } from './model';
import type { TideDay } from './model';
import { useMinutes } from './useMinutes';

export function useTodayItem(): TodayItem | null {
  const { me, partner } = useSession();
  const today = useToday();
  const { docs, loading } = useCollection<Partial<TideDay>>(DAYS);
  const [deliverAt] = useMySetting<string | null>(SET_DELIVER_AT, null);
  const [invite] = useMySetting<boolean>(SET_INVITE, true);
  const minutesNow = useMinutes();
  if (!me || loading) return null;
  const doc = docs.find((d) => d.id === today);
  const days = doc?.data ? [normDay(doc.id, doc.data)] : [];
  const state = todayState({ days, me: me.id, partner: partner?.id ?? null, today, minutesNow, deliverAt, invite });
  return state && { id: `${FEATURE}.today`, label: 'Tide Question', icon: '🐚', order: 20, link: link(FEATURE), state };
}
